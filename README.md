# CUI Events · CSC337 Lab Final

Amaima Salim · FA23-BCS-015 · Variant 1 (5 mod 4 = 1)

Staff publish events. Students book seats and receive live approval updates. An event with no capacity left returns HTTP 409 and “No seats left”.

Start with [the grading checklist](docs/FINAL-CHECK.md), [rendering decisions](DECISIONS.md), [evidence instructions](evidence/README.md), [deployment](docs/DEPLOY.md) and [viva answers](docs/VIVA.md).

## Quick start from PowerShell

Install Node.js 24 and Docker Desktop with Linux containers. Extract the ZIP, open the directory containing docker-compose.yml and start Docker Desktop. Keep ports 8080, 27017 and 6379 free.

```powershell
node infra/setup.mjs
docker compose config --quiet
docker compose up --build --scale api=2
```

The setup script creates missing local environment files with random secrets. It preserves existing files. If you copied blank templates manually, fill both secrets before running Compose. Wait for the replica set, seed and services. A successful one-shot seed exits with code 0. In another terminal use the following checks.

```powershell
docker compose ps -a
curl.exe -i http://localhost:8080/api/health
curl.exe -i http://localhost:8080/api/v1/resources
```

Open [the site](http://localhost:8080) using localhost, then [Swagger](http://localhost:8080/docs/). Use `docker compose down` to stop and keep the database. Subsequent starts can use `docker compose up --scale api=2`. After source changes rebuild. Never use a volume reset on data you need.

## Local development and testing

Start only the databases if running the Node apps locally. Compose binds their ports to loopback. If using native databases instead, start Redis and a MongoDB 7 replica set called rs0. A standalone MongoDB cannot run the booking transaction.

```powershell
node infra/setup.mjs
docker compose up -d --wait mongo redis
cd backend
npm ci
npm run build
npm run seed -- --if-empty
npm test
npm run test:concurrency
npm run dev
```

Keep that terminal open. In another terminal from the project root run

```powershell
cd frontend
npm ci
npx playwright install chromium
npm test -- --runInBand
npm run build
npx tsc --noEmit
npm start
```

Open [Next.js](http://localhost:3000) and [Express](http://localhost:4000/health). For hot reload use `npm run dev` instead of the frontend build and start. In a third terminal from the root run

```powershell
cd frontend
$env:BASE_URL="http://localhost:3000"
npm run test:e2e
```

Use a disposable, freshly seeded demo database. Backend tests erase cui_events_test and Redis DB 1. Never point TEST_MONGO_URL or TEST_REDIS_URL at real data. Browser tests create demo users, events and bookings and briefly change student5's role. Repeated runs can fill events or move data beyond the first page. Plain `npm run seed` **deletes existing application records**. Use --if-empty on initial startup. Do not share a Redis instance across unrelated environments.

## Configuration

| Location | Variables and meaning |
|---|---|
| Root .env | JWT_SECRET and NEXTAUTH_SECRET are independent random secrets, used by Compose. |
| backend/.env | MONGO_URL includes the database name and replica set locally. REDIS_URL uses redis:// or rediss://. JWT_SECRET needs at least 32 characters. PORT defaults to 4000. CORS_ORIGINS is comma-separated without spaces or trailing slashes. |
| API optional | NODE_ENV, LOG_LEVEL, ACCESS_TTL_SECONDS (900), REFRESH_TTL_DAYS (7), REFRESH_GRACE_MS (30000), LOGIN_RATE_LIMIT (5), GLOBAL_RATE_LIMIT (600), CACHE_TTL_SECONDS (60). |
| frontend/.env | API_BASE_URL is the server-side Express origin without /api/v1. NEXTAUTH_URL is the public website origin. NEXTAUTH_SECRET protects session cookies. |
| Build time | NEXT_PUBLIC_SOCKET_URL points to Express or same behind nginx. NEXT_PUBLIC_STUDENT_NAME and NEXT_PUBLIC_REG_NO supply the footer. Public variables become browser code. STANDALONE=1 selects the container build. |

## Five-minute viva

All demo accounts use **pass1234**. Students are student1 through student5, staff are staff1 and staff2, and admin1 manages users. Use separate browser profiles.

1. **0–1 minute.** Show the footer, home links and search for Founder. Open its detail page. Compare the build route symbols with DECISIONS.md.
2. **1–2 minutes.** Log in as student1 and student2 in separate windows. On a clean seed reserve two Founder Fireside Chat seats in one. Watch the other window sell out. Try one more and point to the 409 beside the form.
3. **2–3 minutes.** Open /staff as staff1. Confirm the pending row. The student sees the new status without refreshing. Cancel from the student dashboard and show History and the restored count.
4. **3–4 minutes.** Open /admin as admin1 and try /staff. Show the denial and the second role check in lib/server-auth.ts. Demonstrate editing an event as staff.
5. **4–5 minutes.** Show tests.png, the concurrency assertions, the live health probe and logs.txt. Explain how the request ID joins the log entries.

## Concept map

| Concept | Source |
|---|---|
| SSG, SSR, ISR | frontend/app/page.tsx, frontend/app/resources/page.tsx, frontend/app/resources/[id]/page.tsx |
| Query, rollback, errors | frontend/components/Dashboard.tsx, frontend/lib/hooks.ts, frontend/components/BookingForm.tsx |
| Session and refresh | frontend/lib/auth.ts, frontend/middleware.ts, frontend/lib/tokens.ts, backend/src/services/auth.ts |
| Server permissions | frontend/lib/server-auth.ts, frontend/lib/access.ts, frontend/app/api/backend/[...path]/route.ts, backend/src/middleware/auth.ts |
| REST, filters, validation, replay | backend/src/routes/events.ts, backend/src/routes/reservations.ts, backend/src/middleware/validate.ts |
| Indexes, transactions and workflow | backend/src/models/index.ts, backend/src/services/reservations.ts |
| Redis and HTTP caching | backend/src/services/cache.ts, backend/src/redis.ts |
| Socket rooms and UI updates | backend/src/realtime.ts, frontend/components/Realtime.tsx, frontend/components/LiveSeats.tsx |
| Ticket, CSV, check-in | frontend/components/Ticket.tsx, frontend/components/ReservationTable.tsx |
| Logging, rate limits, errors, health | backend/src/app.ts, frontend/lib/logger.ts, frontend/app/api/health/route.ts |
| Infrastructure | docker-compose.yml, infra/nginx.conf, infra/rs.js, both Dockerfiles |
| Tests and contract | backend/tests, frontend/__tests__, frontend/e2e, backend/openapi.yaml, docs/CUI.postman_collection.json |

## Assumptions and limits

The final takes precedence. Event reads are public. /staff is staff only. Admins use /admin. The legacy REST path permits admin status changes, while PATCH /bookings/:id/status requires staff. A pending booking uses seats immediately. Completed seats stay consumed. Cancelling releases seats. Event deletion removes associated history after checking for active reservations. The dashboard loads up to 100 bookings and 100 upcoming events. Dates display in Karachi time. Login uses NextAuth and the server proxy, so browser JavaScript needs only a short-lived socket ticket.

This is a demonstration system. A single Mongo member supports transactions without failover. The rate limiter is per process. Known demo passwords and privileged demo buttons are unsuitable for real data. Use an isolated exam deployment and retire it after grading. See evidence/README.md for checks still outstanding.

## Saved events

Use the bookmark on a card or detail page, then open Saved. Only event IDs are kept in browser localStorage, shared across accounts using that browser profile. They do not reserve seats or sync between devices. The homepage keeps its static shell and loads the next three events using TanStack Query. See frontend/components/Bookmark.tsx, frontend/app/saved/page.tsx and frontend/components/Upcoming.tsx.
