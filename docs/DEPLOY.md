# Deployment from Windows

You need GitHub, MongoDB Atlas, Render and Vercel accounts. Check costs before selecting a plan. Use only a disposable exam database. The demo logins are public, including admin1. Do not store actual student information. This guide does not represent an existing deployment.

## 1. GitHub

1. Install Git and Node 24. Extract the project. Open PowerShell in the directory containing README.md.
2. Run `node infra/setup.mjs`. This generates untracked local secrets. For the cloud, generate **two new distinct values** by running the following command twice. Store the results privately, one for JWT_SECRET and one for NEXTAUTH_SECRET.

```powershell
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

3. On GitHub create an empty repository called cui-events-fa23-bcs-015. Leave README, licence and gitignore unchecked. Use the visibility your examiner requires. If private, arrange examiner access.
4. Copy the HTTPS URL from GitHub. Run the following, replacing the placeholder. Inspect the staged list before committing. Only .env.example templates should be staged. Never push .env, keys or Atlas credentials.

```powershell
git init
git add .
git status --short
git diff --cached --name-only | Select-String 'env|pem|key'
git commit -m "CSC337 campus events lab final"
git branch -M main
git remote add origin "PASTE_THE_REPOSITORY_HTTPS_URL"
git push -u origin main
```

If prompted, sign in to GitHub in your browser. Keep the repository URL for submission.

## 2. MongoDB Atlas

1. Create a project and a cluster. Pick a region close to the planned API. Use an Atlas deployment that supports multi-document transactions.
2. Under Database Access create a database user with read/write access to cui_events. Save its password separately. This is distinct from your Atlas website login.
3. In Connect → Drivers choose Node.js. Copy the mongodb+srv URI. Replace the username and password placeholders, percent-encoding special characters in the credentials. Put /cui_events before the question mark. Preserve the supplied options. Do not append the local directConnection or rs0 options.
4. In Network Access add the Render service's outbound CIDR ranges once you have them in step 4. Allow your current IP temporarily only if you need local Atlas access. Avoid opening access to the whole internet.

## 3. Redis

In Render create a Key Value instance in the same region and workspace as the API. Enable internal authentication if available. Copy the internal Redis connection URL including its scheme and any credentials. Store it only as REDIS_URL on the API. A Redis HTTP REST endpoint cannot substitute for this Socket.IO Pub/Sub connection.

## 4. Express on Render

1. Create a Web Service from the GitHub repo. Choose Node, set root directory to **backend** and select the Redis region.
2. Build command is `npm ci --include=dev && npm run build`. For the first deployment use `node dist/seed.js --if-empty && node dist/server.js` as the start command. Use an empty dedicated DB. After successful seeding change start to `node dist/server.js`.
3. In Environment set NODE_VERSION to 24.24.0 (or an available 24.x release), NODE_ENV to production, MONGO_URL to the Atlas URI, REDIS_URL to the internal URL, JWT_SECRET to the first random value and CORS_ORIGINS to http://localhost:3000 temporarily. Let Render assign PORT. Set the health check path to /health.
4. Create the service. Copy the outbound ranges under Connect → Outbound and add them to Atlas Network Access. A first attempt may time out while access is pending. Redeploy after Atlas accepts the changes.
5. Copy the public HTTPS service origin from Render. Open that origin followed by /health. Expect mongo and redis up. Check /api/v1/resources for seeded records. Do not proceed with a failing API. If Mongo fails, check the database user, URI and allowlist. If Redis fails, check region, URL and authentication.

## 5. Next.js on Vercel

1. Choose Add New → Project. Import the same GitHub repository, select **frontend** as root and Next.js as framework. Use Node 24.x and the default build settings. Leave STANDALONE unset.
2. Add production environment variables under Project Settings → Environment Variables.

| Key | Value |
|---|---|
| API_BASE_URL | Public Render HTTPS origin only, no trailing slash and no /api/v1 |
| NEXT_PUBLIC_SOCKET_URL | Same public Render HTTPS origin, not the Vercel origin |
| NEXTAUTH_SECRET | Second random secret |
| NEXTAUTH_URL | Exact stable production HTTPS origin assigned to the Vercel project |
| NEXT_PUBLIC_STUDENT_NAME | Amaima Salim |
| NEXT_PUBLIC_REG_NO | FA23-BCS-015 |

3. If the production domain is unknown, make an initial deployment without NEXTAUTH_URL. Copy the stable production domain from Domains, add NEXTAUTH_URL with https:// and redeploy. Avoid preview URLs for this step.
4. Replace Render CORS_ORIGINS with this exact Vercel origin. Save and wait for the API to restart. Browser sockets connect directly to Render. Server HTTP calls use API_BASE_URL. Never add the Mongo URI, Redis URL or JWT_SECRET to Vercel. Redeploy after changing variables, especially NEXT_PUBLIC values.

## 6. Verify and submit

Open a private window and test the homepage footer, catalogue, student booking, staff approval, Live indicator and /api/health. Replace the placeholder in PowerShell.

```powershell
$site="PASTE_VERCEL_ORIGIN"
curl.exe -i -H "x-correlation-id: exam-FA23-BCS-015" "$site/api/health"
```

Expect HTTP 200 and dependencies.api up. The frontend probe times out in three seconds. A sleeping API may need warming through /health before the demo. If a login redirects to localhost, correct NEXTAUTH_URL and redeploy. If Live stays Connecting, confirm the Render socket origin and CORS setting and inspect the browser Network WS tab.

Submit the actual GitHub link, production Vercel link and required screenshots. Capture live screenshots with the real URL visible. Include the health URL and logs. Local evidence is included separately. Remove the demo service or change demo credentials after grading.

Reference guides: [Atlas connections](https://www.mongodb.com/docs/atlas/connect-to-cluster/), [Render Web Services](https://render.com/docs/web-services), [outbound addresses](https://render.com/docs/outbound-ip-addresses), [Key Value](https://render.com/docs/key-value), [WebSockets](https://render.com/docs/websocket), [Vercel monorepos](https://vercel.com/docs/monorepos), [environment variables](https://vercel.com/docs/environment-variables).
