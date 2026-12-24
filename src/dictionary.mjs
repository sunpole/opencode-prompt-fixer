// Загрузка русского словаря, частотных списков и подключаемых словарных модулей/проверок.
// Базовый словарь — встроенный современный Hunspell-словарь (data/ru-dict, MPL-2.0 / CC-BY-SA-3.0),
// резерв — npm-пакет dictionary-ru. Используются только локальные файлы пакета, nspell и явно подключённые
// пользователем модули. Сеть и процессы не используются.
import { readFile, readdir, stat, mkdir, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { DEFAULT_WORDS } from "./core.mjs"

const DATA_DIR = new URL("../data/", import.meta.url)
const MAX_MODULE_WORDS = 400000
const MAX_MODULES = 10
const MAX_DICT_FILE_BYTES = 32 * 1024 * 1024
const MAX_CONFIG_BYTES = 64 * 1024
const TECH_FREQ = 2500
const DICT_ROOT_REL = path.join(".opencode", "prompt-fixer-dictionaries")
const CHECKER_ROOT_REL = path.join(".opencode", "prompt-fixer-checkers")
const CONFIG_REL = path.join(".opencode", "prompt-fixer-config.json")
const BASE_DICTIONARY_ID = "dictionary-ru@3"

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

/** Китайский частотный словарь «слово частота» -> Map(слово -> частота). Строки с # пропускаются. */
export function parseChineseWords(lines) {
  const map = new Map()
  for (const raw of lines) {
    const line = String(raw || "").trim()
    if (!line || line.startsWith("#")) continue
    const sp = line.lastIndexOf(" ")
    const word = (sp > 0 ? line.slice(0, sp) : line).trim()
    const count = Number(sp > 0 ? line.slice(sp + 1) : 0)
    if (!word || word.length > 24 || !/[\u3400-\u9fff]/.test(word)) continue
    if (!Number.isFinite(count) || count <= 0) continue
    const prev = map.get(word) || 0
    if (count > prev) map.set(word, count)
    if (map.size >= 500000) break
  }
  return map
}

/** Словарь частых китайских опечаток «неверно => верно» -> Map. */
export function parseChineseTypos(lines) {
  const map = new Map()
  for (const raw of lines) {
    const line = String(raw || "").trim()
    if (!line || line.startsWith("#")) continue
    const idx = line.indexOf("=>")
    if (idx <= 0) continue
    const wrong = line.slice(0, idx).trim()
    const right = line.slice(idx + 2).trim()
    if (!wrong || !right || wrong.length > 24 || right.length > 24 || wrong === right) continue
    if (!/[\u3400-\u9fff]/.test(wrong) || !/[\u3400-\u9fff]/.test(right)) continue
    if (!map.has(wrong)) map.set(wrong, right)
  }
  return map
}

function normalizeWord(word) {
  const w = String(word == null ? "" : word).trim().toLowerCase()
  if (!w || w.length > 64) return ""
  return w
}

/** Декодирует текстовый файл: UTF-8 (с BOM или без), при ошибке — Windows-1251. */
function decodeTextBuffer(buf) {
  const bytes = Buffer.isBuffer(buf) ? buf : Buffer.from(buf)
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return bytes.subarray(3).toString("utf8")
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    try {
      return new TextDecoder("windows-1251").decode(bytes)
    } catch {
      return bytes.toString("utf8")
    }
  }
}

function detectAffEncoding(affBuf) {
  const head = Buffer.isBuffer(affBuf) || affBuf instanceof Uint8Array
    ? Buffer.from(affBuf.buffer, affBuf.byteOffset, Math.min(affBuf.byteLength, 4096)).toString("latin1")
    : String(affBuf).slice(0, 4096)
  const m = /^SET[ \t]+([^\s\r\n]+)/mi.exec(head)
  const raw = m ? m[1].toLowerCase() : "utf-8"
  if (raw === "utf-8" || raw === "utf8") return "utf-8"
  if (raw === "koi8-r" || raw === "koi8r") return "koi8-r"
  if (raw === "koi8-u" || raw === "koi8u") return "koi8-u"
  if (raw === "windows-1251" || raw === "cp1251" || raw === "microsoft-cp1251") return "windows-1251"
  return raw
}

function decodeWith(label, buf) {
  try {
    return new TextDecoder(label).decode(buf)
  } catch {
    return Buffer.from(buf).toString("utf8")
  }
}

/** Приводит пару Hunspell (.aff/.dic) к UTF-8 и `SET UTF-8` (KOI8-R / Windows-1251 тоже понимаем). */
function normalizeHunspellPair(affIn, dicIn) {
  const affIsBytes = typeof affIn !== "string"
  const dicIsBytes = typeof dicIn !== "string"
  let affText
  let dicText
  if (affIsBytes && dicIsBytes) {
    const enc = detectAffEncoding(affIn)
    affText = decodeWith(enc, affIn)
    dicText = decodeWith(enc, dicIn)
  } else {
    affText = typeof affIn === "string" ? affIn : decodeWith("utf-8", affIn)
    dicText = typeof dicIn === "string" ? dicIn : decodeWith("utf-8", dicIn)
  }
  affText = String(affText).replace(/^\uFEFF/, "").replace(/^SET[ \t]+\S+[ \t]*\r?$/m, "SET UTF-8")
  if (!/^SET UTF-8\s*$/m.test(affText)) affText = "SET UTF-8\n" + affText
  dicText = String(dicText).replace(/^\uFEFF/, "")
  return { aff: Buffer.from(affText, "utf8"), dic: Buffer.from(dicText, "utf8") }
}

function parseDicCount(dic) {
  const bytes = Buffer.isBuffer(dic) || dic instanceof Uint8Array ? dic.subarray(0, 64) : Buffer.from(String(dic).slice(0, 64), "utf8")
  const first = bytes.toString("utf8").split(/\r?\n/)[0].trim()
  const n = Number(first)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

async function readWordsFile(file) {
  const buf = await readFile(file)
  const text = decodeTextBuffer(buf)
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

function parseWordsJsonText(text) {
  const data = JSON.parse(String(text).replace(/^\uFEFF/, ""))
  const list = Array.isArray(data) ? data : data && Array.isArray(data.words) ? data.words : []
  const out = []
  for (const item of list) {
    const w = normalizeWord(item)
    if (w) out.push(w)
    if (out.length >= MAX_MODULE_WORDS) break
  }
  return out
}

async function readWordsJson(file) {
  return parseWordsJsonText(decodeTextBuffer(await readFile(file)))
}

async function readHunspellPairFiles(affFile, dicFile) {
  const [affBuf, dicBuf] = await Promise.all([readFile(affFile), readFile(dicFile)])
  if (affBuf.length > MAX_DICT_FILE_BYTES || dicBuf.length > MAX_DICT_FILE_BYTES) throw new Error("dictionary file is too large")
  return normalizeHunspellPair(affBuf, dicBuf)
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
  const pair = await readHunspellPairFiles(path.join(dir, aff), path.join(dir, dicMatch))
  return pair
}

async function loadDataFolder(dir) {
  const pair = await readHunspellPair(dir)
  if (pair) return { kind: "hunspell", hunspell: pair, words: parseDicCount(pair.dic) }
  for (const name of ["words.txt", "words.dic.txt", "words.json"]) {
    try {
      const file = path.join(dir, name)
      const st = await stat(file)
      if (!st.isFile() || st.size > MAX_DICT_FILE_BYTES) continue
      const words = name.endsWith(".json") ? await readWordsJson(file) : await readWordsFile(file)
      if (words.length) return { kind: "words", words }
    } catch {
      /* try next */
    }
  }
  return null
}

function specValidationError(spec) {
  const s = String(spec == null ? "" : spec).trim()
  if (!s) return "empty module name"
  if (s.length > 160 || /[\r\n\0]/.test(s)) return "bad module name"
  return ""
}

/** Путь к модулю/пакету: npm-пакет, ./ или ../ от проекта, абсолютный путь или github:owner/repo. */
async function resolveModuleTarget(spec, projectDir) {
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
    target = path.resolve(projectDir || process.cwd(), DICT_ROOT_REL, repo)
    kindHint = "path"
  } else if (spec === "ru-extended" || spec === "builtin:ru-extended" || spec === "opencode-prompt-fixer:ru-extended") {
    // Встроенный дополнительный Hunspell-словарь на 575 484 слова (data/ru-dict) — НЕ подключается по умолчанию,
    // потому что содержит много редких слов/имён, которые Windows-проверка считает ошибками.
    target = fileURLToPath(new URL("../data/ru-dict/", import.meta.url))
    kindHint = "bundled-optional"
  } else if (path.isAbsolute(spec)) {
    const root = projectDir ? path.resolve(projectDir) : ""
    const inside = root && (path.resolve(spec) === root || path.resolve(spec).startsWith(root + path.sep))
    kindHint = inside ? "path" : "absolute"
    target = path.resolve(spec)
  } else {
    const npmName = spec.startsWith("npm:") ? spec.slice(4) : spec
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
        target = req.resolve(npmName)
        break
      } catch {
        /* try next */
      }
    }
    if (!target) throw new Error("dictionary module not installed (npm install <package> in the project)")
    kindHint = "package"
  }
  return { target, kindHint }
}

async function loadModuleSpec(spec, projectDir, nspell) {
  const { target: initialTarget, kindHint } = await resolveModuleTarget(spec, projectDir)
  let target = initialTarget
  const st = await stat(target)
  if (st.isDirectory()) {
    // Папка с данными (без исполнения кода): .aff/.dic, words.txt, words.json.
    const data = await loadDataFolder(target)
    if (data) {
      const source = kindHint === "package" ? "package" : kindHint === "bundled-optional" ? "bundled-optional" : "path"
      return { ...data, source, target }
    }
    // Пакет-папка: ищем точку входа.
    let entry = null
    for (const name of ["index.mjs", "index.js", "index.cjs"]) {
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

  // JS-модуль (npm-пакет или явный путь): поддерживаем { aff, dic }, { words }, массив слов,
  // spell-объект { correct, suggest } и проверщик { check(text) -> issue[] }.
  const mod = await import(pathToFileURL(target).href + "?pf=" + Date.now())
  const ns = mod || {}
  const exp = ns.default !== undefined ? ns.default : ns
  const checkFn =
    (exp && typeof exp.check === "function" && exp.check.bind(exp)) ||
    (typeof ns.check === "function" ? ns.check.bind(ns) : null)
  const aff = (exp && typeof exp === "object" && exp.aff) || ns.aff
  const dic = (exp && typeof exp === "object" && exp.dic) || ns.dic
  if (aff && dic) {
    const pair = normalizeHunspellPair(aff, dic)
    const spell = nspell(pair)
    return { kind: "hunspell", hunspell: pair, spell, words: parseDicCount(pair.dic), check: checkFn, source: kindHint || "module", target }
  }
  const wordList = Array.isArray(exp)
    ? exp
    : exp && Array.isArray(exp.words)
      ? exp.words
      : Array.isArray(ns.words)
        ? ns.words
        : null
  if (wordList) {
    const words = []
    for (const item of wordList) {
      const w = normalizeWord(item)
      if (w) words.push(w)
      if (words.length >= MAX_MODULE_WORDS) break
    }
    if (!words.length) throw new Error("word list module is empty")
    return { kind: "words", words, check: checkFn, source: kindHint || "module", target }
  }
  if (exp && typeof exp.correct === "function") {
    const check = checkFn || (typeof exp.check === "function" ? exp.check.bind(exp) : null)
    return { kind: "spell", spell: exp, check, source: kindHint || "module", target }
  }
  if (checkFn) {
    return { kind: "checker", check: checkFn, words: 0, source: kindHint || "module", target }
  }
  throw new Error("unsupported module format (expected {aff,dic}, {words}, array, {correct} or {check})")
}

async function discoverProjectDictionarySpecs(projectDir) {
  if (!projectDir) return []
  const root = path.resolve(projectDir, DICT_ROOT_REL)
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

function normalizeSpecList(list, max) {
  const out = []
  if (!Array.isArray(list)) return out
  for (const item of list) {
    if (typeof item !== "string") continue
    const s = item.trim()
    if (!s || s.length > 160 || /[\r\n\0]/.test(s)) continue
    if (!out.includes(s)) out.push(s)
    if (out.length >= max) break
  }
  return out
}

/** Читает <project>/.opencode/prompt-fixer-config.json (настройки отправки и подключённые модули). */
export async function readProjectConfig(projectDir) {
  const empty = { dictionaries: [], disabledDictionaries: [] }
  if (!projectDir || typeof projectDir !== "string") return empty
  try {
    const file = path.join(path.resolve(projectDir), CONFIG_REL)
    const st = await stat(file)
    if (!st.isFile() || st.size > MAX_CONFIG_BYTES) return empty
    const raw = JSON.parse((await readFile(file, "utf8")).replace(/^\uFEFF/, ""))
    if (!raw || typeof raw !== "object") return empty
    const out = {
      dictionaries: normalizeSpecList(raw.dictionaries, MAX_MODULES),
      disabledDictionaries: normalizeSpecList(raw.disabledDictionaries, 64),
    }
    if (typeof raw.autoFixOnSend === "boolean") out.autoFixOnSend = raw.autoFixOnSend
    if (typeof raw.fixAmbiguous === "boolean") out.fixAmbiguous = raw.fixAmbiguous
    if (typeof raw.allowSendWithErrors === "boolean") out.allowSendWithErrors = raw.allowSendWithErrors
    return out
  } catch {
    return empty
  }
}

/** Обновляет <project>/.opencode/prompt-fixer-config.json только известными ключами (без текста промптов). */
export async function writeProjectConfig(projectDir, patch = {}) {
  if (!projectDir || typeof projectDir !== "string") throw new Error("project directory is not available")
  const dir = path.resolve(projectDir)
  const cur = await readProjectConfig(dir)
  const next = {
    dictionaries: cur.dictionaries.slice(),
    disabledDictionaries: cur.disabledDictionaries.slice(),
  }
  if (typeof cur.autoFixOnSend === "boolean") next.autoFixOnSend = cur.autoFixOnSend
  if (typeof cur.fixAmbiguous === "boolean") next.fixAmbiguous = cur.fixAmbiguous
  if (typeof cur.allowSendWithErrors === "boolean") next.allowSendWithErrors = cur.allowSendWithErrors
  if (Array.isArray(patch.dictionaries)) next.dictionaries = normalizeSpecList(patch.dictionaries, MAX_MODULES)
  if (Array.isArray(patch.disabledDictionaries)) next.disabledDictionaries = normalizeSpecList(patch.disabledDictionaries, 64)
  for (const key of ["autoFixOnSend", "fixAmbiguous", "allowSendWithErrors"]) {
    if (typeof patch[key] === "boolean") next[key] = patch[key]
  }
  const file = path.join(dir, CONFIG_REL)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify(next, null, 2) + "\n", "utf8")
  return next
}

function makeCompositeSpell(baseSpell, extra, wordSet) {
  return {
    correct(word) {
      const w = String(word == null ? "" : word).toLowerCase()
      if (!w) return false
      if (wordSet.has(w)) return true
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
      return false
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

async function loadBaseRussian(nspell) {
  try {
    // Строгая база как в Windows: стандартный словарь dictionary-ru (146 тыс. статей), к нему добавляются
    // курируемая современная лексика (DEFAULT_WORDS) и частотные слова. Расширенный 575-тысячный словарь
    // подключается только явно как модуль "ru-extended".
    const { default: ru } = await import("dictionary-ru")
    const pair = normalizeHunspellPair(ru.aff, ru.dic)
    const spell = nspell(pair)
    return { spell, aff: pair.aff, dic: pair.dic, entries: parseDicCount(pair.dic), id: BASE_DICTIONARY_ID, license: "BSD-3-Clause", source: "npm" }
  } catch {
    const dir = fileURLToPath(new URL("../data/ru-dict/", import.meta.url))
    const [affBuf, dicBuf] = await Promise.all([readFile(path.join(dir, "ru_RU.aff")), readFile(path.join(dir, "ru_RU.dic"))])
    const pair = normalizeHunspellPair(affBuf, dicBuf)
    const spell = nspell(pair)
    return { spell, aff: pair.aff, dic: pair.dic, entries: parseDicCount(pair.dic), id: "ru-spelling-dictionary@1.0.9", license: "MPL-2.0 / CC-BY-SA-3.0", source: "bundled-fallback" }
  }
}

// ------------------------------------------------------------------ установка пользовательских словарей (GUI)

function sanitizeSlug(hint) {
  return String(hint == null ? "" : hint)
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
}

async function nextSlug(root, hint, fallback) {
  let base = sanitizeSlug(hint)
  if (base.length < 2) base = fallback || "dict-" + Date.now().toString(36)
  let slug = base
  let n = 2
  while (n < 1000) {
    try {
      await stat(path.join(root, slug))
      slug = base + "-" + n++
    } catch {
      return slug
    }
  }
  throw new Error("could not pick a folder name for the dictionary")
}

/**
 * Копирует выбранные пользователем файлы/папки в проект как данные словаря
 * (<project>/.opencode/prompt-fixer-dictionaries/<slug>/) или регистрирует
 * JS-проверщик (<project>/.opencode/prompt-fixer-checkers/<slug>.mjs) в конфиге проекта.
 * Поддерживаются: папка с .aff/.dic или words.txt/words.json, файлы .aff+.dic, .txt, .json, .mjs/.js/.cjs.
 */
export async function installDictionaryPaths(projectDir, paths, options = {}) {
  if (!projectDir || typeof projectDir !== "string") throw new Error("project directory is not available")
  const dir = path.resolve(projectDir)
  const list = []
  for (const p of Array.isArray(paths) ? paths : []) {
    if (typeof p !== "string") continue
    const s = p.trim()
    if (!s || s.length > 2048 || /[\r\n\0]/.test(s)) continue
    if (!list.includes(s)) list.push(s)
    if (list.length >= 32) break
  }
  if (!list.length) throw new Error("no paths given")

  const dirPaths = []
  const affPaths = []
  const dicPaths = []
  const wordFiles = []
  const moduleFiles = []
  for (const p of list) {
    const abs = path.resolve(p)
    let st
    try {
      st = await stat(abs)
    } catch {
      throw new Error("path not found: " + path.basename(abs))
    }
    if (st.isDirectory()) {
      dirPaths.push(abs)
      continue
    }
    if (!st.isFile()) throw new Error("unsupported path: " + path.basename(abs))
    if (st.size > MAX_DICT_FILE_BYTES) throw new Error("file is too large: " + path.basename(abs))
    const ext = path.extname(abs).toLowerCase()
    if (ext === ".aff") affPaths.push(abs)
    else if (ext === ".dic") dicPaths.push(abs)
    else if (ext === ".txt" || ext === ".json") wordFiles.push({ file: abs, ext, hint: path.basename(abs, ext) })
    else if (ext === ".mjs" || ext === ".js" || ext === ".cjs") moduleFiles.push(abs)
    else throw new Error("unsupported file type: " + path.basename(abs) + " (use .txt, .json, .aff/.dic or .mjs/.js)")
  }

  const results = []
  const dictRoot = path.resolve(dir, DICT_ROOT_REL)
  const inProject = (p) => p === dir || p.startsWith(dir + path.sep)

  for (const folder of dirPaths) {
    const data = await loadDataFolder(folder)
    if (!data) throw new Error("no dictionary data files in folder: " + path.basename(folder))
    if (folder === dictRoot || folder.startsWith(dictRoot + path.sep)) throw new Error("folder is already inside the dictionary folder")
    const slug = await nextSlug(dictRoot, path.basename(folder), "dict")
    const target = path.join(dictRoot, slug)
    if (!inProject(target)) throw new Error("bad target path")
    await mkdir(target, { recursive: true })
    if (data.kind === "hunspell") {
      await writeFile(path.join(target, "index.aff"), data.hunspell.aff)
      await writeFile(path.join(target, "index.dic"), data.hunspell.dic)
      results.push({ id: "./.opencode/prompt-fixer-dictionaries/" + slug, kind: "hunspell", words: data.words || parseDicCount(data.hunspell.dic), slug })
    } else {
      await writeFile(path.join(target, "words.txt"), data.words.join("\n") + "\n", "utf8")
      results.push({ id: "./.opencode/prompt-fixer-dictionaries/" + slug, kind: "words", words: data.words.length, slug })
    }
  }

  if (affPaths.length || dicPaths.length) {
    if (!affPaths.length || !dicPaths.length) throw new Error("Hunspell dictionary needs both .aff and .dic files")
    const usedDic = new Set()
    for (const aff of affPaths) {
      const stem = aff.slice(0, -4).toLowerCase()
      let dic = dicPaths.find((d) => d.toLowerCase() === stem + ".dic" && !usedDic.has(d))
      if (!dic) dic = dicPaths.find((d) => path.dirname(d).toLowerCase() === path.dirname(aff).toLowerCase() && !usedDic.has(d))
      if (!dic) dic = dicPaths.find((d) => !usedDic.has(d))
      if (!dic) throw new Error("missing .dic pair for " + path.basename(aff))
      usedDic.add(dic)
      const pair = await readHunspellPairFiles(aff, dic)
      const slug = await nextSlug(dictRoot, path.basename(aff, path.extname(aff)), "dict")
      const target = path.join(dictRoot, slug)
      if (!inProject(target)) throw new Error("bad target path")
      await mkdir(target, { recursive: true })
      await writeFile(path.join(target, "index.aff"), pair.aff)
      await writeFile(path.join(target, "index.dic"), pair.dic)
      results.push({ id: "./.opencode/prompt-fixer-dictionaries/" + slug, kind: "hunspell", words: parseDicCount(pair.dic), slug })
    }
  }

  if (wordFiles.length) {
    const all = []
    for (const w of wordFiles) {
      const buf = await readFile(w.file)
      const words = w.ext === ".json" ? parseWordsJsonText(decodeTextBuffer(buf)) : parseWordsFileText(decodeTextBuffer(buf))
      all.push(...words)
      if (all.length >= MAX_MODULE_WORDS) break
    }
    const words = []
    const seen = new Set()
    for (const raw of all) {
      const w = normalizeWord(raw)
      if (w && !seen.has(w)) {
        seen.add(w)
        words.push(w)
      }
      if (words.length >= MAX_MODULE_WORDS) break
    }
    if (!words.length) throw new Error("selected file(s) contain no words")
    const slug = await nextSlug(dictRoot, options.name || wordFiles[0].hint, "words")
    const target = path.join(dictRoot, slug)
    if (!inProject(target)) throw new Error("bad target path")
    await mkdir(target, { recursive: true })
    await writeFile(path.join(target, "words.txt"), words.join("\n") + "\n", "utf8")
    results.push({ id: "./.opencode/prompt-fixer-dictionaries/" + slug, kind: "words", words: words.length, slug })
  }

  if (moduleFiles.length) {
    const checkerRoot = path.resolve(dir, CHECKER_ROOT_REL)
    for (const file of moduleFiles) {
      const st = await stat(file)
      if (st.size > 1024 * 1024) throw new Error("module is too large: " + path.basename(file))
      const slug = await nextSlug(checkerRoot, path.basename(file, path.extname(file)), "module")
      const target = path.join(checkerRoot, slug + ".mjs")
      if (!inProject(target)) throw new Error("bad target path")
      await mkdir(checkerRoot, { recursive: true })
      await writeFile(target, await readFile(file))
      const spec = "./.opencode/prompt-fixer-checkers/" + slug + ".mjs"
      const cfg = await readProjectConfig(dir)
      const specs = cfg.dictionaries.slice()
      if (!specs.includes(spec)) specs.push(spec)
      await writeProjectConfig(dir, { dictionaries: specs })
      results.push({ id: spec, kind: "module", words: 0, slug })
    }
  }
  return results
}

function parseWordsFileText(text) {
  const out = []
  for (const raw of String(text).split(/\r?\n/)) {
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

// ------------------------------------------------------------------ загрузка словаря

let basePromise = null

function getBaseDictionary(nspell) {
  if (!basePromise) {
    basePromise = loadBaseRussian(nspell).catch((e) => {
      basePromise = null
      throw e
    })
  }
  return basePromise
}

let cached = null
let cachedKey = ""

/**
 * Ленивая загрузка базового словаря, частот и подключаемых словарных модулей/проверок.
 * options: { modules?: string[] } — npm-пакеты, пути от папки проекта, абсолютные пути или github:owner/repo;
 * также читает <project>/.opencode/prompt-fixer-config.json и автоматически подхватывает папки-данные из
 * <project>/.opencode/prompt-fixer-dictionaries/* (только .aff/.dic, words.txt, words.json — без исполнения JS).
 */
export async function loadDictionary(options = {}, projectDir = "") {
  const opts = options && typeof options === "object" && !Array.isArray(options) ? options : { modules: options }
  const dir = String(opts.projectDir || projectDir || "")
  const config = await readProjectConfig(dir)
  const disabled = new Set(config.disabledDictionaries)
  const explicit = []
  for (const s of normalizeModules(opts)) explicit.push({ spec: s, source: "options" })
  for (const s of config.dictionaries) {
    if (!explicit.some((x) => x.spec === s)) explicit.push({ spec: s, source: "config" })
  }
  const discovered = await discoverProjectDictionarySpecs(dir)
  const items = []
  for (const x of explicit) {
    if (disabled.has(x.spec)) continue
    if (items.some((i) => i.spec === x.spec)) continue
    if (items.length >= MAX_MODULES) break
    items.push({ spec: x.spec, mode: "explicit", source: x.source })
  }
  for (const s of discovered) {
    if (disabled.has(s)) continue
    if (items.some((i) => i.spec === s)) continue
    if (items.length >= MAX_MODULES) break
    items.push({ spec: s, mode: "data", source: "project-folder" })
  }
  const key = JSON.stringify({
    dir,
    items: items.map((i) => i.spec + "|" + i.mode + "|" + i.source),
    disabled: [...disabled].sort(),
  })
  if (cached && cachedKey === key) return cached

  const [{ default: nspell }, ruLines, enLines, zhLines, zhTypoLines, enTechLines, enDictionaryModule] = await Promise.all([
    import("nspell"),
    readLines("ru-freq.txt"),
    readLines("en-common.txt"),
    readLines("zh-dict.txt"),
    readLines("zh-typos.txt"),
    readLines("en-tech.txt"),
    import("dictionary-en").catch(() => null),
  ])
  const base = await getBaseDictionary(nspell)
  const freq = parseFrequencyLines(ruLines)
  const commonEn = parseWordLines(enLines)
  const enTech = parseWordLines(enTechLines)
  const zhWords = parseChineseWords(zhLines)
  const zhTypos = parseChineseTypos(zhTypoLines)
  let spellEn = null
  let enDictEntries = 0
  try {
    const enPack = enDictionaryModule ? enDictionaryModule.default || enDictionaryModule : null
    if (enPack && enPack.aff && enPack.dic) {
      const pair = normalizeHunspellPair(enPack.aff, enPack.dic)
      spellEn = nspell(pair)
      enDictEntries = parseDicCount(pair.dic)
    }
  } catch {
    spellEn = null
  }
  // Встроенная современная техническая лексика: правильные слова и умеренный частотный бонус
  // (чтобы «нейросет» → «нейросеть», «колбэк» и т. п. не считались ошибками).
  for (const w of DEFAULT_WORDS) {
    const low = normalizeWord(w)
    if (low && !freq.has(low)) freq.set(low, TECH_FREQ)
  }

  const extra = []
  const wordSet = new Set()
  for (const w of DEFAULT_WORDS) {
    const low = normalizeWord(w)
    if (low) wordSet.add(low)
  }
  const checkers = []
  const seenTargets = new Set()
  const modules = [
    { id: base.id, kind: "hunspell", words: base.entries, loaded: true, source: base.source, license: base.license, removable: false },
  ]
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
        words = Number(mod.words) || parseDicCount(mod.hunspell && mod.hunspell.dic)
      } else if (mod.kind === "spell") {
        extra.push({ spec, spell: mod.spell })
      }
      if (typeof mod.check === "function") checkers.push({ id: spec, check: mod.check })
      const source =
        item.mode === "data"
          ? "project-folder"
          : item.source === "config"
            ? "config"
            : mod.source === "package"
              ? "package"
              : mod.source === "bundled-optional"
                ? "bundled-optional"
                : "path"
      modules.push({ id: spec, kind: mod.kind, words, loaded: true, source, removable: true })
    } catch (e) {
      moduleErrors.push({ id: spec, error: String((e && e.message) || e).slice(0, 200) })
    }
  }

  const spell = extra.length || wordSet.size ? makeCompositeSpell(base.spell, extra, wordSet) : base.spell
  cached = {
    spell,
    baseSpell: base.spell,
    spellEn,
    freq,
    commonEn,
    enTech,
    zhWords,
    zhTypos,
    checkers,
    meta: {
      dictionary: base.id,
      license: base.license,
      ruWords: base.entries,
      ruLemmas: base.entries,
      freqWords: freq.size,
      enWords: commonEn.size,
      enDictWords: enDictEntries,
      enTechWords: enTech.size,
      zhWords: zhWords.size,
      zhTypos: zhTypos.size,
      enDictionary: spellEn ? "dictionary-en@4.0.0" : "",
      zhDictionary: zhWords.size ? "jieba-dict (MIT)" : "",
      ruForms: wordSet.size,
      modules,
      moduleErrors,
      disabled: [...disabled].sort(),
      checkers: checkers.map((c) => c.id),
    },
  }
  cachedKey = key
  return cached
}

/** Сброс кэша (для тестов и после изменения словарей через RPC). */
export function resetDictionaryCache() {
  cached = null
  cachedKey = ""
}
