"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { StatusPill, type Tone } from "@/components/StatusPill";
import { formatRelative } from "@/lib/format";
import { updateIncidentStatus, assignIncident } from "./actions";

// One incident with its handling trail: who reported it, who owns it,
// who resolved it and how. Unowned incidents get a one-tap "Take"
// button; resolving asks for a short note (the defensible record).

type IncidentStatus = "open" | "in_progress" | "resolved";

const STATUS_TONES: Record<IncidentStatus, Tone> = {
  open: "accent",
  in_progress: "amber",
  resolved: "green",
};
const SEVERITY_TONES: Record<string, Tone> = {
  low: "neutral",
  medium: "blue",
  high: "amber",
  urgent: "red",
};

type Staff = { id: string; label: string };

type Props = {
  incident: {
    id: string;
    type: string;
    severity: string;
    status: IncidentStatus;
    title: string;
    description: string | null;
    locationLabel: string;
    personInvolved: string | null;
    createdAt: string;
    reporterLabel: string;
    assigneeId: string | null;
    assigneeLabel: string | null;
    resolvedByLabel: string | null;
    resolutionNote: string | null;
  };
  canResolve: boolean;
  meId: string;
  staff: Staff[];
};

export function IncidentRow({ incident, canResolve, meId, staff }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [resolving, setResolving] = useState(false);
  const [note, setNote] = useState("");

  function run(fd: FormData, action: (p: unknown, f: FormData) => Promise<{ ok: boolean; error?: string }>, okMsg: string) {
    startTransition(async () => {
      const res = await action(null, fd);
      if (res.ok) {
        toast.success(okMsg);
        setResolving(false);
        setNote("");
        router.refresh();
      } else {
        toast.error("Couldn't update incident", { description: res.error });
      }
    });
  }

  function take() {
    const fd = new FormData();
    fd.set("incidentId", incident.id);
    fd.set("assigneeId", meId);
    run(fd, assignIncident, "You're handling this incident");
  }

  function assignTo(assigneeId: string) {
    if (!assigneeId) return;
    const fd = new FormData();
    fd.set("incidentId", incident.id);
    fd.set("assigneeId", assigneeId);
    run(fd, assignIncident, "Incident assigned");
  }

  function setStatus(status: IncidentStatus) {
    const fd = new FormData();
    fd.set("incidentId", incident.id);
    fd.set("status", status);
    if (status === "resolved" && note.trim()) fd.set("resolutionNote", note.trim());
    run(fd, updateIncidentStatus, status === "resolved" ? "Incident resolved" : "Status updated");
  }

  const resolved = incident.status === "resolved";

  return (
    <li className="bg-card border border-border rounded-md px-4 py-3">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <StatusPill label={incident.severity} tone={SEVERITY_TONES[incident.severity] ?? "neutral"} />
            <span className="font-medium">{incident.title}</span>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {incident.locationLabel}
            {incident.personInvolved && <span> · involves {incident.personInvolved}</span>}
            <span> · {incident.type}</span>
            <span> · reported by {incident.reporterLabel} {formatRelative(incident.createdAt)}</span>
          </div>
          {incident.description && (
            <p className="mt-1.5 text-sm text-muted-foreground line-clamp-2">{incident.description}</p>
          )}
          {/* Handling trail */}
          <div className="mt-2 text-xs">
            {resolved ? (
              <span className="text-emerald-700 dark:text-emerald-400">
                Resolved by {incident.resolvedByLabel ?? "—"}
                {incident.resolutionNote && (
                  <span className="text-muted-foreground"> — “{incident.resolutionNote}”</span>
                )}
              </span>
            ) : incident.assigneeLabel ? (
              <span className="text-amber-700 dark:text-amber-400">
                Handling: {incident.assigneeId === meId ? "you" : incident.assigneeLabel}
              </span>
            ) : (
              <span className="text-muted-foreground">Nobody is handling this yet</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          <StatusPill label={incident.status.replace("_", " ")} tone={STATUS_TONES[incident.status]} />
          {canResolve && !resolved && (
            <>
              {!incident.assigneeId && (
                <button
                  type="button"
                  onClick={take}
                  disabled={pending}
                  className="text-xs px-3 py-1.5 rounded-md border border-border hover:border-accent hover:text-accent transition-colors disabled:opacity-50"
                >
                  Take
                </button>
              )}
              <select
                aria-label="Assign to staff member"
                value={incident.assigneeId ?? ""}
                onChange={(e) => assignTo(e.target.value)}
                disabled={pending}
                className="text-xs px-2 py-1.5 rounded-md border border-border bg-background disabled:opacity-50 max-w-36"
              >
                <option value="" disabled>
                  Assign…
                </option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setResolving((v) => !v)}
                disabled={pending}
                className="text-xs px-3 py-1.5 rounded-md border border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors disabled:opacity-50"
              >
                {resolving ? "Cancel" : "Resolve"}
              </button>
            </>
          )}
          {canResolve && resolved && (
            <button
              type="button"
              onClick={() => setStatus("in_progress")}
              disabled={pending}
              className="text-xs px-3 py-1.5 rounded-md border border-border hover:border-amber-500/60 hover:text-amber-600 transition-colors disabled:opacity-50"
            >
              Reopen
            </button>
          )}
        </div>
      </div>

      {resolving && !resolved && (
        <div className="mt-3 pt-3 border-t border-border flex items-end gap-3 flex-wrap">
          <label className="flex-1 min-w-56">
            <span className="block text-xs font-medium mb-1">How was it resolved?</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              placeholder="e.g. Spoke to the visitor, escorted out; camera footage saved"
              className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
            />
          </label>
          <button
            type="button"
            onClick={() => setStatus("resolved")}
            disabled={pending}
            className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {pending ? "Resolving…" : "Mark resolved"}
          </button>
        </div>
      )}
    </li>
  );
}
