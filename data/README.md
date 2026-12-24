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
- `en-tech.txt` — curated modern English/software/AI vocabulary accepted in addition to `dictionary-en` (one word per
  line, project-maintained, MIT). Keeps technical prose (`opencode`, `npm`, `const`, `async`, `webhook`, …) from being
  flagged as typos.
- `zh-dict.txt` — 349,040 Simplified Chinese words with frequencies, derived from
  [fxsjy/jieba](https://github.com/fxsjy/jieba) `dict.txt` (MIT, copyright © 2013 Sun Junyi; see `zh-dict.LICENSE`).
  Used for Chinese word segmentation, repeated-word and space-split-word checks. Chinese characters with `#` comments
  skipped; entries without Chinese characters dropped.
- `zh-typos.txt` — curated, conservative list of common Simplified Chinese typos (`wrong => right`, MIT, maintained in
  this repository; covers frequent confusion pairs and idioms like `因该 => 应该`, `己经 => 已经`, `再接再励 => 再接再厉`).
  English spelling itself uses the npm package `dictionary-en@4.0.0` (Hunspell, MIT AND BSD; see `CREDITS.md`).

The plugin code itself is MIT-licensed; the dictionary files remain MPL-2.0 / CC BY-SA 3.0, the two frequency files
remain CC BY-SA 4.0, `zh-dict.txt` remains MIT (jieba), and `en-tech.txt` / `zh-typos.txt` are MIT. Third-party
`dictionary-ru` (BSD-3-Clause) is kept only as a fallback when the bundled files are missing; `dictionary-en` is the
Hunspell English dictionary (MIT AND BSD).
