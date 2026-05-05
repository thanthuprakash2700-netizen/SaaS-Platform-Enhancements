from collections import defaultdict
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from jose import jwt, JWTError

from app.db.deps import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.schemas.user import UserCreate, LoginRequest, RefreshRequest
from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    generate_email_verification_token,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["Auth"])
LOGIN_WINDOW_MINUTES = 5
LOGIN_ATTEMPT_LIMIT = 5
login_attempts = defaultdict(list)


# --------------------------------------------------
# ✅ REGISTER
# --------------------------------------------------
@router.post("/register")
def register(data: UserCreate, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.email == data.email).first()

    if existing_user:
        raise HTTPException(status_code=400, detail="Email already exists")

    verification_token = generate_email_verification_token()
    user = User(
        email=data.email.lower(),
        hashed_password=hash_password(data.password),
        role=data.role,
        is_active=True,
        is_email_verified=False,
        verification_token=verification_token,
        plan="free",
        subscription_status="inactive"
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "msg": "Registered successfully. Verify your email to login.",
        "verification_token": verification_token
    }


@router.post("/verify-email")
def verify_email(token: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.verification_token == token).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid verification token")
    user.is_email_verified = True
    user.verification_token = None
    db.commit()
    return {"message": "Email verified successfully"}


# --------------------------------------------------
# ✅ LOGIN
# --------------------------------------------------
@router.post("/login")
def login(data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "unknown"
    key = f"{ip}:{data.email.lower()}"
    now = datetime.utcnow()
    login_attempts[key] = [t for t in login_attempts[key] if now - t <= timedelta(minutes=LOGIN_WINDOW_MINUTES)]
    if len(login_attempts[key]) >= LOGIN_ATTEMPT_LIMIT:
        raise HTTPException(status_code=429, detail="Too many login attempts. Try again later.")

    user = db.query(User).filter(User.email == data.email.lower()).first()

    if not user:
        login_attempts[key].append(now)
        raise HTTPException(status_code=401, detail="Invalid email")

    if not verify_password(data.password, user.hashed_password):
        login_attempts[key].append(now)
        raise HTTPException(status_code=401, detail="Invalid password")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Inactive user")
    if not user.is_email_verified:
        raise HTTPException(status_code=403, detail="Email not verified")

    access_token = create_access_token({
        "user_id": user.id,
        "role": user.role
    })
    refresh_token = create_refresh_token({"user_id": user.id, "role": user.role})
    user.refresh_token = refresh_token
    db.commit()

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


@router.post("/refresh")
def refresh_tokens(data: RefreshRequest, db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(data.refresh_token, settings.SECRET_KEY, algorithms=["HS256"])
        if payload.get("scope") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid refresh token")
        user_id = payload.get("user_id")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    user = db.query(User).filter(User.id == user_id).first()
    if not user or user.refresh_token != data.refresh_token:
        raise HTTPException(status_code=401, detail="Refresh token mismatch")
    access_token = create_access_token({"user_id": user.id, "role": user.role})
    refresh_token = create_refresh_token({"user_id": user.id, "role": user.role})
    user.refresh_token = refresh_token
    db.commit()
    return {"access_token": access_token, "refresh_token": refresh_token, "token_type": "bearer"}


# --------------------------------------------------
# 🔥 GET CURRENT USER (/auth/me)
# --------------------------------------------------
@router.get("/me")
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # ✅ Always fetch fresh DB state (important for Stripe webhook updates)
    user = db.query(User).filter(User.id == current_user.id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {
        "id": user.id,
        "email": user.email,
        "role": user.role,

        # ✅ CRITICAL: this is what frontend uses
        "plan": user.plan,
        "subscription_status": user.subscription_status,
        "is_email_verified": user.is_email_verified
    }