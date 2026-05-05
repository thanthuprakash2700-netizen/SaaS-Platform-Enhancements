from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db.deps import get_db
from app.models.user import User

router = APIRouter(prefix="/admin", tags=["Admin"])


# --------------------------------------------------
# ✅ GET ALL USERS (SAFE JSON RESPONSE)
# --------------------------------------------------
@router.get("/users")
def get_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    users = db.query(User).order_by(User.id.desc()).offset(skip).limit(limit).all()

    if not users:
        return []

    return [
        {
            "id": u.id,
            "email": u.email,
            "role": u.role,
            "plan": "pro" if u.subscription_status == "active" else "free",
            "subscription_status": u.subscription_status,
                "is_active": u.is_active,
                "created_at": u.created_at,
            "stripe_customer_id": u.stripe_customer_id,
        }
        for u in users
    ]


# --------------------------------------------------
# ❌ DELETE USER
# --------------------------------------------------
@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # 🔥 Prevent deleting admin itself (optional safety)
    if user.role == "admin":
        raise HTTPException(status_code=403, detail="Cannot delete admin")

    db.delete(user)
    db.commit()

    return {"message": "User deleted successfully"}


# --------------------------------------------------
# 📊 ADMIN STATS
# --------------------------------------------------
@router.get("/stats")
def admin_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    total_users = db.query(User).count()

    active_subs = db.query(User).filter(
        User.subscription_status == "active"
    ).count()

    free_users = db.query(User).filter(
        User.subscription_status != "active"
    ).count()

    return {
        "total_users": total_users,
        "active_subscriptions": active_subs,
        "free_users": free_users
    }