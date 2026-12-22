# Publication checklist — Prompt Fixer

## Current state (2026-12-22)

- Public GitHub repository: <https://github.com/sunpole/opencode-prompt-fixer> (`main`, single public root commit
  `bea2e8e`, MIT License; description, 12 topics, issues, private vulnerability reporting enabled, wiki/projects off;
  internal notes `AGENTS.md`, `TZ.md`, `CONTINUE_HERE.md`, `VERSION.txt` are kept only locally and are not in the
  public history).
- Releases/tags: `v0.1.0` and `v0.1.1` (annotated tags + GitHub Releases, 2026-12-22; 0.1.1 fixes the truncated error-list counter: `Найдено ошибок: N из M`, uDesign `AUDIT-0009` / `CASE-0013`).
- npm package: **not published yet** — `npm publish --access public` on 2026-12-22 from the agent shell stopped with
  `EOTP` ("This operation requires a one-time password", browser authentication), so nothing was created in the
  registry (`npm view opencode-prompt-fixer version` → 404; the name `opencode-prompt-fixer` is free). The **0.1.1**
  tarball is ready (see `npm pack --dry-run` after the version bump). **Owner action:** in
  `E:\!CODE_CLUB\2026\060_opencode-prompt-fixer` run `npm publish --access public` and confirm the one-time password
  in the browser, then check `npm view opencode-prompt-fixer version` → `0.1.1` and
  `opencode plugin add opencode-prompt-fixer@0.1.1`; after that mark this section as published and remove the
  "pending" notes from README.
- Install with an `opencode` CLI 2.6.6+:
  `opencode plugin add github:sunpole/opencode-prompt-fixer` (GitHub; pin `#v0.1.1`) — **verified** in an isolated
  profile with the Desktop-bundled CLI 2.6.7 (see below; the run used commit `bea2e8e`, version 0.1.0); `opencode plugin add opencode-prompt-fixer@0.1.1` (npm)
  becomes available after the owner's publish.
- Isolated-profile run (2026-12-22, `F:\SYSTEM_DATA_WIN11\Temp\opencode\pf-iso-gh`, temp `USERPROFILE`/`XDG_*`/
  `APPDATA`/`LOCALAPPDATA`, `opencode service set port 28995`, bundled CLI 2.6.7):
  `opencode plugin add github:sunpole/opencode-prompt-fixer` → "installed and added to …\config\opencode\opencode.json";
  after the service started, `opencode plugin list` → `u-prompt-fixer  bea2e8e  github:sunpole/opencode-prompt-fixer`
  and `opencode plugin check` → `u-prompt-fixer bea2e8e (current)`; `opencode run "превет ,как дела? Повтори моё
  сообщение дословно."` in that profile → the model received the already corrected text
  "привет, как дела? Повтори моё сообщение дословно." (prompt hook active, dictionary and `nspell`/`dictionary-ru`
  installed by the package manager from the package dependencies); the isolated service was stopped afterwards.
- Local install scripts: `scripts/install.ps1` (Windows) and `scripts/install.sh` (macOS/Linux) copy the package and
  its runtime dependencies (`nspell`, `dictionary-ru`, `is-buffer`) to `~/.config/opencode/plugins/opencode-prompt-fixer`
  (`%USERPROFILE%\.config\opencode\plugins\opencode-prompt-fixer` on Windows). `-Uninstall` / `--uninstall` removes it.
- Plugin id in OpenCode: `u-prompt-fixer`; GUI plugin id: `prompt-fixer` (contract `1.22`, capability `server-rpc`);
  RPC id: `u-prompt-fixer` (`RPC_VERSION = 1`: `status`, `analyze`, `resolve`).
- Verification record: [docs/VERIFICATION.md](docs/VERIFICATION.md).
- Automated tests for 0.1.1: `npm test` 30/30 PASS (21 engine + 9 GUI mock-host; the new test checks the truncated list counter `Найдено ошибок: N из M` and `… и ещё K`).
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

- Publishing may require 2FA / one-time password confirmation in the browser; the account owner can run
  `npm publish --access public` interactively in the repository folder.
- For a brand-new package name npm may briefly show a `0.0.0-stage` placeholder ("Temporary package placeholder for
  staged publishing") while the real version is being processed. Wait for `npm view opencode-prompt-fixer version` to
  return the real version; do not unpublish the placeholder.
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
   should show `u-prompt-fixer`; check that the GUI part loads and asks for approval).
8. Update the "Current state" section of this file.

## Open checks (still relevant for validation claims)

- [ ] Visual confirmation in the OpenCode Desktop 2.6.6+ window: approve the GUI part (`server-rpc`), type a phrase
      with a typo and a missing comma above the composer, try «Разобрать», candidate buttons, «Применить»,
      «Пропустить», «В словарь», «Исправить всё», «Вернуть как было», and the «Спрашивать / Авто» switch.
- [ ] `scripts/install.sh` on macOS/Linux (only `install.ps1` was exercised on Windows in an isolated `XDG_CONFIG_HOME`).
- [ ] Compatibility with the then-current OpenCode Desktop / server release on each release (verified against
      OpenCode 2.6.6 server + Desktop and CLI 2.6.6/2.6.7 for 0.1.0/0.1.1).
- [ ] Rule coverage beyond v0.1: gender/case agreement, «тся/ться», participles and complex clauses are intentionally
      not checked; see README limits.
- [ ] Optional: measure Prompt Fixer with AB Lab in a separate experiment (`testedPlugins: ["opencode-prompt-fixer@0.1.1"]`
      in `.opencode/ab-lab.jsonc`, not installed globally) to see whether prompt cleanup changes token use or quality.
