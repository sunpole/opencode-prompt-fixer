# Словари и сторонние проверки

Prompt Fixer использует **строгий базовый словарь `dictionary-ru@3`** (146 269 статей, Hunspell, BSD-3-Clause,
LibreOffice/wooorm), встроенный курируемый список современной ИТ/ИИ-лексики (274 словоформы в `DEFAULT_WORDS`) и
частотный список `data/ru-freq.txt` (30 000 словоформ, CC BY-SA 4.0). Расширенный словарь на 575 484 слова
(`ru-spelling-dictionary@1.0.9`, MPL-2.0 / CC-BY-SA-3.0) лежит в `data/ru-dict/` и подключается **опционально** как
модуль `ru-extended` / `builtin:ru-extended` (не по умолчанию: он слишком всеяден и пропускал бы слова вроде `лась`,
`сино`). Сеть во время работы плагина не используется: модуль должен уже лежать в проекте, в `node_modules` или быть
выбран пользователем локально.

## Встроенные английский и китайский словари (0.8.0)

- **Английский:** npm-пакет `dictionary-en@4.0.0` (Hunspell, лицензия **MIT AND BSD**, ~49 568 слов) +
  курируемая техлексика `data/en-tech.txt` (MIT, поддерживается проектом). Правило `en_spelling` ловит опечатки
  (`teh → the`, `recieve → receive`, до 8 вариантов, с сохранением регистра), также помечаются повторы английских
  слов. Скрипты установки копируют `dictionary-en` вместе с остальными рантайм-зависимостями. Это проверка орфографии,
  не грамматика.
- **Китайский:** `data/zh-dict.txt` — 349 040 слов упрощённого китайского с частотами из [fxsjy/jieba](https://github.com/fxsjy/jieba)
  (**MIT**, copyright © 2013 Sun Junyi, см. `data/zh-dict.LICENSE`); `data/zh-typos.txt` — 112 курируемых частых
  опечаток (MIT, поддерживается в этом репозитории). Правила: `zh_typo` (`因该 → 应该`, `时侯 → 时候`),
  `zh_punctuation` (`你好,世界 → 你好，世界`, `ambiguous`), `zh_spacing` (лишние пробелы между иероглифами и вокруг
  полноширинной пунктуации, `ambiguous`), `repeated_word` (`这个这个 → 这个`), `word_join` (`我 们 → 我们`).
  **Ограничение:** это курируемый словарь частых опечаток + сегментация jieba для повторов и разорванных слов +
  эвристики пробелов/пунктуации, а **не полная грамматика** китайского языка.
- **Код не трогается:** fenced/inline code, camelCase/PascalCase/snake_case, CLI-флаги, вызовы, dotted identifiers,
  URL и e-mail защищены от английских и китайских правил.
- **Диагностика:** `status.dictionary` содержит `enDictWords`, `enTechWords`, `zhWords`, `zhTypos`, `enDictionary`,
  `zhDictionary`; панель показывает счётчики RU/EN/ZH. Новые правила локализованы: `rule.enSpelling`, `rule.zhTypo`,
  `rule.zhPunctuation`, `rule.zhSpacing`.

## Подключение через панель (проще всего)

Откройте боковую панель **Prompt Fixer → вкладка «Словарь»**. Вверху — блок **«Словари и проверки»**:

- список подключённых модулей: `тип · источник · число слов`, идентификатор, кнопки **«Отключить»** (для всех, кроме
  встроенного) и **«Убрать из списка»** (для записей из `prompt-fixer-config.json`);
- **«Добавить файлы…»** — системный выбор файлов (можно несколько):
  - `.aff` + `.dic` — Hunspell-пара (кодировки KOI8-R, Windows-1251, UTF-8 распознаются и переводятся в UTF-8);
  - `.txt` — слова по одному в строке или через пробел, `#` — комментарий (UTF-8 или Windows-1251);
  - `.json` — массив слов или `{ "words": [...] }` (UTF-8 или Windows-1251);
  - `.mjs` / `.js` / `.cjs` — JS-модуль проверки или spell-объект (см. ниже);
- **«Добавить папку…»** — папка с данными словаря (`.aff`+`.dic`, `words.txt`, `words.json`);
- поле **«npm-пакет, github:owner/repo или ./путь к модулю проверки»** + **«Подключить»** — добавить модуль в
  `prompt-fixer-config.json` (сам пакет должен быть установлен в проекте заранее: `npm install ...`; плагин ничего не
  скачивает);
- список **отключённых** модулей с кнопкой **«Включить»**.

Куда попадают файлы:

- данные словаря копируются в `<проект>/.opencode/prompt-fixer-dictionaries/<имя>/` (`index.aff`+`index.dic` или
  `words.txt`) и подхватываются автоматически при следующей загрузке словаря (RPC сразу перезагружает словарь);
- JS-проверщик копируется в `<проект>/.opencode/prompt-fixer-checkers/<имя>.mjs`, а путь
  `./.opencode/prompt-fixer-checkers/<имя>.mjs` записывается в `dictionaries` конфига проекта;
- отключённые модули перечисляются в `disabledDictionaries` конфига проекта — файлы при этом не удаляются.

Настройки и список модулей проекта хранятся в `<проект>/.opencode/prompt-fixer-config.json`:

```json
{
  "dictionaries": ["./.opencode/prompt-fixer-checkers/my-check.mjs"],
  "disabledDictionaries": ["./.opencode/prompt-fixer-dictionaries/old-words"],
  "autoFixOnSend": true,
  "fixAmbiguous": true,
  "allowSendWithErrors": false
}
```

Текст промптов туда никогда не пишется. Файл можно править и вручную — плагин читает его при загрузке и при вызовах
RPC `dictionaries`.

## Ручное подключение (opencode.jsonc)

### Папка-данные в проекте (автоподхват, без кода)

Положите в `<проект>/.opencode/prompt-fixer-dictionaries/<имя>/` один из вариантов:

- Hunspell-пара `<имя>.aff` + `<имя>.dic` (или `index.aff` + `index.dic`, или `ru_RU.aff` + `ru_RU.dic`);
- `words.txt` — по слову в строке, `#` — комментарий (можно несколько слов через пробел);
- `words.json` — массив слов или `{ "words": ["..."] }`.

Такие папки подхватываются **автоматически** (до 10 модулей, до 400 000 слов на модуль). JavaScript из
автоподхваченных папок не исполняется — только данные.

### npm-пакет из GitHub или явный путь

В `opencode.jsonc` рядом с плагином:

```jsonc
{
  "plugins": [
    {
      "package": "opencode-prompt-fixer@0.4.0",
      "options": {
        "dictionaries": [
          "my-ru-dictionary",
          "./.opencode/prompt-fixer-dictionaries/ru_extra",
          "github:owner/ru-dictionary",
          "E:/path/to/checker.mjs"
        ]
      }
    }
  ]
}
```

- имя npm-пакета (`npm install github:owner/repo` в проекте) — ищется в `node_modules` проекта и рядом с плагином;
- `./...` / `../...` — путь от проекта (выход за пределы проекта запрещён);
- `github:owner/repo` — ищет уже скопированную папку в `.opencode/prompt-fixer-dictionaries/<repo>`;
- абсолютный путь (`E:/...` или `/...`) — файл/папка, выбранные пользователем (например, добавленные через GUI).
- до 10 модулей; отключение — добавить id модуля в `disabledDictionaries` конфига проекта или нажать «Отключить» в
  панели.

## Форматы модулей

1. **Hunspell** — папка с `.aff`+`.dic` или JS-модуль `export default { aff, dic }` (строки или `Uint8Array`).
2. **Список слов** — папка с `words.txt`/`words.json`, JS-модуль `export default ["слово", ...]` или
   `export default { words: ["слово", ...] }`.
3. **Spell-объект** — `export default { correct(word), suggest(word) }` (синхронно, без сети и процессов).
4. **Проверщик (checker)** — `export default { check(text) { return issue[] } }` или `export function check(text)`
   (также можно совмещать с `words`/`correct`). `issue`:
   ```js
   {
     start: 0,            // смещение в UTF-16 кодовых единицах исходного текста
     end: 5,              // конец фрагмента (start <= end <= длина текста)
     original: "плохо",   // необязательно; если указано, должно совпадать с text.slice(start, end)
     replacement: "хорошо",
     candidates: [{ value: "хорошо" }], // необязательно, до 8 вариантов
     ambiguous: false,    // по умолчанию true
     rule: "fixture_word",// необязательно, по умолчанию external_check
     note: "fixture"      // необязательно, показывается в пояснении
   }
   ```
   Находки проверщика получают `kind: "external"`, попадают в общий список/счётчики, применяются как остальные,
   пропускаются в защищённых областях (код, ссылки, пути и т. п.). Исключение внутри `check()` или некорректные
   смещения игнорируются и не ломают анализ.

Пример проверщика (`my-check.mjs`):

```js
export default {
  check(text) {
    const word = "плохое"
    const i = String(text).indexOf(word)
    if (i < 0) return []
    return [{ start: i, end: i + word.length, original: word, replacement: "хорошее", ambiguous: false, rule: "no_bad_word" }]
  },
}
```

## RPC `dictionaries`

`POST /api/rpc/u-prompt-fixer/dictionaries` с телом `{ input: { action, ... } }`:

- `{ "action": "list" }` / `{ "action": "reload" }` → `{ ok, dictionary, config }`;
- `{ "action": "addPaths", "paths": ["C:/dict/words.txt"], "name"?: "..." }` → копирует/регистрирует до 32 путей,
  возвращает `{ ok, added: [{ id, kind, words, slug }], dictionary, config }`;
- `{ "action": "addSpec", "spec": "my-package" }` → добавляет модуль в `dictionaries` проекта;
- `{ "action": "disable", "id": "./.opencode/prompt-fixer-dictionaries/words" }` / `enable` / `removeSpec` → меняет
  конфиг проекта и перезагружает словарь;
- ошибки возвращаются как `{ ok: false, error }` (например, `project directory is not available`, `path not found`).

## Открытые решения с GitHub: что проверено и подключено

| Репозиторий / решение | Лицензия | Статус в Prompt Fixer |
|---|---|---|
| [wooorm/dictionaries](https://github.com/wooorm/dictionaries) → `dictionary-ru`, [LibreOffice/dictionaries](https://github.com/LibreOffice/dictionaries) | BSD-3-Clause (словарь), MIT (обёртка) | **Подключён как строгая база** `dictionary-ru@3` (146 269 статей): ловит `лась`, `сино`; с современным списком и частотами даёт уровень, близкий к Windows |
| [Goudron/ru-spelling-dictionary](https://github.com/Goudron/ru-spelling-dictionary) v1.0.9 (на базе OpenCorpora) | MPL-2.0 / CC-BY-SA-3.0 | **Подключён опционально** как `ru-extended` (`data/ru-dict/`, 575 484 слова, KOI8-R→UTF-8). В панели → «Словарь» → поле модуля: `ru-extended` → «Подключить» |
| [xa9e/orthos](https://github.com/xa9e/orthos) (Rust, офлайн-корректор русского) | AGPL-3.0 | Код встроить нельзя (AGPL + CLI/процесс); **идеи правил реализованы самостоятельно** в `src/core.mjs`: `незнаю → не знаю`, `вмогу`/`немогу → не могу`, `врятли → вряд ли`, `наврятли → навряд ли`, `попрежнему → по-прежнему`, `вообщем → в общем`, `они пишкт → пишут`, `он пишкт → пишет`. Код Orthos не копировался |
| [DimaKorshikov/rulemma](https://github.com/DimaKorshikov/rulemma) | MIT (код), CC-BY-SA-3.0 (данные OpenCorpora) | Кандидат для будущего согласования родов/падежей (лемматизатор/морфоанализатор, JS/WASM); в 0.6.0 не встроен, чтобы не раздувать пакет и не добавлять зависимость |
| [KaiErikNiermann/rusty-lang-tool](https://github.com/KaiErikNiermann/rusty-lang-tool) | Apache-2.0/MIT (код), LGPL-2.1 (данные LanguageTool) | WIP, ориентирован на английский; можно подключить позже как WASM-проверщик `{ check(text) }` или внешний модуль |
| [languagetool-org/languagetool](https://github.com/languagetool-org/languagetool) | LGPL-2.1 | Полноценный сервер/Java-процесс или HTTP — противоречит политике «без процессов и сети»; допустим только как сторонний пользовательский checker-модуль |
| [quadripartite/RussianWordlist](https://github.com/quadripartite/RussianWordlist) (100 тыс. слов с частотностью) | **нет файла лицензии** | Не встроен из-за неопределённой лицензии; частоты уже покрываются `data/ru-freq.txt` (CC BY-SA 4.0) |
| [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) | CC BY-SA 4.0 | Уже используется: `data/ru-freq.txt` (30 000) и `data/en-common.txt` (5 000) |
| [Harper](https://github.com/Automattic/harper) | Apache-2.0 | Только английский, не подходит для русской проверки |

Примеры использования Orthos в качестве ориентира: `незнаю но если подумать обстрактно → не знаю но если подумать абстрактно`,
`мы врятли успеем → мы вряд ли успеем`, `я попрежнему жду → я по-прежнему жду`, `вообщем всё понятно → в общем всё понятно`,
`девочка пришёл → девочка пришла` (согласование рода пока не реализовано — кандидат для `rulemma`/ИИ-проверки).

## Диагностика

- RPC `status` → `dictionary.modules` (`id`, `kind`, `words`, `loaded`, `source`, `license`, `removable`),
  `dictionary.moduleErrors` (`id`, `error`), `dictionary.disabled`, `dictionary.checkers`.
- В панели → «Проверка» показываются подключённые модули и ошибки; вкладка «Словарь» — полный список с управлением.
- Ошибка одного модуля не ломает базовый словарь: модуль пропускается с записью в `moduleErrors`.

## Ограничения

- До 10 модулей; до 400 000 слов на модуль; файл словаря ≤ 32 МиБ; JS-модуль ≤ 1 МиБ.
- `options.dictionaries` из `opencode.jsonc` читается при загрузке серверного плагина; после изменения — `/reload` или
  перезапуск. Конфиг проекта и папки-данные перечитываются RPC `dictionaries` без перезапуска.
- Сторонние JS-модули исполняются с правами серверного плагина — подключайте только доверенный код. Сеть и процессы
  плагин не использует, но сам модуль — ваша ответственность.
- Windows Spell Checking API (COM/WinRT) не подключается: для него нужен нативный мост или отдельный процесс. Уровень
  проверки поднят строгим словарём `dictionary-ru` + современной ИТ-лексикой, частотным ранжированием, правилами
  слитных сочетаний/контекста, конвертацией пользовательских Hunspell-словарей и опциональным `ru-extended`.
- Лицензию каждого стороннего словаря проверяйте отдельно; плагин не скачивает словари сам.

## План: общий словарь правок сообщества

Личные правки (`customFixes` в `Store`, `customWords`, `.opencode/prompt-fixer-words.txt`) работают локально и
никуда не отправляются. Идея общего словаря сообщества (предложение правок через GitHub Issue без сети и токенов в
плагине, проверка скриптом и ИИ, модерация, опциональный модуль `community`) описана в
[`docs/COMMUNITY_DICTIONARY.md`](COMMUNITY_DICTIONARY.md). Статус: **запланировано, не реализовано**.
