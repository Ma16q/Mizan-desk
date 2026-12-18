// A two-pan balance drawn in SVG and driven by a small damped-spring simulation.
// Work hangs on the right pan, life on the left. Usage: const scale = createScale(); scale.set(items)

const NS = "http://www.w3.org/2000/svg";
const ARM = 206;
const PIVOT_Y = 96;
const CHAIN = 148;
const PAN = 76;
const MAX_ANGLE = 15;

const STIFFNESS = 26; // pull toward the resting angle
const DAMPING = 2.5; // low on purpose: a real beam overshoots a few times
const GRAVITY = 1500;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let instances = 0;

const metal = (id, stops) =>
  `<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;

function markup(p) {
  const ticks = Array.from({ length: 13 }, (_, i) => {
    const a = ((i - 6) * 5 * Math.PI) / 180;
    const inner = i % 3 === 0 ? 66 : 70;
    const x = (r) => (Math.sin(a) * r).toFixed(2);
    const y = (r) => (-Math.cos(a) * r).toFixed(2);
    return `<path d="M${x(inner)} ${y(inner)}L${x(76)} ${y(76)}" stroke="currentColor" stroke-opacity="${i === 6 ? 0.8 : 0.3}" stroke-width="1.5"/>`;
  }).join("");

  const pan = (side) => `
    <g data-pan="${side}">
      <g fill="none" stroke="url(#${p}brassV)" stroke-width="1.6">
        <path d="M0 0L${-PAN + 3} ${CHAIN}"/><path d="M0 0L${PAN - 3} ${CHAIN}"/>
      </g>
      <circle r="5" fill="url(#${p}brass)"/>
      <g transform="translate(0 ${CHAIN})">
        <ellipse rx="${PAN}" ry="9" fill="#4a3614"/>
        <g data-stack="${side}"></g>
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
      <radialGradient id="${p}shadow"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="320" cy="364" rx="190" ry="13" fill="url(#${p}shadow)"/>
    <g transform="translate(320 ${PIVOT_Y})">${ticks}</g>
    <path d="M313 ${PIVOT_Y}L308 336H332L327 ${PIVOT_Y}Z" fill="url(#${p}brass)"/>
    <path d="M296 336H344L350 346H290Z" fill="url(#${p}brass)"/>
    <path d="M246 346H394Q404 346 404 356V360H236V356Q236 346 246 346Z" fill="url(#${p}brass)"/>
    <path d="M246 346.7H394" stroke="#fff1cf" stroke-opacity=".7" stroke-width="1.3"/>
    ${pan("life")}${pan("work")}
    <g data-beam>
      <path d="M-2.4 0L0 -62L2.4 0Z" fill="url(#${p}brassV)"/>
      <path d="M${-ARM} -4Q-96 -13 -18 -15H18Q96 -13 ${ARM} -4V4Q96 5 18 13H-18Q-96 5 ${-ARM} 4Z" fill="url(#${p}brassV)"/>
      <path d="M${-ARM} -4Q-96 -13 -18 -15H18Q96 -13 ${ARM} -4" fill="none" stroke="#fff1cf" stroke-opacity=".8" stroke-width="1.2"/>
      <circle cx="${-ARM}" r="7" fill="url(#${p}brass)"/><circle cx="${ARM}" r="7" fill="url(#${p}brass)"/>
    </g>
    <circle cx="320" cy="${PIVOT_Y}" r="19" fill="url(#${p}brass)"/>
    <circle cx="320" cy="${PIVOT_Y}" r="12" fill="#5d4218"/>
    <circle cx="320" cy="${PIVOT_Y}" r="8" fill="url(#${p}brass)"/>`;
}

export function createScale({ label = "ميزان اليوم" } = {}) {
  const prefix = `sc${++instances}-`;
  const el = document.createElementNS(NS, "svg");
  el.setAttribute("viewBox", "0 0 640 380");
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", label);
  el.classList.add("scale");
  el.innerHTML = markup(prefix);

  const beam = el.querySelector("[data-beam]");
  const sides = {};
  for (const [side, dir] of [["work", 1], ["life", -1]]) {
    sides[side] = { dir, pan: el.querySelector(`[data-pan="${side}"]`), stack: el.querySelector(`[data-stack="${side}"]`), discs: [] };
  }

  let angle = 0;
  let speed = 0;
  let sway = 0;
  let swaySpeed = 0;
  let target = 0;
  let frame = 0;
  let last = 0;

  const landed = (side) => sides[side].discs.filter((d) => d.landed).reduce((s, d) => s + d.weight, 0);

  function retarget() {
    const w = landed("work");
    const l = landed("life");
    const all = w + l;
    target = all ? ((w - l) / all) * Math.min(1, all / 4) * MAX_ANGLE : 0;
  }

  /** Heaviest at the bottom; tall piles get thinner discs so they stay between the chains. */
  function layout(side) {
    const { discs } = sides[side];
    discs.sort((a, b) => b.weight - a.weight);
    const h = Math.min(17, 104 / Math.max(1, discs.length));
    discs.forEach((d, i) => {
      const w = 30 + d.weight * 22;
      d.y = 5 - (i + 1) * h;
      const [body, shine] = d.node.children;
      body.setAttribute("x", -w / 2);
      body.setAttribute("width", w);
      body.setAttribute("height", h - 1.2);
      body.setAttribute("rx", Math.min(4, h / 3));
      shine.setAttribute("d", `M${-w / 2 + 4} 1.2H${w / 2 - 4}`);
      sides[side].stack.append(d.node);
    });
  }

  function makeDisc({ key, weight, label: text }, side) {
    const node = document.createElementNS(NS, "g");
    node.innerHTML = `<rect fill="url(#${prefix}${side})"/><path stroke="#fff" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/><title></title>`;
    node.lastChild.textContent = text;
    return { key, weight, node, y: 0, drop: 0, fall: 0, wait: 0, landed: true };
  }

  function draw() {
    beam.setAttribute("transform", `translate(320 ${PIVOT_Y}) rotate(${angle.toFixed(3)})`);
    const rad = (angle * Math.PI) / 180;
    for (const { dir, pan, discs } of Object.values(sides)) {
      const x = 320 + Math.cos(rad) * ARM * dir;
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
    for (const { dir, discs } of Object.values(sides)) {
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
          retarget();
        }
      }
    }
    const accel = STIFFNESS * (target - angle) - DAMPING * speed;
    speed += accel * dt;
    angle += speed * dt;
    swaySpeed += (-38 * sway - 2.6 * swaySpeed - accel * 0.12) * dt;
    sway += swaySpeed * dt;
    return busy || Math.abs(target - angle) + Math.abs(speed) + Math.abs(sway) + Math.abs(swaySpeed) > 0.03;
  }

  function tick(now) {
    // Fixed small steps keep the spring stable when a frame is late or the tab was hidden.
    let left = Math.min(0.05, (now - last) / 1000);
    last = now;
    let moving = true;
    while (left > 0) {
      moving = step(Math.min(left, 1 / 120));
      left -= 1 / 120;
    }
    draw();
    frame = moving ? requestAnimationFrame(tick) : 0;
  }

  function settle() {
    for (const { discs } of Object.values(sides)) discs.forEach((d) => Object.assign(d, { landed: true, drop: 0, wait: 0 }));
    retarget();
    angle = target;
    speed = sway = swaySpeed = 0;
    draw();
  }

  /** Items: { key, side: "work" | "life", weight: 1-3, label }. New keys drop in, missing keys are lifted off. */
  function set(items, { instant = false } = {}) {
    let order = 0;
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
        Object.assign(d, { landed: false, drop: 170, wait: order++ * 0.09 });
        s.discs.push(d);
      }
      layout(side);
    }
    retarget();
    if (instant || reducedMotion()) return settle();
    draw();
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  draw();
  return { el, set, settle };
}
