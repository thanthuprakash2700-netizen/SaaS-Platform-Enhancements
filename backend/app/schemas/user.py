from pydantic import BaseModel


class UserCreate(BaseModel):
    email: str
    password: str
    role: str = "user"

class UserOut(BaseModel):
    id: int
    email: str
    role: str

    class Config:
        from_attributes = True
        

class LoginRequest(BaseModel):
    email: str
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str