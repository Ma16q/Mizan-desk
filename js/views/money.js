import { BUDGET_PRESETS, financeSummary, frequentExpenses, todayKey } from "../logic.js";
import { icon } from "../icons.js";
import { splitBar } from "../split.js";
import { DAYS, addButton, blockHead, countOf, dayName, empty, esc, meter, money, monthName, numberField, options, user } from "./parts.js";

const RIYAL = '<small>ر.س</small>';

/** Every state the daily figure can be in, worst first. */
function reading(f) {
  const { allowance, left, spent, tomorrow } = f.daily;
  if (!f.income) return { label: "حد الصرف اليومي", figure: "حدد دخلك", unit: "", line: "ونحسب لك كم تقدر تصرف كل يوم" };
  if (allowance <= 0) return { label: "ميزانية الصرف خلصت", figure: money(-f.buckets.filter((b) => b.kind !== "save").reduce((s, b) => s + b.left, 0)), line: `زيادة عن خطة الشهر، وباقي عليه ${countOf(f.daysLeft, DAYS)}`, over: true };
  if (left < 0) return { label: "تجاوزت حد اليوم بـ", figure: money(-left), line: `بكرة تقدر تصرف ${money(tomorrow)} ر.س`, over: true };
  return { label: "باقي لك اليوم", figure: money(left), line: spent ? `صرفت ${money(spent)} من ${money(allowance)} ر.س` : `باقي ${countOf(f.daysLeft, DAYS)} على آخر ${monthName(todayKey())}` };
}

function bucketRow(b) {
  const save = b.kind === "save";
  const over = !save && b.left < 0;
  const status = save ? `ادخرت ${money(b.used)}` : over ? `زيادة ${money(-b.left)}` : `باقي ${money(b.left)}`;
  return `
    <li class="bucket" data-key="bucket-${esc(b.id)}">
      <button class="row-main" data-act="edit-bucket" data-id="${esc(b.id)}" title="تعديل البند">
        <span class="bucket-line"><span class="row-title">${user(b.name)}</span><b class="${over ? "neg" : ""}">${status}</b></span>
        ${meter({ value: b.used, max: b.planned, label: `المستخدم من ${b.name}`, over })}
        <span class="bucket-line meta"><span class="clip">${user(b.hint)}</span><span>من <span data-planned="${esc(b.id)}">${money(b.planned)}</span></span></span>
      </button>
    </li>`;
}

const RECENT = 5; // days shown before the rest of the month folds away

function ledger(f, state, ui, today) {
  if (!f.tx.length) return empty("أول مصروف تسجله يطلع هنا");
  const days = new Map();
  [...f.tx].reverse().forEach((t) => days.set(t.date, [...(days.get(t.date) || []), t]));
  const row = (t) => {
    const income = t.type === "income";
    const bucket = state.budget.find((b) => b.id === t.bucket);
    return `<li class="row plain" data-key="tx-${esc(t.id)}">
      <button class="row-main" data-act="edit-tx" data-id="${esc(t.id)}"><span class="row-title">${user(t.title)}</span><span class="meta">${income ? "دخل إضافي" : user(bucket.name)}</span></button>
      <b class="amount ${income ? "brass" : ""}"><bdi dir="ltr">${income ? "+" : ""}${t.amount.toLocaleString("en-US")}</bdi></b>
    </li>`;
  };
  const groups = [...days]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, list]) => {
      const spent = list.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
      return `<section class="ledger-day"><h3 class="meta"><span>${dayName(day, today)}</span>${spent && list.length > 1 ? `<span>${money(spent)}</span>` : ""}</h3><ul class="rows">${list.map(row).join("")}</ul></section>`;
    });
  const older = groups.slice(RECENT);
  return (
    groups.slice(0, RECENT).join("") +
    (older.length ? `<details class="finished" data-details="ledger" ${ui.ledgerOpen ? "open" : ""}><summary>باقي حركات الشهر</summary>${older.join("")}</details>` : "")
  );
}

export function moneyView(state, ui) {
  const today = todayKey();
  const f = financeSummary(state, today);
  const r = reading(f);
  const usual = frequentExpenses(state, today);
  const standard = state.budget.length === 3 && ["needs", "wants", "save"].every((id) => state.budget.some((b) => b.id === id));
  const preset = standard && Object.keys(BUDGET_PRESETS).find((k) => state.budget.every((b) => BUDGET_PRESETS[k].pcts[b.id] === b.pct));
  return `
    <header class="page-head money-head ${r.over ? "over" : ""}">
      <div>
        <h1><span>${r.label}</span><b>${r.figure}${r.unit ?? ` ${RIYAL}`}</b></h1>
        <p class="lead">${r.line}</p>
        ${f.income && f.daily.allowance > 0 ? meter({ value: f.daily.spent, max: f.daily.allowance, label: "المصروف من حد اليوم", over: f.daily.left < 0 }) : ""}
        ${f.income ? "" : `<button class="btn primary" data-act="edit-income">حدد الدخل</button>`}
      </div>
      ${
        f.income
          ? `<dl class="facts">
        <div><dt>صرفت في ${monthName(today)}</dt><dd>${money(f.spent)}</dd></div>
        <div><dt>ادخرت</dt><dd>${money(f.saved)}</dd></div>
        <div><dt>باقي بيدك</dt><dd class="${f.free < 0 ? "neg" : ""}"><bdi dir="ltr">${money(f.free)}</bdi></dd></div>
      </dl>`
          : ""
      }
    </header>
    <div class="columns areas">
      <div class="sheet area-a">
        <section class="block">
          <form class="composer" data-form="tx">
            ${numberField({ name: "amount", min: 0.01, placeholder: "المبلغ", label: "المبلغ بالريال", className: "short", required: true })}
            <input class="input grow" name="title" placeholder="وش صرفت؟" aria-label="وش صرفت؟" data-input="tx-title" autocomplete="off" />
            <select class="input" name="bucket" data-input="tx-bucket" aria-label="البند">${options([...state.budget.map((b) => [b.id, b.name]), ["__income", "دخل إضافي"]])}</select>
            ${addButton}
          </form>
          ${usual.length ? `<div class="chips" role="group" aria-label="مصاريف متكررة">${usual.map((e, i) => `<button class="chip" data-act="repeat-tx" data-v="${i}">${user(e.title)} <b>${e.amount.toLocaleString("en-US")}</b></button>`).join("")}</div>` : ""}
        </section>
      </div>
      <div class="sheet area-side">
        <section class="block">
          ${blockHead("تقسيم الدخل", `<button class="income" data-act="edit-income" title="تعديل الدخل"><b>${money(f.income)}</b>${RIYAL}${icon("pencil", 14)}</button>`)}
          ${splitBar(state.budget)}
          ${
            standard
              ? `<div class="chips presets" role="group" aria-label="قوالب التقسيم">${Object.entries(BUDGET_PRESETS)
                  .map(([k, p]) => `<button class="chip ${preset === k ? "on" : ""}" aria-pressed="${preset === k}" data-act="preset" data-v="${k}"><bdi dir="ltr">${p.label}</bdi></button>`)
                  .join("")}</div>`
              : ""
          }
          <ul class="buckets">${f.buckets.map(bucketRow).join("")}</ul>
          <button class="link" data-act="add-bucket">${icon("plus", 14)}بند جديد</button>
        </section>
      </div>
      <div class="sheet area-b">
        <section class="block">
          ${blockHead(`حركات ${monthName(today)}`)}
          ${ledger(f, state, ui, today)}
        </section>
      </div>
    </div>`;
}
