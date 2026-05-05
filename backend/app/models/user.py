from sqlalchemy import Column, Integer, String, Boolean, DateTime
from datetime import datetime
from app.db.base import Base


class User(Base):
    __tablename__ = "users"

    # 🔹 Primary Key
    id = Column(Integer, primary_key=True, index=True)

    # 🔹 Auth
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)

    # 🔹 Role
    role = Column(String, default="user")

    # 🔹 Account status
    is_active = Column(Boolean, default=True)
    is_email_verified = Column(Boolean, default=False, index=True)
    verification_token = Column(String, nullable=True, index=True)

    # 🔹 Stripe
    stripe_customer_id = Column(String, nullable=True)

    # 🔹 Subscription (existing)
    subscription_status = Column(String, default="inactive")

    # ✅ ADD THIS (VERY IMPORTANT)
    plan = Column(String, default="free")
    refresh_token = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)