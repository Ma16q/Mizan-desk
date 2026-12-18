// Entry point: rendering, routing and every user action.
import {
  BUDGET_PRESETS, CATEGORIES, addBucket, addDays, addMonths, dayBalance, dayRecord, dayWeights, financeSummary, frequentExpenses,
  guessArea, guessBucket, learn, monthOf, normalizeState, openWeights, parseCapture, plain, removeBucket, suggest, toAmount, toLatinDigits, todayKey, toggleHabitDay, uid,
} from "./logic.js";
import { isDemo, pairingLink, pull, push, readPairingLink, store, syncReady } from "./store.js";
import { clock, timer } from "./timer.js";
import { createScale } from "./scale.js";
import { createCapture, setupPalette } from "./capture.js";
import { openClosing, setupClosing } from "./closing.js";
import { ask } from "./dialog.js";
import { drawDial } from "./dial.js";
import { closeFocus, notify, openFocus, renderFocus, setupFocus } from "./focus.js";
import { leanLogo, leanTabIcon } from "./glyph.js";
import { icon } from "./icons.js";
import { calm, fly, remember, turnMedals } from "./motion.js";
import { dayImage, download, shareOrDownload } from "./share.js";
import { chime, clink } from "./sound.js";
import { bindSplit } from "./split.js";
import { dayView } from "./views/day.js";
import { moneyView } from "./views/money.js";
import { areaOptions, dayName, longDate, money, options, sealText } from "./views/parts.js";
import { plansView } from "./views/plans.js";
import { recordView } from "./views/record.js";
import { settingsView } from "./views/settings.js";

const root = document.getElementById("app");
const pill = document.getElementById("timerPill");
const prefersDark = matchMedia("(prefers-color-scheme: dark)");

let today = todayKey();
const ui = { view: "home", day: today, energy: "all", month: monthOf(today), picked: today, doneOpen: false, goalsOpen: false, ledgerOpen: false, editHabits: false };
let install = matchMedia("(display-mode: standalone)").matches ? "done" : /iphone|ipad/i.test(navigator.userAgent) ? "ios" : "";

// The old addresses keep working: installed apps and shared links still point at them.
const PAGES = {
  home: { title: "اليوم", view: (s) => dayView(s, ui, { today, hour: new Date().getHours(), timer: timer.info, sound: s.sound }) },
  plans: { title: "المشاريع", view: (s) => plansView(s, ui) },
  life: { title: "المال", view: (s) => moneyView(s, ui) },
  record: { title: "السجل", view: (s) => recordView(s, ui) },
  sync: { title: "الإعدادات", view: (s) => settingsView(s, store.sync, { install }) },
};

// ---------------- Pieces that outlive a render ----------------
const scale = createScale({
  onLand(weight) {
    navigator.vibrate?.(10);
    if (store.state.sound) clink(weight);
  },
});
const capture = createCapture({ save: saveCapture, day: () => ui.day });
let inFlight = 0; // seconds until a weight already in the air reaches the scale

// ---------------- Rendering ----------------
/** innerHTML replaces the focused node, so find its twin afterwards and focus that. */
function focusSelector() {
  const el = document.activeElement;
  if (!el || !root.contains(el)) return null;
  const { act, id, v, input, poise } = el.dataset;
  const part = (name, value) => (value === undefined ? "" : `[data-${name}="${CSS.escape(value)}"]`);
  if (act || input || poise) return part("act", act) + part("input", input) + part("id", id) + part("v", v) + part("poise", poise);
  const form = el.closest("[data-form]");
  return form && el.name ? `[data-form="${form.dataset.form}"] [name="${el.name}"]` : null;
}

/** Text someone is halfway through typing survives a re-render caused by something else. */
function drafts() {
  const initial = (el) => (el.tagName === "SELECT" ? ([...el.options].find((o) => o.defaultSelected) ?? el.options[0])?.value : el.defaultValue);
  const kept = [...root.querySelectorAll("[data-form] [name]")]
    .filter((el) => el.type !== "checkbox" && el.value !== initial(el))
    .map((el) => [`[data-form="${el.closest("[data-form]").dataset.form}"] [name="${el.name}"]`, el.value]);
  return () =>
    kept.forEach(([selector, value]) => {
      const el = root.querySelector(selector);
      if (el) el.value = value;
    });
}

function render({ entering = false } = {}) {
  const { state } = store;
  const focus = focusSelector();
  const typing = capture.el.contains(document.activeElement);
  const restore = entering ? () => {} : drafts();
  const slide = entering ? () => {} : remember(root);

  root.innerHTML = PAGES[ui.view].view(state);
  restore();

  if (ui.view === "home") {
    document.getElementById("captureMount").append(capture.el);
    document.getElementById("scaleMount").append(scale.el);
    const weights = dayWeights(state, ui.day);
    const open = ui.day >= today ? openWeights(state, ui.day) : [];
    const { work, life } = dayBalance(state, ui.day);
    scale.el.setAttribute("aria-label", `الشغل ${work}، الحياة ${life}`);
    scale.set(weights, { open, after: inFlight });
  }
  if (typing) capture.input.focus({ preventScroll: true });
  else if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
  slide();

  const { tilt } = dayBalance(state, today);
  setTimeout(() => leanLogo(tilt), inFlight * 1000);
  leanTabIcon(tilt);
  inFlight = 0;

  // Something else changed since: an undo button that does nothing is worse than none.
  if (toastEl.dataset.undo === "true" && !store.canUndo) showToast(false);

  applyTheme(state);
  document.querySelectorAll("[data-view]").forEach((a) => {
    if (a.dataset.view === ui.view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.getElementById("brandName").textContent = state.profile.appName;
  const waiting = state.tasks.filter((t) => t.date === today && !t.done).length;
  if (waiting) navigator.setAppBadge?.(waiting).catch(() => {});
  else navigator.clearAppBadge?.().catch(() => {});

  renderFocus(timer.info, currentTask());
  drawTimer();
}

const themeOf = (state) => (state.theme === "auto" ? (prefersDark.matches ? "dark" : "light") : state.theme);

function applyTheme(state) {
  const theme = themeOf(state);
  const html = document.documentElement;
  if (html.dataset.theme !== theme) {
    // Everything changes colour at once. Without this each element would fade on its own clock.
    html.classList.add("theming");
    html.dataset.theme = theme;
    requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove("theming")));
  }
  document.querySelector("meta[name=theme-color]").content = getComputedStyle(document.body).backgroundColor;
  document.getElementById("themeBtn").innerHTML = icon(theme === "dark" ? "sun" : "moon");
}

const currentTask = () => find("tasks", timer.info.taskId);

function drawTimer() {
  const t = timer.info;
  const digits = clock(t.seconds);
  document.title = t.running ? `${digits} ${t.isBreak ? "استراحة" : "تركيز"}` : `${PAGES[ui.view].title} · ${store.state.profile.appName}`;
  document.querySelectorAll(".digits").forEach((el) => (el.textContent = digits));
  document.querySelectorAll(".dial").forEach((el) => drawDial(el, t.progress));
  pill.hidden = t.fresh;
  pill.className = `pill ${t.isBreak ? "life" : "work"} ${t.running ? "" : "paused"}`;
}

function route() {
  const name = location.hash.slice(1);
  const view = Object.hasOwn(PAGES, name) ? name : "home";
  if (name === "add") {
    history.replaceState(null, "", "#home");
    requestAnimationFrame(() => openPalette());
  }
  const first = !root.firstElementChild;
  if (!first && view === ui.view) return;
  const swap = () => {
    Object.assign(ui, { view, editHabits: false });
    render({ entering: true });
    scrollTo(0, 0);
  };
  if (first || calm() || document.hidden || !document.startViewTransition) return swap();
  // The page still changes when the browser skips the animation, so a skip is not an error.
  document.startViewTransition(swap).ready.catch(() => {});
}

// ---------------- Toast ----------------
const toastEl = document.getElementById("toast");
// Popovers arrived with iOS 17. Before that the toast is a plain fixed box.
const popovers = "showPopover" in HTMLElement.prototype;
const toastShown = () => (popovers ? toastEl.matches(":popover-open") : !toastEl.hidden);
const showToast = (on) => {
  if (!popovers) toastEl.hidden = !on;
  else if (on !== toastShown()) on ? toastEl.showPopover() : toastEl.hidePopover();
};
let toastTimer = 0;
showToast(false);

/** @param undo offers to take the last change back  @param action { label, run } for anything else worth a tap */
function toast(message, { undo = false, action = undo && { label: "تراجع", run: () => store.undo() } } = {}) {
  toastEl.replaceChildren(message);
  if (action) {
    const b = document.createElement("button");
    b.textContent = action.label;
    b.onclick = () => {
      showToast(false);
      action.run();
    };
    toastEl.append(b);
  }
  toastEl.dataset.undo = undo;
  // Hidden and shown again so it stays above a dialog that opened after it.
  showToast(false);
  showToast(true);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => showToast(false), action ? 6000 : 3000);
}

const find = (list, id) => store.state[list].find((x) => x.id === id);
const remove = (list, message) => ({ id }) => {
  store.update((s) => (s[list] = s[list].filter((x) => x.id !== id)), { undoable: true });
  toast(message, { undo: true });
};
const patch = (list, id, values) => store.update((s) => Object.assign(s[list].find((x) => x.id === id) || {}, values));

// ---------------- Saving things ----------------
const newTask = (values) => ({ id: uid(), date: today, category: "projects", energy: "medium", estMin: 25, focusMin: 0, goal: "", done: false, ...values });

function addTransaction({ title, amount, type, bucket, date = today }) {
  store.update((s) => s.transactions.push({ id: uid(), date, title, amount, type, bucket: type === "income" ? null : bucket }), { undoable: true });
  const f = financeSummary(store.state, today);
  const b = f.buckets.find((x) => x.id === bucket);
  if (type === "income" || !b) return toast(`دخل ${money(amount)} ر.س`, { undo: true });
  if (b.kind === "save") return toast(`ادخرت ${money(b.used)} من ${money(b.planned)} ر.س`, { undo: true });
  if (!f.income) return toast(`انحفظ ${money(amount)} ر.س`, { undo: true });
  toast(f.daily.left >= 0 ? `باقي لك اليوم ${money(f.daily.left)} ر.س` : `تجاوزت حد اليوم بـ ${money(-f.daily.left)} ر.س`, { undo: true });
}

function addReels(minutes) {
  store.update((s) => (s.reelsByDate[today] = (s.reelsByDate[today] || 0) + minutes), { undoable: true });
  const left = store.state.reelsLimitMinutes - store.state.reelsByDate[today];
  toast(left > 0 ? `باقي ${left} د على الحد` : left ? `تجاوزت الحد بـ ${-left} د` : "وصلت الحد", { undo: true });
}

/** @param corrected what the user changed by hand in the read-out: the app remembers it for next time */
function saveCapture(item, corrected = {}) {
  const remember = (s, map, value) => value && (s.learned[map] = learn(s.learned[map], item.title, value));
  if (item.type === "reels") return addReels(item.minutes);
  if (item.type === "expense" || item.type === "income") {
    if (corrected.bucket) store.update((s) => remember(s, "buckets", corrected.bucket));
    return addTransaction(item);
  }
  if (item.type === "idea") {
    store.update((s) => s.ideas.unshift({ id: uid(), text: item.title }));
    return toast("انحفظت في بنك الأفكار");
  }
  const { type, ...task } = item;
  store.update((s) => {
    remember(s, "areas", corrected.category);
    s.tasks.unshift(newTask(task));
  });
  if (ui.view !== "home" || task.date !== ui.day) toast(`انضافت لمهام ${dayName(task.date, today)}`);
}

function creditFocus(minutes, taskId, day) {
  store.update(
    (s) => {
      s.focusByDate[day] = (s.focusByDate[day] || 0) + minutes;
      const task = s.tasks.find((t) => t.id === taskId);
      if (task) task.focusMin += minutes;
    },
    { undoable: true }
  );
}

// ---------------- Weights in the air ----------------
const onScreen = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.top > 40 && r.bottom < innerHeight;
};

/** Sends a checked item's disc to its pan, or to the logo when the scale is scrolled away. */
function launch(el, side) {
  const disc = el.querySelector(".weight i") || el.querySelector("i");
  if (!disc) return;
  let to = null;
  if (onScreen(scale.el)) to = scale.landing(side);
  else {
    const pan = document.querySelector(`.logo [data-side="${side}"]`).getBoundingClientRect();
    to = { x: pan.left + pan.width / 2, y: pan.top };
  }
  inFlight = fly(disc.getBoundingClientRect(), to, side);
}

// ---------------- Actions ----------------
const GOAL_FIELDS = (g) => [
  { name: "title", label: "الهدف", value: g.title, required: true },
  { name: "area", label: "المجال", type: "select", html: areaOptions(g.area) },
];
const bucketFields = (b) => [
  { name: "name", label: "الاسم", value: b?.name, required: true },
  { name: "hint", label: "وش يدخل فيه", value: b?.hint },
  { name: "kind", label: "النوع", type: "select", value: b?.kind || "spend", options: [["spend", "صرف"], ["save", "ادخار"]] },
];
/** Days by name rather than a date box: "الأحد 20 ديسمبر" says more than 20/12 when planning. */
const dayField = (label, value, offsets) => {
  const days = offsets.map((n) => addDays(today, n));
  return { name: "date", label, type: "select", value, options: [...new Set(days.includes(value) ? days : [value, ...days])].map((d) => [d, dayName(d, today)]) };
};
const range = (from, to) => Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => from + (to > from ? i : -i));
const DELETE = { value: "delete", label: "حذف", danger: true };

async function editNamed(list, id, { title, fields, gone }) {
  const r = await ask({ title, fields, also: [DELETE], type: false });
  if (!r) return;
  const { action, ...values } = r;
  if (action === "delete") remove(list, gone)({ id });
  else patch(list, id, values);
}

const actions = {
  capture: () => openPalette(),
  "pick-day": ({ id }) => {
    ui.day = id;
    render();
  },
  "go-day": ({ id }) => {
    ui.day = id;
    location.hash = "home";
  },
  explain: () =>
    ask({
      title: "كيف ينحسب الميزان",
      html: `<ul class="explain">
        <li>كل 25 دقيقة تركيز وزنها 1 في كفّة الشغل</li>
        <li>المهمة وزنها 1 أو 2 أو 3 حسب ثقلها، ومجالها يحدد الكفّة</li>
        <li>كل عادة وزنها 2 في كفّة الحياة</li>
        <li>الأوزان المفرّغة هي اللي باقي عليك، والمؤشر الصغير فوق يوريك وين يوصل يومك لو خلصتها</li>
        <li>الختم الذهبي ليوم وزنه 10 فأكثر ومتوازن، والفضي لواحد منهم</li>
        <li>اليوم ينتهي الساعة 4 الفجر، فسهرتك تنحسب على يومها</li></ul>`,
      submit: "تمام",
      cancel: "",
      type: false,
    }),
  async share({ id = ui.day }) {
    const day = dayRecord(store.state, id);
    const still = createScale();
    still.set(dayWeights(store.state, id), { instant: true });
    const title = { empty: "يوم بدون أوزان", balanced: "يومي متوازن", work: "كفّة الشغل أثقل", life: "كفّة الحياة أثقل" }[day.verdict];
    try {
      const picture = await dayImage({ day, text: sealText(id), scale: still.el, title, date: longDate(id) });
      if ((await shareOrDownload(picture, `mizan-${id}.png`)) === "downloaded") toast("انحفظت الصورة في التنزيلات");
    } catch {
      toast("ما قدرنا نجهز الصورة");
    }
  },
  "open-seal": ({ id }) => openClosing(id),

  // Tasks
  "toggle-task": ({ id }, el) => {
    const task = find("tasks", id);
    if (!task.done) launch(el.parentElement, CATEGORIES[task.category].side);
    store.update(() => (task.done = !task.done), { undoable: true });
    if (task.done) toast(`خلصت «${task.title.length > 28 ? `${task.title.slice(0, 27)}…` : task.title}»`, { undo: true });
  },
  "delete-task": remove("tasks", "انحذفت المهمة"),
  async "edit-task"({ id }) {
    const t = find("tasks", id);
    const { goals } = store.state;
    const r = await ask({
      title: "تعديل المهمة",
      type: false,
      fields: [
        { name: "title", label: "المهمة", value: t.title, required: true },
        { name: "category", label: "المجال", type: "select", html: areaOptions(t.category) },
        { name: "energy", label: "الوزن", type: "weight", value: t.energy, side: CATEGORIES[t.category].side },
        dayField("اليوم", t.date, range(0, 45)),
        { name: "estMin", label: "المدة بالدقائق", type: "number", min: 1, max: 600, value: t.estMin, required: true },
        goals.length > 0 && { name: "goal", label: "تابعة لهدف", type: "select", options: [["", "بدون"], ...goals.map((g) => [g.id, g.title])], value: t.goal },
      ],
      also: [!t.done && { value: "tomorrow", label: "لبكرة" }, DELETE].filter(Boolean),
    });
    if (!r) return;
    const { action, ...values } = r;
    if (action === "delete") return actions["delete-task"]({ id });
    if (action === "tomorrow") {
      store.update(() => (find("tasks", id).date = addDays(today, 1)), { undoable: true });
      return toast("راحت لبكرة", { undo: true });
    }
    store.update((s) => {
      if (values.category !== t.category) s.learned.areas = learn(s.learned.areas, values.title, values.category);
      Object.assign(find("tasks", id), values);
    });
  },
  "add-idea": ({ v }) => {
    const idea = suggest(store.state, ui.day)[v];
    store.update((s) => s.tasks.unshift(newTask({ ...idea, date: ui.day })));
  },
  "pull-late": () => {
    store.update((s) => s.tasks.filter((t) => t.date < today && !t.done).forEach((t) => (t.date = today)), { undoable: true });
    toast("انتقلت لليوم", { undo: true });
  },

  // Focus
  "focus-task": ({ id }) => {
    timer.focusOn(id);
    render();
    if (innerWidth < 1024) actions["open-focus"]();
  },
  "timer-mode": ({ v }) => {
    timer.choose(v === "break" ? 5 : Number(v), v === "break");
    render();
  },
  "timer-toggle": () => {
    timer.toggle();
    render();
  },
  "timer-finish": () => {
    const { isBreak, taskId } = timer.info;
    const minutes = timer.finish();
    closeFocus();
    render();
    if (isBreak || minutes < 1) return;
    creditFocus(minutes, taskId, today);
    toast(`انحسبت ${minutes} د تركيز`, { undo: true });
  },
  "finish-task": ({ id }) => {
    const minutes = timer.finish();
    closeFocus();
    store.update((s) => {
      find("tasks", id).done = true;
      if (minutes < 1) return;
      s.focusByDate[today] = (s.focusByDate[today] || 0) + minutes;
      find("tasks", id).focusMin += minutes;
    });
    toast(minutes ? `خلصتها، وانحسبت ${minutes} د تركيز` : "خلصتها");
  },
  "open-focus": () => {
    openFocus();
    render();
  },
  "close-focus": closeFocus,
  notify: async () => {
    await Notification.requestPermission();
    render();
  },

  // Habits and reels
  "toggle-habit": ({ id }, el) => {
    const day = ui.day > today ? today : ui.day;
    if (!find("habits", id).doneDates.includes(day)) launch(el, "life");
    store.update((s) => (s.habits = s.habits.map((h) => (h.id === id ? toggleHabitDay(h, day) : h))));
  },
  "edit-habits": () => {
    ui.editHabits = !ui.editHabits;
    render();
  },
  async "rename-habit"({ id }) {
    const r = await ask({ title: "اسم العادة", fields: [{ name: "title", label: "العادة", value: find("habits", id).title, required: true }] });
    if (r) patch("habits", id, { title: r.title });
  },
  "delete-habit": remove("habits", "انحذفت العادة"),
  "reels-add": ({ v }) => addReels(Number(v)),
  async "reels-limit"() {
    const r = await ask({ title: "حد الريلز اليومي", fields: [{ name: "v", label: "بالدقائق", type: "number", min: 1, max: 600, value: store.state.reelsLimitMinutes, required: true }] });
    if (r) store.update((s) => (s.reelsLimitMinutes = r.v));
  },

  // Plans
  "edit-goal": ({ id }) => editNamed("goals", id, { title: "تعديل الهدف", fields: GOAL_FIELDS(find("goals", id)), gone: "انحذف الهدف" }),
  "edit-course": ({ id }) => {
    const c = find("courses", id);
    editNamed("courses", id, { title: "تعديل المادة", gone: "انحذفت المادة", fields: [{ name: "title", label: "الاسم", value: c.title, required: true }, { name: "source", label: "الجهة", value: c.source }] });
  },
  "edit-idea": ({ id }) => editNamed("ideas", id, { title: "تعديل الفكرة", gone: "انحذفت الفكرة", fields: [{ name: "text", label: "الفكرة", value: find("ideas", id).text, required: true }] }),
  async "goal-step"({ id }) {
    const g = find("goals", id);
    const r = await ask({
      title: "خطوة لليوم",
      text: g.title,
      submit: "إضافة",
      fields: [{ name: "title", label: "وش بتسوي؟", required: true }, { name: "energy", label: "الوزن", type: "weight", value: "medium", side: CATEGORIES[g.area].side }],
    });
    if (!r) return;
    store.update((s) => s.tasks.unshift(newTask({ title: r.title, energy: r.energy, category: g.area, goal: id })));
    toast("انضافت لمهام اليوم");
  },
  study: ({ id }) => {
    const title = `مذاكرة ${find("courses", id).title}`;
    const ready = store.state.tasks.find((t) => t.date === today && !t.done && plain(t.title) === plain(title));
    const task = ready || newTask({ title, category: "study", estMin: 50 });
    if (!ready) store.update((s) => s.tasks.unshift(task));
    timer.focusOn(task.id);
    actions["open-focus"]();
  },
  "idea-to-task": ({ id }) => {
    const { text } = find("ideas", id);
    store.update(
      (s) => {
        s.tasks.unshift(newTask({ title: text, category: guessArea(text, s.learned) }));
        s.ideas = s.ideas.filter((i) => i.id !== id);
      },
      { undoable: true }
    );
    toast("صارت من مهام اليوم", { undo: true });
  },

  // Money
  async "edit-income"() {
    const r = await ask({ title: "الدخل الشهري الثابت", fields: [{ name: "v", label: "بالريال", type: "number", value: store.state.monthlyIncome || "", required: true }] });
    if (r) store.update((s) => (s.monthlyIncome = r.v));
  },
  preset: ({ v }) => {
    store.update((s) => (s.budget = s.budget.map((b) => ({ ...b, pct: BUDGET_PRESETS[v].pcts[b.id] }))), { undoable: true });
    toast("تغيّر التقسيم", { undo: true });
  },
  async "add-bucket"() {
    const r = await ask({ title: "بند جديد", text: "ياخذ نصيبه من أكبر بند، وتعدله بعدين", fields: bucketFields(), submit: "إضافة" });
    if (!r) return;
    const { action, ...values } = r;
    store.update((s) => (s.budget = addBucket(s.budget, { id: uid(), ...values })));
  },
  async "edit-bucket"({ id }) {
    const r = await ask({ title: "تعديل البند", fields: bucketFields(find("budget", id)), also: store.state.budget.length > 1 ? [DELETE] : [], type: false });
    if (!r) return;
    const { action, ...values } = r;
    if (action !== "delete") return patch("budget", id, values);
    store.update((s) => Object.assign(s, normalizeState({ ...s, budget: removeBucket(s.budget, id) })), { undoable: true });
    toast(`نصيبه وحركاته راحت لـ ${store.state.budget[0].name}`, { undo: true });
  },
  "repeat-tx": ({ v }) => addTransaction({ ...frequentExpenses(store.state, today)[v], type: "expense" }),
  async "edit-tx"({ id }) {
    const t = find("transactions", id);
    const r = await ask({
      title: "تعديل الحركة",
      type: false,
      fields: [
        { name: "amount", label: "المبلغ بالريال", type: "number", min: 0.01, value: t.amount, required: true },
        { name: "title", label: "الوصف", value: t.title, required: true },
        t.type === "expense" && { name: "bucket", label: "البند", type: "select", options: store.state.budget.map((b) => [b.id, b.name]), value: t.bucket },
        dayField("اليوم", t.date, range(0, -45)),
      ],
      also: [DELETE],
    });
    if (!r) return;
    const { action, ...values } = r;
    if (action === "delete") return remove("transactions", "انحذفت الحركة")({ id });
    store.update((s) => {
      if (values.bucket && values.bucket !== t.bucket) s.learned.buckets = learn(s.learned.buckets, values.title, values.bucket);
      Object.assign(find("transactions", id), values);
    });
  },

  // Record
  "shift-month": ({ v }) => {
    ui.month = addMonths(ui.month, Number(v));
    ui.picked = ui.month === monthOf(today) ? today : "";
    render();
  },
  "pick-record": ({ id }) => {
    ui.picked = id;
    render();
    const panel = document.querySelector(".day-panel");
    if (!onScreen(panel.querySelector("h2"))) panel.scrollIntoView({ block: "start", behavior: calm() ? "instant" : "smooth" });
  },

  // Sync and data
  async push() {
    if (!store.sync.token) return toast("أضف التوكن واحفظه أول");
    try {
      await push();
      toast("انرفعت بياناتك");
    } catch {
      toast("ما تم الرفع، تأكد من صلاحية gist في التوكن");
    }
  },
  async pull() {
    if (!syncReady()) return toast("تحتاج توكن و Gist ID");
    const ok = await ask({ title: "سحب النسخة السحابية", text: "بتحل محل البيانات الموجودة على هذا الجهاز.", submit: "سحب" });
    if (ok) await pullNow({ force: true });
  },
  async pair() {
    if (!syncReady()) return toast("ارفع بياناتك مرة وحدة أول");
    try {
      await navigator.clipboard.writeText(pairingLink());
      toast("انتسخ الرابط، افتحه في جهازك الثاني");
    } catch {
      toast("المتصفح منع النسخ");
    }
  },
  export: () => download(new Blob([JSON.stringify(store.state, null, 2)], { type: "application/json" }), `mizan-${today}.json`),
  async reset() {
    const ok = await ask({ title: "مسح كل البيانات", text: "بتنمسح مهامك وأهدافك وحركاتك وأختامك من هذا الجهاز، ومن نسختك السحابية إذا كانت المزامنة شغالة. صدّر نسخة قبل إذا تحتاجها.", submit: "مسح الكل", danger: true });
    if (ok) store.reset();
  },

  // Preferences
  theme: () => store.update((s) => (s.theme = themeOf(s) === "dark" ? "light" : "dark")),
  "set-theme": ({ v }) => store.update((s) => (s.theme = v)),
  sound: () => {
    store.update((s) => (s.sound = !s.sound));
    if (store.state.sound) clink(2);
  },
  async install() {
    const prompt = install === "ready" && installPrompt;
    if (!prompt) return;
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    install = outcome === "accepted" ? "done" : "";
    render();
  },
  async profile() {
    const p = store.state.profile;
    const r = await ask({
      title: "مساحتك",
      type: false,
      fields: [
        { name: "name", label: "اسمك", value: p.name },
        { name: "appName", label: "اسم المساحة", value: p.appName, required: true },
        { name: "role", label: "مجالك", value: p.role },
        { name: "dailyHours", label: "ساعات التركيز المستهدفة يومياً", type: "number", min: 0.5, max: 16, value: p.dailyHours, required: true },
      ],
    });
    if (!r) return;
    const { action, ...values } = r;
    store.update((s) => (s.profile = values));
  },
};

async function pullNow(options) {
  try {
    const changed = await pull(options);
    if (changed) toast("تحدثت بياناتك من السحابة");
  } catch {
    if (options?.force) toast("ما قدرنا نوصل للنسخة السحابية");
  }
}

// ---------------- Forms and inputs ----------------
const forms = {
  habit: ({ title }) => store.update((s) => s.habits.push({ id: uid(), title, doneDates: [], carry: null })),
  goal: ({ title, area }) => store.update((s) => s.goals.unshift({ id: uid(), title, area, progress: 0 })),
  course: ({ title, source }) => store.update((s) => s.courses.unshift({ id: uid(), title, source: source || "الجامعة", progress: 0 })),
  idea: ({ text }) => store.update((s) => s.ideas.unshift({ id: uid(), text })),
  tx: ({ title, amount, bucket }) => {
    const income = bucket === "__income";
    const { budget, learned } = store.state;
    if (title && !income && bucket !== guessBucket(title, budget, learned)) store.update((s) => (s.learned.buckets = learn(s.learned.buckets, title, bucket)));
    addTransaction({ title: title || (income ? "دخل إضافي" : "مصروف"), amount: toAmount(amount), type: income ? "income" : "expense", bucket });
  },
  sync: ({ token, gistId }, form) => {
    store.saveSync({ token, gistId, autoSync: form.elements.autoSync.checked });
    toast("انحفظت الإعدادات");
  },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el && !el.disabled) return actions[el.dataset.act](el.dataset, el);
  // "اليوم" means today, also for someone who wandered off to another date.
  if (e.target.closest('a[href="#home"]') && ui.day !== today) {
    ui.day = today;
    if (ui.view === "home") render();
  }
});

/** Number fields take Arabic digits and show the ones the rest of the app uses. */
document.addEventListener("input", (e) => {
  const el = e.target;
  if (!("number" in el.dataset)) return;
  el.setCustomValidity("");
  const latin = toLatinDigits(el.value);
  if (latin === el.value) return;
  const caret = el.selectionStart;
  el.value = latin;
  el.setSelectionRange(caret, caret);
});

document.addEventListener(
  "submit",
  (e) => {
    if (e.submitter?.formNoValidate) return;
    const wrong = [...e.target.querySelectorAll("[data-number]")].find((el) => {
      const n = toAmount(el.value);
      return !(n >= Number(el.dataset.min) && n <= Number(el.dataset.max));
    });
    if (!wrong) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { min, max } = wrong.dataset;
    wrong.setCustomValidity(Number(max) < 1e9 ? `اكتب رقم بين ${min} و${max}` : "اكتب رقم أكبر من صفر");
    wrong.reportValidity();
  },
  true
);

document.addEventListener("submit", (e) => {
  const name = e.target.dataset.form;
  if (!name) return;
  e.preventDefault();
  const values = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, v.trim()]));
  if (name !== "tx" && ["title", "text"].some((k) => k in values && !values[k])) return;
  if (name !== "sync") e.target.reset();
  forms[name](values, e.target);
});

root.addEventListener("input", (e) => {
  const { input } = e.target.dataset;
  if (input === "progress") {
    e.target.style.setProperty("--v", e.target.value);
    e.target.closest(".goal").querySelector(".pct").textContent = `${e.target.value}%`;
  }
  if (input === "tx-title") {
    // The bucket follows what is being typed until someone picks one by hand.
    const { bucket } = e.target.form.elements;
    if (bucket.dataset.chosen) return;
    const { budget, learned } = store.state;
    const item = parseCapture(`${e.target.value} 1 ريال`, { today, budget, learned });
    bucket.value = item.type === "income" ? "__income" : item.bucket;
  }
});

root.addEventListener("change", async (e) => {
  const { input, id, kind } = e.target.dataset;
  if (input === "progress") {
    const progress = Number(e.target.value);
    patch(kind, id, { progress });
    if (kind === "goals" && progress === 100) toast("هدف منجز");
  }
  if (input === "energy") {
    ui.energy = e.target.value;
    render();
  }
  if (input === "tx-bucket") e.target.dataset.chosen = "1";
  if (input === "import" && e.target.files[0]) {
    try {
      const raw = JSON.parse(await e.target.files[0].text());
      if (!raw || !Array.isArray(raw.tasks)) throw new Error("not a backup");
      store.replace(raw);
      toast("رجعت نسختك");
    } catch {
      toast("هذا مو ملف نسخة من ميزان");
    }
  }
});

root.addEventListener(
  "toggle",
  (e) => {
    const { details } = e.target.dataset;
    if (details) ui[`${details}Open`] = e.target.open;
  },
  true
);

bindSplit(root, {
  read: () => store.state.budget,
  preview(budget) {
    const { income } = financeSummary(store.state, today);
    for (const b of budget) root.querySelector(`[data-planned="${CSS.escape(b.id)}"]`).textContent = money((income * b.pct) / 100);
  },
  commit: (budget) => store.update((s) => (s.budget = budget)),
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
    e.preventDefault();
    return openPalette();
  }
  const typing = e.target.closest?.("input, select, textarea, dialog");
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "KeyN") {
    e.preventDefault();
    if (ui.view === "home") capture.input.focus();
    else openPalette();
  }
});

// ---------------- Start ----------------
const go = (hash) => () => (location.hash = hash);
const openPalette = setupPalette({
  save: saveCapture,
  day: () => (ui.view === "home" ? ui.day : today),
  commands: [
    { icon: "timer", title: "ابدأ التركيز أو أوقفه", run: () => actions["timer-toggle"]() },
    { icon: "check", title: "اختم يومك", run: () => (dayRecord(store.state, today).grade ? openClosing(today) : toast("يحتاج وزن واحد على الأقل")) },
    { icon: "target", title: "المشاريع والدراسة", run: go("plans") },
    { icon: "wallet", title: "المال", run: go("life") },
    { icon: "calendar", title: "السجل", run: go("record") },
    { icon: "share", title: "صورة ليومك", run: () => actions.share({ id: today }) },
    { icon: "sun", title: "بدّل المظهر", run: () => actions.theme() },
    { icon: "settings", title: "الإعدادات", run: go("sync") },
  ],
});
turnMedals();
setupClosing({ share: (id) => actions.share({ id }) });
setupFocus(() => renderFocus(timer.info, currentTask()));

async function onboard() {
  const r = await ask({
    title: "أهلاً في ميزان",
    text: "كل شي تنجزه ينزل وزنه في كفّة الشغل أو كفّة الحياة، وتشوف يومك وين مايل. بياناتك تبقى على جهازك.",
    fields: [
      { name: "name", label: "وش اسمك؟" },
      { name: "habits", label: "وش تبي تسوي كل يوم؟", type: "checks", options: ["أذكار الصباح", "لترين ماء", "مشي نص ساعة", "قراءة عشر صفحات", "نوم قبل 12"] },
    ],
    submit: "ابدأ",
    cancel: "",
    extra: `<a class="btn" href="?demo">شوفه ببيانات تجريبية</a>`,
  });
  store.update((s) => {
    s.onboarded = true;
    if (!r) return;
    s.profile.name = r.name.trim();
    s.habits.push(...r.habits.map((title) => ({ id: uid(), title, doneDates: [], carry: null })));
  });
  if (innerWidth >= 1024) capture.input.focus({ preventScroll: true });
}

timer.start({
  onTick: drawTimer,
  onDone({ minutes, isBreak, taskId, endedAt }) {
    chime();
    const rest = { label: "استراحة 5 د", run: () => (timer.choose(5, true, { start: true }), render()) };
    if (isBreak) {
      render();
      notify("خلصت الاستراحة");
      return toast("خلصت الاستراحة");
    }
    closeFocus();
    inFlight = 0.3; // gives the dialog time to leave before the weight lands
    creditFocus(minutes, taskId, todayKey(endedAt));
    notify(`خلصت ${minutes} دقيقة تركيز`);
    toast(`خلصت ${minutes} د تركيز، ونزل وزنها`, { action: rest });
  },
});

let installPrompt = null;
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  install = "ready";
  if (ui.view === "sync") render();
});

// Left open past 4am: move to the new day without losing the page.
function checkDay() {
  const now = todayKey();
  if (now === today) return;
  if (ui.day === today) ui.day = now;
  if (ui.picked === today) Object.assign(ui, { picked: now, month: monthOf(now) });
  today = now;
  render();
}
setInterval(checkDay, 30000);
document.addEventListener("visibilitychange", () => document.hidden || checkDay());
prefersDark.addEventListener("change", () => applyTheme(store.state));

async function start() {
  const pair = readPairingLink();
  store.subscribe(() => render());
  store.onSaveFailed = () => toast("ما قدرنا نحفظ، ذاكرة المتصفح ممتلئة. صدّر نسخة من الإعدادات");
  addEventListener("hashchange", route);
  route();
  document.getElementById("demoBar").hidden = !isDemo;

  if (pair) {
    const ok = await ask({ title: "ربط هذا الجهاز", text: "الرابط بيوصل هذا الجهاز بحساب GitHub المرفق فيه ويستبدل البيانات الموجودة هنا. كمّل إذا كان الرابط منك أنت.", submit: "ربط", type: false });
    if (ok) {
      store.saveSync({ ...pair, autoSync: true });
      return pullNow({ force: true });
    }
  }
  if (!store.state.onboarded) return onboard();
  if (syncReady() && store.sync.autoSync) pullNow();
}

start();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
