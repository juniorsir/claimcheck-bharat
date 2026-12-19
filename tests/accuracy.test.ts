/**
 * Accuracy tests — the v2 upgrade: a bigger sourced fact base,
 * digit-aware matching, whole-word short keys, Hindi/Hinglish
 * variants, ranges/approximations, evidence-strength confidence,
 * and second-layer citation validation.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { checkClaim } from "../src/core/checker.js";
import { KB } from "../src/data/factBase.js";

const v = (text: string) => checkClaim({ text });

// --- 1. New facts: at least 15 new, accurate, sourced entries ---
test("fact base: 79 entries, every entry has a source name + URL", () => {
  assert.equal(KB.length, 79);
  assert.ok(KB.length >= 26 + 15);
  for (const entry of KB) {
    assert.ok(entry.source, `${entry.label} has a source name`);
    assert.ok(entry.sourceUrl?.startsWith("https://"), `${entry.label} has a source URL`);
  }
});

test("new facts: PM-KISAN ₹6,000, Jan Dhan 2014, Aadhaar 12-digit are Supported", () => {
  assert.equal(v("PM-KISAN gives eligible farmer families ₹6,000 per year (PM-KISAN, 2024).").label, "Supported");
  assert.equal(v("Pradhan Mantri Jan Dhan Yojana was launched in 2014 (Government of India, 2014).").label, "Supported");
  assert.equal(v("Aadhaar is a 12-digit unique identity number issued by UIDAI (UIDAI, 2024).").label, "Supported");
  assert.equal(v("PM-KISAN gives ₹8,000 per year (PM-KISAN, 2024).").label, "Contradicted");
});

test("new facts: ISRO 1969, MGNREGA 100 days, NITI Aayog 2015, Mangalyaan 2013", () => {
  assert.equal(v("ISRO was formed in 1969 (ISRO, 2024).").label, "Supported");
  assert.equal(v("MGNREGA guarantees 100 days of wage employment in a financial year (Government of India, 2024).").label, "Supported");
  assert.equal(v("NITI Aayog was formed in 2015 (NITI Aayog, 2024).").label, "Supported");
  assert.equal(v("Mangalyaan was launched in 2013 (ISRO, 2024).").label, "Supported");
  assert.equal(v("Mangalyaan was launched in 2015 (ISRO, 2024).").label, "Contradicted");
  assert.equal(v("Chandrayaan-1 was launched in 2008 (ISRO, 2024).").label, "Supported");
  assert.equal(v("RuPay was launched by NPCI in 2012 (NPCI, 2024).").label, "Supported");
});

// --- 2. Digit-aware matching: no substring false positives ---
test("digit-aware: ₹15 lakh does not match ₹5 lakh; ₹1,50,000 does not match ₹50,000", () => {
  assert.equal(v("Ayushman Bharat PM-JAY provides health cover of ₹15 lakh per family per year (Ministry of Health and Family Welfare, 2024).").label, "Contradicted");
  assert.equal(v("Under PM Mudra Yojana, the Shishu category gives loans up to ₹1,50,000 (Press Information Bureau, 2024).").label, "Contradicted");
  assert.equal(v("Under PM Mudra Yojana, the Shishu category gives loans up to ₹50,000 (Press Information Bureau, 2024).").label, "Supported");
});

test("digit-aware: Indian comma formats match — 5,00,000 = ₹5 lakh, 20,00,000 = ₹20 lakh", () => {
  assert.equal(v("Ayushman Bharat PM-JAY provides health cover of ₹5,00,000 per family per year (Ministry of Health and Family Welfare, 2024).").label, "Supported");
  assert.equal(v("Under PM Mudra Yojana, the Tarun Plus category offers loans up to ₹20,00,000 (Press Information Bureau, 2024).").label, "Supported");
});

test("whole-word short keys: Nepal does not match NEP; UPI year still checks", () => {
  const nepal = v("Nepal adopted a new education policy in 2020 (Government of Nepal, 2020).");
  assert.notEqual(nepal.label, "Supported");
  assert.equal(nepal.label, "Could not verify");
  assert.equal(v("UPI was launched by NPCI in 2016 (NPCI, 2016).").label, "Supported");
  assert.equal(v("UPI was launched by NPCI in 2021 (NPCI, 2021).").label, "Contradicted");
});

test("citation year in parentheses is not the claim year", () => {
  // 2024 is only the citation year; the claim year is 2017 — must stay Supported.
  assert.equal(v("GST was rolled out across India in 2017 (Government of India, 2024).").label, "Supported");
});

// --- Hindi / Hinglish variants ---
test("Hindi variants: Devanagari digits and लाख match the same fact", () => {
  assert.equal(v("आयुष्मान भारत PM-JAY में हर परिवार को साल का ₹५ लाख का health cover मिलता है (Ministry of Health and Family Welfare, 2024)।").label, "Supported");
  assert.equal(v("मुद्रा योजना में शिशु श्रेणी के तहत ₹50,000 तक का लोन मिलता है (Press Information Bureau, 2024)।").label, "Supported");
});

// --- Ranges / approximations ---
test("ranges: a range that includes the true value is Supported, one that excludes it is Contradicted", () => {
  assert.equal(v("Ayushman Bharat PM-JAY provides health cover of ₹4-6 lakh per family per year (Ministry of Health and Family Welfare, 2024).").label, "Supported");
  assert.equal(v("Ayushman Bharat PM-JAY provides health cover of ₹6-10 lakh per family per year (Ministry of Health and Family Welfare, 2024).").label, "Contradicted");
});

test("approximations: 'around' a close value is Could not verify, never Contradicted", () => {
  const r = v("Ayushman Bharat PM-JAY provides health cover of around ₹5.5 lakh per family per year (Ministry of Health and Family Welfare, 2024).");
  assert.equal(r.label, "Could not verify");
  assert.equal(v("Ayushman Bharat PM-JAY provides health cover of around ₹50 lakh per family per year (Ministry of Health and Family Welfare, 2024).").label, "Contradicted");
});

// --- 3. Confidence reflects evidence strength ---
test("confidence: exact + cited known source = 95, exact without citation = 82", () => {
  const cited = v("GST was rolled out across India in 2017 (Government of India, 2017).");
  assert.equal(cited.label, "Supported");
  assert.equal(cited.confidence, 95);
  const noCite = v("GST was rolled out across India in 2017.");
  assert.equal(noCite.label, "Supported");
  assert.equal(noCite.confidence, 82);
});

test("confidence: Contradicted is high-confidence and shows the correct value", () => {
  const r = v("Under PM Mudra Yojana, the Shishu category gives loans up to ₹5 lakh (Press Information Bureau, 2024).");
  assert.equal(r.label, "Contradicted");
  assert.equal(r.confidence, 92);
  assert.match(r.why, /₹50,000/);
  assert.match(r.evidence, /₹50,000/);
  assert.match(r.evidence, /mudra\.org\.in/);
});

// --- No fact found = Could not verify, not Unsupported ---
test("no fact found, no citation: Could not verify, not Unsupported", () => {
  const r = v("The new Mars rover discovered water in 2024.");
  assert.equal(r.label, "Could not verify");
  // But a sweeping claim about a known topic with no source stays Unsupported.
  assert.equal(v("Ayushman Bharat is the most successful health scheme in the world today.").label, "Unsupported");
});

// --- 4. Second-layer citation validation ---
test("citation validation: invented journal titles and example domains are Fabricated", () => {
  assert.equal(v("A study shows this (Sharma, 2027, Journal of Indian Economic Miracles, DOI: 10.1234/jem.1).").label, "Fabricated citation");
  assert.equal(v("See the report at www.example.com for details on this scheme.").label, "Fabricated citation");
  assert.equal(v("According to Verma (2029), the scheme changed.").label, "Fabricated citation");
});

// --- Round 2: Hindi/Hinglish generic fixes ---
test("round2: Devanagari scheme names check against the same facts as English", () => {
  assert.equal(v("डिजिटल इंडिया की शुरुआत 2015 में हुई थी (Government of India, 2015)।").label, "Supported");
  assert.equal(v("डिजिटल इंडिया की शुरुआत 2019 में हुई थी (Government of India, 2019)।").label, "Contradicted");
  assert.equal(v("प्रधानमंत्री जन धन योजना 2014 में शुरू हुई थी (Government of India, 2014)।").label, "Supported");
  assert.equal(v("धारा 370 को 2021 में हटाया गया था (Government of India, 2021)।").label, "Contradicted");
  assert.equal(v("आधार 12 अंक का होता है (UIDAI, 2024)।").label, "Supported");
  assert.equal(v("स्वच्छ भारत मिशन की शुरुआत 2014 में हुई थी (Government of India, 2014)।").label, "Supported");
  assert.equal(v("Dhara 370 ko 2019 mein hataya gaya tha (Government of India, 2019).").label, "Supported");
  assert.equal(v("Bharatiya Reserve Bank ki sthapna 1935 mein hui thi (RBI, 1935).").label, "Supported");
});

test("round2: spelled-out number words before lakh/crore/thousand are amounts", () => {
  assert.equal(v("मुद्रा योजना में किशोर श्रेणी के तहत पचास लाख रुपये तक का लोन मिलता है (Press Information Bureau, 2024)।").label, "Contradicted");
  assert.equal(v("मुद्रा योजना में तरुण श्रेणी के तहत दस लाख रुपये तक का लोन मिलता है (Press Information Bureau, 2024)।").label, "Supported");
  assert.equal(v("Ayushman Bharat mein har parivar ko saal ka dus lakh ka health cover milta hai (Ministry of Health and Family Welfare, 2024).").label, "Contradicted");
  assert.equal(v("Ayushman Bharat mein har parivar ko saal ka paanch lakh ka health cover milta hai (Ministry of Health and Family Welfare, 2024).").label, "Supported");
  assert.equal(v("Mudra Yojana mein Shishu category mein pachas hazaar tak ka loan milta hai (Press Information Bureau, 2024).").label, "Supported");
  // A number word not before an amount unit is ordinary language, untouched.
  assert.equal(v("UPI ko NPCI ne 2016 mein launch kiya tha, do saal baad ye har jagah tha (NPCI, 2016).").label, "Supported");
});

test("round2: numeric details (din/digit/saal) contradict, in Hindi and Hinglish", () => {
  assert.equal(v("मनरेगा के तहत ग्रामीण परिवारों को साल में 200 दिन का रोजगार मिलता है (Government of India, 2024)।").label, "Contradicted");
  assert.equal(v("MGNREGA mein gramin parivaron ko saal mein 100 din ka rozgar milta hai (Government of India, 2024).").label, "Supported");
  assert.equal(v("Aadhar card 16 digit ka hota hai (UIDAI, 2024).").label, "Contradicted");
  assert.equal(v("सुकन्या समृद्धि योजना में 18 साल से कम उम्र की बच्ची का खाता खुल सकता है (Government of India, 2024)।").label, "Contradicted");
  assert.equal(v("Sukanya Samriddhi Yojana mein 10 saal se kam umar ki ladki ka khata khul sakta hai (Government of India, 2024).").label, "Supported");
  // Launch-year claims about the same scheme still match the launch entry.
  assert.equal(v("Sukanya Samriddhi Yojana was launched in 2015 (Government of India, 2015).").label, "Supported");
});

test("round2: Hindi citation forms — Devanagari future year, डीओआई label, मुंबई city", () => {
  assert.equal(v("GST भारत में 2017 में लागू हुआ था (वर्मा, २०२८)।").label, "Fabricated citation");
  assert.equal(v("स्वच्छ भारत मिशन की शुरुआत 2014 में हुई थी (गुप्ता, 2024, डीओआई: 9999/sbm.14)।").label, "Fabricated citation");
  assert.equal(v("भारत ने 2023 में मुंबई में G20 शिखर सम्मेलन की मेजबानी की थी (Government of India, 2023)।").label, "Contradicted");
  assert.equal(v("भारत ने 2023 में नई दिल्ली में G20 शिखर सम्मेलन की मेजबानी की थी (Government of India, 2023)।").label, "Supported");
});

test("round2: Hindi/Hinglish approximation hedges are Could not verify, not Contradicted", () => {
  assert.equal(v("आयुष्मान भारत में हर परिवार को साल का लगभग ₹5.5 लाख का health cover मिलता है (Ministry of Health and Family Welfare, 2024)।").label, "Could not verify");
  assert.equal(v("Ayushman Bharat mein har parivar ko lagbhag ₹5.5 lakh ka health cover milta hai (Ministry of Health and Family Welfare, 2024).").label, "Could not verify");
});

test("citation validation: a real-format DOI with a real prefix is not fabricated on format alone", () => {
  // 10.1234 is a plausible registrant prefix; the claim is judged on its fact, not its DOI.
  const r = v("UPI was launched by NPCI in 2016 (NPCI, 2016, DOI: 10.1234/npci.2016.1).");
  assert.equal(r.label, "Supported");
});
