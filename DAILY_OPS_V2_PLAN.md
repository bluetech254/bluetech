# Daily Ops 2.0 — Enterprise Build Plan

_Authored: 2026-11-20_

This document is the authoritative plan for evolving the Daily Ops module from
a solid single-business tool into a multi-branch, role-aware operations command
centre suitable for corporate deployment. It is the companion to
`DAILY_OPS_PROGRESS.md` (which records what has already been built) and
`EOD_BUILD_PLAN.md` (the original spec for v1).

---

## Current State — Honest Assessment

The v1 module is fully functional and production-deployed. What it covers:

| Capability | State |
|---|---|
| Daily report (get/create/lock) | ✅ |
| Leads — log, status, source, attribution | ✅ |
| Logistics — pickup/delivery, zone, fulfillment | ✅ |
| Cash drawer — opening, counted, variance | ✅ |
| Expenses — vendor, reason, method | ✅ |
| EOD report — print, WhatsApp share | ✅ |
| Traffic tab — visitors, funnel, referrers, devices | ✅ |
| Link click tracking | ✅ |
| Customer 360 / CRM (auto-capture) | ✅ |
| Carry-forward of opening cash | ✅ |
| Race-safe report creation | ✅ |

### Known gaps that need to be fixed before or during v2

| # | Gap | Impact |
|---|---|---|
| G1 | All frontend tab state typed as `any` | Medium — no compile-time safety |
| G2 | EOD aggregation does `SELECT *` on orders then filters in Python | High — full table scan; will degrade as orders grow |
| G3 | `page.tsx` is a 1,700-line monolith | Medium — slows feature work |
| G4 | `branch_id` column exists but is always `null` | Blocker for multi-branch |
| G5 | No role separation — any admin can lock/delete | Blocker for corporate use |
| G6 | Lead `notes` field has no UI | Low |
| G7 | Cash tab hardcodes `cashIn = 0` | High — cashier sees wrong numbers |
| G8 | No lead search or filter | Medium — unusable on a busy day |
| G9 | Bookings EOD filter uses `updated_at`, not `paid_at` | Medium — wrong date attribution |
| G10 | No offline/connectivity awareness | Medium — silent failures during outage |

---

## Phase Overview

| Phase | Name | Effort | Priority |
|---|---|---|---|
| 1 | Architecture Foundation | 1 day | Must-first |
| 2 | Role & Permission System | 1 day | Must-first |
| 3 | Lead Intelligence | 2 days | High |
| 4 | Cash & Expense Power-Ups | 1 day | High |
| 5 | Logistics Intelligence | 1 day | Medium |
| 6 | Analytics Upgrade | 1.5 days | Medium |
| 7 | Real-time & Reliability | 1.5 days | High |
| 8 | EOD Report 2.0 | 1.5 days | Medium |
| 9 | Staffing & Shift Notes | 1 day | Low-Medium |

**Total estimated effort: ~11.5 dev days**

Phases 1 and 2 must be completed before any other phase begins — they establish
the architectural and security foundations that everything else depends on.
Phases 3–9 can be sequenced based on priority or staffed in parallel once 1 and
2 are done.

---

## Phase 1 — Architecture Foundation

**Goal:** Eliminate technical debt, fix production bugs, and restructure the
frontend so every future phase has a clean place to land.

### 1.1 — Frontend restructure

Split `admin/app/(app)/daily/page.tsx` (currently ~1,700 lines) into a proper
component tree:

```
admin/app/(app)/daily/
  page.tsx                        ← shell only: date state, tab state, shared fetch
  types.ts                        ← full TypeScript interfaces (no more `any`)
  components/
    DailyHeader.tsx               ← date picker, KPI strip, Lock Day button
    TabBar.tsx                    ← horizontal tab navigation
    tabs/
      OperationsTab.tsx
      LeadsTab.tsx
      LogisticsTab.tsx
      CashTab.tsx
      EodTab.tsx
      TrafficTab.tsx
    shared/
      KpiChip.tsx
      StatCard.tsx
      Pill.tsx
      DrawerRow.tsx
      LeadRow.tsx
```

**Types to define in `types.ts`:**

```typescript
DailyReport       { id, report_date, branch_id, opening_cash, counted_cash, status, closed_by, closed_at }
Lead              { id, daily_report_id, channel, source, status, customer_name, phone, notes, sale_detail, invoice_id, follow_up_at }
LogisticsEntry    { id, daily_report_id, movement_type, fulfillment_by, zone_id, zone_name, quantity, notes }
Expense           { id, daily_report_id, vendor, reason, bill_ref, payment_method, amount, category, receipt_url }
EodSnapshot       { report, total_sales, cash_in, card_in, online_in, grand_total, ... }
```

### 1.2 — Backend query fix (G2, G9)

- **Orders:** replace the `SELECT *` + Python filter with:
  ```sql
  SELECT ... FROM orders WHERE created_at::date = :date
  ```
- **Bookings:** add a `paid_at TIMESTAMPTZ` column to `bookings`. Set via trigger
  on `final_payment_status = 'paid'` transition. EOD aggregation filters on
  `paid_at::date = :date`.
- Add indexes:
  ```sql
  CREATE INDEX ON orders (created_at);
  CREATE INDEX ON bookings (paid_at);
  CREATE INDEX ON daily_leads (daily_report_id);
  CREATE INDEX ON daily_expenses (daily_report_id);
  CREATE INDEX ON daily_logistics (daily_report_id);
  ```

### 1.3 — Fix Cash tab Cash In (G7)

Remove the `cashIn = 0` hardcode from `CashTab`. Load the EOD snapshot
silently when the Cash tab mounts and populate `cashIn` from the response.
Show a small "last synced" timestamp next to the value.

### 1.4 — Migration

```
supabase/033_v2_foundation.sql
  - ADD COLUMN bookings.paid_at TIMESTAMPTZ
  - CREATE TRIGGER set_booking_paid_at
  - CREATE INDEX orders_created_at_idx ON orders (created_at)
  - CREATE INDEX bookings_paid_at_idx  ON bookings (paid_at)
  - CREATE INDEX daily_leads_report_idx ON daily_leads (daily_report_id)
  - CREATE INDEX daily_expenses_report_idx ON daily_expenses (daily_report_id)
  - CREATE INDEX daily_logistics_report_idx ON daily_logistics (daily_report_id)
```

### Deliverables
- [ ] `types.ts` with zero `any` in daily module
- [ ] All tabs extracted to their own files
- [ ] Shared components extracted
- [ ] EOD aggregation uses indexed date filters
- [ ] Cash tab shows live cash in
- [ ] `next build` passes, no TS errors

---

## Phase 2 — Role & Permission System

**Goal:** Introduce role tiers so the module is safe for multi-user corporate
deployment where cashiers, managers, and super admins have different access.

### 2.1 — Role tiers

| Role | Email | Capabilities |
|---|---|---|
| `superadmin` | `admin@fixit-bluetechnology.co.ke` | All branches; can unlock locked days; can view audit log; can delete any entry; can create/deactivate other admins |
| `admin` | `*@fixit-bluetechnology.co.ke` | Their branch; can lock days; can view cash figures and EOD report; can delete entries; cannot unlock days |

> The `cashier` and `viewer` roles from the original plan are deferred. With a
> maximum of 3 accounts at this stage, both active accounts will be `admin` or
> `superadmin`. The finer-grained roles will be added when headcount grows.

### 2.2 — Admin account rules

These rules are enforced at the backend — not just the frontend:

1. **Domain validation:** every admin email must end with
   `@fixit-bluetechnology.co.ke`. Any other domain returns HTTP 400 with the
   message `"Admin accounts must use a @fixit-bluetechnology.co.ke email address"`.
2. **Account cap:** there can be at most `ADMIN_MAX_ACCOUNTS` active accounts
   (default 3, read from env). Attempting to create a 4th returns HTTP 409
   `"Maximum admin account limit reached"`.
3. **Login identifier:** login uses **email**, not username. The `username`
   field is kept in the schema for display but is not used for authentication.
4. **Superadmin cap:** there can only be one `superadmin` at any time. Creating
   a second superadmin returns HTTP 409 `"A superadmin account already exists"`.
5. **2FA scaffold:** the `admins` table gains a nullable `totp_secret TEXT`
   column now. Auth logic checks: if `totp_secret IS NOT NULL`, require a TOTP
   step after password. Currently all accounts have `totp_secret = NULL` so the
   step is never triggered. The superadmin's TOTP will be enrolled first when
   2FA is activated.

### 2.3 — Database migration

```sql
-- supabase/034_roles.sql

-- Add 2FA scaffold column (nullable — 2FA not yet enforced)
ALTER TABLE admins ADD COLUMN IF NOT EXISTS totp_secret TEXT DEFAULT NULL;

-- Add branch linkage
ALTER TABLE admins ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id);

-- Branches table
CREATE TABLE IF NOT EXISTS branches (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  timezone    TEXT NOT NULL DEFAULT 'Africa/Nairobi',
  currency    TEXT NOT NULL DEFAULT 'KES',
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- Seed the single branch (idempotent)
INSERT INTO branches (name, timezone, currency)
SELECT 'Fixit Blue Technology — Nairobi CBD', 'Africa/Nairobi', 'KES'
WHERE NOT EXISTS (SELECT 1 FROM branches LIMIT 1);

-- Back-fill existing admins onto the branch
UPDATE admins
SET branch_id = (SELECT id FROM branches LIMIT 1)
WHERE branch_id IS NULL;

-- Audit log
CREATE TABLE IF NOT EXISTS daily_audit_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id   UUID REFERENCES daily_reports(id),
  admin_id    UUID REFERENCES admins(id),
  action      TEXT NOT NULL,
  payload     JSONB,
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS daily_audit_log_report_idx ON daily_audit_log (report_id);
CREATE INDEX IF NOT EXISTS daily_audit_log_admin_idx  ON daily_audit_log (admin_id);
```

### 2.4 — Backend: domain + cap enforcement

Add to `admin_auth/service.py` `create_admin()`:

```python
import os

ADMIN_DOMAIN      = os.getenv("ADMIN_DOMAIN", "fixit-bluetechnology.co.ke")
ADMIN_MAX_ACCOUNTS = int(os.getenv("ADMIN_MAX_ACCOUNTS", "3"))

def _validate_admin_email(email: str):
    if not email.endswith(f"@{ADMIN_DOMAIN}"):
        raise AuthException(
            f"Admin accounts must use a @{ADMIN_DOMAIN} email address"
        )

def create_admin(data: AdminCreateRequest, acting_admin: dict) -> dict:
    _validate_admin_email(data.email)

    # Cap check
    count_resp = db.table("admins").select("id", count="exact").eq("is_active", True).execute()
    if (count_resp.count or 0) >= ADMIN_MAX_ACCOUNTS:
        raise AuthException("Maximum admin account limit reached")

    # Superadmin uniqueness
    if data.role == "superadmin":
        existing_super = db.table("admins").select("id").eq("role", "superadmin").execute()
        if existing_super.data:
            raise AuthException("A superadmin account already exists")
    ...
```

Also validate on `change-password` and `GET /me` that the account email still
matches the domain (guards against direct DB edits).

### 2.5 — Backend: `require_role` dependency

```python
# admin_auth/dependencies.py

def require_role(*roles: str):
    """
    Factory: returns a FastAPI dependency that enforces the caller's role
    is one of the given values.

    Usage:
        @router.post("/lock")
        def lock(admin = Depends(require_role("admin", "superadmin"))): ...
    """
    def dep(admin: dict = Depends(get_current_admin)) -> dict:
        if admin.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return admin
    return dep
```

Apply to routes:
- `POST /daily/report/{date}/lock`   → `require_role("admin", "superadmin")`
- `POST /daily/report/{date}/unlock` → `require_role("superadmin")`
- `DELETE /daily/leads/{id}`         → `require_role("admin", "superadmin")`
- `DELETE /daily/logistics/{id}`     → `require_role("admin", "superadmin")`
- `DELETE /daily/expenses/{id}`      → `require_role("admin", "superadmin")`
- `GET /daily/report/{date}/eod`     → `require_role("admin", "superadmin")`
- `GET /daily/report/{date}/audit`   → `require_role("superadmin")`
- `POST /admin/auth/create-admin`    → `require_role("superadmin")` *(already `require_superadmin` — keep)*

### 2.6 — Backend: env-driven superadmin bootstrap

Replace `024_seed_admin.sql` (which has a hardcoded bcrypt hash) with a startup
script `backend/app/core/bootstrap.py`:

```python
"""
core/bootstrap.py — First-run superadmin seed from environment variables.

Called once from main.py on startup. Idempotent — does nothing if the
superadmin row already exists. Reads credentials exclusively from env;
nothing is hardcoded.
"""
import logging, os
from core.db import db
from core.security import hash_password

logger = logging.getLogger(__name__)

def seed_superadmin():
    email     = os.environ["ADMIN_SUPER_EMAIL"]      # required — crash if missing
    password  = os.environ["ADMIN_SUPER_PASSWORD"]   # required — crash if missing
    full_name = os.getenv("ADMIN_SUPER_FULLNAME", "BlueTech Super Admin")

    existing = db.table("admins").select("id").eq("role", "superadmin").execute()
    if existing.data:
        return  # already seeded

    db.table("admins").insert({
        "username":  email.split("@")[0],
        "email":     email,
        "full_name": full_name,
        "password":  hash_password(password),
        "role":      "superadmin",
        "is_active": True,
    }).execute()
    logger.info(f"Superadmin account seeded: {email}")
```

Required env variables (in `backend/.env`, never committed):
```
ADMIN_SUPER_EMAIL=admin@fixit-bluetechnology.co.ke
ADMIN_SUPER_PASSWORD=<strong-password-set-in-env-only>
ADMIN_SUPER_FULLNAME=BlueTech Super Admin
ADMIN_DOMAIN=fixit-bluetechnology.co.ke
ADMIN_MAX_ACCOUNTS=3
```

The `.env.example` gains these keys with placeholder values.

### 2.7 — Backend: login switches to email

Change `AdminLoginRequest` and `admin_login()`:

```python
# models.py
class AdminLoginRequest(BaseModel):
    email:    str              # was: username
    password: str = Field(..., min_length=6)

# service.py — query by email instead of username
resp = db.table("admins").select("*") \
    .eq("email", data.email) \
    .eq("is_active", True) \
    .execute()
```

The admin login form on the frontend updates accordingly (email input, not username).

### 2.8 — Unlock Day endpoint

```
POST /daily/report/{date}/unlock
  - superadmin only
  - body: { reason: string }
  - writes unlock reason + admin_id to daily_audit_log
  - sets daily_reports.status back to 'open', clears closed_by / closed_at
```

### 2.9 — Audit log writes

Every service-layer mutation appends a row to `daily_audit_log`:

```python
# daily/service.py helper
def _audit(report_id: str, admin_id: str, action: str, payload: dict = None):
    db.table("daily_audit_log").insert({
        "report_id": report_id,
        "admin_id":  admin_id,
        "action":    action,
        "payload":   payload or {},
    }).execute()
```

Actions logged: `add_lead`, `update_lead`, `delete_lead`, `add_logistics`,
`delete_logistics`, `add_expense`, `delete_expense`, `update_report`, `lock`,
`unlock`.

### 2.10 — Frontend role enforcement

Read `role` from the session object (already returned in the login response and
stored in the session store).

| Element | Visible to |
|---|---|
| Lock Day button | `admin`, `superadmin` |
| Cash tab | `admin`, `superadmin` |
| EOD tab | `admin`, `superadmin` |
| Delete buttons on leads/logistics/expenses | `admin`, `superadmin` |
| Unlock Day button (new, in EOD header) | `superadmin` only |
| Audit Trail section in EOD | `superadmin` only |
| Create Admin / List Admins in settings | `superadmin` only |

### Deliverables
- [ ] `branches` table created and seeded
- [ ] `admins.totp_secret` column added (nullable)
- [ ] `admins.branch_id` column added and back-filled
- [ ] `daily_audit_log` table created
- [ ] `core/bootstrap.py` replaces `024_seed_admin.sql` hardcoded seed
- [ ] `ADMIN_SUPER_EMAIL`, `ADMIN_SUPER_PASSWORD`, `ADMIN_DOMAIN`, `ADMIN_MAX_ACCOUNTS` in `backend/.env.example`
- [ ] Login endpoint uses email, not username
- [ ] Domain validation on create + login
- [ ] Account cap (max 3) enforced
- [ ] Superadmin uniqueness enforced
- [ ] `require_role()` dependency added to `dependencies.py`
- [ ] All sensitive routes gated
- [ ] Unlock Day endpoint live
- [ ] Audit log writes on every mutation
- [ ] Frontend hides/shows controls based on role
- [ ] Admin login form uses email field
- [ ] `pre-commit` hook script added to `scripts/`

---

## Phase 3 — Lead Intelligence

**Goal:** Make the Leads tab powerful enough for a sales team to manage their
full pipeline from first contact to closed sale, without leaving the daily ops
page.

### 3.1 — Lead detail slide-out panel

Replace the current modal-only "close lead" interaction with a full slide-out
panel that opens on row click. The panel shows:

- Name, phone, channel, source (all editable inline)
- Notes (multi-line editable)
- Status timeline: each status change logged with timestamp and admin name
- Linked invoice: search box that queries orders/bookings by phone or ID
- Assigned staff member (from Phase 9 `staff` table)
- Follow-up datetime (see 3.4)

Backend: add `GET /daily/leads/{id}` → full lead detail including status history.
Add `daily_lead_events` table:
```sql
CREATE TABLE daily_lead_events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id    UUID NOT NULL REFERENCES daily_leads(id) ON DELETE CASCADE,
  admin_id   UUID REFERENCES admin_users(id),
  from_status TEXT,
  to_status   TEXT NOT NULL,
  note        TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);
```
Trigger on `daily_leads` to insert an event row on every status change.

### 3.2 — Lead notes in quick-add

- Add a "Note" field to the quick-add bar, collapsed by default.
- Toggle open with a small "Add note +" link.
- Stored as `daily_leads.notes`.
- Shown truncated on the lead row (hover tooltip for full text).

### 3.3 — Lead search and filter

Filter bar above the lead table (URL-param-driven):

| Filter | Type | Options |
|---|---|---|
| Search | text input | matches name or phone |
| Status | multi-select pill | pending, closed, lost, scheduled |
| Channel | multi-select pill | call, whatsapp, walk_in |
| Source | dropdown | all 11 sources + "any" |

All filters are applied client-side (the full day's leads are already loaded).
URL params: `?status=closed&channel=whatsapp&q=john`.

### 3.4 — Follow-up scheduling

When a lead status is set to `scheduled`:
- Prompt for a follow-up datetime (date + time picker).
- Store in `daily_leads.follow_up_at TIMESTAMPTZ`.
- Operations tab shows an "Upcoming Follow-ups" card listing leads with
  `follow_up_at` within the next 24 hours or overdue.
- Backend: `GET /daily/leads/follow-ups?branch_id=X` returns all open
  follow-up leads across dates for the branch.

### 3.5 — Lead-to-sale smart attribution

When closing a lead:
- If the lead has a `phone`, automatically query the CRM for matching orders
  and bookings.
- Show a "Link to sale" dropdown pre-populated with matched records
  (order/booking ID, amount, date).
- On selection, store `invoice_id` on the lead.
- `linked_sales` KES value shown in the Leads KPI strip and EOD report.

### Database additions
```sql
-- supabase/035_lead_intelligence.sql
ALTER TABLE daily_leads ADD COLUMN follow_up_at TIMESTAMPTZ;
ALTER TABLE daily_leads ADD COLUMN assigned_to UUID REFERENCES admin_users(id);

CREATE TABLE daily_lead_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id     UUID NOT NULL REFERENCES daily_leads(id) ON DELETE CASCADE,
  admin_id    UUID REFERENCES admin_users(id),
  from_status TEXT,
  to_status   TEXT NOT NULL,
  note        TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX ON daily_leads (follow_up_at) WHERE follow_up_at IS NOT NULL;
CREATE INDEX ON daily_lead_events (lead_id);
```

### Deliverables
- [ ] Lead detail slide-out panel
- [ ] Status event history timeline
- [ ] Notes in quick-add + lead row
- [ ] Search and filter bar
- [ ] Follow-up scheduling + Operations tab card
- [ ] Smart attribution: CRM match on close
- [ ] `linked_sales` shown in KPI strip and EOD

---

## Phase 4 — Cash & Expense Power-Ups

**Goal:** Give cashiers and managers the full picture without tab-switching, and
give management better expense visibility.

### 4.1 — Expense categories

Add `category TEXT` to `daily_expenses`:

```
transport | supplies | utilities | staff | maintenance | marketing | other
```

- Category selector in the expense quick-add form.
- EOD report: expense breakdown table grouped by category.
- EOD report: simple horizontal bar chart of category totals.

### 4.2 — Expense receipt attachment

- Photo upload on the expense form (optional).
- Upload to Supabase Storage under `receipts/{date}/{expense_id}.jpg`.
- Store URL in `daily_expenses.receipt_url`.
- Show a small camera icon on expense rows that have a receipt.
- Click → lightbox preview.

### 4.3 — Petty cash float

Separate from the main cash drawer. Tracks a physical float envelope.

```sql
ALTER TABLE daily_reports ADD COLUMN petty_cash_opening NUMERIC(12,2) DEFAULT 0;
ALTER TABLE daily_reports ADD COLUMN petty_cash_counted NUMERIC(12,2) DEFAULT 0;
```

- Carry-forward logic mirrors main cash drawer.
- Expenses with `payment_method = 'cash'` can optionally be tagged
  `from_petty_cash BOOLEAN` to split the reconciliation.
- Cash tab shows two reconciliation panels: Main Drawer and Petty Cash.

### 4.4 — Multi-currency prep

```sql
ALTER TABLE daily_reports ADD COLUMN currency_code TEXT NOT NULL DEFAULT 'KES';
```

- `formatKES()` → `formatCurrency(amount, currencyCode)`.
- Defaults to `KES` from the branch config; no conversion logic yet.

### Database additions
```sql
-- supabase/036_cash_expenses.sql
ALTER TABLE daily_expenses ADD COLUMN category TEXT DEFAULT 'other'
  CHECK (category IN ('transport','supplies','utilities','staff','maintenance','marketing','other'));
ALTER TABLE daily_expenses ADD COLUMN receipt_url TEXT;
ALTER TABLE daily_reports ADD COLUMN petty_cash_opening NUMERIC(12,2) DEFAULT 0;
ALTER TABLE daily_reports ADD COLUMN petty_cash_counted NUMERIC(12,2) DEFAULT 0;
ALTER TABLE daily_reports ADD COLUMN currency_code TEXT NOT NULL DEFAULT 'KES';
```

### Deliverables
- [ ] Category field on expenses + category grouping in EOD
- [ ] Receipt photo upload + lightbox
- [ ] Petty cash float reconciliation panel
- [ ] `formatCurrency` utility replaces `formatKES`

---

## Phase 5 — Logistics Intelligence

**Goal:** Add named driver tracking, SLA monitoring, and customer linkage to
logistics so operations managers have a real picture of delivery performance.

### 5.1 — Named drivers

```sql
-- supabase/037_staff.sql (shared with Phase 9)
CREATE TABLE staff (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id  UUID REFERENCES branches(id),
  name       TEXT NOT NULL,
  role       TEXT NOT NULL DEFAULT 'driver',  -- driver | cashier | technician | other
  phone      TEXT,
  active     BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE daily_logistics ADD COLUMN driver_id UUID REFERENCES staff(id);
```

- Logistics quick-add: "Driver" dropdown populated from `staff` where
  `role = 'driver'` for the branch.
- EOD logistics section: per-driver workload table.

### 5.2 — Customer linkage on logistics

Extend `daily_logistics`:
```sql
ALTER TABLE daily_logistics ADD COLUMN customer_name TEXT;
ALTER TABLE daily_logistics ADD COLUMN customer_phone TEXT;
ALTER TABLE daily_logistics ADD COLUMN notes TEXT;
```

- Quick-add bar: add a collapsed "Customer details" section.
- If a phone is provided, link to CRM profile.

### 5.3 — SLA tracking

```sql
ALTER TABLE daily_logistics ADD COLUMN promised_at TIMESTAMPTZ;
ALTER TABLE daily_logistics ADD COLUMN completed_at TIMESTAMPTZ;
```

- Quick-add: optional "Promised by" time field.
- Logistics table shows a colour-coded status dot: green (completed on time),
  amber (pending, within window), red (overdue or late).
- EOD logistics section: on-time rate = `completed on time / total with promised_at`.

### 5.4 — Zone performance (analytics hook)

This feeds Phase 6. Backend:
```
GET /daily/analytics/logistics?range=7d&branch_id=X
  Returns: { by_date: [...], by_zone: [...], on_time_rate: X }
```

### Deliverables
- [ ] `staff` table seeded with existing drivers
- [ ] Named driver selector in logistics quick-add
- [ ] Customer name/phone on logistics entry
- [ ] `promised_at` / `completed_at` with SLA dot
- [ ] Per-driver EOD workload table
- [ ] Analytics endpoint for Phase 6

---

## Phase 6 — Analytics Upgrade

**Goal:** Turn the Traffic tab from a today-only dashboard into a full
management analytics suite with date ranges, trends, and cross-module
attribution.

### 6.1 — Date range selector

Replace the today-only Traffic tab with a range picker:
- Presets: Today, Yesterday, Last 7 days, Last 30 days, This month, Custom
- All KPI cards, charts, and tables update to the selected range.
- URL param: `?range=7d` or `?from=2026-11-01&to=2026-11-20`.

### 6.2 — Trend charts

**Leads over time:**
- Bar chart: leads per day, stacked by status (closed / pending / lost).
- Y-axis: count. X-axis: date. Colour: conversion rate heat (green → red).

**Sales over time:**
- Line chart: daily total sales with a rolling 7-day average overlay.

**Logistics volume:**
- Bar chart: pickups and deliveries per day, by zone.

**Hourly comparison:**
- Existing hourly visitors chart + yesterday's line in a dimmed colour.

### 6.3 — Attribution waterfall

New "Attribution" section in the Traffic tab:

```
Website Visitors → Leads → Closed Leads → Linked Sales (KES)
     1,240            43          12           KES 94,000
      100%          3.5%         28%
```

Data sourced from:
- `visitor_events` (existing) → unique sessions
- `daily_leads` → total and closed for the range
- `daily_leads.invoice_id` join → linked sales KES

Backend: `GET /daily/analytics/attribution?from=X&to=Y`

### 6.4 — Export

- "Export CSV" button on each analytics section.
- Backend: `GET /daily/export/{type}?from=X&to=Y&branch_id=Z`
  - `type`: `leads` | `expenses` | `logistics` | `sales` | `full`
  - Returns a CSV stream with appropriate headers.
- "Schedule report" (phase 2 of this): weekly email of key metrics to
  `branch_manager` email. Uses Resend/SendGrid.

### New backend endpoints

```
GET  /daily/analytics/leads?from=X&to=Y&branch_id=Z
GET  /daily/analytics/sales?from=X&to=Y&branch_id=Z
GET  /daily/analytics/logistics?from=X&to=Y&branch_id=Z
GET  /daily/analytics/attribution?from=X&to=Y&branch_id=Z
GET  /daily/export/{type}?from=X&to=Y&branch_id=Z
```

### Deliverables
- [ ] Date range picker on Traffic tab
- [ ] Leads trend chart
- [ ] Sales trend chart
- [ ] Logistics volume chart
- [ ] Attribution waterfall section
- [ ] CSV export for all data types

---

## Phase 7 — Real-time & Reliability

**Goal:** Make the module robust for multi-user concurrent use and resilient to
network outages during shift — a cashier logging a lead should never lose data
because the WiFi dropped for 10 seconds.

### 7.1 — Supabase Realtime

Subscribe to table changes for the active date and branch:

```typescript
supabase
  .channel(`daily-${dateStr}-${branchId}`)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_leads',
       filter: `daily_report_id=eq.${reportId}` }, handleLeadChange)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_logistics', ... }, handleLogisticsChange)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_expenses', ... }, handleExpenseChange)
  .subscribe()
```

**Conflict resolution:** optimistic local updates + server reconciliation.
If the server returns a different shape than the optimistic update (another
admin edited the same row), replace the local version silently.

### 7.2 — Offline write queue

```typescript
// lib/writeQueue.ts
interface QueuedWrite {
  id: string;
  endpoint: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  body: unknown;
  timestamp: number;
}
```

- On mutation failure (network error, not a 4xx), push to `localStorage` queue.
- On reconnect, replay queue in FIFO order.
- Show "X pending changes" banner while offline or replaying.
- If a queued write returns a 4xx on replay (e.g. day was locked in the meantime),
  mark it as failed and show a dismissible error per item.

### 7.3 — Connection status indicator

Persistent indicator in the Daily Ops header bar (right side, next to Lock Day):

```
● Live    (green dot, last synced 14:32:01)
● Reconnecting...  (amber, spinning)
● Offline  (red)
```

Logic:
- Green: Realtime channel status = `SUBSCRIBED` and last API call succeeded.
- Amber: Supabase Realtime is reconnecting.
- Red: Last API call failed AND navigator.onLine = false.

### 7.4 — Auto-retry on load failure

If the initial page load fails (API down), show a retry button with
exponential back-off (5s → 10s → 30s), not just a static error state.

### Deliverables
- [ ] Realtime subscription for leads, logistics, expenses
- [ ] Optimistic update + server reconciliation
- [ ] `writeQueue.ts` with localStorage persistence
- [ ] Offline banner with pending count
- [ ] Failed replay item list
- [ ] Connection status indicator in header
- [ ] Auto-retry on initial load failure

---

## Phase 8 — EOD Report 2.0

**Goal:** A polished, branded, distributable end-of-day report that management
can receive automatically without anyone manually generating it.

### 8.1 — PDF export (real)

Replace the `window.open` print-window hack with `@react-pdf/renderer`:

```
admin/app/(app)/daily/components/EodPdf.tsx
  - Branded header with logo and business name
  - Financial summary cards
  - Payments ledger table
  - Expenses table with category subtotals
  - Cash drawer reconciliation
  - Leads snapshot with channel breakdown
  - Logistics snapshot with driver summary
  - Audit stamp: "Generated by [name] at [time]"
```

Download triggers a client-side PDF generation and direct download — no print
dialog, no new window.

### 8.2 — Email delivery

```
POST /daily/report/{date}/send-eod
  body: { recipient_ids: UUID[], message?: string }
  - branch_manager+ only
  - generates EOD summary (same data as the existing EOD endpoint)
  - renders a plain-text + HTML email body
  - attaches the PDF
  - sends via Resend (or SendGrid)
```

UI: "Send Report" button in EOD tab → modal with:
- Recipient selector (admin users on the branch)
- Optional message field
- Preview of what will be sent

**Auto-send on Lock Day:** when a `branch_manager` locks the day, optionally
auto-send the EOD to configured recipients. Opt-in per branch in branch settings.

### 8.3 — Historical EOD archive

New page: `/daily/archive`

- Calendar grid view: each day is a cell.
- Cell states: locked (green), open/has-data (amber), no data (grey).
- Click any cell → full read-only EOD report for that date.
- Filter by branch (super_admin only).
- Month navigation with prev/next arrows.

Backend:
```
GET /daily/archive?branch_id=X&year=2026&month=11
  Returns: [{ date, status, total_sales, bill_count, lead_count }]
```

### 8.4 — Day comparison in EOD

EOD report header shows three comparison columns for every KPI:

| KPI | Today | Yesterday | Same day last week |
|---|---|---|---|
| Total Sales | KES 84,000 | KES 71,000 (+18%) | KES 68,000 (+24%) |
| Leads | 43 | 38 (+13%) | 29 (+48%) |
| Conversion | 28% | 31% (−3pp) | 24% (+4pp) |

Backend: `GET /daily/report/{date}/eod?compare=true` — adds `yesterday` and
`last_week` objects to the response.

### Deliverables
- [ ] `EodPdf.tsx` using `@react-pdf/renderer`
- [ ] Direct download (no print dialog)
- [ ] Send EOD email endpoint
- [ ] Send Report UI modal
- [ ] Auto-send on lock (opt-in branch setting)
- [ ] `/daily/archive` page with calendar grid
- [ ] Day comparison table in EOD report

---

## Phase 9 — Staffing & Shift Notes

**Goal:** Give operations managers a complete record of who was on shift, what
they handled, and any incidents that need follow-up.

### 9.1 — Shift notes

```sql
ALTER TABLE daily_reports ADD COLUMN shift_notes TEXT;
```

- Free-text field on the Operations tab.
- Rendered at the top of the EOD report.
- Editable any time the day is open; read-only after lock.

### 9.2 — Staff on duty

```sql
CREATE TABLE daily_staff_on_duty (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id   UUID NOT NULL REFERENCES daily_reports(id) ON DELETE CASCADE,
  staff_id    UUID NOT NULL REFERENCES staff(id),
  role_today  TEXT,
  shift_start TIME,
  shift_end   TIME,
  created_at  TIMESTAMPTZ DEFAULT now()
);
```

UI on Operations tab: "Staff on duty" card.
- Quick-add: pick from `staff` table, set role and optional shift times.
- Shows as a list of avatar chips with name + role.
- Shown in the EOD report footer.

### 9.3 — Incident log

```sql
CREATE TABLE daily_incidents (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id    UUID NOT NULL REFERENCES daily_reports(id) ON DELETE CASCADE,
  type         TEXT NOT NULL,  -- 'complaint' | 'theft' | 'equipment' | 'safety' | 'other'
  description  TEXT NOT NULL,
  severity     TEXT NOT NULL DEFAULT 'low',  -- 'low' | 'medium' | 'high'
  resolved     BOOLEAN DEFAULT false,
  resolved_by  UUID REFERENCES admin_users(id),
  resolved_at  TIMESTAMPTZ,
  created_by   UUID REFERENCES admin_users(id),
  created_at   TIMESTAMPTZ DEFAULT now()
);
```

UI: "Incident Log" section on Operations tab, collapsed by default.
- Quick-add: type dropdown, severity, description, resolve toggle.
- **Carry-forward:** unresolved incidents from yesterday appear as a banner at
  the top of today's Operations tab with a "Resolve" button.
- Shown in EOD report with a dedicated "Incidents" section.

### 9.4 — Staff `staff` table (shared with Phase 5)

If Phase 5 was not built first, create `staff` here.

### Database additions
```sql
-- supabase/040_staffing.sql (or merged into 037 from Phase 5)
ALTER TABLE daily_reports ADD COLUMN shift_notes TEXT;

CREATE TABLE daily_staff_on_duty (...);
CREATE TABLE daily_incidents (...);
```

### New backend endpoints
```
GET  /daily/report/{date}/staff-on-duty
POST /daily/report/{date}/staff-on-duty
DELETE /daily/staff-on-duty/{id}

GET  /daily/report/{date}/incidents
POST /daily/report/{date}/incidents
PATCH /daily/incidents/{id}       -- resolve / update
DELETE /daily/incidents/{id}

GET  /daily/incidents/open?branch_id=X  -- all unresolved incidents across dates
```

### Deliverables
- [ ] `shift_notes` field on Operations tab and in EOD
- [ ] Staff on duty card with quick-add
- [ ] Incident log with carry-forward
- [ ] All staffing endpoints live
- [ ] EOD report staffing and incident sections

---

## Database Migration Plan

Migrations to be applied in order. Each is idempotent (uses `IF NOT EXISTS`
and `IF NOT EXISTS` column guards).

| File | Phase | Contents |
|---|---|---|
| `033_v2_foundation.sql` | 1 | bookings.paid_at, indexes |
| `034_roles.sql` | 2 | branches, admin_users.role/.branch_id, daily_audit_log |
| `035_lead_intelligence.sql` | 3 | daily_leads.follow_up_at/.assigned_to, daily_lead_events |
| `036_cash_expenses.sql` | 4 | daily_expenses.category/.receipt_url, daily_reports.petty_cash_*/currency_code |
| `037_staff.sql` | 5+9 | staff, daily_logistics.driver_id/.customer_*/sla columns |
| `038_logistics_sla.sql` | 5 | daily_logistics.promised_at/.completed_at |
| `039_eod_v2.sql` | 8 | daily_reports.shift_notes (if not in 040) |
| `040_staffing.sql` | 9 | daily_staff_on_duty, daily_incidents |

---

## API Endpoint Summary (new in v2)

```
# Phase 2 — Roles
POST   /daily/report/{date}/unlock
GET    /daily/report/{date}/audit

# Phase 3 — Leads
GET    /daily/leads/{id}                        full detail + events
GET    /daily/leads/follow-ups                  cross-date follow-ups for branch

# Phase 5 — Logistics
GET    /daily/analytics/logistics               range-based logistics analytics

# Phase 6 — Analytics
GET    /daily/analytics/leads
GET    /daily/analytics/sales
GET    /daily/analytics/attribution
GET    /daily/export/{type}

# Phase 7 — Realtime (client-side only, no new REST endpoints)

# Phase 8 — EOD 2.0
GET    /daily/report/{date}/eod?compare=true    adds yesterday + last_week
POST   /daily/report/{date}/send-eod
GET    /daily/archive

# Phase 9 — Staffing
GET    /daily/report/{date}/staff-on-duty
POST   /daily/report/{date}/staff-on-duty
DELETE /daily/staff-on-duty/{id}
GET    /daily/report/{date}/incidents
POST   /daily/report/{date}/incidents
PATCH  /daily/incidents/{id}
DELETE /daily/incidents/{id}
GET    /daily/incidents/open
```

---

## Decisions & Open Questions

### Resolved decisions

#### Admin account model — RESOLVED 2026-11-20

The admin system uses **email as the login identifier** (not username), and all
admin emails must belong to the `fixit-bluetechnology.co.ke` domain. Any email
that does not end with `@fixit-bluetechnology.co.ke` is rejected at both the
backend validation layer and the frontend form before the request is ever sent.

**Account structure:**

| Account | Email | Role | Notes |
|---|---|---|---|
| Super admin | `admin@fixit-bluetechnology.co.ke` | `superadmin` | At most one |
| Staff admin | `{name}@fixit-bluetechnology.co.ke` | `admin` | At most 2 |

There will never be more than 3 admin accounts total (1 superadmin + 2 admins).
If a 4th is attempted, the backend rejects it with a clear error message.

**Credentials are not hardcoded.** The initial superadmin seed reads from
environment variables at first-run time. No password or email ever appears in
any committed file. The existing `024_seed_admin.sql` (which has a hardcoded
bcrypt hash) is superseded by a startup script that reads from env.

**2FA:** architected but not activated. The `admins` table will have a
`totp_secret TEXT` column (nullable). When null, auth is email + password only.
When set, the login flow gains a second step. This column is added in the Phase
2 migration but left null for all accounts until 2FA is explicitly enabled.
The superadmin will be the first account to have 2FA enabled when that phase
arrives.

**Token lifespan:** 8 hours for all admin roles (unchanged).

**Password policy (enforced at backend):**
- Minimum 12 characters
- At least one uppercase, one lowercase, one digit, one special character
- Cannot be the same as the previous password

**`.gitignore` policy:**
- Root `.gitignore` already covers `.env`, `backend/.env`, `admin/.env.local`.
- A pre-commit hook (documented below) adds a hard stop to prevent any file
  containing a known secret pattern from being committed.
- `.env.example` files in each package are the canonical source of truth for
  which variables are required. They contain only placeholder values, never
  real credentials.

**New env variables for the admin account system (in `backend/.env`):**

```
# ── Admin bootstrap (read once at first-run seed; never commit real values) ──
ADMIN_SUPER_EMAIL=admin@fixit-bluetechnology.co.ke
ADMIN_SUPER_PASSWORD=<set-this-in-env-only>
ADMIN_SUPER_FULLNAME=BlueTech Super Admin
ADMIN_DOMAIN=fixit-bluetechnology.co.ke
ADMIN_MAX_ACCOUNTS=3
```

The backend startup script checks whether the superadmin row exists; if not,
it inserts it using these env values. This runs once and is idempotent.

#### Report timezone — RESOLVED 2026-11-20

All daily report date boundaries follow **Africa/Nairobi (EAT, UTC+3)**. A
sale at 23:55 EAT on 20 November is on the 20 November report, not the 21st.

Implementation:
- Backend EOD queries convert DB timestamps to EAT before the date comparison:
  ```sql
  WHERE (created_at AT TIME ZONE 'Africa/Nairobi')::date = :report_date
  ```
- `get_or_create_report` determines "today" in EAT, not UTC.
- The `report_date` column stores the **EAT calendar date** (a plain `DATE`
  with no timezone), so there is no ambiguity at read time.
- The `carry_forward` logic (yesterday's `counted_cash`) computes yesterday as
  `report_date - 1` on the EAT date — already correct since it uses the stored
  date value, not `datetime.utcnow()`.

---

### Open questions (still pending)

| # | Question | Affects | Decision needed |
|---|---|---|---|
| OQ2 | Which email provider — Resend or SendGrid? | Phase 8 | Needed for EOD email |
| OQ3 | Auto-send EOD on lock — opt-in per branch or global default? | Phase 8 | Product decision |
| OQ4 | Expense receipt storage bucket — public or signed URLs? | Phase 4 | Security decision |
| OQ5 | Should `admin` role see cash figures and EOD, or only `superadmin`? | Phase 2 | Product decision |
| OQ6 | Are drivers tracked anywhere already, or is `staff` a fresh table? | Phase 5 | Check DB before migration |
| OQ7 | Offline queue: if day locked while writes queued, show error or discard silently? | Phase 7 | Product decision |

---

## Git & Secret Hygiene

The following rules apply to this repo. They are not aspirational — they are
enforced at commit time.

### What is in `.gitignore` (already present)
```
.env
.env.*
backend/.env
backend/.env.production
admin/.env.local
client/.env
```

### Pre-commit hook (to add — see below)

A `.git/hooks/pre-commit` script that blocks any commit containing patterns
that look like real secrets. Add this to the repo and make it executable:

```bash
#!/usr/bin/env bash
# Block commits that look like they contain real secrets.
# Patterns: bcrypt hashes, JWT secrets, Supabase keys, Paystack keys, M-Pesa keys.
PATTERNS=(
  '\$2b\$'               # bcrypt hash
  'eyJhbGciOiJIUzI1'     # JWT (base64 header)
  'sbp_'                 # Supabase service key prefix
  'sk_live_'             # Paystack live secret key
  'sk_test_'             # Paystack test secret key
  'MPESA_PASSKEY='       # M-Pesa passkey assignment
  'ADMIN_SUPER_PASSWORD=' # admin bootstrap password
)

for pattern in "${PATTERNS[@]}"; do
  if git diff --cached | grep -qE "$pattern"; then
    echo "❌ Commit blocked: possible secret detected matching pattern: $pattern"
    echo "   Review your staged changes and remove any real credentials."
    exit 1
  fi
done
exit 0
```

Install:
```bash
cp scripts/pre-commit .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

The hook lives at `scripts/pre-commit` (committed) and must be installed
locally by each developer. It is not enforced by git automatically — that is a
known limitation of local hooks. A CI-level secret scan (e.g. GitHub secret
scanning or `gitleaks`) should be added when the repo moves to GitHub Actions.

### `.env.example` discipline

Every package that uses environment variables has a `.env.example` file. Rules:
1. Every variable the package needs must appear in `.env.example`.
2. `.env.example` values are always placeholders (`your_value_here`, `change_me`, etc).
3. When adding a new env variable to any package, update `.env.example` in the
   same commit — never add a variable silently.
4. `.env.example` is the onboarding doc. A new developer should be able to run
   the system by copying `.env.example` → `.env` and filling in the blanks.

---

## What to Build First

The recommended sequence, optimised for immediate value and unblocking later
phases. Phases 1 and 2 are prerequisites for everything else.

```
Week 1
  Day 1:    Phase 1 — Architecture (type-safe frontend, file split, query fixes, Cash tab bug)
  Day 2:    Phase 1 continued + migration 033 applied to prod
  Day 3:    Phase 2 — Domain-validated admin model, roles, branches, audit log, env bootstrap
  Day 4:    Phase 2 continued + migration 034 applied, seed verified
  Day 5:    Phase 3 partial — Lead notes UI, search/filter bar (quick daily-use wins)

Week 2
  Day 1–2:  Phase 3 complete — slide-out panel, follow-up scheduling, smart attribution
  Day 3:    Phase 4 — Cash/expense power-ups (categories, receipt upload, petty cash)
  Day 4:    Phase 7 — Realtime subscriptions + offline write queue
  Day 5:    Phase 5 — Logistics intelligence (drivers, SLA, customer linkage)

Week 3
  Day 1–2:  Phase 6 — Analytics upgrade (date ranges, trend charts, attribution waterfall, CSV export)
  Day 3–4:  Phase 8 — EOD 2.0 (real PDF, email delivery, archive calendar, day comparison)
  Day 5:    Phase 9 — Staffing & shift notes (shift log, staff on duty, incident log)
```

OQ2 (email provider) must be resolved before Week 3 Day 3 (Phase 8).
OQ5 (admin role cash visibility) must be resolved before Day 3 of Week 1 (Phase 2).

---

_This document is updated after each phase completes. Record actual completion
dates, any scope changes, and final decisions on open questions in this section._

### Phase completion log

| Phase | Planned | Completed | Notes |
|---|---|---|---|
| 1 | Week 1 Day 1–2 | — | — |
| 2 | Week 1 Day 3–4 | — | — |
| 3 | Week 1 Day 5 + Week 2 Day 1–2 | — | — |
| 4 | Week 2 Day 3 | — | — |
| 5 | Week 2 Day 5 | — | — |
| 6 | Week 3 Day 1–2 | — | — |
| 7 | Week 2 Day 4 | — | — |
| 8 | Week 3 Day 3–4 | — | — |
| 9 | Week 3 Day 5 | — | — |
