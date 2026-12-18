// Splitting the income: one bar, with a brass poise between each two neighbours.
// Moving a poise only trades between the two sides of it, so the parts always add up to 100.
import { moveDivider } from "./logic.js";
import { esc } from "./views/parts.js";

const SNAP = 5;
const edge = (budget, i) => budget.slice(0, i + 1).reduce((s, b) => s + b.pct, 0);

export function splitBar(budget) {
  const part = (b, i) => `<div class="split-part tone${(i % 5) + 1}" data-part="${i}" style="flex-grow:${b.pct}"><span>${b.pct}%</span></div>`;
  const poise = (i) => {
    const [a, b] = [budget[i], budget[i + 1]];
    return `<button type="button" class="poise" role="slider" data-poise="${i}" style="inset-inline-start:${edge(budget, i)}%" aria-label="الحد بين ${esc(a.name)} و${esc(b.name)}" aria-valuemin="0" aria-valuemax="${a.pct + b.pct}" aria-valuenow="${a.pct}" aria-valuetext="${esc(a.name)} ${a.pct}%، ${esc(b.name)} ${b.pct}%"></button>`;
  };
  return `<div class="split"><div class="split-parts">${budget.map(part).join("")}</div>${budget.slice(1).map((_, i) => poise(i)).join("")}<div class="ruler" aria-hidden="true"></div></div>`;
}

/**
 * Delegated once for the whole page.
 * @param read returns the current budget  @param preview called while dragging  @param commit called on release
 */
export function bindSplit(root, { read, preview, commit }) {
  let drag = null;

  function show(bar, budget) {
    bar.querySelectorAll("[data-part]").forEach((el, i) => {
      el.style.flexGrow = budget[i].pct;
      el.firstChild.textContent = `${budget[i].pct}%`;
    });
    bar.querySelectorAll("[data-poise]").forEach((el, i) => {
      el.style.insetInlineStart = `${edge(budget, i)}%`;
      el.setAttribute("aria-valuenow", budget[i].pct);
    });
    preview(budget);
  }

  root.addEventListener("pointerdown", (e) => {
    const el = e.target.closest("[data-poise]");
    if (!el || e.button) return;
    el.setPointerCapture(e.pointerId);
    drag = { el, bar: el.closest(".split"), i: Number(el.dataset.poise), from: read(), now: read() };
  });

  root.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const box = drag.bar.getBoundingClientRect();
    const rtl = getComputedStyle(drag.bar).direction === "rtl";
    const at = ((rtl ? box.right - e.clientX : e.clientX - box.left) / box.width) * 100;
    drag.now = moveDivider(drag.from, drag.i, Math.round(at / SNAP) * SNAP);
    show(drag.bar, drag.now);
  });

  const release = () => {
    if (!drag) return;
    const { from, now, i } = drag;
    drag = null;
    if (now[i].pct !== from[i].pct) commit(now);
  };
  root.addEventListener("pointerup", release);
  root.addEventListener("pointercancel", release);

  root.addEventListener("keydown", (e) => {
    const i = e.target.dataset?.poise;
    const rtl = document.dir === "rtl" ? -1 : 1;
    const step = { ArrowRight: rtl, ArrowLeft: -rtl, ArrowUp: 1, ArrowDown: -1, PageUp: SNAP, PageDown: -SNAP }[e.key];
    if (i === undefined || !step) return;
    e.preventDefault();
    const budget = read();
    commit(moveDivider(budget, Number(i), edge(budget, Number(i)) + step));
  });
}
