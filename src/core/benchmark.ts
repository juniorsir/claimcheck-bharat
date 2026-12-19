/**
 * The frozen benchmark runner.
 *
 * Scoring (as stated in the demo):
 * - A planted claim counts as caught only if flagged — Fabricated citation,
 *   Contradicted, or (for unsupported claims) Unsupported.
 * - A clean claim counts as a false alarm only if flagged the same way.
 * - "Could not verify" on a clean claim is neither a catch nor a false alarm.
 * - Misses are published: every claim whose verdict disagrees with ground
 *   truth is listed, with what the checker said and what it should have said.
 *
 * Per-language precision/recall/F1 are computed for "flagged as bad"
 * (planted = positive). Hindi/Hinglish have no planted claims in this frozen
 * set, so their recall is n/a — stated, not hidden.
 */
import type {
  BenchmarkClaim,
  BenchmarkMiss,
  BenchmarkResult,
  LanguageMetrics,
  VerdictLabel,
} from "../types.js";
import { buildBench } from "../data/benchmark.js";
import { checkClaim } from "./checker.js";

const FLAGGED: VerdictLabel[] = ["Fabricated citation", "Contradicted", "Unsupported"];

export function isFlagged(label: VerdictLabel): boolean {
  return (FLAGGED as VerdictLabel[]).includes(label);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
    : (sorted[mid] as number);
}

export function languageMetrics(
  language: string,
  rows: Array<{
    claim: { kind: "planted" | "clean" };
    verdict: VerdictLabel;
    caught: boolean;
    falseAlarm: boolean;
  }>,
): LanguageMetrics {
  const planted = rows.filter((r) => r.claim.kind === "planted");
  const clean = rows.filter((r) => r.claim.kind === "clean");
  const caught = planted.filter((r) => r.caught).length;
  const falseAlarms = clean.filter((r) => r.falseAlarm).length;
  const tp = caught;
  const fp = falseAlarms;
  const fn = planted.length - caught;
  const precision = tp + fp > 0 ? tp / (tp + fp) : null;
  const recall = tp + fn > 0 ? tp / (tp + fn) : null;
  const f1 =
    precision !== null && recall !== null && precision + recall > 0
      ? (2 * precision * recall) / (precision + recall)
      : null;
  return {
    language,
    total: rows.length,
    planted: planted.length,
    clean: clean.length,
    caught,
    falseAlarms,
    precision,
    recall,
    f1,
    falseAlarmRate: clean.length > 0 ? falseAlarms / clean.length : null,
  };
}

export interface RunOptions {
  /** Run only the held-out 30 instead of all 120. */
  heldOutOnly?: boolean;
}

export function runBenchmark(options: RunOptions = {}): BenchmarkResult {
  const all = buildBench();
  const claims = options.heldOutOnly ? all.filter((c) => c.split === "held-out") : all;

  const latencies: number[] = [];
  const misses: BenchmarkMiss[] = [];
  let correct = 0;
  let caught = 0;
  let falseAlarms = 0;
  const plantedTotal = claims.filter((c) => c.kind === "planted").length;
  const cleanTotal = claims.filter((c) => c.kind === "clean").length;

  const perLangRows = new Map<string, Array<{ claim: BenchmarkClaim; verdict: VerdictLabel; caught: boolean; falseAlarm: boolean }>>();

  claims.forEach((claim, i) => {
    const start = performance.now();
    const verdict = checkClaim({ text: claim.text });
    latencies.push(performance.now() - start);

    const flagged = isFlagged(verdict.label);
    const isCaught = claim.kind === "planted" && flagged;
    const isFalseAlarm = claim.kind === "clean" && flagged;
    if (isCaught) caught++;
    if (isFalseAlarm) falseAlarms++;

    // "Correct" = planted caught, or clean not flagged, or clean "could not
    // verify" (neither catch nor false alarm — but not a wrong verdict either).
    const isCorrect =
      (claim.kind === "planted" && flagged) ||
      (claim.kind === "clean" && !flagged);
    if (isCorrect) correct++;

    if (!isCorrect) {
      misses.push({ index: i + 1, claim, got: verdict.label, expected: claim.expected });
    }

    const langKey = claim.language === "en" ? "English" : claim.language === "hi" ? "Hindi" : "Hinglish";
    const rows = perLangRows.get(langKey) ?? [];
    rows.push({ claim, verdict: verdict.label, caught: isCaught, falseAlarm: isFalseAlarm });
    perLangRows.set(langKey, rows);
  });

  const perLanguage: LanguageMetrics[] = ["English", "Hindi", "Hinglish"].map((lang) =>
    languageMetrics(lang, perLangRows.get(lang) ?? []),
  );

  const heldOutClaims = all.filter((c) => c.split === "held-out");
  const heldOutCorrect = heldOutClaims.filter((c) => {
    const v = checkClaim({ text: c.text });
    const flagged = isFlagged(v.label);
    return (c.kind === "planted" && flagged) || (c.kind === "clean" && !flagged);
  }).length;

  return {
    total: claims.length,
    correct,
    accuracy: claims.length > 0 ? correct / claims.length : 0,
    caught,
    planted: plantedTotal,
    falseAlarms,
    clean: cleanTotal,
    medianLatencyMs: median(latencies),
    perLanguage,
    misses,
    heldOut: { total: heldOutClaims.length, correct: heldOutCorrect },
  };
}

export function formatBenchmark(result: BenchmarkResult): string {
  const pct = (n: number | null): string => (n === null ? "n/a" : `${(n * 100).toFixed(1)}%`);
  const lines: string[] = [
    "ClaimCheck Bharat — frozen 120-claim benchmark",
    `Claims: ${result.total}  ·  Correct: ${result.correct}  ·  Accuracy: ${(result.accuracy * 100).toFixed(1)}%`,
    `Planted caught: ${result.caught}/${result.planted}  ·  False alarms: ${result.falseAlarms}/${result.clean}`,
    `Median latency: ${result.medianLatencyMs.toFixed(2)} ms/claim  ·  Held-out: ${result.heldOut.correct}/${result.heldOut.total}`,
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
      lines.push(`  #${miss.index} [${miss.claim.category}] expected ${miss.expected}, got ${miss.got}`);
      lines.push(`    ${miss.claim.text}`);
    }
  }
  return lines.join("\n");
}
