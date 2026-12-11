#!/usr/bin/env node
/**
 * Shared CLI helper for Antigravity CLI slash-command skills:
 *   cfpd       - toggle/status/scan CFPD pre-commit guard (~/.gemini/config/repo-flags.json)
 *   reviewcode - toggle/status code review gate (~/.gemini/config/repo-flags.json)
 *   repos      - list all local git repos with branch, dirty status, and active flags
 *   backlog    - list/add/rm/clear backlog items (~/.gemini/config/backlog.json)
 */

import * as cp from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const HOME = os.homedir();
const AGY_CONFIG_DIR = path.join(HOME, ".gemini/config");
const REPO_FLAGS_FILE = path.join(AGY_CONFIG_DIR, "repo-flags.json");
const BACKLOG_FILE = path.join(AGY_CONFIG_DIR, "backlog.json");
const SCANNER_BIN = path.join(AGY_CONFIG_DIR, "scripts/cfpd-scanner");
const HOOK_TAG = "# CFPD Pre-Commit Guard (Installed by agy cfpd-guard)";

function loadJson(file, fallback) {
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch {}
  return fallback;
}

function saveJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf-8");
}

function getGitRoot(cwd) {
  try {
    return cp.execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

function discoverRepos() {
  const roots = [
    path.join(HOME, "Documents/programming"),
    path.join(HOME, ".config"),
    HOME,
  ];
  const seen = new Set();
  const repos = [];

  function inspectRepo(dir) {
    const resolved = path.resolve(dir);
    if (seen.has(resolved)) return;
    seen.add(resolved);
    let branch = "HEAD";
    let dirty = false;
    try {
      branch = cp.execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
        cwd: resolved,
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      const status = cp.execFileSync("git", ["status", "--porcelain"], {
        cwd: resolved,
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      dirty = status.length > 0;
    } catch {}
    const flags = loadJson(REPO_FLAGS_FILE, { repos: {} }).repos?.[resolved] || {};
    repos.push({
      name: path.basename(resolved),
      path: resolved,
      branch,
      dirty,
      cfpd: !!flags.cfpd,
      reviewCode: !!flags.reviewCode,
    });
  }

  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    let entries;
    try {
      entries = fs.readdirSync(root, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      if (ent.name === "node_modules" || ent.name === ".cache" || ent.name === "snap") continue;
      const full = path.join(root, ent.name);
      if (fs.existsSync(path.join(full, ".git"))) {
        inspectRepo(full);
      }
    }
  }
  const cwdRoot = getGitRoot(process.cwd());
  if (cwdRoot) inspectRepo(cwdRoot);
  return repos.sort((a, b) => a.name.localeCompare(b.name));
}

function cleanPointer(raw) {
  return (raw || "").replace(/->/g, "").trim();
}

function resolveRepo(rawQuery) {
  const q = cleanPointer(rawQuery);
  if (!q) {
    const cwdRoot = getGitRoot(process.cwd());
    return cwdRoot ? { path: cwdRoot, name: path.basename(cwdRoot) } : null;
  }
  const expanded = q.startsWith("~") ? path.join(HOME, q.slice(1)) : q;
  if (fs.existsSync(expanded)) {
    const root = getGitRoot(expanded);
    if (root) return { path: root, name: path.basename(root) };
  }
  const repos = discoverRepos();
  const lower = q.toLowerCase();
  const exact = repos.find((r) => r.name.toLowerCase() === lower);
  if (exact) return exact;
  const partial = repos.filter((r) => r.name.toLowerCase().includes(lower));
  if (partial.length === 1) return partial[0];
  return { ambiguous: partial.length > 1 ? partial : repos, query: q };
}

function setRepoFlag(repoPath, key, value) {
  const data = loadJson(REPO_FLAGS_FILE, { repos: {} });
  if (!data.repos) data.repos = {};
  if (!data.repos[repoPath]) data.repos[repoPath] = {};
  if (value) {
    data.repos[repoPath][key] = true;
  } else {
    delete data.repos[repoPath][key];
    if (Object.keys(data.repos[repoPath]).length === 0) {
      delete data.repos[repoPath];
    }
  }
  saveJson(REPO_FLAGS_FILE, data);
}

function installGitHook(gitRoot) {
  const hooksDir = path.join(gitRoot, ".git", "hooks");
  const hookPath = path.join(hooksDir, "pre-commit");
  fs.mkdirSync(hooksDir, { recursive: true });
  const snippet = `\n${HOOK_TAG}\nif [ -x "${SCANNER_BIN}" ]; then\n  "${SCANNER_BIN}"\n  EXIT_CODE=$?\n  if [ $EXIT_CODE -ne 0 ]; then\n    exit $EXIT_CODE\n  fi\nfi\n`;
  if (fs.existsSync(hookPath)) {
    const existing = fs.readFileSync(hookPath, "utf-8");
    if (!existing.includes(HOOK_TAG)) {
      fs.writeFileSync(hookPath, existing + snippet, { mode: 0o755 });
    }
  } else {
    fs.writeFileSync(hookPath, `#!/bin/sh${snippet}`, { mode: 0o755 });
  }
}

function removeGitHook(gitRoot) {
  const hookPath = path.join(gitRoot, ".git", "hooks", "pre-commit");
  if (!fs.existsSync(hookPath)) return;
  const content = fs.readFileSync(hookPath, "utf-8");
  if (!content.includes(HOOK_TAG)) return;
  const cleaned = content
    .split("\n")
    .filter((l) => !l.includes("cfpd-scanner") && !l.includes(HOOK_TAG) && !l.includes("CFPD Pre-Commit Guard"))
    .join("\n")
    .trim();
  if (!cleaned || cleaned === "#!/bin/sh") {
    fs.unlinkSync(hookPath);
  } else {
    fs.writeFileSync(hookPath, cleaned + "\n", { mode: 0o755 });
  }
}

const [cmd, ...args] = process.argv.slice(2);

if (cmd === "repos") {
  const query = (args.join(" ") || "").toLowerCase();
  const repos = discoverRepos().filter((r) => !query || r.name.toLowerCase().includes(query) || r.path.toLowerCase().includes(query));
  for (const r of repos) {
    const badges = [
      r.cfpd ? "[CFPD]" : "",
      r.reviewCode ? "[REVIEW]" : "",
      r.dirty ? "*" : "",
    ].filter(Boolean).join(" ");
    console.log(`${r.name.padEnd(28)} ${r.branch.padEnd(18)} ${badges.padEnd(18)} ${r.path}`);
  }
} else if (cmd === "cfpd" || cmd === "reviewcode") {
  const flagKey = cmd === "cfpd" ? "cfpd" : "reviewCode";
  const sub = args[0] || "status";
  if (sub === "scan" && cmd === "cfpd") {
    const res = cp.spawnSync(SCANNER_BIN, ["--json"], { cwd: process.cwd(), encoding: "utf-8" });
    console.log(res.stdout || "[]");
    process.exit(res.status || 0);
  }
  if (sub === "status") {
    const repos = discoverRepos();
    const active = repos.filter((r) => r[flagKey]);
    console.log(JSON.stringify({ active: active.map((r) => ({ name: r.name, path: r.path })), all: repos }, null, 2));
    process.exit(0);
  }
  let mode = "toggle";
  let repoArg = args.join(" ");
  if (sub === "on" || sub === "off") {
    mode = sub;
    repoArg = args.slice(1).join(" ");
  }
  const target = resolveRepo(repoArg);
  if (!target || target.ambiguous) {
    console.log(JSON.stringify({ error: "ambiguous_or_missing", candidates: target?.ambiguous || discoverRepos() }, null, 2));
    process.exit(2);
  }
  const current = !!loadJson(REPO_FLAGS_FILE, { repos: {} }).repos?.[target.path]?.[flagKey];
  const next = mode === "on" ? true : mode === "off" ? false : !current;
  setRepoFlag(target.path, flagKey, next);
  if (cmd === "cfpd") {
    if (next) installGitHook(target.path);
    else removeGitHook(target.path);
  }
  console.log(`${cmd.toUpperCase()} ${next ? "ON" : "OFF"} for ${target.name} (${target.path})`);
} else if (cmd === "backlog") {
  const sub = args[0] || "list";
  const items = loadJson(BACKLOG_FILE, []);
  if (sub === "list") {
    if (!items.length) {
      console.log("(empty)");
    } else {
      for (const it of items) console.log(`[${it.id}] ${it.text} (${it.created || ""})`);
    }
  } else if (sub === "add") {
    const text = args.slice(1).join(" ").trim();
    if (!text) process.exit(1);
    const nextId = String(items.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1);
    items.push({ id: nextId, text, created: new Date().toISOString().slice(0, 10) });
    saveJson(BACKLOG_FILE, items);
    console.log(`Added [${nextId}]: ${text}`);
  } else if (sub === "rm" || sub === "remove") {
    const id = String(args[1] || "");
    const next = items.filter((x) => String(x.id) !== id);
    saveJson(BACKLOG_FILE, next);
    console.log(`Removed [${id}] (${next.length} remaining)`);
  } else if (sub === "clear") {
    saveJson(BACKLOG_FILE, []);
    console.log("Backlog cleared");
  }
} else {
  console.error("Usage: agy-tools.mjs <repos|cfpd|reviewcode|backlog> [args...]");
  process.exit(1);
}
