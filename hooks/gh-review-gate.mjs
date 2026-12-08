#!/usr/bin/env node
/**
 * PreToolUse hook for run_command: GitHub Review Gate
 * Exact port of ~/.pi/agent/extensions/gh-review-gate.ts
 *
 * Deny-by-default whitelist: read-only `gh` commands pass untouched.
 * Any mutating `gh` command returns `force_ask` with parsed action/target/title preview.
 */

import * as fs from "node:fs";

function isModifyingGhCommand(command) {
  if (!command) return false;
  if (!/\bgh\b/.test(command)) return false;

  const modifyingVerbs =
    /\bgh\s+(pr|issue|release|repo|gist|secret|variable|label|workflow|project)\s+(create|edit|comment|close|reopen|merge|ready|review|delete|fork|archive|unarchive|rename|set|run|enable|disable|upload)\b/i;
  if (modifyingVerbs.test(command)) return true;

  if (/\bgh\s+api\b/i.test(command)) {
    if (/(-X|--method)\s*(POST|PUT|PATCH|DELETE)\b/i.test(command)) return true;
    if (/(?:^|\s)(-f|-F|--field|--raw-field|--input)\b/i.test(command)) {
      const isSafeGraphqlQuery =
        /graphql\b/i.test(command) &&
        /(-f|--field)\s+query=['"]\s*query\b/i.test(command) &&
        !/\bmutation\b/i.test(command);
      if (!isSafeGraphqlQuery) return true;
    }
  }

  const ghMatches = command.matchAll(/\bgh\s+([a-z0-9_-]+)(?:\s+([a-z0-9_-]+))?/gi);
  for (const match of ghMatches) {
    const sub = (match[1] || "").toLowerCase();
    const verb = (match[2] || "").toLowerCase();

    if (sub === "pr" && ["view", "list", "diff", "checks", "status"].includes(verb)) continue;
    if (sub === "issue" && ["view", "list", "status"].includes(verb)) continue;
    if (sub === "release" && ["view", "list", "download"].includes(verb)) continue;
    if (sub === "repo" && ["view", "clone"].includes(verb)) continue;
    if (sub === "run" && ["view", "list", "watch"].includes(verb)) continue;
    if (sub === "cache" && ["list"].includes(verb)) continue;
    if (sub === "auth" && ["status"].includes(verb)) continue;
    if (sub === "search" || sub === "browse") continue;
    if (sub === "version" || sub === "--version" || sub === "help" || sub === "--help") continue;
    if (sub === "api") continue;

    return true;
  }

  return false;
}

function summarizeGhAction(command) {
  let action = "GitHub Mutation";
  const prMatch = command.match(/\bgh\s+pr\s+(create|edit|comment|close|reopen|merge|ready|review)\b/i);
  const issueMatch = command.match(/\bgh\s+issue\s+(create|edit|comment|close|reopen)\b/i);
  const releaseMatch = command.match(/\bgh\s+release\s+(create|edit|delete)\b/i);

  if (prMatch) action = `PR ${prMatch[1].toUpperCase()}`;
  else if (issueMatch) action = `Issue ${issueMatch[1].toUpperCase()}`;
  else if (releaseMatch) action = `Release ${releaseMatch[1].toUpperCase()}`;
  else if (/\bgh\s+api\b/i.test(command)) {
    const m = command.match(/(?:-X|--method)\s+([A-Z]+)/i);
    action = m ? `API ${m[1].toUpperCase()}` : "API Mutation";
  }

  const repoMatch = command.match(/(?:-R|--repo)\s+([^\s"']+)/i);
  const titleMatch = command.match(/(?:-t|--title|-f\s+title=)\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/i);
  const parts = [`GitHub Review Gate: ${action}`];
  if (repoMatch) parts.push(`repo=${repoMatch[1]}`);
  const title = titleMatch && (titleMatch[1] || titleMatch[2] || titleMatch[3]);
  if (title) parts.push(`title="${title}"`);
  return parts.join(" | ");
}

let raw = "";
try {
  raw = fs.readFileSync(0, "utf-8");
} catch {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
  process.exit(0);
}

let payload = {};
try {
  payload = JSON.parse(raw || "{}");
} catch {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
  process.exit(0);
}

const cmd = payload?.toolCall?.args?.CommandLine || "";
if (isModifyingGhCommand(cmd)) {
  process.stdout.write(
    JSON.stringify({
      decision: "force_ask",
      reason: summarizeGhAction(cmd),
    })
  );
} else {
  process.stdout.write(JSON.stringify({ decision: "allow" }));
}
