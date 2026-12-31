# Live events

The browser obtains a 60-second socket ticket from POST /api/backend/auth/socket-ticket, then sends auth.token during a WebSocket-only Socket.IO handshake. Express also accepts access JWTs. The server verifies the signature and token purpose. Every connection joins events and its own user:<id>. Staff and admins also join staff.

| Message | Audience | Data |
|---|---|---|
| seats:changed | events | eventId, seatsLeft, capacity, at |
| reservation:created | owner + staff | reservation with code, user and event |
| reservation:updated | owner + staff | reservation with new status |
| event:created, event:updated | events | event object |
| event:deleted | events | id object |

Reservation notifications follow commit. Redis Pub/Sub carries messages between processes. WebSocket-only connections avoid polling affinity. On disconnect the UI shows Connecting, obtains a fresh ticket on retry and invalidates queries after reconnection. Guests get public HTTP reads. Use backend/tests/fanout.cjs for a cross-process check. Socket privacy tests are in backend/tests/api.test.ts.
