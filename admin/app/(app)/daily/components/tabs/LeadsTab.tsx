"use client";

import { useState } from "react";
import {
  Phone, MessageCircle, User, Plus, Trash2, Loader2, CheckCircle2,
} from "lucide-react";
import { adminApi } from "@/lib/api";
import KpiChip from "../shared/KpiChip";
import type {
  Lead, LeadChannel, LeadSource, LeadStatus, CallbackRequest, AdminRole,
} from "../../types";

// ── Props ─────────────────────────────────────────────────────────────────

interface Props {
  leads: Lead[];
  setLeads: (fn: (prev: Lead[]) => Lead[]) => void;
  dateStr: string;
  locked: boolean;
  callbacks: CallbackRequest[];
  setCallbacks: (fn: (prev: CallbackRequest[]) => CallbackRequest[]) => void;
  role: AdminRole;
}

// ── LeadRow subcomponent ──────────────────────────────────────────────────

interface LeadRowProps {
  lead: Lead;
  idx: number;
  locked: boolean;
  canDelete: boolean;
  onStatus: (status: LeadStatus) => void;
  onDelete: () => void;
}

function LeadRow({ lead, idx, locked, canDelete, onStatus, onDelete }: LeadRowProps) {
  const srcLabel: Record<LeadSource, string> = {
    google:      "Google",
    google_maps: "Google Maps",
    website:     "Website",
    instagram:   "Instagram",
    facebook:    "Facebook",
    tiktok:      "TikTok",
    youtube:     "YouTube",
    threads:     "Threads",
    referral:    "Referral",
    other:       "Other",
    unknown:     "Unknown",
  };
  const chLabel: Record<LeadChannel, string> = {
    call:     "Call",
    whatsapp: "WhatsApp",
    walk_in:  "Walk-in",
  };

  const label = lead.source
    ? `${chLabel[lead.channel]} · ${srcLabel[lead.source]}`
    : chLabel[lead.channel];

  return (
    <tr className="border-b border-base-border last:border-0 hover:bg-base-hover/40 transition-colors">
      <td className="px-4 py-2.5 text-ink-dim text-xs">{idx}</td>
      <td className="px-4 py-2.5 text-xs text-ink">{label}</td>
      <td className="px-4 py-2.5 text-xs text-ink-dim">
        <div className="flex flex-col">
          <span>
            {lead.customer_name || lead.phone
              ? `${lead.customer_name ?? ""}${lead.customer_name && lead.phone ? " · " : ""}${lead.phone ?? ""}`
              : "—"}
          </span>
          {lead.sale_detail && (
            <span className="text-[11px] text-green-400/80">{lead.sale_detail}</span>
          )}
        </div>
      </td>
      <td className="px-4 py-2.5">
        <div className="flex gap-1">
          {(["pending", "closed", "lost"] as const).map(s => (
            <button
              key={s}
              disabled={locked}
              onClick={() => onStatus(s)}
              className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                lead.status === s
                  ? s === "closed" ? "bg-green-500/20 text-green-400 border-green-500/30"
                  : s === "lost"   ? "bg-red-500/20 text-red-400 border-red-500/30"
                                   : "bg-blue-500/20 text-blue-400 border-blue-500/30"
                  : "border-base-border text-ink-dim hover:border-ink-dim"
              } disabled:cursor-default`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </td>
      {canDelete && !locked && (
        <td className="px-4 py-2.5">
          <button onClick={onDelete} className="p-1 rounded hover:text-bad transition-colors">
            <Trash2 size={13} className="text-ink-dim" />
          </button>
        </td>
      )}
    </tr>
  );
}

// ── Main component ────────────────────────────────────────────────────────

export default function LeadsTab({
  leads, setLeads, dateStr, locked, callbacks, setCallbacks, role,
}: Props) {
  const canDelete = role === "admin" || role === "superadmin";

  // ── Add form state ──────────────────────────────────────────────────
  const [channel, setChannel] = useState<LeadChannel>("whatsapp");
  const [source, setSource]   = useState<LeadSource>("unknown");
  const [qty, setQty]         = useState(1);
  const [name, setName]       = useState("");
  const [phone, setPhone]     = useState("");
  const [adding, setAdding]   = useState(false);

  // ── Computed KPIs ───────────────────────────────────────────────────
  const totalLeads   = leads.length;
  const closedLeads  = leads.filter(l => l.status === "closed").length;
  const pendingLeads = leads.filter(l => l.status === "pending").length;
  const lostLeads    = leads.filter(l => l.status === "lost").length;
  const schedLeads   = leads.filter(l => l.status === "scheduled").length;
  const convPct      = totalLeads ? Math.round(closedLeads / totalLeads * 100) : 0;

  // ── Add lead ────────────────────────────────────────────────────────
  async function handleAdd() {
    if (locked) return;
    setAdding(true);
    try {
      const rows = await adminApi.dailyAddLeads(dateStr, {
        channel,
        source,
        quantity: qty,
        customer_name: name || undefined,
        phone: phone || undefined,
      });
      setLeads(prev => [...prev, ...(Array.isArray(rows) ? rows : [rows])]);
      setName(""); setPhone(""); setQty(1);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to add lead");
    } finally {
      setAdding(false);
    }
  }

  // ── Close modal state ───────────────────────────────────────────────
  const [closingLead, setClosingLead] = useState<Lead | null>(null);
  const [saleDetail, setSaleDetail]   = useState("");
  const [savingClose, setSavingClose] = useState(false);

  // ── Status update ───────────────────────────────────────────────────
  async function handleStatus(lead: Lead, status: LeadStatus) {
    if (locked) return;
    if (status === "closed") {
      setClosingLead(lead);
      setSaleDetail(lead.sale_detail ?? "");
      return;
    }
    try {
      const updated = await adminApi.dailyUpdateLead(lead.id, dateStr, { status });
      setLeads(prev => prev.map(l => l.id === lead.id ? updated : l));
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to update lead");
    }
  }

  async function confirmClose() {
    if (!closingLead) return;
    setSavingClose(true);
    try {
      const updated = await adminApi.dailyUpdateLead(closingLead.id, dateStr, {
        status: "closed",
        sale_detail: saleDetail.trim() || undefined,
      });
      setLeads(prev => prev.map(l => l.id === closingLead.id ? updated : l));
      setClosingLead(null);
      setSaleDetail("");
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to close lead");
    } finally {
      setSavingClose(false);
    }
  }

  // ── Delete lead ─────────────────────────────────────────────────────
  async function handleDelete(id: string) {
    if (locked) return;
    if (!confirm("Remove this lead?")) return;
    try {
      await adminApi.dailyDeleteLead(id, dateStr);
      setLeads(prev => prev.filter(l => l.id !== id));
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to delete lead");
    }
  }

  // ── Group by channel ────────────────────────────────────────────────
  const groups: Record<string, Lead[]> = {};
  for (const l of leads) {
    if (!groups[l.channel]) groups[l.channel] = [];
    groups[l.channel].push(l);
  }

  const channelLabel: Record<LeadChannel, string> = {
    call:     "Calls",
    whatsapp: "WhatsApp",
    walk_in:  "Walk-in",
  };
  const channelIcon: Record<LeadChannel, React.ElementType> = {
    call:     Phone,
    whatsapp: MessageCircle,
    walk_in:  User,
  };

  // ── Render ──────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-5 max-w-4xl">
      {/* Quick-add bar */}
      {!locked && (
        <div className="card p-4">
          <p className="text-xs font-semibold text-ink-dim uppercase tracking-wide mb-3">Log Inquiry</p>
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Channel</label>
              <select
                value={channel}
                onChange={e => setChannel(e.target.value as LeadChannel)}
                className="select-sm"
              >
                <option value="call">Call</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="walk_in">Walk-in</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Source</label>
              <select
                value={source}
                onChange={e => setSource(e.target.value as LeadSource)}
                className="select-sm"
              >
                <option value="unknown">Unknown</option>
                <option value="google">Google</option>
                <option value="google_maps">Google Maps</option>
                <option value="website">Website</option>
                <option value="instagram">Instagram</option>
                <option value="facebook">Facebook</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube</option>
                <option value="threads">Threads</option>
                <option value="referral">Referral</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Qty</label>
              <select
                value={qty}
                onChange={e => setQty(Number(e.target.value))}
                className="select-sm w-16"
              >
                {[...Array(10)].map((_, i) => (
                  <option key={i + 1} value={i + 1}>{i + 1}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Name (opt.)</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Customer name"
                className="input-sm w-36"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Phone (opt.)</label>
              <input
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="07…"
                className="input-sm w-32"
              />
            </div>
            <button
              onClick={handleAdd}
              disabled={adding}
              className="btn-primary flex items-center gap-1.5 text-xs !py-2 self-end"
            >
              {adding ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
              Add Lead{qty > 1 ? `s (${qty})` : ""}
            </button>
          </div>
        </div>
      )}

      {/* KPI strip */}
      <div className="flex flex-wrap gap-2">
        <KpiChip label="Total" value={totalLeads} color="blue" />
        <KpiChip label="Closed" value={closedLeads} color="green" />
        <KpiChip label="Pending" value={pendingLeads} color="amber" />
        <KpiChip label="Lost" value={lostLeads} color="violet" />
        {schedLeads > 0 && <KpiChip label="Scheduled" value={schedLeads} color="cyan" />}
        <KpiChip label={`${convPct}% Conv.`} value="" color="cyan" />
      </div>

      {/* Lead table grouped by channel */}
      {totalLeads === 0 ? (
        <div className="card p-8 text-center text-ink-dim text-sm">No leads logged yet today.</div>
      ) : (
        Object.entries(groups).map(([ch, rows]) => {
          const channel = ch as LeadChannel;
          const Icon = channelIcon[channel] ?? User;
          return (
            <div key={ch} className="card overflow-hidden">
              <div className="px-4 py-2.5 bg-base-hover border-b border-base-border flex items-center gap-2">
                <Icon size={14} className="text-ink-dim" />
                <span className="text-sm font-semibold text-ink">
                  {channelLabel[channel] ?? ch}
                </span>
                <span className="text-xs text-ink-dim ml-auto">
                  {rows.length} entr{rows.length === 1 ? "y" : "ies"}
                </span>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-ink-dim border-b border-base-border">
                    <th className="px-4 py-2 text-left font-medium">#</th>
                    <th className="px-4 py-2 text-left font-medium">Channel · Source</th>
                    <th className="px-4 py-2 text-left font-medium">Customer</th>
                    <th className="px-4 py-2 text-left font-medium">Status</th>
                    {canDelete && !locked && <th className="px-4 py-2" />}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((lead, i) => (
                    <LeadRow
                      key={lead.id}
                      lead={lead}
                      idx={i + 1}
                      locked={locked}
                      canDelete={canDelete}
                      onStatus={s => handleStatus(lead, s)}
                      onDelete={() => handleDelete(lead.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          );
        })
      )}

      {/* Close lead modal */}
      {closingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-md p-5 space-y-4">
            <h3 className="text-sm font-bold text-ink">Mark Lead as Closed</h3>
            <p className="text-xs text-ink-dim">What was sold or booked? (optional but recommended)</p>
            <input
              value={saleDetail}
              onChange={e => setSaleDetail(e.target.value)}
              placeholder="e.g. iPhone 12 screen repair, sold charger"
              className="input-sm w-full"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setClosingLead(null); setSaleDetail(""); }}
                className="btn-ghost text-xs !py-2"
              >
                Cancel
              </button>
              <button
                onClick={confirmClose}
                disabled={savingClose}
                className="btn-primary text-xs !py-2 flex items-center gap-1.5"
              >
                {savingClose
                  ? <Loader2 size={13} className="animate-spin" />
                  : <CheckCircle2 size={13} />}
                Save as Closed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Callback requests */}
      <div className="card overflow-hidden mt-5">
        <div className="px-4 py-3 border-b border-base-border flex items-center gap-2">
          <Phone size={14} className="text-ink-dim" />
          <h3 className="font-semibold text-sm text-ink">Callback requests today</h3>
          <span className="ml-auto text-xs text-ink-dim">
            {callbacks.length} request{callbacks.length !== 1 ? "s" : ""}
          </span>
        </div>
        {callbacks.length === 0 ? (
          <p className="px-4 py-6 text-xs text-ink-dim">No callback requests today.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {callbacks.map(cb => (
                <tr key={cb.id} className="border-b border-base-border/50 last:border-0">
                  <td className="px-4 py-3 font-mono text-ink">{cb.phone}</td>
                  <td className="px-4 py-3 text-ink-muted text-xs max-w-[200px] truncate">
                    {cb.note ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-dim">
                    {new Date(cb.requested_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      cb.status === "called"
                        ? "bg-green-900/30 text-green-400"
                        : cb.status === "dismissed"
                        ? "bg-red-900/30 text-red-400"
                        : "bg-amber-900/30 text-amber-400"
                    }`}>
                      {cb.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {cb.status === "pending" && (
                        <>
                          <button
                            onClick={async () => {
                              try {
                                await adminApi.updateCallbackStatus(cb.id, "called");
                                setCallbacks(prev =>
                                  prev.map(c => c.id === cb.id ? { ...c, status: "called" as const } : c)
                                );
                              } catch (e: unknown) {
                                alert(e instanceof Error ? e.message : "Failed to update callback");
                              }
                            }}
                            className="text-xs text-green-400 hover:underline"
                          >
                            Called
                          </button>
                          <button
                            onClick={async () => {
                              try {
                                await adminApi.updateCallbackStatus(cb.id, "dismissed");
                                setCallbacks(prev =>
                                  prev.map(c => c.id === cb.id ? { ...c, status: "dismissed" as const } : c)
                                );
                              } catch (e: unknown) {
                                alert(e instanceof Error ? e.message : "Failed to update callback");
                              }
                            }}
                            className="text-xs text-red-400 hover:underline"
                          >
                            Dismiss
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
