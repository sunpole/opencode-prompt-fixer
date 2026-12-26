# Prompt Fixer

[![npm](https://img.shields.io/npm/v/opencode-prompt-fixer.svg)](https://www.npmjs.com/package/opencode-prompt-fixer) [![license](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE) [![tests](https://img.shields.io/badge/tests-68%2F68-brightgreen)](PUBLISHING.md) [![Telegram](https://img.shields.io/badge/Telegram-@SunPole-26A5E4?logo=telegram&logoColor=white)](https://t.me/SunPole)

[English](README.md) · [Русский](README.ru.md) · **中文**

**OpenCode V2 服务器插件 + OpenCode Desktop 图形界面插件，在发送前检查俄语、英语和中文提示词：严格的俄语词典（`dictionary-ru`）
加精选的现代 IT/AI 词汇、基于 `dictionary-en` 的英语拼写 + 技术词汇（`data/en-tech.txt`）、精选中文错别字 +
jieba 词表（`data/zh-dict.txt`）、拼写错误、键盘布局、品牌音译、连字符小品词、连写短语（`незнаю → не знаю`、
`врятли → вряд ли`）、短语中错位的空格（`ка к-то та кможн обыло → как-то так можно было`）、-тся/-ться、空格和标点；
可选的发送时自动修正和仍有错误时阻止发送（默认关闭）；面板中的词典和第三方检查（包括可选的扩展 Hunspell 词典
`ru-extended`）；带自动备用模型选择和一键纯图标 AI 修正按钮的 AI 提示词助手；输入框上方的撤销/重做箭头按钮；在全新
聊天中第一条消息之前也能打开的面板；以及完整的英语、俄语和简体中文界面。**

状态：**0.9.0 已在 GitHub 和 npm 发布** — GitHub `main` 功能提交 `7b17051`（之后更新文档）+ 标签/发布 `v0.9.0`
（标签指向 `7b17051`）；npm `latest` = `opencode-prompt-fixer@0.9.0`（2026-12-26 发布；41 个文件，18,432,874 B
unpacked，shasum `7d3b094d74a03ec95e300cfd94483e07fc9e1312`，integrity
`sha512-/4ZLiTONlZ5Gfq/6nlf3+FaPPmWB3TbxlrJrmEHsDFBE3dUtoEYja0A7HlnV2WdzhAcyBE+d6X3+ZTqN6mfzOw==`）。从 GitHub
安装：`opencode plugin add github:sunpole/opencode-prompt-fixer#v0.9.0`；从 npm：
`opencode plugin add opencode-prompt-fixer@0.9.0`。

**0.9.0 主要内容：** AI 备用模型选择——AI 助手、AI 快速修正和自动模式 `resolve` 先使用输入框当前模型，然后依次尝试
付费 OpenCode 模型（`opencode-go`，然后是付费的 `opencode`）、已连接提供商中最佳合适的免费模型、下一个已连接模型
（优先 Command Code，然后其他非 VPN 提供商），最后是需要 VPN 的提供商（OpenAI/ChatGPT、Google、Anthropic）。
提供商级限额或地区限制会跳过该提供商同类的其余模型；尝试次数和超时受限；`ai`/`resolve` 返回 `usedModel`、
`fallback`、`attempted` 和 `vpnHint`；AI 标签页显示实际回答的模型，OpenAI/Google 全部失败时显示本地化的 VPN
提示。测试：**68/68 通过**（36 引擎 + 24 GUI + 8 fallback）。此前的 0.8.0：英语拼写（`dictionary-en@4.0.0` +
`en_spelling`）、中文检查（`data/zh-dict.txt`、`data/zh-typos.txt`、`zh_typo`、`zh_punctuation`、`zh_spacing`）、
代码和标识符保护、RU/EN/ZH 词典计数、子代理与严格验收；0.7.0：新聊天中也能打开面板、`phrase_spacing`、一键
AI 快速修正按钮、撤销/重做箭头、EN/RU/ZH 界面；0.6.x：严格 `dictionary-ru@3` 基础词典、连写短语、可选
`ru-extended`、`ui.field` 焦点修复；0.5.0：默认发送设置更保守。

OpenCode 和 OpenCode Desktop 由 OpenCode 团队开发（[opencode.ai](https://opencode.ai)）；本插件是非官方社区插件，
与 OpenCode 团队无关，也未获其认可。

## 为什么使用

- **接近 Windows 的俄语检查：** 严格基础词典 `dictionary-ru@3`（146,269 条）+ 精选现代 IT/AI 词汇（274 个词形）+
  频率列表（30,000 个词形）；可选扩展词典 `ru-extended`（575,484 词，Hunspell）手动连接。可发现拼写错误、键盘布局
  错误、品牌音译、连字符小品词（`чтото → что-то`）、连写短语（`незнаю → не знаю`、`врятли → вряд ли`）、
  `-тся/-ться`、空格、标点以及短语中错位的空格（`ка к-то та кможн обыло → как-то так можно было`）；会标记
  `лась`/`сино`，而 `лиса`/`сено` 保持正确。
- **英语拼写（0.8.0）：** `dictionary-en@4.0.0`（约 49,568 词，Hunspell）+ `data/en-tech.txt` 技术词汇；
  `en_spelling` 规则发现英语拼写错误（`teh → the`、`recieve → receive`），最多 8 个候选，并检查英语重复单词；
  代码和标识符受到保护。
- **中文检查（0.8.0）：** 精选错别字 `data/zh-typos.txt`（112 条，MIT）与 `zh_typo`（`因该 → 应该`、
  `时侯 → 时候`）、全角标点 `zh_punctuation`（`你好,世界 → 你好，世界`，ambiguous）、多余空格 `zh_spacing`
  （ambiguous）、重复单词（`这个这个 → 这个`）和空格拆开的单词（`我 们 → 我们`），基于 `data/zh-dict.txt`
  （349,040 个 jieba 词，MIT）。
- **发送时自动修正和带错误阻止发送默认关闭（自 0.5.0）：** 默认 `autoFixOnSend: false`、`fixAmbiguous: false`、
  `allowSendWithErrors: true`，插件只检查并显示结果，不会自动改写或阻止提示词。可在“设置”面板或
  `opencode.jsonc` 中开启；当 `allowSendWithErrors: false` 且仍有检查结果时，服务器钩子会阻止提示词发送给模型。
- **词典和第三方检查集中管理：** 在“词典”标签页中添加本地文件（`.aff`+`.dic`、`words.txt`、`words.json`、
  `.mjs/.js` 检查模块）、文件夹或 npm/`github:`/路径模块；数据复制到项目中并注册，无需编辑 `opencode.jsonc`
  即可停用/启用/移除。KOI8-R 和 Windows-1251 会自动转换为 UTF-8。
- **AI 助手、一键 AI 修正与备用模型（0.9.0）：** “AI”标签页接收请求或快捷预设，并通过 OpenCode
  `experimental.generate.text`（RPC `ai`）发送当前提示词和请求；工具条中的大脑图标按钮立即运行“修正错误和拼写”
  预设并将回答填入输入框（可撤销）。调用先使用输入框当前模型（未提供模型时使用 OpenCode 默认模型），遇到限额、
  错误或空回答时依次切换：付费 OpenCode 模型（`opencode-go`，然后付费的 `opencode`）→ 已连接提供商中最佳合适的
  免费模型 → 下一个已连接模型（优先 Command Code，然后其他非 VPN 提供商）→ VPN 依赖型提供商（OpenAI/ChatGPT、
  Google、Anthropic）。提供商级限额或地区限制会一次跳过该提供商同类的其余模型；单模型错误、超时和空回答继续尝试
  下一个候选。AI 标签页显示回答的模型；如果 OpenAI/ChatGPT 或 Google 的全部模型都因地区/网络/凭据错误失败，
  面板和工具条会显示本地化的开启 VPN 并重试提示。
- **在全新聊天中即可使用，位于输入框上方：** 工具条和内嵌面板在第一条消息之前就可用；可逐条查看、全部修正、输入
  自定义写法，用箭头或文字按钮撤销/重做，为有歧义的地方切换“询问/自动”模式；可通过 `showBar` 隐藏工具条，也可
  隐藏侧边面板。
- **在 OpenCode Desktop 本地运行：** 代码块、URL、路径、@提及和电子邮件不会被修改；插件代码不访问网络、不启动
  子进程、不使用 `eval`。

## 快速开始

要求：OpenCode Desktop 2.6.6+（GUI 契约 `1.22`）或 OpenCode 服务器 2.6.6+；Node.js 20+ 仅用于测试和本地开发。
插件代码不访问网络；只有 OpenCode 在 AI 助手、AI 快速修正或自动模式请求模型时才调用网络。

1. **GitHub（0.9.0）：** `opencode plugin add github:sunpole/opencode-prompt-fixer#v0.9.0`（不带标签会安装
   `main` 最新版本）。标签和发布 `v0.9.0` 包含上述 0.9.0 更改。
2. **npm（0.9.0）：** `opencode plugin add opencode-prompt-fixer@0.9.0`。检查：`opencode plugin list` →
   `u-prompt-fixer 0.9.0 opencode-prompt-fixer@0.9.0`，`opencode plugin check` → `current`。
3. **本地检出：** `git clone`、`npm install`，然后 `./scripts/install.ps1`（Windows）或 `sh scripts/install.sh`
   （macOS/Linux）——会把 `src`、`gui`、`data`（包括可选内置词典 `data/ru-dict/`）、`package.json` 和运行时依赖
   （`nspell`、`dictionary-ru`、`dictionary-en`、`is-buffer`）复制到
   `~/.config/opencode/plugins/opencode-prompt-fixer`；或者在 `npm install` 后把项目文件夹加入全局
   `~/.config/opencode/opencode.jsonc` 的 `plugins`。不要保留重复的 `opencode plugin add` 条目。
4. OpenCode 会自动重新加载服务器插件；已打开的 Desktop 窗口中的 GUI 面板可能需要重新加载窗口。在 Desktop 中
   按提示确认 Prompt Fixer 的 GUI 部分（只请求 `server-rpc`）。

`opencode.jsonc` 中的选项（全部可选；默认值如下；项目级 `.opencode/prompt-fixer-config.json` 会覆盖对应项目的
设置）：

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

- `autoFixOnSend`（默认 **`false`**）——在 `prompt` 钩子中自动修正检查结果；请有意识地开启（`true`）。
- `fixAmbiguous`（默认 **`false`**）——发送时同时修正有歧义的检查结果。
- `allowSendWithErrors`（默认 **`true`**）——仍有检查结果时允许发送；要与 `autoFixOnSend: true` 一起设为
  `false` 才能禁止带未修正错误发送。
- `preload`（默认 `true`）——插件加载 4 秒后在后台预热词典。
- `customFixes`——服务器端自定义替换数组 `[{ "from": "виндовс", "to": "Windows" }]`。
- `dictionaries`——额外模块（≤ 10）：npm 包（包括项目中 `npm install github:owner/repo`）、`github:owner/repo`、
  项目相对路径或绝对路径的 JS 模块；项目文件夹 `.opencode/prompt-fixer-dictionaries/<name>/` 会被自动发现。

## 功能

### 俄语引擎（`src/core.mjs`、`src/dictionary.mjs`）

- **接近 Windows 的严格拼写：** 基础 `dictionary-ru@3`（146,269 条，BSD-3-Clause）+ 内置精选现代 IT/AI 词汇
  （`DEFAULT_WORDS` 中 274 个词形）+ `data/ru-freq.txt`（30,000 个词形），带键盘感知编辑距离、频率重排、`ё` 变体、
  上下文加权，最多 8 个候选（`видет` → `видит`、`ведёт`、`ведет`、`видеть`）。`лась` 和 `сино` 会被标记
  （`сино` 候选中含 `сено`），`лиса`/`сено` 保持正确。
- **连写短语和数量上下文**（思路来自公开的 Orthos/LanguageTool 规则，自行实现）：`незнаю → не знаю`、
  `немогу → не могу`、`врятли → вряд ли`、`наврятли → навряд ли`、`попрежнему → по-прежнему`、
  `помоему → по-моему`、`вообщем → в общем / вообще`；`они пишкт → пишут`、`он пишкт → пишет`。
- **短语中错位的空格（0.7.0）：** `phrase_spacing` 把可疑的短俄语词串重新切分为词典单词：
  `ка к-то та кможн обыло → как-то так можно было`、`ка к-то → как-то`、`та кможн обыло → так можно было`。
  只处理含未知单词或破损连字符形式的词串；必须至少改变一个原有词边界；正常短语（`как-то так можно было`、
  `за тем домом`、`что то`）、连写短语和断词合并（`исправл ение`）仍走各自规则。确定的修正会随“全部修正”和发送时
  自动修正一起应用。
- **可选扩展词典 `ru-extended`**（`ru-spelling-dictionary@1.0.9`，575,484 词，MPL-2.0 / CC-BY-SA-3.0）位于
  `data/ru-dict/`，但**默认不启用**——可在“词典”标签页的模块输入框中连接 `ru-extended`（或
  `builtin:ru-extended`），获得更广但噪声更多的覆盖。
- **品牌音译：** `виндовс → Windows`、`опенкод → OpenCode`、`нпм → npm`、`гитхаб → GitHub`、`гитлаб → GitLab`、
  `линукс → Linux`、`макос → macOS`、`макбук → MacBook`、`айфон → iPhone`、`айпад → iPad`、`андроид → Android`、
  `ютуб → YouTube`、`гугл → Google`、`телеграм → Telegram`、`ватсап → WhatsApp`、`фотошоп → Photoshop`、
  `фигма → Figma`、`ноушен → Notion`、`дискорд → Discord`、`дипсик → DeepSeek`、`опенаи → OpenAI`。
- **-тся / -ться：** `должна появится → должна появиться`、`он учиться → он учится`。
- **连字符小品词：** `чтото → что-то`、`ктото → кто-то`、`както → как-то`、`гдето → где-то`、
  `когдато → когда-то`、`коечто → кое-что`。
- **键盘布局：** `ghbdtn → привет`、`руддщ → hello`、混合布局 `cлово → слово`。
- **粘连和拆开的单词：** `исправлениеошибок → исправление ошибок`、`исправл ение → исправление`
  （只给一条 `word_join`，不会分别建议两个部分）。
- **重复单词：** `это это → это`。
- **空格和标点：** `привет ,как → привет, как`、`ошибок.то → ошибок. То`；连词前逗号（`что, чтобы, если,
  когда, который…, где, куда, откуда, пока, хотя, поскольку, кто`）、`но` 前逗号、插入语前后逗号
  （`например, пожалуйста, к сожалению, к счастью, во-первых, во-вторых, в-третьих, по-моему, следовательно,
  итак`）。
- **自定义写法：** 在错误卡片中输入自己的写法并按“应用自定义写法”/“记住”——替换保存在 Desktop `Store`（`customFixes`，
  最多 100 条）。项目级替换：`.opencode/prompt-fixer-words.txt`，每行 `单词 => 替换`。
- **不会修改：** 代码块与行内代码、camelCase/PascalCase/snake_case 标识符、CLI 参数、调用、dotted identifiers、
  URL、Markdown 链接、文件路径、`@提及`、斜杠命令、电子邮件、文件名、带数字/下划线的标识符。

### 英语和中文检查（0.8.0）

- **英语拼写（`src/core.mjs`）：** 基础词典 `dictionary-en@4.0.0`（约 49,568 词，Hunspell，MIT AND BSD）+ 精选技术
  词汇 `data/en-tech.txt`（`opencode`、`npm`、`const`、`async`、`webhook` 等）。`en_spelling` 规则发现拼写错误
  （`teh → the`、`recieve → receive`），最多 8 个候选并保持大小写；英语重复单词（`the the → the`）会被标记。
- **代码和标识符保护（0.8.0）：** fenced 和 inline code、camelCase/PascalCase/snake_case 标识符、CLI 参数
  （`--flag`）、调用（`foo()`）、dotted identifiers（`a.b.c`）、URL 和电子邮件不会被英语和中文规则修改。
- **中文（`src/core.mjs`、`src/dictionary.mjs`）：`data/zh-dict.txt`（来自 jieba 的 349,040 个简体中文词及频率，
  MIT；见 `data/zh-dict.LICENSE`）和精选 `data/zh-typos.txt`（112 个常见错别字，MIT）。规则：`zh_typo`
  （`因该 → 应该`、`时侯 → 时候`）、`zh_punctuation`（`你好,世界 → 你好，世界`，ambiguous）、`zh_spacing`
  （汉字之间及全角标点周围的多余空格，ambiguous）、`repeated_word`（`这个这个 → 这个`）、`word_join`
  （`我 们 → 我们`）。
- **词典面板和本地化（0.8.0）：** `status.dictionary` 新增 `enDictWords`、`enTechWords`、`zhWords`、`zhTypos`、
  `enDictionary`、`zhDictionary`；面板显示 RU/EN/ZH 词典计数；EN/RU/ZH 新增本地化规则 `rule.enSpelling`、
  `rule.zhTypo`、`rule.zhPunctuation`、`rule.zhSpacing`。

### 词典和第三方检查（“词典”标签页）

可直接在面板中连接词典和检查器：已加载词典/检查列表（内置、项目文件夹、npm/`github:`/路径、JS 检查）、类型/来源/
词数、RU/EN/ZH 词典计数、加载错误、**添加文件…**、**添加文件夹…**、模块输入框 + **连接**，以及**停用 / 启用 /
从列表移除**：

- `.aff` + `.dic`（Hunspell；KOI8-R、Windows-1251 和 UTF-8 会自动转换为 UTF-8）、`.txt` / `.json` 词表
  （UTF-8 或 Windows-1251）、`.mjs` / `.js` / `.cjs`（第三方检查器或 spell 对象）——数据复制到项目的
  `.opencode/prompt-fixer-dictionaries/<name>/` 或 `.opencode/prompt-fixer-checkers/<name>.mjs` 并立即生效；
- 带词典数据的文件夹也会复制到项目中；
- npm 包、`github:owner/repo` 或 `./路径` 必须已在项目中安装/存在（插件本身不下载任何内容）；
- 第三方检查器是 JS 模块 `export default { check(text) { return [{ start, end, original, replacement, ambiguous,
  rule, note }] } }`；检查结果进入统一列表（`kind: external`），崩溃的检查器会被忽略。详情和示例见
  `docs/DICTIONARIES.md`。

### AI 提示词助手、一键 AI 修正与备用模型

- **“AI”标签页：** 输入请求（“写得更短”“写得更清楚”“这个提示词有什么问题？”）或按快捷预设——修正错误并改进、
  写得更清楚、缩短、添加要求、提示词有什么问题？插件通过 `experimental.generate.text`（RPC `ai`）发送当前
  输入框文本和你的请求，显示回答并提供**替换提示词**按钮（可用撤销恢复）。工具条中的 **AI** 按钮打开此标签页。
- **备用模型选择（0.9.0）：** `ai`、AI 快速修正和自动模式 `resolve` 先使用输入框选择的模型（未提供模型时使用
  OpenCode 默认模型）。遇到限额、地区限制、套餐限制、模型不可用、超时、网络错误或空回答时，插件继续尝试下一个
  候选：付费 OpenCode 模型（`opencode-go`，然后付费的 `opencode`）→ 已连接提供商中最佳合适的免费模型 → 下一个
  已连接模型（优先 Command Code，然后其他非 VPN 提供商）→ VPN 依赖型提供商（OpenAI/ChatGPT、Google、Anthropic）。
  只考虑已启用的文本/聊天模型且上下文足够；候选按文本编辑适用性评分（通用模型系列、快速/flash 变体、较低价格、
  较大上下文）并去重；限制为 12 次尝试（`resolve` 为 8 次）、每个提供商和类别 3 次（`resolve` 为 2 次）、首次
  45 秒、备用每次 20 秒、总共 90 秒（`resolve` 为 30/15/60 秒）。提供商级免费/Go 限额或地区限制会一次跳过该
  提供商同类的其余模型。AI 标签页显示实际回答的模型（“回答模型：…”）；如果 OpenAI/ChatGPT 或 Google 的全部模型
  都因地区/网络/凭据错误失败，错误信息会附加本地化的开启 VPN 并重试提示。
- **AI 快速修正图标按钮（0.7.0）：** 输入框上方工具条中的纯图标大脑按钮（无文字，有可访问名称和提示）使用
  “修正拼写/标点/错别字”预设发送当前提示词，并一键把回答填入输入框；修改进入历史，可通过撤销恢复。输入框为空或
  另一个 AI 请求进行中时禁用；出错时显示通常的 AI 错误通知（需要时附带 VPN 提示）。

### 界面（OpenCode Desktop，契约 1.22）

**输入框上方工具条（`composer.before`）** 在启用了检查的活动会话和新聊天草稿中都显示（可通过 `showBar` 隐藏）：

- 状态行：`发现错误：N` / `发现错误：N / M` / `未发现错误` / `文本检查已开启` / 错误 / 已关闭；
- 有歧义的地方使用 **询问 / 自动** 分段切换；有结果时显示 **全部修正**、**查看 / 收起**；
- 纯图标按钮：**撤销**（`arrow-left`）、**重做**（`arrow-right`），然后是 **AI 快速修正**（大脑图标），
  再是 **AI**（打开面板的 AI 标签页）和 **面板**；
- 错误卡片：`第 1 项，共 N 项`、规则说明、`原文 → 改为`、`‹` / `›`、最多 8 个候选、**应用**、**跳过**、
  **加入词典**（错别字/粘连/拆开）、**自定义写法** 输入框及 **应用自定义写法** 和 **记住**（按 Enter 应用输入值；
  输入框保持焦点和文本）；
- 所有检查结果列表（最多 30 行，其余用计数显示），**撤销 / 重做**文字按钮，以及窗口内存中的多步历史（最多 30 步）。

**侧边面板 `Prompt Fixer`**（470 px；标签页 **检查 / 历史 / 词典 / AI / 设置**）可通过“面板”按钮、“AI”按钮或
命令“Prompt Fixer：打开面板”打开；通过“隐藏面板”按钮或显示/隐藏面板命令关闭；`showBar` 隐藏工具条。

- **新聊天中的内嵌面板（0.7.0）：** 第一条消息之前草稿没有 sessionId，所以宿主侧边面板无法通过
  `Layout.OpenPanel` 打开；在草稿中按 **面板** 或 **AI** 时，完整面板会内嵌显示在输入框工具条中（相同的标签页和
  控件，关闭按钮可收起）。在活动会话中仍使用原来的侧边面板。
- **检查：** 文本长度和词数、按类型统计、所有检查结果及其说明、原文、替换和候选、词典信息、已连接词典/检查、
  服务器版本；按钮“重新检查”“全部修正”“查看 / 收起”。
- **历史：** 输入框修改（时间、改了什么、之前 → 之后、“恢复此状态”）和发送时自动修正（服务器内存中最近 20 条；
  修正内容、之前 → 之后、“恢复原始文本”）。
- **词典：** 词典和第三方检查管理、RU/EN/ZH 词典计数（`enDictWords`、`enTechWords`、`zhWords`、`zhTypos`）、
  自定义替换（`from → to`，删除）、视为正确的单词（添加/删除）、关于 `.opencode/prompt-fixer-words.txt` 的提示。
- **AI：** 给 AI 的请求、快捷预设、回答、回答模型行、替换提示词；需要时错误文本附带 VPN 提示。
- **设置：** 启用检查、显示工具条、有歧义的模式、在“自动”模式下按上下文选择、发送开关（`autoFixOnSend`、
  `fixAmbiguous`、`allowSendWithErrors`）、检查结果上限、当前服务器选项。

**命令面板命令：** “Prompt Fixer：开启/关闭文本检查”、“Prompt Fixer：打开面板”、“Prompt Fixer：显示 / 隐藏
面板”，带俄语、英语和中文关键词。Desktop `Store` 设置：`enabled`、`mode`、`maxIssues`、`aiResolve`、
`customWords`、`customFixes`、`showBar`（以及镜像 `autoFixOnSend`、`fixAmbiguous`、`allowSendWithErrors`；
发送以服务器为准）。

**有歧义的模式：** **询问**（默认）——“全部修正”只应用确定的修正，然后打开第一个有歧义的检查结果并给出选项；
标点和粘连/拆开的单词只在明确选择后应用。**自动**——“全部修正”应用全部；对有多候选的有歧义单词，由输入框模型
通过 `experimental.generate.text` 选择最合适的候选（严格 JSON；使用相同的备用模型链；出错时本地选最佳候选）。

**语言（0.7.0–0.9.0）：** 界面跟随 OpenCode Desktop 的语言：`en`（`locales/en.json`，兜底）、`ru`（`locales/ru.json`）
和简体中文 `zh`（`locales/zh.json`），键集合完全一致。英语界面由独立子代理检查两次，中文界面检查四次（由开发
管理员/负责人监督）；清单中的描述为英语。0.8.0 新增本地化规则名 `rule.enSpelling`、`rule.zhTypo`、
`rule.zhPunctuation`、`rule.zhSpacing`；0.9.0 在三种语言中新增 `ai.usedModel`、`ai.vpnHint` 并更新
`ai.modelNote`（每种 232 个键）。

### 隐私和限制

- **提示词文本绝不写入日志或磁盘。** 分析在内存中进行。窗口编辑历史保存在 GUI 内存中（≤ 30 步）；发送钩子历史
  保存在服务器进程内存中（每个项目实例 ≤ 20 条，重启后清空）。只有用户明确操作时才会写项目文件：
  `.opencode/prompt-fixer-config.json`（布尔开关和词典名称/路径——不含提示词文本）、
  `.opencode/prompt-fixer-dictionaries/<name>/` 和 `.opencode/prompt-fixer-checkers/<name>.mjs`（用户选择的文件）。
- **模型调用：** AI 助手、AI 快速修正和自动模式（`resolve`）把提示词文本（`ai` 最多 20,000 字符，`resolve` 最多
  4,000 字符）、请求/预设（`ai` 最多 4,000 字符）和候选发送给 OpenCode `experimental.generate.text`。调用先使用
  输入框选择的模型，出错时可能按上述备用顺序尝试其他已连接模型——提示词文本会发送给实际回答的模型（每个模型由
  其提供商托管或在本地运行并受其规则约束）。日志只记录模型标签、错误类型和尝试次数；提示词文本绝不写入日志。
  所有网络只通过 OpenCode 标准 API；插件代码不含网络、进程和 `eval`（由静态测试检查）。
- **词典：** 自动发现的项目文件夹 `.opencode/prompt-fixer-dictionaries/*` 仅作为数据读取（不执行 JS）；npm 模块、
  JS 检查器和显式路径模块和普通项目依赖一样是可执行代码——只连接可信的（许可证请自行核查）。
- **检查级别：** 俄语词典覆盖词形变化和现代词汇，接近 Windows，但不检查俄语性/格一致、文体、分词/副动词短语和
  复杂从句。英语拼写通过 `dictionary-en` + `data/en-tech.txt` 检查（不是语法）；中文由 112 个常见错别字的精选
  列表（`data/zh-typos.txt`）加 jieba 分词用于重复词、空格拆词和空格/标点启发式组成——不是完整的中文语法。
  标点和粘连/拆开单词的启发式可能出错（它们标记为 `ambiguous`，在“询问”模式下不会未经用户确认而应用；发送时
  只有在用户启用 `autoFixOnSend: true` 和 `fixAmbiguous: true` 后才修正）。`phrase_spacing` 仅对经词典验证的
  可疑词串切分有把握；不会处理正常短语。代码、标识符、CLI 参数、调用、dotted 名称、URL 和电子邮件受到保护。
- **发送阻止（默认关闭）：** 默认 `allowSendWithErrors: true` 且 `autoFixOnSend: false`，因此钩子既不修改也不
  阻止任何内容。如果用户启用 `autoFixOnSend: true` 并关闭 `allowSendWithErrors`（`false`），剩余检查结果会让
  OpenCode 拒绝把提示词发送给模型：CLI 为 `UnexpectedStatus: 500`、退出码 1；Desktop 为
  `Checking delivery · server error`（OpenCode 尚无类型化拒绝）。带附件/提及/技能的提示词不检查也不阻止。详情见
  `docs/VERIFICATION.md`。
- **资源：** 服务器启动后第一次分析会等待基础词典加载（通常约 1–2 秒，约 110 MB RSS；启用 `ru-extended` 时约
  4 秒和约 350–410 MB），之后词典常驻内存；模块变更后复用缓存的基础词典。每次分析最多 20,000 个字符；
  `maxIssues` 默认 40（Desktop 设置中 5–120），RPC 默认最多 60。
- **Windows Spell Checking API**（COM/WinRT）不直接连接：它需要原生桥接或单独进程，违反“无进程/无网络”策略。
  检查水平由严格基础词典、274 个现代词形、频率、连写/错位短语规则和可连接词典模块（包括 `ru-extended` 以及
  通过面板连接的任意 Hunspell/词表）提升。

### API（RPC `u-prompt-fixer`，版本 3）

`POST /api/rpc/u-prompt-fixer/<method>`（供 GUI 使用，也可通过本地 OpenCode 服务器访问）：

- `status` → `{ ok, version, rpcVersion: 3, dictionaryLoaded, dictionary, autoFixOnSend, fixAmbiguous,
  allowSendWithErrors, customFixes, historyCount, hasProject }`；`dictionary` 包含 `dictionary`、`license`、
  `ruWords`、`ruLemmas`、`freqWords`、`enWords`、`ruForms`、`enDictWords`、`enTechWords`、`zhWords`、`zhTypos`、
  `enDictionary`、`zhDictionary`、`modules: [{ id, kind, words, loaded, source, license?, removable }]`、
  `moduleErrors`、`disabled`、`checkers`；
- `analyze({ text, maxIssues?, extraWords?, customFixes? })` → `{ ok, issues, counts, total, truncated, chars }`
  （会使用已加载的检查器模块）；
- `resolve({ text, items: [{ id, original, candidates }], model? })` → `{ ok, choices: { id: index }, resolved,
  usedModel?, fallback? }` 或 `{ ok: false, choices: {}, error, vpnHint?, attempted }`；
- `history({ limit? })` → `{ ok, entries, max: 20 }`；
- `settings({ autoFixOnSend?, fixAmbiguous?, allowSendWithErrors? })` → 将传入开关保存到项目并返回
  `{ ok, autoFixOnSend, fixAmbiguous, allowSendWithErrors, persisted }`；不带字段时读取当前值；
- `dictionaries({ action: "list" | "reload" | "addPaths" | "addSpec" | "disable" | "enable" | "removeSpec", paths?,
  spec?, id?, name? })` → `{ ok, added?, dictionary, config?, error? }`；
- `ai({ text, request, model? })` → `{ ok: true, text, usedModel, fallback, attempted }` 或
  `{ ok: false, error, attempted, vpnHint? }`（先尝试输入框模型；备用顺序见上文）。

检查结果格式：`{ id, kind, rule, start, end, original, replacement, candidates: [{ value, score? }], ambiguous, note }`。
`kind` ∈ `typo | layout | split | join | repeat | space | punct | brand | grammar | custom | external | en_spelling |
zh_typo | zh_punctuation | zh_spacing`。
`rule` ∈ `spelling | en_spelling | zh_typo | zh_punctuation | zh_spacing | word_split | word_join | phrase_spacing |
en_layout | ru_layout | mixed_layout | brand_translit | tsya_infinitive | tsya_third_person | custom_fix | fused_phrase |
space_before_punct | space_after_punct | sentence_period | comma_before_conjunction | comma_before_but | intro_word |
repeated_word | external_check | <第三方规则>`。

### 验证

- `npm test` — **68/68 通过**：`test/core.test.mjs` 36 个测试（真实内置词典：俄语错别字、现代 IT 词汇、严格
  `dictionary-ru@3` 基础和 `лась`/`сино`、连写短语和数量上下文、错位空格短语修正及其边界、品牌、`-тся/-ться`、
  小品词、断词无错误部分建议、`ка к-то та кможн обыло → как-то так можно было`、词典模块、检查器模块和崩溃隔离、
  安装 Windows-1251/KOI8-R 词典、停用/启用、项目配置、带开关的 `fixPromptForSend`、应用修改；英语测试：
  `en_spelling` `teh → the`、`recieve → receive`、候选、英语重复单词、代码/标识符/CLI 参数/dotted/URL/电子邮件
  保护；中文测试：`zh_typo`、`zh_punctuation`、`zh_spacing`、`repeated_word`、`word_join`、代码保护）、
  `test/gui.test.mjs` 24 个测试（GUI 模拟宿主：`composer.before` 槽、面板、逐条查看、全部修正、Ask/Auto 与
  `resolve`、自定义写法和 Enter、多步撤销/重做、发送钩子历史、`N / M` 计数、过期修改、发送开关、词典标签页的
  文件/文件夹/模块/停用及 RU/EN/ZH 计数、AI 标签页的请求/回答/替换/撤销/错误、回答模型行和 RU/EN 的 VPN 提示、
  新聊天内嵌面板、纯图标撤销/重做/AI 快速修正按钮及一键应用 AI、RU/EN/ZH 本地化与相同键集合及新规则名、清单、
  RPC v3、静态禁止网络/进程/eval）以及 `test/fallback.test.mjs` 8 个测试（按 OpenCode/Google/OpenAI/CommandCode
  真实消息分类错误、免费/付费模型与适用性、候选顺序——输入框模型 → 付费 OpenCode → 最佳免费 → Command Code →
  其他已连接 → VPN 依赖型、截图场景“OpenCode 免费限额 → OpenCode Go 限额 → 免费 → Command Code”、跳过提供商
  类别、每提供商和总尝试上限、超时、空回答和 VPN 提示）。
- OpenCode 0.4.0–0.6.2 的实机检查以及 0.9.0 的隔离服务器备用模型检查（`ai`、`resolve`、先用当前模型、免费
  Command Code 备用）记录在 `docs/VERIFICATION.md`；0.7.0–0.8.0 完成了自动测试和模拟宿主检查。0.9.0 的 Desktop
  实机视觉检查记录在 `docs/VERIFICATION.md` 中。
- `docs/DICTIONARIES.md` — 模块格式、GUI/手动连接、限制、内置英语和中文词典。`docs/VERIFICATION.md` — 完整验证
  记录。`docs/COMMUNITY_DICTIONARY.md` — 社区共享修正词典计划（尚未实现）。`docs/LOCALIZATION.md` — 语言覆盖和
  翻译检查记录。`docs/SUBAGENTS.md` — 项目子代理的角色和规则。

### 子代理与验收

- 项目子代理位于 `.opencode/agents/`：`project-manager`（管理员/负责人）、`code-developer`（只写代码、测试、数据、
  文档——不得提交/推送）、`code-verifier`（只做检查：只读和测试，带证据的 PASS/FAIL）、`acceptance-reviewer`
  （独立验收）。
- 报告简短、实事求是；验收严格按 0–10：只接受 **>= 8.5/10**，**8.4/10 及以下 → REWORK**。角色和规则见
  `docs/SUBAGENTS.md`。

### 许可证和数据

代码 — MIT（`LICENSE`）。俄语基础词典 — `dictionary-ru`（LibreOffice/wooorm，BSD-3-Clause）。英语词典 —
`dictionary-en@4.0.0`（Hunspell，**MIT AND BSD**）；install 脚本会随其他运行时依赖一起复制 `dictionary-en`。
内置 `data/ru-dict/` — `ru-spelling-dictionary` v1.0.9（`Goudron/ru-spelling-dictionary`），许可证 **MPL-2.0**
（`data/ru-dict/LICENSE`），数据部分源自 OpenCorpora（**CC BY-SA 3.0**）；原始 KOI8-R 文件转换为 UTF-8，词表内容
未变；现在它是可选模块 `ru-extended`，不是默认基础词典。中文词表 `data/zh-dict.txt`（349,040 条）源自
[fxsjy/jieba](https://github.com/fxsjy/jieba)（**MIT**，见 `data/zh-dict.LICENSE`）；精选 `data/zh-typos.txt`
（112 条）和 `data/en-tech.txt` 由本项目以 **MIT** 维护。频率列表 `data/ru-freq.txt`（30,000 个俄语词形）和
`data/en-common.txt`（5,000 个英语单词）源自
[FrequencyWords](https://github.com/hermitdave/FrequencyWords)（**CC BY-SA 4.0**），见 `data/README.md` 和
`CREDITS.md`。`nspell`（MIT）；第三方词典模块保留各自许可证。连写短语/上下文规则思路来自
[Orthos](https://github.com/xa9e/orthos)（AGPL，未复制代码）和 LanguageTool 的公开资料；见 `CREDITS.md` 和
`docs/DICTIONARIES.md`。

## sunpole 的 OpenCode 插件

| 插件 | 功能 |
|---|---|
| [Model Health](https://github.com/sunpole/opencode-model-health) | 在 OpenCode Desktop 侧边面板中显示模型健康状态、价格和可用性 |
| [Go Usage Pin](https://github.com/sunpole/opencode-go-usage-pin) | 固定显示 OpenCode Go 限额（5 小时 / 每周 / 每月）并准确提醒 |
| [AB Lab](https://github.com/sunpole/opencode-ab-lab) | 在真实项目中对 OpenCode 优化插件进行 A/B 测试 |
| [Prompt Fixer](https://github.com/sunpole/opencode-prompt-fixer) | 在发送前检查俄语、英语和中文提示词——错别字、键盘布局、空格、标点、AI 快速修正 |

**联系：** 本仓库的 GitHub Issues · Telegram [@SunPole](https://t.me/SunPole) · 维护者
[@sunpole](https://github.com/sunpole) · [插件标准](docs/PLUGIN_STANDARD.md)
