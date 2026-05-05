from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.deps import get_db
from app.api.deps import get_current_user
from app.models.project import Project
from app.models.project_activity import ProjectActivity
from app.models.team import TeamMember
from app.schemas.project import ProjectCreate, ProjectUpdate
from app.models.user import User
from app.services.activity_service import log_project_activity
from app.services.notification_service import create_notification

# ✅ ROUTER CONFIG
router = APIRouter(prefix="/projects", tags=["Projects"])

# ✅ CONFIGURATION
FREE_PROJECT_LIMIT = 3

# --------------------------------------------------
# ✅ CREATE PROJECT
# --------------------------------------------------
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_project(
    data: ProjectCreate,
    team_id: int | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    if team_id:
        member = db.query(TeamMember).filter(
            TeamMember.team_id == team_id,
            TeamMember.user_id == user.id,
            TeamMember.status == "accepted",
        ).first()
        if not member:
            raise HTTPException(status_code=403, detail="Not a member of this team")
    # 1. RE-FETCH USER FROM DB
    # Crucial: This avoids using a stale "free" status cached in the JWT token
    fresh_user = db.query(User).filter(User.id == user.id).first()
    if not fresh_user:
        raise HTTPException(status_code=404, detail="User not found")

    # 2. Extract current plan safely
    user_plan = getattr(fresh_user, "plan", "free").lower()

    # 3. Get current project count for this user
    project_count = db.query(Project).filter(
        Project.owner_id == user.id
    ).count()

    # 🛠️ DEBUG LOGS (View these in your terminal)
    print(f"--- PROJECT CREATION LOG ---")
    print(f"User: {fresh_user.email} | ID: {user.id}")
    print(f"Current Plan in DB: {user_plan}")
    print(f"Existing Projects: {project_count}")

    # 4. Limit Check: Only block if plan is exactly 'free'
    if user_plan == "free" and project_count >= FREE_PROJECT_LIMIT:
        raise HTTPException(
            status_code=403,
            detail="Free plan limit reached. Upgrade to create more projects."
        )

    # 5. Database Operation
    try:
        new_project = Project(
            **data.model_dump(),
            owner_id=user.id,
            team_id=team_id,
        )
        db.add(new_project)
        db.flush()
        log_project_activity(db, new_project.id, user.id, "created")
        create_notification(db, user.id, "Project created", f"Project '{new_project.name}' was created.", "info")
        db.commit()
        db.refresh(new_project)
        
        return {
            "status": "success",
            "message": "Project created successfully",
            "project": new_project
        }
    except Exception as e:
        db.rollback()
        print(f"DATABASE ERROR: {e}")
        raise HTTPException(
            status_code=500, 
            detail="Internal server error while saving project."
        )

# --------------------------------------------------
# ✅ GET ALL PROJECTS
# --------------------------------------------------
@router.get("/")
def get_projects(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    # Fetch projects belonging to the current user
    projects = db.query(Project).filter(
        Project.owner_id == user.id
    ).order_by(Project.id.desc()).offset(skip).limit(limit).all()

    return projects

# --------------------------------------------------
# ✅ GET SINGLE PROJECT
# --------------------------------------------------
@router.get("/{project_id}")
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(
        Project.id == project_id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404, 
            detail="Project not found"
        )
        
    allowed = project.owner_id == user.id
    if project.team_id and not allowed:
        member = db.query(TeamMember).filter(
            TeamMember.team_id == project.team_id,
            TeamMember.user_id == user.id,
            TeamMember.status == "accepted",
        ).first()
        allowed = member is not None
        
    if not allowed:
        raise HTTPException(status_code=403, detail="Not authorized")

    return project

# --------------------------------------------------
# ✅ DELETE PROJECT
# --------------------------------------------------
@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    project = db.query(Project).filter(
        Project.id == project_id,
        Project.owner_id == user.id
    ).first()

    if not project:
        raise HTTPException(
            status_code=404, 
            detail="Project not found or unauthorized"
        )

    try:
        db.delete(project)
        log_project_activity(db, project.id, user.id, "deleted")
        create_notification(db, user.id, "Project deleted", f"Project '{project.name}' was deleted.", "alert")
        db.commit()
        return {"message": f"Project {project_id} deleted successfully"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Error deleting project")


@router.put("/{project_id}")
def update_project(
    project_id: int,
    data: ProjectUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id, Project.owner_id == user.id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    payload = data.model_dump(exclude_unset=True)
    for key, value in payload.items():
        setattr(project, key, value)
    log_project_activity(db, project.id, user.id, "updated")
    create_notification(db, user.id, "Project updated", f"Project '{project.name}' was updated.", "info")
    db.commit()
    db.refresh(project)
    return project


@router.get("/{project_id}/activities")
def project_activities(
    project_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    allowed = project.owner_id == user.id
    if project.team_id and not allowed:
        member = db.query(TeamMember).filter(
            TeamMember.team_id == project.team_id,
            TeamMember.user_id == user.id,
            TeamMember.status == "accepted",
        ).first()
        allowed = member is not None
    if not allowed:
        raise HTTPException(status_code=403, detail="Not authorized")
    return (
        db.query(ProjectActivity)
        .filter(ProjectActivity.project_id == project_id)
        .order_by(ProjectActivity.timestamp.desc())
        .all()
    )