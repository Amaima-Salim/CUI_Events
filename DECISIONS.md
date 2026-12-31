# Rendering decisions

Next.js App Router uses Server Components by default. The shared layout stays static where possible. Providers, navigation and interactive forms hydrate in the browser. See the route symbols in evidence/build.txt.

| Page | Strategy | Reason |
|---|---|---|
| / | SSG, force-static | Shared introduction and links built once. Upcoming loads the next three events in the browser after hydration. |
| /resources | Uncached SSR, force-dynamic and no-store | Search, category, sort and page depend on this request. Redis can still accelerate the API. |
| /resources/[id] | ISR, revalidate = 60 seconds | Prebuild up to 50 IDs, generate others on demand. Descriptions change infrequently. LiveSeats fetches current availability separately. A stale visit can trigger background regeneration. |
| /saved | Static shell and Client Component | Browser-local bookmarks persist across reloads. Fetch each saved event from the API for current data. |
| /dashboard | Static shell, Client Component inside Suspense | Session-dependent queries, optimistic writes and rollback need interactive state. No bookings in static HTML. |
| /login | SSG shell with client AuthForm | Static labels, interactive Credentials sign-in. |
| /register | SSG shell with client AuthForm | Interactive registration and automatic sign-in. |
| /staff | SSR | Check role and fetch fresh private totals. |
| /staff/events | Dynamic server gate and client EventManager | Check session before showing browser CRUD forms. |
| /staff/events/[id] | SSR and client table | Check staff, fetch one event without caching, then filter reservations interactively. |
| /staff/reservations | Dynamic server gate and client table | Check staff, support filters and check-in. |
| /admin | Dynamic server gate and client UserManager | Use the current admin ID to disable self-editing. |
| /forbidden | Static | Same access explanation for every role. |
| Unknown URLs and missing resources | Static fallback UI, notFound() for absent event | Provide recovery links without exposing private data. |
