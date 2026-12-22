# Publication checklist — Prompt Fixer

## Current state (2026-12-22)

- Public GitHub repository: <https://github.com/sunpole/opencode-prompt-fixer> (`main`, MIT License; description, 12
  topics, issues, private vulnerability reporting enabled, wiki/projects off; internal notes `AGENTS.md`, `TZ.md`,
  `CONTINUE_HERE.md`, `VERSION.txt`, `package-lock.json` are kept only locally via `.git/info/exclude` / local branch
  `internal-history` and are not in the public history).
- Releases/tags: `v0.1.0`, `v0.1.1`, **`v0.2.0`** (annotated tags + GitHub Releases, 2026-12-22).
  - `0.1.1` — honest `Найдено ошибок: N из M` counter for a truncated error list (uDesign `AUDIT-0009` / `CASE-0013`);
  - `0.2.0` — brand transliterations (`виндовс → Windows`, `опенкод → OpenCode`, `нпм → npm`, …), `-тся/-ться`
    grammar rule, better variants (up to 8, `ё`, context), custom variant + remembered custom fixes, multi-step
    undo/redo, server hook send history in memory (RPC v2 `history`), persistent side panel `Prompt Fixer`
    (Check / History / Dictionary / Settings), always-visible composer bar with «Панель» button.
- npm package: [`opencode-prompt-fixer@0.1.1`](https://www.npmjs.com/package/opencode-prompt-fixer) **published** by the
  owner on 2026-12-22 (`created 15:19:58Z` placeholder `0.0.0-stage`, real `0.1.1` at `15:21:35Z`; `latest` = `0.1.1`).
  Verified in an isolated OpenCode profile with the Desktop-bundled CLI 2.6.7: `opencode plugin add
  opencode-prompt-fixer@0.1.1` → `opencode plugin list` → `u-prompt-fixer  0.1.1  opencode-prompt-fixer@0.1.1`,
  `opencode plugin check` → `u-prompt-fixer 0.1.1 (current)`.
- npm package `opencode-prompt-fixer@0.2.0`: **prepared, not published yet** — `npm publish --access public` from
  the agent shell stops with `EOTP` (one-time password in the browser), registry still shows `0.1.1` as `latest`
  (`versions: 0.0.0-stage, 0.1.1`). Tarball `npm pack --dry-run`: 22 files, 281 278 B packed / 867 973 B unpacked,
  shasum `464b637dde2b6c006de491d8d7541d5729273e56`. **Owner action:**
  `cd E:\!CODE_CLUB\2026\060_opencode-prompt-fixer; npm publish --access public` and confirm the one-time password in
  the browser, then `npm view opencode-prompt-fixer version` → `0.2.0`, `opencode plugin add
  opencode-prompt-fixer@0.2.0`; update this section and README afterwards. (The previous `npm publish` attempts
  from the agent shell stop with `EOTP` — publishing needs the owner's 2FA browser confirmation.)
- Install with an `opencode` CLI 2.6.6+:
  `opencode plugin add opencode-prompt-fixer@0.1.1` (npm, published) or
  `opencode plugin add github:sunpole/opencode-prompt-fixer` / `#v0.2.0` (GitHub). GitHub installation was verified in
  an isolated profile with CLI 2.6.7 (0.1.0/0.1.1): `u-prompt-fixer` loaded, the prompt hook delivered the corrected
  prompt; npm installation of `0.1.1` was verified in an isolated profile (see above).
- Local install scripts: `scripts/install.ps1` (Windows) and `scripts/install.sh` (macOS/Linux) copy the package and
  its runtime dependencies (`nspell`, `dictionary-ru`, `is-buffer`) to
  `~/.config/opencode/plugins/opencode-prompt-fixer` (`%USERPROFILE%\.config\opencode\plugins\opencode-prompt-fixer` on
  Windows). `-Uninstall` / `--uninstall` removes it. `install.ps1` verified in an isolated `XDG_CONFIG_HOME`.
- Plugin id in OpenCode: `u-prompt-fixer`; GUI plugin id: `prompt-fixer` (contract `1.22`, capability `server-rpc`);
  RPC id: `u-prompt-fixer` (`RPC_VERSION = 2`: `status`, `analyze`, `resolve`, `history`).
- Verification record: [docs/VERIFICATION.md](docs/VERIFICATION.md).
- Automated tests for 0.2.0: `npm test` **40/40 PASS** (25 engine + 15 GUI mock-host/manifest/RPC/static guards).
- Runtime dependencies: `@opencode/plugin` (provided by the OpenCode server runtime), `nspell@^2.1.5`,
  `dictionary-ru@^3.0.0` (both installed with the package; the local install scripts copy them explicitly).
- Data: `data/ru-freq.txt` (top 30 000 Russian word forms) and `data/en-common.txt` (top 5 000 English) from
  FrequencyWords — **CC BY-SA 4.0**, notice kept in `data/README.md` and `CREDITS.md`; code is MIT.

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

- [ ] Visual confirmation in the OpenCode Desktop 2.6.6+ window of 0.2.0: reload the window, check the always-visible
      composer bar with «Панель», the side panel tabs `Проверка / История / Словарь / Настройки`, «Свой вариант» input +
      «Применить свой» / «Запомнить», multi-step «Отменить / Повторить», restored original text after a send auto-fix.
- [ ] `scripts/install.sh` on macOS/Linux (only `install.ps1` was exercised on Windows in an isolated `XDG_CONFIG_HOME`).
- [ ] Compatibility with the then-current OpenCode Desktop / server release on each release (0.2.0 RPC verified
      against OpenCode 2.6.6 server and CLI 2.6.7; Desktop window itself — UNKNOWN).
- [ ] Owner publishes `0.2.0` to npm (2FA), verifies `opencode plugin add opencode-prompt-fixer@0.2.0`, and updates the
      "Current state" section; the published `0.1.1` predates the 0.2.0 features.
- [ ] Optional: measure Prompt Fixer with AB Lab in a separate experiment (`testedPlugins: ["opencode-prompt-fixer@0.2.0"]`
      in `.opencode/ab-lab.jsonc`, not installed globally) to see whether prompt cleanup changes token use or quality.
