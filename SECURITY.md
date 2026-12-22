# Security policy

## Supported versions

Security and privacy fixes are provided for the latest released version on the `main` branch. Older releases are kept
as tags for history only.

## Reporting a vulnerability

Please do **not** open a public issue for security or privacy problems.

Use GitHub private vulnerability reporting in this repository (**Security → Advisories → Report a vulnerability**), or
contact the maintainer [@sunpole](https://github.com/sunpole) privately. Include:

- affected plugin version or commit, OpenCode Desktop version, and the server/CLI version if it differs;
- steps to reproduce and potential impact (for example: prompt text leaving the machine unexpectedly, writing outside
  the project word list, a protected region being modified, or a prompt hook changing text when it should not);
- any suggested fix.

Never include real prompts, private code, API keys, tokens, service passwords, or `.env` contents. Replace examples with
short made-up Russian phrases. The maintainer aims to acknowledge reports within 7 days and to publish a fix and
advisory once the issue is confirmed.

## Surface (0.1.0)

- **Server part** `u-prompt-fixer` (`src/index.ts`): validates RPC inputs (`analyze`: text ≤ 20 000 chars, ≤ 60 issues,
  ≤ 300 extra words of ≤ 64 chars; `resolve`: text ≤ 20 000 chars, ≤ 12 items, 2–6 candidates of ≤ 120 chars, optional
  `model` with `providerID`/`id`/`variant` only). The engine (`src/core.mjs`) makes no network calls, spawns no
  processes, uses no `eval`, and keeps everything in memory; tests enforce this statically.
- **Prompt text:** not logged and not persisted by the plugin. The prompt hook logs only the number of fixed issues and
  reads project words from `<project>/.opencode/prompt-fixer-words.txt` (regular file, ≤ 64 KiB, ≤ 300 words).
- **LLM call:** only the `resolve` RPC, called by the GUI in **Auto** mode when the user applies/fixes an ambiguous
  multi-candidate spot. It sends at most 4 000 characters of the prompt text plus the candidate list through
  OpenCode's own `experimental.generate.text` with the composer's selected model; the answer is parsed only as a JSON
  map `id → candidate index` (values outside the candidate range are ignored). Every failure falls back to the local
  best candidate. Ask mode makes no LLM calls.
- **Prompt hook:** fixes confident issues (typos, keyboard layout, spacing, dictionary-safe repeats) before admission;
  it skips slash commands, prompts longer than 20 000 characters, and prompts that have `agents`, `skills`, or `files`
  attachments (to avoid invalidating mention offsets). `fixAmbiguous: true` is opt-in and applies punctuation/split
  rules as well.
- **GUI part** `prompt-fixer` (`gui/`): contract `1.22`, single capability `server-rpc`; no `network`, `process`,
  `workspace-write`, `terminal`, or `secrets` capabilities. Settings live in the Desktop `Store`; custom words are
  lower-cased, trimmed, capped at 300 entries of 64 characters.
- **Data files:** `data/ru-freq.txt` and `data/en-common.txt` are read-only frequency lists (CC BY-SA 4.0); the
  Russian dictionary is the `dictionary-ru` npm package (BSD-3-Clause).

Out of scope: mistakes in optional third-party dictionaries or frequency lists, and malicious prompts that try to
make the LLM answer something other than the JSON choices map (the parser ignores anything except integer indices in
`-1..candidates.length-1`).
