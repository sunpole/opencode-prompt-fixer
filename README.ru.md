# Prompt Fixer

Проверяет русские, английские и китайские промпты до отправки в OpenCode Desktop: опечатки, раскладку, транслит брендов, частицы через дефис, слитные фразы, `-тся/-ться`, пробелы и пунктуацию — с панелью проверки, автоисправлением по желанию и ИИ-помощником. Это неофициальный серверный плагин OpenCode V2 + GUI-плагин OpenCode Desktop (GUI-контракт `1.22`); OpenCode Desktop развивает команда OpenCode ([opencode.ai](https://opencode.ai)), плагин не связан с ней и не одобрен ею.

[![npm](https://img.shields.io/npm/v/opencode-prompt-fixer.svg)](https://www.npmjs.com/package/opencode-prompt-fixer) [![license](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-68%2F68-brightgreen)](PUBLISHING.md) [![Telegram](https://img.shields.io/badge/Telegram-@SunPole-26A5E4?logo=telegram&logoColor=white)](https://t.me/SunPole)

[English](README.md) · **Русский** · [中文](README.zh.md)

## Зачем это нужно

- **Ловит ошибки до отправки:** строгий русский словарь (`dictionary-ru`) + курируемая лексика IT/AI, английская орфография через `dictionary-en` + техническая лексика (`data/en-tech.txt`), китайские опечатки + словарь jieba (`data/zh-dict.txt`), раскладка клавиатуры, транслит брендов, частицы через дефис, слитные фразы, перепутанные пробелы, `-тся/-ться`, пробелы и пунктуация. Код, URL, пути, @упоминания и e-mail не затрагиваются.
- **Безопасно по умолчанию:** плагин только проверяет и показывает находки — `autoFixOnSend: false`, `fixAmbiguous: false`, `allowSendWithErrors: true`; без включения в настройках ничего не переписывается и не блокируется.
- **Словари и сторонние проверки в одном месте:** подключайте Hunspell `.aff`+`.dic`, списки слов `.txt`/`.json` и проверки `.mjs/.js/.cjs` из файлов, папки, npm или `github:` на вкладке «Словарь»; дополнительный словарь `ru-extended`; проектные модули подхватываются автоматически.
- **ИИ-помощник и ИИ-исправление одной кнопкой:** вкладка ИИ принимает запрос или быстрый пресет и отправляет промпт через OpenCode `experimental.generate.text`; кнопка с мозгом сразу применяет пресет «исправить ошибки и орфографию». Автоматический fallback пробует модель композера, затем платные модели OpenCode, подходящую бесплатную модель, другие подключённые модели и в конце провайдеры, требующие VPN.
- **Работает в новом чате:** полоса и панель доступны до первого сообщения; можно проверять находки по одной, исправить все, ввести свой вариант, отменять/повторять стрелками, переключать «Спросить/Авто» для неоднозначных мест, скрыть полосу или боковую панель. Полный интерфейс на английском, русском и упрощённом китайском.

## Быстрая установка

Требования: OpenCode Desktop 2.6.6+ (GUI-контракт `1.22`) или сервер OpenCode 2.6.6+; Node.js 20+ только для тестов и локальной разработки. Код плагина не обращается к сети; модель вызывает только OpenCode, когда ИИ-помощник, ИИ-исправление или режим «Авто» его об этом просят.

1. **GitHub (0.9.0):** `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.9.0` (без тега устанавливается последний `main`).
2. **npm (0.9.0):** `opencode plugin add opencode-prompt-fixer@0.9.0`. Проверка: `opencode plugin list` (`u-prompt-fixer 0.9.0 opencode-prompt-fixer@0.9.0`) и `opencode plugin check` (`current`).
3. **Локально:** `git clone`, `npm install`, затем `./scripts/install.ps1` (Windows) или `sh scripts/install.sh` (macOS/Linux) — копирует `src`, `gui`, `data` (включая опциональный `data/ru-dict/`), `package.json` и зависимости (`nspell`, `dictionary-ru`, `dictionary-en`, `is-buffer`) в `~/.config/opencode/plugins/opencode-prompt-fixer`. Либо после `npm install` добавьте папку проекта в `plugins` в `~/.config/opencode/opencode.jsonc`. Уберите дубль `opencode plugin add`.
4. OpenCode перезагружает серверные плагины сам; GUI-панели в открытом окне Desktop может понадобиться перезагрузка окна. Подтвердите GUI-часть Prompt Fixer в Desktop при запросе (нужна только `server-rpc`).

## Возможности

- **Русский движок:** `dictionary-ru@3` (146 269 слов) + курируемая современная лексика (274 формы) + частотный ранжирующий список, правки с учётом раскладки, варианты с `ё`, до 8 кандидатов; слитные фразы, перепутанные пробелы, транслит брендов, `-тся/-ться`, частицы через дефис, раскладка, слитые/раздельные и повторные слова, пробелы и пунктуация; свои варианты и проектные замены `.opencode/prompt-fixer-words.txt`.
- **Английский и китайский (0.8.0):** `dictionary-en@4.0.0` (~49 568 слов) + `data/en-tech.txt`; `data/zh-dict.txt` (349 040 слов jieba) и `data/zh-typos.txt` (112 пар); `en_spelling`, повторные слова, `zh_typo`, `zh_punctuation`, `zh_spacing`, `word_join`; защита кода и идентификаторов.
- **Вкладка «Словарь»:** встроенные и сторонние словари/проверки, тип/источник/число слов, счётчики RU/EN/ZH, ошибки загрузки, «Добавить файлы/папку», подключение модуля, отключение/включение/удаление; кодировки KOI8-R и Windows-1251 автоматически переводятся в UTF-8.
- **ИИ-помощник + fallback (0.9.0):** пресеты или свой запрос, исправление кнопкой с мозгом, вкладка ИИ показывает ответившую модель, `usedModel`, `fallback`, `attempted`, `vpnHint`, локализованную подсказку о VPN при сбоях OpenAI/Google; попытки ограничены, лимиты провайдера пропускают остаток его класса.
- **Интерфейс и приватность:** RPC `u-prompt-fixer` версии 3, отмена/повтор, строгая приёмка и субагенты; локальная работа, никаких сетевых вызовов из кода плагина, дочерних процессов и `eval`; личные данные не отправляются.

Подробный технический справочник: [docs/FEATURES.ru.md](docs/FEATURES.ru.md).

## Настройки и подробная документация

Все параметры необязательны; показаны значения по умолчанию. Проектный `.opencode/prompt-fixer-config.json` переопределяет их для своего проекта.

```jsonc
{
  "plugins": [
    {
      "package": "opencode-prompt-fixer@0.9.0",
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

- `autoFixOnSend` (по умолчанию `false`) —автоисправление находок в хуке `prompt`; включайте осознанно.
- `fixAmbiguous` (по умолчанию `false`) — исправлять и неоднозначные находки при отправке.
- `allowSendWithErrors` (по умолчанию `true`) — разрешать отправку при оставшихся находках; `false` вместе с `autoFixOnSend: true` блокирует отправку с неисправленными ошибками.
- `preload` (по умолчанию `true`) — прогрев словаря через 4 с после загрузки плагина.
- `customFixes` — массив `[{ "from": "виндовс", "to": "Windows" }]` для серверной стороны.
- `dictionaries` — дополнительные модули (≤ 10): npm-пакеты, `github:owner/repo`, относительные или абсолютные пути к JS-модулям; папки проекта `.opencode/prompt-fixer-dictionaries/<name>/` подхватываются автоматически.

Документация: [docs/FEATURES.ru.md](docs/FEATURES.ru.md) · [docs/DICTIONARIES.md](docs/DICTIONARIES.md) · [docs/COMMUNITY_DICTIONARY.md](docs/COMMUNITY_DICTIONARY.md) · [docs/LOCALIZATION.md](docs/LOCALIZATION.md) · [docs/SUBAGENTS.md](docs/SUBAGENTS.md) · [docs/VERIFICATION.md](docs/VERIFICATION.md) · [docs/MEDIA.md](docs/MEDIA.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [PUBLISHING.md](PUBLISHING.md).

## Проверенные возможности и ограничения

**Состояние:** публичный репозиторий, версия 0.9.0, лицензия MIT. Опубликовано на GitHub и в npm: тег/релиз `v0.9.0` (цель `7b17051`) и npm `latest` = `opencode-prompt-fixer@0.9.0` (опубликовано 26.12.2026; 41 файл, 18 432 874 Б распаковано). Автотесты: **68/68 PASS** (`npm test`: 36 движок + 24 GUI + 8 fallback).

- **Поддерживаемые языки:** русский (словарь `dictionary-ru@3`, курируемая лексика, RU-интерфейс), английский (орфография `dictionary-en@4.0.0` + техническая лексика с 0.8.0, EN-интерфейс), упрощённый китайский (опечатки и словарь jieba с 0.8.0, ZH-интерфейс). Дополнительный расширенный русский словарь Hunspell `ru-extended` подключается вручную и по умолчанию не включён; сторонние словари сохраняют свои лицензии и качество.
- **Проверено:** тесты движка и GUI, живые проверки OpenCode 0.9.0 (`ai`, `resolve`, fallback моделей по подключённым провайдерам, приоритет Command Code) и мок-тесты 0.7.0–0.8.0 записаны в [docs/VERIFICATION.md](docs/VERIFICATION.md). Живая визуальная проверка Desktop 0.9.0 — **UNKNOWN**: открытое окно Desktop должен перезагрузить и подтвердить владелец; GUI-контракт покрыт мок-тестами хоста, более ранние живые проверки Desktop (0.4.0, 0.6.x) записаны там же.
- **Ограничения:** автоисправление и блокировка отправки включаются вручную; неоднозначные находки — подсказки, пока не включён `fixAmbiguous`; ИИ-помощник и исправление одной кнопкой требуют подключённой модели и могут не сработать из-за геоблокировки провайдеров (показывается подсказка о VPN); сторонние модули и словари поставляет пользователь; плагин не переводит, не меняет смысл и не проверяет языки кроме русского, английского и китайского.
- **Приватность:** код плагина не делает сетевых вызовов и не запускает дочерних процессов; модель вызывает только OpenCode при использовании ИИ-функций; блоки кода, URL, пути, @упоминания, слэш-команды, идентификаторы и e-mail не затрагиваются.

## Другие плагины sunpole

| Плагин | Что делает | GitHub | npm |
|---|---|---|---|
| **Model Health** | Живой статус, цены и доступность моделей в боковой панели OpenCode Desktop | [sunpole/opencode-model-health](https://github.com/sunpole/opencode-model-health) | [opencode-model-health](https://www.npmjs.com/package/opencode-model-health) |
| **Go Usage Pin** | Закреплённая панель лимитов (OpenCode Go / CommandCode / ChatGPT через официальный Codex CLI) с точными пороговыми уведомлениями | [sunpole/opencode-go-usage-pin](https://github.com/sunpole/opencode-go-usage-pin) | [opencode-go-usage-pin](https://www.npmjs.com/package/opencode-go-usage-pin) |
| **AB Lab** | A/B-замер плагинов оптимизации OpenCode на реальных проектах: локальные логи, отчёт для ИИ, CLI и MCP | [sunpole/opencode-ab-lab](https://github.com/sunpole/opencode-ab-lab) | [opencode-ab-lab](https://www.npmjs.com/package/opencode-ab-lab) |
| **Prompt Fixer** | Проверка русских, английских и китайских промптов до отправки: опечатки, раскладка, пробелы и пунктуация, панель проверки | [sunpole/opencode-prompt-fixer](https://github.com/sunpole/opencode-prompt-fixer) | [opencode-prompt-fixer](https://www.npmjs.com/package/opencode-prompt-fixer) |

## Авторство, лицензия и контакты

- **Автор и сопровождающий:** **Anton Magomedov (sunpole)** — [@sunpole](https://github.com/sunpole).
- **Лицензия:** [MIT](LICENSE). Данные и сторонние словари сохраняют свои лицензии: `dictionary-ru` (BSD-3-Clause), `dictionary-en@4.0.0` (MIT AND BSD), `ru-spelling-dictionary` (MPL-2.0, данные CC BY-SA 3.0), словарь jieba (MIT), FrequencyWords (CC BY-SA 4.0), `nspell` (MIT); см. [CREDITS.md](CREDITS.md) и [docs/FEATURES.ru.md](docs/FEATURES.ru.md).
- **Контакты:** GitHub Issues этого репозитория · Telegram [@SunPole](https://t.me/SunPole).
- **Участие и безопасность:** [CONTRIBUTING.md](CONTRIBUTING.md) · [Кодекс поведения](CODE_OF_CONDUCT.md) · [SECURITY.md](SECURITY.md).
- [Стандарт плагинов](docs/PLUGIN_STANDARD.md) v2.0.
