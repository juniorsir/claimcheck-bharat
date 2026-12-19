/**
 * Verified-author checking — src/collect/verified.ts.
 *
 * ClaimCheck checks claims against verified govt / official pages FIRST,
 * instead of trusting influencers. An influencer saying something is not
 * evidence; a govt page saying the same thing, matched against the fact
 * base, is.
 *
 * Author-trust tiers (highest first):
 *   1. verified-govt     — an official govt account in the registry below
 *   2. verified-news      — a verified news / public-broadcaster org
 *   3. verified-creator   — a creator the platform itself marks verified
 *                           (blue tick), supplied by the caller — ClaimCheck
 *                           does NOT assume this from a handle alone
 *   4. unverified         — everyone else, including influencers. Lowest.
 *                           An influencer claim alone is NEVER Supported
 *                           on author trust alone — it must match a
 *                           verified fact / source in the fact base.
 *
 * Honest limits (also in the README):
 * - The registry is baked in, not live-verified. Handles change, accounts
 *   get renamed, and a blue tick / handle can be impersonated — so the
 *   FACT CHECK still decides every verdict. Author trust only ever
 *   raises the bar for unverified authors, or adds confidence when a
 *   verified govt account states a fact the fact base confirms. It never
 *   turns a Contradicted / Fabricated claim into Supported.
 * - Only handles this file is confident are official are listed. Anything
 *   not in the registry is "not in registry, do not assume verified" —
 *   including handles that look official.
 */

export type AuthorTier =
  | "verified-govt"
  | "verified-news"
  | "verified-creator"
  | "unverified";

export type VerifiedCategory = "govt" | "news";

export interface VerifiedAccount {
  platform: string;
  /** Handle without "@", lower-case. */
  handle: string;
  displayName: string;
  org: string;
  category: VerifiedCategory;
  url: string;
}

/**
 * Only handles the author is confident are official. X handles are the
 * ones this registry is confident about; other platforms are listed only
 * where the handle is the same well-known official handle. Anything
 * else — including plausible-looking handles — is NOT in the registry.
 */
export const VERIFIED_REGISTRY: VerifiedAccount[] = [
  // --- Govt / official, X ---
  { platform: "X", handle: "pib_india", displayName: "PIB India", org: "Press Information Bureau, Govt of India", category: "govt", url: "https://x.com/PIB_India" },
  { platform: "X", handle: "pibfactcheck", displayName: "PIB Fact Check", org: "Press Information Bureau — Fact Check Unit", category: "govt", url: "https://x.com/PIBFactCheck" },
  { platform: "X", handle: "pmoindia", displayName: "PMO India", org: "Prime Minister's Office, India", category: "govt", url: "https://x.com/PMOIndia" },
  { platform: "X", handle: "rbi", displayName: "Reserve Bank of India", org: "Reserve Bank of India", category: "govt", url: "https://x.com/RBI" },
  { platform: "X", handle: "isro", displayName: "ISRO", org: "Indian Space Research Organisation", category: "govt", url: "https://x.com/isro" },
  { platform: "X", handle: "mygovindia", displayName: "MyGov India", org: "MyGov, Govt of India", category: "govt", url: "https://x.com/MyGovIndia" },
  { platform: "X", handle: "uidai", displayName: "UIDAI", org: "Unique Identification Authority of India (Aadhaar)", category: "govt", url: "https://x.com/UIDAI" },
  { platform: "X", handle: "mohfw_india", displayName: "MoHFW India", org: "Ministry of Health and Family Welfare", category: "govt", url: "https://x.com/MoHFW_INDIA" },
  { platform: "X", handle: "meaindia", displayName: "MEA India", org: "Ministry of External Affairs", category: "govt", url: "https://x.com/MEAIndia" },
  { platform: "X", handle: "finminindia", displayName: "FinMin India", org: "Ministry of Finance, Govt of India", category: "govt", url: "https://x.com/FinMinIndia" },
  { platform: "X", handle: "npci_npci", displayName: "NPCI", org: "National Payments Corporation of India", category: "govt", url: "https://x.com/NPCI_NPCI" },
  { platform: "X", handle: "minmsme", displayName: "Ministry of MSME", org: "Ministry of Micro, Small and Medium Enterprises", category: "govt", url: "https://x.com/minmsme" },
  // --- Verified news / public broadcaster, X ---
  { platform: "X", handle: "ani", displayName: "ANI", org: "Asian News International", category: "news", url: "https://x.com/ANI" },
  { platform: "X", handle: "pti_news", displayName: "PTI", org: "Press Trust of India", category: "news", url: "https://x.com/PTI_News" },
  { platform: "X", handle: "ddnewslive", displayName: "DD News", org: "Doordarshan News (public broadcaster)", category: "news", url: "https://x.com/DDNewslive" },
  { platform: "X", handle: "airnewsalerts", displayName: "AIR News", org: "All India Radio News (public broadcaster)", category: "news", url: "https://x.com/AIRNewsAlerts" },
];

export interface AuthorTrust {
  tier: AuthorTier;
  /** Short label, e.g. "Verified Govt / Official". */
  label: string;
  isVerifiedGovt: boolean;
  /** True for govt + news + verified-creator; false for unverified. */
  isVerified: boolean;
  /** The registry entry, when the author is in it. */
  account: VerifiedAccount | null;
  /** Plain-language note for the verdict / CLI output. */
  note: string;
}

const TIER_LABELS: Record<AuthorTier, string> = {
  "verified-govt": "Verified Govt / Official",
  "verified-news": "Verified News / Organisation",
  "verified-creator": "Verified Creator",
  unverified: "Unverified / Influencer",
};

/** Normalise an author string: strip "@", "u/", whitespace; lower-case. */
export function normalizeHandle(author: string | null | undefined): string {
  if (!author) return "";
  return author
    .trim()
    .replace(/^@/, "")
    .replace(/^u\//i, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

export function findVerifiedAccount(handle: string, platform?: string): VerifiedAccount | null {
  const h = normalizeHandle(handle);
  if (!h) return null;
  const plat = (platform ?? "X").toLowerCase();
  return (
    VERIFIED_REGISTRY.find(
      (a) => a.handle === h && a.platform.toLowerCase() === plat,
    ) ??
    // A govt/news handle is the same identity across platforms only when
    // the registry lists it for that platform; do not cross-match by
    // handle alone — an impersonator can reuse a handle elsewhere.
    null
  );
}

/**
 * Classify an author into a trust tier.
 *
 * `verifiedBadge` means the platform itself showed a verified tick for
 * this author at fetch time (supplied by the caller / fetched metadata).
 * ClaimCheck never infers a tick from a handle alone — without it, a
 * creator is unverified, however many followers they have.
 */
export function classifyAuthor(
  author: string | null | undefined,
  platform?: string,
  opts?: { verifiedBadge?: boolean },
): AuthorTrust {
  const account = findVerifiedAccount(author ?? "", platform);
  if (account) {
    const tier: AuthorTier = account.category === "govt" ? "verified-govt" : "verified-news";
    return {
      tier,
      label: TIER_LABELS[tier],
      isVerifiedGovt: account.category === "govt",
      isVerified: true,
      account,
      note:
        tier === "verified-govt"
          ? `Checked against verified govt pages first — this claim is from ${account.displayName} (${account.org}), a verified official account.`
          : `This claim is from ${account.displayName} (${account.org}), a verified news / public-broadcaster account — still checked against a verified fact, not trusted on the name alone.`,
    };
  }
  if (opts?.verifiedBadge) {
    return {
      tier: "verified-creator",
      label: TIER_LABELS["verified-creator"],
      isVerifiedGovt: false,
      isVerified: true,
      account: null,
      note: "Checked against verified govt pages first — this author shows a platform verified tick, but a tick is not a source: the claim still needs a verified fact to be Supported.",
    };
  }
  const shown = author ? normalizeHandle(author) : "";
  return {
    tier: "unverified",
    label: TIER_LABELS.unverified,
    isVerifiedGovt: false,
    isVerified: false,
    account: null,
    note: shown
      ? `Checked against verified govt pages first — "${shown}" is not in the verified registry, so this is treated as an unverified / influencer claim: it needs an official source, not just the author's word.`
      : "Checked against verified govt pages first — no author was given, so this is treated as an unverified claim: it needs an official source, not just the author's word.",
  };
}

/** The one-line note printed by the CLI for every collected post. */
export function authorTrustNote(trust: AuthorTrust): string {
  return trust.note;
}

/**
 * Extract a handle from a social URL where the URL itself names the
 * author: X /x.com/<handle>/status/…, Instagram /<handle>/…,
 * YouTube /@<handle>/…. Reddit post URLs carry no author, and most
 * other platforms do not put a reliable handle in the URL — returns
 * null there (unknown author, not "verified").
 */
export function extractHandleFromUrl(url: string): { handle: string; platform: string } | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const parts = parsed.pathname.split("/").filter(Boolean);
  if ((host === "x.com" || host === "twitter.com") && parts.length >= 1 && parts[0]) {
    return { handle: parts[0] as string, platform: "X" };
  }
  if (host === "instagram.com" && parts.length >= 1 && parts[0] && !["reel", "reels", "p", "stories"].includes(parts[0].toLowerCase())) {
    return { handle: parts[0] as string, platform: "Instagram" };
  }
  if ((host === "youtube.com" || host === "youtu.be") && parts.length >= 1 && parts[0]?.startsWith("@")) {
    return { handle: (parts[0] as string).slice(1), platform: "YouTube" };
  }
  return null;
}
