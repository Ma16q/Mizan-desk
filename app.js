// ============================================================================
// مِحْوَر — مساحة شخصية نظيفة بنمط أبل + مزامنة تلقائية عبر GitHub Gist
// ============================================================================

const STORAGE_KEY = "mihwar_apple_v2";
const SYNC_KEY = "mihwar_apple_sync_v2";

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

function greetingText() {
  const h = new Date().getHours();
  if (h < 12) return "صباح الخير";
  if (h < 18) return "طاب يومك";
  return "مساء الخير";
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
  high: { label: "⚡ عالي", cls: "orange" },
  medium: { label: "🎯 متوسط", cls: "blue" },
  low: { label: "🍃 خفيف", cls: "green" },
};

const CATS = {
  projects: { label: "مشاريع", cls: "blue" },
  study: { label: "دراسة", cls: "purple" },
  career: { label: "مهني", cls: "orange" },
  life: { label: "حياة", cls: "green" },
};

function getDefaultData() {
  const today = toDateKey();
  return {
    updatedAt: new Date().toISOString(),
    theme: "light",
    profile: {
      name: "محمد",
      appName: "مِحْوَر",
      role: "هندسة برمجيات & بناء مشاريع",
      dailyHours: 4,
    },
    tasks: [
      { id: uid(), date: today, title: "جلسة عمل عميق على المشروع", category: "projects", energy: "high", estMin: 50, focusMin: 25, done: false },
      { id: uid(), date: today, title: "مراجعة محاضرة وتلخيص الأفكار", category: "study", energy: "medium", estMin: 30, focusMin: 0, done: false },
      { id: uid(), date: today, title: "مشي 20 دقيقة + أذكار", category: "life", energy: "low", estMin: 20, focusMin: 0, done: true },
    ],
    ideas: [
      { id: uid(), text: "إضافة التطبيق على شاشة الجوال الرئيسية كـ PWA" },
    ],
    focusByDate: { [today]: 25 },
    goals: [
      { id: uid(), title: "إطلاق 3 مشاريع ويب احترافية", area: "مشاريع", progress: 60 },
      { id: uid(), title: "تفوق الفصل الدراسي الحالي", area: "دراسة", progress: 75 },
    ],
    courses: [
      { id: uid(), title: "الحوسبة المتوازية", source: "الجامعة", progress: 72 },
      { id: uid(), title: "تطوير تطبيقات الويب PWA", source: "ذاتي", progress: 55 },
    ],
    habits: [
      { id: uid(), title: "أذكار الصباح والمساء", streak: 10, doneDates: [today] },
      { id: uid(), title: "شرب 2 لتر ماء", streak: 5, doneDates: [] },
      { id: uid(), title: "30 دقيقة برمجة أو قراءة", streak: 7, doneDates: [today] },
    ],
    transactions: [
      { id: uid(), title: "ميزانية الشهر", amount: 2000, type: "income" },
      { id: uid(), title: "قهوة ومستلزمات", amount: 45, type: "expense" },
    ],
    reviews: [
      { id: uid(), title: "ملخص الأسبوع", note: "التركيز على جلسات 25 دقيقة صنع فرقاً واضحاً.", date: today },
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

// Dashboard Focus Timer state
let timerDuration = 25;
let timerRemaining = 25 * 60;
let timerRunning = false;
let timerInterval = null;
let timerTaskId = "";
let autoSyncDebounce = null;

function saveState(triggerCloud = true) {
  state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (triggerCloud && syncCfg.autoSync && syncCfg.token && syncCfg.gistId) {
    clearTimeout(autoSyncDebounce);
    autoSyncDebounce = setTimeout(() => syncPush(true), 1800);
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
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2500);
}

function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.07, ctx.currentTime + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.5);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.14);
      o.stop(ctx.currentTime + i * 0.14 + 0.52);
    });
  } catch {}
}

function applyTheme() {
  const th = state.theme || "light";
  document.documentElement.setAttribute("data-theme", th);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = th === "dark" ? "#000000" : "#f5f5f7";
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  saveState();
  applyTheme();
}

function syncChrome() {
  const appName = state.profile.appName || "مِحْوَر";
  document.getElementById("brandDot").textContent = appName.trim().charAt(0) || "م";
  document.getElementById("brandName").textContent = appName;
  document.title = `${appName} (Beta) — مساحتك الشخصية`;

  const badge = document.getElementById("syncBadge");
  const text = document.getElementById("syncBadgeText");
  if (syncCfg.token && syncCfg.gistId) {
    badge.classList.add("online");
    text.textContent = syncCfg.lastSync ? `متزامن ${syncCfg.lastSync}` : "متصل";
  } else {
    badge.classList.remove("online");
    text.textContent = "محلي";
  }
}

// ============================================================================
// GitHub Gist Auto-Sync + 1-Tap Pairing Link
// ============================================================================
async function syncPush(silent = false) {
  if (!syncCfg.token) {
    if (!silent) showToast("أدخل GitHub Token أولاً في صفحة المزامنة");
    return;
  }
  try {
    if (!silent) showToast("جاري المزامنة...");
    const headers = {
      Authorization: `Bearer ${syncCfg.token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    };
    const body = JSON.stringify({
      description: "Mihwar Personal OS Private Sync",
      public: false,
      files: { "mihwar-data.json": { content: JSON.stringify(state, null, 2) } },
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
    syncChrome();
    if (!silent) {
      render();
      showToast("تم الحفظ والمزامنة في السحابة ✓");
    }
  } catch {
    if (!silent) showToast("تعذرت المزامنة — تأكد من Token بصلاحية gist");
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
    const raw = data.files?.["mihwar-data.json"]?.content;
    if (!raw) return;
    const remote = JSON.parse(raw);
    if (!silent || new Date(remote.updatedAt) > new Date(state.updatedAt || 0)) {
      state = { ...getDefaultData(), ...remote };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      applyTheme();
      syncCfg.lastSync = new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" });
      saveSyncCfg();
      render();
      if (!silent) showToast("تم تحديث بياناتك من السحابة ✓");
    }
  } catch {
    if (!silent) showToast("تعذر السحب من السحابة");
  }
}

function copyPairingLink() {
  if (!syncCfg.token || !syncCfg.gistId) {
    showToast("احفظ الـ Token واضغط رفع للسحابة أولاً");
    return;
  }
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ t: syncCfg.token, g: syncCfg.gistId }))));
  const link = `${location.origin}${location.pathname}#pair=${payload}`;
  navigator.clipboard?.writeText(link).then(
    () => showToast("تم نسخ رابط ربط الجوال! افتحه في جوالك وسيتزامن فوراً"),
    () => prompt("انسخ هذا الرابط وافتحه على جوالك:", link)
  );
}

function checkPairingHash() {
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
// Timer
// ============================================================================
function fmtMMSS(s) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function setTimerMode(min) {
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
    const dEl = document.getElementById("timerDigits");
    const rEl = document.getElementById("timerRing");
    if (dEl) dEl.textContent = fmtMMSS(Math.max(0, timerRemaining));
    if (rEl) {
      const circ = 2 * Math.PI * 84;
      rEl.style.strokeDashoffset = String(circ * (1 - timerRemaining / (timerDuration * 60)));
    }

    if (timerRemaining <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;
      playChime();
      if (timerDuration !== 5) {
        const today = toDateKey();
        state.focusByDate[today] = (state.focusByDate[today] || 0) + timerDuration;
        if (timerTaskId) {
          const task = state.tasks.find((t) => t.id === timerTaskId);
          if (task) task.focusMin = (task.focusMin || 0) + timerDuration;
        }
        saveState();
        showToast(`عاش! أنجزت ${timerDuration} دقيقة تركيز`);
      } else {
        showToast("انتهت الاستراحة، جاهز نكمل!");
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

function startTaskTimer(id) {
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
  document.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  render();
}

function render() {
  applyTheme();
  syncChrome();
  const root = document.getElementById("appRoot");
  if (currentView === "home") root.innerHTML = renderHome();
  else if (currentView === "plans") root.innerHTML = renderPlans();
  else if (currentView === "life") root.innerHTML = renderLife();
  else root.innerHTML = renderSync();
}

function renderHome() {
  const today = toDateKey();
  const allToday = state.tasks.filter((t) => t.date === selectedDate);
  const doneCount = allToday.filter((t) => t.done).length;
  const focusToday = state.focusByDate[today] || 0;
  const habitsDone = state.habits.filter((h) => h.doneDates.includes(today)).length;

  let visibleTasks = allToday;
  if (energyFilter !== "all") visibleTasks = visibleTasks.filter((t) => t.energy === energyFilter);
  visibleTasks = [...visibleTasks].sort((a, b) => Number(a.done) - Number(b.done));

  const linkedTask = state.tasks.find((t) => t.id === timerTaskId);
  const circ = 2 * Math.PI * 84;
  const offset = circ * (1 - timerRemaining / (timerDuration * 60));

  return `
    <section class="hero-row">
      <div>
        <h1 class="hero-greeting">${greetingText()}، ${esc(state.profile.name)}</h1>
        <p class="hero-date">${formatArabicDate(selectedDate)} · ${esc(state.profile.role)}</p>
      </div>
      <div class="hero-pills">
        <div class="kpi-pill"><span>المهام</span><strong>${doneCount}/${allToday.length}</strong></div>
        <div class="kpi-pill"><span>التركيز</span><strong>${focusToday} د</strong></div>
        <div class="kpi-pill"><span>العادات</span><strong>${habitsDone}/${state.habits.length}</strong></div>
      </div>
    </section>

    <div class="bento-home">
      <!-- Right/Main Column: Today's Tasks -->
      <div class="bento-col">
        <div class="card">
          <div class="card-head">
            <span class="card-title">مهام اليوم</span>
            <div style="display:flex;gap:6px;align-items:center;">
              <button class="circle-btn sm" onclick="selectedDate=addDays(selectedDate,-1);render()">‹</button>
              <button class="pill" onclick="selectedDate=toDateKey();render()">اليوم</button>
              <button class="circle-btn sm" onclick="selectedDate=addDays(selectedDate,1);render()">›</button>
            </div>
          </div>

          <div class="filter-pills">
            <button class="pill ${energyFilter === "all" ? "active" : ""}" onclick="energyFilter='all';render()">الكل</button>
            <button class="pill ${energyFilter === "high" ? "active" : ""}" onclick="energyFilter='high';render()">⚡ طاقة عالية</button>
            <button class="pill ${energyFilter === "medium" ? "active" : ""}" onclick="energyFilter='medium';render()">🎯 متوسط</button>
            <button class="pill ${energyFilter === "low" ? "active" : ""}" onclick="energyFilter='low';render()">🍃 خفيف</button>
          </div>

          <form class="composer" onsubmit="addTask(event)">
            <input id="tTitle" class="apple-input lg" placeholder="أضف مهمة لليوم..." required />
            <select id="tCat" class="apple-input">
              <option value="projects">مشاريع</option>
              <option value="study">دراسة</option>
              <option value="career">مهني</option>
              <option value="life">حياة</option>
            </select>
            <select id="tEnergy" class="apple-input">
              <option value="high">⚡ عالي</option>
              <option value="medium" selected>🎯 متوسط</option>
              <option value="low">🍃 خفيف</option>
            </select>
            <button type="submit" class="add-round-btn" title="إضافة">+</button>
          </form>

          <div class="task-list">
            ${
              visibleTasks.length
                ? visibleTasks
                    .map((t) => {
                      const en = ENERGIES[t.energy] || ENERGIES.medium;
                      const cat = CATS[t.category] || CATS.projects;
                      return `
                        <div class="task-item ${t.done ? "done" : ""}">
                          <button class="check-circle ${t.done ? "checked" : ""}" onclick="toggleTask('${t.id}')">${t.done ? "✓" : ""}</button>
                          <div class="task-body">
                            <div class="task-text">${esc(t.title)}</div>
                            <div class="task-meta">
                              <span class="tag ${cat.cls}">${cat.label}</span>
                              <span class="tag ${en.cls}">${en.label}</span>
                              ${t.focusMin ? `<span class="tag blue">⏱ ${t.focusMin} د</span>` : ""}
                            </div>
                          </div>
                          <button class="icon-sm" onclick="startTaskTimer('${t.id}')" title="شغّل في المؤقت">▶</button>
                          <button class="icon-sm" onclick="deleteTask('${t.id}')" title="حذف">✕</button>
                        </div>`;
                    })
                    .join("")
                : `<div class="empty">مساحتك صافية — أضف أول مهمة أو خذ لحظة راحة.</div>`
            }
          </div>
        </div>

        <!-- Quick Ideas -->
        <div class="card">
          <div class="card-head">
            <span class="card-title">أفكار سريعة</span>
            <span class="muted">${state.ideas.length}</span>
          </div>
          <form class="composer" onsubmit="addIdea(event)">
            <input id="iText" class="apple-input lg" placeholder="التقط أي فكرة عابرة..." required />
            <button type="submit" class="apple-btn soft">حفظ</button>
          </form>
          <div class="task-list">
            ${state.ideas
              .map(
                (i) => `
              <div class="task-item">
                <div class="task-body"><div class="task-text">${esc(i.text)}</div></div>
                <button class="pill" onclick="promoteIdea('${i.id}')">لليوم</button>
                <button class="icon-sm" onclick="deleteIdea('${i.id}')">✕</button>
              </div>`
              )
              .join("")}
          </div>
        </div>
      </div>

      <!-- Left Column: Focus Timer + Habits right on Dashboard -->
      <div class="bento-col">
        <div class="card timer-widget">
          <div class="card-head" style="width:100%;margin-bottom:8px;">
            <span class="card-title">مؤقت التركيز</span>
            <div style="display:flex;gap:4px;">
              <button class="pill ${timerDuration === 25 ? "active" : ""}" onclick="setTimerMode(25)">25 د</button>
              <button class="pill ${timerDuration === 50 ? "active" : ""}" onclick="setTimerMode(50)">50 د</button>
              <button class="pill ${timerDuration === 5 ? "active" : ""}" onclick="setTimerMode(5)">5 د</button>
            </div>
          </div>

          <div class="timer-ring-box">
            <svg viewBox="0 0 190 190">
              <circle class="ring-track" cx="95" cy="95" r="84"></circle>
              <circle id="timerRing" class="ring-progress" cx="95" cy="95" r="84" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"></circle>
            </svg>
            <div class="timer-readout">
              <div id="timerDigits" class="timer-digits">${fmtMMSS(timerRemaining)}</div>
              <span class="muted">${timerDuration === 5 ? "استراحة" : "تركيز"}</span>
            </div>
          </div>

          <div class="timer-linked-pill">
            ${linkedTask ? `📌 ${esc(linkedTask.title)}` : "جلسة تركيز حرة"}
          </div>

          <div class="timer-btns">
            <button class="apple-btn primary" onclick="toggleTimer()">${timerRunning ? "إيقاف مؤقت" : "ابدأ الآن"}</button>
            <button class="apple-btn soft" onclick="resetTimer()">إعادة</button>
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <span class="card-title">عادات اليوم</span>
            <button class="pill" onclick="setView('life')">تعديل</button>
          </div>
          <div class="habit-chips">
            ${state.habits
              .map((h) => {
                const done = h.doneDates.includes(today);
                return `
                  <button class="habit-chip ${done ? "done" : ""}" onclick="toggleHabit('${h.id}')">
                    <span>${done ? "✓" : "○"}</span>
                    <span>${esc(h.title)}</span>
                  </button>`;
              })
              .join("")}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderPlans() {
  return `
    <section class="hero-row">
      <div><h1 class="hero-greeting">الأهداف والدراسة</h1><p class="hero-date">خططك الرئيسية، موادك، ومراجعاتك</p></div>
    </section>

    <div class="grid-2">
      <div class="card">
        <div class="card-head"><span class="card-title">أهدافي</span></div>
        <form class="composer" onsubmit="addGoal(event)">
          <input id="gTitle" class="apple-input lg" placeholder="هدف جديد..." required />
          <input id="gArea" class="apple-input" placeholder="المجال" value="تطوير" style="width:110px" />
          <button type="submit" class="add-round-btn">+</button>
        </form>
        ${state.goals
          .map(
            (g) => `
          <div style="padding:12px 0;border-top:1px solid var(--border);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${esc(g.title)}</strong>
              <button class="icon-sm" onclick="deleteGoal('${g.id}')">✕</button>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-top:4px;">
              <span class="tag blue">${esc(g.area)}</span><span>${g.progress}%</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${g.progress}%"></div></div>
            <input type="range" min="0" max="100" value="${g.progress}" oninput="updateGoal('${g.id}',this.value)" style="width:100%;accent-color:var(--blue);" />
          </div>`
          )
          .join("")}
      </div>

      <div class="card">
        <div class="card-head"><span class="card-title">رحلتي التعليمية</span></div>
        <form class="composer" onsubmit="addCourse(event)">
          <input id="cTitle" class="apple-input lg" placeholder="مادة أو دورة..." required />
          <input id="cSrc" class="apple-input" placeholder="المصدر" value="الجامعة" style="width:110px" />
          <button type="submit" class="add-round-btn">+</button>
        </form>
        ${state.courses
          .map(
            (c) => `
          <div style="padding:12px 0;border-top:1px solid var(--border);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${esc(c.title)}</strong>
              <button class="icon-sm" onclick="deleteCourse('${c.id}')">✕</button>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-top:4px;">
              <span class="tag purple">${esc(c.source)}</span><span>${c.progress}%</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${c.progress}%;background:var(--green)"></div></div>
            <input type="range" min="0" max="100" value="${c.progress}" oninput="updateCourse('${c.id}',this.value)" style="width:100%;accent-color:var(--green);" />
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;
}

function renderLife() {
  const today = toDateKey();
  const inc = state.transactions.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const exp = state.transactions.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

  return `
    <section class="hero-row">
      <div><h1 class="hero-greeting">الحياة والمال</h1><p class="hero-date">عاداتك اليومية، مصروفاتك، ومراجعاتك</p></div>
    </section>

    <div class="grid-2">
      <div class="card">
        <div class="card-head"><span class="card-title">العادات اليومية</span></div>
        <form class="composer" onsubmit="addHabit(event)">
          <input id="hTitle" class="apple-input lg" placeholder="عادة جديدة..." required />
          <button type="submit" class="add-round-btn">+</button>
        </form>
        <div class="task-list">
          ${state.habits
            .map((h) => {
              const done = h.doneDates.includes(today);
              return `
                <div class="task-item">
                  <button class="check-circle ${done ? "checked" : ""}" onclick="toggleHabit('${h.id}')">${done ? "✓" : ""}</button>
                  <div class="task-body"><div class="task-text">${esc(h.title)}</div><span class="tag orange">🔥 ${h.streak} يوم</span></div>
                  <button class="icon-sm" onclick="deleteHabit('${h.id}')">✕</button>
                </div>`;
            })
            .join("")}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">مالياتي</span>
          <span class="tag green">الصافي: ${inc - exp} ر.س</span>
        </div>
        <form class="composer" onsubmit="addTx(event)">
          <input id="txDesc" class="apple-input lg" placeholder="الوصف..." required />
          <input id="txAmt" class="apple-input" type="number" min="1" placeholder="المبلغ" required style="width:95px" />
          <select id="txType" class="apple-input"><option value="expense">مصروف</option><option value="income">دخل</option></select>
          <button type="submit" class="add-round-btn">+</button>
        </form>
        <div class="task-list">
          ${state.transactions
            .slice()
            .reverse()
            .map(
              (t) => `
            <div class="task-item">
              <div class="task-body">
                <div class="task-text">${esc(t.title)}</div>
                <span class="tag ${t.type === "income" ? "green" : "red"}">${t.type === "income" ? "+" : "-"}${t.amount} ر.س</span>
              </div>
              <button class="icon-sm" onclick="deleteTx('${t.id}')">✕</button>
            </div>`
            )
            .join("")}
        </div>
      </div>
    </div>
  `;
}

function renderSync() {
  return `
    <section class="hero-row">
      <div><h1 class="hero-greeting">المزامنة والإعدادات</h1><p class="hero-date">اربط اللابتوب والجوال بسهولة تامة</p></div>
    </section>

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <span class="card-title">المزامنة التلقائية (GitHub Gist)</span>
          <span class="tag ${syncCfg.gistId ? "green" : "orange"}">${syncCfg.gistId ? "مُفعّلة" : "بانتظار الربط"}</span>
        </div>
        <p class="muted" style="margin-bottom:14px;">
          أدخل Personal Access Token من GitHub بصلاحية <code>gist</code> فقط. سيتم حفظ بياناتك في Gist سري خاص بك، وتتزامن تلقائياً عند كل تعديل.
        </p>
        <form class="stack" onsubmit="saveSyncSettings(event)">
          <label class="field"><span>GitHub Token</span><input id="sToken" type="password" class="apple-input" value="${esc(syncCfg.token || "")}" placeholder="ghp_xxxxxxxx" /></label>
          <label class="field"><span>Gist ID (يُنشأ تلقائياً في أول مزامنة)</span><input id="sGist" class="apple-input" value="${esc(syncCfg.gistId || "")}" placeholder="تلقائي" /></label>
          <label style="display:flex;align-items:center;gap:8px;font-size:0.88rem;">
            <input type="checkbox" id="sAuto" ${syncCfg.autoSync ? "checked" : ""} />
            <span>تفعيل المزامنة التلقائية عند كل تعديل</span>
          </label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;">
            <button type="submit" class="apple-btn soft">حفظ</button>
            <button type="button" class="apple-btn primary" onclick="syncPush(false)">رفع ومزامنة الآن</button>
            <button type="button" class="apple-btn soft" onclick="syncPull(false)">سحب من السحابة</button>
          </div>
        </form>
      </div>

      <div class="card">
        <div class="card-head"><span class="card-title">ربط الجوال والنسخ الاحتياطي</span></div>
        <p class="muted" style="margin-bottom:14px;">
          بعد تفعيل المزامنة هنا، اضغط الزر بالأسفل لنسخ رابط الربط السريع وافتحه على جوالك ليتم ربطه فوراً دون كتابة الـ Token يدوياً.
        </p>
        <div class="stack">
          <button class="apple-btn green full" onclick="copyPairingLink()">نسخ رابط ربط الجوال بضغطة زر</button>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
            <button class="apple-btn soft" style="flex:1" onclick="exportJSON()">تصدير JSON</button>
            <label class="apple-btn soft" style="flex:1;text-align:center;cursor:pointer;">
              استيراد JSON
              <input type="file" accept=".json" onchange="importJSON(event)" style="display:none;" />
            </label>
          </div>
          <button class="apple-btn danger full" onclick="resetAll()">إعادة ضبط البيانات</button>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// Actions
// ============================================================================
function addTask(e) {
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
  if (t) { t.done = !t.done; saveState(); render(); }
}

function deleteTask(id) {
  state.tasks = state.tasks.filter((x) => x.id !== id);
  saveState();
  render();
}

function addIdea(e) {
  e.preventDefault();
  const text = document.getElementById("iText").value.trim();
  if (!text) return;
  state.ideas.unshift({ id: uid(), text });
  saveState();
  render();
}

function promoteIdea(id) {
  const i = state.ideas.find((x) => x.id === id);
  if (!i) return;
  state.tasks.unshift({ id: uid(), date: selectedDate, title: i.text, category: "projects", energy: "medium", estMin: 25, focusMin: 0, done: false });
  state.ideas = state.ideas.filter((x) => x.id !== id);
  saveState();
  render();
  showToast("نُقلت الفكرة لمهام اليوم");
}

function deleteIdea(id) { state.ideas = state.ideas.filter((x) => x.id !== id); saveState(); render(); }
function addGoal(e) { e.preventDefault(); state.goals.unshift({ id: uid(), title: document.getElementById("gTitle").value.trim(), area: document.getElementById("gArea").value.trim() || "تطوير", progress: 15 }); saveState(); render(); }
function updateGoal(id, v) { const g = state.goals.find((x) => x.id === id); if (g) { g.progress = Number(v); saveState(); render(); } }
function deleteGoal(id) { state.goals = state.goals.filter((x) => x.id !== id); saveState(); render(); }
function addCourse(e) { e.preventDefault(); state.courses.unshift({ id: uid(), title: document.getElementById("cTitle").value.trim(), source: document.getElementById("cSrc").value.trim() || "تعلم", progress: 0 }); saveState(); render(); }
function updateCourse(id, v) { const c = state.courses.find((x) => x.id === id); if (c) { c.progress = Number(v); saveState(); render(); } }
function deleteCourse(id) { state.courses = state.courses.filter((x) => x.id !== id); saveState(); render(); }
function addHabit(e) { e.preventDefault(); state.habits.push({ id: uid(), title: document.getElementById("hTitle").value.trim(), streak: 0, doneDates: [] }); saveState(); render(); }
function toggleHabit(id) {
  const today = toDateKey();
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  if (h.doneDates.includes(today)) { h.doneDates = h.doneDates.filter((d) => d !== today); h.streak = Math.max(0, h.streak - 1); }
  else { h.doneDates.push(today); h.streak += 1; }
  saveState(); render();
}
function deleteHabit(id) { state.habits = state.habits.filter((x) => x.id !== id); saveState(); render(); }
function addTx(e) { e.preventDefault(); state.transactions.push({ id: uid(), title: document.getElementById("txDesc").value.trim(), amount: Number(document.getElementById("txAmt").value), type: document.getElementById("txType").value }); saveState(); render(); }
function deleteTx(id) { state.transactions = state.transactions.filter((x) => x.id !== id); saveState(); render(); }

function saveSyncSettings(e) {
  e.preventDefault();
  syncCfg.token = document.getElementById("sToken").value.trim();
  syncCfg.gistId = document.getElementById("sGist").value.trim();
  syncCfg.autoSync = document.getElementById("sAuto").checked;
  saveSyncCfg();
  syncChrome();
  showToast("تم حفظ إعدادات المزامنة");
}

function exportJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `mihwar-backup-${toDateKey()}.json`;
  a.click();
}

function importJSON(e) {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      state = { ...getDefaultData(), ...JSON.parse(r.result) };
      saveState();
      render();
      showToast("تم استيراد النسخة بنجاح");
    } catch { showToast("ملف غير صالح"); }
  };
  r.readAsText(f);
}

function resetAll() {
  if (!confirm("هل تريد إعادة ضبط جميع البيانات؟")) return;
  state = getDefaultData();
  saveState();
  render();
  showToast("تمت إعادة الضبط");
}

// ============================================================================
// Boot
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});

  checkPairingHash();
  if (syncCfg.autoSync && syncCfg.token && syncCfg.gistId) syncPull(true);

  document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
  document.getElementById("themeBtn").addEventListener("click", toggleTheme);

  const openQuick = () => {
    document.getElementById("quickModal").classList.remove("hidden");
    setTimeout(() => document.getElementById("qText").focus(), 40);
  };
  document.getElementById("quickAddTopBtn").addEventListener("click", openQuick);
  document.getElementById("closeQuickModal").addEventListener("click", () => document.getElementById("quickModal").classList.add("hidden"));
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
      state.tasks.unshift({ id: uid(), date: toDateKey(), title: txt, category: "projects", energy: document.getElementById("qEnergy").value, estMin: 25, focusMin: 0, done: false });
    }
    document.getElementById("qText").value = "";
    document.getElementById("quickModal").classList.add("hidden");
    saveState();
    render();
    showToast("تمت الإضافة ✓");
  });

  document.getElementById("profileBtn").addEventListener("click", () => {
    document.getElementById("pName").value = state.profile.name || "";
    document.getElementById("pAppName").value = state.profile.appName || "";
    document.getElementById("pRole").value = state.profile.role || "";
    document.getElementById("pHours").value = state.profile.dailyHours || 4;
    document.getElementById("profileModal").classList.remove("hidden");
  });
  document.getElementById("closeProfileModal").addEventListener("click", () => document.getElementById("profileModal").classList.add("hidden"));
  document.getElementById("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.profile.name = document.getElementById("pName").value.trim() || "محمد";
    state.profile.appName = document.getElementById("pAppName").value.trim() || "مِحْوَر";
    state.profile.role = document.getElementById("pRole").value.trim();
    state.profile.dailyHours = Number(document.getElementById("pHours").value) || 4;
    saveState();
    document.getElementById("profileModal").classList.add("hidden");
    render();
    showToast("تم حفظ التخصيص");
  });

  render();
});
