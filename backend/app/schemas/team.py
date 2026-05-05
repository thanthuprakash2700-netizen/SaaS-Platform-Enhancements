from datetime import datetime

from pydantic import BaseModel


class TeamCreate(BaseModel):
    name: str


class InviteMemberRequest(BaseModel):
    email: str


class TeamOut(BaseModel):
    id: int
    name: str
    owner_id: int
    created_at: datetime

    class Config:
        from_attributes = True
