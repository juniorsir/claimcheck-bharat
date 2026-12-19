/**
 * Social link view — renders the platform chip + route card for a pasted
 * social-media URL. Views only render; detection lives in src/social/urls.ts
 * and yt-dlp commands in src/video/ytdlp.ts.
 */
import { buildYtDlpCommands, YTDLP_INSTALL_HINT } from "../video/ytdlp.js";
import { copyTextSteps, FETCH_LIMIT_NOTE, isVideoLink, type SocialLink } from "../social/urls.js";

function copyButton(label: string, text: string): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.className = "btn btn-small";
  btn.type = "button";
  btn.textContent = label;
  btn.addEventListener("click", () => {
    void navigator.clipboard.writeText(text);
    btn.textContent = "Copied ✓";
    window.setTimeout(() => (btn.textContent = label), 1500);
  });
  return btn;
}

function commandCard(title: string, description: string, command: string): HTMLElement {
  const card = document.createElement("div");
  card.className = "command-card";
  const titleEl = document.createElement("p");
  titleEl.className = "command-title";
  titleEl.textContent = title;
  const desc = document.createElement("p");
  desc.className = "muted";
  desc.textContent = description;
  const code = document.createElement("code");
  code.className = "command-code";
  code.textContent = command;
  card.append(titleEl, desc, code, copyButton("Copy command", command));
  return card;
}

/**
 * Render one link card: platform chip, the honest-fetch note, then either
 * yt-dlp commands (video links) or copy-text steps (text posts).
 */
export function renderSocialLinkCard(container: HTMLElement, link: SocialLink): void {
  const card = document.createElement("div");
  card.className = "link-card";

  const head = document.createElement("div");
  head.className = "verdict-head";
  const chip = document.createElement("span");
  chip.className = "chip";
  chip.textContent = link.label;
  const anchor = document.createElement("a");
  anchor.href = link.url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  anchor.className = "link-url";
  anchor.textContent = link.url;
  head.append(chip, anchor);
  card.append(head);

  const note = document.createElement("p");
  note.className = "muted small";
  note.textContent = FETCH_LIMIT_NOTE;
  card.append(note);

  if (link.kind === "unknown") {
    const p = document.createElement("p");
    p.textContent =
      "That site isn't one of the supported social platforms. Paste the post's text (or a video transcript) here and ClaimCheck will verify it directly.";
    card.append(p);
  } else if (isVideoLink(link)) {
    const p = document.createElement("p");
    p.textContent = "Video link — get the transcript with yt-dlp, then upload the subtitle file below.";
    card.append(p);
    for (const cmd of buildYtDlpCommands(link.url)) {
      card.append(commandCard(cmd.title, cmd.description, cmd.command));
    }
    const hint = document.createElement("p");
    hint.className = "muted small";
    hint.textContent = YTDLP_INSTALL_HINT;
    card.append(hint);
  } else {
    const p = document.createElement("p");
    p.textContent = "Text post — copy the caption into the composer below:";
    card.append(p);
    const steps = document.createElement("ol");
    steps.className = "steps-list";
    for (const step of copyTextSteps(link)) {
      const li = document.createElement("li");
      li.textContent = step;
      steps.append(li);
    }
    card.append(steps);
  }

  container.append(card);
}
