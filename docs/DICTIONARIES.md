# Словари и сторонние проверки

Prompt Fixer использует базовый русский словарь **`ru-spelling-dictionary@1.0.9`** (встроен в `data/ru-dict/`:
575 484 слова, Hunspell, MPL-2.0 / CC-BY-SA-3.0; файлы перекодированы из KOI8-R в UTF-8), частотный список
`data/ru-freq.txt` (30 000 словоформ, CC BY-SA 4.0) и встроенный список современной ИТ-лексики. Если встроенные файлы
недоступны, используется fallback npm-пакет `dictionary-ru` (BSD-3-Clause). Сеть во время работы плагина не
используется: модуль должен уже лежать в проекте, в `node_modules` или быть выбран пользователем локально.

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
  проверки поднят встроенным словарём на 575 тыс. слов, частотным ранжированием, современной ИТ-лексикой и
  конвертацией пользовательских Hunspell-словарей.
- Лицензию каждого стороннего словаря проверяйте отдельно; плагин не скачивает словари сам.
