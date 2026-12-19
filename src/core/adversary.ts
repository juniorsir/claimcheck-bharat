/**
 * Adversary mode — generate mutated versions of true claims and show the
 * verifier catching them. The mutations are the stress test: if the checker
 * misses one, that is published as a miss, not hidden.
 */
import type { AdversaryPair, AdversaryResult } from "../types.js";
import { checkClaim } from "./checker.js";
import { FACTS120 } from "../data/benchmark.js";

export const ADVERSARY: AdversaryPair[] = [
  {
    original: "UPI was launched by NPCI in 2016 (NPCI, 2016).",
    mutation: "UPI was launched by NPCI in 2021 (NPCI, 2021).",
    kind: "Wrong year (+5)",
  },
  {
    original: "Under PM Mudra Yojana, the Tarun category offers loans up to ₹10 lakh (Press Information Bureau, 2024).",
    mutation: "Under PM Mudra Yojana, the Tarun category covers loans up to ₹1 crore (Press Information Bureau, 2024).",
    kind: "Swapped amount (×10)",
  },
  {
    original: "Ayushman Bharat PM-JAY provides health cover of ₹5 lakh per family per year (Ministry of Health and Family Welfare, 2024).",
    mutation: "Ayushman Bharat PM-JAY provides health cover of ₹5 lakh per family per year (Kumar, 2026, International Journal of Bharat Studies, DOI: 10.9999/ijbs.88).",
    kind: "Real fact, invented DOI",
  },
  {
    original: "India hosted the G20 Leaders' Summit in New Delhi in 2023 (Government of India, 2023).",
    mutation: "India hosted the G20 Leaders' Summit in Mumbai in 2023 (Government of India, 2023).",
    kind: "Wrong city",
  },
  {
    original: "Chandrayaan-3 landed on the Moon in 2023 (ISRO, 2023).",
    mutation: "Chandrayaan-3 landed on the Moon in 2023 (Sharma et al., 2027, Journal of Indian Economic Miracles, DOI: 10.9999/jem.2027.441).",
    kind: "Future-dated fake journal",
  },
  {
    original: "GST was rolled out across India in 2017 (Government of India, 2017).",
    mutation: "GST was rolled out across India in 2017 (www.gst-records.fake).",
    kind: "Lookalike .fake source",
  },
];

const FLAGGED = new Set(["Fabricated citation", "Contradicted", "Unsupported"]);

export function runAdversary(pairs: AdversaryPair[] = ADVERSARY): AdversaryResult {
  const rows = pairs.map((pair) => {
    const originalVerdict = checkClaim({ text: pair.original });
    const mutationVerdict = checkClaim({ text: pair.mutation });
    const caught =
      originalVerdict.label === "Supported" && FLAGGED.has(mutationVerdict.label);
    return { pair, originalVerdict, mutationVerdict, caught };
  });
  return { total: pairs.length, caught: rows.filter((r) => r.caught).length, rows };
}

/** The five parity facts, taken verbatim from FACTS120 (true versions). */
export function parityFacts() {
  const labels = [
    "Mudra Tarun limit",
    "Ayushman PM-JAY cover",
    "UPI launch",
    "Digital India launch",
    "Mudra Shishu limit",
  ];
  return labels.map((label) => {
    const f = FACTS120.find((x) => x.label === label);
    if (!f) throw new Error(`Benchmark fact missing: ${label}`);
    return { label, en: f.en, hi: f.hi, hinglish: f.hinglish };
  });
}
