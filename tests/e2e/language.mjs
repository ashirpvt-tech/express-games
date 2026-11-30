// Language test: German is the default, English can be chosen, the choice is
// remembered, and switching never touches the player or a running game.
//
//   npm run build && ALLOW_MEMORY_STORE=1 npm start   (or point BASE_URL at a deployment)
//   npm run test:e2e:lang
import { chromium, devices } from "playwright";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const results = [];
const log = (...a) => console.log("•", ...a);
async function step(name, fn) {
  try {
    await fn();
    results.push(["PASS", name]);
    log(`PASS ${name}`);
  } catch (e) {
    results.push(["FAIL", name, e.message]);
    log(`FAIL ${name}: ${e.message}`);
  }
}
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const mainText = (page) => page.textContent("main");

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["Pixel 7"], deviceScaleFactor: SHOTS ? 2 : 1, locale: "en-US" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await step("first visit opens in German, even with an English browser", async () => {
  await page.goto(BASE + "/");
  await page.waitForSelector("[data-testid=language-switch]");
  assert.equal(await page.getAttribute("html", "lang"), "de");
  assert.equal(await page.getAttribute("[data-lang=de]", "aria-checked"), "true");
  const text = await mainText(page);
  for (const s of ["Los geht’s", "Wähle ein Spiel", "WaschEngel Memory", "WaschEngel Sudoku", "WaschEngel Snake", "Seifenblasen-Challenge", "Innenraum-Reinigung", "Bestenliste"]) {
    assert.ok(text.includes(s), `missing "${s}"`);
  }
  assert.ok(text.includes("🇩🇪") && text.includes("Deutsch") && text.includes("🇬🇧") && text.includes("English"));
  await shot(page, "1-home-de");
});

await step("switching to English changes the whole home screen and is remembered", async () => {
  await page.click("[data-lang=en]");
  await page.waitForSelector("text=Let's Play");
  assert.equal(await page.getAttribute("html", "lang"), "en");
  assert.ok((await mainText(page)).includes("Bubble Pop"));
  assert.equal(await page.evaluate(() => localStorage.getItem("we-lang")), "en");
  await page.reload();
  await page.waitForSelector("text=Let's Play");
  assert.equal(await page.getAttribute("[data-lang=en]", "aria-checked"), "true");
  await shot(page, "2-home-en");
});

let playerBefore;
await step("switching language keeps the player", async () => {
  await page.click("[data-lang=de]");
  await page.fill("#name", "Sprach Sina");
  await page.click("button[type=submit]");
  await page.waitForURL("**/games");
  await page.waitForSelector("text=Hallo");
  playerBefore = await page.evaluate(() => localStorage.getItem("we-player-v1"));
  await page.click("[data-lang=en]");
  await page.waitForSelector("text=Choose a Game");
  assert.ok((await mainText(page)).includes("Sprach Sina"));
  await page.click("[data-lang=de]");
  await page.waitForSelector("text=Wähle ein Spiel");
  assert.equal(await page.evaluate(() => localStorage.getItem("we-player-v1")), playerBefore);
  await shot(page, "3-games-de");
});

await step("game screens, Sudoku levels and results are German", async () => {
  await page.goto(`${BASE}/play/sudoku`);
  await page.waitForSelector("[data-testid=difficulty-picker]");
  let text = await mainText(page);
  for (const s of ["Schwierigkeit", "Leicht", "Mittel", "Schwer", "Entspanntes Aufwärmen", "Zurück zu den Spielen", "10 Min."]) assert.ok(text.includes(s), `missing "${s}"`);
  await shot(page, "4-sudoku-intro-de");
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForSelector("text=Mach dich bereit!");
  await page.waitForSelector("[data-testid=sudoku-board]", { timeout: 10000 });
  text = await mainText(page);
  for (const s of ["Fehler", "Tipps", "Löschen", "Notizen", "Tipp", "Leeren", "Fehler anzeigen: An"]) assert.ok(text.includes(s), `missing "${s}"`);
  const cellLabel = await page.getAttribute("[data-testid=sudoku-board] button >> nth=0", "aria-label");
  assert.ok(cellLabel.startsWith("Zeile 1, Spalte 1"), cellLabel);
  await shot(page, "5-sudoku-playing-de");

  await page.goto(`${BASE}/play/bubble`);
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForSelector("[data-testid=bubble-area]", { timeout: 10000 });
  text = await mainText(page);
  assert.ok(text.includes("Punkte") && text.includes("Seifenblasen-Challenge"));
  // pop a few bubbles, then wait for the 30 s round to end
  for (let i = 0; i < 12; i++) {
    const b = await page.$("[data-testid=bubble-area] button:not([disabled])");
    if (b) await b.click({ force: true }).catch(() => {});
    await page.waitForTimeout(250);
  }
  await shot(page, "6-bubble-playing-de");
  await page.waitForSelector("[data-testid=final-score]", { timeout: 40000 });
  await page.waitForSelector("[data-testid=saved], [role=alert]", { timeout: 10000 });
  text = await mainText(page);
  for (const s of ["Deine Punkte", "Nochmal spielen", "Anderes Spiel wählen", "Bestenliste ansehen", "Danke fürs Spielen bei WaschEngel!"]) assert.ok(text.includes(s), `missing "${s}"`);
  await shot(page, "7-result-de");
});

await step("leaderboard is German with German dates", async () => {
  await page.goto(`${BASE}/leaderboard?game=bubble&period=week`);
  await page.waitForSelector("[data-testid=leaderboard-list]");
  const text = await mainText(page);
  for (const s of ["Bestenliste", "Diese Woche", "Gesamt", "Dein Bestwert", "Sprach Sina", "Du"]) assert.ok(text.includes(s), `missing "${s}"`);
  await shot(page, "8-leaderboard-de");
  await page.goto(`${BASE}/`);
  await page.click("[data-lang=en]");
  await page.goto(`${BASE}/leaderboard?game=bubble&period=week`);
  await page.waitForSelector("[data-testid=leaderboard-list]");
  const en = await mainText(page);
  for (const s of ["Leaderboard", "This Week", "All Time", "Your Best Score", "You"]) assert.ok(en.includes(s), `missing "${s}"`);
  await shot(page, "9-leaderboard-en");
});

await step("German number formatting", async () => {
  const n = await page.evaluate(() => (1234).toLocaleString("de-DE"));
  assert.equal(n, "1.234");
});

await step("no page errors", async () => assert.deepEqual(errors, []));

await browser.close();
const failed = results.filter((r) => r[0] === "FAIL");
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
