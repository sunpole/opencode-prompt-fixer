# Media assets — Prompt Fixer

These assets are for GitHub README, npm page and social previews. Screenshots/demo GIFs must be captured from the real plugin in OpenCode Desktop 2.6.6+; do not generate fake UI screenshots with AI. Remove personal prompts, project names, file paths, e-mail addresses and tokens.

## Already captured

- `docs/assets/prompt-fixer-social.png` — 1280×640 social preview banner (generated background + exact text; upload in GitHub Settings → Social preview).

## Needed files

| File | Size / format | What to show |
|---|---|---|
| `docs/assets/prompt-fixer-panel-light.png` | 1200×800 PNG, light theme | The Prompt Fixer review panel right above the composer with a clean Russian test prompt: e.g. «превет, как дела ,исправлние ошибок» and corrections «превет → привет», spacing/punctuation. Blur or hide real history. |
| `docs/assets/prompt-fixer-panel-dark.png` | 1200×800 PNG, dark theme | Same panel in dark theme showing list of findings, Apply one / Apply all / Auto buttons and details panel. |
| `docs/assets/prompt-fixer-demo.gif` | 800 px wide, ≤ 5 MB, 10–15 s | Real capture: type a Russian prompt with typos → panel appears above composer → apply fix → corrected prompt is sent. No personal data. |

## 30–45 s video script

1. 0–4 s — hook: «Stop sending typos and wrong keyboard layout to your AI.»
2. 4–12 s — show a Russian prompt with typos, wrong layout (`ghbdtn` → `привет`) and spacing issues above the composer.
3. 12–24 s — fix one finding, undo/redo, then «Apply all»; show that code blocks, URLs and paths are untouched.
4. 24–34 s — show ambiguous cases and «Auto» context-aware resolution (optional; mention it needs a model call in OpenCode).
5. 34–45 s — install command (`opencode plugin add opencode-prompt-fixer@...`) and GitHub link; MIT / unofficial; honest limits (visual Desktop confirmation pending at recording time).

Record 16:9 1080p/30 fps with English captions; for Shorts/Reels reframe at 1080×1920 keeping the same beats. GIF must show real UI.
