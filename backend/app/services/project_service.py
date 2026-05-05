from sqlalchemy.orm import Session
from app.models.project import Project
from app.models.subscription import Subscription

def can_create_project(db: Session, user_id: int) -> bool:
    # 1. Fetch the user's subscription
    sub = db.query(Subscription).filter(Subscription.user_id == user_id).first()

    # 2. Free tier or no subscription → limit to 3 projects
    if not sub or sub.plan == "free":
        project_count = db.query(Project).filter(Project.owner_id == user_id).count()
        return project_count < 3

    # 3. Paid plans → unlimited
    return True

def get_user_project_count(db, user_id):
    return db.query(Project).filter(Project.owner_id == user_id).count()