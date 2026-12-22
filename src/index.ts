// opencode-prompt-fixer — серверный плагин OpenCode V2 (id: u-prompt-fixer) + RPC для GUI OpenCode Desktop.
// Проверяет текст промпта (опечатки, раскладка, пробелы, пунктуация) и отдаёт находки GUI;
// при включённой опции аккуратно исправляет уверенные ошибки в hook "prompt" перед отправкой.
// Сеть не используется. Зависимости: встроенные модули Node, @opencode/plugin, nspell, dictionary-ru.
import { Plugin } from "@opencode/plugin"
import { Rpc } from "@opencode/plugin/rpc"
import * as fs from "node:fs/promises"
import * as path from "node:path"
import { analyze, applyIssues, VERSION, MAX_TEXT } from "./core.mjs"
import { loadDictionary } from "./dictionary.mjs"
import { RPC_DEFINITION, RPC_ID, RPC_VERSION } from "./rpc-contract.mjs"

const PREFIX = "[prompt-fixer]"
const PromptFixerRpc = Rpc.define(RPC_DEFINITION)

function errMsg(e) {
  return String((e && e.message) || e)
}

function clampInt(value, min, max, fallback) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.floor(n)))
}

function cleanWords(list, max = 300) {
  if (!Array.isArray(list)) return []
  const out = []
  for (const item of list) {
    if (typeof item !== "string") continue
    const w = item.trim().slice(0, 64)
    if (w) out.push(w)
    if (out.length >= max) break
  }
  return out
}

/** Пользовательские замены из RPC/options: [{ from, to }], слово-цель без пробелов, до 64 символов. */
function cleanFixes(list, max = 100) {
  if (!Array.isArray(list)) return []
  const out = []
  const seen = new Set()
  for (const item of list) {
    if (!item || typeof item !== "object") continue
    const from = String(item.from == null ? "" : item.from).trim().toLowerCase().slice(0, 64)
    const to = String(item.to == null ? "" : item.to).trim().slice(0, 64)
    if (!from || !to || /\s/.test(from) || seen.has(from)) continue
    seen.add(from)
    out.push({ from, to })
    if (out.length >= max) break
  }
  return out
}

/** Словарные модули из options.dictionaries: имя npm-пакета, путь от проекта или github:owner/repo. */
function cleanModuleSpecs(list, max = 10) {
  if (!Array.isArray(list)) return []
  const out = []
  for (const item of list) {
    if (typeof item !== "string") continue
    const s = item.trim().slice(0, 160)
    if (!s || /[\r\n\0]/.test(s) || out.includes(s)) continue
    out.push(s)
    if (out.length >= max) break
  }
  return out
}

/**
 * Файл проекта <project>/.opencode/prompt-fixer-words.txt (строки, # — комментарий):
 *   слово            — разрешённое слово;
 *   слово => замена  — своя замена (например, «виндовс => Windows»).
 */
async function readProjectFile(directory) {
  const empty = { words: [], fixes: [] }
  if (!directory || typeof directory !== "string") return empty
  try {
    const file = path.join(directory, ".opencode", "prompt-fixer-words.txt")
    const stat = await fs.stat(file).catch(() => null)
    if (!stat || !stat.isFile() || stat.size > 64 * 1024) return empty
    const text = await fs.readFile(file, "utf8")
    const words = []
    const fixes = []
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim()
      if (!line || line.startsWith("#")) continue
      if (line.includes("=>")) {
        const i = line.indexOf("=>")
        const from = line.slice(0, i).trim().toLowerCase().slice(0, 64)
        const to = line.slice(i + 2).trim().slice(0, 64)
        if (from && to && !/\s/.test(from) && fixes.length < 100 && !fixes.some((f) => f.from === from)) fixes.push({ from, to })
        continue
      }
      if (words.length < 300) words.push(line.slice(0, 64))
    }
    return { words, fixes }
  } catch {
    return empty
  }
}

export default Plugin.define({
  id: "u-prompt-fixer",
  async setup(ctx) {
    const options = (ctx && ctx.options) || {}
    const autoFixOnSend = options.autoFixOnSend !== false
    const fixAmbiguous = options.fixAmbiguous === true
    const preload = options.preload !== false
    const optionFixes = cleanFixes(options.customFixes)
    const dictionaryModules = cleanModuleSpecs(options.dictionaries)
    const projectDirectory = ctx.location && typeof ctx.location.directory === "string" ? ctx.location.directory : ""

    // История автоисправлений hook при отправке — только в памяти сервера (не пишется на диск и в лог).
    // Нужна GUI-панели, чтобы показать, что именно изменено перед отправкой, и вернуть исходный текст.
    const HISTORY_MAX = 20
    const fixHistory = []
    let historySeq = 0
    function pushFixHistory(entry) {
      fixHistory.unshift(entry)
      if (fixHistory.length > HISTORY_MAX) fixHistory.length = HISTORY_MAX
    }

    let dictPromise = null
    function getDict() {
      if (!dictPromise) {
        dictPromise = loadDictionary({ modules: dictionaryModules, projectDir: projectDirectory }).catch((e) => {
          dictPromise = null
          throw e
        })
      }
      return dictPromise
    }

    let rpcRegistration = null
    let hookRegistration = null
    let disposed = false
    let preloadTimer = null

    // ---------- RPC для GUI (OpenCode Desktop, capability server-rpc у GUI-части) ----------

    async function handleStatus() {
      let loaded = false
      let meta = null
      if (dictPromise) {
        try {
          const d = await dictPromise
          loaded = true
          meta = d.meta
        } catch {
          loaded = false
        }
      }
      return {
        ok: true,
        version: VERSION,
        rpcVersion: RPC_VERSION,
        dictionaryLoaded: loaded,
        dictionary: meta,
        autoFixOnSend,
        fixAmbiguous,
        customFixes: optionFixes.length,
        historyCount: fixHistory.length,
      }
    }

    async function handleAnalyze(input) {
      const text = input && typeof input.text === "string" ? input.text.slice(0, MAX_TEXT) : ""
      if (!text.trim()) {
        return { ok: true, version: VERSION, issues: [], counts: {}, total: 0, truncated: false, chars: text.length }
      }
      const dict = await getDict()
      const result = analyze(text, {
        spell: dict.spell,
        freq: dict.freq,
        commonEn: dict.commonEn,
        extraWords: cleanWords(input && input.extraWords),
        customFixes: cleanFixes(input && input.customFixes),
        maxIssues: clampInt(input && input.maxIssues, 1, 200, 60),
      })
      return { ok: true, version: VERSION, ...result }
    }

    function buildResolvePrompt(text, items) {
      const list = items.map((it) => ({
        id: it.id,
        original: it.original,
        candidates: it.candidates,
      }))
      const safeText = String(text).slice(0, 4000)
      return [
        "Ты — корректор русского текста. Пользователь быстро набрал сообщение, и в спорных местах возможны разные варианты исправления.",
        "Ниже текст и список спорных фрагментов. Для каждого фрагмента выбери номер варианта из candidates, который лучше всего подходит по смыслу и контексту предложения.",
        "Если ни один вариант не подходит, верни -1. Не придумывай свои варианты.",
        "Ответь ТОЛЬКО JSON-объектом вида {\"choices\":{\"i1\":0,\"i2\":-1}} без пояснений и без Markdown.",
        "",
        "ТЕКСТ:",
        safeText,
        "",
        "СПОРНЫЕ ФРАГМЕНТЫ (JSON):",
        JSON.stringify(list),
      ].join("\n")
    }

    function parseChoices(raw) {
      const s = String(raw || "")
      const start = s.indexOf("{")
      const end = s.lastIndexOf("}")
      if (start < 0 || end <= start) return null
      try {
        const obj = JSON.parse(s.slice(start, end + 1))
        const choices = obj && typeof obj.choices === "object" && obj.choices ? obj.choices : obj
        if (!choices || typeof choices !== "object") return null
        const out = {}
        for (const [k, v] of Object.entries(choices)) {
          const n = Number(v)
          if (Number.isInteger(n)) out[String(k)] = n
        }
        return out
      } catch {
        return null
      }
    }

    async function handleResolve(input) {
      const text = input && typeof input.text === "string" ? input.text.slice(0, MAX_TEXT) : ""
      const items = Array.isArray(input && input.items) ? input.items.slice(0, 12) : []
      const clean = []
      for (const it of items) {
        if (!it || typeof it !== "object") continue
        const id = String(it.id || "").slice(0, 32)
        const original = String(it.original || "").slice(0, 200)
        const candidates = Array.isArray(it.candidates)
          ? it.candidates.filter((c) => typeof c === "string" && c.length > 0).slice(0, 6).map((c) => c.slice(0, 120))
          : []
        if (!id || candidates.length < 2) continue
        clean.push({ id, original, candidates })
      }
      if (!text.trim() || !clean.length) return { ok: true, choices: {}, resolved: 0, skipped: true }
      const model = input && input.model && typeof input.model === "object" && input.model.providerID && input.model.id
        ? {
            providerID: String(input.model.providerID),
            id: String(input.model.id),
            ...(input.model.variant ? { variant: String(input.model.variant) } : {}),
          }
        : undefined
      try {
        const gen = ctx && ctx.experimental && ctx.experimental.generate
        if (!gen || typeof gen.text !== "function") {
          return { ok: false, choices: {}, error: "generate API unavailable" }
        }
        const prompt = buildResolvePrompt(text, clean)
        const call = model ? gen.text({ prompt, model }) : gen.text({ prompt })
        const timeout = new Promise((_, reject) => {
          const t = setTimeout(() => reject(new Error("resolve timeout")), 30000)
          if (typeof t.unref === "function") t.unref()
        })
        const result = await Promise.race([call, timeout])
        const raw = result && typeof result === "object" ? result.text ?? (result.data && result.data.text) ?? "" : String(result || "")
        const parsed = parseChoices(raw)
        if (!parsed) return { ok: false, choices: {}, error: "could not parse model answer" }
        const choices = {}
        for (const it of clean) {
          const v = parsed[it.id]
          if (Number.isInteger(v) && v >= -1 && v < it.candidates.length) choices[it.id] = v
        }
        return { ok: true, choices, resolved: Object.keys(choices).length }
      } catch (e) {
        console.error(PREFIX, "resolve failed:", errMsg(e))
        return { ok: false, choices: {}, error: errMsg(e) }
      }
    }

    async function handleHistory(input) {
      const limit = clampInt(input && input.limit, 1, HISTORY_MAX, 10)
      return {
        ok: true,
        entries: fixHistory.slice(0, limit),
        max: HISTORY_MAX,
      }
    }

    const rpcHandlers = {
      async status() {
        return handleStatus()
      },
      async analyze(input) {
        try {
          return await handleAnalyze(input)
        } catch (e) {
          console.error(PREFIX, "analyze failed:", errMsg(e))
          return { ok: false, error: errMsg(e), issues: [], counts: {}, total: 0 }
        }
      },
      async resolve(input) {
        return handleResolve(input)
      },
      async history(input) {
        return handleHistory(input)
      },
    }

    try {
      rpcRegistration = await ctx.rpc.register(PromptFixerRpc, rpcHandlers)
    } catch (e) {
      console.error(PREFIX, "rpc register failed:", errMsg(e))
    }

    // ---------- автоматическое исправление уверенных ошибок при отправке (hook "prompt") ----------

    if (autoFixOnSend) {
      try {
        hookRegistration = await ctx.session.hook("prompt", async (event) => {
          if (disposed) return
          const prompt = event && event.prompt ? event.prompt : null
          const text = prompt && typeof prompt.text === "string" ? prompt.text : ""
          if (!text.trim() || text.length > MAX_TEXT || !prompt) return
          if (/^\s*\//.test(text)) return // слэш-команды не трогаем
          // Не меняем длину текста, если к промпту привязаны упоминания/файлы/скиллы со смещениями.
          if (Array.isArray(prompt.agents) && prompt.agents.length) return
          if (Array.isArray(prompt.skills) && prompt.skills.length) return
          if (Array.isArray(prompt.files) && prompt.files.length) return
          try {
            const dict = await getDict()
            const dir = projectDirectory || (ctx.location && ctx.location.directory ? ctx.location.directory : "")
            const project = await readProjectFile(dir)
            const fixes = [...optionFixes, ...project.fixes].filter((f, i, arr) => arr.findIndex((x) => x.from === f.from) === i)
            const res = analyze(text, {
              spell: dict.spell,
              freq: dict.freq,
              commonEn: dict.commonEn,
              extraWords: project.words,
              customFixes: fixes,
              maxIssues: 80,
            })
            if (!res.issues.length) return
            const applied = applyIssues(text, res.issues, { includeAmbiguous: fixAmbiguous })
            if (applied.applied > 0 && applied.text !== text) {
              event.prompt.text = applied.text
              pushFixHistory({
                id: "h" + ++historySeq,
                at: Date.now(),
                source: "hook",
                applied: applied.applied,
                before: text,
                after: applied.text,
                changes: (Array.isArray(applied.items) ? applied.items : []).slice(0, 40).map((it) => ({
                  original: it.original,
                  replacement: it.value,
                  rule: it.rule,
                  kind: it.kind,
                })),
              })
              console.log(PREFIX, `auto-fixed ${applied.applied} issue(s) on send`)
            }
          } catch (e) {
            console.error(PREFIX, "prompt hook failed:", errMsg(e))
          }
        })
      } catch (e) {
        console.error(PREFIX, "prompt hook register failed:", errMsg(e))
      }
    }

    // Прогрев словаря в фоне, чтобы первая проверка не ждала загрузку (~3 с).
    if (preload) {
      preloadTimer = setTimeout(() => {
        preloadTimer = null
        if (!disposed) void getDict().catch((e) => console.error(PREFIX, "dictionary load failed:", errMsg(e)))
      }, 4000)
      if (typeof preloadTimer.unref === "function") preloadTimer.unref()
    }

    console.log(PREFIX, `v${VERSION} loaded · autoFixOnSend=${autoFixOnSend} · fixAmbiguous=${fixAmbiguous} · rpc=${RPC_ID}`)

    return async () => {
      disposed = true
      if (preloadTimer) {
        clearTimeout(preloadTimer)
        preloadTimer = null
      }
      try {
        if (hookRegistration && typeof hookRegistration.dispose === "function") await hookRegistration.dispose()
      } catch {
        /* ignore */
      }
      try {
        if (rpcRegistration && typeof rpcRegistration.dispose === "function") await rpcRegistration.dispose()
      } catch {
        /* ignore */
      }
    }
  },
})
