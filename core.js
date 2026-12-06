"use strict";
/* =========================================================
   Foodlog 3 – privater Nachbau von Yazio
   core.js: Hilfsfunktionen, Daten, Rechnungen, Fenster, Navigation
   ========================================================= */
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
function longDate(k) { return parseKey(k).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }); }
function norm(s) { return String(s || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss"); }
function toast(msg, ms = 2300) {
  document.querySelectorAll(".toast").forEach(t => t.remove());
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
function vibrate(ms = 30) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
function timeStr(t) { return new Date(t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }); }
function dtLocal(t) { const d = new Date(t); return `${dkey(d)}T${z2(d.getHours())}:${z2(d.getMinutes())}`; }

/* ---------- Konstanten ---------- */
const STORE_KEY = "foodlog3";
const V2_KEY = "foodlog-v1";
const MEALS = [
  { id: "breakfast", name: "Frühstück", ico: "☕" },
  { id: "lunch", name: "Mittagessen", ico: "🥗" },
  { id: "dinner", name: "Abendessen", ico: "🍝" },
  { id: "snack", name: "Snacks", ico: "🍎" },
];
const MEAL = Object.fromEntries(MEALS.map(m => [m.id, m]));
const NKEYS = ["kcal", "p", "c", "f", "sugar", "fiber", "salt", "satfat"];
const MODULES = [
  ["fasting", "⏱️", "Intervallfasten", "Fasten-Tab, Timer und Fastenpläne"],
  ["activity", "👟", "Aktivitäten & Schritte", "Training und Schritte im Tagebuch"],
  ["water", "💧", "Wasser", "Wasserzähler im Tagebuch"],
  ["body", "📏", "Körperwerte", "Gewicht und weitere Körperwerte"],
  ["notes", "📝", "Notizen", "Tagesnotiz mit Stimmung und Tags"],
  ["recipes", "📖", "Rezepte & Einkaufsliste", "Rezepte-Tab, Ernährungsplan, Einkaufsliste"],
  ["analysis", "📊", "Auswertung", "Auswertungs-Tab mit Diagrammen"],
];
// Ernährungsweisen (Makro-Verteilung) wie in Yazio
const DIETS = [
  ["standard", "Ausgewogen", 50, 20, 30], ["lowcarb", "Low Carb", 25, 30, 45], ["highprotein", "High Protein", 40, 35, 25],
  ["lowfat", "Low Fat", 60, 20, 20], ["keto", "Ketogen", 5, 25, 70], ["custom", "Eigene Verteilung", null, null, null],
];
const ACT_LEVELS = [
  [1.2, "Gering", "Überwiegend sitzend, z. B. Büro"],
  [1.375, "Leicht aktiv", "Teilweise stehend/gehend, z. B. Lehrer, Verkäufer"],
  [1.55, "Aktiv", "Überwiegend stehend/gehend, z. B. Pflege, Kellner"],
  [1.725, "Sehr aktiv", "Körperlich anstrengend, z. B. Bauarbeiter"],
];

function defaults() {
  return {
    v: 3, onboarded: false,
    profile: { sex: "m", age: 30, height: 175, goal: "lose", startWeight: 80, target: 75, activity: 1.375, pace: 0.5, startDate: dkey() },
    goals: { auto: true, kcal: 2000, diet: "standard", cPct: 50, pPct: 20, fPct: 30, sugar: 50, fiber: 30, salt: 6, water: 2500, steps: 10000, split: { breakfast: 25, lunch: 35, dinner: 30, snack: 10 } },
    settings: { theme: "auto", energy: "kcal", addBurned: true, glassMl: 250, shopSort: "cat",
      modules: { fasting: true, activity: true, water: true, body: true, notes: true, recipes: true, analysis: true } },
    days: {}, foods: [], recipes: [], recent: [], favs: [], lastAmt: {}, savedMeals: [], shop: [], weights: [], body: [], plan: {},
    fasting: { plan: "16:8", start: "20:00", weekdays: [1, 4], active: null, history: [] },
  };
}
function mergeDeep(def, d) {
  const out = Object.assign(def, d);
  ["profile", "goals", "settings", "fasting"].forEach(k => out[k] = Object.assign(defaults()[k], d[k] || {}));
  out.settings.modules = Object.assign(defaults().settings.modules, (d.settings || {}).modules || {});
  out.goals.split = Object.assign(defaults().goals.split, (d.goals || {}).split || {});
  return out;
}
function load() {
  try { const raw = localStorage.getItem(STORE_KEY); if (raw) return mergeDeep(defaults(), JSON.parse(raw)); } catch (e) {}
  return defaults();
}
let S = load();
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { toast("Speichern fehlgeschlagen – Speicher voll?"); } }
function hasV2Data() { try { const d = JSON.parse(localStorage.getItem(V2_KEY) || "null"); return d && d.days && Object.keys(d.days).length ? d : null; } catch (e) { return null; } }
// Übernimmt Einträge, eigene Lebensmittel, Rezepte usw. aus Version 2
function importV2() {
  const d = hasV2Data(); if (!d) return false;
  Object.entries(d.days || {}).forEach(([k, v]) => { const t = day(k, true); MEALS.forEach(m => t.meals[m.id] = [...t.meals[m.id], ...((v.meals || {})[m.id] || [])]); });
  ["foods", "recipes", "recent", "favs", "savedMeals", "shop"].forEach(k => { if (Array.isArray(d[k])) S[k] = [...d[k].filter(x => !x.builtin), ...S[k]]; });
  Object.assign(S.lastAmt, d.lastAmt || {});
  if (Array.isArray(d.weights)) d.weights.forEach(w => { if (!S.weights.some(x => x.date === w.date)) S.weights.push(w); });
  if (d.profile) Object.assign(S.profile, { sex: d.profile.sex || S.profile.sex, age: d.profile.age || S.profile.age, height: d.profile.height || S.profile.height, target: d.profile.target || S.profile.target, activity: d.profile.activity || S.profile.activity });
  if (d.goals) Object.assign(S.goals, { kcal: d.goals.kcal || S.goals.kcal, cPct: d.goals.cPct ?? S.goals.cPct, pPct: d.goals.pPct ?? S.goals.pPct, fPct: d.goals.fPct ?? S.goals.fPct, sugar: d.goals.sugar || S.goals.sugar, auto: false });
  S.importedV2 = true; save(); return true;
}
function emptyDay() { return { meals: { breakfast: [], lunch: [], dinner: [], snack: [] }, water: 0, steps: 0, acts: [], note: null }; }
function day(k, create) {
  let d = S.days[k];
  if (!d) { d = emptyDay(); if (create) S.days[k] = d; }
  else { const e = emptyDay(); for (const key in e) if (d[key] === undefined) d[key] = e[key]; }
  return d;
}
const mod = k => !!S.settings.modules[k];

/* ---------- Energie-Einheit (kcal / kJ) ---------- */
const EU = () => S.settings.energy === "kj" ? "kJ" : "kcal";
const En = k => S.settings.energy === "kj" ? (k || 0) * 4.184 : (k || 0);
const fe = k => `${fmt(En(k))} ${EU()}`;
const fen = k => fmt(En(k));

/* ---------- Nährwerte ---------- */
function nutOf(per100, g) { const o = {}; NKEYS.forEach(k => o[k] = (per100[k] || 0) * g / 100); return o; }
function sumN(list) { const o = {}; NKEYS.forEach(k => o[k] = 0); list.forEach(n => NKEYS.forEach(k => o[k] += n[k] || 0)); return o; }
const entryN = e => nutOf(e.per100, e.g);
function mealN(k, m) { return sumN(day(k).meals[m].map(entryN)); }
function dayEntries(k) { const d = day(k); return MEALS.flatMap(m => d.meals[m.id]); }
function dayN(k) { return sumN(dayEntries(k).map(entryN)); }
function sortedWeights() { return [...S.weights].sort((a, b) => a.date < b.date ? -1 : 1); }
function latestWeight() { const w = sortedWeights(); return w.length ? w[w.length - 1].kg : S.profile.startWeight; }
function weightOn(k) { const w = sortedWeights().filter(x => x.date <= k); return w.length ? w[w.length - 1].kg : latestWeight(); }
function stepsKcal(steps, w) { return (steps || 0) * 0.04 * (w / 70); }
function burned(k) {
  const d = day(k), w = weightOn(k);
  const acts = mod("activity") ? d.acts.reduce((s, a) => s + a.kcal, 0) : 0;
  const steps = mod("activity") ? stepsKcal(d.steps, w) : 0;
  return { acts, steps, total: acts + steps };
}
// Grundumsatz nach Mifflin-St Jeor
function calcPlan(p, weight) {
  const w = weight ?? latestWeight();
  const bmr = 10 * w + 6.25 * p.height - 5 * p.age + (p.sex === "m" ? 5 : -161);
  const tdee = bmr * p.activity;
  const adj = (p.pace || 0) * 7700 / 7;
  let kcal = tdee;
  if (p.goal === "lose") kcal = Math.max(tdee - adj, p.sex === "m" ? 1500 : 1200);
  if (p.goal === "gain") kcal = tdee + adj;
  const diff = Math.abs(w - p.target), weeks = p.goal === "keep" || !p.pace ? 0 : diff / p.pace;
  const reach = new Date(); reach.setDate(reach.getDate() + Math.round(weeks * 7));
  return { bmr, tdee, kcal: Math.round(kcal / 10) * 10, weeks, reach };
}
function baseGoal() { return S.goals.auto ? calcPlan(S.profile).kcal : S.goals.kcal; }
// Fastentag (5:2, 6:1, 1:1) → 500 kcal Ziel
function isFastingDay(k) {
  if (!mod("fasting")) return false;
  const pl = FAST_PLANS[S.fasting.plan]; if (!pl || pl.type !== "days") return false;
  if (pl.alt) { const n = Math.round((parseKey(k) - parseKey(S.fasting.altStart || dkey())) / 864e5); return ((n % 2) + 2) % 2 === 0; }
  return S.fasting.weekdays.includes(parseKey(k).getDay());
}
function goalKcal(k) {
  const base = isFastingDay(k) ? 500 : baseGoal();
  return base + (S.settings.addBurned ? burned(k).total : 0);
}
function macroGoals(kcal) { const g = S.goals; return { c: kcal * g.cPct / 400, p: kcal * g.pPct / 400, f: kcal * g.fPct / 900 }; }
function mealGoal(k, m) { return goalKcal(k) * (S.goals.split[m] || 25) / 100; }
function bmiOf(kg, cm) { return kg / Math.pow(cm / 100, 2); }
function bmiLabel(b) { return b < 18.5 ? "Untergewicht" : b < 25 ? "Normalgewicht" : b < 30 ? "Übergewicht" : "Adipositas"; }
function streak() {
  let k = dkey(), n = 0;
  if (!dayEntries(k).length) k = addDays(k, -1);
  while (dayEntries(k).length) { n++; k = addDays(k, -1); }
  return n;
}

/* ---------- Lebensmittel ---------- */
const foodCache = new Map();
function reg(f) { foodCache.set(f.key, f); return f.key; }
function baseUnit(f) { return f.unit === "ml" ? "ml" : "g"; }
function baseLabel(f) { return baseUnit(f) === "ml" ? "Milliliter" : "Gramm"; }
function unitsOf(f) { return [{ label: baseUnit(f), g: 1 }, ...(f.servings || [])]; }
function mkEntry(food, unit, qty, extra = {}) {
  return Object.assign({
    id: uid(), key: food.key, name: food.name, brand: food.brand || "", img: food.img || "",
    per100: { ...food.per100 }, unit: { label: unit.label, g: unit.g }, qty, g: qty * unit.g,
    src: food.src, servings: food.servings || [], bu: baseUnit(food), emoji: food.emoji || "", cat: food.cat || "", t: Date.now(),
  }, extra);
}
function foodFromEntry(e) { return { key: e.key, name: e.name, brand: e.brand, img: e.img, per100: e.per100, servings: e.servings || [], unit: e.bu || "g", src: e.src, emoji: e.emoji, cat: e.cat }; }
function amountText(e) {
  if (e.src === "quick") return "Schnelleintrag";
  const bu = e.bu || "g";
  if (e.unit.g === 1) return `${fmt1(e.qty)} ${bu}`;
  return `${fmt1(e.qty)} ${e.unit.label} (${fmt(e.g)} ${bu})`;
}
function slim(f) { return { key: f.key, name: f.name, brand: f.brand, img: f.img, per100: f.per100, servings: f.servings, unit: f.unit, src: f.src, barcode: f.barcode, emoji: f.emoji, cat: f.cat, recipeId: f.recipeId }; }
function pushRecent(food) { if (food.src === "quick") return; S.recent = [slim(food), ...S.recent.filter(f => f.key !== food.key)].slice(0, 60); }
function isFav(key) { return S.favs.some(f => f.key === key); }
function rememberAmt(food, unit, qty) { if (food.src !== "quick") S.lastAmt[food.key] = { label: unit.label, g: unit.g, qty }; }
function lastUnitFor(food) {
  const la = S.lastAmt[food.key]; if (!la) return null;
  const units = unitsOf(food), idx = units.findIndex(u => u.label === la.label && Math.abs(u.g - la.g) < 0.01);
  return idx >= 0 ? { idx, unit: units[idx], qty: la.qty } : null;
}
function defaultAmount(f) {
  const last = lastUnitFor(f); if (last) return { idx: last.idx, qty: last.qty };
  const units = unitsOf(f), i = units.findIndex((u, k) => k > 0 && u.label !== "Packung");
  return i > 0 ? { idx: i, qty: 1 } : { idx: 0, qty: 100 };
}
function recipeFood(r) {
  const tot = sumN(r.items.map(entryN)), totalG = r.items.reduce((s, e) => s + e.g, 0) || 1;
  const per100 = {}; NKEYS.forEach(k => per100[k] = tot[k] * 100 / totalG);
  return { key: "r:" + r.id, name: r.name, brand: "Rezept", per100, servings: [{ label: "Portion", g: totalG / (r.portions || 1) }], unit: "g", src: "recipe", emoji: r.emoji || "🍽️", recipeId: r.id };
}
function per100Line(f) { return `${fe(f.per100.kcal)} / 100 ${baseUnit(f)}`; }
function catEmoji(f) {
  return { "Obst": "🍎", "Gemüse": "🥦", "Hülsenfrüchte & Nüsse": "🥜", "Getreide & Brot": "🍞", "Milch & Ei": "🥛", "Fleisch & Fisch": "🍗", "Fette & Soßen": "🫒", "Süßes & Snacks": "🍫", "Getränke": "🥤", "Gerichte & Fast Food": "🍕" }[f.cat || ""] || (f.src === "own" ? "⭐" : f.src === "off" ? "🛒" : f.src === "recipe" ? (f.emoji || "📖") : f.src === "meal" ? "🍽️" : "🍽️");
}
// Lebensmittelbewertung (wie Yazio Pro): bewertet pro 100 g nach Zucker, Fett, Salz, Eiweiß, Ballaststoffen
function rateFood(p) {
  const pros = [], cons = [];
  if (p.p >= 10) pros.push("viel Eiweiß"); if (p.fiber != null && p.fiber >= 6) pros.push("viele Ballaststoffe");
  if (p.kcal <= 60) pros.push("wenig Kalorien");
  if (p.sugar != null && p.sugar >= 22.5) cons.push("viel Zucker"); else if (p.sugar != null && p.sugar <= 5) pros.push("wenig Zucker");
  if (p.satfat != null && p.satfat >= 5) cons.push("viele gesättigte Fette"); else if (p.f >= 17.5) cons.push("viel Fett");
  if (p.salt != null && p.salt >= 1.5) cons.push("viel Salz");
  const score = pros.length - cons.length * 1.3;
  const level = score >= 1 ? "good" : score <= -1 ? "bad" : "ok";
  return { level, pros, cons, label: { good: "Gut", ok: "Neutral", bad: "In Maßen" }[level] };
}

/* ---------- Fenster (Sheets) ---------- */
const sheets = [];
function openSheet(o) {
  const ov = document.createElement("div");
  ov.className = "overlay" + (o.full ? " full" : "");
  const sh = document.createElement("div"); sh.className = "sheet"; ov.appendChild(sh);
  const obj = Object.assign({ ov, sh }, o);
  sheets.push(obj); $("#sheets").appendChild(ov);
  ov.addEventListener("click", e => { if (e.target === ov && topSheet() === obj) closeSheets(1); });
  refreshSheet(obj); armGuard();
  return obj;
}
function refreshSheet(obj) { if (!obj) return; const y = obj.sh.scrollTop; obj.sh.innerHTML = obj.render(); obj.sh.scrollTop = y; obj.mount && obj.mount(obj); }
function sheetById(id) { return sheets.find(s => s.id === id); }
function topSheet() { return sheets[sheets.length - 1]; }
function closeSheets(n = 1) { n = Math.min(n, sheets.length); for (let i = 0; i < n; i++) { const o = sheets.pop(); o.ov.remove(); o.onClose && o.onClose(); } }
function closeUpTo(id) { const s = sheetById(id); if (s) closeSheets(sheets.length - sheets.indexOf(s)); }
const head = (title, extra = "") => `<div class="sheet-head"><button class="iconbtn" data-act="close" aria-label="Schließen">✕</button><h3>${title}</h3>${extra}</div>`;
// Zurück-Taste: Fenster schließen → zum Tagebuch → App verlassen
let guardArmed = false;
function needGuard() { return sheets.length > 0 || UI.tab !== "diary"; }
function armGuard() { if (!guardArmed && needGuard()) { try { history.pushState({ fl: 1 }, ""); guardArmed = true; } catch (e) {} } }
window.addEventListener("popstate", () => {
  guardArmed = false;
  if (sheets.length) closeSheets(1);
  else if (UI.tab !== "diary") { UI.tab = "diary"; render(); window.scrollTo(0, 0); }
  armGuard();
});

/* ---------- Darstellung ---------- */
function ring(size, stroke, pct, color, inner, track = "var(--track)") {
  const c = size / 2, r = (size - stroke) / 2, C = 2 * Math.PI * r, p = clamp01(pct);
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><g transform="rotate(-90 ${c} ${c})">
    <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${track}" stroke-width="${stroke}"/>
    ${p > 0 ? `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C * p} ${C}"/>` : ""}
  </g></svg><div class="ring-txt">${inner}</div></div>`;
}
function bar(v, max, color, cls = "") { const p = max > 0 ? Math.min(100, v / max * 100) : 0; return `<div class="bar ${cls}"><i style="width:${p}%;background:${v > max * 1.02 ? "var(--bad)" : color}"></i></div>`; }
function applyTheme() { document.documentElement.dataset.theme = S.settings.theme || "auto"; }

const UI = { tab: "diary", date: dkey(), anaRange: 7, anaTab: "nutrition", recipeTab: "mine", recipeFilter: "", sumMode: "left" };
const VIEWS = {};
const TABS = [["diary", "📔", "Tagebuch", null], ["fasting", "⏱️", "Fasten", "fasting"], ["recipes", "📖", "Rezepte", "recipes"], ["analysis", "📊", "Auswertung", "analysis"], ["profile", "👤", "Profil", null]];
function render() {
  applyTheme();
  if (!S.onboarded) { $("#root").innerHTML = renderOnboarding(); return; }
  if (!TABS.some(t => t[0] === UI.tab && (!t[3] || mod(t[3])))) UI.tab = "diary";
  $("#root").innerHTML = `<div class="app"><main id="view">${VIEWS[UI.tab]()}</main></div>${renderNav()}`;
}
function rerenderView() { const v = $("#view"); if (!v) return render(); const y = window.scrollY; v.innerHTML = VIEWS[UI.tab](); window.scrollTo(0, y); }
function refreshAll() { rerenderView(); sheets.forEach(s => s.live && refreshSheet(s)); }
function renderNav() {
  return `<nav class="tabs"><div class="in">${TABS.filter(t => !t[3] || mod(t[3])).map(([id, i, l]) => `<button data-act="tab" data-tab="${id}" class="${UI.tab === id ? "on" : ""}"><span class="i">${i}</span>${l}</button>`).join("")}</div></nav>`;
}

/* ---------- Ereignisse ---------- */
const ACT = {}, FORMS = {}, INP = {}, CHG = {};
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]");
  if (t && ACT[t.dataset.act]) { e.preventDefault(); ACT[t.dataset.act](t.dataset, t, e); }
  armGuard();
});
document.addEventListener("submit", e => { e.preventDefault(); const f = FORMS[e.target.dataset.form]; f && f(e.target, e.submitter); });
document.addEventListener("input", e => { const t = e.target.closest("[data-in]"); if (t && INP[t.dataset.in]) INP[t.dataset.in](t, e); });
document.addEventListener("change", e => { const t = e.target.closest("[data-chg]"); if (t && CHG[t.dataset.chg]) CHG[t.dataset.chg](t, e); });
ACT.close = () => closeSheets(1);
ACT.tab = d => { UI.tab = d.tab; render(); window.scrollTo(0, 0); };
ACT.noop = () => {};

/* ---------- Diagramme ---------- */
function barChart(vals, goals, labels, opts = {}) {
  const W = 320, H = 160, pl = 34, pb = 18, pt = 8, n = vals.length;
  const gs = goals ? goals.filter(x => x > 0) : [];
  const avgGoal = gs.length ? gs.reduce((s, x) => s + x, 0) / gs.length : 0;
  const max = Math.max(avgGoal * 1.25, ...vals, 1);
  const bw = (W - pl) / n, ih = H - pt - pb, y = v => pt + ih * (1 - v / max);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  vals.forEach((v, i) => {
    const w = Math.max(1.5, bw * 0.68), x = pl + i * bw + (bw - w) / 2, h = v > 0 ? Math.max(2, ih * v / max) : 2;
    const col = v === 0 ? "var(--track)" : goals && goals[i] && v > goals[i] * 1.05 && !opts.noOver ? "var(--bad)" : (opts.color || "var(--accent)");
    s += `<rect x="${x}" y="${H - pb - h}" width="${w}" height="${h}" rx="${Math.min(4, w / 2)}" fill="${col}"/>`;
    if (labels[i]) s += `<text x="${pl + i * bw + bw / 2}" y="${H - 4}" text-anchor="middle">${labels[i]}</text>`;
  });
  if (avgGoal) s += `<line x1="${pl}" x2="${W}" y1="${y(avgGoal)}" y2="${y(avgGoal)}" stroke="var(--muted)" stroke-dasharray="4 4"/><text x="0" y="${y(avgGoal) + 3}">${fmt(avgGoal)}</text>`;
  s += `<text x="0" y="${H - pb}">0</text>`;
  return s + `</svg>`;
}
function lineChart(points, from, to, target, unit = "") {
  if (points.length < 2) return `<div class="empty small">Trag an mindestens zwei Tagen einen Wert ein, dann siehst du hier den Verlauf.</div>`;
  const W = 320, H = 160, pl = 36, pb = 18, pt = 10, pr = 8;
  const ys = points.map(p => p.y).concat(target ? [target] : []);
  let mn = Math.min(...ys), mx = Math.max(...ys); const pad = Math.max(1, (mx - mn) * 0.15); mn = Math.floor(mn - pad); mx = Math.ceil(mx + pad);
  const x = t => pl + (W - pl - pr) * ((t - from) / Math.max(1, to - from)), y = v => pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn));
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  if (target) s += `<line x1="${pl}" x2="${W - pr}" y1="${y(target)}" y2="${y(target)}" stroke="var(--good)" stroke-dasharray="4 4"/><text x="0" y="${y(target) + 3}">${fmt1(target)}</text>`;
  s += `<text x="0" y="${pt + 6}">${mx}</text>`;
  if (!target || Math.abs(y(target) - y(mn)) > 12) s += `<text x="0" y="${H - pb}">${mn}</text>`;
  s += `<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" points="${points.map(p => `${x(p.t)},${y(p.y)}`).join(" ")}"/>`;
  points.forEach(p => s += `<circle cx="${x(p.t)}" cy="${y(p.y)}" r="3.5" fill="var(--card)" stroke="var(--accent)" stroke-width="2"/>`);
  const f = t => new Date(t).toLocaleDateString("de-DE", { day: "numeric", month: "short" });
  s += `<text x="${pl}" y="${H - 3}">${f(from)}</text><text x="${W - pr}" y="${H - 3}" text-anchor="end">${f(to)}</text>`;
  return s + `</svg>`;
}
function donut(segs, size = 130, stroke = 20, inner = "") {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, tot = segs.reduce((s, x) => s + x.v, 0) || 1;
  let off = 0, arcs = "";
  segs.forEach(sg => { const len = c * sg.v / tot; if (len > 0) arcs += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${sg.color}" stroke-width="${stroke}" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}"/>`; off += len; });
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/>${arcs}</svg><div class="ring-txt">${inner}</div></div>`;
}
