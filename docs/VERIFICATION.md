# Verification record — Prompt Fixer (0.1.0 → 0.9.0)

Date: 2026-12-26. Environment: Windows 11, Node.js v26.14.0, OpenCode CLI 2.6.7, OpenCode Desktop 2.6.7 (Windows x64).
Latest plugin version **0.9.0** — GitHub `main` feature `7b17051` (+ docs commit), tag/release `v0.9.0` (tag target
`7b17051`); npm `opencode-prompt-fixer@0.9.0` published as `latest` (2026-12-26 08:48:39Z; 41 files, 18,432,874 B
unpacked, shasum `7d3b094d74a03ec95e300cfd94483e07fc9e1312`, integrity
`sha512-/4ZLiTONlZ5Gfq/6nlf3+FaPPmWB3TbxlrJrmEHsDFBE3dUtoEYja0A7HlnV2WdzhAcyBE+d6X3+ZTqN6mfzOw==`); active profile
updated to 0.9.0. Previous 0.8.0, 0.7.0 (unpublished), 0.6.2, 0.6.1, 0.6.0, 0.5.0, 0.4.0.

Statuses: PASS — checked with evidence; WARN — limitation/gap; UNKNOWN — not checked; FAIL — checked and broken.

## 0.9.0 — AI model fallback across connected models, VPN hint for OpenAI/Google

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **68/68** (36 engine + 24 GUI + 8 fallback); `version:check` OK 0.9.0; `node --check` passed for `src/index.ts`, `src/core.mjs`, `src/dictionary.mjs`, `src/rpc-contract.mjs`, `src/model-fallback.mjs`, `gui/init.js` |
| Model fallback unit tests (`test/fallback.test.mjs`) | PASS | 8 tests: classification of real OpenCode/Google/OpenAI/CommandCode error messages (`limit`, `geo`, `plan`, `unavailable`, `timeout`, `network`, `empty`), free/paid detection (OpenAI empty `cost` is not free), suitability/dedupe/exclusions, candidate order (composer model → paid OpenCode → best free → Command Code → other connected → VPN-prone), screenshot scenario (`Free usage limit reached` → `OpenCode Go usage limit reached` → free → `commandcode/deepseek-v4.1-flash`), working current model first (no fallback), provider-wide skips, per-provider/per-class and total attempt caps, timeout → next model, empty answer → next model, VPN hint for Google/OpenAI |
| GUI fallback test (`test/gui.test.mjs`) | PASS | AI tab shows answered model (`Ответила модель: commandcode/deepseek-v4.1-flash`), model note text updated; error with `vpnHint: true` shows server message plus localized `ai.vpnHint` in panel and composer bar (RU and EN); locale test verifies 232 equal keys in ru/en/zh and new keys `ai.usedModel`, `ai.vpnHint`, `ai.modelNote` |
| Static guard | PASS | `src/model-fallback.mjs` added to the scanned files in `test/gui.test.mjs`; no network/processes/eval/`http(s)://` patterns in plugin code |
| Tarball | PASS | `npm pack --dry-run`: `opencode-prompt-fixer-0.9.0.tgz`, 41 files, 5.3 MB packed / 18.4 MB unpacked, includes `src/model-fallback.mjs`; shasum of dry-run tarball before final docs: `37d573502be52871deae039e0e97b435381f7b81` |
| Isolated server check — status/load (OpenCode 2.6.7, isolated `XDG_CONFIG_HOME=F:\SYSTEM_DATA_WIN11\Temp\opencode\pf-iso-090`, local plugin path, `opencode serve --port 28990`) | PASS | RPC `status` → `version: "0.9.0", rpcVersion: 3, dictionaryLoaded: true`; server log `[prompt-fixer] v0.9.0 loaded ...`; plugin entrypoint `file:///E:/!CODE_CLUB/2026/060_opencode-prompt-fixer/src/index.ts`; test server stopped after checks (port closed) |
| Isolated live — current model first | PASS | `RPC ai` with `model: {providerID:"commandcode", id:"deepseek/deepseek-v4.1-flash"}` → `{ok:true, text:"Привет, как дела?", usedModel:"commandcode/deepseek/deepseek-v4.1-flash", fallback:false, attempted:1}` in 1.8 s (no fallback call) |
| Isolated live — screenshot scenario | PASS | `RPC ai` with `model: {providerID:"opencode", id:"deepseek-v4.1-flash-free"}`: current free OpenCode → `Free usage limit reached` (provider-wide free skip), paid `opencode-go/deepseek-v4.1-flash` → `OpenCode Go usage limit reached` (provider-wide paid skip), free OpenCode models skipped, free Command Code model answered → `{ok:true, text:"Привет, как дела?", usedModel:"commandcode/stealth/glyph-cluster:free", fallback:true, attempted:5}` in 7.5 s; log `[prompt-fixer] ai fallback: answered by commandcode/stealth/glyph-cluster:free after 5 attempt(s)` |
| Isolated live — `resolve` fallback | PASS | `RPC resolve` with rate-limited `opencode/deepseek-v4.1-flash-free`, text `я думаю что зделать это`, item `зделать` → `{ok:true, choices:{"i1":0}, resolved:1, usedModel:"commandcode/stealth/glyph-cluster:free", fallback:true}` |
| Isolated live — privacy | PASS | Search of isolated server stdout/stderr logs for prompt/answer fragments (`превет`, `Привет, как дела`, `зделать`) → **0 matches**; only model labels and attempt counts appear in fallback logs |
| VPN hint | PASS (unit + mock GUI), UNKNOWN (live all-fail) | Classifier: Google `User location is not supported for the API use.` → `geo`, provider-wide skip, `vpnHint: true`; OpenAI `Generation credentials are unavailable`/network errors → `vpnHint: true`; GUI shows RU/EN hint when RPC returns `vpnHint: true`. The live all-fail path was not forced because the free Command Code model answered; live OpenCode Go limit and free limit messages were exercised |
| Live Google geo error observed (isolated profile API probe) | PASS | Direct `POST /api/experimental/generate/text` for `google/gemini-3.6-flash` returned `ProviderRequestError` 400 `User location is not supported for the API use.`; OpenAI returned `ServiceUnavailableError` 503 `Generation credentials are unavailable`; these exact messages are covered by the classifier test |
| Independent verifier (`code-verifier`) | PASS | Report: `npm test` 68/68 pass, 0 fail (36 core + 24 GUI + 8 fallback); `version:check` OK 0.9.0; `node --check` all 6 files EXIT=0; `git show --stat 7b17051` 18 files; `src/model-fallback.mjs` has no imports/require/fetch/child_process/eval/console, correct fallback order and limits, `vpnHint` for geo/OpenAI/Google; GUI uses `usedModel`/`ai.vpnHint`; locales 232/232/232 equal keys and placeholders; RPC contract untouched (RPC_VERSION 3, input schemas unchanged); no secrets/tokens/passwords in diff; no blockers |
| GitHub release `v0.9.0` | PASS | `main` pushed `9b99319..7b17051`; annotated tag `v0.9.0` pushed (`git ls-remote` tag object `27bc288d…`, target `7b17051`); GitHub Release created `https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.9.0` with 0.9.0 notes |
| npm publish `0.9.0` | PASS | `npm login --auth-type=web` completed by owner in browser (`npm whoami` = `sunpole`); non-interactive `npm publish` returned EOTP (2FA for direct publish); visible PowerShell `npm publish --access public` ran `prepublishOnly` 68/68 and web-auth was approved in browser (`PUT 202`, "Your package is being processed", CLI exit 0); registry processed ~4 min later: `latest` = `0.9.0`, 41 files, 18,432,874 B unpacked, shasum `7d3b094d74a03ec95e300cfd94483e07fc9e1312`, integrity `sha512-/4ZLiTONlZ5Gfq/6nlf3+FaPPmWB3TbxlrJrmEHsDFBE3dUtoEYja0A7HlnV2WdzhAcyBE+d6X3+ZTqN6mfzOw==`, time 2026-12-26T08:48:39Z, dependencies unchanged (`nspell`, `dictionary-en`, `dictionary-ru`, `@opencode/plugin`) |
| Active profile install | PASS | Backup `F:\SYSTEM_DATA_WIN11\Temp\opencode\opencode.jsonc.bak-20261226-before-090`; `opencode plugin add opencode-prompt-fixer@0.9.0` → "installed and added"; global `opencode.jsonc` entry `"opencode-prompt-fixer@0.9.0"`; `opencode plugin list` → `u-prompt-fixer 0.9.0 opencode-prompt-fixer@0.9.0`; `opencode plugin check` → `u-prompt-fixer 0.9.0 (current)`; active server log: `loading plugin id=opencode-prompt-fixer@0.9.0 entrypoint=file:///C:/Users/akits/.cache/opencode/npm/opencode-prompt-fixer@0.9.0/1798274977082/node_modules/opencode-prompt-fixer/src/index.ts`; cached npm files match local SHA-256: `gui/init.js` (`E2C2C591…`), `src/model-fallback.mjs` (`BBF2D427…`), `src/index.ts` (`BE0B6EA5…`), `package.json` (`69D144B7…`) |
| Active profile live RPC (0.9.0 in user's profile) | PASS | `status` → `version:"0.9.0", rpcVersion:3, dictionaryLoaded:true`; `ai` with rate-limited current `opencode/deepseek-v4.1-flash-free` → `{ok:true, text:"привет, как дела?", usedModel:"commandcode/flint-v1.1:free", fallback:true, attempted:3}` in 11.2 s; `ai` with current `commandcode/deepseek-v4.1-flash` → `{ok:true, text:"Привет, как дела?", usedModel:"commandcode/deepseek-v4.1-flash", fallback:false, attempted:1}` in 1.5 s; `resolve` with rate-limited free current and item `зделать` → `{ok:true, choices:{"i1":0}, resolved:1, usedModel:"commandcode/beam-contributor:free", fallback:true}` in 17.7 s |
| Live Desktop 0.9.0 visual check | UNKNOWN | Agent verified the 0.9.0 server/RPC in the active profile and GUI contract via mock host; the open Desktop window must be reloaded/approved by the user to confirm the visual panel state (`v0.9.0`, answered-model line, error VPN hint) |
| Independent acceptance (`acceptance-reviewer`) | PASS | **9.2/10 ACCEPT (>= 8.5)** — independently confirmed: fallback order (current → paid OpenCode → best free → Command Code → others → VPN-prone), `vpnHint` for OpenAI/Google, `ai`/`resolve` use the chain; `npm test` 68/68 PASS, `version:check` OK 0.9.0, `node --check` OK, locales 232/232/232; GitHub `main`=`origin/main`, feature `7b17051`, annotated tag `v0.9.0`→`7b17051`, release exists; npm `latest`=0.9.0 with matching 41 files/18,432,874 B/shasum/integrity, downloaded tarball matches registry and key files match repo, no secrets; active profile 0.9.0 current, live `status` 0.9.0, live `ai` fallback=true attempted=3 `commandcode/flint-v1.1:free`. Non-blocking gaps noted: published npm tarball README keeps the pre-publish "prepared for release" wording (main README updated after publication); AGENTS.md dependency list was outdated since 0.8.0 (updated locally to include `dictionary-en`); Desktop visual, live all-fail `vpnHint` and temp files disclosed honestly |

## 0.8.0 — English/Chinese dictionaries, code protection, subagent roles and strict acceptance

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **59/59** (36 engine + 23 GUI); `version:check` OK 0.8.0 |
| English dictionary & spellcheck | PASS | `loadDictionary()` loads `dictionary-en@4.0.0` (`spellEn`, 49,568 Hunspell entries) + `data/en-tech.txt` (332 words); core test `английский: словарь dictionary-en, опечатки, повторы, защита кода`: `This is teh best recieve function.` → `teh → the`, `recieve → receive`, `applyIssues` and `fixPromptForSend({autoFix:true})` give `This is the best receive function.`; `the the → the` confident; camelCase/snake_case/CLI flags/calls/dotted identifiers/URLs/emails/code fences/inline code/contractions untouched. |
| Chinese dictionary & checks | PASS | `data/zh-dict.txt` 349,040 words (jieba, MIT) + `data/zh-typos.txt` 112 curated typos; core test `китайский: словарь jieba, ...`: `因该 → 应该` (`zh_typo`, confident), `时侯 → 时候`, `你好,世界 → 你好，世界` (`zh_punctuation`, ambiguous), spaces around Han/full-width punctuation (`zh_spacing`, ambiguous), `我 们 → 我们` (`word_join`, ambiguous), `这个这个 → 这个` (`repeated_word`, ambiguous), backtick/code untouched; metadata `zhWords`/`zhTypos`/`zhDictionary` reported. |
| GUI/status | PASS (mock host) | `status.dictionary` mock includes EN/ZH counts; ZH UI shows localized rule `常见中文错别字` for `因该` and dictionary labels; locale keys 230 each, equal sets/placeholders; new rule keys `rule.enSpelling`, `rule.zhTypo`, `rule.zhPunctuation`, `rule.zhSpacing`. |
| Tarball / install script | PASS | `npm pack --dry-run`: 40 files, 5.3 MB packed / 18.4 MB unpacked (including `data/zh-dict.txt` 349k words, `data/zh-typos.txt`, `data/zh-dict.LICENSE`, `data/en-tech.txt`, `docs/SUBAGENTS.md`); `scripts/install.ps1 -` isolated `XDG_CONFIG_HOME=F:\SYSTEM_DATA_WIN11\Temp\opencode\pf-install-test-080` copies `src/gui/data` and `node_modules/{nspell,dictionary-ru,dictionary-en,is-buffer}`. |
| Subagent roles | PASS | `.opencode/agents/`: `project-manager`, `code-developer`, `code-verifier`, `acceptance-reviewer`; `docs/SUBAGENTS.md`. Strict acceptance rule documented: accept only >= 8.5/10, 8.4 and below returns REWORK. |
| Independent developer | PASS | `code-developer` updated `README.md`, `README.ru.md`, `README.zh.md`, `docs/DICTIONARIES.md` for 0.8.0 (badge 59/59, status/install, EN/ZH features, API rules, status fields, subagents, licenses); report: no code/locales touched. |
| Independent verifier | PASS | `code-verifier` report: `npm test` 59/59 PASS, `version:check` OK 0.8.0, `node --check` core/dictionary/init = 0, pack 40 files 5.3 MB, agents/docs/data/dependency present, locales 230/230/230; found docs claiming npm/tag before release (fixed by commits/release) and npm `0.6.2` actual. |
| Independent acceptance | PASS | `acceptance-reviewer` pass 1: **9.2/10 ACCEPT (>= 8.5)** — requirements (1)–(5) confirmed, npm 0.8.0 awaiting publication noted separately; flagged README premature "npm latest = 0.8.0" (fixed). Final pass after docs fix: **9.5/10 ACCEPT (>= 8.5)** — main `acdc2ad` clean/pushed, tag/release `v0.8.0` on `0ac2e27`, tests 59/59, version 0.8.0, npm blocker honestly documented at that time, 4 agents, data and 230-key locales present; gaps: live Desktop 0.8.0 UNKNOWN, npm 0.8.0 owner publication (done afterwards, see npm row). |
| Manager final gate | PASS | `project-manager` report: main matches remote, tag `v0.8.0`, all 4 agents + `docs/SUBAGENTS.md` + docs/version 0.8.0 present, tests 59/59 PASS; noted npm 0.8.0 not yet published and stale hash refs (fixed). |
| Live Desktop 0.8.0 visual check | UNKNOWN | Not performed in live Desktop window; mock-host tests cover GUI contract. |
| GitHub release `v0.8.0` | PASS | tag target `0ac2e27`, annotated tag `v0.8.0`, release `https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.8.0`; docs committed on `main` after the tag. |
| npm publish `0.8.0` | PASS | After owner `npm login --auth-type=web`, `npm whoami` = `sunpole`; `npm publish --access public` ran `prepublishOnly` (59/59 PASS) and packed 40 files / 5.3 MB packed / 18.4 MB unpacked; first shell attempt returned E404 (auth), publish then surfaced `EOTP` but the registry accepted it at `2026-12-24 18:00:55Z`. Verified via `npm view` + registry: `latest` = `0.8.0`, versions include `0.8.0`, 40 files, 18,388,196 B unpacked, shasum `1e6f9c191917d67ce498ed23144c48fc31a21661`, integrity `sha512-yqKwsckXIvZGrfQwFUrIcKurjdIFNsURF1mOGZUaGSmtuv06qZZTOYVfbKBIYJrU1TFIzm3KUZoJarjkenr51g==`, dependencies include `dictionary-en@^4.0.0`. |

## 0.7.0 — new-chat panel, spaced phrases, AI quick fix, undo/redo arrows, EN/RU/ZH UI

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **57/57** (34 engine + 23 GUI); `version:check` OK 0.7.0 |
| New chat draft inline panel | PASS (mock host), UNKNOWN (live window) | GUI test `GUI: новый чат (черновик) — полоса и панель работают до первого сообщения`: slot renders for `{draft:true}` without `sessionId`, Panel presses do not call `Layout.OpenPanel`, `pfp:root`/tabs render inside the strip, Settings/AI tabs open inline, close collapses; host source confirms `composer_before_slots(app,p,true)` is rendered on the draft route while `OpenPanel` returns early without an active session. |
| Misplaced spaces in phrases | PASS | Core test `перепутанные пробелы во фразе: «ка к-то та кможн обыло» → «как-то так можно было»`: exactly 1 `phrase_spacing` (`kind: space`, confident) finding; `applyIssues` and `fixPromptForSend({autoFix:true})` give `как-то так можно было`; edge checks `напиши ка к-то та кможн обыло` → `напиши как-то так можно было`, `мой промпт та кможн обыло` → `мой промпт так можно было`, `пожалуйста проверь ка к-то` → `пожалуйста, проверь как-то`; normal phrases `как-то так можно было`, `за тем домом`, `что то` clean; `исправл ение` remains `word_join`; `прогрмма для компьютера` → `программа для компьютера`; old fused/typo tests pass. |
| AI quick-fix icon button | PASS (mock host) | GUI test checks `pf:bar-ai-fix` is `iconButton` with `icon: "brain"`, no `text`, `label`/`help`; disabled on empty composer; on press sends RPC `ai` with current prompt, `ai.presetFix` request and composer model; answer applied to composer in one press (notice `Промпт исправлен с помощью ИИ`), undoable. |
| Undo/redo arrow buttons | PASS (mock host) | GUI test checks header order: `pf:bar-undo` (`arrow-left`) then `pf:bar-redo` (`arrow-right`) then `pf:bar-ai-fix` then `pf:open-ai`; disabled states without history; pressing undo/redo moves composer text `превет` ↔ `Привет`. |
| Locales EN/RU/ZH | PASS (static + mock host) | `gui/locales/ru.json`, `en.json`, `zh.json` have equal key sets (**226 each**) and matching placeholders; no Cyrillic in `zh.json` except the allowed Russian examples (`rule.commaBut`, `rule.tsya`). Test renders EN (`Text check is on` → `Found: 1`), ZH (`文本检查已开启` → `发现错误：1`, panel `检查结果：1 / 1 项`, settings, Dictionary localized labels `Hunspell 词典` / `随插件附带`); new keys `action.aiFix`, `action.aiFixHelp`, `ai.fixApplied`, `rule.phraseSpacing`, `dict.kind.*`, `dict.source.*` present in all three. |
| Independent translation reviews | PASS | English interface audited twice by separate subagents; Simplified Chinese interface audited four times by separate subagents (all under the development administrator/lead). Accepted fixes (wording, terminology, `panel.subtitle`, dictionary `dict.kind.*`/`dict.source.*` labels, localized list separators `common.listSep`/`common.semiSep`/`common.colonSep`, split empty-field notices `notice.wordEmpty`/`notice.moduleEmpty`, fallback keys `notice.serverError`/`ai.emptyResponse`, `panel.hookOptionHint` "above", `panel.dictLoaded`/`panel.dictLoading` without duplicated prefix, `action.working`) were applied; 226 equal keys in ru/en/zh (details in CHANGELOG 0.7.0 / `docs/LOCALIZATION.md`). |
| Trilingual docs | PASS | `README.md` (English), `README.ru.md` (Russian), `README.zh.md` (Simplified Chinese) — full versions; `docs/LOCALIZATION.md`; `package.json files` includes all three READMEs. |
| Live Desktop 2.6.7 visual check 0.7.0 | UNKNOWN | Not performed in a live Desktop window in this pass; mock-host tests cover the GUI contract. User can reload/approve the GitHub/local 0.7.0 build to confirm visually. |
| GitHub release `v0.7.0` | PASS | `main` commit `c6e9ae0` + docs on `sunpole/opencode-prompt-fixer`, annotated tag/release `v0.7.0` (`https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.7.0`); npm 0.7.0 not published (owner 2FA). |

## 0.6.2 — ui.field focus/input fix (editor.Version in view.Memo)

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **54/54** (33 engine + 21 GUI); `version:check` OK 0.6.2 |
| Regression test | PASS | `GUI: версии редакторов входят в view.Memo — поля ui.field получают фокус в Desktop`: mock `view.Memo` records versions; `customEditor.Focus()`/`SetText()` change the slot version; `wordEditor`/`aiEditor`/`dictSpecEditor` focus/edit change the panel version. Without the fix the recorded version stays the same (reproduces anomalyco/opencode#74815). Mock editor now models `Focus`/`Blur`/`Focused`/`Version`. |
| Live Desktop 2.6.7 — «Свой вариант» | PASS | On the fixed cached GUI (hot reload, approval dialog for changed hash approved), card for `ошебка`/`робатоет`: clicking the field at rect center focuses the host Edit (`FocusedElement aid=input`, `HasKeyboardFocus=true`); typing ` тест` changes value `ошибка` → `ошибка тест`; 5×Backspace returns `ошибка`. User confirmed: «ошибка текст свой вариант работает». |
| Live Desktop 2.6.7 — panel fields | PASS | Dictionary tab: `dictSpecEditor` (module spec) and `wordEditor` clicked → focused (`aid=input`, `hasFocus=true`), typed `тест` appeared, cleared via Backspace; AI tab: `aiEditor` (multiline) clicked → focused, typed `тест` value shown; Backspace cleared. Composer draft was not altered. |
| npm publish `opencode-prompt-fixer@0.6.2` | PASS | Registry `latest` = 0.6.2; 30 files, unpackedSize 13,974,046, shasum `11a5c524520d32124c9566dca1328dc5aa03913f`, integrity `sha512-gU/J0JtaneY5S0+P1bbNmjITkup69Gqo5F0KkXs18QnDIchUpvclV35PfpUzETAaOdXfNh0FRze1hDGnuwJqbA==`. First visible-terminal attempt: EOTP web-auth link expired (404 on `/-/v1/done`); another attempt succeeded via user's npm auth; an extra retry reported `cannot publish over the previously published versions: 0.6.2` (version already live). |
| Active profile install | PASS | global `opencode.jsonc` → `"opencode-prompt-fixer@0.6.2"`; `opencode plugin list` → `u-prompt-fixer 0.6.2 opencode-prompt-fixer@0.6.2`; `opencode plugin check` → `u-prompt-fixer 0.6.2 (current)`; cached npm `gui/init.js` hash equals local (`0F02BC72…`), contains `editorVersion(customEditor)` and panel editor versions; Desktop panel footer `Prompt Fixer · RPC u-prompt-fixer · v0.6.2` (user screenshot). |
| GitHub release `v0.6.2` | PASS | commit `c5fc6d0` on `main`, annotated tag `v0.6.2`, release `https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.6.2`. |
| Root cause reference | PASS | Host explanation for the same pattern (`view.Memo` around `ui.field` without `editor.Version()` caches `focused:false` snapshot; clicks/keys never update the `TextSpec`): anomalyco/opencode issue #74815 (closed as plugin-side fix; affected Desktop 2.6.6). |

## 0.6.1 — frequency fallback for far typos (оспики/осибки → ошибки)

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **53/53** (33 engine + 20 GUI); `version:check` OK 0.6.1 |
| Far-typo fallback | PASS | `run("оспики")` candidates `[ослики, оспинки, спики, остатки, опиум, опеки, опиши, ошибки]`; `run("осибки")` top candidate `ошибки`; `run("ошпики")` candidates include `ошибки`; frequency scan limited to same length ±1 and first/second letter match, distance ≤ 3.2, candidate must pass `spell.correct`. Protected-regions test still passes (`фнкцыю` now also caught outside code). |
| npm publish `opencode-prompt-fixer@0.6.1` | PASS | web-auth/OTP publish 2026-12-23 12:17Z; registry `latest` = 0.6.1; 30 files, unpackedSize 13,969,972, shasum `4b4e16a52c77018a0430e4f0c32a413ebdd01a77`, integrity `sha512-cbWrB5sYa23zamlmbl7Z9c/k+aTFZiOceznQpp+OXJGGuDEWmCYHoTzV1HH9eNTm0mRoQ6cjAmV7aiKzUlPFFg==`. |
| Active profile install | PASS | global `opencode.jsonc` → `"opencode-prompt-fixer@0.6.1"`; `opencode plugin list` → `u-prompt-fixer 0.6.1 opencode-prompt-fixer@0.6.1`; `opencode plugin check` → `u-prompt-fixer 0.6.1 (current)`. |
| GitHub release `v0.6.1` | PASS | commit `696e733` + docs on `main`, annotated tag `v0.6.1`, release `https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.6.1`. |

## 0.6.0 — strict Russian dictionary, fused phrases/context, optional ru-extended

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **53/53** (33 engine + 20 GUI mock-host/manifest/RPC v3/static guard); `version:check` OK 0.6.0 |
| Strict dictionary | PASS | base `dictionary-ru@3` (146,269 entries, BSD-3-Clause) + 274 curated modern words + frequency list; `лась` and `сино` flagged (`сино` candidates include `сено`), `лиса`/`сено` clean; modern phrase (`нейросеть токенизация эмбеддинг кэширование валидация рефакторинг бэкенд фронтенд фреймворк колбэк вебхук пулреквест`) 0 issues; `нейросет` candidates include `нейросеть`/`нейросети`. |
| Fused phrases / context | PASS | `незнаю → не знаю`, `немогу → не могу`, `врятли → вряд ли`, `наврятли → навряд ли`, `попрежнему → по-прежнему`, `вообщем → в общем` (ambiguous, candidate `вообще`), `помоему → по-моему`; `они пишкт → пишут`, `он пишкт → пишет`; `я незнаю куда идти` gives `fused_phrase` + comma finding. |
| Optional extended module | PASS (code) | `ru-extended` / `builtin:ru-extended` resolves to `data/ru-dict` and loads as Hunspell module when configured; not loaded by default; data remains bundled. |
| `npm pack --dry-run` | PASS | 30 files, 3,470,647 B packed / 13,963,257 B unpacked (`version 0.6.0`, dry-run before final README edit). |
| npm publish `opencode-prompt-fixer@0.6.0` | PASS | web-auth/OTP interactive publish 2026-12-23 11:34Z; registry `latest` = 0.6.0; 30 files, unpackedSize 13,963,989, shasum `1efbe3017eb84fa73ea682aa3cd9f61db308d3c8`, integrity `sha512-MaRaMIXwHP4Geggaa3LTma61A+zjTtDQSIDtBcukTVDfXXJezjNRgALf4hhqCQrUWn6q+WfXrFo1XEPVBVo1QQ==` (async processing ~5 min). |
| Active profile install | PASS | global `opencode.jsonc` → `"opencode-prompt-fixer@0.6.0"`; `opencode plugin list` → `u-prompt-fixer 0.6.0 opencode-prompt-fixer@0.6.0`; `opencode plugin check` → `u-prompt-fixer 0.6.0 (current)`. |
| GitHub release `v0.6.0` | PASS | commit `bbfaa5a` on `main` pushed, annotated tag `v0.6.0` pushed, release created: `https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.6.0`. |
| Desktop 0.6.0 visual recheck | UNKNOWN | dictionary/rule/default changes only; GUI structure unchanged since 0.4.0 visual PASS; user can verify `лась`/`сино` findings in the composer after Desktop reload. |

### 0.6.0 open-source research (GitHub)

- **dictionary-ru / LibreOffice dictionaries (BSD-3-Clause)** — now the strict base (`dictionary-ru@3`, 146,269 entries).
- **Goudron/ru-spelling-dictionary v1.0.9 (MPL-2.0 / CC-BY-SA-3.0, OpenCorpora)** — bundled `data/ru-dict`, opt-in `ru-extended` module (not default).
- **xa9e/orthos (AGPL-3.0, Rust CLI)** — code not embedded (license + no-process policy); fused-phrase and number-context ideas reimplemented in `src/core.mjs` (no code copied).
- **DimaKorshikov/rulemma (MIT + CC-BY-SA-3.0 data)** — reviewed as future morphology/agreement module; not bundled in 0.6.0.
- **KaiErikNiermann/rusty-lang-tool (Apache-2.0/MIT code, LGPL-2.1 LanguageTool data)** and **LanguageTool (LGPL-2.1)** — require WASM/Java/process or are WIP; can be wrapped as user checker modules, not bundled.
- **quadripartite/RussianWordlist** — no license file, not bundled.
- **Harper** — English only.
- Details table in `docs/DICTIONARIES.md`, credits in `CREDITS.md`.

## 0.5.0 — opt-in auto-fix and blocking defaults

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **52/52** (32 engine + 20 GUI mock-host/manifest/RPC v3/static guard); `version:check` OK 0.5.0 |
| Defaults in code | PASS | `src/index.ts` runtime defaults `autoFixOnSend=false`, `fixAmbiguous=false`, `allowSendWithErrors=true` (options and project config override); `fixPromptForSend` defaults `autoFix=false`, `includeAmbiguous=false`; GUI `DEFAULT_SETTINGS`/`readSettings` same; test `fixPromptForSend({})` keeps text unchanged with `remaining >= 3`; GUI switch test starts `выкл / выкл / вкл` and toggles. |
| Live server defaults (OpenCode 2.6.6, local path 0.5.0, isolated `XDG_CONFIG_HOME`, port 28950) | PASS | `status` → `version 0.5.0, rpcVersion 3, autoFixOnSend=false, fixAmbiguous=false, allowSendWithErrors=true`; server log `[prompt-fixer] v0.5.0 loaded · autoFixOnSend=false · fixAmbiguous=false · allowSendWithErrors=true · rpc=u-prompt-fixer`; test server stopped. |
| `npm pack --dry-run` | PASS | 30 files, packed 3,463,633 B, unpacked 13,942,296 B (`version 0.5.0`). |
| npm publish `opencode-prompt-fixer@0.5.0` | PASS | web-auth/OTP interactive publish 2026-12-23 11:05Z; registry `latest` = 0.5.0; `npm view` / registry: 30 files, unpackedSize 13,942,296, shasum `b646e358d0674fb4c5136d0b2bb46e60070fcd2f`, integrity `sha512-9K3OyTqSkgGBQT295hKUWV6XByrnRcIq/HUOIcT56Ovuwg3PcHB7VgdPZjTMDlWFrv0Mu7xZBpN0+nFLgE7/lA==` (async processing ~2 min). |
| Active profile install | PASS | global `opencode.jsonc` → `"opencode-prompt-fixer@0.5.0"`; `opencode plugin list` → `u-prompt-fixer 0.5.0 opencode-prompt-fixer@0.5.0`; `opencode plugin check` → `u-prompt-fixer 0.5.0 (current)`. |
| GitHub release `v0.5.0` | PASS | commit `e27c78b` on `main` pushed, annotated tag `v0.5.0` pushed, release created: `https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.5.0`. |
| Desktop 0.5.0 visual recheck | UNKNOWN | Code/GUI defaults changed only; live Desktop check was performed on 0.4.0 before this change; after npm switch Desktop hot-reloads 0.5.0 (user can confirm switches now show `выкл / выкл / вкл`). |

### 0.5.0 notes

- Why: owner asked that defaults be non-intrusive — the plugin should only check and show findings unless the user consciously enables auto-fix/blocking in settings or reads the instructions (`autoFixOnSend: false`, `fixAmbiguous: false`, `allowSendWithErrors: true`).
- Docs updated: README (RU+EN) auto-fix section and options defaults, SECURITY surface (0.5.0 defaults), CHANGELOG 0.5.0, PUBLISHING, CONTINUE_HERE. Existing 0.4.0 feature checks remain valid when the corresponding options are enabled (e.g. `autoFixOnSend:true, fixAmbiguous:true, allowSendWithErrors:false` blocks as before; verified live on 0.4.0 code with same logic).
- Deletion of temp files/backup and local branch was stopped by owner's «Остановиться»; later owner approved items 4/5, second warning/confirmation still pending at the time of this record.

## 0.4.0 — modern dictionary, fail-closed send, dictionaries GUI, AI assistant

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | **52/52**: 32 engine tests (`test/core.test.mjs`) + 20 GUI/mock-host/manifest/RPC v3/static-guard tests (`test/gui.test.mjs`); `version:check` OK 0.4.0 |
| `npm pack --dry-run` | PASS | 30 files, 3,439,637 B packed / 13,353,449 B unpacked before publish; includes `data/ru-dict/{ru_RU.aff,ru_RU.dic,LICENSE,README.md}`. Actual published tarball: 3.5 MB packed / 13,934,565 B unpacked, shasum `b1aff68d0c65b3813ce44d0f0532b835f7b8e521` |
| `node --check` | PASS | `src/index.ts`, `src/core.mjs`, `src/dictionary.mjs`, `src/rpc-contract.mjs`, `gui/init.js` parse |
| Locales / static guard | PASS | `ru.json` and `en.json` both have 195 keys with equal sets; all literal/dynamic keys exist; no network/process/eval/`http(s)://` patterns in plugin code; fixed corrupted EN strings from 0.3.0 |
| Live OpenCode 2.6.6 server (isolated `XDG_CONFIG_HOME`, local plugin path, port 28940) | PASS | `status` → `version 0.4.0, rpcVersion 3, dictionaryLoaded true, dictionary.dictionary "ru-spelling-dictionary@1.0.9", ruWords 575484, freqWords 30152, modules [{id:"ru-spelling-dictionary@1.0.9", kind:"hunspell", words:575484, source:"bundled", license:"MPL-2.0 / CC-BY-SA-3.0", removable:false}], autoFixOnSend true, fixAmbiguous true, allowSendWithErrors false, hasProject true` |
| Live `analyze` | PASS | `analyze("превет я думаю что нейросет колбэк")` → 3 findings: `превет → привет` (typo, confident, candidates привет/пресет/…), comma before «что» (ambiguous), `нейросет → нейросети/нейросеть/нейронет` (ambiguous) |
| Live `settings` | PASS | `settings({fixAmbiguous:false, allowSendWithErrors:false})` → `{ok:true, autoFixOnSend:true, fixAmbiguous:false, allowSendWithErrors:false, persisted:true}`; `settings({})` reads the same; written to `<project>/.opencode/prompt-fixer-config.json` (`fixAmbiguous: false`) |
| Live `dictionaries addPaths` | PASS | temp `words.txt` (`пфживойслово`, `моёслово`) → `added: [{id:"./.opencode/prompt-fixer-dictionaries/words", kind:"words", words:2, slug:"words"}]`, file copied into project; `analyze("пфживойслово и превет")` reports only `превет → привет`; `disable` → `disabled` contains id, `modules` only base; `enable` → module back |
| Live `ai` | PASS | `ai({text:"превет ,как дела?", request:"Исправь ошибки и перепиши вежливее"})` → `{ok:true, text:"Исправлено, как дела?"}` (model via OpenCode `experimental.generate.text`) |
| Live hook: auto-fix on send | PASS | `opencode run --standalone "превет ,как дела? Повтори моё сообщение дословно."` with `fixAmbiguous:true, allowSendWithErrors:false` → exit 0, model answer starts `привет, как дела? Повтори моё сообщение дословно.` |
| Live hook: fail-closed block | PASS | with `fixAmbiguous:false, allowSendWithErrors:false`, `opencode run --standalone "я думаю что он придет. Ответь одним словом: ок"` → exit 1, `Error: UnexpectedStatus: 500`, model not called (prompt with remaining ambiguous comma did not pass the hook) |
| Live hook: allow send with errors | PASS | with `fixAmbiguous:false, allowSendWithErrors:true`, the same prompt → exit 0, model answer `ок` (prompt admitted unchanged) |
| Server test processes | PASS | isolated test server PID stopped; temp dirs left in `F:\SYSTEM_DATA_WIN11\Temp\opencode\pf-live-040` (per deletion protocol, not removed) |
| Visual Desktop window (new AI tab, dictionary tab, send switches) | PASS | 23.12.2026 live OpenCode Desktop 2.6.6 hot-reloaded local 0.4.0 (`prompt-fixer` permission dialog «Включить плагин Prompt Fixer?» with 0.4.0 description; approved). Bar shows `Найдено ошибок: 2`, Ask/Auto, «Исправить всё», «Разобрать», «ИИ», «Панель»; error card shows `превет → привет`, «Применить/Пропустить/В словарь/Свой вариант/Запомнить», list of 2 findings. Panel `Prompt Fixer v0.4.0` tabs Проверка/История/Словарь/ИИ/Настройки: Dictionary lists `hunspell · bundled · 575484` / `ru-spelling-dictionary@1.0.9` + «встроенный», buttons «Добавить файлы…», «Добавить папку…», module field, «Подключить»; AI tab preset «Что не так с промптом?» answered by the model, «Заменить промпт» replaced composer text (883 chars) with notice «Промпт заменён ответом ИИ», «Вернуть как было» restored the draft; Settings shows switches `Автоисправлять при отправке` ON, `Исправлять спорные места при отправке` ON, `Разрешать отправку с неисправленными ошибками` OFF plus hint/server options; test draft cleared and panel closed afterwards; models tab restored. | Live Desktop blocked-send screen | PASS | 23.12.2026 in Desktop 2.6.6 with npm-cached 0.4.0 and project 060: toggled UI switches `pfp:set-autofix` ON, `pfp:set-fixambiguous` ON, `pfp:set-allow-errors` OFF via UIA (RPC `settings` → `.opencode/prompt-fixer-config.json` `{autoFixOnSend:true,fixAmbiguous:true,allowSendWithErrors:false}`); in draft/project 060 sent 100× `превет` → bar «Найдено ошибок: 40 из 199» before send; after send UI showed `Checking delivery · server error`, notice «При отправке исправлено: 80 — подробности в панели»; log: `Error: Prompt Fixer: 80 issue(s) remain after auto-fix...` from `.../.cache/opencode/npm/opencode-prompt-fixer@0.4.0/.../src/index.ts`; model did not receive it. Switches toggled back via UI to `off/off/on` (original project config restored); test tabs closed (two local test sessions named `Приветствие`/`Greeting` remain in local app data for owner removal) |
| npm publish `opencode-prompt-fixer@0.4.0` | PASS | 2026-12-23 10:18Z web-auth/OTP publish (`npm publish --access public`, interactive terminal; old `.npmrc` token was 401 so `npm login --auth-type=web` was done first); registry `latest` = 0.4.0; `npm view` shows 30 files, unpackedSize 13,934,565, shasum `b1aff68d0c65b3813ce44d0f0532b835f7b8e521`, integrity `sha512-RtYUW8WRmyPstLxTTCw4jRhsTT8Q8MrSJqmuk9Rdhtd6lh9m8U6rr9mQSyX1hRZ+Tce8VL3BaLFYNsbSHkWvUQ==`; versions include `0.4.0` |
| npm install in active profile | PASS | `opencode plugin add opencode-prompt-fixer@0.4.0`; `opencode plugin list` → `u-prompt-fixer 0.4.0 opencode-prompt-fixer@0.4.0`; `opencode plugin check` → `u-prompt-fixer 0.4.0 (current)`; global `opencode.jsonc` entry `"opencode-prompt-fixer@0.4.0"` |
| npm-cached copy in CLI hook | PASS | temp project `F:\SYSTEM_DATA_WIN11\Temp\opencode\pf-npm-040` with `.opencode/prompt-fixer-config.json` `{fixAmbiguous:false,allowSendWithErrors:false}`; `opencode run --standalone "я думаю что он придет..."` → exit 1 `UnexpectedStatus: 500`; log shows entrypoint `.../.cache/opencode/npm/opencode-prompt-fixer@0.4.0/.../src/index.ts` and hook error `Prompt Fixer: 1 issue(s) remain after auto-fix...` |
| GitHub release `v0.4.0` | PASS | tag `v0.4.0` pushed (`5e6c154c…` annotated); release created: `https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.4.0`; `main` at `8c92d90` |

### 0.4.0 engine and loader notes

- Base dictionary now `data/ru-dict/ru_RU.aff` + `ru_RU.dic` from `Goudron/ru-spelling-dictionary` v1.0.9 (575,484 entries, KOI8-R converted to UTF-8, hashes checked against the release README: `ru_RU.aff` `AEBB6F2D…`, `ru_RU.dic` `A76C323B…` before conversion; license MPL-2.0 + CC-BY-SA-3.0). First load ~4.1 s, ~349–410 MB RSS; base cached between dictionary reloads (`resetDictionaryCache` keeps the base).
- Modern lexicon test: `нейросеть токенизация эмбеддинг кэширование валидация рефакторинг бэкенд фронтенд фреймворк колбэк вебхук пулреквест` → 0 findings; `нейросет` candidates include `нейросети`/`нейросеть`; `почиму → почему`.
- Hyphen non-frequency penalty: `настроика` candidates `[настройка, настроила, настрои-ка, настрои ка]`, top `настройка`; glued particles `чтото/ктото/както/гдето/когдато/коечто` stay confident (`что-то`, `кто-то`, `как-то`, `где-то`, `когда-то`, `кое-что`).
- Broken word: `исправл ение ошибок` → exactly 1 finding `word_join` (`исправление`), parts are not suggested separately; `fixAll` → `исправление ошибок`.
- Checker module fixture (`test/fixtures/checker-module/checks.mjs`, `check(text)` → `плохое → хорошее`): loaded as `kind:"checker"`, `analyze` includes `kind:"external", rule:"fixture_word"`, apply gives `хорошее слово тут`; throwing/out-of-range checkers do not break analysis.
- Dictionary install test: `.txt` in Windows-1251 (`пфслово`) + `.json` (`пфджейсон`) merged into `words.txt`; KOI8-R `.aff/.dic` pair (`пфхунслово`) copied as UTF-8 `index.aff/index.dic`; JS checker copied to `.opencode/prompt-fixer-checkers/` and registered in config; `disabledDictionaries` disables and re-enables; `writeProjectConfig/readProjectConfig` round-trips send settings; absolute path in config loads a wordlist module with `source:"config"`.
- `fixPromptForSend`: full pass on `превет я думаю что зделать это` → `привет я думаю, что сделать это` (applied 3, remaining 0); with `includeAmbiguous:false` confident fixes applied, ambiguous comma remains (`remaining >= 1`); with `autoFix:false` text unchanged, `applied 0`, `remaining >= 3`.

### 0.4.0 GUI mock-host notes (`test/gui.test.mjs`)

- Settings tab has switches `pfp:set-autofix`, `pfp:set-fixambiguous`, `pfp:set-allow-errors`; defaults read from server status (`true/true/false`); changing sends `settings` RPC (`{allowSendWithErrors:true}` / `{autoFixOnSend:false}`), updates switch from server answer and shows `отправка с ошибками — вкл`.
- Dictionary tab: base `ru-spelling-dictionary@1.0.9` shown with «встроенный»; «Добавить файлы…» calls `Workspace.PickFileAsync` → RPC `dictionaries {action:"addPaths", paths:[...]}`, new module appears; «Отключить» → `disable`, notice `Отключено: <id>`, disabled section with «Включить» → `enable`; «Добавить папку…» calls `Workspace.PickDirectoryAsync`; module field (`dictSpecEditor`, 4th editor) → `addSpec` and clears; error from server shows `path not found` in panel; cancelled picker sends nothing.
- AI tab: bar button `pf:open-ai` opens panel on `ai`; stats + request field (`aiEditor`, 3rd editor) + 5 quick presets; «Спросить ИИ» sends `ai {text of composer, request, model:{providerID:"prov", id:"mod"}}`; answer rendered, «Заменить промпт» replaces composer text, notice «Промпт заменён ответом ИИ», «Вернуть как было» restores `превет ,как дела?`; quick preset sends preset request; failed answer shows `ИИ не ответил: generate API unavailable`; empty composer does not call `ai` and shows «Сначала введите текст…».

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

