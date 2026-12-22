// Prompt Fixer — GUI-часть для OpenCode Desktop (contract 1.22).
// Слот composer.before: над полем ввода показывает найденные ошибки промпта, даёт править по одной,
// видеть список всех ошибок, исправить всё и переключить режим спорных мест («Спрашивать» / «Авто»).
// Анализ текста и подбор по контексту — на сервере через RPC (id "u-prompt-fixer").

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

const RPC_ID = "u-prompt-fixer";
const SLOT_ID = "prompt-fixer-bar";
const MAX_TEXT = 20000;
const DEBOUNCE_SEC = 0.45;
const MAX_ROWS = 30;

const DEFAULT_SETTINGS = {
  enabled: true,
  mode: "ask",
  maxIssues: 40,
  aiResolve: true,
  customWords: [],
};

module.exports = plugin.defineWindow((ctx) => {
  const I18n = ctx.GetService("I18n");
  const Server = ctx.GetService("Server");
  const Composer = ctx.GetService("Composer");
  const Sessions = ctx.GetService("Sessions");
  const Theme = ctx.GetService("Theme");
  const Store = ctx.GetService("Store");

  const changed = ctx.CreateSignal();
  const settingsStore = Store.Value("settings", DEFAULT_SETTINGS);

  const state = {
    issues: [],
    counts: {},
    total: 0,
    analyzedText: "",
    loading: false,
    error: "",
    open: false,
    selected: 0,
    notice: "",
    noticeParams: null,
    noticeTone: "muted",
    busy: false,
    aiBusy: false,
    undo: null,
    afterUndoSelect: false,
    selectIndex: -1,
    serverUp: true,
  };

  let disposed = false;
  let analyzeTimer = null;
  let analyzeSeq = 0;
  let resolveSeq = 0;

  // ---------- settings ----------

  function readSettings() {
    const raw = settingsStore.Get();
    const s = raw && typeof raw === "object" ? raw : {};
    const words = Array.isArray(s.customWords)
      ? s.customWords.filter((w) => typeof w === "string" && w.trim()).slice(0, 300)
      : [];
    const max = Number(s.maxIssues);
    return {
      enabled: s.enabled !== false,
      mode: s.mode === "auto" ? "auto" : "ask",
      maxIssues: Number.isFinite(max) ? Math.max(5, Math.min(120, Math.floor(max))) : 40,
      aiResolve: s.aiResolve !== false,
      customWords: words,
    };
  }

  function saveSettings(patch) {
    const next = Object.assign({}, readSettings(), patch || {});
    try {
      settingsStore.Set(next);
    } catch {
      /* ignore */
    }
  }

  // ---------- helpers ----------

  function triggerChange() {
    if (!disposed) changed.Fire();
  }

  function setNotice(key, tone, params) {
    state.notice = key || "";
    state.noticeTone = tone || "muted";
    state.noticeParams = params || null;
  }

  function readComposerText() {
    try {
      if (Composer && typeof Composer.Text === "function") return String(Composer.Text() || "");
    } catch {
      /* ignore */
    }
    return "";
  }

  function readModel() {
    try {
      if (!Composer || typeof Composer.Model !== "function") return null;
      const m = Composer.Model();
      if (m && m.providerId && m.modelId) {
        return { providerID: String(m.providerId), id: String(m.modelId) };
      }
    } catch {
      /* ignore */
    }
    return null;
  }

  function currentDirectory() {
    try {
      if (Composer && typeof Composer.Directory === "function") {
        const d = Composer.Directory();
        if (d) return d;
      }
    } catch {
      /* ignore */
    }
    try {
      const r = Sessions && typeof Sessions.Routed === "function" ? Sessions.Routed() : null;
      if (r && r.directory) return r.directory;
    } catch {
      /* ignore */
    }
    return "";
  }

  async function rpc(method, input) {
    const directory = currentDirectory();
    const opts = directory ? { directory } : undefined;
    let res;
    try {
      res = await Server.RpcAsync(RPC_ID, method, input || {}, opts);
    } catch (e) {
      throw new Error(String((e && e.message) || e));
    }
    if (!res || !res.ok) {
      let msg = res && res.error ? String(res.error) : "";
      if (res && res.json && typeof res.json === "object") {
        const j = res.json;
        if (j.message) msg = String(j.message);
        else if (j.error) msg = typeof j.error === "string" ? j.error : String(j.error.message || "");
      }
      if (!msg && res && res.text) msg = String(res.text).slice(0, 200);
      if (!msg) msg = "HTTP " + (res && res.status ? res.status : 0);
      throw new Error(msg);
    }
    const json = res.json;
    if (json && typeof json === "object" && Object.prototype.hasOwnProperty.call(json, "output")) {
      return json.output && typeof json.output === "object" ? json.output : {};
    }
    return json && typeof json === "object" ? json : {};
  }

  function applyEditValue(text, issue, value) {
    if (!issue) return null;
    if (text.slice(issue.start, issue.end) !== issue.original) return null;
    return text.slice(0, issue.start) + String(value) + text.slice(issue.end);
  }

  /** Клиентская версия применения набора правок (справа налево, без пересечений). */
  function applyMany(text, issues, includeAmbiguous, chosen) {
    const list = (Array.isArray(issues) ? issues : [])
      .filter((it) => it && (includeAmbiguous || !it.ambiguous))
      .slice()
      .sort((a, b) => b.start - a.start || b.end - a.end);
    let out = String(text);
    let applied = 0;
    let lastStart = Infinity;
    for (const it of list) {
      if (it.end > lastStart) continue;
      if (out.slice(it.start, it.end) !== it.original) continue;
      let value = it.replacement;
      if (chosen && chosen[it.id] !== undefined) {
        const idx = Number(chosen[it.id]);
        if (Number.isInteger(idx) && idx >= 0 && idx < it.candidates.length) value = it.candidates[idx].value;
      }
      out = out.slice(0, it.start) + String(value) + out.slice(it.end);
      lastStart = it.start;
      applied++;
    }
    return { text: out, applied };
  }

  function writeComposer(text, caret) {
    try {
      Composer.SetText(text);
    } catch {
      /* ignore */
    }
    try {
      if (typeof caret === "number" && typeof Composer.SetSelection === "function") Composer.SetSelection(caret, caret);
    } catch {
      /* ignore */
    }
    try {
      Composer.Focus();
    } catch {
      /* ignore */
    }
    try {
      Composer.RevealCaret();
    } catch {
      /* ignore */
    }
  }

  // ---------- analysis ----------

  function scheduleAnalyze(delaySec) {
    if (disposed) return;
    if (analyzeTimer) {
      try {
        task.cancel(analyzeTimer);
      } catch {
        /* ignore */
      }
      analyzeTimer = null;
    }
    analyzeTimer = task.delay(typeof delaySec === "number" ? delaySec : DEBOUNCE_SEC, () => {
      analyzeTimer = null;
      void runAnalyze();
    });
  }

  async function runAnalyze() {
    if (disposed) return;
    const seq = ++analyzeSeq;
    const s = readSettings();
    const text = readComposerText();
    if (!s.enabled) {
      state.issues = [];
      state.counts = {};
      state.total = 0;
      state.analyzedText = text;
      state.loading = false;
      state.error = "";
      triggerChange();
      return;
    }
    if (!text.trim()) {
      state.issues = [];
      state.counts = {};
      state.total = 0;
      state.analyzedText = text;
      state.loading = false;
      state.error = "";
      state.open = false;
      triggerChange();
      return;
    }
    state.loading = true;
    triggerChange();
    try {
      const res = await rpc("analyze", {
        text: text.slice(0, MAX_TEXT),
        maxIssues: s.maxIssues,
        extraWords: s.customWords,
      });
      if (disposed || seq !== analyzeSeq) return;
      const cur = readComposerText();
      if (cur !== text) {
        state.loading = false;
        scheduleAnalyze(0.12);
        triggerChange();
        return;
      }
      state.issues = Array.isArray(res.issues) ? res.issues : [];
      state.counts = res.counts && typeof res.counts === "object" ? res.counts : {};
      const reportedTotal = Number(res.total);
      state.total = Number.isFinite(reportedTotal) ? Math.max(state.issues.length, Math.floor(reportedTotal)) : state.issues.length;
      state.analyzedText = text;
      state.loading = false;
      state.error = "";
      if (state.afterUndoSelect) {
        const k = state.issues.findIndex((it) => it.ambiguous);
        state.selected = k >= 0 ? k : 0;
        state.afterUndoSelect = false;
      } else if (state.selectIndex >= 0) {
        state.selected = Math.min(state.selectIndex, Math.max(0, state.issues.length - 1));
        state.selectIndex = -1;
      }
      if (state.selected >= state.issues.length) state.selected = Math.max(0, state.issues.length - 1);
      if (!state.issues.length) state.open = false;
      if (state.undo && state.undo.after !== text) state.undo = null;
      if (text.length > MAX_TEXT && !state.notice) setNotice("notice.tooLong", "warning");
      triggerChange();
    } catch (e) {
      if (disposed || seq !== analyzeSeq) return;
      state.loading = false;
      state.error = String((e && e.message) || e);
      triggerChange();
    }
  }

  /** Подбор вариантов по контексту через сервер (модель из композера); при ошибке — пустой объект. */
  async function resolveChoices(issues) {
    const text = state.analyzedText;
    const items = (Array.isArray(issues) ? issues : [])
      .slice(0, 12)
      .map((it) => ({
        id: it.id,
        original: String(it.original || "").trim().slice(0, 200),
        candidates: (it.candidates || []).map((c) => String(c.value)).slice(0, 6),
      }));
    if (!items.length) return {};
    const model = readModel();
    try {
      const input = { text: text.slice(0, MAX_TEXT), items };
      if (model) input.model = model;
      const res = await rpc("resolve", input);
      if (res && res.ok && res.choices && typeof res.choices === "object") return res.choices;
    } catch {
      /* тихий откат к локальному лучшему варианту */
    }
    return {};
  }

  // ---------- actions ----------

  function beginAfterApply(nextText, caret, opts) {
    const o = opts || {};
    state.undo = { before: state.analyzedText, after: nextText };
    state.analyzedText = nextText;
    state.issues = [];
    state.counts = {};
    state.total = 0;
    state.loading = true;
    state.error = "";
    state.selected = 0;
    if (typeof o.selectIndex === "number") state.selectIndex = o.selectIndex;
    if (o.noticeKey) setNotice(o.noticeKey, o.noticeTone || "success", o.noticeParams || null);
    writeComposer(nextText, typeof caret === "number" ? caret : nextText.length);
    triggerChange();
    scheduleAnalyze(0);
  }

  function refreshComposer(delay) {
    // Если пользователь начал печатать до ответа анализа, перепроверяем.
    scheduleAnalyze(typeof delay === "number" ? delay : 0);
  }

  function applyIssueValue(issue, value) {
    const text = readComposerText();
    if (text !== state.analyzedText) {
      setNotice("notice.textChanged", "warning");
      refreshComposer(0);
      triggerChange();
      return;
    }
    const next = applyEditValue(text, issue, value);
    if (next == null) {
      setNotice("notice.textChanged", "warning");
      refreshComposer(0);
      triggerChange();
      return;
    }
    const idx = state.issues.findIndex((x) => x.id === issue.id);
    const caret = issue.start + String(value).length;
    beginAfterApply(next, caret, {
      selectIndex: Math.max(0, idx),
      noticeKey: "notice.fixed",
      noticeTone: "success",
      noticeParams: { n: 1 },
    });
  }

  function chooseCandidate(issue, idx) {
    if (state.busy || !issue) return;
    const cands = Array.isArray(issue.candidates) ? issue.candidates : [];
    const cand = cands[idx];
    if (!cand) return;
    applyIssueValue(issue, cand.value);
  }

  async function applyCurrent() {
    if (state.busy) return;
    const issue = state.issues[state.selected];
    if (!issue) return;
    const s = readSettings();
    const cands = Array.isArray(issue.candidates) ? issue.candidates : [];
    let value = cands.length ? cands[0].value : issue.replacement;
    if (s.mode === "auto" && issue.ambiguous && cands.length > 1 && s.aiResolve) {
      state.busy = true;
      state.aiBusy = true;
      setNotice("notice.ai", "muted");
      triggerChange();
      const token = ++resolveSeq;
      const choices = await resolveChoices([issue]);
      if (disposed || token !== resolveSeq) return;
      state.busy = false;
      state.aiBusy = false;
      const idx = Number(choices[issue.id]);
      if (Number.isInteger(idx) && idx >= 0 && idx < cands.length) value = cands[idx].value;
    }
    applyIssueValue(issue, value);
  }

  function skipCurrent() {
    if (!state.issues.length) return;
    state.selected = (state.selected + 1) % state.issues.length;
    setNotice("", "muted");
    triggerChange();
  }

  function selectIssue(idx) {
    if (idx < 0 || idx >= state.issues.length) return;
    state.selected = idx;
    setNotice("", "muted");
    triggerChange();
  }

  async function fixAll() {
    if (state.busy) return;
    const text = readComposerText();
    if (text !== state.analyzedText) {
      setNotice("notice.textChanged", "warning");
      refreshComposer(0);
      triggerChange();
      return;
    }
    const issues = state.issues.slice();
    if (!issues.length) return;
    const s = readSettings();

    if (s.mode === "auto") {
      state.busy = true;
      state.aiBusy = false;
      triggerChange();
      const token = ++resolveSeq;
      let chosen = {};
      const amb = issues.filter((it) => it.ambiguous && (it.candidates || []).length > 1);
      if (amb.length && s.aiResolve) {
        state.aiBusy = true;
        setNotice("notice.ai", "muted");
        triggerChange();
        chosen = await resolveChoices(amb);
        if (disposed || token !== resolveSeq) return;
      }
      state.busy = false;
      state.aiBusy = false;
      const res = applyMany(text, issues, true, chosen);
      if (res.applied > 0) {
        beginAfterApply(res.text, res.text.length, {
          selectIndex: 0,
          noticeKey: "notice.fixed",
          noticeTone: "success",
          noticeParams: { n: res.applied },
        });
      } else {
        setNotice("notice.nothing", "muted");
        triggerChange();
      }
      return;
    }

    // Режим «Спрашивать»: уверенные правки вносим сразу, спорные открываем для выбора.
    const confident = issues.filter((it) => !it.ambiguous);
    const ambiguous = issues.filter((it) => it.ambiguous);
    if (confident.length) {
      const res = applyMany(text, confident, false, {});
      if (res.applied > 0) {
        const remaining = applyMany(res.text, ambiguous, false, {}); // не применяем — только проверяем, что они остались
        state.undo = { before: text, after: res.text };
        state.analyzedText = res.text;
        state.issues = [];
        state.counts = {};
        state.total = 0;
        state.loading = true;
        state.open = true;
        state.afterUndoSelect = ambiguous.length > 0;
        state.busy = false;
        if (ambiguous.length) setNotice("notice.askAmbiguous", "warning");
        else setNotice("notice.fixed", "success", { n: res.applied });
        writeComposer(res.text, res.text.length);
        triggerChange();
        scheduleAnalyze(0);
        void remaining;
        return;
      }
    }
    if (ambiguous.length) {
      const k = state.issues.findIndex((it) => it.ambiguous);
      state.open = true;
      state.selected = k >= 0 ? k : 0;
      setNotice("notice.askAmbiguous", "warning");
    } else {
      setNotice("notice.nothing", "muted");
    }
    triggerChange();
  }

  function undoLast() {
    const u = state.undo;
    if (!u) return;
    const cur = readComposerText();
    if (cur !== u.after) {
      state.undo = null;
      triggerChange();
      return;
    }
    state.undo = null;
    state.analyzedText = u.before;
    state.issues = [];
    state.counts = {};
    state.total = 0;
    state.loading = true;
    state.error = "";
    state.selected = 0;
    setNotice("notice.undo", "muted");
    writeComposer(u.before, u.before.length);
    triggerChange();
    scheduleAnalyze(0);
  }

  function addCurrentWord() {
    const issue = state.issues[state.selected];
    if (!issue) return;
    if (!["typo", "split", "join"].includes(issue.kind)) return;
    const word = String(issue.original || "").trim().toLowerCase();
    if (!word || word.length < 3 || /\s/.test(word)) return;
    const s = readSettings();
    if (s.customWords.includes(word)) return;
    saveSettings({ customWords: s.customWords.concat([word]).slice(-300) });
    setNotice("notice.wordAdded", "success", { word });
    refreshComposer(0.05);
    triggerChange();
  }

  function setMode(mode) {
    if (mode !== "ask" && mode !== "auto") return;
    if (readSettings().mode === mode) return;
    saveSettings({ mode });
    state.busy = false;
    state.aiBusy = false;
    resolveSeq++;
    setNotice("", "muted");
    triggerChange();
  }

  function toggleOpen() {
    state.open = !state.open;
    triggerChange();
  }

  function toggleEnabled() {
    const s = readSettings();
    saveSettings({ enabled: !s.enabled });
    if (s.enabled) {
      state.issues = [];
      state.counts = {};
      state.total = 0;
      state.open = false;
      state.loading = false;
      state.error = "";
      setNotice("", "muted");
      triggerChange();
    } else {
      refreshComposer(0.05);
      triggerChange();
    }
  }

  // ---------- rendering ----------

  function kindVariant(kind) {
    if (kind === "punct" || kind === "space") return "warning";
    if (kind === "typo" || kind === "layout" || kind === "split" || kind === "join" || kind === "repeat") return "accent";
    return "neutral";
  }

  function preview(value) {
    const s = String(value == null ? "" : value).replace(/\s+/g, " ").trim();
    return s || "·";
  }

  function explainIssue(it) {
    const w = it && it.note ? String(it.note) : "";
    switch (it && it.rule) {
      case "comma_before_conjunction":
        return I18n.T("rule.commaBefore", { word: w });
      case "comma_before_but":
        return I18n.T("rule.commaBut");
      case "intro_word":
        return I18n.T("rule.intro");
      case "space_before_punct":
        return I18n.T("rule.spaceBefore");
      case "space_after_punct":
        return I18n.T("rule.spaceAfter");
      case "sentence_period":
        return I18n.T("rule.sentencePeriod");
      case "word_split":
        return I18n.T("rule.wordSplit");
      case "word_join":
        return I18n.T("rule.wordJoin");
      case "repeated_word":
        return I18n.T("rule.repeatedWord");
      case "en_layout":
      case "ru_layout":
      case "mixed_layout":
        return I18n.T("rule.layout");
      default:
        return I18n.T("rule.spelling");
    }
  }

  function describeIssue(it) {
    if (it.rule === "comma_before_conjunction" || it.rule === "comma_before_but") return explainIssue(it);
    if (it.rule === "space_before_punct" || it.rule === "space_after_punct" || it.rule === "sentence_period") return explainIssue(it);
    return preview(it.original) + " → " + preview(it.replacement);
  }

  function summaryText() {
    if (state.error) return I18n.T("status.error", { message: state.error });
    const n = state.issues.length;
    if (n > 0) {
      // Показываем и общее число находок, если список обрезан лимитом maxIssues (честность счётчика).
      if (Number.isFinite(Number(state.total)) && Number(state.total) > n) {
        return I18n.T("status.foundTotal", { n, total: state.total });
      }
      return I18n.T("status.found", { n });
    }
    if (state.loading) return I18n.T("status.checking");
    return I18n.T("status.clean");
  }

  function noticeColor() {
    if (state.noticeTone === "success") return "status-success";
    if (state.noticeTone === "warning") return "status-warning";
    if (state.noticeTone === "danger") return "status-danger";
    return "text-weak";
  }

  function renderHeader(view, s) {
    const n = state.issues.length;
    const busy = state.busy || state.loading;
    const kids = [
      ui.text(summaryText(), {
        size: 12,
        weight: n > 0 ? "semibold" : "medium",
        color: state.error ? "status-danger" : n > 0 ? "text-strong" : state.loading ? "text-weak" : "status-success",
        grow: 1,
        shrink: true,
        noWrap: true,
        truncate: true,
      }),
    ];
    if (n > 0) {
      kids.push(
        ui.segmented({
          key: "pf:mode",
          items: [
            { id: "ask", label: I18n.T("mode.ask") },
            { id: "auto", label: I18n.T("mode.auto") },
          ],
          value: s.mode,
          showLabels: true,
          onChange: view.Handler((ev) => setMode(ev && ev.value)),
        }),
      );
      kids.push(
        ui.button({
          key: "pf:fix-all",
          text: state.aiBusy ? I18n.T("notice.ai") : I18n.T("action.fixAll"),
          variant: "primary",
          size: "small",
          disabled: busy,
          onPress: view.Handler(() => fixAll()),
        }),
      );
      kids.push(
        ui.button({
          key: "pf:review",
          text: state.open ? I18n.T("action.collapse") : I18n.T("action.review"),
          variant: "outline",
          size: "small",
          disabled: false,
          onPress: view.Handler(() => toggleOpen()),
        }),
      );
    }
    return ui.row({ key: "pf:header", w: "full", gap: 6, align: "center", wrap: true }, kids);
  }

  function renderEditor(view, s, sel) {
    const n = state.issues.length;
    const it = state.issues[sel];
    if (!it) return null;
    const cands = Array.isArray(it.candidates) && it.candidates.length ? it.candidates : [{ value: it.replacement }];
    const ambiguousMulti = it.ambiguous && cands.length > 1;
    const autoContext = s.mode === "auto" && it.ambiguous && cands.length > 1 && s.aiResolve;
    const busy = state.busy || state.loading;
    const kids = [];

    kids.push(
      ui.row({ key: "pf:editor-top", w: "full", gap: 6, align: "center" }, [
        ui.badge({ text: I18n.T("kind." + it.kind), variant: kindVariant(it.kind) }),
        ui.text(I18n.T("issue.position", { i: sel + 1, n }), { size: 11, color: "text-faint", grow: 1, shrink: true, noWrap: true }),
        ui.button({
          key: "pf:prev",
          text: I18n.T("action.prev"),
          variant: "ghost",
          size: "small",
          disabled: n < 2 || state.busy,
          onPress: view.Handler(() => selectIssue((sel - 1 + n) % n)),
        }),
        ui.button({
          key: "pf:next",
          text: I18n.T("action.next"),
          variant: "ghost",
          size: "small",
          disabled: n < 2 || state.busy,
          onPress: view.Handler(() => selectIssue((sel + 1) % n)),
        }),
      ]),
    );

    kids.push(ui.text(explainIssue(it), { key: "pf:editor-why", size: 12, color: "text-weak", wrap: true }));
    kids.push(
      ui.text(preview(it.original) + "  →  " + preview(it.replacement), {
        key: "pf:editor-words",
        size: 14,
        weight: "semibold",
        color: "text-strong",
        wrap: true,
        selectable: true,
      }),
    );
    if (it.ambiguous) {
      kids.push(
        ui.text(autoContext ? I18n.T("hint.aiAuto") : I18n.T("hint.ambiguous"), {
          key: "pf:editor-hint",
          size: 11,
          color: "text-faint",
          wrap: true,
        }),
      );
    }

    const buttons = [];
    if (ambiguousMulti && !autoContext) {
      kids.push(ui.text(I18n.T("hint.choose"), { key: "pf:choose-label", size: 11, color: "text-weak", wrap: true }));
      for (let i = 0; i < cands.length && i < 4; i++) {
        const candidate = cands[i];
        buttons.push(
          ui.button({
            key: "pf:cand:" + i,
            text: preview(candidate.value),
            variant: i === 0 ? "primary" : "outline",
            size: "small",
            disabled: state.busy || state.loading,
            onPress: view.Handler(() => chooseCandidate(it, i)),
          }),
        );
      }
    } else {
      buttons.push(
        ui.button({
          key: "pf:apply",
          text: autoContext ? I18n.T("action.applyAuto") : I18n.T("action.apply"),
          variant: "primary",
          size: "small",
          disabled: state.busy || state.loading,
          onPress: view.Handler(() => applyCurrent()),
        }),
      );
    }
    buttons.push(
      ui.button({
        key: "pf:skip",
        text: I18n.T("action.skip"),
        variant: "outline",
        size: "small",
        disabled: state.busy,
        onPress: view.Handler(() => skipCurrent()),
      }),
    );
    if (["typo", "split", "join"].includes(it.kind)) {
      buttons.push(
        ui.button({
          key: "pf:add-word",
          text: I18n.T("action.addWord"),
          variant: "ghost",
          size: "small",
          disabled: state.busy,
          onPress: view.Handler(() => addCurrentWord()),
        }),
      );
    }
    kids.push(ui.row({ key: "pf:editor-buttons", w: "full", gap: 6, align: "center", wrap: true }, buttons));

    return ui.col(
      {
        key: "pf:editor",
        w: "full",
        gap: 5,
        pad: 8,
        radius: 6,
        fill: "bg-base",
        border: "border-weak",
        borderWidth: 1,
      },
      kids,
    );
  }

  function renderList(view, sel) {
    const n = state.issues.length;
    const total = Math.max(n, Number.isFinite(Number(state.total)) ? Number(state.total) : n);
    const rows = [];
    const limit = Math.min(n, MAX_ROWS);
    for (let i = 0; i < limit; i++) {
      const it = state.issues[i];
      rows.push(
        ui.row(
          {
            key: "pf:row:" + it.id + ":" + i,
            w: "full",
            gap: 6,
            align: "center",
            pad: 5,
            radius: 4,
            fill: i === sel ? "surface-selected" : undefined,
            hover: "surface-hover",
            hoverTransition: "instant",
            focusable: true,
            role: "button",
            label: describeIssue(it),
            onPress: view.Handler(() => selectIssue(i)),
          },
          [
            ui.text(String(i + 1), { size: 11, color: "text-faint", w: 16, textAlign: "end", tabular: true, noWrap: true }),
            ui.text(describeIssue(it), {
              size: 12,
              color: i === sel ? "text-strong" : "text-base",
              grow: 1,
              shrink: true,
              noWrap: true,
              truncate: true,
            }),
            ui.badge({ text: I18n.T("kind." + it.kind), variant: kindVariant(it.kind) }),
          ],
        ),
      );
    }
    const hidden = total - limit;
    if (hidden > 0) {
      rows.push(ui.text(I18n.T("action.more", { n: hidden }), { key: "pf:more", size: 11, color: "text-faint", wrap: true }));
    }
    return ui.col({ key: "pf:list", w: "full", gap: 2, maxH: 170, scrollY: true }, rows);
  }

  function renderFooter(view, sel) {
    const kids = [];
    const u = state.undo;
    if (u && readComposerText() === u.after) {
      kids.push(
        ui.button({
          key: "pf:undo",
          text: I18n.T("action.undo"),
          variant: "outline",
          size: "small",
          onPress: view.Handler(() => undoLast()),
        }),
      );
    }
    kids.push(
      ui.text(I18n.T("hint." + (readSettings().mode === "auto" ? "modeAuto" : "modeAsk")), {
        size: 11,
        color: "text-faint",
        grow: 1,
        shrink: true,
        wrap: true,
      }),
    );
    if (state.issues.length > 1) {
      kids.push(
        ui.button({
          key: "pf:fix-all-2",
          text: I18n.T("action.fixAll"),
          variant: "primary",
          size: "small",
          disabled: state.busy || state.loading,
          onPress: view.Handler(() => fixAll()),
        }),
      );
    }
    return ui.row({ key: "pf:footer", w: "full", gap: 6, align: "center" }, kids);
  }

  function buildTree(view, props) {
    const s = readSettings();
    if (!s.enabled) return null;
    const text = readComposerText();
    const n = state.issues.length;
    if (!text.trim() && n === 0 && !state.loading && !state.error) return null;

    const children = [];
    children.push(renderHeader(view, s));

    if (state.notice) {
      children.push(
        ui.text(I18n.T(state.notice, state.noticeParams || undefined), {
          key: "pf:notice",
          size: 11,
          color: noticeColor(),
          wrap: true,
        }),
      );
    }

    if (state.open && n > 0) {
      const sel = Math.max(0, Math.min(state.selected, n - 1));
      children.push(renderEditor(view, s, sel));
      children.push(renderList(view, sel));
      children.push(renderFooter(view, sel));
    }

    const rootProps = { key: "pf:root", w: "full", gap: 5, px: 8, py: 6, radius: 8 };
    if (n > 0 || state.error) {
      rootProps.fill = "surface-1";
      rootProps.border = "border-weak";
      rootProps.borderWidth = 1;
    }
    return ui.col(rootProps, children);
  }

  function slotVersion(props) {
    let themeId = "-";
    let themeScheme = "-";
    try {
      const t = Theme && typeof Theme.Current === "function" ? Theme.Current() : null;
      if (t) {
        themeId = t.id || "-";
        themeScheme = t.scheme || "-";
      }
    } catch {
      /* ignore */
    }
    let locale = "ru";
    try {
      locale = I18n.Locale().id || "ru";
    } catch {
      /* ignore */
    }
    return [
      "pf",
      changed.Version(),
      settingsStore.Version(),
      locale,
      themeId,
      themeScheme,
      props && props.sessionId ? String(props.sessionId) : "-",
      props && props.draft ? "d" : "s",
    ].join("|");
  }

  function renderSlot(view, props) {
    return view.Memo("prompt-fixer:slot", slotVersion(props), () => buildTree(view, props));
  }

  // ---------- contributions ----------

  ctx.AddSlot({
    id: SLOT_ID,
    at: "composer.before",
    order: 1,
    render: (view, props) => renderSlot(view, props),
  });

  ctx.AddCommand({
    id: "toggle",
    title: I18n.T("cmd.toggle"),
    description: I18n.T("cmd.toggleDesc"),
    keywords: "prompt fixer проверка текста опечатки орфография пунктуация раскладка",
    run: () => toggleEnabled(),
  });

  // ---------- subscriptions ----------

  try {
    Composer.TextChanged.Connect((text) => {
      if (disposed) return;
      const s = readSettings();
      if (!s.enabled) return;
      if (typeof text === "string" && text !== state.analyzedText) {
        if (state.undo && state.undo.after !== text) state.undo = null;
        if (state.notice && state.notice !== "notice.ai") setNotice("", "muted");
      }
      scheduleAnalyze(DEBOUNCE_SEC);
    });
  } catch {
    /* optional */
  }
  try {
    Composer.Submitted.Connect(() => {
      if (disposed) return;
      scheduleAnalyze(0.15);
    });
  } catch {
    /* optional */
  }
  try {
    Sessions.RoutedChanged.Connect(() => {
      if (disposed) return;
      analyzeSeq++;
      resolveSeq++;
      state.issues = [];
      state.counts = {};
      state.total = 0;
      state.analyzedText = "";
      state.loading = false;
      state.error = "";
      state.open = false;
      state.selected = 0;
      state.busy = false;
      state.aiBusy = false;
      state.undo = null;
      state.notice = "";
      triggerChange();
      scheduleAnalyze(0.25);
    });
  } catch {
    /* optional */
  }
  try {
    Server.Connected.Connect((up) => {
      state.serverUp = up !== false;
      triggerChange();
    });
  } catch {
    /* optional */
  }
  try {
    settingsStore.Changed.Connect(() => {
      if (disposed) return;
      triggerChange();
      scheduleAnalyze(0.1);
    });
  } catch {
    /* optional */
  }
  try {
    I18n.Changed.Connect(() => triggerChange());
  } catch {
    /* optional */
  }
  try {
    Theme.Changed.Connect(() => triggerChange());
  } catch {
    /* optional */
  }

  scheduleAnalyze(0.8);

  return () => {
    disposed = true;
    if (analyzeTimer) {
      try {
        task.cancel(analyzeTimer);
      } catch {
        /* ignore */
      }
      analyzeTimer = null;
    }
  };
});
