#!/usr/bin/env node
/**
 * PreToolUse hook for run_command: CFPD Pre-Commit Guard
 *
 * Intercepts `git commit` in repos where `cfpd: true` in ~/.gemini/config/repo-flags.json,
 * executes ~/.gemini/config/scripts/cfpd-scanner --json, and blocks commit if PII/secrets are found.
 */

import * as cp from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const HOME = os.homedir();
const AGY_CONFIG_DIR = path.join(HOME, ".gemini/config");
const REPO_FLAGS_FILE = path.join(AGY_CONFIG_DIR, "repo-flags.json");
const SCANNER_BIN = path.join(AGY_CONFIG_DIR, "scripts/cfpd-scanner");

function getGitRoot(cwd) {
  try {
    return cp
      .execFileSync("git", ["rev-parse", "--show-toplevel"], {
        cwd,
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "ignore"],
      })
      .trim();
  } catch {
    return null;
  }
}

function isCfpdEnabled(repoPath) {
  try {
    const flags = JSON.parse(fs.readFileSync(REPO_FLAGS_FILE, "utf-8"));
    return !!flags?.repos?.[repoPath]?.cfpd;
  } catch {
    return false;
  }
}

function extractTargetDir(command, defaultCwd) {
  const cFlag = command.match(/\bgit\s+-C\s+(?:"([^"]+)"|'([^']+)'|(\S+))/);
  if (cFlag) {
    const raw = cFlag[1] || cFlag[2] || cFlag[3];
    return path.resolve(defaultCwd, raw.replace(/^~(?=\/|$)/, HOME));
  }
  const cdMatch = command.match(/\bcd\s+(?:"([^"]+)"|'([^']+)'|([^;&|]+?))\s*(?:&&|;)/);
  if (cdMatch) {
    const raw = (cdMatch[1] || cdMatch[2] || cdMatch[3]).trim();
    return path.resolve(defaultCwd, raw.replace(/^~(?=\/|$)/, HOME));
  }
  return defaultCwd;
}

function runScanner(cwd) {
  if (!fs.existsSync(SCANNER_BIN)) return [];
  const res = cp.spawnSync(SCANNER_BIN, ["--json"], {
    cwd,
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 15000,
  });
  const out = (res.stdout || "").trim();
  if (!out) return [];
  try {
    const parsed = JSON.parse(out);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let payload = {};
try {
  payload = JSON.parse(fs.readFileSync(0, "utf-8") || "{}");
} catch {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
  process.exit(0);
}

const cmd = payload?.toolCall?.args?.CommandLine || "";
if (!/\bgit\b[\s\S]*\bcommit\b/.test(cmd)) {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
  process.exit(0);
}

const cwd = payload?.cwd || process.cwd();
const targetDir = extractTargetDir(cmd, cwd);
const gitRoot = getGitRoot(targetDir);

if (!gitRoot || !isCfpdEnabled(gitRoot)) {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
  process.exit(0);
}

const findings = runScanner(gitRoot);
if (findings.length > 0) {
  const summary = findings
    .slice(0, 8)
    .map((f) => `${f.file}:${f.line} [${f.ruleName || f.ruleId}] ${f.redacted || f.snippet || ""}`)
    .join("; ");
  process.stdout.write(
    JSON.stringify({
      decision: "deny",
      reason: `CFPD Guard blocked git commit (${findings.length} PII/secret finding(s) in ${path.basename(gitRoot)}): ${summary}`,
    })
  );
} else {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
}
