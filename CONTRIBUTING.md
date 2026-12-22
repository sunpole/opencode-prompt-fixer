# CONTRIBUTING

1. Прочитайте `AGENTS.md`, `TZ.md`, `README.md`.
2. `npm install`, затем `npm test` — 44/44 PASS (Node.js 20+): 27 тестов `test/core.test.mjs` + 17 тестов `test/gui.test.mjs`.
3. Структура: `src/core.mjs` — чистая логика (без импортов, легко тестировать); `src/dictionary.mjs` — загрузка
   словаря и частот; `src/rpc-contract.mjs` / `src/rpc.ts` / `src/index.ts` — серверная часть OpenCode V2;
   `gui/init.js` + `gui/plugin.toml` + `gui/locales/*.json` — GUI OpenCode Desktop (contract 1.22); `data/` — частоты.
4. Меняя правила движка, добавляйте тест в `test/core.test.mjs`; меняя GUI — в `test/gui.test.mjs` (mock-хост).
5. Версия: `package.json` → `CHANGELOG.md` (секция `## X.Y.Z — YYYY-MM-DD`) → `npm run version:sync` → `npm test`.
6. Никаких сетевых вызовов, процессов и `eval` в коде плагина; текст промпта не логируется и не пишется на диск.
7. GUI-панель (`ctx.AddPanel`) и поле ввода (`ctx.CreateEditor` → `ui.field`) должны оставаться на capability `server-rpc`; новые обращения к серверу — через RPC `u-prompt-fixer` с валидацией во входной схеме `src/rpc-contract.mjs`.
8. Словарные модули (`src/dictionary.mjs`): автопапки проекта — только данные (без импорта JS); явные модули — доверенный код пользователя; лимиты и формат — `docs/DICTIONARIES.md`.
