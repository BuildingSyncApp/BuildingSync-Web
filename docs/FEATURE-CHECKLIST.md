# Feature checklist — R1 launch review

Living inventory for the owner walkthrough. Legend:
**✅ done** (works + current design) · **🔶 works, needs the enterprise design pass** ·
**⬜ missing / stub** · **🚫 blocked on deploy/console**

Last updated: 2026-07-02 (branch `feat/me-api-routes`).

## Access & accounts

- ✅ Own auth: signup (4-step, invite code, BM verification fields), signin, signout, password reset tokens
- ✅ Role landing: resident/tenant → /dashboard, staff → /team, owner → /owner, admin → /platform
- ✅ BM verification gate + /team/access-requests review queue
- ✅ Dual onboarding: staff-created accounts (invite email) AND self-serve invite code
- ✅ Admin impersonation ("View as") with write guard
- 🔶 /signin, /signup visual pass (functional; pre-login trust styling pending)

## Resident / Tenant (/dashboard)

- ✅ Home (4-zone dashboard + role advisory banner)
- 🔶 Maintenance: report + track work orders
- 🔶 Announcements feed (audience-filtered)
- 🔶 Amenities booking
- 🔶 Deliveries: pickup codes
- 🔶 Documents, Events, Contacts
- ✅ RSVP overclaim resolved: no RSVP or event-creation code exists anywhere (not even seed) — README row cut; events page stays as read-only stub (⬜ staff event posting = R2)
- ✅ Settings (profile, password, region, notifications, privacy)
- ⬜ Pay rent online (UI exists; STRIPE_ENABLED=0 until merchant onboarding)
- ✅ PWA: install prompt, offline page, push subscription UI

## Concierge (/team)

- ✅ Front-desk home (package KPIs, waiting 3+ days, pickup queue)
- ✅ Package log page (form-first layout: carrier tap-chips, 3+ days aging badges, live counts)
- ✅ Incident fast-log (chips, location kinds, person involved, "I'm handling this")
- 🔶 Residents directory (read)
- ✅ Amenities schedule (read)

## Facility Manager (/team)

- ✅ Amenities-focused home (bookings today, work queue, occupancy)
- ✅ /team/amenities (per-amenity today + 7-day schedule; ⬜ slot blocking/cancel = R2)
- 🔶 Work orders queue (functional: status, assignee, AI triage; needs design pass + ⬜ cost fields)
- ✅ Incidents handling trail (take / assign / resolve-with-note)
- 🔶 Units management

## Building Manager (/team)

- ✅ Command-center home (occupancy, collected vs charged, needs-attention, advisories)
- ✅ Announcements (communications log, live audience reach, AI draft)
- ✅ Offline payment recording (e-transfer/cheque/cash, audit-logged)
- ✅ Leases (record, end; renewal advisories)
- ✅ Monthly audit report CSV + communications-log exports
- 🔶 Staff hiring/management, Residents management (functional, design pass)
- 🔶 Legal notices (N-form templates, served-date tracking) — needs province-default review ([[e-governance directive]])
- 🔶 Verification status page, License page
- ⬜ Reactive-ratio stat / preventive maintenance schedules (R2 — cost-reduction headline)

## Building Owner (/owner)

- ✅ Read-only investment overview (occupancy, collected MTD/YTD, maintenance load)
- ⬜ Monthly statement packets, income/expense breakdown (R2)

## Platform admin (/platform)

- 🔶 Leads (contact submissions), Users, Buildings, Verifications review, Outreach, Pilot onboarding, Audit log, Settings — all functional, none restyled

## Pre-login site

- 🔶 Home, pricing, for-property-managers, enterprise, integrations, security, about, press, walkthrough — content solid, trust styling pass pending
- ✅ Legal set: terms, privacy, accessibility (+ SLA language made safe)
- ✅ Contact API: persist-first + email + Slack/Discord webhooks
- ⬜ /search, /ai-assistant (declared "soon" — honest stubs)
- ⬜ Customer stories, resources/insights section (R2 marketing)

## Ops / infrastructure

- ✅ CI pipeline green (lint:strict, typecheck, 21/21 tests, build)
- ✅ Prisma migrations incl. incident handling; seed with demo data
- 🚫 DEPLOY (PR #53): Neon + Vercel env + merge — the gate for everything
- 🚫 Slack/Discord webhook URLs (code ready, env unset)
- 🚫 Web Push VAPID on prod, Resend key on prod (issues #29–31)
- ⬜ Org/portfolio layer (multi-building companies) — R2
- ⬜ Vendor portal, fob/camera integrations — R2/R3 (INTEGRATIONS.md)
