# Publication checklist — Prompt Fixer

## Current state (2026-12-26)

- **0.9.0 (published 2026-12-26):** GitHub `main` contains feature commit `7b17051` + docs commit; annotated tag/release
  `v0.9.0` (tag target `7b17051`) (`https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.9.0`).
  **npm `opencode-prompt-fixer@0.9.0` PUBLISHED and `latest`:** registry time `2026-12-26T08:48:39Z` (processed ~4 min
  after `PUT 202`), 41 files, 5.3 MB packed / 18,432,874 B unpacked, shasum
  `7d3b094d74a03ec95e300cfd94483e07fc9e1312`, integrity
  `sha512-/4ZLiTONlZ5Gfq/6nlf3+FaPPmWB3TbxlrJrmEHsDFBE3dUtoEYja0A7HlnV2WdzhAcyBE+d6X3+ZTqN6mfzOw==`;
  dependencies unchanged (`nspell@^2.1.5`, `dictionary-en@^4.0.0`, `dictionary-ru@^3.0.0`,
  `@opencode/plugin@^2.6.6`). Active profile updated: `"opencode-prompt-fixer@0.9.0"` in global `opencode.jsonc`
  (backup `F:\SYSTEM_DATA_WIN11\Temp\opencode\opencode.jsonc.bak-20261226-before-090`); `opencode plugin list` →
  `u-prompt-fixer 0.9.0 opencode-prompt-fixer@0.9.0`; `opencode plugin check` → `u-prompt-fixer 0.9.0 (current)`;
  active server log entrypoint `.../.cache/opencode/npm/opencode-prompt-fixer@0.9.0/.../src/index.ts`; cached files match
  local SHA-256. **Changes:** AI model fallback across connected models (composer model → paid OpenCode → best free →
  Command Code → other connected → VPN-prone providers), provider-wide limit/geo skips, bounded attempts/timeouts,
  `usedModel`/`fallback`/`attempted`/`vpnHint` in RPC, answered-model line and VPN hint in AI tab/bar (RU/EN/ZH, 232 keys
  each), pure `src/model-fallback.mjs` (static no-network/no-process/no-eval guard), updated README×3/CHANGELOG/
  SECURITY/VERIFICATION/LOCALIZATION. `npm test` **68/68 PASS** (36 engine + 24 GUI + 8 fallback), `version:check` OK
  0.9.0. Live checks: isolated server `ai`/`resolve`/current-first/screenshot scenario; active-profile live RPC `ai`
  (rate-limited free current → `commandcode/flint-v1.1:free`, `fallback:true`, `attempted:3`, 11.2 s; current
  `commandcode/deepseek-v4.1-flash` → `fallback:false`, `attempted:1`, 1.5 s), `resolve` → free
  `commandcode/beam-contributor:free`. Live Desktop 0.9.0 visual check — UNKNOWN (user window reload/approval needed;
  mock-host GUI tests passed). Publish note: non-interactive shell `npm publish` returned EOTP (2FA for direct publish);
  visible PowerShell `npm publish --access public` with owner web-auth approval succeeded (`PUT 202`, CLI exit 0).
  The published npm tarball contains the pre-publish README wording "0.9.0 prepared for release" (frozen at upload
  time; `main` README after docs commits states "released"); release metadata is recorded here and in
  `docs/VERIFICATION.md`. Independent acceptance: **9.2/10 ACCEPT** (>= 8.5); non-blocking gaps: frozen tarball README
  wording, local `AGENTS.md` dependency list updated to include `dictionary-en`, Desktop visual UNKNOWN, live all-fail
  `vpnHint` covered by unit/mock only.
- **0.8.0 (published 2026-12-24; previous):** GitHub `main` contains feature commit `0ac2e27` + docs, annotated tag/release
  `v0.8.0` (tag target `0ac2e27`) (`https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.8.0`).
  **npm `opencode-prompt-fixer@0.8.0` PUBLISHED and `latest`:** registry time `2026-12-24 18:00:55Z`, 40 files,
  5.3 MB packed / 18,388,196 B unpacked, shasum `1e6f9c191917d67ce498ed23144c48fc31a21661`, integrity
  `sha512-yqKwsckXIvZGrfQwFUrIcKurjdIFNsURF1mOGZUaGSmtuv06qZZTOYVfbKBIYJrU1TFIzm3KUZoJarjkenr51g==`;
  dependencies include `dictionary-en@^4.0.0`. Note: before the owner logged in (`npm login --auth-type=web`),
  `npm publish` from the agent shell returned E404 (`npm whoami` E401); after login (`npm whoami` = `sunpole`) publish
  ran tests 59/59 and uploaded; npm CLI printed an EOTP/web-auth prompt but the registry accepted the tarball (metadata
  matches the uploaded tarball). **Changes:** English spelling `dictionary-en@4.0.0` (~49,568 Hunspell entries) + `data/en-tech.txt`
  + `en_spelling`/English repeats/code protection; Chinese `data/zh-dict.txt` (349,040 jieba words, MIT) +
  `data/zh-typos.txt` (112 curated typos, MIT) + `zh_typo`/`zh_punctuation`/`zh_spacing`/`repeated_word`/`word_join`;
  localized rules RU/EN/ZH (230 keys each); subagents `.opencode/agents/{project-manager,code-developer,code-verifier,
  acceptance-reviewer}` with minimal reports and strict acceptance (>= 8.5/10 accept, <= 8.4 REWORK); `docs/SUBAGENTS.md`;
  `npm test` **59/59 PASS** (36 engine + 23 GUI), `version:check` OK 0.8.0. Live Desktop 0.8.0 visual check — UNKNOWN.
- **0.7.0 (2026-12-24, superseded by 0.8.0):** `main` = `c6e9ae0` (+ docs), annotated tag/release `v0.7.0`
  (`https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.7.0`); **npm 0.7.0 NOT published** — npm
  `latest` remains `opencode-prompt-fixer@0.6.2`; the owner publishes 0.7.0 with browser 2FA:
  `cd opencode-prompt-fixer && npm publish --access public` (35 files, 3.5 MB packed / 14.1 MB unpacked).
  **Change:** new-chat draft panel inline in the composer strip before the first message; `phrase_spacing` rule
  (`ка к-то та кможн обыло` → `как-то так можно было`); icon-only AI quick-fix button (one press puts the AI answer
  into the composer); icon-only Undo/Redo arrow buttons before it; UI in English, Russian and Simplified Chinese
  (`gui/locales/{en,ru,zh}.json`, 226 equal keys, English checked twice and Chinese four times by separate subagents
  under the development administrator/lead); full trilingual docs `README.md` / `README.ru.md` / `README.zh.md` and
  `docs/LOCALIZATION.md`. `npm test` **57/57 PASS** (34 engine + 23 GUI), `version:check` OK 0.7.0. Live Desktop 0.7.0
  visual check — UNKNOWN (mock-host tests only). Install: `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.7.0`
  or local checkout/scripts. GitHub Actions not used.
- **0.6.2 PUBLISHED (2026-12-23):** npm `opencode-prompt-fixer@0.6.2` — `latest` = 0.6.2 (web-auth/OTP publish; 30 files,
  3.5 MB packed / 13,974,046 B unpacked, shasum `11a5c524520d32124c9566dca1328dc5aa03913f`, integrity
  `sha512-gU/J0JtaneY5S0+P1bbNmjITkup69Gqo5F0KkXs18QnDIchUpvclV35PfpUzETAaOdXfNh0FRze1hDGnuwJqbA==`); GitHub `main` =
  `c5fc6d0`, annotated tag `v0.6.2` pushed, Release `v0.6.2` created
  (`https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.6.2`). Active profile switched to
  `"opencode-prompt-fixer@0.6.2"`; `opencode plugin list` → `u-prompt-fixer 0.6.2 opencode-prompt-fixer@0.6.2`,
  `opencode plugin check` → current; Desktop 2.6.7 hot-reloaded the GUI (panel footer `v0.6.2`). **Change:** include
  `editor.Version()` in `view.Memo` keys (`customEditor` in the slot; `wordEditor`, `aiEditor`, `dictSpecEditor` in the
  panel) — «Свой вариант», dictionary fields and AI request field take focus and input again; `npm test` **54/54 PASS**.
  Publish notes: first attempt hit EOTP web-auth timeout/404; the successful auth publish happened on the user's session,
  an extra retry reported `cannot publish over the previously published versions: 0.6.2` (confirming it was live).
- **0.6.1 (previous, 2026-12-23):** npm `0.6.1` (superseded);
  30 files, 3.5 MB packed / 13,969,972 B unpacked, shasum `4b4e16a52c77018a0430e4f0c32a413ebdd01a77`, integrity
  `sha512-cbWrB5sYa23zamlmbl7Z9c/k+aTFZiOceznQpp+OXJGGuDEWmCYHoTzV1HH9eNTm0mRoQ6cjAmV7aiKzUlPFFg==`); GitHub `main` =
  `696e733`, annotated tag `v0.6.1` pushed, Release `v0.6.1` created
  (`https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.6.1`). Active profile switched to
  `"opencode-prompt-fixer@0.6.1"`; `opencode plugin list` → `u-prompt-fixer 0.6.1 opencode-prompt-fixer@0.6.1`,
  `opencode plugin check` → current. **Change:** frequency fallback for far typos — `оспики`/`осибки`/`ошпики`
  candidates include `ошибки` (top for `осибки`); `npm test` **53/53 PASS**.
- **0.6.0 (previous, 2026-12-23):** npm `0.6.0` (superseded); strict `dictionary-ru@3` + modern words + fused/context
  rules, optional `ru-extended`; GitHub tag/release `v0.6.0`.
  - npm `opencode-prompt-fixer@0.6.0` — `latest` = 0.6.0 at its time (web-auth/OTP publish 11:34Z;
  30 files, 3.5 MB packed / 13,963,989 B unpacked, shasum `1efbe3017eb84fa73ea682aa3cd9f61db308d3c8`, integrity
  `sha512-MaRaMIXwHP4Geggaa3LTma61A+zjTtDQSIDtBcukTVDfXXJezjNRgALf4hhqCQrUWn6q+WfXrFo1XEPVBVo1QQ==`); GitHub `main` =
  `bbfaa5a`, annotated tag `v0.6.0` pushed, Release `v0.6.0` created
  (`https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.6.0`). Active profile switched to
  `"opencode-prompt-fixer@0.6.0"`; `opencode plugin list` → `u-prompt-fixer 0.6.0 opencode-prompt-fixer@0.6.0`,
  `opencode plugin check` → current. **Strict dictionary:** base `dictionary-ru@3` (146,269 entries) + 274 curated
  modern words + frequency list; `лась`/`сино` flagged, `лиса`/`сено` valid; extended 575k dictionary is opt-in module
  `ru-extended` / `builtin:ru-extended`; new rules `fused_phrase` (`незнаю → не знаю`, `врятли → вряд ли`,
  `попрежнему → по-прежнему`, `вообщем → в общем`) and number-context (`они пишкт → пишут`, `он пишкт → пишет`);
  `npm test` **53/53 PASS**. Open-source review in `docs/DICTIONARIES.md` / `CREDITS.md` (Orthos ideas, rulemma,
  rusty-lang-tool, LanguageTool, RussianWordlist, Goudron optional).
- **0.5.0 (previous, 2026-12-23):** npm `0.5.0` (superseded), opt-in defaults `autoFixOnSend:false`,
  `fixAmbiguous:false`, `allowSendWithErrors:true`; GitHub tag/release `v0.5.0`.
- **0.4.0 (previous, 2026-12-23):** npm `opencode-prompt-fixer@0.4.0` (now superseded by 0.6.0); GitHub tag/release
  `v0.4.0`; shasum `b1aff68d0c65b3813ce44d0f0532b835f7b8e521`.

## Previous published state (0.3.0, 2026-12-22)

- Public GitHub repository: <https://github.com/sunpole/opencode-prompt-fixer> (`main`, MIT License; description, 12
  topics, issues, private vulnerability reporting enabled, wiki/projects off; internal notes `AGENTS.md`, `TZ.md`,
  `CONTINUE_HERE.md`, `VERSION.txt`, `package-lock.json` are kept only locally via `.git/info/exclude` / local branch
  `internal-history` and are not in the public history).
- Releases/tags: `v0.1.0`, `v0.1.1`, `v0.2.0`, **`v0.3.0`** (annotated tags + GitHub Releases, 2026-12-22).
  - `0.1.1` — honest `Найдено ошибок: N из M` counter for a truncated error list (uDesign `AUDIT-0009` / `CASE-0013`);
  - `0.2.0` — brand transliterations (`виндовс → Windows`, `опенкод → OpenCode`, `нпм → npm`, …), `-тся/-ться`
    grammar rule, better variants (up to 8, `ё`, context), custom variant + remembered custom fixes, multi-step
    undo/redo, server hook send history in memory (RPC v2 `history`), persistent side panel `Prompt Fixer`
    (Check / History / Dictionary / Settings), always-visible composer bar with «Панель» button;
  - `0.3.0` — fixed «Свой вариант» typing (no re-render on keystroke; Enter submits; press-time validation), hide the
    UI when not needed (panel header «Скрыть панель» → `Layout.ClosePanel`, command
    `Prompt Fixer: показать / скрыть панель`, `showBar` setting hides the composer bar; panel no longer forced
    `first`/`fallback`), hyphenated particles (`чтото → что-то`, `ктото → кто-то`, `както → как-то`, `гдето → где-то`,
    `когдато → когда-то`, `коечто → кое-что`), dictionary modules (`options.dictionaries`, `github:owner/repo`,
    npm packages installed from GitHub, auto-discovered data folders `.opencode/prompt-fixer-dictionaries/*`,
    `docs/DICTIONARIES.md`) and module info/errors in `status`/panel.
- npm package: [`opencode-prompt-fixer`](https://www.npmjs.com/package/opencode-prompt-fixer) — **`latest` = `0.3.0`**,
  published by the owner on 2026-12-22 at `16:39:32Z` (`versions: 0.0.0-stage, 0.1.1, 0.3.0`; `0.2.0` was never
  published; `npm publish --access public` from the agent shell stops with `EOTP`, the owner confirmed the OTP in the
  browser). Registry metadata: 25 files, 995985 B packed / 1607599 B unpacked, shasum
  `e67a008a75ee22cb2c194abff2e6d8a992f96331`. Verified with the Desktop-bundled CLI 2.6.7:
  `opencode plugin add opencode-prompt-fixer@0.3.0` → `opencode plugin list` →
  `u-prompt-fixer  0.3.0  opencode-prompt-fixer@0.3.0`, `opencode plugin check` → `u-prompt-fixer 0.3.0 (current)`.
  The global `opencode.jsonc` plugin list uses the pinned npm entry `opencode-prompt-fixer@0.3.0` instead of the local
  project path (same npm-install scheme as `opencode-model-health@1.3.3`, `opencode-go-usage-pin@1.0.4`,
  `opencode-ab-lab@0.3.5`).
- npm package `opencode-prompt-fixer@0.1.1`: previous published version (2026-12-22 `15:21:35Z`), verified in an
  isolated OpenCode profile with CLI 2.6.7 (`opencode plugin add opencode-prompt-fixer@0.1.1` → `plugin list` →
  `u-prompt-fixer  0.1.1  opencode-prompt-fixer@0.1.1`, `plugin check` → `current`).
- Install with an `opencode` CLI 2.6.6+:
  `opencode plugin add opencode-prompt-fixer@0.3.0` (npm, `latest`, published) or
  `opencode plugin add github:sunpole/opencode-prompt-fixer` / `#v0.3.0` (GitHub). GitHub installation was verified in
  an isolated profile with CLI 2.6.7 (0.1.0/0.1.1): `u-prompt-fixer` loaded, the prompt hook delivered the corrected
  prompt; npm installation of `0.1.1` was verified in an isolated profile and `0.3.0` in the active CLI profile (above).
- Local install scripts: `scripts/install.ps1` (Windows) and `scripts/install.sh` (macOS/Linux) copy the package and
  its runtime dependencies (`nspell`, `dictionary-ru`, `is-buffer`) to
  `~/.config/opencode/plugins/opencode-prompt-fixer` (`%USERPROFILE%\.config\opencode\plugins\opencode-prompt-fixer` on
  Windows). `-Uninstall` / `--uninstall` removes it. `install.ps1` verified in an isolated `XDG_CONFIG_HOME`.
- Plugin id in OpenCode: `u-prompt-fixer`; GUI plugin id: `prompt-fixer` (contract `1.22`, capability `server-rpc`);
  RPC id: `u-prompt-fixer` (`RPC_VERSION = 3` in 0.4.0: `status`, `analyze`, `resolve`, `history`, `settings`,
  `dictionaries`, `ai`; 0.3.0 had `RPC_VERSION = 2` with the first four).
- Verification record: [docs/VERIFICATION.md](docs/VERIFICATION.md); dictionary modules: [docs/DICTIONARIES.md](docs/DICTIONARIES.md).
- Automated tests for 0.4.0: `npm test` **52/52 PASS** (32 engine + 20 GUI mock-host/manifest/RPC/static guards).
- Runtime dependencies: `@opencode/plugin` (provided by the OpenCode server runtime), `nspell@^2.1.5`,
  `dictionary-ru@^3.0.0` (fallback when bundled data files are missing; both installed with the package and copied by
  the local install scripts). No new dependencies added in 0.4.0.
- Data: `data/ru-dict/ru_RU.aff` + `ru_RU.dic` (`ru-spelling-dictionary@1.0.9`, **MPL-2.0 / CC-BY-SA-3.0**, license in
  `data/ru-dict/LICENSE`, notice in `data/ru-dict/README.md`, `data/README.md`, `CREDITS.md`), `data/ru-freq.txt` (top
  30 000 Russian word forms) and `data/en-common.txt` (top 5 000 English) from FrequencyWords — **CC BY-SA 4.0**; code
  is MIT; third-party dictionary modules keep their own licenses.

## Version source of truth

`package.json` `version` is the single source of truth. `scripts/sync-version.mjs`:

- `npm run version:sync` — validates the top `CHANGELOG.md` section and writes the version to `src/core.mjs`
  (`export const VERSION = "..."`), `gui/plugin.toml` (`version = "..."`) and, if present, the local `VERSION.txt`;
- `npm run version:check` — read-only check; runs first in `npm test` and in `prepublishOnly`, so `npm publish` is
  blocked if `package.json`, `src/core.mjs`, `gui/plugin.toml`, `CHANGELOG.md` (and local `VERSION.txt`) disagree.

Release tags must be `v<version>` and match `package.json` (`version`).

## Notes on npm publishing

- Publishing requires 2FA / one-time password confirmation in the browser; the account owner runs
  `npm publish --access public` interactively in the repository folder.
- For a brand-new package name npm may briefly show a `0.0.0-stage` placeholder ("Temporary package placeholder for
  staged publishing") while the real version is being processed. Wait for `npm view opencode-prompt-fixer version` to
  return the real version; do not unpublish the placeholder. This happened for `0.1.1` and resolved within ~2 minutes.
- The README inside an already published version cannot be changed without publishing a new version; update
  README/PUBLISHING on `main` and include the corrections in the next release.

## Release steps

1. Add a `## X.Y.Z — YYYY-MM-DD` section at the top of `CHANGELOG.md`.
2. Bump `version` in `package.json` (`npm version X.Y.Z --no-git-tag-version`).
3. Run `npm run version:sync`.
4. Run `npm test` and `npm pack --dry-run`.
5. Commit, push `main`, create an annotated tag `vX.Y.Z`, push the tag, and create a GitHub Release with
   `-R sunpole/opencode-prompt-fixer --verify-tag` (`gh release create … -F notes.md`).
6. From a 2FA-authenticated terminal in the repository folder: `npm publish --access public` (`prepublishOnly` runs
   `npm test`).
7. Verify `npm view opencode-prompt-fixer version`, `npm dist-tag ls opencode-prompt-fixer`, and install the exact
   version in a clean OpenCode profile (`opencode plugin add opencode-prompt-fixer@X.Y.Z`; `opencode plugin list`
   should show `u-prompt-fixer`; check that the GUI part loads).
8. Update the "Current state" section of this file.

## Open checks (still relevant for validation claims)

- [x] Visual confirmation in OpenCode Desktop 2.6.6 (0.4.0, 23.12.2026): live window hot-reloaded local 0.4.0; permission
      «Включить плагин Prompt Fixer?» approved; bar `ИИ`/`Панель` + `Найдено ошибок: 2`; error card/list/undo; panel
      tabs Проверка/История/Словарь/ИИ/Настройки; Dictionary shows `hunspell · bundled · 575484`
      (`ru-spelling-dictionary@1.0.9`) + add-files/folder/module controls; AI preset «Что не так с промптом?» answered,
      «Заменить промпт» replaced the draft and «Вернуть как было» restored it; Settings send switches show ON/ON/OFF.
      Desktop blocked-send error screen verified live on 23.12.2026 with npm-cached 0.4.0 and project config
      `autoFixOnSend:true, fixAmbiguous:true, allowSendWithErrors:false`: toast/notice «При отправке исправлено: 80»,
      timeline `Checking delivery · server error`, log `Prompt Fixer: 80 issue(s) remain after auto-fix`; settings
      switches toggled via UI (RPC `settings`) and restored afterwards; test tabs closed.
- [x] Commit/push `feat/0.4.0-smart-send` → `main`, tag `v0.4.0`, GitHub Release, `npm publish --access public` (2FA):
      done 2026-12-23; npm `opencode-prompt-fixer@0.4.0` (`latest` = 0.4.0), shasum `b1aff68d0c65b3813ce44d0f0532b835f7b8e521`;
      `opencode plugin list` → `u-prompt-fixer 0.4.0 opencode-prompt-fixer@0.4.0`, `plugin check` → current.
- [ ] Visual confirmation in OpenCode Desktop 2.6.6+ (0.3.0): reload the window; check the custom variant field accepts
      typing (focus kept, Enter applies), «Применить свой» / «Запомнить» work, «Скрыть панель» closes the side panel,
      command `Prompt Fixer: показать / скрыть панель` toggles it, `showBar` toggle hides/returns the composer bar,
      `чтото → что-то` is the top candidate, loaded dictionaries appear on the Check tab.
- [x] Owner published `0.3.0` to npm (2FA) on 2026-12-22 at `16:39:32Z`; `opencode plugin add
      opencode-prompt-fixer@0.3.0` verified (`u-prompt-fixer 0.3.0`, `plugin check` current); the published `0.1.1`
      predates 0.2.0/0.3.0 and `0.2.0` was never published.
- [ ] `scripts/install.sh` on macOS/Linux (only `install.ps1` was exercised on Windows in an isolated `XDG_CONFIG_HOME`).
- [ ] Compatibility with the then-current OpenCode Desktop / server release on each release (0.3.0 RPC verified
      against OpenCode 2.6.6 server and CLI 2.6.7; Desktop window itself — UNKNOWN).
- [ ] Optional: measure Prompt Fixer with AB Lab in a separate experiment (`testedPlugins: ["opencode-prompt-fixer@0.3.0"]`
      in `.opencode/ab-lab.jsonc`, not installed globally) to see whether prompt cleanup changes token use or quality.
