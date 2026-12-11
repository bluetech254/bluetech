"""
core/bootstrap.py — First-run superadmin seed from environment variables.

Called once from main.py on_startup. Idempotent — does nothing if a
superadmin row already exists. Reads credentials exclusively from env;
nothing is hardcoded here or in any committed file.

Required env vars (in backend/.env, never committed):
  ADMIN_SUPER_EMAIL     e.g. admin@fixit-bluetechnology.co.ke
  ADMIN_SUPER_PASSWORD  strong password, min 12 chars
  ADMIN_SUPER_FULLNAME  display name (optional, defaults to 'BlueTech Super Admin')
"""
from __future__ import annotations

import logging

from core.config import settings
from core.db import db
from core.security import hash_password

logger = logging.getLogger(__name__)


def seed_superadmin() -> None:
    """
    Insert the superadmin row if one does not already exist.
    Silently skips if ADMIN_SUPER_EMAIL or ADMIN_SUPER_PASSWORD is not set
    (e.g. a dev environment that uses a manually seeded DB).
    """
    email    = settings.ADMIN_SUPER_EMAIL.strip()
    password = settings.ADMIN_SUPER_PASSWORD.strip()

    if not email or not password:
        logger.info(
            "bootstrap: ADMIN_SUPER_EMAIL / ADMIN_SUPER_PASSWORD not set — "
            "skipping superadmin seed (manual seed assumed)."
        )
        return

    # Idempotency check: is there already a superadmin row?
    existing = db.table("admins").select("id").eq("role", "superadmin").execute()
    if existing.data:
        logger.debug("bootstrap: superadmin already exists — no action taken.")
        return

    username = email.split("@")[0]
    full_name = settings.ADMIN_SUPER_FULLNAME.strip() or "BlueTech Super Admin"

    try:
        db.table("admins").insert({
            "username":  username,
            "email":     email,
            "full_name": full_name,
            "password":  hash_password(password),
            "role":      "superadmin",
            "is_active": True,
        }).execute()
        logger.info(f"bootstrap: superadmin account created → {email}")
    except Exception as exc:
        # Non-fatal — if the row already exists (race on first deploy) this is fine.
        logger.warning(f"bootstrap: superadmin seed skipped (may already exist): {exc}")
