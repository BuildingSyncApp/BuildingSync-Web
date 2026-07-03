"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/ui";
import type { NavSection } from "@/components/MobileMenu";

// Persistent left sidebar for the staff/admin/owner portals — the
// conventional enterprise pattern (icon + label, grouped sections,
// tinted active state). Replaces the pill L1/L2 rows: familiar
// structure reads as trustworthy to property managers. Desktop only;
// mobile keeps the drawer (MobileMenu) in the top bar.

function isActiveHref(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

// Small outline icon per destination, matched by href keyword. One
// default keeps unknown routes from breaking the layout.
function iconPaths(href: string): React.ReactNode {
  if (href.includes("work-order"))
    return <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z" />;
  if (href.includes("incident"))
    return <><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>;
  if (href.includes("package") || href.includes("deliver"))
    return <><rect x="2" y="6" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></>;
  if (href.includes("resident") || href.includes("staff") || href.includes("people") || href.includes("users"))
    return <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>;
  if (href.includes("unit") || href.includes("building"))
    return <><rect x="4" y="2" width="16" height="20" rx="1" /><line x1="9" y1="7" x2="10" y2="7" /><line x1="14" y1="7" x2="15" y2="7" /><line x1="9" y1="11" x2="10" y2="11" /><line x1="14" y1="11" x2="15" y2="11" /><path d="M10 22v-4h4v4" /></>;
  if (href.includes("amenit"))
    return <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>;
  if (href.includes("announce"))
    return <path d="M11 5L6 9H2v6h4l5 4V5z M19.07 4.93a10 10 0 0 1 0 14.14 M15.54 8.46a5 5 0 0 1 0 7.07" />;
  if (href.includes("document"))
    return <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>;
  if (href.includes("legal") || href.includes("notice"))
    return <><path d="M12 3v18" /><path d="M5 7l7-4 7 4" /><path d="M3 11l2-4 2 4a2.5 2.5 0 0 1-4 0z" /><path d="M17 11l2-4 2 4a2.5 2.5 0 0 1-4 0z" /></>;
  if (href.includes("audit"))
    return <><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></>;
  if (href.includes("verification") || href.includes("access"))
    return <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></>;
  if (href.includes("license"))
    return <><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" /></>;
  return <circle cx="12" cy="12" r="3" />;
}

function NavIcon({ href }: { href: string }) {
  return (
    <svg
      className="w-4 h-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths(href)}
    </svg>
  );
}

export function PortalSidebar({
  sections,
  portalHome,
  portalLabel,
}: {
  sections: NavSection[];
  portalHome: string;
  portalLabel: string;
}) {
  const pathname = usePathname();
  // Home is active only on exact match — sub-routes light their own item.
  const homeActive =
    pathname === portalHome ||
    !sections.some((s) => s.items.some((i) => isActiveHref(pathname, i.href)));

  const itemClass = (active: boolean) =>
    `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
      active
        ? "bg-foreground/[0.06] text-foreground font-medium border-l-2 border-accent -ml-[2px]"
        : "text-foreground/70 hover:text-foreground hover:bg-muted/50"
    }`;

  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-border bg-card sticky top-0 h-dvh">
      <div className="px-5 py-4 border-b border-border">
        <Link href={portalHome} className="flex items-baseline gap-2">
          <Wordmark className="text-sm" />
        </Link>
        <div className="mt-0.5 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          {portalLabel} portal
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <Link href={portalHome} className={itemClass(homeActive)}>
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          Dashboard
        </Link>

        {sections.map((section) => (
          <div key={section.label}>
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
              {section.label}
            </div>
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={itemClass(isActiveHref(pathname, item.href))}>
                    <NavIcon href={item.href} />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
