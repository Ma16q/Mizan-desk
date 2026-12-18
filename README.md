<div dir="rtl">

# ميزان

[![test](https://github.com/Ma16q/Mizan-desk/actions/workflows/test.yml/badge.svg)](https://github.com/Ma16q/Mizan-desk/actions/workflows/test.yml)

كل شي تنجزه ينزل وزنه في كفّة الشغل أو كفّة الحياة، وآخر اليوم تختمه.

**[جرّبه ببيانات تجريبية](https://ma16q.github.io/Mizan-desk/index.html?demo)** · [صفحة المشروع](https://ma16q.github.io/Mizan-desk/about.html) · [ابدأ مساحتك](https://ma16q.github.io/Mizan-desk/)

![ميزان يميل لكفّة الشغل](images/og.png)

## يومك فيه

- **الميزان جنب القائمة**: تشيّك المهمة فيطير وزنها لكفّتها. الأوزان المفرّغة هي اللي باقي عليك، والمؤشر يوريك وين يوصل يومك لو خلصتها.
- **إضافة بكلامك**: `قهوة 18` أو `تسليم الواجب الخميس ساعتين`. تشوف وش فهم قبل ما ينحفظ، وإذا صححت له مرة يتذكر. تفتح بـ `N` أو `Ctrl K`.
- **التركيز**: مؤقت ينصبّ فيه وزن، ويخلي شاشة الجوال شغالة. وإذا وقفت بدري ينحسب لك اللي سويته.
- **المال**: كم باقي لك اليوم، وتقسيم الدخل بسحبة والمجموع يبقى 100، والمصاريف المتكررة بضغطة.
- **اختم يومك**: ختم مرسوم من أوزان اليوم، ذهبي إذا كان ممتلئ ومتوازن، وينضاف لسجل الشهر.
- **بياناتك عندك**: محفوظة على جهازك، والمزامنة اختيارية عبر GitHub Gist في حسابك. الـ Gist السري غير مدرج لكنه غير مشفّر.

## الهوية

كل شي له معنى على الشاشة يجي بواحد من ثلاث أشكال: **وزن** (قرص على قد ثقل الشي)، أو **تدريج** (مسطرة لأي شي ينقاس)، أو **مؤشر** نحاسي (وين أنت الحين). وثلاث ألوان بمعنى ثابت: سماوي للشغل، نعناعي للحياة، نحاسي للمؤشر والفلوس. خط ريم كوفي للي ينقش، وريدكس برو للي ينقرأ.

</div>

## Engineering notes

Mizan is an Arabic-first daily planner built around a working balance scale. Plain HTML, CSS and ES modules, with no dependencies and no build step. The whole app is under 80 KB gzipped.

| File | Role |
| --- | --- |
| `js/logic.js` | Pure domain logic: weighing and forecasting a day, seals, budgets, streaks, the Arabic quick-capture parser, state normalisation |
| `js/scale.js` | SVG balance driven by a damped-spring simulation, reusable on any page |
| `js/seal.js`, `js/glyph.js`, `js/dial.js` | The generated parts of the identity: the day's seal, the logo and tab icon that lean with the day, the focus dial |
| `js/split.js` | Accessible multi-handle split that cannot stop adding up to 100 |
| `js/capture.js` | The capture line, used both in the page and in the command palette |
| `js/store.js`, `js/timer.js` | State, undo, cross-tab updates, Gist sync, isolated demo storage, and a timer that survives reloads |
| `js/motion.js`, `js/sound.js` | Weights in flight, rows sliding into place, and synthesised brass sounds |
| `js/views/` | One file per page, state in and HTML out; `parts.js` is the only place user text is escaped |
| `js/app.js` | Routing and actions through one delegated listener |
| `sw.js` | Network-first service worker with an offline fallback |

A few decisions worth knowing:

- The day ends at 4am, not midnight, so a late night counts toward the day it belongs to.
- The daily allowance is fixed each morning. What you spend comes off today first instead of being spread over the rest of the month.
- Saved data from every earlier version passes through `normalizeState`, so upgrades and broken imports cannot crash a view.
- Motion, sound and the live tab icon are all optional extras: with reduced motion everything settles instantly, and sound is off until asked for.

```sh
npm start   # http://localhost:5173, needs Python
npm test    # Node 22+, no install needed
```
