// One native <dialog> for every form and confirmation in the app.
import { esc } from "./views.js";

const dialog = document.getElementById("dialog");
let resolve = () => {};

const field = (f) => {
  const label = `<span>${esc(f.label)}</span>`;
  const value = esc(f.value ?? "");
  if (f.type === "select") {
    return `<label>${label}<select class="input" name="${f.name}">${f.options.map(([v, l]) => `<option value="${esc(v)}" ${v === f.value ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  }
  const extra = [f.required && "required", f.min !== undefined && `min="${f.min}"`, f.max !== undefined && `max="${f.max}"`, f.step && `step="${f.step}"`, f.placeholder && `placeholder="${esc(f.placeholder)}"`];
  return `<label>${label}<input class="input" name="${f.name}" type="${f.type || "text"}" value="${value}" autocomplete="off" ${extra.filter(Boolean).join(" ")} /></label>`;
};

/** Resolves with the submitted values, or null when dismissed. */
export function ask({ title, text = "", fields = [], submit = "حفظ", danger = false, cancel = "إلغاء", extra = "" }) {
  dialog.innerHTML = `
    <form method="dialog" class="fields">
      <h2 id="dialogTitle">${esc(title)}</h2>
      ${text ? `<p class="lead">${esc(text)}</p>` : ""}
      ${fields.map(field).join("")}
      <div class="actions"><button class="btn primary ${danger ? "danger" : ""}" value="ok">${esc(submit)}</button>
      ${cancel ? `<button class="btn" value="cancel" formnovalidate>${esc(cancel)}</button>` : ""}${extra}</div>
    </form>`;
  dialog.returnValue = "";
  dialog.showModal();
  dialog.querySelector("input, select")?.select?.();
  return new Promise((r) => (resolve = r));
}

dialog.addEventListener("close", () => {
  const ok = dialog.returnValue === "ok";
  resolve(ok ? Object.fromEntries(new FormData(dialog.querySelector("form"))) : null);
});

dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close("cancel");
});
