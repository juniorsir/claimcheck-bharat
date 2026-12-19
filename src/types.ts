/**
 * Shared types for ClaimCheck Bharat.
 * Zero guessing: every verdict carries its evidence, and "Could not verify"
 * is a first-class outcome — a claim is never marked Supported without a source.
 */

/** The five honest verdicts. Nothing else is ever returned. */
export type VerdictLabel =
  | "Supported"
  | "Contradicted"
  | "Fabricated citation"
  | "Unsupported"
  | "Could not verify";

export type Language = "English" | "Hindi (Devanagari) + mixed" | "Hinglish";

export type Split = "dev" | "held-out";

/** One claim, split out of pasted text or a video transcript. */
export interface Claim {
  /** The claim text, exactly as split. */
  text: string;
  /** Timestamp label (e.g. "0:42") for video claims; undefined for text. */
  time?: string;
  /** Detected language of the claim. */
  language?: Language;
}

/** A fix for a flagged claim. Null only when the claim is Supported. */
export interface Fix {
  /** The corrected sentence the user can copy. */
  text: string;
  /** One line explaining what changed and why. */
  changed: string;
}

export interface Verdict {
  label: VerdictLabel;
  /** 0-100, always shown to the user. */
  confidence: number;
  /** Plain-language reason. */
  why: string;
  /** Fact-base line the verdict rests on ("" when there is none). */
  evidence: string;
  /** Fix, or null only when the claim is Supported. */
  fix: Fix | null;
  /** Author-trust tier of whoever made the claim — set by
   *  checkClaimWithAuthor(); absent for plain checkClaim() calls. */
  authorTier?: import("./collect/verified.js").AuthorTier;
  /** True only when the author is a verified govt / official account. */
  isVerifiedGovt?: boolean;
  /** Plain-language verified-first note, e.g. "Checked against verified
   *  govt pages first — influencer claim, needs official source". */
  authorNote?: string;
}

/** One entry of the dated fact base. */
export interface FactEntry {
  /** All keys must appear in the claim (lower-case match). Keys are joined with "+". */
  keys: string[];
  /** Value tokens that prove the claim (numbers, years, amounts, "free", ...). */
  values: string[];
  /** Tokens that contradict the entry even when a value matches (e.g. wrong G20 city). */
  contradicts?: string[];
  /** The verified fact, used as evidence and in Fix mode. */
  fact: string;
  /** Short label, shown as "Fact: <label>" in benchmark rows. */
  label: string;
  /** Verified source that publishes this fact (official / primary where possible). */
  source?: string;
  /** URL of the source page. */
  sourceUrl?: string;
}

/** One fact in the frozen benchmark, in four written forms. */
export interface BenchmarkFact {
  label: string;
  /** True claim, English, with a real citation. */
  en: string;
  /** Same claim with the value deliberately made wrong. */
  wrong: string;
  /** True claim, Hindi (Devanagari). Builder's own translation. */
  hi: string;
  /** True claim, Hinglish (Roman Hindi). Builder's own translation. */
  hinglish: string;
}

export type BenchmarkCategory =
  | "Contradicted number/date"
  | "Fabricated citation"
  | "Wrong metadata"
  | "Unsupported claim"
  | "Clean — real citation"
  | "Clean — true claim"
  | "Clean — Hindi/Hinglish";

/** One claim of the frozen 120-claim benchmark. */
export interface BenchmarkClaim {
  text: string;
  language: "en" | "hi" | "hinglish";
  category: BenchmarkCategory;
  /** "planted" claims are errors the checker must catch; "clean" must not be flagged. */
  kind: "planted" | "clean";
  /** Ground-truth verdict the checker should produce. */
  expected: VerdictLabel;
  split: Split;
  fact: string;
}

export interface BenchmarkMiss {
  index: number;
  claim: BenchmarkClaim;
  got: VerdictLabel;
  expected: VerdictLabel;
}

export interface LanguageMetrics {
  language: string;
  total: number;
  planted: number;
  clean: number;
  caught: number;
  falseAlarms: number;
  /** null when the language has no planted claims (recall is n/a there). */
  precision: number | null;
  recall: number | null;
  f1: number | null;
  falseAlarmRate: number | null;
}

export interface BenchmarkResult {
  total: number;
  correct: number;
  accuracy: number;
  caught: number;
  planted: number;
  falseAlarms: number;
  clean: number;
  /** Median milliseconds per claim. */
  medianLatencyMs: number;
  perLanguage: LanguageMetrics[];
  misses: BenchmarkMiss[];
  heldOut: { total: number; correct: number };
}

export interface AdversaryPair {
  original: string;
  mutation: string;
  kind: string;
}

export interface AdversaryResult {
  total: number;
  caught: number;
  rows: Array<{
    pair: AdversaryPair;
    originalVerdict: Verdict;
    mutationVerdict: Verdict;
    caught: boolean;
  }>;
}

export interface ParityFact {
  label: string;
  en: string;
  hi: string;
  hinglish: string;
}

export interface ParityResult {
  total: number;
  agree: number;
  rows: Array<{
    fact: ParityFact;
    verdicts: Record<"en" | "hi" | "hinglish", Verdict>;
    agree: boolean;
  }>;
}

/** One spoken claim from a video transcript, with its timestamp. */
export interface VideoClaim extends Claim {
  time: string;
}

export interface VideoCheckResult {
  total: number;
  supported: number;
  fabricatedOrContradicted: number;
  unsupportedOrUnverified: number;
  /** Supported / total, as a percentage. */
  trustScore: number;
  rows: Array<{ claim: VideoClaim; verdict: Verdict }>;
}
