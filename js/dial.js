// The focus dial: a weight being cast. Metal rises in the mould while the hand walks a minute ring,
// and when the session ends that weight is what drops onto the pan.
const R = 74;

let count = 0;

export function dialSvg() {
  const id = `dial${++count}`;
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = (i * Math.PI) / 30;
    const at = (r) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
    return `<path d="M${at(i % 5 ? 92 : 88)}L${at(99)}"/>`;
  }).join("");
  return `<svg class="dial-face" viewBox="-110 -110 220 220" aria-hidden="true">
    <clipPath id="${id}"><circle r="${R}"/></clipPath>
    <circle class="mould" r="${R}"/>
    <g clip-path="url(#${id})"><rect class="metal" x="${-R}" y="${R}" width="${R * 2}" height="${R * 2}"/></g>
    <g class="ticks">${ticks}</g>
    <path class="hand" d="M0 -86L5 -77H-5Z"/>
  </svg>`;
}

/** Progress runs from 0 to 1. Only attributes change, so it is cheap to call four times a second. */
export function drawDial(root, progress) {
  root.querySelector(".metal").setAttribute("transform", `translate(0 ${(-2 * R * progress).toFixed(1)})`);
  root.querySelector(".hand").setAttribute("transform", `rotate(${(360 * progress).toFixed(1)})`);
  const reached = Math.round(progress * 60);
  if (root.dataset.reached === String(reached)) return;
  root.dataset.reached = reached;
  root.querySelectorAll(".ticks path").forEach((t, i) => t.classList.toggle("on", i < reached));
}
