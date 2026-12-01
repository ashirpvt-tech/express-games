// End-to-end test for Memory Match, Sudoku and the new home screen order.
// Plays both games on phone-sized screens with touch, checks server-side
// scoring, anti-cheat, sound toggle and the five leaderboards.
//
//   npm run build && ALLOW_MEMORY_STORE=1 npm start
//   npm run test:e2e:new        (SHOTS_DIR=… to save screenshots)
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
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

// Count synthesized sounds: every effect creates oscillators.
const SOUND_PROBE = () => {
  window.__osc = 0;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const orig = AC.prototype.createOscillator;
  AC.prototype.createOscillator = function () {
    window.__osc++;
    return orig.call(this);
  };
};

async function newPlayer(browser, device, name, scale = 1) {
  const ctx = await browser.newContext({ ...devices[device], deviceScaleFactor: scale });
  await ctx.addInitScript(SOUND_PROBE);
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

/** Start a game and return the session the server issued (with its setup). */
async function startGame(page, game, difficulty) {
  await page.goto(`${BASE}/play/${game}`);
  if (difficulty) await page.click(`[data-difficulty=${difficulty}]`);
  const resp = page.waitForResponse((r) => r.url().endsWith("/api/sessions") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Start" }).click();
  const session = await (await resp).json();
  await page.waitForSelector(game === "sudoku" ? "[data-testid=sudoku-board]" : "[data-testid=memory-board]", { timeout: 10000 });
  await page.waitForTimeout(300);
  return session;
}

async function tap(page, selector) {
  const box = await page.locator(selector).boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

const winners = [];
async function waitSaved(page, timeout = 15000) {
  // A Level 3 run first shows the €5 voucher winner screen, then the result.
  const first = await page.waitForSelector("[data-testid=saved], [data-testid=winner]", { timeout });
  if ((await first.getAttribute("data-testid")) === "winner") {
    const code = await page.textContent("[data-testid=reward-code]");
    assert.match(code, /^WE-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    winners.push(code);
    await page.click("[data-testid=winner-continue]");
    await page.waitForSelector("[data-testid=saved]", { timeout: 5000 });
  }
  return Number(await page.textContent("[data-testid=final-score]"));
}

const openCards = (page) => page.$$eval("[data-card][data-open='1'][data-matched='0']", (els) => els.map((e) => Number(e.dataset.card)));

function pairsOf(layout) {
  const out = [];
  for (let item = 0; item < 8; item++) out.push(layout.map((v, i) => (v === item ? i : -1)).filter((i) => i >= 0));
  return out;
}

function solveSudoku(grid) {
  const g = grid.slice();
  const ok = (i, v) => {
    const r = Math.floor(i / 9), c = i % 9;
    for (let k = 0; k < 9; k++) {
      if (g[r * 9 + k] === v || g[k * 9 + c] === v) return false;
      const br = Math.floor(r / 3) * 3 + Math.floor(k / 3), bc = Math.floor(c / 3) * 3 + (k % 3);
      if (g[br * 9 + bc] === v) return false;
    }
    return true;
  };
  const go = () => {
    const i = g.indexOf(0);
    if (i < 0) return true;
    for (let v = 1; v <= 9; v++) {
      if (!ok(i, v)) continue;
      g[i] = v;
      if (go()) return true;
      g[i] = 0;
    }
    return false;
  };
  go();
  return g;
}

async function api(page, path, body) {
  return page.evaluate(
    async ([path, body]) => {
      const p = JSON.parse(localStorage.getItem("we-player-v1"));
      const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ playerId: p.playerId, token: p.token, ...body }) });
      return { status: res.status, body: await res.json() };
    },
    [path, body],
  );
}

const browser = await chromium.launch();

// ---------------------------------------------------------------- home screen
const android = await newPlayer(browser, "Pixel 7", "Memory Mia", 2);

await step("Home + game menu: Memory Match first (featured), Sudoku second, both NEW", async () => {
  const { page } = android;
  const expected = ["memory_match", "sudoku", "snake", "bubble", "interior"];
  assert.deepEqual(await page.$$eval("main [data-game]", (els) => els.map((e) => e.dataset.game)), expected);
  const badges = await page.$$eval("main [data-game]", (els) => els.map((e) => !!e.querySelector("[data-testid=new-badge]")));
  assert.deepEqual(badges, [true, true, false, false, false]);
  const [first, second] = await page.$$eval("main [data-game]", (els) => els.slice(0, 2).map((e) => e.getBoundingClientRect().height));
  assert.ok(first > second * 1.5, `featured card should be bigger (${first} vs ${second})`);
  await shot(page, "1-game-menu");
  await page.goto(BASE + "/");
  assert.deepEqual(await page.$$eval("main [data-game]", (els) => els.map((e) => e.dataset.game)), expected);
  await shot(page, "0-home");
});

// ---------------------------------------------------------------- Memory Match
let memoryScore = 0;
await step("Memory Match: flip, failed match flips back, no double/3rd card, pairs, moves, completion, server score", async () => {
  const { page } = android;
  const s = await startGame(page, "memory_match");
  assert.equal(s.setup.kind, "memory");
  const layout = s.setup.layout;
  assert.equal(layout.length, 16);
  const pairs = pairsOf(layout);
  const osc0 = await page.evaluate(() => window.__osc);

  // same card twice: only one open
  await tap(page, `[data-card="${pairs[0][0]}"]`);
  await tap(page, `[data-card="${pairs[0][0]}"]`);
  assert.deepEqual(await openCards(page), [pairs[0][0]]);
  // failed match: shown, then both flip back
  await tap(page, `[data-card="${pairs[1][0]}"]`);
  assert.equal((await openCards(page)).length, 2);
  // a third card while the pair is checked is ignored
  await tap(page, `[data-card="${pairs[2][0]}"]`);
  assert.equal((await openCards(page)).length, 2);
  assert.equal(await page.textContent("[data-testid=memory-moves]"), "1");
  await page.waitForTimeout(1000);
  assert.deepEqual(await openCards(page), [], "mismatched cards flipped back");
  assert.ok((await page.evaluate(() => window.__osc)) > osc0, "flip/miss sounds played");

  // find all pairs
  for (let k = 0; k < 8; k++) {
    await tap(page, `[data-card="${pairs[k][0]}"]`);
    await tap(page, `[data-card="${pairs[k][1]}"]`);
    if (k === 3) {
      await page.waitForTimeout(400);
      assert.equal(await page.textContent("[data-testid=memory-pairs]"), "4/8");
      assert.equal(await page.textContent("[data-testid=live-score]"), "400");
      await shot(page, "2-memory-playing");
    }
    await page.waitForTimeout(380);
  }
  await page.waitForSelector("text=All pairs found!");
  await shot(page, "3-memory-celebration");
  memoryScore = await waitSaved(page);
  const lines = await page.$$eval("[data-testid=breakdown] dd", (d) => d.map((x) => Number(x.textContent.replace("+", ""))));
  assert.equal(lines[0], 800);
  assert.equal(lines[2], (24 - 9) * 10, "few-moves bonus for 9 moves");
  assert.ok(lines[1] > 300, "time bonus");
  assert.equal(memoryScore, lines.reduce((a, b) => a + b, 0));
  assert.ok((await page.textContent("main")).includes("All pairs found!"));
  await shot(page, "4-memory-result");
});

await step("Memory Match: shuffled each game, restart, timer ends with partial score", async () => {
  const { page } = android;
  const respP = page.waitForResponse((r) => r.url().endsWith("/api/sessions"));
  await page.getByRole("button", { name: "Play Again" }).click();
  const resp = await respP;
  const s1 = await resp.json();
  await page.waitForSelector("[data-testid=memory-board]");
  await page.waitForTimeout(2600);
  const p1 = pairsOf(s1.setup.layout);
  await tap(page, `[data-card="${p1[0][0]}"]`);
  await tap(page, `[data-card="${p1[0][1]}"]`);
  await page.waitForTimeout(500);
  // restart = new session, new shuffle, counters reset
  const resp2 = page.waitForResponse((r) => r.url().endsWith("/api/sessions"));
  await page.getByRole("button", { name: "Restart" }).click();
  const s2 = await (await resp2).json();
  assert.notDeepEqual(s2.setup.layout, s1.setup.layout, "new shuffle");
  await page.waitForSelector("[data-testid=memory-board]");
  await page.waitForTimeout(2600);
  assert.equal(await page.textContent("[data-testid=memory-moves]"), "0");
  const p2 = pairsOf(s2.setup.layout);
  for (const k of [0, 1]) {
    await tap(page, `[data-card="${p2[k][0]}"]`);
    await tap(page, `[data-card="${p2[k][1]}"]`);
    await page.waitForTimeout(400);
  }
  // let the 45 s clock run out
  const score = await (async () => {
    await page.waitForSelector("[data-testid=saved]", { timeout: 60000 });
    return Number(await page.textContent("[data-testid=final-score]"));
  })();
  assert.equal(score, 200, "two pairs, no completion bonus");
  assert.ok((await page.textContent("main")).includes("Great Job!"));
});

await step("Memory Match API: browser score is ignored, impossible taps rejected", async () => {
  const { page } = android;
  const s = await api(page, "/api/sessions", { gameId: "memory_match" });
  assert.equal(s.status, 201);
  const forged = await api(page, "/api/scores", { sessionId: s.body.sessionId, score: 1500, durationSeconds: 0, proof: { flips: [] } });
  assert.equal(forged.status, 201, JSON.stringify(forged.body));
  assert.equal(forged.body.saved.score, 0, "server recomputed the score from the taps");
  const s2 = await api(page, "/api/sessions", { gameId: "memory_match" });
  const bad = await api(page, "/api/scores", { sessionId: s2.body.sessionId, score: 100, durationSeconds: 0, proof: { flips: [3, 3] } });
  assert.equal(bad.status, 400, JSON.stringify(bad.body));
  assert.equal(bad.body.error, "implausible_score");
  // perfect taps right away: completion counts, but the time bonus uses the server clock
  const s3 = await api(page, "/api/sessions", { gameId: "memory_match" });
  const flips = pairsOf(s3.body.setup.layout).flat();
  await page.waitForTimeout(5200);
  const fast = await api(page, "/api/scores", { sessionId: s3.body.sessionId, score: 0, durationSeconds: 5, proof: { flips } });
  assert.equal(fast.status, 201, JSON.stringify(fast.body));
  assert.equal(fast.body.saved.score, 800 + 40 * 10 + 16 * 10);
  const again = await api(page, "/api/scores", { sessionId: s3.body.sessionId, score: 0, durationSeconds: 5, proof: { flips } });
  assert.equal(again.body.error, "session_used");
});

// ---------------------------------------------------------------- Sudoku
const iphone = await newPlayer(browser, "iPhone 14", "Sudoku Sam", 2);

await step("Sudoku: Easy default, Medium/Hard puzzles have fewer givens", async () => {
  const { page } = iphone;
  await page.goto(`${BASE}/play/sudoku`);
  assert.equal(await page.getAttribute("[data-difficulty=easy]", "aria-checked"), "true");
  await shot(page, "5-sudoku-intro");
  const counts = {};
  for (const d of ["hard", "medium"]) {
    const s = await startGame(page, "sudoku", d);
    assert.equal(s.setup.difficulty, d);
    counts[d] = (s.setup.puzzle.match(/0/g) ?? []).length;
    const givens = await page.$$eval("[data-given='1']", (e) => e.length);
    assert.equal(givens, 81 - counts[d]);
    assert.equal(await page.textContent("[data-testid=difficulty-pill]"), d === "hard" ? "Hard" : "Medium");
    if (d === "hard") await shot(page, "6-sudoku-hard");
  }
  assert.deepEqual(counts, { hard: 54, medium: 48 });
});

let sudokuScore = 0;
await step("Sudoku Easy: select, highlight, notes, erase, mistakes (errors on/off), hint, solve, server score", async () => {
  const { page } = iphone;
  const s = await startGame(page, "sudoku", "easy");
  const t0 = Date.now();
  const puzzle = [...s.setup.puzzle].map(Number);
  const sol = solveSudoku(puzzle);
  const empties = puzzle.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  const given = puzzle.findIndex((v) => v);
  const cell = (i) => `[data-cell="${i}"]`;
  const text = async (i) => (await page.textContent(cell(i))).trim();
  const osc0 = await page.evaluate(() => window.__osc);

  // given cell cannot be changed
  await tap(page, cell(given));
  assert.equal(await page.getAttribute(cell(given), "aria-selected"), "true");
  await tap(page, `[data-digit="${(puzzle[given] % 9) + 1}"]`);
  assert.equal(await text(given), String(puzzle[given]));

  // notes / pencil marks
  const a = empties[0];
  await tap(page, cell(a));
  await tap(page, "[data-testid=sudoku-notes]");
  await tap(page, '[data-digit="1"]');
  await tap(page, '[data-digit="5"]');
  assert.equal((await text(a)).replace(/\s/g, ""), "15");
  await tap(page, "[data-testid=sudoku-notes]");

  // wrong number with error checking on: counted + shown
  const wrong = (sol[a] % 9) + 1;
  await tap(page, `[data-digit="${wrong}"]`);
  assert.equal(await text(a), String(wrong));
  assert.equal(await page.textContent("[data-testid=sudoku-mistakes]"), "1");
  await page.waitForTimeout(250); // colour transition
  assert.equal(await page.$eval(cell(a), (e) => getComputedStyle(e).color), "rgb(220, 38, 38)");
  // erase
  await tap(page, "[data-testid=sudoku-erase]");
  assert.equal(await text(a), "");

  // errors off: wrong entry not counted; turning it on counts it once
  const wrong2 = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => d !== wrong && d !== sol[a]);
  await tap(page, "[data-testid=sudoku-errors]");
  await tap(page, `[data-digit="${wrong2}"]`);
  assert.equal(await page.textContent("[data-testid=sudoku-mistakes]"), "1");
  await tap(page, "[data-testid=sudoku-errors]");
  assert.equal(await page.textContent("[data-testid=sudoku-mistakes]"), "2");

  // correct number + matching-number highlight
  await tap(page, `[data-digit="${sol[a]}"]`);
  assert.equal(await text(a), String(sol[a]));
  await page.waitForTimeout(250);
  const sameVal = sol.findIndex((v, i) => i !== a && v === sol[a] && puzzle[i]);
  assert.equal(await page.$eval(cell(sameVal), (e) => getComputedStyle(e).backgroundColor), "rgb(255, 233, 138)");
  assert.equal(await page.$eval(cell(a), (e) => getComputedStyle(e).backgroundColor), "rgb(255, 213, 0)");
  const rowMate = a - (a % 9) + ((a % 9) + 1) % 9;
  if (rowMate !== sameVal) assert.notEqual(await page.$eval(cell(rowMate), (e) => getComputedStyle(e).backgroundColor), "rgb(255, 255, 255)");

  // hint fills the selected empty cell with the right number
  const b = empties[1];
  await tap(page, cell(b));
  await tap(page, "[data-testid=sudoku-hint]");
  assert.equal(await text(b), String(sol[b]));
  assert.equal(await page.textContent("[data-testid=sudoku-hints]"), "2");
  assert.ok((await page.evaluate(() => window.__osc)) > osc0, "sudoku sounds played");
  await shot(page, "7-sudoku-playing");

  // fill the rest except one, wait for the 30 s minimum, then finish
  const rest = empties.slice(2);
  for (const i of rest.slice(0, -1)) {
    await tap(page, cell(i));
    await tap(page, `[data-digit="${sol[i]}"]`);
  }
  assert.ok(!(await page.$("text=Puzzle solved!")), "not solved before the last cell");
  const wait = 31000 - (Date.now() - t0);
  if (wait > 0) await page.waitForTimeout(wait);
  const last = rest[rest.length - 1];
  await tap(page, cell(last));
  await tap(page, `[data-digit="${sol[last]}"]`);
  await page.waitForSelector("text=Solved!");
  await shot(page, "8-sudoku-solved");
  sudokuScore = await waitSaved(page);
  const lines = await page.$$eval("[data-testid=breakdown] dd", (d) => d.map((x) => Number(x.textContent.replace("+", ""))));
  assert.equal(lines[0], 400, "easy base");
  assert.equal(lines[2], -100, "one hint");
  assert.equal(lines[3], -50, "two mistakes");
  const secs = (Date.now() - t0) / 1000;
  assert.ok(lines[1] >= Math.floor(600 - secs - 8) - 5 && lines[1] <= 600 - 30, `time bonus ${lines[1]} after ${secs}s`);
  assert.equal(sudokuScore, lines.reduce((x, y) => x + y, 0));
  assert.ok((await page.textContent("main")).includes("Puzzle solved!"));
  await shot(page, "9-sudoku-result");
});

await step("Sudoku API: incomplete, wrong, too fast and wrong-difficulty grids earn nothing", async () => {
  const { page } = iphone;
  const s = await api(page, "/api/sessions", { gameId: "sudoku", variant: "hard" });
  assert.equal(s.status, 201);
  const puzzle = [...s.body.setup.puzzle].map(Number);
  const sol = solveSudoku(puzzle);
  const incomplete = await api(page, "/api/scores", { sessionId: s.body.sessionId, score: 2400, durationSeconds: 0, proof: { difficulty: "hard", grid: s.body.setup.puzzle, hints: 0, mistakes: 0 } });
  assert.equal(incomplete.status, 201);
  assert.equal(incomplete.body.saved.score, 0);

  const s2 = await api(page, "/api/sessions", { gameId: "sudoku", variant: "hard" });
  const sol2 = solveSudoku([...s2.body.setup.puzzle].map(Number)).join("");
  const tooFast = await api(page, "/api/scores", { sessionId: s2.body.sessionId, score: 0, durationSeconds: 0, proof: { difficulty: "hard", grid: sol2, hints: 0, mistakes: 0 } });
  assert.equal(tooFast.status, 400);
  assert.equal(tooFast.body.error, "implausible_score");

  const s3 = await api(page, "/api/sessions", { gameId: "sudoku", variant: "easy" });
  const lie = await api(page, "/api/scores", { sessionId: s3.body.sessionId, score: 0, durationSeconds: 0, proof: { difficulty: "hard", grid: sol.join(""), hints: 0, mistakes: 0 } });
  // claiming Hard re-creates a different (hard) puzzle for this session, so the grid is wrong
  assert.equal(lie.body.saved?.score ?? 0, 0, "claiming Hard for an Easy session earns nothing");

  const s4 = await api(page, "/api/sessions", { gameId: "sudoku", variant: "medium" });
  const other = await api(page, "/api/scores", { sessionId: s4.body.sessionId, score: 0, durationSeconds: 0, proof: { difficulty: "medium", grid: sol.join(""), hints: 0, mistakes: 0 } });
  assert.equal(other.body.saved?.score ?? 0, 0, "another puzzle's solution earns nothing");

  const bad = await api(page, "/api/sessions", { gameId: "sudoku", variant: "insane" });
  assert.equal(bad.status, 400);
});

// ---------------------------------------------------------------- sound + leaderboards
await step("Global sound toggle silences the new games", async () => {
  const { page } = android;
  await page.goto(`${BASE}/games`);
  await page.getByTestId("sound-toggle").click();
  assert.equal(await page.getAttribute("[data-testid=sound-toggle]", "aria-pressed"), "false");
  const s = await startGame(page, "memory_match");
  const before = await page.evaluate(() => window.__osc);
  const p = pairsOf(s.setup.layout);
  await tap(page, `[data-card="${p[0][0]}"]`);
  await tap(page, `[data-card="${p[1][0]}"]`);
  await page.waitForTimeout(1000);
  await tap(page, `[data-card="${p[0][0]}"]`);
  await tap(page, `[data-card="${p[0][1]}"]`);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__osc), before, "no sounds while muted");
  await page.goto(`${BASE}/games`);
  await page.getByTestId("sound-toggle").click();
  assert.equal(await page.getAttribute("[data-testid=sound-toggle]", "aria-pressed"), "true");
});

await step("Five leaderboards, new games first, scores on the right board", async () => {
  const { page } = iphone;
  await page.goto(`${BASE}/leaderboard`);
  await page.waitForSelector("[role=tab]");
  assert.deepEqual(await page.$$eval("[role=tab]", (t) => t.map((x) => x.dataset.tab)), ["memory_match", "sudoku", "snake", "bubble", "interior"]);
  assert.equal(await page.getAttribute("[data-tab=memory_match]", "aria-selected"), "true");
  const rows = async (game) => {
    await page.click(`[data-tab=${game}]`);
    await page.click("text=All Time");
    await page.waitForTimeout(600);
    return page.$$eval("[data-testid=leaderboard-list] li", (lis) => lis.map((li) => li.innerText.replace(/\s+/g, " ").trim()));
  };
  const mem = await rows("memory_match");
  // best of Mia's attempts (the API test above scored 1,360)
  assert.ok(mem.some((r) => r.includes("Memory Mia") && r.includes(Math.max(memoryScore, 1360).toLocaleString("en-GB"))), mem.join(" | "));
  const sud = await rows("sudoku");
  assert.ok(sud.some((r) => r.includes("Sudoku Sam") && r.includes(sudokuScore.toLocaleString("en-GB"))), sud.join(" | "));
  assert.ok(!sud.some((r) => r.includes("Memory Mia")));
  await shot(page, "10-leaderboard-sudoku");
  for (const g of ["snake", "bubble", "interior"]) {
    const list = await rows(g);
    assert.ok(!list.some((r) => r.includes("Memory Mia") || r.includes("Sudoku Sam")), g);
  }
});

await step("Small phone (iPhone SE): Sudoku board, tools and keypad fit without scrolling", async () => {
  const se = await newPlayer(browser, "iPhone SE", "Small Screen", 2);
  await startGame(se.page, "sudoku", "easy");
  const vh = se.page.viewportSize().height;
  const kb = await se.page.locator("[data-testid=sudoku-keypad]").boundingBox();
  const board = await se.page.locator("[data-testid=sudoku-board]").boundingBox();
  assert.ok(kb.y + kb.height <= vh, `keypad bottom ${kb.y + kb.height} <= ${vh}`);
  assert.ok(board.width >= 280, `board width ${board.width}`);
  await shot(se.page, "11-sudoku-iphone-se");
  await startGame(se.page, "memory_match");
  const mb = await se.page.locator("[data-testid=memory-board]").boundingBox();
  assert.ok(mb.y + mb.height <= vh && mb.width >= 280, `memory board ${JSON.stringify(mb)}`);
  await shot(se.page, "12-memory-iphone-se");
  assert.deepEqual(se.errors, []);
  await se.ctx.close();
});

await step("No uncaught page errors", async () => {
  assert.deepEqual([...android.errors, ...iphone.errors], []);
});

await browser.close();
console.log("\n" + results.map((r) => r.join("  ")).join("\n"));
const failed = results.filter((r) => r[0] === "FAIL").length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
