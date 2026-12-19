/**
 * Auto-fetch collector tests — Reddit URL parsing / post extraction
 * (fixtures only, no live network) and honest "blocked platform" results.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  extractRedditPost,
  fetchRedditPost,
  oldRedditJsonUrl,
  parseRedditUrl,
  redditJsonUrl,
  type RedditListingJson,
} from "../src/collect/reddit.js";
import { collectFromUrl } from "../src/collect/social.js";

const POST_URL =
  "https://www.reddit.com/r/artificial/comments/1yfh9qy/big_tech_won_the_ai_race_open_source_is_winning/";

/** Minimal fixture shaped like Reddit's [post, comments] listing JSON. */
function fixture(): RedditListingJson[] {
  return [
    {
      kind: "Listing",
      data: {
        children: [
          {
            kind: "t3",
            data: {
              title: "Big Tech won the AI race. Open source is winning the war. Change my mind.",
              selftext:
                "The frontier models are closed. But the interesting work is happening in the open — local models, fine-tuning, agents you can run yourself.",
              author: "Madie_with_brain",
              subreddit: "artificial",
              created_utc: 1765143557,
              score: 12,
              url: "https://www.reddit.com/r/artificial/comments/1yfh9qy/big_tech_won_the_ai_race_open_source_is_winning/",
              permalink: "/r/artificial/comments/1yfh9qy/big_tech_won_the_ai_race_open_source_is_winning/",
              is_self: true,
            },
          },
        ],
      },
    },
  ];
}

test("parseRedditUrl: post URL, old.reddit, .json suffix, and /comments/ without subreddit", () => {
  const p = parseRedditUrl(POST_URL);
  assert.equal(p?.subreddit, "artificial");
  assert.equal(p?.postId, "1yfh9qy");
  assert.equal(p?.path, "/r/artificial/comments/1yfh9qy/big_tech_won_the_ai_race_open_source_is_winning");
  assert.equal(parseRedditUrl("https://old.reddit.com/r/india/comments/abc123/title/")?.postId, "abc123");
  assert.equal(parseRedditUrl("https://www.reddit.com/r/india/comments/abc123/title.json")?.postId, "abc123");
  assert.equal(parseRedditUrl("https://www.reddit.com/comments/abc123/")?.postId, "abc123");
  assert.equal(parseRedditUrl("https://www.reddit.com/r/india/comments/abc123/title/")?.subreddit, "india");
});

test("parseRedditUrl: non-post URLs are null", () => {
  assert.equal(parseRedditUrl("https://www.reddit.com/r/artificial/"), null);
  assert.equal(parseRedditUrl("https://www.reddit.com/user/Madie_with_brain/"), null);
  assert.equal(parseRedditUrl("https://x.com/user/status/123"), null);
  assert.equal(parseRedditUrl("not a url"), null);
});

test("redditJsonUrl: www + old hosts, .json appended", () => {
  const p = parseRedditUrl(POST_URL)!;
  assert.equal(
    redditJsonUrl(p),
    "https://www.reddit.com/r/artificial/comments/1yfh9qy/big_tech_won_the_ai_race_open_source_is_winning.json",
  );
  assert.equal(
    oldRedditJsonUrl(p),
    "https://old.reddit.com/r/artificial/comments/1yfh9qy/big_tech_won_the_ai_race_open_source_is_winning.json",
  );
});

test("extractRedditPost: title + selftext, author, subreddit, score, timestamp", () => {
  const post = extractRedditPost(fixture(), POST_URL);
  assert.equal(post?.author, "u/Madie_with_brain");
  assert.equal(post?.subreddit, "artificial");
  assert.equal(post?.score, 12);
  assert.equal(post?.createdUtc, 1765143557);
  assert.equal(post?.isLinkPost, false);
  assert.match(post?.text ?? "", /Big Tech won the AI race/);
  assert.match(post?.text ?? "", /local models, fine-tuning/);
});

test("extractRedditPost: link-only post returns title only and isLinkPost", () => {
  const json = fixture();
  const data = json[0]?.data?.children?.[0]?.data;
  if (data) {
    data.selftext = "";
    data.is_self = false;
  }
  const post = extractRedditPost(json, POST_URL);
  assert.equal(post?.isLinkPost, true);
  assert.equal(post?.text, post?.title);
});

test("extractRedditPost: empty listing / no title returns null — never invents a post", () => {
  assert.equal(extractRedditPost([], POST_URL), null);
  assert.equal(extractRedditPost({ data: { children: [] } }, POST_URL), null);
  assert.equal(
    extractRedditPost([{ data: { children: [{ data: { selftext: "x" } }] } }], POST_URL),
    null,
  );
});

test("fetchRedditPost: stubbed fetch returns the post; 403 on both hosts is a blocked error, not fake text", async () => {
  const stubFetch = (async (_url: string): Promise<Response> => {
    return new Response(JSON.stringify(fixture()), { status: 200 });
  }) as typeof fetch;
  const ok = await fetchRedditPost(POST_URL, stubFetch);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.post.author, "u/Madie_with_brain");

  const blockedFetch = (async (): Promise<Response> =>
    new Response("blocked", { status: 403 })) as typeof fetch;
  const blocked = await fetchRedditPost(POST_URL, blockedFetch);
  assert.equal(blocked.ok, false);
  if (!blocked.ok) {
    assert.equal(blocked.error.kind, "blocked");
    assert.equal(blocked.error.status, 403);
    assert.match(blocked.error.message, /No post text was fetched/);
  }
});

test("fetchRedditPost: 429 is rate-limited; invalid URL is invalid", async () => {
  const limited = (async (): Promise<Response> =>
    new Response("slow down", { status: 429 })) as typeof fetch;
  const r = await fetchRedditPost(POST_URL, limited);
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.error.kind, "rate-limited");

  const bad = await fetchRedditPost("https://x.com/user/status/1");
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.error.kind, "invalid");
});

test("fetchRedditPost: first attempt's 403 is kept when the fallback fails differently (no false 'deleted' claim)", async () => {
  const statuses = [403, 404];
  const stub = (async (): Promise<Response> =>
    new Response("no", { status: statuses.shift() ?? 500 })) as typeof fetch;
  const r = await fetchRedditPost(POST_URL, stub);
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.equal(r.error.kind, "blocked");
    assert.equal(r.error.status, 403);
  }
});

test("collectFromUrl: X text post is needs-copy with honest blocked note, never fake text", async () => {
  const result = await collectFromUrl("https://x.com/user/status/123");
  assert.equal(result.status, "needs-copy");
  assert.equal(result.link.platform, "X");
  assert.equal(result.post, undefined);
  assert.match(result.instructions.join(" "), /blocks direct fetching/);
  assert.match(result.instructions.join(" "), /Paste the caption here/);
});

test("collectFromUrl: YouTube video is needs-ytdlp with real yt-dlp commands", async () => {
  const result = await collectFromUrl("https://www.youtube.com/watch?v=abc123");
  assert.equal(result.status, "needs-ytdlp");
  assert.equal(result.link.platform, "YouTube");
  assert.equal(result.post, undefined);
  assert.ok((result.ytDlpCommands ?? []).length >= 4);
  assert.match(result.ytDlpCommands?.[0]?.command ?? "", /yt-dlp/);
  assert.match(result.instructions.join(" "), /yt-dlp/);
});

test("collectFromUrl: Reddit via stubbed fetch is fetched with author + text", async () => {
  const stubFetch = (async (): Promise<Response> =>
    new Response(JSON.stringify(fixture()), { status: 200 })) as typeof fetch;
  const result = await collectFromUrl(POST_URL, stubFetch);
  assert.equal(result.status, "fetched");
  assert.equal(result.post?.author, "u/Madie_with_brain");
  assert.match(result.post?.text ?? "", /Big Tech won the AI race/);
});

test("collectFromUrl: invalid URL is an error, not a crash", async () => {
  const result = await collectFromUrl("not a url");
  assert.equal(result.status, "error");
  assert.equal(result.post, undefined);
});
