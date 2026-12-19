/**
 * Benchmark view — renders the frozen-120 results table and the misses list.
 */
import type { BenchmarkResult } from "../types.js";
import { buildBench } from "../data/benchmark.js";
import { checkClaim } from "../core/checker.js";
import { verdictClass } from "./verifier.js";

const pct = (n: number | null): string => (n === null ? "n/a" : `${(n * 100).toFixed(1)}%`);

export function renderBenchmarkSummary(container: HTMLElement, result: BenchmarkResult): void {
  container.innerHTML = "";
  const stats: Array<[string, string]> = [
    ["Claims", String(result.total)],
    ["Correct", `${result.correct} (${(result.accuracy * 100).toFixed(1)}%)`],
    ["Planted caught", `${result.caught}/${result.planted}`],
    ["False alarms", `${result.falseAlarms}/${result.clean}`],
    ["Median latency", `${result.medianLatencyMs.toFixed(2)} ms/claim`],
    ["Held-out", `${result.heldOut.correct}/${result.heldOut.total}`],
  ];
  const board = document.createElement("div");
  board.className = "scoreboard";
  for (const [label, value] of stats) {
    const cell = document.createElement("div");
    cell.className = "score-cell";
    const v = document.createElement("div");
    v.className = "score-value";
    v.textContent = value;
    const l = document.createElement("div");
    l.className = "score-label";
    l.textContent = label;
    cell.append(v, l);
    board.append(cell);
  }
  container.append(board);

  const table = document.createElement("table");
  table.className = "metrics-table";
  table.innerHTML =
    "<thead><tr><th>Language</th><th>n</th><th>Planted</th><th>Clean</th><th>Caught</th><th>False alarms</th><th>Precision</th><th>Recall</th><th>F1</th><th>False-alarm rate</th></tr></thead>";
  const body = document.createElement("tbody");
  for (const m of result.perLanguage) {
    const row = document.createElement("tr");
    row.innerHTML = `<td>${m.language}</td><td>${m.total}</td><td>${m.planted}</td><td>${m.clean}</td><td>${m.caught}</td><td>${m.falseAlarms}</td><td>${pct(m.precision)}</td><td>${pct(m.recall)}</td><td>${pct(m.f1)}</td><td>${pct(m.falseAlarmRate)}</td>`;
    body.append(row);
  }
  table.append(body);
  container.append(table);

  const note = document.createElement("p");
  note.className = "muted";
  note.textContent =
    "Hindi/Hinglish recall is n/a — the frozen set has no planted claims in those languages (planted claims are English-only). Read per-language recall from the parity probe instead.";
  container.append(note);
}

export function renderBenchmarkRows(tbody: HTMLElement, heldOutOnly: boolean): void {
  tbody.innerHTML = "";
  const claims = buildBench().filter((c) => !heldOutOnly || c.split === "held-out");
  claims.forEach((claim, i) => {
    const verdict = checkClaim({ text: claim.text });
    const row = document.createElement("tr");
    const num = document.createElement("td");
    num.textContent = String(i + 1);
    const text = document.createElement("td");
    text.textContent = claim.text.length > 110 ? `${claim.text.slice(0, 110)}…` : claim.text;
    const type = document.createElement("td");
    type.textContent = claim.category;
    const lang = document.createElement("td");
    lang.textContent = claim.language;
    const split = document.createElement("td");
    split.textContent = claim.split;
    const got = document.createElement("td");
    const tag = document.createElement("span");
    tag.className = `verdict-tag ${verdictClass(verdict.label)}`;
    tag.textContent = verdict.label;
    got.append(tag);
    const result = document.createElement("td");
    const flagged = ["Fabricated citation", "Contradicted", "Unsupported"].includes(verdict.label);
    const ok =
      (claim.kind === "planted" && flagged) || (claim.kind === "clean" && !flagged);
    result.textContent = ok ? "✓ Correct" : "✗ Miss";
    result.className = ok ? "result-ok" : "result-miss";
    row.append(num, text, type, lang, split, got, result);
    tbody.append(row);
  });
}

export function renderMisses(container: HTMLElement, result: BenchmarkResult): void {
  container.innerHTML = "";
  const title = document.createElement("h3");
  title.textContent = `Misses (${result.misses.length}) — published, not hidden`;
  container.append(title);
  if (result.misses.length === 0) {
    const p = document.createElement("p");
    p.textContent = "None — every claim was judged as its ground truth says.";
    container.append(p);
    return;
  }
  const list = document.createElement("ul");
  list.className = "miss-list";
  for (const miss of result.misses) {
    const item = document.createElement("li");
    item.textContent = `#${miss.index} [${miss.claim.category}] expected ${miss.expected}, got ${miss.got} — ${miss.claim.text}`;
    list.append(item);
  }
  container.append(list);
}
