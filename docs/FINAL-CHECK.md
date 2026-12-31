# Lab Final grading checklist

Amaima Salim · FA23-BCS-015 · 26 marks available. This is a verification map, not a predicted mark. F means frontend, B means backend. Local evidence cannot establish live deployment.

| Requirement | File | How to prove it |
|---|---|---|
| Scenario and variant | B/src/services/reservations.ts | 5 mod 4 = 1. Reserve the last Event seat, then repeat for a 409 Reservation response. |
| Required users | B/src/seed.ts | Log in as student1 and staff1 with pass1234 in different browsers. |
| Identity on every page | F/app/layout.tsx, F/components/Footer.tsx, F/lib/student.ts | Scroll to the bottom on home, dashboard, catalogue and staff pages. Check Amaima Salim and FA23-BCS-015. |
| API login | B/src/routes/auth.ts, F/lib/auth.ts | POST /api/v1/auth/login with username and password. Check user.role and accessToken without sharing the token. |
| Public resources list | B/src/routes/events.ts, B/src/middleware/validate.ts | GET /api/v1/resources?page=1&limit=6&q=Spring without a token. Inspect data and all four meta fields. |
| Public resource detail | F/lib/api.ts, B/src/routes/events.ts | GET a valid resource, then /api/v1/resources/000000000000000000000000 for 404. |
| Student booking | B/src/routes/reservations.ts | POST /api/v1/bookings with eventId and seats. Expect 201, then try seats 0 for 422 and a sold-out event for 409. |
| Own bookings | F/components/Dashboard.tsx, B/src/routes/reservations.ts | Network shows /api/backend/bookings/mine. Compare accounts. A student cannot read another student's record. |
| Forward-only staff action | B/src/app.ts, B/src/routes/reservations.ts, B/src/services/reservations.ts | PATCH /api/v1/bookings/:id/status. Staff can confirm pending. A backwards move yields 409. Admin status through this alias yields 403. |
| Q1 · 7 marks · App Router, TypeScript, Tailwind | F/app, F/tsconfig.json, F/app/globals.css, F/postcss.config.mjs | Run npm run build and npx tsc --noEmit. Inspect the route list and utility classes. |
| Q1 · landing page and links | F/app/page.tsx | Open / and use Browse events and My reservations. |
| Q1 · list, search, pagination | F/app/resources/page.tsx | Search Spring, clear filters and navigate to page 2. Show the query string and Previous link. |
| Q1 · detail and custom 404 | F/app/resources/[id]/page.tsx and not-found.tsx | Open a card and then /resources/000000000000000000000000. Show Event not found and the recovery link. |
| Q1 · user dashboard | F/app/dashboard/page.tsx, F/components/Dashboard.tsx | Show Active and History after login. |
| Q1 · shared layout and Server Components | F/app/layout.tsx, F/components/NavBar.tsx, F/components/Footer.tsx | Navigate across pages. Show that the layout and page files use server defaults, with client directives on interactive components. |
| Q1 · SSG | F/app/page.tsx | Show force-static and the static route symbol for /. |
| Q1 · ISR with value | F/app/resources/[id]/page.tsx | Show generateStaticParams, revalidate = 60 and the 1m entry in evidence/build.txt. |
| Q1 · dynamic uncached SSR | F/app/resources/page.tsx | Show force-dynamic, no-store and the dynamic route symbol. |
| Q1 · Client Component and strategy justification | F/components/Dashboard.tsx, DECISIONS.md | Point to use client, hooks and the page-by-page table. |
| Q2a · 2 · loading, error and data | F/components/Dashboard.tsx, F/components/ui.tsx | Throttle the browser network for skeletons. Block **/api/backend/bookings/mine* before reloading, wait for Retry, unblock and retry. |
| Q2a · 2 · form and optimistic mutation | F/components/BookingForm.tsx, F/lib/hooks.ts | Run the dashboard Playwright case. It pauses only the outbound request, asserts Saving..., then forwards to Express and verifies removal after rejection. |
| Q2a · 1 · API conflict beside form | F/lib/errors.ts, F/components/BookingForm.tsx | Choose Founder Fireside Chat and request 10. Compare the Network error.message with evidence/conflict.png. For zero seats see last-seat.mp4. |
| Q2b · 1 · Credentials and role | F/lib/auth.ts, F/app/api/auth/[...nextauth]/route.ts | Show authorize calling login. Open /api/auth/session while signed in and inspect user.role. |
| Q2b · 1 · protected dashboard and staff | F/middleware.ts | Visit /dashboard privately for login. As admin open /staff for Access denied. As staff open Overview. |
| Q2b · 1 · second server check | F/app/staff/page.tsx, F/lib/server-auth.ts, F/app/api/backend/[...path]/route.ts, F/lib/access.ts | Show requireRole before stats and the proxy allowlist. Browser test checks an admin staff-write attempt returns 403. |
| Q3 · 2 · two Jest/RTL tests | F/__tests__/BookingForm.test.tsx and ResourceCard.test.tsx | Run npm test -- --runInBand in frontend. Inspect empty input and availability assertions. |
| Q3 · 2 · Playwright | F/e2e/booking.spec.ts | Run npm run test:e2e. Student1 logs in, creates a booking, checks 201, reloads and finds its returned code. |
| Q3 · 1 · screenshot | evidence/tests.png, evidence/tests.txt | View the actual Jest result. Reproduce using F/scripts/capture.cjs. |
| Q4 · 1.5 · health fields and both statuses | F/app/api/health/route.ts | Compare evidence/up.txt and down.txt. Inspect status, uptime, timestamp and dependencies.api. Stop only Express to reproduce 503 locally. |
| Q4 · 2.5 · Pino, incoming or generated ID, response header | F/middleware.ts, F/lib/logger.ts, F/app/api/health/route.ts | Run curl with and without the header. Check the echoed ID or generated UUID and Pino child bindings. |
| Q4 · same ID on at least two lines | evidence/logs.txt, evidence/README.md | Search for exam-FA23-BCS-015. Compare the request, probe and completion lines with evidence/up.txt. |
| Q4 · 2 · Vercel and environment settings | docs/DEPLOY.md, F/lib/api.ts | **Pending.** Show production API_BASE_URL in Vercel settings with values hidden. Open the live footer and /api/health and confirm 200. |
| Submission · GitHub, Vercel and screenshots | docs/DEPLOY.md, evidence/ | **Pending.** Submit real repo and production links plus screenshots. No remote resources were created. |
