// The product in one mark: a beam with the life weight on the left and the work weight on the right.
// The logo, the tab icon, the week strip and the seal all draw it from the same tilt.
const LEAN = 14; // degrees at full tilt
const reach = (weight) => (weight ? Math.min(6, 2.2 + Math.sqrt(weight) * 0.95) : 1.6);

/** One day at a glance: which way it leaned and how full each side was. */
export function glyph({ work, life, tilt }) {
  const pan = (side, x, weight) => `<circle class="${weight ? side : "none"}" cx="${x}" r="${reach(weight).toFixed(1)}"/>`;
  return `<svg class="glyph" viewBox="-21 -11 42 24" aria-hidden="true">
    <path d="M0 0V11M-5 11H5"/><g transform="rotate(${(tilt * LEAN).toFixed(1)})"><path d="M-14 0H14"/>${pan("life", -14, life)}${pan("work", 14, work)}</g>
  </svg>`;
}

/** The logo leans with the day. The geometry lives in the page, CSS turns `--lean` into movement. */
export const leanLogo = (tilt) => document.documentElement.style.setProperty("--lean", `${(tilt * LEAN).toFixed(1)}deg`);

/** Same drawing as icons/favicon.svg: no base and heavier lines, because it is read at 16 pixels. */
const tabIcon = (tilt) => {
  const deg = (tilt * LEAN).toFixed(1);
  const drop = (Math.sin((deg * Math.PI) / 180) * 8.5).toFixed(2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#12151d"/><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M16 9V26"/><path d="M5 9H27" transform="rotate(${deg} 16 9)"/></g><path transform="translate(0 ${-drop})" d="M2 14H14A6 6 0 0 1 2 14Z" fill="#5fe3ab"/><path transform="translate(0 ${drop})" d="M18 14H30A6 6 0 0 1 18 14Z" fill="#7cc4ff"/><circle cx="16" cy="9" r="4" fill="#ffc861"/></svg>`;
};

let shown = null;
/** The browser tab shows today's balance too, so it answers before the app is opened. */
export function leanTabIcon(tilt) {
  const href = `data:image/svg+xml,${encodeURIComponent(tabIcon(tilt))}`;
  if (href === shown) return;
  shown = href;
  document.querySelectorAll('link[rel="icon"]').forEach((l) => l.remove());
  document.head.append(Object.assign(document.createElement("link"), { rel: "icon", type: "image/svg+xml", href }));
}
