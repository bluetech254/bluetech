"use client";

import { useEffect, useCallback, useState } from "react";
import {
  ChevronLeft, ChevronRight, Lock, Unlock, Loader2, AlertTriangle,
  ClipboardList, Users, Truck, Wallet, FileText, BarChart2, RefreshCw,
} from "lucide-react";
import { adminApi, formatKES, getSession, dailyQueueLength, flushDailyQueue } from "@/lib/api";

import type {
  DailyReport, Lead, LogisticsEntry, Expense, EodSnapshot,
  Zone, CallbackRequest, AdminRole, AdminSession,
} from "./types";

import OperationsTab  from "./components/tabs/OperationsTab";
import LeadsTab       from "./components/tabs/LeadsTab";
import LogisticsTab   from "./components/tabs/LogisticsTab";
import CashTab        from "./components/tabs/CashTab";
import EodTab         from "./components/tabs/EodTab";
import TrendsTab      from "./components/tabs/TrendsTab";
import TrafficTab     from "./TrafficTab";
import KpiChip        from "./components/shared/KpiChip";

// ── Tab config ────────────────────────────────────────────────────────────────

type Tab = "operations" | "leads" | "logistics" | "cash" | "eod" | "trends" | "traffic";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "operations", label: "Operations", icon: ClipboardList },
  { id: "leads",      label: "Leads",      icon: Users         },
  { id: "logistics",  label: "Logistics",  icon: Truck         },
  { id: "cash",       label: "Cash",       icon: Wallet        },
  { id: "eod",        label: "EOD Report", icon: FileText      },
  { id: "trends",     label: "Trends",     icon: BarChart2      },
  { id: "traffic",    label: "Traffic",    icon: RefreshCw     },
];

// ── Date helpers ──────────────────────────────────────────────────────────────

const toDateStr = (d: Date) => d.toISOString().slice(0, 10);
const today     = ()        => toDateStr(new Date());
const fmtDate   = (s: string) =>
  new Date(s + "T00:00:00").toLocaleDateString("en-KE", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

// ── Page shell ────────────────────────────────────────────────────────────────

export default function DailyOpsPage() {
  const [activeTab, setActiveTab] = useState<Tab>("operations");
  const [dateStr,   setDateStr]   = useState(today());

  const [report,    setReport]    = useState<DailyReport | null>(null);
  const [eod,       setEod]       = useState<EodSnapshot | null>(null);
  const [leads,     setLeads]     = useState<Lead[]>([]);
  const [logistics, setLogistics] = useState<LogisticsEntry[]>([]);
  const [expenses,  setExpenses]  = useState<Expense[]>([]);
  const [zones,     setZones]     = useState<Zone[]>([]);
  const [callbacks, setCallbacks] = useState<CallbackRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [locking, setLocking] = useState(false);
  const [error,   setError]   = useState("");

  // ── Connection & offline-queue status (Phase 7) ────────────────────────────
  const [online, setOnline]   = useState(true);
  const [queued, setQueued]   = useState(0);

  useEffect(() => {
    const sync = () => {
      setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
      setQueued(dailyQueueLength());
    };
    sync();
    const iv = window.setInterval(sync, 5000);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.clearInterval(iv);
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  const retryFlush = async () => {
    const flushed = await flushDailyQueue();
    setQueued(dailyQueueLength());
    if (flushed > 0) void load(dateStr);
  };

  const session = getSession() as AdminSession | null;
  const role: AdminRole = (session?.role as AdminRole) ?? "admin";

  // ── Load all data ─────────────────────────────────────────────────────────

  const load = useCallback(async (date: string) => {
    setLoading(true);
    setError("");
    try {
      const [r, l, lg, ex, z] = await Promise.all([
        adminApi.dailyGetReport(date)    as Promise<DailyReport>,
        adminApi.dailyGetLeads(date)     as Promise<Lead[]>,
        adminApi.dailyGetLogistics(date) as Promise<LogisticsEntry[]>,
        adminApi.dailyGetExpenses(date)  as Promise<Expense[]>,
        adminApi.getZones()              as Promise<{ data: Zone[] }>,
      ]);
      setReport(r);
      setLeads(Array.isArray(l) ? l : []);
      setLogistics(Array.isArray(lg) ? lg : []);
      setExpenses(Array.isArray(ex) ? ex : []);
      setZones((z as { data: Zone[] })?.data ?? []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load daily report");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEod = useCallback(async (date: string) => {
    try {
      const e = await adminApi.dailyEod(date, true) as EodSnapshot;
      setEod(e);
    } catch {
      // non-fatal — EOD tab will show a retry button
    }
  }, []);

  useEffect(() => { load(dateStr); }, [dateStr, load]);

  useEffect(() => {
    if (activeTab === "eod") loadEod(dateStr);
  }, [activeTab, dateStr, loadEod]);

  useEffect(() => {
    if (activeTab === "leads") {
      (adminApi.getCallbacksToday() as Promise<{ data: CallbackRequest[] }>)
        .then(res => setCallbacks(Array.isArray(res?.data) ? res.data : []))
        .catch(() => {});
    }
  }, [activeTab, dateStr]);

  // ── Date navigation ───────────────────────────────────────────────────────

  function changeDate(delta: number) {
    const d = new Date(dateStr + "T00:00:00");
    d.setDate(d.getDate() + delta);
    setDateStr(toDateStr(d));
  }

  // ── Lock ──────────────────────────────────────────────────────────────────

  async function handleLock() {
    if (!confirm(`Lock ${fmtDate(dateStr)}? No further edits will be allowed.`)) return;
    setLocking(true);
    try {
      const r = await adminApi.dailyLockReport(dateStr) as DailyReport;
      setReport(r);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Lock failed");
    } finally {
      setLocking(false);
    }
  }

  const locked = report?.status === "closed";

  // ── Live KPIs ─────────────────────────────────────────────────────────────

  const totalLeads    = leads.length;
  const closedLeads   = leads.filter(l => l.status === "closed").length;
  const convPct       = totalLeads ? Math.round(closedLeads / totalLeads * 100) : 0;
  const totalExpenses = expenses.reduce((s, e) => s + parseFloat(String(e.amount || 0)), 0);

  // ── Role visibility ───────────────────────────────────────────────────────
  const canLock     = role === "admin" || role === "superadmin";
  const canSeeCash  = role === "admin" || role === "superadmin";
  const canSeeEod   = role === "admin" || role === "superadmin";

  // Filter tabs based on role
  const visibleTabs = TABS.filter(t => {
    if (t.id === "cash" && !canSeeCash) return false;
    if (t.id === "eod"  && !canSeeEod)  return false;
    return true;
  });

  return (
    <div className="flex flex-col h-full">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="shrink-0 px-6 pt-5 pb-0 border-b border-base-border bg-base-panel">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-3">

          {/* Date navigation */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => changeDate(-1)}
              className="p-1.5 rounded-lg hover:bg-base-hover transition-colors"
            >
              <ChevronLeft size={18} className="text-ink-dim" />
            </button>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dateStr}
                onChange={e => setDateStr(e.target.value)}
                className="bg-transparent border border-base-border rounded-lg px-3 py-1.5 text-sm font-medium text-ink focus:outline-none focus:border-volt"
              />
              <span className="text-sm text-ink-dim hidden sm:block">{fmtDate(dateStr)}</span>
            </div>
            <button
              onClick={() => changeDate(1)}
              disabled={dateStr >= today()}
              className="p-1.5 rounded-lg hover:bg-base-hover transition-colors disabled:opacity-30"
            >
              <ChevronRight size={18} className="text-ink-dim" />
            </button>
            <button
              onClick={() => setDateStr(today())}
              className="text-xs px-2 py-1 rounded bg-base-hover text-ink-dim hover:text-ink transition-colors"
            >
              Today
            </button>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {/* Connection / queue status (Phase 7) */}
            <span
              className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border ${
                online
                  ? "text-green-400 border-green-400/20 bg-green-400/5"
                  : "text-red-400 border-red-400/20 bg-red-400/5"
              }`}
              title={online ? "Connected" : "Offline — writes are queued locally"}
            >
              <span className={`w-2 h-2 rounded-full ${online ? "bg-green-400" : "bg-red-400"}`} />
              {online ? "Live" : "Offline"}
            </span>
            {queued > 0 && (
              <button
                onClick={() => void retryFlush()}
                className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2.5 py-1.5 rounded-lg"
                title="Retry queued offline writes"
              >
                <AlertTriangle size={13} /> {queued} queued
              </button>
            )}
            <button
              onClick={() => load(dateStr)}
              className="p-1.5 rounded-lg hover:bg-base-hover transition-colors"
              title="Refresh"
            >
              <RefreshCw size={16} className="text-ink-dim" />
            </button>

            {locked ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 bg-amber-400/10 border border-amber-400/20 px-3 py-1.5 rounded-lg">
                <Lock size={13} /> Locked
              </span>
            ) : canLock ? (
              <button
                onClick={handleLock}
                disabled={locking}
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-base-hover hover:bg-bad/10 hover:text-bad border border-base-border transition-colors disabled:opacity-50"
              >
                {locking ? <Loader2 size={13} className="animate-spin" /> : <Lock size={13} />}
                Lock Day
              </button>
            ) : null}
          </div>
        </div>

        {/* KPI strip */}
        {!loading && report && (
          <div className="flex gap-4 pb-3 overflow-x-auto text-nowrap">
            <KpiChip label="Leads"   value={totalLeads}            color="blue"  />
            <KpiChip label="Closed"  value={closedLeads}           color="green" />
            <KpiChip label="Conv %"  value={`${convPct}%`}         color="cyan"  />
            {canSeeCash && (
              <KpiChip label="Expenses" value={formatKES(totalExpenses)} color="amber" />
            )}
            {eod && canSeeCash && <>
              <KpiChip label="Total Sales" value={formatKES(eod.total_sales)} color="green"  />
              <KpiChip label="Bills"       value={eod.bill_count}             color="violet" />
              <KpiChip label="Grand Total" value={formatKES(eod.grand_total)} color="green"  />
            </>}
          </div>
        )}

        {/* Tab bar */}
        <div className="flex gap-1 -mb-px">
          {visibleTabs.map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === t.id
                    ? "border-volt text-volt"
                    : "border-transparent text-ink-dim hover:text-ink"
                }`}
              >
                <Icon size={15} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Tab content ────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-64 gap-2 text-ink-dim">
            <Loader2 size={20} className="animate-spin" /> Loading…
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <div className="flex items-center gap-2 text-bad">
              <AlertTriangle size={18} /> {error}
            </div>
            <button
              onClick={() => load(dateStr)}
              className="text-xs px-3 py-1.5 rounded-lg bg-base-hover border border-base-border hover:border-ink-dim transition-colors"
            >
              Retry
            </button>
          </div>
        ) : report ? (
          <>
            {activeTab === "operations" && (
              <OperationsTab
                report={report}
                setReport={(r) => setReport(r)}
                eod={eod}
                leads={leads}
                logistics={logistics}
                expenses={expenses}
                dateStr={dateStr}
                locked={locked}
                role={role}
                onViewEod={() => setActiveTab("eod")}
                loadEod={() => loadEod(dateStr)}
              />
            )}
            {activeTab === "leads" && (
              <LeadsTab
                leads={leads}
                setLeads={setLeads}
                dateStr={dateStr}
                locked={locked}
                callbacks={callbacks}
                setCallbacks={setCallbacks}
                role={role}
              />
            )}
            {activeTab === "logistics" && (
              <LogisticsTab
                logistics={logistics}
                setLogistics={setLogistics}
                zones={zones}
                dateStr={dateStr}
                locked={locked}
                role={role}
              />
            )}
            {activeTab === "cash" && canSeeCash && report && (
              <CashTab
                report={report}
                setReport={(r) => setReport(r)}
                expenses={expenses}
                setExpenses={setExpenses}
                dateStr={dateStr}
                locked={locked}
              />
            )}
            {activeTab === "eod" && canSeeEod && (
              <EodTab
                eod={eod}
                dateStr={dateStr}
                loading={!eod}
                onLoad={() => loadEod(dateStr)}
                session={session}
                role={role}
              />
            )}
            {activeTab === "traffic" && <TrafficTab />}
            {activeTab === "trends" && <TrendsTab />}
          </>
        ) : null}
      </div>
    </div>
  );
}
