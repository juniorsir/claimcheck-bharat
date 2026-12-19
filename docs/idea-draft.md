# ClaimCheck Bharat — GHCI 27, PS3: Break the Machine

## Revised 500-word idea draft (for the Dec 11–13 portal submission)

*Rewritten from the 439-word draft in ClaimCheck Bharat to the award-winning plan's word budget: hook, problem, solution, evidence, human-centred design and scale, close. Paste into the MyCareernet portal Dec 11–13. Portal only, no PDF. Solo entry: Pradeep Bairwa.*

---

Last month, a second-year BCA student in Jaipur asked an AI chatbot for the eligibility rules of a government scholarship. The answer came back fluent, confident, and footnoted — citing a journal paper, a DOI, and a ministry circular. Every citation was invented. He nearly skipped applying because the fake rules said he was ineligible.

Generative AI is now the first place millions of Indians check a fact — about scholarships, schemes, loans and exams — yet nothing checks the AI back. Problem Statement 3 names this gap: models are deployed into decisions faster than anyone stress-tests them. The gap is widest in Hindi and Hinglish, where verification tools barely exist — and most dangerous where citations look most scholarly. A fabricated journal name with a plausible DOI looks more trustworthy than a true claim with no citation at all, so the people with the least margin for error — first-generation learners, first-time founders, families on one shared phone — are most likely to act on invented evidence.

ClaimCheck Bharat is a multilingual verifier built against the machine, not with it. A user pastes any AI answer — Hindi, Hinglish, or English — and the tool splits it into claims and extracts every citation. Each claim is checked in layers: deterministic checks first — does the DOI resolve, does the journal exist, is the year possible, do numbers and dates match a dated fact base of Indian schemes — then a retrieval-grounded judge that must quote the retrieved passage before calling a claim supported. Every claim gets a verdict — Supported, Contradicted, Fabricated, or honestly Unverifiable — shown with its evidence and a confidence score. The tool never guesses. Fix mode then repairs what it finds: the true citation with a working link, a rewritten sentence the user can copy, and one line explaining what changed and why. An Adversary mode generates mutated claims to stress-test any model.

A working demo exists today. On a seeded set of twenty AI-style answers we wrote ourselves, containing seventeen deliberately planted errors — wrong Mudra loan limits, a wrong Ayushman Bharat cover amount, an invented journal, fake DOIs, impossible years — the checker caught all seventeen, with no false alarms on the small clean set tested so far. Round 2 expands this honestly: a frozen 120-claim benchmark, sixty planted and sixty clean, with a held-out split, per-language precision and recall, and every miss published. Any judge can re-run it and get the same table.

It is designed for the person in the hook, not the model builder. It accepts Devanagari and Roman script, works on a low-end phone, uses words as well as colour for verdicts, and treats "Unverifiable" as a first-class answer rather than guessing. Pasted text is processed, not stored, and nothing is used for training. The pipeline is stateless with a cache of verified citations, so repeat checks are nearly free — the cost of checking a hundred claims is a fraction of generating them.

Trust in AI is now infrastructure. ClaimCheck Bharat is the test for it.

---

*Notes for Pradeep: the evidence paragraph states the clean-set size honestly, as the plan requires — "no false alarms on the small clean set tested so far" — instead of claiming a precision the current 20-answer set cannot support. The frozen 120-claim benchmark and Fix mode are Round 2 work (Dec 17–Jan 3), not claims about today. Do not add the demo link here unless the portal asks for one; the idea submission is text only, max 500 words.*
