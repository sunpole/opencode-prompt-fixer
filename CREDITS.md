# Credits

## Author and maintainer

- **Anton Mahomedov (sunpole)** — [github.com/sunpole](https://github.com/sunpole) · Telegram [@SunPole](https://t.me/SunPole)

- **OpenCode** — the plugin host ([opencode.ai](https://opencode.ai), [anomalyco/opencode](https://github.com/anomalyco/opencode)); this plugin uses `@opencode/plugin` (server part) and the OpenCode Desktop GUI plugin contract 1.22.
- **[dictionary-ru](https://github.com/wooorm/dictionaries)** by Titus Wormer (MIT wrapper; Russian dictionary data BSD-3-Clause, originally from LibreOffice dictionaries) — strict base Russian spelling dictionary (`dictionary-ru@3`, 146,269 entries).
- **[dictionary-en](https://github.com/wooorm/dictionaries/tree/main/dictionaries/en)** v4.0.0 by Titus Wormer (MIT AND BSD; data from wordlist.aspell.net via `wooorm/dictionaries`) — English Hunspell dictionary used for English spelling checks and suggestions (`en_spelling` rule, ~49.5k entries, plus curated `data/en-tech.txt`).
- **[fxsjy/jieba](https://github.com/fxsjy/jieba)** (MIT, copyright © 2013 Sun Junyi) — `data/zh-dict.txt` (349,040 Chinese words with frequencies, entries with Chinese characters extracted from jieba's `dict.txt`) used for Chinese word segmentation, repeated-word and space-split-word checks; curated `data/zh-typos.txt` common Simplified Chinese typo dictionary is maintained in this repository.
- **[ru-spelling-dictionary](https://github.com/Goudron/ru-spelling-dictionary)** v1.0.9 by Valery Ledovskoy (packaging/wrapper; dictionary data **MPL-2.0**, derived in part from OpenCorpora **CC BY-SA 3.0**) — optional extended Russian Hunspell dictionary `ru-extended` (`data/ru-dict/ru_RU.aff`, `ru_RU.dic`; KOI8-R converted to UTF-8, see `data/ru-dict/README.md` and `data/ru-dict/LICENSE`); not loaded by default.
- **[Orthos](https://github.com/xa9e/orthos)** by xa9e (AGPL-3.0) — open-source rule-first Russian proofreading engine; only public ideas/examples of fused-word rules and number-context hints were used for our own implementation in `src/core.mjs`, no code copied.
- **[rulemma](https://github.com/DimaKorshikov/rulemma)** by DimaKorshikov (MIT; OpenCorpora-derived tables CC BY-SA 3.0) — lemmatizer/morph analyzer reviewed as a candidate for future agreement checks; not bundled in 0.6.0.
- **[LanguageTool](https://github.com/languagetool-org/languagetool)** (LGPL-2.1) and **[rusty-lang-tool](https://github.com/KaiErikNiermann/rusty-lang-tool)** (Apache-2.0/MIT code, LGPL-2.1 LanguageTool data) — reviewed; require Java/process or a WIP English-oriented WASM build, so not bundled (can be wrapped as an external user checker module).
- **[RussianWordlist](https://github.com/quadripartite/RussianWordlist)** — reviewed; has no license file, so not bundled.
- **[nspell](https://github.com/wooorm/nspell)** by Titus Wormer (MIT) — Hunspell-compatible checks and suggestions in plain JavaScript.
- **[FrequencyWords](https://github.com/hermitdave/FrequencyWords)** by hermitdave (code MIT, list content CC BY-SA 4.0) — Russian and English frequency lists used only for ranking candidates and boosting hyphen particles.
- **OpenCode plugin community** — earlier prompt spell-checking plugins (`opencode-harper`, `OpenCode-spellcheck`, `opencode-quill`, `dygit`, `better-prompt`, `grammar-forge`) were reviewed for ideas; none was copied, and none combines a stock OpenCode Desktop composer panel with Russian typo, layout and punctuation fixes.
