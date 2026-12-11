"""
admin_auth/service.py — Admin authentication business logic.

Changes from v1:
- Login now uses email (not username)
- Domain validation: all admin emails must end with @ADMIN_DOMAIN (from env)
- Account cap: at most ADMIN_MAX_ACCOUNTS active accounts
- Superadmin uniqueness: only one superadmin allowed at a time
- Password min 12 chars (enforced in model; also rechecked on change)
- bootstrap.py handles first-run seed — no hardcoded credentials here
"""
from __future__ import annotations

import logging
from datetime import datetime

from admin_auth.models import (
    AdminChangePasswordRequest,
    AdminCreateRequest,
    AdminLoginRequest,
)
from core.audit import log_action
from core.config import settings
from core.db import db
from core.exceptions import AuthException
from core.security import create_admin_token, hash_password, verify_and_rehash

logger = logging.getLogger(__name__)


# ── Domain & cap helpers ──────────────────────────────────────────────────────

def _validate_admin_email(email: str) -> None:
    """Raise AuthException if email is not on the configured admin domain."""
    domain = settings.ADMIN_DOMAIN.strip().lower()
    if not domain:
        return  # domain check disabled (dev env without ADMIN_DOMAIN set)
    if not email.lower().endswith(f"@{domain}"):
        raise AuthException(
            f"Admin accounts must use a @{domain} email address"
        )


def _assert_account_cap() -> None:
    """Raise AuthException if the active account limit has been reached."""
    cap = settings.ADMIN_MAX_ACCOUNTS
    resp = db.table("admins").select("id", count="exact").eq("is_active", True).execute()
    count = resp.count or len(resp.data or [])
    if count >= cap:
        raise AuthException(
            f"Maximum admin account limit ({cap}) reached. "
            "Deactivate an existing account before creating a new one."
        )


def _assert_superadmin_unique() -> None:
    """Raise AuthException if a superadmin already exists."""
    resp = db.table("admins").select("id").eq("role", "superadmin").execute()
    if resp.data:
        raise AuthException(
            "A superadmin account already exists. "
            "Only one superadmin is allowed."
        )


# ── Login ─────────────────────────────────────────────────────────────────────

def admin_login(data: AdminLoginRequest) -> dict:
    """
    Authenticate an admin by email and password.
    - Only active accounts can log in (is_active=True)
    - Generic error — never reveals whether email exists
    - verify_and_rehash() silently upgrades old SHA-256 hashes to bcrypt
    - Updates last_login timestamp on success
    - Returns 8-hour admin JWT with role claim
    """
    resp = (
        db.table("admins")
        .select("*")
        .eq("email", str(data.email))
        .eq("is_active", True)
        .execute()
    )

    if not resp.data:
        logger.warning(f"Failed admin login — email not found: {data.email}")
        raise AuthException("Invalid credentials")

    admin = resp.data[0]

    if not verify_and_rehash(data.password, admin.get("password", ""), admin["id"], "admins"):
        logger.warning(f"Failed admin login — wrong password: {data.email}")
        raise AuthException("Invalid credentials")

    # Update last_login (non-critical)
    try:
        db.table("admins").update({
            "last_login": datetime.utcnow().isoformat()
        }).eq("id", admin["id"]).execute()
    except Exception:
        pass

    logger.info(f"Admin login: {admin['email']} ({admin['id']}) role={admin['role']}")
    _audit_admin = {"admin_id": admin["id"], "username": admin.get("email")}
    log_action(_audit_admin, "admin.login", f"admin:{admin['id']}")

    token = create_admin_token(admin["id"], admin.get("email", ""), admin["role"])

    return {
        "access_token": token,
        "token_type":   "bearer",
        "admin": {
            "id":        admin["id"],
            "username":  admin.get("username", ""),
            "full_name": admin["full_name"],
            "email":     admin["email"],
            "role":      admin["role"],
        },
    }


# ── Profile ───────────────────────────────────────────────────────────────────

def get_admin_profile(admin_id: str) -> dict:
    """Fetch current admin's profile from DB (source of truth over token)."""
    resp = (
        db.table("admins")
        .select("id, username, full_name, email, role, is_active, created_at, last_login, branch_id")
        .eq("id", admin_id)
        .single()
        .execute()
    )
    if not resp.data:
        raise AuthException("Admin account not found")
    return resp.data


# ── Change password ───────────────────────────────────────────────────────────

def change_password(admin_id: str, data: AdminChangePasswordRequest, admin_payload: dict) -> dict:
    """Change admin password after verifying the current one."""
    resp = db.table("admins").select("password").eq("id", admin_id).single().execute()
    if not resp.data:
        raise AuthException("Admin not found")

    if not verify_and_rehash(data.current_password, resp.data["password"], admin_id, "admins"):
        raise AuthException("Current password is incorrect")

    if data.current_password == data.new_password:
        raise AuthException("New password must differ from the current password")

    db.table("admins").update({
        "password":   hash_password(data.new_password),
        "updated_at": datetime.utcnow().isoformat(),
    }).eq("id", admin_id).execute()

    log_action(admin_payload, "admin.password_changed", f"admin:{admin_id}")
    logger.info(f"Admin password changed: {admin_payload.get('username')}")
    return {"message": "Password updated successfully"}


# ── Create admin (superadmin only) ────────────────────────────────────────────

def create_admin(data: AdminCreateRequest, acting_admin: dict) -> dict:
    """
    Create a new admin account.
    Enforces: domain check, account cap, superadmin uniqueness, email uniqueness.
    """
    email = str(data.email).strip().lower()

    _validate_admin_email(email)
    _assert_account_cap()

    if data.role == "superadmin":
        _assert_superadmin_unique()

    # Email uniqueness
    existing = db.table("admins").select("id").eq("email", email).execute()
    if existing.data:
        raise AuthException("An account with this email already exists")

    username = email.split("@")[0]

    result = db.table("admins").insert({
        "username":  username,
        "email":     email,
        "full_name": data.full_name,
        "password":  hash_password(data.password),
        "role":      data.role,
        "is_active": True,
    }).execute()

    created = result.data[0]
    created.pop("password", None)

    log_action(acting_admin, "admin.created", f"admin:{created['id']}", {
        "email": email, "role": data.role
    })
    logger.info(f"New admin created: {email} (role={data.role}) by {acting_admin.get('username')}")
    return {"message": "Admin created successfully", "admin": created}


# ── Deactivate admin (superadmin only) ────────────────────────────────────────

def deactivate_admin(target_admin_id: str, acting_admin: dict) -> dict:
    """Deactivate an admin account. Cannot deactivate own account."""
    if target_admin_id == acting_admin["admin_id"]:
        raise AuthException("Cannot deactivate your own account")

    db.table("admins").update({
        "is_active":  False,
        "updated_at": datetime.utcnow().isoformat(),
    }).eq("id", target_admin_id).execute()

    log_action(acting_admin, "admin.deactivated", f"admin:{target_admin_id}")
    logger.info(f"Admin deactivated: {target_admin_id} by {acting_admin.get('username')}")
    return {"message": "Admin account deactivated"}


# ── List admins (superadmin only) ─────────────────────────────────────────────

def list_admins() -> list:
    """Return all admin accounts (without password hashes)."""
    resp = (
        db.table("admins")
        .select("id, username, full_name, email, role, is_active, created_at, last_login, branch_id")
        .order("created_at", desc=True)
        .execute()
    )
    return resp.data or []


# ── Toggle client user active state ──────────────────────────────────────────

def toggle_user_active(user_id: str, is_active: bool, acting_admin: dict) -> dict:
    """Activate or deactivate a client user account."""
    db.table("users").update({
        "is_active":  is_active,
        "updated_at": datetime.utcnow().isoformat(),
    }).eq("id", user_id).execute()

    action = "activated" if is_active else "deactivated"
    log_action(acting_admin, f"user.{action}", f"user:{user_id}")
    logger.info(f"User {user_id} {action} by {acting_admin.get('username')}")
    return {"message": f"User {action} successfully"}
