import { icon } from "../icons.js";
import { isDemo, syncReady } from "../store.js";
import { blockHead, esc, segmented, user } from "./parts.js";

const row = (title, hint, control) => `<div class="setting"><div><p>${title}</p>${hint ? `<p class="meta">${hint}</p>` : ""}</div>${control}</div>`;
const THEMES = [["auto", "حسب الجهاز"], ["light", "فاتح"], ["dark", "داكن"]];

function installRow(install) {
  if (install === "done") return "";
  const how = { ready: ["يفتح كتطبيق مستقل وبدون إنترنت", `<button class="btn" data-act="install">ثبّت</button>`], ios: ["من زر المشاركة، ثم إضافة إلى الشاشة الرئيسية", ""] }[install];
  return how ? row("ثبّته على جهازك", how[0], how[1]) : "";
}

function syncBlock(sync) {
  if (isDemo) return `<section class="block">${blockHead("المزامنة")}<p class="lead">مقفلة في النسخة التجريبية. في مساحتك تنحفظ بياناتك على جهازك، وتقدر تزامنها بين أجهزتك عبر حسابك في GitHub.</p></section>`;
  const on = syncReady();
  return `
    <section class="block">
      ${blockHead("مزامنة GitHub Gist", `<span class="meta"><i class="dot ${on ? "life" : "off"}"></i>${on ? (sync.lastSync ? `آخر مزامنة ${esc(sync.lastSync)}` : "مربوطة") : "غير مربوطة"}</span>`)}
      <form class="fields" data-form="sync">
        <label><span>GitHub Token بصلاحية <bdi>gist</bdi> فقط</span><input class="input" dir="ltr" name="token" type="password" autocomplete="off" value="${esc(sync.token)}" placeholder="ghp_…" /></label>
        <label><span>Gist ID، يتعبى تلقائياً بعد أول رفع</span><input class="input" dir="ltr" name="gistId" autocomplete="off" value="${esc(sync.gistId)}" /></label>
        <label class="inline"><input type="checkbox" name="autoSync" ${sync.autoSync ? "checked" : ""} />زامن تلقائياً بعد كل تعديل</label>
        <div class="actions"><button class="btn primary">حفظ</button><button type="button" class="btn" data-act="push">${icon("upload", 16)}رفع</button><button type="button" class="btn" data-act="pull">${icon("download", 16)}سحب</button></div>
      </form>
      <p class="note">الـ Gist السري ما يظهر في البحث، لكنه غير مشفّر: أي شخص معه رابطه يقدر يقراه.</p>
    </section>
    <section class="block">
      ${row("ربط جهاز ثاني", "انسخ الرابط وافتحه هناك. فيه مفتاح حسابك، فلا ترسله لأحد.", `<button class="btn" data-act="pair">${icon("link", 16)}انسخ الرابط</button>`)}
    </section>`;
}

export function settingsView(state, sync, { install }) {
  const p = state.profile;
  return `
    <header class="page-head"><h1>الإعدادات</h1><p class="lead">بياناتك محفوظة على جهازك${isDemo ? "، وهذي نسخة تجريبية" : ""}</p></header>
    <div class="columns even">
      <div class="sheet">
        <section class="block">
          ${row(p.name ? user(p.name) : "مساحتك", p.role ? user(p.role) : "اسمك، ومجالك، وهدف تركيزك اليومي", `<button class="btn" data-act="profile">تعديل</button>`)}
          ${row("المظهر", "", segmented("المظهر", "set-theme", THEMES, state.theme))}
          ${row("صوت الوزن", "رنّة خفيفة لما ينزل وزن أو ينختم اليوم", `<button class="switch" role="switch" aria-checked="${state.sound}" aria-label="صوت الوزن" data-act="sound"></button>`)}
          ${installRow(install)}
        </section>
        <section class="block">
          ${blockHead("نسخة احتياطية")}
          <div class="actions">
            <button class="btn" data-act="export">${icon("download", 16)}تصدير</button>
            <label class="btn">${icon("upload", 16)}استيراد<input type="file" accept=".json,application/json" data-input="import" class="sr" /></label>
            <button class="btn danger" data-act="reset">مسح الكل</button>
          </div>
          <p class="note"><a href="about.html">عن ميزان وكيف انبنى</a></p>
        </section>
      </div>
      <div class="sheet">${syncBlock(sync)}</div>
    </div>`;
}
