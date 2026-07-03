import { redirect } from "next/navigation";
import { requireTeam } from "@/lib/team";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { formatRelative, formatDateShort } from "@/lib/format";
import { EmptyState } from "@/components/EmptyState";
import { Reveal } from "@/components/Reveal";
import { LogDeliveryForm } from "./LogDeliveryForm";
import { PickedUpButton } from "./PickedUpButton";

// Concierge / BM package log. Form-first: logging a delivery is the
// primary job at the front desk, so the form is the hero. The pickup
// queue follows, with packages waiting 3+ days flagged (same cutoff as
// the front-desk home KPI). Every log and pickup is audit-logged.

const DAY_MS = 24 * 60 * 60 * 1000;

// Server component — evaluated per request. Date math lives at module
// scope to keep the component body pure (same pattern as /team home).
function requestStaleCutoff(): Date {
  return new Date(Date.now() - 3 * DAY_MS);
}

export default async function TeamPackagesPage() {
  const { appUser } = await requireTeam();
  if (!can(appUser, "delivery.manage")) {
    redirect("/team");
  }
  if (!appUser.buildingId) redirect("/team");

  const [residents, pending, recent] = await Promise.all([
    prisma.user.findMany({
      where: {
        buildingId: appUser.buildingId,
        role: { in: ["resident", "tenant"] },
        isActive: true,
        archivedAt: null,
      },
      select: {
        id: true, name: true, email: true,
        unitRel: { select: { unitNumber: true } },
      },
      orderBy: [{ name: "asc" }, { email: "asc" }],
    }).catch(() => []),
    prisma.delivery.findMany({
      where: { buildingId: appUser.buildingId, status: "pending" },
      orderBy: { receivedAt: "desc" },
      include: {
        recipient: { select: { name: true, email: true, unitRel: { select: { unitNumber: true } } } },
      },
    }).catch(() => []),
    prisma.delivery.findMany({
      where: { buildingId: appUser.buildingId, status: { not: "pending" } },
      orderBy: { pickedUpAt: "desc" },
      take: 10,
      include: {
        recipient: { select: { name: true, email: true } },
      },
    }).catch(() => []),
  ]);

  const staleCutoff = requestStaleCutoff();
  const staleCount = pending.filter((d) => d.receivedAt < staleCutoff).length;

  return (
    <main className="px-4 md:px-6 py-8 md:py-10 max-w-5xl mx-auto pb-12">
      <div className="space-y-1">
        <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          Concierge
        </p>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">Package log</h1>
        <p className="text-sm text-muted-foreground">
          {pending.length} waiting
          {staleCount > 0 ? ` · ${staleCount} waiting 3+ days` : ""} · residents get a push
          notification with their pickup code the moment you log.
        </p>
      </div>

      <div className="mt-8">
        {residents.length === 0 ? (
          <EmptyState
            icon="users"
            title="No residents in this building yet"
            description="Packages are logged against a resident so they can be notified. Add residents first."
            cta={{ href: "/team/residents", label: "Go to residents" }}
          />
        ) : (
          <section className="bg-card border border-border rounded-md px-5 py-5">
            <h2 className="text-base font-semibold">Log a delivery</h2>
            <div className="mt-4">
              <LogDeliveryForm
                residents={residents.map((r) => ({
                  id: r.id,
                  label: r.name || r.email,
                  unit: r.unitRel?.unitNumber ?? null,
                }))}
              />
            </div>
          </section>
        )}
      </div>

      <section className="mt-10">
        <h2 className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
          Waiting for pickup · {pending.length}
        </h2>
        {pending.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              icon="package"
              title="Nothing waiting"
              description="The bin is clear. New deliveries you log show up here until they're picked up."
            />
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {pending.map((d, idx) => {
              const stale = d.receivedAt < staleCutoff;
              return (
                <Reveal key={d.id} delay={Math.min(idx * 0.04, 0.16)}>
                  <li className="bg-card border border-border rounded-md px-4 py-3 flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold truncate">{d.sender}</span>
                        <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                          {d.pickupCode}
                        </span>
                        {stale && (
                          <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                            3+ days
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {d.recipient.name || d.recipient.email}
                        {d.recipient.unitRel?.unitNumber ? ` · Unit ${d.recipient.unitRel.unitNumber}` : ""}
                        <span> · {formatRelative(d.receivedAt)}</span>
                      </div>
                      {d.description && (
                        <div className="text-xs text-muted-foreground/85 mt-1 truncate">{d.description}</div>
                      )}
                    </div>
                    <PickedUpButton id={d.id} />
                  </li>
                </Reveal>
              );
            })}
          </ul>
        )}
      </section>

      {recent.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
            Recently picked up
          </h2>
          <ul className="mt-3 bg-card border border-border rounded-md divide-y divide-border opacity-90">
            {recent.map((d) => (
              <li key={d.id} className="px-4 py-3 text-sm flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-medium">{d.sender}</span>
                  <span className="text-muted-foreground"> · {d.recipient.name || d.recipient.email}</span>
                </div>
                <span className="text-xs text-muted-foreground shrink-0">
                  {d.pickedUpAt ? formatDateShort(d.pickedUpAt) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
