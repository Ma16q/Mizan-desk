// The month as a tray of seals, with the chosen day opened beside it.
import { dayWeights, financeSummary, habitStreak, lastDays, monthDays, monthFacts, monthOf, monthRecord, dayRecord, parseDateKey, reelsLevel, todayKey } from "../logic.js";
import { icon } from "../icons.js";
import { GRADE_NAMES, sealSvg } from "../seal.js";
import { DAYS, blockHead, countOf, dayOfMonth, duration, empty, esc, hijri, longDate, money, monthName, monthTitle, sealText, user, weekday } from "./parts.js";

const SEALS = ["ختم واحد", "ختمين", "أختام", "ختم"];
const GOLDEN = ["واحد منها ذهبي", "اثنين منها ذهبية", "منها ذهبية"];
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => `2026-02-0${i + 1}`); // 1 February 2026 was a Sunday

function tray(record, { today, selected }) {
  const lead = parseDateKey(record[0].day).getDay();
  const cell = (d) => {
    const number = dayOfMonth(d.day);
    const state = d.seal && d.grade ? `ختم ${GRADE_NAMES[d.grade]}` : d.grade ? "ما انختم" : "بدون أوزان";
    const face = d.grade ? sealSvg(d, { number }, { small: true, blank: !d.seal }) : `<span class="slot">${number}</span>`;
    return `<button class="tray-day ${d.day === selected ? "selected" : ""} ${d.day === today ? "today" : ""}" data-act="pick-record" data-id="${d.day}" aria-pressed="${d.day === selected}" ${d.day > today ? "disabled" : ""}
      aria-label="${longDate(d.day)}، ${d.day > today ? "ما جاء بعد" : `${state}، الشغل ${d.work}، الحياة ${d.life}`}">${face}</button>`;
  };
  return `
    <div class="tray">
      ${WEEKDAYS.map((d) => `<span class="tray-head" aria-hidden="true">${weekday(d).replace(/^ال/, "")}</span>`).join("")}
      ${lead ? `<span style="grid-column:span ${lead}"></span>` : ""}
      ${record.map(cell).join("")}
    </div>`;
}

function dayPanel(state, day, today) {
  const d = dayRecord(state, day);
  const done = dayWeights(state, day).filter((w) => !w.key.startsWith("focus"));
  const spent = financeSummary({ ...state, transactions: state.transactions.filter((t) => t.date === day) }, day).spent;
  const sealed = d.seal && d.grade;
  const facts = [["الشغل", d.work], ["الحياة", d.life], d.focus && ["تركيز", duration(d.focus)], spent && ["صرفت", money(spent)]].filter(Boolean);
  return `
    <section class="block day-panel">
      <div class="medal">${d.grade ? sealSvg(d, sealText(day), { blank: !sealed, label: sealed ? `ختم ${GRADE_NAMES[d.grade]}` : "ما انختم" }) : `<span class="slot big">${dayOfMonth(day)}</span>`}</div>
      <h2>${longDate(day)}</h2>
      <p class="meta">${hijri(day)}</p>
      ${sealed && d.seal.note ? `<p class="lead">«${user(d.seal.note)}»</p>` : ""}
      ${d.grade ? `<dl class="facts row-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` : `<p class="lead">ما فيه شي مسجل في هذا اليوم</p>`}
      ${done.length ? `<ul class="done-list">${done.map((w) => `<li><i class="dot ${w.side}"></i>${user(w.label)}</li>`).join("")}</ul>` : ""}
      <div class="actions center">
        ${d.grade && !sealed ? `<button class="btn primary" data-act="open-seal" data-id="${day}">${day === today ? "اختم يومك" : "اختم هذا اليوم"}</button>` : ""}
        <button class="btn" data-act="go-day" data-id="${day}">افتح اليوم</button>
        ${d.grade ? `<button class="btn" data-act="share" data-id="${day}">${icon("share", 16)}صورة</button>` : ""}
      </div>
    </section>`;
}

function habitsMonth(state, month, today) {
  const days = monthDays(month);
  const row = (h) => {
    const done = days.filter((d) => h.doneDates.includes(d)).length;
    const streak = habitStreak(h, today);
    return `<li><div class="bucket-line"><span class="row-title">${user(h.title)}</span><span class="meta"><span>${countOf(done, DAYS)}</span>${streak > 1 ? `<span>${streak} ورا بعض</span>` : ""}</span></div>
      <div class="marks" role="img" aria-label="${esc(h.title)}: ${done} من ${days.length}">${days.map((d) => `<i class="${h.doneDates.includes(d) ? "on" : ""} ${d === today ? "now" : ""} ${d > today ? "ahead" : ""}"></i>`).join("")}</div></li>`;
  };
  return `<section class="block">${blockHead("العادات")}${state.habits.length ? `<ul class="habit-months">${state.habits.map(row).join("")}</ul>` : empty("أضف عادة من صفحة اليوم وتشوف شهرها هنا")}</section>`;
}

function reelsWeek(state, today) {
  const limit = state.reelsLimitMinutes;
  const days = lastDays(today, 7);
  const max = Math.max(limit * 1.2, ...days.map((d) => state.reelsByDate[d] || 0));
  const total = days.reduce((s, d) => s + (state.reelsByDate[d] || 0), 0);
  return `
    <section class="block">
      ${blockHead("الريلز، آخر 7 أيام", `<span class="meta"><span>${duration(total)}</span><span class="limit">الحد ${limit} د</span></span>`)}
      <div class="bars" style="--limit:${(limit / max).toFixed(3)}">
        ${days
          .map((d) => {
            const v = state.reelsByDate[d] || 0;
            return `<div title="${longDate(d)}: ${v} د"><span><i class="${reelsLevel(v, limit)}" style="height:${((v / max) * 100).toFixed(1)}%"></i></span><b>${v || "–"}</b><small>${d === today ? "اليوم" : weekday(d).replace(/^ال/, "")}</small></div>`;
          })
          .join("")}
        <em></em>
      </div>
    </section>`;
}

export function recordView(state, ui) {
  const today = todayKey();
  const record = monthRecord(state, ui.month);
  const f = monthFacts(record);
  const name = monthName(`${ui.month}-01`);
  const selected = monthOf(ui.picked) === ui.month ? ui.picked : "";
  const golden = f.gold && `${f.gold > 2 ? `${f.gold} ` : ""}${GOLDEN[Math.min(f.gold, 3) - 1]}`;
  const insight = [golden, f.focus && `تركيز ${duration(Math.round(f.focus / 60) * 60 || f.focus)}`, f.heaviest !== null && `أثقل أيامك ${weekday(WEEKDAYS[f.heaviest])}`].filter(Boolean).join("، ");
  return `
    <header class="page-head with-aside">
      <div>
        <h1>${f.sealed ? `<mark>${countOf(f.sealed, SEALS)}</mark> في ${name}` : `${name} <mark>بدون أختام</mark>`}</h1>
        <p class="lead">${insight || "اختم يومك من صفحة اليوم، ويطلع ختمه هنا"}</p>
      </div>
      <div class="month-nav">
        <button class="icon-btn" data-act="shift-month" data-v="-1" aria-label="الشهر السابق" title="الشهر السابق">${icon("prev")}</button>
        <span>${monthTitle(`${ui.month}-01`)}</span>
        <button class="icon-btn" data-act="shift-month" data-v="1" aria-label="الشهر التالي" title="الشهر التالي" ${ui.month >= monthOf(today) ? "disabled" : ""}>${icon("next")}</button>
      </div>
    </header>
    <div class="columns areas">
      <div class="sheet area-a"><section class="block">${tray(record, { today, selected })}</section></div>
      <div class="sheet area-side">${selected ? dayPanel(state, selected, today) : empty("اختر يوم من الشهر")}</div>
      <div class="sheet area-b pair">${habitsMonth(state, ui.month, today)}${reelsWeek(state, today)}</div>
    </div>`;
}
