// The movements the app is allowed: a weight travelling to its pan, rows sliding to their new place,
// and a seal turning under the pointer.
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const FLIGHT = 460;

/**
 * A weight leaves its row, turns edge-on and reaches the pan. Returns the seconds it needs, 0 when motion is off.
 * @param from DOMRect of the disc  @param to { x, y } on screen  @param side "work" | "life"
 */
export function fly(from, to, side) {
  if (calm() || !to || !HTMLElement.prototype.showPopover) return 0;
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  const track = document.createElement("div");
  track.className = "flight";
  track.innerHTML = `<i class="${side}" style="width:${from.width}px;height:${from.height}px"></i>`;
  Object.assign(track.style, { left: `${x}px`, top: `${y}px` });
  // A popover sits above dialogs and the sticky bar without fighting over z-index.
  track.popover = "manual";
  document.body.append(track);
  track.showPopover();
  const lift = Math.min(0, to.y - y) - 48;
  // Sideways at a steady pace, up and over with gravity: together they draw an arc.
  track.animate({ translate: ["0 0", `${to.x - x}px 0`] }, { duration: FLIGHT, easing: "linear", fill: "forwards" });
  track.firstChild.animate(
    [
      { transform: "translateY(0) rotateX(0)", easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
      { transform: `translateY(${lift}px) rotateX(40deg)`, offset: 0.5, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
      { transform: `translateY(${to.y - y}px) rotateX(80deg)` },
    ],
    { duration: FLIGHT, fill: "forwards" }
  ).finished.then(() => track.remove(), () => track.remove());
  return FLIGHT / 1000;
}

/** Positions are kept relative to the nearest keyed parent, so a row inside a moving block is not moved twice. */
const places = (root) =>
  new Map(
    [...root.querySelectorAll("[data-key]")].map((el) => {
      const r = el.getBoundingClientRect();
      const base = el.parentElement.closest("[data-key]")?.getBoundingClientRect();
      return [el.dataset.key, { el, left: r.left - (base?.left ?? 0), top: r.top - (base?.top ?? 0) }];
    })
  );

/** Call before a re-render; the function it returns slides everything that moved. */
export function remember(root) {
  if (calm()) return () => {};
  const before = places(root);
  return () => {
    for (const [key, { el, ...is }] of places(root)) {
      const was = before.get(key);
      if (!was) {
        if (before.size) el.animate({ opacity: [0, 1] }, { duration: 240, easing: "ease-out" });
        continue;
      }
      const dx = was.left - is.left;
      const dy = was.top - is.top;
      if (Math.abs(dx) + Math.abs(dy) < 1 || Math.abs(dy) > innerHeight) continue;
      el.animate({ transform: [`translate(${dx}px, ${dy}px)`, "none"] }, { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }
  };
}

/** A seal leans toward the pointer, the way you would tilt one to read it. */
export function turnMedals() {
  document.addEventListener("pointermove", (e) => {
    const medal = e.pointerType === "mouse" && !calm() && e.target.closest?.(".medal");
    if (!medal) return;
    const r = medal.getBoundingClientRect();
    medal.style.setProperty("--x", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    medal.style.setProperty("--y", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  });
}
