import { CATEGORIES, todayKey } from "../logic.js";
import { icon } from "../icons.js";
import { addButton, areaOptions, beam, blockHead, countOf, dayName, empty, esc, user } from "./parts.js";

const GOALS = ["هدف واحد", "هدفين", "أهداف", "هدف"];
const STEPS = ["خطوة", "خطوتين", "خطوات"];

function goalItem(g, state, today) {
  const steps = state.tasks.filter((t) => t.goal === g.id);
  const done = steps.filter((t) => t.done).length;
  const [next] = steps.filter((t) => !t.done).sort((a, b) => a.date.localeCompare(b.date));
  const { side, label } = CATEGORIES[g.area];
  return `
    <li class="goal" data-key="goal-${esc(g.id)}">
      <div class="goal-line">
        <button class="row-main" data-act="edit-goal" data-id="${esc(g.id)}"><span class="row-title">${user(g.title)}</span>
          <span class="meta"><span>${label}</span>${done ? `<span>${countOf(done, STEPS)} خلصت</span>` : ""}</span></button>
        <output class="pct">${g.progress}%</output>
      </div>
      ${beam({ kind: "goals", id: g.id, value: g.progress, side, label: `تقدم ${g.title}` })}
      ${
        next
          ? `<p class="meta"><span>الجاية: ${user(next.title)}</span><span>${dayName(next.date, today)}</span></p>`
          : g.progress < 100
            ? `<button class="link" data-act="goal-step" data-id="${esc(g.id)}">${icon("plus", 14)}خطوة لليوم</button>`
            : ""
      }
    </li>`;
}

const courseItem = (c) => `
  <li class="goal" data-key="course-${esc(c.id)}">
    <div class="goal-line">
      <button class="row-main" data-act="edit-course" data-id="${esc(c.id)}"><span class="row-title">${user(c.title)}</span><span class="meta">${user(c.source)}</span></button>
      <output class="pct">${c.progress}%</output>
    </div>
    ${beam({ kind: "courses", id: c.id, value: c.progress, side: "work", label: `تقدم ${c.title}` })}
    ${c.progress < 100 ? `<button class="link" data-act="study" data-id="${esc(c.id)}">${icon("play", 14)}ذاكرها الحين</button>` : ""}
  </li>`;

function goalsBlock(state, ui, today) {
  const going = state.goals.filter((g) => g.progress < 100);
  const reached = state.goals.filter((g) => g.progress === 100);
  return `
    <section class="block">
      ${blockHead("الأهداف")}
      <form class="composer" data-form="goal">
        <input class="input grow" name="title" placeholder="هدف جديد" aria-label="هدف جديد" required autocomplete="off" />
        <select class="input" name="area" aria-label="المجال">${areaOptions("projects")}</select>
        ${addButton}
      </form>
      ${going.length ? `<ul class="goals">${going.map((g) => goalItem(g, state, today)).join("")}</ul>` : empty(reached.length ? "كل أهدافك خلصت، حط اللي بعده" : "هدف واحد واضح يكفي كبداية")}
      ${reached.length ? `<details class="finished" data-details="goals" ${ui.goalsOpen ? "open" : ""}><summary>خلصت ${countOf(reached.length, GOALS)}</summary><ul class="goals">${reached.map((g) => goalItem(g, state, today)).join("")}</ul></details>` : ""}
    </section>`;
}

export function plansView(state, ui) {
  const today = todayKey();
  const going = state.goals.filter((g) => g.progress < 100);
  const [closest] = [...going].sort((a, b) => b.progress - a.progress);
  return `
    <header class="page-head">
      <h1>${going.length ? `<mark>${countOf(going.length, GOALS)}</mark> ${going.length === 1 ? "ماشي" : "ماشية"}` : "وين تبي <mark>توصل</mark>؟"}</h1>
      <p class="lead">${closest ? `أقربها للنهاية: ${user(closest.title)}` : "اكتب هدفك، وخذ منه خطوة وحدة كل يوم"}</p>
    </header>
    <div class="columns">
      <div class="sheet">${goalsBlock(state, ui, today)}</div>
      <div class="sheet">
        <section class="block">
          ${blockHead("المواد والمهارات")}
          <form class="composer" data-form="course">
            <input class="input grow" name="title" placeholder="مادة أو مهارة" aria-label="مادة أو مهارة" required autocomplete="off" />
            <input class="input short" name="source" value="الجامعة" aria-label="الجهة" />
            ${addButton}
          </form>
          ${state.courses.length ? `<ul class="goals">${state.courses.map(courseItem).join("")}</ul>` : empty("أضف مادة وتابع وين وصلت")}
        </section>
        <section class="block">
          ${blockHead("بنك الأفكار")}
          <form class="composer" data-form="idea"><input class="input grow" name="text" placeholder="فكرة" aria-label="فكرة" required autocomplete="off" />${addButton}</form>
          ${
            state.ideas.length
              ? `<ul class="rows">${state.ideas
                  .map(
                    (i) => `<li class="row plain" data-key="idea-${esc(i.id)}"><button class="row-main" data-act="edit-idea" data-id="${esc(i.id)}"><span class="row-title">${user(i.text)}</span></button>
                      <button class="link" data-act="idea-to-task" data-id="${esc(i.id)}">خلها مهمة</button></li>`
                  )
                  .join("")}</ul>`
              : empty("أي فكرة تجيك، ارمها هنا")
          }
        </section>
      </div>
    </div>`;
}
