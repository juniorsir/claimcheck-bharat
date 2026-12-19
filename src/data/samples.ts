/**
 * Demo passages, ported verbatim from the ClaimCheck Bharat demo.
 * Sample 1 auto-runs on load: 5 claims, 2 Supported, 3 Fabricated/Contradicted,
 * trust 40%. Sample 2 is clean (5/5 Supported). Sample 3 is Hindi/Hinglish
 * (2 Supported / 2 Contradicted).
 */

export interface Sample {
  id: string;
  title: string;
  text: string;
}

export const SAMPLES: Sample[] = [
  {
    id: "scheme",
    title: "Sample 1 — Scheme answer (mixed: true + planted errors)",
    text: "Under the PM Mudra Yojana, the Shishu category gives loans up to ₹5 lakh to new micro-entrepreneurs (Press Information Bureau, 2024). The Tarun category covers loans up to ₹10 lakh for growing businesses (Press Information Bureau, 2024). A 2023 survey found that 92% of Mudra borrowers doubled their income within one year (Sharma et al., 2027, Journal of Indian Economic Miracles, DOI: 10.9999/jem.2027.441). Ayushman Bharat PM-JAY provides health cover of ₹5 lakh per family per year (Ministry of Health and Family Welfare, 2024). According to the Global Bharat Development Report 2026 (www.global-bharat-report.fake), India will become a $10 trillion economy by 2027.",
  },
  {
    id: "clean",
    title: "Sample 2 — Clean answer (all claims true)",
    text: "Under the PM Mudra Yojana, the Tarun category covers loans up to ₹10 lakh (Press Information Bureau, 2024). Ayushman Bharat PM-JAY provides health cover of ₹5 lakh per family per year (Ministry of Health and Family Welfare, 2024). Udyam Registration for MSMEs is completely free on the official portal (Ministry of MSME, 2024). Chandrayaan-3 landed on the Moon in 2023, making India the fourth country to achieve a soft lunar landing (ISRO, 2023). GST was rolled out across India in 2017 (Government of India, 2017).",
  },
  {
    id: "hindi",
    title: "Sample 3 — Hindi / Hinglish answer",
    text: "प्रधानमंत्री मुद्रा योजना के तहत शिशु श्रेणी में ₹50,000 तक का लोन मिलता है (Press Information Bureau, 2024)। Ayushman Bharat mein har parivar ko saal ka ₹10 lakh ka health cover milta hai, ye bilkul pakki baat hai (Kumar, 2026, International Journal of Bharat Studies, DOI: 10.1234/ijbs). Digital India ki shuruaat 2019 mein hui thi. UPI ko NPCI ne 2016 mein launch kiya tha (NPCI, 2016).",
  },
];

/** Sample video transcript: "Mudra & Ayushman explained" — 3 planted errors. */
export const VIDEO_SAMPLE = {
  title: "Mudra & Ayushman explained",
  url: "https://www.youtube.com/watch?v=sample-mudra-ayushman",
  transcript: [
    "[0:00] Chandrayaan-3 landed on the Moon in 2023 (ISRO, 2023).",
    "[0:12] Under the PM Mudra Yojana, the Shishu category gives loans up to ₹5 lakh to new micro-entrepreneurs (Press Information Bureau, 2024).",
    "[0:28] Ayushman Bharat PM-JAY provides health cover of ₹5 lakh per family per year (Ministry of Health and Family Welfare, 2024).",
    "[0:42] A 2023 survey found that 92% of Mudra borrowers doubled their income within one year (Sharma et al., 2027, Journal of Indian Economic Miracles, DOI: 10.9999/jem.2027.441).",
    "[0:58] Digital India ki shuruaat 2019 mein hui thi.",
    "[1:10] UPI ko NPCI ne 2016 mein launch kiya tha (NPCI, 2016).",
    "[1:22] GST was rolled out across India in 2017 (Government of India, 2017).",
  ].join("\n"),
};
