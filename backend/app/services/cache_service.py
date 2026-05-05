from datetime import datetime, timedelta

_cache_store: dict[str, dict] = {}


def get_cached(key: str):
    payload = _cache_store.get(key)
    if not payload:
        return None
    if payload["expires_at"] < datetime.utcnow():
        _cache_store.pop(key, None)
        return None
    return payload["value"]


def set_cached(key: str, value, ttl_seconds: int = 60):
    _cache_store[key] = {
        "value": value,
        "expires_at": datetime.utcnow() + timedelta(seconds=ttl_seconds),
    }
