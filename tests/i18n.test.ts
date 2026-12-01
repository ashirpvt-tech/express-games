import { test } from "node:test";
import assert from "node:assert/strict";
import { de } from "../src/i18n/de";
import { en } from "../src/i18n/en";
import { GAME_IDS } from "../src/lib/games";
import { fill } from "../src/i18n/index";

type Tree = { [k: string]: string | Tree };

function flatten(obj: Tree, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}

const flatDe = flatten(de as unknown as Tree);
const flatEn = flatten(en as unknown as Tree);
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");

test("German and English dictionaries have exactly the same keys", () => {
  assert.deepEqual(Object.keys(flatDe).sort(), Object.keys(flatEn).sort());
});

test("no translation is empty and placeholders match", () => {
  for (const [k, v] of Object.entries(flatEn)) {
    assert.ok(v.trim(), `en ${k} is empty`);
    assert.ok(flatDe[k].trim(), `de ${k} is empty`);
    assert.equal(placeholders(flatDe[k]), placeholders(v), `placeholders differ for ${k}`);
  }
});

test("every game has a German name and instructions", () => {
  for (const id of GAME_IDS) {
    assert.ok(de.games[id].name && de.games[id].howTo && de.games[id].short, id);
  }
  assert.equal(de.games.memory_match.name, "WaschEngel Memory");
  assert.equal(de.games.sudoku.name, "WaschEngel Sudoku");
  assert.equal(de.games.snake.name, "WaschEngel Snake");
  assert.equal(de.games.bubble.name, "Seifenblasen-Challenge");
  assert.equal("interior" in de.games, false, "Interior Cleaning was removed");
});

test("error codes and breakdown keys are translated in both languages", () => {
  assert.deepEqual(Object.keys(de.errors).sort(), Object.keys(en.errors).sort());
  for (const key of ["pairs", "timeBonus", "moveBonus", "base", "hints", "mistakes"]) {
    assert.ok(de.result.breakdown[key] && en.result.breakdown[key], key);
  }
});

test("fill replaces placeholders", () => {
  assert.equal(fill(de.sudoku.cell, { r: 2, c: 7 }), "Zeile 2, Spalte 7");
  assert.equal(fill(de.play.comboText, { n: 4 }), "Kombo x4!");
  assert.equal(fill("{a} {missing}", { a: 1 }), "1 {missing}");
});
