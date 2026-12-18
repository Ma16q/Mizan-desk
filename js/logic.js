// Pure domain logic. No DOM, no storage: everything here runs under `node --test`.

// ---------------- Dates ----------------
export function toDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The day turns over at 4am, not midnight: whoever is still up at 1am is finishing yesterday. */
export const todayKey = (now = new Date()) => toDateKey(new Date(now.getTime() - 4 * 3600e3));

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

export const monthOf = (key) => key.slice(0, 7);

export function addMonths(month, delta) {
  const [y, m] = month.split("-").map(Number);
  return monthOf(toDateKey(new Date(y, m - 1 + delta, 1)));
}

export function monthDays(month) {
  const [y, m] = month.split("-").map(Number);
  return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

/** Days since 1970. Picks that depend on it hold still all day and move on the next. */
export function dayNumber(key) {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 864e5;
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---------------- Vocabulary ----------------
export const CATEGORIES = {
  projects: { label: "المشاريع", side: "work" },
  study: { label: "الدراسة", side: "work" },
  career: { label: "الوظيفة", side: "work" },
  finances: { label: "المالية", side: "work" },
  health: { label: "الصحة", side: "life" },
  family: { label: "الأهل", side: "life" },
  fun: { label: "الترفيه", side: "life" },
  wellness: { label: "لنفسي", side: "life" },
};

export const ENERGIES = {
  low: { label: "خفيفة", weight: 1 },
  medium: { label: "متوسطة", weight: 2 },
  high: { label: "ثقيلة", weight: 3 },
};

// Names older versions saved. Without them a life task would silently move to the work pan.
const FORMER_NAMES = {
  life: "wellness", "حياة": "wellness", "جودة الحياة": "wellness",
  "مهني": "career", "المهني": "career", "مشاريع": "projects", "دراسة": "study",
};

export function categoryOf(value) {
  if (Object.hasOwn(CATEGORIES, value)) return value;
  return FORMER_NAMES[value] || Object.keys(CATEGORIES).find((k) => CATEGORIES[k].label === value) || "projects";
}

// ---------------- Budget ----------------
export const BUDGET_PRESETS = {
  503020: { label: "50 / 30 / 20", pcts: { needs: 50, wants: 30, save: 20 } },
  702010: { label: "70 / 20 / 10", pcts: { needs: 70, wants: 20, save: 10 } },
  602020: { label: "60 / 20 / 20", pcts: { needs: 60, wants: 20, save: 20 } },
  403030: { label: "40 / 30 / 30", pcts: { needs: 40, wants: 30, save: 30 } },
};

export function defaultBudget(preset = "503020") {
  const p = BUDGET_PRESETS[preset].pcts;
  return [
    { id: "needs", name: "الأساسيات", hint: "سكن، أكل، مواصلات، فواتير", pct: p.needs, kind: "spend" },
    { id: "wants", name: "الرغبات", hint: "طلعات، اشتراكات، تسوق", pct: p.wants, kind: "spend" },
    { id: "save", name: "الادخار والاستثمار", hint: "طوارئ، استثمار، أهداف", pct: p.save, kind: "save" },
  ];
}

const pctSum = (budget) => budget.reduce((s, b) => s + b.pct, 0);

/** Scale bucket percentages so they add up to exactly 100 (largest remainder). */
export function rebalance(budget) {
  const sum = pctSum(budget);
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

/** Slide the divider after bucket `i` to `at` percent of the income. Only its two neighbours change. */
export function moveDivider(budget, i, at) {
  const before = pctSum(budget.slice(0, i));
  const pair = budget[i].pct + budget[i + 1].pct;
  const first = Math.min(pair, Math.max(0, Math.round(at) - before));
  return budget.map((b, k) => (k === i ? { ...b, pct: first } : k === i + 1 ? { ...b, pct: pair - first } : b));
}

/** A new bucket takes its share from the biggest one, so the split never stops adding up. */
export function addBucket(budget, bucket) {
  const big = budget.reduce((a, b) => (b.pct > a.pct ? b : a));
  const pct = Math.min(10, big.pct);
  return [...budget.map((b) => (b === big ? { ...b, pct: b.pct - pct } : b)), { ...bucket, pct }];
}

/** The first bucket left inherits the share; `normalizeState` moves the transactions there too. */
export function removeBucket(budget, id) {
  const gone = budget.find((b) => b.id === id);
  return budget.filter((b) => b !== gone).map((b, i) => (i ? b : { ...b, pct: b.pct + gone.pct }));
}

export function financeSummary(state, today) {
  const tx = state.transactions.filter((t) => t.date.startsWith(monthOf(today)));
  const sum = (list, key = "amount") => list.reduce((s, t) => s + t[key], 0);
  const income = state.monthlyIncome + sum(tx.filter((t) => t.type === "income"));
  const buckets = state.budget.map((b) => {
    const planned = (income * b.pct) / 100;
    const used = sum(tx.filter((t) => t.type === "expense" && t.bucket === b.id));
    return { ...b, planned, used, left: planned - used };
  });
  const spending = buckets.filter((b) => b.kind !== "save");
  const spent = sum(spending, "used");
  const saved = sum(buckets.filter((b) => b.kind === "save"), "used");
  const d = parseDateKey(today);
  const daysLeft = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
  // What is left to spend is the sum of what is left, so overspending one bucket eats into the others.
  const spendable = sum(spending, "left");
  const spentToday = sum(tx.filter((t) => t.date === today && spending.some((b) => b.id === t.bucket)));
  // The allowance is fixed when the day starts. Spending comes off today first, not off the whole month.
  const allowance = Math.max(0, (spendable + spentToday) / daysLeft);
  return {
    tx,
    income,
    buckets,
    spent,
    saved,
    free: income - spent - saved,
    daysLeft,
    daily: {
      allowance,
      spent: spentToday,
      left: allowance - spentToday,
      tomorrow: daysLeft > 1 ? Math.max(0, spendable / (daysLeft - 1)) : 0,
    },
  };
}

/** Expenses that repeat with the same price, ready to log again with one tap. */
export function frequentExpenses(state, today, count = 4) {
  const since = addDays(today, -30);
  const seen = new Map();
  for (const { type, date, title, amount, bucket } of state.transactions) {
    if (type !== "expense" || date < since) continue;
    const key = `${plain(title)}|${amount}|${bucket}`;
    const e = seen.get(key) || { title, amount, bucket, times: 0, last: date };
    e.times += 1;
    if (date > e.last) e.last = date;
    seen.set(key, e);
  }
  return [...seen.values()]
    .filter((e) => e.times > 1)
    .sort((a, b) => b.times - a.times || b.last.localeCompare(a.last))
    .slice(0, count);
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
const sideOf = (t) => CATEGORIES[t.category].side;
const taskWeight = (t) => ({ key: `task-${t.id}`, side: sideOf(t), weight: ENERGIES[t.energy].weight, label: t.title });
const habitWeight = (h) => ({ key: `habit-${h.id}`, side: "life", weight: 2, label: h.title });

/** Everything done on a day, as weights on one of two pans. */
export function dayWeights(state, day) {
  const blocks = Math.round((state.focusByDate[day] || 0) / FOCUS_BLOCK);
  return [
    ...Array.from({ length: blocks }, (_, i) => ({ key: `focus-${i}`, side: "work", weight: 1, label: `${FOCUS_BLOCK} دقيقة تركيز` })),
    ...state.tasks.filter((t) => t.date === day && t.done).map(taskWeight),
    ...state.habits.filter((h) => h.doneDates.includes(day)).map(habitWeight),
  ];
}

/** What is still open on a day: the weights that would land if the whole plan got done. */
export function openWeights(state, day) {
  return [
    ...state.tasks.filter((t) => t.date === day && !t.done).map(taskWeight),
    ...state.habits.filter((h) => !h.doneDates.includes(day)).map(habitWeight),
  ];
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

export const dayBalance = (state, day) => weigh(dayWeights(state, day));

/** Where the day ends up if everything still open gets done. */
export const forecast = (state, day) => weigh([...dayWeights(state, day), ...openWeights(state, day)]);

/** The single next thing that would move the scale toward level. */
export function nextStep(state, day) {
  const { verdict } = dayBalance(state, day);
  const habit = state.habits.find((h) => !h.doneDates.includes(day));
  const open = state.tasks.filter((t) => t.date === day && !t.done);
  const heaviest = (side) => open.filter((t) => sideOf(t) === side).sort((a, b) => ENERGIES[b.energy].weight - ENERGIES[a.energy].weight)[0];
  const step = (kind, item) => item && { kind, id: item.id, title: item.title };
  const life = step("habit", habit) || step("task", heaviest("life"));
  const work = step("task", heaviest("work"));
  return (verdict === "work" ? life || work : work || life) || null;
}

const IDEAS = {
  life: [
    { title: "مشي نص ساعة", category: "health", energy: "low", estMin: 30 },
    { title: "مكالمة الأهل", category: "family", energy: "low", estMin: 15 },
    { title: "قراءة عشر صفحات", category: "wellness", energy: "low", estMin: 20 },
    { title: "طلعة مع الأصحاب", category: "fun", energy: "medium", estMin: 90 },
  ],
  work: [
    { title: "أهم مهمة مأجّلها", category: "projects", energy: "high", estMin: 50 },
    { title: "ترتيب مهام الأسبوع", category: "projects", energy: "low", estMin: 15 },
  ],
};

/**
 * Tasks worth adding to a day: the lighter side of the plan, or a bit of both when the day is blank.
 * Courses, goals and things done before come first; the order turns over daily.
 */
export function suggest(state, day, count = 3) {
  const today = state.tasks.filter((t) => t.date === day);
  const { verdict } = forecast(state, day);
  if (today.length && verdict === "balanced") return [];

  const taken = new Set(today.map((t) => plain(t.title)));
  const turn = (list) => list.map((_, i) => list[(i + dayNumber(day)) % list.length]);
  const fresh = (list) =>
    list.filter((s) => {
      const key = plain(s.title);
      return !taken.has(key) && taken.add(key);
    });
  const past = (side) =>
    state.tasks
      .filter((t) => t.done && t.date < day && t.date >= addDays(day, -30) && sideOf(t) === side)
      .map(({ title, category, energy, estMin }) => ({ title, category, energy, estMin }));

  const life = fresh([...turn(past("life")).slice(0, 2), ...turn(IDEAS.life)]);
  const work = fresh([
    ...turn(state.courses.filter((c) => c.progress < 100)).map((c) => ({ title: `مذاكرة ${c.title}`, category: "study", energy: "medium", estMin: 50 })),
    ...turn(state.goals.filter((g) => g.progress < 100 && CATEGORIES[g.area].side === "work")).map((g) => ({
      title: `خطوة في ${g.title}`, category: g.area, energy: "medium", estMin: 25, goal: g.id,
    })),
    ...IDEAS.work,
  ]);
  if (!today.length) return [work[0], life[0], work[1], life[1]].filter(Boolean).slice(0, count + 1);
  return (verdict === "work" ? life : work).slice(0, count);
}

export function reelsLevel(min, limit) {
  if (min > limit) return "over";
  return min >= limit * 0.7 ? "warn" : "ok";
}

// ---------------- The seal ----------------
/** Gold is a full day that also balanced. Silver managed one of the two. */
export function sealGrade({ work, life, verdict }) {
  const total = work + life;
  if (!total) return null;
  const full = total >= 10;
  const level = verdict === "balanced";
  if (full && level) return "gold";
  return full || (level && total >= 4) ? "silver" : "copper";
}

export function dayRecord(state, day) {
  const b = dayBalance(state, day);
  return { day, ...b, grade: sealGrade(b), seal: state.seals[day] || null, focus: state.focusByDate[day] || 0 };
}

export const monthRecord = (state, month) => monthDays(month).map((day) => dayRecord(state, day));

export function monthFacts(record) {
  const active = record.filter((d) => d.grade);
  const sealed = active.filter((d) => d.seal);
  const weekdays = Array.from({ length: 7 }, () => []);
  active.forEach((d) => weekdays[parseDateKey(d.day).getDay()].push(d.work + d.life));
  // One busy Monday is not a pattern, so a weekday needs two samples to be called the heaviest.
  const [heaviest] = weekdays
    .map((w, day) => ({ day, mean: w.length > 1 ? w.reduce((s, n) => s + n, 0) / w.length : 0 }))
    .sort((a, b) => b.mean - a.mean);
  return {
    active: active.length,
    sealed: sealed.length,
    gold: sealed.filter((d) => d.grade === "gold").length,
    balanced: active.filter((d) => d.verdict === "balanced").length,
    focus: record.reduce((s, d) => s + d.focus, 0),
    heaviest: heaviest.mean ? heaviest.day : null,
  };
}

// ---------------- Arabic text ----------------
export const toLatinDigits = (s) =>
  s
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/٬/g, ",")
    .replace(/٫/g, ".");

/** One spelling per word: no marks, one alef, one yeh, heh for teh marbuta. */
export const plain = (s) =>
  toLatinDigits(String(s))
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const bag = (words) => new Set(words.split(" ").map(plain));

const AREA_WORDS = {
  study: bag("مذاكرة ذاكر أذاكر دراسة أدرس اختبار اختبارات كويز واجب واجبات محاضرة محاضرات مراجعة راجع أراجع بحث فاينل فاينلز فاينلس فاينالز ميد ميدتيرم ميدترم اسايمنت لاب شابتر سلايدات جامعة"),
  health: bag("مشي أمشي نادي جيم تمرين رياضة ركض أركض سباحة نوم أنام ماء موية دكتور دكتورة مستشفى عيادة أسنان علاج"),
  family: bag("أهل أهلي والد والدة والدي والدتي أبوي أمي أخوي أختي جدي جدتي زوجتي زوجي عيال عيالي عائلة عايلة عزيمة زيارة عشاء غداء فطور"),
  fun: bag("لعب ألعب ألعاب قيم قيمز بلايستيشن سوني فيفا كورة مباراة فيلم مسلسل أنمي سينما طلعة كشتة شباب أصحاب سوالف استراحة رحلة سفر"),
  wellness: bag("صلاة أذكار قرآن ورد قراءة أقرأ كتاب راحة أرتاح تأمل دعاء عمرة هواية حلاق"),
  career: bag("شغل دوام اجتماع عميل مدير مقابلة وظيفة سيرة تقديم تدريب لينكدإن إيميل إيميلات"),
  finances: bag("فاتورة فواتير سداد أسدد إيجار بنك حوالة تحويل قسط أقساط ميزانية"),
};
const EFFORT_WORDS = {
  high: bag("مهم ضروري صعب صعبة عميق ثقيل ثقيلة"),
  low: bag("خفيف خفيفة سريع سريعة بسيط بسيطة"),
};
const MONEY_WORDS = {
  income: bag("راتب مكافأة دخل وصلني استلمت إيداع"),
  save: bag("ادخار ادخرت توفير وفرت استثمار استثمرت"),
  wants: bag("قهوة كوفي كافيه مطعم طلعة سينما تسوق لعبة اشتراك هدية عشاء غداء حلا برجر بيتزا شاورما عطر ملابس"),
  needs: bag("بنزين بقالة سوبرماركت مقاضي خضار صيدلية دواء حلاق مغسلة تاكسي أوبر كريم باص كهرباء ماء موية جوال نت إنترنت فطور إيجار فاتورة قسط"),
};

const PREFIX = /^(?:وال|بال|فال|كال|لل|ال|و|ب|ل|ف)/;

/** The first word that names a group decides: in Arabic the action usually comes first. */
function firstHit(groups, text) {
  for (const word of plain(text).split(" ")) {
    const bare = word.replace(PREFIX, "");
    const forms = bare.length > 2 ? [word, bare] : [word];
    const hit = Object.keys(groups).find((g) => forms.some((f) => groups[g].has(f)));
    if (hit) return hit;
  }
  return null;
}

/** What someone corrected once is remembered for every later line that contains it. */
export function learn(memory, title, value) {
  const key = plain(title);
  if (!key) return memory;
  const { [key]: _, ...rest } = memory;
  return Object.fromEntries([...Object.entries(rest), [key, value]].slice(-150));
}

function recall(memory, text) {
  const line = ` ${plain(text)} `;
  const [best] = Object.keys(memory)
    .filter((k) => k.length > 1 && line.includes(` ${k} `))
    .sort((a, b) => b.length - a.length);
  return best && memory[best];
}

const NOTHING_LEARNED = { areas: {}, buckets: {} };

export const guessArea = (text, learned = NOTHING_LEARNED) => recall(learned.areas, text) || firstHit(AREA_WORDS, text) || "projects";

export function guessBucket(text, budget, learned = NOTHING_LEARNED) {
  const named = budget.find((b) => text.includes(b.name))?.id;
  const id = recall(learned.buckets, text) || named || firstHit({ save: MONEY_WORDS.save, wants: MONEY_WORDS.wants, needs: MONEY_WORDS.needs }, text);
  return budget.some((b) => b.id === id) ? id : budget[0].id;
}

// ---------------- Quick capture ----------------
const NUMBER = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:[.,]\\d+)?)";
const PRICE = new RegExp(`${NUMBER}\\s*(?:ر\\.?\\s?س\\.?|ريالات|ريال|﷼)(?=\\s|$)`);
const BARE_PRICES = [new RegExp(`^${NUMBER}(?=\\s\\D+$)`), new RegExp(`\\s${NUMBER}$`)];
const NOT_A_PRICE = { time: bag("ساعة دقيقة دقايق دقائق موعد حجز رقم") };
/** Reads "4,000", "12,5" and "٤٬٠٠٠" the way people mean them. */
export const toAmount = (s) => Number(toLatinDigits(s).trim().replace(/,(?=\d{3}(?:\D|$))/g, "").replace(",", ".") || NaN);
const tidy = (s) => s.replace(/\s+/g, " ").replace(/^[\s:،-]+|[\s:،-]+$/g, "");

/** A bare number is a price only next to a word that costs money: "قهوة 18" is, "حل 5 مسائل" and "عشاء الساعة 9" are not. */
function readPrice(text, costsMoney) {
  let hit = text.match(PRICE);
  if (!hit && costsMoney && text.match(/\d+/g)?.length === 1 && !firstHit(NOT_A_PRICE, text)) {
    hit = BARE_PRICES.map((p) => text.match(p)).find(Boolean);
  }
  return hit && { amount: toAmount(hit[1]), title: tidy(text.replace(hit[0], " ")) };
}

const WEEKDAYS = ["الاحد", "الاثنين", "الثلاثاء", "الاربعاء", "الخميس", "الجمعه", "السبت"];
const WEEKDAY = new RegExp(`^(?:${WEEKDAYS.join("|")})$`);
const MINUTES = /^(?:د|دقيقه|دقايق|دقائق)$/;

/**
 * Turn one free line ("قهوة 18 ريال", "مذاكرة بكرة 50 دقيقة") into something to save.
 * `day` is where a task goes when the line names no day, usually the one on screen.
 */
export function parseCapture(input, { today, budget, learned = NOTHING_LEARNED, day = today }) {
  const text = toLatinDigits(input).replace(/\s+/g, " ").trim();
  if (!text) return null;

  const idea = text.match(/^فكر[ةه]\s*[:：،-]?\s*(.+)$/);
  if (idea) return { type: "idea", title: idea[1] };

  const reels = text.match(/^(?:ال)?(?:ريلز|تيك ?توك|سناب|شورتس)\s+(\d+)(?:\s*(?:د|دقيقة|دقايق|دقائق))?$/);
  if (reels) return { type: "reels", minutes: Number(reels[1]) };

  const about = firstHit(MONEY_WORDS, text);
  const price = readPrice(text, about);
  if (price?.amount > 0) {
    const { amount, title } = price;
    if (about === "income") return { type: "income", amount, title: title || "دخل إضافي" };
    return { type: "expense", amount, bucket: guessBucket(title, budget, learned), title: title || "مصروف" };
  }
  return parseTask(text, { today, learned, day });
}

function parseTask(text, { today, learned, day: onScreen }) {
  let words = text.split(" ");
  /** Finds consecutive words matching the patterns. Returns them in plain spelling, with a way to cut them out. */
  const find = (...patterns) => {
    const spelled = words.map(plain);
    const at = spelled.findIndex((_, i) => patterns.every((p, k) => p.test(spelled[i + k] ?? "")));
    if (at < 0) return null;
    return { at, words: spelled.slice(at, at + patterns.length), cut: () => (words = words.filter((_, i) => i < at || i >= at + patterns.length)) };
  };
  const take = (...patterns) => {
    const hit = find(...patterns);
    hit?.cut();
    return hit?.words;
  };

  let estMin = 25;
  let n;
  if (take(/^نصف?$/, /^ساعه$/)) estMin = 30;
  else if (take(/^ساعه$/, /^ونصف?$/)) estMin = 90;
  else if (take(/^ربع$/, /^ساعه$/)) estMin = 15;
  else if ((n = take(/^\d+$/, /^ساع(?:ه|ات)$/))) estMin = n[0] * 60;
  else if ((n = take(/^\d+$/, MINUTES) || take(/^\d+د$/))) estMin = parseInt(n[0], 10);
  else if (take(/^ساعتين$/)) estMin = 120;
  else if (find(/^ساعه$/)) estMin = 60; // may be a wristwatch, so the word stays in the title
  estMin = Math.min(600, Math.max(5, estMin));

  let date = onScreen;
  const lunch = find(/^غدا$/)?.at === 0; // "غدا مع الأهل" is a meal, "التقرير غدا" is tomorrow
  if (take(/^بعد$/, /^(?:بكره|غد)$/)) date = addDays(today, 2);
  else if (take(/^بكره$/) || (!lunch && take(/^غدا$/))) date = addDays(today, 1);
  else {
    const named = find(/^يوم$/, WEEKDAY);
    const day = named || find(WEEKDAY) || find(/^اليوم$/);
    const index = WEEKDAYS.indexOf(day?.words.at(-1));
    if (index >= 0) date = addDays(today, (index - parseDateKey(today).getDay() + 7) % 7 || 7);
    else if (day) date = today;
    // "تسليم الواجب الخميس" loses the day. "صلاة الجمعة" is a name and keeps it.
    if (named || words.length > 2) day?.cut();
  }

  const effort = firstHit(EFFORT_WORDS, text);
  return {
    type: "task",
    title: tidy(words.join(" ")) || text,
    date,
    estMin,
    category: guessArea(text, learned),
    energy: effort || (estMin >= 90 ? "high" : estMin <= 15 ? "low" : "medium"),
  };
}

// ---------------- State ----------------
export function emptyState() {
  return {
    updatedAt: new Date(0).toISOString(),
    theme: "auto",
    sound: false,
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
    seals: {},
    learned: { areas: {}, buckets: {} },
    monthlyIncome: 0,
    budget: defaultBudget(),
    transactions: [],
  };
}

const record = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").map((x) => ({ ...x, id: String(x.id || uid()) })) : []);
const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const pct = (v) => Math.min(100, Math.max(0, Math.round(num(v))));
const isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const entries = (v, keep, map) => Object.fromEntries(Object.entries(record(v)).filter(([k, x]) => keep(k, x)).map(([k, x]) => [k, map(x)]));
const minutesMap = (v) => entries(v, isDay, (x) => Math.max(0, num(x)));

/** Accepts anything that was ever saved, synced or imported and returns a state the views can trust. */
export function normalizeState(raw, today = todayKey()) {
  const base = emptyState();
  const s = { ...base, ...record(raw) };
  s.theme = ["light", "dark"].includes(s.theme) ? s.theme : "auto";
  s.sound = s.sound === true;
  // Anyone with saved data from before onboarding existed has already started.
  s.onboarded = raw ? raw.onboarded !== false : false;
  s.profile = { ...base.profile, ...record(s.profile) };
  if (["مكتب ميزان", "", null].includes(s.profile.appName)) s.profile.appName = "ميزان";
  s.profile.dailyHours = Math.max(0.5, num(s.profile.dailyHours, 4));
  s.focusByDate = minutesMap(s.focusByDate);
  s.reelsByDate = minutesMap(s.reelsByDate);
  s.reelsLimitMinutes = Math.max(1, num(s.reelsLimitMinutes, 30));
  s.monthlyIncome = Math.max(0, num(s.monthlyIncome));
  s.seals = entries(s.seals, (k, v) => isDay(k) && v, (v) => ({ at: String(v.at || ""), note: String(v.note || "") }));
  s.learned = {
    areas: entries(s.learned?.areas, (_, v) => Object.hasOwn(CATEGORIES, v), (v) => v),
    buckets: entries(s.learned?.buckets, (_, v) => typeof v === "string", (v) => v),
  };
  s.ideas = list(s.ideas);
  s.tasks = list(s.tasks).map((t) => ({
    ...t,
    title: String(t.title ?? ""),
    date: isDay(t.date) ? t.date : today,
    category: categoryOf(t.category),
    energy: Object.hasOwn(ENERGIES, t.energy) ? t.energy : "medium",
    estMin: num(t.estMin, 25),
    focusMin: num(t.focusMin),
    goal: typeof t.goal === "string" ? t.goal : "",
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
  s.budget = list(s.budget).map((b) => ({ ...b, name: String(b.name ?? ""), pct: pct(b.pct), kind: b.kind === "save" ? "save" : "spend" }));
  if (!s.budget.length) s.budget = defaultBudget();
  if (pctSum(s.budget) !== 100) s.budget = rebalance(s.budget);
  s.transactions = list(s.transactions).map((t) => {
    const type = t.type === "income" ? "income" : "expense";
    const bucket = type === "income" ? null : s.budget.some((b) => b.id === t.bucket) ? t.bucket : s.budget[0].id;
    return { ...t, title: String(t.title ?? ""), type, bucket, amount: Math.max(0, num(t.amount)), date: isDay(t.date) ? t.date : today };
  });
  return s;
}

// ---------------- Demo ----------------
const DEMO_WORK = [
  ["ربط الواجهة بالخادم", "projects", "high"], ["حل ورقة الخوارزميات", "study", "high"], ["تقرير المختبر", "study", "medium"],
  ["تحديث معرض الأعمال", "career", "medium"], ["تصميم قاعدة البيانات", "projects", "high"], ["رد على العميل", "career", "low"],
  ["محاضرات مسجلة", "study", "medium"], ["اجتماع مشروع التخرج", "study", "low"],
];
const DEMO_LIFE = [
  ["عشاء مع الأهل", "family", "medium"], ["نادي", "health", "high"], ["مشي على الكورنيش", "health", "low"], ["كورة مع الأصحاب", "fun", "high"],
  ["قراءة رواية", "wellness", "low"], ["زيارة جدتي", "family", "medium"], ["طلعة البر", "fun", "high"],
];
const DEMO_NOTES = ["خلصت أصعب جزء في المشروع", "يوم طويل بس يستاهل", "رجعت لي طاقتي بعد الطلعة", "أول مرة أنام بدري هالأسبوع"];

/** A believable two months for the public demo. The same date always gives the same data. */
export function demoState(today) {
  const ago = (n) => addDays(today, -n);
  const tasks = [];
  const focusByDate = { [today]: 75 };
  const reelsByDate = { [today]: 20 };
  const seals = {};
  const habitDays = [lastDays(today, 9), [], []];
  const transactions = [];
  const spend = (day, title, amount, bucket) => transactions.push({ id: `x${transactions.length}`, date: day, title, amount, type: "expense", bucket });

  for (let i = 60; i >= 1; i--) {
    const day = ago(i);
    const seed = dayNumber(day);
    const chance = (salt) => ((seed * 73 + salt * 151) % 97) / 97;
    const weekend = [5, 6].includes(parseDateKey(day).getDay());
    const add = (pool, salt) => {
      const [title, category, energy] = pool[(seed * 3 + salt) % pool.length];
      tasks.push({ id: `p${i}-${tasks.length}`, date: day, title, category, energy, estMin: 25, focusMin: 0, done: true });
    };
    if (!weekend || chance(1) > 0.6) add(DEMO_WORK, 0);
    if (!weekend && chance(2) > 0.45) add(DEMO_WORK, 2);
    if (weekend || chance(3) > 0.5) add(DEMO_LIFE, 0);
    if (weekend && chance(4) > 0.5) add(DEMO_LIFE, 3);
    focusByDate[day] = weekend ? (chance(5) > 0.6 ? 25 : 0) : 25 * (1 + Math.floor(chance(6) * 4));
    reelsByDate[day] = 5 * (1 + Math.floor(chance(7) * 10));
    if (i > 8 && chance(8) > 0.25) habitDays[0].push(day);
    if (chance(9) > 0.35) habitDays[1].push(day);
    if (chance(10) > 0.5) habitDays[2].push(day);
    if (chance(11) > 0.12) seals[day] = { at: `${day}T22:40`, note: chance(12) > 0.78 ? DEMO_NOTES[seed % DEMO_NOTES.length] : "" };
    if (chance(13) > 0.55) spend(day, "قهوة", 18, "wants");
    if (i % 9 === 4) spend(day, "بنزين", 60, "needs");
    if (i % 6 === 2) spend(day, "بقالة", 90 + Math.floor(chance(14) * 90), "needs");
    if (weekend && chance(15) > 0.5) spend(day, "عشاء برا", 60 + Math.floor(chance(16) * 50), "wants");
  }
  const monthStart = `${monthOf(today)}-01`;
  spend(monthStart, "إيجار الغرفة", 1200, "needs");
  spend(monthStart, "تحويل للادخار", 600, "save");
  spend(today, "قهوة", 18, "wants");
  transactions.push({ id: "income", date: ago(4) < monthStart ? monthStart : ago(4), title: "تصميم شعار لعميل", amount: 500, type: "income" });

  return normalizeState(
    {
      ...emptyState(),
      onboarded: true,
      profile: { name: "محمد", appName: "ميزان", role: "طالب هندسة برمجيات", dailyHours: 4 },
      tasks: [
        { id: "t1", date: today, title: "تسليم واجهة لوحة التحكم", category: "projects", energy: "high", estMin: 50, focusMin: 50, goal: "g1", done: true },
        { id: "t2", date: today, title: "مراجعة الفصل الرابع من الشبكات", category: "study", energy: "medium", estMin: 50, done: true },
        { id: "t3", date: today, title: "تحديث السيرة الذاتية", category: "career", energy: "medium", estMin: 25, goal: "g3", done: false },
        { id: "t4", date: today, title: "مشي مع الوالد", category: "family", energy: "medium", estMin: 30, done: false },
        { id: "t6", date: today, title: "ترتيب ملفات المشروع", category: "projects", energy: "low", estMin: 15, goal: "g1", done: false },
        { id: "t5", date: addDays(today, 1), title: "مقابلة تدريب تعاوني", category: "career", energy: "high", estMin: 50, goal: "g3", done: false },
        ...tasks,
      ],
      ideas: [
        { id: "i1", text: "إضافة متصفح تحوّل التبويب لمهمة" },
        { id: "i2", text: "ملخص أسبوعي صوتي" },
      ],
      focusByDate,
      reelsByDate,
      seals,
      goals: [
        { id: "g1", title: "إطلاق ثلاثة مشاريع ويب", area: "projects", progress: 70 },
        { id: "g2", title: "معدل فوق 4.5 هذا الفصل", area: "study", progress: 60 },
        { id: "g3", title: "الحصول على تدريب صيفي", area: "career", progress: 20 },
        { id: "g4", title: "الرياضة ثلاث مرات أسبوعياً", area: "health", progress: 100 },
      ],
      courses: [
        { id: "c1", title: "شبكات الحاسب", source: "الجامعة", progress: 70 },
        { id: "c2", title: "System Design", source: "تعلّم ذاتي", progress: 40 },
      ],
      habits: [
        { id: "h1", title: "أذكار الصباح", doneDates: habitDays[0] },
        { id: "h2", title: "لترين ماء", doneDates: habitDays[1] },
        { id: "h3", title: "نوم قبل 12", doneDates: habitDays[2] },
      ],
      monthlyIncome: 4200,
      transactions,
    },
    today
  );
}
