// The seal a day closes with: a struck medal whose enamel beads are that day's weights.
// Work runs clockwise from the top and life the other way, so on a level day they meet at the bottom.

const METALS = {
  gold: { rim: ["#fdeec6", "#a5772b", "#f2d491", "#845c1f"], face: ["#fff3d0", "#e2b965", "#f8e0a6", "#c08c3a"], ink: "#553a10", light: "#fffaf0" },
  silver: { rim: ["#ffffff", "#7d8999", "#e8edf3", "#626e7e"], face: ["#ffffff", "#c6ced9", "#f0f3f7", "#9ba7b6"], ink: "#343e4c", light: "#ffffff" },
  copper: { rim: ["#fbdcc8", "#8b4a2c", "#e6a987", "#6b351e"], face: ["#ffe6d6", "#cc855e", "#efbfa2", "#a45f3b"], ink: "#45200f", light: "#fff3ea" },
};
const ENAMEL = { work: ["#2f7fc4", "#bfe2ff"], life: ["#178a60", "#b9f5da"] };
// Before it is struck: the beads are already there, the metal is not.
const BLANK = { ink: "currentColor", light: "none" };
export const GRADE_NAMES = { gold: "ذهبي", silver: "فضي", copper: "نحاسي" };

let count = 0;
const around = (r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [(Math.sin(a) * r).toFixed(2), (-Math.cos(a) * r).toFixed(2)];
};

// Shared with the exported picture, where the canvas has to write these itself.
export const INSCRIPTION = [
  { part: "number", y: 15, size: 42, font: "Readex Pro", weight: 500 },
  { part: "month", y: 35, size: 17, font: "Reem Kufi", weight: 600 },
  { part: "hijri", y: 49, size: 9, font: "Readex Pro", weight: 500 },
];
export const sealInk = (grade) => METALS[grade].ink;

/** Letters cut into metal: a lit lower edge behind a dark face. */
const engraved = (text, { y, size, font, weight }, m) =>
  text &&
  [[1.1, m.light, 0.75], [0, m.ink, 1]]
    .map(([dy, fill, o]) => `<text y="${y + dy}" font-family="${font}, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" fill-opacity="${o}">${text}</text>`)
    .join("");

function beads({ work, life }) {
  const all = work + life;
  const step = 360 / all;
  const r = Math.min(6.2, (Math.PI * 76 * step) / 360 - 0.9);
  const bead = (side, i) => {
    const [x, y] = around(76, (side === "work" ? 1 : -1) * (i + 0.5) * step);
    const [body, shine] = ENAMEL[side];
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${body}"/><circle cx="${x - r * 0.28}" cy="${y - r * 0.32}" r="${r * 0.36}" fill="${shine}"/>`;
  };
  return Array.from({ length: work }, (_, i) => bead("work", i)).join("") + Array.from({ length: life }, (_, i) => bead("life", i)).join("");
}

/** At calendar size single beads would turn to noise, so the ring becomes two arcs. */
function arcs({ work, life }) {
  const share = (work / (work + life)) * 100;
  const arc = (side, size, flip) =>
    size > 0 && `<circle r="76" pathLength="100" fill="none" stroke="${ENAMEL[side][0]}" stroke-width="15" stroke-dasharray="${Math.max(1, size - 2)} 100" transform="rotate(-90) scale(1 ${flip}) rotate(3.6)"/>`;
  return [arc("work", share, 1), arc("life", 100 - share, -1)].filter(Boolean).join("");
}

/**
 * @param day  { work, life, tilt, focus, grade }
 * @param text { number, month, hijri } already formatted; leave out to draw the metal alone
 * @param small calendar size  @param blank not struck yet
 */
export function sealSvg(day, text = {}, { small = false, blank = false, label = "" } = {}) {
  const m = blank ? BLANK : METALS[day.grade];
  const id = `seal${++count}`;
  const metal = (name, stops, to) =>
    `<linearGradient id="${id}${name}" x1="0" y1="0" x2="${to}" y2="1">${stops.map((c, i) => `<stop offset="${[0, 0.42, 0.62, 1][i]}" stop-color="${c}"/>`).join("")}</linearGradient>`;
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const on = i < day.focus / 5;
    const [x1, y1] = around(on ? 58 : 61, i * 6);
    const [x2, y2] = around(64, i * 6);
    return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke-opacity="${on ? 0.8 : 0.28}"/>`;
  }).join("");

  const body = blank
    ? `<circle class="mould" r="98"/><circle r="94.5" fill="none" stroke="${m.ink}" stroke-opacity=".5" stroke-width="5" stroke-dasharray="1.5 2.54"/>`
    : `<defs>${metal("rim", m.rim, 0.8)}${metal("face", m.face, 0.6)}</defs>
    <circle r="98" fill="url(#${id}rim)"/>
    <circle r="94.5" fill="none" stroke="${m.ink}" stroke-opacity=".34" stroke-width="5" stroke-dasharray="1.5 2.54"/>
    <circle r="90" fill="url(#${id}face)"/>`;

  return `<svg class="seal ${blank ? "blank" : day.grade}" viewBox="-100 -100 200 200" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>
    ${body}
    <circle r="90" fill="none" stroke="${m.ink}" stroke-opacity=".4" stroke-width=".8"/>
    <circle r="76" fill="none" stroke="${m.ink}" stroke-opacity=".2" stroke-width="18"/>
    <circle r="85" fill="none" stroke="${m.ink}" stroke-opacity=".4" stroke-width=".7"/>
    <circle r="67" fill="none" stroke="${m.light}" stroke-opacity=".8" stroke-width="1"/>
    ${small ? arcs(day) : beads(day)}
    ${
      small
        ? `<g text-anchor="middle" direction="rtl">${engraved(text.number, { y: 24, size: 68, font: "Readex Pro", weight: 600 }, m)}</g>`
        : `<g stroke="${m.ink}" stroke-width="1.3" stroke-linecap="round">${ticks}</g>
    <g stroke="${m.ink}" stroke-width="2" stroke-linecap="round" transform="translate(0 -34)">
      <path d="M0 0V9M-5 9H5"/>
      <g transform="rotate(${(day.tilt * 16).toFixed(1)})"><path d="M-15 0H15"/><circle cx="-15" r="3.2" fill="${ENAMEL.life[0]}" stroke="none"/><circle cx="15" r="3.2" fill="${ENAMEL.work[0]}" stroke="none"/></g>
    </g>
    <g text-anchor="middle" direction="rtl">${INSCRIPTION.map((line) => engraved(text[line.part] || "", line, m)).join("")}</g>`
    }
  </svg>`;
}
