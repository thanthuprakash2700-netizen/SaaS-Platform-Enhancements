from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from datetime import datetime
from app.db.base import Base

class Subscription(Base):
    __tablename__ = "subscriptions"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    stripe_customer_id = Column(String(255))
    stripe_subscription_id = Column(String(255))
    plan = Column(String(50), default="free")
    status = Column(String(50))
    current_period_end = Column(DateTime)
    created_at = Column(DateTime, default=datetime.utcnow)