from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.config import settings 

# Validate DATABASE_URL
if not settings.DATABASE_URL:
    raise ValueError("DATABASE_URL is not set")

# Clean URL (remove spaces/newlines)
db_url = settings.DATABASE_URL.strip()

print(f"--- DEBUG START ---")
print(f"URL: {settings.DATABASE_URL}")
print(f"TYPE: {type(settings.DATABASE_URL)}")
print(f"LENGTH: {len(settings.DATABASE_URL)}")
print(f"--- DEBUG END ---")

engine = create_engine(db_url)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)