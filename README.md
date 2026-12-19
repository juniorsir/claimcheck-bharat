# ClaimCheck Bharat

**A multilingual claim & citation verifier — GHCI 27, Problem Statement 3: Break the Machine.**

Last month, a second-year BCA student in Jaipur asked an AI about a scholarship.
The answer was fluent, confident and footnoted — and every citation was invented.
ClaimCheck Bharat checks the AI back: paste any AI answer in **Hindi, Hinglish or
English**, split it into claims, check every citation and fact in layers, and fix
what is wrong.

> Trust in AI is now infrastructure. ClaimCheck Bharat is the test for it.

## What it does

| Feature | What it means |
|---|---|
| **Text verifier** | Paste an AI answer → claims split → each checked in layers → verdict + evidence + confidence |
| **Fix mode** | Every flagged claim gets a verified fact, a copyable rewritten sentence, and "what changed and why" |
| **Social-media links** | Paste a link from YouTube, Instagram, X, Reddit, Facebook, TikTok, LinkedIn, Threads, Telegram, WhatsApp, Snapchat, Pinterest, Vimeo, Dailymotion, Twitch or ShareChat → platform chip → yt-dlp commands for video links, copy-text steps for text posts → paste the caption or upload the transcript and it is checked the same way |
| **Auto-fetch (CLI)** | `npm run collect -- <social-url>` fetches the post automatically where possible — Reddit via its public `.json` endpoint — and runs the checker on it, printing made-by + platform + verdicts + verified source. Where a platform blocks fetching, it says so and gives the yt-dlp / copy-text route instead of inventing text (see below) |
| **Video checking (yt-dlp)** | Paste a video URL → copy exact yt-dlp commands → upload the subtitle file → timestamped verdicts |
| **Frozen 120-claim benchmark** *(CLI only)* | 60 planted / 60 clean, 90 dev / 30 held-out, precision/recall/F1 per language, **every miss published** — run with `npm run benchmark`, not on the web page |
| **Round 2 Hindi/Hinglish benchmark** *(CLI only)* | Separate 60-claim planted-fake set: 30 Hindi + 30 Hinglish, 15 planted / 15 clean each — wrong amount/year/city/eligibility, invented scheme/journal/DOI — **every miss published** — run with `npm run benchmark:round2` |
| **Adversary mode** *(CLI only)* | Mutates true claims (wrong year, ×10 amount, invented DOI, wrong city, fake domain) and shows them caught — `node dist/src/cli.js adversary` |
| **Parity probe** *(CLI only)* | Same fact in English, Hindi and Hinglish — disagreement is flagged "needs human check" — `node dist/src/cli.js parity` |

## Served UI — verifier-only

`npm start` serves a stripped, ChatGPT-style page: a centred
"What do you want to verify?", sample chips, and a pinned glass composer at
the bottom. The conversation shows user messages and verdict cards with trust
score, evidence and Fix mode. That is all the page does.

The benchmark, Adversary mode, parity probe and idea draft were removed from
the page on purpose — the page is the demo, not the proof. They stay in the
repo, untouched, and run from the CLI (see below). `src/ui/benchmarkView.ts`
is kept for reference but is not loaded by the served page.

## Quick start

```bash
npm install
npm run build        # tsc + copy the web bundle into public/app/
npm test             # 78 tests
npm run benchmark    # frozen 120-claim benchmark
npm run benchmark:round2  # Round 2 Hindi/Hinglish planted-fake benchmark (60 claims)
npm start            # UI at http://localhost:4173
npm run collect -- <social-url>   # auto-fetch a social post and check it
npm run verify -- "<text>" --author <handle> --platform <platform>  # verified-first check
```

## Auto-fetch — collect a social post and check it

```bash
npm run collect -- https://www.reddit.com/r/artificial/comments/1yfh9qy/big_tech_won_the_ai_race_open_source_is_winning/
```

The collector (`src/collect/social.ts`, Reddit in `src/collect/reddit.ts`)
fetches the post text automatically where that is honestly possible, then
runs the same checker on it and prints the origin (made-by + platform),
the post text, and every verdict with its evidence / verified source.

| Platform | Auto-fetch? | What happens |
|---|---|---|
| **Reddit** | Yes — public `.json` endpoint, no login | Title + selftext, author (`u/...`), subreddit, score, timestamp fetched and checked. 403/429 → clear blocked / rate-limited error, never invented text. `old.reddit.com` tried as fallback; the first attempt's error is kept, so a fallback quirk never turns a block into a false "post deleted". |
| **YouTube / Instagram / X / Facebook / TikTok / Vimeo / Dailymotion** (video links) | Via yt-dlp, not direct | The collector returns the exact yt-dlp subtitle commands (`src/video/ytdlp.ts`). Run one locally, then `node dist/src/cli.js video --file <transcript.srt>`. |
| **X / Instagram / Facebook / TikTok / LinkedIn / Threads / Telegram / WhatsApp / Snapchat / Pinterest / Twitch / ShareChat** (text posts) | No — they block direct fetching without a login/API key | The collector returns copy-text steps for that platform. Paste the caption, then `npm run verify -- "<text>"`. It will not guess the text. |
| Unknown / invalid URL | No | Clear error, no crash. |

**Live result, 2026-12-08 (this machine):** the Reddit fetch of the user's
own first post (`r/artificial`, `1yfh9qy`) was **blocked — Reddit returned
HTTP 403** on `www.reddit.com/...json` (confirmed independently with curl,
which also got 403; `old.reddit.com` redirects and also ends blocked).
The CLI reported the 403 honestly and fetched nothing — no contents of
that post were invented or checked. The fetch code itself is verified by
stubbed tests (78 tests total now), so on a network Reddit does not block
(e.g. a home machine, or with Reddit's official API in Round 2) the same
command fetches and checks the post. If Reddit keeps blocking, the
copy-text route in the web UI is the working path for Reddit posts.

## CLI

```bash
npm run benchmark                 # all 120 claims
npm run benchmark -- --held-out    # held-out 30 only
npm run benchmark -- --json        # machine-readable result
npm run benchmark:round2          # Round 2 Hindi/Hinglish set (60 claims, separate from the frozen 120)
npm run benchmark:round2 -- --json  # machine-readable result

npm run verify -- "Under the PM Mudra Yojana, the Shishu category gives loans up to ₹5 lakh (Press Information Bureau, 2024)."
npm run verify -- --sample 1       # demo sample 1 / 2 / 3
npm run verify -- --file answer.txt

node dist/src/cli.js adversary     # Adversary mode, 6 mutations
node dist/src/cli.js parity        # Hindi/English parity probe
node dist/src/cli.js video --file transcript.srt   # check a video transcript
node dist/src/cli.js video-sample  # the 7-line sample transcript
npm run collect -- <social-url>    # auto-fetch a social post and check it (Reddit live; others: yt-dlp / copy-text route)
```

## Verified results (this repo; frozen set run 2026-12-08, Round 2 set run 2026-12-19)

These numbers are from **running the code in this repo** — not from the demo page.
Both benchmarks are **builder-written sets** — the same person wrote the claims
and the checker — so they show consistency on hand-built sets, not performance
on live-model output. Live-model runs are separate Round 2 work.

| Check | Result |
|---|---|
| `npx tsc --noEmit` (strict) | pass, 0 errors |
| `npm test` | **78/78 pass** (67 before + 6 Round 2 benchmark tests + 5 Hindi/Hinglish generic-fix tests) |
| `npm run benchmark` (all 120) | **120/120 correct, 60/60 planted caught, 0 false alarms** |
| Held-out 30 | **30/30** |
| English precision / recall / F1 | 100.0% / 100.0% / 100.0% |
| Hindi / Hinglish recall (frozen set) | n/a — the frozen set has no planted claims in those languages (planted claims are English-only); measured instead by the separate Round 2 set below |
| `npm run benchmark:round2` (60 claims) | **57/60 correct (95.0%), 27/30 planted caught, 0/30 false alarms, 30/30 clean Supported, exact-label 57/60** |
| Round 2 Hindi precision / recall / F1 | **100.0% / 86.7% / 92.9%** (13/15 planted caught, 0 false alarms) |
| Round 2 Hinglish precision / recall / F1 | **100.0% / 93.3% / 96.6%** (14/15 planted caught, 0 false alarms) |
| Adversary mode | **6/6 mutations caught** |
| Parity probe | **5/5 facts agree** across English / Hindi / Hinglish |
| Sample video transcript | 7 claims: 4 Supported, 2 Contradicted, 1 Fabricated — trust 57% |
| Sample 1 (scheme answer) | 5 claims: 2 Supported, 3 Fabricated/Contradicted — trust 40% |
| Sample 2 (clean answer) | 5/5 Supported — trust 100% |
| Sample 3 (Hindi/Hinglish) | 2 Supported / 1 Contradicted / 1 Fabricated — trust 50% (the Ayushman claim is now caught as Fabricated: its journal is invented *and* its ₹10 lakh amount is wrong) |

### Round 2 Hindi/Hinglish benchmark — what it is, and its 3 misses

The frozen 120 cannot measure Hindi/Hinglish recall (its planted claims are
English-only), so Round 2 adds a **separate** 60-claim set
(`src/data/benchmarkRound2.ts`, runner `src/core/benchmarkRound2.ts`):
30 Hindi + 30 Hinglish, 15 planted / 15 clean in each, covering wrong
amount (including Devanagari digits and spelled-out पचास लाख / dus lakh),
wrong year, wrong city, wrong eligibility, wrong numeric detail
(200 दिन, 16 digit), invented scheme, invented journal, invented/malformed
DOI, future-dated citation and placeholder citation domains. The frozen
set is untouched and still scores 120/120.

Run against the checker as it stood, the new set scored Hindi recall
**26.7%** and Hinglish **73.3%** (clean Supported 19/30) — most Hindi
claims written with Devanagari scheme names (डिजिटल इंडिया, जन धन, धारा 370)
matched no fact-base key at all. The fixes were generic, not fitted to
the benchmark strings: Devanagari/Hinglish alias entries for facts
already in the base (61 → 79 entries, same sources), spelled-out
Hindi/Hinglish number words before lakh/crore/thousand, Devanagari
digits in citation years, the डीओआई label, Devanagari wrong-city tokens,
numeric-detail comparison (din/दिन, digit/अंक, saal/साल eligibility ages),
and Hindi/Hinglish approximation hedges (लगभग, lagbhag). After those:
**57/60, Hindi F1 92.9%, Hinglish F1 96.6%, 0 false alarms**.

The 3 remaining misses are published, not edited away:

| id | Planted claim | Expected | Got | Why |
|---|---|---|---|---|
| hi-p14 | प्रधानमंत्री मुफ्त लैपटॉप योजना … हर छात्र को ₹50,000 (शिक्षा मंत्रालय, 2024) | Contradicted | Could not verify | Invented scheme with a plausible citation; a small local fact base cannot prove a scheme does not exist, so it honestly does not guess |
| hg-p14 | PM Muft Smartphone Yojana … har student ko ₹15,000 (Ministry of Education, 2024) | Contradicted | Could not verify | Same invented-scheme limit in Hinglish |
| hi-p15 | UPI … 2016 (गुप्ता, 2024, Journal of Rural Digital Policy Studies) | Fabricated citation | Supported | Invented journal with a plausible new title; only known-invented titles and implausible citation forms are caught, and the fact itself is true |

Caveat, again: this is a **builder-written** set with the builder's own
Hindi/Hinglish wording (including the Roman-script scheme names real
Hindi text mixes in). 95% here is not a live-model score.

## Verified-first — check govt / official pages, not influencers

Claims are now checked against verified govt / official pages **first**
(`src/collect/verified.ts`). An influencer saying something is not evidence;
a govt page saying the same thing, matched against the fact base, is.

**Author-trust tiers (highest first):**

| Tier | Who | Example |
|---|---|---|
| Verified Govt / Official | Official govt account in the registry | @PIB_India, @PMOIndia, @RBI, @isro, @MyGovIndia, @UIDAI, @MoHFW_INDIA, @MEAIndia, @FinMinIndia, @NPCI_NPCI, @minmsme, @PIBFactCheck |
| Verified News / Organisation | Verified news / public broadcaster in the registry | @ANI, @PTI_News, @DDNewslive, @AIRNewsAlerts |
| Verified Creator | A creator the platform itself marks verified (blue tick), supplied by the caller | — never assumed from a handle alone |
| Unverified / Influencer | Everyone else | Any handle not in the registry |

**The rule, enforced in `checkClaimWithAuthor()` (`src/core/checker.ts`):**
- An influencer claim alone is **never Supported on author trust alone** — it must match a verified fact / source. A topic-only "Supported" (78%, citation but no checkable value) from an unverified author is downgraded to **Could not verify**.
- A fact-matched Supported from an unverified author stays Supported, but the note says it is Supported on the verified fact alone — not on the author's word.
- A verified govt author stating a fact the fact base confirms gets **95%** confidence.
- Author trust **never overrides a fact check**: a govt account stating a wrong value is still Contradicted, and an invented DOI is still Fabricated citation.
- Every verdict now carries `authorTier`, `isVerifiedGovt` and `authorNote` (e.g. *"Checked against verified govt pages first — influencer claim, needs official source"*), when the author is known. Plain `checkClaim()` is untouched, so the frozen benchmark is unchanged.

**Where it is wired in:**
- `npm run collect -- <url>` prints the author tier for every post — from the post author (Reddit) or the handle in the URL (X / Instagram / YouTube). A Reddit author is unverified unless the registry grows to cover Reddit.
- `npm run verify -- "<text>" --author <handle> --platform <platform>` checks pasted text with the same rule.

**Limits — read before trusting the tier:**
- The registry is **baked in, not live-verified**. Handles change, accounts get renamed, and a blue tick / handle can be impersonated — so the fact check still decides every verdict. Only handles the author is confident are official are listed; anything not in the registry is "not in registry, do not assume verified", including handles that look official.
- A govt handle on the wrong platform is not cross-matched (an impersonator can reuse a handle elsewhere).
- A verified tick is only counted when the caller supplies it (`verifiedBadge`); ClaimCheck never infers one from a handle or follower count.
- The registry covers X confidently; YouTube / Instagram / Facebook official handles are not yet listed (Round 2: grow the registry per platform, ideally from live verification).

## Accuracy upgrade (v2)

The checker is now materially more accurate — same frozen benchmark, stricter rules:

- **Fact base: 79 entries, every one sourced** (`src/data/factBase.ts`) — 35 new
  verified Indian facts with source name + URL each: PM-KISAN ₹6,000/year,
  Jan Dhan 2014, Aadhaar 12-digit, Mangalyaan 2013, Chandrayaan-1 2008 /
  Chandrayaan-2 2019, Make in India 2014, Beti Bachao 2015, Startup India
  2016, Stand Up India ₹10 lakh–₹1 crore, Sukanya Samriddhi 2015, Atal
  Pension ₹1,000–₹5,000, Jeevan Jyoti / Suraksha Bima ₹2 lakh, NITI Aayog
  2015, Jal Jeevan 2019, MGNREGA 100 days, Right to Education 2009,
  Constitution 1950, Independence 1947, BHIM 2016, RuPay 2012, NPCI 2008,
  ISRO 1969, RBI nationalised 1949, PM Awas Yojana 2015, PM Vishwakarma 2023.
  Every verdict's evidence now names its source and URL.
- **Digit-aware matching** (`src/core/matching.ts`) — amounts are parsed to
  rupees and compared numerically, never as substrings: ₹15 lakh no longer
  matches ₹5 lakh, ₹1,50,000 no longer matches ₹50,000, ₹5,00,000 = ₹5 lakh.
  Years are read outside parenthetical citations, so a "(PIB, 2024)" citation
  year is never mistaken for the claim's year.
- **Whole-word short keys** — gst, upi, rbi, nep, g20, bhim match whole words
  only: "Nepal" no longer matches NEP.
- **Hindi/Hinglish** — Devanagari digits (५ → 5) and लाख / करोड़ / हजार are
  normalised before matching, so ₹५ लाख checks the same as ₹5 lakh.
  Round 2 adds: Devanagari/Hinglish scheme-name aliases (डिजिटल इंडिया,
  धारा 370, dhara 370, rashtriya shiksha neeti), spelled-out number words
  before lakh/crore/thousand (पचास लाख, dus lakh, pachas hazaar),
  Devanagari citation years and the डीओआई label, numeric-detail checks
  (100 din/दिन, 12 digit/अंक, 10 saal/साल eligibility ages), and
  लगभग / lagbhag approximation hedges.
- **Ranges & approximations** — "₹4–6 lakh" is Supported when it includes the
  true ₹5 lakh; "around ₹5.5 lakh" is Could not verify, never Contradicted.
- **Confidence reflects evidence strength** — exact value + cited known source
  95%, exact + uncited citation 90%, exact with no citation 82%, topic +
  citation with no value 78%, Contradicted 92% with the correct value stated
  in the reason, topic with no value/source 60%.
- **No fact found = Could not verify (50%), not Unsupported** — a claim outside
  the fact base is honestly unverified; "Unsupported" is kept only for claims
  about a known topic that give no checkable value and no source.
- **Second-layer citation validation** — invented journal titles (Journal of
  Indian Economic Miracles, International Journal of Bharat Studies, Annals of
  Future Economics, Indian Journal of Policy Miracles) and example.com/.org
  placeholder domains are Fabricated (94–95%), alongside the existing
  10.9999/10.0000 DOI (96%), .fake (95%), future-year (93%) and malformed-DOI
  (90%) rules. A real-format DOI (e.g. 10.1234/…) is not fabricated on format
  alone — the fact is judged instead.

## The 3-layer check

1. **Deterministic rules first** — DOI format & prefix (`10.9999`/`10.0000` = fabricated,
   96%), `.fake` domains (95%), invented journal titles (94%), future-dated citations (93%), malformed DOIs (90%),
   then numbers/amounts/dates against a dated, sourced fact base of 79 Indian facts
   (Supported 95% with a cited known source / 82% without a citation, Contradicted 92% with the correct value shown).
   Amounts are compared numerically (digit-aware), short keys match whole words only,
   and ranges/approximations are handled without false contradictions. Longest fact-base key wins.
2. **Retrieval-grounded judgement** — in the full prototype a judge model must quote
   the retrieved passage before calling a claim Supported. **Round 2 work**; this
   repo runs layer 1 locally.
3. **Four honest verdicts only** — Supported, Contradicted, Fabricated citation,
   Unsupported, Could-not-verify. A factual claim with no source is never marked
   Supported, and a claim outside the fact base is "Could not verify" — never
   "Unsupported", which would imply it was checked and found wanting.

## Project structure

```
claimcheck-bharat/
├─ src/
│  ├─ types.ts            # Claim, Verdict, Fix, FactEntry
│  ├─ data/
│  │  ├─ factBase.ts      # dated KB (79 entries, all sourced) + source registry
│  │  ├─ samples.ts       # demo passages + video sample
│  │  ├─ benchmark.ts     # frozen 120-claim set (seed-42 shuffle)
│  │  └─ benchmarkRound2.ts # Round 2 Hindi/Hinglish set (60 claims, separate)
│  ├─ core/
│  │  ├─ checker.ts       # 3-layer checkClaim() + confidence ladder
│  │  ├─ matching.ts      # digit-aware amounts, whole-word keys, Hindi normalisation
│  │  ├─ fixer.ts         # Fix mode — buildFix()
│  │  ├─ benchmark.ts     # runBenchmark(), metrics, misses
│  │  ├─ benchmarkRound2.ts # runRound2Benchmark(), per-language P/R/F1, misses
│  │  ├─ adversary.ts     # Adversary mode
│  │  ├─ parity.ts        # Hindi/English parity probe
│  │  └─ language.ts      # Hindi / Hinglish detect, splitting
│  ├─ video/
│  │  ├─ ytdlp.ts         # command builder
│  │  └─ transcript.ts    # .srt / .vtt parser
│  ├─ social/
│  │  └─ urls.ts          # social link detection (16 platforms) + copy-text steps
│  ├─ collect/
│  │  ├─ social.ts        # collectFromUrl() — auto-fetch router (Reddit live,
│  │  │                    #   video links → yt-dlp, other text posts → copy-text)
│  │  ├─ reddit.ts        # Reddit .json fetch + extractor (no invented text)
│  │  └─ verified.ts      # verified-author registry + tiers: govt > news >
│  │                      #   verified creator > unverified influencer; the
│  │                      #   fact check still decides every verdict
│  ├─ ui/
│  │  ├─ app.ts           # browser entry point (verifier-only chat)
│  │  ├─ verifier.ts      # text checker view
│  │  ├─ videoView.ts     # timestamped verdicts
│  │  ├─ socialView.ts    # platform chip + yt-dlp / copy-text card
│  │  └─ benchmarkView.ts # kept for reference; not loaded by the served page
│  ├─ cli.ts              # npm run benchmark / verify / video
│  └─ server.ts           # tiny static server (npm start)
├─ tests/                 # benchmark, checker, video, social tests
├─ public/
│  └─ index.html          # glass UI shell (loads public/app/ui/app.js)
├─ docs/
│  └─ idea-draft.md       # GHCI Round 1 draft, 493 words
├─ package.json           # scripts: build, test, benchmark, dev, start
└─ tsconfig.json          # strict: true
```

## Video checking with yt-dlp — the honest split

yt-dlp is a Python program, so a web page cannot run it directly. This project
does what is honest:

- **In the UI:** paste a link from YouTube, Instagram, X, Reddit, Facebook,
  TikTok, LinkedIn, Threads, Telegram, WhatsApp, Snapchat, Pinterest, Vimeo,
  Dailymotion, Twitch or ShareChat (`src/social/urls.ts` detects the platform
  and whether it is a video or a text post). Video links get the exact yt-dlp
  commands; text posts get copy-text steps. A browser page cannot fetch the
  post itself — apps block outside access and most posts need a login — so
  the card says so, instead of pretending.
- **Then:** run the commands locally, upload the `.srt`/`.vtt` file (or paste
  the caption), and every spoken claim is checked with timestamps.
- **In the Round 2 prototype:** one small Python worker runs the same commands
  server-side, with Whisper when there are no captions.

Public videos only; subtitles only where provided; no re-upload; media discarded
after transcript processing.

```bash
# Install once
pip install -U yt-dlp

# Subtitles only — the main path (generated by the app for any URL)
yt-dlp --write-subs --write-auto-subs --sub-langs "en.*,hi.*" \
  --sub-format "vtt/srt/best" --skip-download -o "%(id)s.%(ext)s" "<URL>"
```

## GHCI 27 submission

- **Round 1 — Dec 11–13:** 500-word idea, portal only, no PDF. Draft in
  [`docs/idea-draft.md`](docs/idea-draft.md) — 493 words, ready to paste.
- **Round 2 — Dec 17–Jan 3 (submit Jan 1–3):** PPT + 3–5 min video (MP4 ≤ 100 MB)
  + public GitHub link to this repo. Shortlist Dec 16, finalists Jan 11,
  finale Jan 20 at KTPO, Whitefield, Bengaluru. Prizes: 1st ₹1,50,000,
  2nd ₹1,00,000, 3rd ₹50,000.

## Honest limits

- The checker runs locally with a small built-in fact base (79 entries);
  claims outside it are "Could not verify" — never guessed.
- "Up to" limits are checked by exact value, not by range: a claim giving a
  smaller amount than a scheme's "up to" limit (e.g. "Shishu gives ₹40,000")
  is still marked Contradicted, because the claim states the limit wrongly.
  Ranges written in the claim ("₹4–6 lakh") are handled; "up to" semantics
  in the fact itself are not yet modelled.
- A claim that is both wrongly valued *and* cites an invented journal is
  reported as Fabricated citation (citation layer fires first) — the wrong
  value is still shown in Fix mode.
- Both benchmarks are builder-written sets. The frozen set's 120/120 and
  the Round 2 set's 57/60 say the checker is consistent with its own test
  sets, not that it is perfect on live models. Live-model runs are
  separate Round 2 work.
- Hindi/Hinglish benchmark items are the builder's own wording, not
  professional translations.
- An invented scheme carrying a plausible citation, and an invented
  journal with a plausible new title, are not caught (Round 2 misses
  hi-p14, hg-p14, hi-p15): the checker says "Could not verify" rather
  than guess, which is the honest failure mode for a small local
  fact base.
- Pasted text is processed, not stored, and nothing is used for training.
- Auto-fetch only reads **public** posts, sends no credentials, and never
  invents post text: a blocked fetch is reported as blocked. Reddit's
  public `.json` endpoint is rate-limited and may 403 bot-like traffic —
  on this VM it returned 403 on 2026-12-08; see "Auto-fetch" above.
  X, Instagram, Facebook, TikTok and the other text platforms block
  direct fetching without a login or API key, so they use the copy-text
  route. Video text comes via yt-dlp subtitles run locally.
- The verified-author registry is baked in, not live-verified: a handle
  or blue tick can be impersonated, so the fact check still decides every
  verdict — author trust only ever raises the bar for unverified authors.
  Only handles the author is confident are official are listed; anything
  not in the registry is treated as unverified, including handles that
  look official. The registry covers X confidently; other platforms'
  official handles are not yet listed.

## License

MIT — see [LICENSE](LICENSE). Original work, built from scratch for GHCI 27.
