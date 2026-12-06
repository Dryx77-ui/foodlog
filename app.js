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

function defaults() {
  return {
    version: 1, profile: null, goals: null, days: {}, foods: [], recipes: [], recent: [], favs: [],
    lastAmt: {}, savedMeals: [], shop: [], shopHist: {}, plan: {}, weights: [], body: [], fasting: { plan: "16:8", active: null, history: [] },
    settings: { theme: "auto", addBurned: true, glassMl: 250 },
  };
}
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const d = JSON.parse(raw), def = defaults();
      const out = Object.assign(def, d);
      out.settings = Object.assign(defaults().settings, d.settings || {});
      out.fasting = Object.assign(defaults().fasting, d.fasting || {});
      if (out.goals && out.goals.sugar == null) out.goals.sugar = 50;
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
function emptyDay() { return { meals: { breakfast: [], lunch: [], dinner: [], snack: [] }, water: 0, acts: [], steps: 0 }; }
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
function latestWeight() { const w = sortedWeights(); return w.length ? w[w.length - 1].kg : (S.profile?.weight || 70); }
function stepsKcal(steps, w) { return (steps || 0) * 0.04 * (w / 70); }
function burned(k) {
  const d = day(k), w = latestWeight();
  const acts = d.acts.reduce((s, a) => s + a.kcal, 0), steps = stepsKcal(d.steps, w);
  return { acts, steps, total: acts + steps };
}
function goalKcal(k) { return S.goals.kcal + (S.settings.addBurned ? burned(k).total : 0); }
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
function waterGoalFor(w) { return Math.max(1500, Math.round(w * 35 / 250) * 250); }
function bmiOf(kg, cm) { return kg / Math.pow(cm / 100, 2); }
function bmiLabel(b) { return b < 18.5 ? "Untergewicht" : b < 25 ? "Normalgewicht" : b < 30 ? "Übergewicht" : "Adipositas"; }
function streak() {
  let k = dkey(), n = 0;
  if (!dayEntries(k).length) k = addDays(k, -1);
  while (dayEntries(k).length) { n++; k = addDays(k, -1); }
  return n;
}

/* ============ Lebensmittel-Objekte ============ */
const foodCache = new Map();
function reg(f) { foodCache.set(f.key, f); return f.key; }
function baseUnit(f) { return f.unit === "ml" ? "ml" : "g"; }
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
  if (e.unit.g === 1) return `${fmt1(e.qty)} ${e.unit.label}`;
  return `${fmt1(e.qty)} × ${e.unit.label} (${fmt(e.g)} ${e.bu || "g"})`;
}
function pushRecent(food) {
  const slim = { key: food.key, name: food.name, brand: food.brand, img: food.img, per100: food.per100, servings: food.servings, unit: food.unit, src: food.src, barcode: food.barcode, emoji: food.emoji };
  S.recent = [slim, ...S.recent.filter(f => f.key !== food.key)].slice(0, 40);
}
function isFav(key) { return S.favs.some(f => f.key === key); }
const STARTERS = STARTER_RECIPES.map(r => ({
  ...r, builtin: true,
  items: r.items.map(([n, g]) => { const f = BASIC_FOODS.find(x => x.name === n); return mkEntry(f, { label: baseUnit(f), g: 1 }, g); }),
}));
function allRecipes() { return [...S.recipes, ...STARTERS]; }
function recipeFood(r) {
  const tot = sumN(r.items.map(entryN));
  const totalG = r.items.reduce((s, e) => s + e.g, 0) || 1;
  const per100 = {}; NKEYS.forEach(k => per100[k] = tot[k] * 100 / totalG);
  return { key: "r:" + r.id, name: r.name, brand: "Rezept", per100, servings: [{ label: "Portion", g: totalG / (r.portions || 1) }], unit: "g", src: "recipe", emoji: r.emoji || "🍽️", recipeId: r.id };
}
function per100Line(f) { return `${fmt(f.per100.kcal)} kcal / 100 ${baseUnit(f)}`; }

/* ============ Sheets (Fenster von unten) ============ */
const sheets = [];
let ignorePop = 0;
function openSheet(o) {
  const ov = document.createElement("div");
  ov.className = "overlay" + (o.full ? " full" : "");
  const sh = document.createElement("div"); sh.className = "sheet"; ov.appendChild(sh);
  const obj = Object.assign({ ov, sh }, o);
  sheets.push(obj);
  $("#sheets").appendChild(ov);
  ov.addEventListener("click", e => { if (e.target === ov && topSheet() === obj) closeSheets(1); });
  refreshSheet(obj);
  if (!histPushed) { history.pushState({ sheet: 1 }, ""); histPushed = true; }
  return obj;
}
function refreshSheet(obj) { if (!obj) return; obj.sh.innerHTML = obj.render(); obj.mount && obj.mount(obj); }
function sheetById(id) { return sheets.find(s => s.id === id); }
function topSheet() { return sheets[sheets.length - 1]; }
// Zurück-Taste am Handy schließt das oberste Fenster (es gibt dafür höchstens einen Verlaufseintrag)
let histPushed = false;
function closeSheets(n = 1) {
  n = Math.min(n, sheets.length); if (n <= 0) return;
  for (let i = 0; i < n; i++) { const o = sheets.pop(); o.ov.remove(); o.onClose && o.onClose(); }
  if (!sheets.length && histPushed) { histPushed = false; ignorePop++; history.back(); }
}
window.addEventListener("popstate", () => {
  if (ignorePop > 0) {
    ignorePop--;
    if (sheets.length && !(history.state && history.state.sheet)) { history.pushState({ sheet: 1 }, ""); histPushed = true; }
    else if (sheets.length) histPushed = true;
    return;
  }
  histPushed = false;
  if (sheets.length) {
    const o = sheets.pop(); o.ov.remove(); o.onClose && o.onClose();
    if (sheets.length) { history.pushState({ sheet: 1 }, ""); histPushed = true; }
  }
});
const head = (title, extra = "") => `<div class="sheet-head"><button class="iconbtn" data-act="close">✕</button><h3>${title}</h3>${extra}</div>`;

/* ============ Darstellung ============ */
function ring(size, stroke, pct, color, inner) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--card2)" stroke-width="${stroke}"/>
    ${p > 0 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/>` : ""}
  </svg><div class="ring-txt">${inner}</div></div>`;
}
function bar(v, max, color, overOk) { const p = max > 0 ? Math.min(100, v / max * 100) : 0; return `<div class="bar"><i style="width:${p}%;background:${!overOk && v > max * 1.05 ? "var(--warn)" : color}"></i></div>`; }
function applyTheme() { document.documentElement.dataset.theme = S.settings.theme || "auto"; }

const UI = { tab: "diary", date: dkey(), anaRange: 7, recipeFilter: "" };
const VIEWS = {};
function render() {
  applyTheme();
  const root = $("#root");
  if (!S.profile || !S.goals) { root.innerHTML = renderOnboarding(); return; }
  root.innerHTML = `<div class="app"><main id="view">${VIEWS[UI.tab]()}</main></div>${renderNav()}`;
}
function rerenderView() {
  const v = $("#view"); if (!v) return render();
  const y = window.scrollY; v.innerHTML = VIEWS[UI.tab](); window.scrollTo(0, y);
}
function renderNav() {
  const tabs = [["diary", "📔", "Tagebuch"], ["fasting", "⏳", "Fasten"], ["recipes", "🛒", "Küche"], ["analysis", "📊", "Analyse"], ["profile", "👤", "Profil"]];
  return `<nav class="tabs"><div class="in">${tabs.map(([id, i, l]) => `<button data-act="tab" data-tab="${id}" class="${UI.tab === id ? "on" : ""}"><span class="i">${i}</span>${l}</button>`).join("")}</div></nav>`;
}

/* ============ Aktionen (Klicks) ============ */
const ACT = {}, FORMS = {}, INP = {}, CHG = {};
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]"); if (!t) return;
  const fn = ACT[t.dataset.act]; if (!fn) return;
  e.preventDefault(); fn(t.dataset, t, e);
});
document.addEventListener("submit", e => { e.preventDefault(); const f = FORMS[e.target.dataset.form]; f && f(e.target); });
document.addEventListener("input", e => { const t = e.target.closest("[data-in]"); if (t && INP[t.dataset.in]) INP[t.dataset.in](t, e); });
document.addEventListener("change", e => { const t = e.target.closest("[data-chg]"); if (t && CHG[t.dataset.chg]) CHG[t.dataset.chg](t, e); });

ACT.close = () => closeSheets(1);
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.id === "fdamt") { e.preventDefault(); e.target.blur(); (FD.ctx.mode === "edit" ? ACT["fd-save"] : ACT["fd-add"])(); }
});
ACT.tab = d => { UI.tab = d.tab; if (d.tab === "diary") UI.date = UI.date || dkey(); render(); window.scrollTo(0, 0); };

/* ============ Ersteinrichtung ============ */
const OB = { step: 0, d: { goal: "lose", sex: "", age: 30, height: 175, weight: 80, target: 75, activity: 1.375, pace: 0.5 } };
const ACT_LEVELS = [
  [1.2, "🛋️", "Kaum aktiv", "Bürojob, wenig Bewegung im Alltag"],
  [1.375, "🚶", "Leicht aktiv", "Viel auf den Beinen oder 1–3× Sport pro Woche"],
  [1.55, "🏃", "Aktiv", "3–5× Sport pro Woche"],
  [1.725, "🏋️", "Sehr aktiv", "Körperliche Arbeit oder fast täglich Sport"],
];
const PACES = [[0.25, "🐢", "Gemütlich", "ca. 0,25 kg pro Woche"], [0.5, "🚶", "Normal (empfohlen)", "ca. 0,5 kg pro Woche"], [0.75, "🐆", "Ehrgeizig", "ca. 0,75 kg pro Woche"]];
function obSteps() { const s = ["welcome", "goal", "sex", "body", "weight", "activity"]; if (OB.d.goal !== "keep") s.push("pace"); s.push("result"); return s; }
function opt(act, val, cur, e, t, sub) { return `<button class="opt ${String(cur) === String(val) ? "on" : ""}" data-act="${act}" data-v="${val}"><span class="e">${e}</span><span><b>${t}</b>${sub ? `<small class="muted">${sub}</small>` : ""}</span></button>`; }
function renderOnboarding() {
  const steps = obSteps(), st = steps[OB.step], d = OB.d, p = OB.step / (steps.length - 1) * 100;
  let body = "", canNext = true;
  if (st === "welcome") body = `<div class="bear">🥗</div><h1 style="text-align:center">Willkommen bei Foodlog</h1><p class="muted" style="text-align:center">Dein eigener Kalorienzähler – nur für dich, ohne Konto, alles bleibt auf deinem Handy. Ein paar kurze Fragen, dann berechne ich dein Tagesziel.</p>`;
  if (st === "goal") body = `<h1>Was ist dein Ziel?</h1><div class="opts">${opt("ob-set-goal", "lose", d.goal, "📉", "Abnehmen", "Gewicht verlieren")}${opt("ob-set-goal", "keep", d.goal, "⚖️", "Gewicht halten", "Gesünder essen, Überblick behalten")}${opt("ob-set-goal", "gain", d.goal, "💪", "Zunehmen", "Muskeln oder Gewicht aufbauen")}</div>`;
  if (st === "sex") { canNext = !!d.sex; body = `<h1>Dein Geschlecht</h1><p class="muted">Wird für die Berechnung deines Grundumsatzes gebraucht.</p><div class="opts">${opt("ob-set-sex", "m", d.sex, "👨", "Männlich")}${opt("ob-set-sex", "f", d.sex, "👩", "Weiblich")}</div>`; }
  if (st === "body") body = `<h1>Alter & Größe</h1><label>Alter (Jahre)</label><input id="ob-age" type="number" inputmode="numeric" value="${d.age}"><label>Größe (cm)</label><input id="ob-height" type="number" inputmode="numeric" value="${d.height}">`;
  if (st === "weight") body = `<h1>Dein Gewicht</h1><label>Aktuelles Gewicht (kg)</label><input id="ob-weight" type="number" inputmode="decimal" step="0.1" value="${d.weight}">${d.goal !== "keep" ? `<label>Zielgewicht (kg)</label><input id="ob-target" type="number" inputmode="decimal" step="0.1" value="${d.target}">` : ""}`;
  if (st === "activity") body = `<h1>Wie aktiv bist du?</h1><p class="muted">Im Alltag, ohne extra eingetragene Aktivitäten.</p><div class="opts">${ACT_LEVELS.map(a => opt("ob-set-act", a[0], d.activity, a[1], a[2], a[3])).join("")}</div>`;
  if (st === "pace") body = `<h1>Wie schnell?</h1><p class="muted">Langsamer ist leichter durchzuhalten.</p><div class="opts">${PACES.map(a => opt("ob-set-pace", a[0], d.pace, a[1], a[2], a[3])).join("")}</div>`;
  if (st === "result") {
    const c = calcKcal(d), w = waterGoalFor(d.weight);
    body = `<div class="bear">🎉</div><h1 style="text-align:center">Dein Tagesziel</h1><div class="result-kcal">${fmt(c.kcal)} kcal</div>
      <p class="muted" style="text-align:center">Grundumsatz ${fmt(c.bmr)} kcal · Gesamtbedarf ${fmt(c.tdee)} kcal</p>
      <div class="card" style="margin-top:18px"><div class="stat-grid">
        <div><b style="color:var(--carb)">${fmt(c.kcal * .5 / 4)} g</b><small>Kohlenhydrate</small></div>
        <div><b style="color:var(--prot)">${fmt(c.kcal * .2 / 4)} g</b><small>Eiweiß</small></div>
        <div><b style="color:var(--fat)">${fmt(c.kcal * .3 / 9)} g</b><small>Fett</small></div></div>
        <p class="muted" style="margin:12px 0 0;font-size:.88rem">💧 Wasserziel: ${fmt1(w / 1000)} Liter pro Tag. Alles kannst du später im Profil ändern.</p></div>`;
  }
  return `<div class="ob"><div class="prog"><i style="width:${p}%"></i></div><div>${body}</div>
    <div class="foot">${OB.step > 0 ? `<button class="btn sec" style="width:35%" data-act="ob-back">Zurück</button>` : ""}
    <button class="btn" data-act="ob-next" ${canNext ? "" : "disabled"}>${st === "welcome" ? "Los geht's" : st === "result" ? "Fertig – zum Tagebuch" : "Weiter"}</button></div></div>`;
}
function obRead() {
  const g = id => { const el = document.getElementById(id); return el ? num(el.value) : null; };
  const a = g("ob-age"), h = g("ob-height"), w = g("ob-weight"), t = g("ob-target");
  if (a) OB.d.age = a; if (h) OB.d.height = h; if (w) OB.d.weight = w; if (t) OB.d.target = t;
}
ACT["ob-set-goal"] = d => { OB.d.goal = d.v; render(); };
ACT["ob-set-sex"] = d => { OB.d.sex = d.v; render(); };
ACT["ob-set-act"] = d => { OB.d.activity = +d.v; render(); };
ACT["ob-set-pace"] = d => { OB.d.pace = +d.v; render(); };
ACT["ob-back"] = () => { obRead(); OB.step--; render(); };
ACT["ob-next"] = () => {
  obRead();
  const st = obSteps()[OB.step];
  if (st === "body" && (OB.d.age < 14 || OB.d.age > 100 || OB.d.height < 120 || OB.d.height > 230)) return toast("Bitte Alter und Größe prüfen");
  if (st === "weight" && (OB.d.weight < 35 || OB.d.weight > 300)) return toast("Bitte Gewicht prüfen");
  if (st === "weight" && OB.d.goal === "lose" && OB.d.target >= OB.d.weight) return toast("Zielgewicht sollte unter deinem Gewicht liegen");
  if (st === "weight" && OB.d.goal === "gain" && OB.d.target <= OB.d.weight) return toast("Zielgewicht sollte über deinem Gewicht liegen");
  if (st === "result") {
    const d = OB.d, c = calcKcal(d);
    S.profile = { ...d, target: d.goal === "keep" ? d.weight : d.target, created: dkey() };
    S.goals = { kcal: c.kcal, auto: true, cPct: 50, pPct: 20, fPct: 30, water: waterGoalFor(d.weight), steps: 8000, sugar: 50 };
    S.weights = [{ date: dkey(), kg: d.weight }];
    save(); requestPersist(); render(); return;
  }
  OB.step++; render(); window.scrollTo(0, 0);
};
function requestPersist() { try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {} }

/* ============ Tagebuch ============ */
VIEWS.diary = () => {
  const k = UI.date, n = dayN(k), b = burned(k), goal = goalKcal(k), mg = macroGoals(goal), left = goal - n.kcal, d = day(k);
  const st = streak();
  const over = left < 0;
  const summary = `<section class="card summary">
    <div class="sum-row">
      <div class="sum-side"><b>${fmt(n.kcal)}</b><span>Gegessen</span></div>
      ${ring(150, 13, n.kcal / goal, over ? "var(--warn)" : "var(--primary)", `<b style="${over ? "color:var(--warn)" : ""}">${fmt(Math.abs(left))}</b><span>${over ? "kcal zu viel" : "kcal übrig"}</span>`)}
      <div class="sum-side"><b>${fmt(b.total)}</b><span>Verbrannt</span></div>
    </div>
    <div class="macros">
      <div class="macro"><small class="muted">Kohlenhydrate</small>${bar(n.c, mg.c, "var(--carb)")}<b>${fmt(n.c)}</b><small class="muted" style="display:inline"> / ${fmt(mg.c)} g</small></div>
      <div class="macro"><small class="muted">Eiweiß</small>${bar(n.p, mg.p, "var(--prot)")}<b>${fmt(n.p)}</b><small class="muted" style="display:inline"> / ${fmt(mg.p)} g</small></div>
      <div class="macro"><small class="muted">Fett</small>${bar(n.f, mg.f, "var(--fat)")}<b>${fmt(n.f)}</b><small class="muted" style="display:inline"> / ${fmt(mg.f)} g</small></div>
    </div>
    <div class="sugar-row"><div class="row between"><small class="muted">🍬 Zucker</small><small><b>${fmt(n.sugar)}</b><span class="muted"> / max. ${fmt(S.goals.sugar)} g</span>${n.sugar > S.goals.sugar ? ' <b style="color:var(--warn)">zu viel</b>' : ""}</small></div>${bar(n.sugar, S.goals.sugar, "var(--sugar)")}</div></section>`;
  const fa = S.fasting.active;
  const fastBanner = fa && k === dkey() ? `<button class="banner" data-act="tab" data-tab="fasting"><span style="font-size:1.5rem">⏳</span><span class="grow"><b>Du fastest gerade</b><br><small class="muted">seit ${fastElapsedText()} · Ziel ${fastGoalH()} Std.</small></span><span class="muted">›</span></button>` : "";
  const meals = MEALS.map(m => {
    const list = d.meals[m.id], mn = mealN(k, m.id), rec = goal * m.share;
    return `<div class="card meal"><div class="meal-head"><span class="meal-ico">${m.ico}</span>
      <div class="grow"><b>${m.name}</b><small class="muted">${fmt(mn.kcal)} / ${fmt(rec)} kcal</small></div>
      ${list.length ? `<button class="morebtn" data-act="meal-menu" data-meal="${m.id}">⋯</button>` : ""}
      <button class="addbtn" data-act="add-food" data-meal="${m.id}">+</button></div>
      ${!list.length && k === dkey() && day(addDays(k, -1)).meals[m.id].length ? `<button class="chip" style="margin-top:10px" data-act="meal-repeat" data-meal="${m.id}">↻ Wie gestern (${fmt(mealN(addDays(k, -1), m.id).kcal)} kcal)</button>` : ""}
      ${list.length ? `<div class="entries">${list.map(e => `<button class="entry" data-act="edit-entry" data-meal="${m.id}" data-id="${e.id}">
        <div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))}${e.brand && e.src !== "recipe" ? " · " + esc(e.brand) : ""}</small></div>
        <span class="kc">${fmt(entryN(e).kcal)} kcal</span></button>`).join("")}</div>` : ""}</div>`;
  }).join("");
  const wg = S.goals.water, gm = S.settings.glassMl, filled = Math.floor(d.water / gm), total = Math.max(Math.ceil(wg / gm), filled + 1);
  const glasses = Array.from({ length: total }, (_, i) => `<button class="glass ${i < filled ? "full" : i === filled ? "next" : ""}" data-act="glass" data-i="${i}">${i < filled ? "💧" : i === filled ? "+" : ""}</button>`).join("");
  const lw = latestWeight(), tgt = S.profile.target;
  return `<header class="topbar datebar">
      <button class="iconbtn" data-act="day-prev">‹</button>
      <div class="row" style="gap:4px"><button class="date-title" data-act="day-pick">${dateLabel(k)} ▾</button>${st > 1 ? `<span class="pill">🔥 ${st}</span>` : ""}</div>
      <button class="iconbtn" data-act="day-next">›</button>
      <input type="date" id="daypick" value="${k}" data-chg="daypick" style="position:absolute;opacity:0;pointer-events:none;width:1px;height:1px">
    </header>
    ${summary}${fastBanner}
    <h2>Ernährung</h2>${meals}
    <h2>Aktivitäten</h2>
    <div class="card">
      <div class="row"><span class="meal-ico">👣</span><div class="grow"><b>Schritte</b><small class="muted" style="display:block">${fmt(b.steps)} kcal · Ziel ${fmt(S.goals.steps)}</small></div>
        <input type="number" inputmode="numeric" style="width:110px;text-align:right" value="${d.steps || ""}" placeholder="0" data-chg="steps"></div>
      ${bar(d.steps || 0, S.goals.steps, "var(--primary)", true)}
      ${d.acts.length ? `<div class="entries">${d.acts.map(a => `<button class="entry" data-act="del-act" data-id="${a.id}"><span style="font-size:1.3rem">${a.ico || "🏅"}</span><div class="grow"><div class="nm">${esc(a.name)}</div><small class="muted">${a.min ? a.min + " Min." : "eigener Eintrag"}</small></div><span class="kc" style="color:var(--burn)">−${fmt(a.kcal)} kcal</span></button>`).join("")}</div>` : ""}
      <button class="btn sec" style="margin-top:12px" data-act="add-activity">+ Aktivität eintragen</button>
    </div>
    <h2>Wasser</h2>
    <div class="card"><div class="row between"><div><b style="font-size:1.25rem">${fmt1(d.water / 1000)} L</b> <span class="muted">/ ${fmt1(wg / 1000)} L</span></div>
      <div class="row"><button class="iconbtn" data-act="water" data-v="-1">−</button><button class="iconbtn" data-act="water" data-v="1">+</button></div></div>
      <div class="glasses">${glasses}</div><small class="muted" style="display:block;margin-top:8px">1 Glas = ${gm} ml</small></div>
    <h2>Gewicht</h2>
    <div class="card"><div class="row"><span class="meal-ico">⚖️</span><div class="grow"><b>${fmt1(lw)} kg</b><small class="muted" style="display:block">Ziel ${fmt1(tgt)} kg · ${lw === tgt ? "erreicht 🎉" : `noch ${fmt1(Math.abs(lw - tgt))} kg`}</small></div>
      <button class="btn small" data-act="add-weight">Eintragen</button></div></div>
    <div style="height:70px"></div>
    <div class="fabs"><button class="fab sec" data-act="fab-voice" aria-label="Sprechen">🎤</button><button class="fab sec" data-act="fab-search" aria-label="Suchen">🔍</button><button class="fab" data-act="fab-scan">▥ Scannen</button></div>`;
};
ACT["fab-scan"] = () => { Object.assign(ADD, { mode: "diary", meal: guessMeal(), date: UI.date }); ACT.scan(); };
ACT["fab-search"] = () => openAdd({ mode: "diary", meal: guessMeal(), date: UI.date });
ACT["meal-repeat"] = d => {
  const src = day(addDays(UI.date, -1)).meals[d.meal];
  const tgt = day(UI.date, true).meals[d.meal];
  src.forEach(e => tgt.push({ ...e, id: uid() }));
  save(); vibrate(); rerenderView(); toast(`${MEAL[d.meal].name} von gestern übernommen`);
};
ACT["day-prev"] = () => { UI.date = addDays(UI.date, -1); rerenderView(); };
ACT["day-next"] = () => { UI.date = addDays(UI.date, 1); rerenderView(); };
ACT["day-pick"] = () => { const i = $("#daypick"); try { i.showPicker(); } catch (e) { i.click(); } };
CHG.daypick = t => { if (t.value) { UI.date = t.value; rerenderView(); } };
CHG.steps = t => { day(UI.date, true).steps = Math.max(0, r0(num(t.value))); save(); rerenderView(); };
ACT.water = d => { const dd = day(UI.date, true); dd.water = Math.max(0, dd.water + (+d.v) * S.settings.glassMl); save(); vibrate(); rerenderView(); };
ACT.glass = d => {
  const dd = day(UI.date, true), gm = S.settings.glassMl, filled = Math.floor(dd.water / gm), i = +d.i;
  dd.water = i < filled ? i * gm : (i + 1) * gm; save(); vibrate(); rerenderView();
};
ACT["meal-menu"] = d => {
  const m = MEAL[d.meal];
  openSheet({ id: "mealmenu", render: () => `${head(m.name)}
    <div class="card"><b>Auf anderen Tag kopieren</b><label>Datum</label><input type="date" id="copydate" value="${addDays(UI.date, 1)}">
      <button class="btn sec" style="margin-top:10px" data-act="meal-copy" data-meal="${m.id}">Kopieren</button></div>
    <div class="card"><b>Als feste Mahlzeit speichern</b><small class="muted" style="display:block">Später mit einem Tipp komplett eintragen (beim Hinzufügen unter „Mahlzeiten“).</small>
      <div class="row" style="margin-top:10px"><input id="savemealname" value="Mein ${m.name}"><button class="btn small" data-act="meal-save" data-meal="${m.id}">Speichern</button></div></div>
    <div class="card"><button class="list-btn" data-act="meal-to-recipe" data-meal="${m.id}"><span class="ico">📖</span><span class="grow">Als Rezept speichern</span><span class="arrow">›</span></button>
    <button class="list-btn" data-act="meal-clear" data-meal="${m.id}"><span class="ico">🗑️</span><span class="grow" style="color:var(--warn)">Mahlzeit leeren</span></button></div>` });
};
ACT["meal-copy"] = d => {
  const to = $("#copydate").value; if (!to) return;
  const src = day(UI.date).meals[d.meal];
  const tgt = day(to, true).meals[d.meal];
  src.forEach(e => tgt.push({ ...e, id: uid() })); save(); closeSheets(1); toast(`${src.length} Einträge nach ${dateLabel(to)} kopiert`);
};
ACT["meal-clear"] = d => { if (!confirm("Alle Einträge dieser Mahlzeit löschen?")) return; day(UI.date, true).meals[d.meal] = []; save(); closeSheets(1); rerenderView(); };
ACT["meal-to-recipe"] = d => {
  const items = day(UI.date).meals[d.meal].map(e => ({ ...e, id: uid() }));
  closeSheets(1);
  openRecipeEditor({ id: null, name: `Mein ${MEAL[d.meal].name}`, portions: 1, emoji: MEAL[d.meal].ico, steps: "", items });
};
ACT["edit-entry"] = d => {
  const e = day(UI.date).meals[d.meal].find(x => x.id === d.id); if (!e) return;
  openFood(foodFromEntry(e), { mode: "edit", meal: d.meal, date: UI.date, entry: e });
};
function guessMeal() { const h = new Date().getHours(); return h < 11 ? "breakfast" : h < 15 ? "lunch" : h < 17 ? "snack" : h < 22 ? "dinner" : "snack"; }

/* ============ Lebensmittel hinzufügen (Suche) ============ */
const ADD = { mode: "diary", meal: "breakfast", date: dkey(), tab: "recent" };
const SR = { q: "", online: null, loading: false, error: "", ctrl: null, timer: null };
ACT["add-food"] = d => openAdd({ mode: "diary", meal: d.meal || guessMeal(), date: UI.date });
function openAdd(ctx) {
  Object.assign(ADD, ctx); SR.q = ctx.q || ""; SR.online = null; SR.loading = !!ctx.q; SR.error = "";
  if (ctx.q) setTimeout(runOnlineSearch, 0);
  openSheet({
    id: "add", full: true, onClose: () => { SR.ctrl && SR.ctrl.abort(); },
    render: () => {
      const title = ADD.mode === "recipe" ? `<h3>Zutat hinzufügen</h3>` : ADD.mode === "swap" ? `<h3>Lebensmittel auswählen</h3>` :
        `<select data-chg="add-meal" style="flex:1;font-weight:700">${MEALS.map(m => `<option value="${m.id}" ${m.id === ADD.meal ? "selected" : ""}>${m.ico} ${m.name}</option>`).join("")}</select>`;
      return `<div class="sheet-head"><button class="iconbtn" data-act="close">✕</button>${title}</div>
        <div class="searchbar"><input id="q" type="search" placeholder="Lebensmittel oder Marke suchen" autocomplete="off" data-in="search" value="${esc(SR.q)}">${ADD.mode === "diary" ? `<button class="scanbtn" style="background:var(--card);color:var(--text)" data-act="voice-from-add" title="Sprechen">🎤</button>` : ""}${ADD.mode !== "swap" ? `<button class="scanbtn" data-act="scan" title="Barcode scannen">▥</button>` : ""}</div>
        <div class="chips" style="margin-top:12px">
          <button class="chip" data-act="own-food-new">+ Eigenes Lebensmittel</button>
          ${ADD.mode === "diary" ? `<button class="chip" data-act="quick-kcal">⚡ Schnell eintragen</button>` : ""}
        </div>
        <div id="addres">${addResults()}</div>`;
    },
  });
}
CHG["add-meal"] = t => { ADD.meal = t.value; };
function refreshAddResults() { const el = $("#addres"); if (el) el.innerHTML = addResults(); }
function foodRow(f) {
  reg(f);
  const pic = f.img ? `<img src="${esc(f.img)}" loading="lazy" alt="">` : `<span class="ph">${f.emoji || catEmoji(f)}</span>`;
  const last = lastUnitFor(f);
  const sub = last ? `zuletzt ${amountText({ unit: last.unit, qty: last.qty, g: last.qty * last.unit.g, bu: baseUnit(f) })} · ${fmt(nutOf(f.per100, last.qty * last.unit.g).kcal)} kcal`
    : [f.brand && f.src !== "recipe" ? f.brand : "", f.src === "recipe" ? `${fmt(f.per100.kcal * f.servings[0].g / 100)} kcal / Portion` : per100Line(f)].filter(Boolean).join(" · ");
  return `<div class="food-row"><button class="open" data-act="open-food" data-key="${esc(f.key)}">${pic}<span class="grow"><div class="nm">${esc(f.name)}</div><small class="muted">${esc(sub)}</small></span></button>
    <button class="plus" data-act="quick-add" data-key="${esc(f.key)}">+</button></div>`;
}
function catEmoji(f) {
  const c = f.cat || "";
  return { "Obst": "🍎", "Gemüse": "🥦", "Hülsenfrüchte & Nüsse": "🥜", "Getreide & Brot": "🍞", "Milch & Ei": "🥛", "Fleisch & Fisch": "🍗", "Fette & Soßen": "🫒", "Süßes & Snacks": "🍫", "Getränke": "🥤", "Gerichte & Fast Food": "🍕" }[c] || (f.src === "own" ? "⭐" : f.src === "off" ? "🛒" : "🍽️");
}
function localSearch(q) {
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length) return [];
  const pool = [...S.foods, ...allRecipes().map(recipeFood), ...BASIC_FOODS, ...S.recent.filter(f => f.src === "off")];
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
function addResults() {
  if (SR.q.trim()) {
    const loc = localSearch(SR.q);
    let html = loc.length ? `<div class="section-lbl">Gespeichert & Grundnahrungsmittel</div>${loc.map(foodRow).join("")}` : "";
    html += `<div class="section-lbl">Produkte (Open Food Facts)</div>`;
    if (SR.loading) html += `<div class="spinner"></div>`;
    else if (SR.error) html += `<div class="empty">${esc(SR.error)}</div>`;
    else if (SR.online && SR.online.length) html += SR.online.map(foodRow).join("");
    else if (SR.online) html += `<div class="empty">Keine Produkte gefunden.<br><button class="btn sec small" style="margin-top:10px" data-act="own-food-new">Eigenes Lebensmittel anlegen</button></div>`;
    return html;
  }
  const tabs = [["recent", "Zuletzt"], ["favs", "Favoriten"], ...(ADD.mode !== "swap" ? [["meals", "Mahlzeiten"]] : []), ["own", "Eigene"], ["recipes", "Rezepte"], ["basic", "Grundnahrung"]];
  let list = [];
  if (ADD.tab === "recent") list = S.recent;
  if (ADD.tab === "favs") list = S.favs;
  if (ADD.tab === "own") list = S.foods;
  if (ADD.tab === "recipes") list = allRecipes().map(recipeFood);
  if (ADD.tab === "basic") list = BASIC_FOODS;
  const emptyTxt = { recent: "Hier erscheinen deine zuletzt gegessenen Lebensmittel.", favs: "Tippe bei einem Lebensmittel auf ☆, um es als Favorit zu speichern.", own: "Noch keine eigenen Lebensmittel.", recipes: "", basic: "" }[ADD.tab];
  let body;
  if (ADD.tab === "basic") {
    const cats = [...new Set(BASIC_FOODS.map(f => f.cat))];
    body = cats.map(c => `<div class="section-lbl">${c}</div>${BASIC_FOODS.filter(f => f.cat === c).map(foodRow).join("")}`).join("");
  } else if (ADD.tab === "meals") body = savedMealsHtml();
  else body = list.length ? list.map(foodRow).join("") : `<div class="empty">${emptyTxt}</div>`;
  return `<div class="chips" style="margin-top:6px">${tabs.map(([id, l]) => `<button class="chip ${ADD.tab === id ? "on" : ""}" data-act="add-tab" data-tab="${id}">${l}</button>`).join("")}</div>${body}`;
}
ACT["add-tab"] = d => { ADD.tab = d.tab; refreshAddResults(); };
INP.search = t => {
  SR.q = t.value; clearTimeout(SR.timer); SR.ctrl && SR.ctrl.abort();
  SR.online = null; SR.error = ""; SR.loading = SR.q.trim().length >= 2;
  refreshAddResults();
  if (SR.q.trim().length >= 2) SR.timer = setTimeout(runOnlineSearch, 550);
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

/* ============ Open Food Facts ============ */
const OFF_FIELDS = "code,product_name,product_name_de,generic_name_de,brands,nutriments,serving_size,serving_quantity,image_front_small_url,image_small_url,quantity,product_quantity";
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
  return {
    key: "off:" + p.code, barcode: p.code, name, brand: pickStr(p.brands).split(",")[0].trim(),
    img: p.image_front_small_url || p.image_small_url || "", unit: isMl ? "ml" : "g", src: "off", servings,
    per100: { kcal: +kcal, p: v("proteins") || 0, c: v("carbohydrates") || 0, f: v("fat") || 0, sugar: v("sugars"), fiber: v("fiber"), salt: v("salt"), satfat: v("saturated-fat") },
  };
}
async function offSearch(q, signal) {
  try {
    const u = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=30&langs=de&fields=${OFF_FIELDS}`;
    const r = await fetchT(u, signal, 7000);
    if (r.ok) { const j = await r.json(); const list = (j.hits || []).map(offToFood).filter(Boolean); if (list.length) return list; }
  } catch (e) { if (signal.aborted) throw e; }
  const u2 = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&lc=de&fields=${OFF_FIELDS}`;
  const r2 = await fetchT(u2, signal, 14000);
  if (!r2.ok) throw new Error("http " + r2.status);
  const j2 = await r2.json();
  return (j2.products || []).map(offToFood).filter(Boolean);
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
    render: () => `${head("Barcode scannen")}
      <div class="scanwrap"><video playsinline muted autoplay></video><div class="scanframe"></div><div class="scanline"></div></div>
      <p id="scanmsg" class="muted" style="text-align:center">Halte den Strichcode oder QR-Code in den Rahmen.</p>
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
        setTimeout(loop, 180);
      };
      loop();
    } else {
      scanMsg("Scanner wird geladen …");
      await loadScript("https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js");
      if (!me.active) return;
      const reader = new ZXing.BrowserMultiFormatReader(); me.reader = reader;
      scanMsg("Halte den Strichcode oder QR-Code in den Rahmen.");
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
// Holt die Produktnummer (GTIN/EAN) aus Strichcodes, GS1-QR-Codes und DataMatrix-Codes
function extractGtin(raw) {
  const s = String(raw || "").trim();
  const clean = g => { while (g.length > 13 && g[0] === "0") g = g.slice(1); return g; };
  if (/^\d{8,14}$/.test(s)) return clean(s);
  let m = s.match(/\/01\/(\d{8,14})(?=[\/?#]|$)/); if (m) return clean(m[1]);              // GS1 Digital Link (QR auf Packungen)
  m = s.replace(/^\][A-Za-z]\d/, "").replace(/\x1d/g, "").match(/^\(?01\)?(\d{14})/); if (m) return clean(m[1]); // GS1-Datenstring
  m = s.match(/[?&](?:gtin|ean|barcode|code)=(\d{8,14})/i); if (m) return clean(m[1]);
  return null;
}
function onCode(raw) {
  if (!SCAN || !SCAN.active) return;
  const code = extractGtin(raw);
  if (!code) {
    if (SCAN.lastBad !== raw) { SCAN.lastBad = raw; vibrate(20); scanMsg("Dieser QR-Code enthält keine Produktnummer. Probier den Strichcode auf der Packung."); }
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
    openSheet({ id: "notfound", render: () => `${head("Nicht gefunden")}<div class="empty"><div style="font-size:3rem">🔍</div>Das Produkt <b>${esc(code)}</b> ist noch nicht in der Datenbank.<br>Leg es einfach selbst an – die Nährwerte stehen hinten auf der Packung.</div>
      <button class="btn" data-act="own-food-new" data-barcode="${esc(code)}">Lebensmittel anlegen</button>` });
  } catch (e) {
    document.querySelectorAll(".toast").forEach(t => t.remove());
    toast("Keine Verbindung zur Produktdatenbank");
  }
}

/* ============ Lebensmittel-Detail ============ */
const FD = { food: null, ctx: null, amount: 100, unitIdx: 0 };
ACT["open-food"] = d => { const f = foodCache.get(d.key); if (f) openFood(f, ADD); };
ACT["quick-add"] = d => {
  const f = foodCache.get(d.key); if (!f) return;
  if (ADD.mode === "swap") return voiceSwap(f);
  const last = lastUnitFor(f);
  const unit = last ? last.unit : f.servings && f.servings.length ? f.servings[0] : { label: baseUnit(f), g: 1 };
  const qty = last ? last.qty : unit.g === 1 ? 100 : 1;
  addEntry(f, unit, qty, ADD);
  vibrate();
  toast(`${f.name} hinzugefügt (${fmt(nutOf(f.per100, unit.g * qty).kcal)} kcal)`);
};
function unitsOf(f) { return [{ label: baseUnit(f), g: 1 }, ...(f.servings || [])]; }
function openFood(food, ctx) {
  reg(food);
  FD.food = food; FD.ctx = { ...ctx };
  const units = unitsOf(food);
  if (ctx.mode === "edit") {
    const e = ctx.entry;
    let idx = units.findIndex(u => u.label === e.unit.label && Math.abs(u.g - e.unit.g) < 0.01);
    if (idx < 0) { units.push(e.unit); food.servings = [...(food.servings || []), e.unit]; idx = units.length - 1; }
    FD.unitIdx = idx; FD.amount = e.qty;
  } else if (lastUnitFor(food)) { const l = lastUnitFor(food); FD.unitIdx = l.idx; FD.amount = l.qty; }
  else if (food.servings && food.servings.length) { FD.unitIdx = 1; FD.amount = 1; }
  else { FD.unitIdx = 0; FD.amount = 100; }
  openSheet({ id: "food", full: true, render: renderFood });
}
function fdGrams() { const u = unitsOf(FD.food)[FD.unitIdx] || { g: 1 }; return FD.amount * u.g; }
function renderFoodLive() {
  const n = nutOf(FD.food.per100, fdGrams());
  return `<div class="bigkcal"><b>${fmt(n.kcal)}</b> <span class="muted">kcal</span><br><small class="muted">${fmt(fdGrams())} ${baseUnit(FD.food)}</small></div>
    <div class="mini-macros"><div><b style="color:var(--carb)">${fmt1(n.c)} g</b><small class="muted">Kohlenhydrate</small></div>
    <div><b style="color:var(--prot)">${fmt1(n.p)} g</b><small class="muted">Eiweiß</small></div>
    <div><b style="color:var(--fat)">${fmt1(n.f)} g</b><small class="muted">Fett</small></div>
    <div><b style="color:var(--sugar)">${FD.food.per100.sugar == null ? "–" : fmt1(n.sugar) + " g"}</b><small class="muted">Zucker</small></div></div>`;
}
function amountChips() {
  const u = unitsOf(FD.food)[FD.unitIdx] || { g: 1 };
  const vals = u.g === 1 ? [50, 100, 150, 200, 250, 300] : [0.5, 1, 1.5, 2, 3, 4];
  return vals.map(v => `<button class="chip ${v === FD.amount ? "on" : ""}" data-act="fd-chip" data-v="${v}">${fmt1(v)}${u.g === 1 ? " " + u.label : ""}</button>`).join("");
}
function fdUpdate() {
  const a = $("#fdamt"); if (a && num(a.value) !== FD.amount) a.value = FD.amount;
  const l = $("#fdlive"); if (l) l.innerHTML = renderFoodLive();
  const c = $("#fdchips"); if (c) c.innerHTML = amountChips();
}
ACT["fd-chip"] = d => { FD.amount = +d.v; fdUpdate(); };
function nutTable(per100, bu = "g") {
  const row = (l, v, unit = "g", sub) => `<tr class="${sub ? "sub" : ""}"><td>${l}</td><td>${v == null ? "–" : fmt1(v) + " " + unit}</td></tr>`;
  return `<table class="nut">${row("Energie", per100.kcal, "kcal")}${row("Kohlenhydrate", per100.c)}${row("davon Zucker", per100.sugar, "g", 1)}${row("Ballaststoffe", per100.fiber)}${row("Eiweiß", per100.p)}${row("Fett", per100.f)}${row("davon gesättigt", per100.satfat, "g", 1)}${row("Salz", per100.salt)}</table>`;
}
function renderFood() {
  const f = FD.food, c = FD.ctx, units = unitsOf(f), fav = isFav(f.key);
  const pic = f.img ? `<img src="${esc(f.img)}" alt="">` : `<div class="ph">${f.emoji || catEmoji(f)}</div>`;
  let buttons = "";
  if (c.mode === "edit") buttons = `<button class="btn" data-act="fd-save">Speichern</button></div><div class="btns"><button class="btn danger" data-act="fd-delete">Eintrag löschen</button>`;
  else if (c.mode === "swap") buttons = `<button class="btn" data-act="fd-swap">Übernehmen</button>`;
  else if (c.mode === "recipe") buttons = `<button class="btn" data-act="fd-add">Zum Rezept hinzufügen</button>`;
  else buttons = `<button class="btn" data-act="fd-add">Hinzufügen</button>`;
  if (c.fromScan && c.mode !== "edit") buttons += `</div><div class="btns"><button class="btn sec" data-act="fd-add-scan">▥ Hinzufügen & nächstes scannen</button>`;
  const mealSel = c.mode !== "recipe" && c.mode !== "swap" ? `<label>Mahlzeit</label><select data-chg="fd-meal">${MEALS.map(m => `<option value="${m.id}" ${m.id === c.meal ? "selected" : ""}>${m.ico} ${m.name}</option>`).join("")}</select>` : "";
  const extra = [];
  if (f.src === "own") extra.push(`<button class="btn sec small" data-act="own-food-edit" data-key="${esc(f.key)}">✏️ Bearbeiten</button>`);
  if (f.src === "recipe" && f.recipeId) extra.push(`<button class="btn sec small" data-act="recipe-open" data-id="${esc(f.recipeId)}">📖 Rezept ansehen</button>`);
  if (f.src === "off" && c.mode !== "recipe") extra.push(`<button class="btn sec small" data-act="off-to-own" data-key="${esc(f.key)}">✏️ Werte korrigieren</button>`);
  return `<div class="sheet-head"><button class="iconbtn" data-act="close">✕</button><h3></h3><button class="iconbtn" data-act="fav" style="color:${fav ? "#f5b400" : "var(--muted)"}">${fav ? "★" : "☆"}</button></div>
    <div class="food-hero">${pic}<div class="grow"><h1 style="font-size:1.25rem">${esc(f.name)}</h1><small class="muted">${esc(f.brand || "")}${f.src === "off" ? " · Open Food Facts" : f.src === "basic" ? " · Durchschnittswerte" : ""}</small></div></div>
    <div class="card">
      <div class="amount"><input type="number" inputmode="decimal" step="any" value="${FD.amount}" data-in="fd-amount" id="fdamt">
      <select data-chg="fd-unit">${units.map((u, i) => `<option value="${i}" ${i === FD.unitIdx ? "selected" : ""}>${esc(u.label)}${u.g !== 1 ? ` (${fmt1(u.g)} ${baseUnit(f)})` : ""}</option>`).join("")}</select></div>
      <div class="chips" id="fdchips" style="margin-top:10px">${amountChips()}</div>
      <div id="fdlive">${renderFoodLive()}</div>
      ${mealSel}
      <div class="btns">${buttons}</div>
    </div>
    ${extra.length ? `<div class="row" style="flex-wrap:wrap;gap:8px;margin-bottom:12px">${extra.join("")}</div>` : ""}
    <div class="card"><h3>Nährwerte pro 100 ${baseUnit(f)}</h3>${nutTable(f.per100, baseUnit(f))}</div>`;
}
INP["fd-amount"] = t => { FD.amount = Math.max(0, num(t.value)); const l = $("#fdlive"); if (l) l.innerHTML = renderFoodLive(); const c = $("#fdchips"); if (c) c.innerHTML = amountChips(); };
CHG["fd-unit"] = t => {
  const old = FD.unitIdx, units = unitsOf(FD.food); FD.unitIdx = +t.value;
  if (units[old].g === 1 && units[FD.unitIdx].g !== 1) FD.amount = 1;
  else if (units[old].g !== 1 && units[FD.unitIdx].g === 1) FD.amount = r0(FD.amount * units[old].g);
  fdUpdate();
};
CHG["fd-meal"] = t => { FD.ctx.meal = t.value; };
ACT.fav = () => {
  const f = FD.food;
  if (isFav(f.key)) S.favs = S.favs.filter(x => x.key !== f.key);
  else S.favs.unshift({ key: f.key, name: f.name, brand: f.brand, img: f.img, per100: f.per100, servings: f.servings, unit: f.unit, src: f.src, barcode: f.barcode, emoji: f.emoji, recipeId: f.recipeId });
  save(); refreshSheet(sheetById("food")); toast(isFav(f.key) ? "Als Favorit gespeichert" : "Aus Favoriten entfernt");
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
  rememberAmt(food, unit, qty);
  const e = mkEntry(food, unit, qty);
  if (ctx.mode === "recipe") {
    RD.items.push(e); save();
    const ed = sheetById("recipe-edit"); if (ed) refreshSheet(ed);
  } else {
    day(ctx.date, true).meals[ctx.meal].push(e);
    pushRecent(food); save(); rerenderView();
  }
  return true;
}
ACT["fd-add"] = () => {
  const unit = unitsOf(FD.food)[FD.unitIdx];
  if (!addEntry(FD.food, unit, FD.amount, FD.ctx)) return;
  vibrate();
  if (FD.ctx.mode === "recipe") { closeSheets(sheetById("add") ? 2 : 1); toast("Zutat hinzugefügt"); return; }
  toast(`Zu ${MEAL[FD.ctx.meal].name} hinzugefügt`);
  closeSheets(sheetById("add") ? 2 : 1);
};
ACT["fd-add-scan"] = () => {
  const unit = unitsOf(FD.food)[FD.unitIdx];
  if (!addEntry(FD.food, unit, FD.amount, FD.ctx)) return;
  vibrate(); toast(FD.food.name + " hinzugefügt");
  closeSheets(1);
  if (FD.ctx.mode === "recipe") { ADD.mode = "recipe"; }
  ACT.scan();
};
ACT["fd-save"] = () => {
  const c = FD.ctx, e = c.entry, unit = unitsOf(FD.food)[FD.unitIdx];
  if (!(FD.amount > 0)) return toast("Bitte eine Menge eingeben");
  const d = day(c.date, true);
  const fromList = Object.values(d.meals).find(l => l.includes(e));
  if (fromList) fromList.splice(fromList.indexOf(e), 1);
  Object.assign(e, { unit: { label: unit.label, g: unit.g }, qty: FD.amount, g: FD.amount * unit.g });
  d.meals[c.meal].push(e);
  save(); closeSheets(1); rerenderView(); toast("Gespeichert");
};
ACT["fd-delete"] = () => {
  const c = FD.ctx, d = day(c.date, true);
  Object.keys(d.meals).forEach(m => d.meals[m] = d.meals[m].filter(x => x.id !== c.entry.id));
  save(); closeSheets(1); rerenderView(); toast("Eintrag gelöscht");
};

/* ============ Schnell eintragen ============ */
ACT["quick-kcal"] = () => {
  openSheet({ id: "quick", render: () => `${head("Schnell eintragen")}
    <form data-form="quick"><label>Bezeichnung</label><input name="name" placeholder="z. B. Kuchen bei Oma">
    <label>Kalorien (kcal)</label><input name="kcal" type="number" inputmode="decimal" required>
    <div class="grid2"><div><label>Kohlenh. (g)</label><input name="c" type="number" inputmode="decimal"></div><div><label>davon Zucker (g)</label><input name="sugar" type="number" inputmode="decimal"></div><div><label>Eiweiß (g)</label><input name="p" type="number" inputmode="decimal"></div><div><label>Fett (g)</label><input name="f" type="number" inputmode="decimal"></div></div>
    <div class="btns"><button class="btn" type="submit">Eintragen</button></div></form>` });
};
FORMS.quick = f => {
  const v = n => num(f.elements[n].value);
  if (!(v("kcal") > 0)) return toast("Bitte Kalorien eingeben");
  const food = { key: "q:" + uid(), name: f.elements.name.value.trim() || "Schnelleintrag", brand: "", per100: { kcal: v("kcal"), p: v("p"), c: v("c"), f: v("f"), sugar: f.elements.sugar.value.trim() === "" ? null : v("sugar"), fiber: null, salt: null, satfat: null }, servings: [{ label: "Portion", g: 100 }], unit: "g", src: "quick", emoji: "⚡" };
  const e = mkEntry(food, { label: "Portion", g: 100 }, 1);
  day(ADD.date, true).meals[ADD.meal].push(e); save(); rerenderView();
  closeSheets(sheetById("add") ? 2 : 1); toast("Eingetragen");
};

/* ============ Eigene Lebensmittel ============ */
let OWN_EDIT = null;
ACT["own-food-new"] = d => {
  if (topSheet() && topSheet().id === "notfound") closeSheets(1);
  openOwnFood({ key: null, name: sheetById("add") && !d.barcode ? SR.q : "", brand: "", barcode: d.barcode || "", unit: "g", per100: {}, servings: [] });
};
ACT["own-food-edit"] = d => { const f = S.foods.find(x => x.key === d.key); if (f) openOwnFood(f); };
ACT["off-to-own"] = d => {
  const f = foodCache.get(d.key); if (!f) return;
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
  const fs = sheetById("food"); if (fs) closeSheets(1);
  const mg = sheetById("ownlist"); if (mg) refreshSheet(mg);
  toast("Lebensmittel gespeichert");
  if (sheetById("add")) { refreshAddResults(); openFood(food, ADD); }
};
ACT["own-food-del"] = () => {
  if (!confirm("Dieses Lebensmittel löschen? Einträge im Tagebuch bleiben erhalten.")) return;
  S.foods = S.foods.filter(x => x.key !== OWN_EDIT.key); save(); closeSheets(1);
  const fs = sheetById("food"); if (fs) closeSheets(1);
  const mg = sheetById("ownlist"); if (mg) refreshSheet(mg);
  if (sheetById("add")) refreshAddResults();
};

/* ============ Aktivitäten ============ */
ACT["add-activity"] = () => {
  const w = latestWeight();
  openSheet({ id: "acts", full: true, render: () => `${head("Aktivität eintragen")}
    <div class="card"><div class="section-lbl" style="margin-top:0">Eigener Eintrag</div>
      <form data-form="act-custom" class="row"><input name="name" placeholder="z. B. Fitness-Uhr" style="flex:1.4"><input name="kcal" type="number" inputmode="numeric" placeholder="kcal" style="flex:.8"><button class="btn small" type="submit">+</button></form></div>
    <div class="card">${ACTIVITIES.map((a, i) => `<button class="list-btn" data-act="act-pick" data-i="${i}"><span class="ico">${a[2]}</span><span class="grow">${a[0]}<small class="muted" style="display:block">ca. ${fmt(a[1] * w / 2)} kcal / 30 Min.</small></span><span class="arrow">›</span></button>`).join("")}</div>` });
};
ACT["act-pick"] = d => {
  const a = ACTIVITIES[+d.i], w = latestWeight();
  const calc = min => a[1] * w * min / 60;
  openSheet({ id: "actdur", render: () => `${head(a[2] + " " + a[0])}
    <label>Dauer (Minuten)</label><input id="actmin" type="number" inputmode="numeric" value="30" data-in="actmin">
    <div class="bigkcal"><b id="actkcal">${fmt(calc(30))}</b> <span class="muted">kcal verbrannt</span></div>
    <button class="btn" data-act="act-save" data-i="${d.i}">Eintragen</button>` });
  INP.actmin = t => { $("#actkcal").textContent = fmt(calc(num(t.value))); };
};
ACT["act-save"] = d => {
  const a = ACTIVITIES[+d.i], min = num($("#actmin").value); if (!(min > 0)) return toast("Bitte Dauer eingeben");
  day(UI.date, true).acts.push({ id: uid(), name: a[0], ico: a[2], min, kcal: r0(a[1] * latestWeight() * min / 60) });
  save(); closeSheets(2); rerenderView(); toast("Aktivität eingetragen");
};
FORMS["act-custom"] = f => {
  const kcal = num(f.elements.kcal.value); if (!(kcal > 0)) return toast("Bitte kcal eingeben");
  day(UI.date, true).acts.push({ id: uid(), name: f.elements.name.value.trim() || "Aktivität", ico: "🏅", min: 0, kcal: r0(kcal) });
  save(); closeSheets(1); rerenderView(); toast("Aktivität eingetragen");
};
ACT["del-act"] = d => {
  if (!confirm("Aktivität löschen?")) return;
  const dd = day(UI.date, true); dd.acts = dd.acts.filter(a => a.id !== d.id); save(); rerenderView();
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
  const t = S.profile.target, start = S.profile.weight;
  if ((start > t && kg <= t) || (start < t && kg >= t)) toast("🎉 Zielgewicht erreicht!", 3500); else toast("Gewicht gespeichert");
};
