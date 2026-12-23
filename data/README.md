# Data files

- `ru-dict/ru_RU.aff`, `ru-dict/ru_RU.dic` — optional extended Russian Hunspell dictionary
  **ru-spelling-dictionary v1.0.9** (`ru-extended` module) from [Goudron/ru-spelling-dictionary](https://github.com/Goudron/ru-spelling-dictionary)
  (575,484 entries; **MPL-2.0**, see `ru-dict/LICENSE`; data also derived from OpenCorpora, **CC BY-SA 3.0**).
  The upstream files are KOI8-R; this copy was converted to UTF-8 and `SET KOI8-R` was changed to `SET UTF-8` without
  changing entries (see `ru-dict/README.md` for original hashes and notes). It is NOT the default base since 0.6.0
  (too permissive: accepted rare words/names like `лась`, `сино`); the default base is `dictionary-ru@3` from npm plus
  the curated modern word list in `src/core.mjs`. Connect `ru-extended` manually in the Dictionary tab if broader
  coverage is wanted.
- `ru-freq.txt` — top 30 000 Russian word forms with corpus frequencies, derived from
  [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (`content/2018/ru/ru_50k.txt`,
  generated from OpenSubtitles 2018). The list content is licensed under **CC BY-SA 4.0**; attribution is kept here and in `CREDITS.md`.
  It is used only to rerank correction candidates (more frequent words win ties) and to boost hyphen-particle candidates
  present in real text (`что-то`, `кто-то`, …).
- `en-common.txt` — top 5 000 English word forms with frequencies, from the same repository
  (`content/2018/en/en_50k.txt`, CC BY-SA 4.0). Used to avoid "correcting" real English words and to detect
  English words typed while the Russian keyboard layout is on.

The plugin code itself is MIT-licensed; the dictionary files remain MPL-2.0 / CC BY-SA 3.0 and the two frequency files
remain CC BY-SA 4.0. Third-party `dictionary-ru` (BSD-3-Clause) is kept only as a fallback when the bundled files are
missing.
