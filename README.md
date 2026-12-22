# Prompt Fixer

[![npm](https://img.shields.io/npm/v/opencode-prompt-fixer.svg)](https://www.npmjs.com/package/opencode-prompt-fixer) [![license: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-44%2F44-brightgreen)](PUBLISHING.md) [![Telegram](https://img.shields.io/badge/Telegram-@SunPole-26A5E4?logo=telegram&logoColor=white)](https://t.me/SunPole)

**OpenCode V2 server plugin + OpenCode Desktop GUI plugin that proofreads Russian prompts before sending: typos,
keyboard layout, brand transliterations, hyphenated particles, -тся/-ться, spacing and punctuation — with a persistent
details panel (which you can hide), custom variants, multi-step undo/redo, send history and dictionary modules from
GitHub/npm.**

Статус: **0.3.0, публичный релиз** — GitHub: <https://github.com/sunpole/opencode-prompt-fixer> (теги и релизы
`v0.1.0`, `v0.1.1`, `v0.2.0`, `v0.3.0`). npm: **`opencode-prompt-fixer@0.3.0` опубликован владельцем 22.12.2026 16:39Z**
(`latest` = `0.3.0`; 0.1.1 опубликован ранее, 0.2.0 в npm не публиковалась; 25 файлов, shasum
`e67a008a75ee22cb2c194abff2e6d8a992f96331`). Установка `opencode plugin add opencode-prompt-fixer@0.3.0` проверена:
`opencode plugin list` → `u-prompt-fixer 0.3.0 opencode-prompt-fixer@0.3.0`, `opencode plugin check` → `current`.
Проверено: **44/44** автотеста (27 движок + 17 GUI), живой RPC 0.3.0 на OpenCode 2.6.6 (`status`, `analyze`, `history`,
словарные модули проекта), живой hook с файлом слов и историей автоисправлений, установка из npm (0.1.1 в изолированном
профиле, 0.3.0 в глобальном конфиге) и из GitHub (0.1.1) в изолированных профилях CLI 2.6.7. GUI-часть проверена
mock-хостом OpenCode Desktop (contract 1.22); визуальное подтверждение в окне Desktop — за пользователем. Чек-лист
публикации — `PUBLISHING.md`, проверки — `docs/VERIFICATION.md`, словари — `docs/DICTIONARIES.md`.

OpenCode и OpenCode Desktop развивает команда OpenCode ([opencode.ai](https://opencode.ai)); это неофициальный
community-плагин, не связанный с командой OpenCode и не одобренный ею.

## Why use it

- Catch typos, wrong keyboard layout, brand transliterations, hyphenated particles (`чтото → что-то`), `-тся/-ться`, spacing and punctuation mistakes in Russian prompts before they are sent.
- Review issues right above the composer: fix one by one, fix all, type your own variant, undo/redo, or let context-aware auto-resolution handle ambiguous cases — and hide the bar (`showBar`) or side panel whenever you don't need them.
- Extend the base dictionary with dictionary modules from GitHub/npm (`.aff+.dic`, `words.txt`, `words.json`), keep a details panel and send history, and keep code blocks, URLs, paths, @mentions and e-mail untouched; runs locally inside OpenCode Desktop.

---

## Русский

### Что делает

Пользователь быстро набирает промпт и допускает описки, пропускает запятые, забывает переключить раскладку или пишет
названия программ по-русски. Плагин смотрит на текст **промпта** (не на ответы ИИ) и показывает находки в полосе над
полем ввода OpenCode Desktop:

- **Опечатки** в русских словах: `превет → привет`, `исправлние → исправление`, `прогрмма → программа`, `видет → видит / ведёт / ведет / видеть` (до 8 вариантов, включая `ё`-формы и подсказки по контексту: после «он» выше глагол 3-го лица).
- **Транслит названий и брендов**: `виндовс → Windows`, `опенкод → OpenCode`, `нпм → npm`, `гитхаб → GitHub`, `гитлаб → GitLab`, `линукс → Linux`, `макос → macOS`, `макбук → MacBook`, `айфон → iPhone`, `айпад → iPad`, `андроид → Android`, `ютуб → YouTube`, `гугл → Google`, `телеграм → Telegram`, `ватсап → WhatsApp`, `фотошоп → Photoshop`, `фигма → Figma`, `ноушен → Notion`, `дискорд → Discord`, `дипсик → DeepSeek`, `опенаи → OpenAI`. Слово `опенкод` не входит в словарь по умолчанию — если оно нужно как правильное, добавьте его в свой словарь.
- **Орфография -тся / -ться**: `должна появится → должна появиться`, `он учиться → он учится`.
- **Слипшиеся частицы через дефис**: `чтото → что-то`, `ктото → кто-то`, `както → как-то`, `гдето → где-то`, `когдато → когда-то`, `коечто → кое-что` (уверенная находка, первый вариант); `что-то` и `что то` ошибок не дают.
- **Раскладка клавиатуры**: `ghbdtn → привет`, `руддщ → hello`, смешанные раскладки `cлово → слово`.
- **Слипшиеся и разорванные слова**: `исправлениеошибок → исправление ошибок`, `исправл ение → исправление`.
- **Повторы слов**: `это это → это`.
- **Пробелы у знаков**: `привет ,как → привет, как`, `ошибок.то → ошибок. То`.
- **Запятые**: перед союзами `что, чтобы, если, когда, который…, где, куда, откуда, пока, хотя, поскольку, кто`, перед `но`, вокруг вводных слов `например, пожалуйста, к сожалению, к счастью, во-первых, во-вторых, в-третьих, по-моему, следовательно, итак`.
- **Свой вариант**: если ни один предложенный вариант не подходит — ввести свой в поле карточки (поле сохраняет фокус и текст при наборе, Enter применяет), нажать «Применить свой» или «Запомнить», чтобы в следующий раз слово сразу получало этот вариант. Замены хранятся в `Store` Desktop (`customFixes`, до 100) и для проекта могут быть заданы в `.opencode/prompt-fixer-words.txt` строкой `слово => замена`.
- **Словарные модули из GitHub/npm**: базовый Hunspell-словарь `dictionary-ru` можно расширить своими словарями — npm-пакетом (`npm install github:owner/repo` и имя в `options.dictionaries`), папкой-данными в `.opencode/prompt-fixer-dictionaries/<имя>/` (`.aff`+`.dic`, `words.txt`, `words.json` — подхватывается автоматически) или путём от проекта. Форматы и примеры — `docs/DICTIONARIES.md`.
- **Не трогает**: блоки кода ```` ``` ````, инлайн-код, URL, markdown-ссылки, пути к файлам, `@упоминания`, слэш-команды, e-mail, имена файлов, идентификаторы с цифрами/подчёркиваниями, настоящие английские слова.

Спорные места (несколько близких кандидатов, слитные/разорванные слова, пунктуация) помечаются `ambiguous`. Транслиты брендов, частицы через дефис и `-тся/-ться` — уверенные находки (применяются «Исправить всё» и hook при отправке); если так писать не нужно, добавьте слово в свой словарь или отключите `autoFixOnSend`.

### Интерфейс (OpenCode Desktop, contract 1.22)

**Полоса над полем ввода (`composer.before`)** видна всегда, пока проверка включена (её можно скрыть настройкой `showBar`):

- строка статуса: `Найдено ошибок: N` / `Найдено ошибок: N из M` (если список обрезан лимитом) / `Ошибок не найдено` / `Проверка текста включена` / `Проверяю текст…`;
- переключатель **«Спрашивать / Авто»** для спорных мест, пока есть находки;
- кнопки **«Исправить всё»**, **«Разобрать / Скрыть»** и **«Панель»** (открывает боковую панель);
- карточка текущей ошибки: `Пункт 1 из N`, пояснение правила, `было → станет`, кнопки `‹` / `›`, до 8 кнопок вариантов, **«Применить»**, **«Пропустить»**, **«В словарь»**; строка **«Свой вариант»** — поле ввода (набор не сбрасывается), **«Применить свой»**, **«Запомнить»**;
- список всех ошибок (до 30 строк, остальные счётчиком `… и ещё K`), клик по строке открывает её в карточке;
- **«Отменить» / «Повторить»** — многошаговая история правок (до 30 шагов в памяти окна), доступна и после того, как текст стал чистым.

**Боковая панель `Prompt Fixer`** (`ctx.AddPanel`, ширина 470, вкладки `Проверка / История / Словарь / Настройки`) — открывается кнопкой «Панель» или командой `Prompt Fixer: открыть панель`. Её можно скрыть, когда не нужна: кнопка **«Скрыть панель»** в шапке панели, команда `Prompt Fixer: показать / скрыть панель`, а настройка **«Показывать полосу над полем ввода»** (`showBar`, вкладка «Настройки») полностью убирает полосу над полем ввода, пока плагин и hook продолжают работать; команда `toggle` по-прежнему выключает проверку целиком:

- **Проверка** — длина текста и число слов, разбивка находок по типам, все находки с пояснением правила, оригиналом, заменой и вариантами, сведения о словаре, подключённых словарных модулях и версии сервера; кнопки «Проверить снова», «Исправить всё», «Разобрать / Скрыть»;
- **История** — правки в поле ввода (время, что изменено, было → стало, кнопка «Вернуть это состояние») и автоисправления при отправке (что исправлено, было → стало, кнопка **«Вернуть исходный текст»**);
- **Словарь** — свои замены (`from → to`, удаление), слова, которые не считать ошибками (добавление/удаление), подсказки про файл проекта `.opencode/prompt-fixer-words.txt` и словарные модули (`.opencode/prompt-fixer-dictionaries/`, `options.dictionaries`);
- **Настройки** — включение проверки, показ полосы над полем, режим спорных мест, подбор по контексту в «Авто», лимит находок, текущие опции сервера (`autoFixOnSend`, `fixAmbiguous`).

Команды в палитре: `Prompt Fixer: toggle text check` (включить/выключить проверку), `Prompt Fixer: открыть панель`, `Prompt Fixer: показать / скрыть панель`.
Настройки Desktop `Store` (`settings`): `enabled`, `mode`, `maxIssues`, `aiResolve`, `customWords`, `customFixes`, `showBar`.

Режимы спорных мест:

- **Спрашивать** (по умолчанию): «Исправить всё» вносит только уверенные правки, затем открывает первую спорную находку и показывает варианты. Запятые и слипшиеся/разорванные слова применяются только по явному выбору пользователя.
- **Авто**: «Исправить всё» применяет всё; для спорных слов с несколькими кандидатами лучший вариант подбирается **по контексту** через настроенную в композере модель (`experimental.generate.text`, один короткий запрос, строгий JSON; при ошибке — локальный лучший кандидат).

### История и отмена

- **До отправки:** каждая правка из карточки, «Исправить всё» или свой вариант добавляет шаг в историю окна; «Отменить» / «Повторить» шагают по истории, пока текст не изменён вручную; в панели можно вернуть любое сохранённое состояние.
- **При отправке:** серверный hook записывает последние 20 автоисправлений **только в память процесса сервера** (для каждого проекта свой экземпляр плагина; на диск и в логи не пишется, очищается при перезапуске сервера): до/после текста и список изменений. Панель «История» показывает их и позволяет вернуть исходный текст в поле ввода. Если автоисправление при отправке не нужно — `autoFixOnSend: false` в `opencode.jsonc`.

### Автоисправление при отправке и настройки сервера

Серверный плагин `u-prompt-fixer` (OpenCode V2, `@opencode/plugin`) регистрирует `ctx.session.hook("prompt")`: перед отправкой промпта (в том числе из TUI/CLI) он применяет **уверенные** правки; спорные — только если включено `fixAmbiguous: true`. Слэш-команды, текст длиннее 20 000 символов и промпты с вложениями/упоминаниями (`agents`, `skills`, `files`) не трогаются. Опции в `opencode.json(c)`:

```jsonc
{
  "plugins": [
    {
      "package": "opencode-prompt-fixer@0.3.0",
      "options": {
        "autoFixOnSend": true,
        "fixAmbiguous": false,
        "preload": true,
        "customFixes": [],
        "dictionaries": []
      }
    }
  ]
}
```

- `autoFixOnSend` (по умолчанию `true`) — исправлять уверенные ошибки в hook `prompt`.
- `fixAmbiguous` (по умолчанию `false`) — применять и спорные находки при отправке.
- `preload` (по умолчанию `true`) — прогрев словаря через 4 с после загрузки плагина.
- `customFixes` (необязательно) — массив `[{ "from": "виндовс", "to": "Windows" }]` для серверной стороны.
- `dictionaries` (необязательно) — словарные модули (≤ 10): имена npm-пакетов (в т.ч. `npm install github:owner/repo` в проекте), `github:owner/repo` или путь от проекта `./...`; автопапки проекта `.opencode/prompt-fixer-dictionaries/<имя>/` подхватываются без опции. Подробно — `docs/DICTIONARIES.md`.

Свои слова и замены в проекте — файл `<проект>/.opencode/prompt-fixer-words.txt` (≤ 64 КБ, `#` — комментарий): слова по одному в строке (до 300) и замены `слово => замена` (до 100); файл читается серверным hook, поэтому замены работают и при отправке из TUI/CLI.

### Установка

Требования: OpenCode Desktop 2.6.6+ (GUI-контракт 1.22) или сервер OpenCode 2.6.6+ с API плагинов 2.5+; Node.js 20+ — только для тестов. Для `opencode plugin add` нужен CLI 2.6.6+ (на Windows он входит в OpenCode Desktop: `%LOCALAPPDATA%\Programs\ai.opencode.desktop\opencode-cli.exe`).

1. **npm:** `opencode plugin add opencode-prompt-fixer@0.3.0` — опубликованная версия (`latest` = 0.3.0; проверено: `plugin list` → `u-prompt-fixer 0.3.0`, `plugin check` → `current`; 0.2.0 в npm не публиковалась, 0.1.1 — предыдущая).
2. **GitHub:** `opencode plugin add github:sunpole/opencode-prompt-fixer` (закрепить релиз: `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.3.0`). Установка из GitHub проверена в изолированном профиле CLI 2.6.7.
3. **Локально из репозитория:** `git clone https://github.com/sunpole/opencode-prompt-fixer.git`, затем `npm install` и один из вариантов:
   - `./scripts/install.ps1` (Windows) или `sh scripts/install.sh` (macOS/Linux) — копирует `src`, `gui`, `data`, `package.json` и рантайм-зависимости `nspell`, `dictionary-ru`, `is-buffer` в `~/.config/opencode/plugins/opencode-prompt-fixer`; удаление — `-Uninstall` / `--uninstall`;
   - или добавить путь к папке проекта в `plugins` глобального `~/.config/opencode/opencode.jsonc` (папка уже содержит `node_modules` после `npm install`).
4. Проверить: `opencode plugin list` должен показать `u-prompt-fixer`. OpenCode перезагружает серверные плагины сам; GUI-панель в открытом окне Desktop может потребовать перезагрузки окна (`/reload` или перезапуск). В Desktop подтвердить GUI-часть Prompt Fixer (запрашивает только `server-rpc`). Код плагина в сеть не ходит — сетевой вызов делает только OpenCode, когда режим «Авто» просит модель подобрать вариант по контексту.

### Приватность и ограничения

- **Текст промпта не пишется в логи и на диск.** Анализ идёт в памяти. История правок окна живёт в памяти GUI (до 30 шагов). История автоисправлений hook — в памяти процесса сервера (до 20 записей на экземпляр проекта, только для локального RPC `history`, очищается при перезапуске). `resolve` в режиме «Авто» передаёт модели до 4000 символов текста и список кандидатов через штатный `experimental.generate.text` OpenCode.
- **Словарные модули:** автопапки проекта `.opencode/prompt-fixer-dictionaries/*` читаются как данные (без исполнения JS); npm-модули и модули по явному пути — это код, как и любые зависимости проекта; подключайте только доверенные словари (лицензию проверяйте сами). Сеть плагин не использует.
- Проверяется русская орфография (словарь `dictionary-ru` + частотный реранкинг + словарные модули), транслиты брендов, `-тся/-ться`, частицы через дефис и перечисленные правила пунктуации; согласование родов/падежей, стиль, причастные обороты и сложные придаточные не проверяются.
- Эвристики пунктуации и слитных/разорванных слов могут ошибаться — они всегда `ambiguous` и в режиме «Спрашивать» не применяются без пользователя (и не применяются hook без `fixAmbiguous: true`). Транслиты брендов, частицы через дефис (`чтото → что-то`) и `-тся/-ться` — уверенные находки.
- Слова вне словаря (редкие имена, жаргон) могут получить ложную подсказку — добавляйте их в словарь, «Запомнить» свой вариант или подключите словарный модуль.
- Максимум 20 000 символов за анализ; `maxIssues` по умолчанию 40 (5–120 в настройках Desktop), до 60 в RPC по умолчанию.
- Первый анализ после загрузки сервера ждёт загрузку словаря (~3 с, ~270 МБ RSS); затем словарь в памяти.
- В профиле Desktop с включённой нативной проверкой орфографии Windows/Electron могут одновременно подчёркиваться слова; плагин показывает свои находки в полосе и панели независимо. Прямое подключение к Windows Spell Checking API (COM/WinRT) требует нативного моста/отдельного процесса и в текущую политику «без процессов и сети» не входит; используйте словарные модули (Hunspell/списки слов) — см. `docs/DICTIONARIES.md`.

### API (RPC `u-prompt-fixer`, версия 2)

`POST /api/rpc/u-prompt-fixer/<method>` (используется GUI и доступен через локальный сервер OpenCode):

- `status` → `{ ok, version, rpcVersion: 2, dictionaryLoaded, dictionary, autoFixOnSend, fixAmbiguous, customFixes, historyCount }`; `dictionary` содержит `ruWords`, `enWords`, `ruForms`, `dictionary`, `modules: [{ id, kind, words, loaded, source }]`, `moduleErrors: [{ id, error }]`;
- `analyze({ text, maxIssues?, extraWords?, customFixes?: [{ from, to }] })` → `{ ok, issues, counts, total, truncated, chars }`;
- `resolve({ text, items: [{ id, original, candidates }], model? })` → `{ ok, choices: { id: index }, resolved }`;
- `history({ limit? })` → `{ ok, entries: [{ id, at, source: "hook", applied, before, after, changes: [{ original, replacement, rule, kind }] }], max: 20 }`.

Формат находки: `{ id, kind, rule, start, end, original, replacement, candidates: [{ value, score? }], ambiguous, note }`.
`kind` ∈ `typo | layout | split | join | repeat | space | punct | brand | grammar | custom`.
`rule` ∈ `spelling | word_split | word_join | en_layout | ru_layout | mixed_layout | brand_translit | tsya_infinitive | tsya_third_person | custom_fix | space_before_punct | space_after_punct | sentence_period | comma_before_conjunction | comma_before_but | intro_word | repeated_word`.

### Проверки

- `npm test` — **44/44 PASS**: 27 тестов `test/core.test.mjs` (реальный словарь: опечатки, варианты для `видет` с `видит`/`ведёт`, бренды, `-тся/-ться`, `чтото → что-то` и частицы, свой вариант, словарные модули: wordlist по пути и автопапка проекта, раскладка, слитно/раздельно, повторы, пробелы, запятые, вводные, защищённые области, лимиты, применение правок) и 17 тестов `test/gui.test.mjs` (mock-хост GUI: слот `composer.before`, постоянная панель и её скрытие, «Скрыть полосу», разбор по одной, «Исправить всё», «Спрашивать/Авто» с `resolve`, свой вариант без сброса при вводе и Enter, запоминание/удаление, многошаговая отмена и повтор, история hook и возврат исходного текста, счётчик `N из M`, устаревшая правка, toggle, словарь/настройки/модули в панели, локали RU/EN, манифест, RPC-контракт v2, статический запрет сети/процессов/eval).
- Живой OpenCode 2.6.6 (0.3.0): `status` → `version 0.3.0, rpcVersion 2`, `dictionary.modules` содержит `dictionary-ru@3` и автопапку проекта; `analyze("чтото и ктото и коечто")` → `что-то`, `кто-то`, `кое-что`; в проекте `pf-live-030` с `.opencode/prompt-fixer-dictionaries/extra/words.txt` (`прогрмма`, `моёслово`) `status` показывает модуль `extra` (2 слова), а `analyze("прогрмма и превет")` находит только `превет → привет`; `opencode run` доставил `прогрмма и моёслово` без изменений.
- Живой hook (0.2.0): `opencode run` в проекте с `.opencode/prompt-fixer-words.txt` (`моёслово`, `виндовс => Винда`) на «превет ,как дела? виндовс и опенкод и моёслово и нпм» → модель получила «привет, как дела? Винда и OpenCode и моёслово и npm»; RPC `history` вернул запись `applied: 5`.
- Установка: `opencode plugin add opencode-prompt-fixer@0.3.0` → `plugin list` показывает `u-prompt-fixer 0.3.0 opencode-prompt-fixer@0.3.0`, `plugin check` — current; ранее 0.1.1 проверен в изолированном профиле CLI 2.6.7, GitHub-установка (0.1.0/0.1.1) — в изолированных профилях.
- Визуальная проверка в окне OpenCode Desktop (полоса, панель, вкладки, поле «Свой вариант») — **не выполнялась** (нужно подтверждение GUI-части и ручной просмотр владельцем).

### Лицензия и данные

Код — MIT (`LICENSE`). Данные `data/ru-freq.txt` (топ-30 000 русских словоформ) и `data/en-common.txt` (топ-5 000 английских) — производные от [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0), см. `data/README.md` и `CREDITS.md`. Базовый словарь `dictionary-ru` (BSD-3-Clause), `nspell` (MIT); сторонние словарные модули сохраняют собственные лицензии.

---

## English

**Prompt Fixer** is an OpenCode V2 server plugin + OpenCode Desktop GUI plugin (contract 1.22, only the `server-rpc` capability) that proofreads the Russian prompt in the composer before sending.

- **Engine** (`src/core.mjs`): Russian spelling via `nspell` + `dictionary-ru` with keyboard-aware edit distance, frequency reranking, `ё` variants, context boost and up to 8 candidates (`видет` → `видит`, `ведёт`, `ведет`, `видеть`); brand transliterations (`виндовс → Windows`, `опенкод → OpenCode`, `нпм → npm`, …); `-тся/-ться` (`должна появится → должна появиться`); glued particles (`чтото → что-то`, `ктото → кто-то`, `както → как-то`, `гдето → где-то`, `когдато → когда-то`, `коечто → кое-что`); wrong keyboard layout; glued/split words; repeated words; spacing/punctuation; custom fixes. Protected regions (code, URLs, paths, mentions, slash commands, emails, file names, identifiers) are never touched.
- **Dictionary modules** (`docs/DICTIONARIES.md`): extend the base `dictionary-ru` with npm packages installed from GitHub (`npm install github:owner/repo` + package name in `options.dictionaries`), project data folders `.opencode/prompt-fixer-dictionaries/<name>/` (`.aff`+`.dic`, `words.txt`, `words.json`, auto-discovered, data only), or explicit `./...` / `github:owner/repo` entries. `status` and the panel show loaded modules and errors.
- **Composer bar** (`composer.before`): always shown while enabled (can be hidden with the `showBar` setting), honest `N of M` counter, Ask/Auto, Fix all, Review/Hide, Panel button; error card with up to 8 candidates, custom variant field (typing keeps focus; Enter applies), Apply custom, Remember, To dictionary, Skip; multi-step Undo/Redo.
- **Side panel** `Prompt Fixer` (470, tabs Check / History / Dictionary / Settings) with a «Скрыть панель» button, command `Prompt Fixer: показать / скрыть панель`, details/candidates/dictionary modules, edit history with snapshot restore, hook send history with «Вернуть исходный текст», custom words/fixes, settings (including `showBar`).
- **Server part** `u-prompt-fixer` (`src/index.ts`): RPC v2 `status` / `analyze` (+ `customFixes`) / `resolve` / `history`; optional `session.hook("prompt")` fixes confident issues before admission and keeps the last 20 send fixes in server process memory per project (never written to disk/logs, cleared on restart; available only via the authenticated local RPC). Options: `autoFixOnSend` (`true`), `fixAmbiguous` (`false`), `preload` (`true`), `customFixes`, `dictionaries`.
- **Privacy:** prompt text is never logged or written to disk; GUI edit history lives in window memory (≤ 30); hook send history lives in server memory (≤ 20 per project); only Auto `resolve` sends up to 4000 chars + candidates via OpenCode's `experimental.generate.text`. No network calls, no child processes, no `eval` in plugin code. Auto-discovered dictionary folders are data-only; explicit JS modules are trusted code like any npm dependency.
- **Install:** `opencode plugin add opencode-prompt-fixer@0.3.0` (npm, published 2026-12-22; `plugin list` shows `u-prompt-fixer 0.3.0 opencode-prompt-fixer@0.3.0`, `plugin check` current; 0.1.1 was the previous npm release, 0.2.0 was never published) or `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.3.0` (GitHub), or clone + `npm install` + `scripts/install.ps1` / `scripts/install.sh`, or a local path in `plugins`. Approve the GUI part in Desktop when asked; reload the Desktop window after updating the plugin.
- **Tests:** `npm test` — 44/44 pass (27 engine + 17 GUI mock-host/manifest/RPC/static checks). Live 0.3.0 RPC on OpenCode 2.6.6: `status` 0.3.0/rpcVersion 2, `analyze("чтото и ктото и коечто")` → `что-то`, `кто-то`, `кое-что`; project auto-folder module loaded and used in live RPC/hook. Visual check in a real Desktop window — UNKNOWN (user).
- **Links:** <https://github.com/sunpole/opencode-prompt-fixer> · release `v0.3.0` · `PUBLISHING.md` · `docs/VERIFICATION.md` · `docs/DICTIONARIES.md`.
- **License:** MIT code; frequency lists CC BY-SA 4.0 (FrequencyWords); base dictionary `dictionary-ru` BSD-3-Clause; third-party dictionary modules keep their own licenses.

---

## OpenCode plugins by sunpole

| Plugin | What it does |
|---|---|
| [Model Health](https://github.com/sunpole/opencode-model-health) | Live model health, prices and availability in an OpenCode Desktop side panel |
| [Go Usage Pin](https://github.com/sunpole/opencode-go-usage-pin) | Pinned OpenCode Go limits (5h / weekly / monthly) with accurate alerts |
| [AB Lab](https://github.com/sunpole/opencode-ab-lab) | A/B test OpenCode optimization plugins on your real projects |
| [Prompt Fixer](https://github.com/sunpole/opencode-prompt-fixer) | Proofreads Russian prompts — typos, keyboard layout, punctuation — before sending |

**Contacts:** GitHub Issues in this repository · Telegram [@SunPole](https://t.me/SunPole) · Maintainer [@sunpole](https://github.com/sunpole) · [Plugin standard](docs/PLUGIN_STANDARD.md)
