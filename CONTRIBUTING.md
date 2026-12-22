# CONTRIBUTING

1. Прочитайте `AGENTS.md`, `TZ.md`, `README.md`.
2. `npm install`, затем `npm test` — 29/29 PASS (Node.js 20+).
3. Структура: `src/core.mjs` — чистая логика (без импортов, легко тестировать); `src/dictionary.mjs` — загрузка
   словаря и частот; `src/rpc-contract.mjs` / `src/rpc.ts` / `src/index.ts` — серверная часть OpenCode V2;
   `gui/init.js` + `gui/plugin.toml` + `gui/locales/*.json` — GUI OpenCode Desktop (contract 1.22); `data/` — частоты.
4. Меняя правила движка, добавляйте тест в `test/core.test.mjs`; меняя GUI — в `test/gui.test.mjs` (mock-хост).
5. Версия: `package.json` → `CHANGELOG.md` (секция `## X.Y.Z — YYYY-MM-DD`) → `npm run version:sync` → `npm test`.
6. Никаких сетевых вызовов, процессов и `eval` в коде плагина; текст промпта не логируется.
