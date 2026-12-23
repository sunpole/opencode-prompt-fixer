# Credits

## Author and maintainer

- **Anton Mahomedov (sunpole)** — [github.com/sunpole](https://github.com/sunpole) · Telegram [@SunPole](https://t.me/SunPole)

- **OpenCode** — the plugin host ([opencode.ai](https://opencode.ai), [anomalyco/opencode](https://github.com/anomalyco/opencode)); this plugin uses `@opencode/plugin` (server part) and the OpenCode Desktop GUI plugin contract 1.22.
- **[ru-spelling-dictionary](https://github.com/Goudron/ru-spelling-dictionary)** v1.0.9 by Valery Ledovskoy (packaging/wrapper; dictionary data **MPL-2.0**, derived in part from OpenCorpora **CC BY-SA 3.0**) — bundled modern Russian Hunspell dictionary (`data/ru-dict/ru_RU.aff`, `ru_RU.dic`; KOI8-R converted to UTF-8, see `data/ru-dict/README.md` and `data/ru-dict/LICENSE`).
- **[OpenCorpora](https://opencorpora.org/)** — Russian morphological dictionary, CC BY-SA 3.0 (source data for part of the bundled dictionary).
- **[dictionary-ru](https://github.com/wooorm/dictionaries)** by Titus Wormer (MIT wrapper; Russian dictionary data BSD-3-Clause, originally from LibreOffice dictionaries) — fallback Russian spelling dictionary when bundled data files are missing.
- **[LibreOffice/dictionaries](https://github.com/LibreOffice/dictionaries)** — original source of `dictionary-ru` (BSD-3-Clause).
- **[nspell](https://github.com/wooorm/nspell)** by Titus Wormer (MIT) — Hunspell-compatible checks and suggestions in plain JavaScript.
- **[FrequencyWords](https://github.com/hermitdave/FrequencyWords)** by hermitdave (code MIT, list content CC BY-SA 4.0) — Russian and English frequency lists used only for ranking candidates and boosting hyphen particles.
- **OpenCode plugin community** — earlier prompt spell-checking plugins (`opencode-harper`, `OpenCode-spellcheck`, `opencode-quill`, `dygit`, `better-prompt`, `grammar-forge`) were reviewed for ideas; none was copied, and none combines a stock OpenCode Desktop composer panel with Russian typo, layout and punctuation fixes.
