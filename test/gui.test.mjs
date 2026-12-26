import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import Module from "node:module"
import { fileURLToPath } from "node:url"
import { analyze } from "../src/core.mjs"
import { loadDictionary } from "../src/dictionary.mjs"
import { RPC_DEFINITION, RPC_ID, RPC_METHODS, RPC_VERSION } from "../src/rpc-contract.mjs"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const guiPath = path.join(root, "gui", "init.js")
const ru = JSON.parse(fs.readFileSync(path.join(root, "gui", "locales", "ru.json"), "utf8"))
const en = JSON.parse(fs.readFileSync(path.join(root, "gui", "locales", "en.json"), "utf8"))
const zh = JSON.parse(fs.readFileSync(path.join(root, "gui", "locales", "zh.json"), "utf8"))

let dict
test.before(async () => {
  dict = await loadDictionary()
})

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function makeNode(type, props, kids) {
  return { type, props: props || {}, kids: kids || [] }
}

function makeUi() {
  const ui = {}
  for (const t of [
    "box", "row", "col", "text", "badge", "button", "iconButton", "spacer", "tabs", "collapsible",
    "field", "markdown", "progressBar", "icon", "surface", "frame", "segmented", "switch", "divider",
    "slider", "rich", "shimmer",
  ]) {
    ui[t] = (a, b, c) => {
      if ((t === "text" || t === "markdown" || t === "icon") && typeof a === "string") {
        return makeNode(t, b || {}, [a])
      }
      if (t === "badge") {
        if (typeof a === "string") return makeNode(t, b || {}, [a])
        if (a && typeof a === "object") return makeNode(t, a, [String(a.text == null ? "" : a.text)])
      }
      if (t === "segmented" || t === "switch" || t === "slider") return makeNode(t, a || {}, [])
      return makeNode(t, typeof a === "object" && a !== null ? a : b || {}, Array.isArray(b) ? b : c || [])
    }
  }
  ui.hex = (x) => x
  ui.each = () => []
  return ui
}

/** Загружает gui/init.js как CommonJS в mock-хост OpenCode Desktop (contract 1.22). */
function createHarness() {
  let setupFn = null
  let slotSpec = null
  let panelSpec = null
  const commands = []
  const rpcLog = []
  const layoutOpens = []
  const layoutCalls = []
  const hookEntries = []
  const editors = []
  let resolvePick = null
  let locale = "ru"
  const ui = makeUi()
  const workspaceCalls = []
  let pickFilesResult = null
  let pickFolderResult = null
  const srvSettings = { autoFixOnSend: false, fixAmbiguous: false, allowSendWithErrors: true }
  const dictModules = [
    {
      id: "ru-spelling-dictionary@1.0.9",
      kind: "hunspell",
      words: 575484,
      loaded: true,
      source: "bundled",
      removable: false,
    },
  ]
  const dictDisabled = []
  let aiReply = (input) => ({ ok: true, text: "AI: " + input.text })
  const buildDictionary = () => ({
    dictionary: "ru-spelling-dictionary@1.0.9",
    ruWords: 575484,
    ruLemmas: 575484,
    enWords: 5000,
    enDictWords: 49568,
    enTechWords: 332,
    zhWords: 349040,
    zhTypos: 112,
    enDictionary: "dictionary-en@4.0.0",
    zhDictionary: "jieba-dict (MIT)",
    freqWords: 30152,
    modules: dictModules.slice(),
    moduleErrors: [],
    disabled: dictDisabled.slice(),
    checkers: [],
  })

  const composerHandlers = []
  const submittedHandlers = []
  const routedHandlers = []
  const storeHandlers = []
  const i18nHandlers = []
  const themeHandlers = []
  const serverHandlers = []

  const composerState = { text: "", handlers: composerHandlers }
  const storeData = new Map()
  let signalVer = 0

  function makeEditor(initial) {
    let value = String(initial == null ? "" : initial)
    const handlers = []
    let ver = 0
    let focused = false
    return {
      Text: () => value,
      SetText: (t) => {
        value = String(t == null ? "" : t)
        ver++
        for (const fn of handlers.slice()) fn(value)
      },
      Insert: (t) => {
        value += String(t == null ? "" : t)
        ver++
        for (const fn of handlers.slice()) fn(value)
      },
      Undo: () => {},
      Redo: () => {},
      Version: () => ver,
      Focus: () => {
        if (!focused) {
          focused = true
          ver++
        }
      },
      Blur: () => {
        if (focused) {
          focused = false
          ver++
        }
      },
      Focused: () => focused,
      Changed: { Connect: (fn) => handlers.push(fn) },
    }
  }

  const ctx = {
    CreateSignal: () => ({ Version: () => signalVer, Fire: () => { signalVer++ } }),
    CreateEditor: (initial) => {
      const ed = makeEditor(initial)
      editors.push(ed)
      return ed
    },
    BindHotState: () => {},
    GetService: (name) => {
      if (name === "I18n") {
        return {
          T: (k, params) => {
            const dictI18n = locale === "en" ? en : locale === "zh" ? zh : ru
            const tpl = dictI18n[k] != null ? dictI18n[k] : k
            return String(tpl).replace(/\{\{(\w+)\}\}/g, (_, p) => (params && params[p] !== undefined ? String(params[p]) : ""))
          },
          Locale: () => ({ id: locale }),
          Changed: { Connect: (fn) => i18nHandlers.push(fn) },
        }
      }
      if (name === "Server") {
        return {
          RpcAsync: async (id, method, input) => {
            rpcLog.push({ id, method, input })
            if (id !== RPC_ID) return { ok: false, status: 404, error: "bad rpc id" }
            if (method === "analyze") {
              const res = analyze(input.text, {
                spell: dict.spell,
                spellEn: dict.spellEn,
                freq: dict.freq,
                commonEn: dict.commonEn,
                enExtraWords: dict.enTech,
                zhWords: dict.zhWords,
                zhTypos: dict.zhTypos,
                extraWords: input.extraWords || [],
                customFixes: input.customFixes || [],
                maxIssues: input.maxIssues || 40,
              })
              return { ok: true, json: { output: { ok: true, version: "test", ...res } } }
            }
            if (method === "resolve") {
              const choices = {}
              for (const it of input.items) {
                if (typeof resolvePick === "function") choices[it.id] = resolvePick(it, input)
                else choices[it.id] = 0
              }
              return { ok: true, json: { output: { ok: true, choices } } }
            }
            if (method === "history") {
              const limit = Number(input && input.limit) || 10
              return { ok: true, json: { output: { ok: true, entries: hookEntries.slice(0, limit), max: 20 } } }
            }
            if (method === "status") {
              return {
                ok: true,
                json: {
                  output: {
                    ok: true,
                    version: "0.5.0-test",
                    rpcVersion: RPC_VERSION,
                    dictionaryLoaded: true,
                    dictionary: buildDictionary(),
                    ...srvSettings,
                    customFixes: 0,
                    historyCount: hookEntries.length,
                    hasProject: true,
                  },
                },
              }
            }
            if (method === "settings") {
              for (const k of ["autoFixOnSend", "fixAmbiguous", "allowSendWithErrors"]) {
                if (input && typeof input[k] === "boolean") srvSettings[k] = input[k]
              }
              return { ok: true, json: { output: { ok: true, ...srvSettings, persisted: true } } }
            }
            if (method === "dictionaries") {
              const action = String((input && input.action) || "")
              if (action === "addPaths") {
                const paths = Array.isArray(input.paths) ? input.paths : []
                if (paths.some((p) => String(p).includes("fail"))) {
                  return { ok: true, json: { output: { ok: false, error: "path not found" } } }
                }
                const mod = {
                  id: "./.opencode/prompt-fixer-dictionaries/added-" + (dictModules.length + 1),
                  kind: "words",
                  words: 3,
                  loaded: true,
                  source: "project-folder",
                  removable: true,
                }
                dictModules.push(mod)
                return { ok: true, json: { output: { ok: true, added: [mod], dictionary: buildDictionary() } } }
              }
              if (action === "addSpec") {
                const spec = String((input && input.spec) || "")
                if (!spec) return { ok: true, json: { output: { ok: false, error: "bad module name" } } }
                const mod = { id: spec, kind: "checker", words: 0, loaded: true, source: "config", removable: true }
                dictModules.push(mod)
                return { ok: true, json: { output: { ok: true, dictionary: buildDictionary() } } }
              }
              if (action === "disable" || action === "removeSpec") {
                const id = String((input && input.id) || "")
                const idx = dictModules.findIndex((m) => m.id === id)
                if (idx >= 0) {
                  dictModules.splice(idx, 1)
                  if (action === "disable" && !dictDisabled.includes(id)) dictDisabled.push(id)
                }
                return { ok: true, json: { output: { ok: true, dictionary: buildDictionary() } } }
              }
              if (action === "enable") {
                const id = String((input && input.id) || "")
                const di = dictDisabled.indexOf(id)
                if (di >= 0) {
                  dictDisabled.splice(di, 1)
                  dictModules.push({ id, kind: "words", words: 2, loaded: true, source: "project-folder", removable: true })
                }
                return { ok: true, json: { output: { ok: true, dictionary: buildDictionary() } } }
              }
              return { ok: true, json: { output: { ok: true, dictionary: buildDictionary() } } }
            }
            if (method === "ai") {
              const out = typeof aiReply === "function" ? aiReply(input) : aiReply
              return { ok: true, json: { output: out || { ok: false, error: "empty" } } }
            }
            return { ok: true, json: { output: { ok: true } } }
          },
          Connected: { Connect: (fn) => serverHandlers.push(fn) },
        }
      }
      if (name === "Workspace") {
        return {
          PickFileAsync: async (opts) => {
            workspaceCalls.push({ kind: "pickFiles", opts })
            return pickFilesResult
          },
          PickDirectoryAsync: async (opts) => {
            workspaceCalls.push({ kind: "pickFolder", opts })
            return pickFolderResult
          },
        }
      }
      if (name === "Composer") {
        return {
          Text: () => composerState.text,
          SetText: (t) => {
            composerState.text = String(t)
            for (const fn of composerHandlers.slice()) fn(composerState.text)
          },
          SetSelection: () => {},
          Focus: () => {},
          RevealCaret: () => {},
          Active: () => true,
          Directory: () => "C:/proj",
          Model: () => ({ providerId: "prov", modelId: "mod", name: "Model", variant: "" }),
          TextChanged: { Connect: (fn) => composerHandlers.push(fn) },
          Submitted: { Connect: (fn) => submittedHandlers.push(fn) },
        }
      }
      if (name === "Sessions") {
        return {
          Routed: () => ({ id: "ses1", directory: "C:/proj" }),
          RoutedChanged: { Connect: (fn) => routedHandlers.push(fn) },
        }
      }
      if (name === "Theme") return { Current: () => ({ id: "dark", scheme: "dark" }), Changed: { Connect: (fn) => themeHandlers.push(fn) } }
      if (name === "Layout") {
        return {
          OpenPanel: (id, opts) => {
            layoutOpens.push({ id, opts })
            layoutCalls.push({ kind: "open", id, opts })
          },
          ClosePanel: (id, opts) => layoutCalls.push({ kind: "close", id, opts }),
          HidePanel: (id, opts) => layoutCalls.push({ kind: "hide", id, opts }),
          TogglePanel: (id, opts) => layoutCalls.push({ kind: "toggle", id, opts }),
        }
      }
      if (name === "Store") {
        return {
          Value: (name, initial) => {
            if (!storeData.has(name)) storeData.set(name, JSON.parse(JSON.stringify(initial)))
            return {
              Get: () => storeData.get(name),
              Set: (v) => {
                storeData.set(name, JSON.parse(JSON.stringify(v)))
                for (const fn of storeHandlers.slice()) fn(storeData.get(name))
              },
              Version: () => 1,
              Changed: { Connect: (fn) => storeHandlers.push(fn) },
            }
          },
        }
      }
      return {}
    },
    AddSlot: (spec) => { slotSpec = spec },
    AddPanel: (spec) => { panelSpec = spec },
    AddCommand: (spec) => { commands.push(spec) },
    Disposing: { Connect: () => {} },
  }

  const originalLoad = Module._load
  const originalTask = globalThis.task
  Module._load = function (request) {
    if (request === "@opencode/plugin") return { defineWindow: (setup) => { setupFn = setup; return {} } }
    if (request === "@opencode/ui") return ui
    return originalLoad.apply(this, arguments)
  }
  globalThis.task = {
    spawn: (fn) => { Promise.resolve().then(fn).catch(() => {}); return { cancel() {} } },
    defer: (fn) => { Promise.resolve().then(fn).catch(() => {}); return { cancel() {} } },
    delay: (sec, fn) => {
      const t = setTimeout(() => fn(), 2)
      return { cancel: () => clearTimeout(t) }
    },
    cancel: (h) => { try { h && h.cancel && h.cancel() } catch {} },
  }
  let cleanup = null
  try {
    const mod = new Module(guiPath)
    mod.filename = guiPath
    mod.paths = Module._nodeModulePaths(path.dirname(guiPath))
    mod._compile(fs.readFileSync(guiPath, "utf8"), guiPath)
    cleanup = setupFn(ctx)
  } finally {
    Module._load = originalLoad
  }

  const memoCalls = []
  const view = {
    Memo: (k, v, fn) => {
      memoCalls.push({ key: String(k), version: String(v) })
      return fn()
    },
    Handler: (fn) => fn,
    dark: true,
    reducedMotion: false,
  }
  const memoVersion = (key) => {
    for (let i = memoCalls.length - 1; i >= 0; i--) if (memoCalls[i].key === key) return memoCalls[i].version
    return ""
  }
  const render = (props = { draft: true, sessionId: "ses1" }) => {
    assert.ok(slotSpec, "слот не зарегистрирован")
    return slotSpec.render(view, props)
  }
  const renderPanel = (props = { sessionId: "ses1" }) => {
    assert.ok(panelSpec, "панель не зарегистрирована")
    return panelSpec.render(view, props)
  }
  const allNodes = (node, out = []) => {
    if (!node || typeof node !== "object") return out
    out.push(node)
    for (const kid of node.kids || []) allNodes(kid, out)
    return out
  }
  const textOf = (node) => allNodes(node).filter((n) => (n.type === "text" || n.type === "badge") && typeof n.kids[0] === "string").map((n) => n.kids[0]).join(" | ")
  const find = (node, pred) => allNodes(node).find(pred)
  const byKey = (node, key) => find(node, (n) => n.props && n.props.key === key)
  const buttonByKey = (node, key) => find(node, (n) => n.type === "button" && n.props && n.props.key === key)
  const buttonByText = (node, text) => find(node, (n) => n.type === "button" && n.props && n.props.text === text)

  function typeText(text) {
    composerState.text = text
    for (const fn of composerHandlers.slice()) fn(text)
  }
  function submit() {
    for (const fn of submittedHandlers.slice()) fn()
  }
  function panelTab(tab) {
    const tree = renderPanel()
    const tabs = byKey(tree, "pfp:tabs")
    if (tabs && tabs.props.onChange) tabs.props.onChange({ value: tab })
    return renderPanel()
  }
  async function settle(ms = 35) {
    await sleep(ms)
    return render()
  }
  function restore() {
    try { if (typeof cleanup === "function") cleanup() } catch {}
    globalThis.task = originalTask
  }
  return {
    ctx, ui, slotSpec, panelSpec, commands, rpcLog, layoutOpens, layoutCalls, hookEntries, editors,
    render, renderPanel, panelTab, textOf, allNodes, find, byKey, buttonByKey, buttonByText,
    typeText, submit, settle, composerState, memoVersion,
    setResolvePick: (fn) => { resolvePick = fn },
    setLocale: (id) => { locale = id },
    storeData,
    storeSet: (name, value) => { storeData.set(name, value); for (const fn of storeHandlers.slice()) fn(value) },
    setPickFiles: (v) => { pickFilesResult = v },
    setPickFolder: (v) => { pickFolderResult = v },
    setAiReply: (fn) => { aiReply = fn },
    workspaceCalls,
    srvSettings,
    dictModules,
    dictDisabled,
    restore,
  }
}

test("GUI: слот composer.before, постоянная панель и команды", async () => {
  const h = createHarness()
  try {
    assert.equal(h.slotSpec.at, "composer.before")
    assert.equal(h.slotSpec.id, "prompt-fixer-bar")
    assert.ok(h.commands.some((c) => c.id === "toggle"))
    assert.ok(h.commands.some((c) => c.id === "open-panel"))
    assert.equal(h.panelSpec.id, "prompt-fixer")
    assert.equal(h.panelSpec.width, 470)
    assert.equal(typeof h.panelSpec.render, "function")

    // даже при пустом поле полоса видна и даёт вход в панель
    const tree = await h.settle(15)
    assert.ok(tree, "полоса показана и при пустом поле")
    const txt = h.textOf(tree)
    assert.ok(txt.includes("Проверка текста включена"), txt)
    const open = h.byKey(tree, "pf:open-panel")
    assert.ok(open && open.type === "button")
    open.props.onPress()
    assert.ok(h.layoutOpens.some((o) => o.id === "prompt-fixer"), "Layout.OpenPanel вызван")
    const close = h.panelTab
    const p = h.renderPanel()
    assert.ok(h.textOf(p).includes("Prompt Fixer"))
    const tabLabels = (h.byKey(p, "pfp:tabs").props.items || []).map((x) => x.label)
    assert.deepEqual(tabLabels, ["Проверка", "История", "Словарь", "ИИ", "Настройки"])
    void close
  } finally {
    h.restore()
  }
})

test("GUI: проверка, разбор по одной, применение, отмена и повтор", async () => {
  const h = createHarness()
  try {
    h.typeText("превет ,как дела?")
    let tree = await h.settle()
    assert.ok(tree)
    let text = h.textOf(tree)
    assert.ok(text.includes("Найдено ошибок: 2"), "найдено 2 ошибки: " + text)

    // Разобрать → карточка и список
    const review = h.byKey(tree, "pf:review")
    assert.ok(review && review.type === "button")
    review.props.onPress()
    tree = h.render()
    text = h.textOf(tree)
    assert.ok(text.includes("превет  →  привет"), "первая находка: " + text)
    assert.ok(text.includes("Пункт 1 из 2"), "номер в списке")

    // Применить первую (уверенную)
    const apply1 = h.byKey(tree, "pf:apply")
    assert.ok(apply1)
    apply1.props.onPress()
    assert.equal(h.composerState.text, "привет ,как дела?")
    tree = await h.settle()
    text = h.textOf(tree)
    assert.ok(text.includes("Найдено ошибок: 1"), "осталась вторая: " + text)
    assert.ok(text.includes("Исправлено: 1"), "уведомление об исправлении")
    assert.ok(h.byKey(tree, "pf:undo"), "кнопка отмены доступна")

    // Отмена и повтор
    h.byKey(tree, "pf:undo").props.onPress()
    assert.equal(h.composerState.text, "превет ,как дела?")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 2"), "после отмены снова 2 ошибки")
    h.byKey(tree, "pf:redo").props.onPress()
    assert.equal(h.composerState.text, "привет ,как дела?")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 1"))

    // Правим оставшееся (после повтора карточка может быть уже открыта)
    if (!h.byKey(tree, "pf:apply")) h.byKey(tree, "pf:review").props.onPress()
    tree = h.render()
    h.byKey(tree, "pf:apply").props.onPress()
    assert.equal(h.composerState.text, "привет, как дела?")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Ошибок не найдено"))
    assert.ok(h.rpcLog.every((c) => RPC_METHODS.includes(c.method)), "GUI вызывает только методы RPC-контракта")
  } finally {
    h.restore()
  }
})

test("GUI: «Исправить всё» в режиме «Спрашивать» и многошаговая отмена", async () => {
  const h = createHarness()
  try {
    h.typeText("превет настроика")
    let tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 2"))

    // «Исправить всё» в ask: уверенный <превет> -> <привет>, спорная <настроика> остаётся
    h.byKey(tree, "pf:fix-all").props.onPress()
    assert.equal(h.composerState.text, "привет настроика")
    tree = await h.settle()
    const text = h.textOf(tree)
    assert.ok(text.includes("Спорные места требуют выбора"), "сообщение о спорных: " + text)
    assert.ok(text.includes("Выберите, что имелось в виду"), "подсказка выбора: " + text)

    const cand0 = h.byKey(tree, "pf:cand:0")
    const cand1 = h.byKey(tree, "pf:cand:1")
    assert.ok(cand0 && cand1)
    assert.equal(cand0.props.text, "настройка")
    assert.equal(cand1.props.text, "настроила")
    cand0.props.onPress()
    assert.equal(h.composerState.text, "привет настройка")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Ошибок не найдено"))

    // Две правки в истории: отменяем обе по очереди, затем повторяем
    assert.ok(h.byKey(tree, "pf:undo"))
    h.byKey(tree, "pf:undo").props.onPress()
    assert.equal(h.composerState.text, "привет настроика")
    tree = await h.settle()
    assert.ok(h.byKey(tree, "pf:undo"), "есть ещё что отменять")
    h.byKey(tree, "pf:undo").props.onPress()
    assert.equal(h.composerState.text, "превет настроика")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 2"))
    h.byKey(tree, "pf:redo").props.onPress()
    assert.equal(h.composerState.text, "привет настроика")
    tree = await h.settle()
    h.byKey(tree, "pf:redo").props.onPress()
    assert.equal(h.composerState.text, "привет настройка")
    await h.settle()
  } finally {
    h.restore()
  }
})

test("GUI: бренды, грамматика и контекстные варианты", async () => {
  const h = createHarness()
  try {
    h.typeText("он видет виндовс должна появится")
    let tree = await h.settle(45)
    let text = h.textOf(tree)
    assert.ok(text.includes("Найдено ошибок: 3"), "три находки: " + text)

    // Видим опечатку, затем бренд и грамматику в разборе
    h.byKey(tree, "pf:review").props.onPress()
    tree = h.render()
    text = h.textOf(tree)
    assert.ok(text.includes("видет  →"), "первая — опечатка: " + text)
    h.byKey(tree, "pf:next").props.onPress()
    text = h.textOf(h.render())
    assert.ok(text.includes("Похоже на название"), "есть пояснение бренда: " + text)
    assert.ok(text.includes("Windows"))
    h.byKey(h.render(), "pf:next").props.onPress()
    text = h.textOf(h.render())
    assert.ok(text.includes("Орфография: -тся / -ться"), "есть пояснение грамматики: " + text)

    // «Исправить всё» в ask применяет уверенные: Windows и должна появиться; «видет» спорная
    h.byKey(h.render(), "pf:fix-all").props.onPress()
    assert.equal(h.composerState.text, "он видет Windows должна появиться")
    tree = await h.settle(45)
    text = h.textOf(tree)
    assert.ok(text.includes("Выберите, что имелось в виду") || text.includes("видит"), text)

    // Варианты для «видет» включают «видит» и «ведёт»
    assert.ok(h.byKey(tree, "pf:cand:0"), "кнопки вариантов есть")
    const candTexts = h.allNodes(tree).filter((n) => n.type === "button" && n.props.key && String(n.props.key).startsWith("pf:cand:")).map((n) => n.props.text)
    assert.ok(candTexts.includes("видит"), "видит среди вариантов: " + candTexts.join(","))
    assert.ok(candTexts.includes("ведёт"), "ведёт среди вариантов: " + candTexts.join(","))

    // выбор «видит»
    const pick = h.byKey(tree, "pf:cand:" + candTexts.indexOf("видит"))
    assert.ok(pick)
    pick.props.onPress()
    assert.equal(h.composerState.text, "он видит Windows должна появиться")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Ошибок не найдено"))
  } finally {
    h.restore()
  }
})

test("GUI: «Авто» — спорное слово по контексту через resolve", async () => {
  const h = createHarness()
  try {
    h.typeText("превет")
    let tree = await h.settle()
    const seg = h.byKey(tree, "pf:mode")
    assert.ok(seg && seg.type === "segmented")
    assert.equal(seg.props.value, "ask")
    seg.props.onChange({ value: "auto" })
    tree = h.render()
    assert.equal(h.byKey(tree, "pf:mode").props.value, "auto")
    assert.equal(h.storeData.get("settings").mode, "auto")

    h.typeText("превет я думаю что зделать это")
    tree = await h.settle(45)
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 3"), "найдены опечатка, союз и спорная опечатка")

    // Для «зделать» выбираем «сделать» (индекс 1), остальным — 0
    h.setResolvePick((it) => (it.original === "зделать" ? it.candidates.indexOf("сделать") : 0))
    h.byKey(tree, "pf:fix-all").props.onPress()
    await h.settle(60)
    assert.equal(h.composerState.text, "привет я думаю, что сделать это")
    const resolveCall = h.rpcLog.find((c) => c.method === "resolve")
    assert.ok(resolveCall, "resolve вызван")
    assert.deepEqual(resolveCall.input.model, { providerID: "prov", id: "mod" }, "модель взята из композера")
    assert.ok(resolveCall.input.items.every((it) => it.candidates.length >= 2))
    assert.ok(h.textOf(h.render()).includes("Ошибок не найдено"))
  } finally {
    h.restore()
  }
})

test("GUI: обрезанный список показывает N из M (честный счётчик)", async () => {
  const h = createHarness()
  try {
    await h.settle(10)
    h.storeSet("settings", { enabled: true, mode: "ask", maxIssues: 5, aiResolve: true, customWords: [], customFixes: [] })
    h.typeText("превет, исправлние, прогрмма, компютера, настроика, почиму, пажалуста, зделать")
    const tree = await h.settle(40)
    const text = h.textOf(tree)
    assert.ok(text.includes("Найдено ошибок: 5 из 8"), "счётчик честно показывает лимит и общее число: " + text)
    h.byKey(tree, "pf:review").props.onPress()
    const expanded = h.textOf(h.render())
    assert.ok(expanded.includes("Пункт 1 из 5"))
    assert.ok(expanded.includes("… и ещё 3"))
    // В панели тоже видно общее число
    const panel = h.panelTab("check")
    assert.ok(h.textOf(panel).includes("Находки: 5 из 8"))
    assert.ok(h.textOf(panel).includes("не показано из-за лимита"))
  } finally {
    h.restore()
  }
})

test("GUI: свой вариант — применить, запомнить и удалить", async () => {
  const h = createHarness()
  try {
    h.typeText("превет")
    let tree = await h.settle()
    h.byKey(tree, "pf:review").props.onPress()
    tree = h.render()
    const field = h.byKey(tree, "pf:custom")
    assert.ok(field && field.type === "field" && field.props.editor, "поле своего варианта есть")
    assert.equal(field.props.editor.Text(), "привет", "поле заполнено лучшим вариантом")
    // вводим свой вариант
    field.props.editor.SetText("Привет, друг!")
    tree = h.render()
    const applyCustom = h.byKey(tree, "pf:custom-apply")
    assert.ok(applyCustom && !applyCustom.props.disabled)
    applyCustom.props.onPress()
    assert.equal(h.composerState.text, "Привет, друг!")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Ошибок не найдено"))

    // бренд: запоминаем свою замену «виндовс → Винда»
    h.typeText("виндовс")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 1"))
    h.byKey(tree, "pf:review").props.onPress()
    tree = h.render()
    assert.ok(h.textOf(tree).includes("Windows"))
    tree = h.render()
    const f2 = h.byKey(tree, "pf:custom")
    f2.props.editor.SetText("Винда")
    h.byKey(h.render(), "pf:custom-remember").props.onPress()
    assert.deepEqual(h.storeData.get("settings").customFixes, [{ from: "виндовс", to: "Винда" }])
    tree = await h.settle(45)
    assert.ok(h.rpcLog.some((c) => c.method === "analyze" && Array.isArray(c.input.customFixes) && c.input.customFixes.length === 1), "customFixes ушли в analyze")
    assert.ok(h.textOf(tree).includes("Ваша замена из словаря"), "найдено по своей замене: " + h.textOf(tree))
    assert.ok(h.textOf(tree).includes("Винда"))
    // применяем свою замену
    if (h.byKey(tree, "pf:apply")) h.byKey(tree, "pf:apply").props.onPress()
    assert.equal(h.composerState.text, "Винда")
    tree = await h.settle()

    // удаляем замену в панели (вкладка «Словарь»)
    const panel = h.panelTab("custom")
    assert.ok(h.textOf(panel).includes("виндовс  →  Винда"), h.textOf(panel))
    h.byKey(panel, "pfp:rm-fix:0").props.onPress()
    assert.deepEqual(h.storeData.get("settings").customFixes, [])
  } finally {
    h.restore()
  }
})

test("GUI: версии редакторов входят в view.Memo — поля ui.field получают фокус в Desktop", async () => {
  // Регресс anomalyco/opencode#74815: если версия editor.Version() не в ключе view.Memo,
  // хост кэширует снимок ui.field с focused=false и поле нельзя ни сфокусировать, ни напечатать.
  const h = createHarness()
  try {
    h.typeText("превет")
    let tree = await h.settle()
    h.byKey(tree, "pf:review").props.onPress()
    tree = h.render()
    const customEd = h.byKey(tree, "pf:custom").props.editor
    assert.equal(customEd, h.editors[0], "поле «Свой вариант» привязано к customEditor")
    const slotKey = "prompt-fixer:slot"
    const v0 = h.memoVersion(slotKey)
    assert.ok(v0.includes("|e" + customEd.Version()), "версия слота содержит версию customEditor: " + v0)
    customEd.Focus()
    h.render()
    const v1 = h.memoVersion(slotKey)
    assert.notEqual(v1, v0, "фокус в поле «Свой вариант» меняет версию memo слота: " + v1)
    customEd.SetText("ошибки")
    h.render()
    const v2 = h.memoVersion(slotKey)
    assert.notEqual(v2, v1, "ввод в поле «Свой вариант» меняет версию memo слота: " + v2)
    assert.ok(v2.includes("|e" + customEd.Version()), "версия слота содержит актуальный editor.Version: " + v2)

    const panelKey = "prompt-fixer:panel"
    const cases = [
      ["custom", "pfp:word-field", 1, "wordEditor"],
      ["custom", "pfp:dict-spec", 3, "dictSpecEditor"],
      ["ai", "pfp:ai-request", 2, "aiEditor"],
    ]
    for (const [tab, fieldKey, idx, label] of cases) {
      const panel = h.panelTab(tab)
      const field = h.byKey(panel, fieldKey)
      assert.ok(field && field.props.editor === h.editors[idx], label + ": поле связано с редактором")
      const before = h.memoVersion(panelKey)
      h.editors[idx].Focus()
      h.renderPanel()
      const afterFocus = h.memoVersion(panelKey)
      assert.notEqual(afterFocus, before, label + ": фокус меняет версию memo панели")
      h.editors[idx].SetText("тест")
      h.renderPanel()
      const after = h.memoVersion(panelKey)
      assert.notEqual(after, afterFocus, label + ": ввод меняет версию memo панели")
      assert.ok(after.includes("e" + h.editors[idx].Version()), label + ": актуальная версия в memo: " + after)
    }
  } finally {
    h.restore()
  }
})

test("GUI: панель — подробности проверки, словарь и настройки", async () => {
  const h = createHarness()
  try {
    h.typeText("виндовс и опенкод")
    await h.settle(45)
    let panel = h.panelTab("check")
    let text = h.textOf(panel)
    assert.ok(text.includes("Находки: 2 из 2"), text)
    assert.ok(text.includes("виндовс  →  Windows"))
    assert.ok(text.includes("опенкод  →  OpenCode"))
    assert.ok(text.includes("название: 2"), "разбивка по типу: " + text)
    // обновление статуса сервера при открытии/обновлении
    h.byKey(panel, "pfp:refresh").props.onPress()
    await h.settle(30)
    panel = h.renderPanel()
    text = h.textOf(panel)
    assert.ok(text.includes("v0.5.0-test"), "версия сервера в панели: " + text)
    assert.ok(text.includes("575484"), "словарь загружен: " + text)

    // вкладка «Настройки»
    panel = h.panelTab("settings")
    text = h.textOf(panel)
    assert.ok(text.includes("Проверять текст в поле ввода"))
    assert.ok(text.includes("автоисправление при отправке — выкл"))
    assert.ok(text.includes("отправка с ошибками — вкл"))
    const sw = h.byKey(panel, "pfp:set-enabled")
    assert.ok(sw && sw.props.checked === true)
    sw.props.onChange({ checked: false })
    assert.equal(h.storeData.get("settings").enabled, false)
    assert.equal(h.render(), null, "выключенная проверка скрывает полосу")
    panel = h.renderPanel()
    h.byKey(panel, "pfp:set-enabled").props.onChange({ checked: true })
    assert.equal(h.storeData.get("settings").enabled, true)
    await h.settle(30)

    // вкладка «Словарь»: добавить слово и удалить
    panel = h.panelTab("custom")
    const wf = h.byKey(panel, "pfp:word-field")
    assert.ok(wf && wf.props.editor === h.editors[1], "поле слова связано с wordEditor")
    wf.props.editor.SetText("моёслово")
    h.byKey(h.renderPanel(), "pfp:word-add-btn").props.onPress()
    assert.deepEqual(h.storeData.get("settings").customWords, ["моёслово"])
    panel = h.renderPanel()
    assert.ok(h.textOf(panel).includes("моёслово"))
    h.byKey(panel, "pfp:rm-word:0").props.onPress()
    assert.deepEqual(h.storeData.get("settings").customWords, [])
  } finally {
    h.restore()
  }
})

test("GUI: история правок в панели и восстановление состояния", async () => {
  const h = createHarness()
  try {
    h.typeText("превет ,как дела?")
    let tree = await h.settle()
    // Применяем первую правку, затем вторую
    h.byKey(tree, "pf:review").props.onPress()
    h.byKey(h.render(), "pf:apply").props.onPress()
    tree = await h.settle()
    h.byKey(tree, "pf:apply").props.onPress()
    assert.equal(h.composerState.text, "привет, как дела?")
    tree = await h.settle()

    let panel = h.panelTab("history")
    let text = h.textOf(panel)
    assert.ok(text.includes("Правки в поле ввода (2)"), text)
    assert.ok(text.includes("превет → привет"), "в истории есть первая правка: " + text)
    assert.ok(h.byKey(panel, "pfp:undo") && !h.byKey(panel, "pfp:undo").props.disabled)
    assert.ok(h.byKey(panel, "pfp:redo").props.disabled, "повтор пока недоступен")

    // Отмена из панели — возвращает промежуточный текст
    h.byKey(panel, "pfp:undo").props.onPress()
    assert.equal(h.composerState.text, "привет ,как дела?")
    panel = await h.settle(35).then(() => h.renderPanel())
    assert.ok(!h.byKey(panel, "pfp:redo").props.disabled, "повтор доступен после отмены")
    h.byKey(panel, "pfp:redo").props.onPress()
    assert.equal(h.composerState.text, "привет, как дела?")
    panel = await h.settle(35).then(() => h.renderPanel())

    // Восстановление самого раннего состояния (снимок до правок)
    const restoreButtons = h.allNodes(panel).filter((n) => n.type === "button" && String(n.props.key).startsWith("pfp:hist-restore:"))
    assert.equal(restoreButtons.length, 2)
    restoreButtons[restoreButtons.length - 1].props.onPress()
    assert.equal(h.composerState.text, "превет ,как дела?")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 2"))
  } finally {
    h.restore()
  }
})

test("GUI: история hook при отправке — возврат исходного текста", async () => {
  const h = createHarness()
  try {
    h.hookEntries.push({
      id: "h1",
      at: Date.now(),
      source: "hook",
      applied: 1,
      before: "превет ,как дела?",
      after: "привет, как дела?",
      changes: [{ original: "превет", replacement: "привет", rule: "spelling" }],
    })
    await h.settle(20) // первичное чтение истории
    h.typeText("привет, как дела?")
    await h.settle(35)
    let panel = h.panelTab("history")
    let text = h.textOf(panel)
    assert.ok(text.includes("Автоисправления при отправке (1)"), text)
    assert.ok(text.includes("при отправке исправлено: 1"), text)

    // нажимаем «Вернуть исходный текст»
    let restore = h.byKey(panel, "pfp:hook-restore:h1")
    assert.ok(restore)
    restore.props.onPress()
    assert.equal(h.composerState.text, "превет ,как дела?")
    let tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 2"))
    assert.ok(h.textOf(tree).includes("Исходный текст до исправления возвращён"))

    // новое автоисправление при отправке: уведомление и запись в истории
    h.hookEntries.unshift({
      id: "h2",
      at: Date.now(),
      source: "hook",
      applied: 2,
      before: "виндовс опенкод",
      after: "Windows OpenCode",
      changes: [
        { original: "виндовс", replacement: "Windows", rule: "brand_translit" },
        { original: "опенкод", replacement: "OpenCode", rule: "brand_translit" },
      ],
    })
    h.typeText("Windows OpenCode")
    h.submit()
    tree = await h.settle(60)
    assert.ok(h.textOf(tree).includes("При отправке исправлено: 2"), h.textOf(tree))
    panel = h.renderPanel()
    assert.ok(h.textOf(panel).includes("Автоисправления при отправке (2)"))
    assert.ok(h.byKey(panel, "pfp:hook-restore:h2"))
  } finally {
    h.restore()
  }
})

test("GUI: устаревшая правка не применяется, если текст изменился", async () => {
  const h = createHarness()
  try {
    await h.settle(10)
    h.typeText("превет мир")
    let tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 1"))
    tree = h.render()
    h.composerState.text = "другой текст"
    h.byKey(tree, "pf:review").props.onPress()
    tree = h.render()
    h.byKey(tree, "pf:apply").props.onPress()
    assert.equal(h.composerState.text, "другой текст", "устаревшая правка не применяется")
    // После перепроверки применяется уже к новому тексту
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Ошибок не найдено") || h.textOf(tree).includes("Текст изменился"))
    // отмена после ручного ввода недоступна (текст не совпадает с последним after)
    h.typeText("превет")
    tree = await h.settle()
    h.byKey(tree, "pf:review").props.onPress()
    h.byKey(h.render(), "pf:apply").props.onPress()
    await h.settle()
    h.typeText("я сам изменил текст")
    tree = await h.settle()
    assert.equal(h.byKey(tree, "pf:undo"), undefined, "отмена не предлагается после ручной правки")
  } finally {
    h.restore()
  }
})

test("GUI: команда toggle выключает и включает проверку", async () => {
  const h = createHarness()
  try {
    await h.settle(10)
    h.typeText("превет")
    let tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 1"))
    const cmd = h.commands.find((c) => c.id === "toggle")
    cmd.run()
    tree = h.render()
    assert.equal(tree, null, "выключенная проверка не показывает полосу")
    assert.equal(h.storeData.get("settings").enabled, false)
    cmd.run()
    tree = await h.settle()
    assert.ok(tree && h.textOf(tree).includes("Найдено ошибок: 1"))
  } finally {
    h.restore()
  }
})

test("GUI: панель скрывается, полосу можно отключить, словари-модули видны", async () => {
  const h = createHarness()
  try {
    assert.notEqual(h.panelSpec.first, true, "панель не навязывается первым табом")
    assert.notEqual(h.panelSpec.fallback, true, "панель не назначается запасной принудительно")
    const cmd = h.commands.find((c) => c.id === "toggle-panel")
    assert.ok(cmd || h.commands.some((c) => c.id === "toggle-panel"), "команда показать/скрыть панель есть")
    h.commands.find((c) => c.id === "toggle-panel").run()
    assert.ok(h.layoutCalls.some((c) => c.kind === "toggle" && c.id === "prompt-fixer"), JSON.stringify(h.layoutCalls))
    h.typeText("превет")
    await h.settle()
    const panel = h.renderPanel()
    // кнопка «Скрыть панель» в шапке панели
    h.byKey(panel, "pfp:close-panel").props.onPress()
    assert.ok(h.layoutCalls.some((c) => c.kind === "close" && c.id === "prompt-fixer"), JSON.stringify(h.layoutCalls))
    // словари-модули показаны в панели
    h.byKey(panel, "pfp:refresh").props.onPress()
    await h.settle(30)
    const p2 = h.renderPanel()
    const txt = h.textOf(p2)
    assert.ok(txt.includes("Подключённые словари"), txt)
    assert.ok(txt.includes("ru-spelling-dictionary@1.0.9"), txt)
    // вкладка «Словарь» — подсказка про модули из GitHub и папку .opencode/prompt-fixer-dictionaries
    const pc = h.panelTab("custom")
    assert.ok(h.textOf(pc).includes(".opencode/prompt-fixer-dictionaries"), h.textOf(pc))
    // настройка «Показывать полосу над полем ввода» скрывает полосу, панель остаётся доступной
    const ps = h.panelTab("settings")
    const sw = h.byKey(ps, "pfp:set-showbar")
    assert.ok(sw && sw.props.checked === true)
    sw.props.onChange({ checked: false })
    assert.equal(h.storeData.get("settings").showBar, false)
    assert.equal(h.render(), null, "полоса скрыта настройкой")
    const panelStill = h.renderPanel()
    assert.ok(panelStill && h.textOf(panelStill).includes("Prompt Fixer"), "панель остаётся доступной")
    h.byKey(panelStill, "pfp:set-showbar").props.onChange({ checked: true })
    assert.equal(h.storeData.get("settings").showBar, true)
    const back = await h.settle()
    assert.ok(back && h.textOf(back).includes("Найдено ошибок: 1"), "полоса вернулась")
  } finally {
    h.restore()
  }
})

test("GUI: «чтото» -> «что-то», свой вариант не сбрасывается при вводе", async () => {
  const h = createHarness()
  try {
    h.typeText("чтото")
    let tree = await h.settle(45)
    let text = h.textOf(tree)
    assert.ok(text.includes("Найдено ошибок: 1"), text)
    h.byKey(tree, "pf:review").props.onPress()
    tree = h.render()
    text = h.textOf(tree)
    assert.ok(text.includes("чтото  →  что-то"), "первый вариант — что-то: " + text)
    const field = h.byKey(tree, "pf:custom")
    assert.equal(field.props.editor.Text(), "что-то")
    // печатаем в поле свой вариант: перерисовки на каждый символ нет, текст сохраняется
    field.props.editor.SetText("что-то своё")
    const btnBefore = h.byKey(tree, "pf:custom-apply")
    assert.equal(btnBefore.props.disabled, false, "кнопка доступна до ввода")
    tree = h.render()
    assert.equal(h.byKey(tree, "pf:custom").props.editor.Text(), "что-то своё")
    h.byKey(tree, "pf:custom-apply").props.onPress()
    assert.equal(h.composerState.text, "что-то своё")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Ошибок не найдено"))

    // Enter в поле (onSubmit) тоже применяет введённый вариант
    h.typeText("ктото")
    tree = await h.settle(45)
    h.byKey(tree, "pf:review").props.onPress()
    tree = h.render()
    const f2 = h.byKey(tree, "pf:custom")
    f2.props.onSubmit({ text: "кто-либо" })
    assert.equal(h.composerState.text, "кто-либо")
    await h.settle()
  } finally {
    h.restore()
  }
})

test("GUI: переключатели отправки — автоисправление, спорные, отправка с ошибками", async () => {
  const h = createHarness()
  try {
    h.typeText("превет")
    await h.settle(40)
    let panel = h.panelTab("settings")
    const auto = h.byKey(panel, "pfp:set-autofix")
    const amb = h.byKey(panel, "pfp:set-fixambiguous")
    const allow = h.byKey(panel, "pfp:set-allow-errors")
    assert.ok(auto && amb && allow, "три переключателя отправки в настройках")
    assert.equal(auto.props.checked, false, "по умолчанию автоисправление выключено")
    assert.equal(amb.props.checked, false, "по умолчанию спорные при отправке не исправляются")
    assert.equal(allow.props.checked, true, "по умолчанию отправка с ошибками разрешена (не блокируем)")
    assert.ok(h.textOf(panel).includes("автоисправление при отправке — выкл"), h.textOf(panel))
    assert.ok(h.textOf(panel).includes("отправка с ошибками — вкл"), h.textOf(panel))

    auto.props.onChange({ checked: true })
    await h.settle(35)
    let call = h.rpcLog.filter((c) => c.method === "settings").pop()
    assert.ok(call, "RPC settings вызван")
    assert.deepEqual(call.input, { autoFixOnSend: true })
    panel = h.renderPanel()
    assert.equal(h.byKey(panel, "pfp:set-autofix").props.checked, true, "состояние из ответа сервера")
    assert.ok(h.textOf(panel).includes("автоисправление при отправке — вкл"), h.textOf(panel))
    assert.equal(h.srvSettings.autoFixOnSend, true)

    h.byKey(panel, "pfp:set-allow-errors").props.onChange({ checked: false })
    await h.settle(35)
    call = h.rpcLog.filter((c) => c.method === "settings").pop()
    assert.deepEqual(call.input, { allowSendWithErrors: false })
    panel = h.renderPanel()
    assert.equal(h.byKey(panel, "pfp:set-allow-errors").props.checked, false)
    assert.ok(h.textOf(panel).includes("отправка с ошибками — выкл"), h.textOf(panel))
    assert.equal(h.srvSettings.allowSendWithErrors, false)
  } finally {
    h.restore()
  }
})

test("GUI: словари и проверки — добавление файлов/папки, модуль, отключение и включение", async () => {
  const h = createHarness()
  try {
    h.typeText("превет")
    await h.settle(40)
    let panel = h.panelTab("custom")
    let text = h.textOf(panel)
    assert.ok(text.includes("Словари и проверки"), text)
    assert.ok(text.includes("ru-spelling-dictionary@1.0.9"), text)
    assert.ok(text.includes("встроенный"), text)

    // системный выбор файлов
    h.setPickFiles(["C:/dict/words.txt", "C:/dict/extra.json"])
    h.byKey(panel, "pfp:dict-add-files").props.onPress()
    await h.settle(35)
    let call = h.rpcLog.filter((c) => c.method === "dictionaries").pop()
    assert.equal(call.input.action, "addPaths")
    assert.deepEqual(call.input.paths, ["C:/dict/words.txt", "C:/dict/extra.json"])
    assert.ok(h.workspaceCalls.some((c) => c.kind === "pickFiles"), "вызван системный выбор файлов")
    panel = h.renderPanel()
    text = h.textOf(panel)
    assert.ok(text.includes("Подключено словарей/проверок: 1"), text)
    assert.ok(text.includes("added-2"), "новый словарь виден в списке: " + text)

    // отключение и включение
    const disId = h.dictModules.find((m) => m.id.includes("added-2")).id
    const dis = h.allNodes(panel).find(
      (n) => n.type === "button" && String(n.props.key).startsWith("pfp:dict-disable:") && n.props.onPress,
    )
    assert.ok(dis, "кнопка отключения есть")
    dis.props.onPress()
    await h.settle(35)
    panel = h.renderPanel()
    text = h.textOf(panel)
    assert.ok(h.dictDisabled.includes(disId), "словарь отключён через RPC")
    assert.ok(text.includes("Отключено: " + disId), text)
    const en = h.byKey(panel, "pfp:dict-enable:0")
    assert.ok(en, "кнопка включения для отключённого")
    en.props.onPress()
    await h.settle(35)
    assert.ok(!h.dictDisabled.includes(disId), "словарь включён обратно")

    // папка словаря
    panel = h.renderPanel()
    h.setPickFolder("C:/dict/folder")
    h.byKey(panel, "pfp:dict-add-folder").props.onPress()
    await h.settle(35)
    call = h.rpcLog.filter((c) => c.method === "dictionaries").pop()
    assert.equal(call.input.action, "addPaths")
    assert.deepEqual(call.input.paths, ["C:/dict/folder"])
    assert.ok(h.workspaceCalls.some((c) => c.kind === "pickFolder"), "вызван выбор папки")

    // подключение модуля/пакета из поля
    panel = h.renderPanel()
    const specField = h.byKey(panel, "pfp:dict-spec")
    assert.ok(specField && specField.props.editor === h.editors[3], "поле модуля связано с dictSpecEditor")
    specField.props.editor.SetText("my-checker")
    h.byKey(h.renderPanel(), "pfp:dict-add-spec").props.onPress()
    await h.settle(35)
    call = h.rpcLog.filter((c) => c.method === "dictionaries").pop()
    assert.equal(call.input.action, "addSpec")
    assert.equal(call.input.spec, "my-checker")
    panel = h.renderPanel()
    text = h.textOf(panel)
    assert.ok(text.includes("Модуль подключён: my-checker"), text)
    assert.ok(text.includes("my-checker"), text)
    assert.equal(h.byKey(panel, "pfp:dict-spec").props.editor.Text(), "", "поле очищено после подключения")

    // ошибка добавления показывается в панели
    h.setPickFiles(["C:/bad/fail.txt"])
    h.byKey(panel, "pfp:dict-add-files").props.onPress()
    await h.settle(35)
    text = h.textOf(h.renderPanel())
    assert.ok(text.includes("path not found"), text)

    // повторное нажатие не отправляет второй запрос, пока идёт операция (busy сбрасывается после ответа)
    const before = h.rpcLog.filter((c) => c.method === "dictionaries").length
    h.setPickFiles(null)
    h.byKey(h.renderPanel(), "pfp:dict-add-files").props.onPress()
    await h.settle(35)
    assert.equal(h.rpcLog.filter((c) => c.method === "dictionaries").length, before, "отмена выбора ничего не отправляет")
  } finally {
    h.restore()
  }
})

test("GUI: ИИ-помощник — запрос с текстом промпта, ответ, замена и отмена", async () => {
  const h = createHarness()
  try {
    await h.settle(20)
    h.typeText("превет ,как дела?")
    let tree = await h.settle(45)
    const aiBtn = h.byKey(tree, "pf:open-ai")
    assert.ok(aiBtn && aiBtn.type === "button", "кнопка ИИ в полосе над полем ввода")
    aiBtn.props.onPress()
    assert.ok(h.layoutOpens.some((o) => o.id === "prompt-fixer"), "панель открывается")
    let panel = h.renderPanel()
    let text = h.textOf(panel)
    assert.ok(text.includes("ИИ-помощник по промпту"), text)
    const reqField = h.byKey(panel, "pfp:ai-request")
    assert.ok(reqField && reqField.props.editor === h.editors[2], "поле запроса — aiEditor")
    assert.ok(h.byKey(panel, "pfp:ai-quick:0"), "быстрые пресеты есть")

    h.setAiReply(() => ({ ok: true, text: "Привет, как дела? (улучшено)" }))
    reqField.props.editor.SetText("перепиши и исправь")
    h.byKey(h.renderPanel(), "pfp:ai-ask").props.onPress()
    await h.settle(40)
    let call = h.rpcLog.find((c) => c.method === "ai")
    assert.ok(call, "RPC ai вызван")
    assert.equal(call.input.text, "превет ,как дела?", "ИИ получает текущий текст промпта")
    assert.equal(call.input.request, "перепиши и исправь")
    assert.deepEqual(call.input.model, { providerID: "prov", id: "mod" })
    panel = h.renderPanel()
    text = h.textOf(panel)
    assert.ok(text.includes("Ответ ИИ"), text)
    assert.ok(text.includes("Привет, как дела? (улучшено)"), text)
    h.byKey(panel, "pfp:ai-apply").props.onPress()
    assert.equal(h.composerState.text, "Привет, как дела? (улучшено)")
    tree = await h.settle(45)
    text = h.textOf(tree)
    assert.ok(text.includes("Промпт заменён ответом ИИ"), text)
    const undo = h.byKey(tree, "pf:undo")
    assert.ok(undo, "замену промпта можно отменить")
    undo.props.onPress()
    assert.equal(h.composerState.text, "превет ,как дела?")
    await h.settle(40)

    // быстрый пресет и ошибка ИИ
    h.setAiReply(() => ({ ok: false, error: "generate API unavailable" }))
    panel = h.panelTab("ai")
    h.byKey(panel, "pfp:ai-quick:0").props.onPress()
    await h.settle(40)
    const presetCall = h.rpcLog.filter((c) => c.method === "ai").pop()
    assert.ok(String(presetCall.input.request).length > 8, "пресет ушёл запросом")
    assert.equal(presetCall.input.text, "превет ,как дела?")
    panel = h.renderPanel()
    text = h.textOf(panel)
    assert.ok(text.includes("generate API unavailable"), text)
    assert.ok(text.includes("ИИ не ответил"), text)

    // пустое поле ввода: запрос к ИИ не уходит
    const countAi = h.rpcLog.filter((c) => c.method === "ai").length
    h.typeText("")
    h.byKey(h.renderPanel(), "pfp:ai-quick:1").props.onPress()
    await h.settle(30)
    assert.equal(h.rpcLog.filter((c) => c.method === "ai").length, countAi, "без текста промпта ИИ не вызывается")
    assert.ok(h.textOf(h.render()).includes("Сначала введите текст"), h.textOf(h.render()))
  } finally {
    h.restore()
  }
})

test("GUI: ИИ — показ модели-ответчика и подсказка про VPN при vpnHint", async () => {
  const h = createHarness()
  try {
    await h.settle(20)
    h.typeText("превет ,как дела?")
    await h.settle(45)
    h.setAiReply(() => ({
      ok: true,
      text: "Привет, как дела?",
      usedModel: "commandcode/deepseek-v4.1-flash",
      fallback: true,
      attempted: 3,
    }))
    let tree = await h.render()
    h.byKey(tree, "pf:open-ai").props.onPress()
    let panel = h.renderPanel()
    assert.ok(h.textOf(panel).includes(ru["ai.modelNote"]), "подсказка о выборе модели обновлена: " + h.textOf(panel))
    h.byKey(panel, "pfp:ai-request").props.editor.SetText("исправь ошибки")
    h.byKey(h.renderPanel(), "pfp:ai-ask").props.onPress()
    await h.settle(40)
    panel = h.renderPanel()
    let text = h.textOf(panel)
    assert.ok(text.includes("Ответила модель: commandcode/deepseek-v4.1-flash"), "панель показывает модель-ответчика: " + text)
    assert.ok(text.includes("Привет, как дела?"), text)

    // Ошибка с vpnHint: сообщение сервера + локализованная подсказка про VPN в панели и в полосе
    h.setAiReply(() => ({ ok: false, error: "User location is not supported for the API use.", vpnHint: true, attempted: 2 }))
    h.byKey(h.renderPanel(), "pfp:ai-quick:0").props.onPress()
    await h.settle(40)
    panel = h.renderPanel()
    text = h.textOf(panel)
    assert.ok(text.includes("User location is not supported for the API use."), text)
    assert.ok(text.includes(ru["ai.vpnHint"]), "подсказка про VPN в панели: " + text)
    assert.ok(h.textOf(h.render()).includes(ru["ai.vpnHint"]), "подсказка про VPN в полосе: " + h.textOf(h.render()))

    // EN-локаль: та же ошибка с vpnHint показывает английскую подсказку
    h.setLocale("en")
    await h.settle(15)
    h.byKey(h.renderPanel(), "pfp:ai-quick:0").props.onPress()
    await h.settle(40)
    panel = h.renderPanel()
    assert.ok(h.textOf(panel).includes(en["ai.vpnHint"]), "EN-подсказка про VPN: " + h.textOf(panel))
    assert.ok(h.textOf(panel).includes(en["ai.failed"].split("{{")[0].trim()), h.textOf(panel))
  } finally {
    h.restore()
  }
})

test("GUI: новый чат (черновик) — полоса и панель работают до первого сообщения", async () => {
  const h = createHarness()
  try {
    await h.settle(10)
    h.typeText("превет ,как дела?")
    await sleep(45)
    let tree = h.render({ draft: true })
    assert.ok(tree, "полоса показана в новом чате")
    let text = h.textOf(tree)
    assert.ok(text.includes("Найдено ошибок: 2"), text)
    const openPanel = h.byKey(tree, "pf:open-panel")
    assert.ok(openPanel && openPanel.type === "button")
    openPanel.props.onPress()
    tree = h.render({ draft: true })
    assert.equal(h.layoutOpens.length, 0, "в черновике боковая панель хоста не вызывается")
    assert.ok(h.byKey(tree, "pfp:root"), "подробная панель встроена прямо в полосу")
    assert.ok(h.textOf(tree).includes("Проверка"), h.textOf(tree))
    assert.ok(h.byKey(tree, "pfp:tabs"), "вкладки панели доступны в новом чате")
    // переключение вкладки встроенной панели
    h.byKey(tree, "pfp:tabs").props.onChange({ value: "settings" })
    tree = h.render({ draft: true })
    assert.ok(h.textOf(tree).includes("Проверять текст в поле ввода"), h.textOf(tree))
    // кнопка ИИ открывает вкладку ИИ встроенной панели
    h.byKey(tree, "pf:open-ai").props.onPress()
    tree = h.render({ draft: true })
    assert.ok(h.textOf(tree).includes("ИИ-помощник по промпту"), h.textOf(tree))
    // закрыть встроенную панель
    h.byKey(tree, "pfp:close-panel").props.onPress()
    tree = h.render({ draft: true })
    assert.equal(h.byKey(tree, "pfp:root"), undefined, "встроенная панель закрыта")
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 2"))
  } finally {
    h.restore()
  }
})

test("GUI: кнопки над чатом — стрелки отмены/повтора и ИИ-исправление без текста", async () => {
  const h = createHarness()
  try {
    await h.settle(15)
    h.typeText("превет")
    let tree = await h.settle(45)
    const header = h.byKey(tree, "pf:header")
    const keys = (header.kids || []).map((k) => k.props && k.props.key)
    const iUndo = keys.indexOf("pf:bar-undo")
    const iRedo = keys.indexOf("pf:bar-redo")
    const iAi = keys.indexOf("pf:bar-ai-fix")
    assert.ok(iUndo >= 0 && iRedo > iUndo && iAi > iRedo, "порядок кнопок: " + keys.join(","))
    assert.ok(keys.indexOf("pf:open-ai") > iAi, "кнопка ИИ-панели после ИИ-исправления")
    const aiBtn = h.byKey(tree, "pf:bar-ai-fix")
    assert.equal(aiBtn.type, "iconButton", "кнопка ИИ без текста — iconButton")
    assert.equal(aiBtn.props.icon, "brain")
    assert.equal(aiBtn.props.text, undefined, "у кнопки нет текста")
    assert.ok(aiBtn.props.label && aiBtn.props.help, "есть доступное имя и подсказка")
    assert.equal(h.byKey(tree, "pf:bar-undo").props.icon, "arrow-left")
    assert.equal(h.byKey(tree, "pf:bar-redo").props.icon, "arrow-right")
    assert.equal(h.byKey(tree, "pf:bar-undo").props.disabled, true)
    assert.equal(h.byKey(tree, "pf:bar-redo").props.disabled, true)
    assert.equal(aiBtn.props.disabled, false)

    // ИИ исправляет одним нажатием и подставляет ответ в поле ввода
    h.setAiReply(() => ({ ok: true, text: "Привет" }))
    aiBtn.props.onPress()
    await h.settle(45)
    assert.equal(h.composerState.text, "Привет")
    assert.ok(h.textOf(h.render()).includes("Промпт исправлен с помощью ИИ"))
    const call = h.rpcLog.filter((c) => c.method === "ai").pop()
    assert.ok(call, "RPC ai вызван")
    assert.equal(call.input.text, "превет")
    assert.equal(call.input.request, ru["ai.presetFix"])
    assert.deepEqual(call.input.model, { providerID: "prov", id: "mod" })

    // отмена и повтор работают стрелками
    tree = h.render()
    assert.equal(h.byKey(tree, "pf:bar-undo").props.disabled, false)
    h.byKey(tree, "pf:bar-undo").props.onPress()
    assert.equal(h.composerState.text, "превет")
    tree = await h.settle(45)
    assert.equal(h.byKey(tree, "pf:bar-redo").props.disabled, false)
    h.byKey(tree, "pf:bar-redo").props.onPress()
    assert.equal(h.composerState.text, "Привет")
    await h.settle(45)

    // пустое поле — ИИ-кнопка недоступна
    h.typeText("")
    tree = await h.settle(45)
    assert.equal(h.byKey(tree, "pf:bar-ai-fix").props.disabled, true)
  } finally {
    h.restore()
  }
})

test("GUI: локали EN и ZH и полнота ключей ru/en/zh", async () => {
  const h = createHarness()
  try {
    h.setLocale("en")
    await h.settle(15)
    let tree = h.render()
    assert.ok(h.textOf(tree).includes("Text check is on"), h.textOf(tree))
    h.typeText("превет")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Found: 1"), h.textOf(tree))
    const panel = h.renderPanel()
    assert.ok(h.textOf(panel).includes("Findings: 1 of 1") || h.textOf(panel).includes("No errors found") || h.textOf(panel).includes("Check"))
  } finally {
    h.restore()
  }

  const hz = createHarness()
  try {
    hz.setLocale("zh")
    await hz.settle(15)
    let tree = hz.render()
    assert.ok(hz.textOf(tree).includes("文本检查已开启"), hz.textOf(tree))
    hz.typeText("превет")
    tree = await hz.settle()
    assert.ok(hz.textOf(tree).includes("发现错误：1"), hz.textOf(tree))
    const panel = hz.renderPanel()
    assert.ok(hz.textOf(panel).includes("检查结果：1 / 1"), hz.textOf(panel))
    const settings = hz.panelTab("settings")
    assert.ok(hz.textOf(settings).includes("检查输入框中的文本"), hz.textOf(settings))
    const custom = hz.panelTab("custom")
    assert.ok(hz.textOf(custom).includes("随插件附带"), hz.textOf(custom))
    assert.ok(hz.textOf(custom).includes("Hunspell 词典"), hz.textOf(custom))
    // китайская опечатка из словаря видна в ZH-интерфейсе с локализованным правилом
    hz.typeText("因该")
    tree = await hz.settle(45)
    assert.ok(hz.textOf(tree).includes("发现错误：1"), hz.textOf(tree))
    const zhCheck = hz.panelTab("check")
    assert.ok(hz.textOf(zhCheck).includes("常见中文错别字"), hz.textOf(zhCheck))
  } finally {
    hz.restore()
  }

  assert.deepEqual(Object.keys(ru).sort(), Object.keys(en).sort(), "ключи ru/en совпадают")
  assert.deepEqual(Object.keys(ru).sort(), Object.keys(zh).sort(), "ключи ru/zh совпадают")
  const placeholders = (v) => [...String(v).matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join(",")
  for (const k of Object.keys(ru)) {
    assert.ok(String(ru[k]).trim() && String(en[k]).trim() && String(zh[k]).trim(), "пустой перевод: " + k)
    assert.equal(placeholders(en[k]), placeholders(ru[k]), "плейсхолдеры EN: " + k)
    assert.equal(placeholders(zh[k]), placeholders(ru[k]), "плейсхолдеры ZH: " + k)
    if (!["rule.commaBut", "rule.tsya"].includes(k)) {
      assert.equal(/[А-Яа-яЁё]/.test(String(zh[k])), false, "русский текст в ZH: " + k)
    }
  }
  const src = fs.readFileSync(guiPath, "utf8")
  const literal = new Set()
  for (const m of src.matchAll(/I18n\.T\(\s*"([^"]+)"/g)) literal.add(m[1])
  for (const k of literal) {
    if (k.endsWith(".")) continue
    assert.ok(ru[k], "нет ключа ru: " + k)
    assert.ok(en[k], "нет ключа en: " + k)
    assert.ok(zh[k], "нет ключа zh: " + k)
  }
  for (const dyn of [
    "kind.typo", "kind.layout", "kind.punct", "kind.space", "kind.split", "kind.join", "kind.repeat",
    "kind.brand", "kind.grammar", "kind.custom", "kind.external", "hint.modeAsk", "hint.modeAuto",
    "rule.spelling", "rule.brand", "rule.custom", "rule.tsya", "rule.commaBefore", "rule.commaBut",
    "rule.intro", "rule.spaceBefore", "rule.spaceAfter", "rule.sentencePeriod", "rule.wordSplit", "rule.wordJoin",
    "rule.repeatedWord", "rule.layout", "rule.external", "rule.fusedPhrase", "rule.phraseSpacing",
    "rule.enSpelling", "rule.zhTypo", "rule.zhPunctuation", "rule.zhSpacing",
  ]) {
    assert.ok(ru[dyn] && en[dyn] && zh[dyn], dyn)
  }
  for (const k of [
    "issue.position", "notice.fixed", "notice.askAmbiguous", "notice.hookFixed", "panel.title", "panel.tabHistory", "custom.label",
    "panel.tabAi", "dict.sectionTitle", "dict.addFiles", "dict.addFolder", "dict.addModule", "panel.setAutoFix",
    "panel.setFixAmbiguous", "panel.setAllowErrors", "ai.heading", "ai.ask", "ai.apply", "ai.busy", "ai.quickFix",
    "action.aiFix", "action.aiFixHelp", "ai.fixApplied", "rule.phraseSpacing",
    "ai.usedModel", "ai.vpnHint", "ai.modelNote",
  ]) {
    assert.ok(ru[k] && en[k] && zh[k], k)
  }
})

test("манифест GUI, package.json и RPC-контракт согласованы", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"))
  const toml = fs.readFileSync(path.join(root, "gui", "plugin.toml"), "utf8")
  const ver = /^version = "([^"]+)"$/m.exec(toml)
  assert.ok(ver)
  assert.equal(ver[1], pkg.version, "версия plugin.toml = package.json")
  assert.ok(/^contract = "1\.22"$/m.test(toml))
  assert.ok(/^id = "prompt-fixer"$/m.test(toml))
  assert.ok(/^capabilities = \["server-rpc"\]$/m.test(toml))
  assert.equal(pkg.exports["./gui-experimental"], "./gui/plugin.toml")
  assert.equal(pkg.exports["."], "./src/index.ts")
  for (const dir of ["src", "gui", "data"]) assert.ok(pkg.files.includes(dir), "files включает " + dir)
  assert.ok(pkg.dependencies.nspell && pkg.dependencies["dictionary-ru"] && pkg.dependencies["@opencode/plugin"])

  assert.equal(RPC_ID, "u-prompt-fixer")
  assert.equal(RPC_VERSION, 3)
  assert.deepEqual(RPC_METHODS, ["status", "analyze", "resolve", "history", "settings", "dictionaries", "ai"])
  assert.deepEqual(Object.keys(RPC_DEFINITION.methods).sort(), RPC_METHODS.slice().sort())
  assert.deepEqual(RPC_DEFINITION.methods.analyze.input.required, ["text"])
  assert.deepEqual(RPC_DEFINITION.methods.resolve.input.required, ["text", "items"])
  assert.equal(RPC_DEFINITION.methods.analyze.input.properties.customFixes.maxItems, 100)
  assert.equal(RPC_DEFINITION.methods.resolve.input.properties.items.items.properties.candidates.minItems, 2)
  assert.ok(RPC_DEFINITION.methods.history)
  assert.equal(RPC_DEFINITION.methods.history.input.properties.limit.maximum, 20)
  assert.equal(RPC_DEFINITION.methods.settings.input.additionalProperties, false)
  assert.ok(RPC_DEFINITION.methods.settings.input.properties.allowSendWithErrors)
  assert.deepEqual(RPC_DEFINITION.methods.dictionaries.input.required, ["action"])
  assert.ok(RPC_DEFINITION.methods.dictionaries.input.properties.action.enum.includes("addPaths"))
  assert.deepEqual(RPC_DEFINITION.methods.ai.input.required, ["text", "request"])
  assert.equal(RPC_DEFINITION.methods.ai.input.properties.request.maxLength, 4000)
})

test("статическая проверка: в коде плагина нет сети, процессов и eval", () => {
  const files = ["src/core.mjs", "src/dictionary.mjs", "src/rpc-contract.mjs", "src/model-fallback.mjs", "src/index.ts", "gui/init.js"]
  const banned = [/fetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /child_process/, /\beval\s*\(/, /new\s+Function\s*\(/, /https?:\/\//]
  for (const rel of files) {
    const src = fs.readFileSync(path.join(root, rel), "utf8")
    for (const re of banned) assert.equal(re.test(src), false, `${rel} содержит запрет ${re}`)
  }
})
