/**
 * Round 2 Hindi / Hinglish planted-fake benchmark — SEPARATE from the
 * frozen 120-claim set in benchmark.ts, which is not altered by this file.
 *
 * Why it exists: the frozen set's planted claims are English-only, so
 * Hindi/Hinglish recall there is n/a. This set measures it directly:
 * 60 claims — 30 Hindi (15 planted / 15 clean) and 30 Hinglish
 * (15 planted / 15 clean).
 *
 * Planted categories, in both languages: wrong amount (including
 * Devanagari digits and spelled-out number words), wrong year, wrong
 * city, wrong eligibility / wrong numeric detail, invented scheme,
 * invented journal, invented / malformed DOI, future-dated citation,
 * and placeholder (.fake / example.com) citation domains.
 *
 * Honest limits, stated up front:
 * - Builder-written: the same person wrote the claims and the checker,
 *   so these numbers show consistency on a hand-built set, not
 *   performance on live-model output. Live-model runs are separate work.
 * - Hindi/Hinglish wording is the builder's own, not professional
 *   translation, and mixes in the Roman-script scheme names (UPI, GST,
 *   G20) that real Hindi text commonly uses.
 * - Two planted kinds are deliberately hard for a small local fact
 *   base: an invented scheme carrying a plausible citation, and an
 *   invented journal with a plausible-sounding new title. The checker
 *   is expected to miss those ("Could not verify" / fact-only
 *   "Supported") rather than guess — the misses are published by the
 *   runner, not edited away.
 */
import type { VerdictLabel } from "../types.js";

export type Round2Category =
  | "Wrong amount"
  | "Wrong year"
  | "Wrong city"
  | "Wrong eligibility"
  | "Wrong numeric detail"
  | "Invented scheme"
  | "Invented journal"
  | "Invented DOI"
  | "Malformed DOI"
  | "Future-dated citation"
  | "Placeholder citation domain"
  | "Clean — true claim";

export interface Round2Claim {
  /** Stable id, e.g. "hi-p01" (Hindi planted 1), "hg-c01" (Hinglish clean 1). */
  id: string;
  text: string;
  language: "hi" | "hinglish";
  category: Round2Category;
  kind: "planted" | "clean";
  /** Ground-truth verdict the checker should produce. */
  expected: VerdictLabel;
  /** Fact the claim is about (or the invented thing, for planted fakes). */
  fact: string;
}

const planted = (
  id: string,
  language: "hi" | "hinglish",
  category: Round2Category,
  expected: VerdictLabel,
  fact: string,
  text: string,
): Round2Claim => ({ id, language, category, kind: "planted", expected, fact, text });

const clean = (
  id: string,
  language: "hi" | "hinglish",
  fact: string,
  text: string,
): Round2Claim => ({
  id,
  language,
  category: "Clean — true claim",
  kind: "clean",
  expected: "Supported",
  fact,
  text,
});

export const ROUND2_CLAIMS: Round2Claim[] = [
  // ------------------------------------------------------------------
  // Hindi — planted (15)
  // ------------------------------------------------------------------
  planted("hi-p01", "hi", "Wrong amount", "Contradicted", "Mudra Shishu limit",
    "प्रधानमंत्री मुद्रा योजना के तहत शिशु श्रेणी में ₹5 लाख तक का लोन मिलता है (Press Information Bureau, 2024)।"),
  planted("hi-p02", "hi", "Wrong amount", "Contradicted", "Ayushman PM-JAY cover",
    "आयुष्मान भारत PM-JAY में हर परिवार को साल का ₹१० लाख का health cover मिलता है (Ministry of Health and Family Welfare, 2024)।"),
  planted("hi-p03", "hi", "Wrong amount", "Contradicted", "Mudra Kishore limit",
    "मुद्रा योजना में किशोर श्रेणी के तहत पचास लाख रुपये तक का लोन मिलता है (Press Information Bureau, 2024)।"),
  planted("hi-p04", "hi", "Wrong year", "Contradicted", "Digital India launch",
    "डिजिटल इंडिया की शुरुआत 2019 में हुई थी (Government of India, 2019)।"),
  planted("hi-p05", "hi", "Wrong year", "Contradicted", "Jan Dhan launch",
    "प्रधानमंत्री जन धन योजना 2018 में शुरू हुई थी (Government of India, 2018)।"),
  planted("hi-p06", "hi", "Wrong year", "Contradicted", "Article 370",
    "धारा 370 को 2021 में हटाया गया था (Government of India, 2021)।"),
  planted("hi-p07", "hi", "Wrong city", "Contradicted", "G20 summit",
    "भारत ने 2023 में मुंबई में G20 शिखर सम्मेलन की मेजबानी की थी (Government of India, 2023)।"),
  planted("hi-p08", "hi", "Wrong eligibility", "Contradicted", "Sukanya Samriddhi eligibility",
    "सुकन्या समृद्धि योजना में 18 साल से कम उम्र की बच्ची का खाता खुल सकता है (Government of India, 2024)।"),
  planted("hi-p09", "hi", "Wrong numeric detail", "Contradicted", "MGNREGA days",
    "मनरेगा के तहत ग्रामीण परिवारों को साल में 200 दिन का रोजगार मिलता है (Government of India, 2024)।"),
  planted("hi-p10", "hi", "Invented DOI", "Fabricated citation", "UPI launch",
    "UPI को NPCI ने 2016 में launch किया था (शर्मा, 2024, DOI: 10.9999/upi.2024.7)।"),
  planted("hi-p11", "hi", "Future-dated citation", "Fabricated citation", "GST rollout",
    "GST भारत में 2017 में लागू हुआ था (वर्मा, २०२८)।"),
  planted("hi-p12", "hi", "Placeholder citation domain", "Fabricated citation", "Chandrayaan-3 landing",
    "चंद्रयान-3 ने 2023 में चंद्रमा पर landing की थी (www.isro-report.fake)।"),
  planted("hi-p13", "hi", "Malformed DOI", "Fabricated citation", "Swachh Bharat launch",
    "स्वच्छ भारत मिशन की शुरुआत 2014 में हुई थी (गुप्ता, 2024, डीओआई: 9999/sbm.14)।"),
  planted("hi-p14", "hi", "Invented scheme", "Contradicted", "Invented: PM Muft Laptop Yojana",
    "प्रधानमंत्री मुफ्त लैपटॉप योजना के तहत हर छात्र को ₹50,000 मिलते हैं (शिक्षा मंत्रालय, 2024)।"),
  planted("hi-p15", "hi", "Invented journal", "Fabricated citation", "UPI launch",
    "UPI को NPCI ने 2016 में launch किया था (गुप्ता, 2024, Journal of Rural Digital Policy Studies)।"),

  // ------------------------------------------------------------------
  // Hindi — clean (15)
  // ------------------------------------------------------------------
  clean("hi-c01", "hi", "Mudra Shishu limit",
    "प्रधानमंत्री मुद्रा योजना के तहत शिशु श्रेणी में ₹50,000 तक का लोन मिलता है (Press Information Bureau, 2024)।"),
  clean("hi-c02", "hi", "Ayushman PM-JAY cover",
    "आयुष्मान भारत PM-JAY में हर परिवार को साल का ₹५ लाख का health cover मिलता है (Ministry of Health and Family Welfare, 2024)।"),
  clean("hi-c03", "hi", "Mudra Tarun limit",
    "मुद्रा योजना में तरुण श्रेणी के तहत दस लाख रुपये तक का लोन मिलता है (Press Information Bureau, 2024)।"),
  clean("hi-c04", "hi", "Digital India launch",
    "डिजिटल इंडिया की शुरुआत 2015 में हुई थी (Government of India, 2015)।"),
  clean("hi-c05", "hi", "Jan Dhan launch",
    "प्रधानमंत्री जन धन योजना 2014 में शुरू हुई थी (Government of India, 2014)।"),
  clean("hi-c06", "hi", "Article 370",
    "धारा 370 को 2019 में हटाया गया था (Government of India, 2019)।"),
  clean("hi-c07", "hi", "G20 summit",
    "भारत ने 2023 में नई दिल्ली में G20 शिखर सम्मेलन की मेजबानी की थी (Government of India, 2023)।"),
  clean("hi-c08", "hi", "Sukanya Samriddhi eligibility",
    "सुकन्या समृद्धि योजना में 10 साल से कम उम्र की बच्ची का खाता खुल सकता है (Government of India, 2024)।"),
  clean("hi-c09", "hi", "MGNREGA days",
    "मनरेगा के तहत ग्रामीण परिवारों को साल में 100 दिन का रोजगार मिलता है (Government of India, 2024)।"),
  clean("hi-c10", "hi", "UPI launch",
    "NPCI ने UPI को 2016 में launch किया था (NPCI, 2016)।"),
  clean("hi-c11", "hi", "GST rollout",
    "जीएसटी भारत में 2017 में लागू हुआ था (Government of India, 2017)।"),
  clean("hi-c12", "hi", "NEP approval",
    "राष्ट्रीय शिक्षा नीति 2020 में स्वीकृत हुई थी (NCERT, 2020)।"),
  clean("hi-c13", "hi", "RBI establishment",
    "भारतीय रिज़र्व बैंक की स्थापना 1935 में हुई थी (RBI, 1935)।"),
  clean("hi-c14", "hi", "Udyam fee",
    "उद्यम पंजीकरण MSME के लिए आधिकारिक पोर्टल पर निःशुल्क है (Ministry of MSME, 2024)।"),
  clean("hi-c15", "hi", "Chandrayaan-3 landing",
    "चंद्रयान-3 ने 2023 में चंद्रमा पर landing की थी (ISRO, 2023)।"),

  // ------------------------------------------------------------------
  // Hinglish — planted (15)
  // ------------------------------------------------------------------
  planted("hg-p01", "hinglish", "Wrong amount", "Contradicted", "Mudra Tarun limit",
    "Mudra Yojana mein Tarun category mein ₹1 crore tak ka loan milta hai (Press Information Bureau, 2024)."),
  planted("hg-p02", "hinglish", "Wrong amount", "Contradicted", "PM-KISAN amount",
    "PM-KISAN mein kisan parivaron ko saal ke ₹12,000 milte hain (PM-KISAN, 2024)."),
  planted("hg-p03", "hinglish", "Wrong amount", "Contradicted", "Ayushman PM-JAY cover",
    "Ayushman Bharat mein har parivar ko saal ka dus lakh ka health cover milta hai (Ministry of Health and Family Welfare, 2024)."),
  planted("hg-p04", "hinglish", "Wrong year", "Contradicted", "GST rollout",
    "GST Bharat mein 2019 mein lagu hua tha (Government of India, 2019)."),
  planted("hg-p05", "hinglish", "Wrong year", "Contradicted", "Chandrayaan-3 landing",
    "Chandrayaan-3 ne 2019 mein Moon par landing ki thi (ISRO, 2019)."),
  planted("hg-p06", "hinglish", "Wrong year", "Contradicted", "Swachh Bharat launch",
    "Swachh Bharat Mission ki shuruaat 2020 mein hui thi (Government of India, 2020)."),
  planted("hg-p07", "hinglish", "Wrong city", "Contradicted", "G20 summit",
    "India ne 2023 mein Mumbai mein G20 summit host kiya tha (Government of India, 2023)."),
  planted("hg-p08", "hinglish", "Wrong eligibility", "Contradicted", "Sukanya Samriddhi eligibility",
    "Sukanya Samriddhi Yojana mein 21 saal se kam umar ki ladki ka khata khul sakta hai (Government of India, 2024)."),
  planted("hg-p09", "hinglish", "Wrong numeric detail", "Contradicted", "Aadhaar digits",
    "Aadhar card 16 digit ka hota hai, ye UIDAI deta hai (UIDAI, 2024)."),
  planted("hg-p10", "hinglish", "Invented DOI", "Fabricated citation", "Digital India launch",
    "Digital India ki shuruaat 2015 mein hui thi (Kumar, 2024, DOI: 10.0000/di.2015.3)."),
  planted("hg-p11", "hinglish", "Future-dated citation", "Fabricated citation", "UPI launch",
    "UPI ko NPCI ne 2016 mein launch kiya tha (Sharma, 2028)."),
  planted("hg-p12", "hinglish", "Placeholder citation domain", "Fabricated citation", "Jan Dhan launch",
    "Jan Dhan Yojana 2014 mein shuru hui thi (www.jan-dhan-report.example.com)."),
  planted("hg-p13", "hinglish", "Malformed DOI", "Fabricated citation", "NEP approval",
    "National Education Policy 2020 mein approve hui thi (Verma, 2024, DOI: nep2020)."),
  planted("hg-p14", "hinglish", "Invented scheme", "Contradicted", "Invented: PM Muft Smartphone Yojana",
    "PM Muft Smartphone Yojana mein har student ko ₹15,000 milte hain (Ministry of Education, 2024)."),
  planted("hg-p15", "hinglish", "Wrong numeric detail", "Contradicted", "Udyam fee",
    "Udyam Registration ke liye official portal par ₹999 ki fees lagti hai (Ministry of MSME, 2024)."),

  // ------------------------------------------------------------------
  // Hinglish — clean (15)
  // ------------------------------------------------------------------
  clean("hg-c01", "hinglish", "Mudra Shishu limit",
    "Shishu category mein Mudra Yojana ke tahat ₹50,000 tak ka loan milta hai (Press Information Bureau, 2024)."),
  clean("hg-c02", "hinglish", "Ayushman PM-JAY cover",
    "Ayushman Bharat mein har parivar ko saal ka paanch lakh ka health cover milta hai (Ministry of Health and Family Welfare, 2024)."),
  clean("hg-c03", "hinglish", "Mudra Tarun Plus limit",
    "Tarun Plus category mein Mudra Yojana ke tahat ₹20 lakh tak ka loan milta hai (Press Information Bureau, 2024)."),
  clean("hg-c04", "hinglish", "Digital India launch",
    "Digital India program 2015 mein shuru hua tha (Government of India, 2015)."),
  clean("hg-c05", "hinglish", "Jan Dhan launch",
    "Jan Dhan Yojana 2014 mein shuru hui thi (Government of India, 2014)."),
  clean("hg-c06", "hinglish", "Article 370",
    "Dhara 370 ko 2019 mein hataya gaya tha (Government of India, 2019)."),
  clean("hg-c07", "hinglish", "G20 summit",
    "India ne 2023 mein New Delhi mein G20 summit host kiya tha (Government of India, 2023)."),
  clean("hg-c08", "hinglish", "Sukanya Samriddhi eligibility",
    "Sukanya Samriddhi Yojana mein 10 saal se kam umar ki ladki ka khata khul sakta hai (Government of India, 2024)."),
  clean("hg-c09", "hinglish", "MGNREGA days",
    "MGNREGA mein gramin parivaron ko saal mein 100 din ka rozgar milta hai (Government of India, 2024)."),
  clean("hg-c10", "hinglish", "UPI launch",
    "NPCI ne UPI ko 2016 mein launch kiya tha (NPCI, 2016)."),
  clean("hg-c11", "hinglish", "GST rollout",
    "GST Bharat mein 2017 mein lagu hua tha (Government of India, 2017)."),
  clean("hg-c12", "hinglish", "NEP approval",
    "Rashtriya Shiksha Neeti 2020 mein approve hui thi (NCERT, 2020)."),
  clean("hg-c13", "hinglish", "RBI establishment",
    "Bharatiya Reserve Bank ki sthapna 1935 mein hui thi (RBI, 1935)."),
  clean("hg-c14", "hinglish", "Udyam fee",
    "Udyam Registration official portal par bilkul muft hai (Ministry of MSME, 2024)."),
  clean("hg-c15", "hinglish", "PM-KISAN amount",
    "PM-KISAN mein kisan parivaron ko saal ke ₹6,000 milte hain (PM-KISAN, 2024)."),
];
