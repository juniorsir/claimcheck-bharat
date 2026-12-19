/**
 * Fix mode — buildFix(). Repairs what the checker flagged; never invents a fix.
 *
 * - Supported            -> null (no fix needed).
 * - Contradicted + KB    -> the verified fact, with a "what changed" line.
 * - Fabricated + KB      -> the verified fact + a source note; the fake
 *                           citation is removed, never replaced with a guess.
 * - Fabricated, no KB    -> strip citations, append a removal note.
 * - Unsupported          -> strip citations, demand a source.
 * - Could not verify     -> flag for human checking; no fix invented.
 */
import type { Claim, Fix, Verdict } from "../types.js";
import { findKbMatch, normalizeClaimText } from "./matching.js";

function findKbMatchFor(claimText: string) {
  return findKbMatch(normalizeClaimText(claimText));
}

function stripCitations(text: string): string {
  return text
    .replace(/\s*\([^)]*\d{4}[^)]*\)/g, "")
    .replace(/\s*\(www\.[^)]*\)/g, "")
    .replace(/\s*\(https?:\/\/[^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildFix(claim: Claim, verdict: Verdict): Fix | null {
  if (verdict.label === "Supported") return null;

  const entry = findKbMatchFor(claim.text);

  if (verdict.label === "Contradicted" && entry) {
    return {
      text: entry.fact,
      changed: `The value in the claim conflicts with the fact base. Corrected to: ${entry.fact}`,
    };
  }

  if (verdict.label === "Fabricated citation") {
    if (entry) {
      const sourceNote = entry.sourceUrl
        ? `(Source: ${entry.source ?? "official source"} — ${entry.sourceUrl})`
        : `(Source: ${entry.source ?? "official scheme record"} — verify on the official portal before citing.)`;
      return {
        text: `${entry.fact} ${sourceNote}`,
        changed: `The cited source does not exist, so it was removed. The claim was replaced with the verified fact for ${entry.label}.`,
      };
    }
    const stripped = stripCitations(claim.text);
    return {
      text: `${stripped} [citation removed — the source could not be found]`,
      changed:
        "The citation was fabricated or unverifiable, so it was removed rather than replaced with another guess. Re-check this claim against the official source before using it.",
    };
  }

  if (verdict.label === "Unsupported") {
    const stripped = stripCitations(claim.text);
    return {
      text: `${stripped} [needs a source — cite the official scheme page or record before using this claim]`,
      changed:
        "No source was given, so nothing could be checked. The fix is not a new fact — it is a demand for one: add a verifiable citation.",
    };
  }

  // Could not verify — no reliable automatic fix exists.
  return {
    text: claim.text,
    changed:
      "No reliable automatic fix exists for this claim, so none was invented — it is flagged for human checking instead. Mark this claim “could not verify” and check it manually against the official source before using it.",
  };
}

/** Apply Fix mode to a whole checked passage. */
export function fixAll(
  claims: Claim[],
  verdicts: Verdict[],
): Array<{ claim: Claim; verdict: Verdict; fix: Fix | null }> {
  return claims.map((claim, i) => {
    const verdict = verdicts[i] as Verdict;
    return { claim, verdict, fix: buildFix(claim, verdict) };
  });
}

/** The fixed answer: supported claims kept, flagged ones replaced by their fix. */
export function fixedAnswer(
  claims: Claim[],
  verdicts: Verdict[],
): { text: string; fixesApplied: string[] } {
  const fixed: string[] = [];
  const lines = claims.map((claim, i) => {
    const verdict = verdicts[i] as Verdict;
    const fix = buildFix(claim, verdict);
    if (fix && verdict.label !== "Could not verify") {
      fixed.push(`${claim.text}  →  ${fix.text}`);
      return fix.text;
    }
    return claim.text;
  });
  return { text: lines.join(" "), fixesApplied: fixed };
}
