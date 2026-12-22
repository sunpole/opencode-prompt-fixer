# Prompt Fixer

[![npm](https://img.shields.io/npm/v/opencode-prompt-fixer.svg)](https://www.npmjs.com/package/opencode-prompt-fixer) [![license: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-40%2F40-brightgreen)](PUBLISHING.md)

**OpenCode V2 server plugin + OpenCode Desktop GUI plugin that proofreads Russian prompts before sending: typos,
keyboard layout, brand transliterations, -тся/-ться, spacing and punctuation — with a persistent details panel,
custom variants, multi-step undo/redo and send history.**

Статус: **0.2.0, публичный релиз** — GitHub: <https://github.com/sunpole/opencode-prompt-fixer> (теги и релизы
`v0.1.0`, `v0.1.1`, `v0.2.0`). npm: `opencode-prompt-fixer@0.1.1` опубликован владельцем 22.12.2026 и проверен установкой
в изолированный профиль OpenCode 2.6.7 (`u-prompt-fixer 0.1.1`); пакет **0.2.0** подготовлен, его публикация в npm
требует подтверждения 2FA владельцем (`npm publish --access public`, см. `PUBLISHING.md`). Проверено: **40/40**
автотестов (25 движок + 15 GUI), живой RPC 0.2.0 на OpenCode 2.6.6 (`status`, `analyze`, `history`), живой hook с
файлом слов проекта и историей автоисправлений, установка из npm (0.1.1) и из GitHub (0.1.1) в изолированных профилях
CLI 2.6.7. GUI-часть проверена mock-хостом OpenCode Desktop (contract 1.22); визуальное подтверждение в окне Desktop —
за пользователем. Чек-лист публикации — `PUBLISHING.md`, проверки — `docs/VERIFICATION.md`.

OpenCode и OpenCode Desktop развивает команда OpenCode ([opencode.ai](https://opencode.ai)); это неофициальный
community-плагин, не связанный с командой OpenCode и не одобренный ею.

## Why use it

- Catch typos, wrong keyboard layout, brand transliterations, spacing and punctuation mistakes in Russian prompts before they are sent.
- Review issues right above the composer: fix one by one, fix all, use custom variants, undo/redo, or let context-aware auto-resolution handle ambiguous cases.
- Protects code blocks, URLs, paths, @mentions and e-mail from edits; keeps a details panel and history; runs locally inside OpenCode Desktop.

---

## Русский

### Что делает

Пользователь быстро набирает промпт и допускает описки, пропускает запятые, забывает переключить раскладку или пишет
названия программ по-русски. Плагин смотрит на текст **промпта** (не на ответы ИИ) и показывает находки в полосе над
полем ввода OpenCode Desktop:

- **Опечатки** в русских словах: `превет → привет`, `исправлние → исправление`, `прогрмма → программа`, `видет → видит / ведёт / ведет / видеть` (до 8 вариантов, включая формы с `ё` и подсказки по контексту: после «он» выше глагол 3-го лица).
- **Транслит названий и брендов**: `виндовс → Windows`, `опенкод → OpenCode`, `нпм → npm`, `гитхаб → GitHub`, `гитлаб → GitLab`, `линукс → Linux`, `макос → macOS`, `макбук → MacBook`, `айфон → iPhone`, `айпад → iPad`, `андроид → Android`, `ютуб → YouTube`, `гугл → Google`, `телеграм → Telegram`, `ватсап → WhatsApp`, `фотошоп → Photoshop`, `фигма → Figma`, `ноушен → Notion`, `дискорд → Discord`, `дипсик → DeepSeek`, `опенаи → OpenAI`. Слово `опенкод` больше не входит в словарь по умолчанию — если оно нужно как правильное, добавьте его в словарь.
- **Орфография -тся / -ться**: `должна появится → должна появиться`, `он учиться → он учится`.
- **Раскладка клавиатуры**: `ghbdtn → привет`, `руддщ → hello`, смешанные раскладки `cлово → слово`.
- **Слипшиеся и разорванные слова**: `исправлениеошибок → исправление ошибок`, `исправл ение → исправление`.
- **Повторы слов**: `это это → это`.
- **Пробелы у знаков**: `привет ,как → привет, как`, `ошибок.то → ошибок. То`.
- **Запятые**: перед союзами `что, чтобы, если, когда, который…, где, куда, откуда, пока, хотя, поскольку, кто`, перед `но`, вокруг вводных слов `например, пожалуйста, к сожалению, к счастью, во-первых, во-вторых, в-третьих, по-моему, следовательно, итак`.
- **Свой вариант**: если ни один предложенный вариант не подходит — ввести свой, применить его или запомнить замену (`виндовс → Винда`), чтобы в следующий раз слово сразу получало этот вариант. Замены хранятся в `Store` Desktop (`customFixes`, до 100) и для проекта могут быть заданы в `.opencode/prompt-fixer-words.txt` строкой `слово => замена`.
- **Не трогает**: блоки кода ```` ``` ````, инлайн-код, URL, markdown-ссылки, пути к файлам, `@упоминания`, слэш-команды, e-mail, имена файлов, идентификаторы с цифрами/подчёркиваниями, настоящие английские слова.

Спорные места (несколько близких кандидатов, слитные/разорванные слова, пунктуация) помечаются `ambiguous`. Транслиты брендов и правила `-тся/-ться` — уверенные находки (применяются «Исправить всё» и hook при отправке); если так писать не нужно, добавьте слово в свой словарь.

### Интерфейс (OpenCode Desktop, contract 1.22)

**Полоса над полем ввода (`composer.before`)** видна всегда, пока проверка включена (даже при пустом поле):

- строка статуса: `Найдено ошибок: N` / `Найдено ошибок: N из M` (если список обрезан лимитом) / `Ошибок не найдено` / `Проверка текста включена` / `Проверяю текст…`;
- переключатель **«Спрашивать / Авто»** для спорных мест, пока есть находки;
- кнопки **«Исправить всё»**, **«Разобрать / Скрыть»** и постоянная **«Панель»** (открывает боковую панель);
- карточка текущей ошибки: `Пункт 1 из N`, пояснение правила, `было → станет`, кнопки `‹` / `›`, до 8 кнопок вариантов для спорного слова, **«Применить»**, **«Пропустить»**, **«В словарь»**; строка **«Свой вариант»** — поле ввода, **«Применить свой»** и **«Запомнить»**;
- список всех ошибок (до 30 строк, остальные счётчиком `… и ещё K`), клик по строке открывает её в карточке;
- **«Отменить» / «Повторить»** — многошаговая история правок (до 30 шагов в памяти окна), доступна и после того, как текст стал чистым.

**Постоянная боковая панель `Prompt Fixer`** (`ctx.AddPanel`, ширина 470, вкладки `Проверка / История / Словарь / Настройки`) — открывается кнопкой «Панель» в полосе или командой `Prompt Fixer: открыть панель`:

- **Проверка** — длина текста и число слов, разбивка находок по типам, все находки с пояснением правила, оригиналом, заменой и вариантами кандидатов, сведения о словаре и версии сервера; кнопки «Проверить снова», «Исправить всё», «Разобрать / Скрыть»;
- **История** — правки в поле ввода (время, что изменено, было → стало, кнопка «Вернуть это состояние») и автоисправления при отправке (кто/что исправлено, было → стало, кнопка **«Вернуть исходный текст»** возвращает исходный промпт до автоисправления в поле ввода);
- **Словарь** — свои замены (`from → to`, удаление), слова, которые не считать ошибками (добавление/удаление), подсказка про файл проекта `.opencode/prompt-fixer-words.txt`;
- **Настройки** — включение проверки, режим спорных мест, подбор по контексту в «Авто», лимит находок, текущие опции сервера (`autoFixOnSend`, `fixAmbiguous`).

Команды в палитре: `Prompt Fixer: toggle text check` (включить/выключить проверку), `Prompt Fixer: открыть панель`.
Настройки Desktop `Store` (`settings`): `enabled`, `mode`, `maxIssues`, `aiResolve`, `customWords`, `customFixes`.

Режимы спорных мест:

- **Спрашивать** (по умолчанию): «Исправить всё» вносит только уверенные правки, затем открывает первую спорную находку и показывает варианты. Запятые и слипшиеся слова применяются только по явному выбору пользователя.
- **Авто**: «Исправить всё» применяет всё; для спорных слов с несколькими кандидатами лучший вариант подбирается **по контексту** через настроенную в композере модель (`experimental.generate.text`, один короткий запрос, строгий JSON; при ошибке — локальный лучший кандидат).

### История и отмена

- **До отправки:** каждая правка из карточки, «Исправить всё» или свой вариант добавляет шаг в историю окна; «Отменить» / «Повторить» шагают по истории, пока текст не изменён вручную (после ручного ввода отмена не перезаписывает текст). В панели можно вернуть любое сохранённое состояние.
- **При отправке:** серверный hook записывает последние 20 автоисправлений **только в память процесса сервера** (для каждого проекта свой экземпляр плагина; на диск и в логи не пишется, очищается при перезапуске сервера): до/после текста и список изменений. Панель «История» показывает их и позволяет вернуть исходный текст в поле ввода. Если автоисправление при отправке не нужно — отключите `autoFixOnSend: false` в `opencode.jsonc`.

### Автоисправление при отправке (сервер)

Серверный плагин `u-prompt-fixer` (OpenCode V2, `@opencode/plugin`) регистрирует `ctx.session.hook("prompt")`: перед отправкой промпта (в том числе из TUI/CLI, где GUI-слота нет) он применяет **уверенные** правки; спорные — только если включено `fixAmbiguous: true`. Слэш-команды, текст длиннее 20 000 символов и промпты с вложениями/упоминаниями (`agents`, `skills`, `files`) не трогаются. Опции в `opencode.json(c)`:

```jsonc
{
  "plugins": [
    {
      "package": "opencode-prompt-fixer@0.2.0",
      "options": { "autoFixOnSend": true, "fixAmbiguous": false, "preload": true }
    }
  ]
}
```

- `autoFixOnSend` (по умолчанию `true`) — исправлять уверенные ошибки в hook `prompt`.
- `fixAmbiguous` (по умолчанию `false`) — применять и спорные находки при отправке.
- `preload` (по умолчанию `true`) — прогрев словаря через 4 с после загрузки плагина.
- `customFixes` (необязательно) — массив `[{ "from": "виндовс", "to": "Windows" }]` для серверной стороны.

Свои слова и замены в проекте — файл `<проект>/.opencode/prompt-fixer-words.txt` (≤ 64 КБ, `#` — комментарий): слова по одному в строке (до 300) и замены `слово => замена` (до 100); файл читается серверным hook, поэтому замены работают и при отправке из TUI/CLI.

### Установка

Требования: OpenCode Desktop 2.6.6+ (GUI-контракт 1.22) или сервер OpenCode 2.6.6+ с API плагинов 2.5+; Node.js 20+ — только для тестов. Для `opencode plugin add` нужен CLI 2.6.6+ (на Windows он входит в OpenCode Desktop: `%LOCALAPPDATA%\Programs\ai.opencode.desktop\opencode-cli.exe`).

1. **npm:** `opencode plugin add opencode-prompt-fixer@0.1.1` — опубликованная версия (проверена в изолированном профиле OpenCode 2.6.7). Версия `0.2.0` появится в npm после `npm publish --access public` владельцем (см. `PUBLISHING.md`).
2. **GitHub:** `opencode plugin add github:sunpole/opencode-prompt-fixer` (закрепить релиз: `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.2.0`). Установка из GitHub проверена в изолированном профиле CLI 2.6.7.
3. **Локально из репозитория:** `git clone https://github.com/sunpole/opencode-prompt-fixer.git`, затем `npm install` и один из вариантов:
   - `./scripts/install.ps1` (Windows) или `sh scripts/install.sh` (macOS/Linux) — копирует `src`, `gui`, `data`, `package.json` и рантайм-зависимости `nspell`, `dictionary-ru`, `is-buffer` в `~/.config/opencode/plugins/opencode-prompt-fixer` (`%USERPROFILE%\.config\opencode\plugins\...` в Windows); удаление — `-Uninstall` / `--uninstall`;
   - или добавить путь к папке проекта в `plugins` глобального `~/.config/opencode/opencode.jsonc` (папка уже содержит `node_modules` после `npm install`).
4. Проверить: `opencode plugin list` должен показать `u-prompt-fixer`. OpenCode перезагружает серверные плагины сам; GUI-панель в открытом окне Desktop может потребовать перезагрузки окна (`/reload` или перезапуск). В Desktop подтвердить GUI-часть Prompt Fixer (запрашивает только `server-rpc`). Код плагина в сеть не ходит — сетевой вызов делает только OpenCode, когда режим «Авто» просит модель подобрать вариант по контексту.

### Приватность и ограничения

- **Текст промпта не пишется в логи и на диск.** Анализ идёт в памяти. История правок окна живёт в памяти GUI (до 30 шагов). История автоисправлений hook — в памяти процесса сервера (до 20 записей на экземпляр проекта, только для локального RPC `history`, очищается при перезапуске). `resolve` в режиме «Авто» передаёт модели до 4000 символов текста и список кандидатов через штатный `experimental.generate.text` OpenCode.
- Проверяется русская орфография (словарь `dictionary-ru` + частотный реранкинг + правила), транслиты брендов, `-тся/-ться` и перечисленные правила пунктуации; согласование родов/падежей, стиль, причастные обороты и сложные придаточные не проверяются.
- Эвристики пунктуации и слитных/разорванных слов могут ошибаться — они всегда `ambiguous` и в режиме «Спрашивать» не применяются без пользователя (и не применяются hook без `fixAmbiguous: true`). Транслиты брендов (`виндовс → Windows`) и `-тся/-ться` — уверенные находки.
- Слова вне словаря (редкие имена, жаргон) могут получить ложную подсказку — добавляйте их в словарь или «Запомнить» свой вариант.
- Максимум 20 000 символов за анализ; `maxIssues` по умолчанию 40 (5–120 в настройках Desktop), до 60 в RPC по умолчанию.
- Первый анализ после загрузки сервера ждёт загрузку словаря (~3 с, ~270 МБ RSS); затем словарь в памяти.
- В профиле Desktop с включённой нативной проверкой орфографии Windows/Electron могут одновременно подчёркиваться слова; плагин показывает свои находки в полосе и панели независимо.

### API (RPC `u-prompt-fixer`, версия 2)

`POST /api/rpc/u-prompt-fixer/<method>` (используется GUI и доступен через локальный сервер OpenCode):

- `status` → `{ ok, version, rpcVersion: 2, dictionaryLoaded, dictionary, autoFixOnSend, fixAmbiguous, customFixes, historyCount }`;
- `analyze({ text, maxIssues?, extraWords?, customFixes?: [{ from, to }] })` → `{ ok, issues, counts, total, truncated, chars }`;
- `resolve({ text, items: [{ id, original, candidates }], model? })` → `{ ok, choices: { id: index }, resolved }`;
- `history({ limit? })` → `{ ok, entries: [{ id, at, source: "hook", applied, before, after, changes: [{ original, replacement, rule, kind }] }], max: 20 }` — последние автоисправления hook из памяти экземпляра проекта.

Формат находки: `{ id, kind, rule, start, end, original, replacement, candidates: [{ value, score? }], ambiguous, note }`.
`kind` ∈ `typo | layout | split | join | repeat | space | punct | brand | grammar | custom`.
`rule` ∈ `spelling | word_split | word_join | en_layout | ru_layout | mixed_layout | brand_translit | tsya_infinitive | tsya_third_person | custom_fix | space_before_punct | space_after_punct | sentence_period | comma_before_conjunction | comma_before_but | intro_word | repeated_word`.

### Проверки

- `npm test` — **40/40 PASS**: 25 тестов `test/core.test.mjs` (реальный словарь: опечатки, варианты для `видет` с `видит`/`ведёт`, бренды, `-тся/-ться`, свой вариант, раскладка, слитно/раздельно, повторы, пробелы, запятые, вводные, защищённые области, лимиты, применение правок) и 15 тестов `test/gui.test.mjs` (mock-хост GUI: слот `composer.before`, постоянная панель, разбор по одной, «Исправить всё», «Спрашивать/Авто» с `resolve`, свой вариант/запоминание/удаление, многошаговая отмена и повтор, история hook и возврат исходного текста, счётчик `N из M`, устаревшая правка, toggle, словарь и настройки в панели, локали RU/EN, манифест, RPC-контракт v2, статический запрет сети/процессов/eval).
- Живой OpenCode 2.6.6: `status` → `version 0.2.0, rpcVersion 2`; `analyze` на тексте с `виндовс`, `опенкод`, `видет`, `должна появится`, `нпм` → `Windows`, `OpenCode`, варианты `ведет/видит/видел/ведёт/идет/…`, `появиться`, `npm`; `analyze` с `customFixes: [{ from: "виндовс", to: "Винда" }]` → `custom_fix` → `Винда`.
- Живой hook: `opencode run` в проекте с `.opencode/prompt-fixer-words.txt` (`моёслово`, `виндовс => Винда`) на «превет ,как дела? виндовс и опенкод и моёслово и нпм» → модель получила «привет, как дела? Винда и OpenCode и моёслово и npm»; RPC `history` этого проекта вернул запись `applied: 5` с изменениями (`нпм`, `опенкод`, `виндовс → Винда`, пробел, `превет`).
- Установка: `opencode plugin add opencode-prompt-fixer@0.1.1` в изолированном профиле CLI 2.6.7 → `plugin list` показывает `u-prompt-fixer 0.1.1 opencode-prompt-fixer@0.1.1`, `plugin check` — current. GitHub-установка `opencode plugin add github:sunpole/opencode-prompt-fixer` ранее проверена в изолированном профиле (0.1.0/0.1.1).
- Визуальная проверка в окне OpenCode Desktop (полоса, панель, вкладки) — **не выполнялась** (нужно подтверждение GUI-части и ручной просмотр владельцем).

### Лицензия и данные

Код — MIT (`LICENSE`). Данные `data/ru-freq.txt` (топ-30 000 русских словоформ) и `data/en-common.txt` (топ-5 000 английских) — производные от [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0), см. `data/README.md` и `CREDITS.md`. Словарь `dictionary-ru` (BSD-3-Clause), `nspell` (MIT).

---

## English

**Prompt Fixer** is an OpenCode V2 server plugin + OpenCode Desktop GUI plugin (contract 1.22) that proofreads the Russian prompt in the composer before it is sent.

- **Server part** `u-prompt-fixer` (`src/index.ts`): RPC v2 `status` / `analyze` / `resolve` / `history`, plus an optional `session.hook("prompt")` that fixes confident issues right before admission and keeps the last 20 send fixes in server memory (per project instance, never written to disk/logs; returned only via the local `history` RPC). Options: `autoFixOnSend` (default `true`), `fixAmbiguous` (default `false`), `preload` (default `true`), `customFixes` (optional `[{ from, to }]`).
- **Engine** (`src/core.mjs`): Russian spelling via `nspell` + `dictionary-ru`, keyboard-aware Damerau-Levenshtein distance, frequency reranking, `ё` variants and context boost (`он видет` → `видит`/`ведет`/`ведёт`), up to 8 candidates; brand transliterations (`виндовс → Windows`, `опенкод → OpenCode`, `нпм → npm`, plus common tools); `-тся/-ться` (`должна появится → должна появиться`, `он учиться → он учится`); wrong layout (`ghbdtn → привет`, `руддщ → hello`, mixed homoglyphs); glued/split words; repeated words; spacing and punctuation; custom fixes from the GUI or `<project>/.opencode/prompt-fixer-words.txt` (`word => replacement`). Code fences, inline code, URLs, paths, `@mentions`, slash commands, emails, file names and digit/underscore identifiers are never touched.
- **Composer bar** (`composer.before`, always shown while the check is enabled): status incl. honest `N of M` for truncated lists, **Ask / Auto** switch, **Fix all**, **Review / Hide**, persistent **Panel** button; one-error card with up to 8 candidate buttons, **Custom variant** field, **Apply custom**, **Remember**, To dictionary, Skip; full list; multi-step **Undo / Redo**.
- **Persistent side panel** (`Prompt Fixer`, tabs Check / History / Dictionary / Settings): text stats, counts by kind, every finding with rule explanation, candidates and original → replacement, dictionary/server status; edit history with snapshot restore; hook send history with **Restore original text**; custom words/fixes management; settings. Opened from the bar button or command `Prompt Fixer: открыть панель`.
- **Privacy:** prompt text is never logged or written to disk. Edit history lives in GUI window memory (≤ 30); hook send history lives in server process memory only (≤ 20 per project instance, reset on restart). Only *Auto* resolution sends up to 4000 characters and the candidate list through OpenCode's own generation API. No network calls, no child processes, no `eval` in plugin code.
- **Limits (v0.2):** Russian only; no gender/case agreement, style or complex participle punctuation; heuristic punctuation/split/join findings are always `ambiguous` (not auto-applied unless `fixAmbiguous: true`); brand transliterations and `-тся/-ться` are confident findings; unknown proper names may get a false suggestion — use the custom variant / dictionary; max 20 000 chars per pass; first analysis waits ~3 s for the dictionary (~270 MB RSS), then it is cached.
- **Install:** `opencode plugin add opencode-prompt-fixer@0.1.1` (npm; verified in an isolated OpenCode 2.6.7 profile; 0.2.0 awaits the owner's npm publish) or `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.2.0` (GitHub), or clone + `npm install` + `scripts/install.ps1` / `scripts/install.sh`, or a local path in `plugins`. Approve the GUI part in Desktop when asked (capability `server-rpc`). Reload the Desktop window after updating the plugin.
- **Links:** repository <https://github.com/sunpole/opencode-prompt-fixer>, release [`v0.2.0`](https://github.com/sunpole/opencode-prompt-fixer/releases/tag/v0.2.0), npm `opencode-prompt-fixer`, publication checklist `PUBLISHING.md`, checks `docs/VERIFICATION.md`.
- **Tests:** `npm test` — 40/40 pass (25 engine + 15 GUI mock-host/manifest/RPC/static checks).
- **License:** MIT code; frequency lists are CC BY-SA 4.0 (FrequencyWords); dictionary data BSD-3-Clause.
