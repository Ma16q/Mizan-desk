// Quick capture: one line in, and right under it what will be saved, with every guess changeable before it is.
import { CATEGORIES, ENERGIES, addDays, parseCapture, plain, todayKey } from "./logic.js";
import { icon } from "./icons.js";
import { store } from "./store.js";
import { areaOptions, dayName, duration, esc, money, options } from "./views/parts.js";

const EXAMPLES = ["قهوة 18", "مذاكرة الشبكات بكرة ساعة ونص", "مشي نص ساعة", "فكرة: تطبيق وصفات"];

const select = (name, label, html) => `<select name="${name}" aria-label="${label}">${html}</select>`;

function readout(item) {
  const today = todayKey();
  switch (item.type) {
    case "idea":
      return "<span>تنحفظ في بنك الأفكار</span>";
    case "reels":
      return `<span>${item.minutes} دقيقة تنضاف لريلز اليوم</span>`;
    case "income":
      return `<span>دخل <b>${money(item.amount)}</b> ر.س</span>`;
    case "expense":
      return `<span>مصروف <b>${item.amount.toLocaleString("en-US")}</b> ر.س من</span>${select("bucket", "البند", options(store.state.budget.map((b) => [b.id, b.name]), item.bucket))}`;
    default: {
      const days = [...new Set([today, addDays(today, 1), addDays(today, 2), item.date])].sort();
      return `<span><i class="dot ${CATEGORIES[item.category].side}"></i>مهمة</span>
        ${select("date", "اليوم", options(days.map((d) => [d, dayName(d, today)]), item.date))}
        ${select("category", "المجال", areaOptions(item.category))}
        ${select("energy", "الوزن", options(Object.entries(ENERGIES).map(([k, e]) => [k, e.label]), item.energy))}
        <span>${duration(item.estMin)}</span>`;
    }
  }
}

/**
 * The capture line as an element that can live in a page or in a dialog.
 * @param save gets the item and the parts the user corrected by hand, so those can be remembered
 * @param day the day a task goes to when the line does not say
 */
export function createCapture({ save, day = todayKey, onChange = () => {} }) {
  const el = document.createElement("form");
  el.className = "capture";
  el.innerHTML = `
    <div class="capture-line">${icon("plus")}<input name="text" placeholder="اكتب مهمة، مصروف، أو فكرة" aria-label="إضافة سريعة" autocomplete="off" enterkeyhint="done" /><button class="btn primary square" aria-label="إضافة" hidden>${icon("enter")}</button></div>
    <div class="capture-read" aria-live="polite" hidden></div>`;
  const input = el.elements.text;
  const button = el.querySelector("button");
  const out = el.querySelector(".capture-read");
  let fixed = {};

  function read() {
    const { budget, learned } = store.state;
    const item = parseCapture(input.value, { today: todayKey(), day: day(), budget, learned });
    return item && { ...item, ...Object.fromEntries(Object.entries(fixed).filter(([k]) => k in item)) };
  }

  function draw() {
    const item = read();
    button.hidden = out.hidden = !item;
    out.innerHTML = item ? readout(item) : "";
    onChange(input.value);
  }

  function set(text) {
    input.value = text;
    fixed = {};
    draw();
  }

  input.addEventListener("input", () => {
    if (!input.value.trim()) fixed = {};
    draw();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !input.value || el.closest("dialog")) return;
    set("");
  });
  out.addEventListener("change", (e) => {
    fixed[e.target.name] = e.target.value;
    draw();
    el.elements[e.target.name]?.focus();
  });
  el.addEventListener("submit", (e) => {
    e.preventDefault();
    const item = read();
    if (!item) return input.focus();
    const corrected = fixed;
    set("");
    save(item, corrected);
  });

  return { el, input, set };
}

/** The same line in a dialog, reachable from every page, with the app's commands under it. */
export function setupPalette({ save, commands, day }) {
  const dialog = document.getElementById("capture");
  const list = document.createElement("div");
  list.className = "commands";

  const capture = createCapture({
    day,
    save(item, corrected) {
      dialog.close();
      save(item, corrected);
    },
    onChange(text) {
      const shown = commands.map((c, i) => ({ ...c, i })).filter((c) => !text || plain(c.title).includes(plain(text)));
      list.innerHTML =
        (text ? "" : `<div class="chips">${EXAMPLES.map((x) => `<button type="button" class="chip" data-example="${esc(x)}">${esc(x)}</button>`).join("")}</div>`) +
        shown.map((c) => `<button type="button" class="command" data-command="${c.i}">${icon(c.icon)}${c.title}</button>`).join("");
    },
  });
  dialog.append(capture.el, list);

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) return dialog.close();
    const { example, command } = e.target.closest("[data-example], [data-command]")?.dataset || {};
    if (example) {
      capture.set(example);
      capture.input.focus();
    }
    if (command) {
      dialog.close();
      commands[command].run();
    }
  });
  dialog.addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || e.target.tagName === "SELECT") return;
    e.preventDefault();
    const stops = [capture.input, ...list.querySelectorAll("[data-command]")];
    stops[(stops.indexOf(document.activeElement) + step + stops.length) % stops.length].focus();
  });

  return (text = "") => {
    if (document.querySelector("dialog[open]")) return;
    capture.set(text);
    dialog.showModal();
  };
}
