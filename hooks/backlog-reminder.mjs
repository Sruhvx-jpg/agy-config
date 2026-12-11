#!/usr/bin/env node
/**
 * SessionStart hook: Backlog Reminder
 * Reads ~/.gemini/config/backlog.json and surfaces pending tasks at session startup.
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const BACKLOG_FILE = path.join(os.homedir(), ".gemini/config/backlog.json");

let items = [];
try {
  if (fs.existsSync(BACKLOG_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(BACKLOG_FILE, "utf-8"));
    if (Array.isArray(parsed)) items = parsed;
  }
} catch {}

if (!items.length) {
  process.stdout.write(JSON.stringify({}));
  process.exit(0);
}

const mdLines = [
  `**Backlog (${items.length} pending)** — manage with \`/backlog\`:`,
  ...items.map((it) => `- **[${it.id}]** ${it.text}${it.created ? ` _(${it.created})_` : ""}`),
];

process.stdout.write(
  JSON.stringify({
    injectSteps: [
      {
        systemMessage: {
          systemMessage: "",
          metadata: {
            user_markdown: mdLines.join("\n"),
          },
        },
      },
    ],
  })
);
