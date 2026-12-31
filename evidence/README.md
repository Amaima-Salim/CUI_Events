# Reproduce the exam evidence

These files were captured locally using Node 24, MongoDB 7 as a one-member replica set, Redis 7, Express and a Next.js production server. The screenshots and video use headless Chromium. Browser users and events are test data. The local run used a separate Chromium binary via CHROME_PATH. A standard Playwright installation can use its own Chromium.

## Jest screenshot

From the repository root in PowerShell

```powershell
cd frontend
npm ci
npx playwright install chromium
node scripts/capture.cjs
cd ..
```

The script executes npm test -- --runInBand, writes the actual combined console output to evidence/tests.txt and opens that text file in Chromium to capture evidence/tests.png. It stops if Jest fails. The image is a screenshot of raw output. If the examiner wants the terminal window itself, run `npm test -- --runInBand` in frontend, press Win+Shift+S and save the selection as evidence/tests.png.

## Request logs

Start the backend and databases as in README. Stop any previous web process on port 3000. In terminal A from the root

```powershell
cd frontend
npm run build
npm start 2>&1 | Tee-Object -FilePath ..\web.log
```

In terminal B from the root, after the ready message

```powershell
curl.exe -i -H "x-correlation-id: exam-FA23-BCS-015" http://localhost:3000/api/health
Start-Sleep -Seconds 1
Get-Content .\web.log | Select-String -SimpleMatch 'exam-FA23-BCS-015' | ForEach-Object { $_.Line } | Set-Content -Encoding utf8 .\evidence\logs.txt
Get-Content .\evidence\logs.txt
```

For Compose use port 8080 and replace the Get-Content web.log pipeline with

```powershell
docker compose logs --no-color --no-log-prefix web | Select-String -SimpleMatch 'exam-FA23-BCS-015' | ForEach-Object { $_.Line } | Set-Content -Encoding utf8 .\evidence\logs.txt
```

Check the returned header and the matching lines for request received, middleware finished, health check started and health check finished. up.txt and down.txt record real 200 and 503 probes, the latter with Express stopped. The web server must stay running to test the down case.

## Additional checks

- backend.txt contains the backend build, suite and concurrency rerun. build.txt is a connected production build and build-offline.txt an earlier standalone build before the UI update with an unreachable build-time API. Check the rendering symbols and the detail page's 60-second revalidate export.
- playwright.txt covers bookmark persistence and removal, registration, live approval, cancellation, admin role editing, access denial, mobile widths, custom 404, last seat and optimistic rollback. On a disposable seed run the commands below from frontend with both services running. Remove RECORD_DEMO to skip recording.
- last-seat.mp4 combines two actual browser recordings side by side. The clocks start at separate browser creation times. No artificial error response is injected. The dashboard test briefly holds the outgoing request before forwarding it to Express.
- To reproduce refresh.txt, stop the local API, run `$env:ACCESS_TTL_SECONDS="65"` then `npm run dev` in backend. With web running, use `node scripts/refresh.cjs` from frontend. The script checks cookie rotation and HTTP 200. Inspect the web log for refresh-FA23-BCS-015. Restart the API without that override afterward.
- To reproduce fanout.txt, start a second local API from backend in a new terminal using `$env:PORT="4001"` then `npm run dev`. Run `node tests/fanout.cjs` from backend in another terminal. Use an idle seeded demo system. This checks API 1 writes and API 2 socket delivery and cancels its test booking.

```powershell
$env:BASE_URL="http://localhost:3000"
$env:CAPTURE="1"
$env:RECORD_DEMO="1"
npm run test:e2e
ffmpeg -y -i test-results/first.webm -i test-results/second.webm -filter_complex "hstack=inputs=2:shortest=1" -c:v libx264 -pix_fmt yuv420p ../evidence/last-seat.mp4
```

FFmpeg is needed only for joining the two recordings. Docker Compose config was validated. Docker image builds, container startup, nginx through Docker, Postman desktop import and public deployment still need external verification. Before submission collect the live URL screenshots separately.
