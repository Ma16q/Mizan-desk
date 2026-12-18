import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays, dayWeights, defaultBudget, demoState, emptyState, financeSummary, habitStreak,
  nextStep, normalizeState, parseCapture, rebalance, toggleHabitDay, weekBalance, weigh,
} from "../js/logic.js";

const today = "2026-03-10";
const ctx = { today, budget: defaultBudget() };
const state = (patch) => normalizeState({ ...emptyState(), ...patch }, today);

test("addDays crosses months, years and leap days", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
});

test("an empty day is level and has no verdict", () => {
  assert.deepEqual(weigh([]), { work: 0, life: 0, tilt: 0, verdict: "empty" });
});

test("the heavier side wins and equal sides balance", () => {
  const w = (side, weight) => ({ side, weight });
  assert.equal(weigh([w("work", 3), w("work", 2), w("life", 1)]).verdict, "work");
  assert.equal(weigh([w("life", 3), w("life", 2)]).verdict, "life");
  assert.equal(weigh([w("life", 3), w("work", 3)]).verdict, "balanced");
});

test("one small thing tilts less than a full day", () => {
  const one = weigh([{ side: "work", weight: 1 }]).tilt;
  const many = weigh(Array(5).fill({ side: "work", weight: 1 })).tilt;
  assert.ok(one > 0 && one < many && many === 1);
});

test("only finished things land on the scale, on the right side", () => {
  const s = state({
    tasks: [
      { id: "a", date: today, title: "a", category: "study", energy: "high", done: true },
      { id: "b", date: today, title: "b", category: "wellness", energy: "low", done: true },
      { id: "c", date: today, title: "c", category: "projects", energy: "high", done: false },
    ],
    habits: [{ id: "h", title: "h", doneDates: [today] }],
    focusByDate: { [today]: 50 },
  });
  const { work, life } = weigh(dayWeights(s, today));
  assert.equal(work, 3 + 2);
  assert.equal(life, 1 + 2);
});

test("nextStep offers life when work is heavy and work otherwise", () => {
  const s = state({
    tasks: [{ id: "t", date: today, title: "t", category: "projects", energy: "high", done: false }],
    habits: [{ id: "h", title: "h", doneDates: [] }],
  });
  assert.equal(nextStep(s, today).id, "t");
  s.focusByDate[today] = 100;
  assert.equal(nextStep(s, today).id, "h");
});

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

test("income splits by bucket and the daily allowance counts overspending", () => {
  const s = state({
    monthlyIncome: 1000,
    transactions: [
      { id: "1", date: today, amount: 600, type: "expense", bucket: "needs" },
      { id: "2", date: "2026-02-10", amount: 999, type: "expense", bucket: "wants" },
    ],
  });
  const f = financeSummary(s, today);
  assert.equal(f.buckets[0].left, -100);
  assert.equal(f.spent, 600);
  assert.equal(f.daysLeft, 22);
  assert.equal(f.perDay, 200 / 22);
});

test("rebalance always lands on 100", () => {
  const sum = (b) => b.reduce((s, x) => s + x.pct, 0);
  for (const pcts of [[50, 30, 35], [10, 10, 10], [0, 0, 0], [33, 33, 33]]) {
    assert.equal(sum(rebalance(pcts.map((pct) => ({ pct })))), 100);
  }
});

test("capture: expenses, income and Arabic digits", () => {
  assert.deepEqual(parseCapture("قهوة ١٨ ريال", ctx), { type: "expense", amount: 18, bucket: "wants", title: "قهوة" });
  assert.deepEqual(parseCapture("بنزين 60.5 ر.س", ctx), { type: "expense", amount: 60.5, bucket: "needs", title: "بنزين" });
  assert.equal(parseCapture("راتب 4000 ريال", ctx).type, "income");
  assert.equal(parseCapture("توفير 300 ريال", ctx).bucket, "save");
});

test("capture: tasks read date, length, area and energy", () => {
  assert.deepEqual(parseCapture("مذاكرة الشبكات بكرة 50 دقيقة", ctx), {
    type: "task", title: "مذاكرة الشبكات", date: "2026-03-11", estMin: 50, category: "study", energy: "medium",
  });
  assert.equal(parseCapture("مشي خفيف", ctx).category, "wellness");
  assert.equal(parseCapture("مشي خفيف", ctx).energy, "low");
});

test("capture: ideas, reels and nothing", () => {
  assert.deepEqual(parseCapture("فكرة: تطبيق وصفات", ctx), { type: "idea", title: "تطبيق وصفات" });
  assert.deepEqual(parseCapture("ريلز 15", ctx), { type: "reels", minutes: 15 });
  assert.equal(parseCapture("   ", ctx), null);
});

test("capture: a number without a unit stays part of the title", () => {
  assert.equal(parseCapture("حل 5 مسائل", ctx).title, "حل 5 مسائل");
});

test("normalizeState survives broken imports", () => {
  for (const junk of [null, 5, "x", [], { tasks: "no", budget: [null], habits: [{ doneDates: 3 }], transactions: [{ amount: "abc" }] }]) {
    const s = normalizeState(junk, today);
    assert.ok(s.budget.length > 0);
    assert.doesNotThrow(() => {
      financeSummary(s, today);
      weekBalance(s, today);
    });
  }
});

test("normalizeState is stable and keeps existing users past onboarding", () => {
  const once = normalizeState({ profile: { name: "x", appName: "مكتب ميزان" }, habits: [{ id: "h", streak: 3, doneDates: [today] }] }, today);
  assert.deepEqual(normalizeState(once, today), once);
  assert.equal(once.onboarded, true);
  assert.equal(once.profile.appName, "ميزان");
});

test("the demo week is full and leans toward work today", () => {
  const s = demoState(today);
  assert.ok(weekBalance(s, today).every((d) => d.verdict !== "empty"));
  assert.equal(weekBalance(s, today).at(-1).verdict, "work");
});
