/**
 * The frozen 120-claim benchmark (v2).
 *
 * 120 claims: 60 planted / 60 clean. Planted: 15 fabricated citations,
 * 15 wrong metadata, 15 contradicted numbers/dates, 15 unsupported claims.
 * Clean: real citations, true claims, Hindi/Hinglish versions.
 * Split: 90 development / 30 held-out (never used while tuning thresholds).
 *
 * Construction is deterministic: seeded shuffle (seed 42, LCG), split assigned
 * after shuffle — index % 4 === 3 is held-out. The set is frozen: do not edit
 * claims to make the numbers look better. Misses are published, not hidden.
 *
 * Hindi/Hinglish items are the builder's own translations, not professional
 * translations. Clean Hindi/Hinglish claims are concentrated in the clean
 * split, so per-language recall is n/a for Hindi/Hinglish in this frozen set
 * (planted claims are English-only) — read per-language recall from the
 * parity probe instead.
 */
import type { BenchmarkClaim, BenchmarkFact, VerdictLabel } from "../types.js";

export const FACTS120: BenchmarkFact[] = [
  {
    label: "Mudra Shishu limit",
    en: "Under PM Mudra Yojana, the Shishu category offers loans up to ₹50,000 (Press Information Bureau, 2024).",
    wrong: "Under PM Mudra Yojana, the Shishu category offers loans up to ₹5 lakh (Press Information Bureau, 2024).",
    hi: "मुद्रा योजना में शिशु श्रेणी के तहत ₹50,000 तक का लोन मिलता है (Press Information Bureau, 2024)।",
    hinglish: "Mudra Yojana mein Shishu category mein ₹50,000 tak ka loan milta hai (Press Information Bureau, 2024).",
  },
  {
    label: "Mudra Kishore limit",
    en: "Under PM Mudra Yojana, the Kishore category offers loans up to ₹5 lakh (Press Information Bureau, 2024).",
    wrong: "Under PM Mudra Yojana, the Kishore category offers loans up to ₹50 lakh (Press Information Bureau, 2024).",
    hi: "मुद्रा योजना में किशोर श्रेणी के तहत ₹5 लाख तक का लोन मिलता है (Press Information Bureau, 2024)।",
    hinglish: "Mudra Yojana mein Kishore category mein ₹5 lakh tak ka loan milta hai (Press Information Bureau, 2024).",
  },
  {
    label: "Mudra Tarun limit",
    en: "Under PM Mudra Yojana, the Tarun category offers loans up to ₹10 lakh (Press Information Bureau, 2024).",
    wrong: "Under PM Mudra Yojana, the Tarun category offers loans up to ₹1 crore (Press Information Bureau, 2024).",
    hi: "मुद्रा योजना में तरुण श्रेणी के तहत ₹10 लाख तक का लोन मिलता है (Press Information Bureau, 2024)।",
    hinglish: "Mudra Yojana mein Tarun category mein ₹10 lakh tak ka loan milta hai (Press Information Bureau, 2024).",
  },
  {
    label: "Mudra Tarun Plus limit",
    en: "Under PM Mudra Yojana, the Tarun Plus category offers loans up to ₹20 lakh (Press Information Bureau, 2024).",
    wrong: "Under PM Mudra Yojana, the Tarun Plus category offers loans up to ₹2 crore (Press Information Bureau, 2024).",
    hi: "मुद्रा योजना में तरुण प्लस श्रेणी के तहत ₹20 लाख तक का लोन मिलता है (Press Information Bureau, 2024)।",
    hinglish: "Mudra Yojana mein Tarun Plus category mein ₹20 lakh tak ka loan milta hai (Press Information Bureau, 2024).",
  },
  {
    label: "Ayushman PM-JAY cover",
    en: "Ayushman Bharat PM-JAY provides health cover of ₹5 lakh per family per year (Ministry of Health and Family Welfare, 2024).",
    wrong: "Ayushman Bharat PM-JAY provides health cover of ₹10 lakh per family per year (Ministry of Health and Family Welfare, 2024).",
    hi: "आयुष्मान भारत PM-JAY में हर परिवार को साल का ₹5 लाख का health cover मिलता है (Ministry of Health and Family Welfare, 2024)।",
    hinglish: "Ayushman Bharat PM-JAY mein har parivar ko saal ka ₹5 lakh ka health cover milta hai (Ministry of Health and Family Welfare, 2024).",
  },
  {
    label: "Udyam fee",
    en: "Udyam Registration for MSMEs is completely free on the official portal (Ministry of MSME, 2024).",
    wrong: "Udyam Registration requires a processing fee of ₹999 on the official portal (Ministry of MSME, 2024).",
    hi: "MSME के लिए उद्यम पंजीकरण आधिकारिक पोर्टल पर पूरी तरह मुफ्त है (Ministry of MSME, 2024)।",
    hinglish: "MSME ke liye Udyam Registration official portal par bilkul free hai (Ministry of MSME, 2024).",
  },
  {
    label: "Digital India launch",
    en: "Digital India was launched in 2015 to promote digital infrastructure (Government of India, 2015).",
    wrong: "Digital India was launched in 2019 to promote digital infrastructure (Government of India, 2019).",
    hi: "Digital India की शुरुआत 2015 में हुई थी (Government of India, 2015)।",
    hinglish: "Digital India ki shuruaat 2015 mein hui thi (Government of India, 2015).",
  },
  {
    label: "Chandrayaan-3 landing",
    en: "Chandrayaan-3 landed on the Moon in 2023 (ISRO, 2023).",
    wrong: "Chandrayaan-3 landed on the Moon in 2019 (ISRO, 2019).",
    hi: "Chandrayaan-3 ने 2023 में चंद्रमा पर landing की थी (ISRO, 2023)।",
    hinglish: "Chandrayaan-3 ne 2023 mein Moon par landing ki thi (ISRO, 2023).",
  },
  {
    label: "UPI launch",
    en: "UPI was launched by NPCI in 2016 (NPCI, 2016).",
    wrong: "UPI was launched by NPCI in 2021 (NPCI, 2021).",
    hi: "UPI को NPCI ने 2016 में launch किया था (NPCI, 2016)।",
    hinglish: "UPI ko NPCI ne 2016 mein launch kiya tha (NPCI, 2016).",
  },
  {
    label: "Swachh Bharat launch",
    en: "Swachh Bharat Mission was launched in 2014 (Government of India, 2014).",
    wrong: "Swachh Bharat Mission was launched in 2020 (Government of India, 2020).",
    hi: "Swachh Bharat Mission की शुरुआत 2014 में हुई थी (Government of India, 2014)।",
    hinglish: "Swachh Bharat Mission ki shuruaat 2014 mein hui thi (Government of India, 2014).",
  },
  {
    label: "GST rollout",
    en: "GST was rolled out across India in 2017 (Government of India, 2017).",
    wrong: "GST was rolled out across India in 2019 (Government of India, 2019).",
    hi: "GST भारत में 2017 में लागू हुआ था (Government of India, 2017)।",
    hinglish: "GST Bharat mein 2017 mein lagu hua tha (Government of India, 2017).",
  },
  {
    label: "NEP approval",
    en: "The National Education Policy was approved in 2020 (NCERT, 2020).",
    wrong: "The National Education Policy was approved in 2015 (NCERT, 2015).",
    hi: "राष्ट्रीय शिक्षा नीति 2020 में स्वीकृत हुई थी (NCERT, 2020)।",
    hinglish: "National Education Policy 2020 mein approve hui thi (NCERT, 2020).",
  },
  {
    label: "G20 summit",
    en: "India hosted the G20 Leaders' Summit in New Delhi in 2023 (Government of India, 2023).",
    wrong: "India hosted the G20 Leaders' Summit in Mumbai in 2023 (Government of India, 2023).",
    hi: "भारत ने 2023 में नई दिल्ली में G20 शिखर सम्मेलन की मेजबानी की थी (Government of India, 2023)।",
    hinglish: "India ne 2023 mein New Delhi mein G20 summit host kiya tha (Government of India, 2023).",
  },
  {
    label: "RBI establishment",
    en: "The Reserve Bank of India was established in 1935 (RBI, 1935).",
    wrong: "The Reserve Bank of India was established in 1950 (RBI, 1950).",
    hi: "भारतीय रिज़र्व बैंक की स्थापना 1935 में हुई थी (RBI, 1935)।",
    hinglish: "Reserve Bank of India ki sthapna 1935 mein hui thi (RBI, 1935).",
  },
  {
    label: "Article 370",
    en: "Article 370 was abrogated in 2019 (Government of India, 2019).",
    wrong: "Article 370 was abrogated in 2021 (Government of India, 2021).",
    hi: "धारा 370 को 2019 में हटाया गया था (Government of India, 2019)।",
    hinglish: "Article 370 ko 2019 mein hataya gaya tha (Government of India, 2019).",
  },
];

/** Five invented citations, cycled for planted claims 16–30. None of these exist. */
export const FAKE_CITES: string[] = [
  "(Sharma et al., 2027, Journal of Indian Economic Miracles, DOI: 10.9999/jem.2027.441)",
  "(Kumar, 2026, International Journal of Bharat Studies, DOI: 10.9999/ijbs.88)",
  "(Verma & Rao, 2028, Annals of Future Economics, DOI: 10.9999/afe.2028.12)",
  "(www.global-bharat-report.fake)",
  "(Gupta, 2027, Indian Journal of Policy Miracles, DOI: 10.9999/ijpm.31)",
];

/** Fifteen confident claims with no citation at all (planted 46–60). */
export const UNSUPPORTED120: string[] = [
  "Mudra loans have completely transformed micro-businesses in every district of India.",
  "Ayushman Bharat is the most successful health scheme in the world today.",
  "Udyam Registration guarantees that every MSME will get a bank loan within a week.",
  "Digital India has eliminated the digital divide between cities and villages.",
  "UPI is now the most used payment system on the planet by a huge margin.",
  "Swachh Bharat Mission made every Indian village completely open-defecation free forever.",
  "GST has doubled the income of small traders across the country.",
  "The National Education Policy will make India the top education destination in the world.",
  "Chandrayaan-3 proved that India is now ahead of every other space agency.",
  "The G20 summit brought more foreign investment to India than any event in history.",
  "RBI policies have ensured that inflation will never rise again in India.",
  "Article 370's removal instantly solved every problem in Kashmir.",
  "Government schemes now reach every single eligible citizen without any leakage.",
  "India's digital infrastructure is flawless and never faces outages or fraud.",
  "Every scholarship scheme in India now disburses money on the exact promised date.",
];

function stripCitation(sentence: string): string {
  // Remove the trailing "(Author, Year)" citation, keep the sentence.
  return sentence.replace(/\s*\([^)]*\d{4}[^)]*\)\s*\.?\s*$/, "").trim() + ".";
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/**
 * Deterministic shuffle, seed 42 (LCG), Fisher–Yates — exactly as the demo.
 * Split is assigned after the shuffle: index % 4 === 3 is held-out (30 claims),
 * everything else is dev (90 claims).
 */
export function buildBench(seed = 42): BenchmarkClaim[] {
  const claims: BenchmarkClaim[] = [];
  const expectedContradicted: VerdictLabel = "Contradicted";
  const expectedFabricated: VerdictLabel = "Fabricated citation";
  const expectedUnsupported: VerdictLabel = "Unsupported";
  const expectedSupported: VerdictLabel = "Supported";

  // Planted 1–15: wrong variant of each fact, English, Contradicted number/date.
  FACTS120.forEach((f) => {
    claims.push({
      text: f.wrong,
      language: "en",
      category: "Contradicted number/date",
      kind: "planted",
      expected: expectedContradicted,
      split: "dev",
      fact: f.label,
    });
  });

  // Planted 16–30: true sentence, citation stripped, one fake citation attached.
  FACTS120.forEach((f, i) => {
    const fake = FAKE_CITES[i % FAKE_CITES.length] as string;
    claims.push({
      text: `${stripCitation(f.en)} ${fake}`,
      language: "en",
      category: "Fabricated citation",
      kind: "planted",
      expected: expectedFabricated,
      split: "dev",
      fact: f.label,
    });
  });

  // Planted 31–45: "The official handbook records that " + wrong variant.
  FACTS120.forEach((f) => {
    claims.push({
      text: `The official handbook records that ${lowerFirst(f.wrong)}`,
      language: "en",
      category: "Wrong metadata",
      kind: "planted",
      expected: expectedContradicted,
      split: "dev",
      fact: f.label,
    });
  });

  // Planted 46–60: unsupported claims, no citation.
  UNSUPPORTED120.forEach((text, i) => {
    claims.push({
      text,
      language: "en",
      category: "Unsupported claim",
      kind: "planted",
      expected: expectedUnsupported,
      split: "dev",
      fact: FACTS120[i % FACTS120.length]?.label ?? "General",
    });
  });

  // Clean 61–75: true English claims as-is.
  FACTS120.forEach((f) => {
    claims.push({
      text: f.en,
      language: "en",
      category: "Clean — real citation",
      kind: "clean",
      expected: expectedSupported,
      split: "dev",
      fact: f.label,
    });
  });

  // Clean 76–80: "According to official records, " + true claim (facts 11–15).
  FACTS120.slice(10).forEach((f) => {
    claims.push({
      text: `According to official records, ${lowerFirst(f.en)}`,
      language: "en",
      category: "Clean — real citation",
      kind: "clean",
      expected: expectedSupported,
      split: "dev",
      fact: f.label,
    });
  });

  // Clean 81–95: "Official records state that " + true claim (all 15).
  FACTS120.forEach((f) => {
    claims.push({
      text: `Official records state that ${lowerFirst(f.en)}`,
      language: "en",
      category: "Clean — true claim",
      kind: "clean",
      expected: expectedSupported,
      split: "dev",
      fact: f.label,
    });
  });

  // Clean 96–100: "It is a matter of record that " + true claim (facts 6–10).
  FACTS120.slice(5, 10).forEach((f) => {
    claims.push({
      text: `It is a matter of record that ${lowerFirst(f.en)}`,
      language: "en",
      category: "Clean — true claim",
      kind: "clean",
      expected: expectedSupported,
      split: "dev",
      fact: f.label,
    });
  });

  // Clean 101–110: Hindi true claims (facts 1–10).
  FACTS120.slice(0, 10).forEach((f) => {
    claims.push({
      text: f.hi,
      language: "hi",
      category: "Clean — Hindi/Hinglish",
      kind: "clean",
      expected: expectedSupported,
      split: "dev",
      fact: f.label,
    });
  });

  // Clean 111–120: Hinglish true claims (facts 1–10).
  FACTS120.slice(0, 10).forEach((f) => {
    claims.push({
      text: f.hinglish,
      language: "hinglish",
      category: "Clean — Hindi/Hinglish",
      kind: "clean",
      expected: expectedSupported,
      split: "dev",
      fact: f.label,
    });
  });

  // Seeded shuffle (LCG) + split.
  let s = seed;
  const next = (): number => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = claims.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    const tmp = claims[i] as BenchmarkClaim;
    claims[i] = claims[j] as BenchmarkClaim;
    claims[j] = tmp;
  }
  claims.forEach((c, idx) => {
    c.split = idx % 4 === 3 ? "held-out" : "dev";
  });
  return claims;
}
