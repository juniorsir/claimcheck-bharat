/**
 * Verified-author tests — registry, tiers, and the verified-first rule.
 * Fixtures only, no live network. The fact check still decides every
 * verdict; author trust only moves the bar (see checker.ts).
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyAuthor,
  extractHandleFromUrl,
  findVerifiedAccount,
  normalizeHandle,
  VERIFIED_REGISTRY,
} from "../src/collect/verified.js";
import { checkClaim, checkClaimWithAuthor } from "../src/core/checker.js";
import { collectFromUrl } from "../src/collect/social.js";

// A fact-matched claim: PM-KISAN ₹6,000/year is in the fact base.
const PM_KISAN_TRUE =
  "PM-KISAN gives eligible farmer families ₹6,000 per year, in three instalments of ₹2,000.";
// A topic-only claim: matches a topic, carries a citation, no checkable value.
const TOPIC_ONLY =
  "Digital India is a flagship government programme (Press Information Bureau, 2024).";
// A wrong-value claim: the fact base says ₹6,000, not ₹10,000.
const PM_KISAN_WRONG = "PM-KISAN gives eligible farmer families ₹10,000 per year.";
// A fabricated-citation claim.
const FAKE_DOI =
  "PM-KISAN gives ₹6,000 per year, according to a study with DOI 10.9999/fake.1234.";

test("registry: only confident official handles are listed, and they are govt/news", () => {
  assert.ok(VERIFIED_REGISTRY.length >= 12);
  const handles = VERIFIED_REGISTRY.map((a) => a.handle);
  for (const h of ["pib_india", "pmoindia", "rbi", "isro", "mygovindia", "uidai", "mohfw_india"]) {
    assert.ok(handles.includes(h), `registry should include @${h}`);
  }
  for (const h of ["ani", "pti_news", "ddnewslive"]) {
    assert.ok(handles.includes(h), `registry should include @${h}`);
  }
  // Every entry has a category, org and URL — no bare handle.
  for (const a of VERIFIED_REGISTRY) {
    assert.ok(a.org.length > 0 && a.url.startsWith("https://"));
    assert.ok(a.category === "govt" || a.category === "news");
  }
  // Nothing that merely looks official is assumed in.
  assert.ok(!handles.includes("pib_india_official"));
  assert.ok(!handles.includes("pmmodi"));
});

test("classifyAuthor: govt handle recognised, case-insensitive, @ stripped", () => {
  const t = classifyAuthor("@PIB_India", "X");
  assert.equal(t.tier, "verified-govt");
  assert.equal(t.isVerifiedGovt, true);
  assert.equal(t.isVerified, true);
  assert.equal(t.account?.org, "Press Information Bureau, Govt of India");
  assert.match(t.note, /verified govt pages first/);
  assert.equal(classifyAuthor("pmoindia", "X").tier, "verified-govt");
  assert.equal(classifyAuthor("RBI", "X").tier, "verified-govt");
  assert.equal(classifyAuthor("u/PIB_India", "X").tier, "verified-govt");
});

test("classifyAuthor: verified news org is a lower tier than govt, still verified", () => {
  const t = classifyAuthor("ANI", "X");
  assert.equal(t.tier, "verified-news");
  assert.equal(t.isVerifiedGovt, false);
  assert.equal(t.isVerified, true);
  assert.match(t.note, /verified news/);
});

test("classifyAuthor: influencer handle flagged lowest tier", () => {
  const t = classifyAuthor("@techguru123", "X");
  assert.equal(t.tier, "unverified");
  assert.equal(t.isVerifiedGovt, false);
  assert.equal(t.isVerified, false);
  assert.equal(t.account, null);
  assert.match(t.note, /not in the verified registry/);
  assert.match(t.note, /influencer/);
});

test("classifyAuthor: unknown handle = unverified, do not assume verified", () => {
  assert.equal(classifyAuthor("some_random_person", "X").tier, "unverified");
  assert.equal(classifyAuthor("PIB_India_Official", "X").tier, "unverified");
  assert.equal(classifyAuthor(null, "X").tier, "unverified");
  assert.equal(classifyAuthor("", "X").tier, "unverified");
  // A govt handle on the wrong platform is NOT cross-matched: an
  // impersonator can reuse a handle elsewhere.
  assert.equal(classifyAuthor("PIB_India", "Instagram").tier, "unverified");
});

test("classifyAuthor: verified badge alone gives verified-creator, never govt", () => {
  const t = classifyAuthor("some_creator", "X", { verifiedBadge: true });
  assert.equal(t.tier, "verified-creator");
  assert.equal(t.isVerifiedGovt, false);
  assert.equal(t.isVerified, true);
  // Without a badge, the same creator is unverified.
  assert.equal(classifyAuthor("some_creator", "X").tier, "unverified");
});

test("normalizeHandle / extractHandleFromUrl: handles pulled from URLs, Reddit has none", () => {
  assert.equal(normalizeHandle("@PIB_India"), "pib_india");
  assert.equal(normalizeHandle("u/Madie_with_brain"), "madie_with_brain");
  assert.deepEqual(extractHandleFromUrl("https://x.com/PIB_India/status/123"), {
    handle: "PIB_India",
    platform: "X",
  });
  assert.deepEqual(extractHandleFromUrl("https://www.youtube.com/@isro"), {
    handle: "isro",
    platform: "YouTube",
  });
  assert.equal(
    extractHandleFromUrl("https://www.reddit.com/r/artificial/comments/1yfh9qy/title/"),
    null,
  );
});

test("checkClaimWithAuthor: govt claim matching a fact = Supported with high confidence", () => {
  const v = checkClaimWithAuthor({ text: PM_KISAN_TRUE }, "PIB_India", "X");
  assert.equal(v.label, "Supported");
  assert.equal(v.confidence, 95);
  assert.equal(v.authorTier, "verified-govt");
  assert.equal(v.isVerifiedGovt, true);
  assert.match(v.authorNote ?? "", /verified govt pages first/);
});

test("checkClaimWithAuthor: influencer claim matching a fact = Supported on the fact, not the author", () => {
  const v = checkClaimWithAuthor({ text: PM_KISAN_TRUE }, "techguru123", "X");
  assert.equal(v.label, "Supported");
  assert.equal(v.authorTier, "unverified");
  assert.equal(v.isVerifiedGovt, false);
  assert.match(v.why, /not on the author's word/);
});

test("checkClaimWithAuthor: influencer claim without a verified fact = not Supported", () => {
  // Plain checker gives this topic-only claim Supported (78%) on its
  // citation; an unverified author must not carry that.
  const plain = checkClaim({ text: TOPIC_ONLY });
  assert.equal(plain.label, "Supported");
  const v = checkClaimWithAuthor({ text: TOPIC_ONLY }, "random_influencer", "X");
  assert.notEqual(v.label, "Supported");
  assert.equal(v.label, "Could not verify");
  assert.match(v.why, /influencer claim alone is never Supported/);
  // The same claim from a govt author keeps its plain verdict.
  const govt = checkClaimWithAuthor({ text: TOPIC_ONLY }, "PIB_India", "X");
  assert.equal(govt.label, "Supported");
});

test("checkClaimWithAuthor: author trust never overrides a fact check", () => {
  const wrongGovt = checkClaimWithAuthor({ text: PM_KISAN_WRONG }, "PIB_India", "X");
  assert.equal(wrongGovt.label, "Contradicted");
  const fakeGovt = checkClaimWithAuthor({ text: FAKE_DOI }, "PMOIndia", "X");
  assert.equal(fakeGovt.label, "Fabricated citation");
  const wrongInfluencer = checkClaimWithAuthor({ text: PM_KISAN_WRONG }, "techguru123", "X");
  assert.equal(wrongInfluencer.label, "Contradicted");
});

test("collectFromUrl: X link carries author trust from the handle in the URL", async () => {
  const govt = await collectFromUrl("https://x.com/PIB_India/status/123456");
  assert.equal(govt.authorTrust.tier, "verified-govt");
  assert.equal(govt.authorTrust.isVerifiedGovt, true);
  const influencer = await collectFromUrl("https://x.com/techguru123/status/123456");
  assert.equal(influencer.authorTrust.tier, "unverified");
  assert.match(influencer.authorTrust.note, /Checked against verified govt pages first/);
});

test("collectFromUrl: fetched Reddit post author is unverified unless in the registry", async () => {
  const fixture = [
    {
      kind: "Listing",
      data: {
        children: [
          {
            kind: "t3",
            data: {
              title: "PM-KISAN gives ₹6,000 per year.",
              selftext: "",
              author: "Madie_with_brain",
              subreddit: "artificial",
              created_utc: 1765143557,
              score: 1,
              url: "https://www.reddit.com/r/artificial/comments/1yfh9qy/title/",
              permalink: "/r/artificial/comments/1yfh9qy/title/",
              is_self: true,
            },
          },
        ],
      },
    },
  ];
  const stubFetch = (async (): Promise<Response> =>
    new Response(JSON.stringify(fixture), { status: 200 })) as typeof fetch;
  const result = await collectFromUrl(
    "https://www.reddit.com/r/artificial/comments/1yfh9qy/title/",
    stubFetch,
  );
  assert.equal(result.status, "fetched");
  assert.equal(result.authorTrust.tier, "unverified");
  assert.equal(result.authorTrust.isVerifiedGovt, false);
});
