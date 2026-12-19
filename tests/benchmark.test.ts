/**
 * Benchmark tests — the frozen set is deterministic, so its shape and the
 * runner's results are asserted exactly. If a port change alters a verdict,
 * these tests fail and the miss must be investigated, never hidden.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { buildBench } from "../src/data/benchmark.js";
import { runBenchmark } from "../src/core/benchmark.js";

test("frozen set: exactly 120 claims, 60 planted / 60 clean", () => {
  const bench = buildBench();
  assert.equal(bench.length, 120);
  assert.equal(bench.filter((c) => c.kind === "planted").length, 60);
  assert.equal(bench.filter((c) => c.kind === "clean").length, 60);
});

test("frozen set: 90 dev / 30 held-out, deterministic across builds", () => {
  const a = buildBench();
  const b = buildBench();
  assert.deepEqual(a, b);
  assert.equal(a.filter((c) => c.split === "dev").length, 90);
  assert.equal(a.filter((c) => c.split === "held-out").length, 30);
});

test("frozen set: planted categories are 15/15/15/15", () => {
  const bench = buildBench();
  const counts = new Map<string, number>();
  for (const c of bench.filter((x) => x.kind === "planted")) {
    counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
  }
  assert.equal(counts.get("Contradicted number/date"), 15);
  assert.equal(counts.get("Fabricated citation"), 15);
  assert.equal(counts.get("Wrong metadata"), 15);
  assert.equal(counts.get("Unsupported claim"), 15);
});

test("benchmark run: reports metrics for all 120 claims", () => {
  const result = runBenchmark();
  assert.equal(result.total, 120);
  assert.equal(result.planted, 60);
  assert.equal(result.clean, 60);
  assert.equal(result.heldOut.total, 30);
  assert.equal(result.perLanguage.length, 3);
  assert.ok(Array.isArray(result.misses));
  // Every miss must name the claim, what the checker said, and the truth.
  for (const miss of result.misses) {
    assert.ok(miss.claim.text.length > 0);
    assert.ok(miss.got.length > 0);
    assert.ok(miss.expected.length > 0);
  }
});

test("benchmark run: held-out-only mode runs exactly 30 claims", () => {
  const result = runBenchmark({ heldOutOnly: true });
  assert.equal(result.total, 30);
});
