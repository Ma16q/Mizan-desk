import test from "node:test";
import assert from "node:assert/strict";
import {
  addBucket, addDays, addMonths, dayBalance, dayRecord, dayWeights, defaultBudget, demoState, emptyState, financeSummary,
  forecast, frequentExpenses, guessArea, guessBucket, habitStreak, lastDays, learn, monthDays, monthFacts, monthRecord, moveDivider,
  nextStep, normalizeState, openWeights, parseCapture, rebalance, removeBucket, sealGrade, suggest, todayKey, toggleHabitDay, weigh,
} from "../js/logic.js";

const today = "2026-03-10"; // a Tuesday
const ctx = { today, budget: defaultBudget() };
const state = (patch) => normalizeState({ ...emptyState(), ...patch }, today);
const task = (patch) => ({ id: "t", date: today, title: "t", category: "projects", energy: "medium", done: false, ...patch });
const w = (side, weight) => ({ side, weight });
const total = (budget) => budget.reduce((s, b) => s + b.pct, 0);

// ---------------- Dates ----------------
test("addDays crosses months, years and leap days", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
});

test("months step over new year and know their length", () => {
  assert.equal(addMonths("2026-12", 1), "2027-01");
  assert.equal(addMonths("2026-01", -1), "2025-12");
  assert.equal(monthDays("2028-02").length, 29);
});

test("1am still belongs to the day before, 4am starts a new one", () => {
  assert.equal(todayKey(new Date(2026, 2, 10, 1, 42)), "2026-03-09");
  assert.equal(todayKey(new Date(2026, 2, 10, 4, 0)), "2026-03-10");
});

// ---------------- The balance ----------------
test("an empty day is level and has no verdict", () => {
  assert.deepEqual(weigh([]), { work: 0, life: 0, tilt: 0, verdict: "empty" });
});

test("the heavier side wins and equal sides balance", () => {
  assert.equal(weigh([w("work", 3), w("work", 2), w("life", 1)]).verdict, "work");
  assert.equal(weigh([w("life", 3), w("life", 2)]).verdict, "life");
  assert.equal(weigh([w("life", 3), w("work", 3)]).verdict, "balanced");
});

test("one small thing tilts less than a full day", () => {
  const one = weigh([w("work", 1)]).tilt;
  const many = weigh(Array(5).fill(w("work", 1))).tilt;
  assert.ok(one > 0 && one < many && many === 1);
});

test("only finished things land on the scale, on the right side", () => {
  const s = state({
    tasks: [
      task({ id: "a", category: "study", energy: "high", done: true }),
      task({ id: "b", category: "wellness", energy: "low", done: true }),
      task({ id: "c", energy: "high" }),
    ],
    habits: [{ id: "h", title: "h", doneDates: [today] }],
    focusByDate: { [today]: 50 },
  });
  const { work, life } = weigh(dayWeights(s, today));
  assert.equal(work, 3 + 2);
  assert.equal(life, 1 + 2);
});

test("the forecast adds what is still open, and nothing twice", () => {
  const s = state({
    tasks: [task({ id: "a", energy: "high", done: true }), task({ id: "b", category: "health", energy: "low" })],
    habits: [{ id: "h", title: "h", doneDates: [] }],
  });
  assert.equal(dayBalance(s, today).verdict, "work");
  assert.deepEqual(openWeights(s, today).map((i) => i.key), ["task-b", "habit-h"]);
  assert.deepEqual({ ...forecast(s, today), tilt: 0 }, { work: 3, life: 3, tilt: 0, verdict: "balanced" });
});

test("nextStep offers life when work is heavy and work otherwise", () => {
  const s = state({ tasks: [task({ energy: "high" })], habits: [{ id: "h", title: "h", doneDates: [] }] });
  assert.equal(nextStep(s, today).id, "t");
  s.focusByDate[today] = 100;
  assert.equal(nextStep(s, today).id, "h");
  assert.equal(nextStep(state({}), today), null);
});

test("suggestions lean to the lighter side and stop once the plan is level", () => {
  const heavy = state({ tasks: [task({ energy: "high" })] });
  const ideas = suggest(heavy, today);
  assert.ok(ideas.length && ideas.every((s) => ["health", "family", "fun", "wellness"].includes(s.category)));
  const level = state({ tasks: [task({ energy: "high" }), task({ id: "b", category: "fun", energy: "high" })] });
  assert.deepEqual(suggest(level, today), []);
});

test("suggestions never repeat what is already on the day", () => {
  const s = state({ courses: [{ id: "c", title: "شبكات", progress: 10 }], tasks: [task({ title: "مذاكرة شبكات", category: "fun" })] });
  assert.ok(suggest(s, today).every((x) => x.title !== "مذاكرة شبكات"));
  const blank = suggest(state({}), today).map((x) => x.title);
  assert.equal(new Set(blank).size, blank.length);
});

// ---------------- The seal ----------------
test("gold needs a full and level day, silver one of the two", () => {
  const grade = (work, life) => sealGrade(weigh([w("work", work), w("life", life)]));
  assert.equal(grade(6, 5), "gold");
  assert.equal(grade(11, 2), "silver");
  assert.equal(grade(3, 3), "silver");
  assert.equal(grade(3, 0), "copper");
  assert.equal(sealGrade(weigh([])), null);
});

test("a month counts sealed days only when something was done", () => {
  const s = state({
    tasks: [task({ date: "2026-03-01", done: true, energy: "high" }), task({ id: "b", date: "2026-03-08", done: true })],
    seals: { "2026-03-01": { at: "", note: "x" }, "2026-03-02": { at: "", note: "" } },
  });
  const record = monthRecord(s, "2026-03");
  assert.equal(record.length, 31);
  const facts = monthFacts(record);
  assert.deepEqual([facts.active, facts.sealed, facts.gold], [2, 1, 0]);
  assert.equal(facts.heaviest, 0, "both days are Sundays");
  assert.equal(dayRecord(s, "2026-03-01").seal.note, "x");
});

// ---------------- Habits ----------------
test("streak survives an open today and breaks on a missed day", () => {
  const h = { doneDates: ["2026-03-07", "2026-03-08", "2026-03-09"] };
  assert.equal(habitStreak(h, today), 3);
  assert.equal(habitStreak(h, "2026-03-11"), 0);
});

test("streaks saved by older versions carry over, then keep counting", () => {
  const [h] = state({ habits: [{ id: "h", title: "h", streak: 12, doneDates: ["2026-03-09"] }] }).habits;
  assert.equal(habitStreak(h, today), 12);
  const done = toggleHabitDay(h, today);
  assert.equal(habitStreak(done, today), 13);
  assert.equal(habitStreak(toggleHabitDay(done, today), today), 12);
});

test("unchecking the day a carried streak ends on takes one day off", () => {
  const [h] = state({ habits: [{ id: "h", title: "h", streak: 5, doneDates: [today] }] }).habits;
  const off = toggleHabitDay(h, today);
  assert.equal(habitStreak(off, today), 4);
  assert.equal(habitStreak(toggleHabitDay(off, today), today), 5);
});

// ---------------- Money ----------------
test("income splits by bucket and overspending one eats into the rest", () => {
  const f = financeSummary(
    state({
      monthlyIncome: 1000,
      transactions: [
        { id: "1", date: "2026-03-02", amount: 600, type: "expense", bucket: "needs" },
        { id: "2", date: "2026-02-10", amount: 999, type: "expense", bucket: "wants" },
      ],
    }),
    today
  );
  assert.equal(f.buckets[0].left, -100);
  assert.equal(f.spent, 600);
  assert.equal(f.daysLeft, 22);
  assert.equal(f.daily.allowance, 200 / 22);
});

test("what is spent today comes off today, riyal for riyal", () => {
  const before = financeSummary(state({ monthlyIncome: 1100 }), today).daily;
  const tx = (amount) => [{ id: "1", date: today, amount, type: "expense", bucket: "wants" }];
  const after = financeSummary(state({ monthlyIncome: 1100, transactions: tx(15) }), today).daily;
  assert.equal(after.allowance, before.allowance);
  assert.equal(after.left, before.left - 15);
  const over = financeSummary(state({ monthlyIncome: 1100, transactions: tx(100) }), today).daily;
  assert.equal(over.left, 40 - 100);
  assert.equal(over.tomorrow, (880 - 100) / 21);
});

test("savings do not count as spending", () => {
  const s = state({ monthlyIncome: 1000, transactions: [{ id: "1", date: today, amount: 200, type: "expense", bucket: "save" }] });
  const f = financeSummary(s, today);
  assert.deepEqual([f.spent, f.saved, f.daily.spent], [0, 200, 0]);
});

test("every way of changing the split keeps it at 100", () => {
  for (const pcts of [[50, 30, 35], [10, 10, 10], [0, 0, 0], [33, 33, 33]]) assert.equal(total(rebalance(pcts.map((pct) => ({ pct })))), 100);
  const b = defaultBudget();
  assert.deepEqual(moveDivider(b, 0, 60).map((x) => x.pct), [60, 20, 20]);
  assert.deepEqual(moveDivider(b, 0, 95).map((x) => x.pct), [80, 0, 20], "a divider stops at its neighbour");
  assert.deepEqual(moveDivider(b, 1, 10).map((x) => x.pct), [50, 0, 50]);
  const four = addBucket(b, { id: "car", name: "سيارة", kind: "spend" });
  assert.deepEqual(four.map((x) => x.pct), [40, 30, 20, 10]);
  assert.deepEqual(removeBucket(four, "needs").map((x) => x.pct), [70, 20, 10]);
  assert.equal(total(state({ budget: [{ id: "a", pct: 50 }, { id: "b", pct: 10 }, { id: "c", pct: 20 }] }).budget), 100);
});

test("repeated purchases come back as shortcuts, one-offs do not", () => {
  const tx = (id, date, title, amount) => ({ id, date, title, amount, type: "expense", bucket: "wants" });
  const s = state({
    transactions: [tx("1", today, "قهوة", 18), tx("2", "2026-03-08", "قهوه", 18), tx("3", "2026-03-08", "هدية", 200), tx("4", "2025-01-01", "بنزين", 60), tx("5", "2025-01-02", "بنزين", 60)],
  });
  assert.deepEqual(frequentExpenses(s, today).map((e) => [e.title, e.amount, e.times]), [["قهوة", 18, 2]]);
});

// ---------------- Quick capture ----------------
test("capture: expenses, income and Arabic digits", () => {
  assert.deepEqual(parseCapture("قهوة ١٨ ريال", ctx), { type: "expense", amount: 18, bucket: "wants", title: "قهوة" });
  assert.deepEqual(parseCapture("بنزين 60.5 ر.س", ctx), { type: "expense", amount: 60.5, bucket: "needs", title: "بنزين" });
  assert.equal(parseCapture("توفير 300 ريال", ctx).bucket, "save");
});

test("capture: thousands separators are not decimals", () => {
  for (const line of ["راتب 4,000 ريال", "راتب ٤٬٠٠٠ ريال", "راتب 4000"]) {
    assert.deepEqual(parseCapture(line, ctx), { type: "income", amount: 4000, title: "راتب" });
  }
});

test("capture: a bare number is a price only next to something that costs money", () => {
  assert.equal(parseCapture("قهوة 18", ctx).amount, 18);
  for (const line of ["حل 5 مسائل", "عشاء الساعة 9", "موعد حلاق 5"]) assert.equal(parseCapture(line, ctx).type, "task", line);
  assert.equal(parseCapture("حل 5 مسائل", ctx).title, "حل 5 مسائل");
});

test("capture: tasks read date, length, area and effort", () => {
  assert.deepEqual(parseCapture("مذاكرة الشبكات بكرة 50 دقيقة", ctx), {
    type: "task", title: "مذاكرة الشبكات", date: "2026-03-11", estMin: 50, category: "study", energy: "medium",
  });
  assert.equal(parseCapture("مشي خفيف", ctx).energy, "low");
  assert.equal(parseCapture("نادي ساعة ونص", ctx).energy, "high");
});

test("capture: time in everyday words", () => {
  const minutes = { "مشي نص ساعة": 30, "قراءة ربع ساعة": 15, "مشروع ساعتين": 120, "مشروع 3 ساعات": 180, "رد 10 دقايق": 10, "مراجعة 45د": 45 };
  for (const [line, min] of Object.entries(minutes)) assert.equal(parseCapture(line, ctx).estMin, min, line);
  assert.equal(parseCapture("مشي نص ساعة مع الوالد", ctx).title, "مشي مع الوالد");
  assert.equal(parseCapture("شراء ساعة", ctx).title, "شراء ساعة", "a watch stays in the title");
});

test("capture: weekdays mean the next one, and names keep their day", () => {
  assert.equal(parseCapture("تسليم الواجب الخميس", ctx).date, "2026-03-12");
  assert.equal(parseCapture("تسليم الواجب الخميس", ctx).title, "تسليم الواجب");
  assert.equal(parseCapture("اجتماع يوم الثلاثاء", ctx).date, "2026-03-17", "said on a Tuesday, it is next week");
  assert.equal(parseCapture("صلاة الجمعة", ctx).title, "صلاة الجمعة");
  assert.equal(parseCapture("تسليم بعد بكرة", ctx).date, "2026-03-12");
  assert.equal(parseCapture("غدا مع الأهل", ctx).date, today, "lunch, not tomorrow");
});

test("capture: play lands on life and finals on work", () => {
  assert.equal(parseCapture("لعب", ctx).category, "fun");
  assert.equal(parseCapture("فاينلس", ctx).category, "study");
  assert.equal(parseCapture("للنادي مع أخوي", ctx).category, "health");
  assert.equal(guessArea("شي ما نعرفه"), "projects");
});

test("a correction is remembered, and the longest match wins", () => {
  let areas = learn({}, "تصوير", "fun");
  areas = learn(areas, "تصوير مشروع العميل", "career");
  const learned = { areas, buckets: learn({}, "قهوة", "needs") };
  assert.equal(guessArea("تصوير مع الشباب", learned), "fun");
  assert.equal(guessArea("تصوير مشروع العميل الجديد", learned), "career");
  assert.equal(guessBucket("قهوه", defaultBudget(), learned), "needs");
  assert.equal(Object.keys(Array.from({ length: 200 }, (_, i) => i).reduce((m, i) => learn(m, `كلمة ${i}`, "fun"), {})).length, 150);
});

test("a remembered bucket that was deleted falls back", () => {
  assert.equal(guessBucket("قهوة", [{ id: "x", name: "كل شي" }], { areas: {}, buckets: { "قهوه": "gone" } }), "x");
});

test("capture: ideas, reels and nothing", () => {
  assert.deepEqual(parseCapture("فكرة: تطبيق وصفات", ctx), { type: "idea", title: "تطبيق وصفات" });
  assert.deepEqual(parseCapture("ريلز 15", ctx), { type: "reels", minutes: 15 });
  assert.deepEqual(parseCapture("تيك توك 20 د", ctx), { type: "reels", minutes: 20 });
  assert.equal(parseCapture("   ", ctx), null);
});

// ---------------- State ----------------
test("life tasks from the first version stay on the life pan", () => {
  const s = state({ tasks: [task({ category: "life", done: true })], goals: [{ id: "g", title: "g", area: "دراسة", progress: 5 }] });
  assert.equal(dayBalance(s, today).life, 2);
  assert.equal(s.goals[0].area, "study");
});

test("normalizeState survives broken imports", () => {
  for (const junk of [null, 5, "x", [], { tasks: "no", budget: [null], habits: [{ doneDates: 3 }], transactions: [{ amount: "abc" }], seals: { x: 1 }, learned: 4 }]) {
    const s = normalizeState(junk, today);
    assert.ok(s.budget.length > 0);
    assert.doesNotThrow(() => {
      financeSummary(s, today);
      suggest(s, today);
      monthFacts(monthRecord(s, "2026-03"));
    });
  }
});

test("normalizeState is stable and keeps existing users past onboarding", () => {
  const once = normalizeState({ theme: "dark", profile: { name: "x", appName: "مكتب ميزان" }, habits: [{ id: "h", streak: 3, doneDates: [today] }] }, today);
  assert.deepEqual(normalizeState(once, today), once);
  assert.equal(once.onboarded, true);
  assert.equal(once.theme, "dark");
  assert.equal(once.profile.appName, "ميزان");
});

test("the demo has a full week, leans to work today, and would level out", () => {
  const s = demoState(today);
  assert.deepEqual(demoState(today), s, "same date, same data");
  assert.ok(lastDays(today, 7).every((d) => dayBalance(s, d).verdict !== "empty"));
  assert.equal(dayBalance(s, today).verdict, "work");
  assert.equal(forecast(s, today).verdict, "balanced");
  const grades = new Set(monthRecord(s, "2026-02").map((d) => d.grade));
  assert.ok(["gold", "silver", "copper"].every((g) => grades.has(g)));
});
