// Views are plain functions from state to HTML. Behaviour is attached once in app.js through data-act / data-form.
import {
  BUDGET_PRESETS, CATEGORIES, ENERGIES, dayWeights, financeSummary, habitStreak, lastDays,
  nextStep, parseDateKey, reelsLevel, toDateKey, weekBalance, weigh,
} from "./logic.js";
import { icon } from "./icons.js";
import { clock, timer } from "./timer.js";
import { isDemo, syncReady } from "./store.js";

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const LOCALE = "ar-SA-u-ca-gregory-nu-latn";
const fmt = (options) => {
  const f = new Intl.DateTimeFormat(LOCALE, options);
  return (key) => f.format(parseDateKey(key));
};
const longDate = fmt({ weekday: "long", day: "numeric", month: "long" });
const shortDate = fmt({ day: "numeric", month: "long" });
const weekday = fmt({ weekday: "short" });
const monthName = fmt({ month: "long" });
export const money = (n) => Math.round(n).toLocaleString("en-US");

const DAYS = ["يوم", "يومين", "أيام"];
const LATE = ["مهمة متأخرة", "مهمتين متأخرة", "مهام متأخرة"];
/** Arabic counts: one, a pair, 3–10 plural, 11 and up singular again. */
const countOf = (n, [one, two, few]) => (n === 1 ? one : n === 2 ? two : `${n} ${n <= 10 ? few : one}`);

const user = (v) => `<bdi>${esc(v)}</bdi>`;
const tag = (color, label) => `<span class="tag ${color}">${label}</span>`;
const CATEGORY_COLOR = { projects: "sky", study: "lilac", career: "peach", finances: "rose", wellness: "mint" };
const categoryTag = (c) => tag(CATEGORY_COLOR[c], CATEGORIES[c].label);
const options = (entries, selected) =>
  entries.map(([v, label]) => `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(label)}</option>`).join("");
const iconButton = (name, act, id, label) =>
  `<button class="icon-btn" data-act="${act}" data-id="${esc(id)}" aria-label="${label}" title="${label}">${icon(name)}</button>`;
const empty = (text) => `<p class="empty">${text}</p>`;
const cardHead = (name, title, aside = "") => `<header class="card-head"><h2>${icon(name)}${title}</h2>${aside}</header>`;
const addButton = `<button class="btn primary square" aria-label="إضافة">${icon("plus")}</button>`;

// ---------------- Home ----------------
const VERDICTS = {
  empty: { title: `الميزان <mark class="plain">فاضي</mark>`, sub: "أنجز أي شي وبينزل وزنه في كفّته" },
  balanced: { title: `يومك <mark class="mint">متوازن</mark>`, sub: "الكفّتين قريبة من بعض" },
  work: { title: `كفّة <mark class="sky">الشغل</mark> أثقل`, sub: "يومك يميل للشغل، خفّف بشي لنفسك" },
  life: { title: `كفّة <mark class="mint">الحياة</mark> أثقل`, sub: "أخذت راحتك، وفيه وقت لخطوة في الشغل" },
};

function weekStrip(state, today, selected) {
  const week = weekBalance(state, today);
  const max = Math.max(6, ...week.flatMap((d) => [d.work, d.life]));
  const h = (v) => (v / max) * 100;
  return `
    <div class="week" role="group" aria-label="آخر سبعة أيام">
      ${week
        .map(
          (d) => `
        <button class="week-day ${d.day === selected ? "selected" : ""}" data-act="pick-day" data-id="${d.day}" aria-pressed="${d.day === selected}"
          aria-label="${longDate(d.day)}: الشغل ${d.work}، الحياة ${d.life}">
          <span class="week-up"><i style="height:${h(d.work)}%"></i></span>
          <span class="week-down"><i style="height:${h(d.life)}%"></i></span>
          <small>${d.day === today ? "اليوم" : weekday(d.day)}</small>
        </button>`
        )
        .join("")}
    </div>
    <div class="legend"><span><i class="dot sky"></i>الشغل</span><span><i class="dot mint"></i>الحياة</span></div>`;
}

function balanceCard(state, ui, today) {
  const day = ui.day;
  const b = weigh(dayWeights(state, day));
  const v = VERDICTS[b.verdict];
  const next = day === today ? nextStep(state, day) : null;
  return `
    <section class="card balance">
      <div class="balance-text">
        <p class="meta">${longDate(day)}${state.profile.name ? ` · ${user(state.profile.name)}` : ""}</p>
        <h1>${v.title}</h1>
        <p class="lead">${v.sub}</p>
        <div class="actions">
          ${
            next
              ? `<button class="btn primary" data-act="${next.kind === "habit" ? "toggle-habit" : "focus-task"}" data-id="${esc(next.id)}">${icon(next.kind === "habit" ? "check" : "play")}<span class="clip">${next.kind === "habit" ? "سجّل" : "ركّز على"} ${user(next.title)}</span></button>`
              : `<button class="btn primary" data-act="capture">${icon("plus")}إضافة سريعة</button>`
          }
          <button class="btn" data-act="share">${icon("share")}صورة ليومك</button>
        </div>
        ${weekStrip(state, today, day)}
      </div>
      <figure class="balance-scale">
        <div id="scaleMount"></div>
        <figcaption>
          <span><b>${b.life}</b>الحياة</span>
          <button class="icon-btn" data-act="explain" aria-label="كيف ينحسب الميزان" title="كيف ينحسب الميزان">${icon("info")}</button>
          <span><b>${b.work}</b>الشغل</span>
        </figcaption>
      </figure>
    </section>`;
}

function taskRow(t) {
  return `
    <li class="row ${t.done ? "done" : ""}">
      <button class="check ${t.done ? "on" : ""}" role="checkbox" aria-checked="${t.done}" aria-label="${esc(t.title)}" data-act="toggle-task" data-id="${esc(t.id)}">${icon("check", 14)}</button>
      <div class="row-main">
        <p class="row-title">${user(t.title)}</p>
        <p class="meta">${categoryTag(t.category)}<span>${ENERGIES[t.energy].label}</span>${t.focusMin ? `<span>${t.focusMin} د تركيز</span>` : `<span>${t.estMin} د تقريباً</span>`}</p>
      </div>
      ${t.done ? "" : iconButton("play", "focus-task", t.id, "ابدأ التركيز عليها")}
      ${iconButton("trash", "delete-task", t.id, "حذف")}
    </li>`;
}

function tasksCard(state, ui, today) {
  const all = state.tasks.filter((t) => t.date === ui.day);
  const shown = all.filter((t) => ui.energy === "all" || t.energy === ui.energy).sort((a, b) => a.done - b.done);
  const late = ui.day === today ? state.tasks.filter((t) => t.date < today && !t.done).length : 0;
  const filters = [["all", "الكل"], ...Object.entries(ENERGIES).map(([k, e]) => [k, e.label])];
  return `
    <section class="card">
      ${cardHead(
        "list",
        "المهام",
        `<div class="day-nav">
          <button class="icon-btn" data-act="shift-day" data-v="-1" aria-label="اليوم السابق">${icon("prev")}</button>
          <button class="btn small" data-act="pick-day" data-id="${today}">${ui.day === today ? "اليوم" : shortDate(ui.day)}</button>
          <button class="icon-btn" data-act="shift-day" data-v="1" aria-label="اليوم التالي">${icon("next")}</button>
        </div>`
      )}
      <div class="toolbar">
        <div class="segmented" role="group" aria-label="تصفية حسب الطاقة">
          ${filters.map(([k, l]) => `<button class="${ui.energy === k ? "on" : ""}" aria-pressed="${ui.energy === k}" data-act="energy" data-v="${k}">${l}</button>`).join("")}
        </div>
        <span class="meta">${all.filter((t) => t.done).length} من ${all.length}</span>
      </div>
      <form class="composer" data-form="task">
        <input class="input grow" name="title" placeholder="مهمة جديدة" aria-label="مهمة جديدة" required autocomplete="off" />
        <select class="input" name="category" aria-label="المجال">${options(Object.entries(CATEGORIES).map(([k, c]) => [k, c.label]))}</select>
        <select class="input" name="energy" aria-label="الطاقة">${options(Object.entries(ENERGIES).map(([k, e]) => [k, e.label]), "medium")}</select>
        ${addButton}
      </form>
      ${late ? `<button class="notice" data-act="pull-late">${icon("reset")}<span>${countOf(late, LATE)} من أيام سابقة</span><b>انقل لليوم</b></button>` : ""}
      ${shown.length ? `<ul class="rows">${shown.map(taskRow).join("")}</ul>` : empty(all.length ? "ما فيه مهام بهذي الطاقة" : "ما فيه مهام في هذا اليوم")}
    </section>`;
}

export const RING = 2 * Math.PI * 88;

function timerCard(state, today) {
  const t = timer.info;
  const task = state.tasks.find((x) => x.id === t.taskId);
  const modes = [[25, false, "تركيز"], [50, false, "انغماس"], [5, true, "استراحة"]];
  const focused = state.focusByDate[today] || 0;
  const goal = state.profile.dailyHours * 60;
  return `
    <section class="card timer ${t.isBreak ? "break" : ""}">
      ${cardHead("timer", "التركيز", `<span class="meta">${focused} من ${goal} د</span>`)}
      <div class="segmented" role="group" aria-label="نوع الجلسة">
        ${modes.map(([m, b, l]) => `<button class="${t.minutes === m && t.isBreak === b ? "on" : ""}" data-act="timer-mode" data-v="${m}" data-id="${b ? "break" : ""}">${l} ${m}</button>`).join("")}
      </div>
      <div class="dial">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="88" />
          <circle id="timerRing" class="fill" cx="100" cy="100" r="88" stroke-dasharray="${RING}" stroke-dashoffset="${RING * t.progress}" />
        </svg>
        <div><b id="timerDigits" role="timer">${clock(t.seconds)}</b><span class="clip">${task && !t.isBreak ? user(task.title) : t.isBreak ? "استراحة" : "بدون مهمة محددة"}</span></div>
      </div>
      <div class="actions center">
        <button class="btn primary" data-act="timer-toggle">${icon(t.running ? "pause" : "play")}${t.running ? "إيقاف مؤقت" : t.fresh ? "ابدأ" : "كمّل"}</button>
        ${t.fresh ? "" : `<button class="btn" data-act="timer-reset">${icon("reset")}من جديد</button>`}
      </div>
    </section>`;
}

function habitDots(h, today) {
  return `<span class="dots" aria-hidden="true">${lastDays(today, 7).map((d) => `<i class="${h.doneDates.includes(d) ? "on" : ""}"></i>`).join("")}</span>`;
}

function habitsCard(state, today, { manage }) {
  return `
    <section class="card">
      ${cardHead("heart", "العادات", `<span class="meta">${state.habits.filter((h) => h.doneDates.includes(today)).length} من ${state.habits.length} اليوم</span>`)}
      ${
        manage || !state.habits.length
          ? `<form class="composer" data-form="habit"><input class="input grow" name="title" placeholder="عادة يومية" aria-label="عادة يومية" required autocomplete="off" />${addButton}</form>`
          : ""
      }
      <ul class="rows">
        ${state.habits
          .map((h) => {
            const on = h.doneDates.includes(today);
            const streak = habitStreak(h, today);
            return `
            <li class="row">
              <button class="check ${on ? "on" : ""}" role="checkbox" aria-checked="${on}" aria-label="${esc(h.title)}" data-act="toggle-habit" data-id="${esc(h.id)}">${icon("check", 14)}</button>
              <div class="row-main"><p class="row-title">${user(h.title)}</p><p class="meta">${streak ? `سلسلة ${countOf(streak, DAYS)}` : "ابدأ السلسلة اليوم"}</p></div>
              ${habitDots(h, today)}
              ${manage ? iconButton("trash", "delete-habit", h.id, "حذف") : ""}
            </li>`;
          })
          .join("")}
      </ul>
    </section>`;
}

function reelsCard(state, today) {
  const limit = state.reelsLimitMinutes;
  const min = state.reelsByDate[today] || 0;
  const level = reelsLevel(min, limit);
  const note = { ok: `باقي ${limit - min} د`, warn: min === limit ? "وصلت الحد" : `باقي ${limit - min} د بس`, over: `زيادة ${min - limit} د` }[level];
  const days = lastDays(today, 7);
  const max = Math.max(limit * 1.2, ...days.map((d) => state.reelsByDate[d] || 0));
  return `
    <section class="card reels ${level}">
      ${cardHead("phone", "حد الريلز", `<button class="btn small" data-act="reels-limit">${limit} د يومياً${icon("pencil", 14)}</button>`)}
      <div class="figure-row"><b class="figure">${min}</b><span class="meta">دقيقة اليوم</span><span class="state">${note}</span></div>
      <div class="bars" style="--limit:${(limit / max) * 100}%">
        ${days.map((d) => {
          const v = state.reelsByDate[d] || 0;
          return `<div title="${v} د"><span><i class="${v > limit ? "over" : ""} ${d === today ? "now" : ""}" style="height:${(v / max) * 100}%"></i></span><small>${d === today ? "اليوم" : weekday(d)}</small></div>`;
        }).join("")}
      </div>
      <div class="actions">
        ${[5, 15, 30].map((n) => `<button class="btn small" data-act="reels-add" data-v="${n}"><bdi dir="ltr">+${n}</bdi></button>`).join("")}
        <button class="btn small" data-act="reels-add" data-v="-5" ${min ? "" : "disabled"}><bdi dir="ltr">-5</bdi></button>
      </div>
    </section>`;
}

export function homeView(state, ui) {
  const today = toDateKey();
  return `
    ${balanceCard(state, ui, today)}
    <div class="columns">
      <div class="stack">${tasksCard(state, ui, today)}${habitsCard(state, today, { manage: false })}</div>
      <div class="stack">${timerCard(state, today)}${reelsCard(state, today)}</div>
    </div>`;
}

// ---------------- Plans ----------------
const steps = (kind, item) => `
  <div class="steps ${kind}" role="group" aria-label="التقدم ${item.progress}%">
    ${Array.from({ length: 10 }, (_, i) => (i + 1) * 10)
      .map((v) => `<button class="${v <= item.progress ? "on" : ""}" data-act="progress" data-kind="${kind}" data-id="${esc(item.id)}" data-v="${v}" aria-label="${v}%" title="${v}%"></button>`)
      .join("")}
  </div>`;

export function plansView(state) {
  const active = state.goals.filter((g) => g.progress < 100).length;
  return `
    <header class="page-head"><div><h1><mark class="sky">المشاريع</mark> و<mark class="lilac">الدراسة</mark></h1>
      <p class="lead">${state.goals.length ? `${active} تحت التنفيذ، و${state.goals.length - active} تم` : "حط هدف واحد واضح وابدأ منه"}</p></div></header>
    <div class="columns">
      <section class="card">
        ${cardHead("target", "الأهداف")}
        <form class="composer" data-form="goal">
          <input class="input grow" name="title" placeholder="هدف جديد" aria-label="هدف جديد" required autocomplete="off" />
          <select class="input" name="area" aria-label="المجال">${options(Object.entries(CATEGORIES).map(([k, c]) => [k, c.label]))}</select>
          ${addButton}
        </form>
        ${
          state.goals.length
            ? `<ul class="rows goals">${[...state.goals]
                .sort((a, b) => (a.progress === 100) - (b.progress === 100))
                .map(
                  (g) => `
              <li class="block ${g.progress === 100 ? "complete" : ""}">
                <div class="block-head"><div class="row-main"><p class="row-title">${user(g.title)}</p><p class="meta">${categoryTag(g.area)}</p></div>
                  <b class="pct">${g.progress === 100 ? `${icon("check")}تم` : `${g.progress}%`}</b>${iconButton("trash", "delete-goal", g.id, "حذف")}</div>
                ${steps("goals", g)}
              </li>`
                )
                .join("")}</ul>`
            : empty("أول هدف يطلع هنا")
        }
      </section>
      <div class="stack">
        <section class="card">
          ${cardHead("book", "المواد والمهارات")}
          <form class="composer" data-form="course">
            <input class="input grow" name="title" placeholder="مادة أو مهارة" aria-label="مادة أو مهارة" required autocomplete="off" />
            <input class="input short" name="source" value="الجامعة" aria-label="الجهة" />
            ${addButton}
          </form>
          ${
            state.courses.length
              ? `<ul class="rows">${state.courses
                  .map(
                    (c) => `
              <li class="block"><div class="block-head"><div class="row-main"><p class="row-title">${user(c.title)}</p><p class="meta">${user(c.source)}</p></div>
                <b class="pct">${c.progress}%</b>${iconButton("trash", "delete-course", c.id, "حذف")}</div>${steps("courses", c)}</li>`
                  )
                  .join("")}</ul>`
              : empty("أضف مادة وتابع وين وصلت")
          }
        </section>
        <section class="card">
          ${cardHead("bulb", "بنك الأفكار")}
          <form class="composer" data-form="idea"><input class="input grow" name="text" placeholder="فكرة" aria-label="فكرة" required autocomplete="off" />${addButton}</form>
          ${
            state.ideas.length
              ? `<ul class="rows">${state.ideas
                  .map((i) => `<li class="row"><p class="row-main">${user(i.text)}</p><button class="btn small" data-act="idea-to-task" data-id="${esc(i.id)}">خلها مهمة</button>${iconButton("trash", "delete-idea", i.id, "حذف")}</li>`)
                  .join("")}</ul>`
              : empty("أي فكرة تجيك، ارمها هنا")
          }
        </section>
      </div>
    </div>`;
}

// ---------------- Money and life ----------------
const bucketIcon = (b) => (b?.id === "needs" ? "needs" : b?.id === "wants" ? "wants" : b?.kind === "save" ? "save" : "tag");

function bucketCard(b, removable) {
  const save = b.kind === "save";
  const over = !save && b.left < 0;
  const used = b.planned ? Math.min(100, (b.used / b.planned) * 100) : b.used ? 100 : 0;
  return `
    <li class="bucket ${b.color}">
      <div class="block-head">
        <span class="chip">${icon(bucketIcon(b))}</span>
        <div class="row-main"><p class="row-title">${user(b.name)}</p>${b.hint ? `<p class="meta">${user(b.hint)}</p>` : ""}</div>
        ${iconButton("pencil", "edit-bucket", b.id, "تعديل البند")}
        ${removable ? iconButton("trash", "delete-bucket", b.id, "حذف البند") : ""}
      </div>
      <div class="figure-row"><b class="figure ${over ? "neg" : ""}">${money(save ? b.used : Math.abs(b.left))}</b><span class="meta">${save ? "ادخرت" : over ? "زيادة عن" : "باقي من"} ${save ? `من ${money(b.planned)}` : money(b.planned)}</span></div>
      <div class="meter ${over ? "over" : ""}"><i style="width:${used}%"></i></div>
      <label class="slider"><span class="meta">النسبة</span><input type="range" min="0" max="100" step="5" value="${b.pct}" data-input="bucket-pct" data-id="${esc(b.id)}" aria-label="نسبة ${esc(b.name)}" /><output>${b.pct}%</output></label>
    </li>`;
}

export function lifeView(state) {
  const today = toDateKey();
  const f = financeSummary(state, today);
  const preset = Object.keys(BUDGET_PRESETS).find((k) => state.budget.length === 3 && state.budget.every((b) => BUDGET_PRESETS[k].pcts[b.id] === b.pct));
  const month = monthName(today);
  return `
    <header class="page-head"><div><h1>وضوح <mark class="mint">مالي</mark> وعادات <mark class="peach">ثابتة</mark></h1><p class="lead">ميزانية ${month}، باقي ${countOf(f.daysLeft, DAYS)}</p></div></header>

    <section class="card money">
      <div class="money-main">
        <p class="meta">تقدر تصرف اليوم</p>
        <p class="money-figure"><b>${money(f.perDay)}</b> ر.س</p>
        <p class="lead">${f.income ? "هذا المتاح لك يومياً لين آخر الشهر" : "حدد دخلك الشهري ونحسبها لك"}</p>
        <form class="composer" data-form="tx">
          <input class="input grow" name="title" placeholder="وش صرفت؟" aria-label="وصف الحركة" required autocomplete="off" />
          <input class="input short" name="amount" type="number" inputmode="decimal" min="0.01" step="any" placeholder="المبلغ" aria-label="المبلغ" required />
          <select class="input" name="bucket" aria-label="البند">${options([...state.budget.map((b) => [b.id, b.name]), ["__income", "دخل إضافي"]])}</select>
          ${addButton}
        </form>
      </div>
      <dl class="money-facts">
        <div><dt>الدخل</dt><dd><button class="link-figure" data-act="edit-income">${money(f.income)}${icon("pencil", 14)}</button></dd></div>
        <div><dt>صرفت</dt><dd>${money(f.spent)}</dd></div>
        <div><dt>ادخرت</dt><dd class="pos">${money(f.saved)}</dd></div>
        <div><dt>باقي بيدك</dt><dd class="${f.free < 0 ? "neg" : ""}"><bdi dir="ltr">${money(f.free)}</bdi></dd></div>
      </dl>
    </section>

    <section class="card">
      ${cardHead("split", "تقسيم الدخل", `<button class="btn small" data-act="add-bucket">${icon("plus", 14)}بند</button>`)}
      <div class="split" aria-hidden="true">${f.buckets.filter((b) => b.pct).map((b) => `<i class="${b.color}" style="flex-grow:${b.pct}"></i>`).join("")}${f.pctSum < 100 ? `<i class="rest" style="flex-grow:${100 - f.pctSum}"></i>` : ""}</div>
      <div class="toolbar">
        <div class="segmented" role="group" aria-label="قوالب التقسيم">${Object.entries(BUDGET_PRESETS).map(([k, p]) => `<button dir="ltr" class="${preset === k ? "on" : ""}" data-act="preset" data-v="${k}">${p.label}</button>`).join("")}</div>
        ${f.pctSum === 100 ? `<span class="meta">المجموع 100%</span>` : `<button class="btn small warn" data-act="rebalance">المجموع ${f.pctSum}%، اضبطه على 100%</button>`}
      </div>
      <ul class="buckets">${f.buckets.map((b) => bucketCard(b, f.buckets.length > 1)).join("")}</ul>
    </section>

    <div class="columns">
      <section class="card">
        ${cardHead("wallet", `حركات ${month}`, `<span class="meta">${f.tx.length}</span>`)}
        ${
          f.tx.length
            ? `<ul class="rows">${[...f.tx]
                .reverse()
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((t) => {
                  const b = state.budget.find((x) => x.id === t.bucket);
                  const income = t.type === "income";
                  return `<li class="row ${income ? "mint" : b.color}"><span class="chip">${icon(income ? "income" : bucketIcon(b))}</span><div class="row-main"><p class="row-title">${user(t.title)}</p><p class="meta"><span>${income ? "دخل إضافي" : user(b.name)}</span><span>${shortDate(t.date)}</span></p></div><b class="amount ${income ? "pos" : ""}"><bdi dir="ltr">${income ? "+" : "-"}${t.amount.toLocaleString("en-US")}</bdi></b>${iconButton("trash", "delete-tx", t.id, "حذف")}</li>`;
                })
                .join("")}</ul>`
            : empty("ما فيه حركات هذا الشهر")
        }
      </section>
      ${habitsCard(state, today, { manage: true })}
    </div>`;
}

// ---------------- Sync ----------------
export function syncView(state, sync) {
  if (isDemo) {
    return `<header class="page-head"><div><h1>المزامنة</h1><p class="lead">المزامنة مقفلة في النسخة التجريبية</p></div></header>
      <section class="card">${empty("في مساحتك الخاصة تنحفظ بياناتك على جهازك، وتقدر تزامنها بين أجهزتك عبر حسابك في GitHub")}</section>`;
  }
  const on = syncReady();
  return `
    <header class="page-head"><div><h1>بياناتك <mark class="lilac">عندك</mark></h1><p class="lead">محفوظة على جهازك، والمزامنة اختيارية عبر حسابك في GitHub</p></div></header>
    <div class="columns">
      <section class="card">
        ${cardHead("cloud", "مزامنة GitHub Gist", `<span class="tag ${on ? "mint" : "peach"}">${on ? (sync.lastSync ? `آخر مزامنة ${esc(sync.lastSync)}` : "مربوطة") : "غير مربوطة"}</span>`)}
        <form class="fields" data-form="sync">
          <label>GitHub Token بصلاحية <bdi>gist</bdi> فقط<input class="input" dir="ltr" name="token" type="password" autocomplete="off" value="${esc(sync.token)}" placeholder="ghp_…" /></label>
          <label>Gist ID، يتعبى تلقائياً بعد أول رفع<input class="input" dir="ltr" name="gistId" autocomplete="off" value="${esc(sync.gistId)}" /></label>
          <label class="inline"><input type="checkbox" name="autoSync" ${sync.autoSync ? "checked" : ""} />زامن تلقائياً بعد كل تعديل</label>
          <div class="actions"><button class="btn primary">حفظ</button><button type="button" class="btn" data-act="push">${icon("upload")}رفع</button><button type="button" class="btn" data-act="pull">${icon("download")}سحب</button></div>
        </form>
        <p class="note">${icon("info")}<span>الـ Gist السري ما يظهر في البحث، لكنه غير مشفّر: أي شخص معه رابطه يقدر يقراه.</span></p>
      </section>
      <div class="stack">
        <section class="card">
          ${cardHead("phone", "ربط الجوال")}
          <p class="lead">انسخ الرابط وافتحه في جوالك. الرابط فيه مفتاح حسابك، فلا ترسله لأحد.</p>
          <div class="actions"><button class="btn" data-act="pair">${icon("link")}نسخ رابط الربط</button></div>
        </section>
        <section class="card">
          ${cardHead("save", "نسخة احتياطية")}
          <div class="actions"><button class="btn" data-act="export">${icon("download")}تصدير</button>
            <label class="btn">${icon("upload")}استيراد<input type="file" accept=".json,application/json" data-input="import" class="sr" /></label>
            <button class="btn danger" data-act="reset">${icon("trash")}مسح الكل</button></div>
        </section>
      </div>
    </div>`;
}
