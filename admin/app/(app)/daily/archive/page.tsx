"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ChevronLeft, ChevronRight, Lock, Circle, CalendarDays,
  X, Loader2, ShoppingBag, Banknote, CreditCard, Smartphone,
  Wallet, Users, Truck,
} from "lucide-react";
import { adminApi, formatKES } from "@/lib/api";
import type { ArchiveDay, EodSnapshot } from "../types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function padTwo(n: number) {
  return String(n).padStart(2, "0");
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${padTwo(month)}-${padTwo(day)}`;
}

function isoToday() {
  return new Date().toISOString().slice(0, 10);
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Monday-indexed weekday (0 = Mon … 6 = Sun)
function monWeekday(d: Date) {
  return (d.getDay() + 6) % 7;
}

// ── Skeleton cell ─────────────────────────────────────────────────────────────

function SkeletonCell() {
  return (
    <div className="h-16 rounded-lg bg-base-hover animate-pulse" />
  );
}

// ── Day detail panel ──────────────────────────────────────────────────────────

interface PanelProps {
  dateStr: string;
  onClose: () => void;
}

function DayPanel({ dateStr, onClose }: PanelProps) {
  const [loading, setLoading] = useState(true);
  const [snap, setSnap] = useState<EodSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    adminApi
      .dailyEod(dateStr)
      .then((s) => setSnap(s))
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Failed to load")
      )
      .finally(() => setLoading(false));
  }, [dateStr]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-base-panel border border-base-border rounded-2xl w-full max-w-md max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-base-border">
          <div className="flex items-center gap-2">
            <CalendarDays size={16} className="text-ink-dim" />
            <span className="font-semibold text-sm text-ink">
              {new Date(dateStr + "T00:00:00").toLocaleDateString("en-KE", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-base-hover text-ink-dim transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-5 py-4">
          {loading && (
            <div className="flex items-center justify-center h-32 gap-2 text-ink-dim text-sm">
              <Loader2 size={18} className="animate-spin" /> Loading…
            </div>
          )}

          {error && (
            <p className="text-sm text-bad text-center py-8">{error}</p>
          )}

          {snap && !loading && (
            <div className="space-y-4">
              {/* Sales */}
              <div>
                <p className="text-xs font-semibold text-ink-dim uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <ShoppingBag size={12} /> Sales
                </p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="card p-3">
                    <p className="text-xs text-ink-dim">Total</p>
                    <p className="font-bold text-ink">{formatKES(snap.total_sales)}</p>
                    <p className="text-xs text-ink-dim mt-0.5">{snap.bill_count} bills</p>
                  </div>
                  <div className="card p-3">
                    <p className="text-xs text-ink-dim flex items-center gap-1"><Banknote size={10} /> Cash</p>
                    <p className="font-semibold text-ink">{formatKES(snap.cash_in)}</p>
                  </div>
                  <div className="card p-3">
                    <p className="text-xs text-ink-dim flex items-center gap-1"><CreditCard size={10} /> Card</p>
                    <p className="font-semibold text-ink">{formatKES(snap.card_in)}</p>
                  </div>
                  <div className="card p-3">
                    <p className="text-xs text-ink-dim flex items-center gap-1"><Smartphone size={10} /> Online</p>
                    <p className="font-semibold text-ink">{formatKES(snap.online_in)}</p>
                  </div>
                </div>
              </div>

              {/* Expenses */}
              <div className="card p-3">
                <p className="text-xs text-ink-dim flex items-center gap-1 mb-1">
                  <Wallet size={10} /> Expenses
                </p>
                <p className="font-semibold text-bad">{formatKES(snap.total_expenses)}</p>
              </div>

              {/* Leads */}
              <div className="card p-3">
                <p className="text-xs font-semibold text-ink-dim uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <Users size={12} /> Leads
                </p>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div>
                    <p className="text-ink-dim">Total</p>
                    <p className="font-bold text-ink">{snap.leads?.total ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-ink-dim">Closed</p>
                    <p className="font-bold text-green-400">{snap.leads?.closed ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-ink-dim">Conv.</p>
                    <p className="font-bold text-blue-400">{snap.leads?.conversion ?? 0}%</p>
                  </div>
                </div>
              </div>

              {/* Logistics */}
              <div className="card p-3">
                <p className="text-xs font-semibold text-ink-dim uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <Truck size={12} /> Logistics
                </p>
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div>
                    <p className="text-ink-dim">Pickups</p>
                    <p className="font-bold text-ink">{snap.logistics?.pickups_total ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-ink-dim">Deliveries</p>
                    <p className="font-bold text-ink">{snap.logistics?.deliveries_total ?? 0}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-base-border">
          <button
            onClick={onClose}
            className="w-full text-sm py-2 rounded-lg bg-base-hover hover:border-ink-dim border border-base-border text-ink transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function ArchivePage() {
  const today = isoToday();
  const nowDate = new Date(today + "T00:00:00");
  const [year, setYear] = useState(nowDate.getFullYear());
  const [month, setMonth] = useState(nowDate.getMonth() + 1); // 1-indexed

  const [archiveData, setArchiveData] = useState<ArchiveDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  // Build lookup from report_date → ArchiveDay
  const archiveMap = new Map<string, ArchiveDay>(
    archiveData.map((d) => [d.report_date, d])
  );

  // ── Fetch archive data ─────────────────────────────────────────────────
  const fetchArchive = useCallback(async (y: number, m: number) => {
    setLoading(true);
    try {
      const data = await adminApi.dailyArchive(y, m);
      setArchiveData(data);
    } catch {
      setArchiveData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchArchive(year, month);
  }, [year, month, fetchArchive]);

  // ── Navigation ─────────────────────────────────────────────────────────
  const isCurrentMonth =
    year === nowDate.getFullYear() && month === nowDate.getMonth() + 1;

  function goBack() {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function goForward() {
    if (isCurrentMonth) return;
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  // ── Build calendar grid ────────────────────────────────────────────────
  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayOfMonth = new Date(year, month - 1, 1);
  const startOffset = monWeekday(firstDayOfMonth); // 0 = Mon

  // Total cells: leading blanks + days + trailing blanks (fill to full weeks)
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: Array<{ day: number | null }> = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    cells.push({ day: dayNum >= 1 && dayNum <= daysInMonth ? dayNum : null });
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="p-6 max-w-3xl">
      {/* Title */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-ink flex items-center gap-2">
          <CalendarDays size={20} className="text-ink-dim" /> Daily Report Archive
        </h1>
        <p className="text-sm text-ink-dim mt-1">
          Click a day to view its EOD summary.
        </p>
      </div>

      {/* Month navigator */}
      <div className="flex items-center gap-4 mb-5">
        <button
          onClick={goBack}
          className="p-1.5 rounded-lg hover:bg-base-hover border border-base-border text-ink-dim transition-colors"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="text-sm font-semibold text-ink min-w-[140px] text-center">
          {MONTH_NAMES[month - 1]} {year}
        </span>
        <button
          onClick={goForward}
          disabled={isCurrentMonth}
          className="p-1.5 rounded-lg hover:bg-base-hover border border-base-border text-ink-dim transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Calendar grid */}
      <div className="card overflow-hidden">
        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-base-border">
          {DAY_HEADERS.map((h) => (
            <div
              key={h}
              className="text-center text-xs font-semibold text-ink-dim py-2"
            >
              {h}
            </div>
          ))}
        </div>

        {/* Cells */}
        <div className="grid grid-cols-7 gap-px bg-base-border p-px">
          {cells.map((cell, idx) => {
            if (cell.day === null) {
              return <div key={idx} className="bg-base-panel h-16" />;
            }

            const key = dateKey(year, month, cell.day);
            const isFuture = key > today;
            const isToday = key === today;
            const record = archiveMap.get(key);

            if (loading) {
              return <SkeletonCell key={idx} />;
            }

            const state: "locked" | "has_data" | "no_data" = record
              ? record.status === "closed"
                ? "locked"
                : "has_data"
              : "no_data";

            const clickable = !isFuture && state !== "no_data";

            return (
              <button
                key={idx}
                disabled={!clickable}
                onClick={() => clickable && setSelectedDay(key)}
                className={[
                  "h-16 p-1.5 flex flex-col items-center justify-center gap-0.5 rounded transition-colors",
                  isToday ? "ring-2 ring-inset ring-volt" : "",
                  isFuture ? "bg-base-panel opacity-30 cursor-not-allowed" : "",
                  !isFuture && state === "locked"
                    ? "bg-green-500/10 hover:bg-green-500/20 cursor-pointer"
                    : "",
                  !isFuture && state === "has_data"
                    ? "bg-amber-500/10 hover:bg-amber-500/20 cursor-pointer"
                    : "",
                  !isFuture && state === "no_data"
                    ? "bg-base-panel cursor-default"
                    : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span
                  className={`text-xs font-semibold ${
                    isFuture
                      ? "text-ink-dim"
                      : state === "locked"
                      ? "text-green-400"
                      : state === "has_data"
                      ? "text-amber-400"
                      : "text-ink-dim"
                  }`}
                >
                  {cell.day}
                </span>

                {!isFuture && state === "locked" && (
                  <>
                    <Lock size={10} className="text-green-400" />
                    {record && (
                      <span className="text-[9px] text-green-400 leading-none">
                        {formatKES(record.counted_cash)}
                      </span>
                    )}
                  </>
                )}

                {!isFuture && state === "has_data" && (
                  <Circle size={10} className="text-amber-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 mt-4 text-xs text-ink-dim">
        <span className="flex items-center gap-1.5">
          <Lock size={11} className="text-green-400" />
          <span className="text-green-400">Locked / closed</span>
        </span>
        <span className="flex items-center gap-1.5">
          <Circle size={11} className="text-amber-400" />
          <span className="text-amber-400">Open / has data</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-base-hover inline-block" />
          No report
        </span>
      </div>

      {/* Day detail panel */}
      {selectedDay && (
        <DayPanel
          dateStr={selectedDay}
          onClose={() => setSelectedDay(null)}
        />
      )}
    </div>
  );
}
