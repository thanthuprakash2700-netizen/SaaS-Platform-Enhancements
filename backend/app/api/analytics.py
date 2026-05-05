from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.db.deps import get_db
from app.models.project import Project
from app.models.project_activity import ProjectActivity
from app.models.team import TeamMember
from app.models.user import User
from app.services.cache_service import get_cached, set_cached

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/user")
def user_analytics(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    cache_key = f"user_analytics:{user.id}"
    cached = get_cached(cache_key)
    if cached:
        return cached
    total_projects = db.query(Project).filter(Project.owner_id == user.id).count()
    team_members = db.query(TeamMember).filter(TeamMember.user_id == user.id, TeamMember.status == "accepted").count()
    recent_activity = (
        db.query(ProjectActivity)
        .filter(ProjectActivity.user_id == user.id)
        .order_by(ProjectActivity.timestamp.desc())
        .limit(10)
        .all()
    )
    payload = {
        "total_projects": total_projects,
        "subscription_status": user.subscription_status,
        "team_memberships": team_members,
        "recent_activity": [
            {
                "project_id": item.project_id,
                "action": item.action,
                "timestamp": item.timestamp,
            }
            for item in recent_activity
        ],
    }
    set_cached(cache_key, payload, ttl_seconds=45)
    return payload


@router.get("/admin")
def admin_analytics(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    _ = admin
    cache_key = "admin_analytics"
    cached = get_cached(cache_key)
    if cached:
        return cached
    total_users = db.query(User).count()
    pro_users = db.query(User).filter(User.subscription_status == "active").count()
    free_users = total_users - pro_users
    active_subscriptions = pro_users

    since = datetime.utcnow() - timedelta(days=365)
    grouped = (
        db.query(
            func.strftime("%Y-%m", User.created_at).label("month"),
            func.count(User.id).label("count"),
        )
        .filter(User.created_at >= since)
        .group_by("month")
        .order_by("month")
        .all()
    )

    payload = {
        "total_users": total_users,
        "free_users": free_users,
        "pro_users": pro_users,
        "active_subscriptions": active_subscriptions,
        "monthly_registrations": [{"month": row.month, "count": row.count} for row in grouped],
    }
    set_cached(cache_key, payload, ttl_seconds=60)
    return payload
