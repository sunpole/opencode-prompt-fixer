# Verification record — Prompt Fixer 0.1.1

Date: 2026-12-22. Environment: Windows 11, Node.js v26.14.0, npm 11.21.3, OpenCode 2.6.6 (server and Desktop-bundled
CLI) / CLI 2.6.7, OpenCode Desktop 2.6.6, model `opencode-go/deepseek-v4.1-flash`. Plugin version `0.1.1`
(commit of the `v0.1.1` tag; `v0.1.0` is the first public release; live RPC/hook checks below were made on 0.1.0 and
re-checked on 0.1.1 where noted).

Statuses: PASS — checked with evidence; WARN — limitation/gap; UNKNOWN — not checked.

## Automated tests

| Check | Status | Evidence |
|---|---|---|
| `npm test` | PASS | 30/30 (0.1.1): 21 engine tests (`test/core.test.mjs`, real `dictionary-ru` dictionary, 30 000 RU / 5 000 EN frequency forms), 9 GUI/mock-host/manifest/static-guard tests (`test/gui.test.mjs`; the 9th covers the truncated-list counter) |
| `npm run version:check` | PASS | `package.json` 0.1.1 = `src/core.mjs` `VERSION` = `gui/plugin.toml` = `CHANGELOG.md`; `VERSION.txt` is optional (local only) |
| `npm pack --dry-run` | PASS | package contents: `src/`, `gui/`, `data/` (dictionary frequencies + `data/README.md`), `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `CREDITS.md`, `LICENSE`, `package.json`, `scripts/{install.ps1,install.sh,sync-version.mjs}` |
| Static guard | PASS | no `fetch(`, `XMLHttpRequest`, `WebSocket`, `child_process`, `eval(`, `new Function(`, `http(s)://` in `src/*` and `gui/init.js` |
| GUI key coverage | PASS | every literal and dynamic `I18n.T` key used in `gui/init.js` exists in both `gui/locales/ru.json` and `en.json`; key sets are equal |

## Engine checks (covered by tests and live RPC)

- Typos: `превет → привет`, `исправлние → исправление`, `прогрмма → программа`, `компютера → компьютера`;
  ambiguous: `настроика → настройка / настроила` (`ambiguous: true`), `зделать → делать / сделать / …`.
- Keyboard layout: `ghbdtn → привет`, `Ghbdtn → Привет`, `руддщ → hello`, mixed homoglyphs `cлово → слово`;
  real English words (`prompt fixer and hello world`) are not flagged.
- Glued/split words: `исправлениеошибок → исправление ошибок` (ambiguous), `исправл ение → исправление` (ambiguous).
- Repeated words: `это это → это` (confident), `очень очень` (ambiguous).
- Spacing/punctuation: `привет ,как дела ? → привет, как дела?`, `ошибок.то есть → ошибок. То есть`,
  comma before `что/чтобы/…` and `но`, introductory words `пожалуйста`, `например`, `к сожалению`; fixed combos
  (`потому что`, `так что`) and hyphenated words (`что-то`, `что-то ещё`) produce no comma.
- Protected regions: code fences, inline code, URLs, markdown links, paths, `@mentions`, slash commands, emails,
  file names, identifiers with digits/underscores are unchanged; only the real typo outside is reported.
- Limits: `maxIssues` caps findings (total reported separately); text > 20 000 chars is truncated with `truncated: true`.
- Applying edits: confident-only by default in the hook; `chosen` map selects a candidate by index; stale issues
  (text changed) return `null` and are never applied.

## Live OpenCode checks

| Check | Status | Evidence |
|---|---|---|
| Server plugin loads in OpenCode 2.6.6 | PASS | `opencode plugin list` → `u-prompt-fixer local E:\!CODE_CLUB\2026\060_opencode-prompt-fixer`; server log `loading plugin … 060_opencode-prompt-fixer/src/index.ts` |
| RPC `status` | PASS | `POST /api/rpc/u-prompt-fixer/status` → 200, `{ ok: true, version: "0.1.0", rpcVersion: 1, dictionaryLoaded: true, dictionary: { ruWords: 30000, enWords: 5000, dictionary: "dictionary-ru@3" }, autoFixOnSend: true, fixAmbiguous: false }` |
| RPC `analyze` | PASS | 200 for `превет ,как дела? я думаю что зделать это`: 4 issues (typo `превет → привет`, space ` , → , `, comma before `что`, ambiguous typo `зделать` with candidates `делать, сделать, …`), ~15 ms after warm-up; on 0.1.1 with `maxIssues: 2` and 5 typos: `{ issues: 2, total: 5, counts: { typo: 2 }, ok: true }` |
| RPC `resolve` (model by context) | PASS | model `opencode-go/deepseek-v4.1-flash`: `{"choices":{"i4":1},"resolved":1}` — picked candidate index 1 (`сделать`) for `зделать`; 2.1 s |
| Prompt hook `session.hook("prompt")` | PASS | `opencode run "превет ,как дела? Повтори моё сообщение дословно."` (isolated temp folder) → model answered `привет, как дела? Повтори моё сообщение дословно.`; i.e. the admitted prompt was corrected (`превет` and space before comma) |
| Desktop GUI in a real window | UNKNOWN | Requires the user to approve the GUI part (capability `server-rpc`) in OpenCode Desktop; behaviour is covered by the mock-host tests below |
| Live A/B switch with AB Lab (DCP) | PASS (AB Lab project `C:\Users\akits`) | New root session in arm B: managed `.opencode/opencode.jsonc` gets `plugins: ["opencode-dcp@2.0.6"]`, server log `loading plugin id=opencode-dcp@2.0.6`, model answered; next new root session returns arm A and empty `plugins`; `switches 2`, `actual.matched true`. Both test tasks were excluded by AB Lab as `parallel` because a long root session was active |

## GUI mock-host checks (`test/gui.test.mjs`)

The mock host reproduces OpenCode Desktop contract `1.22` (`ctx.AddSlot`, `Composer.Text/SetText/TextChanged/Model`,
`Server.RpcAsync`, `Store.Value`, `I18n.T`; views use `Memo`/`Handler`). Confirmed:

- slot registered at `composer.before` (`id: prompt-fixer-bar`), command `toggle` registered; empty composer renders nothing;
- `превет ,как дела?` → header shows `Найдено ошибок: 2`; «Разобрать» opens the editor (`Пункт 1 из 2`,
  `превет  →  привет`, rule text) and the error list; «Применить» rewrites the composer via `SetText` to
  `привет ,как дела?`, re-analysis leaves 1 space issue, fixing it yields `привет, как дела?` and `Ошибок не найдено`;
- «Вернуть как было» restores the previous composer text and re-analysis brings the 2 issues back;
- Ask mode: «Исправить всё» on `превет настроика` applies only the confident typo (`привет настроика`), opens the
  ambiguous spot with candidate buttons `настройка` / `настроила`; choosing `настройка` yields `привет настройка`
  and a clean result;
- Auto mode: segmented control switches `ask → auto` and stores it in `settings`; «Исправить всё» on
  `превет я думаю что зделать это` calls `resolve` with the composer model (`{ providerID: "prov", id: "mod" }` in
  the test), applies the model choice (`сделать`) plus comma and space fixes → `привет я думаю, что сделать это`;
- truncated list honesty (0.1.1 fix for uDesign `AUDIT-0009` / `CASE-0013`): with `maxIssues: 5` and 8 typos the header
  shows `Найдено ошибок: 5 из 8`, the list says `Пункт 1 из 5` and ends with `… и ещё 3`;
- stale edit guard: if the composer text changed after analysis, pressing «Применить» leaves the new text untouched
  and re-checks;
- `toggle` command disables the slot and clears it, second call restores checking;
- manifest: `contract = "1.22"`, `id = "prompt-fixer"`, `capabilities = ["server-rpc"]`, `version` equals
  `package.json`; `exports["./gui-experimental"] = "./gui/plugin.toml"`; `files` contains `src`, `gui`, `data`;
  RPC ids/methods match `src/rpc-contract.mjs`.

## Installation checks

| Check | Status | Evidence |
|---|---|---|
| `scripts/install.ps1` in isolated `XDG_CONFIG_HOME` | PASS | Copies `src`, `gui`, `data`, `README.md`, `CHANGELOG.md`, `LICENSE`, `CREDITS.md`, `package.json` and `node_modules/{nspell,dictionary-ru,is-buffer}` to `<XDG_CONFIG_HOME>/opencode/plugins/opencode-prompt-fixer` (the same as `%USERPROFILE%\.config\opencode\plugins\opencode-prompt-fixer` on Windows); loading `dictionary.mjs` from the installed copy gives `{ ruWords: 30000, enWords: 5000, dictionary: "dictionary-ru@3" }` |
| `opencode plugin add github:sunpole/opencode-prompt-fixer` | PASS | Isolated profile `F:\SYSTEM_DATA_WIN11\Temp\opencode\pf-iso-gh` (Desktop-bundled CLI 2.6.7, port 28995): `plugin add` installed `github:sunpole/opencode-prompt-fixer`; `plugin list` → `u-prompt-fixer bea2e8e github:sunpole/opencode-prompt-fixer` (after the service started; an immediate call returned "No plugins found" before locations loaded — see `PUBLISHING.md`); `plugin check` → current; `opencode run` in that profile delivered the corrected prompt "привет, как дела? …" to the model; `nspell`, `dictionary-ru`, `is-buffer` were installed by the package manager from package dependencies |
| `opencode plugin add opencode-prompt-fixer@0.1.1` (npm) | UNKNOWN (pending owner) | `npm publish --access public` on 2026-12-22 stopped with `EOTP` (one-time password required in browser); `npm view opencode-prompt-fixer version` → 404, so nothing was published. Tarball 0.1.1 is ready (`npm pack --dry-run`); owner runs `npm publish --access public` and repeats this check |
| `scripts/install.sh` | UNKNOWN | Not run on Linux/macOS in this environment; script mirrors the PowerShell logic |

## Known limitations (WARN)

- Russian spelling covers the `dictionary-ru` vocabulary plus built-in project words (`DEFAULT_WORDS`), GUI custom
  words and `<project>/.opencode/prompt-fixer-words.txt`; rare names and slang may be flagged until added.
- Punctuation is heuristic: only comma before a closed list of subordinators/«но», comma around a closed list of
  introductory words, spaces around punctuation and after a period. No gender/case agreement, no «тся/ться», no
  participles or complex compound sentences. All punctuation findings are `ambiguous` and are not applied by the
  hook unless `fixAmbiguous: true`.
- Suggestions are local except Auto-mode `resolve` (up to 4 000 characters + candidate list via
  `experimental.generate.text`, one short JSON request per apply/fix-all action).
- First analysis after server start waits for the dictionary load (~3 s, ~270 MB RSS); the plugin preloads it 4 s
  after load.
- Visual verification in a real OpenCode Desktop window is pending user approval of the GUI part; no screenshot is
  claimed here.
