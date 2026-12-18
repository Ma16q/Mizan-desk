// State, persistence, undo and optional GitHub Gist sync.
import { demoState, emptyState, normalizeState, todayKey } from "./logic.js";

export const isDemo = new URLSearchParams(location.search).has("demo");

// The demo lives in its own keys in sessionStorage, so it can never touch real data.
const storage = isDemo ? sessionStorage : localStorage;
const KEYS = isDemo
  ? { state: "mizan_demo_v2", sync: "mizan_demo_sync", timer: "mizan_demo_timer_v2" }
  : { state: "mizan_desk_v3", sync: "mizan_desk_sync_v3", timer: "mizan_timer" };
const GIST_FILE = "mizan-desk-data.json";

const read = (key) => {
  try {
    return JSON.parse(storage.getItem(key));
  } catch {
    return null;
  }
};

let state = load();
let sync = { autoSync: true, ...(read(KEYS.sync) || {}) };
let pushTimer = 0;
let undoPoint = null;
const listeners = new Set();

function load() {
  const saved = read(KEYS.state);
  if (saved) return normalizeState(saved);
  return isDemo ? demoState(todayKey()) : emptyState();
}

const emit = () => listeners.forEach((fn) => fn());

function persist() {
  try {
    storage.setItem(KEYS.state, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export const store = {
  /** Called when the browser refuses to save, usually because its storage is full. */
  onSaveFailed() {},

  get state() {
    return state;
  },
  get canUndo() {
    return undoPoint !== null;
  },
  get sync() {
    return sync;
  },
  subscribe(fn) {
    listeners.add(fn);
  },

  /** Every change goes through here: mutate, stamp, save, schedule a sync, re-render. */
  update(mutate, { undoable = false } = {}) {
    undoPoint = undoable ? JSON.stringify(state) : null;
    mutate(state);
    state.updatedAt = new Date().toISOString();
    if (!persist()) this.onSaveFailed();
    if (syncReady() && sync.autoSync) {
      clearTimeout(pushTimer);
      pushTimer = setTimeout(() => push().catch(() => {}), 2000);
    }
    emit();
  },

  undo() {
    if (!undoPoint) return;
    const previous = JSON.parse(undoPoint);
    this.update((s) => Object.assign(s, previous));
  },

  replace(raw) {
    const next = normalizeState(raw);
    this.update((s) => Object.assign(s, next, { onboarded: true }));
  },

  reset() {
    this.replace(emptyState());
  },

  saveSync(patch) {
    sync = { ...sync, ...patch };
    storage.setItem(KEYS.sync, JSON.stringify(sync));
    emit();
  },

  readTimer: () => read(KEYS.timer),
  saveTimer: (t) => storage.setItem(KEYS.timer, JSON.stringify(t)),
};

// Another tab saved: pick its version up instead of overwriting it later.
addEventListener("storage", (e) => {
  if (e.key !== KEYS.state || !e.newValue) return;
  state = load();
  undoPoint = null; // it describes a state that is no longer the latest
  emit();
});

// ---------------- Sync ----------------
export const syncReady = () => !isDemo && Boolean(sync.token && sync.gistId);

async function gist(path, options = {}) {
  const res = await fetch(`https://api.github.com/gists${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${sync.token}`, Accept: "application/vnd.github+json" },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
}

const stamp = () => new Date().toLocaleTimeString("ar-SA-u-nu-latn", { hour: "2-digit", minute: "2-digit" });

export async function push() {
  const body = JSON.stringify({
    description: "Mizan data",
    public: false,
    files: { [GIST_FILE]: { content: JSON.stringify(state, null, 2) } },
  });
  const data = await gist(sync.gistId ? `/${encodeURIComponent(sync.gistId)}` : "", { method: sync.gistId ? "PATCH" : "POST", body });
  store.saveSync({ gistId: data.id, lastSync: stamp() });
}

/** Without `force`, the remote copy only wins when it is newer. */
export async function pull({ force = false } = {}) {
  const data = await gist(`/${encodeURIComponent(sync.gistId)}`);
  const content = data.files?.[GIST_FILE]?.content;
  if (!content) throw new Error("empty gist");
  const remote = JSON.parse(content);
  if (!force && !(new Date(remote.updatedAt) > new Date(state.updatedAt))) return false;
  state = { ...normalizeState(remote), onboarded: true };
  persist();
  store.saveSync({ lastSync: stamp() });
  return true;
}

// Pairing links keep the format older versions produced: base64 of UTF-8 JSON.
export function pairingLink() {
  const bytes = new TextEncoder().encode(JSON.stringify({ t: sync.token, g: sync.gistId }));
  return `${location.origin}${location.pathname}#pair=${btoa(String.fromCharCode(...bytes))}`;
}

export function readPairingLink() {
  if (isDemo || !location.hash.startsWith("#pair=")) return null;
  const encoded = location.hash.slice(6);
  history.replaceState(null, "", location.pathname);
  try {
    const { t, g } = JSON.parse(atob(encoded));
    return typeof t === "string" && typeof g === "string" && t && g ? { token: t, gistId: g } : null;
  } catch {
    return null;
  }
}
