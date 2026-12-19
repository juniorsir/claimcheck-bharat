/**
 * Video view — renders timestamped verdict cards for a checked transcript.
 */
import type { VideoCheckResult } from "../types.js";
import { buildFix } from "../core/fixer.js";
import { verdictClass } from "./verifier.js";

export function renderVideoResults(container: HTMLElement, result: VideoCheckResult): void {
  container.innerHTML = "";

  const board = document.createElement("div");
  board.className = "scoreboard";
  const stats: Array<[string, string]> = [
    ["Spoken claims", String(result.total)],
    ["Supported", String(result.supported)],
    ["Fabricated / Contradicted", String(result.fabricatedOrContradicted)],
    ["Unsupported / Unverified", String(result.unsupportedOrUnverified)],
    ["Video trust score", `${result.trustScore}%`],
  ];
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

  for (const { claim, verdict } of result.rows) {
    const card = document.createElement("article");
    card.className = `verdict-card ${verdictClass(verdict.label)}`;
    const head = document.createElement("div");
    head.className = "verdict-head";
    const time = document.createElement("span");
    time.className = "time-pill";
    time.textContent = `▶ ${claim.time}`;
    const tag = document.createElement("span");
    tag.className = "verdict-tag";
    tag.textContent = verdict.label;
    const conf = document.createElement("span");
    conf.className = "verdict-conf";
    conf.textContent = `${verdict.confidence}%`;
    head.append(time, tag, conf);
    const claimEl = document.createElement("p");
    claimEl.className = "verdict-claim";
    claimEl.textContent = claim.text;
    const why = document.createElement("p");
    why.className = "verdict-why";
    why.textContent = verdict.why;
    card.append(head, claimEl, why);
    if (verdict.evidence) {
      const ev = document.createElement("p");
      ev.className = "verdict-evidence";
      ev.textContent = `Evidence: ${verdict.evidence}`;
      card.append(ev);
    }
    const fix = buildFix(claim, verdict);
    if (fix) {
      const fixBox = document.createElement("div");
      fixBox.className = "fix-box";
      const fixTitle = document.createElement("p");
      fixTitle.className = "fix-title";
      fixTitle.textContent = "Fix — say this instead:";
      const fixText = document.createElement("p");
      fixText.className = "fix-text";
      fixText.textContent = fix.text;
      fixBox.append(fixTitle, fixText);
      card.append(fixBox);
    }
    container.append(card);
  }
}
