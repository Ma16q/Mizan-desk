// The page people live on: the scale, and everything that can put a weight on it.
import {
  CATEGORIES, ENERGIES, addDays, dayBalance, dayRecord, forecast, habitStreak, nextStep, openWeights, reelsLevel, suggest,
} from "../logic.js";
import { dayReading, partOfDay } from "../copy.js";
import { dialSvg } from "../dial.js";
import { glyph } from "../glyph.js";
import { icon } from "../icons.js";
import { GRADE_NAMES, sealSvg } from "../seal.js";
import { clock } from "../timer.js";
import { DAYS, TASKS, blockHead, countOf, dayName, duration, empty, esc, hijri, iconButton, longDate, meter, sealText, segmented, user, weekday } from "./parts.js";

// ---------------- Head and seal ----------------
const socketRing = `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46"/><circle r="38"/></svg>`;

/** The stamp always has the same place on the page, like the box on an official form. */
function stamp(record, day, { today, due }) {
  if (day > today) return "";
  if (record.seal && record.grade) {
    return `<button class="stamp" data-act="open-seal" data-id="${day}" aria-label="ختم ${GRADE_NAMES[record.grade]}، افتحه">${sealSvg(record, sealText(day))}</button>`;
  }
  const why = record.grade ? "" : 'disabled title="يحتاج وزن واحد على الأقل"';
  return `<button class="stamp socket ${due ? "due" : ""}" data-act="open-seal" data-id="${day}" aria-label="اختم يومك" ${why}>${socketRing}<span>اختم<br />يومك</span></button>`;
}

function head(state, day, ctx) {
  const { today, hour } = ctx;
  const record = dayRecord(state, day);
  const tasks = state.tasks.filter((t) => t.date === day);
  const open = tasks.filter((t) => !t.done).length;
  const when = day === today ? "today" : day < today ? "past" : "future";
  const finished = tasks.length > 0 && !open;
  const { title, line } = dayReading({ verdict: record.verdict, when, hour, day, open, finished, tasks: countOf(open, TASKS), name: dayName(day, today) });
  const sealed = record.seal && record.grade;
  const note = sealed && record.seal.note ? `«${user(record.seal.note)}»` : sealed && when === "today" ? "انختم يومك، نشوفك بكرة" : line;
  const due = when === "past" || finished || ["evening", "night"].includes(partOfDay(hour));
  return `
    <header class="day-head">
      <div>
        <p class="meta"><span>${longDate(day)}</span><span>${hijri(day)}</span></p>
        <h1>${title}</h1>
        ${note ? `<p class="lead">${note}</p>` : ""}
      </div>
      ${stamp(record, day, { today, due })}
    </header>`;
}

// ---------------- Scale and week ----------------
function stand(state, day, { today, sound }) {
  const b = dayBalance(state, day);
  const open = day >= today ? openWeights(state, day) : [];
  const side = (key, label) => {
    const waiting = open.filter((i) => i.side === key).reduce((s, i) => s + i.weight, 0);
    return `<p class="${key}"><span><i class="dot"></i>${label}</span> <b>${b[key]}</b>${waiting ? ` <small>من ${b[key] + waiting}</small>` : ""}</p>`;
  };
  return `
    <section class="stand" aria-label="ميزان اليوم">
      <div class="stand-tools">
        <button class="icon-btn" data-act="explain" aria-label="كيف ينحسب الميزان" title="كيف ينحسب الميزان">${icon("info")}</button>
        <button class="icon-btn" data-act="sound" aria-pressed="${sound}" aria-label="صوت الوزن" title="صوت الوزن">${icon(sound ? "sound" : "mute")}</button>
      </div>
      ${day === today ? "" : `<button id="toToday" class="to-today" data-act="pick-day" data-id="${today}">ارجع لليوم</button>`}
      <div id="scaleMount"></div>
      <div class="pans">${side("life", "الحياة")}${side("work", "الشغل")}</div>
      ${week(state, day, today)}
    </section>`;
}

/** Four days back, two ahead, always keeping the chosen day in view. */
function week(state, day, today) {
  const first = day >= addDays(today, -4) && day <= addDays(today, 2) ? addDays(today, -4) : addDays(day, -3);
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const cell = (d) => {
    const b = d > today ? forecast(state, d) : dayBalance(state, d);
    const label = d > today ? "الخطة" : "";
    return `
      <button class="week-day ${d === day ? "selected" : ""} ${d > today ? "ahead" : ""}" data-act="pick-day" data-id="${d}" aria-pressed="${d === day}"
        aria-label="${longDate(d)}${label && `، ${label}`}: الشغل ${b.work}، الحياة ${b.life}">${glyph(b)}<small>${d === today ? "اليوم" : weekday(d).replace(/^ال/, "")}</small></button>`;
  };
  return `
    <nav class="week" aria-label="الأيام">
      <button class="icon-btn" data-act="pick-day" data-id="${addDays(day, -7)}" aria-label="الأسبوع اللي قبل" title="الأسبوع اللي قبل">${icon("prev")}</button>
      ${days.map(cell).join("")}
      <button class="icon-btn" data-act="pick-day" data-id="${addDays(day, 7)}" aria-label="الأسبوع اللي بعد" title="الأسبوع اللي بعد">${icon("next")}</button>
    </nav>`;
}

// ---------------- Tasks ----------------
const weightButton = (act, item, side, weight, done) =>
  `<button class="weight ${side} w${weight}" role="checkbox" aria-checked="${done}" aria-label="${esc(item.title)}" data-act="${act}" data-id="${esc(item.id)}"><i>${icon("check", 14)}</i></button>`;

function taskRow(t, { next, timer }) {
  const { side, label } = CATEGORIES[t.category];
  const { weight } = ENERGIES[t.energy];
  const ticking = timer.running && !timer.isBreak && timer.taskId === t.id;
  return `
    <li class="row ${next ? "next" : ""}" data-key="task-${esc(t.id)}">
      ${weightButton("toggle-task", t, side, weight, false)}
      <button class="row-main" data-act="edit-task" data-id="${esc(t.id)}">
        <span class="row-title">${user(t.title)}</span>
        <span class="meta"><span>${label}</span><span>${t.focusMin ? `${duration(t.focusMin)} تركيز` : duration(t.estMin)}</span></span>
      </button>
      <button class="${next ? "btn small" : "icon-btn"}" data-act="${ticking ? "open-focus" : "focus-task"}" data-id="${esc(t.id)}" aria-label="ركّز على ${esc(t.title)}" title="ابدأ التركيز عليها">${icon(ticking ? "timer" : "play", next ? 14 : 18)}${next ? (ticking ? "شغالة" : "ابدأ") : ""}</button>
    </li>`;
}

const doneRow = (t) => `
  <li class="row done" data-key="task-${esc(t.id)}">
    ${weightButton("toggle-task", t, CATEGORIES[t.category].side, ENERGIES[t.energy].weight, true)}
    <button class="row-main" data-act="edit-task" data-id="${esc(t.id)}"><span class="row-title">${user(t.title)}</span></button>
  </li>`;

function notices(state, day, { today, hour }) {
  if (day !== today) return "";
  const late = state.tasks.filter((t) => t.date < today && !t.done).length;
  const yesterday = dayRecord(state, addDays(today, -1));
  // Only someone who already closes their days wants to hear about one they missed.
  const missed = partOfDay(hour) === "morning" && yesterday.grade && !yesterday.seal && Object.keys(state.seals).length > 0;
  return [
    late && `<button class="notice" data-act="pull-late"><span>${countOf(late, ["مهمة", "مهمتين", "مهام", "مهمة"])} من أيام سابقة</span><b>انقل لليوم</b></button>`,
    missed && `<button class="notice" data-act="open-seal" data-id="${yesterday.day}"><span>أمس ما انختم</span><b>اختمه</b></button>`,
  ]
    .filter(Boolean)
    .join("");
}

/** Closes the list with where the plan leads, and what would level it. */
function outlook(state, day, { today }) {
  if (day < today) return "";
  const hasTasks = state.tasks.some((t) => t.date === day);
  const { verdict } = forecast(state, day);
  const ideas = suggest(state, day);
  if (!ideas.length) {
    return openWeights(state, day).length && verdict === "balanced" ? `<p class="outlook" data-key="outlook">${icon("forecast", 14)}لو خلصت الباقي يتوازن يومك</p>` : "";
  }
  const why = !hasTasks ? "ابدأ بوحدة من هذي" : `الخطة تميل ${verdict === "work" ? "للشغل" : "للحياة"}، وازنها بـ`;
  return `
    <div class="outlook" data-key="outlook"><span>${icon("forecast", 14)}${why}</span>
      <div class="chips">${ideas.map((s, i) => `<button class="chip ${CATEGORIES[s.category].side}" data-act="add-idea" data-v="${i}"><i class="dot"></i>${user(s.title)}</button>`).join("")}</div>
    </div>`;
}

function tasksBlock(state, ui, ctx) {
  const { day } = ui;
  const all = state.tasks.filter((t) => t.date === day);
  const open = all.filter((t) => !t.done).sort((a, b) => ENERGIES[b.energy].weight - ENERGIES[a.energy].weight);
  const shown = open.filter((t) => ui.energy === "all" || t.energy === ui.energy);
  const done = all.filter((t) => t.done);
  const next = day === ctx.today && nextStep(state, day);
  const left = open.reduce((s, t) => s + t.estMin, 0);
  const filter =
    open.length > 3
      ? `<select class="select-text" data-input="energy" aria-label="تصفية حسب الوزن">${[["all", "كل الأوزان"], ...Object.entries(ENERGIES).map(([k, e]) => [k, e.label])].map(([k, l]) => `<option value="${k}" ${ui.energy === k ? "selected" : ""}>${l}</option>`).join("")}</select>`
      : "";
  const title = day === ctx.today ? "المهام" : `مهام ${dayName(day, ctx.today)}`;
  return `
    <section class="block">
      ${blockHead(title, `<span class="meta">${open.length ? `<span>${countOf(open.length, TASKS)}</span><span>${duration(left)}</span>` : ""}${filter}</span>`)}
      ${notices(state, day, ctx)}
      ${shown.length ? `<ul class="rows">${shown.map((t) => taskRow(t, { next: next?.kind === "task" && next.id === t.id, timer: ctx.timer })).join("")}</ul>` : open.length ? empty("ما فيه مهام بهذا الوزن") : ""}
      ${outlook(state, day, ctx)}
      ${done.length ? `<details class="finished" data-key="finished" data-details="done" ${ui.doneOpen ? "open" : ""}><summary>خلصت ${countOf(done.length, TASKS)}</summary><ul class="rows">${done.map(doneRow).join("")}</ul></details>` : ""}
    </section>`;
}

// ---------------- Habits and reels ----------------
function habitsBlock(state, ui, { today }) {
  const day = ui.day > today ? today : ui.day;
  const next = day === today && nextStep(state, day);
  const cell = (h) => {
    const on = h.doneDates.includes(day);
    const streak = habitStreak(h, today);
    if (ui.editHabits) {
      return `<li class="habit editing"><span class="row-main">${user(h.title)}</span>${iconButton("pencil", "rename-habit", h.id, "تعديل الاسم")}${iconButton("trash", "delete-habit", h.id, "حذف")}</li>`;
    }
    const pointer = next?.kind === "habit" && next.id === h.id ? "next" : "";
    return `
      <li class="habit ${pointer}"><button role="checkbox" aria-checked="${on}" data-act="toggle-habit" data-id="${esc(h.id)}">
        <span class="weight life w2"><i>${icon("check", 14)}</i></span><span class="row-main"><span class="row-title">${user(h.title)}</span><small>${streak > 1 ? `${countOf(streak, DAYS)} ورا بعض` : on ? "بدأت السلسلة" : "ابدأ السلسلة"}</small></span>
      </button></li>`;
  };
  const form = `<form class="composer" data-form="habit"><input class="input grow" name="title" placeholder="عادة يومية" aria-label="عادة يومية" required autocomplete="off" /><button class="btn">إضافة</button></form>`;
  const toggle = `<button class="link" data-act="edit-habits">${ui.editHabits ? "تم" : "تعديل"}</button>`;
  const done = state.habits.filter((h) => h.doneDates.includes(day)).length;
  return `
    <section class="block" data-key="habits">
      ${blockHead("العادات", state.habits.length ? `<span class="meta"><span>${done} من ${state.habits.length}</span>${toggle}</span>` : "")}
      ${state.habits.length ? `<ul class="habits">${state.habits.map(cell).join("")}</ul>` : ""}
      ${ui.editHabits || !state.habits.length ? form : ""}
    </section>`;
}

function reelsBlock(state, { today }) {
  const limit = state.reelsLimitMinutes;
  const min = state.reelsByDate[today] || 0;
  const level = reelsLevel(min, limit);
  return `
    <section class="block reels ${level}" data-key="reels">
      <h2>الريلز</h2>
      <button class="link" data-act="reels-limit" title="غيّر الحد">${min} من ${limit} د</button>
      ${meter({ value: min, max: Math.max(limit, min), label: "دقائق الريلز اليوم", over: level === "over" })}
      <div class="actions">${[5, 15].map((n) => `<button class="btn small" data-act="reels-add" data-v="${n}" aria-label="أضف ${n} دقيقة"><bdi dir="ltr">+${n}</bdi></button>`).join("")}</div>
    </section>`;
}

// ---------------- Focus ----------------
export const MODES = [["25", "25"], ["50", "50"], ["break", "استراحة"]];
export const modeOf = (t) => (t.isBreak ? "break" : String(t.minutes));

function focusBlock(state, { today, timer }) {
  const task = state.tasks.find((t) => t.id === timer.taskId);
  const done = state.focusByDate[today] || 0;
  const goal = state.profile.dailyHours * 60;
  return `
    <section class="focus ${timer.isBreak ? "life" : "work"}" aria-label="التركيز">
      <button class="dial" data-act="open-focus" aria-label="افتح وضع التركيز">${dialSvg()}<b class="digits">${clock(timer.seconds)}</b></button>
      <div class="focus-side">
        <h2 class="clip">${timer.isBreak ? "استراحة" : task ? user(task.title) : "جلسة تركيز"}</h2>
        ${timer.fresh ? segmented("مدة الجلسة", "timer-mode", MODES, modeOf(timer)) : ""}
        <div class="actions">
          <button class="btn primary" data-act="timer-toggle">${icon(timer.running ? "pause" : "play", 16)}${timer.running ? "إيقاف" : timer.fresh ? "ابدأ" : "كمّل"}</button>
          ${timer.fresh ? "" : `<button class="btn" data-act="timer-finish">إنهاء</button>`}
        </div>
        ${meter({ value: done, max: goal, label: "تركيز اليوم بالدقائق", className: "work" })}
        <p class="meta">${duration(done)} من ${duration(goal)} اليوم</p>
      </div>
    </section>`;
}

/** @param ctx { today, hour, timer, sound } */
export function dayView(state, ui, ctx) {
  return `
    <div class="day">
      <div class="day-main">
        ${head(state, ui.day, ctx)}
        <div class="sheet">
          <div id="captureMount"></div>
          ${tasksBlock(state, ui, ctx)}
          ${ui.day <= ctx.today ? habitsBlock(state, ui, ctx) : ""}
          ${ui.day === ctx.today ? reelsBlock(state, ctx) : ""}
        </div>
      </div>
      <aside class="day-side">
        ${stand(state, ui.day, ctx)}
        ${focusBlock(state, ctx)}
      </aside>
    </div>`;
}
