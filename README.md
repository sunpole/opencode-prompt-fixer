# Prompt Fixer

[![npm](https://img.shields.io/npm/v/opencode-prompt-fixer.svg)](https://www.npmjs.com/package/opencode-prompt-fixer) [![license](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-54%2F54-brightgreen)](PUBLISHING.md) [![Telegram](https://img.shields.io/badge/Telegram-@SunPole-26A5E4?logo=telegram&logoColor=white)](https://t.me/SunPole)

**OpenCode V2 server plugin + OpenCode Desktop GUI plugin that proofreads Russian prompts before sending: a strict
Russian dictionary (`dictionary-ru`) + curated modern IT/AI vocabulary, typos, keyboard layout, brand transliterations,
hyphenated particles, fused phrases (`незнаю → не знаю`, `врятли → вряд ли`), -тся/-ться, spacing and punctuation;
optional (opt-in) auto-fix on send and blocking while errors remain; dictionaries and third-party check modules in the
panel (including optional extended `ru-extended` Hunspell dictionary); and an AI prompt assistant that works with the
text in the composer.**

Статус: **0.6.2 опубликован** — npm `opencode-prompt-fixer@0.6.2` (`latest` = 0.6.2, 30 файлов, 3.5 МБ packed /
13 974 046 Б unpacked, shasum `11a5c524520d32124c9566dca1328dc5aa03913f`, integrity
`sha512-gU/J0JtaneY5S0+P1bbNmjITkup69Gqo5F0KkXs18QnDIchUpvclV35PfpUzETAaOdXfNh0FRze1hDGnuwJqbA==`),
GitHub `main` `c5fc6d0` + тег/релиз `v0.6.2`.
**Главное в 0.6.2:** исправлен ввод в поля плагина в OpenCode Desktop 2.6.7 — «Свой вариант», поле слова/модуля
словаря и запрос ИИ снова получают фокус и печатаются (`editor.Version()` добавлен в ключи `view.Memo`; та же причина,
что в anomalyco/opencode#74815). В 0.6.1: дальние опечатки по частотному словарю — `оспики`, `осибки`, `ошпики` дают
вариант **`ошибки`**; строгая база `dictionary-ru@3` (146 269 статей) + 274 современные словоформы + частоты;
`лась`/`сино` ловятся, `лиса`/`сено` — норма; слитные сочетания и контекст (`незнаю → не знаю`, `врятли → вряд ли`,
`попрежнему → по-прежнему`, `вообщем → в общем`, `они пишкт → пишут`); расширенный словарь — опциональный модуль
`ru-extended`. По умолчанию автоисправление и блокировка отправки выключены. Тесты **54/54 PASS**; живая проверка
на OpenCode Desktop 2.6.7: поле «Свой вариант» и поля панели («Словарь», «ИИ») принимают фокус и ввод, после установки
0.6.2 панель показывает `v0.6.2`. Установленный глобально плагин — `opencode-prompt-fixer@0.6.2` (npm). Чек-лист
публикации — `PUBLISHING.md`, проверки — `docs/VERIFICATION.md`, словари — `docs/DICTIONARIES.md`, план общего
словаря правок сообщества (пока не реализовано) — `docs/COMMUNITY_DICTIONARY.md`.

OpenCode и OpenCode Desktop развивает команда OpenCode ([opencode.ai](https://opencode.ai)); это неофициальный
community-плагин, не связанный с командой OpenCode и не одобренный ею.

## Why use it

- **Windows-like Russian proofreading:** strict base `dictionary-ru@3` (146,269 entries) + curated modern IT/AI vocabulary
  (274 forms) + frequency reranking; optional extended `ru-extended` Hunspell dictionary (575,484 entries) can be added
  manually; catches typos, wrong keyboard layout, brand transliterations, hyphenated particles (`чтото → что-то`),
  fused phrases (`незнаю → не знаю`, `врятли → вряд ли`), `-тся/-ться`, spacing and punctuation; flags `лась`/`сино`
  while `лиса`/`сено` stay valid.
- **Opt-in auto-fix and fail-closed send (since 0.5.0):** by default the plugin only checks and shows findings —
  `autoFixOnSend: false`, `fixAmbiguous: false`, `allowSendWithErrors: true` — so it never rewrites or blocks prompts
  unless you enable it. Turn on «Автоисправлять при отправке» (and optionally turn off «Разрешать отправку с
  неисправленными ошибками» to block sends with remaining errors) in the Settings tab or `opencode.jsonc`; the hook then
  fixes findings in up to 2 passes and blocks when `allowSendWithErrors: false` and findings remain.
- **Dictionaries and third-party checks in one place:** in the Dictionary tab add local files (`.aff`+`.dic`,
  `words.txt`, `words.json`, `.mjs/.js` checker), a folder or an npm/`github:`/path module; the plugin copies data to
  the project and registers it, then you can disable/enable/remove modules without editing `opencode.jsonc`.
  KOI8-R / Windows-1251 dictionaries are converted to UTF-8 automatically.
- **AI prompt assistant:** the «ИИ» tab (and «ИИ» button in the composer bar) takes a request — type your own or use a
  quick preset — and sends the current composer prompt + request to the composer's model via OpenCode
  `experimental.generate.text`; apply the answer to the prompt with one click (undoable).
- Review issues right above the composer: fix one by one, fix all, type your own variant, undo/redo, or switch
  Ask/Auto for ambiguous spots; hide the bar (`showBar`) or side panel when you don't need them.
- Runs locally inside OpenCode Desktop; code blocks, URLs, paths, @mentions and e-mail are never touched. No network
  calls, no child processes, no `eval` in plugin code.

---

## Русский

### Что делает

Пользователь быстро набирает промпт и допускает описки, пропускает запятые, забывает переключить раскладку или пишет
названия программ по-русски. Плагин смотрит на текст **промпта** в поле ввода (не на ответы ИИ) и показывает находки в
полосе над полем ввода OpenCode Desktop, а при отправке автоматически исправляет их:

- **Строгая русская орфография (ближе к Windows):** базовый словарь — `dictionary-ru@3` (146 269 статей,
  LibreOffice/wooorm, BSD-3-Clause) + встроенный курируемый список современной ИТ/ИИ-лексики (274 формы:
  `нейросеть`, `токенизация`, `эмбеддинг`, `валидация`, `рефакторинг`, `бэкенд`, `фронтенд`, `фреймворк`, `десктоп`,
  `колбэк`, `вебхук`, `пулреквест`, `промпт`, `плагин`, …) + частотный список `data/ru-freq.txt` (30 000 форм).
  Опечатки: `превет → привет`, `исправлние → исправление`, `прогрмма → программа`, `видет → видит / ведёт / ведет /
  видеть` (до 8 вариантов, `ё`-формы и подсказка по контексту), `почиму → почему`, `нейросет → нейросети / нейросеть`,
  `лась` и `сино` теперь тоже помечаются (раньше их «съедал» слишком всеядный словарь на 575 тыс. слов; у `сино` среди
  вариантов есть `сено`), а `лиса` и `сено` остаются правильными.
  - **Слитные сочетания и контекст числа** (идеи из открытых правил Orthos/LanguageTool, реализация своя):
    `незнаю → не знаю`, `немогу → не могу`, `врятли → вряд ли`, `наврятли → навряд ли`, `попрежнему → по-прежнему`,
    `помоему → по-моему`, `вообщем → в общем / вообще`; `они пишкт → пишут`, `он пишкт → пишет`.
  - **Расширенный словарь `ru-extended`** (`ru-spelling-dictionary@1.0.9`, 575 484 слова, MPL-2.0 / CC-BY-SA-3.0)
    остался в `data/ru-dict/`, но **не включается по умолчанию** — его можно подключить в панели → «Словарь» →
    поле модуля: `ru-extended` (или `builtin:ru-extended`), если нужна более широкая, но шумная проверка.
  Это не сам Windows Spell Checking API (нативный COM/WinRT не подключается — см. «Ограничения»), но словарь и
  правила теперь строже и ближе к его поведению.
- **Транслит названий и брендов:** `виндовс → Windows`, `опенкод → OpenCode`, `нпм → npm`, `гитхаб → GitHub`,
  `гитлаб → GitLab`, `линукс → Linux`, `макос → macOS`, `макбук → MacBook`, `айфон → iPhone`, `айпад → iPad`,
  `андроид → Android`, `ютуб → YouTube`, `гугл → Google`, `телеграм → Telegram`, `ватсап → WhatsApp`,
  `фотошоп → Photoshop`, `фигма → Figma`, `ноушен → Notion`, `дискорд → Discord`, `дипсик → DeepSeek`,
  `опенаи → OpenAI`. Слово `опенкод` не входит в словарь по умолчанию — если нужно как правильное, добавьте в свой
  словарь или включите «Разрешать отправку…».
- **Орфография -тся / -ться:** `должна появится → должна появиться`, `он учиться → он учится`.
- **Слипшиеся частицы через дефис:** `чтото → что-то`, `ктото → кто-то`, `както → как-то`, `гдето → где-то`,
  `когдато → когда-то`, `коечто → кое-что` (уверенная находка, первый вариант); `что-то` и `что то` ошибок не дают.
- **Раскладка клавиатуры:** `ghbdtn → привет`, `руддщ → hello`, смешанные раскладки `cлово → слово`.
- **Слипшиеся и разорванные слова:** `исправлениеошибок → исправление ошибок`, `исправл ение → исправление`
  (для разорванного слова показывается одна находка `word_join`, без ложных замен частей).
- **Повторы слов:** `это это → это`.
- **Пробелы у знаков:** `привет ,как → привет, как`, `ошибок.то → ошибок. То`.
- **Запятые:** перед союзами `что, чтобы, если, когда, который…, где, куда, откуда, пока, хотя, поскольку, кто`,
  перед `но`, вокруг вводных слов `например, пожалуйста, к сожалению, к счастью, во-первых, во-вторых, в-третьих,
  по-моему, следовательно, итак`.
- **Свой вариант:** в карточке ошибки можно ввести свой вариант (поле сохраняет фокус и текст при наборе, Enter
  применяет), нажать «Применить свой» или «Запомнить» — замена сохранится в `Store` Desktop (`customFixes`, до 100) и
  в следующий раз слово сразу получит этот вариант. Для проекта замены можно задать в
  `.opencode/prompt-fixer-words.txt` строкой `слово => замена`.
- **Словари и сторонние проверки (GUI):** во вкладке «Словарь» панели — список подключённых словарей/проверок
  (встроенный, проектные папки, npm/`github:`/пути, JS-проверки), их тип/источник/число слов, ошибки загрузки,
  кнопки **«Добавить файлы…»**, **«Добавить папку…»**, поле «модуль/пакет» + **«Подключить»**, а также
  **«Отключить» / «Включить» / «Убрать из списка»**:
  - файлы `.aff` + `.dic` (Hunspell; KOI8-R, Windows-1251 и UTF-8 автоматически переводятся в UTF-8),
    `.txt` / `.json` (список слов; UTF-8 или Windows-1251), `.mjs` / `.js` / `.cjs` (сторонний проверщик или
    spell-объект) — данные копируются в проект в `.opencode/prompt-fixer-dictionaries/<имя>/` или
    `.opencode/prompt-fixer-checkers/<имя>.mjs` и подхватываются сразу;
  - папка с данными словаря — тоже копируется в проект;
  - npm-пакет, `github:owner/repo` или `./путь` — модуль должен уже быть установлен/лежать в проекте (плагин ничего
    не скачивает из сети);
  - сторонний проверщик — JS-модуль `export default { check(text) { return [{ start, end, original, replacement,
    ambiguous, rule, note }] } }`; его находки попадают в общий список (`kind: external`) и могут применяться как
    остальные; упавший или вернувший мусор проверщик игнорируется и не ломает анализ. Подробности и примеры —
    `docs/DICTIONARIES.md`.
- **ИИ-помощник по промпту (вкладка «ИИ»):** напишите запрос («перепиши короче», «сделай понятнее», «что не так с
  промптом?») или нажмите быстрый пресет — «Исправить ошибки и улучшить», «Сделать понятнее», «Сократить», «Добавить
  требования», «Что не так с промптом?». Плагин отправляет **текущий текст из поля ввода** и ваш запрос выбранной в
  композере модели через штатный API OpenCode (`experimental.generate.text`, RPC `ai`), показывает ответ и даёт
  кнопку **«Заменить промпт»** (замену можно отменить кнопкой «Вернуть как было»). Быстрый вход — кнопка **«ИИ»** в
  полосе над полем ввода.
- **Не трогает:** блоки кода ```` ``` ````, инлайн-код, URL, markdown-ссылки, пути к файлам, `@упоминания`,
  слэш-команды, e-mail, имена файлов, идентификаторы с цифрами/подчёркиваниями, настоящие английские слова.

Спорные места (несколько близких кандидатов, слитные/разорванные слова, пунктуация) помечаются `ambiguous`. Транслиты
брендов, частицы через дефис и `-тся/-ться` — уверенные находки.

### Автоисправление при отправке и запрет отправки с ошибками (по умолчанию выключены)

С версии 0.5.0 по умолчанию плагин **только проверяет** текст и показывает находки в полосе/панели. Серверный hook при
отправке ничего не меняет и не блокирует: `autoFixOnSend: false`, `fixAmbiguous: false`, `allowSendWithErrors: true`.
Никто не исправляет и не задерживает промпты без вашего явного решения — автоматизация включается в настройках.

Если она нужна, откройте панель → «Настройки» (значения сохраняются **для проекта** в
`<проект>/.opencode/prompt-fixer-config.json`; те же опции можно задать в `opencode.jsonc`):

- **«Автоисправлять при отправке»** (`autoFixOnSend`, по умолчанию **выкл**) — hook анализирует промпт и применяет
  находки (до двух проходов «анализ → применить», чтобы охватить пересечения и новые находки);
- **«Исправлять спорные места при отправке»** (`fixAmbiguous`, по умолчанию **выкл**) — вместе с уверенными
  исправлять и спорные находки (запятые, слипшиеся/разорванные слова и т. п.);
- **«Разрешать отправку с неисправленными ошибками»** (`allowSendWithErrors`, по умолчанию **вкл**) — пока включено,
  оставшиеся находки не мешают отправке. Чтобы получить запрет отправки, выключите этот переключатель **вместе** с
  включённым `autoFixOnSend`: тогда после автоисправления оставшиеся находки заставят hook выбросить ошибку, и OpenCode
  **не допустит промпт к модели** (в CLI `opencode run` это `UnexpectedStatus: 500` и код выхода 1; в Desktop —
  `Checking delivery · server error` и уведомление «При отправке исправлено: N»).

Пример включения автоисправления и запрета отправки с ошибками в `opencode.jsonc`:
`"autoFixOnSend": true, "fixAmbiguous": true, "allowSendWithErrors": false`. Без этих строк (или с умолчаниями
`false / false / true`) hook не вмешивается в отправку.

Не трогаются hook'ом: слэш-команды, промпты длиннее 20 000 символов и промпты с вложениями/упоминаниями/скиллами
(`agents`, `skills`, `files`) — чтобы не сбить смещения. Текст промпта не пишется в логи и на диск.

### Интерфейс (OpenCode Desktop, contract 1.22)

**Полоса над полем ввода (`composer.before`)** видна всегда, пока проверка включена (скрывается настройкой `showBar`):

- строка статуса: `Найдено ошибок: N` / `Найдено ошибок: N из M` / `Ошибок не найдено` / `Проверка текста включена`;
- переключатель **«Спрашивать / Авто»** для спорных мест, кнопки **«Исправить всё»**, **«Разобрать / Скрыть»**,
  **«ИИ»** (открывает панель на вкладке ИИ) и **«Панель»**;
- карточка текущей ошибки: `Пункт 1 из N`, пояснение правила, `было → станет`, `‹` / `›`, до 8 вариантов,
  **«Применить»**, **«Пропустить»**, **«В словарь»**, строка **«Свой вариант»** с полем ввода, **«Применить свой»**,
  **«Запомнить»**;
- список всех ошибок (до 30 строк, остальные — счётчиком), **«Вернуть как было» / «Повторить»** — многошаговая
  история правок в памяти окна (до 30 шагов).

**Боковая панель `Prompt Fixer`** (470, вкладки **Проверка / История / Словарь / ИИ / Настройки**) открывается
кнопкой «Панель», кнопкой «ИИ» или командой «Prompt Fixer: открыть панель»; закрывается кнопкой «Скрыть панель»,
командой «показать / скрыть панель»; настройка «Показывать полосу над полем ввода» убирает полосу.

- **Проверка** — длина текста и число слов, разбивка по типам, все находки с пояснением, оригиналом, заменой и
  вариантами, сведения о словаре, подключённых словарях/проверках и версии сервера; кнопки «Проверить снова»,
  «Исправить всё», «Разобрать / Скрыть».
- **История** — правки в поле ввода (время, что изменено, было → стало, «Вернуть это состояние») и автоисправления при
  отправке (последние 20 в памяти сервера; что исправлено, было → стало, «Вернуть исходный текст»).
- **Словарь** — подключение словарей и сторонних проверок (см. выше), свои замены (`from → to`, удаление), слова,
  которые не считать ошибками (добавление/удаление), подсказка про `.opencode/prompt-fixer-words.txt`.
- **ИИ** — запрос к ИИ, быстрые пресеты, ответ, «Заменить промпт».
- **Настройки** — включение проверки, показ полосы, режим спорных мест, подбор по контексту в «Авто», переключатели
  отправки (`autoFixOnSend`, `fixAmbiguous`, `allowSendWithErrors`), лимит находок, текущие опции сервера.

Команды в палитре: «Prompt Fixer: включить/выключить проверку текста», «Prompt Fixer: открыть панель»,
«Prompt Fixer: показать / скрыть панель». Настройки Desktop `Store` (`settings`): `enabled`, `mode`, `maxIssues`,
`aiResolve`, `customWords`, `customFixes`, `showBar` (и зеркала `autoFixOnSend`, `fixAmbiguous`,
`allowSendWithErrors`; сервер — источник истины для отправки).

Режимы спорных мест в поле ввода:

- **Спрашивать** (по умолчанию): «Исправить всё» вносит только уверенные правки, затем открывает первую спорную
  находку и показывает варианты. Запятые и слипшиеся/разорванные слова применяются только по явному выбору.
- **Авто**: «Исправить всё» применяет всё; для спорных слов с несколькими кандидатами лучший вариант подбирается по
  контексту моделью из композера (`experimental.generate.text`, строгий JSON; при ошибке — локальный лучший
  кандидат).

### Установка

Требования: OpenCode Desktop 2.6.6+ (GUI-контракт 1.22) или сервер OpenCode 2.6.6+; Node.js 20+ — только для тестов.
Код плагина в сеть не ходит; сетевой вызов делает только OpenCode, когда ИИ-помощник или режим «Авто» просит модель.

1. **npm:** `opencode-prompt-fixer@0.6.2` опубликован (`latest` = 0.6.2):
   `opencode plugin add opencode-prompt-fixer@0.6.2`. Проверено: `opencode plugin list` →
   `u-prompt-fixer 0.6.2 opencode-prompt-fixer@0.6.2`, `opencode plugin check` → `u-prompt-fixer 0.6.2 (current)`.
2. **GitHub:** `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.6.2` (тег и релиз `v0.6.2` опубликованы;
   без `#v0.6.2` поставится последняя версия из `main`).
3. **Локально из репозитория:** `git clone`, `npm install`, затем:
   - `./scripts/install.ps1` (Windows) или `sh scripts/install.sh` (macOS/Linux) — копирует `src`, `gui`, `data`
     (включая встроенный словарь `data/ru-dict/`), `package.json` и рантайм-зависимости (`nspell`, `dictionary-ru`,
     `is-buffer`) в `~/.config/opencode/plugins/opencode-prompt-fixer`;
   - или добавьте путь к папке проекта в `plugins` глобального `~/.config/opencode/opencode.jsonc` (после
     `npm install`).
4. Проверить: `opencode plugin list` должен показать `u-prompt-fixer` версии `0.6.2`. OpenCode перезагружает серверные
   плагины сам; GUI-панель в открытом окне Desktop может потребовать перезагрузки окна. В Desktop подтвердите
   GUI-часть Prompt Fixer (запрашивает только `server-rpc`).

Опции в `opencode.jsonc` (все необязательны; значения по умолчанию — как ниже; проектный
`.opencode/prompt-fixer-config.json` перекрывает их для своего проекта):

```jsonc
{
  "plugins": [
    {
      "package": "opencode-prompt-fixer@0.6.2",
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

- `autoFixOnSend` (по умолчанию **`false`**) — автоисправлять находки в hook `prompt`; включайте осознанно (`true`).
- `fixAmbiguous` (по умолчанию **`false`**) — вместе с уверенными исправлять и спорные находки при отправке.
- `allowSendWithErrors` (по умолчанию **`true`**) — разрешать отправку, если находки остались; чтобы запретить
  отправку с неисправленными ошибками, задайте `false` вместе с `autoFixOnSend: true`.
- `preload` (по умолчанию `true`) — прогрев словаря через 4 с после загрузки плагина.
- `customFixes` — массив `[{ "from": "виндовс", "to": "Windows" }]` для серверной стороны.
- `dictionaries` — дополнительные модули (≤ 10): npm-пакеты (в т.ч. `npm install github:owner/repo` в проекте),
  `github:owner/repo`, пути от проекта или абсолютные пути к JS-модулям; папки проекта
  `.opencode/prompt-fixer-dictionaries/<имя>/` подхватываются автоматически.

### Приватность и ограничения

- **Текст промпта не пишется в логи и на диск.** Анализ идёт в памяти. История правок окна живёт в памяти GUI (до 30
  шагов). История автоисправлений hook — в памяти процесса сервера (до 20 записей на экземпляр проекта, очищается при
  перезапуске). В проектные файлы плагин пишет только настройки/подключённые словари по явным действиям пользователя:
  `.opencode/prompt-fixer-config.json` (булевы флаги и имена/пути словарей — без текста промптов),
  `.opencode/prompt-fixer-dictionaries/<имя>/` и `.opencode/prompt-fixer-checkers/<имя>.mjs` (выбранные вами файлы).
- **Обращения к модели:** ИИ-помощник (`ai`) отправляет в `experimental.generate.text` до 20 000 символов промпта и
  до 4 000 символов вашего запроса; режим «Авто» (`resolve`) — до 4 000 символов текста и список кандидатов; модель —
  выбранная в композере (может быть облачной, со своими правилами провайдера). Вся сеть — только через штатный API
  OpenCode; в коде плагина сети, процессов и `eval` нет (проверяется статическим тестом).
- **Словари:** автопапки проекта `.opencode/prompt-fixer-dictionaries/*` читаются как данные (без исполнения JS);
  npm-модули, JS-проверки и модули по явному пути — это код, как и любые зависимости проекта; подключайте только
  доверенные (лицензию проверяйте сами).
- **Уровень проверки:** словарь покрывает морфологию и современную лексику, близко к Windows, но согласование родов,
  падежей, стиль, причастные/деепричастные обороты и сложные придаточные не проверяются; английская орфография не
  проверяется (кроме распознавания раскладки и частых английских слов); эвристики пунктуации и слитных/разорванных
  слов могут ошибаться (они `ambiguous`, в режиме «Спрашивать» без пользователя не применяются; при отправке
  исправляются только если пользователь включил `autoFixOnSend: true` и `fixAmbiguous: true`).
- **Блокировка отправки (по умолчанию выключена):** по умолчанию `allowSendWithErrors: true` и `autoFixOnSend: false`,
  поэтому hook ничего не блокирует и не меняет. Если пользователь включил `autoFixOnSend: true` и выключил
  `allowSendWithErrors` (`false`), то при оставшихся находках OpenCode не допускает промпт к модели; в CLI это
  `UnexpectedStatus: 500` и код выхода 1, в Desktop — `Checking delivery · server error` (типизированного отказа в API
  OpenCode пока нет). Промпты с вложениями/упоминаниями/скиллами не проверяются и не блокируются. Подробнее — в
  `docs/VERIFICATION.md`.
- **Ресурсы:** первый анализ после загрузки сервера ждёт загрузку базового словаря (обычно ~1–2 с, ~110 МБ RSS; при
  подключённом `ru-extended` — ~4 с и ~350–410 МБ), затем словарь в памяти и повторные загрузки после смены модулей
  используют закэшированный базовый словарь. Максимум 20 000 символов за анализ; `maxIssues` по умолчанию 40 (5–120 в
  настройках Desktop), до 60 в RPC по умолчанию.
- **Windows Spell Checking API** (COM/WinRT) напрямую не подключается: для него нужен нативный мост или отдельный
  процесс, что противоречит политике «без процессов и сети». Уровень поднят за счёт строгого базового словаря, 274
  современных словоформ, частот, правил слитных сочетаний/контекста и подключаемых словарных модулей (включая
  `ru-extended` и любые Hunspell/списки слов через панель).

### API (RPC `u-prompt-fixer`, версия 3)

`POST /api/rpc/u-prompt-fixer/<method>` (используется GUI и доступен через локальный сервер OpenCode):

- `status` → `{ ok, version, rpcVersion: 3, dictionaryLoaded, dictionary, autoFixOnSend, fixAmbiguous, allowSendWithErrors, customFixes, historyCount, hasProject }`; `dictionary` содержит `dictionary`, `license`, `ruWords`, `ruLemmas`, `freqWords`, `enWords`, `ruForms`, `modules: [{ id, kind, words, loaded, source, license?, removable }]`, `moduleErrors`, `disabled`, `checkers`;
- `analyze({ text, maxIssues?, extraWords?, customFixes? })` → `{ ok, issues, counts, total, truncated, chars }` (учитывает загруженные checker-модули);
- `resolve({ text, items: [{ id, original, candidates }], model? })` → `{ ok, choices: { id: index }, resolved }`;
- `history({ limit? })` → `{ ok, entries, max: 20 }`;
- `settings({ autoFixOnSend?, fixAmbiguous?, allowSendWithErrors? })` → сохраняет переданные флаги в проект и возвращает `{ ok, autoFixOnSend, fixAmbiguous, allowSendWithErrors, persisted }`; без полей — читает текущие;
- `dictionaries({ action: "list" | "reload" | "addPaths" | "addSpec" | "disable" | "enable" | "removeSpec", paths?, spec?, id?, name? })` → `{ ok, added?, dictionary, config?, error? }`;
- `ai({ text, request, model? })` → `{ ok, text }` (ответ/переписанный промпт) или `{ ok: false, error }`.

Формат находки: `{ id, kind, rule, start, end, original, replacement, candidates: [{ value, score? }], ambiguous, note }`.
`kind` ∈ `typo | layout | split | join | repeat | space | punct | brand | grammar | custom | external`.
`rule` ∈ `spelling | word_split | word_join | en_layout | ru_layout | mixed_layout | brand_translit | tsya_infinitive | tsya_third_person | custom_fix | space_before_punct | space_after_punct | sentence_period | comma_before_conjunction | comma_before_but | intro_word | repeated_word | external_check | <rule стороннего проверщика>`.

### Проверки

- `npm test` — **54/54 PASS**: 33 теста `test/core.test.mjs` (реальный встроенный словарь: опечатки, современная ИТ-лексика, строгая база `dictionary-ru@3` и `лась`/`сино`, слитные сочетания и контекст числа, бренды, `-тся/-ться`, частицы, разорванные слова без ложных замен, словарные модули, checker-модуль и защита от падений, установка словарей с Windows-1251/KOI8-R, отключение/включение, конфиг проекта, `fixPromptForSend` с флагами, применение правок) и 21 тест `test/gui.test.mjs` (mock-хост GUI: слот `composer.before`, панель, разбор по одной, «Исправить всё», Ask/Auto с `resolve`, свой вариант и Enter, многошаговая отмена, история hook, счётчик `N из M`, устаревшая правка, переключатели отправки, вкладка «Словарь» с файлами/папкой/модулем/отключением, вкладка «ИИ» с запросом/ответом/заменой/отменой/ошибкой, локали RU/EN, манифест, RPC v3, статический запрет сети/процессов/eval).
- Живой OpenCode 2.6.6 (0.4.0, локальный путь плагина): `POST /api/rpc/u-prompt-fixer/status` → `version 0.4.0, rpcVersion 3, dictionary.ruWords 575484, dictionary.dictionary "ru-spelling-dictionary@1.0.9"`, `autoFixOnSend true, fixAmbiguous true, allowSendWithErrors false`; `analyze("превет я думаю что нейросет колбэк")` → `превет → привет`, спорная запятая, `нейросет → нейросети/нейросеть/нейронет`; `settings` сохранил флаги в проект; `dictionaries addPaths` скопировал `words.txt` (`пфживойслово`, `моёслово`) в проект и `analyze` перестал считать `пфживойслово` ошибкой; `disable`/`enable` работают; `ai` вернул ответ модели; `opencode run --standalone` с `fixAmbiguous: false` и `allowSendWithErrors: false` завершился `UnexpectedStatus: 500` (промпт не ушёл модели), а с `fixAmbiguous: true` доставил модели исправленный «привет, как дела? Повтори моё сообщение дословно.», с `allowSendWithErrors: true` пропустил спорный промпт без блокировки.
- Живой OpenCode 2.6.6 (0.5.0, локальный путь, изолированный `XDG_CONFIG_HOME`, порт 28950): `status` → `version 0.5.0, rpcVersion 3, autoFixOnSend false, fixAmbiguous false, allowSendWithErrors true` (новые безопасные значения по умолчанию); лог загрузки `[prompt-fixer] v0.5.0 loaded … autoFixOnSend=false · fixAmbiguous=false · allowSendWithErrors=true`; тестовый сервер остановлен. Тесты/статус npm-версии 0.5.0 проверяются после публикации (см. `docs/VERIFICATION.md`).
- **Визуальная проверка в живом окне OpenCode Desktop 2.6.6 (23.12.2026) — PASS:** плагин 0.4.0 с локального пути подхватился в работающем окне Desktop (запрос разрешения `prompt-fixer` с описанием 0.4.0); в полосе над полем ввода появились кнопки «ИИ» и «Панель» и счётчик `Найдено ошибок: 2` на тестовом тексте; карточка/список/«Вернуть как было» работают; панель `Prompt Fixer v0.4.0` открылась с вкладками Проверка/История/Словарь/ИИ/Настройки; вкладка «Словарь» показала `hunspell · bundled · 575484`, `ru-spelling-dictionary@1.0.9`, кнопки «Добавить файлы…», «Добавить папку…», поле модуля и «Подключить»; вкладка «ИИ» по пресету «Что не так с промптом?» получила ответ модели, «Заменить промпт» заменил текст в поле ввода, «Вернуть как было» вернул исходный; вкладка «Настройки» показала три переключателя отправки (`вкл / вкл / выкл`); тестовый черновик очищен, панель закрыта. - **Экран блокировки отправки в Desktop 2.6.6 — PASS (23.12.2026):** в черновике проекта 060 (npm-копия 0.4.0) переключатели «Настройки» переведены в `автоисправление вкл / спорные вкл / отправка с ошибками выкл` (RPC `settings` записал `.opencode/prompt-fixer-config.json`); при отправке текста с 100 опечатками hook исправил 80 находок за проход и заблокировал остаток: в ленте `Checking delivery · server error`, в полосе «При отправке исправлено: 80 — подробности в панели», в логе `Prompt Fixer: 80 issue(s) remain after auto-fix...` (entrypoint npm-кэша 0.4.0); модель промпт не получила. После теста переключатели возвращены в исходные значения (`выкл / выкл / вкл`), тестовые вкладки закрыты; в локальной истории остались две тестовые сессии `Приветствие`/`Greeting` (созданы при проверке, удалить по решению владельца).
- `docs/DICTIONARIES.md` — форматы модулей, подключение через GUI и вручную, ограничения. `docs/VERIFICATION.md` — полный журнал проверок. `docs/COMMUNITY_DICTIONARY.md` — план общего словаря правок сообщества: личные правки, предложение через GitHub Issue, ИИ- и скрипт-проверка, модерация (пока не реализовано).

### Лицензия и данные

Код — MIT (`LICENSE`). Базовый словарь — `dictionary-ru` (LibreOffice/wooorm, BSD-3-Clause). Встроенный
`data/ru-dict/` — `ru-spelling-dictionary` v1.0.9 (`Goudron/ru-spelling-dictionary`), лицензия **MPL-2.0**
(`data/ru-dict/LICENSE`), данные также производны от OpenCorpora (**CC BY-SA 3.0**); исходные файлы KOI8-R
перекодированы в UTF-8 без изменения состава слов; теперь это опциональный модуль `ru-extended`, а не база по
умолчанию. Частотные списки `data/ru-freq.txt` (30 000 русских словоформ) и `data/en-common.txt` (5 000 английских) —
производные от [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (**CC BY-SA 4.0**), см. `data/README.md`
и `CREDITS.md`. `nspell` (MIT); сторонние словарные модули сохраняют собственные лицензии. Идеи правил слитных
сочетаний/контекста — из открытых обзоров [Orthos](https://github.com/xa9e/orthos) (AGPL, код не копировался) и
LanguageTool; см. `CREDITS.md` и `docs/DICTIONARIES.md`.

---

## English

**Prompt Fixer** is an OpenCode V2 server plugin + OpenCode Desktop GUI plugin (contract 1.22, only the `server-rpc` capability) that proofreads the Russian prompt in the composer before sending.

- **Windows-like Russian engine** (`src/core.mjs`, `src/dictionary.mjs`): strict base `dictionary-ru@3` (146,269 entries, BSD-3-Clause) + curated modern IT/AI vocabulary (274 forms) + 30k frequency list; optional `ru-extended` module (`ru-spelling-dictionary@1.0.9`, 575,484 entries, MPL-2.0 / CC-BY-SA-3.0) is connected manually; keyboard-aware edit distance, frequency reranking, `ё` variants, context boost, up to 8 candidates (`видет` → `видит`, `ведёт`, `ведет`, `видеть`); `лась`/`сино` are flagged (`сино` → `сено` among candidates), `лиса`/`сено` stay clean; fused phrases `незнаю → не знаю`, `врятли → вряд ли`, `попрежнему → по-прежнему`, `вообщем → в общем`, `они пишкт → пишут`; brand transliterations; `-тся/-ться`; hyphenated particles; wrong keyboard layout; glued/split words (a broken word produces one `word_join` finding); repeated words; spacing/punctuation; custom fixes. Protected regions (code, URLs, paths, mentions, slash commands, emails, file names, identifiers) are never touched.
- **Auto-fix and fail-closed send are opt-in (since 0.5.0):** defaults are `autoFixOnSend: false`, `fixAmbiguous: false`, `allowSendWithErrors: true` — out of the box the plugin only checks and shows findings and never rewrites or blocks prompts on send. Enable «Автоисправлять при отправке» (and turn off «Разрешать отправку с неисправленными ошибками» if blocking is wanted) in the panel Settings tab or set the options in `opencode.jsonc` / the project config. When enabled, `fixPromptForSend` runs up to two analyze→apply passes, and if findings remain with `allowSendWithErrors: false` the `prompt` hook throws so OpenCode does not admit the prompt (CLI: `UnexpectedStatus: 500`, exit 1; Desktop: `Checking delivery · server error`).
- **Dictionaries and third-party checks in the panel:** the Dictionary tab lists loaded modules (bundled base, project folders, npm/`github:`/paths, JS checks) with kind/source/words/errors and lets you add files (`.aff`+`.dic`, `.txt`, `.json`, `.mjs/.js/.cjs`), a data folder, or a module spec; data is copied to `.opencode/prompt-fixer-dictionaries/<name>/` or `.opencode/prompt-fixer-checkers/<name>.mjs` and registered; modules can be disabled/enabled/removed. KOI8-R and Windows-1251 dictionaries/lists are converted to UTF-8. A checker module exports `{ check(text) }` returning issues (`kind: external`); broken checkers are isolated. Details: `docs/DICTIONARIES.md`.
- **AI prompt assistant:** the «ИИ» / «AI» tab (and «ИИ» / «AI» button in the composer bar) sends the current composer prompt + the user's request (free text or quick presets: fix errors and improve, make clearer, shorten, add requirements, what is wrong) to the composer's model through OpenCode `experimental.generate.text` (RPC `ai`), shows the answer and can replace the prompt with one click (undoable).
- **Composer bar** (`composer.before`): status, Ask/Auto, Fix all, Review/Hide, AI, Panel; error card with up to 8 candidates, custom variant, undo/redo (30 steps). **Side panel** `Prompt Fixer` (470; tabs Check / History / Dictionary / AI / Settings) with save history, send-fix history, custom words/fixes, dictionaries/checks, AI assistant and settings.
- **Server part** `u-prompt-fixer` (`src/index.ts`): RPC v3 `status`, `analyze`, `resolve`, `history`, `settings`, `dictionaries`, `ai`; optional `session.hook("prompt")` (no-op by default; with `autoFixOnSend: true` fixes findings, with `allowSendWithErrors: false` blocks remaining ones) and in-memory send history (≤ 20 per project). Options: `autoFixOnSend` (`false`), `fixAmbiguous` (`false`), `allowSendWithErrors` (`true`), `preload` (`true`), `customFixes`, `dictionaries`.
- **Privacy:** prompt text is never logged or written to disk; GUI edit history lives in window memory (≤ 30); hook send history lives in server memory (≤ 20 per project); AI `ai` sends up to 20,000 prompt chars + 4,000 request chars and Auto `resolve` sends up to 4,000 chars + candidates via OpenCode's `experimental.generate.text`; project files written only on explicit user actions contain flags/specs/copied dictionary files, no prompt text. No network calls, no child processes, no `eval` in plugin code. Auto-discovered dictionary folders are data-only; explicit JS modules are trusted code like any npm dependency.
- **Install:** npm `opencode-prompt-fixer@0.6.2` is published (`latest` = 0.6.2): `opencode plugin add opencode-prompt-fixer@0.6.2`; or `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.6.2`; or clone + `npm install` + `scripts/install.ps1` / `scripts/install.sh` (copies `data/` including the optional extended dictionary), or a local path in `plugins`. Verified: `opencode plugin list` → `u-prompt-fixer 0.6.2 opencode-prompt-fixer@0.6.2`, `opencode plugin check` → current; the npm-cached copy loads with opt-in defaults. Approve the GUI part in Desktop when asked; reload the Desktop window after updating.
- **Tests:** `npm test` — 54/54 pass (33 engine + 21 GUI). 0.6.2: `editor.Version()` is part of the `view.Memo` keys for the slot and panel fields, so «Свой вариант», dictionary word/module fields and the AI request field take focus and input in Desktop 2.6.7 (live check: click focuses the field, typed text appears, Backspace clears; GUI regression test added). 0.6.0 strict dictionary checked (`лась`/`сино` flagged, `лиса`/`сено` clean, fused phrases/context number); 0.5.0 defaults checked live on OpenCode 2.6.6: `status` returns `version 0.5.0 / rpcVersion 3 / autoFixOnSend false / fixAmbiguous false / allowSendWithErrors true`; default hook does not rewrite or block; opt-in auto-fix/blocking checked in 0.4.0 live runs (`opencode run --standalone`: `UnexpectedStatus: 500` when enabled and remaining; fixed prompt delivered with `fixAmbiguous: true`; allowed with `allowSendWithErrors: true`). 0.4.0 live checks: `status` 0.4.0/rpcVersion 3/575484 words; `analyze` modern typos; `settings` persisted; `dictionaries addPaths`/`disable`/`enable`; `ai` answered. Desktop 2.6.6 visual check — PASS (see Russian section), including the live blocked-send screen (`Checking delivery · server error`, notice `При отправке исправлено: 80`, hook blocks with remaining issues under npm-cached 0.4.0; settings switches toggled via UI/RPC and restored).
- **Links:** <https://github.com/sunpole/opencode-prompt-fixer> · release `v0.6.2` · npm `opencode-prompt-fixer@0.6.2` · `PUBLISHING.md` · `docs/VERIFICATION.md` · `docs/DICTIONARIES.md` · `docs/COMMUNITY_DICTIONARY.md` (planned community fixes, RU).
- **License:** MIT code; base `dictionary-ru` BSD-3-Clause (LibreOffice/wooorm); optional bundled `ru-spelling-dictionary@1.0.9` MPL-2.0 / CC-BY-SA-3.0 (OpenCorpora, not default); frequency lists CC BY-SA 4.0 (FrequencyWords); third-party dictionary modules keep their own licenses. Rule ideas inspired by Orthos/LanguageTool public docs, no AGPL code copied.

---

## OpenCode plugins by sunpole

| Plugin | What it does |
|---|---|
| [Model Health](https://github.com/sunpole/opencode-model-health) | Live model health, prices and availability in an OpenCode Desktop side panel |
| [Go Usage Pin](https://github.com/sunpole/opencode-go-usage-pin) | Pinned OpenCode Go limits (5h / weekly / monthly) with accurate alerts |
| [AB Lab](https://github.com/sunpole/opencode-ab-lab) | A/B test OpenCode optimization plugins on your real projects |
| [Prompt Fixer](https://github.com/sunpole/opencode-prompt-fixer) | Proofreads Russian prompts — typos, keyboard layout, punctuation — before sending |

**Contacts:** GitHub Issues in this repository · Telegram [@SunPole](https://t.me/SunPole) · Maintainer [@sunpole](https://github.com/sunpole) · [Plugin standard](docs/PLUGIN_STANDARD.md)
