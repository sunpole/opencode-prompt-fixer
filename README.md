# Prompt Fixer

**OpenCode V2 plugin (server + OpenCode Desktop GUI) that finds and fixes typos, wrong keyboard layout, spacing and
punctuation in the prompt before it is sent — with a review panel right above the composer.**

Статус: **0.1.1, публичный релиз** — GitHub: <https://github.com/sunpole/opencode-prompt-fixer> (теги и релизы
`v0.1.0`, `v0.1.1`); npm-пакет `opencode-prompt-fixer@0.1.1` подготовлен, но публикация в npm требует подтверждения 2FA
владельцем (`npm publish --access public`, см. `PUBLISHING.md`). Проверено: 30/30 автотестов, живой RPC на
OpenCode 2.6.6, живое автоисправление промпта в `opencode run`, установка из GitHub в изолированном профиле
OpenCode 2.6.7 (`u-prompt-fixer` в `plugin list`, hook исправил промпт). GUI-часть проверена mock-хостом OpenCode
Desktop (contract 1.22); визуальное подтверждение в окне Desktop — за пользователем (нужно нажать «Разрешить» на
запрос о GUI-части плагина). Чек-лист публикации — `PUBLISHING.md`, подробные проверки — `docs/VERIFICATION.md`.

OpenCode и OpenCode Desktop развивает команда OpenCode ([opencode.ai](https://opencode.ai)); это неофициальный
community-плагин, не связанный с командой OpenCode и не одобренный ею.

---

## Русский

### Что делает

Пользователь быстро набирает промпт и допускает описки, пропускает запятые, забывает переключить раскладку или
сливает слова. Плагин смотрит на текст **промпта** (не на ответы ИИ) и показывает находки в полосе прямо над полем
ввода OpenCode Desktop:

- **Опечатки** в русских словах: `превет → привет`, `исправлние → исправление`, `прогрмма → программа`.
- **Раскладка клавиатуры**: `ghbdtn → привет`, `руддщ → hello`, смешанные раскладки `cлово → слово`.
- **Слипшиеся и разорванные слова**: `исправлениеошибок → исправление ошибок`, `исправл ение → исправление`.
- **Повторы слов**: `это это → это`.
- **Пробелы у знаков**: `привет ,как → привет, как`, `ошибок.то → ошибок. То`.
- **Запятые**: перед союзами `что, чтобы, если, когда, который…, где, куда, откуда, пока, хотя, поскольку, кто`,
  перед `но`, вокруг вводных слов `например, пожалуйста, к сожалению, к счастью, во-первых, во-вторых, в-третьих,
  по-моему, следовательно, итак`.
- **Не трогает**: блоки кода ```` ``` ````, инлайн-код, URL, markdown-ссылки, пути к файлам, `@упоминания`,
  слэш-команды, e-mail, имена файлов, идентификаторы с цифрами/подчёркиваниями, настоящие английские слова.

Спорные места (несколько равноправных кандидатов, слитные/разорванные слова, пунктуация) помечаются `ambiguous`.

### Интерфейс (OpenCode Desktop, contract 1.22)

Слот `composer.before` — полоса над композером на маршрутах сессии и нового черновика:

- строка статуса: `Найдено ошибок: N` / `Ошибок не найдено` / `Проверяю текст…`;
- переключатель **«Спрашивать / Авто»** для спорных мест;
- кнопка **«Исправить всё»** и **«Разобрать / Скрыть»**;
- карточка текущей ошибки: `Пункт 1 из N`, пояснение правила, `было → станет`, кнопки `‹` / `›`,
  **«Применить»**, **«Пропустить»**, **«В словарь»**; для спорного слова с несколькими кандидатами — кнопки
  вариантов (`настройка`, `настроила`, …);
- список всех ошибок (до 30 строк, остальные счётчиком), клик по строке открывает её в карточке;
- **«Вернуть как было»** — отмена последнего исправления, пока текст не изменён вручную.

Режимы спорных мест:

- **Спрашивать** (по умолчанию): «Исправить всё» вносит только уверенные правки (опечатки с явным лидером,
  раскладка, пробелы, повторы служебных слов), затем открывает первую спорную находку и показывает варианты.
  Запятые и слипшиеся слова применяются только по явному выбору пользователя.
- **Авто**: «Исправить всё» применяет всё; для спорных слов с несколькими кандидатами лучший вариант подбирается
  **по контексту** через настроенную в композере модель (`experimental.generate.text`, ~1–3 с, один короткий запрос,
  ответ строго JSON; при ошибке/недоступности — локальный лучший кандидат). Запятые и пробелы применяются по правилам.

Команда в палитре: `Prompt Fixer: toggle text check` (включить/выключить проверку). Настройки хранятся в `Store`
Desktop (`settings`: `enabled`, `mode`, `maxIssues`, `aiResolve`, `customWords`).

### Автоисправление при отправке (сервер)

Серверный плагин `u-prompt-fixer` (OpenCode V2, `@opencode/plugin`) дополнительно регистрирует
`ctx.session.hook("prompt")`: перед отправкой промпта (в том числе из TUI/CLI, где GUI-слота нет) он применяет
**уверенные** правки; спорные — только если в опциях плагина включено `fixAmbiguous: true`. Слэш-команды не
трогаются. Опции в `opencode.json(c)`:

```jsonc
{
  "plugins": [
    { "package": "opencode-prompt-fixer@0.1.1", "options": { "autoFixOnSend": true, "fixAmbiguous": false } }
  ]
}
```

- `autoFixOnSend` (по умолчанию `true`) — исправлять уверенные ошибки в hook `prompt`.
- `fixAmbiguous` (по умолчанию `false`) — применять и спорные находки при отправке.
- `preload` (по умолчанию `true`) — прогрев словаря через 4 с после загрузки плагина.

Свои слова (имена, термины) добавляются кнопкой «В словарь» в GUI (`settings.customWords`) или файлом
`<проект>/.opencode/prompt-fixer-words.txt` (по слову в строке, `#` — комментарий) — он читается серверным hook.

### Установка

Требования: OpenCode Desktop 2.6.6+ (GUI-контракт 1.22) или сервер OpenCode 2.6.6+ с API плагинов 2.5+;
Node.js 20+ — только для тестов. Для `opencode plugin add` нужен CLI 2.6.6+ (на Windows он входит в OpenCode
Desktop: `%LOCALAPPDATA%\Programs\ai.opencode.desktop\opencode-cli.exe`).

1. **npm:** `opencode plugin add opencode-prompt-fixer@0.1.1` — после подтверждения 2FA владельцем при
   `npm publish --access public` в папке репозитория (сейчас пакет в npm ещё не опубликован; до этого используйте
   способ 2 или 3).
2. **GitHub:** `opencode plugin add github:sunpole/opencode-prompt-fixer` (закрепить релиз:
   `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.1.1`). Проверено в изолированном профиле
   OpenCode 2.6.7: `plugin list` → `u-prompt-fixer`, hook исправляет промпт.
3. **Локально из репозитория:** `git clone https://github.com/sunpole/opencode-prompt-fixer.git`, затем
   `npm install` и один из вариантов:
   - `./scripts/install.ps1` (Windows) или `sh scripts/install.sh` (macOS/Linux) — копирует `src`, `gui`, `data`,
     `package.json` и рантайм-зависимости `nspell`, `dictionary-ru`, `is-buffer` в
     `~/.config/opencode/plugins/opencode-prompt-fixer` (`%USERPROFILE%\.config\opencode\plugins\...` в Windows);
     удаление — `-Uninstall` / `--uninstall`;
   - или добавить путь к папке проекта в `plugins` глобального `~/.config/opencode/opencode.jsonc` (папка уже
     содержит `node_modules` после `npm install`).
4. Проверить: `opencode plugin list` должен показать `u-prompt-fixer`. OpenCode перезагружает плагины сам; при
   необходимости `/reload` или `opencode service restart`. В OpenCode Desktop подтвердить GUI-часть Prompt Fixer
   (запрашивает только `server-rpc`): после этого полоса проверки появится над полем ввода. Сам код плагина в сеть
   не ходит — сетевой вызов делает только OpenCode, когда режим «Авто» просит модель подобрать вариант по контексту.

### Приватность и ограничения

- Плагин не хранит и не логирует текст промпта; анализ идёт в памяти сервера. `resolve` в режиме «Авто» передаёт
  модели до 4000 символов текста и список кандидатов через штатный `experimental.generate.text` OpenCode.
- Проверяется только русская орфография и перечисленные правила пунктуации; согласование родов/падежей, стиль,
  «тся/ться», запятые в сложных придаточных и причастных оборотах не проверяются (v0.1).
- Эвристики пунктуации могут ошибаться на нестандартных предложениях — поэтому пунктуация всегда `ambiguous` и в
  режиме «Спрашивать» не применяется без пользователя.
- Слова вне словаря (редкие имена, жаргон) могут получить ложную подсказку — добавляйте их в словарь.
- Максимум 20 000 символов и 60 находок за анализ (настраивается `maxIssues`).
- Первый анализ после загрузки сервера ждёт загрузку словаря (~3 с, ~270 МБ RSS); затем словарь в памяти.
- Слитные слова обрабатываются, только если оба слова словарные (`исправлениеошибок`), английские слова вне
  top-5000 не проверяются как раскладка (минимизация ложных срабатываний).

### API (RPC `u-prompt-fixer`, версия 1)

`POST /api/rpc/u-prompt-fixer/<method>` (используется GUI и доступен через `opencode api`):

- `status` → `{ ok, version, rpcVersion, dictionaryLoaded, dictionary, autoFixOnSend, fixAmbiguous }`;
- `analyze({ text, maxIssues?, extraWords? })` → `{ ok, issues, counts, total, truncated, chars }`;
- `resolve({ text, items: [{ id, original, candidates }], model? })` → `{ ok, choices: { id: index }, resolved }`.

Формат находки: `{ id, kind, rule, start, end, original, replacement, candidates: [{ value, score? }], ambiguous, note }`;
`kind` ∈ `typo | layout | split | join | repeat | space | punct`; `rule` ∈ `spelling | word_split | word_join | en_layout |
ru_layout | mixed_layout | space_before_punct | space_after_punct | sentence_period | comma_before_conjunction |
comma_before_but | intro_word | repeated_word`.

### Проверки

- `npm test` — **30/30 PASS**: 21 тест `test/core.test.mjs` (реальный словарь: опечатки, раскладка, слитно/раздельно,
  повторы, пробелы, запятые, вводные, защищённые области, лимиты, применение правок) и 9 тестов `test/gui.test.mjs`
  (mock-хост GUI: слот `composer.before`, проверка, разбор по одной, «Исправить всё», «Спрашивать»/«Авто» с
  `resolve`, отмена, устаревшая правка, счётчик `N из M` при обрезанном списке, toggle, локали, манифест, RPC-контракт, статический запрет сети/процессов/eval).
- Живой сервер OpenCode 2.6.6: плагин `u-prompt-fixer` загружен (`opencode plugin list`), RPC `status`/`analyze`/
  `resolve` отвечают 200; `resolve` через модель `opencode-go/deepseek-v4.1-flash` выбрал «сделать» для «зделать»
  по контексту за 2,1 с.
- Живой hook: `opencode run "превет ,как дела? Повтори моё сообщение дословно."` — модель получила уже
  «привет, как дела? …».
- Визуальная проверка в окне OpenCode Desktop — не выполнялась (нужно подтверждение GUI-части пользователем).

### Лицензия и данные

Код — MIT (`LICENSE`). Данные `data/ru-freq.txt` (топ-30 000 русских словоформ) и `data/en-common.txt` (топ-5 000
английских) — производные от [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0), см.
`data/README.md` и `CREDITS.md`. Словарь `dictionary-ru` (BSD-3-Clause), `nspell` (MIT).

---

## English

**Prompt Fixer** is an OpenCode V2 plugin for OpenCode Desktop (GUI contract 1.22) that proofreads the prompt in the
composer before it is sent.

- **Server part** `u-prompt-fixer` (`src/index.ts`): RPC `status` / `analyze` / `resolve`, plus an optional
  `session.hook("prompt")` that fixes confident issues (typos, layout, spacing) right before admission. Options:
  `autoFixOnSend` (default `true`), `fixAmbiguous` (default `false`), `preload` (default `true`).
- **Engine** (`src/core.mjs`, no network, no dependencies): Russian spelling via `nspell` + `dictionary-ru` with
  1-edit candidate generation, keyboard-aware Damerau-Levenshtein distance and frequency reranking; wrong layout
  (`ghbdtn → привет`, `руддщ → hello`, mixed homoglyphs); glued/split words; repeated words; spacing around
  punctuation and after a period; missing commas before subordinators and «но» and around introductory words.
  Code fences, inline code, URLs, paths, `@mentions`, slash commands, emails, file names and digit/underscore
  identifiers are never touched.
- **GUI part** `prompt-fixer` (`gui/init.js`, `gui/plugin.toml`): a `composer.before` slot with the found-error count,
  **Ask / Auto** switch, **Fix all**, **Review / Hide**, a one-error-at-a-time editor (prev/next, explanation,
  original → replacement, candidate buttons, Apply, Skip, To dictionary), the full error list, **Undo**, and settings
  persisted in Desktop `Store`. *Ask* applies only confident fixes on “Fix all” and leaves ambiguous spots for the
  user to choose; *Auto* resolves ambiguous multi-candidate spots by context via the composer's configured model
  (`experimental.generate.text`, one short JSON request, local fallback) and applies rule-based punctuation.
- **Privacy:** the plugin stores no prompt text. Only *Auto* resolution sends up to 4000 characters and the candidate
  list through OpenCode's own generation API. No network calls, no child processes, no `eval` in plugin code.
- **Limits (v0.1):** Russian only; no gender/case agreement, style or complex participle punctuation; heuristic
  punctuation is always marked ambiguous; unknown proper names may get a false suggestion — add them via the
  “To dictionary” button or `<project>/.opencode/prompt-fixer-words.txt`; max 20 000 chars / 60 issues per pass;
  first analysis waits ~3 s for the dictionary (~270 MB RSS), then it is cached.
- **Install:** `opencode plugin add github:sunpole/opencode-prompt-fixer` (GitHub; pin `#v0.1.1`; verified in an
  isolated OpenCode 2.6.7 profile), or `opencode plugin add opencode-prompt-fixer@0.1.1` from npm once the owner
  confirms `npm publish --access public` with 2FA (`EOTP` on 2026-12-22; package name is still free), or clone +
  `npm install` + `scripts/install.ps1` / `scripts/install.sh` (copies `src`, `gui`, `data` and the three runtime
  packages), or a local path in `plugins`. Approve the GUI part in Desktop when asked (capability `server-rpc`).
- **Links:** repository <https://github.com/sunpole/opencode-prompt-fixer>, release
  [`v0.1.1`](https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.1.1) (first release `v0.1.0`), npm package name
  `opencode-prompt-fixer` (publication pending owner 2FA), publication checklist `PUBLISHING.md`, checks
  `docs/VERIFICATION.md`.
- **Tests:** `npm test` — 30/30 pass (21 engine + 9 GUI mock-host/manifest/static checks).
- **License:** MIT code; frequency lists are CC BY-SA 4.0 (FrequencyWords); dictionary data BSD-3-Clause.
