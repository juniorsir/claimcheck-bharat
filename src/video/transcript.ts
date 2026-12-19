/**
 * Video transcript parsing — src/video/transcript.ts.
 *
 * Accepts pasted text, .srt / .vtt / .txt uploads, or [m:ss] lines.
 * - SRT/VTT: split on blank lines, find the "-->" timing line, convert the
 *   start time with srtTimeToLabel (00:01:23,456 -> 1:23; hours kept h:mm:ss),
 *   strip <...> tags and the WEBVTT header.
 * - Bracketed lines: [0:42] spoken text (also accepts "0:42 - ...").
 * - Continuation lines of 18+ chars are appended to the previous segment.
 * - Plain-text fallback: splitClaims with time "—".
 *
 * Every spoken claim is then checked with the same 3-layer verifier as
 * pasted text, and keeps its timestamp for the verdict cards.
 */
import type { Claim, VideoCheckResult, VideoClaim } from "../types.js";
import { checkClaim, trustScore } from "../core/checker.js";
import { buildFix } from "../core/fixer.js";
import { detectLanguage, splitClaims } from "../core/language.js";

/** 00:01:23,456 -> "1:23"; 01:02:03,000 -> "1:02:03". */
export function srtTimeToLabel(raw: string): string {
  const m = /(\d+):(\d{2}):(\d{2})[,.]\d+/.exec(raw);
  if (!m) return "—";
  const h = Number(m[1]);
  const min = m[2] as string;
  const sec = m[3] as string;
  return h > 0 ? `${h}:${min}:${sec}` : `${Number(min)}:${sec}`;
}

const BRACKETED_RE = /^\s*\[?((?:\d{1,2}:)?\d{1,2}:\d{2})\]?\s*[-–—:]?\s*(.+)$/;

export function parseTranscript(input: string): VideoClaim[] {
  const text = input.replace(/\r\n/g, "\n").trim();
  if (!text) return [];

  const segments: VideoClaim[] = [];

  // SRT / VTT: timing lines contain "-->".
  if (text.includes("-->")) {
    const blocks = text.split(/\n\s*\n/);
    for (const block of blocks) {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length === 0) continue;
      if (lines[0]?.toUpperCase().startsWith("WEBVTT")) continue;
      const timingIdx = lines.findIndex((l) => l.includes("-->"));
      if (timingIdx === -1) continue;
      const timing = lines[timingIdx] as string;
      const start = timing.split("-->")[0]?.trim() ?? "";
      const spoken = lines
        .slice(timingIdx + 1)
        .join(" ")
        .replace(/<[^>]+>/g, "")
        .trim();
      if (spoken.length >= 18) {
        segments.push({ text: spoken, time: srtTimeToLabel(start), language: detectLanguage(spoken) });
      }
    }
    if (segments.length > 0) return segments;
  }

  // [m:ss] lines, with continuations appended to the previous segment.
  const lines = text.split("\n");
  let sawTimestamp = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const m = BRACKETED_RE.exec(line);
    if (m && m[1] && m[2]) {
      sawTimestamp = true;
      const spoken = m[2].trim();
      if (spoken.length >= 18) {
        segments.push({ text: spoken, time: m[1], language: detectLanguage(spoken) });
      }
    } else if (sawTimestamp && segments.length > 0 && line.length >= 18) {
      const last = segments[segments.length - 1] as VideoClaim;
      last.text = `${last.text} ${line}`;
    }
  }
  if (sawTimestamp) return segments;

  // Plain-text fallback: split into claims, no timestamps.
  return splitClaims(text).map((c: Claim) => ({ ...c, time: "—" }));
}

/** Check a parsed transcript: same verifier, timestamped verdicts. */
export function checkVideoTranscript(claims: VideoClaim[]): VideoCheckResult {
  const rows = claims.map((claim) => ({ claim, verdict: checkClaim(claim) }));
  const supported = rows.filter((r) => r.verdict.label === "Supported").length;
  const fabricatedOrContradicted = rows.filter(
    (r) => r.verdict.label === "Fabricated citation" || r.verdict.label === "Contradicted",
  ).length;
  const unsupportedOrUnverified = rows.length - supported - fabricatedOrContradicted;
  return {
    total: rows.length,
    supported,
    fabricatedOrContradicted,
    unsupportedOrUnverified,
    trustScore: trustScore(rows.map((r) => r.verdict)),
    rows,
  };
}

/** The timestamped fix list, as downloadable text. */
export function videoReportText(result: VideoCheckResult, title = "Video"): string {
  const lines: string[] = [
    `ClaimCheck Bharat — video report: ${title}`,
    `Spoken claims: ${result.total} · Supported: ${result.supported} · Fabricated/Contradicted: ${result.fabricatedOrContradicted} · Unsupported/Unverified: ${result.unsupportedOrUnverified}`,
    `Video trust score: ${result.trustScore}%`,
    "",
  ];
  for (const { claim, verdict } of result.rows) {
    const fix = buildFix(claim, verdict);
    lines.push(`[${claim.time}] ${verdict.label} (${verdict.confidence}%) — ${claim.text}`);
    lines.push(`  Why: ${verdict.why}`);
    if (verdict.evidence) lines.push(`  Evidence: ${verdict.evidence}`);
    if (fix) lines.push(`  Fix — say this instead: ${fix.text}`);
    lines.push("");
  }
  return lines.join("\n");
}
