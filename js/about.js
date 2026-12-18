// The showcase page runs the app's own scale and parser, not recordings of them.
import { CATEGORIES, ENERGIES, addDays, defaultBudget, parseCapture, toDateKey, weigh } from "./logic.js";
import { createScale } from "./scale.js";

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
document.getElementById("heroScale").append(scale.el);

function weighHero() {
  const items = THINGS.filter((t) => t.on);
  scale.set(items);
  document.getElementById("heroVerdict").textContent = VERDICTS[weigh(items).verdict];
}

for (const thing of THINGS) {
  const b = document.createElement("button");
  b.className = `btn ${thing.side === "work" ? "sky" : "mint"}`;
  b.textContent = thing.label;
  b.setAttribute("aria-pressed", thing.on);
  b.onclick = () => {
    thing.on = !thing.on;
    b.setAttribute("aria-pressed", thing.on);
    weighHero();
  };
  document.querySelector(`#heroWeights [data-side=${thing.side}]`).append(b);
}
weighHero();

// ---------------- Try the parser ----------------
const input = document.getElementById("tryInput");
const budget = defaultBudget();

function explain(text) {
  const today = toDateKey();
  const r = parseCapture(text, { today, budget });
  if (!r) return [["النتيجة", "اكتب أي شي"]];
  switch (r.type) {
    case "idea":
      return [["النوع", "فكرة"], ["العنوان", r.title]];
    case "reels":
      return [["النوع", "ريلز"], ["المدة", `${r.minutes} دقيقة`]];
    case "income":
      return [["النوع", "دخل"], ["العنوان", r.title], ["المبلغ", `${r.amount} ر.س`]];
    case "expense":
      return [["النوع", "مصروف"], ["العنوان", r.title], ["المبلغ", `${r.amount} ر.س`], ["البند", budget.find((b) => b.id === r.bucket).name]];
    default:
      return [
        ["النوع", "مهمة"], ["العنوان", r.title], ["متى", r.date === addDays(today, 1) ? "بكرة" : "اليوم"],
        ["المدة", `${r.estMin} دقيقة`], ["المجال", CATEGORIES[r.category].label], ["الطاقة", ENERGIES[r.energy].label],
      ];
  }
}

function showResult() {
  document.getElementById("tryResult").replaceChildren(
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
for (const example of ["مذاكرة الشبكات بكرة 50 دقيقة", "راتب ٤٠٠٠ ريال", "فكرة: تطبيق وصفات"]) {
  const b = document.createElement("button");
  b.className = "btn small";
  b.textContent = example;
  b.onclick = () => {
    input.value = example;
    showResult();
  };
  document.getElementById("tryExamples").append(b);
}
showResult();
