"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { reportIncident } from "./actions";

// Fast incident logging — optimised for a concierge typing with a phone
// in the other hand. One required field (what happened); severity and
// location are chip taps; everything else optional. "I'm handling this"
// starts the handling trail at log time.

const inputClass =
  "w-full bg-background border border-border rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-colors";

type Unit = { id: string; unitNumber: string };
type Result = { ok: true; incidentId: string } | { ok: false; error: string } | null;

const SEVERITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
] as const;

const KINDS = [
  { value: "unit", label: "Unit" },
  { value: "floor", label: "Floor" },
  { value: "parking", label: "Parking" },
  { value: "common_area", label: "Common area" },
  { value: "exterior", label: "Exterior" },
  { value: "other", label: "Other" },
] as const;

const DETAIL_PLACEHOLDER: Record<string, string> = {
  unit: "Anything more specific? — e.g. balcony door",
  floor: "Which floor / where? — e.g. 7th floor hallway",
  parking: "Where in parking? — e.g. P2 near elevator",
  common_area: "Which area? — e.g. gym, party room, lobby",
  exterior: "Where outside? — e.g. front entrance, loading dock",
  other: "Where did this happen?",
};

export function ReportIncidentForm({ units }: { units: Unit[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [severity, setSeverity] = useState("medium");
  const [kind, setKind] = useState("other");
  const [formKey, setFormKey] = useState(0); // remount clears uncontrolled fields

  const [, formAction, pending] = useActionState<Result, FormData>(
    async (prev, fd) => {
      fd.set("severity", severity);
      fd.set("locationKind", kind);
      const result = await reportIncident(prev, fd);
      if (result?.ok) {
        toast.success("Incident logged", { description: "BM and FM have been notified." });
        setOpen(false);
        setSeverity("medium");
        setKind("other");
        setFormKey((k) => k + 1);
        router.refresh();
      }
      if (result && !result.ok) toast.error("Couldn't log incident", { description: result.error });
      return result;
    },
    null,
  );

  const chip = (active: boolean, urgent = false) =>
    `px-3 py-1.5 rounded-md border text-sm transition-colors ${
      active
        ? urgent
          ? "border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-medium"
          : "border-accent bg-accent/10 text-accent font-medium"
        : "border-border text-foreground/70 hover:border-foreground/30"
    }`;

  return (
    <section className="bg-card border border-border rounded-md">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-muted/30 transition-colors rounded-md"
      >
        <span className="text-base font-semibold">Log an incident</span>
        <span className="text-xs text-accent">{open ? "Close" : "+ Log"}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="log"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <form key={formKey} action={formAction} className="px-5 pb-5 pt-4 border-t border-border space-y-4">
              <label className="block">
                <span className="block text-sm font-medium mb-1.5">What happened?</span>
                <input
                  name="title"
                  required
                  maxLength={200}
                  autoFocus
                  placeholder="e.g. Water leak near gym entrance"
                  className={inputClass}
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-4">
                <fieldset>
                  <legend className="block text-sm font-medium mb-1.5">Severity</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {SEVERITIES.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => setSeverity(s.value)}
                        aria-pressed={severity === s.value}
                        className={chip(severity === s.value, s.value === "urgent")}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="block">
                  <span className="block text-sm font-medium mb-1.5">Type</span>
                  <select name="type" defaultValue="other" className={inputClass}>
                    <option value="security">Security</option>
                    <option value="safety">Safety</option>
                    <option value="noise">Noise</option>
                    <option value="damage">Damage</option>
                    <option value="other">Other</option>
                  </select>
                </label>
              </div>

              <fieldset>
                <legend className="block text-sm font-medium mb-1.5">Where?</legend>
                <div className="flex flex-wrap gap-1.5">
                  {KINDS.map((k) => (
                    <button
                      key={k.value}
                      type="button"
                      onClick={() => setKind(k.value)}
                      aria-pressed={kind === k.value}
                      className={chip(kind === k.value)}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
                <div className="mt-2 grid sm:grid-cols-2 gap-3">
                  {kind === "unit" && (
                    <select name="unitId" required className={inputClass} defaultValue="">
                      <option value="" disabled>
                        Select unit…
                      </option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          Unit {u.unitNumber}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    name="location"
                    maxLength={120}
                    placeholder={DETAIL_PLACEHOLDER[kind]}
                    className={inputClass}
                  />
                </div>
              </fieldset>

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  name="personInvolved"
                  maxLength={120}
                  placeholder="Person involved (optional)"
                  className={inputClass}
                />
                <input
                  name="description"
                  maxLength={2000}
                  placeholder="Extra details (optional)"
                  className={inputClass}
                />
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="assignSelf" className="accent-accent" />
                  I&apos;m handling this
                </label>
                <button
                  type="submit"
                  disabled={pending}
                  className="inline-flex items-center justify-center gap-2 bg-accent text-accent-foreground px-4 py-2 rounded-md text-sm font-semibold hover:bg-accent/90 transition-colors disabled:opacity-60"
                >
                  {pending ? "Logging…" : "Log incident"}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
