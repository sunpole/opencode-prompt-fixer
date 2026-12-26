# Localization / Локализация / 本地化

Prompt Fixer 0.9.0 ships a complete interface in three languages (introduced in 0.7.0; extended in 0.8.0 and 0.9.0)
and three full README files.

| Language | UI catalog (OpenCode Desktop locale id) | Documentation | Status |
|---|---|---|---|
| English | `gui/locales/en.json` (fallback for any other locale) | `README.md` | reviewed twice by independent subagents |
| Russian / Русский | `gui/locales/ru.json` (`ru`) | `README.ru.md` | source language of the plugin, maintained together with EN |
| Simplified Chinese / 简体中文 | `gui/locales/zh.json` (`zh`) | `README.zh.md` | reviewed four times by independent subagents |

All catalogs have the same key set; `npm test` fails if a key is missing in `ru.json`, `en.json` or `zh.json`, or if
`gui/init.js` uses a literal key that is absent. Placeholders (`{{n}}`, `{{word}}`, `{{message}}`, `{{from}}`, `{{to}}`,
`{{brand}}`, `{{dict}}`, `{{list}}`, `{{version}}`, `{{chars}}`, `{{words}}`, `{{ru}}`, `{{en}}`, `{{i}}`, `{{total}}`,
`{{hidden}}`, `{{maxIssues}}`, `{{auto}}`, `{{amb}}`, `{{allow}}`, `{{spec}}`, `{{id}}`, `{{kind}}`, `{{source}}`,
`{{note}}`, `{{count}}`, `{{model}}`) must stay intact in every translation.

## English review (2 passes)

Two separate subagents audited the entire English interface (`gui/locales/en.json`, visible strings in
`gui/init.js`, `gui/plugin.toml` description, compared against Russian) — pass 1 and pass 2. Accepted wording,
terminology, punctuation and clarity fixes were applied by the development administrator/lead (the main session
agent). All subagents work under that administrator/lead, do not edit or commit files themselves, and return concrete
findings; final decisions and commits are made by the lead.

## Chinese review (4 passes)

Four separate subagents audited the entire Simplified Chinese interface (`gui/locales/zh.json`, visible strings in
`gui/init.js`, `gui/plugin.toml` description, compared against English and Russian and cross-checked with OpenCode
Desktop's `zh` catalog for terms). Each pass returned a table of proposed replacements with reasons; the
administrator/lead applied the accepted corrections. Passes cover completeness, natural wording, consistent
terminology (prompt/composer, finding, ambiguous, dictionary, checker, send blocking, undo/redo, panel tabs),
punctuation, placeholders and compact button lengths.

## Manifest and commands

`gui/plugin.toml` `description` is a single English string (the GUI manifest has one description field):
"Smart proofreading of Russian, English and Chinese prompts: strict dictionaries (dictionary-ru, dictionary-en,
jieba Chinese), typos, layout, phrase spacing, punctuation, code protection, auto-fix on send, connectable dictionaries
and an AI assistant with automatic fallback across connected models. Interface in English, Russian and Simplified
Chinese". Command palette titles/descriptions come from the locale catalogs; `keywords` include Russian, English and
Chinese search terms.

## Notes

- The plugin checks Russian prompt text; Russian word examples inside rule descriptions (for example the conjunction
  «но» in English/Chinese UI) are intentionally kept as examples of the checked language and are explained in context.
- Technical tokens stay as-is in all catalogs: `Prompt Fixer`, `AI`, `RPC`, `u-prompt-fixer`, file names, option names
  (`autoFixOnSend`, `fixAmbiguous`, `allowSendWithErrors`, …) and paths like `.opencode/prompt-fixer-dictionaries/`.
- OpenCode Desktop locale ids `zh` (Simplified) is shipped; Traditional Chinese `zht` is not shipped in 0.7.0 and falls
  back to English. A `zht.json` catalog can be added later with the same key set.
- Russian/English/Chinese README files are full versions of the same document; when changing features, update all
  three.
- 0.9.0 adds `ai.usedModel` and `ai.vpnHint` and updates `ai.modelNote` in all three catalogs (232 keys each, matching
  placeholders `{{model}}`/`{{message}}`); no 0.8.0 keys were removed.

## По-русски

Prompt Fixer 0.7.0 содержит полный интерфейс на трёх языках и три полные версии README:

- **English:** `gui/locales/en.json` (запасной для любого другого языка), `README.md` — проверен дважды отдельными
  субагентами;
- **Русский:** `gui/locales/ru.json` (`ru`), `README.ru.md` — исходный язык плагина, поддерживается вместе с EN;
- **简体中文 (китайский упрощённый):** `gui/locales/zh.json` (`zh`), `README.zh.md` — проверен четыре раза отдельными
  субагентами.

Во всех трёх каталогах одинаковый набор ключей и одинаковые плейсхолдеры `{{...}}`; `npm test` проверяет это и
падает при пропущенном ключе или месте в `gui/init.js`. Все субагенты (переводчики и проверяющие) работают под
руководством администратора/руководителя разработки — главного агента сессии; они не редактируют и не коммитят файлы,
а возвращают конкретные находки, окончательные решения и правки вносит руководитель. Принятые правки английского
(2 прохода) и китайского (4 прохода) интерфейса внесены; подробности — в `CHANGELOG.md` и `docs/LOCALIZATION.md`.
`gui/plugin.toml` `description` — одна английская строка (у манифеста одно поле описания), ключевые слова команд
палитры включают русские, английские и китайские термины. Технические токены (`Prompt Fixer`, `AI`, `RPC`,
`u-prompt-fixer`, имена файлов и опций) и русские примеры слов в правилах (например «но») не переводятся.
Упрощённокитайская локаль `zh` поставляется; традиционная `zht` в 0.7.0 не поставляется и использует английский
запасной каталог.

## 中文

Prompt Fixer 0.7.0 提供三种语言的完整界面和三份完整 README：

- **English：** `gui/locales/en.json`（其他语言的兜底）、`README.md` — 由独立子代理检查两次；
- **Русский（俄语）：** `gui/locales/ru.json`（`ru`）、`README.ru.md` — 插件源语言，与英文版同步维护；
- **简体中文：** `gui/locales/zh.json`（`zh`）、`README.zh.md` — 由独立子代理检查四次。

三种语言目录的键集合和 `{{...}}` 占位符完全一致；`npm test` 会检查键是否齐全以及 `gui/init.js` 中是否有缺失
的字面量键。所有子代理（翻译和检查）都在开发管理员/负责人（会话主代理）的领导下工作：不自行修改或提交文件，
只返回具体发现；最终决定和修改由负责人完成。英语界面（2 轮）和中文界面（4 轮）的合理修正均已应用，详情见
`CHANGELOG.md` 和 `docs/LOCALIZATION.md`。`gui/plugin.toml` 的 `description` 是单行英文（清单只有一个描述字段），
命令面板关键词包含俄语、英语和中文词语。技术标记（`Prompt Fixer`、`AI`、`RPC`、`u-prompt-fixer`、文件名和
选项名）以及规则说明中的俄语例词（如 «но»）保留原样。0.7.0 提供简体中文 `zh`；繁体中文 `zht` 未随 0.7.0 提供，
会回退到英文。
