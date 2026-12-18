// What the day page says first. A clear verdict, then one line that fits the hour.
// The lines turn over daily, so opening the app every morning does not feel like a loop.
import { dayNumber } from "./logic.js";

const LINES = {
  work: {
    morning: ["بداية قوية، وخل لنفسك نصيب", "شديت حيلك من بدري، لا تنسى نفسك"],
    day: ["خذ بريك قبل الجاية", "الشغل ماشي، والباقي شي لك أنت"],
    evening: ["يكفي شغل اليوم، باقي الليل لك", "اللي باقي يصبر لبكرة"],
    night: ["الوقت تأخر، والشغل ينتظر الصبح"],
  },
  life: {
    morning: ["بداية رايقة، والشغل له وقته", "صباح لك قبل أي أحد"],
    day: ["أخذت راحتك، وفيه وقت لخطوة في الشغل", "مزاجك رايق، خذ شي ثقيل وخلصه"],
    evening: ["يوم لك، وهذا من حقك", "يوم رايق، والشغل يلحق"],
    night: ["سهرة لك، وبكرة يوم جديد"],
  },
  balanced: {
    morning: ["بداية موزونة، كمّل كذا"],
    day: ["نص لشغلك ونص لك", "الكفّتين قريبة من بعض، كمّل كذا"],
    evening: ["يوم يستاهل ختمه", "شغلك ماشي وأنت مرتاح"],
    night: ["اختم يومك ونم مرتاح"],
  },
  planned: {
    morning: ["ابدأ بالأثقل وأنت مركز", "أول وزن هو الأصعب", "خذها وحدة وحدة"],
    day: ["باقي من يومك كثير، ابدأ بالخفيف", "أول وزن يحرّك الميزان"],
    evening: ["فيه وقت لشي خفيف", "خذ الخفيف وخل الباقي لبكرة"],
    night: ["انقل الباقي لبكرة ونم"],
  },
  blank: {
    morning: ["اكتب أول شي تبي تسويه", "وش اللي لو خلصته اليوم ترتاح؟", "مهمة وحدة تكفي كبداية"],
    day: ["مهمة وحدة تكفي كبداية", "وش اللي لو خلصته اليوم ترتاح؟"],
    evening: ["يوم هادي، وما زال فيه وقت لشي خفيف"],
    night: ["اكتب اللي في بالك ونم مرتاح"],
  },
};

export const partOfDay = (hour) => (hour < 4 ? "night" : hour < 12 ? "morning" : hour < 18 ? "day" : "evening");

const pick = (kind, hour, day) => {
  const lines = LINES[kind][partOfDay(hour)];
  return lines[dayNumber(day) % lines.length];
};

const WORK = '<mark class="work">الشغل</mark>';
const LIFE = '<mark class="life">الحياة</mark>';

/**
 * @param when "past" | "today" | "future"
 * @param open number of tasks still open  @param tasks how many, already counted in words
 * @returns { title, line } where title is trusted markup
 */
export function dayReading({ verdict, when, hour, day, open, tasks, name, finished }) {
  if (when === "future") return open ? { title: `<mark>${tasks}</mark> على ${name}`, line: "خطتها جاهزة، والميزان يوريك وين تميل" } : { title: `${name} <mark>على بياض</mark>`, line: "اكتب اللي تبي تسويه، وتلقاه جاهز وقتها" };
  if (when === "past") {
    const title = {
      empty: "يوم <mark>بدون أوزان</mark>",
      balanced: "كان يوم <mark>متوازن</mark>",
      work: `مال اليوم لكفّة ${WORK}`,
      life: `مال اليوم لكفّة ${LIFE}`,
    }[verdict];
    return { title, line: "" };
  }
  if (verdict === "empty") {
    return open ? { title: `قدامك <mark>${tasks}</mark>`, line: pick("planned", hour, day) } : { title: "يومك <mark>على بياض</mark>", line: pick("blank", hour, day) };
  }
  const title = { balanced: "يومك <mark>متوازن</mark>", work: `كفّة ${WORK} أثقل`, life: `كفّة ${LIFE} أثقل` }[verdict];
  return { title, line: finished ? "خلصت كل مهامك، باقي الختم" : pick(verdict, hour, day) };
}
