/**
 * Verifier view — renders claim verdict cards. Views only render; all
 * checking logic lives in src/core.
 */
import type { Claim, Verdict } from "../types.js";
import { buildFix } from "../core/fixer.js";

const LABEL_CLASS: Record<string, string> = {
  Supported: "verdict-supported",
  Contradicted: "verdict-contradicted",
  "Fabricated citation": "verdict-fabricated",
  Unsupported: "verdict-unsupported",
  "Could not verify": "verdict-unverified",
};

export function verdictClass(label: string): string {
  return LABEL_CLASS[label] ?? "verdict-unverified";
}

export function renderVerdictCard(claim: Claim, verdict: Verdict): HTMLElement {
  const card = document.createElement("article");
  card.className = `verdict-card ${verdictClass(verdict.label)}`;

  const head = document.createElement("div");
  head.className = "verdict-head";
  const tag = document.createElement("span");
  tag.className = "verdict-tag";
  tag.textContent = verdict.label;
  const conf = document.createElement("span");
  conf.className = "verdict-conf";
  conf.textContent = `${verdict.confidence}% confidence`;
  head.append(tag, conf);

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
    const fixWhy = document.createElement("p");
    fixWhy.className = "fix-why";
    fixWhy.textContent = fix.changed;
    const copyBtn = document.createElement("button");
    copyBtn.className = "btn btn-small";
    copyBtn.type = "button";
    copyBtn.textContent = "Copy fixed sentence";
    copyBtn.addEventListener("click", () => {
      void navigator.clipboard.writeText(fix.text);
      copyBtn.textContent = "Copied ✓";
      window.setTimeout(() => (copyBtn.textContent = "Copy fixed sentence"), 1500);
    });
    fixBox.append(fixTitle, fixText, fixWhy, copyBtn);
    card.append(fixBox);
  }

  return card;
}

export function renderVerifierResults(
  container: HTMLElement,
  claims: Claim[],
  verdicts: Verdict[],
): void {
  container.innerHTML = "";
  claims.forEach((claim, i) => {
    const verdict = verdicts[i];
    if (verdict) container.append(renderVerdictCard(claim, verdict));
  });
}
