# Viva practice

**Explain the project in 20 seconds.** Staff publish campus events. A student requests seats and receives a pending reservation. MongoDB enforces capacity. Staff can confirm or check in a student. Socket.IO tells everyone about availability, while personal booking details go only to the owner and staff room.

**Why Next.js instead of Vite?** The lab final requires App Router, server rendering, static generation, route handlers and middleware. The existing Express API still owns the business rules.

**How do SSG, ISR and SSR differ?** SSG makes the homepage ahead of time. ISR reuses an event page and allows regeneration after 60 seconds when someone visits. SSR builds the search page for each request. A Client Component runs interactive logic such as selecting seats, submitting a form and reacting to a socket message. Client Components can still produce initial HTML on the server.

**Why can an ISR page show live seats?** The description can be cached. A client query refreshes the seat count and listens for changes. The database checks availability again on every booking.

**What is an optimistic update?** Suppose I submit a booking on slow Wi-Fi. I cancel an old list fetch, save the current list and add a temporary Saving... row. If the API rejects it, I restore the saved list and show the API message. After either outcome I refetch the real list. The temporary row gives feedback without granting a ticket.

**What does NextAuth do?** Its Credentials provider sends the username and password to Express. On success it stores role and API tokens in an encrypted HttpOnly session cookie. The session callback exposes the user's identity and role. Browser code uses the Next proxy, which adds the bearer token on the server.

**What happens after 15 minutes?** Middleware checks each matching request. Within one minute of access expiry it exchanges the refresh token for a fresh pair and updates the session cookie. A rejected refresh clears the session. The demo used a 65-second lifetime to observe this faster. A short-lived socket ticket is obtained separately.

**Why check the role three times?** Middleware stops unwanted navigation. The server component and proxy check again before returning private data. Express enforces the business rule even when called directly. The final web staff area excludes admins. Admins use /admin.

**What prevents overbooking?** With one seat left, both students may see one on screen. Mongo checks seatsLeft ≥ requested and subtracts the seats in one conditional update. Only one student can take the last seat. A transaction also ties that decrement to creating the reservation. If insertion fails, the seat change rolls back. The losing request gets 409.

**What is the difference between 401, 403, 409 and 422?** Missing or invalid identity gives 401. A valid identity without permission gives 403. A valid request that conflicts with current state gives 409. An invalid seat count such as 11 gives 422.

**Why an idempotency key?** Reusing the same key and body after a lost response lets Express replay the original result for 24 hours when Redis is available. A new deliberate submission gets a new key. The capacity check solves a separate problem.

**What is the difference between Redis and TanStack Query?** Redis shares catalogue results across API processes. TanStack Query keeps a browser's data in memory. ETags help HTTP clients avoid downloading unchanged data. Socket.IO uses Redis Pub/Sub to reach users connected to other processes.

**Why does cancelling twice fail?** Only pending or confirmed records can be cancelled. The first cancellation returns seats and changes state inside a transaction. A second attempt conflicts with the terminal state.

**How do you prove logging?** Send one health request with the exam ID. Middleware echoes it, forwards it and creates a Pino child logger. The route logs the start and end using that same ID. Match the response header with logs.txt. A healthy web process can still report 503 when its API dependency is down.

**Which tests prove what?** Jest checks individual components. Playwright runs actual browser workflows. Supertest exercises Express. The concurrency case sends 20 requests for five seats and asserts five 201s, fifteen 409s, five reservations and zero seats left. The two-process check tests Redis delivery independently of Docker.
