import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const WORKFLOW = ".github/workflows/remove-claude-traces.yml";
const OFF = { commit: "", pr: "", sessionUrl: false };
const install = (cwd) => spawnSync(process.execPath, [join(import.meta.dirname, "install.mjs")], { cwd });

/** A new git repository, with the given settings file if any. */
function repository(settings) {
  const dir = mkdtempSync(join(tmpdir(), "install-"));
  execFileSync("git", ["init", "-q"], { cwd: dir });
  mkdirSync(join(dir, ".claude"));
  if (settings) writeFileSync(join(dir, ".claude/settings.json"), settings);
  return { dir, settings: () => readFileSync(join(dir, ".claude/settings.json"), "utf8") };
}

test("adds the workflow and the setting, also from a subfolder and twice", () => {
  const repo = repository();
  mkdirSync(join(repo.dir, "src"));
  for (const cwd of [join(repo.dir, "src"), repo.dir]) assert.equal(install(cwd).status, 0);
  assert.equal(readFileSync(join(repo.dir, WORKFLOW), "utf8"), readFileSync(join(import.meta.dirname, WORKFLOW), "utf8"));
  assert.deepEqual(JSON.parse(repo.settings()), { attribution: OFF });
});

test("keeps all other settings", () => {
  const repo = repository('{"permissions":{"allow":["Read"]},"attribution":{"commit":"x"}}');
  install(repo.dir);
  assert.deepEqual(JSON.parse(repo.settings()), { permissions: { allow: ["Read"] }, attribution: OFF });
});

test("changes nothing when the settings are broken or there is no repository", () => {
  const repo = repository("{ broken");
  assert.equal(install(repo.dir).status, 1);
  assert.equal(repo.settings(), "{ broken");
  assert.ok(!existsSync(join(repo.dir, WORKFLOW)));
  assert.equal(install(mkdtempSync(join(tmpdir(), "none-"))).status, 1);
});
