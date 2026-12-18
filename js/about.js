// The showcase page runs the app's own parts: the same scale, parser, seal and split, not recordings of them.
import { CATEGORIES, ENERGIES, defaultBudget, demoState, monthOf, monthRecord, addMonths, parseCapture, sealGrade, todayKey, weigh } from "./logic.js";
import { leanLogo, leanTabIcon } from "./glyph.js";
import { icon } from "./icons.js";
import { turnMedals } from "./motion.js";
import { createScale } from "./scale.js";
import { GRADE_NAMES, sealSvg } from "./seal.js";
import { bindSplit, splitBar } from "./split.js";
import { dayName, dayOfMonth, duration, money, sealText } from "./views/parts.js";

const $ = (id) => document.getElementById(id);
const today = todayKey();
turnMedals();

// ---------------- The scale ----------------
const THINGS = [
  { key: "project", side: "work", weight: 3, label: "مشروع", on: true },
  { key: "study", side: "work", weight: 2, label: "مذاكرة", on: true },
  { key: "focus", side: "work", weight: 1, label: "جلسة تركيز", on: true },
  { key: "family", side: "life", weight: 3, label: "جلسة مع الأهل", on: false },
  { key: "sleep", side: "life", weight: 2, label: "نوم بدري", on: true },
  { key: "walk", side: "life", weight: 1, label: "مشي", on: false },
];
const VERDICTS = {
  empty: "الميزان فاضي، حط أي شي",
  balanced: "متوازن",
  work: "كفّة الشغل أثقل، حط شي في الحياة",
  life: "كفّة الحياة أثقل، فيه وقت للشغل",
};

const scale = createScale({ label: "ميزان تفاعلي" });
$("heroScale").append(scale.el);

function weighHero() {
  const items = THINGS.filter((t) => t.on);
  const { verdict, tilt } = weigh(items);
  scale.set(items, { open: THINGS.filter((t) => !t.on) });
  leanLogo(tilt);
  leanTabIcon(tilt);
  $("heroVerdict").textContent = VERDICTS[verdict];
}

for (const thing of THINGS) {
  const b = document.createElement("button");
  b.setAttribute("role", "checkbox");
  b.innerHTML = `<span class="weight ${thing.side} w${thing.weight}"><i>${icon("check", 14)}</i></span>${thing.label}`;
  b.setAttribute("aria-checked", thing.on);
  b.onclick = () => {
    thing.on = !thing.on;
    b.setAttribute("aria-checked", thing.on);
    weighHero();
  };
  document.querySelector(`#heroWeights [data-side=${thing.side}]`).append(b);
}
weighHero();

// ---------------- The parser ----------------
const input = $("tryInput");
const budget = defaultBudget();

function explain(text) {
  const r = parseCapture(text, { today, budget });
  if (!r) return [["النتيجة", "اكتب أي شي"]];
  switch (r.type) {
    case "idea":
      return [["النوع", "فكرة"], ["العنوان", r.title]];
    case "reels":
      return [["النوع", "ريلز"], ["المدة", duration(r.minutes)]];
    case "income":
      return [["النوع", "دخل"], ["العنوان", r.title], ["المبلغ", `${money(r.amount)} ر.س`]];
    case "expense":
      return [["النوع", "مصروف"], ["العنوان", r.title], ["المبلغ", `${r.amount} ر.س`], ["البند", budget.find((b) => b.id === r.bucket).name]];
    default:
      return [
        ["النوع", "مهمة"], ["العنوان", r.title], ["متى", dayName(r.date, today)], ["المدة", duration(r.estMin)],
        ["المجال", CATEGORIES[r.category].label], ["الوزن", ENERGIES[r.energy].label], ["تنزل في", CATEGORIES[r.category].side === "work" ? "كفّة الشغل" : "كفّة الحياة"],
      ];
  }
}

function showResult() {
  $("tryResult").replaceChildren(
    ...explain(input.value).map(([k, v]) => {
      const div = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = k;
      dd.textContent = v;
      div.append(dt, dd);
      return div;
    })
  );
}

input.addEventListener("input", showResult);
for (const example of ["تسليم الواجب الخميس ساعتين", "مشي نص ساعة مع الوالد", "راتب ٤٬٠٠٠", "فكرة: تطبيق وصفات"]) {
  const b = document.createElement("button");
  b.className = "chip";
  b.textContent = example;
  b.onclick = () => {
    input.value = example;
    showResult();
  };
  $("tryExamples").append(b);
}
showResult();

// ---------------- The seal ----------------
const LAB = [
  { key: "work", label: "الشغل", max: 16, value: 7, side: "work", read: String },
  { key: "life", label: "الحياة", max: 16, value: 6, side: "life", read: String },
  { key: "focus", label: "التركيز", max: 300, step: 25, value: 100, side: "", read: (v) => (v ? duration(v) : "0") },
];
const WHY = { gold: "ممتلئ ومتوازن", silver: "ممتلئ أو متوازن، مو الاثنين", copper: "يوم خفيف" };

function strike() {
  const [work, life, focus] = LAB.map((l) => l.value);
  const b = weigh([{ side: "work", weight: work }, { side: "life", weight: life }]);
  const grade = sealGrade(b);
  $("labSeal").innerHTML = grade ? sealSvg({ ...b, focus, grade }, sealText(today)) : '<span class="slot big"></span>';
  $("labGrade").textContent = grade ? `ختم ${GRADE_NAMES[grade]}، ${WHY[grade]}` : "بدون أوزان ما فيه ختم";
}

for (const part of LAB) {
  const label = document.createElement("label");
  label.innerHTML = `<span>${part.label}</span><output>${part.read(part.value)}</output><input type="range" class="beam ${part.side}" min="0" max="${part.max}" step="${part.step || 1}" value="${part.value}" style="--v:${(part.value / part.max) * 100}" aria-label="${part.label}" />`;
  label.querySelector("input").addEventListener("input", (e) => {
    part.value = Number(e.target.value);
    e.target.style.setProperty("--v", (part.value / part.max) * 100);
    label.querySelector("output").textContent = part.read(part.value);
    strike();
  });
  $("sealLab").append(label);
}
strike();

const lastMonth = monthRecord(demoState(today), addMonths(monthOf(today), -1)).slice(0, 30);
$("monthStrip").innerHTML = lastMonth.map((d) => sealSvg(d, { number: dayOfMonth(d.day) }, { small: true })).join("");

// ---------------- The split ----------------
const INCOME = 6000;
let split = defaultBudget();

function drawMoney() {
  const row = (b) => `<li class="bucket"><span class="bucket-line"><span>${b.name}</span><b data-planned="${b.id}">${money((INCOME * b.pct) / 100)}</b></span></li>`;
  $("moneyLab").innerHTML = `<header class="block-head"><h3>دخل ${money(INCOME)} ر.س</h3></header>${splitBar(split)}<ul class="buckets">${split.map(row).join("")}</ul>`;
}

bindSplit($("moneyLab"), {
  read: () => split,
  preview: (now) => now.forEach((b) => ($("moneyLab").querySelector(`[data-planned="${b.id}"]`).textContent = money((INCOME * b.pct) / 100))),
  commit(now) {
    const held = document.activeElement?.dataset.poise;
    split = now;
    drawMoney();
    if (held) $("moneyLab").querySelector(`[data-poise="${held}"]`).focus();
  },
});
drawMoney();
