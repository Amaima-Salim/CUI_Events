// Use only with the local API started with ACCESS_TTL_SECONDS=65.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try {
    const page=await browser.newPage({baseURL:process.env.BASE_URL||'http://localhost:3000'});
    await page.goto('/login');
    await page.getByLabel("Username").fill("student1");
    await page.getByLabel("Password").fill("pass1234");
    await page.getByRole("button",{name:"Log in",exact:true}).click();
    await page.waitForURL('**/dashboard');
    await page.getByText("Live",{exact:true}).waitFor();
    const read=async()=> (await page.context().cookies()).find(c=>c.name.endsWith('next-auth.session-token'))?.value;
    const before=await read();
    assert.ok(before);
    await page.waitForTimeout(7000);
    const res=await page.request.get('/api/backend/bookings/mine',{headers:{'x-correlation-id':'refresh-FA23-BCS-015'}});
    assert.equal(res.status(),200);
    const after=await read();
    assert.ok(after && after!==before);
    assert.ok(Array.isArray((await res.json()).data));
    console.log('Session cookie changed and authenticated bookings returned 200.');
  } finally {await browser.close()}
})();
