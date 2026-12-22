# Changelog

All notable changes to `opencode-prompt-fixer` are recorded here.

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
