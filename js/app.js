// Entry point: rendering, routing and every user action.
import {
  BUCKET_COLORS, BUDGET_PRESETS, addDays, dayWeights, defaultBudget, financeSummary,
  normalizeState, rebalance, toDateKey, toggleHabitDay, uid, weigh,
} from "./logic.js";
import { isDemo, pairingLink, pull, push, readPairingLink, store, syncReady } from "./store.js";
import { chime, clock, timer } from "./timer.js";
import { RING, homeView, lifeView, money, plansView, syncView } from "./views.js";
import { createScale } from "./scale.js";
import { ask } from "./dialog.js";
import { openCapture, setupCapture } from "./capture.js";
import { dayImage, download, shareOrDownload } from "./share.js";
import { icon } from "./icons.js";

const root = document.getElementById("app");
const VIEWS = { home: homeView, plans: plansView, life: lifeView, sync: (s) => syncView(s, store.sync) };
const ui = { view: "home", day: toDateKey(), energy: "all" };
const scale = createScale();
let today = toDateKey();

// ---------------- Rendering ----------------
/** innerHTML replaces the focused node, so find its twin afterwards and focus that. */
function focusSelector() {
  const el = document.activeElement;
  if (!el || !root.contains(el)) return null;
  const { act, id, v, input } = el.dataset;
  const part = (name, value) => (value === undefined ? "" : `[data-${name}="${CSS.escape(value)}"]`);
  if (act || input) return part("act", act) + part("input", input) + part("id", id) + part("v", v);
  const form = el.closest("[data-form]");
  return form && el.name ? `[data-form="${form.dataset.form}"] [name="${el.name}"]` : null;
}

/** Text someone is halfway through typing survives a re-render caused by something else. */
function drafts() {
  const kept = [...root.querySelectorAll("[data-form] [name]")]
    .filter((el) => el.type !== "checkbox" && el.value !== (el.tagName === "SELECT" ? [...el.options].find((o) => o.defaultSelected)?.value ?? el.options[0]?.value : el.defaultValue))
    .map((el) => [`[data-form="${el.closest("[data-form]").dataset.form}"] [name="${el.name}"]`, el.value]);
  return () => kept.forEach(([selector, value]) => {
    const el = root.querySelector(selector);
    if (el) el.value = value;
  });
}

function render({ entering = false } = {}) {
  const { state } = store;
  const focus = focusSelector();
  const restore = entering ? () => {} : drafts();
  root.innerHTML = VIEWS[ui.view](state, ui);
  restore();
  root.classList.toggle("enter", entering);

  if (ui.view === "home") {
    document.getElementById("scaleMount").append(scale.el);
    const items = dayWeights(state, ui.day);
    const { work, life } = weigh(items);
    scale.el.setAttribute("aria-label", `الشغل ${work}، الحياة ${life}`);
    scale.set(items);
  }
  if (focus) root.querySelector(focus)?.focus({ preventScroll: true });

  document.documentElement.dataset.theme = state.theme;
  document.querySelector("meta[name=theme-color]").content = state.theme === "dark" ? "#0b0d14" : "#f5f7fa";
  document.querySelectorAll("[data-view]").forEach((a) => {
    if (a.dataset.view === ui.view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.getElementById("themeBtn").innerHTML = icon(state.theme === "dark" ? "sun" : "moon");
  document.getElementById("brandName").textContent = state.profile.appName;
  showTitle();
}

function showTitle() {
  const t = timer.info;
  document.title = t.running ? `${clock(t.seconds)} ${t.isBreak ? "استراحة" : "تركيز"}` : store.state.profile.appName;
}

function drawTimer() {
  showTitle();
  const digits = document.getElementById("timerDigits");
  if (!digits) return;
  const t = timer.info;
  digits.textContent = clock(t.seconds);
  document.getElementById("timerRing").style.strokeDashoffset = RING * t.progress;
}

function route() {
  const view = location.hash.slice(1);
  ui.view = Object.hasOwn(VIEWS, view) ? view : "home";
  render({ entering: true });
  scrollTo(0, 0);
}

// ---------------- Toast ----------------
const toastEl = document.getElementById("toast");
let toastTimer = 0;

function toast(message, { undo = false } = {}) {
  toastEl.replaceChildren(message);
  if (undo) {
    const b = document.createElement("button");
    b.textContent = "تراجع";
    b.onclick = () => {
      store.undo();
      toastEl.hidePopover();
    };
    toastEl.append(b);
  }
  toastEl.showPopover();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.hidePopover(), undo ? 6000 : 3000);
}

const find = (list, id) => store.state[list].find((x) => x.id === id);
const remove = (list, message) => ({ id }) => {
  store.update((s) => (s[list] = s[list].filter((x) => x.id !== id)), { undoable: true });
  toast(message, { undo: true });
};

// ---------------- Saving things ----------------
const newTask = (patch) => ({ id: uid(), date: today, category: "projects", energy: "medium", estMin: 25, focusMin: 0, done: false, ...patch });

function addTransaction({ title, amount, type, bucket }) {
  store.update((s) => s.transactions.push({ id: uid(), date: today, title, amount, type, bucket: type === "income" ? null : bucket }));
  const b = financeSummary(store.state, today).buckets.find((x) => x.id === bucket);
  if (type === "income" || !b) return toast(`دخل ${money(amount)} ر.س`);
  if (b.kind === "save") return toast(`ادخرت ${money(b.used)} من ${money(b.planned)} ر.س`);
  toast(b.left >= 0 ? `باقي في ${b.name} ${money(b.left)} ر.س` : `تجاوزت ${b.name} بـ ${money(-b.left)} ر.س`);
}

function addReels(minutes) {
  const { reelsByDate, reelsLimitMinutes: limit } = store.state;
  const before = reelsByDate[today] || 0;
  store.update((s) => (s.reelsByDate[today] = Math.max(0, before + minutes)));
  if (before <= limit && before + minutes > limit) toast("تجاوزت حد الريلز اليوم");
}

function saveCapture(item) {
  if (item.type === "reels") return addReels(item.minutes);
  if (item.type === "expense" || item.type === "income") return addTransaction(item);
  if (item.type === "idea") {
    store.update((s) => s.ideas.unshift({ id: uid(), text: item.title }));
    return toast("انحفظت في بنك الأفكار");
  }
  const { type, ...task } = item;
  store.update((s) => s.tasks.unshift(newTask(task)));
  toast(task.date === today ? "انضافت لمهام اليوم" : "انضافت لمهام بكرة");
}

// ---------------- Actions ----------------
const bucketFields = (b) => [
  { name: "name", label: "الاسم", value: b?.name, required: true },
  { name: "hint", label: "وش يدخل فيه", value: b?.hint },
  { name: "kind", label: "النوع", type: "select", value: b?.kind || "spend", options: [["spend", "صرف"], ["save", "ادخار"]] },
];

const actions = {
  capture: openCapture,
  "pick-day": ({ id }) => {
    ui.day = id;
    render();
  },
  "shift-day": ({ v }) => {
    ui.day = addDays(ui.day, Number(v));
    render();
  },
  energy: ({ v }) => {
    ui.energy = v;
    render();
  },
  explain: () =>
    ask({
      title: "كيف ينحسب الميزان",
      text: "كل 25 دقيقة تركيز وزنها 1. المهمة المنجزة وزنها من 1 إلى 3 حسب طاقتها، وتنزل في كفّة الحياة إذا كانت من جودة الحياة وفي كفّة الشغل إذا كانت غير ذلك. وكل عادة تسويها وزنها 2 في كفّة الحياة.",
      submit: "تمام",
      cancel: "",
    }),
  async share() {
    const items = dayWeights(store.state, ui.day);
    const { work, life, verdict } = weigh(items);
    const still = createScale();
    still.set(items, { instant: true });
    const title = { empty: "الميزان فاضي", balanced: "يومي متوازن", work: "كفّة الشغل أثقل", life: "كفّة الحياة أثقل" }[verdict];
    const date = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${ui.day}T12:00`));
    try {
      const result = await shareOrDownload(await dayImage({ svg: still.el, title, date, work, life }), `mizan-${ui.day}.png`);
      if (result === "downloaded") toast("انحفظت الصورة في التنزيلات");
    } catch {
      toast("ما قدرنا نجهز الصورة");
    }
  },

  "toggle-task": ({ id }) => store.update(() => (find("tasks", id).done = !find("tasks", id).done)),
  "delete-task": remove("tasks", "انحذفت المهمة"),
  "focus-task": ({ id }) => {
    timer.focusOn(id);
    render();
    document.querySelector(".timer").scrollIntoView({ block: "nearest", behavior: "smooth" });
  },
  "pull-late": () => {
    store.update((s) => s.tasks.filter((t) => t.date < today && !t.done).forEach((t) => (t.date = today)), { undoable: true });
    toast("انتقلت لليوم", { undo: true });
  },

  "timer-mode": ({ v, id }) => {
    if (timer.info.running) return toast("أوقف الجلسة الحالية أول");
    timer.choose(Number(v), id === "break");
    render();
  },
  "timer-toggle": () => {
    timer.toggle();
    render();
  },
  "timer-reset": () => {
    timer.reset();
    render();
  },

  "toggle-habit": ({ id }) => store.update((s) => (s.habits = s.habits.map((h) => (h.id === id ? toggleHabitDay(h, today) : h)))),
  "delete-habit": remove("habits", "انحذفت العادة"),
  "reels-add": ({ v }) => addReels(Number(v)),
  async "reels-limit"() {
    const r = await ask({ title: "حد الريلز اليومي", fields: [{ name: "v", label: "بالدقائق", type: "number", min: 1, max: 600, value: store.state.reelsLimitMinutes, required: true }] });
    if (r) store.update((s) => (s.reelsLimitMinutes = Number(r.v)));
  },

  progress: ({ kind, id, v }) => {
    const item = find(kind, id);
    const value = Number(v);
    // Pressing the last filled step takes it back.
    store.update(() => (item.progress = item.progress === value ? value - 10 : value));
    if (kind === "goals" && item.progress === 100) toast("هدف منجز");
  },
  "delete-goal": remove("goals", "انحذف الهدف"),
  "delete-course": remove("courses", "انحذفت المادة"),
  "delete-idea": remove("ideas", "انحذفت الفكرة"),
  "idea-to-task": ({ id }) => {
    store.update(
      (s) => {
        s.tasks.unshift(newTask({ title: find("ideas", id).text }));
        s.ideas = s.ideas.filter((i) => i.id !== id);
      },
      { undoable: true }
    );
    toast("صارت من مهام اليوم", { undo: true });
  },

  async "edit-income"() {
    const r = await ask({ title: "الدخل الشهري الثابت", fields: [{ name: "v", label: "بالريال", type: "number", min: 0, step: "any", value: store.state.monthlyIncome, required: true }] });
    if (r) store.update((s) => (s.monthlyIncome = Number(r.v)));
  },
  preset: ({ v }) => {
    store.update(
      (s) => {
        const base = defaultBudget(v);
        s.budget = base.map((b) => ({ ...(s.budget.find((x) => x.id === b.id) || b), pct: BUDGET_PRESETS[v].pcts[b.id] }));
        Object.assign(s, normalizeState(s));
      },
      { undoable: true }
    );
    toast("تغيّر التقسيم", { undo: true });
  },
  rebalance: () => store.update((s) => (s.budget = rebalance(s.budget))),
  async "add-bucket"() {
    const r = await ask({ title: "بند جديد", fields: bucketFields(), submit: "إضافة" });
    if (!r) return;
    const used = store.state.budget.map((b) => b.color);
    const color = BUCKET_COLORS.find((c) => !used.includes(c)) || BUCKET_COLORS[used.length % BUCKET_COLORS.length];
    store.update((s) => s.budget.push({ id: uid(), ...r, color, pct: 0 }));
  },
  async "edit-bucket"({ id }) {
    const r = await ask({ title: "تعديل البند", fields: bucketFields(find("budget", id)) });
    if (r) store.update(() => Object.assign(find("budget", id), r));
  },
  "delete-bucket": ({ id }) => {
    store.update(
      (s) => {
        s.budget = s.budget.filter((b) => b.id !== id);
        Object.assign(s, normalizeState(s)); // moves its transactions to the first bucket
      },
      { undoable: true }
    );
    toast("انحذف البند وانتقلت حركاته للبند الأول", { undo: true });
  },
  "delete-tx": remove("transactions", "انحذفت الحركة"),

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
      toast("انتسخ الرابط، افتحه في جوالك");
    } catch {
      toast("المتصفح منع النسخ");
    }
  },
  export: () => download(new Blob([JSON.stringify(store.state, null, 2)], { type: "application/json" }), `mizan-${today}.json`),
  async reset() {
    const ok = await ask({ title: "مسح كل البيانات", text: "بتنمسح مهامك وأهدافك وحركاتك من هذا الجهاز، ومن نسختك السحابية إذا كانت المزامنة شغالة. صدّر نسخة قبل إذا تحتاجها.", submit: "مسح الكل", danger: true });
    if (ok) store.reset();
  },

  theme: () => {
    document.documentElement.classList.add("theming");
    store.update((s) => (s.theme = s.theme === "dark" ? "light" : "dark"));
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove("theming")));
  },
  async profile() {
    const p = store.state.profile;
    const r = await ask({
      title: "مساحتك",
      fields: [
        { name: "name", label: "اسمك", value: p.name },
        { name: "appName", label: "اسم المساحة", value: p.appName, required: true },
        { name: "role", label: "مجالك", value: p.role },
        { name: "dailyHours", label: "ساعات التركيز المستهدفة يومياً", type: "number", min: 0.5, max: 16, step: 0.5, value: p.dailyHours, required: true },
      ],
    });
    if (r) store.update((s) => (s.profile = { ...r, dailyHours: Number(r.dailyHours) }));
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
  task: ({ title, category, energy }) => store.update((s) => s.tasks.unshift(newTask({ title, category, energy, date: ui.day }))),
  habit: ({ title }) => store.update((s) => s.habits.push({ id: uid(), title, doneDates: [], carry: null })),
  goal: ({ title, area }) => store.update((s) => s.goals.unshift({ id: uid(), title, area, progress: 0 })),
  course: ({ title, source }) => store.update((s) => s.courses.unshift({ id: uid(), title, source: source || "الجامعة", progress: 0 })),
  idea: ({ text }) => store.update((s) => s.ideas.unshift({ id: uid(), text })),
  tx: ({ title, amount, bucket }) => addTransaction({ title, amount: Number(amount), type: bucket === "__income" ? "income" : "expense", bucket }),
  sync: ({ token, gistId }, form) => {
    store.saveSync({ token, gistId, autoSync: form.elements.autoSync.checked });
    toast("انحفظت الإعدادات");
  },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el) actions[el.dataset.act](el.dataset);
});

document.addEventListener("submit", (e) => {
  const name = e.target.dataset.form;
  if (!name) return;
  e.preventDefault();
  const values = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, v.trim()]));
  if (["title", "text"].some((k) => k in values && !values[k])) return;
  if (name !== "sync") e.target.reset();
  forms[name](values, e.target);
});

root.addEventListener("input", (e) => {
  if (e.target.dataset.input === "bucket-pct") e.target.nextElementSibling.textContent = `${e.target.value}%`;
});

root.addEventListener("change", async (e) => {
  const { input, id } = e.target.dataset;
  if (input === "bucket-pct") store.update(() => (find("budget", id).pct = Number(e.target.value)));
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

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") {
    e.preventDefault();
    openCapture();
  }
});

// ---------------- Start ----------------
setupCapture({
  save: saveCapture,
  commands: [
    { icon: "timer", title: "ابدأ أو أوقف التركيز", run: () => actions["timer-toggle"]() },
    { icon: "target", title: "المشاريع والدراسة", run: () => (location.hash = "plans") },
    { icon: "wallet", title: "الحياة والمال", run: () => (location.hash = "life") },
    { icon: "share", title: "صورة ليومك", run: () => actions.share() },
    { icon: "sun", title: "بدّل المظهر", run: () => actions.theme() },
  ],
});

async function onboard() {
  const r = await ask({
    title: "أهلاً في ميزان",
    text: "كل شي تنجزه ينزل وزنه في كفّة الشغل أو كفّة الحياة، وتشوف يومك وين مايل. بياناتك تبقى على جهازك.",
    fields: [
      { name: "name", label: "وش اسمك؟" },
      { name: "income", label: "دخلك الشهري، اختياري", type: "number", min: 0, step: "any" },
    ],
    submit: "ابدأ",
    cancel: "",
    extra: `<a class="btn" href="?demo">شوفه ببيانات تجريبية</a>`,
  });
  store.update((s) => {
    s.onboarded = true;
    if (r) Object.assign(s, { monthlyIncome: Number(r.income) || 0, profile: { ...s.profile, name: r.name.trim() } });
  });
}

timer.start({
  onTick: drawTimer,
  onDone({ minutes, isBreak, taskId, endedAt }) {
    chime();
    if (isBreak) {
      render();
      return toast("خلصت الاستراحة");
    }
    const day = toDateKey(endedAt);
    store.update((s) => {
      s.focusByDate[day] = (s.focusByDate[day] || 0) + minutes;
      const task = s.tasks.find((t) => t.id === taskId);
      if (task) task.focusMin += minutes;
    });
    toast(`خلصت ${minutes} دقيقة تركيز، ونزل وزنها في الكفّة`);
  },
});

// Left open past midnight: move to the new day without losing the page.
function checkDay() {
  const now = toDateKey();
  if (now === today) return;
  if (ui.day === today) ui.day = now;
  today = now;
  render();
}
setInterval(checkDay, 30000);
document.addEventListener("visibilitychange", () => document.hidden || checkDay());

async function start() {
  const pair = readPairingLink();
  store.subscribe(() => render());
  addEventListener("hashchange", route);
  route();
  document.getElementById("demoBar").hidden = !isDemo;

  if (pair) {
    const ok = await ask({ title: "ربط هذا الجهاز", text: "الرابط بيوصل هذا الجهاز بحساب GitHub المرفق فيه ويستبدل البيانات الموجودة هنا. كمّل إذا كان الرابط منك أنت.", submit: "ربط" });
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
