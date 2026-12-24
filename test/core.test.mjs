import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import {
  analyze,
  applyIssues,
  applyOne,
  editCost,
  enToRu,
  ruToEn,
  fixHomoglyphs,
  applyCase,
  buildMask,
  oneEdit,
  fixPromptForSend,
} from "../src/core.mjs"
import {
  loadDictionary,
  parseFrequencyLines,
  resetDictionaryCache,
  readProjectConfig,
  writeProjectConfig,
  installDictionaryPaths,
  parseChineseWords,
  parseChineseTypos,
} from "../src/dictionary.mjs"

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

let dict
test.before(async () => {
  dict = await loadDictionary()
})

function run(text, extra = {}) {
  return analyze(text, { spell: dict.spell, freq: dict.freq, commonEn: dict.commonEn, ...extra })
}
function i18nOpts(extra = {}) {
  return {
    spell: dict.spell,
    spellEn: dict.spellEn,
    freq: dict.freq,
    commonEn: dict.commonEn,
    enExtraWords: dict.enTech,
    zhWords: dict.zhWords,
    zhTypos: dict.zhTypos,
    ...extra,
  }
}
function runI18n(text, extra = {}) {
  return analyze(text, i18nOpts(extra))
}
function byRule(res, rule) {
  return res.issues.filter((i) => i.rule === rule)
}
function fixAll(text, extra = {}) {
  const r = run(text, extra)
  return applyIssues(text, r.issues, { includeAmbiguous: true }).text
}

// ---------------------------------------------------------------- утилиты

test("утилиты: раскладка, двойники, регистр, расстояние", () => {
  assert.equal(enToRu("ghbdtn"), "привет")
  assert.equal(enToRu("Ghbdtn"), "Привет")
  assert.equal(ruToEn("привет"), "ghbdtn")
  assert.equal(fixHomoglyphs("cлово"), "слово")
  assert.equal(applyCase("Превет", "привет"), "Привет")
  assert.equal(applyCase("ПРЕВЕТ", "привет"), "ПРИВЕТ")
  assert.equal(applyCase("превет", "Привет"), "привет")
  assert.equal(editCost("привет", "привет"), 0)
  assert.ok(editCost("привет", "приввет") === 0.9, "вставка буквы 0.9")
  assert.ok(editCost("привет", "приветик") > 1)
  assert.equal(editCost("привет", "привте"), 0.7, "перестановка соседних букв 0.7")
  assert.ok(editCost("код", "код") === 0)
  assert.ok(oneEdit("дом").has("дома"))
  const mask = buildMask("код `x = 1` и https://example.com/ghbdtn и /ab-report и src/index.ts")
  assert.equal(mask[0], 0)
  assert.equal(mask["код `x = 1` и https://example.com/ghbdtn".indexOf("ghbdtn")], 1)
  assert.equal(mask["код `x = 1` и https://example.com/ghbdtn и /ab-report".indexOf("ab-report")], 1)
})

test("частотный список разбирается в Map", () => {
  const m = parseFrequencyLines(["привет 100", "", "мир 20", "мир 5"])
  assert.equal(m.get("привет"), 100)
  assert.equal(m.get("мир"), 20)
  assert.equal(m.size, 2)
})

// ---------------------------------------------------------------- опечатки и раскладка

test("опечатка: превет -> привет, исправление -> исправление", () => {
  const r = run("превет как дела")
  assert.equal(r.issues.length, 1)
  const it = r.issues[0]
  assert.equal(it.kind, "typo")
  assert.equal(it.rule, "spelling")
  assert.equal(it.original, "превет")
  assert.equal(it.replacement, "привет")
  assert.equal(it.candidates[0].value, "привет")
  assert.equal(it.ambiguous, false, "лучший кандидат явно впереди")
  assert.equal(fixAll("исправлние ошибок"), "исправление ошибок")
  assert.equal(fixAll("прогрмма для компютера"), "программа для компьютера")
  assert.equal(fixAll("Превет, мир"), "Привет, мир")
})

test("спорная опечатка: настроика -> настройка/настроила (ambiguous)", () => {
  const r = run("настроика плагина")
  const it = r.issues.find((i) => i.kind === "typo")
  assert.ok(it, "опечатка найдена")
  assert.equal(it.ambiguous, true)
  assert.ok(it.candidates.length >= 2)
  assert.ok(it.candidates.some((c) => c.value === "настройка"))
  assert.ok(it.candidates.some((c) => c.value === "настроила"))
  assert.equal(it.candidates[0].value, "настройка")
})

test("раскладка: ghbdtn -> привет, руддщ -> hello, cлово -> слово", () => {
  const r1 = run("ghbdtn как дела")
  const l1 = r1.issues.find((i) => i.rule === "en_layout")
  assert.ok(l1)
  assert.equal(l1.original, "ghbdtn")
  assert.equal(l1.replacement, "привет")
  assert.equal(l1.ambiguous, false)

  assert.equal(fixAll("Ghbdtn мир"), "Привет мир")

  const r2 = run("руддщ мир")
  const l2 = r2.issues.find((i) => i.rule === "ru_layout")
  assert.ok(l2, "русская раскладка вместо английской")
  assert.equal(l2.replacement, "hello")

  const r3 = run("cлово")
  const l3 = r3.issues.find((i) => i.rule === "mixed_layout")
  assert.ok(l3)
  assert.equal(l3.replacement, "слово")
})

test("настоящие английские слова не считаются раскладкой", () => {
  const r = run("prompt fixer and hello world")
  assert.equal(r.issues.length, 0)
})

// ---------------------------------------------------------------- слитно/раздельно/повторы

test("слипшиеся частицы через дефис: чтото -> что-то, ктото -> кто-то", () => {
  const r = run("чтото")
  assert.equal(r.issues.length, 1)
  assert.equal(r.issues[0].replacement, "что-то")
  assert.equal(r.issues[0].candidates[0].value, "что-то")
  assert.ok(r.issues[0].candidates.some((c) => c.value === "что то"))
  assert.equal(fixAll("чтото"), "что-то")
  assert.equal(fixAll("ктото"), "кто-то")
  assert.equal(fixAll("както"), "как-то")
  assert.equal(fixAll("гдето"), "где-то")
  assert.equal(fixAll("когдато"), "когда-то")
  assert.equal(fixAll("коечто"), "кое-что")
  assert.equal(run("что-то").issues.length, 0)
  assert.equal(run("что то").issues.length, 0)
})

test("слипшиеся слова: исправлениеошибок -> исправление ошибок (ambiguous)", () => {
  const r = run("исправлениеошибок в тексте")
  assert.equal(r.issues.length, 1)
  const it = r.issues[0]
  assert.equal(it.kind, "split")
  assert.equal(it.replacement, "исправление ошибок")
  assert.equal(it.ambiguous, true)
  assert.equal(fixAll("исправлениеошибок в тексте"), "исправление ошибок в тексте")
})

test("разорванное слово: исправл ение -> исправление", () => {
  const r = run("исправл ение ошибок")
  const it = r.issues.find((i) => i.kind === "join")
  assert.ok(it)
  assert.equal(it.replacement, "исправление")
  assert.equal(it.ambiguous, true)
})

test("повтор слова: это это -> это (уверенно), очень очень -> спорно", () => {
  const r1 = run("я хочу чтобы ты проверил это это")
  const rep = r1.issues.find((i) => i.kind === "repeat")
  assert.ok(rep)
  assert.equal(rep.original, "это это")
  assert.equal(rep.replacement, "это")
  assert.equal(rep.ambiguous, false)
  const r2 = run("очень очень хорошо")
  const rep2 = r2.issues.find((i) => i.kind === "repeat")
  assert.ok(rep2)
  assert.equal(rep2.ambiguous, true)
})

// ---------------------------------------------------------------- пробелы и пунктуация

test("пробелы у знаков: привет ,как дела ? -> привет, как дела?", () => {
  const r = run("привет ,как дела ?")
  assert.equal(r.issues.length, 2)
  assert.ok(r.issues.every((i) => i.kind === "space" && i.ambiguous === false))
  assert.equal(applyIssues("привет ,как дела ?", r.issues, {}).text, "привет, как дела?")
})

test("пробел после точки: ошибок.то есть -> ошибок. То есть", () => {
  const r = run("ошибок.то есть")
  const it = r.issues.find((i) => i.rule === "sentence_period")
  assert.ok(it)
  assert.equal(it.replacement, ". То")
  assert.equal(fixAll("ошибок.то есть"), "ошибок. То есть")
  assert.equal(run("т.е. так").issues.filter((i) => i.rule === "sentence_period").length, 0)
})

test("запятая перед союзом: думаю что -> думаю, что; исключения не трогаем", () => {
  assert.equal(fixAll("я думаю что он придет"), "я думаю, что он придет")
  assert.equal(fixAll("нужно чтобы плагин работал"), "нужно, чтобы плагин работал")
  assert.equal(fixAll("сделай так чтобы всё работало"), "сделай так, чтобы всё работало")
  assert.equal(fixAll("я не знаю что делать"), "я не знаю, что делать")
  // фиксированные сочетания и гифенные слова
  assert.equal(byRule(run("я знаю потому что он придет"), "comma_before_conjunction").length, 0)
  assert.equal(byRule(run("так что ничего не выйдет"), "comma_before_conjunction").length, 0)
  assert.equal(byRule(run("есть что-то ещё"), "comma_before_conjunction").length, 0)
  assert.equal(byRule(run("что-то пошло не так"), "comma_before_conjunction").length, 0)
  // вставка заменяет пробел перед союзом, а не добавляет запятую после пробела
  const r = run("я думаю что он")
  assert.equal(r.issues[0].original, " ")
  assert.equal(r.issues[0].replacement, ", ")
  assert.equal(r.issues[0].ambiguous, true)
})

test("запятая перед но", () => {
  assert.equal(fixAll("я пришёл но забыл ключи"), "я пришёл, но забыл ключи")
  assert.equal(byRule(run("но это не точно"), "comma_before_but").length, 0)
})

test("вводные слова: пожалуйста, например, к сожалению", () => {
  assert.equal(fixAll("проверь пожалуйста код"), "проверь, пожалуйста, код")
  assert.equal(fixAll("сделай пожалуйста так чтобы всё работало"), "сделай, пожалуйста, так, чтобы всё работало")
  assert.equal(fixAll("Например это важно"), "Например, это важно")
  assert.equal(fixAll("к сожалению я не знаю"), "к сожалению, я не знаю")
  assert.equal(fixAll("проверь, пожалуйста, код"), "проверь, пожалуйста, код", "уже исправленное не меняется")
  assert.equal(byRule(run("пожалуйста"), "intro_word").length, 0, "одно слово без контекста не трогаем")
})

test("чистый текст: находок нет", () => {
  const r = run("проверь логи раз два три")
  assert.equal(r.issues.length, 0)
  assert.equal(fixAll("привет, как дела? всё хорошо."), "привет, как дела? всё хорошо.")
})

// ---------------------------------------------------------------- защищённые области и лимиты

test("код, ссылки, пути, упоминания, команды и идентификаторы не трогаем", () => {
  const text =
    "исправь фнкцыю в `const ghbdtn = 1` и```\nghbdtn\n```\nи в src/ghbdtn.ts, @ghbdtn, /ab-report, https://ghbdtn.ru/превет, mail@ghbdtn.ru, а то превет"
  const r = run(text)
  // «фнкцыю» и «превет» — реальные опечатки вне защищённых областей; защищённые фрагменты не тронуты
  assert.equal(r.issues.length, 2, JSON.stringify(r.issues))
  assert.ok(r.issues.every((it) => it.original === "фнкцыю" || it.original === "превет"), JSON.stringify(r.issues.map((it) => it.original)))
  assert.equal(r.issues.find((it) => it.original === "превет").replacement, "привет")
  assert.equal(fixAll("foo_bar1 и test2case и x86_64"), "foo_bar1 и test2case и x86_64")
})

test("слова из встроенного словаря проекта не считаются опечатками", () => {
  const r = run("исправлние в промпте с плагином")
  assert.equal(byRule(r, "spelling").length, 1)
  assert.equal(byRule(r, "spelling")[0].replacement, "исправление")
  const r2 = run("исправлние в моёмслове", { extraWords: ["моёмслове"] })
  assert.equal(byRule(r2, "spelling").length, 1)
})

test("бренды-транслиты: виндовс -> Windows, опенкод -> OpenCode, нпм -> npm", () => {
  const r = run("виндовс и опенкод под нпм")
  const brands = r.issues.filter((i) => i.rule === "brand_translit")
  assert.equal(brands.length, 3, JSON.stringify(r.issues))
  assert.deepEqual(brands.map((i) => [i.original, i.replacement, i.kind, i.ambiguous]), [
    ["виндовс", "Windows", "brand", false],
    ["опенкод", "OpenCode", "brand", false],
    ["нпм", "npm", "brand", false],
  ])
  assert.equal(fixAll("установил виндовс и опенкод"), "установил Windows и OpenCode")
  // формы и protected-области
  const r2 = run("в опенкоде и на виндовсе")
  assert.deepEqual(r2.issues.map((i) => i.replacement), ["OpenCode", "Windows"])
  const r3 = run("`виндовс` и https://опенкод.ру")
  assert.equal(r3.issues.length, 0)
  // бренд в пользовательском словаре не считается ошибкой
  const r4 = run("опенкод", { extraWords: ["опенкод"] })
  assert.equal(r4.issues.length, 0)
})

test("варианты для опечатки: видет -> видит/ведёт/ведет/видеть", () => {
  const r = run("видет")
  const it = r.issues.find((i) => i.kind === "typo")
  assert.ok(it)
  const vals = it.candidates.map((c) => c.value)
  assert.ok(vals.includes("видит"), "видит в вариантах: " + vals.join(","))
  assert.ok(vals.includes("ведет"), "ведет в вариантах")
  assert.ok(vals.includes("ведёт"), "ведёт в вариантах")
  assert.ok(vals.includes("видеть"), "видеть в вариантах")
  assert.ok(vals.length <= 8)
  // контекст «он …» поднимает глагол 3-го лица
  const r2 = run("он видет")
  const it2 = r2.issues.find((i) => i.kind === "typo")
  assert.ok(it2.candidates.slice(0, 3).some((c) => c.value === "видит"), "видит в верхних вариантах: " + it2.candidates.map((c) => c.value).join(","))
})

test("-тся и -ться: должна появится -> появиться; он учиться -> учится", () => {
  const r = run("должна появится")
  const it = r.issues.find((i) => i.rule === "tsya_infinitive")
  assert.ok(it, JSON.stringify(r.issues))
  assert.equal(it.replacement, "появиться")
  assert.equal(it.ambiguous, false)
  assert.equal(fixAll("должна появится и он учиться"), "должна появиться и он учится")
  assert.equal(byRule(run("он появится"), "tsya_infinitive").length, 0)
  assert.equal(byRule(run("нужно появиться"), "tsya_third_person").length, 0)
  const r2 = run("он учиться")
  const it2 = r2.issues.find((i) => i.rule === "tsya_third_person")
  assert.ok(it2)
  assert.equal(it2.replacement, "учится")
})

test("свой вариант из customFixes заменяет слово целиком и не трогает код", () => {
  const r = run("виндовс и `виндовс`", { customFixes: [{ from: "виндовс", to: "Windows 11" }] })
  assert.equal(r.issues.length, 1)
  assert.equal(r.issues[0].rule, "custom_fix")
  assert.equal(r.issues[0].kind, "custom")
  assert.equal(r.issues[0].original, "виндовс")
  assert.equal(r.issues[0].replacement, "Windows 11")
  assert.deepEqual(applyIssues("виндовс и `виндовс`", r.issues, {}).items[0].value, "Windows 11")
  const bad = run("привет", { customFixes: [{ from: "два слова", to: "x" }, { from: "привет", to: "" }, null] })
  assert.equal(bad.issues.length, 0)
})

test("словарные модули: wordlist по пути и папка-данные проекта подхватываются", async () => {
  const base = run("прогрмма")
  assert.equal(base.issues.length, 1, "без модуля опечатка видна: " + JSON.stringify(base.issues))
  assert.equal(base.issues[0].replacement, "программа")
  resetDictionaryCache()
  const mod = await loadDictionary({ modules: ["./test/fixtures/dict-module/wordlist.mjs"], projectDir: rootDir })
  assert.ok(mod.meta.modules.some((m) => m.id === "./test/fixtures/dict-module/wordlist.mjs" && m.kind === "words" && m.words >= 1), JSON.stringify(mod.meta.modules))
  const r = analyze("прогрмма", { spell: mod.spell, freq: mod.freq, commonEn: mod.commonEn })
  assert.equal(r.issues.length, 0, JSON.stringify(r.issues))
  // слово из модуля не считается ошибкой; другое слово по-прежнему ловится
  const rBad = analyze("прогрмма и превет", { spell: mod.spell, freq: mod.freq, commonEn: mod.commonEn })
  assert.equal(rBad.issues.length, 1)
  assert.equal(rBad.issues[0].replacement, "привет")

  // автоподхват папки проекта .opencode/prompt-fixer-dictionaries/<имя>/words.json (без options)
  resetDictionaryCache()
  const proj = path.join(rootDir, "test", "fixtures", "project-with-dict")
  const auto = await loadDictionary({}, proj)
  assert.ok(auto.meta.modules.some((m) => String(m.id).includes("prompt-fixer-dictionaries/extra") && m.kind === "words"), JSON.stringify(auto.meta.modules))
  const r2 = analyze("прогрмма", { spell: auto.spell, freq: auto.freq, commonEn: auto.commonEn })
  assert.equal(r2.issues.length, 0, JSON.stringify(r2.issues))

  // ошибка модуля не роняет словарь
  resetDictionaryCache()
  const bad = await loadDictionary({ modules: ["./test/fixtures/dict-module/nope.mjs"] }, rootDir)
  assert.equal(bad.meta.moduleErrors.length, 1)
  assert.equal(analyze("превет", { spell: bad.spell, freq: bad.freq, commonEn: bad.commonEn }).issues[0].replacement, "привет")
  resetDictionaryCache()
})

test("лимит находок и усечение длинного текста", () => {
  const many = "превет ".repeat(20) + "зделать ".repeat(10)
  const r = run(many, { maxIssues: 5 })
  assert.equal(r.issues.length, 5)
  assert.ok(r.total > 5)
  const long = "а".repeat(20010)
  const r2 = run(long)
  assert.equal(r2.truncated, true)
  assert.equal(r2.chars, 20000)
})

// ---------------------------------------------------------------- применение правок

test("applyIssues: только уверенные по умолчанию, спорные — по флагу", () => {
  const text = "превет я думаю что он придет"
  const r = run(text)
  const confident = applyIssues(text, r.issues, {})
  assert.equal(confident.text, "привет я думаю что он придет")
  assert.equal(confident.applied, 1)
  assert.ok(r.issues.some((it) => it.ambiguous), "спорная запятая в списке есть")
  const all = applyIssues(text, r.issues, { includeAmbiguous: true })
  assert.equal(all.text, "привет я думаю, что он придет")
})

test("applyIssues: выбор варианта через chosen и пропуск устаревших", () => {
  const text = "зделать это"
  const r = run(text)
  const it = r.issues.find((i) => i.kind === "typo")
  assert.ok(it)
  const idx = it.candidates.findIndex((c) => c.value === "сделать")
  assert.ok(idx >= 0, "среди кандидатов есть «сделать»")
  const res = applyIssues(text, r.issues, { includeAmbiguous: true, chosen: { [it.id]: idx } })
  assert.equal(res.text, "сделать это")
  assert.equal(applyOne("другой текст", it), null, "устаревшая правка не применяется")
  assert.equal(applyOne("превет мир", { start: 0, end: 6, original: "превет", replacement: "привет" }), "привет мир")
})

test("сценарий из диктовки: союзы, вводные и слипшиеся слова", () => {
  const text = "настроиться чтобы мы получили результаты, например исправлениеошибок и проверятьточка"
  const r = run(text)
  const rules = r.issues.map((i) => i.rule)
  assert.ok(rules.includes("comma_before_conjunction"))
  assert.ok(rules.includes("intro_word"))
  assert.ok(rules.includes("word_split"))
  const fixed = applyIssues(text, r.issues, { includeAmbiguous: true }).text
  assert.equal(fixed, "настроиться, чтобы мы получили результаты, например, исправление ошибок и проверять точка")
})

// ---------------------------------------------------------------- уровень Windows: современный словарь

test("строгий словарь: dictionary-ru + современная лексика, ложные слова лась/сино ловятся", () => {
  assert.equal(dict.meta.dictionary, "dictionary-ru@3")
  assert.ok(dict.meta.ruWords > 100000, "слов в базовом словаре: " + dict.meta.ruWords)
  assert.equal(dict.meta.modules[0].source, "npm")
  assert.equal(dict.meta.modules[0].removable, false)
  assert.equal(dict.meta.license, "BSD-3-Clause")
  assert.ok(dict.meta.freqWords >= 30000)
  const modern =
    "нейросеть токенизация эмбеддинг кэширование валидация рефакторинг бэкенд фронтенд фреймворк колбэк вебхук пулреквест"
  const clean = run(modern)
  assert.equal(clean.issues.length, 0, JSON.stringify(clean.issues))
  const typo = run("нейросет")
  const it = typo.issues.find((i) => i.kind === "typo")
  assert.ok(it, "опечатка найдена")
  assert.ok(
    it.candidates.some((c) => c.value === "нейросеть") && it.candidates.some((c) => c.value === "нейросети"),
    "варианты нейросети/нейросеть: " + it.candidates.map((c) => c.value).join(","),
  )
  assert.equal(run("почиму").issues[0].replacement, "почему")
  // Строгая база как у Windows: редкие/словарные артефакты 575k-словаря больше не считаются нормой
  const l = run("лась")
  assert.equal(l.issues.length, 1, JSON.stringify(l.issues))
  assert.equal(l.issues[0].kind, "typo")
  assert.equal(l.issues[0].original, "лась")
  const s = run("сино")
  assert.equal(s.issues.length, 1, JSON.stringify(s.issues))
  assert.ok(s.issues[0].candidates.some((c) => c.value === "сено"), "сено среди вариантов: " + s.issues[0].candidates.map((c) => c.value).join(","))
  assert.equal(run("лиса").issues.length, 0)
  assert.equal(run("сено").issues.length, 0)
  // Дальние опечатки по частотному словарю: оспики/осибки/ошпики подсказывают «ошибки»
  const osp = run("оспики").issues[0]
  assert.ok(osp && osp.candidates.some((c) => c.value === "ошибки"), "ошибки среди вариантов осмики: " + (osp ? osp.candidates.map((c) => c.value).join(",") : "нет находки"))
  assert.equal(run("осибки").issues[0].candidates[0].value, "ошибки")
})

test("современный словарь не ломает спорные места и разорванные слова", () => {
  const r = run("настроика плагина")
  const it = r.issues.find((i) => i.kind === "typo")
  assert.ok(it)
  assert.equal(it.ambiguous, true)
  assert.equal(it.candidates[0].value, "настройка")
  // «исправл ение» — только одна находка word_join, без ложных замен для частей
  const r2 = run("исправл ение ошибок")
  assert.equal(r2.issues.length, 1, JSON.stringify(r2.issues))
  assert.equal(r2.issues[0].kind, "join")
  assert.equal(fixAll("исправл ение ошибок"), "исправление ошибок")
})

test("слитные сочетания и контекст числа: незнаю → не знаю, врятли → вряд ли, они пишкт → пишут", () => {
  const fused = (text) => run(text).issues.find((i) => i.rule === "fused_phrase")
  const a = fused("я незнаю куда идти")
  assert.ok(a, "незнаю найдено")
  assert.equal(a.original, "незнаю")
  assert.equal(a.replacement, "не знаю")
  assert.equal(a.ambiguous, false)
  const b = fused("вообщем всё понятно")
  assert.ok(b)
  assert.equal(b.replacement, "в общем")
  assert.equal(b.ambiguous, true)
  assert.ok(b.candidates.some((c) => c.value === "вообще"))
  assert.equal(fused("мы врятли успеем").replacement, "вряд ли")
  assert.equal(fused("я попрежнему жду").replacement, "по-прежнему")
  const pm = run("помоему это хорошо").issues.find((i) => i.kind === "typo")
  assert.ok(pm)
  assert.equal(pm.candidates[0].value, "по-моему")
  // контекст числа: «они пишкт» -> пишут, «он пишкт» -> пишет
  const oni = run("они пишкт").issues.find((i) => i.kind === "typo")
  assert.equal(oni.candidates[0].value, "пишут")
  const on = run("он пишкт").issues.find((i) => i.kind === "typo")
  assert.equal(on.candidates[0].value, "пишет")
})

test("перепутанные пробелы во фразе: «ка к-то та кможн обыло» → «как-то так можно было»", () => {
  const src = "ка к-то та кможн обыло"
  const r = run(src)
  assert.equal(r.issues.length, 1, JSON.stringify(r.issues))
  const it = r.issues[0]
  assert.equal(it.kind, "space")
  assert.equal(it.rule, "phrase_spacing")
  assert.equal(it.original, src)
  assert.equal(it.replacement, "как-то так можно было")
  assert.equal(it.ambiguous, false)
  assert.deepEqual(it.candidates.map((c) => c.value), ["как-то так можно было"])
  // уверенная правка применяется без includeAmbiguous и через автоисправление при отправке
  assert.equal(applyIssues(src, r.issues).text, "как-то так можно было")
  const opts = { spell: dict.spell, freq: dict.freq, commonEn: dict.commonEn }
  const sent = fixPromptForSend(src, (t, extra) => analyze(t, { ...opts, ...extra }), { autoFix: true })
  assert.equal(sent.text, "как-то так можно было")
  assert.equal(sent.applied, 1)
  assert.equal(sent.remaining, 0)
  // соседние нормальные слова не переразбиваются
  assert.equal(fixAll("напиши ка к-то та кможн обыло"), "напиши как-то так можно было")
  assert.equal(fixAll("мой промпт та кможн обыло"), "мой промпт так можно было")
  assert.equal(fixAll("пожалуйста проверь ка к-то"), "пожалуйста, проверь как-то")
  assert.equal(run("ка к-то").issues[0].replacement, "как-то")
  // корректные фразы и обычные правила не затронуты
  assert.equal(run("как-то так можно было").issues.length, 0)
  assert.equal(run("за тем домом").issues.length, 0)
  assert.equal(run("что то").issues.length, 0)
  assert.equal(fixAll("исправл ение ошибок"), "исправление ошибок")
  assert.equal(fixAll("прогрмма для компьютера"), "программа для компьютера")
})

test("английский: словарь dictionary-en, опечатки, повторы, защита кода", () => {
  const r = runI18n("This is teh best recieve function.")
  const issues = r.issues.filter((i) => i.rule === "en_spelling")
  assert.deepEqual(issues.map((i) => i.original), ["teh", "recieve"])
  assert.deepEqual(issues.map((i) => i.replacement), ["the", "receive"])
  assert.ok(issues.every((i) => i.kind === "typo" && i.ambiguous === false && i.candidates.length >= 1))
  assert.equal(applyIssues("This is teh best recieve function.", r.issues).text, "This is the best receive function.")
  // уверенная правка реально применяется при отправке (autoFix)
  const sent = fixPromptForSend("This is teh best recieve function.", (t, extra) => analyze(t, i18nOpts(extra)), { autoFix: true })
  assert.equal(sent.text, "This is the best receive function.")
  assert.equal(sent.applied, 2)
  // повтор английского слова
  const rep = runI18n("Please check the the code.")
  assert.equal(rep.issues.length, 1)
  assert.equal(rep.issues[0].rule, "repeated_word")
  assert.equal(rep.issues[0].original, "the the")
  assert.equal(rep.issues[0].replacement, "the")
  assert.equal(rep.issues[0].ambiguous, false)
  // техническая лексика, идентификаторы и код не считаются опечатками
  const clean = [
    "OpenCode uses npm and TypeScript; opencode.jsonc, myVariable, fooBar(), console.log, snake_case_name, --verbose work fine.",
    "Don't worry, it's user's code (isn't it?).",
    "Read https://example.com/teh and check `recieve` and ```js\nconst teh = 1\n```",
    "const x = fooBar(1); // code comment",
  ]
  for (const s of clean) assert.equal(runI18n(s).issues.length, 0, s + " => " + JSON.stringify(runI18n(s).issues))
  // словарь: техническое слово и обычные английские слова валидны, опечатка — нет
  assert.ok(dict.spellEn && dict.spellEn.correct("the") && !dict.spellEn.correct("teh"))
  assert.ok(dict.enTech.has("opencode") && dict.enTech.has("const"))
  assert.ok(dict.meta.enDictWords > 40000 && dict.meta.enDictionary.startsWith("dictionary-en@"))
})

test("китайский: словарь jieba, опечатки, пунктуация, пробелы, повторы и код", () => {
  assert.ok(dict.zhWords.size > 300000, "словарь jieba загружен: " + dict.zhWords.size)
  assert.ok(dict.zhTypos.size >= 100)
  assert.equal(dict.meta.zhWords, dict.zhWords.size)
  assert.equal(dict.meta.zhDictionary, "jieba-dict (MIT)")
  assert.equal(parseChineseWords(["你好 100", "# c", "abc 5"]).get("你好"), 100)
  assert.equal(parseChineseTypos(["因该 => 应该", "# x", "bad"]).get("因该"), "应该")
  // курируемая опечатка
  const t = runI18n("因该")
  assert.equal(t.issues.length, 1)
  assert.equal(t.issues[0].rule, "zh_typo")
  assert.equal(t.issues[0].kind, "typo")
  assert.equal(t.issues[0].original, "因该")
  assert.equal(t.issues[0].replacement, "应该")
  assert.equal(t.issues[0].ambiguous, false)
  assert.equal(applyIssues("因该", t.issues).text, "应该")
  assert.equal(runI18n("时侯到了").issues.find((i) => i.rule === "zh_typo").replacement, "时候")
  // полуширинная пунктуация рядом с иероглифами -> полноширинная
  const p = runI18n("你好,世界")
  assert.equal(p.issues.length, 1)
  assert.equal(p.issues[0].rule, "zh_punctuation")
  assert.equal(p.issues[0].kind, "punct")
  assert.equal(p.issues[0].replacement, "，")
  assert.equal(p.issues[0].ambiguous, true)
  assert.equal(applyIssues("你好,世界", p.issues, { includeAmbiguous: true }).text, "你好，世界")
  // пробелы между иероглифами и вокруг полноширинной пунктуации
  const sp = runI18n("你好 ， 世界")
  assert.ok(sp.issues.every((i) => i.rule === "zh_spacing"))
  assert.equal(applyIssues("你好 ， 世界", sp.issues, { includeAmbiguous: true }).text, "你好，世界")
  // словарь jieba: разорванное пробелом слово и повтор слова
  const join = runI18n("我 们")
  const joinIssue = join.issues.find((i) => i.rule === "word_join")
  assert.ok(joinIssue, JSON.stringify(join.issues))
  assert.equal(joinIssue.replacement, "我们")
  assert.equal(joinIssue.kind, "join")
  const rep = runI18n("这个这个")
  assert.equal(rep.issues.length, 1)
  assert.equal(rep.issues[0].rule, "repeated_word")
  assert.equal(rep.issues[0].replacement, "这个")
  assert.equal(rep.issues[0].ambiguous, true)
  // код/бэктики не трогаем
  assert.equal(runI18n("`因该` 和 ```我门```").issues.length, 0)
  assert.equal(runI18n("中文English混合 без ошибок").issues.length, 0)
})

test("fixPromptForSend: автоисправление за проходы, спорные по флагу, остаток для блокировки", () => {
  const opts = { spell: dict.spell, freq: dict.freq, commonEn: dict.commonEn }
  const analyzeFn = (t, extra) => analyze(t, { ...opts, ...extra })
  const text = "превет я думаю что зделать это"
  const full = fixPromptForSend(text, analyzeFn, { autoFix: true, includeAmbiguous: true })
  assert.equal(full.text, "привет я думаю, что сделать это")
  assert.ok(full.applied >= 3, "применено: " + full.applied)
  assert.equal(full.remaining, 0)
  assert.ok(full.changes.length >= 3)

  const confident = fixPromptForSend(text, analyzeFn, { autoFix: true, includeAmbiguous: false })
  assert.ok(confident.applied >= 1)
  assert.ok(confident.remaining >= 1, "спорная запятая осталась")
  assert.ok(!confident.text.includes(", что"), "спорная запятая не применена")

  const off = fixPromptForSend(text, analyzeFn, { autoFix: false })
  assert.equal(off.text, text)
  assert.equal(off.applied, 0)
  assert.ok(off.remaining >= 3)

  // по умолчанию (без явных флагов) ничего не меняем — только сообщаем остаток
  const def = fixPromptForSend(text, analyzeFn, {})
  assert.equal(def.text, text)
  assert.equal(def.applied, 0)
  assert.ok(def.remaining >= 3)
})

test("сторонние проверки (checker-модуль): свои находки, защита от мусора и падений", async () => {
  resetDictionaryCache()
  const mod = await loadDictionary({ modules: ["./test/fixtures/checker-module/checks.mjs"] }, rootDir)
  assert.ok(
    mod.meta.modules.some((m) => m.id === "./test/fixtures/checker-module/checks.mjs" && m.kind === "checker" && m.loaded),
    JSON.stringify(mod.meta.modules),
  )
  assert.equal(mod.checkers.length, 1)
  const r = analyze("плохое слово тут", {
    spell: mod.spell,
    freq: mod.freq,
    commonEn: mod.commonEn,
    checkers: mod.checkers,
  })
  const ext = r.issues.find((i) => i.kind === "external")
  assert.ok(ext, JSON.stringify(r.issues))
  assert.equal(ext.rule, "fixture_word")
  assert.equal(ext.original, "плохое")
  assert.equal(ext.replacement, "хорошее")
  assert.equal(ext.ambiguous, false)
  assert.equal(applyIssues("плохое слово тут", r.issues, {}).text, "хорошее слово тут")

  // битый/падающий сторонний проверщик не ломает анализ
  const safe = analyze("привет", {
    spell: dict.spell,
    freq: dict.freq,
    commonEn: dict.commonEn,
    checkers: [
      { id: "boom", check() { throw new Error("boom") } },
      { id: "bad", check() { return [{ start: -1, end: 2, replacement: "x" }, { start: 0, end: 99, original: "привет" }] } },
    ],
  })
  assert.equal(safe.issues.length, 0)
  resetDictionaryCache()
})

test("установка пользовательских словарей через GUI-API: копирование, кодировки, включение/отключение", async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "pf-dict-test-"))
  try {
    const project = path.join(tmp, "project")
    await fs.mkdir(project, { recursive: true })
    // 1) txt в Windows-1251 («пфслово») + json (UTF-8)
    const txtFile = path.join(tmp, "мой-словарь.txt")
    await fs.writeFile(txtFile, Buffer.from([0xef, 0xf4, 0xf1, 0xeb, 0xee, 0xe2, 0xee, 0x0a]))
    const jsonFile = path.join(tmp, "extra.json")
    await fs.writeFile(jsonFile, JSON.stringify({ words: ["пфджейсон"] }), "utf8")
    const added = await installDictionaryPaths(project, [txtFile, jsonFile])
    assert.equal(added.length, 1)
    assert.equal(added[0].kind, "words")
    assert.equal(added[0].words, 2)
    // 2) Hunspell-пара в KOI8-R («пфхунслово»)
    const affFile = path.join(tmp, "my.aff")
    const dicFile = path.join(tmp, "my.dic")
    await fs.writeFile(affFile, "SET KOI8-R\n")
    // «пфхунслово» (п=D0 ф=C6 х=C8 у=D5 н=CE с=D3 л=CC о=CF в=D7 о=CF)
    await fs.writeFile(dicFile, Buffer.concat([Buffer.from("1\n"), Buffer.from([0xd0, 0xc6, 0xc8, 0xd5, 0xce, 0xd3, 0xcc, 0xcf, 0xd7, 0xcf, 0x0a])]))
    const addedHun = await installDictionaryPaths(project, [affFile, dicFile])
    assert.equal(addedHun.length, 1)
    assert.equal(addedHun[0].kind, "hunspell")
    assert.equal(addedHun[0].words, 1)
    // 3) JS-проверщик -> .opencode/prompt-fixer-checkers + config.dictionaries
    const checkFile = path.join(tmp, "my-check.mjs")
    await fs.writeFile(
      checkFile,
      'export default { check(text) { const i = String(text).indexOf("плохо"); return i < 0 ? [] : [{ start: i, end: i + 5, original: "плохо", replacement: "хорошо", ambiguous: false }] } }\n',
      "utf8",
    )
    const addedCheck = await installDictionaryPaths(project, [checkFile])
    assert.equal(addedCheck.length, 1)
    assert.equal(addedCheck[0].kind, "module")
    const cfg = await readProjectConfig(project)
    assert.ok(cfg.dictionaries.includes(addedCheck[0].id), JSON.stringify(cfg))
    assert.ok((await fs.stat(path.join(project, ".opencode", "prompt-fixer-checkers"))).isDirectory())

    resetDictionaryCache()
    const loaded = await loadDictionary({}, project)
    assert.ok(loaded.spell.correct("пфслово"), "слово из cp1251-списка")
    assert.ok(loaded.spell.correct("пфджейсон"), "слово из json")
    assert.ok(loaded.spell.correct("пфхунслово"), "слово из KOI8-R Hunspell")
    assert.ok(loaded.meta.modules.some((m) => m.id === added[0].id && m.kind === "words"), JSON.stringify(loaded.meta.modules))
    assert.ok(loaded.meta.modules.some((m) => m.id === addedHun[0].id && m.kind === "hunspell"), JSON.stringify(loaded.meta.modules))
    const ext = analyze("плохо", { spell: loaded.spell, freq: loaded.freq, commonEn: loaded.commonEn, checkers: loaded.checkers })
    assert.ok(ext.issues.some((i) => i.kind === "external" && i.replacement === "хорошо"), JSON.stringify(ext.issues))

    // отключение словаря через config.disabledDictionaries
    await writeProjectConfig(project, { disabledDictionaries: [added[0].id] })
    resetDictionaryCache()
    const disabled = await loadDictionary({}, project)
    assert.ok(disabled.meta.disabled.includes(added[0].id))
    assert.equal(disabled.spell.correct("пфслово"), false)
    assert.equal(disabled.spell.correct("пфхунслово"), true)
    // включение обратно
    await writeProjectConfig(project, { disabledDictionaries: [] })
    resetDictionaryCache()
    const back = await loadDictionary({}, project)
    assert.ok(back.spell.correct("пфслово"))

    // настройки отправки в конфиге проекта
    await writeProjectConfig(project, { autoFixOnSend: false, fixAmbiguous: false, allowSendWithErrors: true })
    const saved = await readProjectConfig(project)
    assert.equal(saved.autoFixOnSend, false)
    assert.equal(saved.fixAmbiguous, false)
    assert.equal(saved.allowSendWithErrors, true)
    // абсолютный путь к модулю из config.dictionaries
    const absSpec = path.join(rootDir, "test", "fixtures", "dict-module", "wordlist.mjs")
    await writeProjectConfig(project, { dictionaries: [absSpec] })
    resetDictionaryCache()
    const withSpec = await loadDictionary({}, project)
    assert.ok(withSpec.meta.modules.some((m) => m.id === absSpec && m.kind === "words" && m.source === "config"), JSON.stringify(withSpec.meta.modules))
    assert.ok(withSpec.spell.correct("прогрмма"))
  } finally {
    resetDictionaryCache()
    await fs.rm(tmp, { recursive: true, force: true })
  }
})
