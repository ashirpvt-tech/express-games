// End-to-end smoke test: plays all three games on phone-sized screens,
// checks score submission, leaderboard updates, anti-cheat and error handling.
//
//   npm run build && ALLOW_MEMORY_STORE=1 npm start   (or point BASE_URL at a deployment)
//   npm i --no-save playwright && npx playwright install chromium
//   npm run test:e2e
import { chromium, devices } from "playwright";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const log = (...a) => console.log("•", ...a);
const results = [];
async function step(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push(["PASS", name]);
    log(`PASS ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (e) {
    results.push(["FAIL", name, e.message]);
    log(`FAIL ${name}: ${e.message}`);
  }
}

async function newPlayer(browser, device, name) {
  const ctx = await browser.newContext({ ...devices[device], deviceScaleFactor: 1 });
  // These tests check the English texts; German (the default) is covered by language.mjs.
  await ctx.addInitScript(() => localStorage.setItem("we-lang", "en"));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/");
  await page.fill("#name", name);
  await page.click("button[type=submit]");
  await page.waitForURL("**/games");
  return { ctx, page, errors };
}

async function startGame(page, game) {
  await page.goto(`${BASE}/play/${game}`);
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForSelector(`[data-testid=${game === "bubble" ? "bubble-area" : game + "-canvas"}]`, { timeout: 10000 });
}

async function waitSaved(page, timeout = 15000) {
  // A Level 3 run first shows the €5 voucher winner screen, then the result.
  const first = await page.waitForSelector("[data-testid=saved], [data-testid=winner]", { timeout });
  if ((await first.getAttribute("data-testid")) === "winner") {
    assert.match(await page.textContent("[data-testid=reward-code]"), /^WE-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    await page.click("[data-testid=winner-continue]");
    await page.waitForSelector("[data-testid=saved]", { timeout: 5000 });
  }
  return Number(await page.textContent("[data-testid=final-score]"));
}

async function popBubbles(page, untilMs) {
  const end = Date.now() + untilMs;
  while (Date.now() < end && !(await page.$("[data-testid=final-score]"))) {
    const bubbles = await page.$$("[data-kind=normal]:not([disabled]), [data-kind=golden]:not([disabled])");
    for (const b of bubbles.slice(0, 3)) {
      const box = await b.boundingBox().catch(() => null);
      if (box) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2).catch(() => {});
    }
    await page.waitForTimeout(120);
  }
}

async function leaderboardFor(page, game, period = "all") {
  await page.goto(`${BASE}/leaderboard?game=${game}&period=${period}`);
  await page.waitForSelector('[data-testid=leaderboard-list], :text("No scores yet")', { timeout: 10000 });
  return page.$$eval("[data-testid=leaderboard-list] li", (lis) => lis.map((li) => li.innerText.replace(/\s+/g, " ").trim()));
}

const browser = await chromium.launch();

// ---------------------------------------------------------------- Android
const android = await newPlayer(browser, "Pixel 7", "Android Anna");
await step("name is remembered across reloads (Android)", async () => {
  await android.page.reload();
  await android.page.waitForTimeout(500);
  assert.ok(android.page.url().endsWith("/games"));
  assert.ok((await android.page.textContent("main")).includes("Android Anna"));
});

await step("Sound toggle switches off/on and is remembered", async () => {
  const { page } = android;
  const toggle = page.getByTestId("sound-toggle");
  assert.equal(await toggle.getAttribute("aria-pressed"), "true");
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-pressed"), "false");
  await page.reload();
  await page.waitForTimeout(400);
  assert.equal(await page.getByTestId("sound-toggle").getAttribute("aria-pressed"), "false");
  await page.getByTestId("sound-toggle").click();
  assert.equal(await page.getByTestId("sound-toggle").getAttribute("aria-pressed"), "true");
});

let bubbleScore1 = 0;
await step("Bubble Pop: tap bubbles, score saved (Android touch)", async () => {
  await startGame(android.page, "bubble");
  await popBubbles(android.page, 40000);
  bubbleScore1 = await waitSaved(android.page);
  assert.ok(bubbleScore1 > 0, `expected points from tapping, got ${bubbleScore1}`);
  if (SHOTS) await android.page.screenshot({ path: `${SHOTS}/result-bubble.png` });
});

let bubbleScore2 = 0;
await step("Bubble Pop: restart + network error on submit shows retry", async () => {
  await android.page.route("**/api/scores", (r) => r.abort());
  await android.page.getByRole("button", { name: "Play Again" }).click();
  await android.page.waitForSelector("[data-testid=bubble-area]", { timeout: 10000 });
  // no taps: time runs out, the submit fails and a retry is offered
  await android.page.waitForSelector('main [role=alert]:has-text("couldn\'t save")', { timeout: 40000 });
  await android.page.unroute("**/api/scores");
  await android.page.getByRole("button", { name: "Try again" }).click();
  bubbleScore2 = await waitSaved(android.page);
  assert.equal(bubbleScore2, 0);
  assert.equal(await android.page.$("[data-testid=new-best]"), null, "a 0 score must not be a new best");
});

await step("Leaderboard keeps the best attempt, not the latest", async () => {
  const rows = await leaderboardFor(android.page, "bubble");
  const mine = rows.find((r) => r.includes("Android Anna"));
  assert.ok(mine, `player missing in ${JSON.stringify(rows)}`);
  assert.ok(mine.includes(String(bubbleScore1)), `expected best ${bubbleScore1} in "${mine}"`);
  const best = await android.page.textContent("[data-testid=my-best]");
  assert.ok(best.includes(String(bubbleScore1)));
  if (SHOTS) await android.page.screenshot({ path: `${SHOTS}/leaderboard.png` });
});

// ---------------------------------------------------------------- iPhone
const iphone = await newPlayer(browser, "iPhone 14", "iPhone Ida");
await step("Interior Clean: swipe cleans every area, completion bonus (iPhone)", async () => {
  const { page } = iphone;
  await startGame(page, "interior");
  await page.waitForTimeout(300);
  let box = await page.locator("[data-testid=interior-canvas]").boundingBox();
  // scrub a bit, then restart: the new round starts from 0
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.55, { steps: 8 });
  await page.mouse.up();
  assert.ok(Number(await page.textContent("[data-testid=live-score]")) > 0, "scrubbing should score");
  await page.getByRole("button", { name: "Restart" }).click();
  await page.waitForSelector("[data-testid=countdown]", { timeout: 10000 });
  await page.waitForSelector("[data-testid=interior-canvas]", { timeout: 10000 });
  assert.equal(Number(await page.textContent("[data-testid=live-score]")), 0);
  await page.waitForTimeout(300);
  box = await page.locator("[data-testid=interior-canvas]").boundingBox();
  for (let pass = 0; pass < 2 && !(await page.$("[data-testid=final-score]")); pass++) {
    for (let y = 0.1; y <= 0.97; y += 0.03) {
      await page.mouse.move(box.x + box.width * 0.02, box.y + box.height * y);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.98, box.y + box.height * y, { steps: 12 });
      await page.mouse.up();
      if (await page.$("[data-testid=final-score]")) break;
    }
  }
  const score = await waitSaved(page);
  assert.ok(score >= 1050, `expected completion bonus, got ${score}`);
  await page.waitForSelector("[data-testid=new-best]", { timeout: 3000 });
  assert.ok((await page.textContent("[data-testid=rank]")).includes("#"));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/result-interior.png` });
});

await step("Snake: D-pad + swipe controls, game ends and saves (iPhone)", async () => {
  const { page } = iphone;
  await startGame(page, "snake");
  const canvas = await page.locator("[data-testid=snake-canvas]").boundingBox();
  for (const dir of ["Up", "Right", "Down", "Left"]) {
    await page.getByRole("button", { name: dir, exact: true }).click();
    await page.waitForTimeout(400);
  }
  // swipe on the board
  await page.mouse.move(canvas.x + 100, canvas.y + 100);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 200, canvas.y + 100, { steps: 5 });
  await page.mouse.up();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/snake-moving.png` });
  const score = await waitSavedLong(page);
  assert.ok(score % 10 === 0);
});

async function waitSavedLong(page) {
  return waitSaved(page, 75000);
}

// ---------------------------------------------------------------- API security
await step("API rejects cheating, replay, bad tokens and bad names", async () => {
  const api = async (path, body) => {
    const r = await fetch(BASE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  const bad = await api("/api/players", { displayName: "<b>x</b>" });
  assert.equal(bad.body.error, "name_invalid_chars");
  const p = (await api("/api/players", { displayName: "Cheater" })).body;
  const s = (await api("/api/sessions", { playerId: p.playerId, token: p.token, gameId: "bubble" })).body;
  const cheat = await api("/api/scores", { playerId: p.playerId, token: p.token, sessionId: s.sessionId, score: 1500, durationSeconds: 1 });
  assert.equal(cheat.body.error, "implausible_score");
  const liar = await api("/api/scores", { playerId: p.playerId, token: p.token, sessionId: s.sessionId, score: 100, durationSeconds: 30 });
  assert.equal(liar.body.error, "invalid_duration");
  const other = (await api("/api/players", { displayName: "Victim" })).body;
  const steal = await api("/api/sessions", { playerId: other.playerId, token: p.token, gameId: "snake" });
  assert.equal(steal.status, 401);
  const ok = await api("/api/scores", { playerId: p.playerId, token: p.token, sessionId: s.sessionId, score: 0, durationSeconds: 0 });
  assert.equal(ok.status, 201);
  const replay = await api("/api/scores", { playerId: p.playerId, token: p.token, sessionId: s.sessionId, score: 0, durationSeconds: 0 });
  assert.equal(replay.body.error, "session_used");
  const cross = await fetch(BASE + "/api/players", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://evil.example" }, body: JSON.stringify({ displayName: "Evil" }) });
  assert.equal(cross.status, 400);
});

await step("Leaderboards are independent per game", async () => {
  const snakeRows = await leaderboardFor(iphone.page, "snake");
  const interiorRows = await leaderboardFor(iphone.page, "interior", "week");
  assert.ok(interiorRows.some((r) => r.includes("iPhone Ida")));
  assert.ok(!interiorRows.some((r) => r.includes("Android Anna")));
  assert.ok(!snakeRows.some((r) => r.includes("Android Anna")));
});

await step("No uncaught page errors", async () => {
  assert.deepEqual([...android.errors, ...iphone.errors], []);
});

await browser.close();
console.log("\n" + results.map((r) => r.join("  ")).join("\n"));
process.exit(results.some((r) => r[0] === "FAIL") ? 1 : 0);
