/**
 * The 3-layer check — core/checker.ts. Pure function, no DOM, no network.
 *
 * Layer 1 — deterministic rules first, in this exact order:
 *   1. DOI prefix 10.9999 / 10.0000  -> Fabricated citation, 96%
 *   2. ".fake" / invented-journal / example domain -> Fabricated, 94–95%
 *   3. Citation year > 2026          -> Fabricated citation, 93%
 *   4. Malformed DOI                 -> Fabricated citation, 90%
 *   5. Fact-base match (longest key wins; multi-key entries need every
 *      key; short keys match whole words only — see matching.ts):
 *      - contradicts token present   -> Contradicted, 92%, correct value shown
 *      - correct value present       -> Supported, 95% with a cited source,
 *                                       90% with an uncited citation,
 *                                       82% with no citation at all
 *      - range includes the value    -> Supported (same confidence ladder)
 *      - close-but-not-exact amount/year with "around/about"
 *                                     -> Could not verify, 50% (never Contradicted)
 *      - numeric token, no right value -> Contradicted, 92%, correct value shown
 *      - citation + topic match      -> Supported, 78%
 *      - topic match, no value/source -> Unsupported, 60%
 * Layer 2 — retrieval-grounded judgement: in the full prototype a judge model
 * must quote the retrieved passage before calling a claim Supported. This
 * demo runs layer 1 locally; layer 2 is Round 2 work.
 * Layer 3 — honest verdicts only. A factual claim with no source is
 * never marked Supported, and a claim outside the fact base is
 * "Could not verify" — never "Unsupported", which would imply it was
 * checked and found wanting.
 */
import type { Claim, FactEntry, Verdict, VerdictLabel } from "../types.js";
import { INVENTED_JOURNALS, KB, REGISTRY } from "../data/factBase.js";
import {
  classifyAuthor,
  type AuthorTrust,
} from "../collect/verified.js";
import { extractCitations, hasNumericToken } from "./language.js";
import {
  amountsEqual,
  expectedNumbers,
  extractClaimNumbers,
  findKbMatch,
  isApproximate,
  keyMatches,
  normalizeClaimText,
  numericUnitCheck,
} from "./matching.js";

const CURRENT_YEAR = 2026;

function verdict(
  label: VerdictLabel,
  confidence: number,
  why: string,
  evidence: string,
): Verdict {
  return { label, confidence, why, evidence, fix: null };
}

function evidenceWithSource(entry: FactEntry): string {
  const base = entry.fact;
  if (entry.source) {
    return entry.sourceUrl ? `${base} Source: ${entry.source} — ${entry.sourceUrl}` : `${base} Source: ${entry.source}`;
  }
  return base;
}

/** Confidence for a Supported verdict: evidence strength, not a flat number. */
function supportedConfidence(cites: { hasCitation: boolean; registryKnown: boolean }): number {
  if (cites.hasCitation && cites.registryKnown) return 95;
  if (cites.hasCitation) return 90;
  return 82;
}

function contradicted(entry: FactEntry, detail: string): Verdict {
  return verdict(
    "Contradicted",
    92,
    `${detail} The correct value is: ${entry.fact}`,
    evidenceWithSource(entry),
  );
}

export function checkClaim(claim: Claim): Verdict {
  const text = claim.text;
  const lower = text.toLowerCase();
  const normalized = normalizeClaimText(text);
  const cites = extractCitations(text, REGISTRY);

  // Layer 1a — unregistered DOI prefix.
  if (cites.doi && (/^10\.9999\//i.test(cites.doi) || /^10\.0000\//i.test(cites.doi))) {
    return verdict(
      "Fabricated citation",
      96,
      "The DOI prefix in this citation is not a registered publisher prefix — this DOI cannot resolve to a real paper.",
      cites.doi,
    );
  }

  // Layer 1b — .fake domain, example domain, or an invented journal title.
  const fakeDomain = text.match(/\S*\.fake\S*/i)?.[0] ?? null;
  if (fakeDomain) {
    return verdict(
      "Fabricated citation",
      95,
      "The cited domain ends in .fake — it is not a real publication or source.",
      fakeDomain,
    );
  }
  const exampleDomain = text.match(/(?:https?:\/\/)?(?:www\.)?example\.(?:com|org|net|fake)\S*/i)?.[0] ?? null;
  if (exampleDomain) {
    return verdict(
      "Fabricated citation",
      95,
      "The cited domain is example.com / example.org — a reserved placeholder domain, not a real source.",
      exampleDomain,
    );
  }
  const inventedJournal = INVENTED_JOURNALS.find((j) => lower.includes(j));
  if (inventedJournal) {
    return verdict(
      "Fabricated citation",
      94,
      `The cited journal "${inventedJournal}" does not exist — it is an invented journal title.`,
      inventedJournal,
    );
  }

  // Layer 1c — future-dated citation.
  if (cites.citationYear !== null && cites.citationYear > CURRENT_YEAR) {
    return verdict(
      "Fabricated citation",
      93,
      `The citation is dated ${cites.citationYear} — in the future.`,
      String(cites.citationYear),
    );
  }

  // Layer 1d — malformed DOI (mentions a DOI but it does not match 10.xxxx/...).
  // The Hindi label डीओआई counts the same as "DOI".
  if (/(?:doi|डीओआई)\s*:/i.test(text) && !cites.doi) {
    return verdict(
      "Fabricated citation",
      90,
      "The DOI in this citation is malformed — it does not follow the 10.xxxx/... format a real DOI uses.",
      "",
    );
  }
  if (/10\.\d/i.test(text) && !cites.doi) {
    return verdict(
      "Fabricated citation",
      90,
      "The DOI in this citation is malformed — it does not follow the 10.xxxx/... format a real DOI uses.",
      "",
    );
  }

  // Layer 1e — fact-base match, with digit-aware amount/year comparison.
  const entry = findKbMatch(normalized);
  if (entry) {
    const evidence = evidenceWithSource(entry);
    if (entry.contradicts?.some((token) => keyMatches(normalized, token))) {
      return contradicted(entry, `The claim names a place or detail the fact base contradicts for ${entry.label}.`);
    }

    const expected = expectedNumbers(entry);
    const claimNums = extractClaimNumbers(text);
    const approx = isApproximate(text);

    // A value token that is a phrase ("free", "New Delhi", "100 days",
    // "12-digit") — string match is safe here because the unit/word follows.
    // Pure amounts/years are NEVER matched as substrings: "₹15 lakh"
    // contains "5 lakh" as text, and "₹5.5 lakh" contains "5 lakh" —
    // both are compared numerically instead (amountMatch / yearMatch).
    // Numeric-detail values ("100 din", "16 digit", "18 saal") are neither
    // amounts nor years: a different stated value for a unit the entry
    // specifies contradicts it, even alongside a correct year/amount.
    const unitCheck = numericUnitCheck(expected.phrases, normalized);
    if (unitCheck === "mismatch") {
      return contradicted(
        entry,
        `The claim gives a numeric detail (days / digits / age) that does not match the fact base for ${entry.label}.`,
      );
    }
    const phrasePresent =
      unitCheck === "match" || expected.phrases.some((p) => normalized.includes(p));
    const amountMatch = expected.amounts.some((exp) =>
      claimNums.amounts.some((got) => amountsEqual(got, exp)),
    );
    const yearMatch = expected.years.some((exp) => claimNums.years.includes(exp));
    const rangeMatch = expected.amounts.some((exp) =>
      claimNums.ranges.some((r) => exp >= r.low && exp <= r.high),
    );

    if (amountMatch || yearMatch || rangeMatch || phrasePresent) {
      return verdict(
        "Supported",
        supportedConfidence(cites),
        `Matches the fact base for ${entry.label}${cites.hasCitation ? " with a citation" : " (no citation given, so confidence is lower)"}.`,
        evidence,
      );
    }

    // Close-but-not-exact with an approximation hedge: do not contradict.
    if (approx) {
      const closeAmount = expected.amounts.some((exp) =>
        claimNums.amounts.some((got) => Math.abs(got - exp) / Math.max(exp, 1) <= 0.2),
      );
      const closeYear = expected.years.some((exp) =>
        claimNums.years.some((got) => Math.abs(got - exp) <= 2),
      );
      if (closeAmount || closeYear) {
        return verdict(
          "Could not verify",
          50,
          `The claim says "around" / "about" a value close to the fact base for ${entry.label}, but not the exact value — it needs a human check, so it is not marked Contradicted.`,
          evidence,
        );
      }
    }

    // A stated number/amount/date that does not match the fact base.
    const hasCheckableNumber =
      claimNums.amounts.length > 0 || claimNums.years.length > 0 || claimNums.ranges.length > 0;
    if (hasCheckableNumber && (expected.amounts.length > 0 || expected.years.length > 0)) {
      return contradicted(
        entry,
        `The claim gives a number, amount or date that does not match the fact base for ${entry.label}.`,
      );
    }
    if (hasNumericToken(text) && expected.phrases.includes("free")) {
      return contradicted(
        entry,
        `The claim gives a fee for ${entry.label}, but the fact base says it is free.`,
      );
    }
    // Any other number in the claim is not a checkable value for this
    // entry (e.g. "500 delegates") — do not contradict on it.
    if (cites.hasCitation) {
      return verdict(
        "Supported",
        78,
        `The topic matches ${entry.label} and the claim carries a citation, but no checkable value was given.`,
        evidence,
      );
    }
    return verdict(
      "Unsupported",
      60,
      `The topic matches ${entry.label}, but the claim gives no checkable value and no source.`,
      evidence,
    );
  }

  // Layer 1f — fallbacks. Never guess: no fact-base match means no support.
  // No fact found is "Could not verify", not "Unsupported".
  if (cites.hasCitation) {
    if (cites.registryKnown) {
      return verdict(
        "Could not verify",
        45,
        "The citation names a known source, but the claim is outside the fact base, so it cannot be checked automatically.",
        "",
      );
    }
    return verdict(
      "Could not verify",
      40,
      "The citation names an unknown source and the claim is outside the fact base, so it cannot be checked automatically.",
      "",
    );
  }
  return verdict(
    "Could not verify",
    50,
    "No matching fact was found in the fact base, so this claim cannot be checked automatically — it is not marked Unsupported, because that would imply it was checked and found wanting.",
    "",
  );
}

/** Check a whole pasted passage: split into claims, check each one. */
export function checkText(claims: Claim[]): Verdict[] {
  return claims.map((c) => checkClaim(c));
}

/**
 * Verified-first check — checkClaimWithAuthor().
 *
 * The fact check still decides every verdict; author trust only moves
 * the bar:
 * - Unverified / influencer author + a "Supported" that rests only on a
 *   topic + citation (78%, no checkable value) -> Could not verify.
 *   An influencer alone is never Supported on author trust alone.
 * - Unverified / influencer author + a fact-matched Supported (82/90/95%)
 *   stays Supported, but the note says it was checked against a verified
 *   source, not on the author's word.
 * - Verified govt author + a fact-matched Supported -> 95% (high
 *   confidence): a verified official account stating a fact the fact
 *   base confirms.
 * - Contradicted / Fabricated are NEVER changed by the author — a govt
 *   account stating a wrong value is still Contradicted.
 * Plain checkClaim() is untouched, so the frozen benchmark is unchanged.
 */
export function checkClaimWithAuthor(
  claim: Claim,
  author: string | null | undefined,
  platform?: string,
  opts?: { verifiedBadge?: boolean },
): Verdict {
  const trust: AuthorTrust = classifyAuthor(author, platform, opts);
  const base = checkClaim(claim);
  const withAuthor: Verdict = {
    ...base,
    authorTier: trust.tier,
    isVerifiedGovt: trust.isVerifiedGovt,
    authorNote: trust.note,
  };
  if (base.label === "Supported" && trust.tier === "unverified") {
    // Topic-only support (78%) has no checkable value — an unverified
    // author cannot carry it. Fact-matched support (82+) stands on the
    // verified fact, not on the author.
    if (base.confidence < 82) {
      return {
        ...withAuthor,
        label: "Could not verify",
        confidence: 50,
        why: `${base.why} And the author is unverified — an influencer claim alone is never Supported without a checkable verified fact, so this needs a human check against an official source.`,
      };
    }
    return {
      ...withAuthor,
      why: `${base.why} The author is unverified, so this is Supported on the verified fact alone — not on the author's word.`,
    };
  }
  if (base.label === "Supported" && trust.isVerifiedGovt && base.confidence < 95) {
    return {
      ...withAuthor,
      confidence: 95,
      why: `${base.why} The author is a verified govt / official account and the fact base confirms the claim.`,
    };
  }
  if (base.label !== "Supported") {
    return {
      ...withAuthor,
      why: `${base.why} ${trust.isVerifiedGovt ? "The author is a verified govt account, but author trust never overrides a fact check." : "Checked against verified govt pages first — the fact check, not the author, decided this."}`,
    };
  }
  return withAuthor;
}

/** Verified-first check for a whole passage. */
export function checkTextWithAuthor(
  claims: Claim[],
  author: string | null | undefined,
  platform?: string,
  opts?: { verifiedBadge?: boolean },
): Verdict[] {
  return claims.map((c) => checkClaimWithAuthor(c, author, platform, opts));
}

/** Trust score: share of Supported claims, as a percentage. */
export function trustScore(verdicts: Verdict[]): number {
  if (verdicts.length === 0) return 0;
  const supported = verdicts.filter((v) => v.label === "Supported").length;
  return Math.round((supported / verdicts.length) * 100);
}

// Re-export for callers that need the shared matcher.
export { KB };
