// Quick capture: one line in, a live preview of what will be saved, plus matching commands.
import { CATEGORIES, addDays, parseCapture, toDateKey } from "./logic.js";
import { icon } from "./icons.js";
import { store } from "./store.js";
import { esc, money } from "./views.js";

const dialog = document.getElementById("capture");
const input = dialog.querySelector("input");
const listEl = dialog.querySelector("[role=listbox]");
let commands = [];
let save = () => {};
let rows = [];
let active = 0;

const EXAMPLES = ["قهوة 18 ريال", "مذاكرة الشبكات بكرة 50 دقيقة", "فكرة: تطبيق وصفات", "ريلز 15"];

function describe(item) {
  const { state } = store;
  switch (item.type) {
    case "idea":
      return { icon: "bulb", title: item.title, meta: "لبنك الأفكار" };
    case "reels":
      return { icon: "phone", title: `${item.minutes} دقيقة ريلز`, meta: "تنضاف لليوم" };
    case "income":
      return { icon: "income", title: item.title, meta: `دخل ${money(item.amount)} ر.س` };
    case "expense":
      return { icon: "wallet", title: item.title, meta: `مصروف ${money(item.amount)} ر.س من ${state.budget.find((b) => b.id === item.bucket).name}` };
    default:
      return {
        icon: "list",
        title: item.title,
        meta: `مهمة ${item.date === addDays(toDateKey(), 1) ? "بكرة" : "اليوم"}، ${CATEGORIES[item.category].label}، ${item.estMin} دقيقة`,
      };
  }
}

function build() {
  const text = input.value.trim();
  const item = parseCapture(text, { today: toDateKey(), budget: store.state.budget });
  const matches = commands.filter((c) => !text || c.title.includes(text));
  rows = [
    ...(item ? [{ ...describe(item), hint: "إضافة", run: () => save(item) }] : []),
    ...matches.map((c) => ({ ...c, meta: "" })),
  ];
  active = 0;
  draw();
}

function draw() {
  const examples = input.value.trim()
    ? ""
    : `<div class="examples"><span class="meta">جرّب</span>${EXAMPLES.map((x) => `<button type="button" class="btn small" data-example="${esc(x)}">${esc(x)}</button>`).join("")}</div>`;
  listEl.innerHTML =
    examples +
    rows
      .map(
        (r, i) => `
      <div id="cap-${i}" role="option" aria-selected="${i === active}" class="option" data-i="${i}">
        ${icon(r.icon)}<span class="row-main"><bdi>${esc(r.title)}</bdi>${r.meta ? `<small>${esc(r.meta)}</small>` : ""}</span>${r.hint ? `<kbd>${r.hint} ↵</kbd>` : ""}
      </div>`
      )
      .join("");
  input.setAttribute("aria-activedescendant", rows.length ? `cap-${active}` : "");
  listEl.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
}

function run(i) {
  const row = rows[i];
  if (!row) return;
  dialog.close();
  row.run();
}

input.addEventListener("input", build);
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) {
    e.preventDefault();
    run(active);
  }
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && rows.length) {
    e.preventDefault();
    active = (active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
    draw();
  }
});

dialog.addEventListener("click", (e) => {
  if (e.target === dialog) return dialog.close();
  const example = e.target.closest("[data-example]");
  if (example) {
    input.value = example.dataset.example;
    input.focus();
    return build();
  }
  const option = e.target.closest("[data-i]");
  if (option) run(Number(option.dataset.i));
});

export function setupCapture(options) {
  commands = options.commands;
  save = options.save;
}

export function openCapture() {
  if (document.querySelector("dialog[open]")) return;
  input.value = "";
  build();
  dialog.showModal();
}
