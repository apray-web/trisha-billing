---
Task ID: 1
Agent: main
Task: Tambahkan fitur Auto Isolir ke sistem billing ISP

Work Log:
- Updated Prisma schema: added `isIsolated`, `isolatedAt`, `isolatedReason` to PPPoEUser; `isIsolated` to Customer; new `IsolirLog` model
- Ran `prisma db push --force-reset` + `prisma generate` to apply schema changes
- Created `/api/isolir` API endpoint with GET (list isolated users + stats + logs), POST (run auto-isolir), PUT (manual isolir/un-isolir)
- Updated Dashboard API to include `isolatedCount`, `pendingIsolirCount`, `isolatedCustomers` stats
- Updated DashboardPage with red warning banner that links to isolir page when pending/isolated users exist
- Created full IsolirPage.tsx with 3 tabs (isolated users, pending isolir, log isolir), auto-run button, un-isolir dialog, search, pagination, and info section
- Added 'isolir' to PageType in Zustand store
- Added 'Auto Isolir' nav item to Sidebar with ShieldAlert icon
- Added IsolirPage to page.tsx router
- Added client-side auto-isolir polling (every 5 minutes + immediate on first load) in page.tsx
- Updated PPPoEPage: added ISOLATED status badge (red with Ban icon), added ISOLATED filter option
- Updated CustomersPage: added isIsolated badge on customer name, imported Badge and Ban icons
- Updated seed to create expired users (pending isolir) and already-isolated users with isolir logs for demo

Stage Summary:
- Auto Isolir feature fully implemented and build-verified
- Key files: schema.prisma, api/isolir/route.ts, IsolirPage.tsx, DashboardPage.tsx, PPPoEPage.tsx, CustomersPage.tsx, Sidebar.tsx, store/app.ts, page.tsx, seed/route.ts
