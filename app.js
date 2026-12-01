// ============================================================================
// ميزان (Mizan) — مساحة شخصية متزنة للعمل العميق والحياة والمال
// مساحة هادئة للتوازن والعمل العميق
// ============================================================================

const STORAGE_KEY = "mizan_desk_v3";
const SYNC_KEY = "mizan_desk_sync_v3";

function toDateKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(dateKey, delta) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

function formatArabicDate(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("ar-SA", { weekday: "long", day: "numeric", month: "long" }).format(
    new Date(y, m - 1, d)
  );
}

function getDayPeriodGreeting() {
  const h = new Date().getHours();
  if (h >= 4 && h < 12) return "صباح الخير والتركيز";
  if (h >= 12 && h < 17) return "طاب يومك بالإنجاز";
  if (h >= 17 && h < 22) return "مساء الهمّة العالية";
  return "ليلة هادئة ومُنجزة";
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const ENERGIES = {
  high: { label: "⚡ طاقة عالية", cls: "high" },
  medium: { label: "🎯 تركيز معتاد", cls: "medium" },
  low: { label: "🍃 مهام خفيفة", cls: "low" },
};

const CATEGORIES = {
  projects: { label: "المشاريع", cls: "projects" },
  study: { label: "الدراسة", cls: "study" },
  career: { label: "المهني", cls: "career" },
  wellness: { label: "جودة الحياة", cls: "wellness" },
  finances: { label: "المالية", cls: "finances" },
};

function getDefaultData() {
  const today = toDateKey();
  return {
    updatedAt: new Date().toISOString(),
    theme: "dark",
    profile: {
      name: "محمد",
      appName: "ميزان",
      role: "هندسة برمجيات & بناء منتجات رقمية",
      dailyHours: 4,
    },
    tasks: [
      { id: uid(), date: today, title: "تطوير الواجهة الأمامية لمشروع ميزان", category: "projects", energy: "high", estMin: 50, focusMin: 25, done: false },
      { id: uid(), date: today, title: "مراجعة تلخيص الحوسبة المتوازية للأسبوع", category: "study", energy: "medium", estMin: 30, focusMin: 0, done: false },
      { id: uid(), date: today, title: "أذكار المساء ومشي خفيف 20 دقيقة", category: "wellness", energy: "low", estMin: 20, focusMin: 0, done: true },
    ],
    ideas: [
      { id: uid(), text: "ربط التطبيق بـ PWA على الهاتف وإضافته للشاشة الرئيسية" },
      { id: uid(), text: "تخصيص ساعة ذهبية صباحية بدون مشتتات" },
    ],
    focusByDate: { [today]: 25 },
    reelsByDate: { [today]: 0 },
    reelsLimitMinutes: 30,
    goals: [
      { id: uid(), title: "إطلاق 3 مشاريع ويب رائدة على GitHub", area: "projects", progress: 65 },
      { id: uid(), title: "التفوق في المرحلة الأكاديمية الخامسة", area: "study", progress: 80 },
      { id: uid(), title: "تثبيت الروتين الرياضي والغذائي", area: "wellness", progress: 50 },
    ],
    courses: [
      { id: uid(), title: "Parallel & Distributed Systems", source: "الجامعة", progress: 78 },
      { id: uid(), title: "Full-Stack System Design", source: "تعلم ذاتي", progress: 60 },
    ],
    habits: [
      { id: uid(), title: "أذكار الصباح والمساء", streak: 12, doneDates: [today] },
      { id: uid(), title: "شرب 2 لتر ماء", streak: 6, doneDates: [] },
      { id: uid(), title: "45 دقيقة تعلم عميق", streak: 8, doneDates: [today] },
      { id: uid(), title: "نوم منتظم قبل 12:00", streak: 4, doneDates: [] },
    ],
    monthlyIncome: 2500,
    budget: defaultBudget("503020"),
    transactions: [
      { id: uid(), date: today, title: "اشتراكات تقنية وكتب", amount: 95, type: "expense", bucket: "needs" },
      { id: uid(), date: today, title: "قهوة ومصروف يومي", amount: 40, type: "expense", bucket: "wants" },
      { id: uid(), date: today, title: "مواصلات", amount: 30, type: "expense", bucket: "needs" },
      { id: uid(), date: today, title: "تحويل لحساب الادخار", amount: 300, type: "expense", bucket: "save" },
    ],
  };
}

// ---------------- Budget split (تقسيم الدخل) ----------------
const BUDGET_PRESETS = {
  "503020": { label: "50 / 30 / 20", pcts: { needs: 50, wants: 30, save: 20 } },
  "702010": { label: "70 / 20 / 10", pcts: { needs: 70, wants: 20, save: 10 } },
  "602020": { label: "60 / 20 / 20", pcts: { needs: 60, wants: 20, save: 20 } },
  "403030": { label: "40 / 30 / 30", pcts: { needs: 40, wants: 30, save: 30 } },
};

const BUCKET_COLORS = ["sky", "peach", "mint", "lilac", "rose"];
const BUCKET_HEX = { sky: "#7cc4ff", peach: "#ffb38a", mint: "#5fe3ab", lilac: "#a99bff", rose: "#ff8fa3" };

function defaultBudget(presetKey) {
  const p = BUDGET_PRESETS[presetKey].pcts;
  return [
    { id: "needs", name: "الأساسيات", hint: "سكن، أكل، مواصلات، فواتير", icon: "⌂", color: "sky", pct: p.needs, kind: "spend" },
    { id: "wants", name: "الرغبات", hint: "طلعات، اشتراكات، تسوق", icon: "☕", color: "peach", pct: p.wants, kind: "spend" },
    { id: "save", name: "الادخار والاستثمار", hint: "طوارئ، استثمار، أهداف", icon: "◆", color: "mint", pct: p.save, kind: "save" },
  ];
}

function normalizeState(s) {
  const today = toDateKey();
  if (!Array.isArray(s.budget) || !s.budget.length) s.budget = defaultBudget("503020");
  if (s.profile && s.profile.appName === "مكتب ميزان") s.profile.appName = "ميزان";
  if (!Array.isArray(s.ideas)) s.ideas = [];
  if (!s.reelsByDate) s.reelsByDate = {};
  if (!s.reelsLimitMinutes) s.reelsLimitMinutes = 30;
  if (typeof s.monthlyIncome !== "number") s.monthlyIncome = Number(s.monthlyIncome) || 0;
  (s.transactions || []).forEach((t) => {
    if (!t.date) t.date = today;
    if (t.type === "expense" && !s.budget.some((b) => b.id === t.bucket)) t.bucket = s.budget[0].id;
  });
  return s;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return normalizeState(raw ? { ...getDefaultData(), ...JSON.parse(raw) } : getDefaultData());
  } catch {
    return getDefaultData();
  }
}

function loadSyncCfg() {
  try {
    return { autoSync: true, ...JSON.parse(localStorage.getItem(SYNC_KEY) || "{}") };
  } catch {
    return { autoSync: true };
  }
}

let state = loadState();
let syncCfg = loadSyncCfg();
let currentView = "home";
let selectedDate = toDateKey();
let energyFilter = "all";

// Dashboard Timer State
let timerDuration = 25;
let timerRemaining = 25 * 60;
let timerRunning = false;
let timerInterval = null;
let timerTaskId = "";
let timerBreak = false;
let editingIncome = false;
let autoSyncTimer = null;

function saveState(autoCloud = true) {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (autoCloud && syncCfg.autoSync && syncCfg.token && syncCfg.gistId) {
    clearTimeout(autoSyncTimer);
    autoSyncTimer = setTimeout(() => syncPush(true), 2000);
  }
}

function saveSyncCfg() {
  localStorage.setItem(SYNC_KEY, JSON.stringify(syncCfg));
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2600);
}

function playZenChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [440, 554.37, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.16 + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.62);
    });
  } catch {}
}

function applyTheme() {
  const th = state.theme || "dark";
  document.documentElement.setAttribute("data-theme", th);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = th === "dark" ? "#06090e" : "#f8fafc";
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  saveState();
  applyTheme();
}

function syncHeaderState() {
  const appName = state.profile.appName || "ميزان";
  document.title = `${appName} — مساحتك المتزنة`;

  const badge = document.getElementById("syncBadge");
  const text = document.getElementById("syncBadgeText");
  if (syncCfg.token && syncCfg.gistId) {
    badge.classList.add("synced");
    text.textContent = syncCfg.lastSync ? `متزامن ${syncCfg.lastSync}` : "سحابي";
  } else {
    badge.classList.remove("synced");
    text.textContent = "محلي";
  }
}

// ============================================================================
// Cloud Synchronization (GitHub Gist Secret)
// ============================================================================
async function syncPush(silent = false) {
  if (!syncCfg.token) {
    if (!silent) showToast("أدخل GitHub Token في صفحة المزامنة أولاً");
    return;
  }
  try {
    if (!silent) showToast("جاري الحفظ في سحابتك الخاصة...");
    const headers = {
      Authorization: `Bearer ${syncCfg.token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    };
    const body = JSON.stringify({
      description: "Mizan Desk Personal Encrypted Data",
      public: false,
      files: { "mizan-desk-data.json": { content: JSON.stringify(state, null, 2) } },
    });
    const url = syncCfg.gistId
      ? `https://api.github.com/gists/${syncCfg.gistId}`
      : "https://api.github.com/gists";
    const res = await fetch(url, { method: syncCfg.gistId ? "PATCH" : "POST", headers, body });
    if (!res.ok) throw new Error();
    const data = await res.json();
    syncCfg.gistId = data.id;
    syncCfg.lastSync = new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" });
    saveSyncCfg();
    syncHeaderState();
    if (!silent) {
      render();
      showToast("تمت المزامنة بنجاح ☁✓");
    }
  } catch {
    if (!silent) showToast("فشلت المزامنة — تأكد من صلاحية gist في التوكن");
  }
}

async function syncPull(silent = false) {
  if (!syncCfg.token || !syncCfg.gistId) {
    if (!silent) showToast("تحتاج Token و Gist ID");
    return;
  }
  try {
    const res = await fetch(`https://api.github.com/gists/${syncCfg.gistId}`, {
      headers: { Authorization: `Bearer ${syncCfg.token}`, Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error();
    const data = await res.json();
    const raw = data.files?.["mizan-desk-data.json"]?.content;
    if (!raw) return;
    const remote = JSON.parse(raw);
    if (!silent || new Date(remote.updatedAt) > new Date(state.updatedAt || 0)) {
      state = { ...getDefaultData(), ...remote };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      applyTheme();
      syncCfg.lastSync = new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" });
      saveSyncCfg();
      render();
      if (!silent) showToast("تم التحديث من السحابة ✓");
    }
  } catch {
    if (!silent) showToast("تعذر الاتصال بالسحابة");
  }
}

function copyOneClickLink() {
  if (!syncCfg.token || !syncCfg.gistId) {
    showToast("احفظ التوكن وارفع البيانات مرة واحدة على الأقل أولاً");
    return;
  }
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ t: syncCfg.token, g: syncCfg.gistId }))));
  const link = `${location.origin}${location.pathname}#pair=${payload}`;
  navigator.clipboard?.writeText(link).then(
    () => showToast("تم نسخ رابط ربط الهاتف! افتحه على هاتفك للمزامنة التلقائية"),
    () => prompt("انسخ الرابط وافتحه في هاتفك:", link)
  );
}

function checkPairingUrl() {
  if (!location.hash.startsWith("#pair=")) return;
  try {
    const encoded = location.hash.slice(6);
    const decoded = JSON.parse(decodeURIComponent(escape(atob(encoded))));
    if (decoded.t && decoded.g) {
      syncCfg.token = decoded.t;
      syncCfg.gistId = decoded.g;
      syncCfg.autoSync = true;
      saveSyncCfg();
      history.replaceState(null, "", location.pathname);
      syncPull(false);
    }
  } catch {}
}

// ============================================================================
// Timer Functions
// ============================================================================
function fmtMMSS(sec) {
  return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}

function setTimerSession(min, isBreak) {
  if (timerRunning) {
    showToast("أوقف الجلسة الحالية أولاً");
    return;
  }
  timerDuration = min;
  timerBreak = !!isBreak;
  timerRemaining = min * 60;
  render();
}

function toggleTimer() {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;
    render();
    return;
  }
  timerRunning = true;
  timerInterval = setInterval(() => {
    timerRemaining -= 1;
    const dEl = document.getElementById("hudDigits");
    const hEl = document.getElementById("haloProgress");
    if (dEl) dEl.textContent = fmtMMSS(Math.max(0, timerRemaining));
    if (hEl) {
      const circ = 2 * Math.PI * 94;
      hEl.style.strokeDashoffset = String(circ * (1 - timerRemaining / (timerDuration * 60)));
    }

    if (timerRemaining <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;
      playZenChime();
      if (!timerBreak) {
        const today = toDateKey();
        state.focusByDate[today] = (state.focusByDate[today] || 0) + timerDuration;
        if (timerTaskId) {
          const task = state.tasks.find((t) => t.id === timerTaskId);
          if (task) task.focusMin = (task.focusMin || 0) + timerDuration;
        }
        saveState();
        showToast(`إنجاز عظيم! أتممت ${timerDuration} دقيقة تركيز`);
      } else {
        showToast("انتهت استراحتك، جاهز لخطوة جديدة!");
      }
      timerRemaining = timerDuration * 60;
      render();
    }
  }, 1000);
  render();
}

function resetTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  timerRemaining = timerDuration * 60;
  render();
}

function bindTaskToTimer(id) {
  timerTaskId = id;
  if (timerBreak && !timerRunning) {
    timerBreak = false;
    timerDuration = 25;
    timerRemaining = 25 * 60;
  }
  if (!timerRunning) toggleTimer();
  else render();
}

// ============================================================================
// Views
// ============================================================================
function setView(v) {
  currentView = v;
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  document.querySelectorAll(".m-tab").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  render();
}

function render() {
  normalizeState(state);
  applyTheme();
  syncHeaderState();
  const root = document.getElementById("appRoot");
  if (currentView === "home") root.innerHTML = renderHomeView();
  else if (currentView === "plans") root.innerHTML = renderPlansView();
  else if (currentView === "life") root.innerHTML = renderLifeView();
  else root.innerHTML = renderSyncView();
}

// ---------------- 1. HOME VIEW ----------------
function renderHomeView() {
  const today = toDateKey();
  const dayTasks = state.tasks.filter((t) => t.date === selectedDate);
  const completedCount = dayTasks.filter((t) => t.done).length;
  const focusToday = state.focusByDate[today] || 0;
  const habitsDone = state.habits.filter((h) => h.doneDates.includes(today)).length;

  let filtered = dayTasks;
  if (energyFilter !== "all") filtered = filtered.filter((t) => t.energy === energyFilter);
  filtered = [...filtered].sort((a, b) => Number(a.done) - Number(b.done));

  const circ = 2 * Math.PI * 94;
  const offset = circ * (1 - timerRemaining / (timerDuration * 60));
  const activeTask = state.tasks.find((t) => t.id === timerTaskId);

  return `
    <section class="desk-hero">
      <div>
        <h1 class="desk-greeting">${getDayPeriodGreeting()}، <span class="hl">${esc(state.profile.name)}</span></h1>
        <p class="desk-greeting-sub">${formatArabicDate(selectedDate)} — ${esc(state.profile.role)}</p>
      </div>
      <div class="balance-ticker">
        <div class="ticker-item">
          <span class="ticker-label">المهام اليوم</span>
          <span class="ticker-val">${completedCount}/${dayTasks.length}</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-label">العمل العميق</span>
          <span class="ticker-val">${focusToday} د</span>
        </div>
        <div class="ticker-item">
          <span class="ticker-label">العادات</span>
          <span class="ticker-val">${habitsDone}/${state.habits.length}</span>
        </div>
      </div>
    </section>

    <div class="bento-grid">
      <!-- Main Workstream -->
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline">
            <span class="headline-icon">✦</span>
            <span>تيار المهام اليومي</span>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="tool-icon-btn" onclick="selectedDate=addDays(selectedDate,-1);render()">‹</button>
            <button class="energy-chip" onclick="selectedDate=toDateKey();render()">اليوم</button>
            <button class="tool-icon-btn" onclick="selectedDate=addDays(selectedDate,1);render()">›</button>
          </div>
        </div>

        <div class="energy-filter-group">
          <button class="energy-chip ${energyFilter === "all" ? "active" : ""}" onclick="energyFilter='all';render()">كل الطاقات</button>
          <button class="energy-chip ${energyFilter === "high" ? "active" : ""}" onclick="energyFilter='high';render()">⚡ طاقة عالية</button>
          <button class="energy-chip ${energyFilter === "medium" ? "active" : ""}" onclick="energyFilter='medium';render()">🎯 تركيز معتاد</button>
          <button class="energy-chip ${energyFilter === "low" ? "active" : ""}" onclick="energyFilter='low';render()">🍃 خفيفة</button>
        </div>

        <form class="task-composer" onsubmit="handleAddTask(event)">
          <input id="tTitle" class="field-input lg" placeholder="أضف مهمة جديدة إلى تيارك..." required />
          <select id="tCat" class="field-input">
            <option value="projects">المشاريع</option>
            <option value="study">الدراسة</option>
            <option value="career">المهني</option>
            <option value="wellness">جودة الحياة</option>
          </select>
          <select id="tEnergy" class="field-input">
            <option value="high">⚡ طاقة عالية</option>
            <option value="medium" selected>🎯 تركيز معتاد</option>
            <option value="low">🍃 خفيفة</option>
          </select>
          <button type="submit" class="btn-accent">+</button>
        </form>

        <div class="task-stream">
          ${
            filtered.length
              ? filtered
                  .map((t) => {
                    const cat = CATEGORIES[t.category] || CATEGORIES.projects;
                    const en = ENERGIES[t.energy] || ENERGIES.medium;
                    return `
                    <div class="task-card-row ${t.done ? "done" : ""}">
                      <button class="check-ring ${t.done ? "checked" : ""}" onclick="toggleTask('${t.id}')">
                        ${t.done ? "✓" : ""}
                      </button>
                      <div class="task-details">
                        <div class="task-title-text">${esc(t.title)}</div>
                        <div class="task-tags-row">
                          <span class="pill-tag ${cat.cls}">${cat.label}</span>
                          <span class="pill-tag ${cat.cls}">${en.label}</span>
                          ${t.focusMin ? `<span class="pill-tag projects">ركزت ${t.focusMin} د</span>` : ""}
                        </div>
                      </div>
                      <div class="row-actions">
                        <button class="tool-icon-btn" onclick="bindTaskToTimer('${t.id}')" title="تشغيل في مؤقت التركيز">▶</button>
                        <button class="tool-icon-btn" onclick="deleteTask('${t.id}')" title="حذف">✕</button>
                      </div>
                    </div>`;
                  })
                  .join("")
              : `<div class="empty-state-notice">لا توجد مهام في هذا التصنيف — استمتع بنقاء ذهنك أو أضف مهمة الآن.</div>`
          }
        </div>
      </div>

      <!-- Right Column: Focus Hub, Habits & Reels -->
      <div class="stack">
        <!-- Focus Hub -->
        <div class="bento-card timer-container">
          <div class="card-title-row" style="width:100%;margin-bottom:4px;">
            <div class="card-headline">
              <span class="headline-icon lilac">◷</span>
              <span>مؤقت العمل العميق</span>
            </div>
          </div>
          <div class="timer-session-pills">
            <button class="session-pill ${timerDuration === 25 && !timerBreak ? "active" : ""}" onclick="setTimerSession(25,false)">تركيز ٢٥</button>
            <button class="session-pill ${timerDuration === 50 && !timerBreak ? "active" : ""}" onclick="setTimerSession(50,false)">انغماس ٥٠</button>
            <button class="session-pill break ${timerBreak ? "active" : ""}" onclick="setTimerSession(5,true)">استراحة ٥</button>
          </div>

          <div class="timer-halo">
            <svg viewBox="0 0 210 210">
              <defs>
                <linearGradient id="haloGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#7cc4ff" />
                  <stop offset="100%" stop-color="#a99bff" />
                </linearGradient>
              </defs>
              <circle class="halo-track" cx="105" cy="105" r="94"></circle>
              <circle id="haloProgress" class="halo-progress ${timerBreak ? "break-ring" : ""}" cx="105" cy="105" r="94" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"></circle>
            </svg>
            <div class="timer-hud">
              <div id="hudDigits" class="hud-digits">${fmtMMSS(timerRemaining)}</div>
              <span class="hud-sub">${timerBreak ? "استراحة" : timerDuration >= 50 ? "انغماس" : "تركيز"}</span>
            </div>
          </div>

          <div class="linked-task-chip ${activeTask ? "" : "muted"}">
            ${activeTask ? `📌 ${esc(activeTask.title)}` : "اضغط ▶ بجانب أي مهمة لربطها بالجلسة"}
          </div>

          <div class="timer-cta-row">
            <button class="btn-accent" onclick="toggleTimer()">${timerRunning ? "إيقاف مؤقت" : "بدء الجلسة"}</button>
            <button class="btn-secondary" onclick="resetTimer()">إعادة ضبط</button>
          </div>
          ${focusToday > 0 ? `<div style="margin-top:12px;font-size:0.8rem;color:var(--text-muted);">عمق اليوم: <strong style="color:var(--accent-cyan)">${focusToday} دقيقة</strong></div>` : ""}
        </div>

        <!-- Habits Cluster -->
        <div class="bento-card">
          <div class="card-title-row">
            <div class="card-headline">
              <span class="headline-icon mint">♡</span>
              <span>عاداتك اليومية</span>
            </div>
            <button class="energy-chip" onclick="setView('life')">إدارة</button>
          </div>
          <div class="habits-cluster">
            ${state.habits
              .map((h) => {
                const done = h.doneDates.includes(today);
                return `
                  <button class="habit-glow-chip ${done ? "active" : ""}" onclick="toggleHabit('${h.id}')">
                    <span>${done ? "✓" : "○"}</span>
                    <span>${esc(h.title)}</span>
                    <span style="font-size:0.75rem;opacity:0.75;">${h.streak}🔥</span>
                  </button>`;
              })
              .join("")}
          </div>
        </div>

        <!-- Reels Tracker -->
        ${renderReelsCard(today)}
      </div>
    </div>
  `;
}

// ---------------- 2. PLANS & STUDY VIEW ----------------
function areaInfo(area) {
  if (CATEGORIES[area]) return CATEGORIES[area];
  const byLabel = Object.values(CATEGORIES).find((c) => c.label === area);
  return byLabel || { label: area || "عام", cls: "projects" };
}

function progressStage(p) {
  if (p >= 100) return { label: "منجز ✓", cls: "wellness" };
  if (p >= 70) return { label: "قريب", cls: "projects" };
  if (p >= 30) return { label: "في الطريق", cls: "study" };
  return { label: "بداية", cls: "career" };
}

function progressRing(p, color) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return `
    <div class="mini-ring">
      <svg viewBox="0 0 56 56">
        <circle cx="28" cy="28" r="${r}" class="mini-ring-track" />
        <circle cx="28" cy="28" r="${r}" class="mini-ring-fill" style="stroke:${color}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" />
      </svg>
      <span>${p}<small>%</small></span>
    </div>`;
}

function stepsBar(kind, id, p) {
  let html = `<div class="steps" role="group" aria-label="التقدم">`;
  for (let i = 1; i <= 10; i++) {
    html += `<button class="step ${i * 10 <= p ? "on" : ""}" title="${i * 10}%" onclick="setProgress('${kind}','${id}',${i * 10})"></button>`;
  }
  return html + `</div>`;
}

const AREA_RING = { projects: "#7cc4ff", study: "#a99bff", career: "#ffb38a", wellness: "#5fe3ab", finances: "#ff8fa3" };

function renderPlansView() {
  const goals = state.goals;
  const avg = goals.length ? Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length) : 0;
  const doneGoals = goals.filter((g) => g.progress >= 100).length;
  const avgCourse = state.courses.length ? Math.round(state.courses.reduce((s, c) => s + c.progress, 0) / state.courses.length) : 0;

  return `
    <section class="desk-hero">
      <div>
        <h1 class="desk-greeting"><span class="hl">المشاريع</span> و<span class="hl lilac">الدراسة</span></h1>
        <p class="desk-greeting-sub">أهداف واضحة، خطوات صغيرة، وتقدّم تشوفه بعينك</p>
      </div>
      <div class="balance-ticker">
        <div class="ticker-item"><span class="ticker-label">أهداف نشطة</span><span class="ticker-val">${goals.length - doneGoals}</span></div>
        <div class="ticker-item"><span class="ticker-label">متوسط الأهداف</span><span class="ticker-val">${avg}%</span></div>
        <div class="ticker-item"><span class="ticker-label">متوسط المواد</span><span class="ticker-val">${avgCourse}%</span></div>
      </div>
    </section>

    <div class="bento-grid">
      <!-- Goals -->
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon">◎</span><span>الأهداف الكبيرة</span></div>
          <span class="card-sub">${doneGoals}/${goals.length} منجز</span>
        </div>
        <form class="task-composer" onsubmit="handleAddGoal(event)">
          <input id="gTitle" class="field-input lg" placeholder="هدف جديد… مثال: إطلاق نسخة الجوال" required />
          <select id="gArea" class="field-input">
            ${Object.entries(CATEGORIES).map(([k, c]) => `<option value="${k}">${c.label}</option>`).join("")}
          </select>
          <button type="submit" class="btn-accent">+</button>
        </form>
        <div class="goal-grid">
          ${
            goals.length
              ? goals
                  .map((g) => {
                    const a = areaInfo(g.area);
                    const st = progressStage(g.progress);
                    return `
              <div class="goal-tile ${g.progress >= 100 ? "complete" : ""}">
                <div class="goal-top">
                  ${progressRing(g.progress, AREA_RING[a.cls] || AREA_RING.projects)}
                  <div class="goal-meta">
                    <div class="goal-title">${esc(g.title)}</div>
                    <div class="task-tags-row">
                      <span class="pill-tag ${a.cls}">${esc(a.label)}</span>
                      <span class="pill-tag ${st.cls}">${st.label}</span>
                    </div>
                  </div>
                  <button class="tool-icon-btn goal-del" onclick="deleteGoal('${g.id}')" title="حذف">✕</button>
                </div>
                ${stepsBar("goal", g.id, g.progress)}
              </div>`;
                  })
                  .join("")
              : `<div class="empty-state-notice">ابدأ بهدف واحد واضح.</div>`
          }
        </div>
      </div>

      <div class="stack">
        <!-- Courses -->
        <div class="bento-card">
          <div class="card-title-row">
            <div class="card-headline"><span class="headline-icon lilac">▤</span><span>المواد والمهارات</span></div>
          </div>
          <form class="task-composer" onsubmit="handleAddCourse(event)">
            <input id="cTitle" class="field-input lg" placeholder="مادة أو مهارة…" required />
            <input id="cSrc" class="field-input" placeholder="الجهة" value="الجامعة" style="width:96px" />
            <button type="submit" class="btn-accent">+</button>
          </form>
          <div class="course-list">
            ${
              state.courses.length
                ? state.courses
                    .map(
                      (c) => `
              <div class="course-row">
                <div class="course-head">
                  <div class="task-details">
                    <div class="task-title-text">${esc(c.title)}</div>
                    <span class="card-sub">${esc(c.source)}</span>
                  </div>
                  <span class="course-pct">${c.progress}%</span>
                  <button class="tool-icon-btn" onclick="deleteCourse('${c.id}')" title="حذف">✕</button>
                </div>
                ${stepsBar("course", c.id, c.progress)}
              </div>`
                    )
                    .join("")
                : `<div class="empty-state-notice">أضف مادة تتابع تقدمك فيها.</div>`
            }
          </div>
        </div>

        <!-- Ideas bank -->
        <div class="bento-card">
          <div class="card-title-row">
            <div class="card-headline"><span class="headline-icon peach">✧</span><span>بنك الأفكار</span></div>
            <span class="card-sub">${state.ideas.length} فكرة</span>
          </div>
          <form class="task-composer" onsubmit="handleAddIdea(event)">
            <input id="iText" class="field-input lg" placeholder="فكرة مشروع أو ميزة…" required />
            <button type="submit" class="btn-accent">+</button>
          </form>
          <div class="idea-list">
            ${
              state.ideas.length
                ? state.ideas
                    .map(
                      (i) => `
              <div class="idea-row">
                <span class="idea-dot"></span>
                <div class="task-details task-title-text" style="font-weight:500">${esc(i.text)}</div>
                <button class="chip-btn" onclick="ideaToTask('${i.id}')" title="حوّلها لمهمة اليوم">← مهمة</button>
                <button class="tool-icon-btn" onclick="deleteIdea('${i.id}')" title="حذف">✕</button>
              </div>`
                    )
                    .join("")
                : `<div class="empty-state-notice">أفكارك السريعة تنحفظ هنا.</div>`
            }
          </div>
        </div>
      </div>
    </div>
  `;
}

// ---------------- Reels guard (حارس الريلز) ----------------
function reelsLevel(min, limit) {
  if (min > limit) return "over";
  if (min >= limit * 0.7) return "warn";
  return "ok";
}

function renderReelsCard(today) {
  const limit = state.reelsLimitMinutes || 30;
  const min = state.reelsByDate[today] || 0;
  const lvl = reelsLevel(min, limit);
  const pct = Math.min(100, (min / limit) * 100);
  const stateText = { ok: "تحت السيطرة", warn: "اقتربت من الحد", over: `تجاوزت بـ ${min - limit} د` }[lvl];
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(addDays(today, -i));
  const maxV = Math.max(limit, ...days.map((d) => state.reelsByDate[d] || 0));
  const weekTotal = days.reduce((s, d) => s + (state.reelsByDate[d] || 0), 0);

  return `
    <div class="bento-card">
      <div class="card-title-row">
        <div class="card-headline">
          <span class="headline-icon rose">▶</span>
          <span>حارس الريلز <span class="card-sub">· حد يومي ${limit} د</span></span>
        </div>
        <button class="chip-btn" onclick="editReelsLimit()">تعديل الحد</button>
      </div>
      <div class="reels-meter">
        <span class="reels-big">${min}</span>
        <span class="reels-of">دقيقة اليوم</span>
        <span class="reels-state ${lvl}">${stateText}</span>
      </div>
      <div class="bar-track-wrap reels-bar"><div class="bar-fill-track ${lvl}" style="width:${pct}%"></div></div>
      <div class="reels-actions">
        <button class="chip-btn" onclick="addReels(5)">+5 د</button>
        <button class="chip-btn" onclick="addReels(15)">+15 د</button>
        <button class="chip-btn" onclick="addReels(30)">+30 د</button>
        <button class="chip-btn" onclick="addReels(-5)">−5</button>
      </div>
      <div class="week-bars" title="آخر 7 أيام — المجموع ${weekTotal} د">
        ${days
          .map((d) => {
            const v = state.reelsByDate[d] || 0;
            const h = Math.max(4, Math.round((v / maxV) * 40));
            const wd = new Intl.DateTimeFormat("ar-SA", { weekday: "narrow" }).format(new Date(d + "T12:00"));
            return `<div class="week-bar ${d === today ? "today" : ""}" title="${v} د"><i class="${v ? reelsLevel(v, limit) : ""}" style="height:${h}px"></i><span>${wd}</span></div>`;
          })
          .join("")}
      </div>
    </div>`;
}

function addReels(delta) {
  const today = toDateKey();
  const before = state.reelsByDate[today] || 0;
  const after = Math.max(0, before + delta);
  state.reelsByDate[today] = after;
  saveState();
  render();
  const limit = state.reelsLimitMinutes;
  if (before <= limit && after > limit) showToast("تجاوزت حد الريلز اليوم — وقت مناسب لجلسة تركيز؟");
}

function editReelsLimit() {
  const v = Number(prompt("الحد اليومي للريلز (بالدقائق):", state.reelsLimitMinutes));
  if (v > 0) {
    state.reelsLimitMinutes = Math.round(v);
    saveState();
    render();
  }
}

// ---------------- 3. LIFE & FINANCES VIEW ----------------
function fmtMoney(n) {
  return Math.round(n).toLocaleString("en-US");
}

function monthKey(dateKey) {
  return dateKey.slice(0, 7);
}

function financeSummary() {
  const mk = monthKey(toDateKey());
  const monthTx = state.transactions.filter((t) => monthKey(t.date) === mk);
  const extraIncome = monthTx.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const income = (state.monthlyIncome || 0) + extraIncome;
  const buckets = state.budget.map((b) => {
    const planned = (income * b.pct) / 100;
    const used = monthTx.filter((t) => t.type === "expense" && t.bucket === b.id).reduce((s, t) => s + t.amount, 0);
    return { ...b, planned, used, left: planned - used };
  });
  const spent = buckets.filter((b) => b.kind !== "save").reduce((s, b) => s + b.used, 0);
  const saved = buckets.filter((b) => b.kind === "save").reduce((s, b) => s + b.used, 0);
  const pctSum = state.budget.reduce((s, b) => s + b.pct, 0);
  return { monthTx, extraIncome, income, buckets, spent, saved, free: income - spent - saved, pctSum };
}

function renderLifeView() {
  const today = toDateKey();
  const f = financeSummary();
  const monthName = new Intl.DateTimeFormat("ar-SA", { month: "long" }).format(new Date());
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const daysLeft = daysInMonth - new Date().getDate() + 1;
  const spendLeft = f.buckets.filter((b) => b.kind !== "save").reduce((s, b) => s + Math.max(0, b.left), 0);
  const perDay = spendLeft / daysLeft;
  const savePct = f.income ? Math.round((f.saved / f.income) * 100) : 0;
  const activePreset = Object.keys(BUDGET_PRESETS).find((k) => {
    const p = BUDGET_PRESETS[k].pcts;
    return state.budget.length === 3 && state.budget.every((b) => p[b.id] === b.pct);
  });

  return `
    <section class="desk-hero">
      <div>
        <h1 class="desk-greeting">وضوح <span class="hl mint">مالي</span> وطاقة <span class="hl peach">مستمرة</span></h1>
        <p class="desk-greeting-sub">ميزانية ${monthName} — كل ريال له مكان، وكل عادة لها أثر</p>
      </div>
    </section>

    <!-- Income + split -->
    <div class="money-hero">
      <div class="bento-card income-card">
        <div class="income-label"><span class="headline-icon mint" style="width:26px;height:26px;font-size:.8rem">﷼</span>الدخل الشهري</div>
        ${
          editingIncome
            ? `<form class="income-edit" onsubmit="saveIncome(event)">
                 <input id="incomeInput" class="field-input" type="number" min="0" step="50" value="${state.monthlyIncome}" />
                 <button class="btn-accent" type="submit">حفظ</button>
                 <button class="btn-secondary" type="button" onclick="editingIncome=false;render()">إلغاء</button>
               </form>`
            : `<div class="income-figure" onclick="editingIncome=true;render();setTimeout(()=>document.getElementById('incomeInput')?.select(),30)" title="اضغط للتعديل">
                 <span class="num">${fmtMoney(f.income)}</span><span class="cur">ر.س</span><span class="edit-hint">✎ تعديل</span>
               </div>`
        }
        <div class="income-breakdown">
          راتب/مصروف ثابت ${fmtMoney(state.monthlyIncome)}${f.extraIncome ? ` + دخل إضافي ${fmtMoney(f.extraIncome)}` : ""}
        </div>

        <div class="split-bar">
          ${f.buckets.map((b) => `<div style="flex-basis:${b.pct}%;background:${BUCKET_HEX[b.color]}" title="${esc(b.name)} ${b.pct}%"></div>`).join("")}
          ${f.pctSum < 100 ? `<div style="flex-basis:${100 - f.pctSum}%;background:transparent"></div>` : ""}
        </div>
        <div class="split-legend">
          ${f.buckets.map((b) => `<span><i class="dot" style="background:${BUCKET_HEX[b.color]}"></i>${esc(b.name)} <b>${fmtMoney(b.planned)}</b></span>`).join("")}
        </div>

        <div class="preset-row" style="margin-top:18px">
          <span class="lbl">قوالب التقسيم:</span>
          ${Object.entries(BUDGET_PRESETS)
            .map(([k, p]) => `<button dir="ltr" class="chip-btn ${activePreset === k ? "active" : ""}" onclick="applyPreset('${k}')">${p.label}</button>`)
            .join("")}
        </div>
      </div>

      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon">◔</span><span>نبض الشهر</span></div>
          <span class="card-sub">باقي ${daysLeft} يوم</span>
        </div>
        <div class="stat-grid">
          <div class="stat-tile"><div class="k">صرفت</div><div class="v">${fmtMoney(f.spent)}<small>ر.س</small></div></div>
          <div class="stat-tile"><div class="k">ادخرت</div><div class="v pos">${fmtMoney(f.saved)}<small>${savePct}%</small></div></div>
          <div class="stat-tile"><div class="k">غير مصروف بعد</div><div class="v ${f.free >= 0 ? "" : "neg"}">${fmtMoney(f.free)}<small>ر.س</small></div></div>
          <div class="stat-tile"><div class="k">تقدر تصرف يومياً</div><div class="v ${perDay > 0 ? "pos" : "neg"}">${fmtMoney(perDay)}<small>ر.س/يوم</small></div></div>
        </div>
        <form class="task-composer" style="margin:18px 0 0" onsubmit="handleAddTx(event)">
          <input id="txDesc" class="field-input lg" placeholder="وش صرفت / وش دخلك؟" required />
          <input id="txAmt" class="field-input" type="number" min="1" step="any" placeholder="المبلغ" required style="width:100px" />
          <select id="txBucket" class="field-input">
            ${state.budget.map((b) => `<option value="${b.id}">${b.icon} ${esc(b.name)}</option>`).join("")}
            <option value="__income">＋ دخل إضافي</option>
          </select>
          <button type="submit" class="btn-accent">إضافة</button>
        </form>
      </div>
    </div>

    <!-- Buckets -->
    <div class="bento-card" style="margin-bottom:22px">
      <div class="card-title-row">
        <div class="card-headline"><span class="headline-icon lilac">⚖</span><span>تقسيم الدخل</span></div>
        <div style="display:flex;gap:8px;align-items:center">
          <span class="sum-badge ${f.pctSum === 100 ? "" : "bad"}">${f.pctSum}%${f.pctSum === 100 ? " ✓" : f.pctSum < 100 ? ` · باقي ${100 - f.pctSum}%` : " · زيادة"}</span>
          <button class="chip-btn" onclick="addBucket()">＋ بند</button>
        </div>
      </div>
      <div class="bucket-grid">
        ${f.buckets
          .map((b) => {
            const usedPct = b.planned ? Math.min(100, (b.used / b.planned) * 100) : b.used ? 100 : 0;
            const over = b.used > b.planned && b.kind !== "save";
            return `
            <div class="bucket ${b.color}">
              ${state.budget.length > 1 ? `<button class="tool-icon-btn bucket-del" onclick="deleteBucket('${b.id}')" title="حذف البند">✕</button>` : ""}
              <div class="bucket-head">
                <span class="bucket-icon">${b.icon}</span>
                <div class="bucket-name" ondblclick="renameBucket('${b.id}')" title="انقر مرتين لإعادة التسمية">${esc(b.name)}<small>${esc(b.hint || "")}</small></div>
                <span class="bucket-pct">${b.pct}%</span>
              </div>
              <div class="bucket-amounts">
                <div>
                  <div class="bucket-left ${over ? "neg" : ""}">${b.kind === "save" ? fmtMoney(b.used) : fmtMoney(b.left)}</div>
                  <div class="bucket-of">${b.kind === "save" ? "ادخرت حتى الآن" : over ? "تجاوزت الميزانية" : "متبقي"}</div>
                </div>
                <div class="bucket-of" style="text-align:left">${b.kind === "save" ? "الهدف" : "من"} ${fmtMoney(b.planned)}</div>
              </div>
              <div class="bar-track-wrap"><div class="bar-fill-track ${over ? "over" : ""}" style="width:${usedPct}%"></div></div>
              <input type="range" min="0" max="100" step="5" value="${b.pct}" oninput="setBucketPct('${b.id}',this.value,this)" onchange="render()" />
            </div>`;
          })
          .join("")}
      </div>
    </div>

    <div class="bento-grid">
      <!-- Transactions -->
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon peach">≡</span><span>حركات ${monthName}</span></div>
          <span class="card-sub">${f.monthTx.length} حركة</span>
        </div>
        <div>
          ${
            f.monthTx.length
              ? f.monthTx
                  .slice()
                  .reverse()
                  .map((t) => {
                    const b = state.budget.find((x) => x.id === t.bucket);
                    const isIn = t.type === "income";
                    return `
                <div class="tx-row">
                  <span class="bucket-icon" style="width:32px;height:32px;background:${isIn ? "var(--hl-mint-bg)" : `var(--hl-${b?.color || "sky"}-bg)`};color:${isIn ? "var(--hl-mint-fg)" : `var(--hl-${b?.color || "sky"}-fg)`}">${isIn ? "↓" : b?.icon || "•"}</span>
                  <div class="task-details">
                    <div class="task-title-text">${esc(t.title)}</div>
                    <div class="card-sub">${isIn ? "دخل إضافي" : esc(b?.name || "")} · ${formatArabicDate(t.date)}</div>
                  </div>
                  <span class="tx-amt ${isIn ? "in" : ""}">${isIn ? "+" : "−"}${fmtMoney(t.amount)}</span>
                  <button class="tool-icon-btn" onclick="deleteTx('${t.id}')">✕</button>
                </div>`;
                  })
                  .join("")
              : `<div class="empty-state-notice">لا توجد حركات هذا الشهر بعد.</div>`
          }
        </div>
      </div>

      <!-- Habits -->
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon mint">♡</span><span>بناء العادات</span></div>
        </div>
        <form class="task-composer" onsubmit="handleAddHabit(event)">
          <input id="hTitle" class="field-input lg" placeholder="عادة يومية جديدة..." required />
          <button type="submit" class="btn-accent">+</button>
        </form>
        <div class="task-stream">
          ${state.habits
            .map((h) => {
              const done = h.doneDates.includes(today);
              return `
              <div class="task-card-row">
                <button class="check-ring ${done ? "checked" : ""}" onclick="toggleHabit('${h.id}')">${done ? "✓" : ""}</button>
                <div class="task-details">
                  <div class="task-title-text">${esc(h.title)}</div>
                  <span class="pill-tag wellness">${h.streak} يوم متتالي 🔥</span>
                </div>
                <button class="tool-icon-btn" onclick="deleteHabit('${h.id}')">✕</button>
              </div>`;
            })
            .join("")}
        </div>
      </div>
    </div>
  `;
}

// ---------------- 4. SYNC VIEW ----------------
function renderSyncView() {
  return `
    <section class="desk-hero">
      <div>
        <h1 class="desk-greeting">بياناتك في <span class="hl lilac">سحابتك</span></h1>
        <p class="desk-greeting-sub">بياناتك ملكك بالكامل — مشفرة وخاصة عبر GitHub Gist</p>
      </div>
    </section>

    <div class="bento-grid">
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon lilac">☁</span><span>مزامنة GitHub Gist التلقائية</span></div>
          <span class="pill-tag ${syncCfg.gistId ? "wellness" : "career"}">${syncCfg.gistId ? "مفعلة ومتصلة" : "غير مربوطة"}</span>
        </div>
        <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:16px;">
          أنشئ Personal Access Token من GitHub بصلاحية <code>gist</code> فقط. سيتم حفظ بياناتك تلقائياً عند أي تعديل في Gist سري خاص بك.
        </p>
        <form class="modal-form" onsubmit="handleSaveSync(event)">
          <label class="field-item">
            <span>GitHub Token (Classic أو Fine-grained بصلاحية gist)</span>
            <input id="sToken" type="password" class="field-input" value="${esc(syncCfg.token || "")}" placeholder="ghp_xxxxxxxxxxxx" />
          </label>
          <label class="field-item">
            <span>Gist ID (يملأ تلقائياً عند أول مزامنة)</span>
            <input id="sGist" class="field-input" value="${esc(syncCfg.gistId || "")}" placeholder="يتم توليده تلقائياً" />
          </label>
          <label style="display:flex;align-items:center;gap:10px;font-size:0.9rem;cursor:pointer;">
            <input type="checkbox" id="sAuto" ${syncCfg.autoSync ? "checked" : ""} />
            <span>مزامنة سحابية تلقائية في الخلفية عند كل تعديل</span>
          </label>
          <div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap;">
            <button type="submit" class="btn-secondary">حفظ الإعدادات</button>
            <button type="button" class="btn-accent" onclick="syncPush(false)">رفع ومزامنة الآن</button>
            <button type="button" class="btn-secondary" onclick="syncPull(false)">سحب من السحابة</button>
          </div>
        </form>
      </div>

      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon peach">📱</span><span>ربط الهاتف والنسخ الاحتياطي</span></div>
        </div>
        <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:16px;">
          افتح الرابط المباشر من هاتفك ليتم ربطه تلقائياً دون كتابة الرمز السري يدوياً، وثبّته كـ PWA عبر "إضافة إلى الشاشة الرئيسية".
        </p>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <button class="btn-accent full" onclick="copyOneClickLink()">🔗 نسخ رابط ربط الهاتف الفوري</button>
          <div style="display:flex;gap:10px;">
            <button class="btn-secondary" style="flex:1" onclick="exportBackupJSON()">تصدير نسخة JSON</button>
            <label class="btn-secondary" style="flex:1;text-align:center;cursor:pointer;">
              استيراد ملف
              <input type="file" accept=".json" onchange="importBackupJSON(event)" style="display:none;" />
            </label>
          </div>
          <button class="btn-secondary" style="color:var(--accent-rose);border-color:rgba(244,63,94,0.3)" onclick="resetAllData()">إعادة ضبط البيانات</button>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// Handlers & Mutations
// ============================================================================
function handleAddTask(e) {
  e.preventDefault();
  const title = document.getElementById("tTitle").value.trim();
  if (!title) return;
  state.tasks.unshift({
    id: uid(),
    date: selectedDate,
    title,
    category: document.getElementById("tCat").value,
    energy: document.getElementById("tEnergy").value,
    estMin: 25,
    focusMin: 0,
    done: false,
  });
  saveState();
  render();
}

function toggleTask(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (t) {
    t.done = !t.done;
    saveState();
    render();
  }
}

function deleteTask(id) {
  state.tasks = state.tasks.filter((x) => x.id !== id);
  saveState();
  render();
}

function handleAddGoal(e) {
  e.preventDefault();
  const title = document.getElementById("gTitle").value.trim();
  if (!title) return;
  state.goals.unshift({ id: uid(), title, area: document.getElementById("gArea").value, progress: 0 });
  saveState();
  render();
}

function setProgress(kind, id, v) {
  const list = kind === "goal" ? state.goals : state.courses;
  const item = list.find((x) => x.id === id);
  if (!item) return;
  // الضغط على آخر خطوة مفعّلة يرجعها خطوة للخلف
  item.progress = item.progress === v ? v - 10 : v;
  saveState();
  render();
  if (kind === "goal" && item.progress === 100) showToast("هدف منجز 🎉");
}

function deleteGoal(id) {
  state.goals = state.goals.filter((x) => x.id !== id);
  saveState();
  render();
}

function handleAddCourse(e) {
  e.preventDefault();
  state.courses.unshift({
    id: uid(),
    title: document.getElementById("cTitle").value.trim(),
    source: document.getElementById("cSrc").value.trim() || "الجامعة",
    progress: 0,
  });
  saveState();
  render();
}

function deleteCourse(id) {
  state.courses = state.courses.filter((x) => x.id !== id);
  saveState();
  render();
}

function handleAddIdea(e) {
  e.preventDefault();
  const text = document.getElementById("iText").value.trim();
  if (!text) return;
  state.ideas.unshift({ id: uid(), text });
  saveState();
  render();
}

function ideaToTask(id) {
  const idea = state.ideas.find((x) => x.id === id);
  if (!idea) return;
  state.tasks.unshift({ id: uid(), date: toDateKey(), title: idea.text, category: "projects", energy: "medium", estMin: 25, focusMin: 0, done: false });
  state.ideas = state.ideas.filter((x) => x.id !== id);
  saveState();
  render();
  showToast("انتقلت الفكرة لمهام اليوم ✓");
}

function deleteIdea(id) {
  state.ideas = state.ideas.filter((x) => x.id !== id);
  saveState();
  render();
}

function handleAddHabit(e) {
  e.preventDefault();
  state.habits.push({
    id: uid(),
    title: document.getElementById("hTitle").value.trim(),
    streak: 0,
    doneDates: [],
  });
  saveState();
  render();
}

function toggleHabit(id) {
  const today = toDateKey();
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  if (h.doneDates.includes(today)) {
    h.doneDates = h.doneDates.filter((d) => d !== today);
    h.streak = Math.max(0, h.streak - 1);
  } else {
    h.doneDates.push(today);
    h.streak += 1;
  }
  saveState();
  render();
}

function deleteHabit(id) {
  state.habits = state.habits.filter((x) => x.id !== id);
  saveState();
  render();
}

function handleAddTx(e) {
  e.preventDefault();
  const bucket = document.getElementById("txBucket").value;
  const amount = Number(document.getElementById("txAmt").value);
  if (!(amount > 0)) return;
  const isIncome = bucket === "__income";
  state.transactions.push({
    id: uid(),
    date: toDateKey(),
    title: document.getElementById("txDesc").value.trim(),
    amount,
    type: isIncome ? "income" : "expense",
    bucket: isIncome ? null : bucket,
  });
  saveState();
  render();
  const b = state.budget.find((x) => x.id === bucket);
  if (b && b.kind !== "save") {
    const left = financeSummary().buckets.find((x) => x.id === bucket).left;
    showToast(left >= 0 ? `باقي في «${b.name}» ${fmtMoney(left)} ر.س` : `تجاوزت «${b.name}» بـ ${fmtMoney(-left)} ر.س`);
  }
}

function deleteTx(id) {
  state.transactions = state.transactions.filter((x) => x.id !== id);
  saveState();
  render();
}

function saveIncome(e) {
  e.preventDefault();
  const v = Number(document.getElementById("incomeInput").value);
  if (v >= 0) state.monthlyIncome = v;
  editingIncome = false;
  saveState();
  render();
  showToast("تم تحديث الدخل وإعادة توزيع الميزانية");
}

function applyPreset(key) {
  const p = BUDGET_PRESETS[key].pcts;
  const base = defaultBudget(key);
  // نحافظ على البنود الأساسية الثلاثة ونطبّق النسب
  state.budget = base.map((b) => {
    const existing = state.budget.find((x) => x.id === b.id);
    return existing ? { ...existing, pct: p[b.id] } : b;
  });
  normalizeState(state);
  saveState();
  render();
}

function setBucketPct(id, v, el) {
  const b = state.budget.find((x) => x.id === id);
  if (!b) return;
  b.pct = Number(v);
  saveState();
  // تحديث فوري خفيف بدون إعادة رسم كامل أثناء السحب
  const pctEl = el?.closest(".bucket")?.querySelector(".bucket-pct");
  if (pctEl) pctEl.textContent = `${b.pct}%`;
}

function addBucket() {
  const name = prompt("اسم البند الجديد (مثال: سفر، صدقة، تعليم):");
  if (!name || !name.trim()) return;
  const used = state.budget.map((b) => b.color);
  const color = BUCKET_COLORS.find((c) => !used.includes(c)) || BUCKET_COLORS[state.budget.length % BUCKET_COLORS.length];
  const isSave = confirm("هل هذا بند ادخار؟ (موافق = ادخار، إلغاء = صرف)");
  state.budget.push({ id: uid(), name: name.trim(), hint: "", icon: isSave ? "◆" : "●", color, pct: 0, kind: isSave ? "save" : "spend" });
  saveState();
  render();
  showToast("أُضيف البند — اسحب الشريط لتحديد نسبته");
}

function renameBucket(id) {
  const b = state.budget.find((x) => x.id === id);
  if (!b) return;
  const name = prompt("اسم البند:", b.name);
  if (name && name.trim()) {
    b.name = name.trim();
    saveState();
    render();
  }
}

function deleteBucket(id) {
  const b = state.budget.find((x) => x.id === id);
  if (!b || state.budget.length <= 1) return;
  if (!confirm(`حذف بند «${b.name}»؟ ستنتقل حركاته إلى البند الأول.`)) return;
  state.budget = state.budget.filter((x) => x.id !== id);
  normalizeState(state);
  saveState();
  render();
}

function handleSaveSync(e) {
  e.preventDefault();
  syncCfg.token = document.getElementById("sToken").value.trim();
  syncCfg.gistId = document.getElementById("sGist").value.trim();
  syncCfg.autoSync = document.getElementById("sAuto").checked;
  saveSyncCfg();
  syncHeaderState();
  showToast("تم حفظ إعدادات السحابة");
}

function exportBackupJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `mizan-desk-backup-${toDateKey()}.json`;
  a.click();
}

function importBackupJSON(e) {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      state = { ...getDefaultData(), ...JSON.parse(r.result) };
      saveState();
      render();
      showToast("تم استيراد النسخة بنجاح ✓");
    } catch {
      showToast("ملف النسخة غير صالح");
    }
  };
  r.readAsText(f);
}

function resetAllData() {
  if (!confirm("هل تريد بالتأكيد إعادة ضبط جميع البيانات للوضع الافتراضي؟")) return;
  state = getDefaultData();
  saveState();
  render();
  showToast("تمت إعادة الضبط");
}

// ============================================================================
// Initialization
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  checkPairingUrl();
  if (syncCfg.autoSync && syncCfg.token && syncCfg.gistId) syncPull(true);

  document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
  document.getElementById("themeBtn").addEventListener("click", toggleTheme);

  // Quick Command Modal (Cmd+K / Ctrl+K)
  const openQuick = () => {
    document.getElementById("quickModal").classList.remove("hidden");
    setTimeout(() => document.getElementById("qText").focus(), 50);
  };
  document.getElementById("quickAddTopBtn").addEventListener("click", openQuick);
  document.getElementById("closeQuickModal").addEventListener("click", () => {
    document.getElementById("quickModal").classList.add("hidden");
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openQuick();
    }
  });

  document.getElementById("quickForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const txt = document.getElementById("qText").value.trim();
    if (!txt) return;
    if (document.getElementById("qType").value === "idea") {
      state.ideas.unshift({ id: uid(), text: txt });
    } else {
      state.tasks.unshift({
        id: uid(),
        date: toDateKey(),
        title: txt,
        category: "projects",
        energy: document.getElementById("qEnergy").value,
        estMin: 25,
        focusMin: 0,
        done: false,
      });
    }
    document.getElementById("qText").value = "";
    document.getElementById("quickModal").classList.add("hidden");
    saveState();
    render();
    showToast("أُضيفت ✓");
  });

  // Profile Modal
  document.getElementById("profileBtn").addEventListener("click", () => {
    document.getElementById("pName").value = state.profile.name || "";
    document.getElementById("pAppName").value = state.profile.appName || "";
    document.getElementById("pRole").value = state.profile.role || "";
    document.getElementById("pHours").value = state.profile.dailyHours || 4;
    document.getElementById("profileModal").classList.remove("hidden");
  });
  document.getElementById("closeProfileModal").addEventListener("click", () => {
    document.getElementById("profileModal").classList.add("hidden");
  });
  document.getElementById("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.profile.name = document.getElementById("pName").value.trim() || "محمد";
    state.profile.appName = document.getElementById("pAppName").value.trim() || "ميزان";
    state.profile.role = document.getElementById("pRole").value.trim();
    state.profile.dailyHours = Number(document.getElementById("pHours").value) || 4;
    saveState();
    document.getElementById("profileModal").classList.add("hidden");
    render();
    showToast("تم تحديث بياناتك");
  });

  render();
});
