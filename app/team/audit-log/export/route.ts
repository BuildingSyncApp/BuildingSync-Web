import { NextResponse, type NextRequest } from "next/server";
import { requireTeam } from "@/lib/team";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/permissions";

// Monthly audit report as CSV — owner requirement: audit reports are
// needed monthly (board packages, LTB evidence, insurer requests).
// BM-only, scoped to their building. ?month=YYYY-MM, defaults to the
// current month.

function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const { appUser } = await requireTeam();
  if (!can(appUser, "audit.view") || !appUser.buildingId) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const now = new Date();
  const match = /^(\d{4})-(\d{2})$/.exec(request.nextUrl.searchParams.get("month") || "");
  const year = match ? Number(match[1]) : now.getFullYear();
  const month = match ? Number(match[2]) : now.getMonth() + 1;
  if (month < 1 || month > 12 || year < 2020 || year > now.getFullYear() + 1) {
    return NextResponse.json({ error: "invalid_month" }, { status: 400 });
  }
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 1);

  const rows = await prisma.auditLog
    .findMany({
      where: { buildingId: appUser.buildingId, createdAt: { gte: start, lt: end } },
      orderBy: { createdAt: "asc" },
      include: { actor: { select: { name: true, email: true } } },
    })
    .catch(() => []);

  const header = ["Timestamp (UTC)", "Actor", "Actor email", "Action", "Resource", "Resource ID", "Status", "Changes"];
  const lines = [header.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.createdAt.toISOString(),
        r.actor?.name ?? "",
        r.actor?.email ?? r.userEmail ?? "",
        r.action,
        r.resource,
        r.resourceId ?? "",
        r.status,
        r.changes ? JSON.stringify(r.changes) : "",
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const monthStr = `${year}-${String(month).padStart(2, "0")}`;
  return new NextResponse(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="buildingsync-audit-${monthStr}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
