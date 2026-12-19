/**
 * Social link tests — platform + link-type detection across the supported
 * platforms, URL extraction from pasted text, and copy-text steps.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  copyTextSteps,
  detectSocialLink,
  findUrls,
  isVideoLink,
} from "../src/social/urls.js";

test("detectSocialLink: YouTube watch / shorts / youtu.be are video", () => {
  const watch = detectSocialLink("https://www.youtube.com/watch?v=abc123");
  assert.equal(watch?.platform, "YouTube");
  assert.equal(watch?.kind, "video");
  assert.equal(watch?.label, "YouTube video");
  assert.equal(detectSocialLink("https://youtu.be/abc123")?.kind, "video");
  assert.equal(detectSocialLink("https://www.youtube.com/shorts/abc123")?.kind, "video");
});

test("detectSocialLink: Instagram reel is video, photo post is a post", () => {
  assert.equal(detectSocialLink("https://www.instagram.com/reel/ABC123/")?.kind, "video");
  assert.equal(detectSocialLink("https://www.instagram.com/p/ABC123/")?.kind, "post");
  assert.equal(detectSocialLink("https://www.instagram.com/p/ABC123/")?.platform, "Instagram");
});

test("detectSocialLink: X, Reddit, LinkedIn, Threads, Telegram, WhatsApp are posts", () => {
  for (const url of [
    "https://x.com/user/status/123",
    "https://twitter.com/user/status/123",
    "https://www.reddit.com/r/india/comments/abc/title/",
    "https://www.linkedin.com/posts/user_title-abc",
    "https://www.threads.net/@user/post/abc",
    "https://t.me/channel/123",
    "https://wa.me/917878506121",
  ]) {
    const link = detectSocialLink(url);
    assert.equal(link?.kind, "post", url);
  }
  assert.equal(detectSocialLink("https://x.com/user/status/123")?.platform, "X");
  assert.equal(detectSocialLink("https://www.reddit.com/r/india/comments/abc/title/")?.platform, "Reddit");
});

test("detectSocialLink: TikTok, Facebook reel, Snapchat, Vimeo, Dailymotion, Twitch, ShareChat are video; Pinterest is a post", () => {
  assert.equal(detectSocialLink("https://www.tiktok.com/@user/video/123")?.kind, "video");
  assert.equal(detectSocialLink("https://www.facebook.com/reel/123")?.kind, "video");
  assert.equal(detectSocialLink("https://www.facebook.com/watch/?v=123")?.kind, "video");
  assert.equal(detectSocialLink("https://www.facebook.com/groups/x/posts/123")?.kind, "post");
  assert.equal(detectSocialLink("https://www.snapchat.com/spotlight/abc")?.kind, "video");
  assert.equal(detectSocialLink("https://vimeo.com/123456")?.kind, "video");
  assert.equal(detectSocialLink("https://www.dailymotion.com/video/abc")?.kind, "video");
  assert.equal(detectSocialLink("https://www.twitch.tv/videos/123")?.kind, "video");
  assert.equal(detectSocialLink("https://sharechat.com/video/abc")?.kind, "video");
  assert.equal(detectSocialLink("https://www.pinterest.com/pin/123/")?.kind, "post");
});

test("detectSocialLink: unknown host is Unknown/unknown; invalid URL is null", () => {
  const unknown = detectSocialLink("https://example.org/video/123");
  assert.equal(unknown?.platform, "Unknown");
  assert.equal(unknown?.kind, "unknown");
  assert.equal(isVideoLink(unknown!), false);
  assert.equal(detectSocialLink("not a url"), null);
  assert.equal(detectSocialLink(""), null);
});

test("isVideoLink: video links true, post links false", () => {
  assert.equal(isVideoLink(detectSocialLink("https://www.youtube.com/watch?v=abc")!), true);
  assert.equal(isVideoLink(detectSocialLink("https://x.com/user/status/1")!), false);
});

test("findUrls: extracts URLs from pasted text, strips trailing punctuation", () => {
  const urls = findUrls("Check this: https://x.com/user/status/1, and https://youtu.be/abc.");
  assert.deepEqual(urls, ["https://x.com/user/status/1", "https://youtu.be/abc"]);
  assert.deepEqual(findUrls("no links here"), []);
});

test("copyTextSteps: three steps, names the platform; WhatsApp/Telegram get their own steps", () => {
  const steps = copyTextSteps(detectSocialLink("https://x.com/user/status/1")!);
  assert.equal(steps.length, 3);
  assert.match(steps[0] ?? "", /X/);
  assert.match(steps[2] ?? "", /Paste the caption here/);
  assert.match(copyTextSteps(detectSocialLink("https://wa.me/917878506121")!)[1] ?? "", /Long-press/);
  assert.match(copyTextSteps(detectSocialLink("https://t.me/channel/1")!)[1] ?? "", /Copy Text/);
});
