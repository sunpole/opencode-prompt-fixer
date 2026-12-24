# Subagents — roles, strict acceptance and minimal reports

Project agents live in `.opencode/agents/` (OpenCode V2 Markdown agents, `mode: subagent`/`all`) and are committed to the
repository. Each answers only for its own role; the manager/administrator coordinates the others.

| Agent | File | Role | Permissions |
|---|---|---|---|
| **project-manager** | `.opencode/agents/project-manager.md` | Manager/administrator: plans the project and edits, splits work between developer, verifier and acceptance reviewer, enforces the acceptance bar, makes final decisions | all tools, may launch subagents |
| **code-developer** | `.opencode/agents/code-developer.md` | Code development only: code, tests, data, docs in the assigned scope; runs targeted tests; no own acceptance score, no git commit/push | edit + shell; subagent denied |
| **code-verifier** | `.opencode/agents/code-verifier.md` | Verification only (read-only): checks changes, runs tests and static checks, reports PASS/FAIL with evidence; does not edit files or score acceptance | edit + subagent denied; shell for read/test commands |
| **acceptance-reviewer** | `.opencode/agents/acceptance-reviewer.md` | Independent acceptance only: strict 0–10 score with one decimal; **ACCEPT only at >= 8.5/10**, **8.4/10 and below = REWORK** (return for polishing); does not edit code | edit + subagent denied; shell for read/test commands |

## Rules

- Reports are minimal, without fluff: manager ≤ 120 words; developer ≤ 80; verifier ≤ 100; acceptance reviewer ≤ 100.
  Format contracts are in the agent files.
- The manager launches only the subagents needed for a task; a subagent never edits outside its scope and never commits or
  pushes (the owner/manager does that).
- Acceptance is strict: **8.4/10 is not accepted** even if "almost done"; the manager returns it to the developer with
  1–3 concrete gaps, then verifier/acceptance runs again until the score is ≥ 8.5/10.
- All agents follow `AGENTS.md`: no secrets in code/reports/commits, no network/processes/`eval` in plugin code, prompt
  text is never logged or persisted, `npm test` must pass.

## По-русски

Субагенты проекта лежат в `.opencode/agents/` и входят в репозиторий: `project-manager` (менеджер/администратор —
руководит проектом, правками и субагентами), `code-developer` (разработка кода/тестов/данных/документации в своей
задаче; не коммитит и не пушит), `code-verifier` (только проверка, read-only + тесты, отчёт PASS/FAIL с
доказательствами), `acceptance-reviewer` (только независимая приёмка: строгая оценка 0–10 с одним знаком; принять
можно только **от 8,5/10**, **8,4/10 и ниже — REWORK** на полировку). Отчёты минимальные, по формату из файлов
агентов; каждый отвечает только за своё.

## 中文

项目子代理位于 `.opencode/agents/` 并提交到仓库：`project-manager`（经理/管理员：管理项目、改动和子代理）、
`code-developer`（仅负责分配范围内的代码/测试/数据/文档，不自行提交或推送）、`code-verifier`（只读验证 + 测试，
报告 PASS/FAIL 证据）、`acceptance-reviewer`（独立严格验收：0–10 分保留一位小数，**仅 >= 8.5 接受，8.4 及以下
返回返工**）。所有报告简短无废话，各司其职。
