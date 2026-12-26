import test from "node:test"
import assert from "node:assert/strict"
import {
  MODEL_FALLBACK_VERSION,
  buildModelCandidates,
  classifyModelError,
  errorMessage,
  formatModelLabel,
  isFreeModel,
  isSuitableModel,
  isVpnProneProvider,
  modelCostValue,
  runModelFallback,
  suitabilityScore,
  withTimeout,
} from "../src/model-fallback.mjs"

const FREE_COST = [{ input: 0, output: 0, cache: { read: 0, write: 0 } }]

function model(providerID, id, opts = {}) {
  const {
    cost = [{ input: 0.15, output: 0.6, cache: { read: 0, write: 0 } }],
    status = "active",
    enabled = true,
    type = "chat",
    context = 200000,
    name = id,
    family,
    input = ["text"],
    output = ["text"],
    extra,
  } = opts
  return {
    id,
    modelID: id,
    providerID,
    name,
    ...(family ? { family } : {}),
    status,
    enabled,
    type,
    capabilities: { tools: true, input, output },
    limit: { context, output: 8192 },
    cost,
    time: { released: 1790000000000 },
    ...(extra || {}),
  }
}

function fixtureModels() {
  return [
    // OpenCode free
    model("opencode", "deepseek-v4.1-flash-free", { cost: FREE_COST, name: "DeepSeek V4.1 Flash 1214 Free" }),
    model("opencode", "mimo-v2.6-flash-free", { cost: FREE_COST, name: "MiMo-V2.6-Flash Free" }),
    model("opencode", "flint-v1.1-free", { cost: FREE_COST, name: "Flint 1.1 Free" }),
    model("opencode", "big-pickle", { cost: FREE_COST, name: "Big Pickle" }),
    // OpenCode Go: платные + бесплатные contributor-модели
    model("opencode-go", "deepseek-v4.1-flash", { cost: [{ input: 0.15, output: 0.6, cache: { read: 0, write: 0 } }] }),
    model("opencode-go", "gpt-6-luna", { cost: [{ input: 0.1, output: 0.5, cache: { read: 0, write: 0 } }] }),
    model("opencode-go", "gemini-4-argon", { cost: [{ input: 4, output: 20, cache: { read: 0, write: 0 } }] }),
    model("opencode-go", "iceman-contributor-free", { cost: FREE_COST, name: "Iceman Contributor Free" }),
    // Command Code
    model("commandcode", "deepseek-v4.1-flash", {
      cost: [{ input: 0.15, output: 0.6, cache: { read: 0.003, write: 0 } }],
    }),
    model("commandcode", "deepseek-v4.1-flash-fast", {
      cost: [{ input: 0.16, output: 0.58, cache: { read: 0.016, write: 0 } }],
      name: "DeepSeek V4.1 Flash Fast 1214",
    }),
    model("commandcode", "claude-sonnet-4-6", { cost: [{ input: 3, output: 15, cache: { read: 0.3, write: 0 } }] }),
    model("commandcode", "flint-v1.1:free", { cost: FREE_COST, name: "Flint 1.1 (Free)" }),
    model("commandcode", "beam-contributor:free", { cost: FREE_COST, name: "Beam 1.0 Contributor (Free)" }),
    model("commandcode", "crux-alpha:free", { cost: FREE_COST, name: "Crux Alpha (Free)" }),
    model("commandcode", "glyph-cluster:free", { cost: FREE_COST, name: "Glyph Cluster (Free)" }),
    // Google
    model("google", "gemini-3.6-flash", { cost: [{ input: 1.5, output: 7.5, cache: { read: 0.15, write: 0 } }] }),
    model("google", "gemma-4-31b-it", { cost: FREE_COST, name: "Gemma 4 31B IT" }),
    // OpenAI: пустой cost — это подписочные модели, не бесплатные
    model("openai", "gpt-6-luna", { cost: [], name: "GPT-6 Luna" }),
    model("openai", "gpt-6.3-astra", { cost: [], name: "GPT-6.3 Astra" }),
    // Неподходящие модели
    model("commandcode", "old-deprecated", { status: "deprecated" }),
    model("commandcode", "turned-off", { enabled: false }),
    model("commandcode", "image-only", { output: ["image"] }),
    model("commandcode", "tiny-context", { context: 4096 }),
    model("commandcode", "embedding-model", { type: "embedding" }),
  ]
}

const LABELS = (candidates) => candidates.map((c) => c.label)

test("fallback: классификация реальных ошибок моделей (лимиты, гео/VPN, план, сеть, таймаут)", () => {
  assert.equal(MODEL_FALLBACK_VERSION, 1)

  const free = classifyModelError(
    Object.assign(
      new Error(
        "Free usage limit reached. Free models work in OpenCode; subscribe to OpenCode Go to keep going",
      ),
      { status: 429, reason: "rate_limit" },
    ),
    "opencode",
  )
  assert.equal(free.kind, "limit")
  assert.equal(free.providerWide, true, "лимит бесплатных OpenCode общий для провайдера")
  assert.equal(free.vpnHint, false)

  const go = classifyModelError(
    new Error("OpenCode Go usage limit reached (weekly, resets in 1d 15h)"),
    "opencode-go",
  )
  assert.equal(go.kind, "limit")
  assert.equal(go.providerWide, true, "недельный лимит OpenCode Go общий для платных моделей провайдера")
  assert.equal(go.vpnHint, false)

  const cmdLimit = classifyModelError(new Error("rate limit exceeded, retry later"), "commandcode")
  assert.equal(cmdLimit.kind, "limit")
  assert.equal(cmdLimit.providerWide, false, "обычный лимит модели не блокирует весь провайдер")
  assert.equal(cmdLimit.vpnHint, false)

  const geo = classifyModelError(new Error("User location is not supported for the API use."), "google")
  assert.equal(geo.kind, "geo")
  assert.equal(geo.providerWide, true)
  assert.equal(geo.vpnHint, true, "гео-ошибка даёт подсказку про VPN")

  const plan = classifyModelError(
    Object.assign(
      new Error("MODEL_NOT_IN_PLAN: Claude Sonnet 4.6 available in Pro and above plans or extra on demand usage"),
      { status: 403 },
    ),
    "commandcode",
  )
  assert.equal(plan.kind, "plan")
  assert.equal(plan.providerWide, false)
  assert.equal(plan.vpnHint, false)

  const notFound = classifyModelError(new Error("Model not found: commandcode/deepseek-v4.1-flash"), "commandcode")
  assert.equal(notFound.kind, "unavailable")
  assert.equal(notFound.providerWide, false)

  const openaiCreds = classifyModelError(new Error("Generation credentials are unavailable"), "openai")
  assert.equal(openaiCreds.kind, "unavailable")
  assert.equal(openaiCreds.providerWide, true)
  assert.equal(openaiCreds.vpnHint, true, "сбой ChatGPT/OpenAI даёт подсказку про VPN")

  const openaiNet = classifyModelError(new Error("fetch failed"), "openai")
  assert.equal(openaiNet.kind, "network")
  assert.equal(openaiNet.vpnHint, true)

  const cmdNet = classifyModelError(new Error("fetch failed"), "commandcode")
  assert.equal(cmdNet.kind, "network")
  assert.equal(cmdNet.vpnHint, false, "Command Code не помечается как VPN-зависимый")

  const quota = classifyModelError(new Error("insufficient_quota: exceeded your current quota"), "openai")
  assert.equal(quota.kind, "limit")
  assert.equal(quota.providerWide, true)
  assert.equal(quota.vpnHint, false)

  const timeout = classifyModelError(Object.assign(new Error("ai timeout"), { name: "ModelTimeoutError" }), "commandcode")
  assert.equal(timeout.kind, "timeout")

  const empty = classifyModelError(new Error("empty model answer"), "commandcode")
  assert.equal(empty.kind, "empty")

  assert.equal(isVpnProneProvider("openai"), true)
  assert.equal(isVpnProneProvider("chatgpt"), true)
  assert.equal(isVpnProneProvider("google"), true)
  assert.equal(isVpnProneProvider("commandcode"), false)
  assert.equal(isVpnProneProvider("opencode"), false)

  assert.equal(errorMessage({ message: "boom", reason: "rate_limit" }), "boom: rate_limit")
  assert.equal(errorMessage(null), "")
})

test("fallback: бесплатные, подходящие модели и оценка пригодности", () => {
  const models = fixtureModels()
  const free = model("opencode", "deepseek-v4.1-flash-free", { cost: FREE_COST })
  const paid = model("opencode-go", "deepseek-v4.1-flash")
  const openai = model("openai", "gpt-6-luna", { cost: [] })
  const namedFree = model("commandcode", "flint-v1.1:free", { cost: [] })

  assert.equal(isFreeModel(free), true)
  assert.equal(isFreeModel(paid), false)
  assert.equal(isFreeModel(openai), false, "пустая стоимость (подписка) — не бесплатная модель")
  assert.equal(isFreeModel(namedFree), true, "явная метка :free при отсутствии тарифов")
  assert.equal(isFreeModel(model("x", "y", { cost: FREE_COST, name: "Y Free" })), true)

  assert.equal(isSuitableModel(free), true)
  assert.equal(isSuitableModel(openai), true)
  assert.equal(isSuitableModel(model("x", "y", { status: "deprecated" })), false)
  assert.equal(isSuitableModel(model("x", "y", { enabled: false })), false)
  assert.equal(isSuitableModel(model("x", "y", { output: ["image"] })), false)
  assert.equal(isSuitableModel(model("x", "y", { input: ["audio"] })), false)
  assert.equal(isSuitableModel(model("x", "y", { context: 4096 })), false)
  assert.equal(isSuitableModel(model("x", "y", { type: "embedding" })), false)
  assert.equal(isSuitableModel({ providerID: "x" }), false)

  assert.equal(modelCostValue(paid), 0.75)
  assert.equal(modelCostValue(openai), 0)
  assert.ok(suitabilityScore(model("commandcode", "deepseek-v4.1-flash")) > suitabilityScore(model("commandcode", "deepseek-v4.1-flash-fast")), "базовая модель чуть выше ускоренной")
  assert.ok(suitabilityScore(free) > suitabilityScore(model("google", "gemma-4-31b-it", { cost: FREE_COST })))
  assert.equal(formatModelLabel(paid), "opencode-go/deepseek-v4.1-flash")
  assert.equal(formatModelLabel(null), "default")
  void models
})

test("fallback: порядок кандидатов — текущая → платные OpenCode → лучшая бесплатная → Command Code → остальные", () => {
  const requestedModel = { providerID: "opencode", id: "deepseek-v4.1-flash-free" }
  const candidates = buildModelCandidates({ requestedModel, models: fixtureModels() })

  assert.equal(candidates[0].label, "opencode/deepseek-v4.1-flash-free")
  assert.equal(candidates[0].group, "current")
  assert.equal(candidates[0].free, true)
  assert.deepEqual(candidates[0].model, { providerID: "opencode", id: "deepseek-v4.1-flash-free" })

  const paid = candidates.filter((c) => c.group === "opencodePaid")
  assert.deepEqual(LABELS(paid), [
    "opencode-go/deepseek-v4.1-flash",
    "opencode-go/gpt-6-luna",
    "opencode-go/gemini-4-argon",
  ])
  assert.ok(paid.every((c) => c.providerID === "opencode-go" && !c.free), "в платной фазе только платные OpenCode Go")

  const free = candidates.filter((c) => c.group === "free")
  assert.equal(free[0].label, "opencode/mimo-v2.6-flash-free", "после текущей — лучшая бесплатная подходящая")
  assert.ok(free.some((c) => c.label === "commandcode/flint-v1.1:free"), "бесплатная Command Code тоже в бесплатной фазе")
  assert.ok(free.some((c) => c.label === "opencode-go/iceman-contributor-free"))
  assert.ok(free.every((c) => c.free === true))
  assert.ok(!free.some((c) => c.providerID === "openai"), "OpenAI без тарифов не считается бесплатной")

  const connected = candidates.filter((c) => c.group === "connected")
  const firstConnected = connected.findIndex((c) => c.providerID === "commandcode")
  const firstGoogle = connected.findIndex((c) => c.providerID === "google")
  const firstOpenAi = connected.findIndex((c) => c.providerID === "openai")
  assert.equal(firstConnected, 0)
  assert.equal(connected[0].label, "commandcode/deepseek-v4.1-flash", "Command Code — первая следующая подключённая")
  assert.equal(connected[1].label, "commandcode/deepseek-v4.1-flash-fast")
  assert.ok(firstGoogle > firstConnected && firstOpenAi > firstConnected, "Google/OpenAI после Command Code (нужен VPN)")
  assert.ok(connected.some((c) => c.label === "openai/gpt-6-luna" && c.free === false))

  const labels = LABELS(candidates)
  for (const bad of ["commandcode/old-deprecated", "commandcode/turned-off", "commandcode/image-only", "commandcode/tiny-context", "commandcode/embedding-model"]) {
    assert.ok(!labels.includes(bad), "неподходящая модель исключена: " + bad)
  }
  assert.equal(new Set(labels).size, labels.length, "дублей моделей нет")
})

test("fallback: вариант текущей модели сохраняется, дубли убираются; без модели из композера — модель по умолчанию", () => {
  const models = fixtureModels()
  const withVariant = buildModelCandidates({
    requestedModel: { providerID: "commandcode", id: "deepseek-v4.1-flash", variant: "max" },
    models,
  })
  assert.equal(withVariant[0].label, "commandcode/deepseek-v4.1-flash")
  assert.deepEqual(withVariant[0].model, { providerID: "commandcode", id: "deepseek-v4.1-flash", variant: "max" })
  const rest = withVariant.slice(1)
  assert.ok(rest.every((c) => c.model && c.model.variant === undefined), "запасные модели без варианта")
  assert.equal(rest.filter((c) => c.label === "commandcode/deepseek-v4.1-flash").length, 0, "текущая модель не дублируется")
  assert.equal(rest[0].label, "opencode-go/deepseek-v4.1-flash", "после текущей — платная OpenCode Go")
  const connected = withVariant.filter((c) => c.group === "connected")
  assert.equal(connected[0].label, "commandcode/deepseek-v4.1-flash-fast", "следующая модель Command Code")

  const noModel = buildModelCandidates({ models })
  assert.deepEqual(noModel[0], {
    providerID: "",
    id: "",
    variant: undefined,
    model: null,
    default: true,
    free: false,
    group: "current",
    label: "default",
  })
  assert.ok(noModel.slice(1).length > 0, "запасные модели есть и без текущей")

  const limited = buildModelCandidates({ models, maxCandidates: 3 })
  assert.equal(limited.length, 3)
})

test("fallback: сценарий со скриншота — лимит бесплатной OpenCode → лимит OpenCode Go → бесплатная → Command Code", async () => {
  const models = fixtureModels()
  const requestedModel = { providerID: "opencode", id: "deepseek-v4.1-flash-free" }
  const candidates = buildModelCandidates({ requestedModel, models })
  const calls = []

  const result = await runModelFallback({
    candidates,
    maxAttempts: 12,
    maxPerProvider: 3,
    timeoutMs: 5000,
    fallbackTimeoutMs: 5000,
    totalMs: 30000,
    timeoutMessage: "ai timeout",
    call: async (c) => {
      calls.push(c.label)
      if (c.providerID === "opencode" && c.id === "deepseek-v4.1-flash-free") {
        throw Object.assign(
          new Error(
            "Free usage limit reached. Free models work in OpenCode; subscribe to OpenCode Go to keep going",
          ),
          { status: 429, reason: "rate_limit" },
        )
      }
      if (c.providerID === "opencode-go" && !c.free) {
        throw new Error("OpenCode Go usage limit reached (weekly, resets in 1d 15h)")
      }
      if (c.providerID === "commandcode" && c.free) {
        throw new Error("upstream error")
      }
      if (c.providerID === "opencode-go" && c.free) {
        throw new Error("upstream error")
      }
      if (c.providerID === "google") {
        throw new Error("User location is not supported for the API use.")
      }
      if (c.label === "commandcode/deepseek-v4.1-flash") {
        return "Привет, как дела?"
      }
      throw new Error("should not be reached: " + c.label)
    },
  })

  assert.equal(result.ok, true)
  assert.equal(result.text, "Привет, как дела?")
  assert.equal(result.usedModel, "commandcode/deepseek-v4.1-flash")
  assert.equal(result.fallback, true, "сработал запасной вариант")
  assert.equal(result.vpnHint, false, "при успехе подсказка VPN не показывается")

  assert.deepEqual(calls, [
    "opencode/deepseek-v4.1-flash-free", // текущая модель — лимит бесплатных OpenCode
    "opencode-go/deepseek-v4.1-flash", // платная OpenCode Go — недельный лимит (провайдер пропущен)
    "commandcode/flint-v1.1:free", // лучшая бесплатная после пропуска opencode
    "opencode-go/iceman-contributor-free", // бесплатная contributor-модель OpenCode Go
    "commandcode/beam-contributor:free",
    "commandcode/crux-alpha:free", // третья попытка commandcode:free — дальше лимит на провайдера
    "google/gemma-4-31b-it", // бесплатная Google — гео-ошибка, провайдер пропущен
    "commandcode/deepseek-v4.1-flash", // следующая подключённая платная — успех
  ])
  assert.equal(result.attempts.length, 8)
  assert.deepEqual(result.attempts.map((a) => a.kind || "ok"), [
    "limit",
    "limit",
    "other",
    "other",
    "other",
    "other",
    "geo",
    "ok",
  ])
  assert.equal(result.attempts[0].providerWide, true)
  assert.equal(result.attempts[1].providerWide, true)
  assert.equal(result.attempts[6].vpnHint, true)
  assert.ok(!calls.includes("opencode/mimo-v2.6-flash-free"), "другие бесплатные OpenCode пропущены после общего лимита")
  assert.ok(!calls.includes("opencode-go/gpt-6-luna"), "другие платные OpenCode Go пропущены после общего лимита")
  assert.ok(!calls.includes("commandcode/glyph-cluster:free"), "лимит 3 попытки на провайдера/класс")
})

test("fallback: текущая модель работает — остальные не вызываются; бесплатная может быть запасной", async () => {
  const models = fixtureModels()

  // 1) Текущая модель работает с первого раза
  const working = []
  const okFirst = await runModelFallback({
    candidates: buildModelCandidates({ requestedModel: { providerID: "commandcode", id: "deepseek-v4.1-flash" }, models }),
    call: async (c) => {
      working.push(c.label)
      return "Готовый текст"
    },
  })
  assert.equal(okFirst.ok, true)
  assert.equal(okFirst.fallback, false)
  assert.equal(okFirst.usedModel, "commandcode/deepseek-v4.1-flash")
  assert.deepEqual(working, ["commandcode/deepseek-v4.1-flash"], "при рабочей текущей модели запасные не вызываются")
  assert.equal(okFirst.attempts.length, 1)

  // 2) Текущая OpenCode Go с лимитом → отвечает бесплатная OpenCode
  const freeCalls = []
  const okFree = await runModelFallback({
    candidates: buildModelCandidates({ requestedModel: { providerID: "opencode-go", id: "deepseek-v4.1-flash" }, models }),
    call: async (c) => {
      freeCalls.push(c.label)
      if (c.providerID === "opencode-go" && !c.free) {
        throw new Error("OpenCode Go usage limit reached (weekly, resets in 1d 15h)")
      }
      if (c.label === "opencode/deepseek-v4.1-flash-free") return "Ответ бесплатной модели"
      throw new Error("unexpected " + c.label)
    },
  })
  assert.equal(okFree.ok, true)
  assert.equal(okFree.fallback, true)
  assert.equal(okFree.usedModel, "opencode/deepseek-v4.1-flash-free")
  assert.deepEqual(freeCalls, ["opencode-go/deepseek-v4.1-flash", "opencode/deepseek-v4.1-flash-free"])
})

test("fallback: все модели недоступны — ошибка, VPN-подсказка для Google/OpenAI и лимиты попыток", async () => {
  const models = fixtureModels()

  // 1) Google (гео) + OpenAI (нет generation credentials) → ошибка с vpnHint
  const vpnModels = [
    model("google", "gemini-3.6-flash", { cost: [{ input: 1.5, output: 7.5, cache: { read: 0.15, write: 0 } }] }),
    model("google", "gemma-4-31b-it", { cost: FREE_COST, name: "Gemma 4 31B IT" }),
    model("openai", "gpt-6-luna", { cost: [], name: "GPT-6 Luna" }),
    model("openai", "gpt-6.3-astra", { cost: [], name: "GPT-6.3 Astra" }),
  ]
  const vpnCalls = []
  const vpnFail = await runModelFallback({
    candidates: buildModelCandidates({ requestedModel: { providerID: "google", id: "gemini-3.6-flash" }, models: vpnModels }),
    maxAttempts: 6,
    maxPerProvider: 3,
    call: async (c) => {
      vpnCalls.push(c.label)
      if (c.providerID === "google") throw new Error("User location is not supported for the API use.")
      if (c.providerID === "openai") throw new Error("Generation credentials are unavailable")
      throw new Error("unexpected " + c.label)
    },
  })
  assert.equal(vpnFail.ok, false)
  assert.equal(vpnFail.vpnHint, true)
  assert.equal(vpnFail.error, "Generation credentials are unavailable")
  assert.deepEqual(vpnCalls, ["google/gemini-3.6-flash", "openai/gpt-6-luna"], "после гео-ошибки все Google модели пропущены")
  assert.equal(vpnFail.attempts[0].kind, "geo")
  assert.equal(vpnFail.attempts[1].vpnHint, true)

  // 2) Лимит попыток на провайдера и общий лимит попыток
  const onlyCmd = {
    requestedModel: { providerID: "commandcode", id: "deepseek-v4.1-flash" },
    models: [
      model("commandcode", "deepseek-v4.1-flash"),
      model("commandcode", "deepseek-v4.1-flash-fast"),
      model("commandcode", "claude-sonnet-4-6"),
      model("commandcode", "deepseek-v4-pro", { cost: [{ input: 0.66, output: 1.98, cache: { read: 0, write: 0 } }] }),
      model("commandcode", "glm-5.3-flash", { cost: [{ input: 0.15, output: 0.5, cache: { read: 0, write: 0 } }] }),
    ],
  }
  const callsPerProvider = []
  const failProvider = await runModelFallback({
    candidates: buildModelCandidates(onlyCmd),
    maxAttempts: 10,
    maxPerProvider: 2,
    call: async (c) => {
      callsPerProvider.push(c.label)
      throw new Error("upstream error")
    },
  })
  assert.equal(failProvider.ok, false)
  assert.equal(failProvider.vpnHint, false)
  assert.equal(callsPerProvider.length, 2, "не больше maxPerProvider попыток на провайдера/класс")
  assert.equal(failProvider.attempts.length, 2)

  const failAttempts = await runModelFallback({
    candidates: buildModelCandidates({ requestedModel: { providerID: "opencode", id: "deepseek-v4.1-flash-free" }, models }),
    maxAttempts: 2,
    maxPerProvider: 5,
    call: async (c) => {
      throw new Error("upstream error")
    },
  })
  assert.equal(failAttempts.ok, false)
  assert.ok(failAttempts.attempts.length <= 2, "общий лимит попыток соблюдается")
})

test("fallback: таймаут и пустой ответ переключают на следующую модель", async () => {
  const models = [
    model("commandcode", "deepseek-v4.1-flash", { cost: [{ input: 0.15, output: 0.6, cache: { read: 0, write: 0 } }] }),
    model("commandcode", "deepseek-v4.1-flash-fast", { cost: [{ input: 0.16, output: 0.58, cache: { read: 0, write: 0 } }] }),
  ]
  const candidates = buildModelCandidates({ requestedModel: { providerID: "commandcode", id: "deepseek-v4.1-flash" }, models })

  // Таймаут первой модели → вторая отвечает
  const started = Date.now()
  const timed = await runModelFallback({
    candidates,
    timeoutMs: 25,
    fallbackTimeoutMs: 25,
    totalMs: 2000,
    maxAttempts: 5,
    maxPerProvider: 5,
    timeoutMessage: "ai timeout",
    call: (c) => {
      if (c.label === "commandcode/deepseek-v4.1-flash") return new Promise(() => {})
      return Promise.resolve("Ответ второй модели")
    },
  })
  assert.equal(timed.ok, true)
  assert.equal(timed.usedModel, "commandcode/deepseek-v4.1-flash-fast")
  assert.equal(timed.attempts[0].kind, "timeout")
  assert.equal(timed.attempts[0].message, "ai timeout")
  assert.ok(Date.now() - started < 1500, "таймаут срабатывает быстро, без ожидания 45 секунд")

  // Пустой ответ первой модели → вторая отвечает
  const empty = await runModelFallback({
    candidates,
    timeoutMs: 500,
    fallbackTimeoutMs: 500,
    totalMs: 3000,
    maxAttempts: 5,
    maxPerProvider: 5,
    call: (c) => {
      if (c.label === "commandcode/deepseek-v4.1-flash") return Promise.resolve("   ")
      return Promise.resolve("Ответ после пустого ответа")
    },
  })
  assert.equal(empty.ok, true)
  assert.equal(empty.usedModel, "commandcode/deepseek-v4.1-flash-fast")
  assert.equal(empty.attempts[0].kind, "empty")

  // withTimeout: промис отклоняется с ModelTimeoutError и имя ошибки распознаётся
  await assert.rejects(
    () => withTimeout(new Promise(() => {}), 15, "ai timeout"),
    (e) => e && e.name === "ModelTimeoutError" && e.message === "ai timeout",
  )
  const fast = await withTimeout(Promise.resolve("ok"), 1000, "ai timeout")
  assert.equal(fast, "ok")
})
