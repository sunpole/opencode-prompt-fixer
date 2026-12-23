// Тестовый сторонний проверщик: находит слово «плохое» и предлагает замену.
export default {
  check(text) {
    const needle = "плохое"
    const i = String(text).indexOf(needle)
    if (i < 0) return []
    return [
      {
        rule: "fixture_word",
        start: i,
        end: i + needle.length,
        original: needle,
        replacement: "хорошее",
        ambiguous: false,
        note: "fixture",
      },
    ]
  },
}
