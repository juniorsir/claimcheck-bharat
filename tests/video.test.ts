/**
 * Video tests — transcript parsing (SRT/VTT/[mm:ss]/plain text), yt-dlp
 * command generation, and the sample video transcript's verdicts.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { parseTranscript, srtTimeToLabel, checkVideoTranscript } from "../src/video/transcript.js";
import { buildYtDlpCommands, detectPlatform } from "../src/video/ytdlp.js";
import { VIDEO_SAMPLE } from "../src/data/samples.js";

test("srtTimeToLabel: 00:01:23,456 -> 1:23; hours kept", () => {
  assert.equal(srtTimeToLabel("00:01:23,456"), "1:23");
  assert.equal(srtTimeToLabel("01:02:03,000"), "1:02:03");
  assert.equal(srtTimeToLabel("00:00:42,000"), "0:42");
});

test("parseTranscript: SRT blocks keep timestamps and strip tags", () => {
  const srt = [
    "1",
    "00:00:05,000 --> 00:00:09,000",
    "UPI was launched by NPCI in 2016 for digital payments.",
    "",
    "2",
    "00:00:10,500 --> 00:00:14,000",
    "Digital India was launched in <b>2015</b> by the government.",
  ].join("\n");
  const claims = parseTranscript(srt);
  assert.equal(claims.length, 2);
  assert.equal(claims[0]?.time, "0:05");
  assert.equal(claims[1]?.time, "0:10");
  assert.ok(!claims[1]?.text.includes("<b>"));
});

test("parseTranscript: [mm:ss] lines and continuations", () => {
  const claims = parseTranscript(
    "[0:00] Chandrayaan-3 landed on the Moon in 2023 (ISRO, 2023).\n[0:12] Under the PM Mudra Yojana, the Shishu category gives loans up to ₹5 lakh to new micro-entrepreneurs (Press Information Bureau, 2024).",
  );
  assert.equal(claims.length, 2);
  assert.equal(claims[0]?.time, "0:00");
  assert.equal(claims[1]?.time, "0:12");
});

test("sample video transcript: 7 claims, 4 Supported / 2 Contradicted / 1 Fabricated, trust 57%", () => {
  const claims = parseTranscript(VIDEO_SAMPLE.transcript);
  assert.equal(claims.length, 7);
  const result = checkVideoTranscript(claims);
  assert.equal(result.total, 7);
  assert.equal(result.supported, 4);
  assert.equal(result.fabricatedOrContradicted, 3);
  assert.equal(result.trustScore, 57);
  const at42 = result.rows.find((r) => r.claim.time === "0:42");
  assert.ok(at42);
  assert.equal(at42.verdict.label, "Fabricated citation");
});

test("detectPlatform: YouTube, X, Instagram, Vimeo, unknown host, invalid URL", () => {
  assert.match(detectPlatform("https://www.youtube.com/watch?v=abc"), /YouTube/);
  assert.match(detectPlatform("https://youtu.be/abc"), /YouTube/);
  assert.match(detectPlatform("https://x.com/user/status/1"), /X \/ Twitter/);
  assert.match(detectPlatform("https://www.instagram.com/reel/abc/"), /Instagram/);
  assert.match(detectPlatform("https://vimeo.com/123"), /Vimeo/);
  assert.match(detectPlatform("https://example.org/video"), /likely yt-dlp supported/);
  assert.equal(detectPlatform("not a url"), "Not a valid URL");
});

test("buildYtDlpCommands: 4 commands, subtitles first, no video download", () => {
  const commands = buildYtDlpCommands("https://www.youtube.com/watch?v=abc123");
  assert.equal(commands.length, 4);
  assert.equal(commands[0]?.id, "subtitles");
  assert.match(commands[0]?.command ?? "", /--write-subs --write-auto-subs/);
  assert.match(commands[0]?.command ?? "", /--skip-download/);
  assert.match(commands[1]?.command ?? "", /--dump-single-json/);
  assert.match(commands[2]?.command ?? "", /--audio-format wav/);
  assert.match(commands[3]?.command ?? "", /python -m yt_dlp/);
});
