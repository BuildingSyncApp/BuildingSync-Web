import { requireTeam } from "@/lib/team";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { EmptyState } from "@/components/EmptyState";
import { Reveal } from "@/components/Reveal";
import { ReportIncidentForm } from "./ReportIncidentForm";
import { IncidentRow } from "./IncidentRow";

// Incident desk: fast structured logging (unit / floor / parking /
// common area / exterior, person involved) and a visible handling
// trail — who owns each incident, who resolved it, and how. Every
// state change is audit-logged; this page is the human-readable view.

const KIND_LABEL: Record<string, string> = {
  unit: "Unit",
  floor: "Floor",
  parking: "Parking",
  common_area: "Common area",
  exterior: "Exterior",
  other: "Location n/a",
};

export default async function TeamIncidentsPage() {
  const { appUser } = await requireTeam();

  if (!appUser.buildingId) {
    return (
      <main className="px-4 md:px-6 py-8 md:py-10 max-w-5xl mx-auto">
        <h1 className="text-3xl font-semibold tracking-tight">Incidents</h1>
        <p className="mt-3 text-sm text-muted-foreground">No building assigned to your account.</p>
      </main>
    );
  }

  const [incidents, units, staff] = await Promise.all([
    prisma.incident.findMany({
      where: { buildingId: appUser.buildingId },
      orderBy: [{ status: "asc" }, { severity: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        reportedBy: { select: { name: true, email: true } },
        assignee: { select: { id: true, name: true, email: true } },
        resolvedBy: { select: { name: true, email: true } },
        unit: { select: { unitNumber: true } },
      },
    }).catch(() => []),
    prisma.unit.findMany({
      where: { buildingId: appUser.buildingId },
      orderBy: { unitNumber: "asc" },
      select: { id: true, unitNumber: true },
    }).catch(() => []),
    prisma.user.findMany({
      where: {
        buildingId: appUser.buildingId,
        role: { in: ["building_manager", "facility_manager", "concierge"] },
        isActive: true,
        archivedAt: null,
      },
      orderBy: { role: "asc" },
      select: { id: true, name: true, email: true },
    }).catch(() => []),
  ]);

  const canResolve = can(appUser, "incident.resolve");
  const open = incidents.filter((i) => i.status !== "resolved");
  const resolved = incidents.filter((i) => i.status === "resolved");
  const staffOptions = staff.map((s) => ({ id: s.id, label: s.name || s.email }));

  const toRowProps = (i: (typeof incidents)[number]) => ({
    id: i.id,
    type: i.type,
    severity: i.severity,
    status: i.status as "open" | "in_progress" | "resolved",
    title: i.title,
    description: i.description,
    locationLabel: i.unit
      ? `Unit ${i.unit.unitNumber}${i.location ? ` · ${i.location}` : ""}`
      : `${KIND_LABEL[i.locationKind] ?? i.locationKind}${i.location ? ` · ${i.location}` : ""}`,
    personInvolved: i.personInvolved,
    createdAt: i.createdAt.toISOString(),
    reporterLabel: i.reportedBy?.name || i.reportedBy?.email || "—",
    assigneeId: i.assignee?.id ?? null,
    assigneeLabel: i.assignee ? i.assignee.name || i.assignee.email : null,
    resolvedByLabel: i.resolvedBy ? i.resolvedBy.name || i.resolvedBy.email : null,
    resolutionNote: i.resolutionNote,
  });

  return (
    <main className="px-4 md:px-6 py-8 md:py-10 max-w-5xl mx-auto">
      <div className="space-y-1">
        <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          Incident desk
        </p>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">Incidents</h1>
        <p className="text-sm text-muted-foreground">
          {open.length} open · {resolved.length} resolved · every report, assignment, and
          resolution is audit-logged.
        </p>
      </div>

      <div className="mt-8">
        <ReportIncidentForm units={units} />
      </div>

      <section className="mt-10">
        <h2 className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
          Open
        </h2>
        {open.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              icon="inbox"
              title="No open incidents"
              description="Things are quiet. New reports show up here for triage."
            />
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {open.map((i, idx) => (
              <Reveal key={i.id} delay={Math.min(idx * 0.04, 0.16)}>
                <IncidentRow
                  incident={toRowProps(i)}
                  canResolve={canResolve}
                  meId={appUser.id}
                  staff={staffOptions}
                />
              </Reveal>
            ))}
          </ul>
        )}
      </section>

      {resolved.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
            Resolved
          </h2>
          <ul className="mt-3 space-y-2 opacity-90">
            {resolved.slice(0, 20).map((i) => (
              <IncidentRow
                key={i.id}
                incident={toRowProps(i)}
                canResolve={canResolve}
                meId={appUser.id}
                staff={staffOptions}
              />
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
