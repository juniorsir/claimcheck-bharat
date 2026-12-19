#!/usr/bin/env node
/**
 * ClaimCheck Bharat CLI.
 *
 *   npm run benchmark              run the frozen 120-claim benchmark
 *   npm run benchmark -- --held-out   run only the held-out 30
 *   npm run benchmark:round2       run the Round 2 Hindi/Hinglish set (60)
 *   npm run verify -- "<text>"      check pasted text, print verdicts
 *   npm run verify -- --file a.txt  check a text file
 *   npm run verify -- --sample 1    check demo sample 1/2/3
 *   node dist/cli.js adversary      run Adversary mode (6 mutations)
 *   node dist/cli.js parity         run the Hindi/English parity probe
 *   node dist/cli.js video --file transcript.srt   check a video transcript
 */
import { readFileSync } from "node:fs";
import { checkText, checkTextWithAuthor, trustScore } from "./core/checker.js";
import { fixedAnswer } from "./core/fixer.js";
import { formatBenchmark, runBenchmark } from "./core/benchmark.js";
import { formatRound2Benchmark, runRound2Benchmark } from "./core/benchmarkRound2.js";
import { runAdversary } from "./core/adversary.js";
import { runParity } from "./core/parity.js";
import { splitClaims } from "./core/language.js";
import { SAMPLES, VIDEO_SAMPLE } from "./data/samples.js";
import { checkVideoTranscript, parseTranscript, videoReportText } from "./video/transcript.js";
import { collectFromUrl } from "./collect/social.js";

function usage(): void {
  console.log(
    [
      "ClaimCheck Bharat — multilingual claim & citation verifier (GHCI 27, PS3)",
      "",
      "Commands:",
      "  benchmark [--held-out] [--json]   Run the frozen 120-claim benchmark",
      "  benchmark-round2 [--json]         Run the separate Round 2 Hindi/Hinglish",
      "                                    planted-fake benchmark (60 claims)",
      "  verify <text> | --file <path> | --sample 1|2|3",
      "                                    [--author <handle> --platform <platform>]",
      "                                    Check pasted text and print verdicts + fixes;",
      "                                    with --author, every verdict carries the",
      "                                    author trust tier (verified govt first,",
      "                                    influencer lowest — never Supported on",
      "                                    author trust alone)",
      "  adversary                         Run Adversary mode (6 mutations)",
      "  parity                            Run the Hindi/English parity probe",
      "  video --file <path>               Check a video transcript (.srt/.vtt/.txt)",
      "  collect <social-url>              Auto-fetch a social post and check it",
      "                                    (Reddit: live .json fetch; video links: yt-dlp",
      "                                    commands; other text posts: copy-text steps —",
      "                                    never invented text)",
      "",
      "The benchmark is a builder-written frozen set. Live-model runs are Round 2 work.",
    ].join("\n"),
  );
}

function printVerdicts(text: string, origin?: { madeBy: string; platform: string }): void {
  const claims = splitClaims(text);
  if (claims.length === 0) {
    console.log("No claims found (need sentences of 18+ characters).");
    return;
  }
  // Verified-first: when the author is known, every verdict carries its
  // author tier — an unverified / influencer author can never be
  // Supported on author trust alone (see checker.ts).
  const verdicts = origin
    ? checkTextWithAuthor(claims, origin.madeBy, origin.platform)
    : checkText(claims);
  if (origin) {
    console.log(`Claim origin — made by: ${origin.madeBy} · on platform: ${origin.platform}`);
    const first = verdicts[0];
    if (first?.authorTier) {
      console.log(
        `Author trust: ${first.authorTier === "verified-govt" ? "Verified Govt / Official" : first.authorTier === "verified-news" ? "Verified News / Organisation" : first.authorTier === "verified-creator" ? "Verified Creator" : "Unverified / Influencer"}${first.isVerifiedGovt ? " — checked against verified govt pages first" : ""}`,
      );
      if (first.authorNote) console.log(first.authorNote);
    }
  }
  claims.forEach((claim, i) => {
    const v = verdicts[i];
    if (!v) return;
    console.log(`\n[${i + 1}] ${v.label} (${v.confidence}%)`);
    console.log(`    ${claim.text}`);
    console.log(`    Why: ${v.why}`);
    if (v.evidence) console.log(`    Evidence: ${v.evidence}`);
    if (v.authorTier) console.log(`    Author: ${v.authorTier}${v.isVerifiedGovt ? " (verified govt)" : ""}`);
  });
  console.log(`\nTrust score: ${trustScore(verdicts)}% (${verdicts.filter((v) => v.label === "Supported").length}/${verdicts.length} supported)`);
  const fixed = fixedAnswer(claims, verdicts);
  if (fixed.fixesApplied.length > 0) {
    console.log("\nFixed answer:");
    console.log(fixed.text);
  }
}

function main(): void {
  void runMain();
}

async function runMain(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === "--help" || command === "-h") {
    usage();
    return;
  }

  if (command === "benchmark") {
    const heldOutOnly = args.includes("--held-out");
    const asJson = args.includes("--json");
    const result = runBenchmark({ heldOutOnly });
    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(formatBenchmark(result));
    }
    return;
  }

  if (command === "benchmark-round2") {
    const result = runRound2Benchmark();
    if (args.includes("--json")) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(formatRound2Benchmark(result));
    }
    return;
  }

  if (command === "verify") {
    const fileIdx = args.indexOf("--file");
    const sampleIdx = args.indexOf("--sample");
    const authorIdx = args.indexOf("--author");
    const platformIdx = args.indexOf("--platform");
    const author = authorIdx !== -1 ? args[authorIdx + 1] : undefined;
    const platform = platformIdx !== -1 ? args[platformIdx + 1] : undefined;
    const origin = author ? { madeBy: author, platform: platform ?? "Unknown" } : undefined;
    if (fileIdx !== -1 && args[fileIdx + 1]) {
      printVerdicts(readFileSync(args[fileIdx + 1] as string, "utf-8"), origin);
    } else if (sampleIdx !== -1 && args[sampleIdx + 1]) {
      const id = args[sampleIdx + 1] === "1" ? "scheme" : args[sampleIdx + 1] === "2" ? "clean" : "hindi";
      const sample = SAMPLES.find((s) => s.id === id);
      if (!sample) {
        console.error("Unknown sample. Use 1, 2 or 3.");
        process.exitCode = 1;
        return;
      }
      console.log(`Sample: ${sample.title}\n`);
      printVerdicts(sample.text);
    } else {
      // Strip --author / --platform flag pairs from the free text.
      const textArgs = args.slice(1).filter((a, i, arr) => {
        if (a === "--author" || a === "--platform") return false;
        const prev = arr[i - 1];
        return prev !== "--author" && prev !== "--platform";
      });
      const text = textArgs.join(" ");
      if (!text) {
        console.error('Usage: verify <text> | --file <path> | --sample 1|2|3  [--author <handle> --platform <platform>]');
        process.exitCode = 1;
        return;
      }
      printVerdicts(text, origin);
    }
    return;
  }

  if (command === "adversary") {
    const result = runAdversary();
    console.log(`Adversary result: ${result.caught}/${result.total} mutations caught.`);
    for (const row of result.rows) {
      console.log(
        `\n[${row.pair.kind}] ${row.caught ? "✓ CAUGHT" : "✗ MISSED"}\n  Original: ${row.pair.original}\n  Mutation (${row.mutationVerdict.label}): ${row.pair.mutation}`,
      );
    }
    return;
  }

  if (command === "parity") {
    const result = runParity();
    console.log(`Parity result: ${result.agree}/${result.total} facts judged the same in all three languages.`);
    for (const row of result.rows) {
      console.log(
        `\n${row.fact.label}: ${row.agree ? "✓ agree" : "⚠ disagree — needs human check"}\n  EN: ${row.verdicts.en.label} · HI: ${row.verdicts.hi.label} · HINGLISH: ${row.verdicts.hinglish.label}`,
      );
    }
    return;
  }

  if (command === "video") {
    const fileIdx = args.indexOf("--file");
    if (fileIdx === -1 || !args[fileIdx + 1]) {
      console.error("Usage: video --file <transcript.srt|.vtt|.txt>  (or use --sample-video)");
      process.exitCode = 1;
      return;
    }
    const text = readFileSync(args[fileIdx + 1] as string, "utf-8");
    const result = checkVideoTranscript(parseTranscript(text));
    console.log(videoReportText(result, args[fileIdx + 1] as string));
    return;
  }

  if (command === "video-sample") {
    const result = checkVideoTranscript(parseTranscript(VIDEO_SAMPLE.transcript));
    console.log(videoReportText(result, VIDEO_SAMPLE.title));
    return;
  }

  if (command === "collect") {
    const url = args[1];
    if (!url) {
      console.error("Usage: collect <social-url>   e.g. npm run collect -- https://www.reddit.com/r/artificial/comments/1yfh9qy/<title>/");
      process.exitCode = 1;
      return;
    }
    const collected = await collectFromUrl(url);
    console.log(`Platform: ${collected.link.platform} (${collected.link.label})`);
    console.log(`URL: ${collected.link.url}`);
    console.log(
      `Author trust: ${collected.authorTrust.label}${collected.authorTrust.isVerifiedGovt ? " — checked against verified govt pages first" : ""}`,
    );
    console.log(collected.authorTrust.note);
    console.log("");
    if (collected.status === "fetched" && collected.post) {
      const p = collected.post;
      console.log(`Made by: ${p.author} · in r/${p.subreddit} · score ${p.score} · ${new Date(p.createdUtc * 1000).toISOString()}`);
      if (p.isLinkPost) console.log("(Link post — no body text; only the title was fetched.)");
      console.log(`\nFetched text:\n${p.text}\n`);
      console.log("— Verdicts —");
      printVerdicts(p.text, { madeBy: p.author, platform: "Reddit" });
      return;
    }
    console.log(`Could not auto-fetch this post (${collected.status}).`);
    for (const step of collected.instructions) console.log(`- ${step}`);
    if (collected.status === "needs-ytdlp") {
      console.log("\nThen check the transcript with: node dist/src/cli.js video --file <transcript.srt>");
    } else if (collected.status === "needs-copy") {
      console.log("\nThen check the pasted text with: npm run verify -- \"<pasted text>\"");
    }
    process.exitCode = 1;
    return;
  }

  console.error(`Unknown command: ${command}`);
  usage();
  process.exitCode = 1;
}

main();
