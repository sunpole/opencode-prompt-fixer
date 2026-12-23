# Changelog

All notable changes to `opencode-prompt-fixer` are recorded here.

## 0.4.0 - 2026-12-23

- **Russian proofreading raised to a Windows-like level.** The base dictionary is now the bundled modern Russian Hunspell dictionary `ru-spelling-dictionary@1.0.9` (575,484 entries, MPL-2.0 / CC-BY-SA-3.0, KOI8-R converted to UTF-8) instead of the 146k-entry `dictionary-ru` (kept only as a fallback). Modern IT/AI vocabulary (`нейросеть`, `токенизация`, `эмбеддинг`, `валидация`, `рефакторинг`, `бэкенд`, `фронтенд`, `фреймворк`, `колбэк`, `вебхук`, `пулреквест`, …) is recognized; built-in Russian tech words also get a frequency boost so `нейросет → нейросети/нейросеть`; hyphen-particle candidates not present in the frequency list are penalized (`настроика → настройка`, not `настрои-ка`); a split word (`исправл ение`) produces one `word_join` finding instead of noisy per-part suggestions. New loader auto-converts KOI8-R / Windows-1251 Hunspell dictionaries and Windows-1251 text/JSON word lists to UTF-8.
- **Auto-fix on send + fail-closed sending + switches.** New `fixPromptForSend` runs up to two passes of analyze → apply (`autoFixOnSend` and `fixAmbiguous` now default to `true`). If findings remain after auto-fix, the server `prompt` hook throws and OpenCode does not admit the prompt to the model while `allowSendWithErrors` (default `false`, new project setting) is off. Settings are persisted per project in `<project>/.opencode/prompt-fixer-config.json` and exposed as switches in the panel Settings tab (auto-fix on send, fix ambiguous on send, allow sending with unfixed errors) through RPC `settings`.
- **Dictionaries and third-party checks in the panel.** The Dictionary tab now manages dictionaries/checks: add local files (`.aff`+`.dic`, `.txt`, `.json`, `.mjs/.js/.cjs` checker), a folder with dictionary data, or an npm/`github:`/path spec; data is copied to `.opencode/prompt-fixer-dictionaries/<name>/` or `.opencode/prompt-fixer-checkers/<name>.mjs` and registered in the project config; modules can be disabled/enabled or removed from the list without editing `opencode.jsonc`. New `check(text)` checker modules return issues that appear in the report (`kind: external`, `rule.external_check` or their own rule); broken checkers are isolated. RPC `dictionaries` (`list`, `reload`, `addPaths`, `addSpec`, `disable`, `enable`, `removeSpec`).
- **AI prompt assistant.** New panel tab «ИИ» (and an «ИИ» button in the composer bar): the user writes a request (or uses quick presets like fix/improve, make clearer, shorten, add requirements, what is wrong), the plugin sends the current composer prompt + request to the composer's model through OpenCode `experimental.generate.text` (RPC `ai`), shows the answer and can replace the prompt with one click (undoable).
- **RPC v3:** methods `status`, `analyze`, `resolve`, `history`, `settings`, `dictionaries`, `ai`; `status` reports send settings, dictionary modules/checkers/disabled and `hasProject`; `resolve` and `ai` accept the composer model.
- **Tests:** 52/52 PASS (32 engine + 20 GUI mock-host): modern dictionary and lexicon, `fixPromptForSend` passes/flags, checker module isolation, local dictionary install with Windows-1251/KOI8-R, project config and disable/enable, AI prompt flow, send switches, RPC v3 contract, static no-network/no-process/no-eval guard.
- **Bundled data:** `data/ru-dict/ru_RU.aff`, `ru_RU.dic`, `LICENSE` (MPL-2.0) and `README.md`; `data/ru-freq.txt` / `data/en-common.txt` remain CC BY-SA 4.0 (FrequencyWords).

## 0.3.0 - 2026-12-22

- **Fixed «Свой вариант» input.** Typing into the custom variant field no longer triggers a slot re-render on every keystroke (the field keeps focus and text); `ui.field` now also submits on Enter; «Применить свой»/«Запомнить» validate the value on press instead of relying on a re-rendered disabled state.
- **Hide the UI when not needed.** The `Prompt Fixer` side panel is no longer forced as `first`/`fallback`; its header has a «Скрыть панель» button (`Layout.ClosePanel`), a new command `Prompt Fixer: показать / скрыть панель` toggles it, and a new setting `showBar` («Показывать полосу над полем ввода», default `true`) hides the composer bar completely while the panel/hook keep working. Command `toggle` still turns the check off.
- **Hyphenated particles.** Glued words are resolved to hyphenated particles: `чтото → что-то`, `ктото → кто-то`, `както → как-то`, `гдето → где-то`, `когдато → когда-то`, `коечто → кое-что` (confident, top candidate); `что-то` and `что то` produce no findings.
- **Dictionary modules.** New loader in `src/dictionary.mjs`:
  - `options.dictionaries` in `opencode.jsonc` (≤ 10 entries): npm package / GitHub-installed package (`npm install github:owner/repo` in the project, then the package name in `dictionaries`), `github:owner/repo` (looks in `.opencode/prompt-fixer-dictionaries/<repo>`), or a project-relative path `./...`;
  - auto-discovery of data-only folders in `<project>/.opencode/prompt-fixer-dictionaries/<name>/`: a `.aff`+`.dic` Hunspell pair, `words.txt` or `words.json` (no JS execution for auto-discovered folders);
  - module formats: `{ aff, dic }` (Hunspell), `{ words }` / default array of words, or `{ correct, suggest }` spell object; word-list modules are merged into the spelling dictionary, Hunspell modules add a second checker; suggestions aggregate from all loaded dictionaries;
  - `status`/panel show loaded modules (`dictionary.modules`) and `moduleErrors`; failures do not break the base dictionary.
- Docs: `docs/DICTIONARIES.md` (module formats, GitHub install, auto-folder), README/SECURITY/PUBLISHING/VERIFICATION updated.
- **Published:** npm `opencode-prompt-fixer@0.3.0` published 2026-12-22 16:39Z (25 files, 995985 B packed / 1607599 B unpacked, shasum `e67a008a75ee22cb2c194abff2e6d8a992f96331`; `latest` = `0.3.0`; 0.2.0 was never published).
- **Tests:** 44/44 PASS (27 engine + 17 GUI: hyphen particles, word-list module by path, auto-discovered project folder, missing module error, «чтото → что-то» in GUI, custom input without reset, Enter submit, panel close/toggle, `showBar`, loaded dictionaries in panel).

## 0.2.0 — 2026-12-22

- **More Russian errors found.** Brand transliterations are no longer silently ignored: `опенкод` (removed from the built-in default words) → `OpenCode`, `виндовс` → `Windows`, `нпм` → `npm` and other common names (`GitHub`, `GitLab`, `Linux`, `macOS`, `MacBook`, `iPhone`, `iPad`, `Android`, `YouTube`, `Google`, `Telegram`, `WhatsApp`, `Photoshop`, `Figma`, `Notion`, `Discord`, `DeepSeek`, `OpenAI`) are flagged with the canonical spelling (`rule: brand_translit`, `kind: brand`); a word can still be whitelisted via custom words or the project file. New `-тся / -ться` rule: `должна появится → должна появиться`, `он учиться → он учится` (`tsya_infinitive`, `tsya_third_person`, `kind: grammar`).
- **Better variants.** Up to 8 candidates (was 4 in the card), `ё` variants (`ведет → ведёт`), a light length penalty and context boost: for `он видет` the card offers `видит`, `ведет`, `ведёт`, `видеть`; the word `видет` shows all of them (у `nspell.suggest` only `видит` was missing from the visible four).
- **Custom variant.** The error card has a «Свой вариант» field: type any replacement and press «Применить свой», or «Запомнить» to save `{from, to}` in the Desktop Store (`customFixes`, up to 100). Custom fixes are sent to RPC `analyze` and applied as `rule: custom_fix`; for a project the same can be written in `.opencode/prompt-fixer-words.txt` as `слово => замена` (read by the server prompt hook as well). Custom words can be added/removed in the panel's Dictionary tab.
- **Undo/redo and history.** Multi-step edit history in memory (up to 30 entries) with «Отменить» / «Повторить» buttons in the composer bar and panel; a snapshot can be restored from the History tab. The server hook records the last 20 auto-fixes on send **in memory only** (prompt before/after and changed items, never written to disk or logs) — the History tab shows them and can put the original text back into the composer (RPC `history`).
- **Persistent GUI.** New side panel `Prompt Fixer` (`ctx.AddPanel`, width 470, contract 1.22, capability still only `server-rpc`) with tabs **Проверка / История / Словарь / Настройки**: text stats, breakdown by kind, all findings with rule explanations and candidates, server/dictionary status, edit history, hook history, custom fixes/words management and settings. Always reachable from the composer bar «Панель» button (the compact bar is now shown even when the composer is empty) and the command `Prompt Fixer: открыть панель`; command `toggle` still turns the check off.
- **RPC v2:** `status`, `analyze` (new optional `customFixes`), `resolve`, `history` (`limit` 1..20, returns in-memory hook fixes). No network calls, no child processes, no `eval` in the plugin; `gui/plugin.toml` still declares only `server-rpc`.
- **Tests:** 40/40 PASS (25 engine + 15 GUI mock-host/manifest/RPC/static guards; new tests for brands, `видет` variants, `-тся/-ться`, custom fixes, multi-step undo/redo, panel tabs, hook history restore, EN locale).

## 0.1.1 — 2026-12-22

- Fixed the honesty of the found-error counter (uDesign `AUDIT-0009` / `CASE-0013`, uSecurity `AUDIT-0012`): when the list is truncated by `maxIssues` (default 40), the composer panel now shows `Найдено ошибок: N из M` (`Found: N of M`) and the list footer says how many findings are hidden (`… и ещё K`). Previously it said `Найдено ошибок: 40` even if the text had more errors. Regression test `GUI: обрезанный список показывает общее число находок (n из total)`; tests 30/30.
- No API, data or dependency changes vs 0.1.0.

## 0.1.0 — 2026-12-22

First version.

- Server part `u-prompt-fixer` (OpenCode V2 plugin via `@opencode/plugin`): RPC methods `status`, `analyze`, `resolve` and an optional `session.hook("prompt")` that fixes confident errors (typos, keyboard layout, spacing) right before the prompt is admitted.
- Text engine `src/core.mjs` (no network, no dependencies):
  - Russian spelling via `nspell` + `dictionary-ru`, 1-edit candidate generation, keyboard-aware Damerau-Levenshtein distance and frequency reranking (`data/ru-freq.txt`);
  - wrong keyboard layout: `ghbdtn → привет`, `руддщ → hello`, mixed-script homoglyphs (`cлово → слово`);
  - glued/split words (`исправлениеошибок → исправление ошибок`, `исправл ение → исправление`), repeated words (`это это → это`);
  - spaces around punctuation (`привет ,как → привет, как`), missing space after a period (`ошибок.то → ошибок. То`);
  - comma before subordinating conjunctions and «но», introductory words (`например`, `пожалуйста`, `к сожалению`, `во-первых`, …) marked as ambiguous;
  - protected regions: code fences, inline code, URLs, markdown links, file paths, `@mentions`, slash commands, emails, file names, identifiers with digits/underscores;
  - built-in project vocabulary (`опенкод`, `промпт`, `плагин`, `токен`, `контекст`, …) plus user words and `.opencode/prompt-fixer-words.txt`.
- GUI part `prompt-fixer` for OpenCode Desktop (contract `1.22`, capability `server-rpc`):
  - slot `composer.before` directly above the prompt input: found-error count, mode switcher «Спрашивать / Авто», «Исправить всё», «Разобрать / Скрыть»;
  - editor card for one error at a time (previous/next, explanation, original → replacement, candidate buttons, «Применить», «Пропустить», «В словарь»);
  - list of all found errors (clickable rows, up to 30 visible + counter);
  - «Вернуть как было» undo for the last applied fix;
  - mode «Спрашивать»: confident fixes are applied by «Исправить всё», ambiguous spots are shown for the user to choose;
  - mode «Авто»: ambiguous multi-candidate spots are resolved by context through the configured model (`experimental.generate.text`, model from the composer) with local fallback;
  - settings persisted through the Desktop `Store` (`settings`: `enabled`, `mode`, `maxIssues`, `aiResolve`, `customWords`), command `Prompt Fixer: toggle text check`;
  - locales `ru` and `en`.
- Tests: `node --test` — 21 core tests (real Russian dictionary) + 8 GUI/mock-host/manifest/static-guard tests.
- Public release (2026-12-22): public GitHub repository `sunpole/opencode-prompt-fixer` (MIT, single root commit `bea2e8e`), annotated tag and GitHub Release `v0.1.0`, 12 topics, issue templates, PR template, `SECURITY.md` (private vulnerability reporting enabled), `CODE_OF_CONDUCT.md`, `PUBLISHING.md`, `docs/VERIFICATION.md`. GitHub install `opencode plugin add github:sunpole/opencode-prompt-fixer` verified in an isolated OpenCode 2.6.7 profile (`u-prompt-fixer bea2e8e`, prompt hook corrects the prompt). npm publication `opencode-prompt-fixer@0.1.0` is prepared (22 files, 262.8 kB) but not yet published: `npm publish --access public` requires the owner's one-time password confirmation (`EOTP`); after the owner publishes, `opencode plugin add opencode-prompt-fixer@0.1.0` becomes available.
- Data: `data/ru-freq.txt` (top 30 000 Russian word forms, CC BY-SA 4.0, FrequencyWords/OpenSubtitles) and `data/en-common.txt` (top 5 000 English word forms, same source).
