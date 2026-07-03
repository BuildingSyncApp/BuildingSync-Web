"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { logDelivery } from "./actions";

// One-tap-first delivery logging: pick the resident, tap a carrier chip
// (or type any sender), log. Description and notes stay optional so the
// fast path is two interactions.

const inputClass =
  "w-full bg-background border border-border rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 transition-colors";

const CARRIERS = ["Amazon", "Canada Post", "Purolator", "UPS", "FedEx", "DHL"] as const;

type Resident = { id: string; label: string; unit: string | null };

export function LogDeliveryForm({ residents }: { residents: Resident[] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sender, setSender] = useState("");

  function onSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await logDelivery(formData);
      if (res.ok === false) {
        setError(res.error);
        toast.error("Couldn't log delivery", { description: res.error });
        return;
      }
      toast.success("Logged", {
        description: `Pickup code ${res.pickupCode} sent to recipient.`,
      });
      setSender("");
      const form = document.getElementById("log-delivery-form") as HTMLFormElement | null;
      form?.reset();
    });
  }

  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-md border text-sm transition-colors ${
      active
        ? "border-accent bg-accent/10 text-accent font-medium"
        : "border-border text-foreground/70 hover:border-foreground/30"
    }`;

  return (
    <form id="log-delivery-form" action={onSubmit} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-sm font-medium mb-1.5">Recipient</span>
          <select
            name="recipientUserId"
            required
            defaultValue=""
            className={inputClass}
          >
            <option value="" disabled>
              Pick a resident…
            </option>
            {residents.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}{r.unit ? ` · Unit ${r.unit}` : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="block text-sm font-medium mb-1.5">Sender</span>
          <input
            name="sender"
            type="text"
            required
            maxLength={120}
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            placeholder="Tap a carrier below or type one"
            className={inputClass}
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CARRIERS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setSender(c)}
            aria-pressed={sender === c}
            className={chip(sender === c)}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <input
          name="description"
          type="text"
          maxLength={200}
          placeholder="Description (optional) — Small box · 2 lbs"
          className={inputClass}
        />
        <input
          name="notes"
          type="text"
          maxLength={500}
          placeholder="Notes (optional) — Held behind the desk"
          className={inputClass}
        />
      </div>

      {error && (
        <p className="text-sm text-rose-700 dark:text-rose-400" role="alert">{error}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 bg-accent text-accent-foreground px-4 py-2 rounded-md text-sm font-semibold hover:bg-accent/90 transition-colors disabled:opacity-60"
      >
        {pending ? "Logging…" : "Log delivery & notify resident"}
      </button>
    </form>
  );
}
