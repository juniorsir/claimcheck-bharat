/**
 * Round 2 Hindi/Hinglish benchmark tests — the set is separate from the
 * frozen 120 (which must stay untouched), balanced per language, and
 * its published numbers are asserted exactly: if a checker change
 * alters a verdict, these tests fail and the README numbers must be
 * re-run and updated, never quietly kept.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { buildBench } from "../src/data/benchmark.js";
import { ROUND2_CLAIMS } from "../src/data/benchmarkRound2.js";
import { runRound2Benchmark } from "../src/core/benchmarkRound2.js";

test("round2 set: 60 claims, 30 Hindi / 30 Hinglish, 15 planted + 15 clean each", () => {
  assert.equal(ROUND2_CLAIMS.length, 60);
  for (const language of ["hi", "hinglish"] as const) {
    const rows = ROUND2_CLAIMS.filter((c) => c.language === language);
    assert.equal(rows.length, 30, language);
    assert.equal(rows.filter((c) => c.kind === "planted").length, 15, language);
    assert.equal(rows.filter((c) => c.kind === "clean").length, 15, language);
  }
  // Ids are unique and texts are not duplicated within the set.
  assert.equal(new Set(ROUND2_CLAIMS.map((c) => c.id)).size, 60);
  assert.equal(new Set(ROUND2_CLAIMS.map((c) => c.text)).size, 60);
});

test("round2 set: planted categories cover amount/year/city/eligibility/invented fakes", () => {
  const categories = new Set(
    ROUND2_CLAIMS.filter((c) => c.kind === "planted").map((c) => c.category),
  );
  for (const required of [
    "Wrong amount",
    "Wrong year",
    "Wrong city",
    "Wrong eligibility",
    "Wrong numeric detail",
    "Invented scheme",
    "Invented journal",
    "Invented DOI",
    "Malformed DOI",
    "Future-dated citation",
    "Placeholder citation domain",
  ] as const) {
    assert.ok(categories.has(required), `category present: ${required}`);
  }
  // Every required category appears in at least one language's planted set,
  // and wrong amount/year appear in both.
  for (const language of ["hi", "hinglish"] as const) {
    const cats = new Set(
      ROUND2_CLAIMS.filter((c) => c.language === language && c.kind === "planted").map(
        (c) => c.category,
      ),
    );
    assert.ok(cats.has("Wrong amount"), language);
    assert.ok(cats.has("Wrong year"), language);
    assert.ok(cats.has("Wrong city"), language);
    assert.ok(cats.has("Wrong eligibility"), language);
    assert.ok(cats.has("Invented scheme"), language);
  }
});

test("round2 set: separate from the frozen 120 — no shared claim text", () => {
  const frozen = new Set(buildBench().map((c) => c.text));
  assert.equal(frozen.size, 120);
  for (const claim of ROUND2_CLAIMS) {
    assert.ok(!frozen.has(claim.text), `${claim.id} must not duplicate a frozen claim`);
  }
});

test("round2 run: published numbers — 57/60, 27/30 caught, 0 false alarms, 30/30 clean Supported", () => {
  const result = runRound2Benchmark();
  assert.equal(result.total, 60);
  assert.equal(result.planted, 30);
  assert.equal(result.clean, 30);
  assert.equal(result.correct, 57);
  assert.equal(result.exactCorrect, 57);
  assert.equal(result.caught, 27);
  assert.equal(result.falseAlarms, 0);
  assert.equal(result.cleanSupported, 30);
});

test("round2 run: per-language precision/recall/F1 as published in the README", () => {
  const result = runRound2Benchmark();
  const hindi = result.perLanguage.find((m) => m.language === "Hindi");
  const hinglish = result.perLanguage.find((m) => m.language === "Hinglish");
  assert.ok(hindi && hinglish);
  assert.equal(hindi.caught, 13);
  assert.equal(hindi.precision, 1);
  assert.ok(Math.abs((hindi.recall ?? 0) - 13 / 15) < 1e-9);
  assert.ok(Math.abs((hindi.f1 ?? 0) - 0.9285714285714286) < 1e-9);
  assert.equal(hinglish.caught, 14);
  assert.equal(hinglish.precision, 1);
  assert.ok(Math.abs((hinglish.recall ?? 0) - 14 / 15) < 1e-9);
  assert.ok(Math.abs((hinglish.f1 ?? 0) - 0.9655172413793104) < 1e-9);
});

test("round2 run: misses are exactly the 3 hard invented scheme/journal claims", () => {
  const result = runRound2Benchmark();
  assert.deepEqual(
    result.misses.map((m) => m.claim.id).sort(),
    ["hg-p14", "hi-p14", "hi-p15"],
  );
  for (const miss of result.misses) {
    assert.ok(miss.claim.text.length > 0);
    assert.ok(miss.got.length > 0);
    assert.ok(miss.expected.length > 0);
  }
  // The invented schemes are honestly unverified, never guessed at;
  // the novel invented journal slips through on the true fact alone.
  const byId = new Map(result.misses.map((m) => [m.claim.id, m.got]));
  assert.equal(byId.get("hi-p14"), "Could not verify");
  assert.equal(byId.get("hg-p14"), "Could not verify");
  assert.equal(byId.get("hi-p15"), "Supported");
});
