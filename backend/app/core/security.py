import hashlib
import secrets
from datetime import datetime, timedelta
from typing import Optional
from fastapi import HTTPException, status, Depends, WebSocket
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from ..config import get_settings

settings = get_settings()

# Simple in-memory token store (in production, use Redis or DB)
_tokens: dict[str, datetime] = {}

security = HTTPBearer(auto_error=False)


def generate_token() -> str:
    """Generate a secure random token."""
    return secrets.token_urlsafe(32)


def hash_password(password: str) -> str:
    """Hash password using SHA256 with salt."""
    return hashlib.sha256(f"{settings.secret_key}{password}".encode()).hexdigest()


def verify_password(password: str) -> bool:
    """Verify password against configured auth password."""
    return password == settings.auth_password


def create_token() -> tuple[str, datetime]:
    """Create a new authentication token."""
    token = generate_token()
    expires_at = datetime.utcnow() + timedelta(days=settings.token_expire_days)
    _tokens[token] = expires_at
    return token, expires_at


def verify_token(token: str) -> bool:
    """Verify if token is valid and not expired."""
    if token not in _tokens:
        return False
    if datetime.utcnow() > _tokens[token]:
        del _tokens[token]
        return False
    return True


def revoke_token(token: str) -> bool:
    """Revoke a token."""
    if token in _tokens:
        del _tokens[token]
        return True
    return False


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> str:
    """Dependency to verify authentication."""
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_token(credentials.credentials):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return credentials.credentials


async def verify_websocket_token(websocket: WebSocket, token: Optional[str]) -> bool:
    """Verify token for WebSocket connections."""
    if not token:
        await websocket.close(code=4001, reason="Token required")
        return False

    if not verify_token(token):
        await websocket.close(code=4001, reason="Invalid or expired token")
        return False

    return True
