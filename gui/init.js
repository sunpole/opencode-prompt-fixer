// Prompt Fixer — GUI-часть для OpenCode Desktop (contract 1.22).
// Слот composer.before: над полем ввода показывает найденные ошибки промпта, даёт править по одной,
// видеть список всех ошибок, исправить всё и переключить режим спорных мест («Спрашивать» / «Авто»).
// Анализ текста и подбор по контексту — на сервере через RPC (id "u-prompt-fixer").

const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

const RPC_ID = "u-prompt-fixer";
const SLOT_ID = "prompt-fixer-bar";
const PANEL_ID = "prompt-fixer";
const MAX_TEXT = 20000;
const DEBOUNCE_SEC = 0.45;
const MAX_ROWS = 30;
const MAX_CANDS = 8;
const MAX_LOCAL_HISTORY = 30;
const MAX_HOOK_HISTORY = 10;
const MAX_CUSTOM_FIXES = 100;
const MAX_CUSTOM_WORDS = 300;
const MAX_AI_OUTPUT = 40000;

const DEFAULT_SETTINGS = {
  enabled: true,
  mode: "ask",
  maxIssues: 40,
  aiResolve: true,
  customWords: [],
  customFixes: [],
  showBar: true,
  autoFixOnSend: false,
  fixAmbiguous: false,
  allowSendWithErrors: true,
};

module.exports = plugin.defineWindow((ctx) => {
  const I18n = ctx.GetService("I18n");
  const Server = ctx.GetService("Server");
  const Composer = ctx.GetService("Composer");
  const Sessions = ctx.GetService("Sessions");
  const Theme = ctx.GetService("Theme");
  const Store = ctx.GetService("Store");
  const Layout = ctx.GetService("Layout");
  const Workspace = ctx.GetService("Workspace");

  const changed = ctx.CreateSignal();
  const settingsStore = Store.Value("settings", DEFAULT_SETTINGS);
  // Поля ввода: свой вариант для текущей ошибки (в карточке) и слово для словаря (в панели).
  const customEditor = typeof ctx.CreateEditor === "function" ? ctx.CreateEditor("") : makeFallbackEditor("");
  const wordEditor = typeof ctx.CreateEditor === "function" ? ctx.CreateEditor("") : makeFallbackEditor("");
  // Поля ИИ-запроса и пути/имени модуля словаря (в панели).
  const aiEditor = typeof ctx.CreateEditor === "function" ? ctx.CreateEditor("") : makeFallbackEditor("");
  const dictSpecEditor = typeof ctx.CreateEditor === "function" ? ctx.CreateEditor("") : makeFallbackEditor("");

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
    settingsBusy: false,
    dictBusy: false,
    preferAmbiguous: false,
    selectIndex: -1,
    serverUp: true,
    // ИИ-помощник по промпту.
    aiDraft: "",
    aiResult: "",
    aiModel: "",
    aiError: "",
    // Черновик поля пути/имени модуля словаря.
    dictSpecDraft: "",
    // Своя история правок (в памяти окна): [{ id, at, before, after, applied, changes }].
    history: [],
    redo: [],
    historySeq: 0,
    // История автоисправлений hook на сервере (тоже только в памяти, до перезапуска сервера).
    hookHistory: [],
    hookSeenId: "",
    // Черновик поля «свой вариант».
    customDraft: "",
    customKey: "",
    syncingCustom: false,
    // Панель.
    panelTab: "check",
    inlinePanel: false,
    draftRoute: false,
    serverInfo: null,
  };

  let disposed = false;
  let analyzeTimer = null;
  let hookTimer = null;
  let hookTimer2 = null;
  let analyzeSeq = 0;
  let resolveSeq = 0;

  function makeFallbackEditor(initial) {
    let value = String(initial || "");
    const handlers = [];
    return {
      Text: () => value,
      SetText: (t) => {
        value = String(t == null ? "" : t);
        for (const fn of handlers.slice()) fn(value);
      },
      Version: () => 1,
      Focus: () => {},
      Blur: () => {},
      Changed: { Connect: (fn) => handlers.push(fn) },
    };
  }

  // ---------- settings ----------

  function readSettings() {
    const raw = settingsStore.Get();
    const s = raw && typeof raw === "object" ? raw : {};
    const words = Array.isArray(s.customWords)
      ? s.customWords.filter((w) => typeof w === "string" && w.trim()).slice(0, MAX_CUSTOM_WORDS)
      : [];
    const fixes = [];
    if (Array.isArray(s.customFixes)) {
      for (const f of s.customFixes) {
        if (!f || typeof f !== "object") continue
        const from = String(f.from == null ? "" : f.from).trim().toLowerCase().slice(0, 64)
        const to = String(f.to == null ? "" : f.to).trim().slice(0, 64)
        if (!from || !to || /\s/.test(from)) continue
        if (fixes.some((x) => x.from === from)) continue
        fixes.push({ from, to })
        if (fixes.length >= MAX_CUSTOM_FIXES) break
      }
    }
    const max = Number(s.maxIssues);
    return {
      enabled: s.enabled !== false,
      mode: s.mode === "auto" ? "auto" : "ask",
      maxIssues: Number.isFinite(max) ? Math.max(5, Math.min(120, Math.floor(max))) : 40,
      aiResolve: s.aiResolve !== false,
      customWords: words,
      customFixes: fixes,
      showBar: s.showBar !== false,
      autoFixOnSend: s.autoFixOnSend === true,
      fixAmbiguous: s.fixAmbiguous === true,
      allowSendWithErrors: s.allowSendWithErrors !== false,
    };
  }

  /** Настройки отправки: сервер — источник истины (если статус уже получен), иначе значения из Store. */
  function serverSettings(info) {
    const i = info && typeof info === "object" ? info : null;
    const s = readSettings();
    return {
      autoFixOnSend: i && typeof i.autoFixOnSend === "boolean" ? i.autoFixOnSend : s.autoFixOnSend,
      fixAmbiguous: i && typeof i.fixAmbiguous === "boolean" ? i.fixAmbiguous : s.fixAmbiguous,
      allowSendWithErrors: i && typeof i.allowSendWithErrors === "boolean" ? i.allowSendWithErrors : s.allowSendWithErrors,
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

  // ---------- история, свой вариант, панель ----------

  function readEditor(editor) {
    try {
      if (editor && typeof editor.Text === "function") return String(editor.Text() || "");
    } catch {
      /* ignore */
    }
    return "";
  }

  // Версия host-редактора (текст/выделение/фокус). Её обязательно включать в версию view.Memo:
  // иначе Desktop кэширует снимок ui.field с focused=false, и поле не получает фокус и ввод
  // (см. anomalyco/opencode#74815: Editor.Version в версии memo).
  function editorVersion(editor) {
    try {
      return editor && typeof editor.Version === "function" ? editor.Version() : 0;
    } catch {
      return 0;
    }
  }

  function setEditor(editor, value, field) {
    const s = String(value == null ? "" : value);
    if (field === "custom") {
      state.customDraft = s;
      state.syncingCustom = true;
    }
    try {
      if (editor && typeof editor.SetText === "function") editor.SetText(s);
    } catch {
      /* ignore */
    } finally {
      if (field === "custom") state.syncingCustom = false;
    }
  }

  function issueKey(it) {
    return it ? [it.rule, it.start, it.end, it.original, it.replacement].join("|") : "";
  }

  function syncCustomValue(it) {
    const key = issueKey(it);
    if (key === state.customKey) return;
    state.customKey = key;
    const value = it ? String(it.replacement == null ? "" : it.replacement) : "";
    setEditor(customEditor, value, "custom");
  }

  function customValue() {
    return readEditor(customEditor).trim();
  }

  function customFixFromIssue(it, value) {
    if (!it) return null;
    const from = String(it.original == null ? "" : it.original).trim().toLowerCase();
    const to = String(value == null ? "" : value).trim();
    if (!from || !to || from.length > 64 || to.length > 64 || /\s/.test(from)) return null;
    if (!/^[a-zа-яё-]+$/i.test(from)) return null;
    return { from, to };
  }

  function lastHistory() {
    return state.history.length ? state.history[state.history.length - 1] : null;
  }

  function lastRedo() {
    return state.redo.length ? state.redo[state.redo.length - 1] : null;
  }

  function canUndo() {
    const e = lastHistory();
    return !!e && readComposerText() === e.after;
  }

  function canRedo() {
    const e = lastRedo();
    return !!e && readComposerText() === e.before;
  }

  function pushHistory(before, after, meta) {
    if (typeof before !== "string" || typeof after !== "string" || before === after) return null;
    const m = meta || {};
    const entry = {
      id: "l" + ++state.historySeq,
      at: Date.now(),
      source: "gui",
      before,
      after,
      applied: Number(m.applied) > 0 ? Math.floor(Number(m.applied)) : 1,
      changes: Array.isArray(m.changes) ? m.changes.slice(0, 40) : [],
    };
    state.history.push(entry);
    if (state.history.length > MAX_LOCAL_HISTORY) state.history.shift();
    state.redo = [];
    return entry;
  }

  function refreshHookHistory(notify) {
    if (disposed) return Promise.resolve();
    return rpc("history", { limit: MAX_HOOK_HISTORY })
      .then((res) => {
        if (disposed) return;
        const entries = Array.isArray(res && res.entries)
          ? res.entries.filter((e) => e && typeof e === "object" && typeof e.id === "string").slice(0, MAX_HOOK_HISTORY)
          : [];
        const newest = entries[0];
        const prev = state.hookSeenId;
        state.hookHistory = entries;
        if (newest && newest.id !== prev) {
          state.hookSeenId = newest.id;
          if (notify && prev) {
            const n = Number(newest.applied);
            setNotice("notice.hookFixed", "success", { n: Number.isFinite(n) && n > 0 ? Math.floor(n) : 0 });
          }
        }
        triggerChange();
      })
      .catch(() => {});
  }

  function refreshServerInfo() {
    if (disposed) return Promise.resolve();
    return rpc("status", {})
      .then((res) => {
        if (disposed) return;
        state.serverInfo = res && typeof res === "object" ? res : null;
        triggerChange();
      })
      .catch(() => {});
  }

  /** Новый чат (черновик) ещё не имеет sessionId — боковая панель там недоступна, показываем её прямо в полосе. */
  function isDraftProps(props) {
    return !!(props && props.draft && !props.sessionId);
  }

  function openPanel(sessionId, tab, draftMode) {
    if (typeof tab === "string" && ["check", "history", "custom", "ai", "settings"].includes(tab)) state.panelTab = tab;
    refreshServerInfo();
    refreshHookHistory(false);
    if (draftMode) {
      state.inlinePanel = true;
      triggerChange();
      return;
    }
    try {
      if (Layout && typeof Layout.OpenPanel === "function") {
        Layout.OpenPanel(PANEL_ID, sessionId ? { sessionId } : undefined);
      }
    } catch {
      /* ignore */
    }
    triggerChange();
  }

  function closePanel(sessionId, draftMode) {
    if (draftMode) {
      state.inlinePanel = false;
      triggerChange();
      return;
    }
    try {
      if (Layout && typeof Layout.ClosePanel === "function") {
        Layout.ClosePanel(PANEL_ID, sessionId ? { sessionId } : undefined);
      } else if (Layout && typeof Layout.HidePanel === "function") {
        Layout.HidePanel(PANEL_ID, sessionId ? { sessionId } : undefined);
      }
    } catch {
      /* ignore */
    }
    triggerChange();
  }

  function togglePanel(sessionId, draftMode) {
    if (draftMode) {
      state.inlinePanel = !state.inlinePanel;
      if (state.inlinePanel) {
        refreshServerInfo();
        refreshHookHistory(false);
      }
      triggerChange();
      return;
    }
    try {
      if (Layout && typeof Layout.TogglePanel === "function") {
        Layout.TogglePanel(PANEL_ID, sessionId ? { sessionId } : undefined);
        return;
      }
    } catch {
      /* ignore */
    }
    openPanel(sessionId);
  }

  function toggleShowBar() {
    const s = readSettings();
    saveSettings({ showBar: !s.showBar });
    triggerChange();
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
    const items = [];
    let lastStart = Infinity;
    for (const it of list) {
      if (it.end > lastStart) continue;
      if (out.slice(it.start, it.end) !== it.original) continue;
      let value = it.replacement;
      if (chosen && chosen[it.id] !== undefined) {
        const idx = Number(chosen[it.id]);
        if (Number.isInteger(idx) && idx >= 0 && idx < it.candidates.length) value = it.candidates[idx].value;
      }
      items.push({ original: it.original, value: String(value), rule: it.rule, kind: it.kind });
      out = out.slice(0, it.start) + String(value) + out.slice(it.end);
      lastStart = it.start;
      applied++;
    }
    return { text: out, applied, items };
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
      syncCustomValue(null);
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
      syncCustomValue(null);
      triggerChange();
      return;
    }
    state.loading = true;
    const startedAt = Date.now();
    triggerChange();
    try {
      const res = await rpc("analyze", {
        text: text.slice(0, MAX_TEXT),
        maxIssues: s.maxIssues,
        extraWords: s.customWords,
        customFixes: s.customFixes,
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
      state.lastAnalyzeMs = Math.max(0, Date.now() - startedAt);
      state.lastAnalyzeAt = Date.now();
      if (state.preferAmbiguous) {
        const k = state.issues.findIndex((it) => it.ambiguous);
        state.selected = k >= 0 ? k : 0;
        state.preferAmbiguous = false;
      } else if (state.selectIndex >= 0) {
        state.selected = Math.min(state.selectIndex, Math.max(0, state.issues.length - 1));
        state.selectIndex = -1;
      }
      if (state.selected >= state.issues.length) state.selected = Math.max(0, state.issues.length - 1);
      if (!state.issues.length) state.open = false;
      syncCustomValue(state.issues[state.selected]);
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
    const before = state.analyzedText;
    if (!o.noHistory) pushHistory(before, nextText, { applied: o.applied || 1, changes: o.changes });
    state.analyzedText = nextText;
    state.issues = [];
    state.counts = {};
    state.total = 0;
    state.loading = true;
    state.error = "";
    state.selected = 0;
    if (typeof o.selectIndex === "number") state.selectIndex = o.selectIndex;
    if (o.open) state.open = true;
    if (o.preferAmbiguous) state.preferAmbiguous = true;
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
      changes: [{ original: issue.original, replacement: String(value), rule: issue.rule }],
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
    syncCustomValue(state.issues[state.selected]);
    setNotice("", "muted");
    triggerChange();
  }

  function selectIssue(idx) {
    if (idx < 0 || idx >= state.issues.length) return;
    state.selected = idx;
    syncCustomValue(state.issues[idx]);
    setNotice("", "muted");
    triggerChange();
  }

  function selectIssueFromPanel(idx) {
    if (idx < 0 || idx >= state.issues.length) return;
    state.selected = idx;
    state.open = true;
    syncCustomValue(state.issues[idx]);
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
          applied: res.applied,
          changes: res.items,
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
        state.busy = false;
        beginAfterApply(res.text, res.text.length, {
          open: ambiguous.length > 0,
          preferAmbiguous: ambiguous.length > 0,
          applied: res.applied,
          changes: res.items,
          noticeKey: ambiguous.length ? "notice.askAmbiguous" : "notice.fixed",
          noticeTone: ambiguous.length ? "warning" : "success",
          noticeParams: ambiguous.length ? null : { n: res.applied },
          noNotice: false,
        });
        return;
      }
    }
    if (ambiguous.length) {
      const k = state.issues.findIndex((it) => it.ambiguous);
      state.open = true;
      state.selected = k >= 0 ? k : 0;
      syncCustomValue(state.issues[state.selected]);
      setNotice("notice.askAmbiguous", "warning");
    } else {
      setNotice("notice.nothing", "muted");
    }
    triggerChange();
  }

  function restoreText(text, noticeKey, noticeParams, openCard) {
    analyzeSeq++;
    resolveSeq++;
    state.analyzedText = text;
    state.issues = [];
    state.counts = {};
    state.total = 0;
    state.loading = true;
    state.error = "";
    state.selected = 0;
    state.busy = false;
    state.aiBusy = false;
    state.open = !!openCard;
    if (noticeKey) setNotice(noticeKey, "muted", noticeParams || null);
    writeComposer(text, text.length);
    triggerChange();
    scheduleAnalyze(0);
  }

  function undoLast() {
    const e = lastHistory();
    if (!e) return;
    const cur = readComposerText();
    if (cur !== e.after) {
      setNotice("notice.textChanged", "warning");
      triggerChange();
      return;
    }
    state.history.pop();
    state.redo.push(e);
    restoreText(e.before, "notice.undo", null, true);
  }

  function redoLast() {
    const e = lastRedo();
    if (!e) return;
    const cur = readComposerText();
    if (cur !== e.before) {
      setNotice("notice.textChanged", "warning");
      triggerChange();
      return;
    }
    state.redo.pop();
    state.history.push(e);
    restoreText(e.after, "notice.redo", null, true);
  }

  function restoreToSnapshot(target, noticeKey) {
    if (typeof target !== "string") return;
    const cur = readComposerText();
    if (cur === target) {
      setNotice("notice.nothing", "muted");
      triggerChange();
      return;
    }
    pushHistory(cur, target, { applied: 1, changes: [] });
    restoreText(target, noticeKey || "notice.restored");
  }

  function applyCustomValue(override) {
    if (state.busy) return;
    const issue = state.issues[state.selected];
    if (!issue) return;
    const raw = override === undefined || override === null ? customValue() : String(override);
    const value = raw.trim().slice(0, 200);
    if (!value) {
      setNotice("notice.customEmpty", "warning");
      triggerChange();
      return;
    }
    applyIssueValue(issue, value);
  }

  function rememberCustomFix() {
    if (state.busy) return;
    const issue = state.issues[state.selected];
    const value = customValue().slice(0, 64);
    const fix = customFixFromIssue(issue, value);
    if (!fix) {
      setNotice("notice.customInvalid", "warning");
      triggerChange();
      return;
    }
    const s = readSettings();
    const rest = s.customFixes.filter((f) => f.from !== fix.from);
    saveSettings({ customFixes: rest.concat([fix]).slice(-MAX_CUSTOM_FIXES) });
    setNotice("notice.fixRemembered", "success", { from: fix.from, to: fix.to });
    refreshComposer(0.05);
    triggerChange();
  }

  function addWords(list) {
    const s = readSettings();
    const words = s.customWords.slice();
    let added = 0;
    for (const raw of list) {
      const w = String(raw == null ? "" : raw).trim().toLowerCase().slice(0, 64);
      if (!w || words.includes(w)) continue;
      words.push(w);
      added++;
      if (words.length >= MAX_CUSTOM_WORDS) break;
    }
    if (!added) return 0;
    saveSettings({ customWords: words.slice(-MAX_CUSTOM_WORDS) });
    return added;
  }

  function addCurrentWord() {
    const issue = state.issues[state.selected];
    if (!issue) return;
    if (!["typo", "split", "join"].includes(issue.kind)) return;
    const word = String(issue.original || "").trim().toLowerCase();
    if (!word || word.length < 3 || /\s/.test(word)) return;
    if (!addWords([word])) return;
    setNotice("notice.wordAdded", "success", { word });
    refreshComposer(0.05);
    triggerChange();
  }

  function addWordFromPanel() {
    const w = readEditor(wordEditor).trim().toLowerCase().slice(0, 64);
    if (!w) {
      setNotice("notice.wordEmpty", "warning");
      triggerChange();
      return;
    }
    const added = addWords([w]);
    if (added) {
      setEditor(wordEditor, "", "word");
      setNotice("notice.wordAdded", "success", { word: w });
      refreshComposer(0.05);
    } else setNotice("", "muted");
    triggerChange();
  }

  function removeCustomWord(idx) {
    const s = readSettings();
    if (idx < 0 || idx >= s.customWords.length) return;
    const word = s.customWords[idx];
    saveSettings({ customWords: s.customWords.filter((_, i) => i !== idx) });
    setNotice("notice.wordRemoved", "muted", { word });
    refreshComposer(0.05);
    triggerChange();
  }

  function removeCustomFix(idx) {
    const s = readSettings();
    if (idx < 0 || idx >= s.customFixes.length) return;
    const fix = s.customFixes[idx];
    saveSettings({ customFixes: s.customFixes.filter((_, i) => i !== idx) });
    setNotice("notice.fixRemoved", "muted", { from: fix.from });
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

  function toggleAiResolve() {
    const s = readSettings();
    saveSettings({ aiResolve: !s.aiResolve });
    refreshComposer(0.05);
    triggerChange();
  }

  function toggleOpen() {
    state.open = !state.open;
    syncCustomValue(state.issues[state.selected]);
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
      syncCustomValue(null);
      setNotice("", "muted");
      triggerChange();
    } else {
      refreshComposer(0.05);
      triggerChange();
    }
  }

  function setEnabled(value) {
    if (!!value !== readSettings().enabled) toggleEnabled();
  }

  function setPanelTab(tab) {
    if (!["check", "history", "custom", "ai", "settings"].includes(tab)) return;
    state.panelTab = tab;
    if (tab === "history") refreshHookHistory(false);
    if (tab === "custom") refreshServerInfo();
    triggerChange();
  }

  // ---------- настройки отправки (RPC settings) ----------

  async function updateServerSetting(key, value) {
    if (state.settingsBusy) return;
    state.settingsBusy = true;
    triggerChange();
    try {
      const input = {};
      input[key] = !!value;
      const res = await rpc("settings", input);
      if (disposed) return;
      if (!res || res.ok === false) {
        setNotice("notice.settingFailed", "warning", { message: String((res && res.error) || I18n.T("notice.serverError")) });
      } else {
        state.serverInfo = Object.assign({}, state.serverInfo || {}, {
          autoFixOnSend: typeof res.autoFixOnSend === "boolean" ? res.autoFixOnSend : !!value,
          fixAmbiguous: typeof res.fixAmbiguous === "boolean" ? res.fixAmbiguous : readSettings().fixAmbiguous,
          allowSendWithErrors: typeof res.allowSendWithErrors === "boolean" ? res.allowSendWithErrors : readSettings().allowSendWithErrors,
        });
        const patch = {};
        patch[key] = !!value;
        saveSettings(patch);
        setNotice("notice.settingSaved", "success");
      }
    } catch (e) {
      if (!disposed) setNotice("notice.settingFailed", "warning", { message: String((e && e.message) || e) });
    } finally {
      if (!disposed) {
        state.settingsBusy = false;
        triggerChange();
      }
    }
  }

  // ---------- словари и сторонние проверки (RPC dictionaries) ----------

  async function runDictAction(input, okKey, okParams) {
    if (state.dictBusy) return null;
    state.dictBusy = true;
    setNotice("dict.loading", "muted");
    triggerChange();
    try {
      const res = await rpc("dictionaries", input);
      if (disposed) return null;
      if (res && res.dictionary && typeof res.dictionary === "object") {
        state.serverInfo = Object.assign({}, state.serverInfo || {}, { dictionaryLoaded: true, dictionary: res.dictionary });
      }
      if (!res || res.ok === false) {
        setNotice("notice.dictFailed", "warning", { message: String((res && res.error) || I18n.T("notice.serverError")) });
        return res || null;
      }
      const params = typeof okParams === "function" ? okParams(res) : okParams || null;
      setNotice(okKey || "", "success", params);
      scheduleAnalyze(0.05);
      return res;
    } catch (e) {
      if (!disposed) setNotice("notice.dictFailed", "warning", { message: String((e && e.message) || e) });
      return null;
    } finally {
      if (!disposed) {
        state.dictBusy = false;
        triggerChange();
      }
    }
  }

  async function addDictPaths(paths, name) {
    const list = (Array.isArray(paths) ? paths : []).filter((p) => typeof p === "string" && p.trim()).map((p) => p.trim().slice(0, 2048));
    if (!list.length) return;
    const input = { action: "addPaths", paths: list };
    if (name) input.name = String(name).slice(0, 64);
    return runDictAction(input, "dict.added", (res) => ({ n: Array.isArray(res.added) ? res.added.length : 0 }));
  }

  async function pickDictFiles() {
    if (!Workspace || typeof Workspace.PickFileAsync !== "function") {
      setNotice("dict.noPicker", "warning");
      triggerChange();
      return;
    }
    let picked = null;
    try {
      picked = await Workspace.PickFileAsync({
        title: I18n.T("dict.pickFilesTitle"),
        multiple: true,
        extensions: ["aff", "dic", "txt", "json", "mjs", "js", "cjs"],
      });
    } catch {
      picked = null;
    }
    if (disposed || !picked) return;
    const list = Array.isArray(picked) ? picked : [picked];
    await addDictPaths(list);
  }

  async function pickDictFolder() {
    if (!Workspace || typeof Workspace.PickDirectoryAsync !== "function") {
      setNotice("dict.noPicker", "warning");
      triggerChange();
      return;
    }
    let folder = null;
    try {
      folder = await Workspace.PickDirectoryAsync({ title: I18n.T("dict.pickFolderTitle") });
    } catch {
      folder = null;
    }
    if (disposed || !folder) return;
    await addDictPaths([folder]);
  }

  async function addDictSpecFromPanel() {
    const spec = readEditor(dictSpecEditor).trim().slice(0, 160);
    if (!spec) {
      setNotice("notice.moduleEmpty", "warning");
      triggerChange();
      return;
    }
    const res = await runDictAction({ action: "addSpec", spec }, "dict.specAdded", { spec });
    if (res && res.ok !== false) setEditor(dictSpecEditor, "", "dictSpec");
  }

  function toggleDict(id, enable) {
    const value = String(id == null ? "" : id).slice(0, 256);
    if (!value) return null;
    return runDictAction(
      { action: enable ? "enable" : "disable", id: value },
      enable ? "dict.enabledNotice" : "dict.disabledNotice",
      { id: value },
    );
  }

  function removeDictSpec(id) {
    const value = String(id == null ? "" : id).slice(0, 256);
    if (!value) return null;
    return runDictAction({ action: "removeSpec", id: value }, "dict.removedSpec", { spec: value });
  }

  // ---------- ИИ-помощник по промпту (RPC ai) ----------

  /** Текст ошибки ИИ для интерфейса: сообщение сервера + подсказка про VPN, если она нужна. */
  function aiFailureMessage(res) {
    const base = String((res && res.error) || I18n.T("ai.emptyResponse"));
    return res && res.vpnHint ? base + " " + I18n.T("ai.vpnHint") : base;
  }

  function aiQuick(presetKey) {
    if (state.aiBusy) return;
    const preset = I18n.T(presetKey);
    setEditor(aiEditor, preset, "ai");
    void runAi(preset);
  }

  async function runAi(override) {
    if (state.aiBusy) return;
    const request = String(override !== undefined ? override : readEditor(aiEditor)).trim().slice(0, 4000);
    if (!request) {
      setNotice("ai.emptyRequest", "warning");
      triggerChange();
      return;
    }
    const text = readComposerText();
    if (!text.trim()) {
      setNotice("ai.noText", "warning");
      triggerChange();
      return;
    }
    state.aiBusy = true;
    state.aiError = "";
    state.aiModel = "";
    setNotice("ai.busy", "muted");
    triggerChange();
    try {
      const input = { text: text.slice(0, MAX_TEXT), request };
      const model = readModel();
      if (model) input.model = model;
      const res = await rpc("ai", input);
      if (disposed) return;
      if (!res || res.ok === false || typeof res.text !== "string" || !res.text.trim()) {
        const msg = aiFailureMessage(res);
        state.aiError = msg;
        setNotice("ai.failed", "warning", { message: msg });
        return;
      }
      state.aiResult = res.text.trim().slice(0, MAX_AI_OUTPUT);
      state.aiModel = typeof res.usedModel === "string" ? res.usedModel.slice(0, 200) : "";
      state.aiError = "";
      setNotice("", "muted");
    } catch (e) {
      if (!disposed) {
        const msg = String((e && e.message) || e);
        state.aiError = msg;
        setNotice("ai.failed", "warning", { message: msg });
      }
    } finally {
      if (!disposed) {
        state.aiBusy = false;
        triggerChange();
      }
    }
  }

  /** Подставляет ответ ИИ в поле ввода одним действием (с отменой через историю). */
  function applyAiText(result, noticeKey) {
    const value = String(result == null ? "" : result).trim();
    if (!value) return;
    const before = readComposerText();
    if (before === value) {
      setNotice("notice.nothing", "muted");
      triggerChange();
      return;
    }
    pushHistory(before, value, { applied: 1, changes: [] });
    state.aiResult = "";
    state.aiError = "";
    restoreText(value, noticeKey || "ai.applyNotice", null, false);
  }

  function applyAiResult() {
    applyAiText(state.aiResult, "ai.applyNotice");
  }

  /** Кнопка без текста в полосе: сразу исправить ошибки и орфографию через ИИ и подставить ответ в поле. */
  async function fixWithAi() {
    if (state.aiBusy || state.busy) return;
    const text = readComposerText();
    if (!text.trim()) {
      setNotice("ai.noText", "warning");
      triggerChange();
      return;
    }
    const request = I18n.T("ai.presetFix");
    state.aiBusy = true;
    state.aiError = "";
    state.aiModel = "";
    setNotice("ai.busy", "muted");
    triggerChange();
    try {
      const input = { text: text.slice(0, MAX_TEXT), request };
      const model = readModel();
      if (model) input.model = model;
      const res = await rpc("ai", input);
      if (disposed) return;
      if (!res || res.ok === false || typeof res.text !== "string" || !res.text.trim()) {
        const msg = aiFailureMessage(res);
        state.aiError = msg;
        setNotice("ai.failed", "warning", { message: msg });
        return;
      }
      state.aiModel = typeof res.usedModel === "string" ? res.usedModel.slice(0, 200) : "";
      applyAiText(res.text, "ai.fixApplied");
    } catch (e) {
      if (!disposed) {
        const msg = String((e && e.message) || e);
        state.aiError = msg;
        setNotice("ai.failed", "warning", { message: msg });
      }
    } finally {
      if (!disposed) {
        state.aiBusy = false;
        triggerChange();
      }
    }
  }

  // ---------- rendering ----------

  function kindVariant(kind) {
    if (kind === "punct" || kind === "space" || kind === "grammar") return "warning";
    if (kind === "typo" || kind === "layout" || kind === "split" || kind === "join" || kind === "repeat" || kind === "brand" || kind === "custom") return "accent";
    return "neutral";
  }

  function preview(value) {
    const s = String(value == null ? "" : value).replace(/\s+/g, " ").trim();
    return s || "·";
  }

  /** Локализованная подпись значения сервера (тип/источник словаря) с откатом к исходной строке. */
  function locOr(key, fallback) {
    try {
      const s = I18n.T(key);
      if (s && s !== key) return s;
    } catch {
      /* ignore */
    }
    return String(fallback == null ? "" : fallback);
  }

  function dictKindLabel(kind) {
    const raw = String(kind == null ? "" : kind);
    return locOr("dict.kind." + raw, raw || "?");
  }

  function dictSourceLabel(source) {
    const raw = String(source == null ? "" : source);
    return locOr("dict.source." + raw, raw || "?");
  }

  function explainIssue(it) {
    const w = it && it.note ? String(it.note) : "";
    if (it && it.kind === "external") return I18n.T("rule.external", { note: w || String(it.rule || "") || I18n.T("kind.external") });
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
      case "brand_translit":
        return I18n.T("rule.brand", { brand: w });
      case "custom_fix":
        return I18n.T("rule.custom");
      case "tsya_infinitive":
      case "tsya_third_person":
        return I18n.T("rule.tsya");
      case "fused_phrase":
        return I18n.T("rule.fusedPhrase");
      case "phrase_spacing":
        return I18n.T("rule.phraseSpacing");
      case "en_spelling":
        return I18n.T("rule.enSpelling");
      case "zh_typo":
        return I18n.T("rule.zhTypo");
      case "zh_punctuation":
        return I18n.T("rule.zhPunctuation");
      case "zh_spacing":
        return I18n.T("rule.zhSpacing");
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
    if (!readComposerText().trim()) return I18n.T("status.idle");
    return I18n.T("status.clean");
  }

  function noticeColor() {
    if (state.noticeTone === "success") return "status-success";
    if (state.noticeTone === "warning") return "status-warning";
    if (state.noticeTone === "danger") return "status-danger";
    return "text-weak";
  }

  function renderHeader(view, s, props) {
    const n = state.issues.length;
    const busy = state.busy || state.loading;
    const kids = [
      ui.text(summaryText(), {
        size: 12,
        weight: n > 0 ? "semibold" : "medium",
        color: state.error ? "status-danger" : n > 0 ? "text-strong" : state.loading ? "text-weak" : readComposerText().trim() ? "status-success" : "text-weak",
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
          text: state.aiBusy ? I18n.T("action.working") : I18n.T("action.fixAll"),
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
    const draftMode = isDraftProps(props);
    // Кнопки без текста: вернуть (стрелка назад), повторить (стрелка вперёд) и исправить всё ИИ.
    kids.push(
      ui.iconButton({
        key: "pf:bar-undo",
        icon: "arrow-left",
        label: I18n.T("action.undo"),
        help: I18n.T("action.undo"),
        variant: "ghost",
        size: "small",
        disabled: !canUndo() || state.busy,
        onPress: view.Handler(() => undoLast()),
      }),
    );
    kids.push(
      ui.iconButton({
        key: "pf:bar-redo",
        icon: "arrow-right",
        label: I18n.T("action.redo"),
        help: I18n.T("action.redo"),
        variant: "ghost",
        size: "small",
        disabled: !canRedo() || state.busy,
        onPress: view.Handler(() => redoLast()),
      }),
    );
    kids.push(
      ui.iconButton({
        key: "pf:bar-ai-fix",
        icon: "brain",
        label: I18n.T("action.aiFix"),
        help: I18n.T("action.aiFixHelp"),
        variant: "ghost",
        size: "small",
        disabled: state.aiBusy || state.busy || !readComposerText().trim(),
        onPress: view.Handler(() => fixWithAi()),
      }),
    );
    // Постоянный вход в подробную панель — даже когда ошибок нет или поле пустое.
    kids.push(
      ui.button({
        key: "pf:open-ai",
        text: I18n.T("action.ai"),
        variant: "ghost",
        size: "small",
        help: I18n.T("ai.heading"),
        onPress: view.Handler(() => openPanel(props && props.sessionId, "ai", draftMode)),
      }),
    );
    kids.push(
      ui.button({
        key: "pf:open-panel",
        text: I18n.T("action.panel"),
        variant: "ghost",
        size: "small",
        help: I18n.T("action.panelHelp"),
        onPress: view.Handler(() => openPanel(props && props.sessionId, undefined, draftMode)),
      }),
    );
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
      for (let i = 0; i < cands.length && i < MAX_CANDS; i++) {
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

    // Свой вариант: если ни один предложенный вариант не подходит — ввести свой и применить/запомнить.
    kids.push(
      ui.row({ key: "pf:custom-row", w: "full", gap: 6, align: "center", wrap: true }, [
        ui.text(I18n.T("custom.label"), { key: "pf:custom-label", size: 11, color: "text-weak", noWrap: true }),
        ui.field({
          key: "pf:custom",
          editor: customEditor,
          placeholder: I18n.T("custom.placeholder"),
          grow: 1,
          minW: 140,
          // Enter в поле сразу применяет введённый вариант (без перерисовки слота на каждый символ).
          onSubmit: view.Handler((ev) => applyCustomValue(ev && ev.text !== undefined ? ev.text : undefined)),
        }),
        ui.button({
          key: "pf:custom-apply",
          text: I18n.T("action.applyCustom"),
          variant: "outline",
          size: "small",
          disabled: busy,
          onPress: view.Handler(() => applyCustomValue()),
        }),
        ui.button({
          key: "pf:custom-remember",
          text: I18n.T("action.remember"),
          variant: "ghost",
          size: "small",
          disabled: busy,
          help: I18n.T("custom.rememberHelp"),
          onPress: view.Handler(() => rememberCustomFix()),
        }),
      ]),
    );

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
    if (canUndo()) {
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
    if (canRedo()) {
      kids.push(
        ui.button({
          key: "pf:redo",
          text: I18n.T("action.redo"),
          variant: "outline",
          size: "small",
          onPress: view.Handler(() => redoLast()),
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
    state.draftRoute = isDraftProps(props);
    const s = readSettings();
    if (!s.enabled || !s.showBar) return null;
    const text = readComposerText();
    const n = state.issues.length;
    // Показываем компактную полосу всегда, пока проверка включена (даже при пустом поле) — с кнопкой «Панель».
    const children = [];
    children.push(renderHeader(view, s, props));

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
    } else if (canUndo() || canRedo()) {
      // После исправления последней ошибки или при закрытой карточке отмена/повтор всё равно доступны.
      const row = [];
      if (canUndo()) {
        row.push(
          ui.button({
            key: "pf:undo",
            text: I18n.T("action.undo"),
            variant: "outline",
            size: "small",
            onPress: view.Handler(() => undoLast()),
          }),
        );
      }
      if (canRedo()) {
        row.push(
          ui.button({
            key: "pf:redo",
            text: I18n.T("action.redo"),
            variant: "outline",
            size: "small",
            onPress: view.Handler(() => redoLast()),
          }),
        );
      }
      children.push(ui.row({ key: "pf:history-bar", w: "full", gap: 6, align: "center", wrap: true }, row));
    }

    // Новый чат (черновик): боковая панель хоста ещё недоступна — показываем её прямо под полосой.
    if (state.inlinePanel && state.draftRoute) {
      children.push(ui.divider({ key: "pf:inline-divider" }));
      children.push(
        ui.col(
          { key: "pf:inline-panel", w: "full", maxH: 520, scrollY: true },
          [buildPanel(view, props)],
        ),
      );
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
      "e" + editorVersion(customEditor),
    ].join("|");
  }

  function renderSlot(view, props) {
    return view.Memo("prompt-fixer:slot", slotVersion(props), () => buildTree(view, props));
  }

  // ---------- постоянная панель (боковая область сессии) ----------

  function fmtTime(ts) {
    const d = new Date(Number(ts) || 0);
    const p = (x) => String(x).padStart(2, "0");
    return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }

  function briefDiff(before, after) {
    const a = preview(before);
    const b = preview(after);
    return (a.length > 80 ? a.slice(0, 79) + "…" : a) + "  →  " + (b.length > 80 ? b.slice(0, 79) + "…" : b);
  }

  function describeChanges(changes, max) {
    if (!Array.isArray(changes)) return "";
    return changes
      .filter((c) => c && c.original !== undefined)
      .slice(0, typeof max === "number" ? max : 4)
      .map((c) => preview(c.original) + " → " + preview(c.replacement !== undefined ? c.replacement : c.value))
      .join(I18n.T("common.semiSep"));
  }

  function panelVersion(props) {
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
      "pfp",
      changed.Version(),
      settingsStore.Version(),
      locale,
      themeId,
      themeScheme,
      state.panelTab,
      props && props.sessionId ? String(props.sessionId) : "-",
      "e" + editorVersion(wordEditor) + "." + editorVersion(aiEditor) + "." + editorVersion(dictSpecEditor),
    ].join("|");
  }

  function renderPanelCheck(view, s, info, props) {
    const text = readComposerText();
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const n = state.issues.length;
    const total = Number.isFinite(Number(state.total)) ? Math.max(n, Number(state.total)) : n;
    const kids = [];
    if (!s.enabled) {
      kids.push(ui.text(I18n.T("status.disabled"), { key: "pfp:disabled", size: 12, color: "text-weak", wrap: true }));
      return ui.col({ key: "pfp:check", w: "full", gap: 6 }, kids);
    }
    kids.push(ui.text(I18n.T("panel.stats", { chars: text.length, words }), { key: "pfp:stats", size: 11, color: "text-weak", wrap: true }));
    kids.push(
      ui.text(summaryText(), {
        key: "pfp:status",
        size: 12,
        weight: "semibold",
        color: state.error ? "status-danger" : n > 0 ? "text-strong" : state.loading ? "text-weak" : text.trim() ? "status-success" : "text-weak",
        wrap: true,
      }),
    );
    if (info) {
      const dict = info.dictionary && typeof info.dictionary === "object" ? info.dictionary : null;
      const dictText = info.dictionaryLoaded
        ? I18n.T("panel.dictLoaded", {
            ru: dict && dict.ruWords ? dict.ruWords : "?",
            en: dict ? (dict.enDictWords || dict.enWords || "?") : "?",
            zh: dict && dict.zhWords ? dict.zhWords : "?",
          })
        : I18n.T("panel.dictLoading");
      kids.push(ui.text(I18n.T("panel.serverInfo", { dict: dictText }), { key: "pfp:info", size: 11, color: "text-weak", wrap: true }));
      const mods = dict && Array.isArray(dict.modules) ? dict.modules.filter((m) => m && m.loaded) : [];
      if (mods.length) {
        const sep = I18n.T("common.semiSep");
        const list = mods
          .map((m) =>
            I18n.T("panel.moduleSummary", {
              id: String(m.id),
              kind: dictKindLabel(m.kind),
              words: m.words ? I18n.T("panel.moduleWords", { words: m.words }) : "",
            }),
          )
          .join(sep);
        kids.push(ui.text(I18n.T("panel.modules", { list }), { key: "pfp:modules", size: 11, color: "text-weak", wrap: true }));
      }
      const errs = dict && Array.isArray(dict.moduleErrors) ? dict.moduleErrors : [];
      if (errs.length) {
        const list = errs.map((e) => String(e.id) + I18n.T("common.colonSep") + String(e.error)).join(I18n.T("common.semiSep"));
        kids.push(ui.text(I18n.T("panel.moduleErrors", { list }), { key: "pfp:module-errors", size: 11, color: "status-warning", wrap: true }));
      }
    }
    const counts = state.counts && typeof state.counts === "object" ? Object.entries(state.counts) : [];
    if (counts.length) {
      const row = counts.map(([kind, count]) =>
        ui.badge({
          key: "pfp:count:" + kind,
          text: I18n.T("panel.kindCount", { kind: I18n.T("kind." + kind), count }),
          variant: kindVariant(kind),
        }),
      );
      if (total > n) row.push(ui.text(I18n.T("panel.hiddenByLimit", { hidden: total - n }), { key: "pfp:hidden", size: 11, color: "text-faint", wrap: true }));
      kids.push(ui.row({ key: "pfp:counts", w: "full", gap: 4, align: "center", wrap: true }, row));
    }
    const buttons = [
      ui.button({
        key: "pfp:recheck",
        text: I18n.T("action.recheck"),
        variant: "outline",
        size: "small",
        disabled: state.loading || state.busy,
        onPress: view.Handler(() => scheduleAnalyze(0)),
      }),
    ];
    if (n > 0) {
      buttons.push(
        ui.button({
          key: "pfp:fixall",
          text: I18n.T("action.fixAll"),
          variant: "primary",
          size: "small",
          disabled: state.loading || state.busy,
          onPress: view.Handler(() => fixAll()),
        }),
      );
      buttons.push(
        ui.button({
          key: "pfp:review",
          text: state.open ? I18n.T("action.collapse") : I18n.T("action.review"),
          variant: "outline",
          size: "small",
          onPress: view.Handler(() => toggleOpen()),
        }),
      );
    }
    kids.push(ui.row({ key: "pfp:actions", w: "full", gap: 6, align: "center", wrap: true }, buttons));
    if (!text.trim()) {
      kids.push(ui.text(I18n.T("panel.emptyText"), { key: "pfp:empty", size: 11, color: "text-faint", wrap: true }));
    } else if (!n && !state.loading && !state.error) {
      kids.push(ui.text(I18n.T("panel.cleanDetail"), { key: "pfp:clean", size: 11, color: "status-success", wrap: true }));
    }
    if (n > 0) {
      kids.push(
        ui.text(I18n.T("panel.issuesHeading", { n, total }), {
          key: "pfp:issues-h",
          size: 12,
          weight: "semibold",
          color: "text-strong",
          wrap: true,
        }),
      );
      const rows = [];
      for (let i = 0; i < n; i++) {
        const it = state.issues[i];
        const cands = Array.isArray(it.candidates) ? it.candidates : [];
        const top = [
          ui.text(String(i + 1), { key: "pfp:issue-n:" + i, size: 11, color: "text-faint", w: 16, textAlign: "end", tabular: true }),
          ui.badge({ key: "pfp:issue-kind:" + i, text: I18n.T("kind." + it.kind), variant: kindVariant(it.kind) }),
        ];
        if (it.ambiguous) top.push(ui.badge({ key: "pfp:issue-amb:" + i, text: I18n.T("badge.ambiguous"), variant: "warning" }));
        top.push(ui.text(explainIssue(it), { key: "pfp:issue-why:" + i, size: 11, color: "text-weak", grow: 1, shrink: true, wrap: true }));
        top.push(
          ui.button({
            key: "pfp:pick:" + i,
            text: I18n.T("action.select"),
            variant: "ghost",
            size: "small",
            onPress: view.Handler(() => selectIssueFromPanel(i)),
          }),
        );
        const rowKids = [
          ui.row({ key: "pfp:issue-top:" + i, w: "full", gap: 4, align: "center", wrap: true }, top),
          ui.text(preview(it.original) + "  →  " + preview(it.replacement), {
            key: "pfp:issue-diff:" + i,
            size: 12,
            color: "text-strong",
            wrap: true,
            selectable: true,
          }),
        ];
        if (cands.length > 1) {
          rowKids.push(
            ui.text(I18n.T("panel.candidates", { list: cands.slice(0, 6).map((c) => preview(c.value)).join(I18n.T("common.listSep")) }), {
              key: "pfp:issue-cands:" + i,
              size: 11,
              color: "text-faint",
              wrap: true,
            }),
          );
        }
        rows.push(
          ui.col(
            {
              key: "pfp:issue:" + i,
              w: "full",
              gap: 3,
              pad: 6,
              radius: 6,
              fill: i === state.selected ? "surface-selected" : "surface-1",
            },
            rowKids,
          ),
        );
      }
      kids.push(ui.col({ key: "pfp:issues", w: "full", gap: 4, maxH: 360, scrollY: true }, rows));
    }
    kids.push(ui.text(I18n.T("panel.legend"), { key: "pfp:legend", size: 10, color: "text-faint", wrap: true }));
    return ui.col({ key: "pfp:check", w: "full", gap: 6 }, kids);
  }

  function renderPanelHistory(view) {
    const kids = [];
    const local = state.history || [];
    const hook = state.hookHistory || [];
    kids.push(
      ui.row({ key: "pfp:hist-tools", w: "full", gap: 6, align: "center", wrap: true }, [
        ui.button({
          key: "pfp:undo",
          text: I18n.T("action.undo"),
          variant: "outline",
          size: "small",
          disabled: !canUndo(),
          onPress: view.Handler(() => undoLast()),
        }),
        ui.button({
          key: "pfp:redo",
          text: I18n.T("action.redo"),
          variant: "outline",
          size: "small",
          disabled: !canRedo(),
          onPress: view.Handler(() => redoLast()),
        }),
        ui.button({
          key: "pfp:hist-refresh",
          text: I18n.T("action.refresh"),
          variant: "ghost",
          size: "small",
          disabled: state.loading || state.busy,
          onPress: view.Handler(() => {
            refreshHookHistory(false);
            scheduleAnalyze(0);
          }),
        }),
      ]),
    );
    kids.push(ui.text(I18n.T("panel.historyNote"), { key: "pfp:hist-note", size: 11, color: "text-weak", wrap: true }));
    kids.push(ui.text(I18n.T("panel.localHeading", { n: local.length }), { key: "pfp:hist-h", size: 12, weight: "semibold", color: "text-strong", wrap: true }));
    if (!local.length) {
      kids.push(ui.text(I18n.T("panel.noLocalHistory"), { key: "pfp:hist-empty", size: 11, color: "text-faint", wrap: true }));
    } else {
      const rows = local
        .slice()
        .reverse()
        .slice(0, MAX_LOCAL_HISTORY)
        .map((e) => {
          const changes = describeChanges(e.changes, 4);
          const title = fmtTime(e.at) + " · " + I18n.T("panel.appliedN", { n: Number(e.applied) || 1 }) + (changes ? " · " + changes : "");
          return ui.col({ key: "pfp:hist:" + e.id, w: "full", gap: 2, pad: 6, radius: 6, fill: "surface-1" }, [
            ui.text(title, { key: "pfp:hist-title:" + e.id, size: 11, color: "text-strong", wrap: true }),
            ui.text(briefDiff(e.before, e.after), { key: "pfp:hist-diff:" + e.id, size: 11, color: "text-weak", wrap: true }),
            ui.button({
              key: "pfp:hist-restore:" + e.id,
              text: I18n.T("action.restoreState"),
              variant: "ghost",
              size: "small",
              disabled: state.busy,
              onPress: view.Handler(() => restoreToSnapshot(e.before, "notice.restored")),
            }),
          ]);
        });
      kids.push(ui.col({ key: "pfp:hist-list", w: "full", gap: 4, maxH: 260, scrollY: true }, rows));
    }
    kids.push(ui.text(I18n.T("panel.hookHeading", { n: hook.length }), { key: "pfp:hook-h", size: 12, weight: "semibold", color: "text-strong", wrap: true }));
    kids.push(ui.text(I18n.T("panel.hookNote"), { key: "pfp:hook-note", size: 10, color: "text-faint", wrap: true }));
    if (!hook.length) {
      kids.push(ui.text(I18n.T("panel.noHookHistory"), { key: "pfp:hook-empty", size: 11, color: "text-faint", wrap: true }));
    } else {
      const rows = hook.slice(0, MAX_HOOK_HISTORY).map((e) => {
        const changes = describeChanges(e.changes, 4);
        const title = fmtTime(e.at) + " · " + I18n.T("panel.hookApplied", { n: Number(e.applied) || 0 }) + (changes ? " · " + changes : "");
        return ui.col({ key: "pfp:hook:" + String(e.id), w: "full", gap: 2, pad: 6, radius: 6, fill: "surface-1" }, [
          ui.text(title, { key: "pfp:hook-title:" + String(e.id), size: 11, color: "text-strong", wrap: true }),
          ui.text(briefDiff(e.before, e.after), { key: "pfp:hook-diff:" + String(e.id), size: 11, color: "text-weak", wrap: true }),
          ui.button({
            key: "pfp:hook-restore:" + String(e.id),
            text: I18n.T("action.restoreBefore"),
            variant: "outline",
            size: "small",
            disabled: state.busy,
            onPress: view.Handler(() => restoreToSnapshot(String(e.before == null ? "" : e.before), "notice.restoredBefore")),
          }),
        ]);
      });
      kids.push(ui.col({ key: "pfp:hook-list", w: "full", gap: 4, maxH: 280, scrollY: true }, rows));
    }
    return ui.col({ key: "pfp:history", w: "full", gap: 6 }, kids);
  }

  function renderPanelDictionaries(view, info) {
    const dict = info && info.dictionary && typeof info.dictionary === "object" ? info.dictionary : null;
    const mods = dict && Array.isArray(dict.modules) ? dict.modules.filter((m) => m && typeof m === "object") : [];
    const disabled = dict && Array.isArray(dict.disabled) ? dict.disabled.filter((x) => typeof x === "string") : [];
    const errs = dict && Array.isArray(dict.moduleErrors) ? dict.moduleErrors : [];
    const kids = [];
    const head = [
      ui.text(I18n.T("dict.sectionTitle", { n: mods.length }), {
        size: 12,
        weight: "semibold",
        color: "text-strong",
        grow: 1,
        shrink: true,
        wrap: true,
      }),
    ];
    if (state.dictBusy) head.push(ui.text(I18n.T("dict.loading"), { size: 11, color: "text-weak", wrap: true }));
    kids.push(ui.row({ key: "pfp:dict-head", w: "full", gap: 6, align: "center", wrap: true }, head));
    kids.push(ui.text(I18n.T("dict.sectionHint"), { key: "pfp:dict-hint", size: 10, color: "text-faint", wrap: true }));
    if (!mods.length) {
      kids.push(
        ui.text(I18n.T("panel.dictLoading"), {
          key: "pfp:dict-empty",
          size: 11,
          color: "text-faint",
          wrap: true,
        }),
      );
    } else {
      const rows = [];
      for (let i = 0; i < mods.length; i++) {
        const m = mods[i];
        const id = String(m.id || "");
        const kind = dictKindLabel(m.kind);
        const source = dictSourceLabel(m.source);
        const rawSource = String(m.source || "");
        const words = m.words ? I18n.T("panel.moduleWords", { words: m.words }) : "";
        const removable = m.removable !== false && rawSource !== "bundled";
        const rowKids = [
          ui.text(I18n.T("dict.source", { kind, source, words }), {
            key: "pfp:dict-mod-text:" + i,
            size: 11,
            color: "text-strong",
            grow: 1,
            shrink: true,
            wrap: true,
          }),
        ];
        if (!removable) {
          rowKids.push(ui.badge({ key: "pfp:dict-base:" + i, text: I18n.T("dict.baseBadge"), variant: "subtle" }));
        } else {
          rowKids.push(
            ui.button({
              key: "pfp:dict-disable:" + i,
              text: I18n.T("dict.disable"),
              variant: "ghost",
              size: "small",
              disabled: state.dictBusy,
              onPress: view.Handler(() => toggleDict(id, false)),
            }),
          );
          if (rawSource === "config") {
            rowKids.push(
              ui.button({
                key: "pfp:dict-remove:" + i,
                text: I18n.T("dict.remove"),
                variant: "ghost",
                size: "small",
                disabled: state.dictBusy,
                onPress: view.Handler(() => removeDictSpec(id)),
              }),
            );
          }
        }
        rows.push(ui.col({ key: "pfp:dict-mod:" + i, w: "full", gap: 2, pad: 5, radius: 5, fill: "surface-1" }, [
          ui.row({ key: "pfp:dict-mod-row:" + i, w: "full", gap: 4, align: "center", wrap: true }, rowKids),
          ui.text(id, { key: "pfp:dict-mod-id:" + i, size: 10, color: "text-faint", wrap: true, selectable: true }),
        ]));
      }
      kids.push(ui.col({ key: "pfp:dict-mods", w: "full", gap: 3, maxH: 220, scrollY: true }, rows));
    }
    if (errs.length) {
      const list = errs.map((e) => String(e.id) + I18n.T("common.colonSep") + String(e.error)).join(I18n.T("common.semiSep"));
      kids.push(ui.text(I18n.T("panel.moduleErrors", { list }), { key: "pfp:dict-errors", size: 11, color: "status-warning", wrap: true }));
    }
    kids.push(
      ui.row({ key: "pfp:dict-buttons", w: "full", gap: 6, align: "center", wrap: true }, [
        ui.button({
          key: "pfp:dict-add-files",
          text: I18n.T("dict.addFiles"),
          variant: "outline",
          size: "small",
          disabled: state.dictBusy,
          onPress: view.Handler(() => pickDictFiles()),
        }),
        ui.button({
          key: "pfp:dict-add-folder",
          text: I18n.T("dict.addFolder"),
          variant: "outline",
          size: "small",
          disabled: state.dictBusy,
          onPress: view.Handler(() => pickDictFolder()),
        }),
      ]),
    );
    kids.push(
      ui.row({ key: "pfp:dict-spec-row", w: "full", gap: 6, align: "center", wrap: true }, [
        ui.field({
          key: "pfp:dict-spec",
          editor: dictSpecEditor,
          placeholder: I18n.T("dict.modulePlaceholder"),
          grow: 1,
          minW: 150,
          disabled: state.dictBusy,
          onSubmit: view.Handler(() => addDictSpecFromPanel()),
        }),
        ui.button({
          key: "pfp:dict-add-spec",
          text: I18n.T("dict.addModule"),
          variant: "outline",
          size: "small",
          disabled: state.dictBusy,
          onPress: view.Handler(() => addDictSpecFromPanel()),
        }),
      ]),
    );
    kids.push(ui.text(I18n.T("dict.moduleHint"), { key: "pfp:dict-module-hint", size: 10, color: "text-faint", wrap: true }));
    if (disabled.length) {
      kids.push(
        ui.text(I18n.T("dict.disabledHeading", { n: disabled.length }), {
          key: "pfp:dict-dis-head",
          size: 12,
          weight: "semibold",
          color: "text-strong",
          wrap: true,
        }),
      );
      const rows = disabled.map((id, i) =>
        ui.row({ key: "pfp:dict-dis:" + i, w: "full", gap: 6, align: "center", wrap: true }, [
          ui.text(id, { key: "pfp:dict-dis-id:" + i, size: 11, color: "text-weak", grow: 1, shrink: true, wrap: true }),
          ui.button({
            key: "pfp:dict-enable:" + i,
            text: I18n.T("dict.enable"),
            variant: "ghost",
            size: "small",
            disabled: state.dictBusy,
            onPress: view.Handler(() => toggleDict(id, true)),
          }),
        ]),
      );
      kids.push(ui.col({ key: "pfp:dict-disabled", w: "full", gap: 3 }, rows));
    }
    return ui.col(
      { key: "pfp:dict-section", w: "full", gap: 5, pad: 8, radius: 6, fill: "surface-1", border: "border-weak", borderWidth: 1 },
      kids,
    );
  }

  function renderPanelCustom(view, s, info) {
    const kids = [];
    kids.push(renderPanelDictionaries(view, info));
    kids.push(ui.text(I18n.T("panel.fixesHeading", { n: s.customFixes.length }), { key: "pfp:fixes-h", size: 12, weight: "semibold", color: "text-strong", wrap: true }));
    kids.push(ui.text(I18n.T("panel.fixesHint"), { key: "pfp:fixes-hint", size: 10, color: "text-faint", wrap: true }));
    if (!s.customFixes.length) {
      kids.push(ui.text(I18n.T("panel.noFixes"), { key: "pfp:fixes-empty", size: 11, color: "text-faint", wrap: true }));
    } else {
      const rows = s.customFixes.map((f, i) =>
        ui.row({ key: "pfp:fix:" + i, w: "full", gap: 6, align: "center" }, [
          ui.text(preview(f.from) + "  →  " + preview(f.to), { key: "pfp:fix-text:" + i, size: 12, color: "text-strong", grow: 1, shrink: true, wrap: true }),
          ui.button({
            key: "pfp:rm-fix:" + i,
            text: I18n.T("action.remove"),
            variant: "ghost",
            size: "small",
            onPress: view.Handler(() => removeCustomFix(i)),
          }),
        ]),
      );
      kids.push(ui.col({ key: "pfp:fixes", w: "full", gap: 3, maxH: 180, scrollY: true }, rows));
    }
    kids.push(ui.text(I18n.T("panel.wordsHeading", { n: s.customWords.length }), { key: "pfp:words-h", size: 12, weight: "semibold", color: "text-strong", wrap: true }));
    kids.push(
      ui.row({ key: "pfp:word-add", w: "full", gap: 6, align: "center" }, [
        ui.field({ key: "pfp:word-field", editor: wordEditor, placeholder: I18n.T("custom.wordPlaceholder"), grow: 1, minW: 140 }),
        ui.button({
          key: "pfp:word-add-btn",
          text: I18n.T("action.add"),
          variant: "outline",
          size: "small",
          onPress: view.Handler(() => addWordFromPanel()),
        }),
      ]),
    );
    if (!s.customWords.length) {
      kids.push(ui.text(I18n.T("panel.noWords"), { key: "pfp:words-empty", size: 11, color: "text-faint", wrap: true }));
    } else {
      const rows = s.customWords.map((w, i) =>
        ui.row({ key: "pfp:word:" + i, w: "full", gap: 6, align: "center" }, [
          ui.text(w, { key: "pfp:word-text:" + i, size: 12, color: "text-strong", grow: 1, shrink: true, wrap: true }),
          ui.button({
            key: "pfp:rm-word:" + i,
            text: I18n.T("action.remove"),
            variant: "ghost",
            size: "small",
            onPress: view.Handler(() => removeCustomWord(i)),
          }),
        ]),
      );
      kids.push(ui.col({ key: "pfp:words", w: "full", gap: 3, maxH: 180, scrollY: true }, rows));
    }
    kids.push(ui.text(I18n.T("panel.projectFile"), { key: "pfp:project-file", size: 10, color: "text-faint", wrap: true, selectable: true }));
    kids.push(ui.text(I18n.T("panel.dictModulesHint"), { key: "pfp:dict-modules-hint", size: 10, color: "text-faint", wrap: true }));
    return ui.col({ key: "pfp:custom", w: "full", gap: 6 }, kids);
  }

  function renderPanelSettings(view, s, info) {
    const row = (key, label, control) =>
      ui.row({ key, w: "full", gap: 8, align: "center" }, [
        ui.text(I18n.T(label), { size: 12, color: "text-strong", grow: 1, shrink: true, wrap: true }),
        control,
      ]);
    const onOff = (v) => (v ? I18n.T("common.on") : I18n.T("common.off"));
    const srv = serverSettings(info);
    const kids = [
      row(
        "pfp:row-enabled",
        "panel.setEnabled",
        ui.switch({ key: "pfp:set-enabled", checked: s.enabled, onChange: view.Handler((ev) => setEnabled(!!(ev && ev.checked))) }),
      ),
      row(
        "pfp:row-showbar",
        "panel.setShowBar",
        ui.switch({ key: "pfp:set-showbar", checked: s.showBar, onChange: view.Handler(() => toggleShowBar()) }),
      ),
      row(
        "pfp:row-mode",
        "panel.setMode",
        ui.segmented({
          key: "pfp:set-mode",
          items: [
            { id: "ask", label: I18n.T("mode.ask") },
            { id: "auto", label: I18n.T("mode.auto") },
          ],
          value: s.mode,
          showLabels: true,
          onChange: view.Handler((ev) => setMode(ev && ev.value)),
        }),
      ),
      row(
        "pfp:row-ai",
        "panel.setAi",
        ui.switch({ key: "pfp:set-ai", checked: s.aiResolve, onChange: view.Handler(() => toggleAiResolve()) }),
      ),
      ui.text(I18n.T("panel.settingsHint", { maxIssues: s.maxIssues }), { key: "pfp:settings-hint", size: 11, color: "text-weak", wrap: true }),
      ui.divider({ key: "pfp:send-div" }),
      row(
        "pfp:row-autofix",
        "panel.setAutoFix",
        ui.switch({
          key: "pfp:set-autofix",
          checked: srv.autoFixOnSend,
          disabled: state.settingsBusy,
          onChange: view.Handler((ev) => updateServerSetting("autoFixOnSend", !!(ev && ev.checked))),
        }),
      ),
      row(
        "pfp:row-fixambiguous",
        "panel.setFixAmbiguous",
        ui.switch({
          key: "pfp:set-fixambiguous",
          checked: srv.fixAmbiguous,
          disabled: state.settingsBusy,
          onChange: view.Handler((ev) => updateServerSetting("fixAmbiguous", !!(ev && ev.checked))),
        }),
      ),
      row(
        "pfp:row-allow-errors",
        "panel.setAllowErrors",
        ui.switch({
          key: "pfp:set-allow-errors",
          checked: srv.allowSendWithErrors,
          disabled: state.settingsBusy,
          onChange: view.Handler((ev) => updateServerSetting("allowSendWithErrors", !!(ev && ev.checked))),
        }),
      ),
      ui.text(I18n.T("panel.sendHint"), { key: "pfp:send-hint", size: 10, color: "text-faint", wrap: true }),
      ui.text(
        I18n.T("panel.serverOpts", {
          auto: onOff(srv.autoFixOnSend),
          amb: onOff(srv.fixAmbiguous),
          allow: onOff(srv.allowSendWithErrors),
        }),
        {
          key: "pfp:server-opts",
          size: 11,
          color: "text-weak",
          wrap: true,
        },
      ),
      ui.text(I18n.T("panel.hookOptionHint"), { key: "pfp:hook-opt", size: 10, color: "text-faint", wrap: true, selectable: true }),
      ui.text(I18n.T("panel.privacy"), { key: "pfp:privacy", size: 10, color: "text-faint", wrap: true }),
    ];
    return ui.col({ key: "pfp:settings", w: "full", gap: 8 }, kids);
  }

  function renderPanelAi(view, s) {
    const text = readComposerText();
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const kids = [];
    kids.push(ui.text(I18n.T("ai.heading"), { key: "pfp:ai-head", size: 12, weight: "semibold", color: "text-strong", wrap: true }));
    kids.push(ui.text(I18n.T("ai.hint"), { key: "pfp:ai-hint", size: 11, color: "text-weak", wrap: true }));
    kids.push(ui.text(I18n.T("panel.stats", { chars: text.length, words }), { key: "pfp:ai-stats", size: 11, color: "text-faint", wrap: true }));
    kids.push(ui.text(I18n.T("ai.requestLabel"), { key: "pfp:ai-label", size: 11, color: "text-weak", wrap: true }));
    kids.push(
      ui.row({ key: "pfp:ai-row", w: "full", gap: 6, align: "center", wrap: true }, [
        ui.field({
          key: "pfp:ai-request",
          editor: aiEditor,
          placeholder: I18n.T("ai.placeholder"),
          grow: 1,
          minW: 160,
          multiline: true,
          disabled: state.aiBusy,
          onSubmit: view.Handler((ev) => runAi(ev && ev.text !== undefined ? ev.text : undefined)),
        }),
        ui.button({
          key: "pfp:ai-ask",
          text: state.aiBusy ? I18n.T("ai.busy") : I18n.T("ai.ask"),
          variant: "primary",
          size: "small",
          disabled: state.aiBusy,
          onPress: view.Handler(() => runAi()),
        }),
      ]),
    );
    const quick = [
      ["ai.quickFix", "ai.presetFix"],
      ["ai.quickClarify", "ai.presetClarify"],
      ["ai.quickShorten", "ai.presetShorten"],
      ["ai.quickRequirements", "ai.presetRequirements"],
      ["ai.quickExplain", "ai.presetExplain"],
    ];
    kids.push(
      ui.row(
        { key: "pfp:ai-quick", w: "full", gap: 4, align: "center", wrap: true },
        quick.map(([labelKey, presetKey], i) =>
          ui.button({
            key: "pfp:ai-quick:" + i,
            text: I18n.T(labelKey),
            variant: "outline",
            size: "small",
            disabled: state.aiBusy,
            onPress: view.Handler(() => aiQuick(presetKey)),
          }),
        ),
      ),
    );
    kids.push(ui.text(I18n.T("ai.modelNote"), { key: "pfp:ai-model-note", size: 10, color: "text-faint", wrap: true }));
    if (state.aiError) {
      kids.push(ui.text(I18n.T("ai.failed", { message: state.aiError }), { key: "pfp:ai-error", size: 11, color: "status-warning", wrap: true }));
    }
    if (state.aiModel) {
      kids.push(ui.text(I18n.T("ai.usedModel", { model: state.aiModel }), { key: "pfp:ai-used-model", size: 10, color: "text-faint", wrap: true }));
    }
    if (state.aiResult) {
      kids.push(ui.text(I18n.T("ai.resultHeading"), { key: "pfp:ai-result-head", size: 12, weight: "semibold", color: "text-strong", wrap: true }));
      kids.push(
        ui.col({ key: "pfp:ai-result", w: "full", gap: 4, pad: 8, radius: 6, fill: "surface-1", maxH: 260, scrollY: true }, [
          ui.text(state.aiResult, { key: "pfp:ai-result-text", size: 12, color: "text-strong", wrap: true, selectable: true }),
        ]),
      );
      kids.push(ui.text(I18n.T("ai.resultHint"), { key: "pfp:ai-result-hint", size: 10, color: "text-faint", wrap: true }));
      kids.push(
        ui.button({
          key: "pfp:ai-apply",
          text: I18n.T("ai.apply"),
          variant: "primary",
          size: "small",
          disabled: state.aiBusy || state.busy,
          onPress: view.Handler(() => applyAiResult()),
        }),
      );
    }
    return ui.col({ key: "pfp:ai", w: "full", gap: 6 }, kids);
  }

  function buildPanel(view, props) {
    const s = readSettings();
    const info = state.serverInfo && typeof state.serverInfo === "object" ? state.serverInfo : null;
    const kids = [];
    const head = [
      ui.text(I18n.T("title"), { key: "pfp:title", size: 14, weight: "semibold", color: "text-strong", grow: 1, shrink: true, noWrap: true, truncate: true }),
    ];
    if (info && info.version) head.push(ui.badge({ key: "pfp:version", text: "v" + String(info.version), variant: "subtle" }));
    head.push(
      ui.button({
        key: "pfp:close-panel",
        text: I18n.T("action.hidePanel"),
        variant: "ghost",
        size: "small",
        onPress: view.Handler(() => closePanel(props && props.sessionId, isDraftProps(props))),
      }),
    );
    head.push(
      ui.button({
        key: "pfp:refresh",
        text: I18n.T("action.refresh"),
        variant: "ghost",
        size: "small",
        disabled: state.loading || state.busy,
        onPress: view.Handler(() => {
          refreshServerInfo();
          refreshHookHistory(false);
          scheduleAnalyze(0);
        }),
      }),
    );
    kids.push(ui.row({ key: "pfp:head", w: "full", gap: 6, align: "center" }, head));
    kids.push(ui.text(I18n.T("panel.subtitle"), { key: "pfp:subtitle", size: 11, color: "text-weak", wrap: true }));
    if (state.notice) {
      kids.push(
        ui.text(I18n.T(state.notice, state.noticeParams || undefined), {
          key: "pfp:notice",
          size: 11,
          color: noticeColor(),
          wrap: true,
        }),
      );
    }
    kids.push(
      ui.tabs({
        key: "pfp:tabs",
        items: [
          { id: "check", label: I18n.T("panel.tabCheck") },
          { id: "history", label: I18n.T("panel.tabHistory") },
          { id: "custom", label: I18n.T("panel.tabCustom") },
          { id: "ai", label: I18n.T("panel.tabAi") },
          { id: "settings", label: I18n.T("panel.tabSettings") },
        ],
        value: state.panelTab,
        variant: "pill",
        size: "small",
        onChange: view.Handler((ev) => setPanelTab(ev && ev.value)),
      }),
    );
    if (state.panelTab === "history") kids.push(renderPanelHistory(view));
    else if (state.panelTab === "custom") kids.push(renderPanelCustom(view, s, info));
    else if (state.panelTab === "ai") kids.push(renderPanelAi(view, s));
    else if (state.panelTab === "settings") kids.push(renderPanelSettings(view, s, info));
    else kids.push(renderPanelCheck(view, s, info, props));
    kids.push(ui.text(I18n.T("panel.footer", { version: info && info.version ? String(info.version) : "?" }), { key: "pfp:footer", size: 10, color: "text-faint", wrap: true }));
    return ui.col({ key: "pfp:root", w: "full", gap: 10, pad: 12, fill: "bg-base", scrollY: true }, kids);
  }

  function renderPanel(view, props) {
    return view.Memo("prompt-fixer:panel", panelVersion(props), () => buildPanel(view, props));
  }

  // ---------- contributions ----------

  ctx.AddSlot({
    id: SLOT_ID,
    at: "composer.before",
    order: 1,
    render: (view, props) => renderSlot(view, props),
  });

  ctx.AddPanel({
    id: PANEL_ID,
    title: I18n.T("panel.title"),
    description: I18n.T("panel.subtitle"),
    width: 470,
    mobile: { title: I18n.T("panel.title"), order: 0, kind: "drawer" },
    render: (view, props) => renderPanel(view, props),
  });

  ctx.AddCommand({
    id: "toggle",
    title: I18n.T("cmd.toggle"),
    description: I18n.T("cmd.toggleDesc"),
    keywords: "prompt fixer проверка текста опечатки орфография пунктуация раскладка proofreading text check typos spelling punctuation layout 文本检查 拼写 标点 错别字 键盘布局",
    run: () => toggleEnabled(),
  });

  ctx.AddCommand({
    id: "open-panel",
    title: I18n.T("cmd.openPanel"),
    description: I18n.T("cmd.openPanelDesc"),
    keywords: "prompt fixer панель подробно история словарь настройки panel details history dictionary settings 面板 历史 词典 设置",
    run: () => openPanel(undefined, undefined, state.draftRoute),
  });

  ctx.AddCommand({
    id: "toggle-panel",
    title: I18n.T("cmd.togglePanel"),
    description: I18n.T("cmd.togglePanelDesc"),
    keywords: "prompt fixer панель скрыть показать закрыть panel hide show close 面板 隐藏 显示 关闭",
    run: () => togglePanel(undefined, state.draftRoute),
  });

  // ---------- subscriptions ----------

  try {
    Composer.TextChanged.Connect((text) => {
      if (disposed) return;
      const s = readSettings();
      if (!s.enabled) return;
      if (typeof text === "string" && text !== state.analyzedText) {
        if (state.notice && state.notice !== "notice.ai") setNotice("", "muted");
      }
      scheduleAnalyze(DEBOUNCE_SEC);
      triggerChange();
    });
  } catch {
    /* optional */
  }
  try {
    Composer.Submitted.Connect(() => {
      if (disposed) return;
      scheduleAnalyze(0.15);
      if (hookTimer) {
        try {
          task.cancel(hookTimer);
        } catch {
          /* ignore */
        }
      }
      hookTimer = task.delay(0.45, () => {
        hookTimer = null;
        if (!disposed) refreshHookHistory(true);
      });
      if (hookTimer2) {
        try {
          task.cancel(hookTimer2);
        } catch {
          /* ignore */
        }
      }
      hookTimer2 = task.delay(2.2, () => {
        hookTimer2 = null;
        if (!disposed) refreshHookHistory(true);
      });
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
      state.settingsBusy = false;
      state.dictBusy = false;
      state.preferAmbiguous = false;
      state.inlinePanel = false;
      state.draftRoute = false;
      state.history = [];
      state.redo = [];
      state.notice = "";
      state.aiResult = "";
      state.aiError = "";
      syncCustomValue(null);
      setEditor(aiEditor, "", "ai");
      setEditor(dictSpecEditor, "", "dictSpec");
      triggerChange();
      scheduleAnalyze(0.25);
    });
  } catch {
    /* optional */
  }
  try {
    if (customEditor && customEditor.Changed && typeof customEditor.Changed.Connect === "function") {
      customEditor.Changed.Connect((text) => {
        if (disposed || state.syncingCustom) return;
        // Только запоминаем черновик; НЕ перерисовываем слот на каждый символ, чтобы поле не теряло ввод/фокус.
        state.customDraft = String(text == null ? "" : text);
      });
    }
  } catch {
    /* optional */
  }
  try {
    if (wordEditor && wordEditor.Changed && typeof wordEditor.Changed.Connect === "function") {
      wordEditor.Changed.Connect((text) => {
        if (disposed) return;
        state.wordDraft = String(text == null ? "" : text);
      });
    }
  } catch {
    /* optional */
  }
  try {
    if (aiEditor && aiEditor.Changed && typeof aiEditor.Changed.Connect === "function") {
      aiEditor.Changed.Connect((text) => {
        if (disposed) return;
        // Только запоминаем черновик запроса: без перерисовки на каждый символ.
        state.aiDraft = String(text == null ? "" : text);
      });
    }
  } catch {
    /* optional */
  }
  try {
    if (dictSpecEditor && dictSpecEditor.Changed && typeof dictSpecEditor.Changed.Connect === "function") {
      dictSpecEditor.Changed.Connect((text) => {
        if (disposed) return;
        state.dictSpecDraft = String(text == null ? "" : text);
      });
    }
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
  task.delay(0.3, () => {
    if (disposed) return;
    refreshServerInfo();
    refreshHookHistory(false);
  });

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
    if (hookTimer) {
      try {
        task.cancel(hookTimer);
      } catch {
        /* ignore */
      }
      hookTimer = null;
    }
    if (hookTimer2) {
      try {
        task.cancel(hookTimer2);
      } catch {
        /* ignore */
      }
      hookTimer2 = null;
    }
  };
});
