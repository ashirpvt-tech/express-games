// End-to-end: levels, €5 voucher winner screen, "my voucher" page and the
// staff redeem page (one-time use).
//
//   npm run build && ALLOW_MEMORY_STORE=1 STAFF_PIN=246810 npm start
//   npm run test:e2e:rewards
import { chromium, devices } from "playwright";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PIN = process.env.STAFF_PIN ?? "246810";
const SHOTS = process.env.SHOTS_DIR;
const results = [];
async function step(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push(["PASS", name]);
    console.log(`• PASS ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (e) {
    results.push(["FAIL", name, e.message]);
    console.log(`• FAIL ${name}: ${e.message}`);
  }
}
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

async function newPlayer(browser, name, lang = "en") {
  const ctx = await browser.newContext({ ...devices["iPhone 14"], deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript((l) => localStorage.setItem("we-lang", l), lang);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/");
  await page.fill("#name", name);
  await page.click("button[type=submit]");
  await page.waitForURL("**/games");
  return { ctx, page, errors };
}

async function popUntilEnd(page) {
  const end = Date.now() + 40000;
  while (Date.now() < end && !(await page.$("[data-testid=final-score], [data-testid=winner]"))) {
    const bubbles = await page.$$("[data-kind=normal]:not([disabled]), [data-kind=golden]:not([disabled])");
    for (const b of bubbles.slice(0, 3)) {
      const box = await b.boundingBox().catch(() => null);
      if (box) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2).catch(() => {});
    }
    await page.waitForTimeout(110);
  }
}

const api = async (path, body) => {
  const r = await fetch(BASE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};

const browser = await chromium.launch();
const p1 = await newPlayer(browser, "Winner Wanda");
let code = "";

await step("Intro shows the Level 3 voucher promise and level rules", async () => {
  const { page } = p1;
  await page.goto(`${BASE}/play/bubble`);
  const banner = await page.textContent("[data-testid=reward-banner]");
  assert.ok(banner.includes("Reach Level 3 and win a €5 car wash discount voucher!"), banner);
  assert.ok(banner.includes("Level 2 from 150 points") && banner.includes("Level 3 from 350 points"), banner);
  await shot(page, "1-intro-banner");
  for (const g of ["snake", "interior", "memory_match", "sudoku"]) {
    await page.goto(`${BASE}/play/${g}`);
    assert.ok((await page.textContent("[data-testid=reward-banner]")).includes("Reach Level 3"), g);
  }
});

await step("Bubble Pop: level HUD, LEVEL UP overlays, winner screen with code", async () => {
  const { page } = p1;
  await page.goto(`${BASE}/play/bubble`);
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForSelector("[data-testid=bubble-area]", { timeout: 10000 });
  assert.equal(await page.textContent("[data-testid=level-number]"), "1");
  await shot(page, "2-playing-level1");
  let sawLevel2 = false;
  let sawOverlay = false;
  const end = Date.now() + 40000;
  while (Date.now() < end && !(await page.$("[data-testid=final-score], [data-testid=winner]"))) {
    const bubbles = await page.$$("[data-kind=normal]:not([disabled]), [data-kind=golden]:not([disabled])");
    for (const b of bubbles.slice(0, 3)) {
      const box = await b.boundingBox().catch(() => null);
      if (box) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2).catch(() => {});
    }
    const lvl = await page.$("[data-testid=level-hud]");
    if (lvl && (await lvl.getAttribute("data-level")) !== "1") sawLevel2 = true;
    if (!sawOverlay && (await page.$("[data-testid=level-up]"))) {
      sawOverlay = true;
      await shot(page, "3-level-up");
    }
    await page.waitForTimeout(110);
  }
  assert.ok(sawLevel2, "level should rise");
  assert.ok(sawOverlay, "level-up overlay should show");
  await page.waitForSelector("[data-testid=winner]", { timeout: 15000 });
  const text = await page.textContent("[data-testid=winner]");
  assert.ok(text.includes("Congratulations!"));
  assert.ok(text.includes("You won €5 OFF your next car wash!"));
  assert.ok(text.includes("Show this screen and your reward code at the counter"));
  code = (await page.textContent("[data-testid=reward-code]")).trim();
  assert.match(code, /^WE-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  await page.waitForTimeout(1200);
  await shot(page, "4-winner");
  await page.click("[data-testid=winner-continue]");
  await page.waitForSelector("[data-testid=saved]");
  assert.ok(await page.$("[data-testid=show-voucher]"));
  await shot(page, "5-result-after-win");
});

await step("Voucher stays available: home banner and My vouchers page", async () => {
  const { page } = p1;
  await page.goto(`${BASE}/games`);
  await page.waitForSelector("[data-testid=voucher-banner]", { timeout: 8000 });
  assert.ok((await page.textContent("[data-testid=voucher-banner]")).includes(code));
  await shot(page, "6-games-banner");
  await page.click("[data-testid=voucher-banner]");
  await page.waitForSelector("[data-testid=voucher-ticket]");
  assert.ok((await page.textContent("main")).includes(code));
  await shot(page, "7-my-voucher");
});

await step("Second Level 3 run in 30 days: no second voucher", async () => {
  const { page } = p1;
  await page.goto(`${BASE}/play/bubble`);
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForSelector("[data-testid=bubble-area]", { timeout: 10000 });
  await popUntilEnd(page);
  await page.waitForSelector("[data-testid=saved]", { timeout: 15000 });
  assert.equal(await page.$("[data-testid=winner]"), null);
  const score = Number(await page.textContent("[data-testid=final-score]"));
  if (score >= 350) await page.waitForSelector("[data-testid=reward-already]");
});

await step("Below Level 3: no voucher, result says how many points were missing", async () => {
  const p = (await api("/api/players", { displayName: "Low Larry" })).body;
  const s = (await api("/api/sessions", { playerId: p.playerId, token: p.token, gameId: "snake" })).body;
  const r = await api("/api/scores", { playerId: p.playerId, token: p.token, sessionId: s.sessionId, score: 0, durationSeconds: 0 });
  assert.equal(r.status, 201);
  assert.equal(r.body.reward, null);
  // a forged high score is rejected before any voucher is considered
  const s2 = (await api("/api/sessions", { playerId: p.playerId, token: p.token, gameId: "snake" })).body;
  const cheat = await api("/api/scores", { playerId: p.playerId, token: p.token, sessionId: s2.sessionId, score: 500, durationSeconds: 2 });
  assert.equal(cheat.body.error, "implausible_score");
  const mine = await api("/api/rewards", { playerId: p.playerId, token: p.token });
  assert.deepEqual(mine.body.rewards, []);
  const steal = await api("/api/rewards", { playerId: p.playerId, token: "x".repeat(43) });
  assert.equal(steal.status, 401);
});

await step("Staff: wrong PIN refused, code checked, redeemed once only", async () => {
  const ctx = await browser.newContext({ ...devices["iPad Mini"], deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(() => localStorage.setItem("we-lang", "en"));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/staff`);
  await page.fill("#pin", "0000");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForSelector('[role=alert]:has-text("Wrong PIN")');
  await page.fill("#pin", PIN);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForSelector("#code");
  await page.fill("#code", code.toLowerCase().replace(/-/g, " "));
  await page.getByRole("button", { name: "Check code" }).click();
  await page.waitForSelector("[data-testid=staff-result][data-tone=ok]");
  assert.ok((await page.textContent("[data-testid=staff-result]")).includes("Winner Wanda"));
  await shot(page, "8-staff-valid");
  await page.click("[data-testid=staff-redeem]");
  await page.click("[data-testid=staff-confirm]");
  await page.waitForSelector("[data-testid=staff-result][data-tone=done]");
  await shot(page, "9-staff-redeemed");
  await page.getByRole("button", { name: "Next code" }).click();
  await page.fill("#code", code);
  await page.getByRole("button", { name: "Check code" }).click();
  await page.waitForSelector("[data-testid=staff-result][data-tone=bad]");
  assert.ok((await page.textContent("[data-testid=staff-result]")).includes("ALREADY REDEEMED"));
  await shot(page, "10-staff-already");
  // API level: a second redeem never succeeds
  const again = await api("/api/staff/rewards", { pin: PIN, action: "redeem", code });
  assert.equal(again.body.status, "already_redeemed");
  const noPin = await api("/api/staff/rewards", { pin: "1111", action: "redeem", code });
  assert.equal(noPin.status, 401);
  await ctx.close();
});

await step("Player sees the voucher as redeemed", async () => {
  const { page } = p1;
  await page.goto(`${BASE}/voucher`);
  await page.waitForSelector("[data-testid=voucher-ticket]");
  assert.ok((await page.textContent("main")).includes("Redeemed on"));
  await page.goto(`${BASE}/games`);
  await page.waitForTimeout(1500);
  assert.equal(await page.$("[data-testid=voucher-banner]"), null);
});

await step("German texts on intro and winner screen", async () => {
  const de = await newPlayer(browser, "Gewinner Gustav", "de");
  const { page } = de;
  await page.goto(`${BASE}/play/bubble`);
  assert.ok((await page.textContent("[data-testid=reward-banner]")).includes("Erreiche Level 3 und gewinne einen 5 € Rabattgutschein"));
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForSelector("[data-testid=bubble-area]", { timeout: 10000 });
  await popUntilEnd(page);
  await page.waitForSelector("[data-testid=winner]", { timeout: 15000 });
  const text = await page.textContent("[data-testid=winner]");
  assert.ok(text.includes("Herzlichen Glückwunsch!") && text.includes("5 € RABATT"), text);
  await page.waitForTimeout(1200);
  await shot(page, "11-winner-de");
  assert.deepEqual(de.errors, []);
});

await step("Snake shows the level HUD (iPhone)", async () => {
  const { page } = p1;
  await page.goto(`${BASE}/play/snake`);
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForSelector("[data-testid=snake-canvas]", { timeout: 10000 });
  await page.waitForSelector("[data-testid=level-hud][data-level='1']");
  await shot(page, "12-snake-hud");
});

await step("No uncaught page errors", async () => {
  assert.deepEqual(p1.errors, []);
});

await browser.close();
console.log("\n" + results.map((r) => r.join("  ")).join("\n"));
process.exit(results.some((r) => r[0] === "FAIL") ? 1 : 0);
