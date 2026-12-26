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
  expected, writing outside the project dictionary folder, a dictionary/checker module accessing files/network, a
  protected region being modified, the send hook blocking or rewriting when it should not);
- any suggested fix.

Never include real prompts, private code, API keys, tokens, service passwords, or `.env` contents. Replace examples with
short made-up Russian phrases. The maintainer aims to acknowledge reports within 7 days and to publish a fix and
advisory once the issue is confirmed.

## Surface (0.9.0)

- **AI model fallback (0.9.0):** `ai`, AI quick fix and Auto-mode `resolve` start with the composer's current model, then
  call OpenCode's standard `experimental.generate.text` with the next connected model in order: paid OpenCode models
  (`opencode-go`, then paid `opencode`) → the best suitable free model → other connected models (Command Code first,
  then non-VPN providers) → VPN-prone providers (OpenAI/ChatGPT, Google, Anthropic). The prompt text is sent to whichever
  model answers (same request limits as before: `ai` ≤ 20 000 chars prompt + ≤ 4 000 chars request, `resolve` ≤ 20 000
  chars text + ≤ 12 items). The plugin itself still makes no network calls, spawns no processes and uses no `eval`; the
  new pure module `src/model-fallback.mjs` is included in the static no-network/no-process/no-eval guard. Attempts are
  bounded (12 for `ai` / 8 for `resolve`, 3 / 2 per provider class, timeouts 45/20/90 s and 30/15/60 s). Logs contain
  only model labels and attempt counts, never prompt text. RPC responses add `usedModel`, `fallback`, `attempted` and
  optional `vpnHint` (when all attempts fail with geo/network/credential errors on OpenAI/ChatGPT or Google; the UI only
  shows a localized hint to enable a VPN — the plugin never enables or controls a VPN). RPC input limits are unchanged.
- **English/Chinese dictionaries (0.8.0):** English spelling uses npm `dictionary-en@4.0.0` (MIT AND BSD, 49,568
  Hunspell entries, bundled in `node_modules`; install scripts copy it) plus read-only `data/en-tech.txt` (332 tech
  words). Chinese uses read-only `data/zh-dict.txt` (349,040 words, MIT from jieba) and `data/zh-typos.txt` (112
  curated pairs, MIT) loaded in memory; no network, no processes, no `eval`. Code blocks, inline code, identifiers,
  CLI flags, URLs, paths, e-mails and file names remain masked and untouched. New rules: `en_spelling`, `zh_typo`,
  `zh_punctuation`, `zh_spacing`; `status.dictionary` additionally reports `enDictWords`, `enTechWords`, `zhWords`,
  `zhTypos`, `enDictionary`, `zhDictionary`. Prompt text is still never logged or persisted; RPC input limits unchanged.
- **Subagent roles (0.8.0):** project agents in `.opencode/agents/` are development tooling only (not loaded by the
  OpenCode plugin at runtime): `project-manager`, `code-developer`, `code-verifier`, `acceptance-reviewer`; strict
  acceptance >= 8.5/10 with REWORK at 8.4 and below.
- **New chat draft panel (0.7.0):** `composer.before` renders on the draft route; pressing Panel/AI opens the same panel
  inline in the strip instead of calling `Layout.OpenPanel` (which needs an active session). No new RPC methods or
  network/process capabilities; the same dictionary/AI/history data and privacy limits apply.
- **AI quick fix (0.7.0):** the icon-only brain button uses the existing RPC `ai` (prompt ≤ 20 000 chars, preset request
  ≤ 4 000 chars, optional composer model) and applies the answer only on the user's press; the answer can be undone.
- **Phrase spacing (`phrase_spacing`, 0.7.0):** runs in memory on prompt text like the rest of `src/core.mjs`; no files
  or network.
- **Server part** `u-prompt-fixer` (`src/index.ts`, `src/core.mjs`, `src/dictionary.mjs`, `src/rpc-contract.mjs`,
  `src/model-fallback.mjs`): RPC v3 methods `status`, `analyze`, `resolve`, `history`, `settings`, `dictionaries`, `ai`
  with validated input:
  - `analyze`: text ≤ 20 000 chars, maxIssues 1..200, ≤ 300 extra words of ≤ 64 chars, ≤ 100 `customFixes`
    `{from,to}` of ≤ 64 chars without spaces in `from`;
  - `resolve`: text ≤ 20 000 chars, ≤ 12 items, 2–6 candidates of ≤ 120 chars, optional `model`
    (`providerID`/`id`/`variant` only);
  - `history`: limit 1..20;
  - `settings`: optional booleans `autoFixOnSend`, `fixAmbiguous`, `allowSendWithErrors` only (persisted to the project
    config file, no prompt data);
  - `dictionaries`: `action` in `list|reload|addPaths|addSpec|disable|enable|removeSpec`, ≤ 32 paths of ≤ 2048 chars,
    `spec` ≤ 160 chars, `id` ≤ 256 chars, `name` ≤ 64 chars;
  - `ai`: `text` ≤ 20 000 chars, `request` 1..4000 chars, optional `model` (same shape).
  The engine (`src/core.mjs`) and the model-fallback selector (`src/model-fallback.mjs`) make no network calls, spawn no
  processes, use no `eval`, and keep working data in memory; tests enforce this statically for `src/*` and `gui/init.js`.
- **Prompt text:** not logged and not persisted to disk by the plugin. Log lines contain only counts/error messages
  (0.9.0 logs model labels and attempt counts for AI fallback), never prompt text (the blocked-send warning logs only the
  number of remaining findings). The hook reads project words
  and fixes from `<project>/.opencode/prompt-fixer-words.txt` (regular file, ≤ 64 KiB: ≤ 300 allowed words and ≤ 100
  `word => replacement` custom fixes).
- **Send auto-fix and blocking (opt-in since 0.5.0):** defaults are `autoFixOnSend: false`, `fixAmbiguous: false`,
  `allowSendWithErrors: true`. With these defaults the `prompt` hook returns immediately and never edits or blocks the
  prompt; the plugin only shows findings. When the user enables `autoFixOnSend` (panel «Настройки» or `opencode.jsonc` /
  project config), the hook runs up to two analyze→apply passes; `fixAmbiguous: true` also applies ambiguous findings.
  If findings remain and `allowSendWithErrors` is `false` (user turned off the allow switch), the hook throws an error
  so OpenCode does not admit the prompt to the model (fail-closed; error text contains only the remaining count and a
  settings hint; Desktop shows `Checking delivery · server error`). Slash commands, prompts > 20 000 chars and prompts
  with `agents`/`skills`/`files` attachments are skipped. The GUI Settings tab calls RPC `settings`; flags are saved per
  project in `<project>/.opencode/prompt-fixer-config.json` (only known boolean keys, dictionary specs and a disabled
  list — validated, size-limited, no prompt text). `opencode.jsonc` options `autoFixOnSend`, `fixAmbiguous`,
  `allowSendWithErrors` are read at setup; project config overrides them.
- **Send-fix history:** the prompt hook keeps the last 20 auto-fixes **in the server process memory of the plugin
  instance for that project** (`before`/`after` prompt text up to 20 000 chars and the changed items). It is not
  written to disk or logs, is cleared on restart, and is returned only via the authenticated local RPC `history` when
  the GUI asks. Restoring original text places it into the local composer only on explicit user press.
- **Bundled data files:** base Russian spelling is `dictionary-ru@3` (npm, BSD-3-Clause, 146,269 entries) + curated
  modern words in `src/core.mjs` + read-only `data/ru-freq.txt` / `data/en-common.txt` (CC BY-SA 4.0). The optional
  extended Hunspell dictionary `data/ru-dict/ru_RU.aff`, `ru_RU.dic` (`ru-spelling-dictionary@1.0.9`, MPL-2.0 /
  CC-BY-SA-3.0, KOI8-R converted to UTF-8) is loaded only when the user explicitly adds the `ru-extended` /
  `builtin:ru-extended` module spec (or configures it in `options.dictionaries`); it is not loaded by default because
  it accepts obscure words/proper names. The loader decodes KOI8-R/Windows-1251 bytes with Node's built-in
  `TextDecoder` (no external code).
- **Dictionary and checker modules:** `src/dictionary.mjs` loads additional dictionaries/checks only from what the user
  configured, placed in the project, or selected via the GUI:
  - `options.dictionaries` (≤ 10 entries, ≤ 160 chars, no control characters): npm package names resolved from project
    or plugin `node_modules`, `github:owner/repo` resolved to `<project>/.opencode/prompt-fixer-dictionaries/<repo>`,
    project-relative `./`/`../` paths that must stay inside the project directory, or absolute paths explicitly
    configured; `prompt-fixer-config.json` `dictionaries` may also contain absolute paths (added by the GUI or user);
  - **GUI add files/folder** (`dictionaries.addPaths`): requires a project directory; up to 32 selected paths; each
    regular file ≤ 32 MiB, JS module ≤ 1 MiB; data files are parsed/normalized (Hunspell `.aff`+`.dic` pair required,
    words from `.txt`/`.json`, max 400 000 words) and **copied** into a new slug-named folder under
    `<project>/.opencode/prompt-fixer-dictionaries/` (path confined by a prefix check; slug sanitized to `[a-z0-9-]`);
    a JS module file is copied to `<project>/.opencode/prompt-fixer-checkers/<slug>.mjs`, registered as
    `./.opencode/prompt-fixer-checkers/<slug>.mjs` in the project config and loaded as trusted code; nothing outside
    the project `.opencode` folder is written, no files are deleted;
  - explicit entries may be **JS modules** (npm package, `index.mjs`/`index.js`/`index.cjs`, or a module file)
    exporting `{aff,dic}`, `{words}`/array, `{correct,suggest}` or `{check(text)}`. Importing a JS module executes
    trusted user code with the server plugin's privileges — the same trust boundary as installing any dependency; the
    plugin itself makes no network calls or process spawns;
  - `.opencode/prompt-fixer-dictionaries/<name>/` folders are auto-discovered (≤ 10) and treated as **data only**
    (`.aff`/`.dic`, `words.txt`, `words.json`; JavaScript is not imported from auto-discovered folders);
  - checker output validation: at most 100 issues per checker, integer `start`/`end` inside the 20 000-char text,
    `original` must equal the source slice, candidates ≤ 8 with values ≤ 300 chars, protected regions (code, URLs,
    paths, mentions, etc.) are skipped; a throwing checker is ignored; ≤ 400 000 words per module; module errors are
    captured in `dictionary.moduleErrors` and do not affect the base dictionary;
  - disabling adds the module id to `disabledDictionaries` in the project config (no files deleted); `removeSpec`
    only edits the config list. Third-party dictionary licenses are the user's responsibility.
- **LLM calls:** two RPCs use OpenCode's `experimental.generate.text` with the composer's model (if provided):
  - `resolve` (GUI Auto mode only): at most 4 000 chars of prompt text + up to 12 ambiguous items with candidates; the
    answer is parsed only as a JSON map `id → candidate index` (values outside the candidate range are ignored) and
    failures fall back to the local best candidate;
  - `ai` (explicit user action in the AI tab / presets): up to 20 000 chars of the current prompt + up to 4 000 chars
    of the user's request; the answer (≤ 40 000 chars) is returned to the GUI and replaces the prompt only when the
    user presses «Заменить промпт». `ai` sends no files, project data or history; failures return `{ ok: false, error }`
    without prompt text. The model is chosen in the composer and may be a cloud provider subject to its own policy.
- **GUI part** `prompt-fixer` (`gui/`): contract `1.22`, single capability `server-rpc`; no `network`, `process`,
  `workspace-write`, `terminal`, or `secrets` capabilities. Settings, custom words and custom fixes live in the Desktop
  `Store` (`customWords` ≤ 300 entries of 64 chars; `customFixes` ≤ 100 pairs of 64 chars; `showBar` hides the bar).
  Native file/folder pickers use the host `Workspace.PickFileAsync`/`PickDirectoryAsync` methods (host-provided
  dialogs; returned paths are passed to the local server RPC, which validates and copies them inside the project).
  The panel calls only the local RPC, `Composer.Text/SetText` and `Layout` APIs; prompt text and AI results are kept
  in window memory. `ctx.AddPanel` is not forced as the first/fallback tab; the panel can be closed via
  `Layout.ClosePanel`/`HidePanel` and toggled via `Layout.TogglePanel`.

Out of scope: mistakes or malicious behaviour of optional third-party dictionaries, checkers, npm packages and JS
modules (explicitly trusted code); mistakes in frequency lists; a model answering something other than intended for
`ai`/`resolve`; a local user or process with access to the same OpenCode profile being able to read in-memory history
through the authenticated local RPC; intentional user settings such as `fixAmbiguous: true`,
`allowSendWithErrors: true`, custom fixes or `autoFixOnSend` rewriting words in the configured way.
