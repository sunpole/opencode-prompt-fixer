// opencode-prompt-fixer — чистая логика анализа текста промпта (без зависимостей и без сети).
// Используется серверной частью (src/index.ts), тестами и может быть вызвана отдельно.
//
// analyze(text, { spell, freq, commonEn, extraWords, maxIssues }) -> { issues, ... }
//   spell: { correct(word): boolean, suggest?(word): string[] } — словарь русских слов (nspell + dictionary-ru)
//   freq:  Map<lowercaseWord, count> — частоты слов (для ранжирования кандидатов)
//   commonEn: Set<lowercaseWord> — частые английские слова (чтобы не «исправлять» их как раскладку)
//   extraWords: string[] — пользовательские/проектные слова, которые не считаются ошибками
//
// Каждая находка (issue):
//   { id, kind, rule, start, end, original, replacement, candidates: [{ value, score? }],
//     ambiguous: boolean, note?: string }
//   start/end — смещения в UTF-16 кодовых единицах исходного текста (оригинал = text.slice(start, end)).
//   Для вставки original === "".

export const VERSION = "0.9.0"
export const MAX_TEXT = 20000
export const DEFAULT_MAX_ISSUES = 60

const CYR = /[А-Яа-яЁё]/
const LAT = /[A-Za-z]/
const CYR_WORD = /^[А-Яа-яЁё]+$/
const LAT_WORD = /^[A-Za-z]+$/
const HAN = /[\u3400-\u9fff\uf900-\ufaff]/
const HAN_CHAR = /^[\u3400-\u9fff\uf900-\ufaff]$/

const EN_FUNC_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "to", "of", "in", "on", "at", "for", "is", "are", "was", "were", "be",
  "been", "it", "this", "that", "i", "you", "we", "they", "he", "she", "my", "your", "our", "their", "with", "from",
  "as", "by", "not", "no", "so", "if", "do", "does", "did", "have", "has", "had", "will", "would", "can", "could",
])

const ZH_REPEAT_FUNC = new Set(["的", "了", "是", "在", "我", "你", "他", "她", "它", "们", "这", "那", "有", "和", "就", "也", "都", "很", "不"])

// Частые заимствованные технические слова, которые не считаются опечатками.
// Названия продуктов/брендов («опенкод», «виндовс», «нпм» и т. п.) сюда не входят: для них ниже есть подсказки
// канонического написания (BRAND_TRANSLITS), а при необходимости слово можно добавить в свой словарь.
export const DEFAULT_WORDS = [
  "промпт",
  "промпта",
  "промпту",
  "промпте",
  "промптом",
  "промпты",
  "промптов",
  "промптам",
  "промптами",
  "промптах",
  "плагин",
  "плагина",
  "плагину",
  "плагине",
  "плагином",
  "плагины",
  "плагинов",
  "плагинам",
  "плагинами",
  "плагинах",
  "токен",
  "токена",
  "токену",
  "токене",
  "токеном",
  "токены",
  "токенов",
  "токенам",
  "токенами",
  "токенах",
  "контекст",
  "контекста",
  "контексту",
  "контексте",
  "контекстом",
  "контексты",
  "контекстов",
  "контекстам",
  "контекстами",
  "контекстах",
  "деплой",
  "деплоя",
  "деплою",
  "деплое",
  "деплоем",
  "деплои",
  "деплоев",
  "деплоить",
  "задеплоить",
  "задеплоил",
  "задеплой",
  "ребейз",
  "ребейза",
  "ребейзу",
  "ребейзе",
  "ребейзом",
  "ребейзить",
  "форк",
  "форка",
  "форку",
  "форке",
  "форком",
  "форки",
  "форков",
  "форкнуть",
  "коммит",
  "коммита",
  "коммиту",
  "коммите",
  "коммитом",
  "коммиты",
  "коммитов",
  "коммитить",
  "закоммитить",
  "дифф",
  "диффа",
  "диффу",
  "диффе",
  "диффом",
  "диффы",
  "фронтенд",
  "фронтенда",
  "фронтенду",
  "фронтенде",
  "бэкенд",
  "бэкенда",
  "бэкенду",
  "бэкенде",
  "рефакторинг",
  "рефакторинга",
  "рефакторингу",
  "рефакторинге",
  "рефакторить",
  "отрефакторить",
  // Современная лексика (ИТ, ИИ, разработка), которой часто нет в классических словарях.
  "нейросеть",
  "нейросети",
  "нейросетей",
  "нейросетям",
  "нейросетями",
  "нейросетях",
  "нейросетью",
  "эмбеддинг",
  "эмбеддинга",
  "эмбеддингу",
  "эмбеддингом",
  "эмбеддинги",
  "эмбеддингов",
  "токенизация",
  "токенизации",
  "токенизацию",
  "токенизацией",
  "кэширование",
  "кэширования",
  "кэшированию",
  "кэшированием",
  "валидация",
  "валидации",
  "валидацию",
  "валидацией",
  "верификация",
  "верификации",
  "верификацию",
  "верификацией",
  "колбэк",
  "колбэка",
  "колбэку",
  "колбэком",
  "колбэки",
  "колбэков",
  "вебхук",
  "вебхука",
  "вебхуку",
  "вебхуком",
  "вебхуки",
  "вебхуков",
  "пулреквест",
  "пулреквеста",
  "пулреквесту",
  "пулреквестом",
  "пулреквесты",
  "пулреквестов",
  "финализатор",
  "финализатора",
  "финализатору",
  "финализатором",
  "финализаторы",
  "финализаторов",
  "корутина",
  "корутины",
  "корутине",
  "корутину",
  "корутиной",
  "корутин",
  "фреймворк",
  "фреймворка",
  "фреймворку",
  "фреймворком",
  "фреймворке",
  "фреймворки",
  "фреймворков",
  "десктоп",
  "десктопа",
  "десктопы",
  "десктопов",
  "десктопный",
  "десктопная",
  "десктопное",
  "десктопные",
  "аддон",
  "аддона",
  "аддоны",
  "аддонов",
  "кастомизация",
  "кастомизации",
  "кастомизацию",
  "кастомизацией",
  "масштабируемость",
  "масштабируемости",
  "масштабируемостью",
  "шардирование",
  "шардирования",
  "шардированию",
  "контейнеризация",
  "контейнеризации",
  "контейнеризацию",
  "оркестрация",
  "оркестрации",
  "оркестрацию",
  "виртуализация",
  "виртуализации",
  "виртуализацию",
  "браузерный",
  "браузерная",
  "браузерное",
  "браузерные",
  "браузерного",
  "кроссплатформенный",
  "кроссплатформенная",
  "кроссплатформенное",
  "кроссплатформенные",
  "деструктор",
  "деструктора",
  "деструкторы",
  "деструкторов",
  "многопоточность",
  "многопоточности",
  "многопоточностью",
  "промис",
  "промиса",
  "промисы",
  "промисов",
  "репозиторий",
  "репозитория",
  "репозитории",
  "репозиториев",
  "репозиторием",
  "мементо",
  "хэш",
  "хэша",
  "хэшу",
  "хэшем",
  "хэши",
  "хэшей",
  "хэширование",
  "хэширования",
  "патч",
  "патча",
  "патчу",
  "патчем",
  "патчи",
  "патчей",
  "веб",
  "веба",
  "вебу",
  "вебом",
  "логин",
  "логина",
  "логины",
  "логинов",
  "бэклог",
  "бэклога",
  "бэклоги",
  "спринт",
  "спринта",
  "спринты",
  "спринтов",
  "дедлайн",
  "дедлайна",
  "дедлайны",
  "дедлайнов",
  "аптайм",
  "аптайма",
  "даунтайм",
  "даунтайма",
  "апдейт",
  "апдейта",
  "апдейты",
  "апдейтов",
  "апгрейд",
  "апгрейда",
  "апгрейды",
  "бэкап",
  "бэкапа",
  "бэкапы",
  "бэкапов",
  "фича",
  "фичи",
  "фичу",
  "фичей",
  "фич",
  "скрипт",
  "скрипта",
  "скрипты",
  "скриптов",
]

// Транслит распространённых названий/брендов: подсказываем каноническое написание.
// Срабатывает только для слова, которого нет в словаре; «Запомнить»/свой словарь это можно переопределить.
const BRAND_TRANSLITS = [
  { re: /^(виндовс|виндос|виндоус|виндус)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "Windows" },
  { re: /^(опенкод)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "OpenCode" },
  { re: /^(нпм|энапиэм)$/, value: "npm" },
  { re: /^(гитхаб)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "GitHub" },
  { re: /^(гитлаб)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "GitLab" },
  { re: /^(линукс)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "Linux" },
  { re: /^макос$/, value: "macOS" },
  { re: /^(макбук)(а|у|ом|е|и|ов|ам|ами|ах)?$/, value: "MacBook" },
  { re: /^(айфон)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "iPhone" },
  { re: /^(айпад)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "iPad" },
  { re: /^(андроид)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "Android" },
  { re: /^(ютуб)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "YouTube" },
  { re: /^(гугл)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "Google" },
  { re: /^(телеграм)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "Telegram" },
  { re: /^(ватсап|вотсап)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "WhatsApp" },
  { re: /^(фотошоп)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "Photoshop" },
  { re: /^фигм(а|е|у|ой)$/, value: "Figma" },
  { re: /^(ноушен)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "Notion" },
  { re: /^(дискорд)(а|у|ом|е|ы|ов|ам|ами|ах)?$/, value: "Discord" },
  { re: /^(дипсик)(а|у|ом|е|и|ов|ам|ами|ах)?$/, value: "DeepSeek" },
  { re: /^опенаи$/, value: "OpenAI" },
]

function brandHint(lower) {
  for (const h of BRAND_TRANSLITS) if (h.re.test(lower)) return h.value
  return ""
}

// Контекст для ранжирования спорных слов и правила «-тся / -ться».
const INFINITIVE_PREV = new Set([
  "должен", "должна", "должно", "должны", "надо", "нужно", "нельзя", "можно", "пора",
  "готов", "готова", "готовы", "хочет", "хотят", "хотел", "хотела", "хотим", "хотите",
  "может", "могут", "мог", "могла", "могли", "будет", "будут", "будешь", "буду",
  "стал", "стала", "стали", "умеет", "умеют", "любит", "любят", "собирается", "собираются",
])
const THIRD_PERSON_PREV = new Set(["он", "она", "оно", "они"])
const PRESENT_END_RE = /(ит|ет|ёт|ут|ют|ат|ят|тся)$/
const INFINITIVE_END_RE = /(ть|ться)$/

// Частицы, которые пишутся через дефис: «что-то», «кто-либо», «какой-нибудь», «кое-кто».
const HYPHEN_PARTICLES = new Set(["то", "либо", "нибудь", "ка", "таки", "де", "с"])
const HYPHEN_PREFIXES = new Set(["кое", "кой"])

export function round2(n) {
  return Math.round(Number(n) * 100) / 100
}

// ---------------------------------------------------------------- раскладка клавиатуры

const EN_TO_RU = {
  q: "й", w: "ц", e: "у", r: "к", t: "е", y: "н", u: "г", i: "ш", o: "щ", p: "з",
  "[": "х", "]": "ъ", a: "ф", s: "ы", d: "в", f: "а", g: "п", h: "р", j: "о",
  k: "л", l: "д", ";": "ж", "'": "э", z: "я", x: "ч", c: "с", v: "м", b: "и",
  n: "т", m: "ь", ",": "б", ".": "ю", "`": "ё",
}

const RU_TO_EN = {}
for (const [en, ru] of Object.entries(EN_TO_RU)) {
  if (LAT_WORD.test(en)) RU_TO_EN[ru] = en
}

/** Переводит символы из одной раскладки в другую по карте (регистр сохраняется). */
export function convertLayout(text, map) {
  let out = ""
  for (const ch of String(text)) {
    const low = ch.toLowerCase()
    const mapped = map[low]
    if (!mapped) {
      out += ch
      continue
    }
    out += ch === low ? mapped : mapped.toUpperCase()
  }
  return out
}

export function enToRu(text) {
  return convertLayout(text, EN_TO_RU)
}

export function ruToEn(text) {
  return convertLayout(text, RU_TO_EN)
}

// Латиница-двойник кириллицы (для слов со смешанной раскладкой: «cлово», «привeт»).
const HOMOGLYPHS = {
  a: "а", c: "с", e: "е", o: "о", p: "р", x: "х", y: "у", k: "к", m: "м",
  t: "т", h: "н", b: "в", n: "п",
}

export function fixHomoglyphs(text) {
  let out = ""
  for (const ch of String(text)) {
    const low = ch.toLowerCase()
    const mapped = HOMOGLYPHS[low]
    if (!mapped) {
      out += ch
      continue
    }
    out += ch === low ? mapped : mapped.toUpperCase()
  }
  return out
}

// Соседние клавиши (по физической раскладке QWERTY/ЙЦУКЕН).
const ROWS = [
  [["q", 0], ["w", 1], ["e", 2], ["r", 3], ["t", 4], ["y", 5], ["u", 6], ["i", 7], ["o", 8], ["p", 9], ["[", 10], ["]", 11]],
  [["a", 0.5], ["s", 1.5], ["d", 2.5], ["f", 3.5], ["g", 4.5], ["h", 5.5], ["j", 6.5], ["k", 7.5], ["l", 8.5], [";", 9.5], ["'", 10.5]],
  [["z", 1], ["x", 2], ["c", 3], ["v", 4], ["b", 5], ["n", 6], ["m", 7], [",", 8], [".", 9]],
]
const KEY_POS = new Map()
const RU_TO_EN_LETTER = new Map()
for (const [en, ru] of Object.entries(EN_TO_RU)) {
  if (LAT_WORD.test(en)) RU_TO_EN_LETTER.set(ru, en)
}
for (let row = 0; row < ROWS.length; row++) {
  for (const [key, x] of ROWS[row]) {
    KEY_POS.set(key, { x, y: row })
    const ru = EN_TO_RU[key]
    if (ru) KEY_POS.set(ru, { x, y: row })
  }
}
const ADJACENT = new Set()
for (const [a, pa] of KEY_POS) {
  for (const [b, pb] of KEY_POS) {
    if (a === b) continue
    if (Math.abs(pa.y - pb.y) <= 1 && Math.abs(pa.x - pb.x) <= 1.2) ADJACENT.add(a + "|" + b)
  }
}

/** Стоимость замены символа: соседние клавиши дешевле. */
export function keyCost(a, b) {
  if (a === b) return 0
  const la = a.toLowerCase()
  const lb = b.toLowerCase()
  if (ADJACENT.has(la + "|" + lb)) return 0.45
  return 1
}

/** Взвешенное расстояние Дамерау—Левенштейна (транспозиция 0.7, соседние клавиши 0.45, вставка/удаление 0.9). */
export function editCost(a, b) {
  const s = String(a).toLowerCase()
  const t = String(b).toLowerCase()
  const n = s.length
  const m = t.length
  if (!n) return m * 0.9
  if (!m) return n * 0.9
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = 0; i <= n; i++) dp[i][0] = i * 0.9
  for (let j = 0; j <= m; j++) dp[0][j] = j * 0.9
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sub = s[i - 1] === t[j - 1] ? 0 : keyCost(s[i - 1], t[j - 1])
      let best = Math.min(dp[i - 1][j] + 0.9, dp[i][j - 1] + 0.9, dp[i - 1][j - 1] + sub)
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        best = Math.min(best, dp[i - 2][j - 2] + 0.7)
      }
      dp[i][j] = best
    }
  }
  return dp[n][m]
}

// ---------------------------------------------------------------- регистр

/** Применяет регистр исходного слова к подсказке (нижний/Заглавный/ВЕРХНИЙ). */
export function applyCase(original, suggestion) {
  const src = String(original)
  const sug = String(suggestion)
  if (!sug) return sug
  const letters = src.replace(/[^A-Za-zА-Яа-яЁё]/g, "")
  if (letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) return sug.toUpperCase()
  if (letters === letters.toLowerCase()) return sug.toLowerCase()
  if (letters.length && letters[0] === letters[0].toUpperCase() && letters.slice(1) === letters.slice(1).toLowerCase()) {
    return sug.charAt(0).toUpperCase() + sug.slice(1)
  }
  return sug
}

// ---------------------------------------------------------------- служебные слова

const RU_ALPHABET = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя"
const EN_ALPHABET = "abcdefghijklmnopqrstuvwxyz"

/** Все строки на расстоянии одного редактирования (удаление/вставка/замена/перестановка). */
export function oneEdit(word) {
  const w = String(word)
  const n = w.length
  const letters = CYR_WORD.test(w) ? RU_ALPHABET : EN_ALPHABET
  const out = new Set()
  for (let i = 0; i < n; i++) {
    out.add(w.slice(0, i) + w.slice(i + 1))
    for (const ch of letters) {
      if (ch !== w[i]) out.add(w.slice(0, i) + ch + w.slice(i + 1))
    }
  }
  for (let i = 0; i <= n; i++) {
    for (const ch of letters) out.add(w.slice(0, i) + ch + w.slice(i))
  }
  for (let i = 0; i < n - 1; i++) {
    if (w[i] !== w[i + 1]) out.add(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2))
  }
  out.delete(w)
  return out
}

// ---------------------------------------------------------------- защищённые области

const PROTECTED_PATTERNS = [
  /```[\s\S]*?(?:```|$)/g,
  /~~~[\s\S]*?(?:~~~|$)/g,
  /`[^`\n]+`/g,
  /https?:\/\/[^\s<>"'`]+/gi,
  /www\.[^\s<>"'`]+/gi,
  /!?\[[^\]\n]*\]\([^)\n]+\)/g,
  /<[^>\n]{1,300}>/g,
  /[A-Za-z]:[\\/][^\s,;!?()"'`]+/g,
  /(?<![A-Za-zА-Яа-яЁё0-9_])[./~][A-Za-z0-9_][\w.-]*(?:\/[\w.-]+)+/g,
  /@[\w./\\-]+/g,
  /(?<![\wА-Яа-яЁё])\/[\w-]+/g,
  /[\w.+-]+@[\w-]+\.[\w.-]+/g,
  /\b[\w-]+\.(?:md|txt|json|jsonc|js|mjs|cjs|ts|tsx|jsx|py|html|css|yml|yaml|toml|exe|sh|ps1|bat|cmd|log|zip|png|jpg|jpeg|gif|webp|pdf|db|sqlite|lock|env|xml|svg)\b/gi,
  // Код без разметки: CLI-флаги, составные идентификаторы, вызовы функций, snake_case.
  /(?<![A-Za-z0-9_])--?[A-Za-z][A-Za-z0-9_-]*(?:=\S+)?/g,
  /\b[A-Za-z_$][A-Za-z0-9_$]*\.[A-Za-z_$][A-Za-z0-9_$]*\b/g,
  /\b[A-Za-z_$][A-Za-z0-9_$]*\([^)\n]*\)/g,
  /\b[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_]+\b/g,
]

/** Маска защищённых областей: 1 — код, ссылки, пути, @упоминания, слэш-команды, имена файлов. */
export function buildMask(text) {
  const mask = new Uint8Array(text.length)
  for (const re of PROTECTED_PATTERNS) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(text))) {
      const len = m[0].length
      if (len === 0) {
        re.lastIndex++
        continue
      }
      for (let i = m.index; i < m.index + len && i < mask.length; i++) mask[i] = 1
      if (re.lastIndex === m.index) re.lastIndex++
    }
  }
  return mask
}

function isMasked(mask, start, end) {
  for (let i = Math.max(0, start); i < end && i < mask.length; i++) if (mask[i]) return true
  return false
}

// ---------------------------------------------------------------- словарь

function isCorrect(spell, lower) {
  if (!spell) return true
  if (spell.correct(lower)) return true
  if (lower.includes("ё") && spell.correct(lower.replaceAll("ё", "е"))) return true
  return false
}

/** Ранжирование кандидатов: расстояние + частота слова + порядок словаря. Меньше score — лучше. */
export function rankCandidates(originalLower, rawList, freq) {
  const seen = new Map()
  for (let idx = 0; idx < rawList.length; idx++) {
    const raw = rawList[idx]
    const value = typeof raw === "string" ? raw : raw.value
    if (typeof value !== "string" || !value) continue
    const base = typeof raw === "object" ? Number(raw.base) || 0 : 0
    const low = value.toLowerCase()
    if (low === originalLower) continue
    const isSplit = /\s/.test(low)
    const dist = typeof raw === "object" && Number.isFinite(raw.dist) ? raw.dist : isSplit ? 1.15 : editCost(originalLower, low)
    if (!isSplit && dist > 3.2) continue
    const key = low.replace(/\s+/g, "")
    const f = freq && typeof freq.get === "function" ? Number(freq.get(key)) || 0 : 0
    const freqBonus = f > 0 ? Math.min(1.15, Math.log10(1 + f) / 6.2) : 0
    const orderBonus = Math.max(0, 0.12 - idx * 0.015)
    // Лёгкий штраф за потерю/добавление буквы: замены и перестановки обычно правдоподобнее «лишних» слов.
    const ol = originalLower.replace(/\s+/g, "").length
    const cl = low.replace(/\s+/g, "").length
    const lenPenalty = cl < ol ? 0.18 : cl > ol ? 0.04 : 0
    const score = dist + base + lenPenalty - 0.95 * freqBonus - orderBonus
    const prev = seen.get(low)
    if (!prev || score < prev.score) seen.set(low, { value, dist, freq: f, score })
  }
  return [...seen.values()].sort((a, b) => a.score - b.score)
}

const PLURAL_PREV = new Set(["они", "мы", "вы"])

// Слитные служебные сочетания (идеи из открытых правил Orthos/LanguageTool, реализация своя):
// «незнаю» -> «не знаю», «вообщем» -> «в общем», «врятли» -> «вряд ли» и т. п.
const FUSED_FIXES = new Map([
  ["незнаю", { value: "не знаю", ambiguous: false }],
  ["немогу", { value: "не могу", ambiguous: false }],
  ["нехочу", { value: "не хочу", ambiguous: false }],
  ["небуду", { value: "не буду", ambiguous: false }],
  ["небыло", { value: "не было", ambiguous: false }],
  ["врятли", { value: "вряд ли", ambiguous: false }],
  ["наврятли", { value: "навряд ли", ambiguous: false }],
  ["попрежнему", { value: "по-прежнему", ambiguous: false }],
  ["вообщем", { value: "в общем", ambiguous: true, extra: ["вообще"] }],
])

function contextBoost(list, prevLower) {
  if (!prevLower || !list.length) return list
  const wantsInf = INFINITIVE_PREV.has(prevLower)
  const wantsThird = THIRD_PERSON_PREV.has(prevLower)
  const wantsPlural = PLURAL_PREV.has(prevLower)
  if (!wantsInf && !wantsThird && !wantsPlural) return list
  const out = list.map((c) => {
    let delta = 0
    const v = String(c.value)
    if (wantsInf) {
      if (INFINITIVE_END_RE.test(v)) delta -= 0.18
      else if (PRESENT_END_RE.test(v)) delta += 0.06
    }
    if (wantsThird) {
      if (PRESENT_END_RE.test(v)) delta -= 0.14
      else if (INFINITIVE_END_RE.test(v)) delta += 0.06
    }
    if (wantsPlural) {
      if (/(ут|ют|ат|ят)$/.test(v)) delta -= 0.2
      else if (/(ит|ет|ёт|тся)$/.test(v)) delta += 0.08
    }
    return delta ? { ...c, score: round2(c.score + delta) } : c
  })
  return out.sort((a, b) => a.score - b.score)
}

/** Добавляет варианты с «ё» для кандидатов с «е», если такие формы есть в словаре (ведет → ведёт). */
function addYoVariants(list, spell) {
  if (!spell || typeof spell.correct !== "function") return list
  const out = []
  const seen = new Set()
  for (const c of list) {
    const v = String(c.value)
    const variants = [c]
    if (!v.includes("ё") && !v.includes(" ")) {
      let made = 0
      for (let i = 0; i < v.length && made < 2; i++) {
        if (v[i] !== "е") continue
        const variant = v.slice(0, i) + "ё" + v.slice(i + 1)
        if (spell.correct(variant)) {
          variants.push({ ...c, value: variant, score: round2(c.score + 0.03) })
          made++
        }
      }
    }
    for (const item of variants) {
      if (seen.has(item.value)) continue
      seen.add(item.value)
      out.push(item)
    }
  }
  return out.sort((a, b) => a.score - b.score)
}

function computeCyrillicCandidates(spell, lower, freq, prevLower) {
  const raw = []
  const own = []
  if (lower.length <= 14 && spell && typeof spell.correct === "function") {
    for (const c of oneEdit(lower)) {
      if (spell.correct(c)) own.push({ value: c, base: 0, dist: 1 })
    }
  }
  for (const c of own) raw.push(c)
  // Двухбуквенные опечатки ловит nspell.suggest; вызываем, когда своих кандидатов мало или нет.
  if (spell && typeof spell.suggest === "function" && lower.length <= 16 && own.length <= 2) {
    try {
      const sug = spell.suggest(lower) || []
      for (let i = 0; i < Math.min(sug.length, 12); i++) {
        const c = String(sug[i] || "").toLowerCase()
        if (c && c !== lower && !/\s/.test(c)) raw.push({ value: c, base: 0.12 + i * 0.01 })
      }
    } catch {
      /* словарь не должен ронять анализ */
    }
  }
  // Слитные слова: «чтото» -> «что-то» (частицы через дефис) или «исправлениеошибок» -> «исправление ошибок».
  if (lower.length >= 4 && spell && typeof spell.correct === "function") {
    for (let i = 2; i <= lower.length - 2; i++) {
      const a = lower.slice(0, i)
      const b = lower.slice(i)
      if (a.length < 2 || b.length < 2) continue
      if (!spell.correct(a) || !spell.correct(b)) continue
      const fa = freq ? Number(freq.get(a)) || 0 : 0
      const fb = freq ? Number(freq.get(b)) || 0 : 0
      if (HYPHEN_PARTICLES.has(b) || HYPHEN_PREFIXES.has(a)) {
        // «что-то», «кто-нибудь», «кое-кто» — почти всегда то, что имел в виду пользователь.
        // Если дефисной формы нет в частотном списке («настрои-ка»), штрафуем: чаще это опечатка слова
        // «настройка», а не дефисная частица.
        const hf = freq ? Number(freq.get(a + "-" + b)) || 0 : 0
        raw.push({ value: a + "-" + b, dist: 0.15, base: hf ? 0 : 1.0 })
        raw.push({ value: a + " " + b, dist: 1.1, base: 0.2 })
        continue
      }
      // Наречия «по-...»: «попрежнему» -> «по-прежнему», «помоему» -> «по-моему».
      if (a === "по" && /(ому|ему|ски|ьи)$/.test(b)) {
        raw.push({ value: a + "-" + b, dist: 0.15, base: 0 })
        raw.push({ value: a + " " + b, dist: 1.1, base: 0.2 })
        continue
      }
      if (lower.length < 7) continue
      if ((!fa || !fb) && (a.length < 3 || b.length < 3)) continue
      raw.push({ value: a + " " + b, dist: 1.15, base: 0.2 })
    }
  }
  // Дальние опечатки по частотному словарю: «оспики» → «ошибки» (3 замены, nspell такое не подсказывает).
  // Смотрим только слова близкой длины с совпадающей первой/второй буквой и заметно штрафуем-поощряем частотные.
  if (freq && lower.length >= 4) {
    const first = lower[0]
    const second = lower[1]
    for (const [w, count] of freq) {
      if (!count || w === lower) continue
      if (Math.abs(w.length - lower.length) > 1) continue
      if (w[0] !== first && w[1] !== second) continue
      const dist = editCost(lower, w)
      if (dist > 3.2) continue
      if (spell && typeof spell.correct === "function" && !spell.correct(w)) continue
      raw.push({ value: w, dist, base: 0.25 })
    }
  }
  const ranked = rankCandidates(lower, raw, freq).filter((c) => c.freq > 0 || c.dist <= 1.01 || /\s/.test(c.value))
  const expanded = addYoVariants(ranked, spell)
  return contextBoost(expanded, prevLower).slice(0, 8)
}

// ---------------------------------------------------------------- пунктуация и пробелы

const SUBORDINATORS = new Set([
  "что", "чтобы", "если", "когда", "который", "которая", "которое", "которые",
  "которого", "которой", "котором", "которому", "которую", "которым", "которыми", "которых",
  "кто", "где", "куда", "откуда", "пока", "хотя", "поскольку",
])

const NO_COMMA_BEFORE = {
  что: new Set(["потому", "так", "кроме", "то", "смотря", "судя", "несмотря", "ввиду", "благодаря", "вопреки", "вместо", "разве"]),
  чтобы: new Set(["того", "тем", "затем", "для"]),
  когда: new Set(["тогда", "то"]),
  кто: new Set(["то"]),
}

const INTRO_SINGLE = new Set([
  "например", "пожалуйста", "во-первых", "во-вторых", "в-третьих", "по-моему",
  "следовательно", "итак",
])
const INTRO_K = new Set(["сожалению", "счастью"])

const EMPHASIS_WORDS = new Set([
  "очень", "давно", "много", "сильно", "быстро", "долго", "тихо", "громко", "мало",
  "лучше", "хуже", "выше", "ниже", "дальше", "ближе", "раньше", "позже", "чаще", "реже",
])
const FUNC_WORDS = new Set([
  "что", "это", "и", "в", "на", "не", "я", "ты", "он", "она", "мы", "вы", "они", "как",
  "то", "а", "но", "так", "у", "к", "с", "о", "по", "за", "из", "от", "до", "для",
])

function prevNonSpace(text, pos) {
  let i = pos - 1
  while (i >= 0 && (text[i] === " " || text[i] === "\t" || text[i] === "\n" || text[i] === "\r")) i--
  return i
}

function nextNonSpace(text, pos) {
  let i = pos
  while (i < text.length && (text[i] === " " || text[i] === "\t" || text[i] === "\n" || text[i] === "\r")) i++
  return i
}

function isWordChar(ch) {
  return !!ch && /[A-Za-zА-Яа-яЁё0-9]/.test(ch)
}

function addPunctuationIssues(text, mask, alphaWords, push) {
  // 1. Пробел перед знаком препинания: «привет , как» -> «привет, как».
  {
    const re = /[ \t]+([,.;:!?])(?=\s|$|[А-Яа-яЁёA-Za-z])/g
    let m
    while ((m = re.exec(text))) {
      const punctIdx = m.index + m[0].length - 1
      const before = m.index - 1
      if (before < 0) continue
      if (mask[m.index] || mask[punctIdx] || mask[before]) continue
      const prev = text[before]
      const punct = text[punctIdx]
      if (!isWordChar(prev) && !/[)\]»"']/.test(prev)) continue
      if (punct === "." && (text[before] === "." || text[punctIdx + 1] === ".")) continue
      if (punct === "," && /\d/.test(prev) && /\d/.test(text[punctIdx + 1] || "")) continue
      const nextCh = text[punctIdx + 1] || ""
      const tail = LAT.test(nextCh) || CYR.test(nextCh) ? punct + " " : punct
      push({
        kind: "space",
        rule: "space_before_punct",
        start: m.index,
        end: punctIdx + 1,
        original: text.slice(m.index, punctIdx + 1),
        replacement: tail,
        candidates: [{ value: tail }],
        ambiguous: false,
      })
    }
  }
  // 2. Нет пробела после запятой/точки с запятой/двоеточия/!? перед словом: «привет,как» -> «привет, как».
  {
    const re = /([,;:!?])(?=[А-Яа-яЁёA-Za-z])/g
    let m
    while ((m = re.exec(text))) {
      const idx = m.index
      const before = idx - 1
      if (before < 0) continue
      if (mask[idx] || mask[before]) continue
      const prev = text[before]
      if (!isWordChar(prev) && !/[)\]»"']/.test(prev)) continue
      push({
        kind: "space",
        rule: "space_after_punct",
        start: idx + 1,
        end: idx + 1,
        original: "",
        replacement: " ",
        candidates: [{ value: " " }],
        ambiguous: false,
        note: text.slice(Math.max(0, idx - 6), idx + 6),
      })
    }
  }
  // 2б. Точка без пробела между словами: «ошибок.то есть» -> «ошибок. То есть»; «world.this» -> «world. This».
  {
    const re = /([A-Za-zА-Яа-яЁё]{3,})\.([A-Za-zА-Яа-яЁё]{2,})/g
    let m
    while ((m = re.exec(text))) {
      const dot = m.index + m[1].length
      if (mask[dot] || mask[m.index] || mask[dot + 1]) continue
      const word = m[2]
      const value = ". " + word.charAt(0).toUpperCase() + word.slice(1)
      push({
        kind: "space",
        rule: "sentence_period",
        start: dot,
        end: dot + 1 + word.length,
        original: "." + word,
        replacement: value,
        candidates: [{ value }],
        ambiguous: false,
      })
    }
  }
  // 3. Запятая перед подчинительным союзом/союзным словом в середине предложения.
  for (let i = 1; i < alphaWords.length; i++) {
    const w = alphaWords[i]
    if (!SUBORDINATORS.has(w.lower)) continue
    if (mask[w.start]) continue
    const prev = alphaWords[i - 1]
    const between = text.slice(prev.end, w.start)
    if (!/^[ \t\n]+$/.test(between)) continue // уже есть знак или это не соседние слова
    if (prev.lower.length < 2) continue // «а что», «и если» — не трогаем
    const skip = NO_COMMA_BEFORE[w.lower]
    if (skip && skip.has(prev.lower)) continue
    const next = alphaWords[i + 1]
    if (!next) continue // союз в самом конце — не трогаем
    if (w.lower === "что" && ["бы", "б", "ли", "нибудь"].includes(next.lower)) continue // «что бы», «что ли»
    if (w.lower === "чтобы" && next.lower === "бы") continue
    const gapHasNewline = between.includes("\n")
    const tail = gapHasNewline ? "," + between.slice(between.lastIndexOf("\n")) : ", "
    push({
      kind: "punct",
      rule: "comma_before_conjunction",
      start: prev.end,
      end: w.start,
      original: between,
      replacement: tail,
      candidates: [{ value: tail }],
      ambiguous: true,
      note: w.lower,
    })
  }
  // 3б. Запятая перед «но» между частями предложения.
  for (let i = 1; i < alphaWords.length; i++) {
    const w = alphaWords[i]
    if (w.lower !== "но") continue
    if (mask[w.start]) continue
    const prev = alphaWords[i - 1]
    const between = text.slice(prev.end, w.start)
    if (!/^[ \t\n]+$/.test(between)) continue
    if (prev.lower.length < 2) continue // «а но», «и но» не бывает; «но» в начале — не трогаем
    const next = alphaWords[i + 1]
    if (!next) continue
    const tail = between.includes("\n") ? "," + between.slice(between.lastIndexOf("\n")) : ", "
    push({
      kind: "punct",
      rule: "comma_before_but",
      start: prev.end,
      end: w.start,
      original: between,
      replacement: tail,
      candidates: [{ value: tail }],
      ambiguous: true,
      note: w.lower,
    })
  }
  // 4. Вводные слова: «например», «пожалуйста», «к сожалению» и др.
  for (let i = 0; i < alphaWords.length; i++) {
    const w = alphaWords[i]
    const low = w.lower
    let phraseStart = w.start
    let phraseText = w.text
    let intro = false
    if (INTRO_SINGLE.has(low)) intro = true
    if (INTRO_K.has(low) && i > 0 && alphaWords[i - 1].lower === "к" && /^[ \t]+$/.test(text.slice(alphaWords[i - 1].end, w.start))) {
      intro = true
      phraseStart = alphaWords[i - 1].start
      phraseText = text.slice(phraseStart, w.end)
    }
    if (!intro) continue
    if (mask[phraseStart] || mask[w.end - 1]) continue
    const beforeIdx = prevNonSpace(text, phraseStart)
    const afterIdx = nextNonSpace(text, w.end)
    const beforeCh = beforeIdx >= 0 ? text[beforeIdx] : ""
    const afterCh = afterIdx < text.length ? text[afterIdx] : ""
    // Уже стоит запятая/тире/скобка/двоеточие — с этой стороны не вмешиваемся.
    const beforeOk = isWordChar(beforeCh) || /[»"')\]]/.test(beforeCh)
    const afterOk = isWordChar(afterCh)
    const needBefore = beforeOk
    const needAfter = afterOk
    if (!needBefore && !needAfter) continue
    // Если перед вводным словом стоит союз «а»/«и»/«но» или предлог «в»/«на»/«по» — запятая обычно перед ними,
    // поэтому такие случаи не трогаем (меньше ложных срабатываний).
    if (needBefore) {
      const prevCh = text.slice(0, phraseStart).trimEnd()
      const prevWordMatch = /([A-Za-zА-Яа-яЁё-]+)$/.exec(prevCh)
      const pw = prevWordMatch ? prevWordMatch[1].toLowerCase() : ""
      if (["а", "и", "но", "или", "в", "на", "по", "о", "об", "от", "до", "при"].includes(pw)) {
        // «а например» -> «а, например» всё же нужна запятая после «а»; но безопаснее пропустить
        if (INTRO_SINGLE.has(low)) continue
      }
    }
    const replacement = (needBefore ? ", " : "") + phraseText + (needAfter ? "," : "")
    if (replacement === phraseText) continue
    // Если запятая нужна спереди — забираем пробелы перед словом, чтобы не получить «проверь , пожалуйста».
    let start = phraseStart
    if (needBefore) {
      while (start > 0 && (text[start - 1] === " " || text[start - 1] === "\t")) start--
    }
    push({
      kind: "punct",
      rule: "intro_word",
      start,
      end: w.end,
      original: text.slice(start, w.end),
      replacement,
      candidates: [{ value: replacement }],
      ambiguous: true,
      note: low,
    })
  }
}

// ---------------------------------------------------------------- основной анализ

/**
 * Анализ текста промпта. Возвращает находки, отсортированные по позиции.
 * @param {string} text
 * @param {{ spell?: any, freq?: Map<string, number>|null, commonEn?: Set<string>|null, extraWords?: string[]|null, maxIssues?: number }} [options]
 */
// ---------------------------------------------------------------- перепутанные пробелы в фразе

function isKnownWord(spell, extra, lower) {
  if (!lower) return false
  if (extra && extra.has(lower)) return true
  return isCorrect(spell, lower)
}

/**
 * Подбирает разбиение слитной строки (пробелы убраны) на словарные слова и дефисные формы.
 * Нужен для фраз, где пробелы перепутаны: «ка к-то» -> «как-то», «та кможн обыло» -> «так можно было».
 * Возвращает { words, ways } или null; words идут в порядке текста, ways — число равнолучших разбиений (1 или 2).
 */
function segmentSpacedPhrase(compact, spell, extra, freq) {
  const n = compact.length
  if (n < 4 || n > 40) return null
  const best = new Array(n + 1).fill(Infinity)
  const ways = new Array(n + 1).fill(0)
  const prev = new Array(n + 1).fill(-1)
  const picked = new Array(n + 1).fill("")
  best[0] = 0
  ways[0] = 1
  const cache = new Map()
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(best[i])) continue
    const maxLen = Math.min(24, n - i)
    for (let len = 1; len <= maxLen; len++) {
      const sub = compact.slice(i, i + len)
      if (sub[0] === "-" || sub[sub.length - 1] === "-" || sub.includes("--")) continue
      if (!CYR_WORD.test(sub.replace(/-/g, ""))) continue
      let valid = false
      let f = 0
      if (sub.includes("-")) {
        const parts = sub.split("-")
        if (parts.length < 2 || parts.some((p) => p.length < 2)) continue
        const fullF = freq ? Number(freq.get(sub)) || 0 : 0
        const allParts = parts.every((p) => isKnownWord(spell, extra, p))
        if (!allParts) continue
        if (freq) {
          if (fullF < 800 && !(extra && extra.has(sub))) continue
        } else if (!parts.every((p) => p.length >= 3)) continue
        valid = true
        f = fullF
      } else {
        if (len < 2) continue
        const key = sub
        let known = cache.get(key)
        if (known === undefined) {
          known = isKnownWord(spell, extra, sub)
          cache.set(key, known)
        }
        if (!known) continue
        const wordF = freq ? Number(freq.get(sub)) || 0 : 0
        if (freq) {
          if (wordF < 800 && !(extra && extra.has(sub))) continue
        } else if (len < 3) continue
        valid = true
        f = wordF
      }
      if (!valid) continue
      const lenPenalty = len === 2 ? 0.6 : len === 3 ? 0.15 : 0
      const freqBonus = f > 0 ? Math.min(4.2, Math.log10(1 + f) * 0.85) : 0.45
      const cand = best[i] + 1.0 + lenPenalty - freqBonus
      const at = i + len
      if (cand < best[at] - 1e-9) {
        best[at] = cand
        ways[at] = ways[i]
        prev[at] = i
        picked[at] = sub
      } else if (Math.abs(cand - best[at]) <= 1e-9) {
        ways[at] = Math.min(2, ways[at] + ways[i])
      }
    }
  }
  if (!Number.isFinite(best[n])) return null
  const out = []
  let pos = n
  while (pos > 0) {
    const w = picked[pos]
    if (!w || prev[pos] < 0) return null
    out.unshift(w)
    pos = prev[pos]
  }
  return { words: out, ways: ways[n] }
}

// Слова, которые сами по себе выглядят нормально (или допустимы как часть фразы).
function phraseTokenGood(spell, extra, token, freq) {
  const lower = token.lower
  if (token.text.includes("-")) {
    const parts = lower.split("-")
    if (parts.some((p) => !p || !CYR_WORD.test(p))) return true
    if (!parts.every((p) => isKnownWord(spell, extra, p))) return false
    const fullF = freq ? Number(freq.get(lower)) || 0 : 0
    return fullF > 0 || parts.every((p) => p.length >= 2)
  }
  if (!CYR_WORD.test(lower)) return true
  return isKnownWord(spell, extra, lower)
}

// ---------------------------------------------------------------- английский и китайский

function isEnglishCorrect(spellEn, extraEn, commonEn, lower) {
  if (commonEn && typeof commonEn.has === "function" && commonEn.has(lower)) return true
  if (extraEn && typeof extraEn.has === "function" && extraEn.has(lower)) return true
  if (spellEn && typeof spellEn.correct === "function") {
    try {
      if (spellEn.correct(lower)) return true
    } catch {
      /* ignore */
    }
  }
  return false
}

function plainEditCost(a, b) {
  const s = String(a).toLowerCase()
  const t = String(b).toLowerCase()
  const n = s.length
  const m = t.length
  if (!n) return m
  if (!m) return n
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = 0; i <= n; i++) dp[i][0] = i
  for (let j = 0; j <= m; j++) dp[0][j] = j
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sub = s[i - 1] === t[j - 1] ? 0 : 1
      let best = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + sub)
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        best = Math.min(best, dp[i - 2][j - 2] + 0.7)
      }
      dp[i][j] = best
    }
  }
  return dp[n][m]
}

function computeEnglishCandidates(spellEn, lower, commonEn) {
  if (!spellEn || lower.length < 3 || lower.length > 24) return []
  const raw = []
  const seen = new Set()
  if (lower.length <= 12) {
    for (const c of oneEdit(lower)) {
      if (seen.has(c)) continue
      let ok = false
      try {
        ok = spellEn.correct(c)
      } catch {
        ok = false
      }
      if (!ok && commonEn && commonEn.has(c)) ok = true
      if (!ok) continue
      seen.add(c)
      raw.push({ value: c, base: 0.08, dist: plainEditCost(lower, c) })
    }
  }
  try {
    const sug = typeof spellEn.suggest === "function" ? spellEn.suggest(lower) || [] : []
    for (let i = 0; i < Math.min(sug.length, 16); i++) {
      const c = String(sug[i] || "").toLowerCase()
      if (!c || c === lower || /\s/.test(c) || seen.has(c)) continue
      seen.add(c)
      raw.push({ value: c, base: 0.04 + i * 0.01, dist: plainEditCost(lower, c) })
    }
  } catch {
    /* ignore */
  }
  const ranked = new Map()
  for (let idx = 0; idx < raw.length; idx++) {
    const r = raw[idx]
    const low = r.value.toLowerCase()
    const commonBonus = commonEn && commonEn.has(low) ? -0.5 : 0
    const orderBonus = Math.min(0.12, idx * 0.015)
    const score = r.dist + r.base + commonBonus - orderBonus
    const prev = ranked.get(low)
    if (!prev || score < prev.score) ranked.set(low, { value: r.value, dist: r.dist, score })
  }
  return [...ranked.values()].sort((a, b) => a.score - b.score).slice(0, 8)
}

/** Сегментация китайского фрагмента по частотному словарю (максимум частотных слов). */
function segmentChinese(run, zhWords) {
  const n = run.length
  const best = new Array(n + 1).fill(-Infinity)
  const prev = new Array(n + 1).fill(-1)
  const picked = new Array(n + 1).fill("")
  const freqs = new Array(n + 1).fill(0)
  best[0] = 0
  const maxLen = 12
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(best[i])) continue
    const up = Math.min(maxLen, n - i)
    for (let len = 1; len <= up; len++) {
      const w = run.slice(i, i + len)
      const f = zhWords ? Number(zhWords.get(w)) || 0 : 0
      if (len > 1 && !f) continue
      const score = len === 1 ? 0.05 + (f ? Math.log10(1 + f) * 0.01 : 0) : 10 + Math.log10(1 + f) - len * 0.01
      const at = i + len
      const cand = best[i] + score
      if (cand > best[at]) {
        best[at] = cand
        prev[at] = i
        picked[at] = w
        freqs[at] = f
      }
    }
  }
  if (!Number.isFinite(best[n])) return []
  const out = []
  let pos = n
  while (pos > 0) {
    const w = picked[pos]
    const p = prev[pos]
    if (!w || p < 0) return []
    out.unshift({ word: w, start: p, end: pos, freq: freqs[pos] || 0 })
    pos = p
  }
  return out
}

const ZH_PUNCT = new Map([
  [",", "，"],
  [".", "。"],
  [";", "；"],
  [":", "："],
  ["?", "？"],
  ["!", "！"],
])

function addChineseIssues(text, mask, push, options) {
  const zhWords = options.zhWords instanceof Map ? options.zhWords : null
  const zhTypos = options.zhTypos instanceof Map ? options.zhTypos : null
  if (!zhWords && !zhTypos) return

  // 1. Курируемый словарь частых китайских опечаток (длинные сочетания первыми).
  if (zhTypos && zhTypos.size) {
    const entries = [...zhTypos.entries()].sort((a, b) => b[0].length - a[0].length)
    for (const [wrong, right] of entries) {
      let from = 0
      while (from < text.length) {
        const idx = text.indexOf(wrong, from)
        if (idx < 0) break
        from = idx + Math.max(1, wrong.length)
        if (isMasked(mask, idx, idx + wrong.length)) continue
        push({
          kind: "typo",
          rule: "zh_typo",
          start: idx,
          end: idx + wrong.length,
          original: wrong,
          replacement: right,
          candidates: [{ value: right }],
          ambiguous: false,
          note: "zh_typo",
        })
      }
    }
  }

  // 2. Китайская пунктуация: полуширинные , . ; : ? ! рядом с иероглифами -> полноширинные.
  {
    const re = /[,.;:!?]/g
    let m
    while ((m = re.exec(text))) {
      const idx = m.index
      if (mask[idx]) continue
      if (m[0] === "." && (text[idx - 1] === "." || text[idx + 1] === ".")) continue
      let li = idx - 1
      while (li >= 0 && (text[li] === " " || text[li] === "\t")) li--
      let ri = idx + 1
      while (ri < text.length && (text[ri] === " " || text[ri] === "\t")) ri++
      const lch = li >= 0 ? text[li] : ""
      const rch = ri < text.length ? text[ri] : ""
      const prevHan = HAN.test(lch)
      const nextHan = HAN.test(rch)
      if (!prevHan && !(nextHan && !/[A-Za-zА-Яа-яЁё0-9]/.test(lch))) continue
      if (/\d/.test(lch) || /\d/.test(rch)) continue
      const start = li + 1 < idx ? li + 1 : idx
      const end = idx + 1 < ri ? ri : idx + 1
      if (isMasked(mask, start, end)) continue
      const replacement = ZH_PUNCT.get(m[0])
      push({
        kind: "punct",
        rule: "zh_punctuation",
        start,
        end,
        original: text.slice(start, end),
        replacement,
        candidates: [{ value: replacement }],
        ambiguous: true,
        note: m[0],
      })
    }
  }
  // 3. Лишние пробелы между иероглифами и вокруг полноширинной пунктуации.
  {
    const patterns = [
      /(?<=[\u3400-\u9fff\uf900-\ufaff])[ \t]+(?=[\u3400-\u9fff\uf900-\ufaff])/g,
      /(?<=[\u3400-\u9fff\uf900-\ufaff])[ \t]+(?=[，。；：！？、])/g,
      /([，。；：！？、])[ \t]+(?=[\u3400-\u9fff\uf900-\ufaff])/g,
    ]
    for (const re of patterns) {
      let m
      while ((m = re.exec(text))) {
        const start = m.index
        const end = start + m[0].length
        if (isMasked(mask, start, end)) continue
        const replacement = m[1] ? m[1] : ""
        push({
          kind: "space",
          rule: "zh_spacing",
          start: m[1] ? start : start,
          end: m[1] ? end : end,
          original: m[0],
          replacement,
          candidates: [{ value: replacement }],
          ambiguous: true,
        })
      }
    }
  }

  if (!zhWords || !zhWords.size) return

  // 4. Слова по словарю: повторы слов, разорванные пробелом слова, границы иероглифов.
  const runRe = /[\u3400-\u9fff\uf900-\ufaff]+/g
  let rm
  while ((rm = runRe.exec(text))) {
    const runStart = rm.index
    const run = rm[0]
    if (isMasked(mask, runStart, runStart + run.length)) continue
    const tokens = segmentChinese(run, zhWords)
    for (let i = 0; i + 1 < tokens.length; i++) {
      const a = tokens[i]
      const b = tokens[i + 1]
      if (a.word !== b.word) continue
      if (a.freq < 500) continue
      if (a.word.length < 2 && !ZH_REPEAT_FUNC.has(a.word)) continue
      push({
        kind: "repeat",
        rule: "repeated_word",
        start: runStart + a.start,
        end: runStart + b.end,
        original: run.slice(a.start, b.end),
        replacement: a.word,
        candidates: [{ value: a.word }],
        ambiguous: true,
      })
    }
  }

  // 5. Слово, разорванное пробелом: «我 们» -> «我们», «已 经» -> «已经».
  {
    const gapRe = /([\u3400-\u9fff\uf900-\ufaff]+)([ \t]+)(?=([\u3400-\u9fff\uf900-\ufaff]+))/g
    let gm
    while ((gm = gapRe.exec(text))) {
      const left = gm[1]
      const right = gm[3] || ""
      const leftStart = gm.index
      const rightStart = gm.index + left.length + gm[2].length
      if (isMasked(mask, leftStart, rightStart + Math.min(3, right.length))) continue
      let best = null
      for (let aLen = Math.min(3, left.length); aLen >= 1 && !best; aLen--) {
        for (let bLen = Math.min(3, right.length); bLen >= 1; bLen--) {
          if (aLen + bLen < 2 || aLen + bLen > 6) continue
          const candidate = left.slice(left.length - aLen) + right.slice(0, bLen)
          const f = Number(zhWords.get(candidate)) || 0
          if (f < 800) continue
          if (aLen > 1 && bLen > 1 && f < 3000) continue
          best = {
            start: leftStart + left.length - aLen,
            end: rightStart + bLen,
            value: candidate,
            freq: f,
          }
          break
        }
      }
      if (!best) continue
      push({
        kind: "join",
        rule: "word_join",
        start: best.start,
        end: best.end,
        original: text.slice(best.start, best.end),
        replacement: best.value,
        candidates: [{ value: best.value }],
        ambiguous: true,
      })
    }
  }
}

export function analyze(text, options = {}) {
  const source = typeof text === "string" ? text : ""
  const clipped = source.length > MAX_TEXT ? source.slice(0, MAX_TEXT) : source
  const spell = options.spell || null
  const freq = options.freq || null
  const commonEn = options.commonEn || null
  const spellEn = options.spellEn || null
  const enExtra = new Set()
  if (options.enExtraWords && typeof options.enExtraWords[Symbol.iterator] === "function") {
    for (const w of options.enExtraWords) {
      const s = String(w == null ? "" : w).trim().toLowerCase()
      if (s) enExtra.add(s)
    }
  }
  const zhWords = options.zhWords instanceof Map ? options.zhWords : null
  const zhTypos = options.zhTypos instanceof Map ? options.zhTypos : null
  const maxIssues = Math.max(1, Math.min(200, Number.isFinite(Number(options.maxIssues)) ? Math.floor(Number(options.maxIssues)) : DEFAULT_MAX_ISSUES))
  const extra = new Set()
  for (const w of DEFAULT_WORDS) extra.add(w)
  if (Array.isArray(options.extraWords)) {
    for (const w of options.extraWords) {
      const s = String(w == null ? "" : w).trim().toLowerCase()
      if (s) extra.add(s)
    }
  }
  for (const w of extra) if (LAT_WORD.test(w)) enExtra.add(w)
  // Пользовательские замены: [{ from, to }] (слово целиком, без пробелов в from).
  const custom = new Map()
  if (Array.isArray(options.customFixes)) {
    for (const f of options.customFixes) {
      if (!f || typeof f !== "object") continue
      const from = String(f.from == null ? "" : f.from).trim().toLowerCase()
      const to = String(f.to == null ? "" : f.to).trim()
      if (!from || !to || from.length > 64 || to.length > 64 || /\s/.test(from)) continue
      if (!custom.has(from)) custom.set(from, to)
      if (custom.size >= 100) break
    }
  }
  const mask = buildMask(clipped)
  const issues = []
  const seenKeys = new Set()
  function push(issue) {
    if (issue.start < 0 || issue.end > clipped.length || issue.start > issue.end) return
    const key = `${issue.start}:${issue.end}:${issue.replacement}`
    if (seenKeys.has(key)) return
    seenKeys.add(key)
    issues.push(issue)
  }

  // Токены: слова, включая дефисные («что-то», «по-моему») — их нельзя разрывать на союз + частицу.
  // Слова с цифрами и подчёркиваниями — идентификаторы, для проверки орфографии они не разбираются.
  const tokens = []
  {
    const re = /[A-Za-zА-Яа-яЁё0-9_]+(?:-[A-Za-zА-Яа-яЁё0-9_]+)*/g
    let m
    while ((m = re.exec(clipped))) {
      if (mask[m.index]) continue
      if (/[\d_]/.test(m[0])) continue
      if (!CYR.test(m[0]) && !LAT.test(m[0])) continue
      tokens.push({ start: m.index, end: m.index + m[0].length, text: m[0], lower: m[0].toLowerCase() })
      if (tokens.length > 4000) break
    }
  }
  // Пользовательские замены применяются к целым словам до остальных правил.
  const customTokens = new Set()
  if (custom.size) {
    for (const t of tokens) {
      const to = custom.get(t.lower)
      if (!to) continue
      customTokens.add(t.start)
      push({
        kind: "custom",
        rule: "custom_fix",
        start: t.start,
        end: t.end,
        original: t.text,
        replacement: to,
        candidates: [{ value: to }],
        ambiguous: false,
        note: "custom",
      })
    }
  }
  // Части дефисных слов проверяются по отдельности (что-то -> «что» + «то»), каждая со своими смещениями.
  const words = []
  for (const t of tokens) {
    if (!t.text.includes("-")) {
      words.push({ ...t, custom: customTokens.has(t.start) })
      continue
    }
    let offset = 0
    for (const part of t.text.split("-")) {
      const start = t.start + offset
      if (part) {
        words.push({ start, end: start + part.length, text: part, lower: part.toLowerCase(), custom: customTokens.has(t.start) })
      }
      offset += part.length + 1
    }
  }

  function prevTokenLower(pos) {
    let lo = 0
    let hi = tokens.length - 1
    let ans = ""
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      const t = tokens[mid]
      if (t.end <= pos) {
        ans = t.lower
        lo = mid + 1
      } else hi = mid - 1
    }
    return ans
  }

  // 1. Опечатки, раскладка, смешанные раскладки.
  const cache = new Map()
  for (const w of words) {
    if (w.text.includes("-") || w.custom) continue
    const raw = w.text
    const hasCyr = CYR.test(raw)
    const hasLat = LAT.test(raw)
    if (hasCyr && hasLat) {
      const fixed = fixHomoglyphs(raw)
      if (fixed !== raw && CYR_WORD.test(fixed) && isCorrect(spell, fixed.toLowerCase())) {
        const value = applyCase(raw, fixed)
        push({
          kind: "layout",
          rule: "mixed_layout",
          start: w.start,
          end: w.end,
          original: raw,
          replacement: value,
          candidates: [{ value }],
          ambiguous: false,
        })
      }
      continue
    }
    if (hasCyr) {
      if (raw.length < 3 || raw.length > 28) continue
      if (raw === raw.toUpperCase() && raw.length <= 6) continue // аббревиатуры (ИИ, ВПН…)
      if (extra.has(w.lower)) continue
      if (isCorrect(spell, w.lower)) continue
      const brand = brandHint(w.lower)
      if (brand) {
        push({
          kind: "brand",
          rule: "brand_translit",
          start: w.start,
          end: w.end,
          original: raw,
          replacement: brand,
          candidates: [{ value: brand }],
          ambiguous: false,
          note: brand,
        })
        continue
      }
      const fused = FUSED_FIXES.get(w.lower)
      if (fused) {
        const candidates = [{ value: applyCase(raw, fused.value) }]
        for (const extraValue of fused.extra || []) {
          candidates.push({ value: applyCase(raw, extraValue) })
        }
        push({
          kind: "split",
          rule: "fused_phrase",
          start: w.start,
          end: w.end,
          original: raw,
          replacement: candidates[0].value,
          candidates,
          ambiguous: !!fused.ambiguous,
        })
        continue
      }
      const prevLower = prevTokenLower(w.start)
      const cacheKey = w.lower + "|" + prevLower
      let ranked = cache.get(cacheKey)
      if (ranked === undefined) {
        ranked = spell ? computeCyrillicCandidates(spell, w.lower, freq, prevLower) : []
        cache.set(cacheKey, ranked)
      }
      if (!ranked.length) continue
      const top = ranked[0]
      const candidates = ranked.slice(0, 8).map((c) => ({ value: applyCase(raw, c.value), score: round2(c.score) }))
      const second = ranked[1]
      const topIsSplit = /\s/.test(top.value)
      const ambiguous = topIsSplit || (!!second && second.score - top.score < 0.35) || top.dist > 1.7
      push({
        kind: topIsSplit ? "split" : "typo",
        rule: topIsSplit ? "word_split" : "spelling",
        start: w.start,
        end: w.end,
        original: raw,
        replacement: candidates[0].value,
        candidates,
        ambiguous,
      })
      continue
    }
    if (hasLat) {
      if (raw.length < 3 || raw.length > 24) continue
      if (/[a-z][A-Z]/.test(raw)) continue // camelCase/PascalCase идентификаторы
      const prevCh = w.start > 0 ? clipped[w.start - 1] : ""
      const nextCh = w.end < clipped.length ? clipped[w.end] : ""
      const contraction =
        ((prevCh === "'" || prevCh === "’") && /[A-Za-z]/.test(clipped[w.start - 2] || "")) ||
        ((nextCh === "'" || nextCh === "’") && /[A-Za-z]/.test(clipped[w.end + 1] || ""))
      if (contraction) continue // don't, user's, John's
      if (raw === raw.toUpperCase() && raw.length <= 5) continue // аббревиатуры (API, JSON…)
      if (commonEn && commonEn.has(w.lower)) continue
      // Английская раскладка вместо русской: «ghbdtn» -> «привет».
      const ru = enToRu(w.lower)
      if (CYR_WORD.test(ru) && ru.length >= 4 && isCorrect(spell, ru)) {
        const value = applyCase(raw, ru)
        push({
          kind: "layout",
          rule: "en_layout",
          start: w.start,
          end: w.end,
          original: raw,
          replacement: value,
          candidates: [{ value }],
          ambiguous: false,
        })
        continue
      }
      if (raw === raw.toUpperCase()) continue // длинные аббревиатуры/код
      if (!spellEn || isEnglishCorrect(spellEn, enExtra, commonEn, w.lower)) continue
      const rankedEn = computeEnglishCandidates(spellEn, w.lower, commonEn)
      if (!rankedEn.length) continue
      const enCandidates = rankedEn.slice(0, 8).map((c) => ({ value: applyCase(raw, c.value), score: round2(c.score) }))
      const enSecond = rankedEn[1]
      const enAmbiguous = (!!enSecond && enSecond.score - rankedEn[0].score < 0.3) || rankedEn[0].dist > 1.2
      push({
        kind: "typo",
        rule: "en_spelling",
        start: w.start,
        end: w.end,
        original: raw,
        replacement: enCandidates[0].value,
        candidates: enCandidates,
        ambiguous: enAmbiguous,
      })
    }
  }

  // 2. Русская раскладка вместо английской: «руддщ» -> «hello».
  for (const w of words) {
    if (w.custom) continue
    if (!CYR_WORD.test(w.text)) continue
    if (w.text.length < 4 || w.text.length > 20) continue
    if (extra.has(w.lower)) continue
    if (isCorrect(spell, w.lower)) continue
    const en = ruToEn(w.lower)
    if (LAT_WORD.test(en) && commonEn && commonEn.has(en)) {
      const value = applyCase(w.text, en)
      push({
        kind: "layout",
        rule: "ru_layout",
        start: w.start,
        end: w.end,
        original: w.text,
        replacement: value,
        candidates: [{ value }],
        ambiguous: false,
      })
    }
  }

  // 2б. «-тся» / «-ться»: «должна появится» -> «должна появиться», «он учиться» -> «он учится».
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i]
    const prev = tokens[i - 1]
    if (customTokens.has(t.start) || mask[t.start]) continue
    if (t.text.includes("-") || !CYR_WORD.test(t.text) || t.lower.length < 4) continue
    if (!/^[ \t\n]+$/.test(clipped.slice(prev.end, t.start))) continue
    if (t.lower.endsWith("тся") && INFINITIVE_PREV.has(prev.lower)) {
      const lowerRep = t.lower.slice(0, -3) + "ться"
      push({
        kind: "grammar",
        rule: "tsya_infinitive",
        start: t.start,
        end: t.end,
        original: t.text,
        replacement: applyCase(t.text, lowerRep),
        candidates: [{ value: applyCase(t.text, lowerRep) }],
        ambiguous: false,
        note: "ться",
      })
    } else if (t.lower.endsWith("ться") && THIRD_PERSON_PREV.has(prev.lower)) {
      const lowerRep = t.lower.slice(0, -4) + "тся"
      push({
        kind: "grammar",
        rule: "tsya_third_person",
        start: t.start,
        end: t.end,
        original: t.text,
        replacement: applyCase(t.text, lowerRep),
        candidates: [{ value: applyCase(t.text, lowerRep) }],
        ambiguous: false,
        note: "тся",
      })
    }
  }

  // 3. Слитные/раздельные слова и повторы (по соседним словам).
  const joinRanges = []
  for (let i = 0; i + 1 < tokens.length; i++) {
    const a = tokens[i]
    const b = tokens[i + 1]
    if (customTokens.has(a.start) || customTokens.has(b.start)) continue
    if (b.start - a.end !== 1 || clipped[a.end] !== " ") continue
    if (!CYR.test(a.text) && !LAT.test(a.text)) continue
    if (!CYR.test(b.text) && !LAT.test(b.text)) continue
    if (a.text.length < 2 || b.text.length < 2) continue

    // Повтор слова: «это это», «the the».
    if (a.lower === b.lower && a.lower.length >= 2 && !mask[a.start]) {
      const value = a.text
      const isFunc = FUNC_WORDS.has(a.lower) || EN_FUNC_WORDS.has(a.lower)
      push({
        kind: "repeat",
        rule: "repeated_word",
        start: a.start,
        end: b.end,
        original: clipped.slice(a.start, b.end),
        replacement: value,
        candidates: [{ value }],
        ambiguous: EMPHASIS_WORDS.has(a.lower) || !isFunc,
      })
      continue
    }
    if (a.text.includes("-") || b.text.includes("-")) continue
    if (!CYR_WORD.test(a.text) || !CYR_WORD.test(b.text)) continue

    // Слипшиеся слова: «исправл ение» -> «исправление» (хотя бы одно слово само по себе не словарное).
    const aOk = isCorrect(spell, a.lower)
    const bOk = isCorrect(spell, b.lower)
    if (aOk && bOk) continue
    const joined = a.lower + b.lower
    if (joined.length < 4 || joined.length > 24) continue
    if (!isCorrect(spell, joined)) continue
    const f = freq ? Number(freq.get(joined)) || 0 : 0
    if (!f && joined.length < 7) continue
    const value = applyCase(a.text, joined)
    joinRanges.push({ start: a.start, end: b.end })
    push({
      kind: "join",
      rule: "word_join",
      start: a.start,
      end: b.end,
      original: clipped.slice(a.start, b.end),
      replacement: value,
      candidates: [{ value }],
      ambiguous: true,
    })
  }
  // Если слово разорвано пробелом («исправл ение»), части по отдельности не проверяем:
  // богатый словарь может подсказать для них ложные замены, которые конфликтуют со склейкой.
  if (joinRanges.length) {
    for (let i = issues.length - 1; i >= 0; i--) {
      const it = issues[i]
      if (it.rule === "word_join") continue
      if (joinRanges.some((r) => it.start >= r.start && it.end <= r.end)) issues.splice(i, 1)
    }
  }

  // 3а. Фразы с перепутанными пробелами: «ка к-то та кможн обыло» -> «как-то так можно было».
  {
    const phraseRanges = []
    const canPhraseToken = (t) =>
      !!t && !customTokens.has(t.start) && !custom.has(t.lower) && !mask[t.start] && CYR.test(t.text) && !/[\d_]/.test(t.text)
    const tokenGood = (t) => phraseTokenGood(spell, extra, t, freq)
    const overlapsJoin = (start, end) => joinRanges.some((r) => start < r.end && end > r.start)
    const tryRun = (run) => {
      if (run.length < 2 || run.length > 8) return null
      const start = run[0].start
      const end = run[run.length - 1].end
      if (end - start > 40) return null
      if (overlapsJoin(start, end)) return null
      if (run.some((t) => !canPhraseToken(t))) return null
      if (!run.some((t) => !tokenGood(t))) return null
      const compact = run.map((t) => t.lower).join("")
      if (compact.length < 4 || compact.length > 40) return null
      const seg = segmentSpacedPhrase(compact, spell, extra, freq)
      if (!seg || !seg.words.length) return null
      const original = clipped.slice(start, end)
      const lowerCandidate = seg.words.join(" ")
      if (lowerCandidate === original.toLowerCase()) return null
      const value = applyCase(original, lowerCandidate)
      if (value === original) return null
      // Фраза должна менять хотя бы один исходный пробел между словами, а не только делить одно слово.
      const oldBounds = new Set()
      let acc = 0
      for (let k = 0; k < run.length - 1; k++) {
        acc += run[k].lower.length
        oldBounds.add(acc)
      }
      const newBounds = new Set()
      acc = 0
      for (let k = 0; k < seg.words.length - 1; k++) {
        acc += seg.words[k].length
        newBounds.add(acc)
      }
      if ([...oldBounds].every((b) => newBounds.has(b))) return null
      return {
        kind: "space",
        rule: "phrase_spacing",
        start,
        end,
        original,
        replacement: value,
        candidates: [{ value }],
        ambiguous: seg.ways > 1,
      }
    }
    // Группы соседних кириллических слов через пробелы/табы без переносов и знаков.
    let gi = 0
    while (gi < tokens.length) {
      const group = [tokens[gi]]
      let gj = gi + 1
      while (gj < tokens.length) {
        const prev = group[group.length - 1]
        const next = tokens[gj]
        const gap = clipped.slice(prev.end, next.start)
        if (!/^[ \t]+$/.test(gap)) break
        if (!canPhraseToken(prev) || !canPhraseToken(next)) break
        group.push(next)
        gj++
      }
      if (group.length >= 2) {
        const suspects = []
        for (let k = 0; k < group.length; k++) if (!tokenGood(group[k])) suspects.push(k)
        let sk = 0
        while (sk < suspects.length) {
          const s = suspects[sk]
          let e = s
          while (sk + 1 < suspects.length && suspects[sk + 1] - s < 5 && suspects[sk + 1] - e <= 3) {
            e = suspects[sk + 1]
            sk++
          }
          let wLo = Math.max(0, s - 1)
          let wHi = Math.min(group.length, e + 2)
          if (wHi - wLo > 8) {
            if (e - wLo < wHi - s) wHi = Math.min(group.length, wLo + 8)
            else wLo = Math.max(0, wHi - 8)
          }
          const win = group.slice(wLo, wHi)
          if (win.length >= 2 && win[win.length - 1].end - win[0].start <= 40) {
            const issue = tryRun(win)
            if (issue) {
              phraseRanges.push({ start: issue.start, end: issue.end })
              push(issue)
            }
          }
          sk++
        }
      }
      gi = gj
    }
    if (phraseRanges.length) {
      for (let i = issues.length - 1; i >= 0; i--) {
        const it = issues[i]
        if (it.rule === "phrase_spacing") continue
        if (phraseRanges.some((r) => it.start >= r.start && it.end <= r.end)) issues.splice(i, 1)
      }
    }
  }

  // 3в. Китайский текст: пунктуация, пробелы, словарь jieba (повторы/разорванные слова) и частые опечатки.
  addChineseIssues(clipped, mask, push, { zhWords, zhTypos })

  // 3б. Внешние проверки (плагины проверки словарей/правил): check(text) -> issue[].
  if (Array.isArray(options.checkers)) {
    for (const checker of options.checkers) {
      const fn = typeof checker === "function" ? checker : checker && checker.check
      if (typeof fn !== "function") continue
      const checkerId = String((checker && checker.id) || "checker").slice(0, 80)
      let rawList = null
      try {
        rawList = fn(clipped)
      } catch {
        rawList = null
      }
      const list = Array.isArray(rawList) ? rawList : rawList && Array.isArray(rawList.issues) ? rawList.issues : []
      for (const item of list.slice(0, 100)) {
        if (!item || typeof item !== "object") continue
        const start = Number(item.start)
        const end = Number(item.end)
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > clipped.length) continue
        if (isMasked(mask, Math.min(start, clipped.length - 1), Math.max(end, start + 1))) continue
        const original = typeof item.original === "string" ? item.original : clipped.slice(start, end)
        if (clipped.slice(start, end) !== original) continue
        const rawCands = Array.isArray(item.candidates) ? item.candidates : []
        const candidates = []
        for (const c of rawCands.slice(0, 8)) {
          const v = typeof c === "string" ? c : c && c.value !== undefined ? String(c.value) : ""
          if (v.length > 300) continue
          candidates.push({ value: v })
        }
        const replacementRaw = item.replacement == null ? "" : String(item.replacement).slice(0, 300)
        const replacement = replacementRaw || (candidates[0] ? candidates[0].value : "")
        if (!original && !replacement) continue
        push({
          kind: "external",
          rule: typeof item.rule === "string" && item.rule ? item.rule.slice(0, 40) : "external_check",
          start,
          end,
          original,
          replacement,
          candidates: candidates.length ? candidates : [{ value: replacement }],
          ambiguous: item.ambiguous !== false,
          note: typeof item.note === "string" ? item.note.slice(0, 120) : checkerId,
        })
      }
    }
  }

  // 4. Пробелы и пунктуация.
  addPunctuationIssues(clipped, mask, tokens, push)

  // Сортировка по позиции, назначение id, ограничение количества.
  issues.sort((x, y) => x.start - y.start || x.end - y.end || String(x.rule).localeCompare(String(y.rule)))
  const limited = issues.slice(0, maxIssues).map((it, idx) => ({
    id: "i" + (idx + 1),
    kind: it.kind,
    rule: it.rule,
    start: it.start,
    end: it.end,
    original: it.original,
    replacement: it.replacement,
    candidates: it.candidates && it.candidates.length ? it.candidates : [{ value: it.replacement }],
    ambiguous: !!it.ambiguous,
    note: it.note || "",
  }))
  const counts = {}
  for (const it of limited) counts[it.kind] = (counts[it.kind] || 0) + 1
  return {
    issues: limited,
    counts,
    truncated: source.length > MAX_TEXT,
    chars: clipped.length,
    total: issues.length,
  }
}

/** Применяет одну правку к тексту; возвращает новый текст или null, если правка устарела. */
export function applyOne(text, issue, value) {
  if (!issue || typeof text !== "string") return null
  const replacement = value === undefined ? issue.replacement : value
  if (text.slice(issue.start, issue.end) !== issue.original) return null
  return text.slice(0, issue.start) + replacement + text.slice(issue.end)
}

/**
 * Применяет набор правок (по умолчанию только уверенные). Правки применяются справа налево;
 * пересекающиеся/устаревшие пропускаются. Возвращает { text, applied, skipped }.
 */
export function applyIssues(text, issues, options = {}) {
  const includeAmbiguous = options.includeAmbiguous === true
  const chosen = options.chosen && typeof options.chosen === "object" ? options.chosen : null
  const list = (Array.isArray(issues) ? issues : [])
    .filter((it) => it && (includeAmbiguous || !it.ambiguous))
    .slice()
    .sort((a, b) => b.start - a.start || b.end - a.end)
  let out = String(text)
  let applied = 0
  let skipped = 0
  let lastStart = Infinity
  const items = []
  for (const it of list) {
    if (it.end > lastStart) {
      skipped++
      continue
    }
    if (out.slice(it.start, it.end) !== it.original) {
      skipped++
      continue
    }
    let value = it.replacement
    if (chosen && chosen[it.id] !== undefined) {
      const idx = Number(chosen[it.id])
      if (Number.isInteger(idx) && idx >= 0 && idx < it.candidates.length) value = it.candidates[idx].value
    }
    items.push({ original: it.original, value, rule: it.rule, kind: it.kind, start: it.start, end: it.end })
    out = out.slice(0, it.start) + value + out.slice(it.end)
    lastStart = it.start
    applied++
  }
  return { text: out, applied, skipped, items }
}

/**
 * Автоисправление перед отправкой: до двух проходов «анализ → применить правки» (уверенные и, по флагу,
 * спорные). Возвращает { text, applied, changes, remaining, issues }; remaining > 0 значит, что после
 * автоисправления находки остались (тогда сервер может заблокировать отправку, если это не разрешено).
 */
export function fixPromptForSend(text, analyzeFn, options = {}) {
  const source = String(text == null ? "" : text)
  if (typeof analyzeFn !== "function") return { text: source, applied: 0, changes: [], remaining: 0, issues: [] }
  const autoFix = options.autoFix === true
  const includeAmbiguous = options.includeAmbiguous === true
  const maxPasses = Number.isFinite(Number(options.maxPasses)) ? Math.max(1, Math.min(3, Math.floor(Number(options.maxPasses)))) : 2
  const maxIssues = Number.isFinite(Number(options.maxIssues)) ? Math.max(1, Math.floor(Number(options.maxIssues))) : 80
  let cur = source
  let applied = 0
  const changes = []
  const run = (t) => analyzeFn(t, { maxIssues }) || { issues: [] }
  let res = run(cur)
  if (autoFix) {
    for (let pass = 0; pass < maxPasses && res.issues && res.issues.length; pass++) {
      const r = applyIssues(cur, res.issues, { includeAmbiguous })
      if (!r.applied) break
      cur = r.text
      applied += r.applied
      for (const it of r.items) {
        if (changes.length < 40) changes.push(it)
      }
      res = run(cur)
    }
  }
  const issues = Array.isArray(res.issues) ? res.issues : []
  return { text: cur, applied, changes, remaining: issues.length, issues }
}

export const RULES = Object.freeze({
  spelling: "spelling",
  en_spelling: "en_spelling",
  zh_typo: "zh_typo",
  zh_punctuation: "zh_punctuation",
  zh_spacing: "zh_spacing",
  word_split: "word_split",
  word_join: "word_join",
  en_layout: "en_layout",
  ru_layout: "ru_layout",
  mixed_layout: "mixed_layout",
  brand_translit: "brand_translit",
  custom_fix: "custom_fix",
  tsya_infinitive: "tsya_infinitive",
  tsya_third_person: "tsya_third_person",
  space_before_punct: "space_before_punct",
  space_after_punct: "space_after_punct",
  comma_before_conjunction: "comma_before_conjunction",
  intro_word: "intro_word",
  repeated_word: "repeated_word",
  phrase_spacing: "phrase_spacing",
  external_check: "external_check",
})
