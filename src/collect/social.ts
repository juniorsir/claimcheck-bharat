/**
 * Social auto-fetch — src/collect/social.ts.
 *
 * One entry point: collectFromUrl(url). Given a social-media link it
 * fetches the post text automatically where that is honestly possible,
 * and says so plainly where it is not. It NEVER fakes text.
 *
 * What actually works today:
 * - Reddit: public .json endpoint, no login (see src/collect/reddit.ts).
 * - YouTube / Instagram / X / Facebook / TikTok / Vimeo / Dailymotion:
 *   video links — yt-dlp subtitle route (src/video/ytdlp.ts). The
 *   collector does not run yt-dlp itself; it hands back the exact
 *   commands, because yt-dlp is a Python program that must run locally.
 * - X / Instagram / Facebook / TikTok / LinkedIn / Threads / Telegram /
 *   WhatsApp / Snapchat / Pinterest / Twitch / ShareChat: text posts —
 *   these platforms block direct fetching without a login or an API key,
 *   so the collector returns copy-text steps instead of invented text.
 *
 * The CLI (`npm run collect -- <url>`) runs the checker on whatever
 * was genuinely fetched, and prints the origin (made-by + platform)
 * alongside every verdict and its verified source.
 */
import { fetchRedditPost, type RedditFetchError, type RedditPost } from "./reddit.js";
import { buildYtDlpCommands, type YtDlpCommand } from "../video/ytdlp.js";
import { copyTextSteps, detectSocialLink, type SocialLink } from "../social/urls.js";
import {
  classifyAuthor,
  extractHandleFromUrl,
  type AuthorTrust,
} from "./verified.js";

export type CollectedPost = RedditPost;

export type CollectStatus = "fetched" | "needs-copy" | "needs-ytdlp" | "error";

export interface CollectResult {
  status: CollectStatus;
  /** Platform + kind, from src/social/urls.ts — always known, even on failure. */
  link: SocialLink;
  /** Present only when text was genuinely fetched (Reddit today). */
  post?: CollectedPost;
  /**
   * Plain-language next step when text could NOT be fetched automatically:
   * yt-dlp commands for video links, copy-text steps for text posts, or
   * the Reddit error message. Empty when status is "fetched".
   */
  instructions: string[];
  /** yt-dlp commands, only for video links. */
  ytDlpCommands?: YtDlpCommand[];
  /** The Reddit (or other) error, only when status is "error". */
  error?: RedditFetchError;
  /**
   * Author trust for whoever made the post — verified govt / news /
   * creator / unverified. For a fetched Reddit post it is classified
   * from the post author; for other links from the handle in the URL
   * when the URL names one; otherwise "unverified" with no author.
   * The fact check still decides every verdict (see verified.ts).
   */
  authorTrust: AuthorTrust;
}

const BLOCKED_TEXT_NOTE =
  "This platform blocks direct fetching without a login or an API key, so ClaimCheck cannot pull the post text itself. It will not guess or invent the text — copy it from the app instead (steps below) and paste it here.";

const BLOCKED_VIDEO_NOTE =
  "This platform blocks direct fetching from a page/server without a login. Video text comes via yt-dlp subtitles instead — run the commands below locally, then check the .srt/.vtt it produces.";

/**
 * Collect a social post by URL. `fetchFn` is injectable (tests pass a
 * stub; the CLI uses the real global fetch). Never throws for a
 * blocked/failed fetch — that is a result, not a crash.
 */
export async function collectFromUrl(
  url: string,
  fetchFn: typeof fetch = fetch,
): Promise<CollectResult> {
  const link = detectSocialLink(url);
  if (link === null) {
    return {
      status: "error",
      link: { platform: "Unknown", kind: "unknown", url, label: "Unknown link" },
      instructions: ["That is not a valid URL. Paste a full social-media link, e.g. a Reddit post URL."],
      error: { kind: "invalid", message: "Not a valid URL." },
      authorTrust: classifyAuthor(null, "Unknown"),
    };
  }

  // Author trust from the handle in the URL, where the URL names one
  // (X / Instagram / YouTube). Reddit post URLs carry no author — the
  // fetched post's author is classified below instead.
  const urlHandle = extractHandleFromUrl(url);
  const urlAuthorTrust = urlHandle
    ? classifyAuthor(urlHandle.handle, urlHandle.platform)
    : classifyAuthor(null, link.platform);

  if (link.platform === "Reddit") {
    const result = await fetchRedditPost(url, fetchFn);
    if (result.ok) {
      return {
        status: "fetched",
        link,
        post: result.post,
        instructions: [],
        // Reddit authors are classified as-is: a govt handle would only
        // count if it were in the registry for Reddit — it is not, so
        // a Reddit author is unverified unless the registry grows.
        authorTrust: classifyAuthor(result.post.author, "Reddit"),
      };
    }
    return {
      status: "error",
      link,
      instructions: [result.error.message],
      error: result.error,
      authorTrust: urlAuthorTrust,
    };
  }

  if (link.kind === "video") {
    return {
      status: "needs-ytdlp",
      link,
      instructions: [BLOCKED_VIDEO_NOTE, ...buildYtDlpCommands(url).map((c) => `${c.title}: ${c.command}`)],
      ytDlpCommands: buildYtDlpCommands(url),
      authorTrust: urlAuthorTrust,
    };
  }

  // Text post on a platform that blocks direct fetching.
  return {
    status: "needs-copy",
    link,
    instructions: [BLOCKED_TEXT_NOTE, ...copyTextSteps(link)],
    authorTrust: urlAuthorTrust,
  };
}
