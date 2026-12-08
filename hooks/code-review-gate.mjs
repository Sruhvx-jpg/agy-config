#!/usr/bin/env node
/**
 * PreToolUse hook for edit_file|write_file: Code Review Gate
 * Exact port of ~/.pi/agent/extensions/code-review-gate.ts
 *
 * Checks if the target file belongs to a git repo with `reviewCode: true`
 * in ~/.pi/agent/repo-flags.json. If enabled, returns `force_ask` so agy CLI
 * opens its interactive diff review gate before applying edits.
 */

import * as cp from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const HOME = os.homedir();
const REPO_FLAGS_FILE = path.join(HOME, ".pi/agent/repo-flags.json");

function getGitRoot(dir) {
  let probe = dir;
  while (probe && !fs.existsSync(probe)) {
    const parent = path.dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  try {
    return cp
      .execFileSync("git", ["rev-parse", "--show-toplevel"], {
        cwd: probe,
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "ignore"],
      })
      .trim();
  } catch {
    return null;
  }
}

function isReviewEnabled(repoPath) {
  try {
    const flags = JSON.parse(fs.readFileSync(REPO_FLAGS_FILE, "utf-8"));
    return !!flags?.repos?.[repoPath]?.reviewCode;
  } catch {
    return false;
  }
}

let payload = {};
try {
  payload = JSON.parse(fs.readFileSync(0, "utf-8") || "{}");
} catch {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
  process.exit(0);
}

const filePath = payload?.toolCall?.args?.Path || "";
const cwd = payload?.cwd || process.cwd();
const targetDir = filePath ? path.dirname(path.resolve(cwd, filePath)) : cwd;
const gitRoot = getGitRoot(targetDir);

if (gitRoot && isReviewEnabled(gitRoot)) {
  process.stdout.write(
    JSON.stringify({
      decision: "force_ask",
      reason: `Code Review Gate active for ${path.basename(gitRoot)}: review changes to ${path.basename(filePath) || filePath}`,
    })
  );
} else {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
}
