from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.deps import get_db
from app.models.project import Project
from app.models.team import Team, TeamMember
from app.models.user import User
from app.schemas.team import InviteMemberRequest, TeamCreate
from app.services.notification_service import create_notification

router = APIRouter(prefix="/teams", tags=["Teams"])


@router.post("/")
def create_team(
    data: TeamCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    team = Team(name=data.name.strip(), owner_id=user.id)
    db.add(team)
    db.flush()
    db.add(TeamMember(team_id=team.id, user_id=user.id, role="owner", status="accepted"))
    db.commit()
    db.refresh(team)
    return team


@router.get("/")
def list_teams(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    member_team_ids = db.query(TeamMember.team_id).filter(TeamMember.user_id == user.id, TeamMember.status == "accepted")
    teams = db.query(Team).filter(Team.id.in_(member_team_ids)).order_by(Team.id.desc()).offset(skip).limit(limit).all()
    return teams


@router.post("/{team_id}/invite")
def invite_member(
    team_id: int,
    data: InviteMemberRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    if team.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Only team owner can invite members")

    target_user = db.query(User).filter(User.email == data.email.lower()).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="Invited user not found")

    existing = db.query(TeamMember).filter(TeamMember.team_id == team_id, TeamMember.user_id == target_user.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="User already invited/member of this team")

    member = TeamMember(team_id=team_id, user_id=target_user.id, role="member", status="pending")
    db.add(member)
    create_notification(
        db,
        target_user.id,
        "New team invitation",
        f"You were invited to join '{team.name}'.",
        "info",
    )
    db.commit()
    return {"message": "Invitation sent"}


@router.post("/invitations/{member_id}/accept")
def accept_invite(
    member_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    membership = db.query(TeamMember).filter(TeamMember.id == member_id, TeamMember.user_id == user.id).first()
    if not membership or membership.status != "pending":
        raise HTTPException(status_code=404, detail="Invitation not found")
    membership.status = "accepted"
    team = db.query(Team).filter(Team.id == membership.team_id).first()
    if team:
        create_notification(
            db,
            team.owner_id,
            "Team invitation accepted",
            f"{user.email} accepted your invitation to '{team.name}'.",
            "info",
        )
    db.commit()
    return {"message": "Invitation accepted"}


@router.post("/invitations/{member_id}/decline")
def decline_invite(
    member_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    membership = db.query(TeamMember).filter(TeamMember.id == member_id, TeamMember.user_id == user.id).first()
    if not membership or membership.status != "pending":
        raise HTTPException(status_code=404, detail="Invitation not found")
    membership.status = "declined"
    db.commit()
    return {"message": "Invitation declined"}


@router.get("/{team_id}/projects")
def list_team_projects(
    team_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    member = db.query(TeamMember).filter(
        TeamMember.team_id == team_id,
        TeamMember.user_id == user.id,
        TeamMember.status == "accepted",
    ).first()
    if not member:
        raise HTTPException(status_code=403, detail="Not a team member")
    return db.query(Project).filter(Project.team_id == team_id).order_by(Project.id.desc()).all()


@router.get("/{team_id}/members")
def list_team_members(
    team_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Ensure user is a member or owner
    member = db.query(TeamMember).filter(
        TeamMember.team_id == team_id,
        TeamMember.user_id == user.id,
        TeamMember.status == "accepted",
    ).first()
    if not member:
        raise HTTPException(status_code=403, detail="Not a team member")
        
    members = db.query(TeamMember, User).join(User, TeamMember.user_id == User.id).filter(TeamMember.team_id == team_id).all()
    
    return [
        {
            "id": m.TeamMember.id,
            "user_id": m.User.id,
            "email": m.User.email,
            "role": m.TeamMember.role,
            "status": m.TeamMember.status,
            "invited_at": m.TeamMember.invited_at
        }
        for m in members
    ]


@router.delete("/{team_id}/members/{user_id}")
def remove_team_member(
    team_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
        
    if team.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only team owner can remove members")
        
    if team.owner_id == user_id:
        raise HTTPException(status_code=400, detail="Owner cannot remove themselves")

    membership = db.query(TeamMember).filter(TeamMember.team_id == team_id, TeamMember.user_id == user_id).first()
    if not membership:
        raise HTTPException(status_code=404, detail="Member not found")
        
    db.delete(membership)
    db.commit()
    return {"message": "Member removed"}


@router.get("/invitations/pending")
def list_pending_invitations(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    invitations = db.query(TeamMember, Team).join(Team, TeamMember.team_id == Team.id).filter(
        TeamMember.user_id == user.id,
        TeamMember.status == "pending"
    ).all()
    
    return [
        {
            "id": inv.TeamMember.id,
            "team_id": inv.Team.id,
            "team_name": inv.Team.name,
            "role": inv.TeamMember.role,
            "invited_at": inv.TeamMember.invited_at
        }
        for inv in invitations
    ]
