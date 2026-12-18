// Closing a day: what landed, what moves to tomorrow, one line to remember it by, then the seal comes down.
import { addDays, dayRecord } from "./logic.js";
import { calm } from "./motion.js";
import { icon } from "./icons.js";
import { GRADE_NAMES, sealSvg } from "./seal.js";
import { stamp } from "./sound.js";
import { store } from "./store.js";
import { TASKS, countOf, esc, longDate, sealText, user } from "./views/parts.js";

const dialog = document.getElementById("closing");

const WHY = {
  gold: () => "يوم ممتلئ ومتوازن",
  silver: (d) => (d.verdict === "balanced" ? "متوازن، ويحتاج وزن أكثر عشان يصير ذهبي" : `يوم ممتلئ، ويميل ${d.verdict === "work" ? "للشغل" : "للحياة"}`),
  copper: () => "يوم خفيف، وكل يوم ينحسب",
};

const openTasks = (day) => store.state.tasks.filter((t) => t.date === day && !t.done);

function form(day, d) {
  const left = openTasks(day);
  const editing = Boolean(d.seal);
  dialog.innerHTML = `
    <form class="fields">
      <div class="medal">${sealSvg(d, sealText(day), { blank: true })}</div>
      <h2 id="closingTitle">${editing ? "عدّل ختم" : "اختم"} ${longDate(day)}</h2>
      <p class="lead">الشغل ${d.work} والحياة ${d.life}، يعني ختم ${GRADE_NAMES[d.grade]}</p>
      <label><span>سطر تتذكر فيه اليوم، اختياري</span><input class="input" name="note" maxlength="80" autocomplete="off" value="${esc(d.seal?.note || "")}" /></label>
      ${left.length ? `<label class="inline"><input type="checkbox" name="move" checked />انقل الباقي لليوم اللي بعده، ${countOf(left.length, TASKS)}</label>` : ""}
      <div class="actions center">
        <button class="btn primary">${editing ? "اختم من جديد" : "اختم"}</button>
        ${editing ? `<button type="button" class="btn quiet danger" data-close="unseal">فك الختم</button>` : `<button type="button" class="btn" data-close="cancel">بعدين</button>`}
      </div>
    </form>`;
  dialog.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    store.update((s) => {
      s.seals[day] = { at: new Date().toISOString(), note: data.get("note").trim() };
      if (data.has("move")) openTasks(day).forEach((t) => (t.date = addDays(day, 1)));
    });
    done(day, { fresh: true });
  });
}

function done(day, { fresh = false } = {}) {
  const d = dayRecord(store.state, day);
  dialog.innerHTML = `
    <div class="fields">
      <div class="medal ${fresh ? "struck" : ""}">${fresh ? sealSvg(d, sealText(day), { blank: true }) : ""}${sealSvg(d, sealText(day), { label: `ختم ${GRADE_NAMES[d.grade]}` })}</div>
      <h2 id="closingTitle" tabindex="-1" autofocus>ختم ${GRADE_NAMES[d.grade]}</h2>
      <p class="lead">${d.seal.note ? `«${user(d.seal.note)}»` : WHY[d.grade](d)}</p>
      <div class="actions center">
        <button class="btn primary" data-close="cancel">تمام</button>
        <button class="btn" data-close="share">${icon("share", 16)}صورة</button>
        ${fresh ? "" : `<button class="btn quiet" data-close="edit">تعديل</button>`}
      </div>
    </div>`;
  if (!fresh) return;
  // The sound belongs to the moment the metal touches, not to the click.
  setTimeout(() => {
    navigator.vibrate?.(24);
    if (store.state.sound) stamp();
  }, calm() ? 0 : 230);
}

let share = () => {};
let current = "";

export function setupClosing(options) {
  share = options.share;
  dialog.addEventListener("click", (e) => {
    const what = e.target === dialog ? "cancel" : e.target.closest("[data-close]")?.dataset.close;
    if (!what) return;
    if (what === "edit") return form(current, dayRecord(store.state, current));
    dialog.close();
    if (what === "share") share(current);
    if (what === "unseal") store.update((s) => delete s.seals[current]);
  });
}

export function openClosing(day) {
  const d = dayRecord(store.state, day);
  if (!d.grade) return;
  current = day;
  if (d.seal) done(day);
  else form(day, d);
  dialog.showModal();
}
