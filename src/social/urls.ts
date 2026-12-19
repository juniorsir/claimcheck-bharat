/**
 * Social-media link support — src/social/urls.ts.
 *
 * Paste a link from YouTube, Instagram, X, Reddit, Facebook, TikTok,
 * LinkedIn, Threads, Telegram, WhatsApp, Snapchat, Pinterest, Vimeo,
 * Dailymotion, Twitch or ShareChat, and this module detects the platform
 * and whether the link is a video or a text post.
 *
 * Honest split: a browser page cannot fetch the post itself — social apps
 * block outside access and most posts need a login. So the UI gives the
 * route instead: copyable yt-dlp commands for video links (reusing
 * src/video/ytdlp.ts), or copy-text steps for text posts. The user then
 * pastes the caption, or uploads the .srt/.vtt/.txt transcript yt-dlp
 * produced, and the same verifier + Fix flow checks it.
 */

export type SocialPlatform =
  | "YouTube"
  | "Instagram"
  | "X"
  | "Reddit"
  | "Facebook"
  | "TikTok"
  | "LinkedIn"
  | "Threads"
  | "Telegram"
  | "WhatsApp"
  | "Snapchat"
  | "Pinterest"
  | "Vimeo"
  | "Dailymotion"
  | "Twitch"
  | "ShareChat"
  | "Unknown";

/** "video" links get yt-dlp commands; "post" links get copy-text steps. */
export type LinkKind = "video" | "post" | "unknown";

export interface SocialLink {
  platform: SocialPlatform;
  kind: LinkKind;
  url: string;
  /** Short human label, e.g. "YouTube video" / "X post". */
  label: string;
}

export const FETCH_LIMIT_NOTE =
  "A browser page can't fetch the post directly — social apps block outside access and most posts need a login. So ClaimCheck gives you the route instead: yt-dlp commands for video links, or copy-text steps for text posts — then it checks what you paste back.";

const URL_RE = /https?:\/\/[^\s<>"')]+/g;

/** Pull every URL out of pasted text, trailing punctuation stripped. */
export function findUrls(text: string): string[] {
  const found = text.match(URL_RE) ?? [];
  return found.map((u) => u.replace(/[.,;:!?]+$/, ""));
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function pathOf(url: string): string {
  try {
    return new URL(url).pathname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Detect the platform and link type of a pasted URL.
 * Returns null when the string is not a valid URL at all.
 */
export function detectSocialLink(url: string): SocialLink | null {
  const host = hostOf(url);
  if (host === null) return null;
  const path = pathOf(url);

  const link = (platform: SocialPlatform, kind: LinkKind): SocialLink => ({
    platform,
    kind,
    url,
    label: `${platform} ${kind === "video" ? "video" : kind === "post" ? "post" : "link"}`,
  });

  if (host === "youtube.com" || host === "youtu.be" || host.endsWith(".youtube.com")) {
    // /watch, /shorts/, /live/, /embed/ are videos; a channel page is not.
    const isVideo =
      path.startsWith("/watch") ||
      path.startsWith("/shorts/") ||
      path.startsWith("/live/") ||
      path.startsWith("/embed/") ||
      host === "youtu.be";
    return link("YouTube", isVideo ? "video" : "post");
  }
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    const isVideo = path.startsWith("/reel/") || path.startsWith("/reels/");
    return link("Instagram", isVideo ? "video" : "post");
  }
  if (host === "x.com" || host === "twitter.com" || host.endsWith(".x.com") || host.endsWith(".twitter.com")) {
    return link("X", "post");
  }
  if (host === "reddit.com" || host.endsWith(".reddit.com")) {
    return link("Reddit", "post");
  }
  if (host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.watch") {
    const isVideo =
      path.startsWith("/watch") || path.startsWith("/reel/") || path.startsWith("/videos/") || host === "fb.watch";
    return link("Facebook", isVideo ? "video" : "post");
  }
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    return link("TikTok", "video");
  }
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) {
    return link("LinkedIn", "post");
  }
  if (host === "threads.net" || host.endsWith(".threads.net") || host === "threads.com") {
    return link("Threads", "post");
  }
  if (host === "t.me" || host === "telegram.me") {
    return link("Telegram", "post");
  }
  if (host === "whatsapp.com" || host.endsWith(".whatsapp.com") || host === "wa.me") {
    return link("WhatsApp", "post");
  }
  if (host === "snapchat.com" || host.endsWith(".snapchat.com")) {
    return link("Snapchat", "video");
  }
  if (host === "pinterest.com" || host.endsWith(".pinterest.com") || host === "pin.it") {
    return link("Pinterest", "post");
  }
  if (host === "vimeo.com" || host.endsWith(".vimeo.com")) {
    return link("Vimeo", "video");
  }
  if (host === "dailymotion.com" || host.endsWith(".dailymotion.com") || host === "dai.ly") {
    return link("Dailymotion", "video");
  }
  if (host === "twitch.tv" || host.endsWith(".twitch.tv")) {
    return link("Twitch", "video");
  }
  if (host === "sharechat.com" || host.endsWith(".sharechat.com")) {
    return link("ShareChat", "video");
  }
  return link("Unknown", "unknown");
}

/** True when the link should get yt-dlp commands rather than copy-text steps. */
export function isVideoLink(link: SocialLink): boolean {
  return link.kind === "video";
}

/** Steps for getting the text of a text-post link into the verifier. */
export function copyTextSteps(link: SocialLink): string[] {
  if (link.platform === "WhatsApp") {
    return [
      "Open the chat in WhatsApp.",
      "Long-press the message, then tap Copy.",
      "Paste it here — ClaimCheck splits it into claims and verifies each one.",
    ];
  }
  if (link.platform === "Telegram") {
    return [
      "Open the post in Telegram.",
      "Tap the message, then tap Copy Text.",
      "Paste it here — ClaimCheck splits it into claims and verifies each one.",
    ];
  }
  return [
    `Open the ${link.platform} post in the app (or tap the link above).`,
    "Tap Share, then Copy link — or long-press the caption and tap Copy text.",
    "Paste the caption here — ClaimCheck splits it into claims and verifies each one.",
  ];
}
