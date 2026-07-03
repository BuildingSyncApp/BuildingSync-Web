"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTeam } from "@/lib/team";
import { prisma } from "@/lib/prisma";
import { logAuditFireAndForget } from "@/lib/audit";
import { sendPushToUsers } from "@/lib/push";
import { can } from "@/lib/permissions";
import { impersonationWriteGuard } from "@/lib/impersonation-server";

const ReportBody = z.object({
  type: z.enum(["security", "safety", "noise", "damage", "other"]),
  severity: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  locationKind: z.enum(["unit", "floor", "parking", "common_area", "exterior", "other"]).default("other"),
  unitId: z.string().optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
  personInvolved: z.string().trim().max(120).optional().nullable(),
  assignSelf: z.boolean().default(false),
});

type ReportResult = { ok: true; incidentId: string } | { ok: false; error: string };

export async function reportIncident(_prev: unknown, formData: FormData): Promise<ReportResult> {
  const session = await requireTeam();
  if (!can(session.appUser, "incident.report")) {
    return { ok: false, error: "You don't have permission to report incidents." };
  }
  const impBlock = await impersonationWriteGuard();
  if (impBlock) return { ok: false, error: impBlock };
  if (!session.appUser.buildingId) {
    return { ok: false, error: "Your account is not linked to a building." };
  }

  const parsed = ReportBody.safeParse({
    type: formData.get("type"),
    severity: formData.get("severity") || "medium",
    title: formData.get("title"),
    description: ((formData.get("description") as string) || "").trim() || null,
    locationKind: formData.get("locationKind") || "other",
    unitId: ((formData.get("unitId") as string) || "").trim() || null,
    location: ((formData.get("location") as string) || "").trim() || null,
    personInvolved: ((formData.get("personInvolved") as string) || "").trim() || null,
    assignSelf: formData.get("assignSelf") === "on",
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  const data = parsed.data;

  // Unit-kind incidents must point at a real unit in this building;
  // other kinds ignore unitId entirely.
  let unitId: string | null = null;
  if (data.locationKind === "unit") {
    if (!data.unitId) return { ok: false, error: "Pick the unit this incident relates to." };
    const unit = await prisma.unit.findUnique({ where: { id: data.unitId } });
    if (!unit || unit.buildingId !== session.appUser.buildingId) {
      return { ok: false, error: "Unit doesn't belong to your building." };
    }
    unitId = unit.id;
  }

  const incident = await prisma.incident.create({
    data: {
      buildingId: session.appUser.buildingId,
      reportedById: session.appUser.id,
      type: data.type,
      severity: data.severity,
      title: data.title,
      description: data.description,
      locationKind: data.locationKind,
      unitId,
      location: data.location,
      personInvolved: data.personInvolved,
      // "I'm handling this" — reporter takes ownership at log time, so
      // the handling trail starts complete.
      assigneeId: data.assignSelf ? session.appUser.id : null,
      status: data.assignSelf ? "in_progress" : "open",
    },
  });

  logAuditFireAndForget({
    userId: session.appUser.id,
    userEmail: session.appUser.email,
    action: "incident.report",
    resource: "Incident",
    resourceId: incident.id,
    buildingId: session.appUser.buildingId,
    changes: {
      type: data.type,
      severity: data.severity,
      title: data.title,
      location: data.location,
    },
  });

  // Push BM + FM (excluding the reporter themselves). Severity drives
  // the title prefix so urgent incidents are visually distinct.
  const escalationTargets = await prisma.user
    .findMany({
      where: {
        buildingId: session.appUser.buildingId,
        role: { in: ["building_manager", "facility_manager"] },
        isActive: true,
        id: { not: session.appUser.id },
      },
      select: { id: true },
    })
    .catch(() => []);
  if (escalationTargets.length > 0) {
    const sevPrefix = data.severity === "urgent"
      ? "Urgent incident"
      : data.severity === "high"
        ? "High-severity incident"
        : "Incident reported";
    void sendPushToUsers(
      escalationTargets.map((u) => u.id),
      {
        title: sevPrefix,
        body: data.location ? `${data.title} · ${data.location}` : data.title,
        url: "/team/incidents",
        tag: `incident-${incident.id}`,
      },
    ).catch((err) => console.error("[incidents] push failed", err));
  }

  revalidatePath("/team/incidents");
  revalidatePath("/team");
  return { ok: true, incidentId: incident.id };
}

// ─── Handling trail ──────────────────────────────────────────────────

const AssignBody = z.object({
  incidentId: z.string().min(1),
  assigneeId: z.string().min(1),
});

export async function assignIncident(
  _prev: unknown,
  formData: FormData,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireTeam();
  if (!can(session.appUser, "incident.resolve")) {
    return { ok: false, error: "Only Building Managers and Facility Managers can assign incidents." };
  }
  const impBlock = await impersonationWriteGuard();
  if (impBlock) return { ok: false, error: impBlock };

  const parsed = AssignBody.safeParse({
    incidentId: formData.get("incidentId"),
    assigneeId: formData.get("assigneeId"),
  });
  if (!parsed.success) return { ok: false, error: "Pick a staff member." };

  const [incident, assignee] = await Promise.all([
    prisma.incident.findUnique({
      where: { id: parsed.data.incidentId },
      select: { id: true, buildingId: true, status: true, assigneeId: true },
    }),
    prisma.user.findUnique({
      where: { id: parsed.data.assigneeId },
      select: { id: true, buildingId: true, role: true, name: true, email: true },
    }),
  ]);
  if (!incident || incident.buildingId !== session.appUser.buildingId) {
    return { ok: false, error: "Incident not found in your building." };
  }
  if (
    !assignee ||
    assignee.buildingId !== session.appUser.buildingId ||
    !["building_manager", "facility_manager", "concierge"].includes(assignee.role)
  ) {
    return { ok: false, error: "Assignee must be staff in your building." };
  }

  await prisma.incident.update({
    where: { id: incident.id },
    data: {
      assigneeId: assignee.id,
      // Taking ownership moves an untouched incident into progress.
      status: incident.status === "open" ? "in_progress" : incident.status,
    },
  });

  logAuditFireAndForget({
    userId: session.appUser.id,
    userEmail: session.appUser.email,
    action: "incident.assign",
    resource: "Incident",
    resourceId: incident.id,
    buildingId: session.appUser.buildingId,
    changes: { from: incident.assigneeId, to: assignee.id, assignee: assignee.name || assignee.email },
  });

  revalidatePath("/team/incidents");
  revalidatePath("/team");
  return { ok: true };
}

const StatusBody = z.object({
  incidentId: z.string().min(1),
  status: z.enum(["open", "in_progress", "resolved"]),
  resolutionNote: z.string().trim().max(1000).optional().nullable(),
});

export async function updateIncidentStatus(
  _prev: unknown,
  formData: FormData,
): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  const session = await requireTeam();
  if (!can(session.appUser, "incident.resolve")) {
    return { ok: false, error: "Only Building Managers and Facility Managers can change incident status." };
  }
  const impBlock = await impersonationWriteGuard();
  if (impBlock) return { ok: false, error: impBlock };

  const parsed = StatusBody.safeParse({
    incidentId: formData.get("incidentId"),
    status: formData.get("status"),
    resolutionNote: ((formData.get("resolutionNote") as string) || "").trim() || null,
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join("; ") };
  }

  // Building-scope check: BM/FM can only act on incidents in their building.
  const incident = await prisma.incident.findUnique({
    where: { id: parsed.data.incidentId },
    select: { id: true, buildingId: true, status: true, assigneeId: true },
  });
  if (!incident || incident.buildingId !== session.appUser.buildingId) {
    return { ok: false, error: "Incident not found in your building." };
  }

  const resolved = parsed.data.status === "resolved";
  await prisma.incident.update({
    where: { id: incident.id },
    data: {
      status: parsed.data.status,
      resolvedAt: resolved ? new Date() : null,
      // Who closed it — the core of the handling trail. Reopening keeps
      // the note for history but clears the resolver.
      resolvedById: resolved ? session.appUser.id : null,
      ...(resolved && parsed.data.resolutionNote ? { resolutionNote: parsed.data.resolutionNote } : {}),
      // Moving to in-progress without an owner = the actor is taking it.
      ...(parsed.data.status === "in_progress" && !incident.assigneeId
        ? { assigneeId: session.appUser.id }
        : {}),
    },
  });

  logAuditFireAndForget({
    userId: session.appUser.id,
    userEmail: session.appUser.email,
    action: "incident.status_change",
    resource: "Incident",
    resourceId: incident.id,
    buildingId: session.appUser.buildingId,
    changes: { from: incident.status, to: parsed.data.status },
  });

  revalidatePath("/team/incidents");
  revalidatePath("/team");
  return { ok: true, status: parsed.data.status };
}
