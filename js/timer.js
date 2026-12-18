// Focus timer. Runs on an end timestamp, so background-tab throttling and reloads cannot make it drift.
import { store } from "./store.js";

const IDLE = { minutes: 25, isBreak: false, taskId: "", running: false, endsAt: 0, leftMs: 25 * 60000 };

let t = { ...IDLE, ...(store.readTimer() || {}) };
let interval = 0;
let onTick = () => {};
let onDone = () => {};

const save = () => store.saveTimer(t);
const leftMs = () => (t.running ? Math.max(0, t.endsAt - Date.now()) : t.leftMs);

function loop() {
  clearInterval(interval);
  if (!t.running) return;
  interval = setInterval(() => {
    if (leftMs() > 0) return onTick();
    finish();
  }, 250);
}

function finish() {
  clearInterval(interval);
  const ended = { ...t, endedAt: new Date(t.endsAt) };
  t = { ...t, running: false, leftMs: t.minutes * 60000 };
  save();
  onDone(ended);
}

export const timer = {
  get info() {
    const ms = leftMs();
    return { ...t, seconds: Math.ceil(ms / 1000), progress: 1 - ms / (t.minutes * 60000), fresh: !t.running && t.leftMs === t.minutes * 60000 };
  },
  start(handlers) {
    onTick = handlers.onTick;
    onDone = handlers.onDone;
    // A session that ended while the app was closed still counts.
    if (t.running && t.endsAt <= Date.now()) finish();
    else loop();
  },
  choose(minutes, isBreak) {
    t = { ...t, minutes, isBreak, running: false, leftMs: minutes * 60000 };
    save();
    loop();
  },
  toggle() {
    if (t.running) t = { ...t, leftMs: leftMs(), running: false };
    else t = { ...t, endsAt: Date.now() + t.leftMs, running: true };
    save();
    loop();
  },
  reset() {
    t = { ...t, running: false, leftMs: t.minutes * 60000 };
    save();
    loop();
  },
  focusOn(taskId) {
    if (t.isBreak) t = { ...t, isBreak: false, running: false, minutes: 25, leftMs: 25 * 60000 };
    t.taskId = taskId;
    if (!t.running) t = { ...t, endsAt: Date.now() + t.leftMs, running: true };
    save();
    loop();
  },
};

export const clock = (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

export function chime() {
  try {
    const ctx = new AudioContext();
    [440, 554.37, 659.25].forEach((freq, i) => {
      const at = ctx.currentTime + i * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.62);
    });
  } catch {
    // No audio device or autoplay blocked: the toast still says the session ended.
  }
}
