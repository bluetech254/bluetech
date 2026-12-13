# Fixit Blue Technology — Full System Documentation

**Last updated:** December 2026  
**Git HEAD:** `554c17f`  
**Repo:** https://github.com/bluetech254/bluetech  

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Infrastructure & Deployment](#2-infrastructure--deployment)
3. [Database](#3-database)
4. [Backend API](#4-backend-api)
5. [Admin Panel](#5-admin-panel)
6. [Client Storefront](#6-client-storefront)
7. [Payments Service](#7-payments-service)
8. [Daily Ops Module — Full Reference](#8-daily-ops-module--full-reference)
9. [Authentication](#9-authentication)
10. [Environment Variables](#10-environment-variables)
11. [Deploy Runbook](#11-deploy-runbook)
12. [Known Gaps & Next Steps](#12-known-gaps--next-steps)

---

## 1. System Overview

Fixit Blue Technology is a Nairobi-based electronics repair and retail shop. The platform covers:

- **Client storefront** — product catalogue, repair bookings, cart, payments, loyalty points, reviews
- **Admin panel** — internal ops dashboard: orders, bookings, devices, customers, analytics, and the Daily Ops module
- **Backend API** — unified FastAPI service serving both apps
- **Payments service** — isolated FastAPI microservice for PayHero/Payhero STK push
- **Daily Ops** — the operational core: lead tracking, logistics, cash/expenses, EOD reports, incidents, analytics

Traffic flow:

```
Browser / Mobile
      │
      ▼
Cloudflare (CDN + TLS + Tunnel)
      │
      ▼
bluetech-proxy  (nginx:1.27, port 8090 on host)
      │
      ├── fixit-bluetechnology.co.ke / www  →  bluetech-client  (Vite/React, nginx)
      ├── admin.fixit-bluetechnology.co.ke   →  bluetech-admin   (Next.js static, nginx)
      ├── api.fixit-bluetechnology.co.ke     →  bluetech-api     (FastAPI, uvicorn :8000)
      └── pay.fixit-bluetechnology.co.ke     →  payments-api     (FastAPI, uvicorn :8001)
```

---

## 2. Infrastructure & Deployment

### Server

| Item | Value |
|------|-------|
| Host | `mayday@100.96.139.83` |
| OS | Linux |
| Compose project dir | `~/bluetech/prod/` |
| Compose file | `~/bluetech/prod/docker-compose.yml` |
| Env file | `~/bluetech/prod/.env` |
| DB backups | `~/bluetech/prod/backups/` |

### Containers

| Container | Image | Exposes | Restart |
|-----------|-------|---------|---------|
| `bluetech-db` | postgres:16-alpine | 5432 (internal) | unless-stopped |
| `payments-db` | postgres:16-alpine | 5432 (internal) | unless-stopped |
| `bluetech-api` | built `./api` | 8000 (internal) | unless-stopped |
| `payments-api` | built `./payments` | 8001 (internal) | unless-stopped |
| `bluetech-client` | built `./client` | 80 (internal) | unless-stopped |
| `bluetech-admin` | built `./admin` | 80 (internal) | unless-stopped |
| `bluetech-proxy` | nginx:1.27-alpine | 127.0.0.1:8090:80 | unless-stopped |
| `bluetech-tunnel` | cloudflare/cloudflared | — | unless-stopped |

All containers are on Docker network `bluetech-net` (external, pre-created).

### Proxy (nginx)

File: `~/bluetech/prod/nginx/default.conf`  
Also tracked in repo at: `deploy/nginx/prod-default.conf`

Hostname routing:

| `server_name` | Upstream variable | Resolves to |
|---|---|---|
| `fixit-bluetechnology.co.ke`, `www.*` | `$client_up` | `bluetech-client:80` |
| `admin.fixit-bluetechnology.co.ke` | `$admin_up` | `bluetech-admin:80` |
| `api.fixit-bluetechnology.co.ke` | `$api_up` | `bluetech-api:8000` |
| `pay.fixit-bluetechnology.co.ke` | `$pay_up` | `payments-api:8001` |
| `_` (default) | — | 404 |

**Important:** upstreams use nginx `map` variables (`proxy_pass http://$api_up`) so nginx re-resolves container IPs via the Docker DNS resolver (`127.0.0.11`, TTL 10s) on every request. This prevents stale-IP 502s after container rebuilds. **After any container rebuild, restart the proxy:**

```bash
docker restart bluetech-proxy
```

### Build contexts on server

| Container | Build context path |
|---|---|
| `api` | `~/bluetech/prod/api/` |
| `admin` | `~/bluetech/prod/admin/` |
| `client` | `~/bluetech/prod/client/` |
| `payments` | `~/bluetech/prod/payments/` |

The server build contexts are synced from the repo with rsync — **they are not git clones**. The `client/Dockerfile` and `client/nginx.conf` are server-only files that are now tracked in the repo root `client/` directory to prevent accidental deletion during future syncs.

---

## 3. Database

Single PostgreSQL 16 instance (`bluetech-db`), database name `bluetech`.

### All tables

| Table | Rows (approx) | Purpose |
|-------|--------------|---------|
| `users` | — | Customer accounts (email/phone login) |
| `admins` | 1+ | Admin accounts (email login, role-based) |
| `branches` | 1 | Business branches (Nairobi CBD seeded) |
| `products` | — | Product catalogue |
| `product_sections` | — | Homepage product sections |
| `section_products` | — | Products in each section |
| `repair_services` | — | Repair service catalogue |
| `service_pricing` | — | Per-device pricing for services |
| `orders` | — | Customer product orders |
| `order_items` | — | Line items within orders |
| `bookings` | — | Repair booking appointments |
| `delivery_zones` | — | Delivery coverage zones with fees |
| `device_brands` | — | Device brand catalogue |
| `device_models` | — | Device model catalogue |
| `points_ledger` | — | Loyalty points earn/spend history |
| `reviews` | — | Product and service reviews (1–5 stars) |
| `contact_messages` | — | Contact form submissions |
| `callback_requests` | — | "Call me back" requests |
| `customer_profiles` | — | CRM — auto-created from orders/bookings/leads/contacts |
| `visitor_sessions` | — | Anonymous visitor tracking |
| `page_views` | — | Page view events |
| `cart_events` | — | Add-to-cart / checkout funnel events |
| `service_wishlist_events` | — | Service interest signals |
| `link_clicks` | — | `/go/{slug}` tracking link clicks |
| `link_destinations` | — | Tracking link slug → destination URL |
| `daily_reports` | 13 | One row per operating day |
| `daily_leads` | — | Leads logged per day |
| `daily_logistics` | — | Pickup/delivery movements per day |
| `daily_expenses` | — | Expenses recorded per day |
| `daily_audit_log` | — | Audit trail for every daily ops mutation |
| `daily_incidents` | 1 | Incidents logged per day |
| `audit_log` | — | General admin audit log |
| `admin_audit_log` | — | Admin account change audit |

### Key column details

**`daily_leads`**

| Column | Type | Constraint |
|--------|------|-----------|
| `channel` | text | `call`, `whatsapp`, `walk_in` |
| `source` | text | `google`, `google_maps`, `website`, `instagram`, `facebook`, `tiktok`, `youtube`, `threads`, `referral`, `other`, `unknown` |
| `status` | text | `pending`, `closed`, `lost`, `scheduled` |
| `follow_up_at` | timestamptz | nullable — scheduled follow-up datetime |
| `assigned_to` | uuid → admins | nullable |
| `sale_detail` | text | what was sold/booked when closed |

**`daily_logistics`**

| Column | Type | Constraint |
|--------|------|-----------|
| `movement_type` | text | `pickup`, `delivery` |
| `fulfillment_by` | text | `us`, `not_us` |
| `driver_name` | text | nullable — named driver |
| `customer_name` | text | nullable |
| `customer_phone` | text | nullable |

**`daily_expenses`**

| Column | Type | Constraint |
|--------|------|-----------|
| `payment_method` | text | `cash`, `card`, `transfer` |
| `category` | text | `transport`, `supplies`, `utilities`, `staff`, `maintenance`, `marketing`, `other` |

**`daily_reports`**

| Column | Type | Notes |
|--------|------|-------|
| `status` | text | `open`, `closed` |
| `shift_notes` | text | nullable — shift handover notes |
| `staff_on_duty` | text | nullable — who was working |
| `opening_cash` | numeric | auto-carried from yesterday's `counted_cash` |

**`daily_incidents`**

| Column | Type | Constraint |
|--------|------|-----------|
| `severity` | text | `low`, `medium`, `high` |
| `resolved` | boolean | default false |
| `resolved_at` / `resolved_by` / `resolution_note` | — | set on resolve |

### Database functions & triggers

| Function | Trigger | Effect |
|----------|---------|--------|
| `trg_customer_from_order` | AFTER INSERT on `orders` | Upserts `customer_profiles` row |
| `trg_customer_from_booking` | AFTER INSERT on `bookings` | Upserts `customer_profiles` row |
| `trg_customer_from_lead` | AFTER INSERT on `daily_leads` | Upserts `customer_profiles` row |
| `trg_customer_from_contact` | AFTER INSERT on `contact_messages` | Upserts `customer_profiles` row |
| `set_booking_paid_at` | BEFORE UPDATE on `bookings` | Sets `paid_at` when `final_payment_status` transitions to `paid` |
| `update_updated_at_column` | Various | Keeps `updated_at` current |
| `normalize_phone` | — | Normalises phone number format |
| `upsert_customer_profile` | — | Called by all four customer triggers |

### Migration files

All migrations are in `supabase/` and are **idempotent** (safe to re-run). Applied in order:

```
001 — initial schema
002 — RLS policies (Supabase-only, skip on Postgres)
003/004 — seed products + services
006 — admins table
007/019 — RLS fixes
008 — customers table
009 — product sections
010 — M-Pesa columns
011 — referral points
012 — admin audit + stock
013 — booking payment columns
014 — contact messages
015 — booking commitment fee
016 — points atomic increment
017/018 — device brands/models + seed
020 — missing indexes
021 — account lockout
022 — Paystack columns
023 — user auth columns
024/025 — seed admin, superadmin role
026 — user column type fixes
027 — booking internal notes
028 — remove estimated price
029 — booking pickup fee
030 — daily ops tables (reports/leads/logistics/expenses)
031 — link tracking
032 — customer profiles + triggers
033 — visitor tracking
034 — cart events
035 — service wishlist
036 — callback requests
037 — lead sale_detail
038 — reviews table
039 — v2 foundation: bookings.paid_at, indexes, branches, admins.branch_id/totp_secret, daily_audit_log
040 — daily_expenses.category
041 — daily_leads.follow_up_at / assigned_to, daily_logistics.customer_name/phone
042 — daily_logistics.driver_name
043 — daily_reports.shift_notes/staff_on_duty, daily_incidents table
044 — prod alignment: all 040-043 columns + constraint fixes + reviews (idempotent omnibus)
```

---

## 4. Backend API

**Stack:** Python 3.11, FastAPI 0.141, uvicorn, psycopg2 (PostgreSQL direct), Pydantic v2  
**Base URL (prod):** `https://api.fixit-bluetechnology.co.ke`  
**OpenAPI docs:** `https://api.fixit-bluetechnology.co.ke/openapi.json`  
**Source:** `backend/app/`

### Router modules

| Module | Prefix | Auth | Purpose |
|--------|--------|------|---------|
| `auth` | `/api/v1/auth` | Public/JWT | Customer login, register, password reset |
| `admin_auth` | `/api/v1/admin/auth` | Public/Admin JWT | Admin login, create admin, change password, list admins |
| `products` | `/api/v1/products` | Public | Product catalogue, search, sections |
| `orders` | `/api/v1/orders` | Customer JWT | Place order, order history |
| `bookings` | `/api/v1/bookings` | Customer JWT | Book repairs, booking status |
| `payments` | `/api/v1/payments/mpesa` | Webhook | M-Pesa Daraja STK push + callback |
| `services_catalog` | `/api/v1/repair-services` | Public | Service categories, pricing |
| `reviews` | `/api/v1/reviews` | Customer JWT | Submit, read, delete reviews |
| `delivery` | `/api/v1/delivery-zones` | Public | Delivery zones and fees |
| `tracking` | — | Public | Visitor/page/cart event tracking |
| `admin_ops` | `/api/v1/admin` | Admin JWT | Dashboard, orders, bookings, stock alerts |
| `devices` | `/api/v1/devices` | Public/Admin | Device brand/model catalogue |
| `contact` | `/api/v1/contact` | Public | Contact form submission |
| `places` | `/api/v1/places` | Public | Google Maps Places autocomplete proxy |
| `daily` | `/api/v1/daily` | Admin JWT | Daily Ops module (see section 8) |
| `link_tracking` | `/api/v1` | Public/Admin | `/go/{slug}` redirects + click counts |
| `customers` | `/api/v1/customers` | Admin JWT | CRM — customer profiles, 360 view |
| `analytics` | `/api/v1/analytics` | Admin JWT | Visitor summary, callbacks |
| `points` | — | Customer JWT | Loyalty points balance and ledger |
| `notifications` | — | Admin JWT | Push notifications |

### CORS origins (prod)

```
https://fixit-bluetechnology.co.ke
https://www.fixit-bluetechnology.co.ke
https://admin.fixit-bluetechnology.co.ke
http://localhost:3000
http://localhost:3001
```

### Admin authentication

- Login field: **email** (not username)
- Domain enforced: all admin emails must end with `@fixit-bluetechnology.co.ke` (set via `ADMIN_EMAIL_DOMAIN` env var, falls back to `fixit-bluetechnology.co.ke`)
- Max 3 admin accounts total (1 superadmin + 2 admins), enforced at account creation
- JWT lifetime: 8 hours
- Roles: `superadmin`, `admin`
- Superadmin capabilities beyond admin: unlock closed days, delete leads, deactivate admins

### Key dependencies

```
fastapi==0.141.1
uvicorn[standard]==0.30.0
pydantic-settings==2.5.2
bcrypt==4.3.0
python-jose[cryptography]==3.4.0
psycopg2-binary==2.9.9
reportlab==4.2.5      # EOD PDF generation
requests==2.33.0      # Resend email delivery
```

---

## 5. Admin Panel

**Stack:** Next.js 14, TypeScript, Tailwind CSS, static export  
**URL (prod):** `https://admin.fixit-bluetechnology.co.ke`  
**Source:** `admin/`  
**Build:** `npm run build` → static HTML export in `out/`

### Pages / Routes

| Route | Purpose |
|-------|---------|
| `/login` | Email + password login |
| `/` | Dashboard — revenue, stock alerts, quick stats |
| `/daily` | Daily Ops (see section 8) |
| `/daily/archive` | EOD archive calendar — month view, day detail panel |
| `/orders` | Order list and detail |
| `/repairs` | Repair booking list and detail |
| `/products` | Product catalogue management |
| `/services` | Repair services management |
| `/catalogue` | Combined products + services |
| `/customers` | CRM — customer profiles, 360 view |
| `/analytics` | Visitor analytics, conversion funnel |
| `/revenue` | Revenue breakdown |
| `/transactions` | Payment transaction log |
| `/admins` | Admin account management (superadmin only) |
| `/audit-log` | Daily ops audit trail |
| `/devices` | Device brand/model catalogue |
| `/zones` | Delivery zone management |
| `/loyalty` | Loyalty points overview |
| `/notifications` | Push notification sender |
| `/receipt` | Receipt viewer |

### API client

`admin/lib/api.ts` — single `adminApi` object with typed methods for every endpoint.

Notable features added in v2:
- **Offline write queue** — daily ops mutations that fail offline are queued in `localStorage` (key `bt_daily_write_queue`, max 50 entries) and auto-flushed on reconnect
- **Auto-retry** — 3 attempts with 400ms/800ms backoff on transient network failures for all requests
- `dailyDownloadEodPdf(date)` — fetches PDF and triggers browser download
- `formatCurrency(n, code)` / `formatKES(n)` — formatting helpers

### Build-time env vars (baked into static build)

| Var | Value (prod) |
|-----|-------------|
| `NEXT_PUBLIC_API_URL` | `https://api.fixit-bluetechnology.co.ke` |
| `NEXT_PUBLIC_BUSINESS_NAME` | `Fixit Blue Technology` |
| `NEXT_PUBLIC_BUSINESS_ADDRESS` | `Nairobi CBD` |
| `NEXT_PUBLIC_BUSINESS_EMAIL` | `info@fixit-bluetechnology.co.ke` |
| `NEXT_PUBLIC_BUSINESS_PHONE` | `+254 707 454182` |

---

## 6. Client Storefront

**Stack:** React 18, TypeScript, Vite, Tailwind CSS  
**URL (prod):** `https://fixit-bluetechnology.co.ke`  
**Source:** `client/`  
**Build:** `npm run build` → static dist in `dist/`

### Key features

- Product catalogue, search, cart, checkout
- Repair booking flow with device/service selection, Google Maps address, commitment fee
- Customer account: login, order history, loyalty points, reviews
- PayHero STK Push payments
- Tracking links at `/go/{slug}` → redirects + click counting in admin
- Reviews on products and services (1–5 stars, 5–1000 char comment)

### Build-time env vars

| Var | Value (prod) |
|-----|-------------|
| `VITE_API_BASE_URL` | `https://api.fixit-bluetechnology.co.ke/api/v1` |
| `VITE_APP_NAME` | `BlueTech` |
| `VITE_PAYMENTS_API_URL` | `https://pay.fixit-bluetechnology.co.ke` |

---

## 7. Payments Service

**Stack:** FastAPI (isolated microservice)  
**URL (prod):** `https://pay.fixit-bluetechnology.co.ke`  
**Source:** `payments/`  
**Gateway:** PayHero (STK push, channel ID `14956`)

Handles payment initiation and callbacks independently of the main API. Has its own Postgres database (`payments-db`, db name `payments`).

---

## 8. Daily Ops Module — Full Reference

The Daily Ops tab is the operational core used by staff every day. It is a full v2 build.

### Access

Admin panel → **Daily Ops** (`/daily`)  
Requires admin or superadmin JWT.

### Concepts

- One `daily_report` row per calendar day (Africa/Nairobi EAT timezone)
- If no report exists for a date, one is auto-created on first access with `opening_cash` carried forward from yesterday's `counted_cash`
- Days can be **locked** (closed) by admins and **unlocked** by superadmins only
- All mutations are written to `daily_audit_log`

### Tabs

#### Operations
Summary dashboard for the current day:
- Financial KPI cards (from EOD): total sales, cash in, card in, expected cash, expense total, variance
- Lead conversion funnel chip strip
- Logistics pickup/delivery chip strip
- **Upcoming Follow-ups card** — leads with `status=scheduled` and `follow_up_at` within 24h or overdue (amber = upcoming, red = overdue)
- **Shift Details panel** — editable `staff_on_duty` and `shift_notes` fields saved to `daily_reports`
- **Incident Log** — log incidents with severity (low/medium/high), resolve/re-open inline
- **Carry-forward panel** — unresolved incidents from previous days shown at the top with their original date
- Link clicks today (per tracking slug)
- Expenses quick view (first 5)
- "View Full EOD Report" button

#### Leads
Tracks inbound leads per day:

- **Channels:** Call, WhatsApp, Walk-in
- **Sources:** Google, Google Maps, Website, Instagram, Facebook, TikTok, YouTube, Threads, Referral, Other, Unknown
- **Statuses:** `pending` → `closed` / `lost` / `scheduled`
- Quick-add form: channel, source, quantity (batch add), customer name, phone, notes
- **Search + filter bar** — filter by name/phone text and status pills
- **Close modal** — records `sale_detail` (what was sold) and links an invoice ID
- **Schedule modal** — sets `follow_up_at` datetime; row shows amber chip "Mon 14:30" (red if overdue)
- Grouped by channel, with per-channel and filtered counts

#### Logistics
Tracks pickup and delivery movements:

- Quick-add: type (pickup/delivery), driver (us/not_us), zone, quantity, **named driver**, **customer name**, **customer phone**
- **SLA dot** on each row (today only): green <3h since logged, amber <8h, red 8h+
- Driver input uses `<datalist>` with previously-used driver names as suggestions
- Summary strip: pickups/deliveries with us/not-us split
- Grouped by movement type → zone

#### Cash
Full cash reconciliation for the day:

- Opening cash (editable, carried from yesterday)
- Counted cash (editable)
- Expected cash = opening + cash sales − cash expenses
- Variance = counted − expected
- Expense entry form: vendor, reason, bill reference, **category** (transport/supplies/utilities/staff/maintenance/marketing/other), payment method (cash/card/transfer), amount
- Expense table with coloured **category pills**
- Category breakdown footer row in the table
- Payment method breakdown footer

#### EOD Report
Full end-of-day snapshot. Loads on demand (or auto on tab switch):

- **Action bar:** Refresh, Print/PDF (browser print), **Download PDF** (real PDF via reportlab), **Email Report** (Resend), Unlock Day (superadmin only)
- Financial stat cards: grand total, bills, cash/card/online breakdown
- **Day comparison table** (Today / Yesterday / Same day last week): total sales, bills, leads, closed, conversion %
- Payments ledger: orders + bookings paid today
- Expenses ledger with **category breakdown** (shown when 2+ categories used)
- Cash drawer reconciliation
- Unpaid bills
- Leads snapshot with channel breakdown
- **Logistics snapshot** with **per-driver workload** table
- **Incidents summary** with resolve status
- **Shift details** (staff on duty, shift notes)

#### Trends (Phase 6)
Date-range analytics tab:

- **Date range picker** with 7d / 14d / 30d / 90d quick presets (max 92 days)
- Range totals chips: sales, bills, leads, conversion %, logistics, expenses, link clicks
- **SVG bar charts** for sales per day, leads per day, logistics per day
- **Attribution waterfall:** link clicks → leads → closed leads → sales (KES)
- **CSV export** of all daily rows

#### Traffic
Existing link-click tracking view (per-slug click counts for today).

### EOD Archive (`/daily/archive`)
Separate page linked from the sidebar:

- Month navigator (prev/next)
- Calendar grid — each day cell is coloured: green (closed/locked), blue (open), grey (no report)
- Click any day to open a **detail panel** (slide-in) showing the full EOD snapshot for that day
- Fetches via `/api/v1/daily/archive?year=&month=`

### API endpoints

All require `Authorization: Bearer <admin_jwt>` header.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/daily/report/{date}` | Get or auto-create daily report |
| PATCH | `/api/v1/daily/report/{date}` | Update opening_cash, counted_cash, shift_notes, staff_on_duty |
| POST | `/api/v1/daily/report/{date}/lock` | Lock day (admin+) |
| POST | `/api/v1/daily/report/{date}/unlock` | Unlock day (superadmin only, requires reason) |
| GET | `/api/v1/daily/report/{date}/eod` | Full EOD snapshot. `?compare=true` adds day comparison |
| GET | `/api/v1/daily/report/{date}/eod/pdf` | Download EOD as PDF (reportlab) |
| POST | `/api/v1/daily/report/{date}/eod/email` | Send EOD email via Resend |
| GET | `/api/v1/daily/report/{date}/leads` | List leads for date |
| POST | `/api/v1/daily/report/{date}/leads` | Add lead(s) |
| PATCH | `/api/v1/daily/leads/{id}?date_str=` | Update lead status / follow_up_at / sale_detail |
| DELETE | `/api/v1/daily/leads/{id}?date_str=` | Delete lead (admin+) |
| GET | `/api/v1/daily/report/{date}/logistics` | List logistics entries |
| POST | `/api/v1/daily/report/{date}/logistics` | Add logistics entry |
| DELETE | `/api/v1/daily/logistics/{id}?date_str=` | Delete logistics entry (admin+) |
| GET | `/api/v1/daily/report/{date}/expenses` | List expenses |
| POST | `/api/v1/daily/report/{date}/expenses` | Add expense |
| DELETE | `/api/v1/daily/expenses/{id}?date_str=` | Delete expense (admin+) |
| GET | `/api/v1/daily/report/{date}/incidents` | List incidents for date |
| POST | `/api/v1/daily/report/{date}/incidents` | Log incident |
| PATCH | `/api/v1/daily/incidents/{id}?date_str=` | Resolve/re-open incident |
| GET | `/api/v1/daily/incidents/open` | All unresolved incidents across all days |
| GET | `/api/v1/daily/archive?year=&month=` | Archive summary for a calendar month |
| GET | `/api/v1/daily/analytics?start=&end=` | Per-day totals for date range (max 92 days) |
| GET | `/api/v1/daily/report/{date}/clicks` | Link-click counts for the date |

### EOD email setup (not yet active)

Add to `~/bluetech/prod/.env` and restart the api container:

```env
RESEND_API_KEY=re_xxxxxxxxxxxx
EOD_EMAIL_RECIPIENTS=manager@fixit-bluetechnology.co.ke,owner@fixit-bluetechnology.co.ke
EOD_EMAIL_FROM=EOD Reports <eod@fixit-bluetechnology.co.ke>
AUTOSEND_EOD_EMAIL=1   # optional — auto-sends when day is locked
```

---

## 9. Authentication

### Customer auth (`/api/v1/auth`)

| Flow | Detail |
|------|--------|
| Register | Email + phone + password, OTP verification |
| Login | Email + password → JWT |
| Password reset | OTP via SMS (BlessedTexts) or email |
| Token lifetime | 24h JWT stored in localStorage by client |

### Admin auth (`/api/v1/admin/auth`)

| Flow | Detail |
|------|--------|
| Login | **Email** + password → 8h JWT stored in `admin_session` cookie |
| Domain check | Email must end with `@fixit-bluetechnology.co.ke` |
| Account cap | Max 3 total (1 superadmin + up to 2 admins) |
| Lockout | Account locked after repeated failed attempts |
| 2FA | `totp_secret` column exists, not yet activated in UI |
| Session storage | JS-readable cookie `admin_session` (JSON, URL-encoded) |
| Roles | `superadmin` > `admin` |

---

## 10. Environment Variables

File: `~/bluetech/prod/.env`

| Variable | Required | Notes |
|----------|----------|-------|
| `DB_PASSWORD` | ✅ | Postgres bluetech DB password |
| `PAYMENTS_DB_PASSWORD` | ✅ | Postgres payments DB password |
| `JWT_SECRET` | ✅ | Signs all JWTs (customer + admin) |
| `CLOUDFLARE_TUNNEL_TOKEN` | ✅ | Cloudflare tunnel for HTTPS |
| `PAYMENTS_API_KEY` | ✅ | Shared secret between client and payments-api |
| `PAYHERO_API_USERNAME` | ✅ | PayHero API credentials |
| `PAYHERO_CHANNEL_ID` | ✅ | PayHero STK push channel |
| `ADMIN_EMAIL_DOMAIN` | ✅ | Enforced domain for admin accounts (e.g. `fixit-bluetechnology.co.ke`) |
| `CORS_ORIGINS` | ✅ | Comma-separated allowed origins |
| `GOOGLE_MAPS_API_KEY` | ✅ | Places autocomplete (client) |
| `PAYSTACK_PUBLIC_KEY` | — | Paystack (secondary, currently unused) |
| `MPESA_*` | — | M-Pesa Daraja (currently unused in prod) |
| `BLESSEDTEXTS_API_KEY` | — | SMS for customer OTP |
| `AWS_REGION` / `SES_SENDER_EMAIL` | — | SES (unused, placeholder) |
| `RESEND_API_KEY` | — | **Not set** — needed for EOD email delivery |
| `EOD_EMAIL_RECIPIENTS` | — | **Not set** — comma-separated recipients |
| `EOD_EMAIL_FROM` | — | Sender address for EOD emails |
| `AUTOSEND_EOD_EMAIL` | — | Set to `1` to auto-send on day lock |

---

## 11. Deploy Runbook

### Standard code update (api or admin changes)

```bash
# 1. On local machine — sync changed context to server
rsync -az --delete --exclude='__pycache__/' backend/app/ mayday@100.96.139.83:bluetech/prod/api/app/
rsync -az --delete --exclude='node_modules/' --exclude='.next/' --exclude='out/' admin/ mayday@100.96.139.83:bluetech/prod/admin/

# 2. On server — rebuild and restart
ssh mayday@100.96.139.83
cd ~/bluetech/prod
docker compose build api         # or admin, or client
docker compose up -d api         # or admin, or client
docker restart bluetech-proxy    # always restart proxy after any app container rebuild

# 3. Verify
docker compose ps
docker logs bluetech-api --since 2m
```

### Client update

```bash
rsync -az --delete \
  --exclude='node_modules/' --exclude='dist/' \
  --exclude='.dockerignore' \
  client/ mayday@100.96.139.83:bluetech/prod/client/
# Note: client/Dockerfile and client/nginx.conf are now tracked in repo
# and will sync correctly. Do NOT exclude them.

ssh mayday@100.96.139.83
cd ~/bluetech/prod
docker compose build client
docker compose up -d client
docker restart bluetech-proxy
```

### Apply a new migration

```bash
ssh -o BatchMode=yes mayday@100.96.139.83 \
  'docker exec -i bluetech-db psql -U bluetech -d bluetech -v ON_ERROR_STOP=1' \
  < supabase/045_your_migration.sql
```

### Full rebuild (all services)

```bash
ssh mayday@100.96.139.83
cd ~/bluetech/prod
docker compose build api admin client
docker compose up -d api admin client
docker restart bluetech-proxy
sleep 10
docker compose ps
```

### Proxy-only reload (after editing nginx conf)

```bash
ssh mayday@100.96.139.83
docker exec bluetech-proxy nginx -t          # test config
docker exec bluetech-proxy nginx -s reload   # reload without downtime
```

### Database backup

```bash
ssh mayday@100.96.139.83
docker exec bluetech-db pg_dump -U bluetech -d bluetech \
  > ~/bluetech/prod/backups/bluetech-$(date +%Y%m%d-%H%M%S).sql
```

---

## 12. Known Gaps & Next Steps

### Must-do before next operational milestone

| Item | Detail |
|------|--------|
| **EOD email** | Add `RESEND_API_KEY` + `EOD_EMAIL_RECIPIENTS` to `.env`, restart api |
| **Admin domain env var** | `ADMIN_EMAIL_DOMAIN` not explicitly in `.env` — currently falls back to hardcoded value in service. Add explicitly |

### Deferred design decisions

| Ref | Question |
|-----|---------|
| OQ2 | Email provider confirmed as Resend — API key needed |
| OQ3 | Auto-send EOD on lock — opt-in via `AUTOSEND_EOD_EMAIL=1` env var (implemented, off by default) |
| OQ4 | Expense receipt photo storage — public S3 bucket or signed URLs (not built) |
| OQ5 | Can `admin` role see cash figures and EOD? Currently yes — same as superadmin for cash visibility |
| OQ7 | If day gets locked while offline writes are queued — currently shows an error on flush; queued writes are discarded if the day is locked server-side |

### Not yet built

| Phase | Feature |
|-------|---------|
| Phase 2 | 2FA (TOTP) — `totp_secret` column exists, UI/enforcement not built |
| Phase 7 | Supabase Realtime subscriptions (not applicable on Postgres setup) |
| Phase 8 | EOD email: HTML template (currently plain text only) |
| Phase 8 | EOD PDF: receipt-level per-item breakdown (currently summary only) |
| — | Multi-branch support (`branch_id` column exists, always null) |
| — | Named driver assignment from a drivers table (currently free-text field) |
| — | Receipt photo upload on expenses |
| — | Paystack re-integration (code removed Dec 2026, PayHero is active) |

### Technical debt

| Item | File | Notes |
|------|------|-------|
| reviews uncommitted | `client/src/api/reviews.ts`, `client/src/components/reviews/`, `backend/app/reviews/` | Reviews feature is deployed and working but client/reviews source changes were never committed |
| client other changes | `client/src/pages/BookRepairPage.tsx`, `client/src/utils/whatsapp.ts`, etc. | Uncommitted working-tree changes from earlier session |
| `payments/50+ lines.md` | `payments/` | Untracked file, purpose unknown |
| `backend/app/devices/router.py` | backend | Has uncommitted changes from earlier session |

---

*Generated from live server state and repo HEAD `554c17f`, December 2026.*
