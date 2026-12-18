// Pure domain logic. No DOM, no storage: everything here runs under `node --test`.

// ---------------- Dates ----------------
export function toDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key, delta) {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function lastDays(today, count) {
  return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1));
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------------- Vocabulary ----------------
export const CATEGORIES = {
  projects: { label: "المشاريع", side: "work" },
  study: { label: "الدراسة", side: "work" },
  career: { label: "المهني", side: "work" },
  finances: { label: "المالية", side: "work" },
  wellness: { label: "جودة الحياة", side: "life" },
};

export const ENERGIES = {
  high: { label: "طاقة عالية", weight: 3 },
  medium: { label: "معتادة", weight: 2 },
  low: { label: "خفيفة", weight: 1 },
};

export function categoryOf(value) {
  if (CATEGORIES[value]) return value;
  return Object.keys(CATEGORIES).find((k) => CATEGORIES[k].label === value) || "projects";
}

// ---------------- Budget ----------------
export const BUDGET_PRESETS = {
  503020: { label: "50 / 30 / 20", pcts: { needs: 50, wants: 30, save: 20 } },
  702010: { label: "70 / 20 / 10", pcts: { needs: 70, wants: 20, save: 10 } },
  602020: { label: "60 / 20 / 20", pcts: { needs: 60, wants: 20, save: 20 } },
  403030: { label: "40 / 30 / 30", pcts: { needs: 40, wants: 30, save: 30 } },
};

export const BUCKET_COLORS = ["sky", "peach", "mint", "lilac", "rose"];

export function defaultBudget(preset = "503020") {
  const p = BUDGET_PRESETS[preset].pcts;
  return [
    { id: "needs", name: "الأساسيات", hint: "سكن، أكل، مواصلات، فواتير", color: "sky", pct: p.needs, kind: "spend" },
    { id: "wants", name: "الرغبات", hint: "طلعات، اشتراكات، تسوق", color: "peach", pct: p.wants, kind: "spend" },
    { id: "save", name: "الادخار والاستثمار", hint: "طوارئ، استثمار، أهداف", color: "mint", pct: p.save, kind: "save" },
  ];
}

/** Scale bucket percentages so they add up to exactly 100 (largest remainder). */
export function rebalance(budget) {
  const sum = budget.reduce((s, b) => s + b.pct, 0);
  const exact = budget.map((b) => (sum ? (b.pct / sum) * 100 : 100 / budget.length));
  const floors = exact.map(Math.floor);
  let rest = 100 - floors.reduce((s, n) => s + n, 0);
  exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac)
    .forEach(({ i }) => {
      if (rest > 0) {
        floors[i] += 1;
        rest -= 1;
      }
    });
  return budget.map((b, i) => ({ ...b, pct: floors[i] }));
}

export function financeSummary(state, today) {
  const month = today.slice(0, 7);
  const tx = state.transactions.filter((t) => t.date.startsWith(month));
  const sum = (list) => list.reduce((s, t) => s + t.amount, 0);
  const extraIncome = sum(tx.filter((t) => t.type === "income"));
  const income = state.monthlyIncome + extraIncome;
  const buckets = state.budget.map((b) => {
    const planned = (income * b.pct) / 100;
    const used = sum(tx.filter((t) => t.type === "expense" && t.bucket === b.id));
    return { ...b, planned, used, left: planned - used };
  });
  const spent = buckets.filter((b) => b.kind !== "save").reduce((s, b) => s + b.used, 0);
  const saved = buckets.filter((b) => b.kind === "save").reduce((s, b) => s + b.used, 0);
  const d = parseDateKey(today);
  const daysLeft = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
  // Money left to spend is the sum of what is left, so overspending one bucket eats into the others.
  const spendable = buckets.filter((b) => b.kind !== "save").reduce((s, b) => s + b.left, 0);
  return {
    tx,
    extraIncome,
    income,
    buckets,
    spent,
    saved,
    free: income - spent - saved,
    daysLeft,
    perDay: Math.max(0, spendable / daysLeft),
    pctSum: state.budget.reduce((s, b) => s + b.pct, 0),
  };
}

// ---------------- Habits ----------------
/**
 * Consecutive days ending today, or yesterday when today is still open.
 * `carry` keeps streaks counted before daily history was trusted: `count` days ending on `upTo`.
 */
export function habitStreak(habit, today) {
  const done = new Set(habit.doneDates);
  const carry = habit.carry;
  let day = done.has(today) || carry?.upTo === today ? today : addDays(today, -1);
  let n = 0;
  for (;;) {
    if (carry && day === carry.upTo) return n + carry.count;
    if (!done.has(day)) return n;
    n += 1;
    day = addDays(day, -1);
  }
}

export function toggleHabitDay(habit, day) {
  if (!habit.doneDates.includes(day)) return { ...habit, doneDates: [...habit.doneDates, day] };
  const next = { ...habit, doneDates: habit.doneDates.filter((d) => d !== day) };
  if (habit.carry?.upTo === day) {
    next.carry = habit.carry.count > 1 ? { upTo: addDays(day, -1), count: habit.carry.count - 1 } : null;
  }
  return next;
}

// ---------------- The balance ----------------
const FOCUS_BLOCK = 25;

/** Everything done on a day, as weights on one of two pans. */
export function dayWeights(state, day) {
  const items = [];
  const focus = state.focusByDate[day] || 0;
  for (let i = 0; i < Math.round(focus / FOCUS_BLOCK); i++) {
    items.push({ key: `focus-${i}`, side: "work", weight: 1, label: `${FOCUS_BLOCK} دقيقة تركيز` });
  }
  state.tasks
    .filter((t) => t.date === day && t.done)
    .forEach((t) => {
      items.push({ key: `task-${t.id}`, side: CATEGORIES[t.category].side, weight: ENERGIES[t.energy].weight, label: t.title });
    });
  state.habits
    .filter((h) => h.doneDates.includes(day))
    .forEach((h) => items.push({ key: `habit-${h.id}`, side: "life", weight: 2, label: h.title }));
  return items;
}

/** tilt runs from -1 (all life) to 1 (all work). Light days tilt less than full ones. */
export function weigh(items) {
  const total = (side) => items.filter((i) => i.side === side).reduce((s, i) => s + i.weight, 0);
  const work = total("work");
  const life = total("life");
  const all = work + life;
  const tilt = all ? ((work - life) / all) * Math.min(1, all / 4) : 0;
  const verdict = !all ? "empty" : Math.abs(tilt) <= 0.2 ? "balanced" : tilt > 0 ? "work" : "life";
  return { work, life, tilt, verdict };
}

export function weekBalance(state, today) {
  return lastDays(today, 7).map((day) => ({ day, ...weigh(dayWeights(state, day)) }));
}

/** The single next thing that would move the scale toward level. */
export function nextStep(state, day) {
  const { verdict } = weigh(dayWeights(state, day));
  const habit = state.habits.find((h) => !h.doneDates.includes(day));
  const open = state.tasks.filter((t) => t.date === day && !t.done);
  const bySide = (side) =>
    open.filter((t) => CATEGORIES[t.category].side === side).sort((a, b) => ENERGIES[b.energy].weight - ENERGIES[a.energy].weight)[0];
  const life = habit ? { kind: "habit", id: habit.id, title: habit.title } : taskStep(bySide("life"));
  const work = taskStep(bySide("work"));
  return verdict === "work" ? life || work : work || life;
}

function taskStep(t) {
  return t ? { kind: "task", id: t.id, title: t.title } : null;
}

export function reelsLevel(min, limit) {
  if (min > limit) return "over";
  return min >= limit * 0.7 ? "warn" : "ok";
}

// ---------------- Quick capture ----------------
const toLatinDigits = (s) =>
  s.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));

// \b does not know Arabic letters, so words are matched between spaces.
const word = (alts) => new RegExp(`(^|\\s)(?:${alts})(?=\\s|$)`);

const HINTS = {
  save: word("ادخار|ادخرت|توفير|وفرت|استثمار|استثمرت"),
  wants: word("قهوة|كوفي|مطعم|طلعة|سينما|تسوق|لعبة|اشتراك|هدية|عشاء"),
  income: word("راتب|الراتب|مكافأة|المكافأة|دخل|وصلني|استلمت"),
  study: word("مذاكرة|ذاكر|أذاكر|اختبار|واجب|محاضرة|مراجعة|راجع|أراجع|كويز|بحث|مشروع التخرج"),
  wellness: word("مشي|أمشي|نادي|النادي|تمرين|رياضة|نوم|أنام|أهلي|الأهل|صلاة|أذكار|قراءة|راحة"),
  career: word("مقابلة|وظيفة|سيرة|تقديم|تدريب|لينكدإن"),
  high: word("مهم|ضروري|صعب|عميق"),
  low: word("خفيف|خفيفة|سريع|سريعة"),
};

/** Turn one free line ("قهوة 18 ريال", "مذاكرة بكرة 50 دقيقة") into something to save. */
export function parseCapture(input, { today, budget }) {
  const text = toLatinDigits(input).replace(/\s+/g, " ").trim();
  if (!text) return null;

  const idea = text.match(/^فكرة\s*[:：،-]?\s*(.+)$/);
  if (idea) return { type: "idea", title: idea[1] };

  const reels = text.match(/^(?:ريلز|الريلز)\s+(\d+)(?:\s*(?:د|دقيقة|دقايق|دقائق))?$/);
  if (reels) return { type: "reels", minutes: Number(reels[1]) };

  const money = text.match(/(\d+(?:[.,]\d+)?)\s*(?:ر\.?\s?س\.?|ريال|﷼)(?=\s|$)/);
  if (money && Number(money[1].replace(",", ".")) > 0) {
    const amount = Number(money[1].replace(",", "."));
    const title = tidy(text.replace(money[0], " "));
    if (HINTS.income.test(text)) return { type: "income", amount, title: title || "دخل إضافي" };
    const has = (id) => budget.some((b) => b.id === id);
    const named = budget.find((b) => text.includes(b.name));
    const bucket = named?.id || (HINTS.save.test(text) && has("save") ? "save" : HINTS.wants.test(text) && has("wants") ? "wants" : budget[0].id);
    return { type: "expense", amount, bucket, title: title || "مصروف" };
  }

  let rest = text;
  let date = today;
  const tomorrow = rest.match(word("بكرة|بكره|غدا|غداً"));
  if (tomorrow) {
    date = addDays(today, 1);
    rest = rest.replace(tomorrow[0], " ");
  }
  let estMin = 25;
  const mins = rest.match(/(?:^|\s)(\d+)\s*(?:دقيقة|دقايق|دقائق|د)(?=\s|$)/);
  if (mins && Number(mins[1]) > 0) {
    estMin = Math.min(600, Number(mins[1]));
    rest = rest.replace(mins[0], " ");
  }
  const category = ["study", "wellness", "career"].find((c) => HINTS[c].test(text)) || "projects";
  const energy = HINTS.high.test(text) ? "high" : HINTS.low.test(text) ? "low" : "medium";
  return { type: "task", title: tidy(rest) || text, date, estMin, category, energy };
}

const tidy = (s) => s.replace(/\s+/g, " ").replace(/^[\s:،-]+|[\s:،-]+$/g, "");

// ---------------- State ----------------
export function emptyState() {
  return {
    updatedAt: new Date(0).toISOString(),
    theme: "dark",
    onboarded: false,
    profile: { name: "", appName: "ميزان", role: "", dailyHours: 4 },
    tasks: [],
    ideas: [],
    focusByDate: {},
    reelsByDate: {},
    reelsLimitMinutes: 30,
    goals: [],
    courses: [],
    habits: [],
    monthlyIncome: 0,
    budget: defaultBudget(),
    transactions: [],
  };
}

const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const pct = (v) => Math.min(100, Math.max(0, Math.round(num(v))));
const isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const minutesMap = (m) =>
  Object.fromEntries(Object.entries(m && typeof m === "object" ? m : {}).filter(([k]) => isDay(k)).map(([k, v]) => [k, Math.max(0, num(v))]));

/** Accepts anything that was ever saved, synced or imported and returns a state the views can trust. */
export function normalizeState(raw, today = toDateKey()) {
  const base = emptyState();
  const s = { ...base, ...(raw && typeof raw === "object" ? raw : {}) };
  s.theme = s.theme === "light" ? "light" : "dark";
  // Anyone with saved data from before onboarding existed has already started.
  s.onboarded = raw ? raw.onboarded !== false : false;
  s.profile = { ...base.profile, ...(s.profile || {}) };
  if (["مكتب ميزان", "", null].includes(s.profile.appName)) s.profile.appName = "ميزان";
  s.focusByDate = minutesMap(s.focusByDate);
  s.reelsByDate = minutesMap(s.reelsByDate);
  s.reelsLimitMinutes = Math.max(1, num(s.reelsLimitMinutes, 30));
  s.monthlyIncome = Math.max(0, num(s.monthlyIncome));
  s.ideas = list(s.ideas);
  s.tasks = list(s.tasks).map((t) => ({
    ...t,
    date: isDay(t.date) ? t.date : today,
    category: categoryOf(t.category),
    energy: ENERGIES[t.energy] ? t.energy : "medium",
    estMin: num(t.estMin, 25),
    focusMin: num(t.focusMin),
    done: Boolean(t.done),
  }));
  s.goals = list(s.goals).map((g) => ({ ...g, area: categoryOf(g.area), progress: pct(g.progress) }));
  s.courses = list(s.courses).map((c) => ({ ...c, progress: pct(c.progress) }));
  s.habits = list(s.habits).map(({ streak, ...h }) => {
    const doneDates = [...new Set((Array.isArray(h.doneDates) ? h.doneDates : []).filter(isDay))].sort();
    const habit = { ...h, doneDates, carry: h.carry && isDay(h.carry.upTo) ? h.carry : null };
    const last = doneDates.at(-1);
    if (streak > 1 && last && !habit.carry) habit.carry = { upTo: last, count: num(streak) };
    return habit;
  });
  s.budget = list(s.budget).map((b, i) => ({
    ...b,
    pct: pct(b.pct),
    kind: b.kind === "save" ? "save" : "spend",
    color: BUCKET_COLORS.includes(b.color) ? b.color : BUCKET_COLORS[i % BUCKET_COLORS.length],
  }));
  if (!s.budget.length) s.budget = defaultBudget();
  s.transactions = list(s.transactions).map((t) => {
    const type = t.type === "income" ? "income" : "expense";
    const bucket = type === "income" ? null : s.budget.some((b) => b.id === t.bucket) ? t.bucket : s.budget[0].id;
    return { ...t, type, bucket, amount: Math.max(0, num(t.amount)), date: isDay(t.date) ? t.date : today };
  });
  return s;
}

/** A believable week for the public demo. Deterministic, so screenshots stay stable. */
export function demoState(today) {
  const d = (n) => addDays(today, -n);
  const habitDays = (...ago) => ago.map(d).sort();
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const txDay = (n) => (d(n) < firstOfMonth ? firstOfMonth : d(n));
  const done = (id, ago, title, category, energy, focusMin = 0) => ({ id, date: d(ago), title, category, energy, estMin: 25, focusMin, done: true });
  return normalizeState(
    {
      ...emptyState(),
      onboarded: true,
      profile: { name: "محمد", appName: "ميزان", role: "طالب هندسة برمجيات", dailyHours: 4 },
      tasks: [
        { id: "t1", date: today, title: "تسليم واجهة لوحة التحكم", category: "projects", energy: "high", estMin: 50, focusMin: 50, done: true },
        { id: "t2", date: today, title: "مراجعة الفصل الرابع من الشبكات", category: "study", energy: "medium", estMin: 50, focusMin: 0, done: true },
        { id: "t3", date: today, title: "تحديث السيرة الذاتية", category: "career", energy: "medium", estMin: 25, focusMin: 0, done: false },
        { id: "t4", date: today, title: "مشي نص ساعة مع الوالد", category: "wellness", energy: "low", estMin: 30, focusMin: 0, done: false },
        { id: "t5", date: addDays(today, 1), title: "مقابلة تدريب تعاوني", category: "career", energy: "high", estMin: 50, focusMin: 0, done: false },
        done("p1", 1, "ربط الواجهة بالخادم", "projects", "high", 50),
        done("p2", 1, "عشاء مع الأهل", "wellness", "medium"),
        done("p3", 2, "حل ورقة الخوارزميات", "study", "high", 50),
        done("p4", 2, "اختبار قصير", "study", "medium"),
        done("p5", 3, "نادي", "wellness", "high"),
        done("p6", 4, "تصميم قاعدة البيانات", "projects", "high", 75),
        done("p7", 4, "تقرير المختبر", "study", "medium"),
        done("p8", 5, "طلعة البر", "wellness", "high"),
        done("p9", 6, "محاضرات مسجلة", "study", "medium", 25),
      ],
      ideas: [
        { id: "i1", text: "إضافة متصفح تحوّل التبويب لمهمة" },
        { id: "i2", text: "ملخص أسبوعي صوتي" },
      ],
      focusByDate: { [today]: 75, [d(1)]: 50, [d(2)]: 100, [d(3)]: 25, [d(4)]: 125, [d(6)]: 50 },
      reelsByDate: { [today]: 20, [d(1)]: 35, [d(2)]: 15, [d(3)]: 25, [d(4)]: 10, [d(5)]: 55, [d(6)]: 30 },
      goals: [
        { id: "g1", title: "إطلاق ثلاثة مشاريع ويب", area: "projects", progress: 70 },
        { id: "g2", title: "معدل فوق 4.5 هذا الفصل", area: "study", progress: 60 },
        { id: "g3", title: "الحصول على تدريب صيفي", area: "career", progress: 20 },
        { id: "g4", title: "الرياضة ثلاث مرات أسبوعياً", area: "wellness", progress: 100 },
      ],
      courses: [
        { id: "c1", title: "شبكات الحاسب", source: "الجامعة", progress: 70 },
        { id: "c2", title: "System Design", source: "تعلّم ذاتي", progress: 40 },
      ],
      habits: [
        { id: "h1", title: "أذكار الصباح", doneDates: habitDays(0, 1, 2, 3, 4, 5, 6, 7, 8) },
        { id: "h2", title: "لترين ماء", doneDates: habitDays(1, 3, 5, 6) },
        { id: "h3", title: "نوم قبل 12", doneDates: habitDays(1, 2, 3, 5) },
      ],
      monthlyIncome: 4200,
      transactions: [
        { id: "x1", date: firstOfMonth, title: "إيجار الغرفة", amount: 1200, type: "expense", bucket: "needs" },
        { id: "x2", date: firstOfMonth, title: "تحويل للادخار", amount: 600, type: "expense", bucket: "save" },
        { id: "x3", date: txDay(4), title: "تصميم شعار لعميل", amount: 500, type: "income" },
        { id: "x4", date: txDay(2), title: "بقالة", amount: 186, type: "expense", bucket: "needs" },
        { id: "x5", date: txDay(1), title: "عشاء برا", amount: 94, type: "expense", bucket: "wants" },
        { id: "x6", date: today, title: "قهوة", amount: 18, type: "expense", bucket: "wants" },
      ],
    },
    today
  );
}
