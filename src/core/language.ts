/**
 * Language detection and claim splitting.
 * Devanagari (U+0900–U+097F) => Hindi; a Hinglish word list => Hinglish;
 * otherwise English. Splitting is on sentence ends, including the Hindi
 * danda (।), keeping parts of 18+ characters.
 */
import type { Claim, Language } from "../types.js";
import { normalizeDigits } from "./matching.js";

const DEVANAGARI = /[\u0900-\u097F]/;
const HINGLISH_WORDS = new Set([
  "hai", "mein", "ka", "ki", "ke", "ko", "aur", "ye", "yeh",
  "hota", "milta", "chahiye", "bahut", "sabse",
]);

export function detectLanguage(text: string): Language {
  if (DEVANAGARI.test(text)) return "Hindi (Devanagari) + mixed";
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  if (words.some((w) => HINGLISH_WORDS.has(w))) return "Hinglish";
  return "English";
}

/** Split pasted text into claims. Parts shorter than 18 chars are dropped. */
export function splitClaims(text: string): Claim[] {
  const normalised = text.replace(/\s+/g, " ").trim();
  if (!normalised) return [];
  const parts = normalised.split(/(?<=[.!?।])\s+/);
  return parts
    .map((p) => p.trim())
    .filter((p) => p.length >= 18)
    .map((p) => ({ text: p, language: detectLanguage(p) }));
}

const DOI_RE = /10\.\d{4,9}\/[^\s)"]+/i;
const CITATION_RE =
  /\((?:[^)]*?)(\d{4})(?:[^)]*)\)|10\.\d{4,9}\/[^\s)"]+|https?:\/\/\S+|www\.\S+|\[\d+\]/i;

export interface ExtractedCitations {
  /** Any DOI found in the claim, or null. */
  doi: string | null;
  /** First 4-digit year inside a parenthetical citation, or null. */
  citationYear: number | null;
  /** Whether the claim carries any citation at all. */
  hasCitation: boolean;
  /** Whether the claim mentions a registry-known source. */
  registryKnown: boolean;
}

export function extractCitations(text: string, registry: string[]): ExtractedCitations {
  // Devanagari digits first: a Hindi citation "(वर्मा, २०२८)" carries the
  // same year as "(Verma, 2028)" and must be read the same way.
  const digits = normalizeDigits(text);
  const doiMatch = DOI_RE.exec(digits);
  const parenYear = /\((?:[^)]*?)(\d{4})(?:[^)]*)\)/.exec(digits);
  const lower = text.toLowerCase();
  return {
    doi: doiMatch ? doiMatch[0] : null,
    citationYear: parenYear && parenYear[1] ? Number(parenYear[1]) : null,
    hasCitation: CITATION_RE.test(digits),
    registryKnown: registry.some((source) => lower.includes(source)),
  };
}

/** True when the claim contains a number, amount or date-like token. */
export function hasNumericToken(text: string): boolean {
  return /₹|lakh|crore|लाख|करोड़|\d|[०-९]/.test(text);
}
