"""
daily/router.py — Daily Ops & EOD endpoints.

All routes require admin auth.
Write routes return 403 if the day is locked (status = 'closed').
"""
from __future__ import annotations

import logging
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response

from admin_auth.dependencies import get_current_admin, require_role
from daily import service
from daily.models import (
    DailyReportUpdate,
    ExpenseCreate,
    IncidentCreate,
    IncidentUpdate,
    LeadCreate,
    LeadStatusUpdate,
    LogisticsCreate,
    UnlockReportRequest,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/daily", tags=["daily"])


def _date(date_str: str) -> date:
    try:
        return date.fromisoformat(date_str)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid date format: {date_str}. Use YYYY-MM-DD.")


# ── Report ────────────────────────────────────────────────────────────────────

@router.get("/report/{date_str}")
def get_report(date_str: str, admin: dict = Depends(get_current_admin)):
    """Get or auto-create the daily report for a date."""
    try:
        return service.get_or_create_report(_date(date_str))
    except Exception as e:
        logger.error(f"get_report failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/report/{date_str}")
def update_report(date_str: str, payload: DailyReportUpdate, admin: dict = Depends(get_current_admin)):
    """Update opening_cash or counted_cash for a date."""
    try:
        return service.update_report(_date(date_str), payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"update_report failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/report/{date_str}/lock")
def lock_report(date_str: str, admin: dict = Depends(require_role("admin", "superadmin"))):
    """Lock (close) a day. Admin or superadmin only."""
    try:
        return service.lock_report(_date(date_str), admin)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"lock_report failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/report/{date_str}/unlock")
def unlock_report(
    date_str: str,
    payload: UnlockReportRequest,
    admin: dict = Depends(require_role("superadmin")),
):
    """Unlock a closed day. Superadmin only. Requires a reason."""
    try:
        return service.unlock_report(_date(date_str), admin, payload.reason)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"unlock_report failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── EOD Snapshot ──────────────────────────────────────────────────────────────

@router.get("/report/{date_str}/eod")
def get_eod(date_str: str, compare: bool = False, admin: dict = Depends(get_current_admin)):
    """Full EOD aggregation snapshot for a date. Pass compare=true to include day comparisons."""
    try:
        return service.get_eod_snapshot(_date(date_str), compare=compare)
    except Exception as e:
        logger.error(f"get_eod failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/report/{date_str}/clicks")
def get_clicks(date_str: str, admin: dict = Depends(get_current_admin)):
    """Link-click counts per source for the date (Phase 2)."""
    try:
        from link_tracking import service as lt_service
        return lt_service.get_clicks_for_date(_date(date_str))
    except Exception as e:
        logger.error(f"get_clicks failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/archive")
def get_archive(year: int, month: int, admin: dict = Depends(get_current_admin)):
    """Return archive summary for a calendar month."""
    try:
        return service.get_archive(year, month)
    except Exception as e:
        logger.error(f"get_archive failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/analytics")
def get_analytics(start: str, end: str, admin: dict = Depends(get_current_admin)):
    """Per-day totals for a date range (Phase 6) plus attribution waterfall."""
    try:
        return service.get_analytics(_date(start), _date(end))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"get_analytics failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── Incidents (Phase 9) ───────────────────────────────────────────────────────

@router.get("/report/{date_str}/incidents")
def list_incidents(date_str: str, admin: dict = Depends(get_current_admin)):
    try:
        return service.list_incidents(_date(date_str))
    except Exception as e:
        logger.error(f"list_incidents failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/report/{date_str}/incidents")
def add_incident(date_str: str, payload: IncidentCreate, admin: dict = Depends(get_current_admin)):
    try:
        return service.add_incident(_date(date_str), payload, admin)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"add_incident failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/incidents/{incident_id}")
def update_incident(
    incident_id: str,
    payload: IncidentUpdate,
    date_str: str,
    admin: dict = Depends(get_current_admin),
):
    """Resolve or re-open an incident. ?date_str= identifies the report."""
    try:
        return service.update_incident(
            incident_id, _date(date_str), payload.resolved, payload.resolution_note, admin
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"update_incident failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/incidents/open")
def open_incidents(admin: dict = Depends(get_current_admin)):
    """All unresolved incidents across days — carry-forward visibility."""
    try:
        return service.list_open_incidents()
    except Exception as e:
        logger.error(f"open_incidents failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── EOD PDF + Email (Phase 8) ────────────────────────────────────────────────

@router.get("/report/{date_str}/eod/pdf")
def eod_pdf(date_str: str, admin: dict = Depends(get_current_admin)):
    """Download the EOD report as a real PDF."""
    try:
        pdf = service.build_eod_pdf(_date(date_str))
        return Response(
            content=pdf,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="eod-{date_str}.pdf"'},
        )
    except ImportError as e:
        raise HTTPException(status_code=503, detail=f"PDF rendering unavailable: {e}")
    except Exception as e:
        logger.error(f"eod_pdf failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/report/{date_str}/eod/email")
def eod_email(date_str: str, admin: dict = Depends(require_role("admin", "superadmin"))):
    """Send the EOD summary email (Resend). Recipients come from env config."""
    try:
        return service.send_eod_email(_date(date_str))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"eod_email failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── Leads ─────────────────────────────────────────────────────────────────────

@router.get("/report/{date_str}/leads")
def list_leads(date_str: str, admin: dict = Depends(get_current_admin)):
    try:
        return service.list_leads(_date(date_str))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/report/{date_str}/leads")
def add_leads(date_str: str, payload: LeadCreate, admin: dict = Depends(get_current_admin)):
    try:
        return service.add_leads(_date(date_str), payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"add_leads failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/leads/{lead_id}")
def update_lead(lead_id: str, payload: LeadStatusUpdate, date_str: str, admin: dict = Depends(get_current_admin)):
    """Update a lead's status. Pass ?date_str=YYYY-MM-DD to identify the report."""
    try:
        return service.update_lead(lead_id, payload, _date(date_str))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"update_lead failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/leads/{lead_id}")
def delete_lead(lead_id: str, date_str: str, admin: dict = Depends(require_role("admin", "superadmin"))):
    try:
        service.delete_lead(lead_id, _date(date_str))
        return {"status": "deleted"}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Logistics ─────────────────────────────────────────────────────────────────

@router.get("/report/{date_str}/logistics")
def list_logistics(date_str: str, admin: dict = Depends(get_current_admin)):
    try:
        return service.list_logistics(_date(date_str))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/report/{date_str}/logistics")
def add_logistics(date_str: str, payload: LogisticsCreate, admin: dict = Depends(get_current_admin)):
    try:
        return service.add_logistics(_date(date_str), payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"add_logistics failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/logistics/{entry_id}")
def delete_logistics(entry_id: str, date_str: str, admin: dict = Depends(require_role("admin", "superadmin"))):
    try:
        service.delete_logistics(entry_id, _date(date_str))
        return {"status": "deleted"}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Expenses ──────────────────────────────────────────────────────────────────

@router.get("/report/{date_str}/expenses")
def list_expenses(date_str: str, admin: dict = Depends(get_current_admin)):
    try:
        return service.list_expenses(_date(date_str))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/report/{date_str}/expenses")
def add_expense(date_str: str, payload: ExpenseCreate, admin: dict = Depends(get_current_admin)):
    try:
        return service.add_expense(_date(date_str), payload, admin)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"add_expense failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/expenses/{expense_id}")
def delete_expense(expense_id: str, date_str: str, admin: dict = Depends(require_role("admin", "superadmin"))):
    try:
        service.delete_expense(expense_id, _date(date_str))
        return {"status": "deleted"}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
