"use client";

import { useEffect, useState } from "react";
import {
  ShoppingBag, Banknote, CreditCard, Smartphone,
  Users, Truck, Wallet, Receipt, FileText, MousePointerClick,
} from "lucide-react";
import { adminApi, formatKES } from "@/lib/api";
import type { DailyReport, Lead, LogisticsEntry, Expense, EodSnapshot, LinkClick, AdminRole } from "../../types";
import KpiChip from "../shared/KpiChip";
import StatCard from "../shared/StatCard";
import Pill from "../shared/Pill";

interface Props {
  report: DailyReport;
  eod: EodSnapshot | null;
  leads: Lead[];
  logistics: LogisticsEntry[];
  expenses: Expense[];
  dateStr: string;
  onViewEod: () => void;
  loadEod: () => void;
  role: AdminRole;
}

export default function OperationsTab({
  report,
  eod,
  leads,
  logistics,
  expenses,
  dateStr,
  onViewEod,
  loadEod,
  role,
}: Props) {
  const [clicks, setClicks] = useState<LinkClick[]>([]);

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

      <button
        onClick={onViewEod}
        className="btn-primary flex items-center gap-2 text-sm"
      >
        <FileText size={15} /> View Full EOD Report
      </button>
    </div>
  );
}
