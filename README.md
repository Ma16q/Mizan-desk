<div dir="rtl">

# ميزان

[![test](https://github.com/Ma16q/Mizan-desk/actions/workflows/test.yml/badge.svg)](https://github.com/Ma16q/Mizan-desk/actions/workflows/test.yml)

كل شي تنجزه ينزل وزنه في كفّة الشغل أو كفّة الحياة، وتشوف يومك وين مايل.

**[جرّبه ببيانات تجريبية](https://ma16q.github.io/Mizan-desk/index.html?demo)** · [صفحة المشروع](https://ma16q.github.io/Mizan-desk/about.html) · [ابدأ مساحتك](https://ma16q.github.io/Mizan-desk/)

![ميزان يميل لكفّة الشغل](images/og.png)

## وش فيه

- **ميزان اليوم**: دقائق التركيز والمهام والعادات تنزل كأوزان، ومعه آخر سبعة أيام واقتراح للخطوة الجاية.
- **إضافة سريعة**: اكتب `قهوة 18 ريال` أو `مذاكرة الشبكات بكرة 50 دقيقة` ويعرف وين يحطها. تفتح بـ `Ctrl K`.
- **المال**: كم تقدر تصرف اليوم، محسوبة من الدخل والبنود والأيام الباقية في الشهر.
- **التركيز والعادات والأهداف والمواد وحد الريلز** في نفس المكان.
- **بياناتك عندك**: محفوظة على جهازك، والمزامنة اختيارية عبر GitHub Gist في حسابك. الـ Gist السري غير مدرج لكنه غير مشفّر.

</div>

## Engineering notes

Mizan is an Arabic-first daily planner whose home screen is a working balance scale. Plain HTML, CSS and ES modules, with no dependencies and no build step.

| File | Role |
| --- | --- |
| `js/logic.js` | Pure domain logic: weighing a day, budgets, streaks, the Arabic quick-capture parser, state normalisation |
| `js/scale.js` | SVG balance driven by a damped-spring simulation, reusable on any page |
| `js/store.js` | State, persistence, undo, cross-tab updates, Gist sync, isolated demo storage |
| `js/timer.js` | Focus timer based on an end timestamp, so throttled tabs and reloads do not lose time |
| `js/views.js` | State to HTML; all user text is escaped |
| `js/app.js` | Routing and actions through one delegated listener |
| `sw.js` | Network-first service worker with an offline fallback |

Saved data from every earlier version passes through `normalizeState`, so upgrades and broken imports cannot crash a view.

```sh
npm start   # http://localhost:5173, needs Python
npm test    # Node 22+, no install needed
```
