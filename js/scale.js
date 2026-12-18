// A two-pan balance drawn in SVG and driven by a small damped-spring simulation.
// Work hangs on the right pan, life on the left. Usage: const scale = createScale(); scale.set(items)
import { calm } from "./motion.js";

const NS = "http://www.w3.org/2000/svg";
const ARM = 206;
const PIVOT_X = 320;
const PIVOT_Y = 96;
const CHAIN = 148;
const PAN = 76;
const FOOT = 396;
const MAX_ANGLE = 13; // steeper, and a full pan would sit on its own number

const STIFFNESS = 26; // pull toward the resting angle
const DAMPING = 2.5; // low on purpose: a real beam overshoots a few times
const GRAVITY = 1500;
const NUDGE = 30; // how hard a finger knocks a pan

let instances = 0;

const metal = (id, stops) =>
  `<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;

function markup(p) {
  const ticks = Array.from({ length: 13 }, (_, i) => {
    const a = ((i - 6) * 2.5 * Math.PI) / 180;
    const inner = i % 3 === 0 ? 63 : 68;
    const at = (r) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
    return `<path d="M${at(inner)}L${at(74)}" stroke="currentColor" stroke-opacity="${i === 6 ? 0.9 : 0.4}" stroke-width="1.5"/>`;
  }).join("");

  const pan = (side) => `
    <g data-pan="${side}">
      <g fill="none" stroke="url(#${p}brassV)" stroke-width="1.6">
        <path d="M0 0L${-PAN + 3} ${CHAIN}"/><path d="M0 0L${PAN - 3} ${CHAIN}"/>
      </g>
      <circle r="5" fill="url(#${p}brass)"/>
      <g transform="translate(0 ${CHAIN})">
        <ellipse rx="${PAN}" ry="9" fill="#4a3614"/>
        <g data-plan="${side}" class="${side}"></g><g data-stack="${side}"></g>
        <path d="M${-PAN} 0C${-PAN + 8} 36 ${PAN - 8} 36 ${PAN} 0A${PAN} 9 0 0 1 ${-PAN} 0Z" fill="url(#${p}brass)"/>
        <path d="M${-PAN} 0A${PAN} 9 0 0 0 ${PAN} 0" fill="none" stroke="#fff1cf" stroke-opacity=".75" stroke-width="1.4"/>
      </g>
    </g>`;

  return `
    <defs>
      ${metal(`${p}brass`, [[0, "#6f5120"], [0.18, "#c99b4a"], [0.34, "#ffe9b8"], [0.52, "#d2a552"], [0.8, "#94692a"], [1, "#5d4218"]])}
      <linearGradient id="${p}brassV" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffe9b8"/><stop offset=".45" stop-color="#d2a552"/><stop offset="1" stop-color="#7d5a24"/></linearGradient>
      ${metal(`${p}work`, [[0, "#1c4468"], [0.2, "#4b93cf"], [0.34, "#c4e4ff"], [0.5, "#69b1ec"], [0.8, "#2f6c9f"], [1, "#173a59"]])}
      ${metal(`${p}life`, [[0, "#145440"], [0.2, "#3aa97e"], [0.34, "#c6f9e1"], [0.5, "#55cf9f"], [0.8, "#237a5a"], [1, "#104634"]])}
    </defs>
    <g transform="translate(${PIVOT_X} ${PIVOT_Y})">${ticks}<path data-forecast d="M0 -77L5 -86H-5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" opacity="0"/></g>
    <path d="M313 ${PIVOT_Y}L308 ${FOOT - 22}H332L327 ${PIVOT_Y}Z" fill="url(#${p}brass)"/>
    <path d="M296 ${FOOT - 24}H344L350 ${FOOT - 14}H290Z" fill="url(#${p}brass)"/>
    <path d="M246 ${FOOT - 14}H394Q404 ${FOOT - 14} 404 ${FOOT - 4}V${FOOT}H236V${FOOT - 4}Q236 ${FOOT - 14} 246 ${FOOT - 14}Z" fill="url(#${p}brass)"/>
    <path d="M246 ${FOOT - 13.3}H394" stroke="#fff1cf" stroke-opacity=".7" stroke-width="1.3"/>
    ${pan("life")}${pan("work")}
    <g data-beam>
      <path d="M-2.4 0L0 -60L2.4 0Z" fill="url(#${p}brassV)"/>
      <path d="M${-ARM} -4Q-96 -13 -18 -15H18Q96 -13 ${ARM} -4V4Q96 5 18 13H-18Q-96 5 ${-ARM} 4Z" fill="url(#${p}brassV)"/>
      <path d="M${-ARM} -4Q-96 -13 -18 -15H18Q96 -13 ${ARM} -4" fill="none" stroke="#fff1cf" stroke-opacity=".8" stroke-width="1.2"/>
      <circle cx="${-ARM}" r="7" fill="url(#${p}brass)"/><circle cx="${ARM}" r="7" fill="url(#${p}brass)"/>
    </g>
    <circle cx="${PIVOT_X}" cy="${PIVOT_Y}" r="19" fill="url(#${p}brass)"/>
    <circle cx="${PIVOT_X}" cy="${PIVOT_Y}" r="12" fill="#5d4218"/>
    <circle cx="${PIVOT_X}" cy="${PIVOT_Y}" r="8" fill="url(#${p}brass)"/>`;
}

/**
 * @param onLand called with a weight's size when something the user just did reaches the pan
 */
export function createScale({ label = "الميزان", onLand = () => {} } = {}) {
  const prefix = `sc${++instances}-`;
  const el = document.createElementNS(NS, "svg");
  el.setAttribute("viewBox", `30 4 580 ${FOOT - 4}`);
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", label);
  el.classList.add("scale");
  el.innerHTML = markup(prefix);

  const beam = el.querySelector("[data-beam]");
  const marker = el.querySelector("[data-forecast]");
  const sides = {};
  for (const [side, dir] of [["work", 1], ["life", -1]]) {
    const part = (name) => el.querySelector(`[data-${name}="${side}"]`);
    sides[side] = { dir, pan: part("pan"), stack: part("stack"), plan: part("plan"), discs: [], open: [], height: 17 };
  }

  let angle = 0;
  let speed = 0;
  let sway = 0;
  let swaySpeed = 0;
  let target = 0;
  let aim = 0; // where the marker should point
  let aimed = 0; // where it points now
  let frame = 0;
  let last = 0;

  const sum = (list) => list.reduce((s, d) => s + d.weight, 0);
  const lean = (work, life) => (work + life ? ((work - life) / (work + life)) * Math.min(1, (work + life) / 4) * MAX_ANGLE : 0);

  function retarget() {
    const landed = (side) => sum(sides[side].discs.filter((d) => d.landed));
    target = lean(landed("work"), landed("life"));
    const planned = (side) => sum(sides[side].discs) + sum(sides[side].open);
    aim = lean(planned("work"), planned("life"));
    marker.setAttribute("opacity", sides.work.open.length + sides.life.open.length ? 0.9 : 0);
  }

  const bar = (weight) => 30 + weight * 22;

  /** Heaviest at the bottom, planned ones outlined on top. Tall piles get thinner discs so they stay between the chains. */
  function layout(side) {
    const s = sides[side];
    s.discs.sort((a, b) => b.weight - a.weight);
    s.open.sort((a, b) => b.weight - a.weight);
    const h = Math.min(17, 112 / Math.max(1, s.discs.length + s.open.length));
    s.height = h;
    s.discs.forEach((d, i) => {
      const w = bar(d.weight);
      d.y = 5 - (i + 1) * h;
      const [body, shine] = d.node.children;
      body.setAttribute("x", -w / 2);
      body.setAttribute("width", w);
      body.setAttribute("height", h - 1.2);
      body.setAttribute("rx", Math.min(4, h / 3));
      shine.setAttribute("d", `M${-w / 2 + 4} 1.2H${w / 2 - 4}`);
      s.stack.append(d.node);
    });
    s.plan.innerHTML = s.open
      .map((d, i) => {
        const w = bar(d.weight);
        const y = 5 - (s.discs.length + i + 1) * h;
        return `<rect x="${-w / 2 + 0.8}" y="${y + 0.8}" width="${w - 1.6}" height="${h - 2.8}" rx="${Math.min(4, h / 3)}"/>`;
      })
      .join("");
  }

  function makeDisc({ key, weight, label: text }, side) {
    const node = document.createElementNS(NS, "g");
    node.innerHTML = `<rect fill="url(#${prefix}${side})"/><path stroke="#fff" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/><title></title>`;
    node.lastChild.textContent = text;
    return { key, weight, node, y: 0, drop: 0, fall: 0, wait: 0, landed: true, loud: false };
  }

  function draw() {
    beam.setAttribute("transform", `translate(${PIVOT_X} ${PIVOT_Y}) rotate(${angle.toFixed(3)})`);
    marker.setAttribute("transform", `rotate(${aimed.toFixed(2)})`);
    const rad = (angle * Math.PI) / 180;
    for (const { dir, pan, discs } of Object.values(sides)) {
      const x = PIVOT_X + Math.cos(rad) * ARM * dir;
      const y = PIVOT_Y + Math.sin(rad) * ARM * dir;
      pan.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${sway.toFixed(3)})`);
      for (const d of discs) {
        d.node.setAttribute("transform", `translate(0 ${(d.y - d.drop).toFixed(2)})`);
        d.node.setAttribute("opacity", d.wait > 0 ? 0 : 1);
      }
    }
  }

  function step(dt) {
    let busy = false;
    for (const { dir, discs, plan } of Object.values(sides)) {
      // Outlines rest on the pile, so they wait until the pile is there.
      plan.classList.toggle("waiting", discs.some((d) => !d.landed && !d.loud));
      for (const d of discs) {
        if (d.landed) continue;
        busy = true;
        if (d.wait > 0) {
          d.wait -= dt;
          continue;
        }
        d.fall += GRAVITY * dt;
        d.drop -= d.fall * dt;
        if (d.drop <= 0) {
          d.drop = 0;
          d.landed = true;
          speed += dir * d.weight * 7;
          if (d.loud) onLand(d.weight);
          retarget();
        }
      }
    }
    const accel = STIFFNESS * (target - angle) - DAMPING * speed;
    speed += accel * dt;
    angle += speed * dt;
    swaySpeed += (-38 * sway - 2.6 * swaySpeed - accel * 0.12) * dt;
    sway += swaySpeed * dt;
    aimed += (aim - aimed) * Math.min(1, dt * 6);
    return busy || Math.abs(target - angle) + Math.abs(speed) + Math.abs(sway) + Math.abs(swaySpeed) + Math.abs(aim - aimed) > 0.03;
  }

  function tick(now) {
    // Fixed small steps keep the spring stable however late a frame is, so a slow phone still moves in real time.
    // The cap only matters after the tab was hidden.
    let left = Math.min(0.25, (now - last) / 1000);
    last = now;
    let moving = true;
    while (left > 0) {
      moving = step(Math.min(left, 1 / 120));
      left -= 1 / 120;
    }
    draw();
    frame = moving ? requestAnimationFrame(tick) : 0;
  }

  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function settle() {
    for (const { discs, plan } of Object.values(sides)) {
      discs.forEach((d) => Object.assign(d, { landed: true, drop: 0, wait: 0 }));
      plan.classList.remove("waiting");
    }
    retarget();
    angle = target;
    aimed = aim;
    speed = sway = swaySpeed = 0;
    draw();
  }

  /**
   * Items: { key, side: "work" | "life", weight: 1-3, label }. New keys drop in, missing keys are lifted off.
   * `open` are the same shape, still to be done: outlined on the pans and shown by the marker on the dial.
   * `after` waits for a weight that is still flying over from the list, then lets it land audibly.
   */
  function set(items, { open = [], after = 0, instant = false } = {}) {
    let order = 0;
    const gap = Math.min(0.09, 1 / Math.max(1, items.length));
    for (const side of ["work", "life"]) {
      const s = sides[side];
      const wanted = new Map(items.filter((i) => i.side === side).map((i) => [i.key, i]));
      s.discs = s.discs.filter((d) => {
        const next = wanted.get(d.key);
        if (next && next.weight === d.weight) {
          d.node.lastChild.textContent = next.label;
          wanted.delete(d.key);
          return true;
        }
        d.node.remove();
        return false;
      });
      for (const item of wanted.values()) {
        const d = makeDisc(item, side);
        Object.assign(d, { landed: false, loud: after > 0, drop: after ? 34 : 170, wait: after + order++ * gap });
        s.discs.push(d);
      }
      s.open = open.filter((i) => i.side === side);
      layout(side);
    }
    retarget();
    if (instant || calm()) return settle();
    draw();
    wake();
  }

  /** Where the next weight for a side touches down, in page coordinates. */
  function landing(side) {
    const { pan, discs, height } = sides[side];
    const matrix = pan.getScreenCTM();
    if (!matrix) return null;
    return new DOMPoint(0, CHAIN - discs.length * height - 20).matrixTransform(matrix);
  }

  // Knock a pan and it swings. Nothing depends on it.
  el.addEventListener("pointerdown", (e) => {
    if (calm()) return;
    const box = el.getBoundingClientRect();
    speed += e.clientX > box.left + box.width / 2 ? NUDGE : -NUDGE;
    wake();
  });

  draw();
  return { el, set, landing };
}
