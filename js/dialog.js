// One native <dialog> for every form and confirmation in the app.
import { ENERGIES, toAmount } from "./logic.js";
import { esc, numberField, options } from "./views/parts.js";

const dialog = document.getElementById("dialog");
let resolve = () => {};

const group = (f, choices) => `<fieldset><legend>${esc(f.label)}</legend><div class="choices">${choices}</div></fieldset>`;

const FIELDS = {
  select: (f) => `<label><span>${esc(f.label)}</span><select class="input" name="${f.name}">${f.html ?? options(f.options, f.value)}</select></label>`,
  /** Weights are chosen by size, the same discs the list and the pans show. */
  weight: (f) =>
    group(f, Object.entries(ENERGIES).map(([k, e]) => `<label class="choice"><input type="radio" name="${f.name}" value="${k}" ${k === f.value ? "checked" : ""} /><span class="weight ${f.side} w${e.weight}"><i></i></span>${e.label}</label>`).join("")),
  checks: (f) => group(f, f.options.map((o) => `<label class="choice"><input type="checkbox" name="${f.name}" value="${esc(o)}" />${esc(o)}</label>`).join("")),
  number: ({ label, ...f }) => `<label><span>${esc(label)}</span>${numberField(f)}</label>`,
  text: (f) => `<label><span>${esc(f.label)}</span><input class="input" name="${f.name}" value="${esc(f.value ?? "")}" autocomplete="off" ${f.required ? "required" : ""} /></label>`,
};

/**
 * Resolves with { action, ...values }, or null when dismissed. `action` is "ok" unless one of `also` was pressed.
 * @param type keyboard-first dialogs start in the first field, pass false for ones that are mostly read
 * @param html trusted markup, for anything longer than `text`
 */
export function ask({ title, text = "", html = "", fields = [], submit = "حفظ", danger = false, cancel = "إلغاء", also = [], extra = "", type = true }) {
  const shown = fields.filter(Boolean);
  dialog.innerHTML = `
    <form method="dialog" class="fields">
      <h2 id="dialogTitle" tabindex="-1" ${type ? "" : "autofocus"}>${esc(title)}</h2>
      ${text ? `<p class="lead">${esc(text)}</p>` : ""}${html}
      ${shown.map((f) => FIELDS[f.type || "text"](f)).join("")}
      <div class="actions"><button class="btn primary ${danger ? "danger" : ""}" value="ok">${esc(submit)}</button>
        ${cancel ? `<button class="btn" value="cancel" formnovalidate>${esc(cancel)}</button>` : ""}${extra}
        ${also.map((a) => `<button class="btn quiet ${a.danger ? "danger" : ""}" value="${a.value}" formnovalidate>${esc(a.label)}</button>`).join("")}</div>
    </form>`;
  dialog.returnValue = "";
  dialog.showModal();
  if (type) dialog.querySelector("input:not([type=checkbox], [type=radio]), select")?.select?.();
  const named = (type) => shown.filter((f) => f.type === type).map((f) => f.name);
  return new Promise((r) => {
    resolve = () => {
      const action = dialog.returnValue;
      if (!action || action === "cancel") return r(null);
      const data = new FormData(dialog.querySelector("form"));
      r({
        ...Object.fromEntries(data),
        ...Object.fromEntries(named("checks").map((n) => [n, data.getAll(n)])),
        ...Object.fromEntries(named("number").map((n) => [n, toAmount(data.get(n))])),
        action,
      });
    };
  });
}

dialog.addEventListener("close", () => resolve());
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close("cancel");
});
