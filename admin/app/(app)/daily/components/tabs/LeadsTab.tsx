"use client";

import { useState, useMemo } from "react";
import {
  Phone, MessageCircle, User, Plus, Trash2, Loader2, CheckCircle2,
  Calendar, X,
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

// ── Helpers ───────────────────────────────────────────────────────────────

const SRC_LABEL: Record<LeadSource, string> = {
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

const CH_LABEL: Record<LeadChannel, string> = {
  call:     "Calls",
  whatsapp: "WhatsApp",
  walk_in:  "Walk-in",
};

const CH_LABEL_SINGULAR: Record<LeadChannel, string> = {
  call:     "Call",
  whatsapp: "WhatsApp",
  walk_in:  "Walk-in",
};

/** Format an ISO timestamp as "Mon 14:30" */
function fmtFollowUp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-KE", { weekday: "short" }) + " " +
    d.toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", hour12: false });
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
  const label = lead.source
    ? `${CH_LABEL_SINGULAR[lead.channel]} · ${SRC_LABEL[lead.source as LeadSource] ?? lead.source}`
    : CH_LABEL_SINGULAR[lead.channel];

  const truncatedNotes =
    lead.notes && lead.notes.length > 40
      ? lead.notes.slice(0, 40) + "…"
      : lead.notes;

  const isOverdue =
    lead.follow_up_at ? new Date(lead.follow_up_at) < new Date() : false;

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
          {truncatedNotes && (
            <span
              className="text-[11px] text-ink-dim/70 italic"
              title={lead.notes ?? undefined}
            >
              {truncatedNotes}
            </span>
          )}
          {lead.sale_detail && (
            <span className="text-[11px] text-green-400/80">{lead.sale_detail}</span>
          )}
        </div>
      </td>
      <td className="px-4 py-2.5">
        <div className="flex flex-wrap gap-1 items-center">
          {(["pending", "closed", "lost", "scheduled"] as const).map(s => (
            <button
              key={s}
              disabled={locked}
              onClick={() => onStatus(s)}
              className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                lead.status === s
                  ? s === "closed"    ? "bg-green-500/20 text-green-400 border-green-500/30"
                  : s === "lost"      ? "bg-red-500/20 text-red-400 border-red-500/30"
                  : s === "scheduled" ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
                                      : "bg-blue-500/20 text-blue-400 border-blue-500/30"
                  : "border-base-border text-ink-dim hover:border-ink-dim"
              } disabled:cursor-default`}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
          {/* Follow-up timestamp chip */}
          {lead.follow_up_at && lead.status === "scheduled" && (
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                isOverdue
                  ? "bg-red-500/20 text-red-400"
                  : "bg-amber-500/20 text-amber-400"
              }`}
              title={new Date(lead.follow_up_at).toLocaleString("en-KE")}
            >
              {fmtFollowUp(lead.follow_up_at)}
            </span>
          )}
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

const ALL_STATUSES: LeadStatus[] = ["pending", "closed", "lost", "scheduled"];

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
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [adding, setAdding]   = useState(false);

  // ── Filter bar state ────────────────────────────────────────────────
  const [filterText, setFilterText]       = useState("");
  const [activeStatuses, setActiveStatuses] = useState<Set<LeadStatus>>(
    () => new Set(ALL_STATUSES),
  );

  function toggleStatus(s: LeadStatus) {
    setActiveStatuses(prev => {
      const next = new Set(prev);
      if (next.has(s)) {
        // Don't deselect last remaining pill
        if (next.size === 1) return prev;
        next.delete(s);
      } else {
        next.add(s);
      }
      return next;
    });
  }

  const filtersActive =
    filterText.trim() !== "" || activeStatuses.size < ALL_STATUSES.length;

  function clearFilters() {
    setFilterText("");
    setActiveStatuses(new Set(ALL_STATUSES));
  }

  // ── Filtered leads ──────────────────────────────────────────────────
  const filteredLeads = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return leads.filter(l => {
      const matchesStatus = activeStatuses.has(l.status);
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        (l.customer_name ?? "").toLowerCase().includes(q) ||
        (l.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [leads, filterText, activeStatuses]);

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
        notes: noteText.trim() || undefined,
      });
      setLeads(prev => [...prev, ...(Array.isArray(rows) ? rows : [rows])]);
      setName(""); setPhone(""); setQty(1); setNoteText(""); setNoteOpen(false);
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

  // ── Follow-up scheduling modal state ───────────────────────────────
  const [schedulingLead, setSchedulingLead] = useState<Lead | null>(null);
  const [followUpDt, setFollowUpDt]         = useState("");
  const [savingSchedule, setSavingSchedule] = useState(false);

  // ── Status update ───────────────────────────────────────────────────
  async function handleStatus(lead: Lead, status: LeadStatus) {
    if (locked) return;
    if (status === "closed") {
      setClosingLead(lead);
      setSaleDetail(lead.sale_detail ?? "");
      return;
    }
    if (status === "scheduled") {
      setSchedulingLead(lead);
      // Pre-fill with existing follow_up_at converted to datetime-local format
      if (lead.follow_up_at) {
        const d = new Date(lead.follow_up_at);
        const pad = (n: number) => String(n).padStart(2, "0");
        setFollowUpDt(
          `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
        );
      } else {
        setFollowUpDt("");
      }
      return;
    }
    try {
      const updated = await adminApi.dailyUpdateLead(lead.id, dateStr, { status });
      setLeads(prev => prev.map(l => l.id === lead.id ? (updated as Lead) : l));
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
      setLeads(prev => prev.map(l => l.id === closingLead.id ? (updated as Lead) : l));
      setClosingLead(null);
      setSaleDetail("");
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to close lead");
    } finally {
      setSavingClose(false);
    }
  }

  async function confirmSchedule() {
    if (!schedulingLead || !followUpDt) return;
    setSavingSchedule(true);
    try {
      const isoString = new Date(followUpDt).toISOString();
      const updated = await adminApi.dailyUpdateLead(schedulingLead.id, dateStr, {
        status: "scheduled",
        follow_up_at: isoString,
      });
      setLeads(prev => prev.map(l => l.id === schedulingLead.id ? (updated as Lead) : l));
      setSchedulingLead(null);
      setFollowUpDt("");
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Failed to schedule follow-up");
    } finally {
      setSavingSchedule(false);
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

  // ── Group filtered leads by channel ─────────────────────────────────
  const groups = useMemo(() => {
    const g: Record<string, Lead[]> = {};
    for (const l of filteredLeads) {
      if (!g[l.channel]) g[l.channel] = [];
      g[l.channel].push(l);
    }
    return g;
  }, [filteredLeads]);

  // Total counts per channel (unfiltered) for "X of Y" display
  const totalByChannel = useMemo(() => {
    const t: Record<string, number> = {};
    for (const l of leads) {
      t[l.channel] = (t[l.channel] ?? 0) + 1;
    }
    return t;
  }, [leads]);

  const channelIcon: Record<LeadChannel, React.ElementType> = {
    call:     Phone,
    whatsapp: MessageCircle,
    walk_in:  User,
  };

  const statusPillStyle: Record<LeadStatus, string> = {
    pending:   "bg-blue-500/20 text-blue-400 border-blue-500/30",
    closed:    "bg-green-500/20 text-green-400 border-green-500/30",
    lost:      "bg-red-500/20 text-red-400 border-red-500/30",
    scheduled: "bg-amber-500/20 text-amber-400 border-amber-500/30",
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

          {/* Collapsible note field */}
          {!noteOpen ? (
            <button
              onClick={() => setNoteOpen(true)}
              className="mt-2 text-xs text-ink-dim hover:text-ink transition-colors"
            >
              Add note +
            </button>
          ) : (
            <div className="mt-3 space-y-1.5">
              <textarea
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                placeholder="Optional note for this inquiry…"
                rows={2}
                className="input-sm w-full resize-none text-xs"
              />
              <button
                onClick={() => { setNoteOpen(false); setNoteText(""); }}
                className="text-xs text-ink-dim hover:text-ink transition-colors"
              >
                × Hide note
              </button>
            </div>
          )}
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

      {/* Filter bar */}
      {totalLeads > 0 && (
        <div className="card p-3 flex flex-wrap gap-3 items-center">
          <input
            value={filterText}
            onChange={e => setFilterText(e.target.value)}
            placeholder="Search name or phone…"
            className="input-sm w-48"
          />
          <div className="flex gap-1.5 items-center">
            {ALL_STATUSES.map(s => (
              <button
                key={s}
                onClick={() => toggleStatus(s)}
                className={`text-xs px-2.5 py-0.5 rounded-full border transition-colors ${
                  activeStatuses.has(s)
                    ? statusPillStyle[s]
                    : "border-base-border text-ink-dim opacity-50 hover:opacity-75"
                }`}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
          {filtersActive && (
            <button
              onClick={clearFilters}
              className="ml-auto text-xs text-ink-dim hover:text-ink flex items-center gap-1 transition-colors"
            >
              <X size={12} /> Clear filters
            </button>
          )}
        </div>
      )}

      {/* Lead table grouped by channel */}
      {totalLeads === 0 ? (
        <div className="card p-8 text-center text-ink-dim text-sm">No leads logged yet today.</div>
      ) : Object.keys(groups).length === 0 ? (
        <div className="card p-8 text-center text-ink-dim text-sm">No leads match the current filters.</div>
      ) : (
        Object.entries(groups).map(([ch, rows]) => {
          const grpChannel = ch as LeadChannel;
          const Icon = channelIcon[grpChannel] ?? User;
          const channelTotal = totalByChannel[ch] ?? rows.length;
          const showCount = filtersActive && rows.length !== channelTotal;
          return (
            <div key={ch} className="card overflow-hidden">
              <div className="px-4 py-2.5 bg-base-hover border-b border-base-border flex items-center gap-2">
                <Icon size={14} className="text-ink-dim" />
                <span className="text-sm font-semibold text-ink">
                  {CH_LABEL[grpChannel] ?? ch}
                </span>
                <span className="text-xs text-ink-dim ml-auto">
                  {showCount
                    ? `${rows.length} of ${channelTotal}`
                    : `${rows.length} entr${rows.length === 1 ? "y" : "ies"}`}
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

      {/* Follow-up scheduling modal */}
      {schedulingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2">
              <Calendar size={15} className="text-amber-400" />
              Schedule Follow-up
            </h3>
            <p className="text-xs text-ink-dim">
              {schedulingLead.customer_name
                ? `For ${schedulingLead.customer_name}${schedulingLead.phone ? ` · ${schedulingLead.phone}` : ""}`
                : schedulingLead.phone ?? "Unknown customer"}
            </p>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-ink-dim">Follow-up date &amp; time</label>
              <input
                type="datetime-local"
                value={followUpDt}
                onChange={e => setFollowUpDt(e.target.value)}
                className="input-sm w-full"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setSchedulingLead(null); setFollowUpDt(""); }}
                className="btn-ghost text-xs !py-2"
              >
                Cancel
              </button>
              <button
                onClick={confirmSchedule}
                disabled={savingSchedule || !followUpDt}
                className="btn-primary text-xs !py-2 flex items-center gap-1.5"
              >
                {savingSchedule
                  ? <Loader2 size={13} className="animate-spin" />
                  : <Calendar size={13} />}
                Save Schedule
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
