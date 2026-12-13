"use client";

// Phase 6 — Analytics upgrade: date-range trends, attribution waterfall, CSV export.

import { useCallback, useEffect, useState } from "react";
import { TrendingUp, Loader2, Download, RefreshCw, BarChart3 } from "lucide-react";
import { adminApi, formatKES } from "@/lib/api";
import type { AnalyticsResponse, AnalyticsDay } from "../../types";
import KpiChip from "../shared/KpiChip";

// ── Date helpers ──────────────────────────────────────────────────────────────

const toDateStr = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toDateStr(d);
};

// ── SVG bar chart ─────────────────────────────────────────────────────────────

function BarChart({
  values,
  labels,
  formatValue,
}: {
  values: number[];
  labels: string[];
  formatValue: (n: number) => string;
}) {
  const W = 640;
  const H = 160;
  const pad = 24;
  const max = Math.max(...values, 1);
  const bw = values.length ? (W - pad * 2) / values.length : 0;
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H + 22}`} className="w-full min-w-[28rem]" role="img">
        {values.map((v, i) => {
          const h = (v / max) * (H - pad);
          const x = pad + i * bw;
          const y = H - h;
          return (
            <g key={i}>
              <rect
                x={x + bw * 0.15}
                y={y}
                width={Math.max(bw * 0.7, 1)}
                height={Math.max(h, 1)}
                rx={2}
                className="fill-blue-500/70"
              >
                <title>{`${labels[i]}: ${formatValue(v)}`}</title>
              </rect>
              {values.length <= 16 && (
                <text
                  x={x + bw / 2}
                  y={H + 14}
                  textAnchor="middle"
                  className="fill-current text-[9px] opacity-60"
                >
                  {labels[i].slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ── CSV export ────────────────────────────────────────────────────────────────

function exportCsv(days: AnalyticsDay[]) {
  const header = ["date", "sales", "bills", "leads", "leads_closed", "logistics", "expenses", "clicks"];
  const lines = days.map((d) =>
    [d.date, d.sales, d.bills, d.leads, d.leads_closed, d.logistics, d.expenses, d.clicks].join(",")
  );
  const csv = [header.join(","), ...lines].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `daily-ops-${days[0]?.date ?? "start"}_to_${days[days.length - 1]?.date ?? "end"}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function TrendsTab() {
  const [start, setStart] = useState(daysAgo(13));
  const [end, setEnd] = useState(toDateStr(new Date()));
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (s: string, e: string) => {
    setLoading(true);
    setError(null);
    try {
      const r = await adminApi.dailyAnalytics(s, e);
      setData(r);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(start, end);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const days = data?.days ?? [];
  const labels = days.map((d) => d.date);

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Range picker */}
      <div className="card p-4 flex flex-wrap gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-ink-dim">From</label>
          <input
            type="date"
            value={start}
            max={end}
            onChange={(e) => setStart(e.target.value)}
            className="input-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-ink-dim">To</label>
          <input
            type="date"
            value={end}
            min={start}
            onChange={(e) => setEnd(e.target.value)}
            className="input-sm"
          />
        </div>
        <div className="flex gap-2">
          {[7, 14, 30, 90].map((n) => (
            <button
              key={n}
              onClick={() => {
                const s = daysAgo(n - 1);
                const e = toDateStr(new Date());
                setStart(s);
                setEnd(e);
                void load(s, e);
              }}
              className="text-xs px-2.5 py-2 rounded-lg bg-base-hover border border-base-border hover:border-ink-dim transition-colors"
            >
              {n}d
            </button>
          ))}
        </div>
        <button
          onClick={() => void load(start, end)}
          disabled={loading}
          className="btn-primary flex items-center gap-1.5 text-xs !py-2 disabled:opacity-50"
        >
          {loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
          Apply
        </button>
        {data && (
          <button
            onClick={() => exportCsv(days)}
            disabled={!days.length}
            className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg bg-base-hover border border-base-border hover:border-ink-dim transition-colors disabled:opacity-50"
          >
            <Download size={13} /> Export CSV
          </button>
        )}
      </div>

      {error && (
        <div className="card p-4 text-xs text-bad">{error}</div>
      )}

      {/* Range totals */}
      {data && (
        <div className="flex flex-wrap gap-2">
          <KpiChip label="Sales" value={formatKES(data.totals.sales)} color="green" />
          <KpiChip label="Bills" value={String(data.totals.bills)} color="blue" />
          <KpiChip label="Leads" value={String(data.totals.leads)} color="amber" />
          <KpiChip label="Conversion" value={`${data.totals.conversion}%`} color="violet" />
          <KpiChip label="Logistics" value={String(data.totals.logistics)} color="blue" />
          <KpiChip label="Expenses" value={formatKES(data.totals.expenses)} color="red" />
          <KpiChip label="Link clicks" value={String(data.totals.clicks)} color="cyan" />
        </div>
      )}

      {/* Trend charts */}
      {days.length > 0 && (
        <>
          <div className="card p-4">
            <h3 className="text-sm font-bold text-ink mb-3 flex items-center gap-2">
              <TrendingUp size={14} className="text-green-400" /> Sales per day (KES)
            </h3>
            <BarChart
              values={days.map((d) => d.sales)}
              labels={labels}
              formatValue={(n) => formatKES(n)}
            />
          </div>

          <div className="card p-4">
            <h3 className="text-sm font-bold text-ink mb-3 flex items-center gap-2">
              <Users2Icon /> Leads per day
            </h3>
            <BarChart
              values={days.map((d) => d.leads)}
              labels={labels}
              formatValue={(n) => String(n)}
            />
          </div>

          <div className="card p-4">
            <h3 className="text-sm font-bold text-ink mb-3 flex items-center gap-2">
              <BarChart3 size={14} className="text-blue-400" /> Logistics movements per day
            </h3>
            <BarChart
              values={days.map((d) => d.logistics)}
              labels={labels}
              formatValue={(n) => String(n)}
            />
          </div>
        </>
      )}

      {/* Attribution waterfall */}
      {data && (
        <div className="card p-4">
          <h3 className="text-sm font-bold text-ink mb-3">Attribution waterfall</h3>
          <div className="space-y-2">
            {data.waterfall.map((w, i) => {
              const prev = i > 0 ? data.waterfall[i - 1].value : 0;
              const pct = prev > 0 ? Math.round((w.value / prev) * 100) : null;
              return (
                <div key={w.stage} className="flex items-center gap-3 text-xs">
                  <span className="text-ink-dim w-28 flex-shrink-0">{w.stage}</span>
                  <span className="text-ink font-bold tabular-nums">
                    {w.stage.includes("KES") ? formatKES(w.value) : w.value.toLocaleString("en-KE")}
                  </span>
                  {pct !== null && (
                    <span className={pct >= 100 ? "text-green-400" : "text-amber-400"}>
                      {pct}% of previous stage
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {data && !days.length && (
        <div className="card p-8 text-center text-ink-dim text-sm">
          No activity recorded in this range.
        </div>
      )}
    </div>
  );
}

function Users2Icon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
