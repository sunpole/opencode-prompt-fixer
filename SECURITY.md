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
  expected, writing outside the project word list, a dictionary module accessing files/network, a protected region
  being modified, or a prompt hook changing text when it should not);
- any suggested fix.

Never include real prompts, private code, API keys, tokens, service passwords, or `.env` contents. Replace examples with
short made-up Russian phrases. The maintainer aims to acknowledge reports within 7 days and to publish a fix and
advisory once the issue is confirmed.

## Surface (0.3.0)

- **Server part** `u-prompt-fixer` (`src/index.ts`, `src/core.mjs`, `src/dictionary.mjs`, `src/rpc-contract.mjs`):
  RPC v2 methods `status`, `analyze`, `resolve`, `history` with validated input (`analyze`: text ≤ 20 000 chars,
  maxIssues 1..200, ≤ 300 extra words of ≤ 64 chars, ≤ 100 `customFixes` `{from,to}` of ≤ 64 chars without spaces in
  `from`; `resolve`: text ≤ 20 000 chars, ≤ 12 items, 2–6 candidates of ≤ 120 chars, optional `model` with
  `providerID`/`id`/`variant` only; `history`: limit 1..20). The engine (`src/core.mjs`) makes no network calls, spawns
  no processes, uses no `eval`, and keeps working data in memory; tests enforce this statically for `src/*` and
  `gui/init.js`.
- **Prompt text:** not logged and not persisted to disk by the plugin. Log lines contain only counts/error messages,
  not prompt text. The prompt hook reads project words/fixes from `<project>/.opencode/prompt-fixer-words.txt`
  (regular file, ≤ 64 KiB: ≤ 300 allowed words and ≤ 100 `word => replacement` custom fixes).
- **Send-fix history (since 0.2.0):** the prompt hook keeps the last 20 auto-fixes **in the server process memory of
  the plugin instance for that project** (`before`/`after` prompt text up to 20 000 chars and the changed items; the
  hook never processes longer prompts). It is not written to disk or logs, is cleared when the server restarts, and
  is returned only by the local loopback RPC `history` (same authenticated OpenCode RPC channel as the other methods)
  when the GUI's History tab asks for it or after a send. A restored original text is placed into the local composer
  only on explicit user press.
- **Dictionary modules (new in 0.3.0):** `src/dictionary.mjs` loads additional dictionaries only from what the user
  configured or placed in the project:
  - `options.dictionaries` (≤ 10 entries, ≤ 160 chars, no control characters): npm package names resolved from the
    project or plugin `node_modules`, `github:owner/repo` resolved to
    `<project>/.opencode/prompt-fixer-dictionaries/<repo>`, or relative paths `./...` that must stay inside the project
    directory (symlinks/`..` escaping are rejected by the path check);
  - explicit entries may be **JS modules** (npm package, `index.mjs`/`index.js` or a module file) exporting
    `{aff,dic}`, `{words}`/array, or a `{correct,suggest}` object. Importing a JS module executes trusted user code
    with the server plugin's privileges — the same trust boundary as installing any dependency; the plugin itself
    makes no network calls or process spawns;
  - `.opencode/prompt-fixer-dictionaries/<name>/` folders are auto-discovered (≤ 10) and treated as **data only**
    (`.aff`/`.dic`, `words.txt`, `words.json`; JavaScript is not imported from auto-discovered folders);
  - limits: ≤ 400 000 words per module, ≤ 32 MiB file read for words files; module errors are captured in
    `dictionary.moduleErrors` and do not affect the base dictionary. Loaded module names/kinds/word counts are exposed
    in `status.dictionary.modules` / the panel.
  Third-party dictionary licenses are the user's responsibility; the plugin bundles no third-party dictionaries other
  than `dictionary-ru` (BSD-3-Clause).
- **LLM call:** only the `resolve` RPC, called by the GUI in **Auto** mode when the user applies/fixes an ambiguous
  multi-candidate spot. It sends at most 4 000 characters of the prompt text plus the candidate list through
  OpenCode's own `experimental.generate.text` with the composer's selected model; the answer is parsed only as a JSON
  map `id → candidate index` (values outside the candidate range are ignored). Every failure falls back to the local
  best candidate. Ask mode makes no LLM calls.
- **Prompt hook:** fixes confident issues (typos with a clear leader, brand transliterations, hyphenated particles such
  as `чтото → что-то`, `-тся/-ться`, keyboard layout, spacing, dictionary-safe repeats, custom fixes) before
  admission; it skips slash commands, prompts longer than 20 000 characters, and prompts that have `agents`, `skills`,
  or `files` attachments (to avoid invalidating mention offsets). `fixAmbiguous: true` is opt-in and applies
  punctuation/split/ambiguous rules as well.
- **GUI part** `prompt-fixer` (`gui/`): contract `1.22`, single capability `server-rpc`; no `network`, `process`,
  `workspace-write`, `terminal`, or `secrets` capabilities. Settings, custom words and custom fixes live in the
  Desktop `Store` (`customWords` lower-cased, trimmed, ≤ 300 entries of 64 chars; `customFixes` ≤ 100 pairs of 64
  chars, `from` without spaces; `showBar` hides the composer bar). The composer field «Свой вариант» uses
  `ctx.CreateEditor` + `ui.field` and does not re-render on keystrokes (no focus loss); the side panel only calls the
  same local RPC and `Composer.Text/SetText`; in-memory GUI edit history holds at most 30 before/after snapshots until
  the window reloads. `ctx.AddPanel` is registered without forcing the panel as the first/fallback tab; the panel can
  be closed with `Layout.ClosePanel`/`HidePanel` and via `Layout.TogglePanel`.
- **Data files:** `data/ru-freq.txt` and `data/en-common.txt` are read-only frequency lists (CC BY-SA 4.0); the
  Russian dictionary is the `dictionary-ru` npm package (BSD-3-Clause).

Out of scope: mistakes in optional third-party dictionaries or frequency lists; malicious prompts that try to make the
LLM answer something other than the JSON choices map (the parser ignores anything except integer indices in
`-1..candidates.length-1`); a local user or process with access to the same OpenCode config/profile being able to read
the in-memory history through the authenticated local RPC; code of explicitly installed third-party dictionary
modules; intentional user settings such as `fixAmbiguous: true`, custom fixes or `autoFixOnSend` rewriting words in
the configured way.
