# Prompt Fixer

在 OpenCode Desktop 中发送前校对俄语、英语和中文提示词：拼写错误、键盘布局、品牌音译、连字符小品词、粘连短语、`-тся/-ться`、空格和标点，并提供检查面板、可选自动修复和 AI 提示助手。这是一个非官方的 OpenCode V2 服务端插件 + OpenCode Desktop GUI 插件（GUI 合约 `1.22`）；OpenCode Desktop 由 OpenCode 团队开发（[opencode.ai](https://opencode.ai)），本插件与其无关联，也未获其认可。

[![npm](https://img.shields.io/npm/v/opencode-prompt-fixer.svg)](https://www.npmjs.com/package/opencode-prompt-fixer) [![license](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-68%2F68-brightgreen)](PUBLISHING.md) [![Telegram](https://img.shields.io/badge/Telegram-@SunPole-26A5E4?logo=telegram&logoColor=white)](https://t.me/SunPole)

[English](README.md) · [Русский](README.ru.md) · **中文**

## 为什么使用

- **发送前发现错误：** 严格的俄语词典（`dictionary-ru`）+ 精选 IT/AI 词汇，通过 `dictionary-en` + 技术词汇（`data/en-tech.txt`）检查英语拼写，中文常见错字 + jieba 词表（`data/zh-dict.txt`），以及键盘布局、品牌音译、连字符小品词、粘连短语、错位空格、`-тся/-ться`、空格和标点。代码、URL、路径、@提及和电子邮件永远不会被修改。
- **默认安全：** 插件只检查和显示发现的问题 — `autoFixOnSend: false`、`fixAmbiguous: false`、`allowSendWithErrors: true`；除非你启用，否则不会改写或阻止发送。
- **词典和第三方检查集中管理：** 在“词典”标签页从文件、文件夹、npm 或 `github:` 连接 Hunspell `.aff`+`.dic`、`.txt`/`.json` 词表和 `.mjs/.js/.cjs` 检查器；可选的 `ru-extended` 词典；项目模块会自动发现。
- **AI 助手和一键 AI 修复：** AI 标签页接受请求或快速预设，并通过 OpenCode `experimental.generate.text` 发送提示词；大脑图标按钮立即应用“修复错误和拼写”预设。自动回退先尝试编辑器的当前模型，然后依次是付费 OpenCode 模型、合适的免费模型、其他已连接模型，最后是需要 VPN 的提供商。
- **在新对话中可用：** 工具栏和面板在第一条消息之前即可使用；可以逐条检查、全部修复、输入自定义替换、用箭头撤销/重做、对歧义项切换“询问/自动”、隐藏工具栏或侧边面板。界面完整支持英语、俄语和简体中文。

## 快速开始

要求：OpenCode Desktop 2.6.6+（GUI 合约 `1.22`）或 OpenCode 服务端 2.6.6+；Node.js 20+ 仅用于测试和本地开发。插件代码不访问网络；只有 AI 助手、AI 快速修复或自动模式请求时，OpenCode 才调用模型。

1. **GitHub (0.9.0)：** `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.9.0`（不带标签时安装最新的 `main`）。
2. **npm (0.9.0)：** `opencode plugin add opencode-prompt-fixer@0.9.0`。用 `opencode plugin list`（`u-prompt-fixer 0.9.0 opencode-prompt-fixer@0.9.0`）和 `opencode plugin check`（`current`）检查。
3. **本地安装：** `git clone`、`npm install`，然后运行 `./scripts/install.ps1`（Windows）或 `sh scripts/install.sh`（macOS/Linux）— 将 `src`、`gui`、`data`（包括可选的 `data/ru-dict/`）、`package.json` 和运行时依赖（`nspell`、`dictionary-ru`、`dictionary-en`、`is-buffer`）复制到 `~/.config/opencode/plugins/opencode-prompt-fixer`。或者在 `npm install` 后把项目文件夹添加到 `~/.config/opencode/opencode.jsonc` 的 `plugins` 中。移除重复的 `opencode plugin add` 条目。
4. OpenCode 会自动重载服务端插件；已打开的 Desktop 窗口中的 GUI 面板可能需要重载窗口。出现提示时请在 Desktop 中批准 Prompt Fixer 的 GUI 部分（它只请求 `server-rpc`）。

## 功能

- **俄语引擎：** `dictionary-ru@3`（146,269 词条）+ 精选现代词汇（274 种形式）+ 词频重排、键盘感知编辑、`ё` 变体、最多 8 个候选；粘连短语、短语中的错位空格、品牌音译、`-тся/-ться`、连字符小品词、键盘布局、粘连/拆分和重复词、空格和标点；自定义变体和项目替换 `.opencode/prompt-fixer-words.txt`。
- **英语和中文（0.8.0）：** `dictionary-en@4.0.0`（约 49,568 词）+ `data/en-tech.txt`；`data/zh-dict.txt`（349,040 个 jieba 词）和 `data/zh-typos.txt`（112 条）；`en_spelling`、重复词、`zh_typo`、`zh_punctuation`、`zh_spacing`、`word_join`；代码和标识符保护。
- **词典标签页：** 内置和第三方词典/检查器、类型/来源/词数、RU/EN/ZH 计数器、加载错误、添加文件/文件夹、连接模块、禁用/启用/移除；KOI8-R 和 Windows-1251 词典会自动转换为 UTF-8。
- **AI 提示助手 + 回退（0.9.0）：** 预设或自定义请求、一键大脑图标修复、AI 标签页显示回答的模型、`usedModel`、`fallback`、`attempted`、`vpnHint`，OpenAI/Google 失败时显示本地化的 VPN 提示；尝试次数有上限，提供商级别的限制会跳过该提供商类别的其余模型。
- **界面与隐私：** RPC `u-prompt-fixer` 版本 3、撤销/重做、严格验收和子代理；本地运行，插件代码不发起网络调用、不启动子进程、不使用 `eval`；不发送个人数据。

详细技术参考：[docs/FEATURES.zh.md](docs/FEATURES.zh.md)。

## 设置和详细文档

所有选项都是可选的；以下为默认值。项目级 `.opencode/prompt-fixer-config.json` 会为其项目覆盖这些值。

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

- `autoFixOnSend`（默认 `false`）— 在 `prompt` 钩子中自动修复发现的问题；请有意启用。
- `fixAmbiguous`（默认 `false`）— 发送时也修复有歧义的问题。
- `allowSendWithErrors`（默认 `true`）— 允许在仍有发现问题时发送；设为 `false` 并配合 `autoFixOnSend: true` 可阻止带未修复错误的消息发送。
- `preload`（默认 `true`）— 插件加载 4 秒后预热词典。
- `customFixes` — 服务端使用的数组 `[{ "from": "виндовс", "to": "Windows" }]`。
- `dictionaries` — 额外模块（≤ 10）：npm 包、`github:owner/repo`、指向 JS 模块的项目相对路径或绝对路径；项目文件夹 `.opencode/prompt-fixer-dictionaries/<name>/` 会自动发现。

文档：[docs/FEATURES.zh.md](docs/FEATURES.zh.md) · [docs/DICTIONARIES.md](docs/DICTIONARIES.md) · [docs/COMMUNITY_DICTIONARY.md](docs/COMMUNITY_DICTIONARY.md) · [docs/LOCALIZATION.md](docs/LOCALIZATION.md) · [docs/SUBAGENTS.md](docs/SUBAGENTS.md) · [docs/VERIFICATION.md](docs/VERIFICATION.md) · [docs/MEDIA.md](docs/MEDIA.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [PUBLISHING.md](PUBLISHING.md)。

## 已验证的能力和限制

**状态：** 公开仓库，版本 0.9.0，MIT 许可证。已在 GitHub 和 npm 发布：标签/发布 `v0.9.0`（目标 `7b17051`），npm `latest` = `opencode-prompt-fixer@0.9.0`（2026-12-26 发布；41 个文件，解包后 18,432,874 字节）。自动化测试：**68/68 PASS**（`npm test`：36 个引擎 + 24 个 GUI + 8 个回退）。

- **支持的语言：** 俄语（词典 `dictionary-ru@3`、精选词汇、俄语界面）、英语（自 0.8.0 起使用 `dictionary-en@4.0.0` 拼写检查 + 技术词汇，英语界面）、简体中文（自 0.8.0 起使用错字检查 + jieba 词表，中文界面）。可选扩展俄语 Hunspell 词典 `ru-extended` 需手动连接，默认不启用；第三方词典保留各自的许可证和质量。
- **已验证：** 引擎和 GUI 测试、OpenCode 0.9.0 的实际检查（`ai`、`resolve`、跨已连接提供商的模型回退、Command Code 优先）以及 0.7.0–0.8.0 的模拟测试记录在 [docs/VERIFICATION.md](docs/VERIFICATION.md) 中。0.9.0 的 Desktop 实际视觉检查仍为 **UNKNOWN** — 需要所有者重载并批准已打开的 Desktop 窗口；GUI 合约由模拟宿主测试覆盖，早期 Desktop 实际视觉检查（0.4.0、0.6.x）也记录在那里。
- **限制：** 自动修复和阻止发送需手动启用；有歧义的发现只是建议，除非启用 `fixAmbiguous`；AI 助手和一键修复需要已连接的模型，提供商地理封锁时可能失败（会显示 VPN 提示）；第三方检查模块和词典由用户提供；插件不翻译、不改写原意，也不检查俄语、英语和中文以外的语言。
- **隐私：** 插件代码不发起网络调用，不启动子进程；只有使用 AI 功能时由 OpenCode 调用模型；代码块、URL、路径、@提及、斜杠命令、标识符和电子邮件永远不会被修改。

## sunpole 的其他插件

| 插件 | 功能 | GitHub | npm |
|---|---|---|---|
| **Model Health** | 在 OpenCode Desktop 侧边面板显示 AI 模型的实时健康状态、价格和可用性 | [sunpole/opencode-model-health](https://github.com/sunpole/opencode-model-health) | [opencode-model-health](https://www.npmjs.com/package/opencode-model-health) |
| **Go Usage Pin** | 固定的用量限制栏（OpenCode Go / CommandCode / 通过官方 Codex CLI 的 ChatGPT），带准确的阈值提醒 | [sunpole/opencode-go-usage-pin](https://github.com/sunpole/opencode-go-usage-pin) | [opencode-go-usage-pin](https://www.npmjs.com/package/opencode-go-usage-pin) |
| **AB Lab** | 在真实项目上对 OpenCode 优化插件进行 A/B 测量：本地日志、可供 AI 阅读的报告、CLI 和 MCP | [sunpole/opencode-ab-lab](https://github.com/sunpole/opencode-ab-lab) | [opencode-ab-lab](https://www.npmjs.com/package/opencode-ab-lab) |
| **Prompt Fixer** | 发送前校对俄语、英语和中文提示词：拼写错误、键盘布局、空格和标点，带检查面板 | [sunpole/opencode-prompt-fixer](https://github.com/sunpole/opencode-prompt-fixer) | [opencode-prompt-fixer](https://www.npmjs.com/package/opencode-prompt-fixer) |

## 作者、许可证和联系方式

- **作者和维护者：** **Anton Magomedov (sunpole)** — [@sunpole](https://github.com/sunpole)。
- **许可证：** [MIT](LICENSE)。数据和第三方词典保留各自的许可证：`dictionary-ru`（BSD-3-Clause）、`dictionary-en@4.0.0`（MIT AND BSD）、`ru-spelling-dictionary`（MPL-2.0，数据 CC BY-SA 3.0）、jieba 词表（MIT）、FrequencyWords（CC BY-SA 4.0）、`nspell`（MIT）；详见 [CREDITS.md](CREDITS.md) 和 [docs/FEATURES.zh.md](docs/FEATURES.zh.md)。
- **联系方式：** 本仓库的 GitHub Issues · Telegram [@SunPole](https://t.me/SunPole)。
- **贡献和安全：** [CONTRIBUTING.md](CONTRIBUTING.md) · [行为准则](CODE_OF_CONDUCT.md) · [SECURITY.md](SECURITY.md)。
- [插件标准](docs/PLUGIN_STANDARD.md) v2.0。
