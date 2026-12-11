"use client";

import { useEffect, useState } from "react";
import { Wallet, Receipt, Loader2, Plus, Trash2 } from "lucide-react";
import { adminApi, formatKES } from "@/lib/api";
import type { DailyReport, Expense, EodSnapshot } from "../../types";

interface Props {
  report: DailyReport;
  setReport: (r: DailyReport) => void;
  expenses: Expense[];
  setExpenses: (fn: (prev: Expense[]) => Expense[]) => void;
  dateStr: string;
  locked: boolean;
}

// ── Drawer row helper ─────────────────────────────────────────────────────

function DrawerRow({
  label,
  note,
  children,
  bold,
}: {
  label: string;
  note?: string;
  children: React.ReactNode;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <span className={`text-sm ${bold ? "font-semibold text-ink" : "text-ink-dim"}`}>
          {label}
        </span>
        {note && <span className="text-xs text-ink-dim/60 ml-2">({note})</span>}
      </div>
      {children}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────

export default function CashTab({
  report,
  setReport,
  expenses,
  setExpenses,
  dateStr,
  locked,
}: Props) {
  const [opening, setOpening] = useState(parseFloat(String(report?.opening_cash ?? 0)));
  const [counted, setCounted] = useState(parseFloat(String(report?.counted_cash ?? 0)));
  const [saving, setSaving] = useState(false);

  // Cash-in loaded from EOD endpoint
  const [cashIn, setCashIn] = useState(0);
  const [cashSynced, setCashSynced] = useState(false);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);

  // Expense form state
  const [vendor, setVendor] = useState("");
  const [reason, setReason] = useState("");
  const [billRef, setBillRef] = useState("");
  const [method, setMethod] = useState("cash");
  const [amount, setAmount] = useState("");
  const [addingExp, setAddingExp] = useState(false);

  // Sync cash-in from EOD on mount and when dateStr changes
  useEffect(() => {
    setCashSynced(false);
    adminApi
      .dailyEod(dateStr)
      .then((data: EodSnapshot) => {
        setCashIn(data.cash_in ?? 0);
        setCashSynced(true);
        const now = new Date();
        setSyncedAt(
          now.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })
        );
      })
      .catch(() => {
        // Non-fatal: drawer still works without the live figure
      });
  }, [dateStr]);

  // Keep opening/counted in sync if report prop changes (e.g. after save)
  useEffect(() => {
    setOpening(parseFloat(String(report?.opening_cash ?? 0)));
    setCounted(parseFloat(String(report?.counted_cash ?? 0)));
  }, [report]);

  const cashExpenses = expenses
    .filter((e) => e.payment_method === "cash")
    .reduce((s, e) => s + parseFloat(String(e.amount || 0)), 0);

  const totalExpenses = expenses.reduce(
    (s, e) => s + parseFloat(String(e.amount || 0)),
    0
  );

  const expected = opening + cashIn - cashExpenses;
  const difference = counted - expected;
  const diffColor =
    difference === 0
      ? "text-green-400"
      : difference < 0
      ? "text-red-400"
      : "text-amber-400";

  async function saveDrawer() {
    setSaving(true);
    try {
      const r = await adminApi.dailyUpdateReport(dateStr, {
        opening_cash: opening,
        counted_cash: counted,
      });
      setReport(r as DailyReport);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to save drawer");
    } finally {
      setSaving(false);
    }
  }

  async function addExpense() {
    if (!vendor || !reason || !amount) return;
    setAddingExp(true);
    try {
      const row = await adminApi.dailyAddExpense(dateStr, {
        vendor,
        reason,
        bill_ref: billRef || undefined,
        payment_method: method,
        amount: parseFloat(amount),
      });
      setExpenses((prev) => [...prev, row as Expense]);
      setVendor("");
      setReason("");
      setBillRef("");
      setAmount("");
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to add expense");
    } finally {
      setAddingExp(false);
    }
  }

  async function deleteExpense(id: string) {
    if (!confirm("Remove this expense?")) return;
    try {
      await adminApi.dailyDeleteExpense(id, dateStr);
      setExpenses((prev) => prev.filter((e) => e.id !== id));
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to delete expense");
    }
  }

  // Group expenses by payment method for the footer totals
  const byMethod: Record<string, number> = {};
  for (const e of expenses) {
    byMethod[e.payment_method] =
      (byMethod[e.payment_method] ?? 0) + parseFloat(String(e.amount || 0));
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      {/* Cash Drawer Reconciliation */}
      <div className="card p-5">
        <h3 className="text-sm font-bold text-ink mb-4 flex items-center gap-2">
          <Wallet size={15} /> Cash Drawer Reconciliation
        </h3>
        <div className="space-y-3">
          <DrawerRow label="Opening Cash" note="Float at shift start">
            <input
              type="number"
              disabled={locked}
              value={opening}
              onChange={(e) => setOpening(parseFloat(e.target.value) || 0)}
              className="input-sm w-36 text-right"
              placeholder="0"
            />
          </DrawerRow>

          <DrawerRow
            label="+ Cash In"
            note={
              cashSynced && syncedAt
                ? `last synced ${syncedAt}`
                : "syncing…"
            }
          >
            <span className="text-green-400 font-semibold text-sm">
              {cashSynced ? formatKES(cashIn) : "—"}
            </span>
          </DrawerRow>

          <DrawerRow label="− Cash Expenses" note="Cash payments from expenses">
            <span className="text-bad font-semibold text-sm">
              {formatKES(cashExpenses)}
            </span>
          </DrawerRow>

          <div className="border-t border-base-border pt-3">
            <DrawerRow label="= Expected in Drawer" bold>
              <span className="font-bold text-ink text-sm">{formatKES(expected)}</span>
            </DrawerRow>
          </div>

          <DrawerRow label="Counted Cash" note="Physical count at close">
            <input
              type="number"
              disabled={locked}
              value={counted}
              onChange={(e) => setCounted(parseFloat(e.target.value) || 0)}
              className="input-sm w-36 text-right"
              placeholder="0"
            />
          </DrawerRow>

          <div className="border-t border-base-border pt-3">
            <DrawerRow label="Difference" bold>
              <span className={`font-bold text-sm ${diffColor}`}>
                {difference >= 0 ? "+" : ""}
                {formatKES(difference)}
                {difference === 0 && " ✓"}
              </span>
            </DrawerRow>
          </div>
        </div>

        {!locked && (
          <button
            onClick={saveDrawer}
            disabled={saving}
            className="btn-primary flex items-center gap-2 text-xs mt-4"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : null}
            Save Drawer
          </button>
        )}
      </div>

      {/* Add Expense */}
      {!locked && (
        <div className="card p-4">
          <h3 className="text-sm font-bold text-ink mb-3 flex items-center gap-2">
            <Receipt size={15} /> Log Expense
          </h3>
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Vendor</label>
              <input
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g. Supplier"
                className="input-sm w-32"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Reason</label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Transport"
                className="input-sm w-32"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Bill Ref</label>
              <input
                value={billRef}
                onChange={(e) => setBillRef(e.target.value)}
                placeholder="optional"
                className="input-sm w-24"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="select-sm"
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="transfer">Transfer</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Amount (KES)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="input-sm w-24"
              />
            </div>
            <button
              onClick={addExpense}
              disabled={addingExp || !vendor || !reason || !amount}
              className="btn-primary flex items-center gap-1.5 text-xs !py-2 self-end"
            >
              {addingExp ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}{" "}
              Add
            </button>
          </div>
        </div>
      )}

      {/* Expenses table */}
      {expenses.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-4 py-2.5 bg-base-hover border-b border-base-border flex items-center justify-between">
            <span className="text-sm font-semibold text-ink">Expenses</span>
            <span className="text-sm font-bold text-bad">{formatKES(totalExpenses)}</span>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-ink-dim border-b border-base-border">
                <th className="px-4 py-2 text-left font-medium">Vendor</th>
                <th className="px-4 py-2 text-left font-medium">Reason</th>
                <th className="px-4 py-2 text-left font-medium">Bill #</th>
                <th className="px-4 py-2 text-left font-medium">Method</th>
                <th className="px-4 py-2 text-right font-medium">Amount</th>
                {!locked && <th className="px-4 py-2" />}
              </tr>
            </thead>
            <tbody>
              {expenses.map((exp) => (
                <tr
                  key={exp.id}
                  className="border-b border-base-border last:border-0 hover:bg-base-hover/40"
                >
                  <td className="px-4 py-2.5 text-xs text-ink">{exp.vendor}</td>
                  <td className="px-4 py-2.5 text-xs text-ink-dim">{exp.reason}</td>
                  <td className="px-4 py-2.5 text-xs text-ink-dim">{exp.bill_ref ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        exp.payment_method === "cash"
                          ? "bg-amber-500/15 text-amber-400"
                          : exp.payment_method === "card"
                          ? "bg-blue-500/15 text-blue-400"
                          : "bg-violet-500/15 text-violet-400"
                      }`}
                    >
                      {exp.payment_method}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-ink text-right font-medium">
                    {formatKES(parseFloat(String(exp.amount)))}
                  </td>
                  {!locked && (
                    <td className="px-4 py-2.5">
                      <button
                        onClick={() => deleteExpense(exp.id)}
                        className="p-1 rounded hover:text-bad transition-colors"
                      >
                        <Trash2 size={13} className="text-ink-dim" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer breakdown by method */}
          <div className="px-4 py-3 bg-base-hover border-t border-base-border flex flex-wrap gap-4 text-xs">
            {Object.entries(byMethod).map(([m, v]) => (
              <span key={m} className="text-ink-dim">
                {m.charAt(0).toUpperCase() + m.slice(1)}:{" "}
                <span className="text-ink font-semibold">{formatKES(v)}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
