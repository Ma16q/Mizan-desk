// ============================================================================
// مكتب ميزان (Mizan Desk) — الفلسفة والتفاعل
// مستلهم من النظم الحديثة (Nasaq / Linear) للتوازن والعمل العميق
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
      appName: "مكتب ميزان",
      role: "هندسة برمجيات & بناء منتجات رقمية",
      dailyHours: 4,
    },
    tasks: [
      { id: uid(), date: today, title: "تطوير الواجهة الأمامية لمشروع Mizan Desk", category: "projects", energy: "high", estMin: 50, focusMin: 25, done: false },
      { id: uid(), date: today, title: "مراجعة تلخيص الحوسبة المتوازية للأسبوع", category: "study", energy: "medium", estMin: 30, focusMin: 0, done: false },
      { id: uid(), date: today, title: "أذكار المساء ومشي خفيف 20 دقيقة", category: "wellness", energy: "low", estMin: 20, focusMin: 0, done: true },
    ],
    ideas: [
      { id: uid(), text: "ربط التطبيق بـ PWA على الهاتف وإضافته للشاشة الرئيسية" },
      { id: uid(), text: "تخصيص ساعة ذهبية صباحية بدون مشتتات" },
    ],
    focusByDate: { [today]: 25 },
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
    transactions: [
      { id: uid(), title: "مكافأة جامعية / دخل", amount: 2500, type: "income" },
      { id: uid(), title: "اشتراكات تقنية وكتب", amount: 95, type: "expense" },
      { id: uid(), title: "قهوة ومصروف يومي", amount: 40, type: "expense" },
    ],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...getDefaultData(), ...JSON.parse(raw) } : getDefaultData();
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
  const appName = state.profile.appName || "مكتب ميزان";
  document.title = `${appName} (Beta) — مساحتك الشخصية`;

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
      if (!silent) showToast("تم تحديث مكتبك من السحابة ✓");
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

function setTimerDuration(min) {
  if (timerRunning) return;
  timerDuration = min;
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
      if (timerDuration !== 5) {
        const today = toDateKey();
        state.focusByDate[today] = (state.focusByDate[today] || 0) + timerDuration;
        if (timerTaskId) {
          const task = state.tasks.find((t) => t.id === timerTaskId);
          if (task) task.focusMin = (task.focusMin || 0) + timerDuration;
        }
        saveState();
        showToast(`إنجاز عظيم! أتممت ${timerDuration} دقيقة تركيز`);
      } else {
        showToast("انتهت استراحتك، جاهز لخطوة جديدة في مكتبك!");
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
  if (timerDuration === 5) {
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
        <h1 class="desk-greeting">${getDayPeriodGreeting()}، ${esc(state.profile.name)}</h1>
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
          <input id="tTitle" class="nasaq-input lg" placeholder="أضف مهمة جديدة إلى تيارك..." required />
          <select id="tCat" class="nasaq-input">
            <option value="projects">المشاريع</option>
            <option value="study">الدراسة</option>
            <option value="career">المهني</option>
            <option value="wellness">جودة الحياة</option>
          </select>
          <select id="tEnergy" class="nasaq-input">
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

      <!-- Right Column: Focus Hub & Daily Habits -->
      <div style="display:flex;flex-direction:column;gap:24px;">
        <!-- Focus Hub -->
        <div class="bento-card timer-container">
          <div class="card-title-row" style="width:100%;margin-bottom:10px;">
            <div class="card-headline">
              <span class="headline-icon">⏱</span>
              <span>مؤقت العمل العميق</span>
            </div>
            <div class="timer-modes-bar">
              <button class="timer-mode-btn ${timerDuration === 25 ? "active" : ""}" onclick="setTimerDuration(25)">25 د</button>
              <button class="timer-mode-btn ${timerDuration === 50 ? "active" : ""}" onclick="setTimerDuration(50)">50 د</button>
              <button class="timer-mode-btn ${timerDuration === 5 ? "active" : ""}" onclick="setTimerDuration(5)">5 د</button>
            </div>
          </div>

          <div class="timer-halo">
            <svg viewBox="0 0 210 210">
              <circle class="halo-track" cx="105" cy="105" r="94"></circle>
              <circle id="haloProgress" class="halo-progress" cx="105" cy="105" r="94" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"></circle>
            </svg>
            <div class="timer-hud">
              <div id="hudDigits" class="hud-digits">${fmtMMSS(timerRemaining)}</div>
              <span class="hud-sub">${timerDuration === 5 ? "استراحة شحن" : "جلسة تدفق"}</span>
            </div>
          </div>

          <div class="linked-task-chip">
            ${activeTask ? `📌 مهمة مرتبطة: ${esc(activeTask.title)}` : "جلسة تركيز عامة"}
          </div>

          <div class="timer-cta-row">
            <button class="btn-accent" onclick="toggleTimer()">${timerRunning ? "إيقاف مؤقت" : "بدء الجلسة"}</button>
            <button class="btn-secondary" onclick="resetTimer()">إعادة ضبط</button>
          </div>
        </div>

        <!-- Habits Cluster -->
        <div class="bento-card">
          <div class="card-title-row">
            <div class="card-headline">
              <span class="headline-icon">♡</span>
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
      </div>
    </div>
  `;
}

// ---------------- 2. PLANS & STUDY VIEW ----------------
function renderPlansView() {
  return `
    <section class="desk-hero">
      <div>
        <h1 class="desk-greeting">المشاريع والدراسة</h1>
        <p class="desk-greeting-sub">بناء المستقبل الأكاديمي والمهني برؤية متزنة</p>
      </div>
    </section>

    <div class="bento-grid">
      <!-- Goals Column -->
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon">◎</span><span>الأهداف الاستراتيجية</span></div>
        </div>
        <form class="task-composer" onsubmit="handleAddGoal(event)">
          <input id="gTitle" class="nasaq-input lg" placeholder="عنوان الهدف الكبير..." required />
          <input id="gArea" class="nasaq-input" placeholder="المجال" value="المشاريع" style="width:120px" />
          <button type="submit" class="btn-accent">+</button>
        </form>
        <div class="task-stream">
          ${state.goals
            .map(
              (g) => `
            <div style="padding:14px 0;border-bottom:1px solid var(--border-subtle);">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${esc(g.title)}</strong>
                <button class="tool-icon-btn" onclick="deleteGoal('${g.id}')">✕</button>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-top:6px;">
                <span class="pill-tag projects">${esc(g.area)}</span>
                <span style="font-weight:700;">${g.progress}%</span>
              </div>
              <div class="bar-track-wrap"><div class="bar-fill-track" style="width:${g.progress}%"></div></div>
              <input type="range" min="0" max="100" value="${g.progress}" oninput="updateGoal('${g.id}',this.value)" style="width:100%;accent-color:var(--accent-cyan);" />
            </div>`
            )
            .join("")}
        </div>
      </div>

      <!-- Courses Column -->
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon">▤</span><span>المواد والمهارات</span></div>
        </div>
        <form class="task-composer" onsubmit="handleAddCourse(event)">
          <input id="cTitle" class="nasaq-input lg" placeholder="مادة أو مهارة تقنية..." required />
          <input id="cSrc" class="nasaq-input" placeholder="الجهة" value="الجامعة" style="width:110px" />
          <button type="submit" class="btn-accent">+</button>
        </form>
        <div class="task-stream">
          ${state.courses
            .map(
              (c) => `
            <div style="padding:14px 0;border-bottom:1px solid var(--border-subtle);">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${esc(c.title)}</strong>
                <button class="tool-icon-btn" onclick="deleteCourse('${c.id}')">✕</button>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-top:6px;">
                <span class="pill-tag study">${esc(c.source)}</span>
                <span style="font-weight:700;">${c.progress}%</span>
              </div>
              <div class="bar-track-wrap"><div class="bar-fill-track" style="width:${c.progress}%;background:linear-gradient(90deg, #10b981, #06b6d4);"></div></div>
              <input type="range" min="0" max="100" value="${c.progress}" oninput="updateCourse('${c.id}',this.value)" style="width:100%;accent-color:var(--accent-emerald);" />
            </div>`
            )
            .join("")}
        </div>
      </div>
    </div>
  `;
}

// ---------------- 3. LIFE & FINANCES VIEW ----------------
function renderLifeView() {
  const today = toDateKey();
  const inc = state.transactions.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const exp = state.transactions.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  return `
    <section class="desk-hero">
      <div>
        <h1 class="desk-greeting">جودة الحياة والمال</h1>
        <p class="desk-greeting-sub">صحة جسدية، طاقة مستمرة، ووضوح مالي مطمئن</p>
      </div>
    </section>

    <div class="bento-grid">
      <!-- Habits -->
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon">♡</span><span>بناء العادات المستدامة</span></div>
        </div>
        <form class="task-composer" onsubmit="handleAddHabit(event)">
          <input id="hTitle" class="nasaq-input lg" placeholder="عادة يومية جديدة..." required />
          <button type="submit" class="btn-accent">+</button>
        </form>
        <div class="task-stream">
          ${state.habits
            .map((h) => {
              const done = h.doneDates.includes(today);
              return `
              <div class="task-card-row">
                <button class="check-ring ${done ? "checked" : ""}" onclick="toggleHabit('${h.id}')">
                  ${done ? "✓" : ""}
                </button>
                <div class="task-details">
                  <div class="task-title-text">${esc(h.title)}</div>
                  <span class="pill-tag wellness">سلسلة الالتزام: ${h.streak} يوم 🔥</span>
                </div>
                <button class="tool-icon-btn" onclick="deleteHabit('${h.id}')">✕</button>
              </div>`;
            })
            .join("")}
        </div>
      </div>

      <!-- Finances -->
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon">◇</span><span>المالية الشخصية</span></div>
          <span class="pill-tag ${inc - exp >= 0 ? "wellness" : "finances"}">الصافي: ${inc - exp} ر.س</span>
        </div>
        <form class="task-composer" onsubmit="handleAddTx(event)">
          <input id="txDesc" class="nasaq-input lg" placeholder="وصف المصروف أو الدخل..." required />
          <input id="txAmt" class="nasaq-input" type="number" min="1" placeholder="المبلغ" required style="width:100px" />
          <select id="txType" class="nasaq-input">
            <option value="expense">مصروف</option>
            <option value="income">دخل</option>
          </select>
          <button type="submit" class="btn-accent">+</button>
        </form>
        <div class="task-stream">
          ${state.transactions
            .slice()
            .reverse()
            .map(
              (t) => `
            <div class="task-card-row">
              <div class="task-details">
                <div class="task-title-text">${esc(t.title)}</div>
                <span class="pill-tag ${t.type === "income" ? "wellness" : "finances"}">
                  ${t.type === "income" ? "+" : "-"}${t.amount} ر.س
                </span>
              </div>
              <button class="tool-icon-btn" onclick="deleteTx('${t.id}')">✕</button>
            </div>`
            )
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
        <h1 class="desk-greeting">المزامنة والسحابة</h1>
        <p class="desk-greeting-sub">بياناتك ملكك بالكامل — مشفرة وخاصة عبر GitHub Gist</p>
      </div>
    </section>

    <div class="bento-grid">
      <div class="bento-card">
        <div class="card-title-row">
          <div class="card-headline"><span class="headline-icon">☁</span><span>مزامنة GitHub Gist التلقائية</span></div>
          <span class="pill-tag ${syncCfg.gistId ? "wellness" : "career"}">${syncCfg.gistId ? "مفعلة ومتصلة" : "غير مربوطة"}</span>
        </div>
        <p style="color:var(--text-secondary);font-size:0.88rem;margin-bottom:16px;">
          أنشئ Personal Access Token من GitHub بصلاحية <code>gist</code> فقط. سيتم حفظ بيانات مكتب ميزان تلقائياً عند أي تعديل في Gist سري خاص بك.
        </p>
        <form class="modal-form" onsubmit="handleSaveSync(event)">
          <label class="field-item">
            <span>GitHub Token (Classic أو Fine-grained بصلاحية gist)</span>
            <input id="sToken" type="password" class="nasaq-input" value="${esc(syncCfg.token || "")}" placeholder="ghp_xxxxxxxxxxxx" />
          </label>
          <label class="field-item">
            <span>Gist ID (يملأ تلقائياً عند أول مزامنة)</span>
            <input id="sGist" class="nasaq-input" value="${esc(syncCfg.gistId || "")}" placeholder="يتم توليده تلقائياً" />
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
          <div class="card-headline"><span class="headline-icon">📱</span><span>ربط الهاتف والنسخ الاحتياطي</span></div>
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
  state.goals.unshift({
    id: uid(),
    title: document.getElementById("gTitle").value.trim(),
    area: document.getElementById("gArea").value.trim() || "المشاريع",
    progress: 20,
  });
  saveState();
  render();
}

function updateGoal(id, v) {
  const g = state.goals.find((x) => x.id === id);
  if (g) {
    g.progress = Number(v);
    saveState();
    render();
  }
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

function updateCourse(id, v) {
  const c = state.courses.find((x) => x.id === id);
  if (c) {
    c.progress = Number(v);
    saveState();
    render();
  }
}

function deleteCourse(id) {
  state.courses = state.courses.filter((x) => x.id !== id);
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
  state.transactions.push({
    id: uid(),
    title: document.getElementById("txDesc").value.trim(),
    amount: Number(document.getElementById("txAmt").value),
    type: document.getElementById("txType").value,
  });
  saveState();
  render();
}

function deleteTx(id) {
  state.transactions = state.transactions.filter((x) => x.id !== id);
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
      showToast("تم استيراد نسخة مكتبك بنجاح ✓");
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
  showToast("تمت إعادة ضبط المكتب");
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
    showToast("أُضيفت المهمة إلى مكتب ميزان ⚡");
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
    state.profile.appName = document.getElementById("pAppName").value.trim() || "مكتب ميزان";
    state.profile.role = document.getElementById("pRole").value.trim();
    state.profile.dailyHours = Number(document.getElementById("pHours").value) || 4;
    saveState();
    document.getElementById("profileModal").classList.add("hidden");
    render();
    showToast("تم تحديث بيانات مكتبك");
  });

  render();
});
