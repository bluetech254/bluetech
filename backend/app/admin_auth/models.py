"""
admin_auth/models.py — Pydantic schemas for admin authentication.

Login uses email (not username). Email must belong to the configured
admin domain (enforced in service.py, not here — Pydantic validates shape,
service validates business rules).
"""
from __future__ import annotations

from pydantic import BaseModel, EmailStr, Field


class AdminLoginRequest(BaseModel):
    email:    EmailStr
    password: str = Field(..., min_length=6)


class AdminChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(
        ...,
        min_length=12,
        description="Min 12 chars. Must differ from current password.",
    )


class AdminCreateRequest(BaseModel):
    email:     EmailStr
    full_name: str   = Field(..., min_length=2, max_length=100)
    password:  str   = Field(..., min_length=12)
    role:      str   = Field(default="admin", pattern="^(admin|superadmin)$")


class AdminResponse(BaseModel):
    access_token: str
    token_type:   str = "bearer"
    admin:        dict


class MessageResponse(BaseModel):
    message: str


class UnlockReportRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=500)
