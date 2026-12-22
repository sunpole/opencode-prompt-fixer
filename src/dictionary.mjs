// Загрузка русского словаря, частотных списков и подключаемых словарных модулей.
// Используются только локальные файлы пакета (data/*.txt), npm-зависимости nspell + dictionary-ru
// и явно подключённые пользователем словарные модули. Сеть не используется.
import { readFile, readdir, stat } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const DATA_DIR = new URL("../data/", import.meta.url)
const MAX_MODULE_WORDS = 400000
const MAX_MODULES = 10

async function readLines(name) {
  try {
    const text = await readFile(fileURLToPath(new URL(name, DATA_DIR)), "utf8")
    return text.split(/\r?\n/)
  } catch {
    return []
  }
}

/** Частотный список «слово число» -> Map(lowercase -> count). */
export function parseFrequencyLines(lines) {
  const map = new Map()
  for (const line of lines) {
    const s = line.trim()
    if (!s) continue
    const sp = s.lastIndexOf(" ")
    const word = (sp > 0 ? s.slice(0, sp) : s).trim().toLowerCase()
    const count = sp > 0 ? Number(s.slice(sp + 1)) : 0
    if (!word || !Number.isFinite(count)) continue
    const prev = map.get(word) || 0
    if (count > prev) map.set(word, count)
  }
  return map
}

/** Список слов (по одному в строке) -> Set(lowercase). */
export function parseWordLines(lines) {
  const set = new Set()
  for (const line of lines) {
    const s = line.trim().split(/\s+/)[0].toLowerCase()
    if (s) set.add(s)
  }
  return set
}

function normalizeWord(word) {
  const w = String(word == null ? "" : word).trim().toLowerCase()
  if (!w || w.length > 64) return ""
  return w
}

async function readWordsFile(file) {
  const text = await readFile(file, "utf8")
  const out = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    for (const part of line.split(/\s+/)) {
      const w = normalizeWord(part)
      if (w) out.push(w)
      if (out.length >= MAX_MODULE_WORDS) return out
    }
  }
  return out
}

async function readWordsJson(file) {
  const text = await readFile(file, "utf8")
  const data = JSON.parse(text.replace(/^\uFEFF/, ""))
  const list = Array.isArray(data) ? data : data && Array.isArray(data.words) ? data.words : []
  const out = []
  for (const item of list) {
    const w = normalizeWord(item)
    if (w) out.push(w)
    if (out.length >= MAX_MODULE_WORDS) break
  }
  return out
}

async function readHunspellPair(dir) {
  let entries = []
  try {
    entries = await readdir(dir)
  } catch {
    return null
  }
  const aff = entries.find((f) => f.toLowerCase().endsWith(".aff"))
  if (!aff) return null
  const base = aff.slice(0, -4).toLowerCase()
  const dicMatch = entries.find((f) => f.toLowerCase() === base + ".dic") || entries.find((f) => f.toLowerCase().endsWith(".dic"))
  if (!dicMatch) return null
  const [affBuf, dicBuf] = await Promise.all([readFile(path.join(dir, aff)), readFile(path.join(dir, dicMatch))])
  return { aff: affBuf, dic: dicBuf }
}

async function loadDataFolder(dir) {
  const pair = await readHunspellPair(dir)
  if (pair) return { kind: "hunspell", hunspell: pair, words: 0 }
  for (const name of ["words.txt", "words.dic.txt", "words.json"]) {
    try {
      const file = path.join(dir, name)
      const st = await stat(file)
      if (!st.isFile() || st.size > 32 * 1024 * 1024) continue
      const words = name.endsWith(".json") ? await readWordsJson(file) : await readWordsFile(file)
      if (words.length) return { kind: "words", words }
    } catch {
      /* try next */
    }
  }
  return null
}

async function loadModuleSpec(spec, projectDir, nspell) {
  let target = null
  let kindHint = ""
  if (spec.startsWith("./") || spec.startsWith("../")) {
    target = path.resolve(projectDir || process.cwd(), spec)
    if (projectDir) {
      const root = path.resolve(projectDir)
      if (target !== root && !target.startsWith(root + path.sep)) throw new Error("path is outside the project")
    }
    kindHint = "path"
  } else if (spec.startsWith("github:")) {
    // github:owner/repo[#ref] — ищем уже склонированную папку в проекте.
    const repo = spec.slice("github:".length).split("#")[0].split("/").pop() || ""
    if (!/^[A-Za-z0-9._-]+$/.test(repo)) throw new Error("bad github spec")
    target = path.resolve(projectDir || process.cwd(), ".opencode", "prompt-fixer-dictionaries", repo)
    kindHint = "path"
  } else {
    // npm-пакет (в т.ч. установленный из GitHub: npm install github:owner/repo): ищем в проекте или рядом с плагином.
    const resolvers = []
    if (projectDir) {
      try {
        resolvers.push(createRequire(path.join(projectDir, "package.json")))
      } catch {
        /* ignore */
      }
    }
    try {
      resolvers.push(createRequire(import.meta.url))
    } catch {
      /* ignore */
    }
    for (const req of resolvers) {
      try {
        target = req.resolve(spec)
        break
      } catch {
        /* try next */
      }
    }
    if (!target) throw new Error("dictionary module not installed (npm install <package> in the project)")
    kindHint = "package"
  }

  const st = await stat(target)
  if (st.isDirectory()) {
    // Папка с данными (без исполнения кода): .aff/.dic, words.txt, words.json.
    const data = await loadDataFolder(target)
    if (data) return { ...data, source: kindHint === "package" ? "package" : "folder", target }
    // Пакет-папка: ищем точку входа.
    let entry = null
    for (const name of ["index.mjs", "index.js"]) {
      try {
        const f = path.join(target, name)
        if ((await stat(f)).isFile()) {
          entry = f
          break
        }
      } catch {
        /* ignore */
      }
    }
    if (!entry) throw new Error("no index.mjs/index.js or dictionary data files in folder")
    target = entry
  }

  // JS-модуль (npm-пакет или явный путь): поддерживаем { aff, dic }, { words }, массив слов или spell-объект.
  const mod = await import(pathToFileURL(target).href + "?pf=" + Date.now())
  const exp = mod && mod.default !== undefined ? mod.default : mod
  const aff = (exp && typeof exp === "object" && exp.aff) || (mod && mod.aff)
  const dic = (exp && typeof exp === "object" && exp.dic) || (mod && mod.dic)
  if (aff && dic) {
    const spell = nspell({ aff, dic })
    return { kind: "hunspell", hunspell: { aff, dic }, spell, words: 0, source: kindHint || "module", target }
  }
  const wordList = Array.isArray(exp)
    ? exp
    : exp && Array.isArray(exp.words)
      ? exp.words
      : Array.isArray(mod && mod.words)
        ? mod.words
        : null
  if (wordList) {
    const words = []
    for (const item of wordList) {
      const w = normalizeWord(item)
      if (w) words.push(w)
      if (words.length >= MAX_MODULE_WORDS) break
    }
    if (!words.length) throw new Error("word list module is empty")
    return { kind: "words", words, source: kindHint || "module", target }
  }
  if (exp && typeof exp.correct === "function") {
    return { kind: "spell", spell: exp, words: 0, source: kindHint || "module", target }
  }
  throw new Error("unsupported dictionary module format (expected {aff,dic}, {words}, array or spell object)")
}

async function discoverProjectDictionarySpecs(projectDir) {
  if (!projectDir) return []
  const root = path.resolve(projectDir, ".opencode", "prompt-fixer-dictionaries")
  try {
    const entries = await readdir(root, { withFileTypes: true })
    return entries
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()
      .slice(0, MAX_MODULES)
      .map((name) => "./.opencode/prompt-fixer-dictionaries/" + name)
  } catch {
    return []
  }
}

function normalizeModules(options) {
  const list = []
  const raw = options && Array.isArray(options.modules) ? options.modules : Array.isArray(options) ? options : []
  for (const item of raw) {
    if (typeof item !== "string") continue
    const s = item.trim()
    if (!s || s.length > 160 || /[\r\n\0]/.test(s)) continue
    if (!list.includes(s)) list.push(s)
    if (list.length >= MAX_MODULES) break
  }
  return list
}

function makeCompositeSpell(baseSpell, extra, wordSet) {
  return {
    correct(word) {
      const w = String(word == null ? "" : word).toLowerCase()
      try {
        if (baseSpell.correct(w)) return true
      } catch {
        /* ignore */
      }
      for (const s of extra) {
        try {
          if (s.spell && s.spell.correct(w)) return true
        } catch {
          /* ignore */
        }
      }
      return wordSet.has(w)
    },
    suggest(word) {
      const w = String(word == null ? "" : word).toLowerCase()
      const out = []
      try {
        out.push(...(baseSpell.suggest(w) || []))
      } catch {
        /* ignore */
      }
      for (const s of extra) {
        if (!s.spell || typeof s.spell.suggest !== "function") continue
        try {
          out.push(...(s.spell.suggest(w) || []))
        } catch {
          /* ignore */
        }
      }
      const seen = new Set()
      const res = []
      for (const item of out) {
        const v = String(item == null ? "" : item).toLowerCase()
        if (!v || seen.has(v)) continue
        seen.add(v)
        res.push(v)
        if (res.length >= 40) break
      }
      return res
    },
  }
}

let cached = null
let cachedKey = ""

/**
 * Ленивая загрузка базового словаря (nspell + dictionary-ru), частот и подключаемых словарных модулей.
 * options: { modules?: string[] } — npm-пакеты, пути от папки проекта или github:owner/repo (склонированные в
 * .opencode/prompt-fixer-dictionaries/<repo>); также автоматически подхватываются папки-данные из
 * <projectDir>/.opencode/prompt-fixer-dictionaries/* (только .aff/.dic, words.txt, words.json — без исполнения JS).
 */
export async function loadDictionary(options = {}, projectDir = "") {
  const opts = options && typeof options === "object" && !Array.isArray(options) ? options : { modules: options }
  const dir = String(opts.projectDir || projectDir || "")
  const explicit = normalizeModules(opts)
  const discovered = await discoverProjectDictionarySpecs(dir)
  const specs = []
  const items = []
  for (const s of explicit) {
    if (specs.includes(s)) continue
    specs.push(s)
    items.push({ spec: s, mode: "explicit" })
    if (specs.length >= MAX_MODULES) break
  }
  for (const s of discovered) {
    if (specs.includes(s)) continue
    specs.push(s)
    items.push({ spec: s, mode: "data" })
    if (specs.length >= MAX_MODULES) break
  }
  const key = JSON.stringify({ dir, explicit, discovered: items.filter((x) => x.mode === "data").map((x) => x.spec) })
  if (cached && cachedKey === key) return cached

  const [{ default: nspell }, { default: ru }, ruLines, enLines] = await Promise.all([
    import("nspell"),
    import("dictionary-ru"),
    readLines("ru-freq.txt"),
    readLines("en-common.txt"),
  ])
  const baseSpell = nspell(ru)
  const freq = parseFrequencyLines(ruLines)
  const commonEn = parseWordLines(enLines)

  const extra = []
  const wordSet = new Set()
  const seenTargets = new Set()
  const modules = [{ id: "dictionary-ru@3", kind: "hunspell", words: freq.size, loaded: true, source: "npm" }]
  const moduleErrors = []
  for (const item of items) {
    const spec = item.spec
    try {
      let mod
      if (item.mode === "data") {
        // Автоподхваченная папка проекта: только данные (.aff/.dic, words.txt, words.json), без исполнения JS.
        const target = path.resolve(dir, spec)
        const data = await loadDataFolder(target)
        if (!data) throw new Error("no .aff/.dic, words.txt or words.json directly in the folder")
        mod = { ...data, source: "project-folder", target }
      } else {
        mod = await loadModuleSpec(spec, dir, nspell)
      }
      const targetKey = String(mod.target || spec)
      if (seenTargets.has(targetKey)) continue
      seenTargets.add(targetKey)
      let words = 0
      if (mod.kind === "words") {
        for (const w of mod.words) {
          if (wordSet.size >= MAX_MODULE_WORDS) break
          wordSet.add(w)
          words++
        }
      } else if (mod.kind === "hunspell") {
        const spell = mod.spell || (() => {
          try {
            return nspell(mod.hunspell)
          } catch {
            return null
          }
        })()
        if (!spell) throw new Error("could not build Hunspell dictionary")
        extra.push({ spec, spell })
      } else if (mod.kind === "spell") {
        extra.push({ spec, spell: mod.spell })
      }
      modules.push({ id: spec, kind: mod.kind, words, loaded: true, source: mod.source || "module" })
    } catch (e) {
      moduleErrors.push({ id: spec, error: String((e && e.message) || e).slice(0, 200) })
    }
  }

  const spell = specs.length ? makeCompositeSpell(baseSpell, extra, wordSet) : baseSpell
  cached = {
    spell,
    baseSpell,
    freq,
    commonEn,
    meta: {
      ruWords: freq.size,
      enWords: commonEn.size,
      ruForms: wordSet.size,
      dictionary: "dictionary-ru@3",
      modules,
      moduleErrors,
    },
  }
  cachedKey = key
  return cached
}

/** Сброс кэша (для тестов). */
export function resetDictionaryCache() {
  cached = null
  cachedKey = ""
}
