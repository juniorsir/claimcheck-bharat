/**
 * Browser entry point — wires the stripped, ChatGPT-style verifier UI in
 * public/index.html to the TypeScript core. Views only render; all logic
 * lives in src/core, src/video and src/social.
 *
 * The served page is verifier-only: text, pasted social-media links, and
 * transcript uploads. The frozen benchmark, Adversary mode and the parity
 * probe stay in the repo and run from the CLI (`npm run benchmark`, etc.) —
 * they are not on this page.
 */
import { checkText, trustScore } from "../core/checker.js";
import { fixedAnswer } from "../core/fixer.js";
import { detectLanguage, splitClaims } from "../core/language.js";
import { checkVideoTranscript, parseTranscript, videoReportText } from "../video/transcript.js";
import { SAMPLES, VIDEO_SAMPLE } from "../data/samples.js";
import { detectSocialLink, findUrls } from "../social/urls.js";
import { renderVerifierResults } from "./verifier.js";
import { renderVideoResults } from "./videoView.js";
import { renderSocialLinkCard } from "./socialView.js";

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element: #${id}`);
  return node as T;
}

function download(filename: string, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

const conversation = el<HTMLElement>("conversation");
const emptyState = el<HTMLElement>("empty-state");
const composer = el<HTMLTextAreaElement>("composer-input");

let lastClaims: ReturnType<typeof splitClaims> = [];
let lastVerdicts: ReturnType<typeof checkText> = [];
let lastVideoResult: ReturnType<typeof checkVideoTranscript> | null = null;

function hideEmptyState(): void {
  emptyState.hidden = true;
}

function addUserBubble(text: string): void {
  hideEmptyState();
  const bubble = document.createElement("div");
  bubble.className = "user-bubble";
  bubble.textContent = text;
  conversation.append(bubble);
  bubble.scrollIntoView({ block: "end" });
}

function addAssistantBlock(): HTMLElement {
  const block = document.createElement("div");
  block.className = "assistant-block";
  conversation.append(block);
  return block;
}

function addTrustSummary(block: HTMLElement, verdicts: ReturnType<typeof checkText>): void {
  const supported = verdicts.filter((v) => v.label === "Supported").length;
  const flagged = verdicts.filter((v) => v.label === "Fabricated citation" || v.label === "Contradicted").length;
  const summary = document.createElement("div");
  summary.className = "trust-summary";
  const score = document.createElement("span");
  score.className = "score-line";
  score.textContent = `Trust score: ${trustScore(verdicts)}%`;
  const detail = document.createElement("span");
  detail.className = "muted";
  detail.textContent = `${verdicts.length} claims · ${supported} supported · ${flagged} fabricated / contradicted`;
  summary.append(score, detail);
  block.append(summary);
}

function addDownloadRow(block: HTMLElement): void {
  const row = document.createElement("div");
  row.className = "row";
  const report = document.createElement("button");
  report.className = "btn btn-ghost btn-small";
  report.type = "button";
  report.textContent = "Download report";
  report.addEventListener("click", () => {
    if (lastClaims.length === 0) return;
    const lines = lastClaims.map((claim, i) => {
      const v = lastVerdicts[i];
      return v
        ? `${v.label} (${v.confidence}%) — ${claim.text}\n  Why: ${v.why}${v.evidence ? `\n  Evidence: ${v.evidence}` : ""}`
        : claim.text;
    });
    download(
      "claimcheck-report.txt",
      `ClaimCheck Bharat — report\nTrust score: ${trustScore(lastVerdicts)}%\n\n${lines.join("\n\n")}\n`,
    );
  });
  const fixed = document.createElement("button");
  fixed.className = "btn btn-ghost btn-small";
  fixed.type = "button";
  fixed.textContent = "Download fixed answer";
  fixed.addEventListener("click", () => {
    if (lastClaims.length === 0) return;
    const result = fixedAnswer(lastClaims, lastVerdicts);
    download(
      "claimcheck-fixed-answer.txt",
      `${result.text}\n\nFixes applied:\n${result.fixesApplied.map((f) => `- ${f}`).join("\n")}\n`,
    );
  });
  row.append(report, fixed);
  block.append(row);
}

/** Verify pasted text and render the conversation-style verdict cards. */
function runVerifier(text: string): void {
  const block = addAssistantBlock();
  lastClaims = splitClaims(text);
  lastVerdicts = checkText(lastClaims);
  if (lastClaims.length === 0) {
    block.innerHTML = "<p class=\"muted\">Nothing to check yet — paste an AI answer with sentences of 18+ characters.</p>";
    return;
  }
  addTrustSummary(block, lastVerdicts);
  const results = document.createElement("div");
  results.setAttribute("aria-live", "polite");
  renderVerifierResults(results, lastClaims, lastVerdicts);
  block.append(results);
  addDownloadRow(block);
  block.scrollIntoView({ block: "end" });
}

/** Handle a sent message: link cards first, then verify any caption text. */
function sendMessage(): void {
  const text = composer.value.trim();
  if (!text) return;
  composer.value = "";
  addUserBubble(text);

  const urls = findUrls(text);
  const linkCards = addAssistantBlock();
  let linkShown = false;
  for (const url of urls) {
    const link = detectSocialLink(url);
    if (!link) continue;
    renderSocialLinkCard(linkCards, link);
    linkShown = true;
  }

  // Verify the caption text around the links, if there is any.
  const withoutUrls = urls.reduce((acc, u) => acc.replace(u, " "), text).replace(/\s+/g, " ").trim();
  if (withoutUrls.length >= 18) {
    runVerifier(withoutUrls);
  } else if (linkShown) {
    const hint = document.createElement("p");
    hint.className = "muted";
    hint.textContent = "Paste the post's caption, or upload its transcript (.srt / .vtt / .txt) below, and I'll check it.";
    linkCards.append(hint);
  }
  if (!linkShown && withoutUrls.length < 18) {
    runVerifier(text);
  }
}

el<HTMLButtonElement>("btn-send").addEventListener("click", sendMessage);
composer.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

/* ---------- Sample chips ---------- */

document.querySelectorAll<HTMLButtonElement>("[data-sample]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const sample = SAMPLES.find((s) => s.id === btn.dataset.sample);
    if (!sample) return;
    addUserBubble(sample.text);
    runVerifier(sample.text);
  });
});

el<HTMLButtonElement>("btn-video-sample").addEventListener("click", () => {
  addUserBubble(`Sample video transcript — “${VIDEO_SAMPLE.title}”`);
  runTranscriptCheck(VIDEO_SAMPLE.transcript, VIDEO_SAMPLE.title);
});

/* ---------- Transcript upload (.srt / .vtt / .txt) ---------- */

function runTranscriptCheck(text: string, title: string): void {
  const claims = parseTranscript(text);
  const block = addAssistantBlock();
  if (claims.length === 0) {
    block.innerHTML = "<p class=\"muted\">No claims found in that transcript — it needs timestamped lines or sentences of 18+ characters.</p>";
    return;
  }
  lastVideoResult = checkVideoTranscript(claims);
  const results = document.createElement("div");
  results.setAttribute("aria-live", "polite");
  renderVideoResults(results, lastVideoResult);
  block.append(results);
  const row = document.createElement("div");
  row.className = "row";
  const report = document.createElement("button");
  report.className = "btn btn-ghost btn-small";
  report.type = "button";
  report.textContent = "Download timestamped report";
  report.addEventListener("click", () => {
    if (!lastVideoResult) return;
    download("claimcheck-video-report.txt", videoReportText(lastVideoResult, title));
  });
  row.append(report);
  block.append(row);
  block.scrollIntoView({ block: "end" });
}

el<HTMLInputElement>("transcript-file").addEventListener("change", (event) => {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  addUserBubble(`Uploaded transcript: ${file.name}`);
  void file.text().then((text) => runTranscriptCheck(text, file.name));
});

/* ---------- Language chip (live) ---------- */
composer.addEventListener("input", () => {
  const chip = document.getElementById("lang-chip");
  if (chip) chip.textContent = composer.value.trim() ? detectLanguage(composer.value) : "—";
});
