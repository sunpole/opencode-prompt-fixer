// Чистый модуль без импортов, сети и процессов: порядок моделей для ИИ-помощника
// и перебор моделей с запасным вариантом при лимитах, недоступности и ошибках.
//
// Правило выбора (0.9.0):
//   1) текущая модель из поля ввода (если её нет — модель по умолчанию OpenCode);
//   2) платные модели OpenCode (opencode-go, затем платные opencode);
//   3) лучшая подходящая бесплатная модель среди подключённых провайдеров;
//   4) остальные подключённые модели: сначала Command Code, затем другие (не VPN-зависимые),
//      потом провайдеры, которым обычно нужен VPN (OpenAI/ChatGPT, Google, Anthropic).
// При ошибке «лимит» на уровне провайдера (OpenCode free limit, OpenCode Go usage limit, гео-блок)
// остальные модели того же класса провайдера пропускаются, чтобы не тратить время впустую.

export const MODEL_FALLBACK_VERSION = 1

const MIN_CONTEXT_TOKENS = 8192

// Провайдеры, которым в регионе пользователя часто нужен VPN (ChatGPT/OpenAI, Google, Anthropic).
const VPN_PRONE_PROVIDERS = new Set(["openai", "chatgpt", "google", "anthropic"])
const OPENCODE_PAID_PROVIDERS = ["opencode-go", "opencode"]

// Семейства моделей, подходящие для правки/переписывания текста: сначала сильные универсальные,
// затем остальные. Индекс используется только как бонус к оценке пригодности.
const FAMILY_PRIORITY = [
  "deepseek-v4.1-flash",
  "deepseek",
  "gpt",
  "gemini",
  "claude",
  "qwen",
  "kimi",
  "glm",
  "mimo",
  "muse",
  "flint",
  "hy4",
  "iceman",
  "nemotron",
  "beam",
  "big-pickle",
  "crux",
  "glyph",
]

const GEO_PATTERNS = [
  /location is not supported/i,
  /unsupported[_ ]country/i,
  /country,? region,? or territory/i,
  /not (?:available|supported) in (?:your|this) (?:country|region)/i,
  /(?:country|region).{0,24}not supported/i,
  /territory is not supported/i,
  /geo[-\s]?block/i,
]

const LIMIT_PATTERNS = [
  /free usage limit/i,
  /usage limit reached/i,
  /rate[ _-]?limit/i,
  /too many requests/i,
  /insufficient[ _]?quota/i,
  /\bquota\b/i,
  /limit (?:has been )?(?:reached|exceeded)/i,
  /exceeded (?:your|the) (?:current )?quota/i,
  /out of credits?/i,
  /insufficient (?:credits?|balance)/i,
  /credit balance/i,
  /billing/i,
  /\b429\b/,
  /\b402\b/,
]

const PLAN_PATTERNS = [
  /model_not_in_plan/i,
  /not in (?:your |the )?plan/i,
  /available in .+ plans?/i,
  /plan and above/i,
]

const UNAVAILABLE_PATTERNS = [
  /model not found/i,
  /generation credentials are unavailable/i,
  /credentials? (?:are |is )?unavailable/i,
  /model (?:is )?unavailable/i,
  /not available for (?:this|your) (?:account|plan)/i,
  /api unavailable/i,
  /service unavailable/i,
]

const NETWORK_PATTERNS = [
  /fetch failed/i,
  /econnrefused|econnreset|enotfound|etimedout|eai_again/i,
  /network|socket|tls|certificate|dns/i,
  /connection (?:refused|reset|closed|error)/i,
  /unable to connect/i,
]

const TIMEOUT_PATTERNS = [/timeout/i, /timed out/i, /\babort(?:ed)?\b/i]

function lower(value) {
  return String(value == null ? "" : value).toLowerCase()
}

/** Короткий текст ошибки без стека; для логов и ответа GUI. */
export function errorMessage(error) {
  if (error == null) return ""
  if (typeof error === "string") return error.trim().slice(0, 600)
  if (typeof error === "object") {
    const parts = []
    const msg = typeof error.message === "string" ? error.message.trim() : ""
    if (msg) parts.push(msg)
    else if (typeof error.error === "string" && error.error.trim()) parts.push(error.error.trim())
    const reason = typeof error.reason === "string" ? error.reason.trim() : ""
    if (reason && !parts.join(" ").toLowerCase().includes(reason.toLowerCase())) parts.push(reason)
    if (!parts.length && typeof error._tag === "string" && error._tag) parts.push(error._tag)
    if (!parts.length && typeof error.code === "string" && error.code) parts.push(error.code)
    if (parts.length) return parts.join(": ").slice(0, 600)
    try {
      return JSON.stringify(error).slice(0, 600)
    } catch {
      /* ignore */
    }
  }
  return String(error).slice(0, 600)
}

function errorStatus(error) {
  if (!error || typeof error !== "object") return 0
  const candidates = [
    error.status,
    error.statusCode,
    error.response && error.response.status,
    error.data && error.data.status,
    error.cause && error.cause.status,
  ]
  for (const value of candidates) {
    const n = Number(value)
    if (Number.isInteger(n) && n >= 100 && n < 600) return n
  }
  return 0
}

export function isVpnProneProvider(providerID) {
  return VPN_PRONE_PROVIDERS.has(lower(providerID))
}

/**
 * Классификация ошибки модели:
 *   kind: "geo" | "limit" | "plan" | "unavailable" | "timeout" | "network" | "auth" | "empty" | "other"
 *   providerWide: ошибка относится ко всему провайдеру (или всему его классу: платные/бесплатные)
 *   vpnHint: стоит показать пользователю подсказку включить VPN и повторить
 */
export function classifyModelError(error, providerID = "") {
  const message = errorMessage(error)
  const text = lower(message)
  const provider = lower(providerID)
  const status = errorStatus(error)
  const name = error && typeof error === "object" ? lower(error.name) : ""
  const vpnProvider = isVpnProneProvider(provider)
  const make = (kind, extra = {}) => ({
    kind,
    providerWide: !!extra.providerWide,
    vpnHint: !!extra.vpnHint,
    status,
    message,
  })

  if (GEO_PATTERNS.some((re) => re.test(text)) || /unsupported_country/.test(text)) {
    return make("geo", { providerWide: true, vpnHint: true })
  }

  if (/empty model answer/i.test(text)) {
    return make("empty")
  }

  const isLimit = LIMIT_PATTERNS.some((re) => re.test(text)) || status === 429 || status === 402
  if (isLimit) {
    const freeLimit = provider === "opencode" && /free usage limit/i.test(text)
    const goLimit = provider === "opencode-go" && /opencode go/i.test(text) && /limit/i.test(text)
    const quota = /insufficient[ _]?quota|out of credits?|credit balance/i.test(text)
    return make("limit", { providerWide: freeLimit || goLimit || quota })
  }

  if (PLAN_PATTERNS.some((re) => re.test(text))) {
    return make("plan")
  }

  if (UNAVAILABLE_PATTERNS.some((re) => re.test(text)) || status === 404 || status === 503) {
    const providerWide = /generation credentials are unavailable|service unavailable/i.test(text) || status === 503
    return make("unavailable", { providerWide, vpnHint: vpnProvider })
  }

  if (name.includes("timeout") || TIMEOUT_PATTERNS.some((re) => re.test(text))) {
    return make("timeout", { vpnHint: vpnProvider })
  }

  if (NETWORK_PATTERNS.some((re) => re.test(text))) {
    return make("network", { vpnHint: vpnProvider })
  }

  if (status === 401 || status === 403) {
    return make("auth")
  }

  return make("other", { vpnHint: vpnProvider && status >= 500 })
}

/** Бесплатная ли модель: есть тариф стоимости и все цены нулевые, либо явная метка free. */
export function isFreeModel(model) {
  if (!model || typeof model !== "object") return false
  const cost = Array.isArray(model.cost) ? model.cost : []
  if (cost.length > 0) {
    return cost.every((tier) => {
      if (!tier || typeof tier !== "object") return false
      const cache = tier.cache && typeof tier.cache === "object" ? tier.cache : {}
      const values = [tier.input, tier.output, cache.read, cache.write]
      return values.every((n) => Number(n) === 0)
    })
  }
  const id = lower(model.id || model.modelID)
  if (/(?::free|-free\b|_free\b)/.test(id)) return true
  return /\bfree\b/i.test(String(model.name || ""))
}

/** Подходит ли модель для текстовой задачи ИИ-помощника (чат, текст на входе и выходе, не устарела). */
export function isSuitableModel(model) {
  if (!model || typeof model !== "object") return false
  const providerID = String(model.providerID || "").trim()
  const id = String(model.id || "").trim()
  if (!providerID || !id) return false
  if (model.enabled === false) return false
  if (model.status === "deprecated") return false
  if (model.type && model.type !== "chat") return false
  const cap = model.capabilities && typeof model.capabilities === "object" ? model.capabilities : null
  if (cap) {
    if (Array.isArray(cap.output) && cap.output.length && !cap.output.includes("text")) return false
    if (Array.isArray(cap.input) && cap.input.length && !cap.input.includes("text")) return false
  }
  const context = model.limit && Number(model.limit.context)
  if (Number.isFinite(context) && context > 0 && context < MIN_CONTEXT_TOKENS) return false
  return true
}

/** Минимальная цена (input + output, $ за 1M токенов) по тарифам модели; 0 если тарифов нет. */
export function modelCostValue(model) {
  const cost = model && Array.isArray(model.cost) ? model.cost : []
  let best = Infinity
  for (const tier of cost) {
    if (!tier || typeof tier !== "object") continue
    const sum = Number(tier.input || 0) + Number(tier.output || 0)
    if (Number.isFinite(sum) && sum >= 0 && sum < best) best = sum
  }
  return best === Infinity ? 0 : best
}

/** Оценка пригодности модели для правки/переписывания промпта (больше — лучше). */
export function suitabilityScore(model) {
  if (!model || typeof model !== "object") return -Infinity
  const id = lower(model.id)
  const text = [model.family, model.id, model.name].filter(Boolean).join(" ").toLowerCase()
  let rank = FAMILY_PRIORITY.findIndex((key) => text.includes(key))
  if (rank < 0) rank = FAMILY_PRIORITY.length
  let score = 60 - Math.min(rank, 12) * 4
  const status = lower(model.status || "active")
  if (status === "active") score += 20
  else if (status === "beta") score += 8
  else if (status === "alpha") score += 2
  if (/(flash|mini|haiku|lightning|lite|nano)/.test(text)) score += 10
  if (/[-_](?:fast|ultrafast|turbo|speed)$/.test(id)) score -= 2
  const cost = modelCostValue(model)
  if (cost > 0) score -= Math.min(24, cost * 3)
  const context = Number(model.limit && model.limit.context) || 0
  if (context >= 200000) score += 8
  else if (context >= 64000) score += 5
  else if (context >= 32000) score += 3
  if (model.experimental && model.experimental.promotion) score += 2
  return score
}

function compareModels(a, b) {
  const score = suitabilityScore(b) - suitabilityScore(a)
  if (score !== 0) return score
  const cost = modelCostValue(a) - modelCostValue(b)
  if (cost !== 0) return cost
  const ctxA = Number(a.limit && a.limit.context) || 0
  const ctxB = Number(b.limit && b.limit.context) || 0
  if (ctxA !== ctxB) return ctxB - ctxA
  const p = String(a.providerID || "").localeCompare(String(b.providerID || ""))
  if (p !== 0) return p
  return String(a.id || "").localeCompare(String(b.id || ""))
}

function providerRankFree(providerID) {
  const p = lower(providerID)
  if (p === "opencode") return 0
  if (p === "opencode-go") return 1
  if (p === "commandcode") return 2
  if (VPN_PRONE_PROVIDERS.has(p)) return 9
  return 3
}

function providerRankConnected(providerID) {
  const p = lower(providerID)
  if (p === "commandcode") return 0
  if (VPN_PRONE_PROVIDERS.has(p)) return 9
  return 1
}

function normalizeRequestedModel(input) {
  if (!input || typeof input !== "object") return null
  const providerID = String(input.providerID || "").trim().slice(0, 120)
  const id = String(input.id || "").trim().slice(0, 200)
  if (!providerID || !id) return null
  const variant = input.variant != null && String(input.variant).trim() ? String(input.variant).trim().slice(0, 120) : undefined
  return variant ? { providerID, id, variant } : { providerID, id }
}

function guessFreeRef(providerID, id) {
  const p = lower(providerID)
  if (p === "opencode") return true
  return /(?::free|-free\b|_free\b)/.test(lower(id))
}

function modelKey(providerID, id) {
  return String(providerID || "") + "\u0000" + String(id || "")
}

/** Подпись модели для интерфейса и логов: providerID/id. */
export function formatModelLabel(model) {
  if (!model || typeof model !== "object") return "default"
  const providerID = String(model.providerID || "").trim()
  const id = String(model.id || "").trim()
  if (!providerID || !id) return "default"
  return providerID + "/" + id
}

function candidateFromModel(model, group) {
  const providerID = String(model.providerID)
  const id = String(model.id)
  return {
    providerID,
    id,
    model: { providerID, id },
    free: isFreeModel(model),
    group,
    label: providerID + "/" + id,
  }
}

/**
 * Строит упорядоченный список кандидатов для ИИ-вызова.
 * @param {{ requestedModel?: {providerID:string,id:string,variant?:string}, models?: any[], maxCandidates?: number }} input
 */
export function buildModelCandidates(input = {}) {
  const maxCandidates = Math.max(1, Number(input.maxCandidates) || 300)
  const models = Array.isArray(input.models) ? input.models.filter(isSuitableModel) : []
  const out = []
  const seen = new Set()
  const push = (candidate) => {
    if (!candidate || out.length >= maxCandidates) return
    const key = candidate.default ? "\u0000default" : modelKey(candidate.providerID, candidate.id)
    if (seen.has(key)) return
    seen.add(key)
    out.push(candidate)
  }

  const requested = normalizeRequestedModel(input.requestedModel)
  if (requested) {
    const info = models.find((m) => String(m.providerID) === requested.providerID && String(m.id) === requested.id)
    const free = info ? isFreeModel(info) : guessFreeRef(requested.providerID, requested.id)
    const model = { providerID: requested.providerID, id: requested.id }
    if (requested.variant) model.variant = requested.variant
    push({
      providerID: requested.providerID,
      id: requested.id,
      variant: requested.variant,
      model,
      free,
      group: "current",
      label: requested.providerID + "/" + requested.id,
    })
  } else {
    push({
      providerID: "",
      id: "",
      variant: undefined,
      model: null,
      default: true,
      free: false,
      group: "current",
      label: "default",
    })
  }

  // 2) Платные модели OpenCode: сначала opencode-go, затем платные opencode.
  const paidOpenCode = models
    .filter((m) => OPENCODE_PAID_PROVIDERS.includes(lower(m.providerID)) && !isFreeModel(m))
    .slice()
    .sort((a, b) => {
      const ra = OPENCODE_PAID_PROVIDERS.indexOf(lower(a.providerID))
      const rb = OPENCODE_PAID_PROVIDERS.indexOf(lower(b.providerID))
      return ra - rb || compareModels(a, b)
    })
  for (const m of paidOpenCode) push(candidateFromModel(m, "opencodePaid"))

  // 3) Бесплатные подходящие модели: лучшая по оценке, при равенстве — приоритет провайдера.
  const freeModels = models
    .filter((m) => isFreeModel(m))
    .slice()
    .sort((a, b) => {
      const s = suitabilityScore(b) - suitabilityScore(a)
      if (s !== 0) return s
      const p = providerRankFree(a.providerID) - providerRankFree(b.providerID)
      if (p !== 0) return p
      return compareModels(a, b)
    })
  for (const m of freeModels) push(candidateFromModel(m, "free"))

  // 4) Остальные подключённые модели: Command Code, затем прочие не-VPN, затем VPN-зависимые.
  const rest = models.filter((m) => !seen.has(modelKey(m.providerID, m.id))).slice()
  rest.sort((a, b) => {
    const ra = providerRankConnected(a.providerID)
    const rb = providerRankConnected(b.providerID)
    return ra - rb || compareModels(a, b)
  })
  for (const m of rest) push(candidateFromModel(m, "connected"))

  return out
}

/** Промис с таймаутом; при срабатывании отклоняется ошибкой с name=ModelTimeoutError. */
export function withTimeout(promise, ms, label = "model timeout") {
  const wait = Number(ms)
  if (!(wait > 0)) return Promise.resolve(promise)
  let timer = null
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(label || "model timeout")
      err.name = "ModelTimeoutError"
      err.code = "MODEL_TIMEOUT"
      reject(err)
    }, wait)
    if (timer && typeof timer.unref === "function") timer.unref()
  })
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

/**
 * Перебирает кандидатов, пока какая-нибудь модель не вернёт непустой текст.
 * @param {{
 *   candidates: any[],
 *   call: (candidate: any) => Promise<string> | string,
 *   maxAttempts?: number,
 *   maxPerProvider?: number,
 *   timeoutMs?: number,
 *   fallbackTimeoutMs?: number,
 *   totalMs?: number,
 *   timeoutMessage?: string,
 * }} options
 */
export async function runModelFallback(options = {}) {
  const candidates = Array.isArray(options.candidates) ? options.candidates : []
  const call = options.call
  const maxAttempts = Math.max(1, Number(options.maxAttempts) || 12)
  const maxPerProvider = Math.max(1, Number(options.maxPerProvider) || 3)
  const timeoutMs = Math.max(1, Number(options.timeoutMs) || 45000)
  const fallbackTimeoutMs = Math.max(1, Number(options.fallbackTimeoutMs) || 20000)
  const totalMs = Math.max(1, Number(options.totalMs) || 90000)
  const timeoutMessage = options.timeoutMessage || "model timeout"
  const deadline = Date.now() + totalMs

  if (typeof call !== "function") {
    return { ok: false, error: "model call is not available", vpnHint: false, attempts: [] }
  }
  if (!candidates.length) {
    return { ok: false, error: "no models available", vpnHint: false, attempts: [] }
  }

  const skip = new Set()
  const providerCounts = new Map()
  const attempts = []
  let vpnHint = false
  let lastError = ""

  for (const candidate of candidates) {
    if (attempts.length >= maxAttempts) break
    const providerID = String(candidate && candidate.providerID ? candidate.providerID : "")
    const id = String(candidate && candidate.id ? candidate.id : "")
    const isDefault = !!(candidate && candidate.default)
    const free = !!(candidate && candidate.free)
    const label = candidate && candidate.label ? String(candidate.label) : formatModelLabel(candidate)
    const pkey = isDefault ? "default" : providerID + ":" + (free ? "free" : "paid")
    if (!isDefault) {
      if (skip.has(providerID + ":any")) continue
      if (skip.has(pkey)) continue
    } else if (skip.has("default")) {
      continue
    }
    if ((providerCounts.get(pkey) || 0) >= maxPerProvider) continue
    const remaining = deadline - Date.now()
    if (remaining <= 0) break
    const attemptTimeout = Math.min(attempts.length === 0 ? timeoutMs : fallbackTimeoutMs, remaining)
    providerCounts.set(pkey, (providerCounts.get(pkey) || 0) + 1)

    try {
      const raw = await withTimeout(
        Promise.resolve().then(() => call(candidate)),
        attemptTimeout,
        timeoutMessage,
      )
      const text = raw == null ? "" : String(raw).trim()
      if (!text) throw new Error("empty model answer")
      attempts.push({
        providerID,
        id,
        label,
        group: candidate.group || "",
        free,
        ok: true,
      })
      return {
        ok: true,
        text,
        usedModel: label,
        used: { providerID, id, group: candidate.group || "", free },
        fallback: candidate.group !== "current",
        attempts,
        vpnHint: false,
      }
    } catch (e) {
      const info = classifyModelError(e, providerID)
      const message = info.message || "model call failed"
      lastError = message
      if (info.vpnHint) vpnHint = true
      attempts.push({
        providerID,
        id,
        label,
        group: candidate.group || "",
        free,
        ok: false,
        kind: info.kind,
        providerWide: info.providerWide,
        vpnHint: info.vpnHint,
        message: message.slice(0, 200),
      })
      if (info.providerWide) {
        if (isDefault) skip.add("default")
        else if (info.kind === "geo") skip.add(providerID + ":any")
        else skip.add(pkey)
      }
    }
  }

  return {
    ok: false,
    error: lastError || "all models failed",
    vpnHint,
    attempts,
  }
}
