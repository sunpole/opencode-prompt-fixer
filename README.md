# Prompt Fixer

[![npm](https://img.shields.io/npm/v/opencode-prompt-fixer.svg)](https://www.npmjs.com/package/opencode-prompt-fixer) [![license](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-68%2F68-brightgreen)](PUBLISHING.md) [![Telegram](https://img.shields.io/badge/Telegram-@SunPole-26A5E4?logo=telegram&logoColor=white)](https://t.me/SunPole)

**English** · [Русский](README.ru.md) · [中文](README.zh.md)

**OpenCode V2 server plugin + OpenCode Desktop GUI plugin that proofreads Russian, English and Chinese prompts before
sending: a strict Russian dictionary (`dictionary-ru`) + curated modern IT/AI vocabulary, English spelling via
`dictionary-en` + curated tech vocabulary (`data/en-tech.txt`), curated Chinese typos + jieba word list
(`data/zh-dict.txt`), typos, keyboard layout, brand transliterations, hyphenated particles, fused phrases
(`незнаю → не знаю`, `врятли → вряд ли`), misplaced spaces in phrases (`ка к-то та кможн обыло → как-то так можно
было`), -тся/-ться, spacing and punctuation; optional (opt-in) auto-fix on send and blocking while errors remain;
dictionaries and third-party check modules in the panel (including optional extended `ru-extended` Hunspell
dictionary); an AI prompt assistant with automatic fallback across connected models and a one-click icon-only AI fix
button; undo/redo arrow buttons in the composer bar; a panel that works in a new chat before the first message; and a
complete interface in English, Russian and Simplified Chinese.**

Status: **0.9.0 released on GitHub and npm** — GitHub `main` feature commit `7b17051` (+ docs) and tag/release `v0.9.0`
(tag target `7b17051`); npm `latest` = `opencode-prompt-fixer@0.9.0` (published 2026-12-26; 41 files, 18,432,874 B
unpacked, shasum `7d3b094d74a03ec95e300cfd94483e07fc9e1312`, integrity
`sha512-/4ZLiTONlZ5Gfq/6nlf3+FaPPmWB3TbxlrJrmEHsDFBE3dUtoEYja0A7HlnV2WdzhAcyBE+d6X3+ZTqN6mfzOw==`). Install from
GitHub: `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.9.0`; from npm:
`opencode plugin add opencode-prompt-fixer@0.9.0`.

**Main in 0.9.0:** AI model fallback across connected models — the AI assistant, AI quick fix and Auto-mode `resolve`
start with the composer's current model, then try paid OpenCode models (`opencode-go`, then paid `opencode`), the best
suitable free model among connected providers, the next connected models (Command Code first, then other non-VPN
providers) and finally VPN-prone providers (OpenAI/ChatGPT, Google, Anthropic). Provider-wide limits and geo-blocks skip
the rest of that provider class; attempts are bounded; `ai`/`resolve` return `usedModel`, `fallback`, `attempted` and
`vpnHint`; the AI tab shows which model answered and a localized VPN hint when OpenAI/Google fail. Tests: **68/68
PASS** (36 engine + 24 GUI + 8 fallback). Previous 0.8.0: English spelling (`dictionary-en@4.0.0` + `en_spelling`),
Chinese checks (`data/zh-dict.txt`, `data/zh-typos.txt`, `zh_typo`, `zh_punctuation`, `zh_spacing`), code and identifier
protection, RU/EN/ZH dictionary counters, subagents and strict acceptance; 0.7.0: panel in a new chat, `phrase_spacing`,
one-click AI quick fix, undo/redo arrows, EN/RU/ZH UI; 0.6.x: strict `dictionary-ru@3`, fused phrases, optional
`ru-extended`, focus fix for `ui.field`; 0.5.0: opt-in send defaults.

OpenCode and OpenCode Desktop are developed by the OpenCode team ([opencode.ai](https://opencode.ai)); this is an
unofficial community plugin, not affiliated with or endorsed by the OpenCode team.

## Why use it

- **Windows-like Russian proofreading:** strict base `dictionary-ru@3` (146,269 entries) + curated modern IT/AI
  vocabulary (274 forms) + frequency reranking; optional extended `ru-extended` Hunspell dictionary (575,484 entries) is
  connected manually. Catches typos, wrong keyboard layout, brand transliterations, hyphenated particles
  (`чтото → что-то`), fused phrases (`незнаю → не знаю`, `врятли → вряд ли`), `-тся/-ться`, spacing, punctuation and
  phrases with misplaced spaces (`ка к-то та кможн обыло → как-то так можно было`); flags `лась`/`сино` while
  `лиса`/`сено` stay valid.
- **English spelling (0.8.0):** `dictionary-en@4.0.0` (~49,568 words, Hunspell) + `data/en-tech.txt` tech vocabulary;
  `en_spelling` catches English typos (`teh → the`, `recieve → receive`) with up to 8 candidates, plus repeated English
  words; code and identifiers are protected.
- **Chinese checks (0.8.0):** curated typos `data/zh-typos.txt` (112 entries, MIT) with `zh_typo` (`因该 → 应该`,
  `时侯 → 时候`), full-width punctuation `zh_punctuation` (`你好,世界 → 你好，世界`, ambiguous), extra spaces
  `zh_spacing` (ambiguous), repeated words (`这个这个 → 这个`) and space-split words (`我 们 → 我们`) via
  `data/zh-dict.txt` (349,040 jieba words, MIT).
- **Opt-in auto-fix and fail-closed send (since 0.5.0):** by default the plugin only checks and shows findings —
  `autoFixOnSend: false`, `fixAmbiguous: false`, `allowSendWithErrors: true` — so it never rewrites or blocks prompts
  unless you enable it. Turn on "Auto-fix on send" (and optionally switch off "Allow sending with unfixed errors" to
  block sends with remaining errors) in Settings or `opencode.jsonc`; the hook fixes findings in up to 2 passes and
  blocks when `allowSendWithErrors: false` and findings remain.
- **Dictionaries and third-party checks in one place:** in the Dictionary tab add local files (`.aff`+`.dic`,
  `words.txt`, `words.json`, `.mjs/.js` checker), a folder or an npm/`github:`/path module; the plugin copies data to
  the project and registers it, then you can disable/enable/remove modules without editing `opencode.jsonc`. KOI8-R /
  Windows-1251 dictionaries are converted to UTF-8 automatically.
- **AI prompt assistant + one-click AI fix + model fallback (0.9.0):** the AI tab takes a request or a quick preset and
  sends the current prompt + request via OpenCode `experimental.generate.text` (RPC `ai`); the brain icon button in the
  bar does the fix-errors-and-spelling preset immediately and puts the answer into the composer (undoable with one
  press). The call starts with the composer's current model, then falls back in order: paid OpenCode models
  (`opencode-go`, then paid `opencode`), the best suitable free model among connected providers, the next connected
  models (Command Code first, then other non-VPN providers), and finally VPN-prone providers (OpenAI/ChatGPT, Google,
  Anthropic). Provider-wide limits/geo-blocks skip the rest of that provider class; model-level errors, timeouts and
  empty answers continue to the next candidate. The AI tab shows the model that answered, and when all models fail
  with a geo/network/credential error on OpenAI/ChatGPT or Google the panel/bar shows a localized hint to turn on a VPN
  and retry.
- **Works in a new chat, right above the composer:** the strip and its inline panel are available before the first
  message; review issues one by one, fix all, type a custom variant, undo/redo with arrow buttons or text buttons,
  switch Ask/Auto for ambiguous spots; hide the bar (`showBar`) or side panel when you don't need them.
- **Runs locally inside OpenCode Desktop:** code blocks, URLs, paths, @mentions and e-mail are never touched. No network
  calls, no child processes, no `eval` in plugin code.

## Quick start

Requirements: OpenCode Desktop 2.6.6+ (GUI contract `1.22`) or OpenCode server 2.6.6+; Node.js 20+ only for tests and
local development. Plugin code never calls the network; only OpenCode calls the model when the AI assistant, AI quick
fix, or Auto mode asks for it.

1. **GitHub (0.9.0):** `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.9.0` (without the tag, the latest
   `main` is installed). GitHub tag/release `v0.9.0` includes the 0.9.0 changes above.
2. **npm (0.9.0):** `opencode plugin add opencode-prompt-fixer@0.9.0`. Check with `opencode plugin list`
   (`u-prompt-fixer 0.9.0 opencode-prompt-fixer@0.9.0`) and `opencode plugin check` (`current`).
3. **Local checkout:** `git clone`, `npm install`, then `./scripts/install.ps1` (Windows) or `sh scripts/install.sh`
   (macOS/Linux) — copies `src`, `gui`, `data` (including the optional bundled dictionary `data/ru-dict/`),
   `package.json` and runtime dependencies (`nspell`, `dictionary-ru`, `dictionary-en`, `is-buffer`) into
   `~/.config/opencode/plugins/opencode-prompt-fixer`; or add the project folder to `plugins` in the global
   `~/.config/opencode/opencode.jsonc` after `npm install`. Remove any duplicate `opencode plugin add` entry.
4. OpenCode reloads server plugins itself; the GUI panel in an open Desktop window may need a window reload. Approve the
   GUI part of Prompt Fixer in Desktop when asked (it requests only `server-rpc`).

Options in `opencode.jsonc` (all optional; defaults shown; project `.opencode/prompt-fixer-config.json` overrides them
for its project):

```jsonc
{
  "plugins": [
    {
      "package": "opencode-prompt-fixer@0.9.0",
      "options": {
        "autoFixOnSend": false,
        "fixAmbiguous": false,
        "allowSendWithErrors": true,
        "preload": true,
        "customFixes": [],
        "dictionaries": []
      }
    }
  ]
}
```

- `autoFixOnSend` (default **`false`**) — auto-fix findings in the `prompt` hook; enable consciously (`true`).
- `fixAmbiguous` (default **`false`**) — also fix ambiguous findings on send.
- `allowSendWithErrors` (default **`true`**) — allow sending when findings remain; set `false` together with
  `autoFixOnSend: true` to block sending with unfixed errors.
- `preload` (default `true`) — warm up the dictionary 4 s after plugin load.
- `customFixes` — array `[{ "from": "виндовс", "to": "Windows" }]` for the server side.
- `dictionaries` — extra modules (≤ 10): npm packages (including `npm install github:owner/repo` in the project),
  `github:owner/repo`, project-relative or absolute paths to JS modules; project folders
  `.opencode/prompt-fixer-dictionaries/<name>/` are picked up automatically.

## Features

### Russian engine (`src/core.mjs`, `src/dictionary.mjs`)

- **Strict spelling closer to Windows:** base `dictionary-ru@3` (146,269 entries, BSD-3-Clause) + built-in curated
  modern IT/AI vocabulary (274 forms in `DEFAULT_WORDS`) + `data/ru-freq.txt` (30,000 forms), frequency reranking,
  keyboard-aware edit distance, `ё` variants, context boost, up to 8 candidates (`видет` → `видит`, `ведёт`, `ведет`,
  `видеть`). `лась` and `сино` are flagged (`сино` → `сено` among candidates), `лиса`/`сено` stay valid.
- **Fused phrases and number context** (ideas from open Orthos/LanguageTool rules, own implementation): `незнаю → не
  знаю`, `немогу → не могу`, `врятли → вряд ли`, `наврятли → навряд ли`, `попрежнему → по-прежнему`,
  `помоему → по-моему`, `вообщем → в общем / вообще`; `они пишкт → пишут`, `он пишкт → пишет`.
- **Misplaced spaces in phrases (0.7.0):** `phrase_spacing` re-segments short runs of suspicious Russian tokens into
  dictionary words: `ка к-то та кможн обыло → как-то так можно было`, `ка к-то → как-то`, `та кможн обыло → так
  можно было`. Only runs with unknown words / broken hyphen forms are touched; at least one original word boundary
  must change; normal phrases (`как-то так можно было`, `за тем домом`, `что то`), fused phrases and broken-word
  joins (`исправл ение`) keep their own rules. Confident correction applies with Fix all and auto-fix on send.
- **Optional extended dictionary `ru-extended`** (`ru-spelling-dictionary@1.0.9`, 575,484 entries, MPL-2.0 /
  CC-BY-SA-3.0) stays in `data/ru-dict/` but is **not enabled by default** — connect it in Dictionary → module field:
  `ru-extended` (or `builtin:ru-extended`) for broader but noisier coverage.
- **Brand transliterations:** `виндовс → Windows`, `опенкод → OpenCode`, `нпм → npm`, `гитхаб → GitHub`,
  `гитлаб → GitLab`, `линукс → Linux`, `макос → macOS`, `макбук → MacBook`, `айфон → iPhone`, `айпад → iPad`,
  `андроид → Android`, `ютуб → YouTube`, `гугл → Google`, `телеграм → Telegram`, `ватсап → WhatsApp`,
  `фотошоп → Photoshop`, `фигма → Figma`, `ноушен → Notion`, `дискорд → Discord`, `дипсик → DeepSeek`,
  `опенаи → OpenAI`.
- **-тся / -ться:** `должна появится → должна появиться`, `он учиться → он учится`.
- **Hyphenated particles:** `чтото → что-то`, `ктото → кто-то`, `както → как-то`, `гдето → где-то`,
  `когдато → когда-то`, `коечто → кое-что`.
- **Keyboard layout:** `ghbdtn → привет`, `руддщ → hello`, mixed layout `cлово → слово`.
- **Glued and split words:** `исправлениеошибок → исправление ошибок`, `исправл ение → исправление` (one `word_join`
  finding, parts are not suggested separately).
- **Repeated words:** `это это → это`.
- **Spacing and punctuation:** `привет ,как → привет, как`, `ошибок.то → ошибок. То`; commas before conjunctions
  (`что, чтобы, если, когда, который…, где, куда, откуда, пока, хотя, поскольку, кто`), before `но`, around
  introductory words (`например, пожалуйста, к сожалению, к счастью, во-первых, во-вторых, в-третьих, по-моему,
  следовательно, итак`).
- **Custom variant:** in the error card type your own variant and press Apply custom / Remember — stored in Desktop
  `Store` (`customFixes`, up to 100). Per-project replacements: `.opencode/prompt-fixer-words.txt` with lines
  `слово => замена`.
- **Never touched:** fenced code blocks, inline code, camelCase/PascalCase/snake_case identifiers, CLI flags, calls,
  dotted identifiers, URLs, markdown links, file paths, `@mentions`, slash commands, e-mail, file names, identifiers
  with digits/underscores.

### English and Chinese checks (0.8.0)

- **English spelling (`src/core.mjs`):** base `dictionary-en@4.0.0` (~49,568 words, Hunspell, MIT AND BSD) + curated
  `data/en-tech.txt` tech vocabulary (`opencode`, `npm`, `const`, `async`, `webhook`, …). Rule `en_spelling` catches
  typos (`teh → the`, `recieve → receive`) with up to 8 candidates and case matching; repeated English words
  (`the the → the`) are flagged.
- **Code and identifier protection (0.8.0):** fenced and inline code, camelCase/PascalCase/snake_case identifiers,
  CLI flags (`--flag`), calls (`foo()`), dotted identifiers (`a.b.c`), URLs and e-mail are never touched by English or
  Chinese rules.
- **Chinese (`src/core.mjs`, `src/dictionary.mjs`):** `data/zh-dict.txt` (349,040 Simplified Chinese words with
  frequencies from jieba, MIT; see `data/zh-dict.LICENSE`) and curated `data/zh-typos.txt` (112 common typos, MIT).
  Rules: `zh_typo` (`因该 → 应该`, `时侯 → 时候`), `zh_punctuation` (`你好,世界 → 你好，世界`, ambiguous),
  `zh_spacing` (extra spaces between characters and around full-width punctuation, ambiguous), `repeated_word`
  (`这个这个 → 这个`), `word_join` (`我 们 → 我们`).
- **Dictionary panel and localization (0.8.0):** `status.dictionary` adds `enDictWords`, `enTechWords`, `zhWords`,
  `zhTypos`, `enDictionary`, `zhDictionary`; the panel shows RU/EN/ZH dictionary counters; new localized rules
  `rule.enSpelling`, `rule.zhTypo`, `rule.zhPunctuation`, `rule.zhSpacing` in EN/RU/ZH.

### Dictionaries and third-party checks (Dictionary tab)

Connect dictionaries and checkers directly in the panel: list of loaded dictionaries/checks (bundled, project folders,
npm/`github:`/paths, JS checks), kind/source/word count, RU/EN/ZH dictionary counters, load errors, buttons **Add
files…**, **Add folder…**, module field + **Connect**, and **Disable / Enable / Remove from list**:

- `.aff` + `.dic` (Hunspell; KOI8-R, Windows-1251 and UTF-8 are converted to UTF-8 automatically), `.txt` / `.json`
  word lists (UTF-8 or Windows-1251), `.mjs` / `.js` / `.cjs` (third-party checker or spell object) — data is copied to
  the project in `.opencode/prompt-fixer-dictionaries/<name>/` or `.opencode/prompt-fixer-checkers/<name>.mjs` and
  picked up immediately;
- a folder with dictionary data is copied to the project too;
- an npm package, `github:owner/repo` or `./path` must already be installed/present in the project (the plugin never
  downloads anything itself);
- a third-party checker is a JS module `export default { check(text) { return [{ start, end, original, replacement,
  ambiguous, rule, note }] } }`; findings appear in the shared list (`kind: external`); a broken checker is ignored.
  Details and examples: `docs/DICTIONARIES.md`.

### AI prompt assistant, one-click AI fix and model fallback

- **AI tab:** write a request ("rewrite shorter", "make clearer", "what is wrong with this prompt?") or press a quick
  preset — Fix errors and improve, Make clearer, Shorten, Add requirements, What is wrong with this prompt. The plugin
  sends the current composer text and your request through OpenCode `experimental.generate.text` (RPC `ai`), shows the
  answer and offers **Replace prompt** (undoable with Undo). The **AI** button in the bar opens this tab.
- **Model fallback (0.9.0):** `ai`, AI quick fix and Auto-mode `resolve` start with the model selected in the composer
  (or OpenCode's default model when none is supplied). On a limit, geo-block, plan restriction, unavailable model,
  timeout, network error or empty answer the plugin continues with the next candidate: paid OpenCode models
  (`opencode-go`, then paid `opencode`) → the best suitable free model among connected providers → the next connected
  models (Command Code first, then other non-VPN providers) → VPN-prone providers (OpenAI/ChatGPT, Google, Anthropic).
  Only enabled text/chat models with a usable context window are considered; candidates are ranked by suitability for
  text editing (general model families, speed/flash variants, lower cost, larger context), deduplicated, and limited
  to 12 attempts (8 for `resolve`), 3 per provider and class (2 for `resolve`), 45 s for the first attempt, 20 s per
  fallback attempt and 90 s total (30/15/60 s for `resolve`). A provider-wide free/Go usage limit or geo-block skips the
  rest of that provider class at once. The AI tab shows which model answered (`answered by model: …`); if all models
  fail with a geo/network/credential error on OpenAI/ChatGPT or Google, the error includes a localized hint to turn on
  a VPN and retry.
- **AI quick-fix icon button (0.7.0):** the icon-only brain button in the composer bar (no text, accessible label and
  tooltip) sends the current prompt with the fix-spelling/punctuation/typos preset and puts the answer into the composer
  in one press; the change goes to history and can be reverted with Undo. Disabled when the composer is empty or when
  another AI request is running. Errors show the usual AI error notice (with the VPN hint when relevant).

### Interface (OpenCode Desktop, contract 1.22)

**Composer bar (`composer.before`)** is visible in an active session and in a new-chat draft while the check is enabled
(hidden by `showBar`):

- status line: `Found: N` / `Found: N of M` / `No errors found` / `Text check is on` / error / disabled;
- **Ask / Auto** segmented switch for ambiguous spots; **Fix all**, **Review / Hide** when there are findings;
- icon-only **Undo** (`arrow-left`) and **Redo** (`arrow-right`) buttons, then the icon-only **AI quick fix** (brain)
  button, then **AI** (opens panel on AI tab) and **Panel**;
- error card: `Item 1 of N`, rule explanation, `was → will be`, `‹` / `›`, up to 8 candidates, **Apply**, **Skip**,
  **To dictionary** (for typo/split/join), **Custom variant** field with **Apply custom** and **Remember** (Enter
  applies the typed value; field keeps focus and text);
- list of all findings (up to 30 rows, the rest by counter), **Undo / Redo** text buttons and multi-step history in
  window memory (up to 30 steps).

**Side panel `Prompt Fixer`** (470 px; tabs **Check / History / Dictionary / AI / Settings**) opens with the Panel
button, AI button or command "Prompt Fixer: open panel"; closes with "Hide panel" or the show/hide panel command;
`showBar` hides the strip.

- **New chat (draft) inline panel (0.7.0):** before the first message there is no session id, so the host side panel
  cannot open via `Layout.OpenPanel`; pressing **Panel** or **AI** in the draft opens the full panel inline inside the
  composer strip instead (same tabs and controls, close button collapses it). In an active session the side panel is
  used as before.
- **Check:** text length/word count, breakdown by kind, all findings with explanation, original, replacement and
  candidates, dictionary info, connected dictionaries/checks, server version; buttons Check again, Fix all,
  Review/Hide.
- **History:** composer edits (time, what changed, before → after, "Restore this state") and send auto-fixes (last 20
  in server memory; what was fixed, before → after, "Restore original text").
- **Dictionary:** dictionaries/checks management, RU/EN/ZH dictionary counters (`enDictWords`, `enTechWords`,
  `zhWords`, `zhTypos`), custom replacements (`from → to`, removal), words to treat as correct (add/remove), hint about
  `.opencode/prompt-fixer-words.txt`.
- **AI:** AI request, quick presets, answer, answered-model line, Replace prompt; error text with VPN hint when relevant.
- **Settings:** enable check, show bar, ambiguous mode, resolve by context in Auto mode, send switches
  (`autoFixOnSend`, `fixAmbiguous`, `allowSendWithErrors`), findings limit, current server options.

**Commands in the palette:** "Prompt Fixer: toggle text check", "Prompt Fixer: open panel", "Prompt Fixer: show / hide
panel" with Russian/English/Chinese keywords. Desktop `Store` settings: `enabled`, `mode`, `maxIssues`, `aiResolve`,
`customWords`, `customFixes`, `showBar` (and mirrors `autoFixOnSend`, `fixAmbiguous`, `allowSendWithErrors`; the server
is the source of truth for sending).

**Ambiguous modes:** **Ask** (default) — Fix all applies only confident fixes, then opens the first ambiguous finding
with choices; punctuation and glued/split words are applied only on explicit choice. **Auto** — Fix all applies
everything; for ambiguous words with several candidates the best one is chosen by the composer model via
`experimental.generate.text` (strict JSON; same model-fallback chain; local best fallback on error).

**Languages (0.7.0–0.9.0):** the plugin interface follows the OpenCode Desktop locale: `en` (fallback
`locales/en.json`), `ru` (`locales/ru.json`) and Simplified Chinese `zh` (`locales/zh.json`), with equal key sets.
The English interface was independently reviewed twice and the Chinese interface four times by separate subagents
under a development administrator/lead; publisher descriptions are in English. 0.8.0 adds localized rule names
`rule.enSpelling`, `rule.zhTypo`, `rule.zhPunctuation`, `rule.zhSpacing`; 0.9.0 adds `ai.usedModel`, `ai.vpnHint` and
updates `ai.modelNote` in all three locales (232 keys each).

### Privacy and limitations

- **Prompt text is never logged or written to disk.** Analysis is in memory. Window edit history lives in GUI memory
  (≤ 30 steps); hook send history lives in server memory (≤ 20 entries per project instance, cleared on restart).
  Project files are written only on explicit user actions: `.opencode/prompt-fixer-config.json` (boolean flags and
  dictionary names/paths — no prompt text), `.opencode/prompt-fixer-dictionaries/<name>/` and
  `.opencode/prompt-fixer-checkers/<name>.mjs` (files you chose).
- **Model calls:** AI assistant (`ai`), AI quick fix and Auto mode (`resolve`) send the prompt text (up to 20,000 chars
  for `ai` / 4,000 for `resolve`), your request/preset (up to 4,000 chars for `ai`) and candidates to OpenCode
  `experimental.generate.text`. The call starts with the model selected in the composer and, on failure, may try other
  connected models in the fallback order above — the prompt text is sent to whichever model answers (each model is
  cloud-hosted or local under its provider's rules). Only model labels, error kinds and attempt counts are logged;
  prompt text is never logged. All network goes only through OpenCode's standard API; plugin code has no network,
  processes or `eval` (checked by a static test).
- **Dictionaries:** auto-discovered project folders `.opencode/prompt-fixer-dictionaries/*` are read as data (no JS
  execution); npm modules, JS checkers and explicit path modules are code like any project dependency — connect only
  trusted ones (check licenses yourself).
- **Check level:** the Russian dictionary covers morphology and modern vocabulary, close to Windows, but Russian
  gender/case agreement, style, participial/adverbial phrases and complex clauses are not checked. English spelling is
  checked with `dictionary-en` + `data/en-tech.txt` (not grammar); Chinese is covered by a curated list of 112 common
  typos (`data/zh-typos.txt`) plus jieba segmentation for repeated words, space-split words and spacing/punctuation
  heuristics — it is not full Chinese grammar. Punctuation and spaced/glued-word heuristics may be wrong (they are
  `ambiguous`, not applied without the user in Ask mode; on send they are fixed only when the user enabled
  `autoFixOnSend: true` and `fixAmbiguous: true`). Phrase `phrase_spacing` is confident only for dictionary-validated
  segments of suspicious runs; it does not apply to normal phrases. Code, identifiers, CLI flags, calls, dotted names,
  URLs and e-mail are protected.
- **Send blocking (off by default):** defaults are `allowSendWithErrors: true` and `autoFixOnSend: false`, so the hook
  neither changes nor blocks anything. If the user enables `autoFixOnSend: true` and turns off `allowSendWithErrors`
  (`false`), remaining findings make OpenCode refuse the prompt to the model: CLI `UnexpectedStatus: 500`, exit code 1;
  Desktop `Checking delivery · server error` (OpenCode has no typed refusal yet). Prompts with attachments/mentions/
  skills are not checked or blocked. Details: `docs/VERIFICATION.md`.
- **Resources:** the first analysis after server start waits for the base dictionary (usually ~1–2 s, ~110 MB RSS; with
  `ru-extended` ~4 s and ~350–410 MB), then the dictionary stays in memory; cached base is reused after module changes.
  Max 20,000 chars per analysis; `maxIssues` default 40 (5–120 in Desktop settings), up to 60 in RPC by default.
- **Windows Spell Checking API** (COM/WinRT) is not connected directly: it needs a native bridge or a separate process,
  which contradicts the no-process/no-network policy. The level is raised by the strict base dictionary, 274 modern
  forms, frequencies, fused/spaced phrase rules and connectable dictionary modules (including `ru-extended` and any
  Hunspell/word lists via the panel).

### API (RPC `u-prompt-fixer`, version 3)

`POST /api/rpc/u-prompt-fixer/<method>` (used by the GUI and available through the local OpenCode server):

- `status` → `{ ok, version, rpcVersion: 3, dictionaryLoaded, dictionary, autoFixOnSend, fixAmbiguous,
  allowSendWithErrors, customFixes, historyCount, hasProject }`; `dictionary` contains `dictionary`, `license`,
  `ruWords`, `ruLemmas`, `freqWords`, `enWords`, `ruForms`, `enDictWords`, `enTechWords`, `zhWords`, `zhTypos`,
  `enDictionary`, `zhDictionary`, `modules: [{ id, kind, words, loaded, source, license?, removable }]`,
  `moduleErrors`, `disabled`, `checkers`;
- `analyze({ text, maxIssues?, extraWords?, customFixes? })` → `{ ok, issues, counts, total, truncated, chars }`
  (uses loaded checker modules);
- `resolve({ text, items: [{ id, original, candidates }], model? })` → `{ ok, choices: { id: index }, resolved,
  usedModel?, fallback? }` or `{ ok: false, choices: {}, error, vpnHint?, attempted }`;
- `history({ limit? })` → `{ ok, entries, max: 20 }`;
- `settings({ autoFixOnSend?, fixAmbiguous?, allowSendWithErrors? })` → saves passed flags to the project and returns
  `{ ok, autoFixOnSend, fixAmbiguous, allowSendWithErrors, persisted }`; without fields reads current values;
- `dictionaries({ action: "list" | "reload" | "addPaths" | "addSpec" | "disable" | "enable" | "removeSpec", paths?,
  spec?, id?, name? })` → `{ ok, added?, dictionary, config?, error? }`;
- `ai({ text, request, model? })` → `{ ok: true, text, usedModel, fallback, attempted }` or
  `{ ok: false, error, attempted, vpnHint? }` (the composer model is tried first; fallback order is described above).

Issue format: `{ id, kind, rule, start, end, original, replacement, candidates: [{ value, score? }], ambiguous, note }`.
`kind` ∈ `typo | layout | split | join | repeat | space | punct | brand | grammar | custom | external | en_spelling |
zh_typo | zh_punctuation | zh_spacing`.
`rule` ∈ `spelling | en_spelling | zh_typo | zh_punctuation | zh_spacing | word_split | word_join | phrase_spacing |
en_layout | ru_layout | mixed_layout | brand_translit | tsya_infinitive | tsya_third_person | custom_fix | fused_phrase |
space_before_punct | space_after_punct | sentence_period | comma_before_conjunction | comma_before_but | intro_word |
repeated_word | external_check | <third-party rule>`.

### Verification

- `npm test` — **68/68 PASS**: 36 tests in `test/core.test.mjs` (real bundled dictionaries: Russian typos, modern IT
  vocabulary, strict `dictionary-ru@3` base and `лась`/`сино`, fused phrases and number context, spaced-phrase
  correction and its boundaries, brands, `-тся/-ться`, particles, broken words without false part suggestions, spaced
  phrase `ка к-то та кможн обыло → как-то так можно было`, dictionary modules, checker module and crash isolation,
  installing dictionaries with Windows-1251/KOI8-R, disable/enable, project config, `fixPromptForSend` with flags,
  applying edits; English tests: `en_spelling` `teh → the`, `recieve → receive`, candidates, repeated English
  words, code/identifier/CLI-flag/dotted/URL/e-mail protection; Chinese tests: `zh_typo`, `zh_punctuation`,
  `zh_spacing`, `repeated_word`, `word_join`, code protection), 24 tests in `test/gui.test.mjs` (mock GUI host:
  composer slot, panel, per-item review, Fix all, Ask/Auto with `resolve`, custom variant and Enter, multi-step
  undo/redo, hook history, `N of M` counter, stale edit, send switches, Dictionary tab with files/folder/module/disable
  and RU/EN/ZH counters, AI tab with request/answer/replace/undo/error, answered-model line and VPN hint in RU/EN,
  draft new-chat inline panel, icon-only undo/redo/AI quick-fix buttons and one-press AI apply, EN/ZH/RU locales with
  equal keys and new rule names, manifest, RPC v3, static guard against network/processes/eval) and 8 tests in
  `test/fallback.test.mjs` (error classification for real OpenCode/Google/OpenAI/CommandCode messages, free/paid/model
  suitability and dedupe, candidate order — composer model → paid OpenCode → best free → Command Code → other connected
  → VPN-prone, the screenshot scenario OpenCode free limit → OpenCode Go limit → free → Command Code, provider-wide
  skip, per-provider and total attempt caps, timeouts, empty answers and VPN hint).
- Live OpenCode checks 0.4.0–0.6.2 and 0.9.0 isolated-server fallback checks (`ai`, `resolve`, current model first,
  free Command Code fallback) are recorded in `docs/VERIFICATION.md`; 0.7.0–0.8.0 automated tests and mock-host
  checks are in this release. The 0.9.0 live Desktop visual check is recorded in `docs/VERIFICATION.md`.
- `docs/DICTIONARIES.md` — module formats, GUI/manual connection, limitations, built-in English and Chinese
  dictionaries. `docs/VERIFICATION.md` — full verification journal. `docs/COMMUNITY_DICTIONARY.md` — plan for a shared
  community fixes dictionary (not implemented yet). `docs/LOCALIZATION.md` — language coverage and review passes.
  `docs/SUBAGENTS.md` — roles and rules of project subagents.

### Subagents and acceptance

- Project subagents live in `.opencode/agents/`: `project-manager` (administrator/lead), `code-developer` (code,
  tests, data, docs only — no commits/push), `code-verifier` (read-only checks and tests, PASS/FAIL with evidence),
  `acceptance-reviewer` (independent acceptance).
- Reports are short and factual; acceptance is strict 0–10: accept only **>= 8.5/10**, **8.4/10 and below → REWORK**.
  Roles and rules: `docs/SUBAGENTS.md`.

### License and data

Code — MIT (`LICENSE`). Russian base dictionary — `dictionary-ru` (LibreOffice/wooorm, BSD-3-Clause). English
dictionary — `dictionary-en@4.0.0` (Hunspell, **MIT AND BSD**); install scripts copy `dictionary-en` with the other
runtime dependencies. Bundled `data/ru-dict/` — `ru-spelling-dictionary` v1.0.9 (`Goudron/ru-spelling-dictionary`),
license **MPL-2.0** (`data/ru-dict/LICENSE`), data also derived from OpenCorpora (**CC BY-SA 3.0**); source KOI8-R
files converted to UTF-8 without changing the word list; now it is the optional `ru-extended` module, not the default.
Chinese word list `data/zh-dict.txt` (349,040 entries) — derived from [fxsjy/jieba](https://github.com/fxsjy/jieba)
(**MIT**, see `data/zh-dict.LICENSE`); curated `data/zh-typos.txt` (112 entries) and `data/en-tech.txt` are
project-maintained under **MIT**. Frequency lists `data/ru-freq.txt` (30,000 Russian forms) and `data/en-common.txt`
(5,000 English words) are derived from [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (**CC BY-SA
4.0**), see `data/README.md` and `CREDITS.md`. `nspell` (MIT); third-party dictionary modules keep their own licenses.
Ideas for fused phrases/context — from public reviews of [Orthos](https://github.com/xa9e/orthos) (AGPL, no code copied)
and LanguageTool; see `CREDITS.md` and `docs/DICTIONARIES.md`.

## OpenCode plugins by sunpole

| Plugin | What it does |
|---|---|
| [Model Health](https://github.com/sunpole/opencode-model-health) | Live model health, prices and availability in an OpenCode Desktop side panel |
| [Go Usage Pin](https://github.com/sunpole/opencode-go-usage-pin) | Pinned OpenCode Go limits (5h / weekly / monthly) with accurate alerts |
| [AB Lab](https://github.com/sunpole/opencode-ab-lab) | A/B test OpenCode optimization plugins on your real projects |
| [Prompt Fixer](https://github.com/sunpole/opencode-prompt-fixer) | Proofreads Russian, English and Chinese prompts — typos, keyboard layout, spacing, punctuation, AI quick fix — before sending |

**Contacts:** GitHub Issues in this repository · Telegram [@SunPole](https://t.me/SunPole) · Maintainer
[@sunpole](https://github.com/sunpole) · [Plugin standard](docs/PLUGIN_STANDARD.md)
