from pydantic import BaseModel

class SubscriptionOut(BaseModel):
    plan: str
    status: str

    class Config:
        from_attributes = True