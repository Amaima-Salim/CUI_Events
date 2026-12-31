# Catalogue caching

1. Express validates and normalizes the query. Redis stores events:list:<digest of sorted query entries> or events:item:<id>. Read through on a miss with 60 seconds ±10% jitter. A five-second SET NX lock gives one loader priority. Other readers poll ten times at 50 ms before falling back to Mongo. This limits duplicate reads without guaranteeing a single load under long delays.
2. After event mutations, booking or cancellation, increment events:version, remove the item and clear list keys tracked by events:list-keys. A loader compares versions before storing. Redis failures log warnings and allow DB reads. Replay protection and cross-instance notifications depend on Redis. Transactions still guard inventory. The per-user idempotency record is separate from catalogue caching.
3. Direct API reads return X-Cache HIT/MISS, ETag, Vary Authorization and private, max-age=30, must-revalidate. Send the ETag in If-None-Match to get 304 for unchanged data. Inspect direct responses, since the Next proxy uses no-store. Browser and ISR copies can remain stale briefly. Signed-in sockets update seats and invalidate TanStack queries. Reservations are never in the shared catalogue cache.

Use a fresh q value twice on /api/v1/resources, then edit an event as staff and repeat. Expect MISS, HIT, MISS. An unrelated change may invalidate the cache too.
