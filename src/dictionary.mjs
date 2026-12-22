// Загрузка русского словаря и частотных списков для opencode-prompt-fixer.
// Используются только локальные файлы пакета (data/*.txt) и npm-зависимости nspell + dictionary-ru.
// Сеть не используется.
import { readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

const DATA_DIR = new URL("../data/", import.meta.url)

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

let cached = null

/** Ленивая загрузка словаря (nspell + dictionary-ru) и частот. Повторные вызовы возвращают тот же объект. */
export async function loadDictionary() {
  if (cached) return cached
  const [{ default: nspell }, { default: ru }, ruLines, enLines] = await Promise.all([
    import("nspell"),
    import("dictionary-ru"),
    readLines("ru-freq.txt"),
    readLines("en-common.txt"),
  ])
  const spell = nspell(ru)
  const freq = parseFrequencyLines(ruLines)
  const commonEn = parseWordLines(enLines)
  cached = {
    spell,
    freq,
    commonEn,
    meta: { ruWords: freq.size, enWords: commonEn.size, dictionary: "dictionary-ru@3" },
  }
  return cached
}

/** Сброс кэша (для тестов). */
export function resetDictionaryCache() {
  cached = null
}
