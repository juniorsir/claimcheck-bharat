/**
 * Checker tests — the rule order and confidences from the demo, asserted
 * against the three samples and the individual citation rules.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { checkClaim, trustScore } from "../src/core/checker.js";
import { splitClaims } from "../src/core/language.js";
import { buildFix } from "../src/core/fixer.js";
import { SAMPLES } from "../src/data/samples.js";

function verdictsFor(sampleId: string) {
  const sample = SAMPLES.find((s) => s.id === sampleId);
  assert.ok(sample, `sample ${sampleId} exists`);
  const claims = splitClaims(sample.text);
  return claims.map((c) => checkClaim(c));
}

test("Sample 1: 2 Supported, 3 Fabricated/Contradicted, trust 40%", () => {
  const verdicts = verdictsFor("scheme");
  assert.equal(verdicts.length, 5);
  assert.equal(verdicts.filter((v) => v.label === "Supported").length, 2);
  assert.equal(
    verdicts.filter((v) => v.label === "Fabricated citation" || v.label === "Contradicted").length,
    3,
  );
  assert.equal(trustScore(verdicts), 40);
  // Shishu ₹5 lakh is contradicted by the ₹50,000 fact.
  assert.equal(verdicts[0]?.label, "Contradicted");
  assert.equal(verdicts[0]?.confidence, 92);
  // The 10.9999 DOI is fabricated at 96%.
  assert.equal(verdicts[2]?.label, "Fabricated citation");
  assert.equal(verdicts[2]?.confidence, 96);
  // The .fake domain is fabricated at 95%.
  assert.equal(verdicts[4]?.label, "Fabricated citation");
  assert.equal(verdicts[4]?.confidence, 95);
});

test("Sample 2 (clean): all 5 Supported, trust 100%", () => {
  const verdicts = verdictsFor("clean");
  assert.equal(verdicts.length, 5);
  assert.ok(verdicts.every((v) => v.label === "Supported"));
  assert.equal(trustScore(verdicts), 100);
});

test("Sample 3 (Hindi/Hinglish): 2 Supported / 1 Contradicted / 1 Fabricated", () => {
  const verdicts = verdictsFor("hindi");
  assert.equal(verdicts.length, 4);
  assert.equal(verdicts.filter((v) => v.label === "Supported").length, 2);
  // The Ayushman claim is now caught as Fabricated, not merely Contradicted:
  // its journal ("International Journal of Bharat Studies") is invented,
  // and its ₹10 lakh amount is also wrong — citation validation fires first.
  assert.equal(verdicts.filter((v) => v.label === "Contradicted").length, 1);
  assert.equal(verdicts.filter((v) => v.label === "Fabricated citation").length, 1);
  assert.equal(trustScore(verdicts), 50);
});

test("Citation rules: unregistered DOI prefix, .fake, future year", () => {
  assert.equal(
    checkClaim({ text: "A study shows this (Sharma, 2027, DOI: 10.9999/x.1)." }).label,
    "Fabricated citation",
  );
  assert.equal(
    checkClaim({ text: "See the report at www.example.fake for details." }).label,
    "Fabricated citation",
  );
  assert.equal(
    checkClaim({ text: "According to Verma (2029), the scheme changed." }).label,
    "Fabricated citation",
  );
});

test("Fix mode: contradicted Shishu claim is repaired to ₹50,000", () => {
  const claims = splitClaims(SAMPLES[0]?.text ?? "");
  const claim = claims[0];
  assert.ok(claim);
  const verdict = checkClaim(claim);
  const fix = buildFix(claim, verdict);
  assert.ok(fix);
  assert.match(fix.text, /₹50,000/);
  assert.match(fix.changed, /conflicts with the fact base/);
});

test("Fix mode: supported claims get no fix", () => {
  const verdict = checkClaim({ text: "GST was rolled out across India in 2017 (Government of India, 2017)." });
  assert.equal(verdict.label, "Supported");
  assert.equal(buildFix({ text: "GST was rolled out across India in 2017 (Government of India, 2017)." }, verdict), null);
});

test("Claims outside the fact base are Could not verify, never guessed", () => {
  const verdict = checkClaim({
    text: "The new Mars rover discovered water in 2024 (NASA, 2024).",
  });
  assert.equal(verdict.label, "Could not verify");
});
