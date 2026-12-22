# Security policy

## Supported versions

Security and privacy fixes are provided for the latest released version on the `main` branch. Older releases are kept
as tags for history only.

## Reporting a vulnerability

Please do **not** open a public issue for security or privacy problems.

Use GitHub private vulnerability reporting in this repository (**Security → Advisories → Report a vulnerability**), or
contact the maintainer [@sunpole](https://github.com/sunpole) privately. Include:

- affected plugin version or commit, OpenCode Desktop version, and the server/CLI version if it differs;
- steps to reproduce and potential impact (for example: prompt text leaving the machine or surviving longer than
  expected, writing outside the project word list, a protected region being modified, a prompt hook changing text when
  it should not, or another local application reading the RPC history);
- any suggested fix.

Never include real prompts, private code, API keys, tokens, service passwords, or `.env` contents. Replace examples with
short made-up Russian phrases. The maintainer aims to acknowledge reports within 7 days and to publish a fix and
advisory once the issue is confirmed.

## Surface (0.2.0)

- **Server part** `u-prompt-fixer` (`src/index.ts`, `src/core.mjs`, `src/dictionary.mjs`, `src/rpc-contract.mjs`):
  RPC v2 methods `status`, `analyze`, `resolve`, `history` with validated input (`analyze`: text ≤ 20 000 chars,
  maxIssues 1..200, ≤ 300 extra words of ≤ 64 chars, ≤ 100 `customFixes` `{from,to}` of ≤ 64 chars without spaces in
  `from`; `resolve`: text ≤ 20 000 chars, ≤ 12 items, 2–6 candidates of ≤ 120 chars, optional `model` with
  `providerID`/`id`/`variant` only; `history`: limit 1..20). The engine (`src/core.mjs`) makes no network calls, spawns
  no processes, uses no `eval`, and keeps working data in memory; tests enforce this statically.
- **Prompt text:** not logged and not persisted to disk by the plugin. Log lines contain only counts/error messages,
  not prompt text. The prompt hook reads project words/fixes from `<project>/.opencode/prompt-fixer-words.txt`
  (regular file, ≤ 64 KiB: ≤ 300 allowed words and ≤ 100 `word => replacement` custom fixes).
- **Send-fix history (new in 0.2.0):** the prompt hook keeps the last 20 auto-fixes **in the server process memory
  of the plugin instance for that project** (`before`/`after` prompt text up to 20 000 chars and the changed items;
  the prompt hook never processes longer prompts). It is not written to disk or logs, is cleared when the server
  restarts, and is returned only by the local loopback RPC `history` (same authenticated OpenCode RPC channel as the
  other methods) when the GUI's History tab asks for it or after a send. A restored original text is placed into the
  local composer only on explicit user press.
- **LLM call:** only the `resolve` RPC, called by the GUI in **Auto** mode when the user applies/fixes an ambiguous
  multi-candidate spot. It sends at most 4 000 characters of the prompt text plus the candidate list through
  OpenCode's own `experimental.generate.text` with the composer's selected model; the answer is parsed only as a JSON
  map `id → candidate index` (values outside the candidate range are ignored). Every failure falls back to the local
  best candidate. Ask mode makes no LLM calls.
- **Prompt hook:** fixes confident issues (typos with a clear leader, brand transliterations, `-тся/-ться`, keyboard
  layout, spacing, dictionary-safe repeats, custom fixes) before admission; it skips slash commands, prompts longer
  than 20 000 characters, and prompts that have `agents`, `skills`, or `files` attachments (to avoid invalidating
  mention offsets). `fixAmbiguous: true` is opt-in and applies punctuation/split/ambiguous rules as well.
- **GUI part** `prompt-fixer` (`gui/`): contract `1.22`, single capability `server-rpc`; no `network`, `process`,
  `workspace-write`, `terminal`, or `secrets` capabilities. Settings, custom words and custom fixes live in the
  Desktop `Store` (`customWords` lower-cased, trimmed, ≤ 300 entries of 64 chars; `customFixes` ≤ 100 pairs of 64
  chars, `from` without spaces). The side panel only calls the same local RPC and `Composer.Text/SetText`; in-memory
  GUI edit history holds at most 30 before/after snapshots until the window reloads.
- **Data files:** `data/ru-freq.txt` and `data/en-common.txt` are read-only frequency lists (CC BY-SA 4.0); the
  Russian dictionary is the `dictionary-ru` npm package (BSD-3-Clause).

Out of scope: mistakes in optional third-party dictionaries or frequency lists; malicious prompts that try to make the
LLM answer something other than the JSON choices map (the parser ignores anything except integer indices in
`-1..candidates.length-1`); a local user or process with access to the same OpenCode config/profile being able to read
the in-memory history through the authenticated local RPC; intentional user settings such as `fixAmbiguous: true` or
custom fixes that rewrite words in the configured way.
