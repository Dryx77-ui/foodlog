"use strict";
/* ============ Hilfsfunktionen ============ */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r0 = n => Math.round(n || 0);
const r1 = n => Math.round((n || 0) * 10) / 10;
const fmt = n => r0(n).toLocaleString("de-DE");
const fmt1 = n => r1(n).toLocaleString("de-DE", { maximumFractionDigits: 1 });
const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) ? n : 0; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const z2 = n => String(n).padStart(2, "0");
const clamp01 = x => Math.max(0, Math.min(1, x || 0));
function dkey(d = new Date()) { return `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`; }
function parseKey(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); }
function addDays(k, n) { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); }
function dateLabel(k) {
  const t = dkey();
  if (k === t) return "Heute";
  if (k === addDays(t, -1)) return "Gestern";
  if (k === addDays(t, 1)) return "Morgen";
  return parseKey(k).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });
}
function norm(s) { return String(s || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss"); }
function toast(msg, ms = 2200) {
  document.querySelectorAll(".toast").forEach(t => t.remove());
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
function vibrate(ms = 30) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }

/* ============ Daten ============ */
const STORE_KEY = "foodlog-v1";
const MEALS = [
  { id: "breakfast", name: "Frühstück", ico: "🍳", share: 0.25 },
  { id: "lunch", name: "Mittagessen", ico: "🥗", share: 0.35 },
  { id: "dinner", name: "Abendessen", ico: "🍲", share: 0.30 },
  { id: "snack", name: "Snacks", ico: "🍎", share: 0.10 },
];
const MEAL = Object.fromEntries(MEALS.map(m => [m.id, m]));
const NKEYS = ["kcal", "p", "c", "f", "sugar", "fiber", "salt", "satfat"];
const DEFAULT_PROFILE = { goal: "keep", sex: "m", age: 30, height: 175, weight: 75, target: 75, activity: 1.375, pace: 0.5 };
const DEFAULT_GOALS = { kcal: 2000, cPct: 50, pPct: 20, fPct: 30, sugar: 50 };

function defaults() {
  return {
    version: 2, profile: { ...DEFAULT_PROFILE }, goals: { ...DEFAULT_GOALS }, days: {}, foods: [], recipes: [], recent: [], favs: [],
    lastAmt: {}, savedMeals: [], shop: [], weights: [], settings: { theme: "auto", shopSort: "cat" },
  };
}
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      const out = Object.assign(defaults(), d);
      out.profile = Object.assign({ ...DEFAULT_PROFILE }, d.profile || {});
      out.goals = Object.assign({ ...DEFAULT_GOALS }, d.goals || {});
      out.settings = Object.assign(defaults().settings, d.settings || {});
      ["fasting", "plan", "body", "shopHist"].forEach(k => delete out[k]);
      out.recipes = (out.recipes || []).filter(r => !r.builtin);
      return out;
    }
  } catch (e) {}
  return defaults();
}
let S = load();
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
  catch (e) { toast("Speichern fehlgeschlagen – Speicher voll?"); }
}
function emptyDay() { return { meals: { breakfast: [], lunch: [], dinner: [], snack: [] } }; }
function day(k, create) {
  let d = S.days[k];
  if (!d) { d = emptyDay(); if (create) S.days[k] = d; }
  return d;
}

/* ============ Nährwert-Rechnung ============ */
function nutOf(per100, g) { const o = {}; NKEYS.forEach(k => o[k] = (per100[k] || 0) * g / 100); return o; }
function sumN(list) { const o = {}; NKEYS.forEach(k => o[k] = 0); list.forEach(n => NKEYS.forEach(k => o[k] += n[k] || 0)); return o; }
const entryN = e => nutOf(e.per100, e.g);
function mealN(k, m) { return sumN(day(k).meals[m].map(entryN)); }
function dayEntries(k) { const d = day(k); return MEALS.flatMap(m => d.meals[m.id]); }
function dayN(k) { return sumN(dayEntries(k).map(entryN)); }
function sortedWeights() { return [...S.weights].sort((a, b) => a.date < b.date ? -1 : 1); }
function latestWeight() { const w = sortedWeights(); return w.length ? w[w.length - 1].kg : (S.profile.weight || 75); }
function goalKcal() { return S.goals.kcal; }
function macroGoals(kcal) { const g = S.goals; return { c: kcal * g.cPct / 400, p: kcal * g.pPct / 400, f: kcal * g.fPct / 900 }; }
function calcKcal(p) {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "m" ? 5 : -161);
  const tdee = bmr * p.activity;
  const adj = (p.pace || 0) * 7700 / 7;
  let k = tdee;
  if (p.goal === "lose") k = Math.max(tdee - adj, p.sex === "m" ? 1500 : 1200);
  if (p.goal === "gain") k = tdee + adj;
  return { bmr, tdee, kcal: Math.round(k / 10) * 10 };
}
function bmiOf(kg, cm) { return kg / Math.pow(cm / 100, 2); }
function bmiLabel(b) { return b < 18.5 ? "Untergewicht" : b < 25 ? "Normalgewicht" : b < 30 ? "Übergewicht" : "Adipositas"; }
// Ampel-Farbe: bis 100 % grün, bis 110 % gelb, darüber rot
function levelColor(v, max) { if (!(max > 0)) return "var(--ok)"; const r = v / max; return r <= 1.0001 ? "var(--ok)" : r <= 1.1 ? "var(--mid)" : "var(--bad)"; }

/* ============ Lebensmittel-Objekte ============ */
const foodCache = new Map();
function reg(f) { foodCache.set(f.key, f); return f.key; }
function baseUnit(f) { return f.unit === "ml" ? "ml" : "g"; }
function baseLabel(f) { return baseUnit(f) === "ml" ? "Milliliter" : "Gramm"; }
function mkEntry(food, unit, qty) {
  return {
    id: uid(), key: food.key, name: food.name, brand: food.brand || "", img: food.img || "",
    per100: { ...food.per100 }, unit: { label: unit.label, g: unit.g }, qty, g: qty * unit.g,
    src: food.src, servings: food.servings || [], bu: baseUnit(food), emoji: food.emoji || "",
  };
}
function foodFromEntry(e) {
  return { key: e.key, name: e.name, brand: e.brand, img: e.img, per100: e.per100, servings: e.servings || [], unit: e.bu || "g", src: e.src, emoji: e.emoji };
}
function amountText(e) {
  if (e.src === "quick") return "Schnelleintrag";
  const bu = e.bu || "g";
  if (e.unit.g === 1) return `${fmt1(e.qty)} ${bu}`;
  return `${fmt1(e.qty)} × ${e.unit.label} (${fmt(e.g)} ${bu})`;
}
function pushRecent(food) {
  if (food.src === "quick") return;
  const slim = { key: food.key, name: food.name, brand: food.brand, img: food.img, per100: food.per100, servings: food.servings, unit: food.unit, src: food.src, barcode: food.barcode, emoji: food.emoji, cat: food.cat, recipeId: food.recipeId };
  S.recent = [slim, ...S.recent.filter(f => f.key !== food.key)].slice(0, 50);
}
function isFav(key) { return S.favs.some(f => f.key === key); }
function allRecipes() { return S.recipes; }
function recipeFood(r) {
  const tot = sumN(r.items.map(entryN));
  const totalG = r.items.reduce((s, e) => s + e.g, 0) || 1;
  const per100 = {}; NKEYS.forEach(k => per100[k] = tot[k] * 100 / totalG);
  return { key: "r:" + r.id, name: r.name, brand: "Rezept", per100, servings: [{ label: "Portion", g: totalG / (r.portions || 1) }], unit: "g", src: "recipe", emoji: r.emoji || "🍽️", recipeId: r.id };
}
function per100Line(f) { return `${fmt(f.per100.kcal)} kcal / 100 ${baseUnit(f)}`; }
function catEmoji(f) {
  const c = f.cat || "";
  return { "Obst": "🍎", "Gemüse": "🥦", "Hülsenfrüchte & Nüsse": "🥜", "Getreide & Brot": "🍞", "Milch & Ei": "🥛", "Fleisch & Fisch": "🍗", "Fette & Soßen": "🫒", "Süßes & Snacks": "🍫", "Getränke": "🥤", "Gerichte & Fast Food": "🍕" }[c] || (f.src === "own" ? "⭐" : f.src === "off" ? "🛒" : "🍽️");
}

/* ============ Fenster (Sheets) & Zurück-Taste ============ */
const sheets = [];
function openSheet(o) {
  const ov = document.createElement("div");
  ov.className = "overlay" + (o.full ? " full" : "");
  const sh = document.createElement("div"); sh.className = "sheet"; ov.appendChild(sh);
  const obj = Object.assign({ ov, sh }, o);
  sheets.push(obj);
  $("#sheets").appendChild(ov);
  ov.addEventListener("click", e => { if (e.target === ov && topSheet() === obj) closeSheets(1); });
  refreshSheet(obj);
  return obj;
}
function refreshSheet(obj) { if (!obj) return; const y = obj.sh.scrollTop; obj.sh.innerHTML = obj.render(); obj.sh.scrollTop = y; obj.mount && obj.mount(obj); }
function sheetById(id) { return sheets.find(s => s.id === id); }
function topSheet() { return sheets[sheets.length - 1]; }
function closeSheets(n = 1) {
  n = Math.min(n, sheets.length);
  for (let i = 0; i < n; i++) { const o = sheets.pop(); o.ov.remove(); o.onClose && o.onClose(); }
}
// Ein "Wächter"-Eintrag im Verlauf fängt die Zurück-Taste ab:
// Fenster zu → zurück zum Tagebuch → Frage "App schließen?"
let guardArmed = false, exitShown = false, exitClosing = false;
function armGuard() { try { history.pushState({ fl: 1 }, ""); guardArmed = true; } catch (e) {} }
window.addEventListener("popstate", () => {
  guardArmed = false;
  if (sheets.length) {
    if (topSheet().id === "exit") { exitShown = false; closeSheets(1); armGuard(); return; }
    closeSheets(1); armGuard(); return;
  }
  if (UI.tab !== "diary") { dictStop(); UI.tab = "diary"; render(); window.scrollTo(0, 0); armGuard(); return; }
  showExit();
});
function showExit() {
  exitShown = true;
  openSheet({
    id: "exit", onClose: () => { if (exitShown) { exitShown = false; armGuard(); } },
    render: () => `<div style="text-align:center;padding:24px 4px 4px"><div style="font-size:2.4rem">👋</div>
      <h3 style="font-size:1.25rem;margin:8px 0 6px">App wirklich schließen?</h3>
      <p class="muted" style="margin:0">Drück nochmal die Zurück-Taste, dann ist die App zu.</p></div>
      <div class="btns"><button class="btn sec" data-act="exit-stay">Hierbleiben</button><button class="btn" data-act="exit-close">Schließen</button></div>`,
  });
}
const head = (title, extra = "") => `<div class="sheet-head"><button class="iconbtn" data-act="close">✕</button><h3>${title}</h3>${extra}</div>`;

/* ============ Darstellung ============ */
// Kalorien-Bogen: 270°, unten offen
function gauge(size, stroke, pct, color, inner) {
  const c = size / 2, r = (size - stroke) / 2, C = 2 * Math.PI * r, L = C * 0.75, p = clamp01(pct);
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><g transform="rotate(135 ${c} ${c})">
    <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${L} ${C}"/>
    ${p > 0 ? `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${Math.max(0.01, L * p)} ${C}"/>` : ""}
  </g></svg><div class="ring-txt">${inner}</div></div>`;
}
function bar(v, max, cls = "") { const p = max > 0 ? Math.min(100, v / max * 100) : 0; return `<div class="bar ${cls}"><i style="width:${p}%;background:${levelColor(v, max)}"></i></div>`; }
function applyTheme() {
  document.documentElement.dataset.theme = S.settings.theme || "auto";
}

const UI = { tab: "diary", date: dkey(), recipeFilter: "", kitchen: "shop", mealPage: null };
const VIEWS = {};
function render() {
  applyTheme();
  $("#root").innerHTML = `<div class="app"><main id="view">${VIEWS[UI.tab]()}</main></div>${renderNav()}`;
}
function rerenderView() {
  const v = $("#view"); if (!v) return render();
  const y = window.scrollY; v.innerHTML = VIEWS[UI.tab](); window.scrollTo(0, y);
}
function refreshDiary() { rerenderView(); const m = sheetById("meal"); if (m) refreshSheet(m); }
function renderNav() {
  const tabs = [["diary", "📔", "Tagebuch"], ["kitchen", "🛒", "Küche"], ["profile", "👤", "Profil"]];
  return `<nav class="tabs"><div class="in">${tabs.map(([id, i, l]) => `<button data-act="tab" data-tab="${id}" class="${UI.tab === id ? "on" : ""}"><span class="i">${i}</span>${l}</button>`).join("")}</div></nav>`;
}

/* ============ Aktionen (Klicks) ============ */
const ACT = {}, FORMS = {}, INP = {}, CHG = {};
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]");
  if (t && ACT[t.dataset.act]) { e.preventDefault(); ACT[t.dataset.act](t.dataset, t, e); }
  if (!guardArmed && !exitShown) { if (exitClosing) exitClosing = false; else armGuard(); }
});
document.addEventListener("submit", e => { e.preventDefault(); const f = FORMS[e.target.dataset.form]; f && f(e.target, e.submitter); });
document.addEventListener("input", e => { const t = e.target.closest("[data-in]"); if (t && INP[t.dataset.in]) INP[t.dataset.in](t, e); });
document.addEventListener("change", e => { const t = e.target.closest("[data-chg]"); if (t && CHG[t.dataset.chg]) CHG[t.dataset.chg](t, e); });
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.id === "fdamt") {
    e.preventDefault(); e.target.blur();
    if (FD.ctx.mode === "edit") ACT["fd-save"](); else if (FD.ctx.mode === "swap") ACT["fd-swap"](); else if (FD.ctx.mode === "recipe" || FD.ctx.meal) ACT["fd-add"]();
  }
});
ACT.close = () => closeSheets(1);
ACT["exit-stay"] = () => closeSheets(1);
ACT["exit-close"] = () => {
  exitShown = false; exitClosing = true; closeSheets(1);
  try { window.close(); } catch (e) {}
  setTimeout(() => toast("Drück jetzt einfach nochmal Zurück"), 250);
};
ACT.tab = d => { dictStop(); UI.tab = d.tab; render(); window.scrollTo(0, 0); };

/* ============ Tagebuch ============ */
function macroCol(name, v, g, cls = "") {
  return `<div class="macro ${cls}"><small>${name}</small>${bar(v, g, cls)}<span><b>${fmt(v)}</b> / ${fmt(g)} g</span></div>`;
}
VIEWS.diary = () => {
  const k = UI.date, n = dayN(k), goal = goalKcal(), mg = macroGoals(goal), left = goal - n.kcal, d = day(k), over = left < 0;
  const summary = `<section class="summary">
    <div class="sum-row">
      <div class="sum-side"><b>${fmt(n.kcal)}</b><span>Gegessen</span></div>
      ${gauge(176, 15, n.kcal / goal, levelColor(n.kcal, goal), `<b style="${over ? "color:var(--bad)" : ""}">${fmt(Math.abs(left))}</b><span>${over ? "kcal zu viel" : "kcal übrig"}</span>`)}
      <div class="sum-side"><b>${fmt(goal)}</b><span>Ziel</span></div>
    </div>
    <div class="macros">${macroCol("Kohlenhydrate", n.c, mg.c)}${macroCol("Eiweiß", n.p, mg.p)}${macroCol("Fett", n.f, mg.f)}</div>
    <div class="macros sugar"><span></span>${macroCol("Zucker", n.sugar, S.goals.sugar, "thin")}<span></span></div>
    ${k === dkey() ? `<button class="wpr" data-act="wpr">💡 Was passt noch rein?</button>` : ""}
  </section>`;
  const meals = MEALS.map(m => {
    const list = d.meals[m.id], mn = mealN(k, m.id), rec = goal * m.share;
    const yest = !list.length && k === dkey() && day(addDays(k, -1)).meals[m.id].length;
    return `<div class="meal-card"><div class="meal-line">
        <button class="meal-main" data-act="meal-open" data-meal="${m.id}"><span class="meal-ico">${m.ico}</span>
          <span class="grow"><b class="meal-name">${m.name}</b><small class="muted">${list.length ? `${list.length} ${list.length === 1 ? "Eintrag" : "Einträge"} · ` : ""}${fmt(mn.kcal)} / ${fmt(rec)} kcal</small></span><span class="arrow">›</span></button>
        <button class="addbtn" data-act="add-food" data-meal="${m.id}" aria-label="Hinzufügen">+</button></div>
      ${yest ? `<button class="chip" style="margin-top:10px" data-act="meal-repeat" data-meal="${m.id}">↻ Wie gestern (${fmt(mealN(addDays(k, -1), m.id).kcal)} kcal)</button>` : ""}</div>`;
  }).join("");
  const lw = latestWeight(), tgt = S.profile.target;
  return `<header class="topbar datebar">
      <button class="iconbtn" data-act="day-prev">‹</button>
      <button class="date-title" data-act="day-pick">${dateLabel(k)} ▾</button>
      <button class="iconbtn" data-act="day-next">›</button>
      <input type="date" id="daypick" value="${k}" data-chg="daypick" style="position:absolute;opacity:0;pointer-events:none;width:1px;height:1px">
    </header>
    ${summary}
    <h2>Ernährung</h2>${meals}
    <h2>Gewicht</h2>
    <div class="card"><div class="row"><span class="meal-ico">⚖️</span><div class="grow"><b style="font-size:1.1rem">${fmt1(lw)} kg</b><small class="muted" style="display:block">Ziel ${fmt1(tgt)} kg${Math.abs(lw - tgt) < 0.05 ? " · erreicht 🎉" : ` · noch ${fmt1(Math.abs(lw - tgt))} kg`}</small></div>
      <button class="btn small" data-act="add-weight">Eintragen</button></div></div>
    <div style="height:80px"></div>
    <div class="fabs"><button class="fab sec" data-act="qa-open">⚡ Schnell</button><button class="fab" data-act="fab-scan">▥ Scannen</button></div>`;
};
ACT["day-prev"] = () => { UI.date = addDays(UI.date, -1); rerenderView(); };
ACT["day-next"] = () => { UI.date = addDays(UI.date, 1); rerenderView(); };
ACT["day-pick"] = () => { const i = $("#daypick"); try { i.showPicker(); } catch (e) { i.click(); } };
CHG.daypick = t => { if (t.value) { UI.date = t.value; rerenderView(); } };
ACT["meal-repeat"] = d => {
  const src = day(addDays(UI.date, -1)).meals[d.meal];
  const tgt = day(UI.date, true).meals[d.meal];
  src.forEach(e => tgt.push({ ...e, id: uid() }));
  save(); vibrate(); refreshDiary(); toast(`${MEAL[d.meal].name} von gestern übernommen`);
};
ACT["fab-scan"] = () => { Object.assign(ADD, { mode: "diary", meal: null, date: UI.date }); ACT.scan(); };
ACT["edit-entry"] = d => {
  const e = day(UI.date).meals[d.meal].find(x => x.id === d.id); if (!e) return;
  openFood(foodFromEntry(e), { mode: "edit", meal: d.meal, date: UI.date, entry: e });
};
function guessMeal() { const h = new Date().getHours(); return h < 11 ? "breakfast" : h < 15 ? "lunch" : h < 17 ? "snack" : h < 22 ? "dinner" : "snack"; }

/* ============ Seite einer Mahlzeit ============ */
ACT["meal-open"] = d => { UI.mealPage = d.meal; openSheet({ id: "meal", full: true, render: renderMeal }); };
function renderMeal() {
  const m = MEAL[UI.mealPage], k = UI.date, list = day(k).meals[m.id], n = mealN(k, m.id), rec = goalKcal() * m.share;
  const yest = !list.length && k === dkey() && day(addDays(k, -1)).meals[m.id].length;
  return `${head(`${m.ico} ${m.name}`, list.length ? `<button class="iconbtn" data-act="meal-menu" data-meal="${m.id}">⋯</button>` : "")}
    <div class="card meal-sum"><div class="row between"><div><b style="font-size:1.7rem">${fmt(n.kcal)}</b> <span class="muted">/ ${fmt(rec)} kcal</span></div><small class="muted">${dateLabel(k)}</small></div>
      <div class="mini-macros" style="margin-top:12px"><div><b>${fmt1(n.c)} g</b><small class="muted">Kohlenh.</small></div><div><b>${fmt1(n.p)} g</b><small class="muted">Eiweiß</small></div><div><b>${fmt1(n.f)} g</b><small class="muted">Fett</small></div><div><b>${fmt1(n.sugar)} g</b><small class="muted">Zucker</small></div></div></div>
    <div class="actions3">
      <button class="act-big" data-act="add-food" data-meal="${m.id}"><span>🔍</span>Suchen</button>
      <button class="act-big" data-act="meal-scan" data-meal="${m.id}"><span>▥</span>Scannen</button>
      <button class="act-big" data-act="qa-open" data-meal="${m.id}"><span>⚡</span>Schnell</button>
    </div>
    ${yest ? `<button class="chip" style="margin-bottom:12px" data-act="meal-repeat" data-meal="${m.id}">↻ Wie gestern (${fmt(mealN(addDays(k, -1), m.id).kcal)} kcal)</button>` : ""}
    ${list.length ? `<div class="card" style="padding:4px 14px">${list.map(e => `<button class="entry" data-act="edit-entry" data-meal="${m.id}" data-id="${e.id}">
        <div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))}${e.brand && e.src !== "recipe" ? " · " + esc(e.brand) : ""}</small></div>
        <span class="kc">${fmt(entryN(e).kcal)} kcal</span></button>`).join("")}</div>
      <small class="muted" style="display:block;text-align:center">Antippen zum Ändern oder Löschen</small>`
      : `<div class="empty">Noch nichts eingetragen.</div>`}`;
}
ACT["meal-scan"] = d => { Object.assign(ADD, { mode: "diary", meal: d.meal, date: UI.date }); ACT.scan(); };
ACT["meal-menu"] = d => {
  const m = MEAL[d.meal];
  openSheet({ id: "mealmenu", render: () => `${head(m.name)}
    <div class="card"><b>Auf anderen Tag kopieren</b><label>Datum</label><input type="date" id="copydate" value="${addDays(UI.date, 1)}">
      <button class="btn sec" style="margin-top:10px" data-act="meal-copy" data-meal="${m.id}">Kopieren</button></div>
    <div class="card"><b>Als feste Mahlzeit speichern</b><small class="muted" style="display:block">Später mit einem Tipp komplett eintragen (beim Suchen unter „Mahlzeiten“).</small>
      <div class="row" style="margin-top:10px"><input id="savemealname" value="Mein ${m.name}"><button class="btn small" data-act="meal-save" data-meal="${m.id}">Speichern</button></div></div>
    <div class="card"><button class="list-btn" data-act="meal-to-recipe" data-meal="${m.id}"><span class="ico">📖</span><span class="grow">Als Rezept speichern</span><span class="arrow">›</span></button>
    <button class="list-btn" data-act="meal-clear" data-meal="${m.id}"><span class="ico">🗑️</span><span class="grow" style="color:var(--bad)">Mahlzeit leeren</span></button></div>` });
};
ACT["meal-copy"] = d => {
  const to = $("#copydate").value; if (!to) return;
  const src = day(UI.date).meals[d.meal];
  const tgt = day(to, true).meals[d.meal];
  src.forEach(e => tgt.push({ ...e, id: uid() })); save(); closeSheets(1); refreshDiary(); toast(`${src.length} Einträge nach ${dateLabel(to)} kopiert`);
};
ACT["meal-clear"] = d => { if (!confirm("Alle Einträge dieser Mahlzeit löschen?")) return; day(UI.date, true).meals[d.meal] = []; save(); closeSheets(1); refreshDiary(); };
ACT["meal-to-recipe"] = d => {
  const items = day(UI.date).meals[d.meal].map(e => ({ ...e, id: uid() }));
  closeSheets(1);
  openRecipeEditor({ id: null, name: `Mein ${MEAL[d.meal].name}`, portions: 1, emoji: MEAL[d.meal].ico, steps: "", items });
};
ACT["meal-save"] = d => {
  const items = day(UI.date).meals[d.meal];
  const name = ($("#savemealname").value || "").trim() || `Mein ${MEAL[d.meal].name}`;
  S.savedMeals.unshift({ id: uid(), name, ico: MEAL[d.meal].ico, items: items.map(e => ({ ...e, id: uid() })) });
  save(); closeSheets(1); toast("Gespeichert – findest du beim Suchen unter „Mahlzeiten“", 3000);
};

/* ============ Lebensmittel suchen & hinzufügen ============ */
const ADD = { mode: "diary", meal: "breakfast", date: dkey(), tab: "recent" };
const SR = { q: "", online: null, loading: false, error: "", ctrl: null, timer: null };
ACT["add-food"] = d => openAdd({ mode: "diary", meal: d.meal || guessMeal(), date: UI.date });
function openAdd(ctx) {
  Object.assign(ADD, ctx); SR.q = ctx.q || ""; SR.online = null; SR.loading = !!ctx.q; SR.error = "";
  if (ctx.q) setTimeout(runOnlineSearch, 0);
  openSheet({
    id: "add", full: true, onClose: () => { SR.ctrl && SR.ctrl.abort(); },
    render: () => {
      const title = ADD.mode === "recipe" ? "Zutat hinzufügen" : ADD.mode === "swap" ? "Lebensmittel auswählen" : `${MEAL[ADD.meal].ico} ${MEAL[ADD.meal].name}`;
      return `${head(title)}
        <div class="searchbar"><input id="q" type="search" placeholder="Lebensmittel oder Marke suchen" autocomplete="off" data-in="search" value="${esc(SR.q)}">${ADD.mode !== "swap" ? `<button class="scanbtn" data-act="scan" aria-label="Scannen">▥</button>` : ""}</div>
        <div id="addres">${addResults()}</div>`;
    },
  });
}
function refreshAddResults() { const el = $("#addres"); if (el) el.innerHTML = addResults(); }
function foodRow(f) {
  reg(f);
  const pic = f.img ? `<img src="${esc(f.img)}" loading="lazy" alt="">` : `<span class="ph">${f.emoji || catEmoji(f)}</span>`;
  const last = lastUnitFor(f);
  const sub = last ? `zuletzt ${amountText({ unit: last.unit, qty: last.qty, g: last.qty * last.unit.g, bu: baseUnit(f) })} · ${fmt(nutOf(f.per100, last.qty * last.unit.g).kcal)} kcal`
    : [f.brand && f.src !== "recipe" ? f.brand : "", f.src === "recipe" ? `${fmt(f.per100.kcal * f.servings[0].g / 100)} kcal / Portion` : per100Line(f)].filter(Boolean).join(" · ");
  return `<div class="food-row"><button class="open" data-act="open-food" data-key="${esc(f.key)}">${pic}<span class="grow"><div class="nm">${esc(f.name)}</div><small class="muted">${esc(sub)}</small></span></button>
    <button class="plus" data-act="quick-add" data-key="${esc(f.key)}" aria-label="Schnell hinzufügen">+</button></div>`;
}
function localSearch(q) {
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length) return [];
  const pool = [...S.foods, ...allRecipes().map(recipeFood), ...S.favs, ...S.recent, ...BASIC_FOODS];
  const seen = new Set(), out = [];
  for (const f of pool) {
    if (seen.has(f.key)) continue;
    const hay = norm(f.name + " " + (f.brand || ""));
    if (words.every(w => hay.includes(w))) { seen.add(f.key); out.push(f); }
  }
  const w0 = words[0];
  out.sort((a, b) => (norm(b.name).startsWith(w0) - norm(a.name).startsWith(w0)) || a.name.length - b.name.length);
  return out.slice(0, 30);
}
const ADD_TABS = [["recent", "⏱️", "Zuletzt"], ["favs", "⭐", "Favoriten"], ["meals", "🍽️", "Mahlzeiten"], ["own", "✏️", "Eigene"], ["recipes", "📖", "Rezepte"], ["basic", "🥕", "Basis"]];
function addResults() {
  if (SR.q.trim()) {
    const loc = localSearch(SR.q);
    let html = loc.length ? `<div class="section-lbl">Gespeichert & Grundnahrungsmittel</div>${loc.map(foodRow).join("")}` : "";
    html += `<div class="section-lbl">Produkte aus dem Supermarkt</div>`;
    if (SR.loading) html += `<div class="spinner"></div>`;
    else if (SR.error) html += `<div class="empty">${esc(SR.error)}</div>`;
    else if (SR.online && SR.online.length) html += SR.online.map(foodRow).join("");
    else if (SR.online) html += `<div class="empty">Keine Produkte gefunden.<br><button class="btn sec small" style="margin-top:10px" data-act="own-food-new">Eigenes Lebensmittel anlegen</button></div>`;
    return html;
  }
  const tabs = ADD_TABS.filter(t => !(ADD.mode === "swap" && t[0] === "meals"));
  if (!tabs.some(t => t[0] === ADD.tab)) ADD.tab = "recent";
  let body, list = [];
  if (ADD.tab === "recent") list = S.recent;
  if (ADD.tab === "favs") list = S.favs;
  if (ADD.tab === "own") list = S.foods;
  if (ADD.tab === "recipes") list = allRecipes().map(recipeFood);
  const emptyTxt = { recent: "Hier erscheinen deine zuletzt gegessenen Lebensmittel.", favs: "Noch keine Favoriten.<br>Öffne ein Lebensmittel und tippe oben rechts auf ☆.", own: "Noch keine eigenen Lebensmittel.", recipes: "Noch keine Rezepte. Leg welche unter Küche → Rezepte an." }[ADD.tab];
  if (ADD.tab === "basic") {
    const cats = [...new Set(BASIC_FOODS.map(f => f.cat))];
    body = cats.map(c => `<div class="section-lbl">${c}</div>${BASIC_FOODS.filter(f => f.cat === c).map(foodRow).join("")}`).join("");
  } else if (ADD.tab === "meals") body = savedMealsHtml();
  else body = list.length ? list.map(foodRow).join("") : `<div class="empty">${emptyTxt}</div>`;
  const extra = ADD.mode === "diary" || ADD.mode === "recipe" ? `<div class="chips" style="margin:4px 0 2px"><button class="chip" data-act="own-food-new">+ Eigenes Lebensmittel</button>${ADD.mode === "diary" ? `<button class="chip" data-act="quick-kcal" data-meal="${ADD.meal}">⚡ Nur Kalorien</button>` : ""}</div>` : "";
  return `<div class="tabgrid">${tabs.map(([id, i, l]) => `<button class="${ADD.tab === id ? "on" : ""}" data-act="add-tab" data-tab="${id}"><span>${i}</span>${l}</button>`).join("")}</div>${extra}${body}`;
}
ACT["add-tab"] = d => { ADD.tab = d.tab; refreshAddResults(); };
INP.search = t => {
  SR.q = t.value; clearTimeout(SR.timer); SR.ctrl && SR.ctrl.abort();
  SR.online = null; SR.error = ""; SR.loading = SR.q.trim().length >= 2;
  refreshAddResults();
  if (SR.q.trim().length >= 2) SR.timer = setTimeout(runOnlineSearch, 500);
};
async function runOnlineSearch() {
  const q = SR.q.trim(); if (q.length < 2) return;
  const ctrl = new AbortController(); SR.ctrl = ctrl;
  try {
    const list = await offSearch(q, ctrl.signal);
    if (ctrl.signal.aborted || q !== SR.q.trim()) return;
    SR.online = list; SR.loading = false;
  } catch (e) {
    if (ctrl.signal.aborted && q !== SR.q.trim()) return;
    SR.loading = false; SR.online = null;
    SR.error = navigator.onLine === false ? "Keine Internetverbindung – Grundnahrungsmittel und Gespeichertes funktionieren trotzdem." : "Die Produktsuche antwortet gerade nicht. Versuch es gleich nochmal.";
  }
  refreshAddResults();
}

/* ============ Saved Meals (feste Mahlzeiten) ============ */
function smKcal(sm) { return sumN(sm.items.map(entryN)).kcal; }
function savedMealsHtml() {
  if (!S.savedMeals.length) return `<div class="empty">Noch keine festen Mahlzeiten.<br>Öffne im Tagebuch eine Mahlzeit, tippe oben rechts auf ⋯ → „Als feste Mahlzeit speichern“.</div>`;
  return S.savedMeals.map(sm => `<div class="food-row"><button class="open" data-act="sm-open" data-id="${sm.id}"><span class="ph">${sm.ico || "🍽️"}</span><span class="grow"><div class="nm">${esc(sm.name)}</div><small class="muted">${sm.items.length} Lebensmittel · ${fmt(smKcal(sm))} kcal</small></span></button>
    <button class="plus" data-act="sm-add" data-id="${sm.id}">+</button></div>`).join("");
}
ACT["sm-add"] = d => {
  const sm = S.savedMeals.find(x => x.id === d.id); if (!sm) return;
  const copies = sm.items.map(e => ({ ...e, id: uid() }));
  if (ADD.mode === "recipe") { RD.items.push(...copies); const ed = sheetById("recipe-edit"); if (ed) refreshSheet(ed); }
  else { day(ADD.date, true).meals[ADD.meal].push(...copies); save(); refreshDiary(); }
  vibrate(); toast(`${sm.name} eingetragen (${fmt(smKcal(sm))} kcal)`);
  const add = sheetById("add"); if (add) closeSheets(sheets.length - sheets.indexOf(add));
};
ACT["sm-open"] = d => {
  const sm = S.savedMeals.find(x => x.id === d.id); if (!sm) return;
  const t = sumN(sm.items.map(entryN)), canAdd = !!sheetById("add");
  openSheet({ id: "sm", render: () => `${head(esc(sm.name))}
    <div class="card"><div class="stat-grid"><div><b>${fmt(t.kcal)}</b><small class="muted">kcal</small></div><div><b>${fmt(t.p)} g</b><small class="muted">Eiweiß</small></div><div><b>${fmt(t.sugar)} g</b><small class="muted">Zucker</small></div></div>
    <div class="entries">${sm.items.map(e => `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))}</small></div><span class="kc">${fmt(entryN(e).kcal)} kcal</span></div>`).join("")}</div></div>
    ${canAdd ? `<button class="btn" data-act="sm-add" data-id="${sm.id}">Alles eintragen</button>` : ""}
    <div class="btns"><button class="btn danger" data-act="sm-del" data-id="${sm.id}">Mahlzeit löschen</button></div>` });
};
ACT["sm-del"] = d => {
  if (!confirm("Diese feste Mahlzeit löschen?")) return;
  S.savedMeals = S.savedMeals.filter(x => x.id !== d.id); save(); closeSheets(1); refreshAddResults();
  const l = sheetById("smlist"); if (l) refreshSheet(l);
};

/* ============ Open Food Facts ============ */
const OFF_FIELDS = "code,product_name,product_name_de,generic_name_de,brands,nutriments,serving_size,serving_quantity,image_front_small_url,image_small_url,quantity,product_quantity,countries_tags,unique_scans_n";
async function fetchT(url, signal, ms) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  const on = () => c.abort(); signal && signal.addEventListener("abort", on);
  try { return await fetch(url, { signal: c.signal }); }
  finally { clearTimeout(t); signal && signal.removeEventListener("abort", on); }
}
function pickStr(v) {
  if (!v) return "";
  if (Array.isArray(v)) return v.filter(Boolean).join(", ");
  if (typeof v === "object") return v.de || v.main || v.en || Object.values(v)[0] || "";
  return String(v);
}
function offToFood(p) {
  if (!p) return null;
  const n = p.nutriments || {};
  let kcal = n["energy-kcal_100g"];
  if (kcal == null && n["energy_100g"] != null) kcal = n["energy_100g"] / 4.184;
  if (kcal == null || isNaN(kcal)) return null;
  const name = pickStr(p.product_name_de) || pickStr(p.product_name) || pickStr(p.generic_name_de);
  if (!name) return null;
  const qty = pickStr(p.quantity);
  const isMl = /\d\s*(ml|cl|l)\b/i.test(qty);
  const servings = [];
  const sq = parseFloat(p.serving_quantity);
  if (sq > 0) servings.push({ label: "Portion", g: sq });
  const pq = parseFloat(p.product_quantity);
  if (pq > 0 && pq < 5000) servings.push({ label: "Packung", g: pq });
  const v = k => { const x = parseFloat(n[k + "_100g"]); return isFinite(x) ? x : null; };
  const countries = Array.isArray(p.countries_tags) ? p.countries_tags : [];
  return {
    key: "off:" + p.code, barcode: p.code, name, brand: pickStr(p.brands).split(",")[0].trim(),
    img: p.image_front_small_url || p.image_small_url || "", unit: isMl ? "ml" : "g", src: "off", servings,
    per100: { kcal: +kcal, p: v("proteins") || 0, c: v("carbohydrates") || 0, f: v("fat") || 0, sugar: v("sugars"), fiber: v("fiber"), salt: v("salt"), satfat: v("saturated-fat") },
    _de: countries.includes("en:germany") || !!p.product_name_de, _scans: +p.unique_scans_n || 0, _full: v("sugars") != null && v("proteins") != null,
  };
}
// Sortiert Treffer: passender Name, in Deutschland verkauft, oft gescannt, mit Foto, vollständige Werte
function rankOff(list, q) {
  const words = norm(q).split(/\s+/).filter(Boolean), seen = new Set();
  return list.filter(f => { const k = norm(f.name + "|" + f.brand); if (seen.has(k)) return false; seen.add(k); return true; })
    .map((f, i) => {
      const nm = norm(f.name), nw = nm.split(/[^a-z0-9]+/), br = norm(f.brand);
      let s = 0;
      words.forEach(w => { if (nw.includes(w)) s += 4; else if (nm.includes(w)) s += 2.5; else if (br.includes(w)) s += 1.5; else s -= 3; });
      if (words[0] && nm.startsWith(words[0])) s += 2;
      if (f._de) s += 3; if (f.img) s += 1; if (f._full) s += 1;
      s += Math.min(4, Math.log10(f._scans + 1) * 1.5) - i * 0.03;
      return [s, f];
    }).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
async function offSearch(q, signal) {
  let list = [];
  try {
    const u = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=60&langs=de&fields=${OFF_FIELDS}`;
    const r = await fetchT(u, signal, 7000);
    if (r.ok) { const j = await r.json(); list = (j.hits || []).map(offToFood).filter(Boolean); }
  } catch (e) { if (signal.aborted) throw e; }
  if (!list.length) {
    const u2 = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=50&lc=de&cc=de&sort_by=unique_scans_n&fields=${OFF_FIELDS}`;
    const r2 = await fetchT(u2, signal, 14000);
    if (!r2.ok) throw new Error("http " + r2.status);
    const j2 = await r2.json();
    list = (j2.products || []).map(offToFood).filter(Boolean);
  }
  return rankOff(list, q).slice(0, 40);
}
async function offBarcode(code) {
  const r = await fetchT(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`, null, 12000);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("http");
  const j = await r.json();
  if (j.status !== 1 || !j.product) return null;
  return offToFood({ ...j.product, code });
}

/* ============ Barcode-Scanner ============ */
let SCAN = null;
ACT.scan = () => {
  openSheet({
    id: "scan", full: true, onClose: stopScanner,
    render: () => `${head(ADD.mode === "diary" && ADD.meal ? `Scannen · ${MEAL[ADD.meal].name}` : "Strichcode scannen")}
      <div class="scanwrap"><video playsinline muted autoplay></video><div class="scanframe"></div><div class="scanline"></div></div>
      <p id="scanmsg" class="muted" style="text-align:center">Halte den Strichcode in den Rahmen.</p>
      <label>Oder Nummer eintippen</label>
      <div class="searchbar"><input id="manualcode" inputmode="numeric" placeholder="z. B. 4000417025005"><button class="btn small" data-act="scan-manual">Suchen</button></div>`,
    mount: o => startScanner(o),
  });
};
ACT["scan-manual"] = () => { const c = ($("#manualcode").value || "").replace(/\D/g, ""); if (c.length < 6) return toast("Bitte gültige Nummer eingeben"); stopScanner(); closeSheets(1); lookupBarcode(c); };
function scanMsg(t) { const m = $("#scanmsg"); if (m) m.textContent = t; }
async function startScanner(o) {
  const video = $("video", o.sh);
  SCAN = { active: true, stream: null, reader: null };
  const me = SCAN;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { scanMsg("Kamera nicht verfügbar – tippe die Nummer unten ein."); return; }
  try {
    if ("BarcodeDetector" in window) {
      let formats = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code", "data_matrix"];
      try { const sup = await BarcodeDetector.getSupportedFormats(); formats = formats.filter(f => sup.includes(f)); } catch (e) {}
      const det = new BarcodeDetector({ formats });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (!me.active) { stream.getTracks().forEach(t => t.stop()); return; }
      me.stream = stream; video.srcObject = stream; await video.play().catch(() => {});
      const loop = async () => {
        if (!me.active) return;
        try { if (video.readyState >= 2) { const codes = await det.detect(video); if (codes.length) { onCode(codes[0].rawValue); if (!me.active) return; } } } catch (e) {}
        setTimeout(loop, 160);
      };
      loop();
    } else {
      scanMsg("Scanner wird geladen …");
      await loadScript("https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js");
      if (!me.active) return;
      const reader = new ZXing.BrowserMultiFormatReader(); me.reader = reader;
      scanMsg("Halte den Strichcode in den Rahmen.");
      reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } }, video, (res) => { if (res && me.active) onCode(res.getText()); });
    }
  } catch (e) {
    scanMsg(e && e.name === "NotAllowedError" ? "Kamera-Zugriff wurde abgelehnt. Erlaube ihn in den Browser-Einstellungen oder tippe die Nummer ein." : "Kamera konnte nicht gestartet werden – tippe die Nummer unten ein.");
  }
}
function loadScript(src) { return new Promise((res, rej) => { if (window.ZXing) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
function stopScanner() {
  if (!SCAN) return;
  SCAN.active = false;
  try { SCAN.stream && SCAN.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  try { SCAN.reader && SCAN.reader.reset(); } catch (e) {}
  SCAN = null;
}
// Holt die Produktnummer aus Strichcodes, GS1-QR-Codes und DataMatrix-Codes
function extractGtin(raw) {
  const s = String(raw || "").trim();
  const clean = g => { while (g.length > 13 && g[0] === "0") g = g.slice(1); return g; };
  if (/^\d{8,14}$/.test(s)) return clean(s);
  let m = s.match(/\/01\/(\d{8,14})(?=[\/?#]|$)/); if (m) return clean(m[1]);
  m = s.replace(/^\][A-Za-z]\d/, "").replace(/\x1d/g, "").match(/^\(?01\)?(\d{14})/); if (m) return clean(m[1]);
  m = s.match(/[?&](?:gtin|ean|barcode|code)=(\d{8,14})/i); if (m) return clean(m[1]);
  return null;
}
function onCode(raw) {
  if (!SCAN || !SCAN.active) return;
  const code = extractGtin(raw);
  if (!code) {
    if (SCAN.lastBad !== raw) { SCAN.lastBad = raw; vibrate(20); scanMsg("Dieser Code enthält keine Produktnummer. Probier den Strichcode auf der Packung."); }
    return;
  }
  vibrate(80); stopScanner();
  if (topSheet() && topSheet().id === "scan") closeSheets(1);
  lookupBarcode(code);
}
async function lookupBarcode(code) {
  const ctx = { ...ADD, fromScan: true };
  const own = S.foods.find(f => f.barcode === code);
  if (own) return openFood(own, ctx);
  const rec = S.recent.find(f => f.barcode === code) || S.favs.find(f => f.barcode === code);
  if (rec) return openFood(rec, ctx);
  toast("Suche Produkt " + code + " …", 4000);
  try {
    const f = await offBarcode(code);
    document.querySelectorAll(".toast").forEach(t => t.remove());
    if (f) return openFood(f, ctx);
    openSheet({ id: "notfound", render: () => `${head("Nicht gefunden")}<div class="empty"><div style="font-size:3rem">🔍</div>Das Produkt <b>${esc(code)}</b> ist noch nicht in der Datenbank.<br>Leg es einfach selbst an – die Nährwerte stehen hinten auf der Packung. Beim nächsten Scan erkennt die App es sofort.</div>
      <button class="btn" data-act="own-food-new" data-barcode="${esc(code)}">Lebensmittel anlegen</button>` });
  } catch (e) {
    document.querySelectorAll(".toast").forEach(t => t.remove());
    toast("Keine Verbindung zur Produktdatenbank");
  }
}

/* ============ Lebensmittel-Detail ============ */
const FD = { food: null, ctx: null, amount: 100, unitIdx: 0, custom: false };
ACT["open-food"] = d => { const f = foodCache.get(d.key); if (f) openFood(f, ADD); };
ACT["quick-add"] = d => {
  const f = foodCache.get(d.key); if (!f) return;
  if (ADD.mode === "swap") return voiceSwap(f);
  const da = defaultAmount(f), unit = unitsOf(f)[da.idx], qty = da.qty;
  if (!addEntry(f, unit, qty, ADD)) return;
  vibrate();
  toast(`${f.name} hinzugefügt (${fmt(nutOf(f.per100, unit.g * qty).kcal)} kcal)`);
};
function unitsOf(f) { return [{ label: baseUnit(f), g: 1 }, ...(f.servings || [])]; }
// Standardmenge: letzte Menge, sonst echte Portion (nicht "Packung"), sonst 100 g/ml
function defaultAmount(f) {
  const last = lastUnitFor(f); if (last) return { idx: last.idx, qty: last.qty };
  const units = unitsOf(f), i = units.findIndex((u, k) => k > 0 && u.label !== "Packung");
  return i > 0 ? { idx: i, qty: 1 } : { idx: 0, qty: 100 };
}
function openFood(food, ctx) {
  reg(food);
  FD.food = food; FD.ctx = { ...ctx }; FD.custom = false;
  const units = unitsOf(food);
  if (ctx.mode === "edit") {
    const e = ctx.entry;
    let idx = units.findIndex(u => u.label === e.unit.label && Math.abs(u.g - e.unit.g) < 0.01);
    if (idx < 0) { food.servings = [...(food.servings || []), e.unit]; idx = units.length; }
    FD.unitIdx = idx; FD.amount = e.qty;
  } else if (ctx.preset) { FD.unitIdx = ctx.preset.idx; FD.amount = ctx.preset.qty; }
  else { const da = defaultAmount(food); FD.unitIdx = da.idx; FD.amount = da.qty; }
  openSheet({ id: "food", full: true, render: renderFood });
}
function fdUnit() { return unitsOf(FD.food)[FD.unitIdx] || { g: 1, label: "g" }; }
function fdGrams() { return FD.amount * fdUnit().g; }
const AMOUNTS_BASE = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80, 100, 125, 150, 175, 200, 250, 300, 350, 400, 500, 600, 750, 1000];
const AMOUNTS_PORT = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
function amountHtml() {
  if (FD.custom) return `<input id="fdamt" class="bigsel" type="number" inputmode="decimal" step="any" value="${FD.amount}" data-in="fd-amount">`;
  const base = fdUnit().g === 1, vals = [...(base ? AMOUNTS_BASE : AMOUNTS_PORT)];
  if (!vals.some(v => Math.abs(v - FD.amount) < 1e-9)) { vals.push(FD.amount); vals.sort((a, b) => a - b); }
  return `<select class="bigsel" data-chg="fd-amt-sel">${vals.map(v => `<option value="${v}" ${Math.abs(v - FD.amount) < 1e-9 ? "selected" : ""}>${fmt1(v)}</option>`).join("")}<option value="custom">Andere Menge …</option></select>`;
}
function unitHtml() {
  const f = FD.food;
  return `<select class="bigsel" data-chg="fd-unit">${unitsOf(f).map((u, i) => `<option value="${i}" ${i === FD.unitIdx ? "selected" : ""}>${i === 0 ? baseLabel(f) : `${esc(u.label)} (${fmt1(u.g)} ${baseUnit(f)})`}</option>`).join("")}</select>`;
}
function renderFoodLive() {
  const n = nutOf(FD.food.per100, fdGrams());
  return `<div class="bigkcal"><b>${fmt(n.kcal)}</b> <span class="muted">kcal</span><br><small class="muted">${fmt(fdGrams())} ${baseUnit(FD.food)}</small></div>
    <div class="mini-macros"><div><b>${fmt1(n.c)} g</b><small class="muted">Kohlenh.</small></div>
    <div><b>${fmt1(n.p)} g</b><small class="muted">Eiweiß</small></div>
    <div><b>${fmt1(n.f)} g</b><small class="muted">Fett</small></div>
    <div><b>${FD.food.per100.sugar == null ? "–" : fmt1(n.sugar) + " g"}</b><small class="muted">Zucker</small></div></div>`;
}
function fdUpdate() {
  const l = $("#fdlive"); if (l) l.innerHTML = renderFoodLive();
  const a = $("#fdamtwrap"); if (a && !FD.custom) a.innerHTML = amountHtml();
}
function nutTable(per100) {
  const row = (l, v, unit = "g", sub) => `<tr class="${sub ? "sub" : ""}"><td>${l}</td><td>${v == null ? "–" : fmt1(v) + " " + unit}</td></tr>`;
  return `<table class="nut">${row("Energie", per100.kcal, "kcal")}${row("Kohlenhydrate", per100.c)}${row("davon Zucker", per100.sugar, "g", 1)}${row("Ballaststoffe", per100.fiber)}${row("Eiweiß", per100.p)}${row("Fett", per100.f)}${row("davon gesättigt", per100.satfat, "g", 1)}${row("Salz", per100.salt)}</table>`;
}
function renderFood() {
  const f = FD.food, c = FD.ctx, fav = isFav(f.key);
  const pic = f.img ? `<img src="${esc(f.img)}" alt="">` : `<div class="ph">${f.emoji || catEmoji(f)}</div>`;
  let buttons = "";
  if (c.mode === "edit") buttons = `<label>Mahlzeit</label><select data-chg="fd-meal">${MEALS.map(m => `<option value="${m.id}" ${m.id === c.meal ? "selected" : ""}>${m.ico} ${m.name}</option>`).join("")}</select>
    <div class="btns"><button class="btn" data-act="fd-save">Speichern</button></div><div class="btns"><button class="btn danger" data-act="fd-delete">Eintrag löschen</button></div>`;
  else if (c.mode === "swap") buttons = `<div class="btns"><button class="btn" data-act="fd-swap">Übernehmen</button></div>`;
  else if (c.mode === "recipe") buttons = `<div class="btns"><button class="btn" data-act="fd-add">Zum Rezept hinzufügen</button></div>${c.fromScan ? `<div class="btns"><button class="btn sec" data-act="fd-add-scan">▥ Hinzufügen & nächstes scannen</button></div>` : ""}`;
  else if (c.meal) buttons = `<div class="btns"><button class="btn" data-act="fd-add">Zu ${MEAL[c.meal].name} hinzufügen</button></div>${c.fromScan ? `<div class="btns"><button class="btn sec" data-act="fd-add-scan">▥ Hinzufügen & nächstes scannen</button></div>` : ""}`;
  else buttons = `<div class="section-lbl" style="text-align:center">Wo speichern?</div><div class="mealgrid">${MEALS.map(m => `<button class="btn" data-act="fd-add-to" data-meal="${m.id}">${m.ico} ${m.name}</button>`).join("")}</div>`;
  const extra = [];
  if (f.src === "own") extra.push(`<button class="btn sec small" data-act="own-food-edit" data-key="${esc(f.key)}">✏️ Bearbeiten</button>`);
  if (f.src === "recipe" && f.recipeId) extra.push(`<button class="btn sec small" data-act="recipe-open" data-id="${esc(f.recipeId)}">📖 Rezept ansehen</button>`);
  if (f.src === "off") extra.push(`<button class="btn sec small" data-act="off-to-own" data-key="${esc(f.key)}">✏️ Werte korrigieren</button>`);
  return `<div class="sheet-head"><button class="iconbtn" data-act="close">✕</button><h3></h3><button class="iconbtn" data-act="fav" style="color:${fav ? "#f5b400" : "var(--muted)"}" aria-label="Favorit">${fav ? "★" : "☆"}</button></div>
    <div class="food-hero">${pic}<div class="grow"><h1 style="font-size:1.25rem">${esc(f.name)}</h1><small class="muted">${esc([f.brand, f.src === "off" ? "Open Food Facts" : f.src === "basic" ? "Durchschnittswerte" : ""].filter(Boolean).join(" · "))}</small></div></div>
    <div class="card">
      <div class="amount2"><div><small class="muted">Menge</small><div id="fdamtwrap">${amountHtml()}</div></div><div><small class="muted">Einheit</small>${unitHtml()}</div></div>
      <div id="fdlive">${renderFoodLive()}</div>
      ${buttons}
    </div>
    ${extra.length ? `<div class="row" style="flex-wrap:wrap;gap:8px;margin-bottom:12px">${extra.join("")}</div>` : ""}
    <div class="card"><h3>Nährwerte pro 100 ${baseUnit(f)}</h3>${nutTable(f.per100)}</div>`;
}
CHG["fd-amt-sel"] = t => {
  if (t.value === "custom") { FD.custom = true; $("#fdamtwrap").innerHTML = amountHtml(); const i = $("#fdamt"); i.focus(); i.select(); return; }
  FD.amount = +t.value; fdUpdate();
};
INP["fd-amount"] = t => { FD.amount = Math.max(0, num(t.value)); const l = $("#fdlive"); if (l) l.innerHTML = renderFoodLive(); };
CHG["fd-unit"] = t => {
  const units = unitsOf(FD.food), old = units[FD.unitIdx]; FD.unitIdx = +t.value; const nu = units[FD.unitIdx];
  if (old.g === 1 && nu.g !== 1) FD.amount = 1;
  else if (old.g !== 1 && nu.g === 1) FD.amount = r0(FD.amount * old.g);
  FD.custom = false; fdUpdate();
};
CHG["fd-meal"] = t => { FD.ctx.meal = t.value; };
ACT.fav = () => {
  const f = FD.food;
  if (isFav(f.key)) S.favs = S.favs.filter(x => x.key !== f.key);
  else S.favs.unshift({ key: f.key, name: f.name, brand: f.brand, img: f.img, per100: f.per100, servings: f.servings, unit: f.unit, src: f.src, barcode: f.barcode, emoji: f.emoji, cat: f.cat, recipeId: f.recipeId });
  save(); refreshSheet(sheetById("food")); refreshAddResults();
  toast(isFav(f.key) ? "Gespeichert – findest du beim Suchen unter „⭐ Favoriten“" : "Aus Favoriten entfernt", 2600);
};
function rememberAmt(food, unit, qty) { if (food.src !== "quick") S.lastAmt[food.key] = { label: unit.label, g: unit.g, qty }; }
function lastUnitFor(food) {
  const la = S.lastAmt[food.key]; if (!la) return null;
  const units = unitsOf(food);
  const idx = units.findIndex(u => u.label === la.label && Math.abs(u.g - la.g) < 0.01);
  return idx >= 0 ? { idx, unit: units[idx], qty: la.qty } : null;
}
function addEntry(food, unit, qty, ctx) {
  if (!(qty > 0)) { toast("Bitte eine Menge eingeben"); return false; }
  if (ctx.mode !== "recipe" && !ctx.meal) { toast("Bitte eine Mahlzeit wählen"); return false; }
  rememberAmt(food, unit, qty);
  const e = mkEntry(food, unit, qty);
  if (ctx.mode === "recipe") {
    RD.items.push(e); save();
    const ed = sheetById("recipe-edit"); if (ed) refreshSheet(ed);
  } else {
    day(ctx.date, true).meals[ctx.meal].push(e);
    pushRecent(food); save(); refreshDiary();
  }
  return true;
}
ACT["fd-add-to"] = d => { FD.ctx.meal = d.meal; ACT["fd-add"](); };
ACT["fd-add"] = () => {
  if (!addEntry(FD.food, fdUnit(), FD.amount, FD.ctx)) return;
  vibrate();
  toast(FD.ctx.mode === "recipe" ? "Zutat hinzugefügt" : `Zu ${MEAL[FD.ctx.meal].name} hinzugefügt`);
  const add = sheetById("add");
  closeSheets(add ? sheets.length - sheets.indexOf(add) : 1);
};
ACT["fd-add-scan"] = () => {
  if (!addEntry(FD.food, fdUnit(), FD.amount, FD.ctx)) return;
  vibrate(); toast(FD.food.name + " hinzugefügt");
  closeSheets(1); ACT.scan();
};
ACT["fd-save"] = () => {
  const c = FD.ctx, e = c.entry, unit = fdUnit();
  if (!(FD.amount > 0)) return toast("Bitte eine Menge eingeben");
  const d = day(c.date, true);
  Object.keys(d.meals).forEach(m => d.meals[m] = d.meals[m].filter(x => x.id !== e.id));
  Object.assign(e, { unit: { label: unit.label, g: unit.g }, qty: FD.amount, g: FD.amount * unit.g, servings: FD.food.servings || [] });
  d.meals[c.meal].push(e); rememberAmt(FD.food, unit, FD.amount);
  save(); closeSheets(1); refreshDiary(); toast("Gespeichert");
};
ACT["fd-delete"] = () => {
  const c = FD.ctx, d = day(c.date, true);
  Object.keys(d.meals).forEach(m => d.meals[m] = d.meals[m].filter(x => x.id !== c.entry.id));
  save(); closeSheets(1); refreshDiary(); toast("Eintrag gelöscht");
};

/* ============ Nur Kalorien eintragen ============ */
let QK = { meal: null, date: dkey() };
ACT["quick-kcal"] = d => {
  QK = { meal: d.meal || null, date: UI.date };
  openSheet({ id: "quickkcal", render: () => `${head("Nur Kalorien eintragen")}
    <form data-form="quick"><label>Bezeichnung</label><input name="name" placeholder="z. B. Kuchen bei Oma">
    <label>Kalorien (kcal)</label><input name="kcal" type="number" inputmode="decimal" required>
    <div class="grid2"><div><label>Kohlenh. (g)</label><input name="c" type="number" inputmode="decimal"></div><div><label>davon Zucker (g)</label><input name="sugar" type="number" inputmode="decimal"></div><div><label>Eiweiß (g)</label><input name="p" type="number" inputmode="decimal"></div><div><label>Fett (g)</label><input name="f" type="number" inputmode="decimal"></div></div>
    ${QK.meal ? `<div class="btns"><button class="btn" type="submit">Zu ${MEAL[QK.meal].name} hinzufügen</button></div>`
      : `<div class="section-lbl" style="text-align:center">Wo speichern?</div><div class="mealgrid">${MEALS.map(m => `<button class="btn" type="submit" name="meal" value="${m.id}">${m.ico} ${m.name}</button>`).join("")}</div>`}</form>` });
};
FORMS.quick = (f, sub) => {
  const v = n => num(f.elements[n].value);
  if (!(v("kcal") > 0)) return toast("Bitte Kalorien eingeben");
  const meal = QK.meal || (sub && sub.value); if (!MEAL[meal]) return toast("Bitte eine Mahlzeit wählen");
  const food = { key: "q:" + uid(), name: f.elements.name.value.trim() || "Schnelleintrag", brand: "", per100: { kcal: v("kcal"), p: v("p"), c: v("c"), f: v("f"), sugar: f.elements.sugar.value.trim() === "" ? null : v("sugar"), fiber: null, salt: null, satfat: null }, servings: [{ label: "Portion", g: 100 }], unit: "g", src: "quick", emoji: "⚡" };
  day(QK.date, true).meals[meal].push(mkEntry(food, { label: "Portion", g: 100 }, 1)); save(); refreshDiary();
  closeSheets(1); const add = sheetById("add"); if (add) closeSheets(sheets.length - sheets.indexOf(add));
  const qa = sheetById("qa"); if (qa) closeSheets(sheets.length - sheets.indexOf(qa));
  toast(`Bei ${MEAL[meal].name} eingetragen`);
};

/* ============ Eigene Lebensmittel ============ */
let OWN_EDIT = null, OWN_AFTER = null;
ACT["own-food-new"] = d => {
  const fromNotFound = topSheet() && topSheet().id === "notfound";
  if (fromNotFound) closeSheets(1);
  OWN_AFTER = sheetById("add") || d.barcode ? { ...ADD, fromScan: !!d.barcode } : null;
  openOwnFood({ key: null, name: sheetById("add") && !d.barcode ? SR.q : "", brand: "", barcode: d.barcode || "", unit: "g", per100: {}, servings: [] });
};
ACT["own-food-edit"] = d => { const f = S.foods.find(x => x.key === d.key); if (f) { OWN_AFTER = null; openOwnFood(f); } };
ACT["off-to-own"] = d => {
  const f = foodCache.get(d.key); if (!f) return;
  OWN_AFTER = null;
  openOwnFood({ key: null, name: f.name, brand: f.brand, barcode: f.barcode || "", unit: f.unit, per100: { ...f.per100 }, servings: [...(f.servings || [])], img: f.img });
};
function openOwnFood(f) {
  OWN_EDIT = f;
  const v = k => f.per100[k] == null ? "" : r1(f.per100[k]);
  const s = (f.servings || [])[0] || {};
  openSheet({ id: "ownfood", full: true, render: () => `${head(f.key ? "Lebensmittel bearbeiten" : "Eigenes Lebensmittel")}
    <form data-form="ownfood">
      <div class="card"><label style="margin-top:0">Name *</label><input name="name" value="${esc(f.name)}" required>
      <label>Marke</label><input name="brand" value="${esc(f.brand)}">
      <label>Barcode</label><input name="barcode" inputmode="numeric" value="${esc(f.barcode || "")}">
      <label>Angaben pro</label><select name="unit"><option value="g" ${f.unit !== "ml" ? "selected" : ""}>100 g</option><option value="ml" ${f.unit === "ml" ? "selected" : ""}>100 ml</option></select></div>
      <div class="card"><h3>Nährwerte pro 100 g / ml</h3>
      <div class="grid2"><div><label>Kalorien (kcal) *</label><input name="kcal" type="number" step="any" inputmode="decimal" value="${v("kcal")}" required></div>
      <div><label>Kohlenhydrate (g)</label><input name="c" type="number" step="any" inputmode="decimal" value="${v("c")}"></div>
      <div><label>davon Zucker (g)</label><input name="sugar" type="number" step="any" inputmode="decimal" value="${v("sugar")}"></div>
      <div><label>Ballaststoffe (g)</label><input name="fiber" type="number" step="any" inputmode="decimal" value="${v("fiber")}"></div>
      <div><label>Eiweiß (g)</label><input name="p" type="number" step="any" inputmode="decimal" value="${v("p")}"></div>
      <div><label>Fett (g)</label><input name="f" type="number" step="any" inputmode="decimal" value="${v("f")}"></div>
      <div><label>davon gesättigt (g)</label><input name="satfat" type="number" step="any" inputmode="decimal" value="${v("satfat")}"></div>
      <div><label>Salz (g)</label><input name="salt" type="number" step="any" inputmode="decimal" value="${v("salt")}"></div></div></div>
      <div class="card"><h3>Portion (optional)</h3><div class="grid2"><div><label>Bezeichnung</label><input name="slabel" placeholder="z. B. Stück, Riegel" value="${esc(s.label || "")}"></div>
      <div><label>Gramm / ml</label><input name="sg" type="number" step="any" inputmode="decimal" value="${s.g || ""}"></div></div></div>
      <button class="btn" type="submit">Speichern</button>
      ${f.key ? `<div class="btns"><button type="button" class="btn danger" data-act="own-food-del">Löschen</button></div>` : ""}
    </form>` });
}
FORMS.ownfood = form => {
  const el = form.elements, v = n => el[n].value.trim() === "" ? null : num(el[n].value);
  const name = el.name.value.trim(); if (!name) return toast("Bitte einen Namen eingeben");
  if (v("kcal") == null) return toast("Bitte Kalorien eingeben");
  const servings = el.slabel.value.trim() && v("sg") > 0 ? [{ label: el.slabel.value.trim(), g: v("sg") }] : [];
  const food = {
    key: OWN_EDIT.key || "own:" + uid(), name, brand: el.brand.value.trim(), barcode: el.barcode.value.replace(/\D/g, ""), unit: el.unit.value,
    img: OWN_EDIT.img || "", src: "own", servings,
    per100: { kcal: v("kcal"), p: v("p") || 0, c: v("c") || 0, f: v("f") || 0, sugar: v("sugar"), fiber: v("fiber"), salt: v("salt"), satfat: v("satfat") },
  };
  const i = S.foods.findIndex(x => x.key === food.key);
  if (i >= 0) S.foods[i] = food; else S.foods.unshift(food);
  save(); closeSheets(1);
  if (topSheet() && topSheet().id === "food") closeSheets(1);
  const mg = sheetById("ownlist"); if (mg) refreshSheet(mg);
  refreshAddResults(); toast("Lebensmittel gespeichert");
  if (OWN_AFTER) { const ctx = OWN_AFTER; OWN_AFTER = null; openFood(food, ctx); }
};
ACT["own-food-del"] = () => {
  if (!confirm("Dieses Lebensmittel löschen? Einträge im Tagebuch bleiben erhalten.")) return;
  S.foods = S.foods.filter(x => x.key !== OWN_EDIT.key); save(); closeSheets(1);
  if (topSheet() && topSheet().id === "food") closeSheets(1);
  const mg = sheetById("ownlist"); if (mg) refreshSheet(mg);
  refreshAddResults();
};

/* ============ Gewicht ============ */
ACT["add-weight"] = () => {
  openSheet({ id: "weight", render: () => `${head("Gewicht eintragen")}
    <div class="row" style="justify-content:center;gap:16px;margin:10px 0">
      <button class="iconbtn" data-act="w-step" data-v="-0.1">−</button>
      <input id="wkg" type="number" inputmode="decimal" step="0.1" value="${r1(latestWeight())}" style="width:130px;text-align:center;font-size:1.8rem;font-weight:700">
      <button class="iconbtn" data-act="w-step" data-v="0.1">+</button></div>
    <p class="muted" style="text-align:center;margin:0">kg</p>
    <label>Datum</label><input id="wdate" type="date" value="${dkey()}">
    <div class="btns"><button class="btn" data-act="w-save">Speichern</button></div>` });
};
ACT["w-step"] = d => { const i = $("#wkg"); i.value = r1(num(i.value) + (+d.v)); };
ACT["w-save"] = () => {
  const kg = num($("#wkg").value), date = $("#wdate").value || dkey();
  if (kg < 30 || kg > 350) return toast("Bitte Gewicht prüfen");
  S.weights = S.weights.filter(w => w.date !== date); S.weights.push({ date, kg: r1(kg) });
  save(); closeSheets(1); rerenderView();
  const wl = sheetById("weightlist"); if (wl) refreshSheet(wl);
  toast("Gewicht gespeichert");
};

/* ============ Spracheingabe (Diktat mit Pausen) ============ */
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
// Hört so lange zu, bis "Fertig" getippt wird – Pausen zum Überlegen sind erlaubt.
const DICT = { active: false, rec: null, committed: "", interim: "", onUpdate: null, after: null, owner: null };
function joinT(a, b) { a = (a || "").trim(); b = (b || "").trim(); return !a ? b : !b ? a : a + ", " + b; }
function dictText() { return joinT(DICT.committed, DICT.interim); }
function dictStart(owner, initial, onUpdate) {
  if (!SpeechRec) { toast("Spracheingabe klappt nur in Chrome – du kannst aber auch tippen", 3000); return false; }
  dictStop();
  Object.assign(DICT, { active: true, owner, committed: initial || "", interim: "", onUpdate, after: null });
  dictSession(); return true;
}
function dictSession() {
  const r = new SpeechRec(); r.lang = "de-DE"; r.continuous = false; r.interimResults = true; r.maxAlternatives = 1;
  let fin = "";
  r.onresult = e => {
    let f = "", i = "";
    for (let k = 0; k < e.results.length; k++) { const t = e.results[k][0].transcript; if (e.results[k].isFinal) f += t + " "; else i += t; }
    fin = f.trim(); DICT.interim = (fin + " " + i).trim(); DICT.onUpdate && DICT.onUpdate(dictText());
  };
  r.onerror = e => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") { toast("Mikrofon-Zugriff wurde abgelehnt – erlaube ihn in den Browser-Einstellungen", 3500); DICT.active = false; }
    else if (e.error === "network") { toast("Spracheingabe braucht Internet"); DICT.active = false; }
  };
  r.onend = () => {
    if (fin) DICT.committed = joinT(DICT.committed, fin);
    DICT.interim = ""; DICT.rec = null;
    DICT.onUpdate && DICT.onUpdate(dictText());
    if (DICT.active) { setTimeout(() => { if (DICT.active && !DICT.rec) dictSession(); }, 120); return; }
    const cb = DICT.after; DICT.after = null; cb && cb(DICT.committed);
  };
  DICT.rec = r;
  try { r.start(); } catch (e) { DICT.rec = null; }
}
// Beenden: wartet auf das letzte Stück Text, dann wird cb(text) aufgerufen
function dictStop(cb) {
  const wasActive = DICT.active || DICT.rec;
  DICT.active = false;
  if (!wasActive) { cb && cb(DICT.committed); return; }
  DICT.after = cb || null;
  if (DICT.rec) { try { DICT.rec.stop(); } catch (e) {} }
  else { const c = DICT.after; DICT.after = null; c && c(DICT.committed); return; }
  setTimeout(() => { if (DICT.after) { const c = DICT.after; DICT.after = null; c(dictText()); } }, 1800);
}

/* ============ Text zerlegen: "200 g Pute 1 Paprika 5 Äpfel" → 3 Teile ============ */
const NUMWORDS = { ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, "fünf": 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, "zwölf": 12, zwanzig: 20, "dreißig": 30, vierzig: 40, "fünfzig": 50, hundert: 100, anderthalb: 1.5, eineinhalb: 1.5, zweieinhalb: 2.5, dreieinhalb: 3.5 };
const UNITWORDS = [[/^(g|gr|gram|gramm)$/, "g"], [/^(kg|kilo|kilogramm)$/, "kg"], [/^(ml|milliliter)$/, "ml"], [/^(l|liter)$/, "l"], [/^(stück|stk|stücke|stückchen)$/, "Stück"], [/^scheiben?$/, "Scheibe"], [/^portion(en)?$/, "Portion"], [/^(esslöffel|el)$/, "Esslöffel"], [/^(teelöffel|tl)$/, "Teelöffel"], [/^(glas|gläser)$/, "Glas"], [/^tassen?$/, "Tasse"], [/^becher$/, "Becher"], [/^dosen?$/, "Dose"], [/^flaschen?$/, "Flasche"], [/^(packung|packungen|pack|päckchen)$/, "Packung"], [/^handvoll$/, "Handvoll"], [/^riegel$/, "Riegel"], [/^kugeln?$/, "Kugel"], [/^reihen?$/, "Reihe"], [/^(messlöffel|scoop)$/, "Messlöffel"], [/^(teller|schale|schüssel)$/, "Portion"]];
const UNIT_GUESS = { "Esslöffel": 10, "Teelöffel": 5, "Glas": 200, "Tasse": 150, "Becher": 150, "Scheibe": 30, "Handvoll": 30, "Kugel": 60, "Portion": 150, "Stück": 100, "Dose": 330, "Flasche": 500, "Packung": 250, "Riegel": 40, "Reihe": 25, "Messlöffel": 30 };
const FILLER = new Set(["von", "vom", "der", "die", "das", "des", "dem", "den", "etwas", "so", "ca", "circa", "ungefähr", "noch", "ich", "hab", "habe", "hatte", "gegessen", "getrunken", "es", "zum", "heute", "bisschen", "großes", "große", "großen", "kleines", "kleine", "kleinen", "normale", "normales", "äh", "ähm", "also", "dann"]);
const isNumTok = w => /^\d+(\.\d+)?$/.test(w) || w in NUMWORDS;
const isUnitTok = w => UNITWORDS.some(([re]) => re.test(w));
const isHalf = w => /^(halb|halbe|halber|halbes|halben)$/.test(w);
const isFoodTok = w => !isNumTok(w) && !isUnitTok(w) && !isHalf(w) && !FILLER.has(w);
function splitPhrases(text) {
  const t = String(text || "").toLowerCase().replace(/(\d),(\d)/g, "$1.$2").replace(/[.!?]+/g, " ");
  const parts = t.split(/\s*(?:,|;|\+|\n|\bund\b|\bplus\b|\bdazu\b|\bsowie\b|\bmit\b|\bauch\b)\s*/).filter(s => s.trim());
  const out = [];
  parts.forEach(p => {
    const words = p.replace(/(\d)\s*(g|gr|kg|ml|l)\b/g, "$1 $2").split(/\s+/).filter(Boolean);
    let cur = [], hasWord = false;
    words.forEach(w => {
      if (isNumTok(w) && hasWord) { out.push(cur.join(" ")); cur = []; hasWord = false; }
      cur.push(w); if (isFoodTok(w)) hasWord = true;
    });
    if (cur.length) out.push(cur.join(" "));
  });
  // Teile ohne Lebensmittel (z. B. nach einer Pause "200 Gramm …") an den nächsten Teil hängen
  const merged = []; let carry = "";
  out.forEach(s => { if (!s.split(" ").some(isFoodTok)) carry = (carry + " " + s).trim(); else { merged.push((carry + " " + s).trim()); carry = ""; } });
  return merged;
}
function parsePart(p) {
  const words = p.split(/\s+/).filter(Boolean);
  let qty = null, unit = null; const rest = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^\d+(\.\d+)?$/.test(w)) { qty = +w; continue; }
    if (isHalf(w)) { qty = qty === 1 && /^ein/.test(words[i - 1] || "") ? 0.5 : qty ? qty + 0.5 : 0.5; continue; }
    if (qty == null && w in NUMWORDS) { qty = NUMWORDS[w]; continue; }
    if (!unit) { const u = UNITWORDS.find(([re]) => re.test(w)); if (u) { unit = u[1]; continue; } }
    if (FILLER.has(w)) continue;
    rest.push(w);
  }
  const word = rest.join(" ").trim();
  return word ? { word, qty, unit } : null;
}
function parseSpeech(text) { return splitPhrases(text).map(parsePart).filter(Boolean); }
const IRREG = { eier: "ei", "äpfel": "apfel", "nüsse": "nuss", "kartoffeln": "kartoffel", "nudeln": "nudel", "möhren": "karotte", "möhre": "karotte", "hähnchen": "hähnchenbrust", "hühnchen": "hähnchenbrust", pute: "putenbrust", quark: "magerquark", nutella: "nougat", schoki: "schokolade", hack: "hackfleisch", hackfleisch: "rinderhackfleisch" };
function singulars(w) {
  const s = new Set([w]);
  if (IRREG[w]) s.add(IRREG[w]);
  if (w.length > 4) [/n$/, /en$/, /e$/, /s$/, /er$/].forEach(r => { if (r.test(w)) s.add(w.replace(r, "")); });
  return [...s].map(norm);
}
function matchFood(word) {
  const ws = word.split(" ").filter(x => !FILLER.has(x));
  if (!ws.length) return null;
  const variants = ws.map(singulars);
  const pools = [S.foods, S.recent, S.favs, BASIC_FOODS, allRecipes().map(recipeFood)];
  let best = null, bestScore = -Infinity;
  pools.forEach((pool, pi) => pool.forEach(f => {
    const hay = norm(f.name + " " + (f.brand || "")), hw = hay.split(/[^a-z0-9]+/).filter(Boolean);
    const nameWords = norm(f.name).split(/[^a-z0-9]+/).filter(w => w && !["mit", "und", "ohne", "roh", "gekocht"].includes(w));
    if (f.src === "recipe" && nameWords.length > ws.length + 1) return;
    let score = 0;
    for (const vs of variants) {
      let hit = 0;
      for (const v of vs) {
        if (hw.includes(v)) { hit = 3; break; }
        if (hw.some(h => h.startsWith(v) || (v.length >= 4 && h.includes(v)) || (h.length >= 4 && v.startsWith(h)))) hit = Math.max(hit, 2);
      }
      if (!hit) return;
      score += hit;
    }
    score = score * 10 - pi * 2 - Math.max(0, nameWords.length - ws.length) * 1.5 - hay.length / 60;
    if (score > bestScore) { bestScore = score; best = f; }
  }));
  return best;
}
function resolveAmount(food, qty, unit) {
  const units = unitsOf(food);
  if (unit === "g" || unit === "ml") return { units, idx: 0, qty: qty || 100 };
  if (unit === "kg" || unit === "l") return { units, idx: 0, qty: (qty || 1) * 1000 };
  if (unit) {
    const i = units.findIndex((u, k) => k > 0 && norm(u.label).startsWith(norm(unit).slice(0, 5)));
    if (i > 0) return { units, idx: i, qty: qty || 1 };
    return { units: [...units, { label: unit, g: UNIT_GUESS[unit] || 100 }], idx: units.length, qty: qty || 1 };
  }
  const da = defaultAmount(food);
  if (qty == null) return { units, idx: da.idx, qty: da.qty };
  if (da.idx > 0) return { units, idx: da.idx, qty };
  return { units, idx: 0, qty: qty >= 20 ? qty : qty * 100 };
}

/* ============ Schnell eintragen: Sprechen oder Tippen ============ */
const QA = { step: "choose", meal: null, date: dkey(), text: "", items: [], swapIdx: -1 };
ACT["qa-open"] = d => {
  Object.assign(QA, { step: "choose", meal: d.meal || null, date: UI.date, text: "", items: [] });
  openSheet({ id: "qa", full: true, onClose: () => dictStop(), render: renderQA });
};
function qaItemN(it) { return nutOf(it.food.per100, it.qty * it.units[it.idx].g); }
function qaTotal() { return QA.items.filter(i => i.food).reduce((s, i) => s + qaItemN(i).kcal, 0); }
function qaSetFood(it, food) { reg(food); it.food = food; const r = resolveAmount(food, it.pq, it.pu); it.units = r.units; it.idx = r.idx; it.qty = r.qty; }
function qaParse(text) {
  const parts = parseSpeech(text);
  parts.forEach(p => { const it = { word: p.word, pq: p.qty, pu: p.unit, food: null }; const f = matchFood(p.word); if (f) qaSetFood(it, f); QA.items.push(it); });
  return parts.length;
}
function qaKcalText(it) { const n = qaItemN(it); return `${fmt(n.kcal)} kcal · KH ${fmt1(n.c)} · E ${fmt1(n.p)} · F ${fmt1(n.f)} g`; }
function renderQA() {
  const title = QA.meal ? `⚡ Schnell · ${MEAL[QA.meal].name}` : "⚡ Schnell eintragen";
  if (QA.step === "choose") return `${head(title)}
    <p class="muted" style="margin:4px 2px 14px">Sag oder schreib einfach, was du gegessen hast – auch mehrere Sachen auf einmal.</p>
    <div class="choose2"><button class="choice" data-act="qa-speak"><span>🎤</span><b>Sprechen</b><small class="muted">Mikro geht erst jetzt an</small></button>
      <button class="choice" data-act="qa-type"><span>⌨️</span><b>Tippen</b><small class="muted">z. B. „2 Eier, 10 g Butter“</small></button></div>
    <div class="btns"><button class="btn sec" data-act="quick-kcal" data-meal="${QA.meal || ""}">Nur Kalorien eintragen</button></div>`;
  if (QA.step === "speak") return `${head(title)}
    <div class="listen ${DICT.active ? "on" : ""}"><button class="micbig ${DICT.active ? "on" : ""}" data-act="qa-mic">${DICT.active ? "⏸" : "🎤"}</button>
      <div class="grow"><b>${DICT.active ? "Ich höre zu …" : "Pausiert"}</b><small class="muted" style="display:block">${DICT.active ? "Mach ruhig Pausen zum Überlegen. Tippe auf „Fertig“, wenn du alles gesagt hast." : "Tippe aufs Mikro, um weiterzusprechen."}</small></div></div>
    <textarea id="qatext" rows="5" class="qatext" placeholder="z. B. 200 Gramm Hähnchen, eine Banane, zwei Scheiben Toast" ${DICT.active ? "readonly" : ""} data-in="qa-text">${esc(QA.text)}</textarea>
    <div class="btns"><button class="btn" data-act="qa-done">✓ Fertig</button></div>
    ${QA.items.length ? `<div class="btns"><button class="btn sec" data-act="qa-review">Zurück zur Liste (${QA.items.length})</button></div>` : ""}`;
  if (QA.step === "type") return `${head(title)}
    <textarea id="qatext" rows="4" class="qatext" placeholder="z. B. 200 g Hähnchen, 1 Banane, 2 Scheiben Toast" data-in="qa-text">${esc(QA.text)}</textarea>
    <div class="btns"><button class="btn" data-act="qa-done">Übernehmen</button></div>
    ${QA.items.length ? `<div class="btns"><button class="btn sec" data-act="qa-review">Zurück zur Liste (${QA.items.length})</button></div>` : ""}`;
  const ok = QA.items.filter(i => i.food).length;
  return `${head(title)}
    ${QA.items.map((it, i) => `<div class="card vitem"><div class="row">
        <div class="grow"><b>${it.food ? esc(it.food.name) : "❓ " + esc(it.word)}</b><small class="muted" style="display:block">${it.food ? `verstanden: „${esc(it.word)}“` : "Nicht gefunden – tippe auf Suchen"}</small></div>
        <button class="btn sec small" data-act="qa-swap" data-i="${i}">${it.food ? "Tauschen" : "Suchen"}</button><button class="morebtn" data-act="qa-del" data-i="${i}">✕</button></div>
      ${it.food ? `<div class="amount2" style="margin-top:10px"><input class="bigsel" type="number" inputmode="decimal" step="any" value="${it.qty}" data-in="qa-amt" data-i="${i}">
        <select class="bigsel" data-chg="qa-unit" data-i="${i}">${it.units.map((u, k) => `<option value="${k}" ${k === it.idx ? "selected" : ""}>${k === 0 ? baseLabel(it.food) : `${esc(u.label)} (${fmt1(u.g)} ${baseUnit(it.food)})`}</option>`).join("")}</select></div>
        <small class="muted" id="qak${i}" style="display:block;margin-top:6px">${qaKcalText(it)}</small>` : ""}</div>`).join("") || `<div class="empty">Noch nichts erkannt.</div>`}
    <div class="row" style="gap:10px;margin-bottom:6px"><button class="btn sec" data-act="qa-speak">🎤 Mehr sagen</button><button class="btn sec" data-act="qa-type">⌨️ Mehr tippen</button></div>
    ${ok ? (QA.meal ? `<div class="btns"><button class="btn" data-act="qa-save" data-meal="${QA.meal}" id="qasave">${ok} ${ok === 1 ? "Eintrag" : "Einträge"} speichern · ${fmt(qaTotal())} kcal</button></div>`
      : `<div class="section-lbl" style="text-align:center" id="qasave">Speichern in … · ${fmt(qaTotal())} kcal</div><div class="mealgrid">${MEALS.map(m => `<button class="btn" data-act="qa-save" data-meal="${m.id}">${m.ico} ${m.name}</button>`).join("")}</div>`) : ""}`;
}
function qaRefresh() { const s = sheetById("qa"); if (s) refreshSheet(s); }
ACT["qa-speak"] = () => {
  QA.step = "speak"; QA.text = "";
  if (!SpeechRec) { QA.step = "type"; toast("Spracheingabe klappt nur in Chrome – hier kannst du tippen", 3000); qaRefresh(); return; }
  dictStart("qa", "", txt => { QA.text = txt; const ta = $("#qatext"); if (ta) ta.value = txt; else qaRefresh(); });
  qaRefresh();
};
ACT["qa-mic"] = () => {
  if (DICT.active) { dictStop(txt => { QA.text = txt; qaRefresh(); }); setTimeout(qaRefresh, 50); return; }
  dictStart("qa", QA.text, txt => { QA.text = txt; const ta = $("#qatext"); if (ta) ta.value = txt; });
  qaRefresh();
};
ACT["qa-type"] = () => { dictStop(); QA.step = "type"; QA.text = ""; qaRefresh(); setTimeout(() => { const t = $("#qatext"); t && t.focus(); }, 60); };
INP["qa-text"] = t => { QA.text = t.value; };
ACT["qa-done"] = () => {
  const finish = txt => {
    const text = (txt || QA.text || "").trim();
    if (text) { const n = qaParse(text); if (!n) toast("Das hab ich nicht verstanden – z. B. „200 Gramm Hähnchen“"); }
    QA.text = ""; QA.step = "review"; qaRefresh();
  };
  if (DICT.active || DICT.rec) dictStop(finish); else finish(QA.text);
};
ACT["qa-review"] = () => { dictStop(); QA.step = "review"; qaRefresh(); };
INP["qa-amt"] = t => {
  const it = QA.items[+t.dataset.i]; it.qty = Math.max(0, num(t.value));
  const k = $("#qak" + t.dataset.i); if (k) k.textContent = qaKcalText(it);
  const s = $("#qasave"); if (s) { const ok = QA.items.filter(i => i.food).length; s.textContent = QA.meal ? `${ok} ${ok === 1 ? "Eintrag" : "Einträge"} speichern · ${fmt(qaTotal())} kcal` : `Speichern in … · ${fmt(qaTotal())} kcal`; }
};
CHG["qa-unit"] = t => {
  const it = QA.items[+t.dataset.i], old = it.units[it.idx]; it.idx = +t.value; const nu = it.units[it.idx];
  if (old.g === 1 && nu.g !== 1) it.qty = 1; else if (old.g !== 1 && nu.g === 1) it.qty = r0(it.qty * old.g);
  qaRefresh();
};
ACT["qa-del"] = d => { QA.items.splice(+d.i, 1); qaRefresh(); };
ACT["qa-swap"] = d => { QA.swapIdx = +d.i; ADD.tab = "recent"; openAdd({ mode: "swap", q: QA.items[+d.i].word, meal: QA.meal, date: QA.date }); };
function voiceSwap(food) {
  const it = QA.items[QA.swapIdx]; if (!it) return;
  it.pq = null; it.pu = null; qaSetFood(it, food);
  const q = sheetById("qa"); if (!q) return;
  closeSheets(sheets.length - 1 - sheets.indexOf(q));
  refreshSheet(q);
}
ACT["fd-swap"] = () => {
  const it = QA.items[QA.swapIdx]; if (!it) return;
  reg(FD.food); it.food = FD.food; it.units = unitsOf(FD.food); it.idx = FD.unitIdx; it.qty = FD.amount;
  const q = sheetById("qa"); closeSheets(sheets.length - 1 - sheets.indexOf(q)); refreshSheet(q);
};
ACT["qa-save"] = d => {
  const meal = d.meal; if (!MEAL[meal]) return;
  const list = QA.items.filter(i => i.food && i.qty > 0); if (!list.length) return;
  const meals = day(QA.date, true).meals[meal];
  list.forEach(it => { const u = it.units[it.idx]; rememberAmt(it.food, u, it.qty); meals.push(mkEntry(it.food, u, it.qty)); pushRecent(it.food); });
  save(); vibrate(); closeSheets(1); refreshDiary();
  toast(`${list.length} ${list.length === 1 ? "Eintrag" : "Einträge"} bei ${MEAL[meal].name} gespeichert`);
};

/* ============ Was passt noch rein? ============ */
ACT.wpr = () => openSheet({ id: "wpr", full: true, render: renderWpr });
function renderWpr() {
  const k = dkey(), n = dayN(k), goal = goalKcal(), mg = macroGoals(goal);
  const rem = { kcal: goal - n.kcal, c: mg.c - n.c, p: mg.p - n.p, f: mg.f - n.f, sugar: S.goals.sugar - n.sugar };
  if (rem.kcal < 40) return `${head("Was passt noch rein?")}<div class="empty"><div style="font-size:2.6rem">✅</div>Dein Kalorienziel für heute ist erreicht${rem.kcal < 0 ? ` (${fmt(-rem.kcal)} kcal drüber)` : ""}.<br>Wenn du noch Hunger hast: Gemüse wie Gurke, Tomate oder Paprika haben kaum Kalorien.</div>`;
  // Eiweiß hat Vorrang; Fett nur, wenn Eiweiß und Kohlenhydrate schon fast voll sind
  const sh = { p: rem.p / mg.p, c: rem.c / mg.c, f: rem.f / mg.f };
  const fk = sh.p >= 0.2 ? "p" : sh.c >= 0.15 ? "c" : sh.f >= 0.15 ? "f" : "p";
  const focus = [fk, { p: "Eiweiß", c: "Kohlenhydrate", f: "Fett" }[fk]], kcalPerG = { p: 4, c: 4, f: 9 }[fk];
  const pool = [], seen = new Set();
  [...S.favs, ...S.recent, ...S.foods, ...BASIC_FOODS].forEach((f, i) => {
    if (seen.has(f.key) || f.src === "quick") return; seen.add(f.key);
    const own = i < S.favs.length + S.recent.length + S.foods.length;
    const units = unitsOf(f), da = defaultAmount(f);
    let idx = da.idx, qty = da.qty;
    let nn = nutOf(f.per100, qty * units[idx].g);
    if (nn.kcal > rem.kcal) { // Portion verkleinern, damit sie passt
      if (idx === 0) { qty = Math.floor(qty * rem.kcal / nn.kcal / 10) * 10; } else { idx = 0; qty = Math.floor(rem.kcal / (f.per100.kcal || 1) * 100 / 10) * 10; }
      if (qty < 30) return; nn = nutOf(f.per100, qty * units[idx].g);
    }
    if (nn.kcal < 30) return;
    if (fk !== "f" && nn.f * 9 / nn.kcal > 0.7) return;   // reine Fette (Butter, Öl, Sahne) nicht vorschlagen
    const density = nn[fk] * kcalPerG / nn.kcal;               // Anteil der Kalorien aus dem fehlenden Makro
    let score = density * 10 + (own ? 1.5 : 0) + Math.min(1, nn[fk] / Math.max(1, rem[fk])) * 2;
    if (rem.sugar < 10 && nn.sugar > 8) score -= 3;
    if (f.cat === "Getränke" || f.cat === "Fette & Soßen") score -= 2;
    pool.push({ f, idx, qty, nn, score });
  });
  pool.sort((a, b) => b.score - a.score);
  const top = pool.slice(0, 10);
  const rowsHtml = top.map((s, i) => { reg(s.f); const u = unitsOf(s.f)[s.idx];
    return `<div class="food-row"><button class="open" data-act="wpr-pick" data-i="${i}">${s.f.img ? `<img src="${esc(s.f.img)}" alt="">` : `<span class="ph">${s.f.emoji || catEmoji(s.f)}</span>`}<span class="grow"><div class="nm">${esc(s.f.name)}</div><small class="muted">${esc(amountText({ unit: u, qty: s.qty, g: s.qty * u.g, bu: baseUnit(s.f) }))} · ${fmt(s.nn.kcal)} kcal · ${fmt1(s.nn[fk])} g ${focus[1]}</small></span></button></div>`; }).join("");
  WPR_LIST = top;
  return `${head("Was passt noch rein?")}
    <div class="card"><div class="stat-grid"><div><b>${fmt(rem.kcal)}</b><small class="muted">kcal übrig</small></div><div><b>${fmt(Math.max(0, rem.p))} g</b><small class="muted">Eiweiß fehlt</small></div><div><b>${fmt(Math.max(0, rem.c))} g</b><small class="muted">Kohlenh. fehlen</small></div></div>
      <p style="margin:12px 0 0">Am meisten fehlt dir noch <b>${focus[1]}</b>. Das hier passt gut in dein Budget:</p></div>
    <div class="card" style="padding:4px 12px">${rowsHtml || `<div class="empty">Keine passenden Vorschläge gefunden.</div>`}</div>
    <small class="muted" style="display:block;text-align:center">Deine Favoriten und zuletzt gegessenen Sachen werden bevorzugt.</small>`;
}
let WPR_LIST = [];
ACT["wpr-pick"] = d => { const s = WPR_LIST[+d.i]; if (!s) return; openFood(s.f, { mode: "diary", meal: null, date: dkey(), preset: { idx: s.idx, qty: s.qty } }); };

/* ============ Küche: Einkaufsliste & Rezepte ============ */
VIEWS.kitchen = () => {
  const k = UI.kitchen;
  return `<header class="topbar"><h1>Küche</h1>${k === "recipes" ? `<button class="btn small" data-act="recipe-new">+ Neues Rezept</button>` : ""}</header>
    <div class="seg" style="margin-bottom:12px">${[["shop", "🛒 Einkaufsliste"], ["recipes", "📖 Rezepte"]].map(([v, l]) => `<button class="${k === v ? "on" : ""}" data-act="kitchen" data-v="${v}">${l}</button>`).join("")}</div>
    ${k === "shop" ? shopView() : `<input type="search" placeholder="Rezepte durchsuchen" value="${esc(UI.recipeFilter)}" data-in="recipe-filter" style="background:var(--card)"><div id="reclist">${recipeList()}</div>`}`;
};
ACT.kitchen = d => { dictStop(); UI.kitchen = d.v; rerenderView(); };

const SHOP_CATS = ["Obst", "Gemüse", "Getreide & Brot", "Milch & Ei", "Fleisch & Fisch", "Hülsenfrüchte & Nüsse", "Fette & Soßen", "Süßes & Snacks", "Getränke", "Gerichte & Fast Food", "Sonstiges"];
const SHOP_KEYWORDS = [
  ["Milch & Ei", /milch|joghurt|quark|skyr|käse|butter|sahne|\bei\b|eier|mozzarella|feta|gouda/],
  ["Getreide & Brot", /brot|brötchen|toast|nudel|spaghetti|reis|mehl|hafer|müsli|cornflakes|wrap|baguette/],
  ["Fleisch & Fisch", /hack|hähnchen|huhn|pute|schnitzel|steak|wurst|salami|schinken|lachs|thunfisch|fisch|garnele|speck|fleisch/],
  ["Obst", /apfel|äpfel|banane|birne|orange|beere|traube|kiwi|mango|zitrone|melone|ananas/],
  ["Gemüse", /tomate|gurke|paprika|karotte|möhre|salat|brokkoli|zucchini|spinat|kartoffel|pilz|champignon|mais|erbse|kohl/],
  ["Getränke", /wasser|saft|cola|bier|wein|kaffee|tee|limo|schorle|drink|energy/],
  ["Süßes & Snacks", /schoko|chips|keks|gummi|eis\b|riegel|kuchen|zucker|honig|nutella|marmelade|konfitüre/],
  ["Fette & Soßen", /öl\b|ketchup|mayo|senf|soße|sosse|essig|gewürz|paprikapulver|pfeffer|salz/],
];
function shopCat(name) {
  const n = name.toLowerCase();
  const k = SHOP_KEYWORDS.find(([, re]) => re.test(n)); if (k) return k[0];
  const f = matchFood(n); return f && f.cat ? f.cat : "Sonstiges";
}
function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
function parseShop(part) {
  const words = part.trim().split(/\s+/).map(w => w in NUMWORDS ? String(NUMWORDS[w]) : w).join(" ");
  const m = words.match(/^(\d+(?:[.,]\d+)?)\s*(g|gr|gram|gramm|kg|kilo|ml|l|liter|stück|stk|x|packung(?:en)?|dosen?|flaschen?|becher)?\.?\s+(.+)$/i);
  if (!m) return { name: cap(part.trim()), num: null, unit: "" };
  let unit = (m[2] || "").toLowerCase(); unit = { gr: "g", gram: "g", gramm: "g", kilo: "kg", liter: "l", stk: "Stück", "stück": "Stück", x: "" }[unit] ?? unit;
  return { name: cap(m[3].trim()), num: num(m[1]), unit };
}
function shopAmount(it) { return it.num ? `${fmt1(it.num)}${it.unit ? " " + it.unit : ""}` : ""; }
function addShop(name, numv, unit) {
  name = cap(String(name).trim()); if (!name) return;
  const key = norm(name);
  const ex = S.shop.find(x => !x.done && norm(x.name) === key);
  if (ex) { if (numv && ex.num && ex.unit === unit) ex.num += numv; else if (numv && !ex.num) { ex.num = numv; ex.unit = unit; } }
  else S.shop.push({ id: uid(), name, num: numv || null, unit: unit || "", done: false, cat: shopCat(name), t: Date.now() });
}
function addShopText(text) { const parts = splitPhrases(text); parts.forEach(p => { const x = parseShop(p); addShop(x.name, x.num, x.unit); }); save(); return parts.length; }
function addRecipeToShop(r, factor = 1) {
  r.items.forEach(e => { const bu = e.bu || "g"; let n = e.g * factor, unit = bu; if (n >= 1000) { n /= 1000; unit = bu === "ml" ? "l" : "kg"; } addShop(e.name, r1(n), unit); });
  save();
}
function shopSorted(list) {
  const s = S.settings.shopSort;
  if (s === "az") return [...list].sort((a, b) => a.name.localeCompare(b.name, "de"));
  return [...list].sort((a, b) => (a.t || 0) - (b.t || 0));
}
function shopView() {
  const open = S.shop.filter(x => !x.done), done = S.shop.filter(x => x.done), sort = S.settings.shopSort;
  const row = it => `<div class="shop-row ${it.done ? "done" : ""}"><button class="shop-item" data-act="shop-toggle" data-id="${it.id}"><span class="nm">${esc(it.name)}</span>${shopAmount(it) ? `<small class="muted">${esc(shopAmount(it))}</small>` : ""}</button><button class="morebtn" data-act="shop-del" data-id="${it.id}" aria-label="Löschen">✕</button></div>`;
  let openHtml;
  if (!open.length) openHtml = `<div class="card empty">${done.length ? "Alles im Wagen 🎉" : "Die Einkaufsliste ist leer.<br>Tipp oben etwas ein oder sprich es ein 🎤 – auch mehrere Sachen auf einmal."}</div>`;
  else if (sort === "cat") openHtml = SHOP_CATS.map(c => [c, shopSorted(open.filter(x => (x.cat || "Sonstiges") === c))]).filter(([, l]) => l.length).map(([c, l]) => `<div class="section-lbl">${c}</div><div class="card" style="padding:2px 14px">${l.map(row).join("")}</div>`).join("");
  else openHtml = `<div class="card" style="padding:2px 14px">${shopSorted(open).map(row).join("")}</div>`;
  const listening = DICT.active && DICT.owner === "shop";
  return `<form data-form="shop-add" class="searchbar"><input id="shopin" placeholder="z. B. 200 g Pute, 1 Paprika, 5 Äpfel" autocomplete="off" value="${listening ? esc(dictText()) : ""}">
      <button type="button" class="scanbtn ${listening ? "rec" : "light"}" data-act="shop-mic" aria-label="Sprechen">${listening ? "■" : "🎤"}</button><button class="scanbtn" type="submit" aria-label="Hinzufügen">+</button></form>
    ${listening ? `<div class="listening">🎙️ Ich höre zu – mach ruhig Pausen. Tippe ■, wenn du fertig bist.</div>` : ""}
    <div class="row between" style="margin:14px 2px 2px"><small class="muted">Sortieren</small><div class="seg small">${[["cat", "Abteilung"], ["added", "Reihenfolge"], ["az", "A–Z"]].map(([v, l]) => `<button class="${sort === v ? "on" : ""}" data-act="shop-sort" data-v="${v}">${l}</button>`).join("")}</div></div>
    ${openHtml}
    ${done.length ? `<div class="section-lbl">Im Wagen (${done.length}) – antippen holt es zurück</div><div class="card" style="padding:2px 14px">${done.map(row).join("")}</div>` : ""}
    ${S.shop.length ? `<div class="btns"><button class="btn" data-act="shop-share">📤 Liste teilen</button></div>
      <div class="btns">${done.length ? `<button class="btn sec" data-act="shop-clear-done">Erledigte löschen</button>` : ""}<button class="btn danger" data-act="shop-clear">Alles löschen</button></div>` : ""}
    <div style="height:10px"></div>`;
}
FORMS["shop-add"] = () => {
  const el = $("#shopin"), t = el.value.trim(); if (!t) return;
  if (DICT.active && DICT.owner === "shop") { ACT["shop-mic"](); return; }
  const n = addShopText(t); rerenderView(); const ni = $("#shopin"); ni && ni.focus(); if (n > 1) toast(`${n} Sachen hinzugefügt`);
};
ACT["shop-sort"] = d => { S.settings.shopSort = d.v; save(); rerenderView(); };
ACT["shop-toggle"] = d => { const it = S.shop.find(x => x.id === d.id); if (!it) return; it.done = !it.done; save(); vibrate(15); rerenderView(); };
ACT["shop-del"] = d => { S.shop = S.shop.filter(x => x.id !== d.id); save(); rerenderView(); };
ACT["shop-clear-done"] = () => { S.shop = S.shop.filter(x => !x.done); save(); rerenderView(); };
ACT["shop-clear"] = () => { if (!confirm("Ganze Einkaufsliste löschen?")) return; S.shop = []; save(); rerenderView(); };
ACT["shop-mic"] = () => {
  if (DICT.active && DICT.owner === "shop") {
    dictStop(txt => { const text = (txt || $("#shopin")?.value || "").trim(); if (text) { const n = addShopText(text); toast(`${n} ${n === 1 ? "Sache" : "Sachen"} hinzugefügt`); } rerenderView(); });
    return;
  }
  if (dictStart("shop", "", txt => { const el = $("#shopin"); if (el) el.value = txt; })) rerenderView();
};
ACT["shop-share"] = async () => {
  const open = S.shop.filter(x => !x.done);
  const text = "🛒 Einkaufsliste\n" + open.map(x => `• ${x.name}${shopAmount(x) ? " (" + shopAmount(x) + ")" : ""}`).join("\n");
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(text); toast("Liste kopiert – du kannst sie jetzt z. B. in WhatsApp einfügen", 3000); } catch (e) { toast("Teilen nicht möglich"); }
};

/* Rezepte (nur eigene) */
let RD = null;
const RECIPE_EMOJIS = ["🍽️", "🥣", "🍳", "🥗", "🍝", "🍲", "🍗", "🐟", "🥩", "🌯", "🥪", "🍕", "🥞", "🍰", "🥤", "🌶️", "🥔", "🍚"];
function recipePortionN(r) { const t = sumN(r.items.map(entryN)), p = r.portions || 1; const o = {}; NKEYS.forEach(k => o[k] = t[k] / p); return o; }
function recipeCard(r) {
  const n = recipePortionN(r);
  return `<button class="recipe-card" data-act="recipe-open" data-id="${esc(r.id)}"><span class="em">${r.emoji || "🍽️"}</span><b>${esc(r.name)}</b>
    <small class="muted">${fmt(n.kcal)} kcal / Portion</small><small class="muted">KH ${fmt(n.c)} · E ${fmt(n.p)} · F ${fmt(n.f)} g</small></button>`;
}
function recipeList() {
  const q = norm(UI.recipeFilter), mine = S.recipes.filter(r => !q || norm(r.name).includes(q));
  if (!S.recipes.length) return `<div class="card empty" style="margin-top:12px"><div style="font-size:2.4rem">📖</div>Noch keine Rezepte.<br>Tippe oben auf „+ Neues Rezept“ oder speichere eine Mahlzeit aus dem Tagebuch als Rezept.<div class="btns"><button class="btn" data-act="recipe-new">+ Neues Rezept</button></div></div>`;
  return mine.length ? `<div class="recipe-grid" style="margin-top:12px">${mine.map(recipeCard).join("")}</div>` : `<div class="empty">Nichts gefunden.</div>`;
}
INP["recipe-filter"] = t => { UI.recipeFilter = t.value; $("#reclist").innerHTML = recipeList(); };
ACT["recipe-new"] = () => openRecipeEditor({ id: null, name: "", portions: 1, emoji: "🍽️", steps: "", items: [] });
ACT["recipe-open"] = d => {
  const r = allRecipes().find(x => x.id === d.id); if (!r) return toast("Rezept nicht gefunden");
  openSheet({ id: "recipe", full: true, render: () => {
    const n = recipePortionN(r);
    return `${head("")}
      <div style="text-align:center"><div style="font-size:3.4rem">${r.emoji || "🍽️"}</div><h1>${esc(r.name)}</h1><small class="muted">${r.portions} ${r.portions === 1 ? "Portion" : "Portionen"}</small></div>
      <div class="card" style="margin-top:14px"><div class="bigkcal" style="margin-top:0"><b>${fmt(n.kcal)}</b> <span class="muted">kcal pro Portion</span></div>
        <div class="mini-macros"><div><b>${fmt1(n.c)} g</b><small class="muted">Kohlenh.</small></div><div><b>${fmt1(n.p)} g</b><small class="muted">Eiweiß</small></div><div><b>${fmt1(n.f)} g</b><small class="muted">Fett</small></div><div><b>${fmt1(n.sugar)} g</b><small class="muted">Zucker</small></div></div>
        <div class="btns"><button class="btn" data-act="recipe-to-diary" data-id="${esc(r.id)}">Ins Tagebuch eintragen</button></div>
        <div class="btns"><button class="btn sec" data-act="recipe-to-shop" data-id="${esc(r.id)}">🛒 Zutaten auf Einkaufsliste</button></div></div>
      <div class="card"><h3>Zutaten (gesamt)</h3>${r.items.map(e => `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))}</small></div><span class="kc">${fmt(entryN(e).kcal)} kcal</span></div>`).join("")}</div>
      ${r.steps ? `<div class="card"><h3>Zubereitung</h3><p style="margin:0;white-space:pre-wrap">${esc(r.steps)}</p></div>` : ""}
      <div class="btns"><button class="btn sec" data-act="recipe-edit" data-id="${esc(r.id)}">Bearbeiten</button><button class="btn danger" data-act="recipe-del" data-id="${esc(r.id)}">Löschen</button></div>`;
  } });
};
ACT["recipe-to-diary"] = d => { const r = allRecipes().find(x => x.id === d.id); if (!r) return; closeSheets(1); openFood(recipeFood(r), { mode: "diary", meal: null, date: UI.date }); };
ACT["recipe-to-shop"] = d => { const r = allRecipes().find(x => x.id === d.id); if (!r) return; addRecipeToShop(r); vibrate(); toast(`${r.items.length} Zutaten auf die Einkaufsliste gesetzt`); };
function cloneItems(items) { return items.map(e => JSON.parse(JSON.stringify({ ...e, id: uid() }))); }
ACT["recipe-edit"] = d => { const r = S.recipes.find(x => x.id === d.id); if (!r) return; closeSheets(1); openRecipeEditor({ ...r, items: cloneItems(r.items) }); };
ACT["recipe-del"] = d => {
  if (!confirm("Rezept löschen?")) return;
  S.recipes = S.recipes.filter(x => x.id !== d.id); S.favs = S.favs.filter(f => f.key !== "r:" + d.id);
  save(); closeSheets(1); rerenderView(); toast("Rezept gelöscht");
};
function openRecipeEditor(draft) {
  RD = draft;
  openSheet({ id: "recipe-edit", full: true, render: () => {
    const t = sumN(RD.items.map(entryN)), p = RD.portions || 1;
    return `${head(RD.id ? "Rezept bearbeiten" : "Neues Rezept")}
      <div class="card"><label style="margin-top:0">Name</label><input value="${esc(RD.name)}" data-in="rd-name" placeholder="z. B. Omas Gulasch">
        <label>Portionen</label><input type="number" inputmode="numeric" min="1" value="${p}" data-chg="rd-portions">
        <label>Symbol</label><div class="chips">${RECIPE_EMOJIS.map(e => `<button class="chip ${e === RD.emoji ? "on" : ""}" data-act="rd-emoji" data-e="${e}">${e}</button>`).join("")}</div></div>
      <div class="card"><div class="row between"><h3 style="margin:0">Zutaten</h3><button class="btn small" data-act="rd-add">+ Zutat</button></div>
        ${RD.items.length ? `<div class="entries">${RD.items.map(e => `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))} · ${fmt(entryN(e).kcal)} kcal</small></div><button class="morebtn" data-act="rd-del" data-id="${e.id}">✕</button></div>`).join("")}</div>` : `<div class="empty">Noch keine Zutaten.</div>`}
        ${RD.items.length ? `<div class="stat-grid" style="margin-top:12px"><div><b>${fmt(t.kcal / p)}</b><small class="muted">kcal / Portion</small></div><div><b>${fmt(t.p / p)} g</b><small class="muted">Eiweiß</small></div><div><b>${fmt(t.kcal)}</b><small class="muted">kcal gesamt</small></div></div>` : ""}</div>
      <div class="card"><label style="margin-top:0">Zubereitung (optional)</label><textarea rows="4" data-in="rd-steps">${esc(RD.steps || "")}</textarea></div>
      <button class="btn" data-act="rd-save">Rezept speichern</button>`;
  } });
}
INP["rd-name"] = t => { RD.name = t.value; };
INP["rd-steps"] = t => { RD.steps = t.value; };
CHG["rd-portions"] = t => { RD.portions = Math.max(1, r0(num(t.value)) || 1); refreshSheet(sheetById("recipe-edit")); };
ACT["rd-emoji"] = d => { RD.emoji = d.e; refreshSheet(sheetById("recipe-edit")); };
ACT["rd-del"] = d => { RD.items = RD.items.filter(e => e.id !== d.id); refreshSheet(sheetById("recipe-edit")); };
ACT["rd-add"] = () => { ADD.tab = "recent"; openAdd({ mode: "recipe", meal: null }); };
ACT["rd-save"] = () => {
  if (!RD.name.trim()) return toast("Bitte einen Namen eingeben");
  if (!RD.items.length) return toast("Bitte mindestens eine Zutat hinzufügen");
  const r = { id: RD.id || uid(), name: RD.name.trim(), portions: RD.portions || 1, emoji: RD.emoji || "🍽️", steps: RD.steps || "", items: RD.items };
  const i = S.recipes.findIndex(x => x.id === r.id);
  if (i >= 0) S.recipes[i] = r; else S.recipes.unshift(r);
  save(); closeSheets(1); if (UI.tab === "kitchen") { UI.kitchen = "recipes"; rerenderView(); } toast("Rezept gespeichert");
};

/* ============ Profil ============ */
const ACT_LEVELS = [[1.2, "Kaum aktiv", "Bürojob, wenig Bewegung"], [1.375, "Leicht aktiv", "Viel auf den Beinen oder 1–3× Sport/Woche"], [1.55, "Aktiv", "3–5× Sport pro Woche"], [1.725, "Sehr aktiv", "Körperliche Arbeit oder fast täglich Sport"]];
const PACES = [[0.25, "Gemütlich", "ca. 0,25 kg pro Woche"], [0.5, "Normal", "ca. 0,5 kg pro Woche"], [0.75, "Ehrgeizig", "ca. 0,75 kg pro Woche"]];
VIEWS.profile = () => {
  const p = S.profile, g = S.goals, lw = latestWeight(), bmi = bmiOf(lw, p.height), mg = macroGoals(g.kcal);
  const item = (act, ico, txt, sub = "") => `<button class="list-btn" data-act="${act}"><span class="ico">${ico}</span><span class="grow">${txt}${sub ? `<small class="muted" style="display:block">${sub}</small>` : ""}</span><span class="arrow">›</span></button>`;
  return `<header class="topbar"><h1>Profil</h1></header>
    <div class="card"><div class="stat-grid"><div><b>${fmt1(lw)}</b><small class="muted">kg aktuell</small></div><div><b>${fmt1(p.target)}</b><small class="muted">kg Ziel</small></div><div><b>${fmt1(bmi)}</b><small class="muted">BMI · ${bmiLabel(bmi)}</small></div></div></div>
    <div class="card"><div class="row between"><div><small class="muted">Tagesziel</small><br><b style="font-size:1.35rem">${fmt(g.kcal)} kcal</b></div><button class="btn small" data-act="goals-edit">Ändern</button></div>
      <div class="legend"><span>KH ${fmt(mg.c)} g</span><span>Eiweiß ${fmt(mg.p)} g</span><span>Fett ${fmt(mg.f)} g</span><span>Zucker ${fmt(g.sugar)} g</span></div></div>
    <div class="card">
      ${item("goals-edit", "🎯", "Ziele & Nährwerte", "Kalorien, Makros, Zucker")}
      ${item("profile-edit", "👤", "Persönliche Daten", `${p.age} Jahre · ${p.height} cm · ${fmt1(lw)} kg`)}
      ${item("weight-list", "⚖️", "Gewichtsverlauf", `${S.weights.length} Einträge`)}
      ${item("own-list", "✏️", "Eigene Lebensmittel", `${S.foods.length} gespeichert`)}
      ${item("fav-list", "⭐", "Favoriten", `${S.favs.length} gespeichert`)}
      ${item("sm-list", "🍽️", "Feste Mahlzeiten", `${S.savedMeals.length} gespeichert`)}
    </div>
    <div class="card"><b>Darstellung</b>
      <div class="seg" style="margin-top:10px">${[["auto", "Automatisch"], ["light", "Hell"], ["dark", "Dunkel"]].map(([v, l]) => `<button class="${S.settings.theme === v ? "on" : ""}" data-act="theme" data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="card">
      ${item("backup-export", "💾", "Backup speichern", "Alle Daten als Datei sichern")}
      ${item("backup-import", "📂", "Backup laden", "Daten aus einer Datei wiederherstellen")}
      ${item("about", "ℹ️", "Über Foodlog")}
      <button class="list-btn" data-act="reset"><span class="ico">🗑️</span><span class="grow" style="color:var(--bad)">Alle Daten löschen</span></button>
    </div>
    <input type="file" id="importfile" accept="application/json,.json" data-chg="import" style="display:none">
    <div style="height:10px"></div>`;
};
ACT.theme = d => { S.settings.theme = d.v; save(); applyTheme(); rerenderView(); };
ACT["goals-edit"] = () => {
  const g = S.goals, auto = calcKcal({ ...S.profile, weight: latestWeight() }).kcal;
  openSheet({ id: "goals", full: true, render: () => `${head("Ziele & Nährwerte")}
    <form data-form="goals">
      <div class="card"><label style="margin-top:0">Kalorien pro Tag</label><input name="kcal" type="number" inputmode="numeric" value="${g.kcal}">
        <button type="button" class="btn sec small" style="margin-top:8px" data-act="goals-auto" data-v="${auto}">Aus deinen Daten berechnen (${fmt(auto)} kcal)</button></div>
      <div class="card"><h3>Makro-Verteilung in %</h3><div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
        <div><label>Kohlenh.</label><input name="cPct" type="number" inputmode="numeric" value="${g.cPct}" data-in="pctsum"></div>
        <div><label>Eiweiß</label><input name="pPct" type="number" inputmode="numeric" value="${g.pPct}" data-in="pctsum"></div>
        <div><label>Fett</label><input name="fPct" type="number" inputmode="numeric" value="${g.fPct}" data-in="pctsum"></div></div>
        <small class="muted" id="pctsum" style="display:block;margin-top:8px">Summe: ${g.cPct + g.pPct + g.fPct} % (muss 100 % sein)</small>
        <div class="chips" style="margin-top:10px;flex-wrap:wrap"><button type="button" class="chip" data-act="macro-preset" data-v="50,20,30">Standard</button><button type="button" class="chip" data-act="macro-preset" data-v="40,30,30">Mehr Eiweiß</button><button type="button" class="chip" data-act="macro-preset" data-v="20,30,50">Low Carb</button><button type="button" class="chip" data-act="macro-preset" data-v="45,35,20">Muskelaufbau</button></div></div>
      <div class="card"><label style="margin-top:0">Zucker höchstens (g pro Tag)</label><input name="sugar" type="number" inputmode="numeric" value="${g.sugar}">
        <small class="muted" style="display:block;margin-top:8px">Foodlog zählt allen Zucker, auch aus Obst und Milch. 50 g ist ein guter Richtwert.</small></div>
      <button class="btn" type="submit">Speichern</button></form>` });
};
ACT["goals-auto"] = d => { const i = document.querySelector('[name="kcal"]'); if (i) i.value = d.v; };
ACT["macro-preset"] = d => { const [c, p, f] = d.v.split(","); const fm = document.querySelector('[data-form="goals"]'); fm.cPct.value = c; fm.pPct.value = p; fm.fPct.value = f; INP.pctsum(); };
INP.pctsum = () => { const fm = document.querySelector('[data-form="goals"]'); const s = num(fm.cPct.value) + num(fm.pPct.value) + num(fm.fPct.value); const el = $("#pctsum"); el.textContent = `Summe: ${fmt(s)} % (muss 100 % sein)`; el.style.color = Math.abs(s - 100) < 0.5 ? "" : "var(--bad)"; };
FORMS.goals = f => {
  const e = f.elements, c = num(e.cPct.value), p = num(e.pPct.value), fa = num(e.fPct.value);
  if (Math.abs(c + p + fa - 100) > 0.5) return toast("Die Makro-Verteilung muss zusammen 100 % ergeben");
  const kcal = num(e.kcal.value); if (kcal < 800 || kcal > 6000) return toast("Bitte ein realistisches Kalorienziel eingeben");
  Object.assign(S.goals, { kcal: r0(kcal), cPct: c, pPct: p, fPct: fa, sugar: Math.max(1, r0(num(e.sugar.value)) || 50) });
  save(); closeSheets(1); rerenderView(); toast("Ziele gespeichert");
};
ACT["profile-edit"] = () => {
  const p = S.profile;
  const sel = (name, opts, cur) => `<select name="${name}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  openSheet({ id: "profile", full: true, render: () => `${head("Persönliche Daten")}
    <form data-form="profile"><div class="card">
      <div class="grid2"><div><label style="margin-top:0">Gewicht (kg)</label><input name="weight" type="number" step="0.1" inputmode="decimal" value="${r1(latestWeight())}"></div><div><label style="margin-top:0">Größe (cm)</label><input name="height" type="number" inputmode="numeric" value="${p.height}"></div>
      <div><label>Alter</label><input name="age" type="number" inputmode="numeric" value="${p.age}"></div><div><label>Zielgewicht (kg)</label><input name="target" type="number" step="0.1" inputmode="decimal" value="${p.target}"></div></div>
      <label>Geschlecht</label>${sel("sex", [["m", "Männlich"], ["f", "Weiblich"]], p.sex)}
      <label>Ziel</label>${sel("goal", [["lose", "Abnehmen"], ["keep", "Gewicht halten"], ["gain", "Zunehmen"]], p.goal)}
      <label>Aktivität im Alltag</label>${sel("activity", ACT_LEVELS.map(a => [a[0], `${a[1]} – ${a[2]}`]), p.activity)}
      <label>Tempo (beim Ab- oder Zunehmen)</label>${sel("pace", PACES.map(a => [a[0], `${a[1]} (${a[2]})`]), p.pace)}
      <div class="toggle"><span>Kalorienziel daraus neu berechnen</span><input type="checkbox" name="recalc"></div></div>
      <button class="btn" type="submit">Speichern</button></form>` });
};
FORMS.profile = f => {
  const e = f.elements, w = num(e.weight.value);
  if (w < 30 || w > 350) return toast("Bitte Gewicht prüfen");
  Object.assign(S.profile, { goal: e.goal.value, sex: e.sex.value, age: num(e.age.value) || 30, height: num(e.height.value) || 175, weight: w, target: num(e.target.value) || w, activity: num(e.activity.value), pace: num(e.pace.value) });
  if (Math.abs(w - latestWeight()) > 0.01) { S.weights = S.weights.filter(x => x.date !== dkey()); S.weights.push({ date: dkey(), kg: r1(w) }); }
  if (e.recalc.checked) S.goals.kcal = calcKcal({ ...S.profile, weight: w }).kcal;
  save(); closeSheets(1); rerenderView(); toast(e.recalc.checked ? `Neues Tagesziel: ${fmt(S.goals.kcal)} kcal` : "Gespeichert");
};
ACT["weight-list"] = () => {
  openSheet({ id: "weightlist", full: true, render: () => {
    const ws = [...sortedWeights()].reverse();
    return `${head("Gewichtsverlauf", `<button class="btn small" data-act="add-weight">+ Eintragen</button>`)}
      <div class="card">${ws.map((w, i) => { const prev = ws[i + 1]; const df = prev ? w.kg - prev.kg : null; return `<button class="entry" data-act="weight-del" data-date="${w.date}"><div class="grow"><div class="nm">${parseKey(w.date).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</div>${df != null ? `<small class="muted">${df > 0 ? "+" : ""}${fmt1(df)} kg</small>` : ""}</div><span class="kc">${fmt1(w.kg)} kg</span></button>`; }).join("") || `<div class="empty">Noch keine Einträge.</div>`}
      ${ws.length ? `<small class="muted">Tippe auf einen Eintrag, um ihn zu löschen.</small>` : ""}</div>`;
  } });
};
ACT["weight-del"] = d => { if (!confirm("Diesen Gewichtseintrag löschen?")) return; S.weights = S.weights.filter(w => w.date !== d.date); save(); refreshSheet(sheetById("weightlist")); rerenderView(); };
ACT["own-list"] = () => {
  openSheet({ id: "ownlist", full: true, render: () => `${head("Eigene Lebensmittel", `<button class="btn small" data-act="own-food-new">+ Neu</button>`)}
    <div class="card">${S.foods.length ? S.foods.map(f => `<button class="list-btn" data-act="own-food-edit" data-key="${esc(f.key)}"><span class="ico">✏️</span><span class="grow">${esc(f.name)}<small class="muted" style="display:block">${esc([f.brand, per100Line(f)].filter(Boolean).join(" · "))}</small></span><span class="arrow">›</span></button>`).join("") : `<div class="empty">Noch keine eigenen Lebensmittel. Du kannst sie auch beim Suchen oder nach einem Scan anlegen.</div>`}</div>` });
};
ACT["fav-list"] = () => {
  openSheet({ id: "favlist", full: true, render: () => `${head("Favoriten")}
    <div class="card">${S.favs.length ? S.favs.map(f => `<div class="food-row"><span class="open">${f.img ? `<img src="${esc(f.img)}" alt="">` : `<span class="ph">${f.emoji || catEmoji(f)}</span>`}<span class="grow"><div class="nm">${esc(f.name)}</div><small class="muted">${esc(per100Line(f))}</small></span></span><button class="morebtn" data-act="fav-del" data-key="${esc(f.key)}">✕</button></div>`).join("") : `<div class="empty">Noch keine Favoriten. Öffne ein Lebensmittel und tippe oben rechts auf ☆.</div>`}</div>
    <small class="muted" style="display:block;text-align:center">Beim Eintragen findest du sie unter „⭐ Favoriten“.</small>` });
};
ACT["fav-del"] = d => { S.favs = S.favs.filter(f => f.key !== d.key); save(); refreshSheet(sheetById("favlist")); rerenderView(); };
ACT["sm-list"] = () => openSheet({ id: "smlist", full: true, render: () => `${head("Feste Mahlzeiten")}<div class="card">${savedMealsHtml().replace(/<button class="plus"[^>]*>\+<\/button>/g, "")}</div>` });
ACT["backup-export"] = () => {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `foodlog-backup-${dkey()}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast("Backup wird gespeichert (Ordner „Downloads“)", 3000);
};
ACT["backup-import"] = () => $("#importfile").click();
CHG.import = t => {
  const file = t.files && t.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!d || typeof d !== "object" || !d.days) throw 0;
      if (!confirm("Backup laden? Deine aktuellen Daten werden dadurch ersetzt.")) return;
      localStorage.setItem(STORE_KEY, JSON.stringify(d)); S = load(); save(); UI.date = dkey(); render(); toast("Backup geladen");
    } catch (e) { toast("Diese Datei ist kein gültiges Foodlog-Backup"); }
    t.value = "";
  };
  r.readAsText(file);
};
ACT.reset = () => {
  if (!confirm("Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.")) return;
  if (!confirm("Ganz sicher? Tipp: Vorher ein Backup speichern.")) return;
  localStorage.removeItem(STORE_KEY); S = defaults(); save(); UI.tab = "diary"; UI.date = dkey(); render();
};
ACT.about = () => {
  openSheet({ id: "about", render: () => `${head("Über Foodlog")}
    <p>Dein persönlicher Kalorienzähler. Alle Einträge bleiben nur auf diesem Handy gespeichert – kein Konto, keine Werbung, keine Kosten.</p>
    <p class="muted" style="font-size:.9rem">Produktdaten und Strichcodes kommen aus <b>Open Food Facts</b>, einer freien Datenbank (Lizenz ODbL). Grundnahrungsmittel sind Durchschnittswerte. Die Kalorienberechnung ist ein Richtwert und ersetzt keine ärztliche Beratung.</p>
    <p class="muted" style="font-size:.9rem">Wichtig: Wenn du die Browserdaten löschst, sind auch die Einträge weg. Speicher ab und zu ein Backup.</p>
    <p class="muted" style="font-size:.8rem">Version 2.0</p>` });
};

/* ============ Start ============ */
function boot() {
  render(); armGuard();
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
  let lastToday = dkey();
  const roll = () => { const t = dkey(); if (t !== lastToday) { if (UI.date === lastToday) UI.date = t; lastToday = t; if (!sheets.length) rerenderView(); } };
  setInterval(roll, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) roll(); });
}
boot();
