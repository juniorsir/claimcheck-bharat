/**
 * yt-dlp support — src/video/ytdlp.ts.
 *
 * Honest split: yt-dlp is a Python program. A static web page cannot run it
 * (no Python in the browser, and video sites block direct browser fetches).
 * This module therefore does what a page honestly can: detect the platform
 * and generate the exact commands to run locally, plus the Python-worker
 * version the Round 2 prototype server runs. Subtitles first, audio + Whisper
 * only when there are no captions. Public videos only; subtitles only where
 * provided; no re-upload; media discarded after transcript processing.
 */

export interface YtDlpCommand {
  id: string;
  title: string;
  description: string;
  command: string;
}

export function detectPlatform(url: string): string {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "Not a valid URL";
  }
  if (host === "youtube.com" || host === "youtu.be" || host === "m.youtube.com" || host.endsWith(".youtube.com")) {
    return "YouTube · yt-dlp supported";
  }
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    return "Instagram · yt-dlp supported";
  }
  if (host === "x.com" || host === "twitter.com" || host.endsWith(".x.com") || host.endsWith(".twitter.com")) {
    return "X / Twitter · yt-dlp supported";
  }
  if (host === "vimeo.com" || host.endsWith(".vimeo.com")) {
    return "Vimeo · yt-dlp supported";
  }
  if (host === "facebook.com" || host.endsWith(".facebook.com")) {
    return "Facebook · yt-dlp supported";
  }
  if (host === "dailymotion.com" || host.endsWith(".dailymotion.com")) {
    return "Dailymotion · yt-dlp supported";
  }
  if (host === "soundcloud.com" || host.endsWith(".soundcloud.com")) {
    return "SoundCloud · yt-dlp supported (audio)";
  }
  return `${host} · likely yt-dlp supported (1,000+ sites)`;
}

function shellQuote(url: string): string {
  return `"${url.replace(/(["$`\\])/g, "\\$1")}"`;
}

/** The four commands the demo generates for a pasted video URL. */
export function buildYtDlpCommands(url: string): YtDlpCommand[] {
  const q = shellQuote(url);
  return [
    {
      id: "subtitles",
      title: "Subtitles only — the main path",
      description: "Manual + auto captions, English & Hindi, no video download",
      command: `yt-dlp --write-subs --write-auto-subs --sub-langs "en.*,hi.*" --sub-format "vtt/srt/best" --skip-download -o "%(id)s.%(ext)s" ${q}`,
    },
    {
      id: "metadata",
      title: "Metadata — title, channel, date for the report",
      description: "Run once per video; output goes on the timestamped report",
      command: `yt-dlp --dump-single-json --no-download ${q} > video-meta.json`,
    },
    {
      id: "audio",
      title: "No captions? Audio only, for Whisper",
      description: "Fallback only — then: whisper audio.wav --language hi --output_format srt",
      command: `yt-dlp -x --audio-format wav -o "%(id)s-audio.%(ext)s" ${q}`,
    },
    {
      id: "python-worker",
      title: "Python worker version (prototype server)",
      description: "Same flags, from Python — this is what the Round 2 worker runs",
      command: `python -m yt_dlp --write-subs --write-auto-subs --sub-langs "en.*,hi.*" --skip-download ${q}`,
    },
  ];
}

export const YTDLP_INSTALL_HINT =
  "Install once with: pip install -U yt-dlp — then run command 1 and upload the .srt/.vtt it creates.";
