// Pieces every page is built from, and the only place where user text gets escaped.
import { CATEGORIES, addDays, parseDateKey } from "../logic.js";
import { icon } from "../icons.js";

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const user = (v) => `<bdi>${esc(v)}</bdi>`;

// ---------------- Dates and numbers ----------------
const fmt = (options, calendar = "gregory") => {
  const f = new Intl.DateTimeFormat(`ar-SA-u-ca-${calendar}-nu-latn`, options);
  return (key) => f.format(parseDateKey(key));
};
export const longDate = fmt({ weekday: "long", day: "numeric", month: "long" });
export const shortDate = fmt({ day: "numeric", month: "long" });
export const weekday = fmt({ weekday: "long" });
export const monthName = fmt({ month: "long" });
export const monthTitle = fmt({ month: "long", year: "numeric" });
export const dayOfMonth = fmt({ day: "numeric" });
const HIJRI = "islamic-umalqura";
export const hijri = fmt({ day: "numeric", month: "long" }, HIJRI);
const hijriYear = fmt({ day: "numeric", month: "long", year: "numeric" }, HIJRI);

export const sealText = (day) => ({ number: dayOfMonth(day), month: monthName(day), hijri: hijriYear(day).replace(/\s*هـ$/, "") });
export const dayName = (day, today) =>
  ({ [today]: "اليوم", [addDays(today, 1)]: "بكرة", [addDays(today, -1)]: "أمس" })[day] || `${weekday(day)} ${shortDate(day)}`;

export const money = (n) => Math.round(n).toLocaleString("en-US");

/** Arabic counts: one, a pair, 3 to 10 plural, 11 and up singular again. */
export const countOf = (n, [one, two, few, many = one]) => (n === 1 ? one : n === 2 ? two : `${n} ${n <= 10 ? few : many}`);
export const DAYS = ["يوم", "يومين", "أيام"];
export const TASKS = ["مهمة وحدة", "مهمتين", "مهام", "مهمة"];

export function duration(min) {
  if (min < 60) return `${min} د`;
  const h = Math.floor(min / 60);
  const rest = min % 60;
  const hours = countOf(h, ["ساعة", "ساعتين", "ساعات"]);
  return rest === 0 ? hours : rest === 30 ? `${hours} ونص` : `${hours} و${rest} د`;
}

// ---------------- Markup ----------------
// Not type="number": that one shows ٢٥ in an Arabic page and refuses ٢٥ in an English one.
export const numberField = ({ name, value = "", min = 0, max = 1e9, placeholder = "", label = "", className = "", required = false }) =>
  `<input class="input ${className}" name="${name}" inputmode="decimal" data-number data-min="${min}" data-max="${max}" value="${esc(value)}" placeholder="${placeholder}" ${label ? `aria-label="${label}"` : ""} autocomplete="off" ${required ? "required" : ""} />`;

export const options = (entries, selected) =>
  entries.map(([v, label]) => `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(label)}</option>`).join("");

/** Grouped by pan, so picking an area is also picking where the weight lands. */
export const areaOptions = (selected) =>
  [["work", "كفّة الشغل"], ["life", "كفّة الحياة"]]
    .map(([side, label]) => `<optgroup label="${label}">${options(Object.entries(CATEGORIES).filter(([, c]) => c.side === side).map(([k, c]) => [k, c.label]), selected)}</optgroup>`)
    .join("");

export const iconButton = (name, act, id, label) =>
  `<button class="icon-btn" data-act="${act}" data-id="${esc(id)}" aria-label="${label}" title="${label}">${icon(name)}</button>`;
export const addButton = `<button class="btn primary square" aria-label="إضافة">${icon("plus")}</button>`;
export const empty = (text) => `<p class="empty">${text}</p>`;
export const blockHead = (title, aside = "") => `<header class="block-head"><h2>${title}</h2>${aside}</header>`;

export const segmented = (label, act, choices, current) =>
  `<div class="segmented" role="group" aria-label="${label}">${choices
    .map(([v, text]) => `<button class="${v === current ? "on" : ""}" aria-pressed="${v === current}" data-act="${act}" data-v="${v}">${text}</button>`)
    .join("")}</div>`;

/** A graduated beam with a brass poise: the one control for anything that runs from 0 to 100. */
export const beam = ({ kind, id, value, side, label }) =>
  `<input type="range" class="beam ${side}" min="0" max="100" step="5" value="${value}" style="--v:${value}" data-input="progress" data-kind="${kind}" data-id="${esc(id)}" aria-label="${esc(label)}" />`;

/** The same ruler without the poise, for things that are measured rather than set. */
export const meter = ({ value, max, label, over = false, className = "" }) =>
  `<div class="meter ${over ? "over" : ""} ${className}" role="meter" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${Math.round(max)}" aria-valuenow="${Math.round(Math.max(0, value))}"><i style="width:${max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)).toFixed(1) : 0}%"></i></div>`;
