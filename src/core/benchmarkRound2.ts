/**
 * Round 2 Hindi/Hinglish benchmark runner — separate from the frozen
 * 120-claim runner in benchmark.ts (which it reuses only for the shared
 * flagged/metrics definitions, so both sets are scored the same way).
 *
 * Scoring, same as the frozen set: a planted claim is caught only if
 * flagged (Fabricated citation / Contradicted / Unsupported); a clean
 * claim is a false alarm only if flagged the same way; "Could not
 * verify" on a clean claim is neither. On top of that, this runner
 * also reports exact-label accuracy (planted verdict == expected
 * label, clean verdict == Supported) and how many clean claims were
 * actually Supported, so a clean claim that merely escaped flagging
 * cannot inflate the headline numbers unnoticed.
 *
 * Every miss is published with its id, category, expected and got.
 */
import type { LanguageMetrics, VerdictLabel } from "../types.js";
import { ROUND2_CLAIMS, type Round2Claim } from "../data/benchmarkRound2.js";
import { isFlagged, languageMetrics } from "./benchmark.js";
import { checkClaim } from "./checker.js";

export interface Round2Miss {
  claim: Round2Claim;
  got: VerdictLabel;
  expected: VerdictLabel;
}

export interface Round2Result {
  total: number;
  /** Flagged-basis correct: planted caught + clean not flagged. */
  correct: number;
  accuracy: number;
  /** Exact-label correct: verdict label equals ground truth. */
  exactCorrect: number;
  exactAccuracy: number;
  caught: number;
  planted: number;
  falseAlarms: number;
  clean: number;
  /** Clean claims judged Supported (not merely unflagged). */
  cleanSupported: number;
  medianLatencyMs: number;
  perLanguage: LanguageMetrics[];
  misses: Round2Miss[];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
    : (sorted[mid] as number);
}

export function runRound2Benchmark(claims: Round2Claim[] = ROUND2_CLAIMS): Round2Result {
  const latencies: number[] = [];
  const misses: Round2Miss[] = [];
  let correct = 0;
  let exactCorrect = 0;
  let caught = 0;
  let falseAlarms = 0;
  let cleanSupported = 0;
  const plantedTotal = claims.filter((c) => c.kind === "planted").length;
  const cleanTotal = claims.filter((c) => c.kind === "clean").length;

  const perLangRows = new Map<
    string,
    Array<{ claim: Round2Claim; verdict: VerdictLabel; caught: boolean; falseAlarm: boolean }>
  >();

  for (const claim of claims) {
    const start = performance.now();
    const verdict = checkClaim({ text: claim.text });
    latencies.push(performance.now() - start);

    const flagged = isFlagged(verdict.label);
    const isCaught = claim.kind === "planted" && flagged;
    const isFalseAlarm = claim.kind === "clean" && flagged;
    if (isCaught) caught++;
    if (isFalseAlarm) falseAlarms++;
    if (claim.kind === "clean" && verdict.label === "Supported") cleanSupported++;

    const isCorrect =
      (claim.kind === "planted" && flagged) || (claim.kind === "clean" && !flagged);
    if (isCorrect) correct++;
    if (verdict.label === claim.expected) exactCorrect++;
    if (!isCorrect) {
      misses.push({ claim, got: verdict.label, expected: claim.expected });
    }

    const langKey = claim.language === "hi" ? "Hindi" : "Hinglish";
    const rows = perLangRows.get(langKey) ?? [];
    rows.push({ claim, verdict: verdict.label, caught: isCaught, falseAlarm: isFalseAlarm });
    perLangRows.set(langKey, rows);
  }

  const perLanguage: LanguageMetrics[] = ["Hindi", "Hinglish"].map((lang) =>
    languageMetrics(lang, perLangRows.get(lang) ?? []),
  );

  return {
    total: claims.length,
    correct,
    accuracy: claims.length > 0 ? correct / claims.length : 0,
    exactCorrect,
    exactAccuracy: claims.length > 0 ? exactCorrect / claims.length : 0,
    caught,
    planted: plantedTotal,
    falseAlarms,
    clean: cleanTotal,
    cleanSupported,
    medianLatencyMs: median(latencies),
    perLanguage,
    misses,
  };
}

export function formatRound2Benchmark(result: Round2Result): string {
  const pct = (n: number | null): string => (n === null ? "n/a" : `${(n * 100).toFixed(1)}%`);
  const lines: string[] = [
    "ClaimCheck Bharat — Round 2 Hindi/Hinglish planted-fake benchmark (separate from the frozen 120)",
    `Claims: ${result.total}  ·  Correct (flagged basis): ${result.correct}  ·  Accuracy: ${(result.accuracy * 100).toFixed(1)}%`,
    `Exact-label correct: ${result.exactCorrect}/${result.total} (${(result.exactAccuracy * 100).toFixed(1)}%)  ·  Clean Supported: ${result.cleanSupported}/${result.clean}`,
    `Planted caught: ${result.caught}/${result.planted}  ·  False alarms: ${result.falseAlarms}/${result.clean}`,
    `Median latency: ${result.medianLatencyMs.toFixed(2)} ms/claim`,
    "",
    "Per language:",
  ];
  for (const m of result.perLanguage) {
    lines.push(
      `  ${m.language}: n=${m.total} planted=${m.planted} clean=${m.clean} caught=${m.caught} ` +
        `falseAlarms=${m.falseAlarms} precision=${pct(m.precision)} recall=${pct(m.recall)} ` +
        `F1=${pct(m.f1)} falseAlarmRate=${pct(m.falseAlarmRate)}`,
    );
  }
  lines.push("", `Misses (${result.misses.length}):`);
  if (result.misses.length === 0) {
    lines.push("  none — every claim was judged as its ground truth says.");
  } else {
    for (const miss of result.misses) {
      lines.push(
        `  ${miss.claim.id} [${miss.claim.language} · ${miss.claim.category}] expected ${miss.expected}, got ${miss.got}`,
      );
      lines.push(`    ${miss.claim.text}`);
    }
  }
  lines.push(
    "",
    "Caveat: builder-written set — the same person wrote the claims and the checker.",
    "These numbers show consistency on a hand-built set, not live-model performance.",
  );
  return lines.join("\n");
}
