// opencode-prompt-fixer — серверный плагин OpenCode V2 (id: u-prompt-fixer) + RPC для GUI OpenCode Desktop.
// Проверяет текст промпта (орфография, раскладка, пробелы, пунктуация), отдаёт находки GUI;
// при отправке автоисправляет ошибки, а неисправленные — не пропускает (если это не разрешено в настройках).
// Сеть не используется. Зависимости: встроенные модули Node, @opencode/plugin, nspell, dictionary-ru.
import { Plugin } from "@opencode/plugin"
import { Rpc } from "@opencode/plugin/rpc"
import * as fs from "node:fs/promises"
import * as path from "node:path"
import { analyze, fixPromptForSend, VERSION, MAX_TEXT } from "./core.mjs"
import {
  loadDictionary,
  readProjectConfig,
  writeProjectConfig,
  installDictionaryPaths,
  resetDictionaryCache,
} from "./dictionary.mjs"
import { RPC_DEFINITION, RPC_ID, RPC_VERSION } from "./rpc-contract.mjs"
import { buildModelCandidates, runModelFallback, withTimeout } from "./model-fallback.mjs"

const PREFIX = "[prompt-fixer]"
const PromptFixerRpc = Rpc.define(RPC_DEFINITION)
const SETTING_KEYS = ["autoFixOnSend", "fixAmbiguous", "allowSendWithErrors"]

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

/** Словарные модули из options.dictionaries: имя npm-пакета, путь от проекта, абсолютный путь или github:owner/repo. */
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

function cleanModel(input) {
  const m = input && input.model && typeof input.model === "object" ? input.model : null
  if (!m || !m.providerID || !m.id) return undefined
  return {
    providerID: String(m.providerID),
    id: String(m.id),
    ...(m.variant ? { variant: String(m.variant) } : {}),
  }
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

function mergeFixes(a, b) {
  const out = []
  const seen = new Set()
  for (const f of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (!f || typeof f !== "object") continue
    const from = String(f.from == null ? "" : f.from).trim().toLowerCase().slice(0, 64)
    const to = String(f.to == null ? "" : f.to).trim().slice(0, 64)
    if (!from || !to || seen.has(from)) continue
    seen.add(from)
    out.push({ from, to })
    if (out.length >= 100) break
  }
  return out
}

export default Plugin.define({
  id: "u-prompt-fixer",
  async setup(ctx) {
    const options = (ctx && ctx.options) || {}
    const preload = options.preload !== false
    const optionFixes = cleanFixes(options.customFixes)
    const dictionaryModules = cleanModuleSpecs(options.dictionaries)
    const projectDirectory = ctx.location && typeof ctx.location.directory === "string" ? ctx.location.directory : ""

    // Настройки отправки: options из opencode.jsonc, поверх них — файл проекта .opencode/prompt-fixer-config.json.
    // По умолчанию плагин только проверяет и показывает находки, но НЕ меняет и НЕ блокирует отправку:
    // autoFixOnSend=false, fixAmbiguous=false, allowSendWithErrors=true. Автоисправление и запрет отправки
    // с ошибками включаются осознанно в настройках (панель «Настройки» или opencode.jsonc / конфиг проекта).
    let projectConfig = { dictionaries: [], disabledDictionaries: [] }
    try {
      projectConfig = await readProjectConfig(projectDirectory)
    } catch {
      /* ignore */
    }
    const runtime = {
      autoFixOnSend: typeof projectConfig.autoFixOnSend === "boolean" ? projectConfig.autoFixOnSend : options.autoFixOnSend === true,
      fixAmbiguous: typeof projectConfig.fixAmbiguous === "boolean" ? projectConfig.fixAmbiguous : options.fixAmbiguous === true,
      allowSendWithErrors:
        typeof projectConfig.allowSendWithErrors === "boolean" ? projectConfig.allowSendWithErrors : options.allowSendWithErrors !== false,
    }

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
    function getDict(force = false) {
      if (force) dictPromise = null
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
        autoFixOnSend: runtime.autoFixOnSend,
        fixAmbiguous: runtime.fixAmbiguous,
        allowSendWithErrors: runtime.allowSendWithErrors,
        customFixes: optionFixes.length,
        historyCount: fixHistory.length,
        hasProject: !!projectDirectory,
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
        spellEn: dict.spellEn,
        freq: dict.freq,
        commonEn: dict.commonEn,
        enExtraWords: dict.enTech,
        zhWords: dict.zhWords,
        zhTypos: dict.zhTypos,
        extraWords: cleanWords(input && input.extraWords),
        customFixes: cleanFixes(input && input.customFixes),
        checkers: dict.checkers,
        maxIssues: clampInt(input && input.maxIssues, 1, 200, 60),
      })
      return { ok: true, version: VERSION, ...result }
    }

    /** Список chat-моделей подключённых провайдеров (для запасного выбора). Сбой не ломает ИИ-вызов. */
    async function listChatModels() {
      try {
        const api = ctx && ctx.model
        if (!api || typeof api.list !== "function") return []
        const res = await withTimeout(Promise.resolve().then(() => api.list({})), 5000, "model list timeout")
        if (res && Array.isArray(res.data)) return res.data
        return Array.isArray(res) ? res : []
      } catch (e) {
        console.error(PREFIX, "model list failed:", errMsg(e))
        return []
      }
    }

    function extractGeneratedText(result) {
      if (result && typeof result === "object") {
        return result.text ?? (result.data && result.data.text) ?? ""
      }
      return result == null ? "" : String(result)
    }

    /**
     * Один ИИ-вызов с перебором моделей: текущая модель из композера → платные OpenCode →
     * лучшая бесплатная → следующая подключённая (Command Code и др.). Текст промпта не логируется.
     */
    async function generateWithFallback(prompt, input, opts) {
      const gen = ctx && ctx.experimental && ctx.experimental.generate
      if (!gen || typeof gen.text !== "function") {
        return { ok: false, error: "generate API unavailable", vpnHint: false, attempts: [] }
      }
      const requested = cleanModel(input)
      const models = await listChatModels()
      const candidates = buildModelCandidates({ requestedModel: requested, models })
      return runModelFallback({
        candidates,
        timeoutMessage: opts && opts.timeoutMessage ? opts.timeoutMessage : "ai timeout",
        maxAttempts: opts && opts.maxAttempts,
        maxPerProvider: opts && opts.maxPerProvider,
        timeoutMs: opts && opts.timeoutMs,
        fallbackTimeoutMs: opts && opts.fallbackTimeoutMs,
        totalMs: opts && opts.totalMs,
        call: async (candidate) => {
          const args: { prompt: string; model?: any } = { prompt }
          if (candidate && candidate.model) args.model = candidate.model
          const result = await gen.text(args)
          return extractGeneratedText(result)
        },
      })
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
      try {
        const prompt = buildResolvePrompt(text, clean)
        const res = await generateWithFallback(prompt, input, {
          timeoutMs: 30000,
          fallbackTimeoutMs: 15000,
          totalMs: 60000,
          maxAttempts: 8,
          maxPerProvider: 2,
          timeoutMessage: "resolve timeout",
        })
        if (!res.ok) {
          const err = res.error || "all models failed"
          console.error(PREFIX, "resolve failed:", err)
          return {
            ok: false,
            choices: {},
            error: err,
            ...(res.vpnHint ? { vpnHint: true } : {}),
            attempted: Array.isArray(res.attempts) ? res.attempts.length : 0,
          }
        }
        const parsed = parseChoices(res.text)
        if (!parsed) return { ok: false, choices: {}, error: "could not parse model answer", usedModel: res.usedModel }
        const choices = {}
        for (const it of clean) {
          const v = parsed[it.id]
          if (Number.isInteger(v) && v >= -1 && v < it.candidates.length) choices[it.id] = v
        }
        return {
          ok: true,
          choices,
          resolved: Object.keys(choices).length,
          usedModel: res.usedModel,
          fallback: !!res.fallback,
        }
      } catch (e) {
        console.error(PREFIX, "resolve failed:", errMsg(e))
        return { ok: false, choices: {}, error: errMsg(e) }
      }
    }

    function buildAiPrompt(text, request) {
      const safeText = String(text).slice(0, MAX_TEXT)
      const safeReq = String(request).slice(0, 4000)
      return [
        "Ты — умный помощник по тексту промпта для ИИ-ассистента (OpenCode).",
        "Ниже текущий текст, который пользователь набрал в поле ввода (промпт), и запрос пользователя к тебе.",
        "Если пользователь просит исправить, переписать, улучшить, сократить, дополнить или перевести промпт — верни ТОЛЬКО готовый текст промпта, без пояснений, без Markdown-обёртки и без кавычек.",
        "Если пользователь задаёт вопрос о промпте — коротко и по делу ответь на вопрос.",
        "Сохраняй смысл, факты, имена, команды, код и технические термины, если пользователь не попросил иначе.",
        "",
        "ТЕКУЩИЙ ПРОМПТ:",
        "<<<",
        safeText,
        ">>>",
        "",
        "ЗАПРОС ПОЛЬЗОВАТЕЛЯ:",
        safeReq,
      ].join("\n")
    }

    /** ИИ-помощник: запрос пользователя + текущий текст промпта -> ответ/переписанный промпт (модель из композера, с запасными). */
    async function handleAi(input) {
      const text = input && typeof input.text === "string" ? input.text.slice(0, MAX_TEXT) : ""
      const request = input && typeof input.request === "string" ? input.request.trim().slice(0, 4000) : ""
      if (!request) return { ok: false, error: "empty request" }
      if (!text.trim()) return { ok: false, error: "prompt text is empty" }
      try {
        const prompt = buildAiPrompt(text, request)
        const res = await generateWithFallback(prompt, input, {
          timeoutMs: 45000,
          fallbackTimeoutMs: 20000,
          totalMs: 90000,
          maxAttempts: 12,
          maxPerProvider: 3,
          timeoutMessage: "ai timeout",
        })
        if (!res.ok) {
          const err = res.error || "all models failed"
          const tried = Array.isArray(res.attempts) ? res.attempts.length : 0
          console.error(PREFIX, `ai failed after ${tried} attempt(s):`, err)
          return {
            ok: false,
            error: err,
            ...(res.vpnHint ? { vpnHint: true } : {}),
            attempted: tried,
          }
        }
        const out = String(res.text || "").trim().slice(0, 40000)
        if (!out) return { ok: false, error: "empty model answer" }
        if (res.fallback) console.log(PREFIX, `ai fallback: answered by ${res.usedModel} after ${res.attempts.length} attempt(s)`)
        return {
          ok: true,
          text: out,
          usedModel: res.usedModel,
          fallback: !!res.fallback,
          attempted: Array.isArray(res.attempts) ? res.attempts.length : 0,
        }
      } catch (e) {
        console.error(PREFIX, "ai failed:", errMsg(e))
        return { ok: false, error: errMsg(e) }
      }
    }

    async function handleSettings(input) {
      const patch: Record<string, boolean> = {}
      let changed = false
      for (const key of SETTING_KEYS) {
        if (input && typeof input[key] === "boolean" && runtime[key] !== input[key]) {
          runtime[key] = input[key]
          patch[key] = input[key]
          changed = true
        }
      }
      let persisted = false
      if (changed && projectDirectory) {
        try {
          await writeProjectConfig(projectDirectory, patch)
          persisted = true
        } catch (e) {
          return { ok: false, error: errMsg(e), ...runtime }
        }
      }
      return { ok: true, ...runtime, persisted }
    }

    async function handleDictionaries(input) {
      const action = input && typeof input.action === "string" ? input.action : ""
      try {
        if (action === "list") {
          const d = await getDict()
          return { ok: true, dictionary: d.meta, config: await readProjectConfig(projectDirectory) }
        }
        if (action === "reload") {
          resetDictionaryCache()
          const d = await getDict(true)
          return { ok: true, dictionary: d.meta, config: await readProjectConfig(projectDirectory) }
        }
        if (!projectDirectory) return { ok: false, error: "project directory is not available" }
        if (action === "addPaths") {
          const paths = Array.isArray(input.paths) ? input.paths.filter((p) => typeof p === "string").slice(0, 32) : []
          if (!paths.length) return { ok: false, error: "no paths given" }
          const added = await installDictionaryPaths(projectDirectory, paths, {
            name: typeof input.name === "string" ? input.name.slice(0, 64) : undefined,
          })
          resetDictionaryCache()
          const d = await getDict(true)
          return { ok: true, added, dictionary: d.meta, config: await readProjectConfig(projectDirectory) }
        }
        if (action === "addSpec") {
          const spec = String(input.spec == null ? "" : input.spec).trim()
          if (!spec || spec.length > 160 || /[\r\n\0]/.test(spec)) return { ok: false, error: "bad module name" }
          const cur = await readProjectConfig(projectDirectory)
          const specs = cur.dictionaries.slice()
          if (!specs.includes(spec)) {
            if (specs.length >= 10) return { ok: false, error: "too many dictionaries (max 10)" }
            specs.push(spec)
            await writeProjectConfig(projectDirectory, { dictionaries: specs })
          }
          resetDictionaryCache()
          const d = await getDict(true)
          return { ok: true, dictionary: d.meta, config: await readProjectConfig(projectDirectory) }
        }
        if (action === "disable" || action === "enable" || action === "removeSpec") {
          const id = String(input.id == null ? "" : input.id).trim()
          if (!id || id.length > 256 || /[\r\n\0]/.test(id)) return { ok: false, error: "bad dictionary id" }
          const cur = await readProjectConfig(projectDirectory)
          if (action === "disable") {
            const disabled = cur.disabledDictionaries.slice()
            if (!disabled.includes(id)) disabled.push(id)
            await writeProjectConfig(projectDirectory, { disabledDictionaries: disabled })
          } else if (action === "enable") {
            await writeProjectConfig(projectDirectory, { disabledDictionaries: cur.disabledDictionaries.filter((x) => x !== id) })
          } else {
            await writeProjectConfig(projectDirectory, {
              dictionaries: cur.dictionaries.filter((x) => x !== id),
              disabledDictionaries: cur.disabledDictionaries.filter((x) => x !== id),
            })
          }
          resetDictionaryCache()
          const d = await getDict(true)
          return { ok: true, dictionary: d.meta, config: await readProjectConfig(projectDirectory) }
        }
        return { ok: false, error: "unknown action" }
      } catch (e) {
        console.error(PREFIX, "dictionaries action failed:", errMsg(e))
        return { ok: false, error: errMsg(e) }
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
      async settings(input) {
        return handleSettings(input)
      },
      async dictionaries(input) {
        return handleDictionaries(input)
      },
      async ai(input) {
        return handleAi(input)
      },
    }

    try {
      rpcRegistration = await ctx.rpc.register(PromptFixerRpc, rpcHandlers)
    } catch (e) {
      console.error(PREFIX, "rpc register failed:", errMsg(e))
    }

    // ---------- автоисправление при отправке и запрет отправки с неисправленными ошибками (hook "prompt") ----------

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
        if (!runtime.autoFixOnSend && runtime.allowSendWithErrors) return
        let plan = null
        try {
          const dict = await getDict()
          const dir = projectDirectory || (ctx.location && ctx.location.directory ? ctx.location.directory : "")
          const project = await readProjectFile(dir)
          const fixes = mergeFixes(optionFixes, project.fixes)
          const analyzeOpts = {
            spell: dict.spell,
            spellEn: dict.spellEn,
            freq: dict.freq,
            commonEn: dict.commonEn,
            enExtraWords: dict.enTech,
            zhWords: dict.zhWords,
            zhTypos: dict.zhTypos,
            extraWords: project.words,
            customFixes: fixes,
            checkers: dict.checkers,
          }
          plan = fixPromptForSend(text, (cur, extra) => analyze(cur, { ...analyzeOpts, maxIssues: (extra && extra.maxIssues) || 80 }), {
            autoFix: runtime.autoFixOnSend,
            includeAmbiguous: runtime.fixAmbiguous,
            maxIssues: 80,
          })
          if (plan.applied > 0 && plan.text !== text) {
            event.prompt.text = plan.text
            pushFixHistory({
              id: "h" + ++historySeq,
              at: Date.now(),
              source: "hook",
              applied: plan.applied,
              before: text,
              after: plan.text,
              changes: (Array.isArray(plan.changes) ? plan.changes : []).slice(0, 40).map((it) => ({
                original: it.original,
                replacement: it.value,
                rule: it.rule,
                kind: it.kind,
              })),
            })
            console.log(PREFIX, `auto-fixed ${plan.applied} issue(s) on send`)
          }
        } catch (e) {
          console.error(PREFIX, "prompt hook failed:", errMsg(e))
          return
        }
        if (plan && plan.remaining > 0 && !runtime.allowSendWithErrors) {
          // Осознанно бросаем ошибку: OpenCode не допускает промпт к модели (fail closed), пока ошибки не исправлены.
          console.warn(PREFIX, `send blocked: ${plan.remaining} issue(s) remain`)
          throw new Error(
            `Prompt Fixer: ${plan.remaining} issue(s) remain after auto-fix. Fix them in the composer or enable "Allow sending with errors" in Prompt Fixer settings.`,
          )
        }
      })
    } catch (e) {
      console.error(PREFIX, "prompt hook register failed:", errMsg(e))
    }

    // Прогрев словаря в фоне, чтобы первая проверка не ждала загрузку (~4 с).
    if (preload) {
      preloadTimer = setTimeout(() => {
        preloadTimer = null
        if (!disposed) void getDict().catch((e) => console.error(PREFIX, "dictionary load failed:", errMsg(e)))
      }, 4000)
      if (typeof preloadTimer.unref === "function") preloadTimer.unref()
    }

    console.log(
      PREFIX,
      `v${VERSION} loaded · autoFixOnSend=${runtime.autoFixOnSend} · fixAmbiguous=${runtime.fixAmbiguous} · allowSendWithErrors=${runtime.allowSendWithErrors} · rpc=${RPC_ID}`,
    )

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
