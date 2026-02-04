from fastapi import APIRouter, HTTPException, status, Depends
from pydantic import BaseModel
from datetime import datetime

from ..core.security import verify_password, create_token, revoke_token, get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    password: str


class LoginResponse(BaseModel):
    token: str
    expires_at: datetime


class VerifyResponse(BaseModel):
    valid: bool


@router.post("/login", response_model=LoginResponse)
async def login(request: LoginRequest):
    """Authenticate with password and get token."""
    if not verify_password(request.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid password",
        )

    token, expires_at = create_token()
    return LoginResponse(token=token, expires_at=expires_at)


@router.post("/logout")
async def logout(token: str = Depends(get_current_user)):
    """Revoke current token."""
    revoke_token(token)
    return {"status": "logged out"}


@router.get("/verify", response_model=VerifyResponse)
async def verify(token: str = Depends(get_current_user)):
    """Verify if current token is valid."""
    return VerifyResponse(valid=True)
