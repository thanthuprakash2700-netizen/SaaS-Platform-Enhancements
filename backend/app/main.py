from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.api.auth import router as auth_router
from app.api.projects import router as projects_router
from app.api.admin import router as admin_router
from app.api.subscriptions import router as subscriptions_router
from app.api.webhook import router as webhook_router
from app.api.teams import router as teams_router
from app.api.notifications import router as notifications_router
from app.api.analytics import router as analytics_router

from app.db.session import engine
from app.db.base import Base
from app.models.user import User  # noqa: F401
from app.models.project import Project  # noqa: F401
from app.models.subscription import Subscription  # noqa: F401
from app.models.team import Team, TeamMember  # noqa: F401
from app.models.notification import Notification  # noqa: F401
from app.models.project_activity import ProjectActivity  # noqa: F401

app = FastAPI()


def _apply_safe_schema_updates():
    """
    Lightweight schema patching for existing DBs without Alembic migrations.
    Keeps local/dev instances compatible when new model columns are introduced.
    """
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())

    if "users" in table_names:
        user_columns = {col["name"] for col in inspector.get_columns("users")}
        with engine.begin() as conn:
            if "is_email_verified" not in user_columns:
                conn.execute(text("ALTER TABLE users ADD COLUMN is_email_verified BOOLEAN DEFAULT 0"))
            if "verification_token" not in user_columns:
                conn.execute(text("ALTER TABLE users ADD COLUMN verification_token VARCHAR(255) NULL"))
            if "refresh_token" not in user_columns:
                conn.execute(text("ALTER TABLE users ADD COLUMN refresh_token VARCHAR(255) NULL"))
            if "created_at" not in user_columns:
                conn.execute(text("ALTER TABLE users ADD COLUMN created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP"))

    if "projects" in table_names:
        project_columns = {col["name"] for col in inspector.get_columns("projects")}
        with engine.begin() as conn:
            if "team_id" not in project_columns:
                conn.execute(text("ALTER TABLE projects ADD COLUMN team_id INTEGER NULL"))
            if "updated_at" not in project_columns:
                conn.execute(text("ALTER TABLE projects ADD COLUMN updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP"))

# ==================================================
# ✅ CORS FIX (IMPORTANT)
# ==================================================
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==================================================
# ✅ DB INIT
# ==================================================
Base.metadata.create_all(bind=engine)
_apply_safe_schema_updates()

# ==================================================
# ✅ ROUTERS
# ==================================================
app.include_router(auth_router)
app.include_router(projects_router)
app.include_router(admin_router)
app.include_router(subscriptions_router)
app.include_router(webhook_router, prefix="/stripe", tags=["Webhook"])
app.include_router(teams_router)
app.include_router(notifications_router)
app.include_router(analytics_router)

# ==================================================
# ✅ HEALTH CHECK
# ==================================================
@app.get("/")
def root():
    return {"message": "API running successfully"}