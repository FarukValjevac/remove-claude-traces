#!/usr/bin/env node
// `npx github:FarukValjevac/remove-claude-traces`: adds the workflow to the repository you are in, and tells Claude Code
// there not to sign commits and pull requests.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const WORKFLOW = ".github/workflows/remove-claude-traces.yml";
const SETTINGS = ".claude/settings.json";

let root;
try {
  root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8", stdio: "pipe" }).trim();
} catch {
  console.error("Run this inside a git repository.");
  process.exit(1);
}

let settings = {};
if (existsSync(join(root, SETTINGS)))
  try {
    settings = JSON.parse(readFileSync(join(root, SETTINGS), "utf8"));
  } catch {
    console.error(`${SETTINGS} is not valid JSON. Fix it and run this again. Nothing was changed.`);
    process.exit(1);
  }
settings.attribution = { commit: "", pr: "", sessionUrl: false };

mkdirSync(join(root, ".github/workflows"), { recursive: true });
copyFileSync(join(import.meta.dirname, WORKFLOW), join(root, WORKFLOW));
mkdirSync(join(root, ".claude"), { recursive: true });
writeFileSync(join(root, SETTINGS), `${JSON.stringify(settings, null, 2)}\n`);

console.log(`Added ${WORKFLOW}: cleans every new or edited text.
Updated ${SETTINGS}: Claude Code no longer signs commits and pull requests here.

Commit and push both files to your default branch, and you are done.`);
