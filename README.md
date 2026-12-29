# Prompt Fixer

Proofreads Russian, English and Chinese prompts before they are sent in OpenCode Desktop: typos, keyboard layout, brand transliterations, hyphenated particles, fused phrases, `-тся/-ться`, spacing and punctuation — with a review panel, opt-in auto-fix and an AI prompt assistant. It is an unofficial OpenCode V2 server plugin + OpenCode Desktop GUI plugin (GUI contract `1.22`); OpenCode Desktop is developed by the OpenCode team ([opencode.ai](https://opencode.ai)), and this plugin is not affiliated with or endorsed by it.

[![npm](https://img.shields.io/npm/v/opencode-prompt-fixer.svg)](https://www.npmjs.com/package/opencode-prompt-fixer) [![license](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-68%2F68-brightgreen)](PUBLISHING.md) [![Telegram](https://img.shields.io/badge/Telegram-@SunPole-26A5E4?logo=telegram&logoColor=white)](https://t.me/SunPole)

**English** · [Русский](README.ru.md) · [中文](README.zh.md)

## Why use it

- **Catches mistakes before sending:** strict Russian dictionary (`dictionary-ru`) + curated IT/AI vocabulary, English spelling via `dictionary-en` + tech vocabulary (`data/en-tech.txt`), Chinese typos + jieba word list (`data/zh-dict.txt`), keyboard layout, brand transliterations, hyphenated particles, fused phrases, misplaced spaces, `-тся/-ться`, spacing and punctuation. Code, URLs, paths, @mentions and e-mail are never touched.
- **Safe by default:** the plugin only checks and shows findings — `autoFixOnSend: false`, `fixAmbiguous: false`, `allowSendWithErrors: true`; nothing is rewritten or blocked unless you enable it.
- **Dictionaries and third-party checks in one place:** connect Hunspell `.aff`+`.dic`, `.txt`/`.json` word lists and `.mjs/.js/.cjs` checkers from files, a folder, npm or `github:` in the Dictionary tab; optional `ru-extended` dictionary; project modules are auto-discovered.
- **AI assistant and one-click AI fix:** the AI tab takes a request or a quick preset and sends the prompt via OpenCode `experimental.generate.text`; the brain icon applies "fix errors and spelling" immediately. Automatic fallback tries the composer model first, then paid OpenCode models, a suitable free model, other connected models and finally VPN-prone providers.
- **Works in a new chat:** the strip and panel are available before the first message; review issues one by one, fix all, type a custom variant, undo/redo arrows, Ask/Auto modes for ambiguous spots, hide the bar or side panel. Complete interface in English, Russian and Simplified Chinese.

## Quick start

Requirements: OpenCode Desktop 2.6.6+ (GUI contract `1.22`) or OpenCode server 2.6.6+; Node.js 20+ only for tests and local development. Plugin code never calls the network; only OpenCode calls the model when the AI assistant, AI quick fix or Auto mode asks for it.

1. **GitHub (0.9.0):** `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.9.0` (without the tag, the latest `main` is installed).
2. **npm (0.9.0):** `opencode plugin add opencode-prompt-fixer@0.9.0`. Check with `opencode plugin list` (`u-prompt-fixer 0.9.0 opencode-prompt-fixer@0.9.0`) and `opencode plugin check` (`current`).
3. **Local checkout:** `git clone`, `npm install`, then `./scripts/install.ps1` (Windows) or `sh scripts/install.sh` (macOS/Linux) — copies `src`, `gui`, `data` (including optional `data/ru-dict/`), `package.json` and runtime dependencies (`nspell`, `dictionary-ru`, `dictionary-en`, `is-buffer`) into `~/.config/opencode/plugins/opencode-prompt-fixer`. Or add the project folder to `plugins` in `~/.config/opencode/opencode.jsonc` after `npm install`. Remove any duplicate `opencode plugin add` entry.
4. OpenCode reloads server plugins itself; the GUI panel in an open Desktop window may need a window reload. Approve the GUI part of Prompt Fixer in Desktop when asked (it requests only `server-rpc`).

## Features

- **Russian engine:** `dictionary-ru@3` (146,269 entries) + curated modern vocabulary (274 forms) + frequency reranking, keyboard-aware edits, `ё` variants, up to 8 candidates; fused phrases, misplaced spaces in phrases, brand transliterations, `-тся/-ться`, hyphenated particles, keyboard layout, glued/split and repeated words, spacing and punctuation; custom variants and per-project replacements `.opencode/prompt-fixer-words.txt`.
- **English and Chinese (0.8.0):** `dictionary-en@4.0.0` (~49,568 words) + `data/en-tech.txt`; `data/zh-dict.txt` (349,040 jieba words) and `data/zh-typos.txt` (112 entries); `en_spelling`, repeated words, `zh_typo`, `zh_punctuation`, `zh_spacing`, `word_join`; code and identifier protection.
- **Dictionary tab:** bundled and third-party dictionaries/checkers, kind/source/word count, RU/EN/ZH counters, load errors, Add files/folder, Connect module, Disable/Enable/Remove; KOI8-R and Windows-1251 dictionaries are converted to UTF-8 automatically.
- **AI prompt assistant + fallback (0.9.0):** presets or a custom request, one-click brain-icon fix, AI tab shows which model answered, `usedModel`, `fallback`, `attempted`, `vpnHint`, localized VPN hint when OpenAI/Google fail; attempts are bounded and provider-wide limits skip the rest of that provider class.
- **Interface and privacy:** RPC `u-prompt-fixer` version 3, undo/redo, strict acceptance and subagents; local operation, no network calls from plugin code, no child processes, no `eval`; no personal data is sent.

Detailed technical reference: [docs/FEATURES.md](docs/FEATURES.md).

## Settings and detailed documentation

All options are optional; defaults shown. Project `.opencode/prompt-fixer-config.json` overrides them for its project.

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

- `autoFixOnSend` (default `false`) — auto-fix findings in the `prompt` hook; enable consciously.
- `fixAmbiguous` (default `false`) — also fix ambiguous findings on send.
- `allowSendWithErrors` (default `true`) — allow sending when findings remain; set `false` together with `autoFixOnSend: true` to block sending with unfixed errors.
- `preload` (default `true`) — warm up the dictionary 4 s after plugin load.
- `customFixes` — array `[{ "from": "виндовс", "to": "Windows" }]` for the server side.
- `dictionaries` — extra modules (≤ 10): npm packages, `github:owner/repo`, project-relative or absolute paths to JS modules; project folders `.opencode/prompt-fixer-dictionaries/<name>/` are picked up automatically.

Documentation: [docs/FEATURES.md](docs/FEATURES.md) · [docs/DICTIONARIES.md](docs/DICTIONARIES.md) · [docs/COMMUNITY_DICTIONARY.md](docs/COMMUNITY_DICTIONARY.md) · [docs/LOCALIZATION.md](docs/LOCALIZATION.md) · [docs/SUBAGENTS.md](docs/SUBAGENTS.md) · [docs/VERIFICATION.md](docs/VERIFICATION.md) · [docs/MEDIA.md](docs/MEDIA.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [PUBLISHING.md](PUBLISHING.md).

## Verified capabilities and limitations

**Status:** public repository, version 0.9.0, MIT License. Released on GitHub and npm: tag/release `v0.9.0` (target `7b17051`) and npm `latest` = `opencode-prompt-fixer@0.9.0` (published 2026-12-26; 41 files, 18,432,874 B unpacked). Automated tests: **68/68 PASS** (`npm test`: 36 engine + 24 GUI + 8 fallback).

- **Supported languages:** Russian (dictionary `dictionary-ru@3`, curated vocabulary, RU UI), English (spelling `dictionary-en@4.0.0` + tech vocabulary since 0.8.0, EN UI), Simplified Chinese (typos and jieba word list since 0.8.0, ZH UI). Optional extended Russian Hunspell dictionary `ru-extended` is connected manually and is not enabled by default; third-party dictionaries keep their own licenses and quality.
- **Verified:** engine and GUI tests, live checks of OpenCode 0.9.0 (`ai`, `resolve`, model fallback across connected providers, Command Code priority), and mock tests for 0.7.0–0.8.0 are recorded in [docs/VERIFICATION.md](docs/VERIFICATION.md). Live Desktop visual check of 0.9.0 is still **UNKNOWN** — the open Desktop window must be reloaded/approved by the owner; the GUI contract is covered by mock-host tests, and earlier live Desktop visual checks (0.4.0, 0.6.x) are recorded there.
- **Limitations:** auto-fix and send blocking are opt-in; ambiguous findings are suggestions unless `fixAmbiguous` is enabled; AI assistant and one-click fix require a connected model and may fail when providers are geo-blocked (a VPN hint is shown); third-party check modules and dictionaries are user-supplied; the plugin does not translate, rewrite meaning or check languages other than Russian, English and Chinese.
- **Privacy:** plugin code makes no network calls and spawns no child processes; only OpenCode calls the model when AI features are used; code blocks, URLs, paths, @mentions, slash commands, identifiers and e-mail are never touched.

## Other sunpole plugins

| Plugin | What it does | GitHub | npm |
|---|---|---|---|
| **Model Health** | Live model health, prices and availability in an OpenCode Desktop side panel | [sunpole/opencode-model-health](https://github.com/sunpole/opencode-model-health) | [opencode-model-health](https://www.npmjs.com/package/opencode-model-health) |
| **Go Usage Pin** | Pinned usage limits bar (OpenCode Go / CommandCode / ChatGPT via the official Codex CLI) with accurate threshold alerts | [sunpole/opencode-go-usage-pin](https://github.com/sunpole/opencode-go-usage-pin) | [opencode-go-usage-pin](https://www.npmjs.com/package/opencode-go-usage-pin) |
| **AB Lab** | A/B measurement of OpenCode optimization plugins on real projects: local logs, AI-readable report, CLI and MCP | [sunpole/opencode-ab-lab](https://github.com/sunpole/opencode-ab-lab) | [opencode-ab-lab](https://www.npmjs.com/package/opencode-ab-lab) |
| **Prompt Fixer** | Proofreads Russian, English and Chinese prompts before sending: typos, keyboard layout, spacing and punctuation, with a review panel | [sunpole/opencode-prompt-fixer](https://github.com/sunpole/opencode-prompt-fixer) | [opencode-prompt-fixer](https://www.npmjs.com/package/opencode-prompt-fixer) |

## Authorship, license and contacts

- **Author and maintainer:** **Anton Magomedov (sunpole)** — [@sunpole](https://github.com/sunpole).
- **License:** [MIT](LICENSE). Data and third-party dictionaries keep their licenses: `dictionary-ru` (BSD-3-Clause), `dictionary-en@4.0.0` (MIT AND BSD), `ru-spelling-dictionary` (MPL-2.0, data CC BY-SA 3.0), jieba word list (MIT), FrequencyWords (CC BY-SA 4.0), `nspell` (MIT); see [CREDITS.md](CREDITS.md) and [docs/FEATURES.md](docs/FEATURES.md#license-and-data).
- **Contacts:** GitHub Issues in this repository · Telegram [@SunPole](https://t.me/SunPole).
- **Contributing and security:** [CONTRIBUTING.md](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [SECURITY.md](SECURITY.md).
- [Plugin standard](docs/PLUGIN_STANDARD.md) v2.0.
