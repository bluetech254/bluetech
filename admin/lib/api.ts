const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

function getToken(): string {
  if (typeof document === "undefined") return "";
  try {
    const raw = document.cookie
      .split("; ")
      .find((c) => c.startsWith("admin_session="))
      ?.split("=")
      .slice(1)
      .join("=");
    return raw ? JSON.parse(decodeURIComponent(raw)).token ?? "" : "";
  } catch {
    return "";
  }
}

export function getSession() {
  if (typeof document === "undefined") return null;
  try {
    const raw = document.cookie
      .split("; ")
      .find((c) => c.startsWith("admin_session="))
      ?.split("=")
      .slice(1)
      .join("=");
    return raw ? JSON.parse(decodeURIComponent(raw)) : null;
  } catch {
    return null;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  let lastError: Error | null = null;
  // Auto-retry transient network failures (Phase 7) — 3 attempts, short backoff.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${BASE}${path}`, {
        ...options,
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...options.headers,
        },
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`${res.status} ${res.statusText}: ${body}`);
      }
      if (res.status === 204) return undefined as T;
      return res.json();
    } catch (e: unknown) {
      lastError = e instanceof Error ? e : new Error(String(e));
      const transient = !(lastError.message || "").trim().match(/^\d{3}/);
      if (!transient || attempt === 2) break;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw lastError ?? new Error("Request failed");
}

// ── Offline write queue (Phase 7) ────────────────────────────────────────────
// Daily-Ops mutations that fail because the browser is offline are queued in
// localStorage and flushed when connectivity returns. Read-only requests are
// never queued.

const QUEUE_KEY = "bt_daily_write_queue";

type QueuedWrite = { path: string; method: string; body?: string };

function readQueue(): QueuedWrite[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]") as QueuedWrite[];
  } catch {
    return [];
  }
}

function writeQueue(q: QueuedWrite[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-50)));
  } catch {
    /* storage full or unavailable — drop silently */
  }
}

function enqueueDailyWrite(path: string, options: RequestInit) {
  const q = readQueue();
  q.push({ path, method: options.method ?? "POST", body: typeof options.body === "string" ? options.body : undefined });
  writeQueue(q);
}

export function dailyQueueLength(): number {
  return readQueue().length;
}

export async function flushDailyQueue(): Promise<number> {
  const q = readQueue();
  if (!q.length) return 0;
  const remaining: QueuedWrite[] = [];
  let flushed = 0;
  for (const item of q) {
    try {
      await request(item.path, { method: item.method, body: item.body });
      flushed++;
    } catch {
      remaining.push(item);
    }
  }
  writeQueue(remaining);
  return flushed;
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    void flushDailyQueue();
  });
}

// Daily-Ops mutations route through this wrapper so offline writes queue.
async function dailyMutation<T>(path: string, options: RequestInit): Promise<T> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    enqueueDailyWrite(path, options);
    throw new Error("You are offline — the change was queued and will sync when back online.");
  }
  try {
    return await request<T>(path, options);
  } catch (e) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueDailyWrite(path, options);
      throw new Error("Connection lost — the change was queued and will sync when back online.");
    }
    throw e;
  }
}

const qs = (params: Record<string, string | number | boolean | undefined>) => {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") s.set(k, String(v));
  });
  const str = s.toString();
  return str ? `?${str}` : "";
};

export const adminApi = {
  // Auth
  getMe: () => request("/api/v1/admin/auth/me"),
  changePassword: (current_password: string, new_password: string) =>
    request("/api/v1/admin/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password }),
    }),
  listAdmins: () => request<{ data: any[]; count: number }>("/api/v1/admin/auth/list"),
  createAdmin: (body: { email: string; full_name: string; password: string; role: string }) =>
    request("/api/v1/admin/auth/create-admin", { method: "POST", body: JSON.stringify(body) }),
  deactivateAdmin: (id: string) => request(`/api/v1/admin/auth/deactivate/${id}`, { method: "PUT" }),
  toggleUserActive: (id: string, is_active: boolean) =>
    request(`/api/v1/admin/auth/users/${id}/toggle-active${qs({ is_active })}`, { method: "PUT" }),

  // Dashboard & ops
  dashboard: () => request("/api/v1/admin/dashboard"),
  stockAlerts: () => request<{ data: any[]; count: number }>("/api/v1/admin/stock/alerts"),
  updateStockThreshold: (product_id: string, threshold: number) =>
    request(`/api/v1/admin/stock/${product_id}/threshold${qs({ threshold })}`, { method: "PUT" }),
  globalSearch: (q: string) => request(`/api/v1/admin/search${qs({ q })}`),
  auditLog: (limit = 50, admin_id?: string) =>
    request(`/api/v1/admin/audit-log${qs({ limit, admin_id })}`),
  referrals: () => request("/api/v1/admin/referrals"),
  referralsForUser: (user_id: string) => request(`/api/v1/admin/referrals/user/${user_id}`),
  customerHistory: (user_id: string) => request(`/api/v1/admin/customers/${user_id}/history`),
  bulkOrderStatus: (order_ids: string[], status: string) =>
    request("/api/v1/admin/orders/bulk-status", { method: "POST", body: JSON.stringify({ order_ids, status }) }),
  exportOrdersUrl: (params: { status?: string; date_from?: string; date_to?: string }) =>
    `${BASE}/api/v1/admin/export/orders${qs(params)}`,
  exportBookingsUrl: (params: { status?: string }) =>
    `${BASE}/api/v1/admin/export/bookings${qs(params)}`,

  // Orders
  getOrders: (status?: string) => request<{ data: any[]; count: number }>(`/api/v1/orders${qs({ status })}`),
  getOrder: (id: string) => request(`/api/v1/orders/${id}`),
  updateOrderStatus: (id: string, status: string) =>
    request(`/api/v1/orders/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) }),
  cancelOrder: (id: string) =>
    request(`/api/v1/orders/${id}`, { method: "DELETE" }),
  requestOrderPayment: (id: string) =>
    request<{ authorization_url?: string; reference?: string; message?: string }>(`/api/v1/payments/order/${id}/initiate`, { method: "POST" }),

  // Bookings
  getBookings: (status?: string) => request<{ data: any[]; count: number }>(`/api/v1/bookings${qs({ status })}`),
  getBooking: (id: string) => request(`/api/v1/bookings/${id}`),
  updateBookingStatus: (id: string, status: string) =>
    request(`/api/v1/bookings/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) }),
  updateBookingCost: (id: string, estimated_cost?: number, final_cost?: number, pickup_fee?: number) =>
    request(`/api/v1/bookings/${id}/cost`, { method: "PUT", body: JSON.stringify({ estimated_cost, final_cost, pickup_fee }) }),
  updateBookingNotes: (id: string, internal_notes: string | null) =>
    request(`/api/v1/admin/bookings/${id}/notes`, { method: "PUT", body: JSON.stringify({ internal_notes }) }),
  requestFinalPayment: (id: string) =>
    request<{ authorization_url: string; reference: string; amount: number }>(`/api/v1/payments/booking/${id}/final/request`, { method: "POST" }),
  getFinalPaymentStatus: (id: string) =>
    request<{ final_payment_status: string; final_receipt?: string }>(`/api/v1/payments/booking/${id}/final/status`),
  verifyFinalPayment: (reference: string) =>
    request<{ status: string; reference: string }>(`/api/v1/payments/booking/final/verify/${reference}`, { method: "POST" }),
  recordCashPayment: (id: string) =>
    request<{ status: string; receipt: string; amount: number }>(`/api/v1/payments/booking/${id}/final/cash`, { method: "POST" }),
  recordOrderCashPayment: (id: string) =>
    request<{ status: string; receipt: string; amount: number }>(`/api/v1/payments/order/${id}/cash`, { method: "POST" }),
  getTransactions: () =>
    request<{ data: any[]; count: number }>("/api/v1/admin/transactions"),

  // Products
  getProducts: (search?: string, activeOnly?: boolean) =>
    request<{ data: any[]; count: number }>(`/api/v1/products${qs({ search, active_only: activeOnly })}`),
  getProduct: (id: string) => request(`/api/v1/products/${id}`),
  createProduct: (body: Partial<import("./types").Product>) =>
    request("/api/v1/products", { method: "POST", body: JSON.stringify(body) }),
  updateProduct: (id: string, body: Partial<import("./types").Product>) =>
    request(`/api/v1/products/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteProduct: (id: string) => request(`/api/v1/products/${id}`, { method: "DELETE" }),

  // Zones
  getZones: () => request<{ data: any[]; count: number }>("/api/v1/delivery-zones"),

  // Services
  getServices: (category?: string, search?: string, limit?: number) =>
    request<{ data: any[]; count: number }>(`/api/v1/repair-services${qs({ category, search, limit })}`),
  getServiceCategories: () => request("/api/v1/repair-services/categories"),

  // Users
  getUsers: (q?: string) => request<{ data: any[]; count: number }>(`/api/v1/admin/users${qs({ q })}`),

  // Points
  getUserPoints: (user_id: string) => request(`/api/v1/points/admin/user/${user_id}`),
  awardPoints: (user_id: string, points: number, reason: string) =>
    request(`/api/v1/points/admin/award/${user_id}${qs({ points, reason })}`, { method: "POST" }),

  // Devices — brands, models, service pricing
  getBrands: () => request<{ data: any[] }>("/api/v1/admin/devices/brands"),
  createBrand: (body: any) => request("/api/v1/admin/devices/brands", { method: "POST", body: JSON.stringify(body) }),
  updateBrand: (id: string, body: any) => request(`/api/v1/admin/devices/brands/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteBrand: (id: string) => request(`/api/v1/admin/devices/brands/${id}`, { method: "DELETE" }),
  getModels: (brand_id?: string) => request<{ data: any[] }>(`/api/v1/admin/devices/models${qs({ brand_id })}`),
  createModel: (body: any) => request("/api/v1/admin/devices/models", { method: "POST", body: JSON.stringify(body) }),
  updateModel: (id: string, body: any) => request(`/api/v1/admin/devices/models/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteModel: (id: string) => request(`/api/v1/admin/devices/models/${id}`, { method: "DELETE" }),
  getServicePricing: () => request<{ data: any[] }>("/api/v1/admin/devices/pricing"),
  upsertServicePricing: (body: any) => request("/api/v1/admin/devices/pricing", { method: "POST", body: JSON.stringify(body) }),
  deleteServicePricing: (id: string) => request(`/api/v1/admin/devices/pricing/${id}`, { method: "DELETE" }),

  // ── Daily Ops ────────────────────────────────────────────────────────────
  // ── Daily Ops (mutations go through the offline-aware wrapper) ──────────
  dailyGetReport:   (date: string) =>
    request<any>(`/api/v1/daily/report/${date}`),
  dailyUpdateReport:(date: string, body: { opening_cash?: number; counted_cash?: number; shift_notes?: string; staff_on_duty?: string }) =>
    dailyMutation<any>(`/api/v1/daily/report/${date}`, { method: "PATCH", body: JSON.stringify(body) }),
  dailyLockReport:  (date: string) =>
    dailyMutation<any>(`/api/v1/daily/report/${date}/lock`, { method: "POST" }),
  dailyUnlockReport: (date: string, reason: string) =>
    dailyMutation<any>(`/api/v1/daily/report/${date}/unlock`, { method: "POST", body: JSON.stringify({ reason }) }),
  dailyEod:         (date: string, compare?: boolean) =>
    request<import("../app/(app)/daily/types").EodSnapshot>(`/api/v1/daily/report/${date}/eod${qs({ compare })}`),
  dailyGetClicks:   (date: string) =>
    request<any[]>(`/api/v1/daily/report/${date}/clicks`),
  dailyArchive:     (year: number, month: number) =>
    request<import("../app/(app)/daily/types").ArchiveDay[]>(`/api/v1/daily/archive${qs({ year, month })}`),
  dailyAnalytics:   (start: string, end: string) =>
    request<import("../app/(app)/daily/types").AnalyticsResponse>(`/api/v1/daily/analytics${qs({ start, end })}`),

  dailyGetLeads:    (date: string) => request<any[]>(`/api/v1/daily/report/${date}/leads`),
  dailyAddLeads:    (date: string, body: { channel: string; source?: string; quantity: number; customer_name?: string; phone?: string; notes?: string }) =>
    dailyMutation<any[]>(`/api/v1/daily/report/${date}/leads`, { method: "POST", body: JSON.stringify(body) }),
  dailyUpdateLead:  (id: string, date: string, body: { status: string; invoice_id?: string; phone?: string; sale_detail?: string; follow_up_at?: string }) =>
    dailyMutation<any>(`/api/v1/daily/leads/${id}${qs({ date_str: date })}`, { method: "PATCH", body: JSON.stringify(body) }),
  dailyDeleteLead:  (id: string, date: string) =>
    dailyMutation<any>(`/api/v1/daily/leads/${id}${qs({ date_str: date })}`, { method: "DELETE" }),

  dailyGetLogistics: (date: string) => request<any[]>(`/api/v1/daily/report/${date}/logistics`),
  dailyAddLogistics: (date: string, body: { movement_type: string; fulfillment_by: string; zone_id: string; quantity: number; notes?: string; customer_name?: string; customer_phone?: string; driver_name?: string }) =>
    dailyMutation<import("../app/(app)/daily/types").LogisticsEntry>(`/api/v1/daily/report/${date}/logistics`, { method: "POST", body: JSON.stringify(body) }),
  dailyDeleteLogistics:(id: string, date: string) =>
    dailyMutation<any>(`/api/v1/daily/logistics/${id}${qs({ date_str: date })}`, { method: "DELETE" }),

  dailyGetExpenses:  (date: string) => request<any[]>(`/api/v1/daily/report/${date}/expenses`),
  dailyAddExpense:   (date: string, body: { vendor: string; reason: string; bill_ref?: string; payment_method: string; amount: number; category?: string }) =>
    dailyMutation<any>(`/api/v1/daily/report/${date}/expenses`, { method: "POST", body: JSON.stringify(body) }),
  dailyDeleteExpense:(id: string, date: string) =>
    dailyMutation<any>(`/api/v1/daily/expenses/${id}${qs({ date_str: date })}`, { method: "DELETE" }),

  // Incidents (Phase 9)
  dailyGetIncidents:   (date: string) =>
    request<import("../app/(app)/daily/types").Incident[]>(`/api/v1/daily/report/${date}/incidents`),
  dailyAddIncident:    (date: string, body: { description: string; severity?: string }) =>
    dailyMutation<import("../app/(app)/daily/types").Incident>(`/api/v1/daily/report/${date}/incidents`, { method: "POST", body: JSON.stringify(body) }),
  dailyUpdateIncident: (id: string, date: string, body: { resolved: boolean; resolution_note?: string }) =>
    dailyMutation<import("../app/(app)/daily/types").Incident>(`/api/v1/daily/incidents/${id}${qs({ date_str: date })}`, { method: "PATCH", body: JSON.stringify(body) }),
  dailyOpenIncidents:  () =>
    request<import("../app/(app)/daily/types").Incident[]>(`/api/v1/daily/incidents/open`),

  // EOD PDF + email (Phase 8)
  dailyDownloadEodPdf: async (date: string) => {
    const token = getToken();
    const res = await fetch(`${BASE}/api/v1/daily/report/${date}/eod/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error(`PDF download failed (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `eod-${date}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  dailyEmailEod: (date: string) =>
    request<{ sent: boolean; recipients: string[] }>(`/api/v1/daily/report/${date}/eod/email`, { method: "POST" }),

  // ── Customers (CRM) ────────────────────────────────────────────────────────
  customersList:    (search?: string, page = 1) =>
    request<any>(`/api/v1/customers${qs({ search, page })}`),
  customerDetail:   (id: string) =>
    request<any>(`/api/v1/customers/${id}`),

  // ── F1: visitor analytics ─────────────────────────────────────────────────
  getVisitorSummary: () =>
    request<any>(`/api/v1/analytics/today`),

  // Link clicks for today (reuses existing daily endpoint with today's date)
  getLinkClicksToday: () => {
    const today = new Date().toISOString().slice(0, 10);
    return request<any>(`/api/v1/daily/report/${today}/clicks`);
  },

  // ── F4: callback requests ─────────────────────────────────────────────────
  getCallbacksToday: () =>
    request<any>(`/api/v1/analytics/callbacks/today`),
  updateCallbackStatus: (id: string, status: string) =>
    request<any>(`/api/v1/analytics/callbacks/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
};

export const formatCurrency = (n: number, code = "KES") =>
  `${code} ${Math.round(n).toLocaleString("en-KE")}`;

export const formatKES = (n: number) => formatCurrency(n, "KES");