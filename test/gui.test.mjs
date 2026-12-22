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
    "slider", "input", "rich", "shimmer",
  ]) {
    ui[t] = (a, b, c) => {
      if ((t === "text" || t === "badge" || t === "markdown" || t === "icon") && typeof a === "string") {
        return makeNode(t, b || {}, [a])
      }
      if (t === "segmented" || t === "switch" || t === "slider") return makeNode(t, a || {}, [])
      return makeNode(t, typeof a === "object" && a !== null ? a : b || {}, Array.isArray(b) ? b : c || [])
    }
  }
  ui.hex = (x) => x
  ui.each = () => []
  return ui
}

/** Загружает gui/init.js как CommonJS с mock-хостом OpenCode Desktop (contract 1.22). */
function createHarness() {
  let setupFn = null
  let slotSpec = null
  const commands = []
  const rpcLog = []
  let resolvePick = null
  const ui = makeUi()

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

  const ctx = {
    CreateSignal: () => ({ Version: () => signalVer, Fire: () => { signalVer++ } }),
    BindHotState: () => {},
    GetService: (name) => {
      if (name === "I18n") return { T: (k, params) => (ru[k] || k).replace(/\{\{(\w+)\}\}/g, (_, p) => (params && params[p] !== undefined ? String(params[p]) : "")), Locale: () => ({ id: "ru" }), Changed: { Connect: (fn) => i18nHandlers.push(fn) } }
      if (name === "Server") {
        return {
          RpcAsync: async (id, method, input) => {
            rpcLog.push({ id, method, input })
            if (id !== RPC_ID) return { ok: false, status: 404, error: "bad rpc id" }
            if (method === "analyze") {
              const res = analyze(input.text, { spell: dict.spell, freq: dict.freq, commonEn: dict.commonEn, extraWords: input.extraWords || [], maxIssues: input.maxIssues || 40 })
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
            return { ok: true, json: { output: { ok: true } } }
          },
          Connected: { Connect: (fn) => serverHandlers.push(fn) },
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

  const view = { Memo: (_k, _v, fn) => fn(), Handler: (fn) => fn }
  const render = (props = { draft: true }) => {
    assert.ok(slotSpec, "слот зарегистрирован")
    return slotSpec.render(view, props)
  }
  const allNodes = (node, out = []) => {
    if (!node || typeof node !== "object") return out
    out.push(node)
    for (const kid of node.kids || []) allNodes(kid, out)
    return out
  }
  const textOf = (node) => allNodes(node).filter((n) => n.type === "text" && typeof n.kids[0] === "string").map((n) => n.kids[0]).join(" | ")
  const find = (node, pred) => allNodes(node).find(pred)
  const byKey = (node, key) => find(node, (n) => n.props && n.props.key === key)
  const buttonByKey = (node, key) => find(node, (n) => n.type === "button" && n.props && n.props.key === key)
  const buttonByText = (node, text) => find(node, (n) => n.type === "button" && n.props && n.props.text === text)

  function typeText(text) {
    composerState.text = text
    for (const fn of composerHandlers.slice()) fn(text)
  }
  async function settle(ms = 35) {
    await sleep(ms)
    return render()
  }
  function restore() {
    try { if (typeof cleanup === "function") cleanup() } catch {}
    globalThis.task = originalTask
  }
  return { ctx, ui, slotSpec, commands, rpcLog, render, textOf, allNodes, find, byKey, buttonByKey, buttonByText, typeText, settle, composerState, setResolvePick: (fn) => { resolvePick = fn }, storeData, storeSet: (name, value) => { storeData.set(name, value); for (const fn of storeHandlers.slice()) fn(value) }, restore }
}

test("GUI: слот composer.before, команда и локальные ключи", () => {
  const h = createHarness()
  try {
    assert.equal(h.slotSpec.at, "composer.before")
    assert.equal(h.slotSpec.id, "prompt-fixer-bar")
    assert.ok(h.commands.some((c) => c.id === "toggle"))

    // одинаковый набор ключей в ru/en
    assert.deepEqual(Object.keys(ru).sort(), Object.keys(en).sort())

    // все литеральные ключи из init.js есть в локалях
    const src = fs.readFileSync(guiPath, "utf8")
    const literal = new Set()
    for (const m of src.matchAll(/I18n\.T\(\s*"([^"]+)"/g)) literal.add(m[1])
    for (const k of literal) {
      if (k.endsWith(".")) continue // динамический префикс: "kind." + it.kind
      assert.ok(ru[k], "нет ключа ru: " + k)
    }
    // динамические ключи
    for (const kind of ["typo", "layout", "punct", "space", "split", "join", "repeat"]) assert.ok(ru["kind." + kind], "kind." + kind)
    for (const hint of ["hint.modeAsk", "hint.modeAuto"]) assert.ok(ru[hint], hint)
    for (const rule of ["rule.spelling", "rule.commaBefore", "rule.commaBut", "rule.intro", "rule.spaceBefore", "rule.spaceAfter", "rule.sentencePeriod", "rule.wordSplit", "rule.wordJoin", "rule.repeatedWord", "rule.layout"]) {
      assert.ok(ru[rule], rule)
    }
    assert.ok(ru["issue.position"] && ru["notice.fixed"] && ru["notice.askAmbiguous"])
  } finally {
    h.restore()
  }
})

test("GUI: живая проверка, разбор по одной ошибке, применение и отмена", async () => {
  const h = createHarness()
  try {
    await h.settle(10)
    assert.equal(h.render(), null, "пустой композер — слота нет")

    h.typeText("превет ,как дела?")
    let tree = await h.settle()
    assert.ok(tree, "слот появился")
    let text = h.textOf(tree)
    assert.ok(text.includes("Найдено ошибок: 2"), "найдены 2 ошибки: " + text)

    // раскрываем список
    const review = h.byKey(tree, "pf:review")
    assert.ok(review && review.type === "button")
    review.props.onPress()
    tree = h.render()
    text = h.textOf(tree)
    assert.ok(text.includes("превет  →  привет"), "редактор показывает замену: " + text)
    assert.ok(text.includes("Пункт 1 из 2"), "позиция в списке")

    // применяем первую (опечатку)
    const apply1 = h.byKey(tree, "pf:apply")
    assert.ok(apply1)
    apply1.props.onPress()
    assert.equal(h.composerState.text, "привет ,как дела?")
    tree = await h.settle()
    text = h.textOf(tree)
    assert.ok(text.includes("Найдено ошибок: 1"), "остался пробел: " + text)
    assert.ok(text.includes("Лишний пробел перед знаком препинания"), "описание пробела: " + text)

    // отмена возвращает исходный текст
    const undo = h.byKey(tree, "pf:undo")
    assert.ok(undo, "кнопка отмены доступна")
    undo.props.onPress()
    assert.equal(h.composerState.text, "превет ,как дела?")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 2"), "после отмены снова 2 ошибки")

    // применяем обе по очереди до чистого текста
    for (let i = 0; i < 4; i++) {
      const t = h.render()
      if (h.textOf(t).includes("Ошибок не найдено")) break
      const btn = h.byKey(t, "pf:apply")
      if (!btn) break
      btn.props.onPress()
      await h.settle()
    }
    assert.equal(h.composerState.text, "привет, как дела?")
    assert.ok(h.textOf(h.render()).includes("Ошибок не найдено"))
    assert.ok(h.rpcLog.every((c) => RPC_METHODS.includes(c.method)), "GUI вызывает только методы RPC-контракта")
  } finally {
    h.restore()
  }
})

test("GUI: режим «Спрашивать» — уверенные правки сразу, спорные через выбор варианта", async () => {
  const h = createHarness()
  try {
    await h.settle(10)
    h.typeText("превет настроика")
    let tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 2"))

    // «Исправить всё» в режиме ask: опечатка «превет» -> «привет», спорная «настроика» остаётся
    h.byKey(tree, "pf:fix-all").props.onPress()
    assert.equal(h.composerState.text, "привет настроика")
    tree = await h.settle()
    const text = h.textOf(tree)
    assert.ok(text.includes("Уверенные исправления внесены"), "сообщение о спорных: " + text)
    assert.ok(text.includes("Выберите, что имелось в виду"), "подсказка выбора: " + text)

    const cand0 = h.byKey(tree, "pf:cand:0")
    const cand1 = h.byKey(tree, "pf:cand:1")
    assert.ok(cand0 && cand1, "показаны варианты кандидатов")
    assert.equal(cand0.props.text, "настройка")
    assert.equal(cand1.props.text, "настроила")
    cand0.props.onPress()
    assert.equal(h.composerState.text, "привет настройка")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Ошибок не найдено"))
  } finally {
    h.restore()
  }
})

test("GUI: режим «Авто» — спорные места подбираются по контексту через resolve", async () => {
  const h = createHarness()
  try {
    await h.settle(10)
    h.typeText("превет")
    let tree = await h.settle()
    // переключаем сегмент на auto
    const seg = h.byKey(tree, "pf:mode")
    assert.ok(seg && seg.type === "segmented")
    assert.equal(seg.props.value, "ask")
    seg.props.onChange({ value: "auto" })
    tree = h.render()
    assert.equal(h.byKey(tree, "pf:mode").props.value, "auto")
    assert.equal(h.storeData.get("settings").mode, "auto")

    h.typeText("превет я думаю что зделать это")
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Найдено ошибок: 3"), "опечатка, союз и спорная опечатка")

    // «ИИ» выбирает «сделать» (индекс 1), а не локальный топ «делать» (индекс 0)
    h.setResolvePick((it) => (it.original === "зделать" ? it.candidates.indexOf("сделать") : 0))
    h.byKey(tree, "pf:fix-all").props.onPress()
    await h.settle(60)
    assert.equal(h.composerState.text, "привет я думаю, что сделать это")
    const resolveCall = h.rpcLog.find((c) => c.method === "resolve")
    assert.ok(resolveCall, "resolve вызван")
    assert.deepEqual(resolveCall.input.model, { providerID: "prov", id: "mod" }, "модель взята из композера")
    assert.ok(resolveCall.input.items.every((it) => it.candidates.length >= 2))
    const finalTree = h.render()
    assert.ok(h.textOf(finalTree).includes("Ошибок не найдено"))
  } finally {
    h.restore()
  }
})

test("GUI: обрезанный список показывает общее число находок (n из total)", async () => {
  const h = createHarness()
  try {
    await h.settle(10)
    h.storeSet("settings", { enabled: true, mode: "ask", maxIssues: 5, aiResolve: true, customWords: [] })
    h.typeText("превет, исправлние, прогрмма, компютера, настроика, почиму, пажалуста, зделать")
    const tree = await h.settle(40)
    const text = h.textOf(tree)
    assert.ok(text.includes("Найдено ошибок: 5 из 8"), "счётчик честно показывает лимит и общее число: " + text)
    h.byKey(tree, "pf:review").props.onPress()
    const expanded = h.textOf(h.render())
    assert.ok(expanded.includes("Пункт 1 из 5"), "в списке 5 пунктов по лимиту")
    assert.ok(expanded.includes("… и ещё 3"), "подсказка про остальные находки")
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
    // пользователь изменил текст в обход события (например, вставил символ)
    h.composerState.text = "другой текст"
    h.byKey(tree, "pf:review").props.onPress()
    tree = h.render()
    h.byKey(tree, "pf:apply").props.onPress()
    assert.equal(h.composerState.text, "другой текст", "устаревшая правка не тронула новый текст")
    // после перепроверки слота с ошибкой быть не должно
    tree = await h.settle()
    assert.ok(h.textOf(tree).includes("Ошибок не найдено") || h.textOf(tree).includes("Текст изменился"))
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
    assert.equal(tree, null, "выключенная проверка не рисует слот")
    assert.equal(h.storeData.get("settings").enabled, false)
    cmd.run()
    tree = await h.settle()
    assert.ok(tree && h.textOf(tree).includes("Найдено ошибок: 1"))
  } finally {
    h.restore()
  }
})

// ---------------------------------------------------------------- манифест, контракт и статические проверки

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
  assert.equal(RPC_VERSION, 1)
  assert.deepEqual(RPC_METHODS, ["status", "analyze", "resolve"])
  assert.deepEqual(Object.keys(RPC_DEFINITION.methods), RPC_METHODS)
  assert.deepEqual(RPC_DEFINITION.methods.analyze.input.required, ["text"])
  assert.deepEqual(RPC_DEFINITION.methods.resolve.input.required, ["text", "items"])
  assert.equal(RPC_DEFINITION.methods.resolve.input.properties.items.items.properties.candidates.minItems, 2)
})

test("статическая проверка: в коде плагина нет сети, процессов и eval", () => {
  const files = ["src/core.mjs", "src/dictionary.mjs", "src/rpc-contract.mjs", "src/index.ts", "gui/init.js"]
  const banned = [/fetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /child_process/, /\beval\s*\(/, /new\s+Function\s*\(/, /https?:\/\//]
  for (const rel of files) {
    const src = fs.readFileSync(path.join(root, rel), "utf8")
    for (const re of banned) assert.equal(re.test(src), false, `${rel} содержит запрещённый шаблон ${re}`)
  }
})
