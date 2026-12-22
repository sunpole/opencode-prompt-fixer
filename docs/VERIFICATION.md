# Verification record — Prompt Fixer (0.1.0 → 0.3.0)

Date: 2026-12-22. Environment: Windows 11, Node.js v26.14.0, npm 11.21.3, OpenCode 2.6.6 (server and Desktop-bundled
CLI 2.6.7), OpenCode Desktop 2.6.6, model `opencode-go/deepseek-v4.1-flash`. Plugin version **0.3.0**
(`v0.3.0` tag; previous tags `v0.1.0`, `v0.1.1`, `v0.2.0`). Earlier 0.1.x/0.2.0 checks are kept below for history.

Statuses: PASS — checked with evidence; WARN — limitation/gap; UNKNOWN — not checked; FAIL — checked and broken.

## 0.3.0 — npm publication and active install

| Check | Status | Evidence |
|---|---|---|
| npm `opencode-prompt-fixer@0.3.0` | PASS | owner published 2026-12-22 16:39:32Z; registry `latest` = 0.3.0 (`versions: 0.0.0-stage, 0.1.1, 0.3.0`; 0.2.0 never published); 25 files, 995985 B packed / 1607599 B unpacked, shasum `e67a008a75ee22cb2c194abff2e6d8a992f96331`, integrity `sha512-0N6orMtj+g0uzZ+fsQPTMtaDHqvvAGrWqn3mqDnKrn04XETl5UR9zyRd3Mw+jHjP4+n8FjBPO83YtKb9JQ9Xdg==` |
| Active profile install from npm | PASS | CLI 2.6.7: `opencode plugin add opencode-prompt-fixer@0.3.0` → `opencode plugin list` shows `u-prompt-fixer 0.3.0 opencode-prompt-fixer@0.3.0`; `opencode plugin check` → `u-prompt-fixer 0.3.0 (current)`; global `opencode.jsonc` plugins now pin npm entries `opencode-model-health@1.3.3`, `opencode-go-usage-pin@1.0.4`, `opencode-ab-lab@0.3.5`, `opencode-prompt-fixer@0.3.0` (local project path removed) |
| Visual Desktop window | UNKNOWN | The npm-installed GUI part still needs an owner reload/visual check in the live Desktop 2.6.6 window |

## 0.3.0 — automated tests

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **44/44**: 27 engine tests (`test/core.test.mjs`) + 17 GUI/mock-host/manifest/RPC/static-guard tests (`test/gui.test.mjs`) |
| `npm run version:check` | PASS | `package.json` 0.3.0 = `src/core.mjs` `VERSION` = `gui/plugin.toml` = `CHANGELOG.md` |
| `npm pack --dry-run` / published tarball | PASS | 25 files, 995985 B packed / 1607599 B unpacked; published `dist.shasum` `e67a008a75ee22cb2c194abff2e6d8a992f96331` (matches the pre-publish pack) |
| Static guard / locales | PASS | no network/process/eval patterns in `src/*` and `gui/init.js`; 136 keys in both `ru.json` and `en.json`, equal sets; all literal and dynamic keys exist |
| `node --check` | PASS | `src/index.ts`, `src/core.mjs`, `src/dictionary.mjs`, `src/rpc-contract.mjs`, `gui/init.js` parse |

### 0.3.0 engine checks

- **Hyphenated particles:** `чтото → что-то`, `ктото → кто-то`, `както → как-то`, `гдето → где-то`, `когдато → когда-то`, `коечто → кое-что` (confident, top candidate, also `что то` as secondary); `что-то` and `что то` produce no findings.
- **Dictionary modules:** base run flags `прогрмма → программа`; `loadDictionary({ modules: ["./test/fixtures/dict-module/wordlist.mjs"], projectDir })` yields `meta.modules` with kind `words` (fixture exports `{ words: ["прогрмма"] }`) and `analyze("прогрмма")` has no issues while `превет → привет` still works; auto-discovered `test/fixtures/project-with-dict/.opencode/prompt-fixer-dictionaries/extra/words.json` is loaded without options and suppresses `прогрмма`; a missing module path lands in `meta.moduleErrors` and the base dictionary keeps working. Hunspell directory module verified manually: `loadDictionary({ modules: ["./node_modules/dictionary-ru"], projectDir })` → `kind: "hunspell", loaded: true`.
- **Live OpenCode 2.6.6 (server reloaded to 0.3.0):** `status` → `version 0.3.0, rpcVersion 2`, `dictionary.modules = [{id:"dictionary-ru@3",kind:"hunspell",words:30000,...}]`; `analyze("чтото и ктото и коечто")` → `что-то`, `кто-то`, `кое-что`.
- **Live auto-discovered module in project `F:\SYSTEM_DATA_WIN11\Temp\opencode\pf-live-030`** (with `.opencode/prompt-fixer-dictionaries/extra/words.txt` = `прогрмма`, `моёслово`): `status` returns the extra module (`kind: "words", words: 2, source: "project-folder"`); `analyze("прогрмма и превет")` reports only `превет → привет`; `opencode run "прогрмма и моёслово. Повтори моё сообщение дословно."` delivered both words unchanged (module honoured by hook).

### 0.3.0 GUI mock-host checks (`test/gui.test.mjs`)

- Panel spec is not forced as `first`/`fallback`; command `toggle-panel` calls `Layout.TogglePanel("prompt-fixer")`; header button `pfp:close-panel` («Скрыть панель») calls `Layout.ClosePanel("prompt-fixer")`.
- Loaded dictionaries are shown on the Check tab («Подключённые словари: dictionary-ru@3 (hunspell, 30000)»), and the Dictionary tab mentions `.opencode/prompt-fixer-dictionaries`.
- Settings switch `pfp:set-showbar` toggles `settings.showBar`: when off the composer slot renders `null` while the panel still renders; when back on the bar returns with its findings.
- `чтото` → header shows 1 finding, card shows `чтото → что-то`; the custom variant field is prefilled with `что-то`; programmatic typing via `editor.SetText("что-то своё")` is not reset by the slot (no re-render on keystroke), button `pf:custom-apply` is not disabled beforehand, press applies `что-то своё` to the composer and re-analysis finds no errors; `onSubmit({ text: "кто-либо" })` on a second `ктото` card applies the typed value.

## 0.2.0 — automated tests

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **40/40**: 25 engine tests (`test/core.test.mjs`) + 15 GUI/mock-host/manifest/RPC/static-guard tests (`test/gui.test.mjs`) |
| `npm run version:check` | PASS | `package.json` 0.2.0 = `src/core.mjs` `VERSION` = `gui/plugin.toml` = `CHANGELOG.md` |
| `npm pack --dry-run` | PASS | 22 files, 281 278 B packed / 867 973 B unpacked, shasum `464b637dde2b6c006de491d8d7541d5729273e56` |
| Static guard | PASS | no `fetch(`, `XMLHttpRequest`, `WebSocket`, `child_process`, `eval(`, `new Function(`, `http(s)://` in `src/*` and `gui/init.js` |
| Locales | PASS | all 100 literal `I18n.T` keys and dynamic `kind.*`/`rule.*`/`hint.*` keys exist in both `ru.json` and `en.json`; key sets equal (129 each) |
| `node --check` | PASS | `src/index.ts`, `gui/init.js`, `src/core.mjs` parse without syntax errors |

### New engine checks (0.2.0 tests)

- **Brand transliterations:** `виндовс → Windows`, `опенкод → OpenCode`, `нпм → npm`, forms `в опенкоде` / `на виндовсе` → `OpenCode` / `Windows`; `brand_translit`, kind `brand`, confident (`ambiguous: false`). `опенкод` removed from `DEFAULT_WORDS`; protected regions (`` `виндовс` ``, URL `https://опенкод.ру`) not touched; `extraWords: ["опенкод"]` suppresses the finding.
- **Better candidates:** for `видет` candidates include `видит`, `ведет`, `ведёт`, `видеть` (also `видел`, `идет`, `видео`, `видят`; ≤ 8 candidates); with preceding `он` the top group contains `видит` (`ведет, видит, видел, ведёт, идет, …`).
- **`-тся/-ться`:** `должна появится → должна появиться` (`tsya_infinitive`, kind `grammar`, confident); `он учиться → он учится` (`tsya_third_person`); `он появится` and `нужно появиться` are not flagged.
- **Custom fixes:** `customFixes: [{ from: "виндовс", to: "Windows 11" }]` → one issue `custom_fix` (`kind: custom`) → `Windows 11`, code span untouched; invalid entries (`from` with spaces, empty `to`, `null`) ignored.
- Existing suites still pass: typos, layout, split/join, repeats, spaces, punctuation, protected regions, limits, applying edits.

### GUI mock-host checks (0.2.0, `test/gui.test.mjs`)

- Always-visible composer bar when the check is enabled (even with an empty composer: «Проверка текста включена» + «Панель» button); `toggle` command still hides it when disabled (`render() === null`).
- Panel registered via `ctx.AddPanel` (`id: prompt-fixer`, `width: 470`, mobile drawer) with tabs labels `Проверка / История / Словарь / Настройки`; bar button and `open-panel` command call `Layout.OpenPanel("prompt-fixer", …)`.
- Error card: up to 8 candidate buttons, brand/grammar/custom explanations, «Свой вариант» field (prefilled with the replacement), «Применить свой», «Запомнить».
- Custom flow: `превет` → field typed `Привет, друг!` → «Применить свой» → composer `Привет, друг!`; `виндовс` → field `Винда` → «Запомнить» → `settings.customFixes = [{ from: "виндовс", to: "Винда" }]` → next `analyze` request carries `customFixes` → result `custom_fix` → «Применить» → composer `Винда`; removal via panel Dictionary tab `pfp:rm-fix:0`.
- Multi-step undo/redo: two edits in history (`превет настроика → привет настроика → привет настройка`), undo twice returns the original, redo twice returns the fixed text; undo button remains available on a clean composer; undo is unavailable after manual composer edits.
- Panel Check tab: stats (chars/words), counts by kind (`название: 2`), findings with `original → replacement`, candidates, server version `v0.2.0-test` and dictionary numbers after refresh.
- Panel History tab: local edits list (time, changes, before → after snippet), «Вернуть это состояние» restores the earliest snapshot; `pfp:undo` / `pfp:redo` work from the panel.
- Hook history: fake `history` RPC entry `h1` (`превет ,как дела? → привет, как дела?`) shown in History with «Вернуть исходный текст» → composer gets `превет ,как дела?` and re-analysis finds 2 issues; new `h2` after a send shows notice «При отправке исправлено: 2» and the list updates to 2 entries.
- Panel Settings tab: switches for enabled and AI resolve, segmented Ask/Auto, server options info; disabling via panel hides the composer bar, enabling brings it back.
- Panel Dictionary tab: add word `моёслово` via `wordEditor` (`pfp:word-field`, «Добавить») → `settings.customWords` contains it; remove via `pfp:rm-word:0`.
- Brands/grammar flow: `он видет виндовс должна появится` → 3 findings; review navigates to brand explanation «Похоже на название» and grammar explanation «Орфография: -тся / -ться»; «Исправить всё» (Ask) → `он видет Windows должна появиться`, candidates for `видет` include `видит` and `ведёт`, choosing `видит` → `он видит Windows должна появиться` → clean.
- EN locale: status «Text check is on», header «Found: 1»; manifest/RPC contract v2 (`RPC_VERSION = 2`, methods `status, analyze, resolve, history`, `analyze.customFixes.maxItems = 100`, `history.limit.maximum = 20`).

## 0.2.0 — live OpenCode 2.6.6 checks

| Check | Status | Evidence |
|---|---|---|
| Server plugin reload | PASS | `POST /api/rpc/u-prompt-fixer/status` → `{ ok: true, version: "0.2.0", rpcVersion: 2, dictionaryLoaded: true, dictionary: { ruWords: 30000, enWords: 5000, dictionary: "dictionary-ru@3" }, autoFixOnSend: true, fixAmbiguous: false, customFixes: 0, historyCount: 0 }` |
| RPC `analyze` (brand/grammar/candidates) | PASS | text «виндовс или опенкод … он видет и должна появится, нпм тоже» → total 5: `виндовс → Windows` (brand), `опенкод → OpenCode` (brand), `видет` (spelling, ambiguous, candidates `ведет, видит, видел, ведёт, идет, видят, идёт, видео`), `появится → появиться` (`tsya_infinitive`), `нпм → npm` (brand) |
| RPC `analyze` with `customFixes` | PASS | `{ text: "виндовс", customFixes: [{ from: "виндовс", to: "Винда" }] }` → `[["custom_fix","виндовс","Винда"]]` |
| RPC `history` + prompt hook with project file | PASS | project `F:\SYSTEM_DATA_WIN11\Temp\opencode\pf-live-020` with `.opencode/prompt-fixer-words.txt` (`моёслово`, `виндовс => Винда`); `opencode run` on «превет ,как дела? виндовс и опенкод и моёслово и нпм. Повтори моё сообщение дословно.» → model answer starts «привет, как дела? Винда и OpenCode и моёслово и npm. …»; `history` for that directory returns entry `h1`, `applied: 5`, changes: `нпм→npm` (brand), `опенкод→OpenCode` (brand), `виндовс→Винда` (custom_fix), ` , → , ` (space), `превет→привет` (typo) |
| Real Desktop window (panel/GUI) | UNKNOWN | Not visually checked in this pass; the user must reload/restart the Desktop window and confirm the new panel and inputs visually. Mock-host checks cover the contract behaviour |

## 0.2.0 — installation checks

| Check | Status | Evidence |
|---|---|---|
| npm `opencode-prompt-fixer@0.1.1` | PASS | owner published 2026-12-22 15:21Z; isolated profile `F:\SYSTEM_DATA_WIN11\Temp\opencode\pf-iso-npm` (CLI 2.6.7, port 28996): `opencode plugin add opencode-prompt-fixer@0.1.1` → installed; `plugin list` → `u-prompt-fixer  0.1.1  opencode-prompt-fixer@0.1.1`; `plugin check` → `u-prompt-fixer 0.1.1 (current)`; isolated service stopped |
| npm `opencode-prompt-fixer@0.2.0` | NOT PUBLISHED | Superseded by `0.3.0` (0.2.0 was never published to npm; registry versions are `0.0.0-stage, 0.1.1, 0.3.0`) |
| GitHub install (0.1.x) | PASS | isolated profile CLI 2.6.7 `pf-iso-gh`, port 28995: `opencode plugin add github:sunpole/opencode-prompt-fixer`; `plugin list` → `u-prompt-fixer bea2e8e github:sunpole/opencode-prompt-fixer`; `opencode run` delivered the corrected prompt; dependencies `nspell`, `dictionary-ru`, `is-buffer` installed by the package manager |
| `scripts/install.ps1` | PASS | isolated `XDG_CONFIG_HOME`: copies `src`, `gui`, `data` and runtime dependencies; dictionary loads from the installed copy |
| `scripts/install.sh` | UNKNOWN | Not run on macOS/Linux in this environment |

## 0.2.0 — known limitations (WARN)

- Russian only; no gender/case agreement, style, participles or complex clauses. Punctuation, split/join and repeated
  emphasis words remain `ambiguous` and are not applied by the hook unless `fixAmbiguous: true`.
- Brand transliterations and `-тся/-ться` are confident findings: the hook rewrites them on send when `autoFixOnSend`
  is enabled (e.g. `виндовс → Windows`, `опенкод → OpenCode`); a word can be whitelisted via custom words or the project
  file if the Russian spelling is intentional.
- The hook send history lives only in the server process memory of the project's plugin instance (≤ 20 entries,
  cleared on restart; not written to disk/logs) and is available only via the authenticated local RPC `history`.
- Auto-mode `resolve` sends up to 4 000 chars + candidates via `experimental.generate.text` only on an explicit user
  action; Ask mode makes no LLM calls.
- First analysis waits for the dictionary (~3 s, ~270 MB RSS).
- Visual behaviour in a real Desktop window (panel layout, field input, tabs) is not yet checked; see Open checks in
  PUBLISHING.md.

---

# History — 0.1.x verification

0.1.1 (2026-12-22): `npm test` 30/30 (21 engine + 9 GUI) — truncated list honesty fix `Найдено ошибок: N из M`,
`… и ещё K` (uDesign `AUDIT-0009` / `CASE-0013`, uSecurity `AUDIT-0012`). Live RPC 2.6.6: `status` 0.1.1, `analyze`
with `maxIssues: 2` → `issues: 2, total: 5`, `resolve` picked «сделать» for «зделать» in 2.1 s; hook in `opencode run`
fixed «превет ,как дела?» → «привет, как дела?». Isolated profiles: GitHub install `github:sunpole/opencode-prompt-fixer`
(0.1.0 build `bea2e8e`) loaded and hook fixed prompt; npm install `0.1.1` verified after the owner's publish. Earlier
0.1.0 checks: 29/29 tests, live RPC `status`/`analyze`/`resolve` 200, hook fixed prompt, `scripts/install.ps1`
isolated `XDG_CONFIG_HOME` PASS. Visual Desktop check — UNKNOWN (never performed in these passes).

