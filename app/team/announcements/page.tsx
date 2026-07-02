import { redirect } from "next/navigation";
import { requireTeam } from "@/lib/team";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";
import { EmptyState } from "@/components/EmptyState";
import { StatusPill, type Tone } from "@/components/StatusPill";
import { Reveal } from "@/components/Reveal";
import { formatRelative } from "@/lib/format";
import { AnnouncementForm } from "./AnnouncementForm";
import { DeleteAnnouncementButton } from "./DeleteButton";

// Communications log for the building — the history IS the product here
// (CASL/PIPEDA paper trail), so it leads the page; compose is an action
// you open. Audience reach is shown live while composing and per posted
// announcement ("reaches N today" — computed against current occupancy,
// since we don't snapshot recipient lists).

const AUDIENCE_LABEL: Record<string, string> = {
  all: "All residents & tenants",
  tenants_only: "Tenants only",
  specific_units: "Specific units",
};
const AUDIENCE_TONE: Record<string, Tone> = {
  all: "neutral",
  tenants_only: "blue",
  specific_units: "violet",
};

export default async function TeamAnnouncementsPage() {
  const { appUser } = await requireTeam();
  if (!can(appUser, "announcement.post")) redirect("/team");
  const buildingId = appUser.buildingId;

  const [announcements, units, allCount, tenantCount, occupantRows] = buildingId
    ? await Promise.all([
        prisma.announcement.findMany({
          where: { buildingId, deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 50,
          include: { author: { select: { name: true, email: true } } },
        }).catch(() => []),
        prisma.unit.findMany({
          where: { buildingId },
          orderBy: { unitNumber: "asc" },
          select: { id: true, unitNumber: true },
        }).catch(() => []),
        prisma.user
          .count({ where: { buildingId, role: { in: ["resident", "tenant"] }, archivedAt: null } })
          .catch(() => 0),
        prisma.user
          .count({ where: { buildingId, role: "tenant", archivedAt: null } })
          .catch(() => 0),
        prisma.user
          .groupBy({
            by: ["unitId"],
            where: { buildingId, role: { in: ["resident", "tenant"] }, archivedAt: null, unitId: { not: null } },
            _count: { _all: true },
          })
          .catch(() => []),
      ])
    : [[], [], 0, 0, []];

  const unitOccupants: Record<string, number> = {};
  for (const row of occupantRows) {
    if (row.unitId) unitOccupants[row.unitId] = row._count._all;
  }

  const reachFor = (a: { audience: string; targetUnitIds: string[] }) =>
    a.audience === "all"
      ? allCount
      : a.audience === "tenants_only"
      ? tenantCount
      : a.targetUnitIds.reduce((n, id) => n + (unitOccupants[id] ?? 0), 0);

  return (
    <main className="px-4 md:px-6 py-8 md:py-10 max-w-3xl mx-auto">
      <div className="space-y-1">
        <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          Communications
        </p>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">Announcements</h1>
        <p className="text-sm text-muted-foreground">
          {announcements.length} posted · every send is logged with its audience — your
          notice paper trail.
        </p>
      </div>

      <div className="mt-8">
        <AnnouncementForm
          hasBuilding={Boolean(buildingId)}
          units={units}
          allCount={allCount}
          tenantCount={tenantCount}
          unitOccupants={unitOccupants}
          defaultOpen={announcements.length === 0}
        />
      </div>

      <section className="mt-10">
        <h2 className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
          Sent
        </h2>
        {announcements.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              icon="megaphone"
              title="No announcements yet"
              description="Post your first one above. Recipients get it in the app, by email, and by push."
            />
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {announcements.map((a, i) => (
              <Reveal key={a.id} delay={Math.min(i * 0.04, 0.16)}>
                <li className="bg-card border border-border rounded-md p-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <h3 className="font-medium">{a.title}</h3>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusPill
                        label={AUDIENCE_LABEL[a.audience] ?? a.audience}
                        tone={AUDIENCE_TONE[a.audience] ?? "neutral"}
                      />
                      <DeleteAnnouncementButton announcementId={a.id} title={a.title} />
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap line-clamp-3">
                    {a.body}
                  </p>
                  <p className="mt-3 text-xs text-muted-foreground/85">
                    {a.author ? (a.author.name || a.author.email) : "—"} · {formatRelative(a.createdAt)} ·{" "}
                    reaches {reachFor(a)} {reachFor(a) === 1 ? "person" : "people"} today
                    {a.audience === "specific_units" && a.targetUnitIds.length > 0 && (
                      <span>
                        {" "}· {a.targetUnitIds.length} unit{a.targetUnitIds.length === 1 ? "" : "s"}
                      </span>
                    )}
                  </p>
                </li>
              </Reveal>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
