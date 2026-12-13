"""
daily/models.py — Pydantic models for the Daily Ops & EOD module.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, Field


# ── Daily Report ──────────────────────────────────────────────────────────────

class DailyReportUpdate(BaseModel):
    opening_cash: Optional[float] = None
    counted_cash: Optional[float] = None
    shift_notes:  Optional[str] = None   # Phase 9 — free-text notes for the shift
    staff_on_duty: Optional[str] = None  # Phase 9 — who was working


# ── Leads ─────────────────────────────────────────────────────────────────────

VALID_CHANNELS = {"call", "whatsapp", "walk_in"}
VALID_SOURCES = {
    "google", "google_maps", "website", "instagram", "facebook",
    "tiktok", "youtube", "threads", "referral", "other", "unknown",
}
VALID_STATUSES = {"pending", "closed", "lost", "scheduled"}


class LeadCreate(BaseModel):
    channel:       str
    source:        Optional[str] = None
    quantity:      int = Field(default=1, ge=1, le=50)
    customer_name: Optional[str] = None
    phone:         Optional[str] = None
    notes:         Optional[str] = None


class LeadStatusUpdate(BaseModel):
    status:        str
    invoice_id:    Optional[str] = None
    phone:         Optional[str] = None
    sale_detail:   Optional[str] = None  # what was sold/booked when closed
    follow_up_at:  Optional[str] = None  # ISO timestamp — Phase 3


# ── Logistics ─────────────────────────────────────────────────────────────────

class LogisticsCreate(BaseModel):
    movement_type:  str
    fulfillment_by: str
    zone_id:        str
    quantity:       int = Field(default=1, ge=1, le=50)
    invoice_id:     Optional[str] = None
    notes:          Optional[str] = None
    customer_name:  Optional[str] = None
    customer_phone: Optional[str] = None
    driver_name:    Optional[str] = None


# ── Expenses ──────────────────────────────────────────────────────────────────

VALID_CATEGORIES = {
    "transport", "supplies", "utilities", "staff",
    "maintenance", "marketing", "other",
}


class ExpenseCreate(BaseModel):
    vendor:         str
    reason:         str
    bill_ref:       Optional[str] = None
    payment_method: str
    amount:         float = Field(gt=0)
    category:       Optional[str] = None


# ── Unlock ────────────────────────────────────────────────────────────────────

class UnlockReportRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=500)


# ── Incidents (Phase 9) ────────────────────────────────────────────────────────

VALID_SEVERITIES = {"low", "medium", "high"}


class IncidentCreate(BaseModel):
    description: str = Field(..., min_length=3, max_length=500)
    severity:     Optional[str] = "medium"


class IncidentUpdate(BaseModel):
    resolved:       bool
    resolution_note: Optional[str] = None
