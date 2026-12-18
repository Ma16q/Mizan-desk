// Focus mode: the dial alone on the screen, which stays awake while a session runs.
import { dialSvg } from "./dial.js";
import { icon } from "./icons.js";
import { clock } from "./timer.js";
import { duration, esc, segmented, user } from "./views/parts.js";
import { MODES, modeOf } from "./views/day.js";

const dialog = document.getElementById("focus");
let lock = null;

/** Phones dim after seconds. A dial nobody can see is no use on a desk. */
async function stayAwake(wanted) {
  if (!wanted) {
    lock?.release();
    lock = null;
  } else if (!lock && !document.hidden) {
    lock = await navigator.wakeLock?.request("screen").catch(() => null);
    lock?.addEventListener("release", () => (lock = null));
  }
}

const canAsk = () => globalThis.Notification?.permission === "default";

export function renderFocus(t, task) {
  stayAwake(dialog.open && t.running);
  if (!dialog.open) return;
  dialog.className = `focus-mode ${t.isBreak ? "life" : "work"}`;
  const had = document.activeElement?.dataset?.act;
  dialog.innerHTML = `
    <button class="icon-btn close" data-act="close-focus" aria-label="صغّر" title="صغّر">${icon("x")}</button>
    <h2>${t.isBreak ? "استراحة" : task ? user(task.title) : "جلسة تركيز"}</h2>
    <p class="meta">${t.isBreak ? "قوم تحرك شوي" : `${duration(t.minutes)}، ووزنها ينزل في كفّة الشغل`}</p>
    <div class="dial">${dialSvg()}<b class="digits" role="timer">${clock(t.seconds)}</b></div>
    ${t.fresh ? segmented("مدة الجلسة", "timer-mode", MODES, modeOf(t)) : ""}
    <div class="actions center">
      <button class="btn primary" data-act="timer-toggle">${icon(t.running ? "pause" : "play", 16)}${t.running ? "إيقاف" : t.fresh ? "ابدأ" : "كمّل"}</button>
      ${t.fresh ? "" : `<button class="btn" data-act="timer-finish">إنهاء الجلسة</button>`}
      ${task && !task.done && !t.isBreak && !t.fresh ? `<button class="btn" data-act="finish-task" data-id="${esc(task.id)}">${icon("check", 16)}خلصت المهمة</button>` : ""}
    </div>
    ${canAsk() ? `<button class="link" data-act="notify">${icon("bell", 14)}نبّهني لما تخلص</button>` : ""}`;
  dialog.querySelector(`[data-act="${had}"]`)?.focus();
}

export function openFocus() {
  if (dialog.open) return;
  document.querySelector("dialog[open]")?.close();
  dialog.showModal();
}

export const closeFocus = () => dialog.close();

export function setupFocus(onToggle) {
  dialog.addEventListener("close", onToggle);
  // The browser drops the lock when the tab is hidden, so take it again on the way back.
  document.addEventListener("visibilitychange", () => document.hidden || onToggle());
}

/** Only speaks up when nobody is looking at the page. */
export async function notify(body) {
  if (!document.hidden || globalThis.Notification?.permission !== "granted") return;
  const worker = await navigator.serviceWorker?.getRegistration();
  worker?.showNotification("ميزان", { body, tag: "focus", icon: "icons/icon-192.png", lang: "ar", dir: "rtl" });
}
