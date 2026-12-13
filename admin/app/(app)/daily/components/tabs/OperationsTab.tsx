"use client";

import { useEffect, useState } from "react";
import {
  ShoppingBag, Banknote, CreditCard, Smartphone,
  Users, Truck, Wallet, Receipt, FileText, MousePointerClick, Calendar,
  AlertTriangle, Plus, Loader2, CheckCircle2, ClipboardList,
} from "lucide-react";
import { adminApi, formatKES } from "@/lib/api";
import type {
  DailyReport, Lead, LogisticsEntry, Expense, EodSnapshot, LinkClick,
  AdminRole, Incident, IncidentSeverity,
} from "../../types";
import KpiChip from "../shared/KpiChip";
import StatCard from "../shared/StatCard";
import Pill from "../shared/Pill";

interface Props {
  report: DailyReport;
  setReport: (fn: (prev: DailyReport | null) => DailyReport) => void;
  eod: EodSnapshot | null;
  leads: Lead[];
  logistics: LogisticsEntry[];
  expenses: Expense[];
  dateStr: string;
  locked: boolean;
  onViewEod: () => void;
  loadEod: () => void;
  role: AdminRole;
}

export default function OperationsTab({
  report,
  setReport,
  eod,
  leads,
  logistics,
  expenses,
  dateStr,
  onViewEod,
  loadEod,
  role,
  locked,
}: Props) {
  const [clicks, setClicks] = useState<LinkClick[]>([]);

  // ── Shift notes / staff on duty / incidents (Phase 9) ──────────────────
  const [shiftNotes, setShiftNotes]     = useState(report.shift_notes ?? "");
  const [staffOnDuty, setStaffOnDuty]   = useState(report.staff_on_duty ?? "");
  const [savingShift, setSavingShift]   = useState(false);
  const [incidents, setIncidents]       = useState<Incident[]>([]);
  const [openAll, setOpenAll]           = useState<Incident[]>([]);
  const [incidentText, setIncidentText] = useState("");
  const [incidentSev, setIncidentSev]   = useState<IncidentSeverity>("medium");
  const [addingIncident, setAddingIncident] = useState(false);

  useEffect(() => {
    setShiftNotes(report.shift_notes ?? "");
    setStaffOnDuty(report.staff_on_duty ?? "");
  }, [report.report_date, report.shift_notes, report.staff_on_duty]);

  useEffect(() => {
    let cancelled = false;
    adminApi.dailyGetIncidents(dateStr)
      .then((r: unknown) => { if (!cancelled) setIncidents(Array.isArray(r) ? (r as Incident[]) : []); })
      .catch(() => {});
    adminApi.dailyOpenIncidents()
      .then((r: unknown) => { if (!cancelled) setOpenAll(Array.isArray(r) ? (r as Incident[]) : []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [dateStr]);

  async function saveShiftFields() {
    setSavingShift(true);
    try {
      const updated = await adminApi.dailyUpdateReport(dateStr, {
        shift_notes: shiftNotes,
        staff_on_duty: staffOnDuty,
      });
      setReport(() => updated as DailyReport);    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to save shift details");
    } finally {
      setSavingShift(false);
    }
  }

  async function addIncident() {
    if (!incidentText.trim()) return;
    setAddingIncident(true);
    try {
      const row = await adminApi.dailyAddIncident(dateStr, {
        description: incidentText.trim(),
        severity: incidentSev,
      });
      setIncidents(prev => [row as Incident, ...prev]);
      setOpenAll(prev => [row as Incident, ...prev]);
      setIncidentText("");
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to log incident");
    } finally {
      setAddingIncident(false);
    }
  }

  async function toggleIncident(inc: Incident) {
    const nextResolved = !inc.resolved;
    try {
      const row = await adminApi.dailyUpdateIncident(inc.id, dateStr, {
        resolved: nextResolved,
      });
      setIncidents(prev => prev.map(i => i.id === inc.id ? (row as Incident) : i));
      setOpenAll(prev => nextResolved
        ? prev.filter(i => i.id !== inc.id)
        : [row as Incident, ...prev]);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to update incident");
    }
  }

  const SEV_PILL: Record<IncidentSeverity, string> = {
    low:    "bg-sky-500/15 text-sky-400",
    medium: "bg-amber-500/15 text-amber-400",
    high:   "bg-red-500/15 text-red-400",
  };

  // Load EOD on mount so financial cards populate immediately
  useEffect(() => {
    loadEod();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Load link clicks whenever dateStr changes
  useEffect(() => {
    let cancelled = false;
    adminApi
      .dailyGetClicks(dateStr)
      .then((r: unknown) => {
        if (!cancelled) setClicks(Array.isArray(r) ? (r as LinkClick[]) : []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [dateStr]);

  const totalLeads = leads.length;
  const closedLeads = leads.filter((l) => l.status === "closed").length;
  const convPct = totalLeads ? Math.round((closedLeads / totalLeads) * 100) : 0;

  const pickups = logistics
    .filter((l) => l.movement_type === "pickup")
    .reduce((s, l) => s + (l.quantity || 1), 0);
  const deliveries = logistics
    .filter((l) => l.movement_type === "delivery")
    .reduce((s, l) => s + (l.quantity || 1), 0);

  const totalExp = expenses.reduce((s, e) => s + parseFloat(String(e.amount || 0)), 0);
  const cashExp = expenses
    .filter((e) => e.payment_method === "cash")
    .reduce((s, e) => s + parseFloat(String(e.amount || 0)), 0);

  const opening = parseFloat(String(report?.opening_cash ?? 0));
  const cashIn = eod?.cash_in ?? 0;
  const expected = opening + cashIn - cashExp;

  const canSeeCash = role === "admin" || role === "superadmin";

  // Upcoming follow-ups: scheduled leads with follow_up_at within the next 24 h, or overdue
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const upcomingFollowUps = leads.filter(l => {
    if (!l.follow_up_at || l.status !== "scheduled") return false;
    const t = new Date(l.follow_up_at);
    return t <= in24h; // includes overdue (t < now) and within next 24 h
  });

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Financial cards */}
      {eod ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Today's Sales"
            value={formatKES(eod.total_sales)}
            sub={`${eod.bill_count} bills`}
            icon={ShoppingBag}
            color="green"
          />
          <StatCard
            label="Cash Collected"
            value={formatKES(eod.cash_in)}
            icon={Banknote}
            color="amber"
          />
          <StatCard
            label="Card Collected"
            value={formatKES(eod.card_in)}
            icon={CreditCard}
            color="blue"
          />
          <StatCard
            label="Online Collected"
            value={formatKES(eod.online_in)}
            icon={Smartphone}
            color="violet"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="card animate-pulse h-24 bg-base-hover" />
          ))}
        </div>
      )}

      {/* Summary row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Leads mini */}
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-3">
            <Users size={15} className="text-ink-dim" />
            <span className="text-sm font-semibold text-ink">Leads</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Pill label="Total" value={totalLeads} color="blue" />
            <Pill label="Closed" value={closedLeads} color="green" />
            <Pill label={`${convPct}%`} value="conv." color="cyan" swap />
          </div>
        </div>

        {/* Logistics mini */}
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-3">
            <Truck size={15} className="text-ink-dim" />
            <span className="text-sm font-semibold text-ink">Logistics</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Pill label="Pickups" value={pickups} color="blue" />
            <Pill label="Deliveries" value={deliveries} color="violet" />
          </div>
        </div>

        {/* Cash Drawer mini — gated by role */}
        {canSeeCash && (
          <div className="card p-4">
            <div className="flex items-center gap-2 mb-3">
              <Wallet size={15} className="text-ink-dim" />
              <span className="text-sm font-semibold text-ink">Cash Drawer</span>
            </div>
            <div className="text-xs text-ink-dim space-y-1">
              <div className="flex justify-between">
                <span>Opening</span>
                <span className="text-ink font-medium">{formatKES(opening)}</span>
              </div>
              <div className="flex justify-between">
                <span>Cash In</span>
                <span className="text-green-400 font-medium">+{formatKES(cashIn)}</span>
              </div>
              <div className="flex justify-between">
                <span>Expenses</span>
                <span className="text-bad font-medium">−{formatKES(cashExp)}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-base-border">
                <span className="font-semibold text-ink">Expected</span>
                <span className="text-ink font-bold">{formatKES(expected)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Upcoming Follow-ups card */}
        {upcomingFollowUps.length > 0 && (
          <div className="card p-4 md:col-span-3">
            <div className="flex items-center gap-2 mb-3">
              <Calendar size={15} className="text-amber-400" />
              <span className="text-sm font-semibold text-ink">Upcoming Follow-ups</span>
              <span className="text-xs text-ink-dim ml-auto">
                {upcomingFollowUps.length} lead{upcomingFollowUps.length !== 1 ? "s" : ""}
              </span>
            </div>
            <div className="space-y-1.5">
              {upcomingFollowUps.map(l => {
                const isOverdue = new Date(l.follow_up_at!) < now;
                const d = new Date(l.follow_up_at!);
                const timeLabel =
                  d.toLocaleDateString("en-KE", { weekday: "short" }) +
                  " " +
                  d.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", hour12: false });
                return (
                  <div key={l.id} className="flex items-center gap-3 text-xs">
                    <span
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${
                        isOverdue ? "bg-red-400" : "bg-amber-400"
                      }`}
                    />
                    <span className="text-ink font-medium min-w-0 truncate">
                      {l.customer_name ?? "Unknown"}
                    </span>
                    {l.phone && (
                      <span className="text-ink-dim font-mono">{l.phone}</span>
                    )}
                    <span className="text-ink-dim capitalize">{l.channel.replace("_", "-")}</span>
                    <span
                      className={`ml-auto font-medium tabular-nums ${
                        isOverdue ? "text-red-400" : "text-amber-400"
                      }`}
                    >
                      {timeLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Link Clicks Today */}
      {clicks.length > 0 && (
        <div className="card p-4">
          <div className="flex items-center gap-2 mb-3">
            <MousePointerClick size={15} className="text-ink-dim" />
            <span className="text-sm font-semibold text-ink">Link Clicks Today</span>
            <span className="text-xs text-ink-dim ml-auto">
              {clicks.reduce((s, c) => s + (c.clicks || 0), 0)} total
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {clicks.map((c) => (
              <div
                key={c.slug}
                className="flex items-center justify-between rounded-lg bg-base-hover px-3 py-2 text-xs"
              >
                <span className="text-ink-dim">{c.label}</span>
                <span className="text-ink font-bold">{c.clicks}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expenses quick view */}
      {expenses.length > 0 && (
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-ink flex items-center gap-2">
              <Receipt size={15} className="text-ink-dim" /> Expenses Today
            </span>
            <span className="text-sm font-bold text-bad">{formatKES(totalExp)}</span>
          </div>
          <div className="space-y-1">
            {expenses.slice(0, 5).map((e) => (
              <div key={e.id} className="flex justify-between text-xs text-ink-dim">
                <span>
                  {e.vendor} — {e.reason}
                </span>
                <span className="text-ink">{formatKES(parseFloat(String(e.amount)))}</span>
              </div>
            ))}
            {expenses.length > 5 && (
              <div className="text-xs text-ink-dim">+{expenses.length - 5} more…</div>
            )}
          </div>
        </div>
      )}

      {/* Shift notes & staff on duty (Phase 9) */}
      <div className="card p-4">
        <div className="flex items-center gap-2 mb-3">
          <ClipboardList size={15} className="text-ink-dim" />
          <span className="text-sm font-semibold text-ink">Shift Details</span>
          {locked && (
            <span className="text-xs text-ink-dim ml-auto">Day locked — read only</span>
          )}
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-ink-dim">Staff on duty</label>
            <input
              value={staffOnDuty}
              onChange={(e) => setStaffOnDuty(e.target.value)}
              disabled={locked}
              placeholder="e.g. Brian, Amina, Joe"
              className="input-sm"
            />
          </div>
          <div className="flex flex-col gap-1 md:col-span-1">
            <label className="text-xs text-ink-dim">Shift notes</label>
            <textarea
              value={shiftNotes}
              onChange={(e) => setShiftNotes(e.target.value)}
              disabled={locked}
              rows={3}
              placeholder="Anything the next shift should know…"
              className="input-sm resize-y"
            />
          </div>
        </div>
        <button
          onClick={saveShiftFields}
          disabled={savingShift || locked}
          className="btn-primary flex items-center gap-1.5 text-xs mt-3 !py-2 disabled:opacity-50"
        >
          {savingShift ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
          Save shift details
        </button>
      </div>

      {/* Incident log (Phase 9) */}
      <div className="card p-4">
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle size={15} className="text-amber-400" />
          <span className="text-sm font-semibold text-ink">Incident Log</span>
          <span className="text-xs text-ink-dim ml-auto">
            {incidents.filter(i => !i.resolved).length} unresolved today
          </span>
        </div>

        {!locked && (
          <div className="flex flex-wrap gap-2 items-end mb-3">
            <input
              value={incidentText}
              onChange={(e) => setIncidentText(e.target.value)}
              placeholder="Describe the incident…"
              className="input-sm flex-1 min-w-[16rem]"
            />
            <select
              value={incidentSev}
              onChange={(e) => setIncidentSev(e.target.value as IncidentSeverity)}
              className="select-sm w-28"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <button
              onClick={addIncident}
              disabled={addingIncident || !incidentText.trim()}
              className="btn-primary flex items-center gap-1.5 text-xs !py-2 disabled:opacity-50"
            >
              {addingIncident ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
              Log
            </button>
          </div>
        )}

        <div className="space-y-1.5">
          {incidents.length === 0 && (
            <p className="text-xs text-ink-dim">No incidents logged for this day.</p>
          )}
          {incidents.map((inc) => (
            <div key={inc.id} className="flex items-center gap-3 text-xs">
              <span className={`px-2 py-0.5 rounded-full font-medium capitalize ${SEV_PILL[inc.severity] ?? SEV_PILL.medium}`}>
                {inc.severity}
              </span>
              <span className={`min-w-0 flex-1 truncate ${inc.resolved ? "text-ink-dim line-through" : "text-ink"}`}>
                {inc.description}
              </span>
              {!locked && (
                <button
                  onClick={() => toggleIncident(inc)}
                  className={`px-2 py-0.5 rounded-full border transition-colors ${
                    inc.resolved
                      ? "border-base-border text-ink-dim hover:border-ink-dim"
                      : "border-green-500/30 text-green-400 hover:bg-green-500/10"
                  }`}
                >
                  {inc.resolved ? "Re-open" : "Resolve"}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Carry-forward: unresolved incidents from earlier days (Phase 9) */}
      {openAll.filter(i => i.daily_report_id !== report.id).length > 0 && (
        <div className="card p-4 border-amber-500/30">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={15} className="text-amber-400" />
            <span className="text-sm font-semibold text-ink">Carry-forward — unresolved incidents</span>
          </div>
          <div className="space-y-1.5">
            {openAll
              .filter(i => i.daily_report_id !== report.id)
              .slice(0, 10)
              .map((inc) => (
                <div key={inc.id} className="flex items-center gap-3 text-xs">
                  <span className="text-ink-dim font-mono flex-shrink-0">
                    {inc.report_date ?? "—"}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full font-medium capitalize ${SEV_PILL[inc.severity] ?? SEV_PILL.medium}`}>
                    {inc.severity}
                  </span>
                  <span className="text-ink min-w-0 flex-1 truncate">{inc.description}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      <button
        onClick={onViewEod}
        className="btn-primary flex items-center gap-2 text-sm"
      >
        <FileText size={15} /> View Full EOD Report
      </button>
    </div>
  );
}
