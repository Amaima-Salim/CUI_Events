# Permissions

For Express under /api/v1, E means events or resources and R means reservations or bookings. Guests can read E and health, register and sign in. Login creates a session. Refresh and logout use the refresh cookie. Other protected routes require a bearer token. An absent or invalid bearer gives 401 and a wrong role gives 403.

| Operation | Student | Staff | Admin |
|---|---|---|---|
| GET E, E/:id | yes | yes | yes |
| POST E, PUT/PATCH/DELETE E/:id | no | yes | yes |
| GET E/:id/reservations, stats | no | yes | yes |
| POST R | yes | no | no |
| GET R, R/:id | own | all | all |
| GET R/mine | own | no | no |
| POST R/:id/cancel | own | any | any |
| PATCH bookings/:id/status | no | yes | no |
| PATCH reservations/:id/status | no | yes | yes |
| GET users, PATCH users/:id/role | no | no | yes except self for changes |
| GET auth/me, POST auth/socket-ticket | yes | yes | yes |
| Web /staff and descendants | denied | yes | denied |
| Web /admin | denied | denied | yes |

The final makes catalogue reads public. The staff-only final status endpoint is stricter than the legacy path. The Next.js proxy only exposes staff tools to staff. Admins manage users at /admin. Role edits revoke refresh tokens. Existing access JWTs can retain their old permissions until expiry.
