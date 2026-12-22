# Data files

- `ru-freq.txt` — top 30 000 Russian word forms with corpus frequencies, derived from
  [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (`content/2018/ru/ru_50k.txt`,
  generated from OpenSubtitles 2018). The list content is licensed under **CC BY-SA 4.0**; attribution is kept here and in `CREDITS.md`.
  It is used only to rerank correction candidates (more frequent words win ties).
- `en-common.txt` — top 5 000 English word forms with frequencies, from the same repository
  (`content/2018/en/en_50k.txt`, CC BY-SA 4.0). Used to avoid "correcting" real English words and to detect
  English words typed while the Russian keyboard layout is on.

The plugin code itself is MIT-licensed; these two data files remain CC BY-SA 4.0.
