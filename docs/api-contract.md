# API contract

Prefix /api/v1. E = events or resources, R = reservations or bookings. JSON objects use id. A page contains data and meta with page, limit, total, totalPages. Defaults are 1 and 10, maximum limit 100. Send Authorization with Bearer and the login accessToken. Errors use {"error":{"code":"NO_SEATS_LEFT","message":"No seats left"}} with optional details. Common failures include 400 malformed JSON, 401 invalid authentication, 403 denied role/ownership, 404 missing record, 422 invalid fields, 429 rate limit. See rbac-matrix.md for path differences.

| Method | Path | Who | Input | Result | Cache |
|---|---|---|---|---|---|
| POST | /auth/register | public | name, username, email, password (8–72) | 201 student session, 409 duplicate | none |
| POST | /auth/login | public | username or email, password | 200 user, accessToken, expiresIn, refresh cookie | none |
| POST | /auth/refresh | cookie | refreshToken | 200 rotated session, 401 | none |
| POST | /auth/logout | cookie | refreshToken | 204 | none |
| GET | /auth/me | signed in | — | 200 user | none |
| POST | /auth/socket-ticket | signed in | — | 200 token | none |
| GET | /E | public | page, limit, q, category, from, to, sort | 200 page or 304 | Redis + ETag |
| GET | /E/:id | public | ObjectId | 200 event, 304, 404 | Redis + ETag |
| POST | /E | staff/admin | full event | 201 event | invalidate |
| PUT, PATCH | /E/:id | staff/admin | full or partial event | 200, 409 below reserved count | invalidate |
| DELETE | /E/:id | staff/admin | — | 204 removes event and associated history, 409 if pending or confirmed | invalidate |
| GET | /E/:id/reservations | staff/admin | page, limit, status | 200 page | none |
| POST | /R | student | eventId, seats (1–10), optional Idempotency-Key header | 201 pending, 409 sold out/ended/in progress, 422 mismatch | invalidate seats, replay 24 h |
| GET | /R | student own, staff/admin all | page, limit, status, eventId, q | 200 page | none |
| GET | /R/mine | student | same filters | 200 own page | none |
| GET | /R/:id | owner, staff/admin | — | 200 reservation | none |
| PATCH | /bookings/:id/status | staff | status | 200, 409 illegal move | invalidate on cancel |
| PATCH | /reservations/:id/status | staff/admin | status | 200, 409 illegal move | invalidate on cancel |
| POST | /R/:id/cancel | owner, staff/admin | — | 200, 409 terminal state | invalidate |
| GET | /users | admin | page, limit | 200 page | none |
| PATCH | /users/:id/role | admin | role | 200, 409 self | none |
| GET | /stats | staff/admin | — | 200 totals | none |
| GET | /health | public | — | 200 or 503 Mongo/Redis | no-store |

Full event uses title, description, venue, category, ISO startsAt and endsAt, integer capacity. Sort accepts startsAt, -startsAt, title or -seatsLeft. The Next.js probe is /api/health and returns status, uptime, timestamp and dependencies.api. Swagger is at /docs on Express. Use the Postman collection manually against a demo DB. Set baseUrl to the API origin including /api/v1. Run student login and list before booking, then staff login before confirmation. Each login replaces token. The first list entry might already be full. Set eventId to an available record in that case.
