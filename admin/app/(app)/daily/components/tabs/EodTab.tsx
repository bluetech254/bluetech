"use client";

import { useEffect, useRef, useState } from "react";
import {
  Lock, Unlock, RefreshCw, Download, Share2, Loader2, AlertTriangle,
  ShoppingBag, Banknote, CreditCard, Smartphone, Wallet,
  FileText, Users, Truck,
} from "lucide-react";
import { adminApi, formatKES, getSession } from "@/lib/api";
import type {
  EodSnapshot, EodOrder, EodBooking, Expense,
  AdminRole, ExpenseCategory,
} from "../../types";
import KpiChip from "../shared/KpiChip";
import StatCard from "../shared/StatCard";

// ── Types ──────────────────────────────────────────────────────────────────

interface Props {
  eod: EodSnapshot | null;
  dateStr: string;
  loading: boolean;
  onLoad: () => void;
  session: { full_name?: string; role?: AdminRole } | null;
  role: AdminRole;
}

// ── EodTable helper ────────────────────────────────────────────────────────

function EodTable({
  title,
  columns,
  children,
}: {
  title: string;
  columns: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="card overflow-hidden">
      <div className="px-4 py-2.5 bg-base-hover border-b border-base-border">
        <span className="text-sm font-semibold text-ink">{title}</span>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-ink-dim border-b border-base-border">
            {columns.map((c) => (
              <th
                key={c}
                className={`px-4 py-2 text-left font-medium ${
                  c === "Amount" ? "text-right" : ""
                }`}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export default function EodTab({ eod, dateStr, loading, onLoad, session, role }: Props) {
  const printRef = useRef<HTMLDivElement>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Trigger initial load if eod hasn't been fetched yet
  useEffect(() => {
    if (!eod) onLoad();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading || !eod) {
    return (
      <div className="flex items-center justify-center h-64 gap-2 text-ink-dim">
        <Loader2 size={20} className="animate-spin" /> Building EOD report…
      </div>
    );
  }

  // eod is non-null past this point; capture in a stable reference so nested
  // functions close over a narrowed type rather than EodSnapshot | null.
  const snapshot: EodSnapshot = eod;

  const report = snapshot.report ?? ({} as EodSnapshot["report"]);
  const locked = report.status === "closed";
  const diff = snapshot.variance ?? 0;
  const diffColor =
    diff === 0 ? "text-green-400" : diff < 0 ? "text-red-400" : "text-amber-400";

  // ── Print ────────────────────────────────────────────────────────────────

  function handlePrint() {
    if (!printRef.current) return;
    const html = printRef.current.innerHTML;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      `<html><head><title>EOD Report ${dateStr}</title>
      <style>body{font-family:system-ui,sans-serif;padding:20px;color:#0f172a}
      table{width:100%;border-collapse:collapse}th,td{border:1px solid #e2e8f0;padding:6px 10px;font-size:12px}
      th{background:#f8fafc;font-weight:600}.card{border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin-bottom:12px}
      .green{color:#16a34a}.red{color:#dc2626}.amber{color:#d97706}h2{margin:0 0 8px}h3{margin:0 0 6px;font-size:14px}
      </style></head><body>${html}</body></html>`
    );
    w.document.close();
    w.print();
  }

  // ── WhatsApp share ───────────────────────────────────────────────────────

  function handleWhatsApp() {
    const leads = snapshot.leads ?? {};
    const lines = [
      `📋 *EOD Report — ${dateStr}*`,
      `📅 ${new Date(dateStr + "T00:00:00").toLocaleDateString("en-KE", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })}`,
      "",
      `💰 *Sales*`,
      `  Total: ${formatKES(snapshot.total_sales)} (${snapshot.bill_count} bills)`,
      `  Cash: ${formatKES(snapshot.cash_in)} | Card: ${formatKES(snapshot.card_in)} | Online: ${formatKES(snapshot.online_in)}`,
      "",
      `🧾 *Expenses*`,
      `  Total: ${formatKES(snapshot.total_expenses)}`,
      "",
      `💵 *Cash Drawer*`,
      `  Opening: ${formatKES(snapshot.opening_cash)}`,
      `  Cash In: ${formatKES(snapshot.cash_in)}`,
      `  Expenses: ${formatKES(snapshot.cash_expenses)}`,
      `  Expected: ${formatKES(snapshot.expected_cash)}`,
      `  Counted: ${formatKES(snapshot.counted_cash)}`,
      `  Variance: ${diff >= 0 ? "+" : ""}${formatKES(diff)}`,
      "",
      `📞 *Leads*`,
      `  Total: ${leads.total} | Closed: ${leads.closed} | Conversion: ${leads.conversion}%`,
      "",
      `🚚 *Logistics*`,
      `  Pickups: ${snapshot.logistics?.pickups_total ?? 0} | Deliveries: ${snapshot.logistics?.deliveries_total ?? 0}`,
      "",
      `🔒 ${locked ? "Day Locked" : "Day Open"}`,
    ].join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(lines)}`, "_blank");
  }

  // ── Superadmin unlock ────────────────────────────────────────────────────
  // Calls the unlock endpoint directly; on success refreshes the EOD view.

  async function handleUnlock() {
    if (!confirm(`Unlock ${dateStr}? This will re-open the day for editing.`)) return;
    setUnlocking(true);
    try {
      const sessionData = getSession();
      const token: string = sessionData?.token ?? "";
      const base = process.env.NEXT_PUBLIC_API_URL ?? "";
      const res = await fetch(`${base}/api/v1/daily/report/${dateStr}/unlock`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reason: "Manual unlock by superadmin" }),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`${res.status} ${res.statusText}: ${body}`);
      }
      onLoad();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Unlock failed");
    } finally {
      setUnlocking(false);
    }
  }

  const showUnlock = role === "superadmin" && locked;

  return (
    <div className="p-6 max-w-4xl">
      {/* Action bar */}
      <div className="flex gap-2 mb-5 flex-wrap">
        <button
          onClick={onLoad}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-base-hover border border-base-border hover:border-ink-dim transition-colors"
        >
          <RefreshCw size={13} /> Refresh
        </button>
        <button
          onClick={handlePrint}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-base-hover border border-base-border hover:border-ink-dim transition-colors"
        >
          <Download size={13} /> Print / PDF
        </button>
        <button
          onClick={async () => {
            setDownloadingPdf(true);
            try {
              await adminApi.dailyDownloadEodPdf(dateStr);
            } catch (e: unknown) {
              alert(e instanceof Error ? e.message : "PDF download failed");
            } finally {
              setDownloadingPdf(false);
            }
          }}
          disabled={downloadingPdf}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-base-hover border border-base-border hover:border-ink-dim transition-colors disabled:opacity-50"
        >
          {downloadingPdf ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
          Download PDF
        </button>
        <button
          onClick={async () => {
            setSendingEmail(true);
            try {
              const r = await adminApi.dailyEmailEod(dateStr);
              alert(`EOD email sent to: ${(r.recipients ?? []).join(", ")}`);
            } catch (e: unknown) {
              alert(e instanceof Error ? e.message : "Email send failed");
            } finally {
              setSendingEmail(false);
            }
          }}
          disabled={sendingEmail}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-400 hover:bg-blue-500/20 transition-colors disabled:opacity-50"
        >
          {sendingEmail ? <Loader2 size={13} className="animate-spin" /> : <Share2 size={13} />}
          Email Report
        </button>
        <button
          onClick={handleWhatsApp}
          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-green-600/20 border border-green-600/30 text-green-400 hover:bg-green-600/30 transition-colors"
        >
          <Share2 size={13} /> Share via WhatsApp
        </button>
        {showUnlock && (
          <button
            onClick={handleUnlock}
            disabled={unlocking}
            className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 transition-colors disabled:opacity-50"
          >
            {unlocking ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Unlock size={13} />
            )}
            Unlock Day
          </button>
        )}
      </div>

      {/* Printable report section */}
      <div ref={printRef} className="space-y-5">
        {/* Header */}
        <div className="card p-5">
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">Daily Report</h2>
              <p className="text-sm text-ink-dim mt-0.5">
                {new Date(dateStr + "T00:00:00").toLocaleDateString("en-KE", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
              <p className="text-xs text-ink-dim mt-1">Fixit Blue Technology · Nairobi</p>
            </div>
            <div className="text-right">
              {locked ? (
                <div className="text-xs text-amber-400 flex items-center gap-1 justify-end">
                  <Lock size={12} /> Locked
                </div>
              ) : (
                <div className="text-xs text-green-400 flex items-center gap-1 justify-end">
                  <Unlock size={12} /> Open
                </div>
              )}
              {report.closed_at && (
                <p className="text-xs text-ink-dim mt-1">
                  Saved ·{" "}
                  {new Date(report.closed_at).toLocaleTimeString("en-KE", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Financial stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard
            label="Today's Sales"
            value={formatKES(snapshot.total_sales)}
            sub={`${snapshot.bill_count} bills`}
            icon={ShoppingBag}
            color="green"
          />
          <StatCard label="Cash" value={formatKES(snapshot.cash_in)} icon={Banknote} color="amber" />
          <StatCard label="Card" value={formatKES(snapshot.card_in)} icon={CreditCard} color="blue" />
          <StatCard
            label="Online"
            value={formatKES(snapshot.online_in)}
            icon={Smartphone}
            color="violet"
          />
        </div>

        {/* Summary totals */}
        <div className="card p-4 grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-xs text-ink-dim mb-1">Grand Total</p>
            <p className="text-lg font-bold text-ink">{formatKES(snapshot.grand_total)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-dim mb-1">Expected Cash</p>
            <p className="text-lg font-bold text-ink">{formatKES(snapshot.expected_cash)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-dim mb-1">Total Expenses</p>
            <p className="text-lg font-bold text-bad">{formatKES(snapshot.total_expenses)}</p>
          </div>
        </div>

        {/* Day-over-day comparison (Phase 8.4) */}
        {snapshot.comparison && (snapshot.comparison.yesterday || snapshot.comparison.last_week) && (
          <EodTable
            title="Day Comparison"
            columns={["Period", "Total Sales", "Bills", "Leads", "Closed", "Conversion"]}
          >
            {(() => {
              const today = {
                total_sales: snapshot.total_sales,
                bill_count: snapshot.bill_count,
                leads_total: snapshot.leads?.total ?? 0,
                leads_closed: snapshot.leads?.closed ?? 0,
                conversion: snapshot.leads?.conversion ?? 0,
              };
              const rows: [string, typeof today | null][] = [
                ["Today", today],
                ["Yesterday", snapshot.comparison.yesterday],
                ["Same day last week", snapshot.comparison.last_week],
              ];
              return rows.map(([label, p]) => (
                <tr key={label} className="border-b border-base-border last:border-0">
                  <td className="px-4 py-2 text-ink font-medium">{label}</td>
                  <td className="px-4 py-2 text-ink tabular-nums">{p ? formatKES(p.total_sales) : "—"}</td>
                  <td className="px-4 py-2 text-ink-dim tabular-nums">{p ? p.bill_count : "—"}</td>
                  <td className="px-4 py-2 text-ink-dim tabular-nums">{p ? p.leads_total : "—"}</td>
                  <td className="px-4 py-2 text-ink-dim tabular-nums">{p ? p.leads_closed : "—"}</td>
                  <td className="px-4 py-2 text-ink-dim tabular-nums">{p ? `${p.conversion}%` : "—"}</td>
                </tr>
              ));
            })()}
          </EodTable>
        )}

        {/* Payments ledger */}
        {((snapshot.paid_orders?.length ?? 0) > 0 || (snapshot.paid_bookings?.length ?? 0) > 0) && (
          <EodTable title="Payments" columns={["Invoice/Order", "Client", "Method", "Amount"]}>
            {snapshot.paid_orders?.map((o: EodOrder) => (
              <tr key={o.id} className="border-b border-base-border last:border-0 text-xs">
                <td className="px-4 py-2 font-mono text-ink-dim">
                  {String(o.id).slice(0, 8).toUpperCase()}
                </td>
                <td className="px-4 py-2 text-ink">{o.full_name}</td>
                <td className="px-4 py-2 text-ink-dim capitalize">{o.payment_method}</td>
                <td className="px-4 py-2 text-right font-medium text-ink">
                  {formatKES(parseFloat(String(o.total_amount)))}
                </td>
              </tr>
            ))}
            {snapshot.paid_bookings?.map((b: EodBooking) => (
              <tr key={b.id} className="border-b border-base-border last:border-0 text-xs">
                <td className="px-4 py-2 font-mono text-ink-dim">
                  {String(b.id).slice(0, 8).toUpperCase()}
                </td>
                <td className="px-4 py-2 text-ink">{b.customer_name}</td>
                <td className="px-4 py-2 text-ink-dim capitalize">
                  {b.final_payment_method ?? "—"}
                </td>
                <td className="px-4 py-2 text-right font-medium text-ink">
                  {formatKES(
                    parseFloat(String(b.final_cost ?? b.estimated_cost ?? 0))
                  )}
                </td>
              </tr>
            ))}
          </EodTable>
        )}

        {/* Expenses ledger */}
        {(snapshot.expenses?.length ?? 0) > 0 && (
          <EodTable
            title="Expenses"
            columns={["Vendor", "Reason", "Bill #", "Method", "Amount"]}
          >
            {snapshot.expenses.map((e: Expense) => (
              <tr key={e.id} className="border-b border-base-border last:border-0 text-xs">
                <td className="px-4 py-2 text-ink">{e.vendor}</td>
                <td className="px-4 py-2 text-ink-dim">{e.reason}</td>
                <td className="px-4 py-2 text-ink-dim">{e.bill_ref ?? "—"}</td>
                <td className="px-4 py-2 text-ink-dim capitalize">{e.payment_method}</td>
                <td className="px-4 py-2 text-right font-medium text-bad">
                  {formatKES(parseFloat(String(e.amount)))}
                </td>
              </tr>
            ))}
          </EodTable>
        )}

        {/* Expense by-category breakdown — shown when 2+ distinct categories */}
        {(() => {
          const byCategory: Partial<Record<ExpenseCategory, number>> = {};
          for (const e of snapshot.expenses ?? []) {
            const cat = (e.category ?? "other") as ExpenseCategory;
            byCategory[cat] = (byCategory[cat] ?? 0) + parseFloat(String(e.amount || 0));
          }
          const entries = Object.entries(byCategory) as [ExpenseCategory, number][];
          if (entries.length < 2) return null;
          return (
            <div className="card p-3 flex flex-wrap gap-2 items-center">
              <span className="text-xs text-ink-dim font-medium mr-1">By category:</span>
              {entries.map(([cat, total]) => (
                <KpiChip
                  key={cat}
                  label={cat.charAt(0).toUpperCase() + cat.slice(1)}
                  value={formatKES(total)}
                  color="blue"
                />
              ))}
            </div>
          );
        })()}

        {/* Cash drawer reconciliation */}
        <div className="card p-5">
          <h3 className="text-sm font-bold text-ink mb-4 flex items-center gap-2">
            <Wallet size={14} /> Cash Drawer Reconciliation
          </h3>
          <div className="space-y-2 text-sm">
            {(
              [
                ["Opening Cash",    formatKES(snapshot.opening_cash),      "text-ink"],
                ["+ Cash In",       `+${formatKES(snapshot.cash_in)}`,     "text-green-400"],
                ["− Cash Expenses", `−${formatKES(snapshot.cash_expenses)}`,"text-bad"],
                ["= Expected",      formatKES(snapshot.expected_cash),     "text-ink font-bold"],
                ["Counted Cash",    formatKES(snapshot.counted_cash),      "text-ink"],
                [
                  "Difference",
                  `${diff >= 0 ? "+" : ""}${formatKES(diff)}`,
                  `${diffColor} font-bold`,
                ],
              ] as [string, string, string][]
            ).map(([label, val, cls]) => (
              <div
                key={label}
                className="flex justify-between border-b border-base-border/50 pb-1 last:border-0"
              >
                <span className="text-ink-dim">{label}</span>
                <span className={cls}>{val}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Unpaid bills */}
        {(snapshot.unpaid_orders?.length ?? 0) > 0 && (
          <EodTable
            title={`Unpaid Bills (${snapshot.unpaid_orders.length})`}
            columns={["Order ID", "Client", "Status", "Amount"]}
          >
            {snapshot.unpaid_orders.map((o: EodOrder) => (
              <tr key={o.id} className="border-b border-base-border last:border-0 text-xs">
                <td className="px-4 py-2 font-mono text-ink-dim">
                  {String(o.id).slice(0, 8).toUpperCase()}
                </td>
                <td className="px-4 py-2 text-ink">{o.full_name}</td>
                <td className="px-4 py-2 text-ink-dim capitalize">{o.payment_status}</td>
                <td className="px-4 py-2 text-right font-medium text-amber-400">
                  {formatKES(parseFloat(String(o.total_amount)))}
                </td>
              </tr>
            ))}
          </EodTable>
        )}

        {/* Leads snapshot */}
        <div className="card p-4">
          <h3 className="text-sm font-bold text-ink mb-3 flex items-center gap-2">
            <Users size={14} /> Leads Snapshot
          </h3>
          <div className="flex flex-wrap gap-2 mb-3">
            <KpiChip label="Total" value={snapshot.leads?.total ?? 0} color="blue" />
            <KpiChip label="Closed" value={snapshot.leads?.closed ?? 0} color="green" />
            <KpiChip label="Pending" value={snapshot.leads?.pending ?? 0} color="amber" />
            <KpiChip label="Lost" value={snapshot.leads?.lost ?? 0} color="violet" />
            <KpiChip
              label={`${snapshot.leads?.conversion ?? 0}% Conv.`}
              value=""
              color="cyan"
            />
          </div>
          {snapshot.leads?.by_channel &&
            Object.entries(snapshot.leads.by_channel).map(([ch, data]) => (
              <div key={ch} className="text-xs text-ink-dim">
                <span className="capitalize font-medium text-ink">
                  {ch.replace("_", " ")}
                </span>
                : {data.total}
                {data.sources && Object.keys(data.sources).length > 0 && (
                  <span className="ml-1">
                    (
                    {Object.entries(data.sources)
                      .map(([s, c]) => `${s}: ${c}`)
                      .join(", ")}
                    )
                  </span>
                )}
              </div>
            ))}
          {!snapshot.leads?.total && (
            <p className="text-xs text-ink-dim">No leads logged.</p>
          )}
        </div>

        {/* Logistics snapshot */}
        <div className="card p-4">
          <h3 className="text-sm font-bold text-ink mb-3 flex items-center gap-2">
            <Truck size={14} /> Logistics Snapshot
          </h3>
          {(snapshot.logistics?.pickups_total ?? 0) +
            (snapshot.logistics?.deliveries_total ?? 0) ===
          0 ? (
            <p className="text-xs text-ink-dim">None.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <KpiChip
                label={`Pickups ${snapshot.logistics?.pickups_total}`}
                value={`Us ${snapshot.logistics?.pickups_us} / Not-Us ${snapshot.logistics?.pickups_not_us}`}
                color="blue"
              />
              <KpiChip
                label={`Deliveries ${snapshot.logistics?.deliveries_total}`}
                value={`Us ${snapshot.logistics?.deliveries_us} / Not-Us ${snapshot.logistics?.deliveries_not_us}`}
                color="violet"
              />
            </div>
          )}

          {/* Per-driver workload (Phase 5) */}
          {Object.keys(snapshot.logistics?.drivers ?? {}).length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-ink-dim mb-1.5 font-medium">Driver workload (fulfilled by us)</p>
              <div className="space-y-1">
                {Object.entries(snapshot.logistics!.drivers!).map(([name, d]) => (
                  <div key={name} className="flex items-center gap-3 text-xs">
                    <span className="text-blue-400 font-medium min-w-0 truncate">{name}</span>
                    <span className="text-ink-dim">
                      pickups {d.pickups} · deliveries {d.deliveries}
                    </span>
                    <span className="ml-auto text-ink font-semibold tabular-nums">
                      {d.pickups + d.deliveries} total
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Incidents summary (Phase 9) */}
        {snapshot.incidents && snapshot.incidents.total > 0 && (
          <div className="card p-4">
            <h3 className="text-sm font-bold text-ink mb-3 flex items-center gap-2">
              <AlertTriangle size={14} /> Incidents
            </h3>
            <div className="space-y-1.5">
              {snapshot.incidents.items.map((inc) => (
                <div key={inc.id} className="flex items-center gap-3 text-xs">
                  <span className="text-ink-dim font-mono flex-shrink-0">
                    {new Date(inc.created_at).toLocaleDateString("en-KE", { day: "2-digit", month: "short" })}
                  </span>
                  <span className="capitalize text-ink-dim">{inc.severity}</span>
                  <span className={`min-w-0 flex-1 truncate ${inc.resolved ? "text-ink-dim line-through" : "text-ink"}`}>
                    {inc.description}
                  </span>
                  <span className={inc.resolved ? "text-green-400" : "text-amber-400"}>
                    {inc.resolved ? "resolved" : "OPEN"}
                  </span>
                </div>
              ))}
              {snapshot.incidents.unresolved > 0 && (
                <p className="text-xs text-amber-400 pt-1">
                  {snapshot.incidents.unresolved} unresolved — carried forward to tomorrow's operations view.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Shift details (Phase 9) */}
        {(snapshot.report?.shift_notes || snapshot.report?.staff_on_duty) && (
          <div className="card p-4">
            <h3 className="text-sm font-bold text-ink mb-2">Shift Details</h3>
            {snapshot.report.staff_on_duty && (
              <p className="text-xs text-ink-dim mb-1">
                <span className="text-ink font-medium">Staff on duty:</span> {snapshot.report.staff_on_duty}
              </p>
            )}
            {snapshot.report.shift_notes && (
              <p className="text-xs text-ink-dim whitespace-pre-wrap">{snapshot.report.shift_notes}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
