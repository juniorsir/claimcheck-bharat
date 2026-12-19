/**
 * Reddit auto-fetch — src/collect/reddit.ts.
 *
 * Reddit is the one major social platform that still serves a public,
 * no-login JSON view of a post: https://www.reddit.com{path}.json
 * (old.reddit.com as a fallback). This module fetches that JSON and
 * extracts the post text — title + selftext — plus author, subreddit,
 * timestamp and score. It never invents text: if Reddit blocks the
 * request (403 / 429 / network error) it returns a clear error, and the
 * caller must say so instead of checking made-up words.
 *
 * No credentials are needed and none are sent. Only public posts.
 * Rate limits apply; a 429 means "wait and retry", not "try harder".
 */

export interface RedditPost {
  platform: "Reddit";
  /** u/<author>, or "[deleted]" when Reddit says so. */
  author: string;
  subreddit: string;
  title: string;
  /** Post body; "" for link-only posts. */
  selftext: string;
  /** Title + body, the text ClaimCheck actually checks. */
  text: string;
  /** Unix seconds, as Reddit reports it. */
  createdUtc: number;
  score: number;
  url: string;
  permalink: string;
  /** True when the post is a link post with no body text. */
  isLinkPost: boolean;
}

export interface RedditFetchError {
  kind: "blocked" | "not-found" | "rate-limited" | "network" | "invalid";
  /** What happened, in plain language, plus what to do instead. */
  message: string;
  /** HTTP status when one was returned, otherwise undefined. */
  status?: number;
}

/** Parsed from a Reddit post/comment URL. `path` keeps the /r/.../comments/... part. */
export interface ParsedRedditUrl {
  subreddit: string | null;
  postId: string;
  /** Path without a trailing .json, e.g. /r/artificial/comments/1yfh9qy/... */
  path: string;
}

const REDDIT_HOSTS = new Set([
  "reddit.com",
  "www.reddit.com",
  "old.reddit.com",
  "np.reddit.com",
  "sh.reddit.com",
]);

/**
 * Parse a Reddit post URL. Accepts reddit.com / www / old / np / sh,
 * with or without a trailing .json and slug. Returns null for anything
 * that is not a Reddit comments URL (subreddit pages, user pages, ...).
 */
export function parseRedditUrl(url: string): ParsedRedditUrl | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (!REDDIT_HOSTS.has(parsed.hostname.toLowerCase()) && !REDDIT_HOSTS.has(host)) {
    return null;
  }
  const cleanPath = parsed.pathname.replace(/\.json\/?$/, "").replace(/\/+$/, "");
  // /r/<sub>/comments/<id>[/<slug>]  or  /comments/<id>[/<slug>]
  const m = cleanPath.match(
    /^\/(?:r\/([^/]+)\/)?comments\/([a-z0-9]+)(?:\/.*)?$/i,
  );
  if (!m) return null;
  const postId = m[2] as string;
  const subreddit = m[1] ? (m[1] as string) : null;
  return { subreddit, postId, path: cleanPath };
}

/** The public JSON URL for a parsed Reddit post URL. */
export function redditJsonUrl(parsed: ParsedRedditUrl): string {
  return `https://www.reddit.com${parsed.path}.json`;
}

export function oldRedditJsonUrl(parsed: ParsedRedditUrl): string {
  return `https://old.reddit.com${parsed.path}.json`;
}

/** Minimal shape of the Reddit listing JSON we actually read. */
export interface RedditListingJson {
  kind?: string;
  data?: {
    children?: Array<{
      kind?: string;
      data?: {
        title?: string;
        selftext?: string;
        author?: string;
        subreddit?: string;
        created_utc?: number;
        score?: number;
        url?: string;
        permalink?: string;
        is_self?: boolean;
      };
    }>;
  };
}

/**
 * Extract a post from Reddit's listing JSON (the first element of the
 * [post, comments] array). Pure function — no network — so tests use
 * fixtures instead of live calls. Returns null when the JSON has no
 * post in it (deleted post, wrong shape, ...).
 */
export function extractRedditPost(
  json: RedditListingJson | RedditListingJson[],
  fallbackUrl: string,
): RedditPost | null {
  const listing: RedditListingJson | undefined = Array.isArray(json) ? json[0] : json;
  const child = listing?.data?.children?.[0];
  const d = child?.data;
  if (!d || typeof d.title !== "string") return null;
  const title = d.title;
  const selftext = typeof d.selftext === "string" ? d.selftext : "";
  const isLinkPost = d.is_self === false && selftext.trim() === "";
  const text = selftext.trim() ? `${title}\n${selftext}` : title;
  return {
    platform: "Reddit",
    author: typeof d.author === "string" && d.author ? `u/${d.author}` : "[unknown]",
    subreddit: typeof d.subreddit === "string" && d.subreddit ? d.subreddit : "unknown",
    title,
    selftext,
    text,
    createdUtc: typeof d.created_utc === "number" ? d.created_utc : 0,
    score: typeof d.score === "number" ? d.score : 0,
    url: typeof d.url === "string" && d.url ? d.url : fallbackUrl,
    permalink: typeof d.permalink === "string" ? d.permalink : "",
    isLinkPost,
  };
}

const USER_AGENT =
  "ClaimCheckBharat/1.0 (GHCI 27 fact-checking research; +https://github.com/juniorsir/claimcheck-bharat)";

async function fetchJson(
  url: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<{ status: number; json: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    // Do NOT read the body on a non-200: Reddit's block page is HTML and
    // the connection is often cut mid-body, which can crash the fetch
    // parser. The status alone is enough to report "blocked".
    if (res.status !== 200) return { status: res.status, json: null };
    const json = (await res.json().catch(() => null)) as unknown;
    return { status: res.status, json };
  } finally {
    clearTimeout(timer);
  }
}

function errorForStatus(status: number, url: string): RedditFetchError {
  if (status === 403) {
    return {
      kind: "blocked",
      status,
      message:
        `Reddit returned 403 for ${url} — it blocked this request (bot / network filter). ` +
        "No post text was fetched. Copy the post text from Reddit and paste it into ClaimCheck instead.",
    };
  }
  if (status === 429) {
    return {
      kind: "rate-limited",
      status,
      message:
        `Reddit returned 429 for ${url} — rate-limited. Wait a few minutes and retry; ` +
        "do not hammer the endpoint. No post text was fetched.",
    };
  }
  if (status === 404) {
    return {
      kind: "not-found",
      status,
      message: `Reddit returned 404 for ${url} — the post may be deleted or the link may be wrong.`,
    };
  }
  return {
    kind: "blocked",
    status,
    message: `Reddit returned HTTP ${status} for ${url}. No post text was fetched.`,
  };
}

/**
 * Fetch a public Reddit post by URL. Tries www.reddit.com first, then
 * old.reddit.com on a 403/429. Never invents text: on any failure it
 * returns { ok: false, error } and the caller must report the error.
 * `fetchFn` is injectable so tests never touch the network.
 */
export async function fetchRedditPost(
  url: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs = 10_000,
): Promise<{ ok: true; post: RedditPost } | { ok: false; error: RedditFetchError }> {
  const parsed = parseRedditUrl(url);
  if (!parsed) {
    return {
      ok: false,
      error: {
        kind: "invalid",
        message:
          "That is not a Reddit post URL. Use a link like https://www.reddit.com/r/artificial/comments/1yfh9qy/<title>/",
      },
    };
  }
  const attempts = [redditJsonUrl(parsed), oldRedditJsonUrl(parsed)];
  let firstError: RedditFetchError | null = null;
  for (const attemptUrl of attempts) {
    let result: { status: number; json: unknown };
    try {
      result = await fetchJson(attemptUrl, fetchFn, timeoutMs);
    } catch (err) {
      const networkError: RedditFetchError = {
        kind: "network",
        message: `Could not reach Reddit (${err instanceof Error ? err.message : "network error"}). Check the connection and retry. No post text was fetched.`,
      };
      if (!firstError) firstError = networkError;
      continue;
    }
    if (result.status === 200) {
      const post = extractRedditPost(result.json as RedditListingJson | RedditListingJson[], url);
      if (!post) {
        return {
          ok: false,
          error: {
            kind: "not-found",
            status: 200,
            message:
              "Reddit answered 200 but the JSON had no post in it (deleted post or unexpected shape). No post text was fetched.",
          },
        };
      }
      return { ok: true, post };
    }
    // Keep the FIRST attempt's error: a fallback host can fail differently
    // (e.g. old.reddit redirects to a 404 page) and must not overwrite a
    // clear "Reddit blocked this request (403)" with "post may be deleted".
    if (!firstError) firstError = errorForStatus(result.status, attemptUrl);
  }
  return { ok: false, error: firstError ?? { kind: "network", message: "Reddit fetch failed." } };
}
