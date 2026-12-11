/**
 * daily/types.ts — Shared TypeScript interfaces for the Daily Ops module.
 * No `any` allowed in daily components — import from here instead.
 */

// ── Core report ───────────────────────────────────────────────────────────────

export interface DailyReport {
  id: string;
  report_date: string;         // "YYYY-MM-DD"
  branch_id: string | null;
  opening_cash: number;
  counted_cash: number;
  status: "open" | "closed";
  closed_by: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

// ── Leads ─────────────────────────────────────────────────────────────────────

export type LeadChannel = "call" | "whatsapp" | "walk_in";
export type LeadSource =
  | "google" | "google_maps" | "website"
  | "instagram" | "facebook" | "tiktok"
  | "youtube" | "threads" | "referral"
  | "other" | "unknown";
export type LeadStatus = "pending" | "closed" | "lost" | "scheduled";

export interface Lead {
  id: string;
  daily_report_id: string;
  channel: LeadChannel;
  source: LeadSource | null;
  status: LeadStatus;
  customer_name: string | null;
  phone: string | null;
  notes: string | null;
  sale_detail: string | null;
  invoice_id: string | null;
  follow_up_at: string | null;    // ISO timestamp — Phase 3
  assigned_to: string | null;     // admin id — Phase 3
  created_at: string;
}

// ── Logistics ─────────────────────────────────────────────────────────────────

export type MovementType = "pickup" | "delivery";
export type FulfillmentBy = "us" | "not_us";

export interface LogisticsEntry {
  id: string;
  daily_report_id: string;
  movement_type: MovementType;
  fulfillment_by: FulfillmentBy;
  zone_id: string;
  zone_name: string;
  quantity: number;
  notes: string | null;
  invoice_id: string | null;
  created_at: string;
}

// ── Expenses ──────────────────────────────────────────────────────────────────

export type PaymentMethod = "cash" | "card" | "transfer";

export interface Expense {
  id: string;
  daily_report_id: string;
  vendor: string;
  reason: string;
  bill_ref: string | null;
  payment_method: PaymentMethod;
  amount: number;
  recorded_by: string | null;
  created_at: string;
}

// ── Zone (from delivery_zones table) ─────────────────────────────────────────

export interface Zone {
  id: string;
  zone_name: string;
}

// ── Callback request ──────────────────────────────────────────────────────────

export interface CallbackRequest {
  id: string;
  phone: string;
  note: string | null;
  status: "pending" | "called" | "dismissed";
  requested_at: string;
}

// ── EOD snapshot ──────────────────────────────────────────────────────────────

export interface EodLeads {
  total: number;
  closed: number;
  pending: number;
  lost: number;
  scheduled: number;
  conversion: number;
  linked_sales: number;
  by_channel: Record<string, { total: number; sources: Record<string, number> }>;
}

export interface EodLogistics {
  pickups_total: number;
  pickups_us: number;
  pickups_not_us: number;
  deliveries_total: number;
  deliveries_us: number;
  deliveries_not_us: number;
  entries: LogisticsEntry[];
}

export interface EodSnapshot {
  report: DailyReport;
  report_date: string;
  // Sales
  total_sales: number;
  total_discount: number;
  bill_count: number;
  cash_in: number;
  card_in: number;
  online_in: number;
  grand_total: number;
  // Ledgers
  paid_orders: EodOrder[];
  paid_bookings: EodBooking[];
  unpaid_orders: EodOrder[];
  expenses: Expense[];
  // Totals
  total_expenses: number;
  cash_expenses: number;
  card_expenses: number;
  transfer_expenses: number;
  // Cash drawer
  opening_cash: number;
  counted_cash: number;
  expected_cash: number;
  variance: number;
  // Sub-modules
  leads: EodLeads;
  logistics: EodLogistics;
}

export interface EodOrder {
  id: string;
  full_name: string;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  created_at: string;
}

export interface EodBooking {
  id: string;
  customer_name: string;
  final_cost: number | null;
  estimated_cost: number | null;
  final_payment_method: string | null;
  updated_at: string;
}

// ── Link clicks ───────────────────────────────────────────────────────────────

export interface LinkClick {
  slug: string;
  label: string;
  destination: string;
  clicks: number;
}

// ── Session / role ────────────────────────────────────────────────────────────

export type AdminRole = "admin" | "superadmin";

export interface AdminSession {
  token: string;
  id: string;
  username: string;
  full_name: string;
  email: string;
  role: AdminRole;
}
