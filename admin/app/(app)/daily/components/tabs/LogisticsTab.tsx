"use client";

import { useEffect, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, Plus, Trash2, Loader2 } from "lucide-react";
import { adminApi } from "@/lib/api";
import KpiChip from "../shared/KpiChip";
import type { LogisticsEntry, MovementType, FulfillmentBy, Zone, AdminRole } from "../../types";

// ── Props ─────────────────────────────────────────────────────────────────

interface Props {
  logistics: LogisticsEntry[];
  setLogistics: (fn: (prev: LogisticsEntry[]) => LogisticsEntry[]) => void;
  zones: Zone[];
  dateStr: string;
  locked: boolean;
  role: AdminRole;
}

// ── SLA dot (Phase 5) ──────────────────────────────────────────────────────
// Green <3h since logged, amber <8h, red later. Only shown for today's rows —
// historical entries have no live SLA meaning.

function slaDotClass(dateStr: string, createdAt?: string | null): string | null {
  if (!createdAt) return null;
  const todayStr = new Date().toISOString().slice(0, 10);
  if (dateStr !== todayStr) return null;
  const ageH = (Date.now() - new Date(createdAt).getTime()) / 36e5;
  if (ageH < 3) return "bg-green-400";
  if (ageH < 8) return "bg-amber-400";
  return "bg-red-400";
}

// ── Main component ────────────────────────────────────────────────────────

export default function LogisticsTab({
  logistics, setLogistics, zones, dateStr, locked, role,
}: Props) {
  const canDelete = role === "admin" || role === "superadmin";

  // ── Form state ──────────────────────────────────────────────────────
  const [movType, setMovType] = useState<MovementType>("pickup");
  const [fulfill, setFulfill] = useState<FulfillmentBy>("us");
  const [zoneId, setZoneId]   = useState("");
  const [qty, setQty]         = useState(1);
  const [custName, setCustName]     = useState("");
  const [custPhone, setCustPhone]   = useState("");
  const [driverName, setDriverName] = useState("");
  const [adding, setAdding]   = useState(false);

  // Previously used driver names → datalist suggestions
  const knownDrivers = Array.from(
    new Set(logistics.map(l => l.driver_name).filter(Boolean) as string[])
  );

  // Seed zone selector once zones load
  useEffect(() => {
    if (zones.length > 0 && !zoneId) setZoneId(zones[0].id);
  }, [zones, zoneId]);

  // ── Computed totals ─────────────────────────────────────────────────
  const pickups    = logistics.filter(l => l.movement_type === "pickup");
  const deliveries = logistics.filter(l => l.movement_type === "delivery");

  const pUs    = pickups.filter(l => l.fulfillment_by === "us").reduce((s, l) => s + (l.quantity ?? 1), 0);
  const pNotUs = pickups.filter(l => l.fulfillment_by === "not_us").reduce((s, l) => s + (l.quantity ?? 1), 0);
  const dUs    = deliveries.filter(l => l.fulfillment_by === "us").reduce((s, l) => s + (l.quantity ?? 1), 0);
  const dNotUs = deliveries.filter(l => l.fulfillment_by === "not_us").reduce((s, l) => s + (l.quantity ?? 1), 0);

  // ── Add movement ────────────────────────────────────────────────────
  async function handleAdd() {
    if (locked || !zoneId) return;
    setAdding(true);
    try {
      const row = await adminApi.dailyAddLogistics(dateStr, {
        movement_type: movType,
        fulfillment_by: fulfill,
        zone_id: zoneId,
        quantity: qty,
        customer_name: custName.trim() || undefined,
        customer_phone: custPhone.trim() || undefined,
        driver_name: driverName.trim() || undefined,
      });
      setLogistics(prev => [...prev, row]);
      setQty(1);
      setCustName("");
      setCustPhone("");
      setDriverName("");
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to add logistics entry");
    } finally {
      setAdding(false);
    }
  }

  // ── Delete movement ─────────────────────────────────────────────────
  async function handleDelete(id: string) {
    if (locked) return;
    if (!confirm("Remove this entry?")) return;
    try {
      await adminApi.dailyDeleteLogistics(id, dateStr);
      setLogistics(prev => prev.filter(l => l.id !== id));
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to delete logistics entry");
    }
  }

  // ── Group by movement type, then zone name ──────────────────────────
  const groups: Record<MovementType, Record<string, LogisticsEntry[]>> = {
    pickup:   {},
    delivery: {},
  };
  for (const l of logistics) {
    const mt   = l.movement_type;
    const zone = l.zone_name ?? "Unknown";
    if (!groups[mt][zone]) groups[mt][zone] = [];
    groups[mt][zone].push(l);
  }

  // ── Render ──────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-5 max-w-4xl">
      {/* Quick-add bar */}
      {!locked && (
        <div className="card p-4">
          <p className="text-xs font-semibold text-ink-dim uppercase tracking-wide mb-3">Log Movement</p>
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Type</label>
              <select
                value={movType}
                onChange={e => setMovType(e.target.value as MovementType)}
                className="select-sm"
              >
                <option value="pickup">Pickup</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Driver</label>
              <select
                value={fulfill}
                onChange={e => setFulfill(e.target.value as FulfillmentBy)}
                className="select-sm"
              >
                <option value="us">Us</option>
                <option value="not_us">Not Us</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Zone</label>
              <select
                value={zoneId}
                onChange={e => setZoneId(e.target.value)}
                className="select-sm w-48"
              >
                {zones.map(z => (
                  <option key={z.id} value={z.id}>{z.zone_name}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Qty</label>
              <select
                value={qty}
                onChange={e => setQty(Number(e.target.value))}
                className="select-sm w-16"
              >
                {[...Array(20)].map((_, i) => (
                  <option key={i + 1} value={i + 1}>{i + 1}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Driver</label>
              <input
                list="bt-drivers"
                value={driverName}
                onChange={e => setDriverName(e.target.value)}
                placeholder="Named driver"
                className="input-sm w-36"
              />
              <datalist id="bt-drivers">
                {knownDrivers.map(d => <option key={d} value={d} />)}
              </datalist>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Customer name</label>
              <input
                value={custName}
                onChange={e => setCustName(e.target.value)}
                placeholder="Optional"
                className="input-sm w-40"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Customer phone</label>
              <input
                value={custPhone}
                onChange={e => setCustPhone(e.target.value)}
                placeholder="Optional"
                className="input-sm w-36"
              />
            </div>
            <button
              onClick={handleAdd}
              disabled={adding || !zoneId}
              className="btn-primary flex items-center gap-1.5 text-xs !py-2 self-end"
            >
              {adding ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
              Add
            </button>
          </div>
        </div>
      )}

      {/* Summary strip */}
      <div className="flex flex-wrap gap-2">
        <KpiChip
          label={`Pickups ${pUs + pNotUs}`}
          value={`Us ${pUs} / Not-Us ${pNotUs}`}
          color="blue"
        />
        <KpiChip
          label={`Deliveries ${dUs + dNotUs}`}
          value={`Us ${dUs} / Not-Us ${dNotUs}`}
          color="violet"
        />
      </div>

      {/* Tables */}
      {logistics.length === 0 ? (
        <div className="card p-8 text-center text-ink-dim text-sm">
          No movements logged yet today.
        </div>
      ) : (
        (["pickup", "delivery"] as const).map(mt => {
          const zoneMap = groups[mt];
          if (Object.keys(zoneMap).length === 0) return null;
          return (
            <div key={mt} className="card overflow-hidden">
              <div className="px-4 py-2.5 bg-base-hover border-b border-base-border flex items-center gap-2">
                {mt === "pickup"
                  ? <ArrowDownToLine size={14} className="text-blue-400" />
                  : <ArrowUpFromLine size={14} className="text-violet-400" />}
                <span className="text-sm font-semibold text-ink capitalize">
                  {mt === "pickup" ? "Pickups" : "Deliveries"}
                </span>
              </div>

              {Object.entries(zoneMap).map(([zone, rows]) => {
                const zoneQty = rows.reduce((s, r) => s + (r.quantity ?? 1), 0);
                return (
                  <div key={zone}>
                    <div className="px-4 py-1.5 bg-base-hover/50 border-b border-base-border text-xs text-ink-dim font-medium">
                      {zone} — {zoneQty} item{zoneQty !== 1 ? "s" : ""}
                    </div>
                    {rows.map((row, i) => (
                      <div
                        key={row.id}
                        className="flex items-center gap-4 px-4 py-2.5 border-b border-base-border last:border-0 hover:bg-base-hover/30 text-sm"
                      >
                        <span className="text-ink-dim text-xs w-5">{i + 1}</span>
                        {(() => {
                          const dot = slaDotClass(dateStr, row.created_at);
                          return dot ? (
                            <span
                              className={`w-2 h-2 rounded-full flex-shrink-0 ${dot}`}
                              title="Time since logged: green <3h, amber <8h, red 8h+"
                            />
                          ) : null;
                        })()}
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          row.fulfillment_by === "us"
                            ? "bg-green-500/15 text-green-400"
                            : "bg-amber-500/15 text-amber-400"
                        }`}>
                          {row.fulfillment_by === "us" ? "Us" : "Not Us"}
                        </span>
                        <span className="text-xs text-ink-dim">Qty: {row.quantity ?? 1}</span>
                        {row.driver_name && (
                          <span className="text-xs font-medium text-blue-400">
                            {row.driver_name}
                          </span>
                        )}
                        {row.customer_name && (
                          <span className="text-xs font-medium text-ink truncate max-w-[10rem]">
                            {row.customer_name}
                            {row.customer_phone ? ` · ${row.customer_phone}` : ""}
                          </span>
                        )}
                        {row.notes && (
                          <span className="text-xs text-ink-dim italic truncate max-w-xs">
                            {row.notes}
                          </span>
                        )}
                        {canDelete && !locked && (
                          <button
                            onClick={() => handleDelete(row.id)}
                            className="ml-auto p-1 rounded hover:text-bad transition-colors"
                          >
                            <Trash2 size={13} className="text-ink-dim" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          );
        })
      )}
    </div>
  );
}
