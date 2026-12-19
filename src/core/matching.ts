/**
 * Shared matching helpers — the accuracy layer.
 *
 * Used by checker.ts and fixer.ts so both pick the same fact-base entry.
 *
 * Rules:
 * - Normalise before matching: lower-case, Devanagari digits -> ASCII,
 *   लाख -> lakh, करोड़ -> crore, हजार -> thousand, hyphens -> space
 *   (so "PM-KISAN" and "PM KISAN" match the same key).
 * - Short single-word keys (gst, upi, rbi, nep, g20, bhim) match whole
 *   words only — "nep" must never match "Nepal".
 * - Amounts are parsed to rupees and compared numerically, never as
 *   substrings — "₹15 lakh" must not match "₹5 lakh", and "₹1,50,000"
 *   must not match "₹50,000". Indian comma grouping is handled.
 * - Years are taken outside parenthetical citations, so a "(PIB, 2024)"
 *   citation year is never mistaken for the claim's year.
 */
import type { FactEntry } from "../types.js";
import { KB } from "../data/factBase.js";

export const DEV_DIGITS: Record<string, string> = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

/** Devanagari digits -> ASCII, leaving everything else untouched. */
export function normalizeDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => DEV_DIGITS[d] ?? d);
}

/**
 * Spelled-out number words (Hindi + Hinglish). Only converted when they
 * directly precede an amount unit (lakh / crore / thousand), so ordinary
 * words that double as numbers — "do", "char", "एक" — are never rewritten
 * in normal sentences: "dus lakh" -> "10 lakh", "पचास लाख" -> "50 lakh".
 */
const NUMBER_WORDS: Record<string, number> = {
  // Hindi (Devanagari)
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पाँच": 5, "पांच": 5, "छह": 6, "छः": 6,
  "सात": 7, "आठ": 8, "नौ": 9, "दस": 10, "ग्यारह": 11, "बारह": 12, "तेरह": 13,
  "चौदह": 14, "पंद्रह": 15, "सोलह": 16, "सत्रह": 17, "अठारह": 18, "उन्नीस": 19,
  "बीस": 20, "पच्चीस": 25, "तीस": 30, "चालीस": 40, "पचास": 50, "साठ": 60,
  "सत्तर": 70, "अस्सी": 80, "नब्बे": 90, "सौ": 100,
  // Hinglish (Roman Hindi)
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6,
  chhah: 6, saat: 7, aath: 8, nau: 9, dus: 10, das: 10, gyarah: 11, barah: 12,
  terah: 13, chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18,
  unnees: 19, bees: 20, pachis: 25, pachchis: 25, tees: 30, chalis: 40,
  pachas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90, sau: 100,
};

const NUMBER_WORD_RE = new RegExp(
  `(^|\\s)(${Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).join("|")})\\s+(lakh|crore|thousand)\\b`,
  "g",
);

export function normalizeClaimText(text: string): string {
  let s = text.toLowerCase();
  s = normalizeDigits(s);
  s = s.replace(/लाख/g, "lakh").replace(/करोड़/g, "crore").replace(/करोड/g, "crore");
  s = s.replace(/हज़ार/g, "thousand").replace(/हजार/g, "thousand");
  s = s.replace(/\b(hazaar|hazar)\b/g, "thousand");
  s = s.replace(NUMBER_WORD_RE, (_m, pre: string, word: string, unit: string) =>
    `${pre}${NUMBER_WORDS[word]} ${unit}`);
  s = s.replace(/[-–—]/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Whole-word match for short ASCII keys; phrase match otherwise. */
export function keyMatches(normalized: string, key: string): boolean {
  const k = normalizeClaimText(key);
  if (!k) return false;
  const isDevanagari = /[\u0900-\u097F]/.test(k);
  const isSingleAsciiWord = /^[a-z0-9]+$/.test(k);
  if (isSingleAsciiWord && !isDevanagari) {
    return new RegExp(`\\b${escapeRegExp(k)}\\b`).test(normalized);
  }
  return normalized.includes(k);
}

export function findKbMatch(normalized: string): FactEntry | null {
  let best: FactEntry | null = null;
  let bestKeyLen = 0;
  for (const entry of KB) {
    const allKeysPresent = entry.keys.every((k) => keyMatches(normalized, k));
    if (!allKeysPresent) continue;
    const keyLen = entry.keys.join(" ").length;
    if (keyLen > bestKeyLen) {
      best = entry;
      bestKeyLen = keyLen;
    }
  }
  return best;
}

const UNIT_MULTIPLIERS: Record<string, number> = {
  lakh: 100_000,
  crore: 10_000_000,
  thousand: 1_000,
  million: 1_000_000,
  billion: 1_000_000_000,
};

function toRupees(numStr: string, unit?: string): number {
  const n = Number(numStr.replace(/,/g, ""));
  if (!Number.isFinite(n)) return NaN;
  return unit ? n * (UNIT_MULTIPLIERS[unit] ?? 1) : n;
}

/** Parse one fact-base value token into rupees, or null if it is not an amount. */
export function parseAmountValue(value: string): number | null {
  const v = normalizeClaimText(value);
  const m = /(\d[\d,]*\.?\d*)\s*(lakh|crore|thousand|million|billion)?/.exec(v);
  if (!m || !m[1]) return null;
  // A bare 4-digit number is a year, not an amount, unless it has ₹/Rs or commas.
  const hasAmountMarker = /₹|rs\.?|lakh|crore|thousand|million|billion|,/.test(v);
  if (!hasAmountMarker && /^\d{4}$/.test(m[1])) return null;
  const rupees = toRupees(m[1], m[2]);
  return Number.isFinite(rupees) ? rupees : null;
}

export interface ExpectedNumbers {
  amounts: number[];
  years: number[];
  /** Non-numeric value tokens (place names, "free", ...) that prove the claim. */
  phrases: string[];
}

/** Split a fact-base entry's values into amounts, years and phrases. */
export function expectedNumbers(entry: FactEntry): ExpectedNumbers {
  const amounts: number[] = [];
  const years: number[] = [];
  const phrases: string[] = [];
  for (const value of entry.values) {
    const v = normalizeClaimText(value);
    const asYear = Number(v);
    if (/^\d{4}$/.test(v) && asYear >= 1900 && asYear <= 2100) {
      years.push(asYear);
      continue;
    }
    // "100 days" / "12-digit" / "10 saal" / "10 साल" are numeric-detail
    // phrases, not bare amounts — they are compared unit-by-unit in
    // numericUnitCheck(), never as rupees.
    if (/day|digit|din|दिन|अंक|saal|साल|वर्ष|years?\b/.test(v)) {
      phrases.push(v);
      continue;
    }
    const amount = parseAmountValue(value);
    if (amount !== null) {
      amounts.push(amount);
      continue;
    }
    phrases.push(v);
  }
  return { amounts, years, phrases };
}

export interface ClaimNumbers {
  amounts: number[];
  years: number[];
  /** "₹4–6 lakh" / "between ₹5 and ₹10 lakh" ranges, in rupees. */
  ranges: Array<{ low: number; high: number }>;
}

/** Amounts and years actually stated in a claim (citation years excluded). */
export function extractClaimNumbers(text: string): ClaimNumbers {
  const stripped = text.replace(/\([^)]*\)/g, " ");
  const normalized = normalizeClaimText(stripped);
  const amounts: number[] = [];
  const years: number[] = [];
  const ranges: Array<{ low: number; high: number }> = [];

  // Ranges are extracted BEFORE hyphen normalisation — "₹4-6 lakh"
  // becomes "₹4 6 lakh" once hyphens are turned into spaces.
  const rangeText = normalizeDigits(stripped.toLowerCase())
    .replace(/लाख/g, "lakh")
    .replace(/करोड़/g, "crore")
    .replace(/करोड/g, "crore")
    .replace(/हज़ार/g, "thousand")
    .replace(/हजार/g, "thousand")
    .replace(/\b(hazaar|hazar)\b/g, "thousand");

  const rangeRe =
    /(?:₹|rs\.?)?\s*(\d[\d,]*\.?\d*)\s*(lakh|crore|thousand|million|billion)?\s*(?:-|–|to)\s*(?:₹|rs\.?)?\s*(\d[\d,]*\.?\d*)\s*(lakh|crore|thousand|million|billion)?/g;
  let rm: RegExpExecArray | null;
  while ((rm = rangeRe.exec(rangeText)) !== null) {
    const unit = rm[2] ?? rm[4];
    const low = toRupees(rm[1] as string, unit);
    const high = toRupees(rm[3] as string, unit);
    if (Number.isFinite(low) && Number.isFinite(high) && low < high) {
      ranges.push({ low, high });
    }
  }
  const betweenRe =
    /between\s+(?:₹|rs\.?)?\s*(\d[\d,]*\.?\d*)\s*(lakh|crore|thousand|million|billion)?\s+and\s+(?:₹|rs\.?)?\s*(\d[\d,]*\.?\d*)\s*(lakh|crore|thousand|million|billion)?/g;
  while ((rm = betweenRe.exec(rangeText)) !== null) {
    const unit = rm[2] ?? rm[4];
    const low = toRupees(rm[1] as string, unit);
    const high = toRupees(rm[3] as string, unit);
    if (Number.isFinite(low) && Number.isFinite(high) && low < high) {
      ranges.push({ low, high });
    }
  }

  const amountRe =
    /(?:₹|rs\.?)\s*(\d[\d,]*\.?\d*)\s*(lakh|crore|thousand|million|billion)?|(\d[\d,]*\.?\d*)\s+(lakh|crore|thousand|million|billion)\b/g;
  let am: RegExpExecArray | null;
  while ((am = amountRe.exec(normalized)) !== null) {
    const numStr = (am[1] ?? am[3]) as string;
    const unit = am[2] ?? am[4];
    const rupees = toRupees(numStr, unit);
    if (Number.isFinite(rupees)) amounts.push(rupees);
  }

  const yearRe = /\b(19|20)\d{2}\b/g;
  let ym: RegExpExecArray | null;
  while ((ym = yearRe.exec(normalized)) !== null) {
    years.push(Number(ym[0]));
  }
  return { amounts, years, ranges };
}

const APPROX_WORDS =
  /\b(around|about|approximately|approx\.?|roughly|nearly|almost|close to|lagbhag|kareeb|~)\b|लगभग|करीब|आस पास|aas paas/;

/** True when the claim hedges its number ("around", "about", "approximately", ...). */
export function isApproximate(text: string): boolean {
  return APPROX_WORDS.test(normalizeClaimText(text));
}

/**
 * Numeric-detail values: a number tied to a unit word — "100 days /
 * 100 din / 100 दिन" (MGNREGA), "12 digit / 12 अंक" (Aadhaar),
 * "10 saal / 10 साल" (Sukanya eligibility age). These are not rupee
 * amounts or years, so the amount/year comparison never sees them;
 * without this check a claim stating "200 din" or "16 digit" would
 * fall through to topic-plus-citation "Supported".
 */
const UNIT_GROUPS: Record<string, string> = {
  day: "day", days: "day", din: "day", "दिन": "day",
  digit: "digit", digits: "digit", "अंक": "digit",
  saal: "year-age", "साल": "year-age", "वर्ष": "year-age",
  year: "year-age", years: "year-age",
};

export interface NumericUnit {
  value: number;
  group: string;
}

/** Number+unit pairs in already-normalised text. */
export function extractNumericUnits(normalized: string): NumericUnit[] {
  const out: NumericUnit[] = [];
  const re = /(\d[\d,]*)\s*(days?|din|दिन|digits?|अंक|saal|साल|वर्ष|years?)(?![a-z])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(normalized)) !== null) {
    const group = UNIT_GROUPS[m[2] as string];
    const value = Number((m[1] as string).replace(/,/g, ""));
    if (group && Number.isFinite(value)) out.push({ value, group });
  }
  return out;
}

/**
 * Compare a claim's numeric-detail values against the fact entry's
 * phrase values: "match" when a same-unit value agrees, "mismatch"
 * when the claim states a different value for a unit the entry
 * specifies, null when the entry specifies no such unit or the claim
 * states none.
 */
export function numericUnitCheck(
  expectedPhrases: string[],
  normalizedClaim: string,
): "match" | "mismatch" | null {
  const expected = expectedPhrases.flatMap((p) => extractNumericUnits(p));
  if (expected.length === 0) return null;
  const groups = new Set(expected.map((e) => e.group));
  const stated = extractNumericUnits(normalizedClaim).filter((u) => groups.has(u.group));
  if (stated.length === 0) return null;
  const agrees = stated.some((u) =>
    expected.some((e) => e.group === u.group && e.value === u.value),
  );
  return agrees ? "match" : "mismatch";
}

/** True when two rupee amounts agree to within 0.1% (exact, allowing formatting). */
export function amountsEqual(a: number, b: number): boolean {
  if (a === b) return true;
  const denom = Math.max(Math.abs(a), Math.abs(b), 1);
  return Math.abs(a - b) / denom < 0.001;
}
