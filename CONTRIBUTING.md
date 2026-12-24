# Contributing to Prompt Fixer

## Ways to help

- Report bugs and propose ideas via [GitHub Issues](https://github.com/sunpole/opencode-prompt-fixer/issues); never post prompts containing secrets, personal data or private project contents.
- Improve Russian spelling/layout/punctuation/spaced-phrase rules and tests; keep protected regions (code, URLs, paths, mentions, e-mail) untouched.
- Improve the OpenCode Desktop panel and locales (`gui/locales/en.json`, `gui/locales/ru.json`, `gui/locales/zh.json`), preserving the `server-rpc`-only GUI contract.
- Review documentation, examples and installation instructions in English (`README.md`), Russian (`README.ru.md`) or Chinese (`README.zh.md`).

## Development

Requirements: Node.js 20+, OpenCode Desktop 2.6.6+ for GUI checks, bundled OpenCode CLI 2.6.6+ for plugin commands.

```sh
git clone https://github.com/sunpole/opencode-prompt-fixer.git
cd opencode-prompt-fixer
npm install
npm test          # version check + test/core.test.mjs + test/gui.test.mjs; currently 57/57 PASS
```

Try changes locally:

- `./scripts/install.ps1` (Windows) or `sh scripts/install.sh` (macOS/Linux) copies the plugin and runtime dependencies into the OpenCode plugins folder. Remove any `opencode plugin add` entry for the same plugin to avoid loading it twice.
- Or add the checkout folder to `plugins` in the global `opencode.jsonc` while developing.

## Project layout

- `src/core.mjs` — proofreading engine (spelling, keyboard layout, brands, `-тся/-ться`, particles, punctuation, protected regions).
- `src/dictionary.mjs` — dictionary loading and project/npm dictionary modules.
- `src/rpc-contract.mjs`, `src/rpc.ts`, `src/index.ts` — OpenCode V2 server plugin, RPC v2, hook `prompt`.
- `gui/init.js`, `gui/plugin.toml`, `gui/locales/*.json` — OpenCode Desktop GUI plugin (contract `1.22`, `server-rpc` only) with English/Russian/Simplified Chinese catalogs (equal key sets).
- `data/` — Russian/English frequency lists; `test/` — Node tests (`core` and mock GUI host).

## Guidelines

- Add regression tests for core fixes in `test/core.test.mjs` and GUI behavior in `test/gui.test.mjs`.
- Keep prompt text private: no logging/writing prompts to disk; no network calls, child processes or `eval` in plugin code.
- Keep changes small and focused; preserve existing behavior unless the change is intentional and documented.
- Update `CHANGELOG.md` for user-visible changes; sync versions only through the documented release flow.
- Never commit secrets, `.env`, tokens, private prompts, personal data or raw logs with user text.

## Versioning and release

`package.json` is the single source of truth for the version.

1. Add `## X.Y.Z - YYYY-MM-DD` to the top of `CHANGELOG.md`.
2. Bump `package.json` (`npm version X.Y.Z --no-git-tag-version`).
3. Run `npm run version:sync` (updates `gui/plugin.toml` and version references).
4. Run `npm test` and `npm pack --dry-run`.
5. Commit, push `main`, tag `vX.Y.Z`, push the tag, create a GitHub Release, then the owner runs `npm publish --access public` with browser 2FA.

## Pull request checklist

- [ ] `npm test` passes.
- [ ] User-visible changes: `CHANGELOG.md` section added and version synced.
- [ ] Locales match in `en.json`, `ru.json` and `zh.json` (same key set, placeholders intact); subagent translation reviews are recorded in `docs/LOCALIZATION.md`.
- [ ] No network/process/eval additions; privacy limits preserved.
- [ ] No secrets, private prompts or unrelated formatting churn.
- [ ] Manual check described (or explicitly not performed, with reason).

## Contacts and standard

- Questions and ideas: GitHub Issues; Telegram [@SunPole](https://t.me/SunPole).
- Security reports: follow [SECURITY.md](SECURITY.md).
- Maintainer: [@sunpole](https://github.com/sunpole).
- Presentation/release rules: [docs/PLUGIN_STANDARD.md](docs/PLUGIN_STANDARD.md).

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE). Frequency lists and dictionaries keep their own licenses (see `CREDITS.md`).
