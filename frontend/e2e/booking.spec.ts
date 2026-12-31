import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("pass1234");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test("student1 logs in, reserves a seat and sees it in the list", async ({ page }) => {
  await login(page, "student1");
  await page.getByLabel("Event").selectOption({ value: await page.locator("select option").filter({ hasText: "Spring Career Fair" }).first().getAttribute("value") as string });
  const created = page.waitForResponse((r) => r.url().endsWith("/api/backend/reservations") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Reserve seat" }).click();
  const response = await created;
  expect(response.status()).toBe(201);
  const { code } = await response.json();
  await page.reload();
  await expect(page.getByTestId("reservation-list").getByText(code)).toBeVisible();
});

test("last seat: the count drops live in a second window and the second student gets 409", async ({ browser }) => {
  const staff = await browser.newPage();
  const record = process.env.RECORD_DEMO;
  const options = record ? { viewport:{width:1080,height:800}, recordVideo:{dir:"test-results/video",size:{width:1080,height:800}} } : {};
  const first = await browser.newPage(options);
  const second = await browser.newPage(options);
  await login(staff, "staff1");
  const title = `Last seat ${Date.now()}`;
  const start = new Date(Date.now() + 86_400_000);
  const created = await staff.request.post("/api/backend/events", {
    data: { title, description: "Created by the end-to-end test", venue: "Room 1", category: "Seminar",
      startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 3_600_000).toISOString(), capacity: 1 },
  });
  const { id } = await created.json();

  await login(first, "student2");
  await login(second, "student3");
  await second.goto(`/resources/${id}`);
  await expect(second.getByText("1 seat left").first()).toBeVisible();
  await expect(second.getByText("Live", { exact: true })).toBeVisible();

  await first.goto(`/resources/${id}`);
  if (record) await first.waitForTimeout(1800);
  await first.getByRole("button", { name: "Reserve seat" }).click();
  await expect(first.getByRole("link", { name: "View my ticket" })).toBeVisible();

  await expect(second.getByText("Sold out", { exact: true }).first()).toBeVisible(); // no reload
  if (record) await second.waitForTimeout(1800);
  await second.getByRole("button", { name: "Reserve seat" }).click();
  await expect(second.getByRole("alert").filter({ hasText: "No seats left" })).toBeVisible();
  if (record) await second.waitForTimeout(3000);
  await Promise.all([first.close(),second.close(),staff.close()]);
  if (record) {
    await first.video()!.saveAs("test-results/first.webm");
    await second.video()!.saveAs("test-results/second.webm");
  }
});

async function checkLayout(page: Page, name: string) {
  await expect(page.locator("footer")).toContainText("Amaima Salim | FA23-BCS-015");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.CAPTURE) await page.evaluate(() => window.scrollTo(0,0));
  if (process.env.CAPTURE) await page.locator("[aria-live=polite] > div").first().waitFor({state:"hidden",timeout:9000});
  if (process.env.CAPTURE) await page.screenshot({ path: "../evidence/" + name + ".png", fullPage: true });
}

test("mobile registration, staff publish and edit, live approval, cancellation", async ({ page, browser }) => {
  const staff = await browser.newPage({ viewport: { width: 1366, height: 850 } });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/login/);
  await page.goto("/register");
  const username = "demo" + Date.now();
  for (const [key,value] of Object.entries({name:"Campus Visitor", email: username+"@example.org",username,password:"pass1234"}))
    await page.locator('[name="'+key+'"]').fill(value);
  await page.getByRole("button",{name:"Sign up"}).click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByText("Live",{exact:true})).toBeVisible();
  await login(staff,"staff1");
  await expect(staff.getByRole("heading",{name:"Overview"})).toBeVisible();
  await staff.goto("/staff/events");
  await staff.getByRole("button",{name:"New event"}).click();
  const title = "Design lab " + Date.now();
  const start = new Date(Date.now()+172800000);
  for(const [key,value] of Object.entries({title,description:"A practical design session",venue:"Room A",
    startsAt:start.toISOString().slice(0,16),endsAt:new Date(+start+3600000).toISOString().slice(0,16),capacity:"3"}))
    await staff.locator('dialog [name="'+key+'"]').fill(value);
  await staff.getByText("Publish event").click();
  await expect(staff.getByRole("dialog")).toHaveCount(0);
  await staff.getByLabel("Search events").fill(title);
  await expect(staff.getByLabel("Search events")).toHaveValue(title);
  await staff.getByLabel("Edit "+title).click();
  await staff.getByLabel("Venue").fill("Room B");
  await staff.getByText("Save changes").click();
  await expect(staff.locator("tr").filter({hasText:title}).getByText("Room B",{exact:true})).toBeVisible();
  await checkLayout(staff,"staff");
  const option = page.locator("option").filter({hasText:title});
  await page.getByLabel("Event").selectOption(await option.getAttribute("value") as string);
  await page.getByText("Reserve seat",{exact:true}).click();
  const list = page.getByTestId("reservation-list");
  await expect(list.getByText("Ticket")).toBeVisible();
  await staff.goto("/staff/reservations");
  await staff.locator("tr").filter({hasText:title}).getByText("Confirm",{exact:true}).click();
  await expect(list.getByText("confirmed",{exact:true})).toBeVisible();
  await checkLayout(page,"mobile");
  await list.getByText("Cancel").click();
  await page.getByText("Yes, cancel").click();
  await page.getByRole("tab",{name:"History"}).click();
  await expect(list.getByText("cancelled",{exact:true})).toBeVisible();
  await expect(staff.locator("tr").filter({hasText:title}).getByText("cancelled")).toBeVisible();
  await staff.close();
});

test("admin manages users and cannot open staff pages", async ({page}) => {
  await login(page,"admin1");
  const role = page.getByLabel("Role of Usman Ali");
  await expect(role).toHaveValue("student");
  await checkLayout(page,"admin");
  try {
    await role.selectOption("staff");
    await expect(role).toHaveValue("staff");
  } finally {
    await role.selectOption("student");
    await expect(role).toHaveValue("student");
  }
  await page.goto("/staff");
  await expect(page.getByRole("heading",{name:"Access denied"})).toBeVisible();
  expect((await page.request.post("/api/backend/events",{data:{}})).status()).toBe(403);
});

test("catalogue, mobile home and custom missing event", async ({page}) => {
  await page.goto("/");
  await expect(page.locator("article")).toHaveCount(3);
  await checkLayout(page,"home");
  await page.setViewportSize({width:360,height:800});
  await page.goto("/resources");
  await expect(page.locator("article")).toHaveCount(6);
  await checkLayout(page,"catalogue");
  await page.goto("/resources/000000000000000000000000");
  await expect(page.getByText("Event not found")).toBeVisible();
});

test("dashboard shows optimistic row then rolls back a real capacity conflict", async ({page}) => {
  await login(page,"student4");
  await expect(page.getByText("Live",{exact:true})).toBeVisible();
  const option = page.locator("option").filter({hasText:"Founder Fireside"});
  await page.getByLabel("Event").selectOption(await option.getAttribute("value") as string);
  await page.getByLabel("Seats",{exact:true}).fill("10");
  await page.getByRole("tab",{name:"History"}).click();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release=resolve });
  await page.route("**/api/backend/reservations",async route => {
    await gate;
    await route.continue();
  });
  const response = page.waitForResponse(r=>r.url().endsWith("/api/backend/reservations"));
  await page.getByText("Reserve seat",{exact:true}).click();
  const saving = page.getByTestId("reservation-list").getByText("Saving...");
  try { await expect(saving).toBeVisible(); } finally { release(); }
  const rejected = await response;
  expect(rejected.status()).toBe(409);
  await expect(page.locator("form").getByRole("alert")).toHaveText((await rejected.json()).error.message);
  await expect(saving).toHaveCount(0);
  await checkLayout(page,"conflict");
});

test("bookmarks persist across pages and reloads and can be removed", async ({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto("/");
  await expect(page.locator("article")).toHaveCount(3);
  await checkLayout(page,"home-mobile");
  await page.goto("/resources?q=Spring");
  const card=page.locator("article").filter({hasText:"Spring Career Fair"});
  await card.getByLabel("Save Spring Career Fair").click();
  await card.getByRole("link").click();
  await expect(page.getByLabel("Unsave Spring Career Fair")).toBeVisible();
  await page.getByRole("link",{name:"Saved",exact:true}).click();
  await expect(page).toHaveURL(/\/saved$/);
  await expect(page.getByRole("heading",{name:"Saved events"})).toBeVisible();
  await page.reload();
  await expect(card).toBeVisible();
  await card.getByLabel("Unsave Spring Career Fair").click();
  await expect(page.getByText(/Use the bookmark/)).toBeVisible();
});
