// The GitHub Action: cleans the one text that the event is about.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { clean } from "./clean.mjs";

/** Where to read and write the text that was created or edited. GitHub does not take an empty comment or review. */
export function target({ issue, pull_request: pull, comment, review }) {
  if (review) return { url: `${pull.url}/reviews/${review.id}`, method: "PUT", needsText: true };
  if (comment) return { url: comment.url, method: "PATCH", needsText: true };
  const text = pull ?? issue;
  return text && { url: text.url, method: "PATCH", needsText: false };
}

/** The text was deleted before the action got to it. */
class Gone extends Error {}

export async function run(options) {
  try {
    return await cleanText(options);
  } catch (error) {
    if (error instanceof Gone) return "The text no longer exists, so there is nothing to clean.";
    throw error;
  }
}

async function cleanText({ event, token, fetch = globalThis.fetch }) {
  const found = target(event);
  if (!found) return "This event has no text to clean.";
  const { url, method, needsText } = found;
  const call = async (method, body) => {
    const res = await fetch(url, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "remove-claude-traces",
      },
      body: body && JSON.stringify(body),
    });
    if (res.ok) return res.json();
    if (res.status === 404 || res.status === 410) throw new Gone();
    const hint = res.status === 403 ? ' Does the workflow have "issues: write" and "pull-requests: write"?' : "";
    throw new Error(`GitHub answered ${res.status} to ${method}.${hint}`);
  };
  // Read again: the text may have changed since the event.
  const body = (await call("GET")).body ?? "";
  const text = clean(body);
  if (text === body) return "No Claude traces found.";
  if (!text && needsText) return "The text holds nothing but Claude traces, and GitHub does not let anyone empty it.";
  // GitHub gives runs for a fork a token that can only read, whatever the workflow asks for.
  const { head, base } = event.pull_request ?? {};
  if (head && head.repo?.full_name !== base.repo.full_name)
    return "Claude traces found, but GitHub lets no run change a text from a fork.";
  await call(method, { body: text });
  return "Removed the Claude traces.";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, "utf8"));
    console.log(await run({ event, token: process.env.INPUT_TOKEN }));
  } catch (error) {
    console.log(`::error::${error.message}`);
    process.exitCode = 1;
  }
}
