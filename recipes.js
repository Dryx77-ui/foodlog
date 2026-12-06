"use strict";
/* =========================================================
   recipes.js – Rezepte, Kochmodus, Ernährungsplan, Einkaufsliste
   ========================================================= */
const RECIPE_TAGS = [["breakfast", "Frühstück"], ["lunch", "Mittagessen"], ["dinner", "Abendessen"], ["snack", "Snack"], ["veggie", "Vegetarisch"], ["vegan", "Vegan"], ["lowcarb", "Low Carb"], ["protein", "High Protein"], ["quick", "Schnell"]];
const TAG = Object.fromEntries(RECIPE_TAGS);
const RECIPE_EMOJIS = ["🍽️", "🥣", "🍳", "🥗", "🍝", "🍲", "🍗", "🐟", "🥩", "🌯", "🥪", "🍕", "🥞", "🍰", "🥤", "🌶️", "🥔", "🍚", "🍜", "🥘"];
let RD = null, RV = { id: null, por: 1 };
function recipePortionN(r) { const t = sumN(r.items.map(entryN)), p = r.portions || 1; const o = {}; NKEYS.forEach(k => o[k] = t[k] / p); return o; }
function stepsOf(r) { return Array.isArray(r.steps) ? r.steps : String(r.steps || "").split(/\n+/).map(s => s.trim()).filter(Boolean); }

VIEWS.recipes = () => {
  const t = UI.recipeTab;
  const tabs = [["mine", "Rezepte"], ["plan", "Ernährungsplan"], ["shop", "Einkaufsliste"]];
  let body = "";
  if (t === "mine") body = recipeListView();
  if (t === "plan") body = planView();
  if (t === "shop") body = shopView();
  return `<header class="topbar"><h1>Rezepte</h1>${t === "mine" ? `<button class="btn small" data-act="recipe-new">+ Rezept</button>` : ""}</header>
    <div class="seg" style="margin-bottom:12px">${tabs.map(([v, l]) => `<button class="${t === v ? "on" : ""}" data-act="recipe-tab" data-v="${v}">${l}${v === "shop" && S.shop.filter(x => !x.done).length ? ` (${S.shop.filter(x => !x.done).length})` : ""}</button>`).join("")}</div>${body}`;
};
ACT["recipe-tab"] = d => { UI.recipeTab = d.v; rerenderView(); };
function recipeCard(r) {
  const n = recipePortionN(r);
  return `<button class="recipe-card" data-act="recipe-open" data-id="${esc(r.id)}"><span class="em">${r.emoji || "🍽️"}${r.fav ? `<i class="rfav">♥</i>` : ""}</span><b>${esc(r.name)}</b>
    <small class="muted">${fe(n.kcal)} · ${r.time ? r.time + " Min." : ""}</small><small class="muted">KH ${fmt(n.c)} · E ${fmt(n.p)} · F ${fmt(n.f)} g</small></button>`;
}
function recipeListView() {
  const q = norm(UI.recipeFilter), tf = UI.recipeTag || "";
  const list = S.recipes.filter(r => (!q || norm(r.name).includes(q)) && (!tf || (tf === "fav" ? r.fav : (r.tags || []).includes(tf))));
  if (!S.recipes.length) return `<div class="card empty"><div style="font-size:2.6rem">📖</div>Noch keine Rezepte.<br>Leg dein erstes Rezept an – mit Zutaten, Portionen und Zubereitung Schritt für Schritt.<div class="btns"><button class="btn" data-act="recipe-new">+ Rezept erstellen</button></div></div>`;
  return `<input type="search" placeholder="Rezepte durchsuchen" value="${esc(UI.recipeFilter)}" data-in="recipe-filter" class="card-input">
    <div class="chips" style="margin:10px 0">${[["", "Alle"], ["fav", "♥ Favoriten"], ...RECIPE_TAGS].map(([v, l]) => `<button class="chip ${tf === v ? "on" : ""}" data-act="recipe-tagf" data-v="${v}">${l}</button>`).join("")}</div>
    <div id="reclist">${list.length ? `<div class="recipe-grid">${list.map(recipeCard).join("")}</div>` : `<div class="empty">Nichts gefunden.</div>`}</div>`;
}
INP["recipe-filter"] = t => { UI.recipeFilter = t.value; const y = $("#reclist"); if (y) { const tmp = document.createElement("div"); tmp.innerHTML = recipeListView(); y.innerHTML = tmp.querySelector("#reclist").innerHTML; } };
ACT["recipe-tagf"] = d => { UI.recipeTag = d.v; rerenderView(); };
ACT["recipe-new"] = () => openRecipeEditor({ id: null, name: "", portions: 1, emoji: "🍽️", steps: [], items: [], time: 0, tags: [] });
ACT["recipe-open"] = d => { RV = { id: d.id, por: (S.recipes.find(x => x.id === d.id) || {}).portions || 1 }; openSheet({ id: "recipe", full: true, live: true, render: renderRecipe }); };
function renderRecipe() {
  const r = S.recipes.find(x => x.id === RV.id); if (!r) return `${head("")}<div class="empty">Rezept nicht gefunden.</div>`;
  const f = RV.por / (r.portions || 1), n = recipePortionN(r), steps = stepsOf(r);
  return `${head("", `<button class="iconbtn fav ${r.fav ? "on" : ""}" data-act="recipe-fav" aria-label="Favorit">${r.fav ? "♥" : "♡"}</button>`)}
    <div class="center"><div style="font-size:3.6rem">${r.emoji || "🍽️"}</div><h1>${esc(r.name)}</h1>
      <small class="muted">${[r.time ? `⏱ ${r.time} Min.` : "", ...(r.tags || []).map(t => TAG[t])].filter(Boolean).join(" · ")}</small></div>
    <div class="card" style="margin-top:14px"><div class="row between"><b>Nährwerte pro Portion</b><b>${fe(n.kcal)}</b></div>
      <div class="mini-macros" style="margin-top:10px"><div><b>${fmt1(n.c)} g</b><small>Kohlenh.</small></div><div><b>${fmt1(n.p)} g</b><small>Eiweiß</small></div><div><b>${fmt1(n.f)} g</b><small>Fett</small></div></div></div>
    <div class="card"><div class="row between"><h3 style="margin:0">Zutaten</h3><div class="stepper"><button data-act="rv-por" data-v="-1" aria-label="Weniger">−</button><span>${fmt1(RV.por)} Portion${RV.por === 1 ? "" : "en"}</span><button data-act="rv-por" data-v="1" aria-label="Mehr">+</button></div></div>
      <div class="entries">${r.items.map(e => { const g = e.g * f; return `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div></div><span class="kc">${e.unit.g === 1 ? `${fmt(g)} ${e.bu || "g"}` : `${fmt1(e.qty * f)} ${esc(e.unit.label)}`}</span></div>`; }).join("")}</div>
      ${mod("recipes") ? `<button class="btn sec" style="margin-top:12px" data-act="recipe-to-shop">🛒 Zutaten auf die Einkaufsliste</button>` : ""}</div>
    ${steps.length ? `<div class="card"><h3>Zubereitung</h3><ol class="steps">${steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol><button class="btn sec" data-act="cook-mode">👩‍🍳 Kochmodus starten</button></div>` : ""}
    <div class="btns"><button class="btn" data-act="recipe-to-diary">Zum Tagebuch hinzufügen</button></div>
    <div class="btns"><button class="btn sec" data-act="recipe-plan">Im Plan einplanen</button><button class="btn sec" data-act="recipe-edit">Bearbeiten</button></div>
    <div class="btns"><button class="btn danger" data-act="recipe-del">Rezept löschen</button></div>`;
}
ACT["rv-por"] = d => { RV.por = Math.max(0.5, RV.por + (+d.v) * (RV.por + (+d.v) < 1 ? 0.5 : 1)); refreshSheet(sheetById("recipe")); };
ACT["recipe-fav"] = () => { const r = S.recipes.find(x => x.id === RV.id); r.fav = !r.fav; save(); refreshAll(); };
ACT["recipe-to-diary"] = () => { const r = S.recipes.find(x => x.id === RV.id); openFood(recipeFood(r), { mode: "diary", meal: (r.tags || []).find(t => MEAL[t]) || "lunch", date: UI.date, preset: { idx: 1, qty: RV.por } }); };
ACT["recipe-to-shop"] = () => { const r = S.recipes.find(x => x.id === RV.id); addRecipeToShop(r, RV.por / (r.portions || 1)); vibrate(); toast(`${r.items.length} Zutaten auf der Einkaufsliste`); };
ACT["recipe-edit"] = () => { const r = S.recipes.find(x => x.id === RV.id); closeSheets(1); openRecipeEditor({ ...r, steps: stepsOf(r), items: r.items.map(e => ({ ...e, id: uid() })), tags: [...(r.tags || [])] }); };
ACT["recipe-del"] = () => { if (!confirm("Rezept löschen?")) return; S.recipes = S.recipes.filter(x => x.id !== RV.id); S.favs = S.favs.filter(f => f.key !== "r:" + RV.id); save(); closeSheets(1); rerenderView(); toast("Rezept gelöscht"); };
ACT["recipe-plan"] = () => { closeSheets(1); planPick(dkey(), null, RV.id); };

/* Kochmodus: ein Schritt pro Seite, Bildschirm bleibt an */
let COOK = { i: 0, lock: null };
ACT["cook-mode"] = async () => {
  COOK.i = 0; try { COOK.lock = await navigator.wakeLock.request("screen"); } catch (e) { COOK.lock = null; }
  openSheet({ id: "cook", full: true, onClose: () => { try { COOK.lock && COOK.lock.release(); } catch (e) {} }, render: () => {
    const r = S.recipes.find(x => x.id === RV.id), steps = stepsOf(r), i = COOK.i;
    return `${head(`Schritt ${i + 1} von ${steps.length}`)}<div class="cook-prog"><i style="width:${(i + 1) / steps.length * 100}%"></i></div>
      <div class="cook-step">${esc(steps[i])}</div>
      <div class="btns"><button class="btn sec" data-act="cook-nav" data-v="-1" ${i === 0 ? "disabled" : ""}>Zurück</button>${i < steps.length - 1 ? `<button class="btn" data-act="cook-nav" data-v="1">Weiter</button>` : `<button class="btn" data-act="close">Fertig 🎉</button>`}</div>`;
  } });
};
ACT["cook-nav"] = d => { COOK.i += +d.v; refreshSheet(sheetById("cook")); };

/* Rezept-Editor */
function openRecipeEditor(draft) {
  RD = draft;
  openSheet({ id: "recipe-edit", full: true, render: () => {
    const t = sumN(RD.items.map(entryN)), p = RD.portions || 1;
    return `${head(RD.id ? "Rezept bearbeiten" : "Rezept erstellen")}
      <div class="card"><label style="margin-top:0">Name</label><input value="${esc(RD.name)}" data-in="rd-name" placeholder="z. B. Omas Gulasch">
        <div class="grid2"><div><label>Portionen</label><input type="number" inputmode="numeric" min="1" value="${p}" data-chg="rd-portions"></div><div><label>Zubereitungszeit (Min.)</label><input type="number" inputmode="numeric" value="${RD.time || ""}" data-in="rd-time"></div></div>
        <label>Symbol</label><div class="chips">${RECIPE_EMOJIS.map(e => `<button class="chip ${e === RD.emoji ? "on" : ""}" data-act="rd-emoji" data-e="${e}">${e}</button>`).join("")}</div>
        <label>Kategorien</label><div class="chips wrap">${RECIPE_TAGS.map(([v, l]) => `<button class="chip ${RD.tags.includes(v) ? "on" : ""}" data-act="rd-tag" data-v="${v}">${l}</button>`).join("")}</div></div>
      <div class="card"><div class="row between"><h3 style="margin:0">Zutaten</h3><button class="btn small" data-act="rd-add">+ Zutat</button></div>
        ${RD.items.length ? `<div class="entries">${RD.items.map(e => `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))} · ${fe(entryN(e).kcal)}</small></div><button class="morebtn" data-act="rd-del" data-id="${e.id}" aria-label="Entfernen">✕</button></div>`).join("")}</div>
        <div class="stat-grid" style="margin-top:12px"><div><b>${fen(t.kcal / p)}</b><small>${EU()} / Portion</small></div><div><b>${fmt(t.p / p)} g</b><small>Eiweiß / Portion</small></div><div><b>${fen(t.kcal)}</b><small>${EU()} gesamt</small></div></div>` : `<div class="empty small">Noch keine Zutaten.</div>`}</div>
      <div class="card"><div class="row between"><h3 style="margin:0">Zubereitung</h3><button class="btn small" data-act="rd-step-add">+ Schritt</button></div>
        ${RD.steps.map((s, i) => `<div class="row" style="margin-top:8px;align-items:flex-start"><span class="stepno">${i + 1}</span><textarea rows="2" data-in="rd-step" data-i="${i}">${esc(s)}</textarea><button class="morebtn" data-act="rd-step-del" data-i="${i}" aria-label="Schritt löschen">✕</button></div>`).join("") || `<div class="empty small">Füge Schritte hinzu – sie erscheinen später im Kochmodus.</div>`}</div>
      <button class="btn" data-act="rd-save">Rezept speichern</button>`;
  } });
}
INP["rd-name"] = t => { RD.name = t.value; };
INP["rd-time"] = t => { RD.time = r0(num(t.value)); };
INP["rd-step"] = t => { RD.steps[+t.dataset.i] = t.value; };
CHG["rd-portions"] = t => { RD.portions = Math.max(1, r0(num(t.value)) || 1); refreshSheet(sheetById("recipe-edit")); };
ACT["rd-emoji"] = d => { RD.emoji = d.e; refreshSheet(sheetById("recipe-edit")); };
ACT["rd-tag"] = d => { const i = RD.tags.indexOf(d.v); i >= 0 ? RD.tags.splice(i, 1) : RD.tags.push(d.v); refreshSheet(sheetById("recipe-edit")); };
ACT["rd-del"] = d => { RD.items = RD.items.filter(e => e.id !== d.id); refreshSheet(sheetById("recipe-edit")); };
ACT["rd-step-add"] = () => { RD.steps.push(""); refreshSheet(sheetById("recipe-edit")); };
ACT["rd-step-del"] = d => { RD.steps.splice(+d.i, 1); refreshSheet(sheetById("recipe-edit")); };
ACT["rd-add"] = () => { const keep = { ...ADD }; ADD.tab = "recent"; openAdd({ mode: "recipe", meal: keep.meal, date: keep.date }); sheetById("add").onClose = () => Object.assign(ADD, keep); };
ACT["rd-save"] = () => {
  if (!RD.name.trim()) return toast("Bitte einen Namen eingeben"); if (!RD.items.length) return toast("Bitte mindestens eine Zutat hinzufügen");
  const old = S.recipes.find(x => x.id === RD.id);
  const r = { id: RD.id || uid(), name: RD.name.trim(), portions: RD.portions || 1, emoji: RD.emoji || "🍽️", time: RD.time || 0, tags: RD.tags, steps: RD.steps.map(s => s.trim()).filter(Boolean), items: RD.items, fav: old ? old.fav : false };
  const i = S.recipes.findIndex(x => x.id === r.id); if (i >= 0) S.recipes[i] = r; else S.recipes.unshift(r);
  save(); closeSheets(1); if (UI.tab === "recipes") { UI.recipeTab = "mine"; rerenderView(); } toast("Rezept gespeichert");
};

/* ---------- Ernährungsplan (Woche) ---------- */
function planView() {
  const days = Array.from({ length: 7 }, (_, i) => addDays(dkey(), i));
  if (!S.recipes.length) return `<div class="card empty">Leg zuerst Rezepte an, dann kannst du sie hier auf die Woche verteilen.</div>`;
  const any = days.some(k => (S.plan[k] || []).length);
  return `<p class="muted" style="margin:0 4px 10px;font-size:.92rem">Plane deine Mahlzeiten für die nächsten 7 Tage. Mit einem Tipp übernimmst du einen Tag ins Tagebuch.</p>
    ${days.map(k => { const list = (S.plan[k] || []).map((p, i) => ({ ...p, i, r: S.recipes.find(x => x.id === p.rid) })).filter(p => p.r);
      const kcal = list.reduce((s, p) => s + recipePortionN(p.r).kcal * p.por, 0);
      return `<div class="card"><div class="row between"><div><b>${dateLabel(k)}</b> <small class="muted">${parseKey(k).toLocaleDateString("de-DE", { day: "numeric", month: "short" })}</small>${kcal ? `<small class="muted" style="display:block">${fe(kcal)} von ${fe(goalKcal(k))} geplant</small>` : ""}</div>
        <div class="row" style="gap:6px">${list.length ? `<button class="btn sec small" data-act="plan-to-diary" data-k="${k}">Eintragen</button>` : ""}<button class="btn small" data-act="plan-add" data-k="${k}">+</button></div></div>
        ${list.length ? `<div class="entries">${list.map(p => `<div class="entry"><span style="font-size:1.4rem">${p.r.emoji}</span><button class="grow" style="text-align:left" data-act="recipe-open" data-id="${esc(p.r.id)}"><div class="nm">${esc(p.r.name)}</div><small class="muted">${MEAL[p.meal].name} · ${fmt1(p.por)} Portion · ${fe(recipePortionN(p.r).kcal * p.por)}</small></button><button class="morebtn" data-act="plan-del" data-k="${k}" data-i="${p.i}" aria-label="Entfernen">✕</button></div>`).join("")}</div>` : ""}</div>`; }).join("")}
    ${any && mod("recipes") ? `<button class="btn" data-act="plan-to-shop">🛒 Zutaten der Woche auf die Einkaufsliste</button>` : ""}<div style="height:16px"></div>`;
}
ACT["plan-add"] = d => planPick(d.k, null, null);
function planPick(k, meal, rid) {
  const st = { k, meal: meal || "lunch", rid, por: 1 };
  openSheet({ id: "planpick", full: true, render: () => `${head("Rezept einplanen")}
    <div class="card"><div class="grid2"><div><label style="margin-top:0">Tag</label><input type="date" value="${st.k}" id="pp-day"></div><div><label style="margin-top:0">Portionen</label><input type="number" inputmode="decimal" step="0.5" value="${st.por}" id="pp-por"></div></div>
      <label>Mahlzeit</label><div class="seg">${MEALS.map(m => `<button class="${st.meal === m.id ? "on" : ""}" data-act="pp-meal" data-v="${m.id}">${m.name}</button>`).join("")}</div></div>
    <div class="card list-card">${S.recipes.map(r => `<button class="list-btn" data-act="pp-pick" data-id="${esc(r.id)}"><span class="ico">${r.emoji}</span><span class="grow">${esc(r.name)}<small class="muted" style="display:block">${fe(recipePortionN(r).kcal)} / Portion</small></span><span class="arrow">${rid === r.id ? "✓" : "+"}</span></button>`).join("")}</div>` });
  ACT["pp-meal"] = x => { st.meal = x.v; st.k = $("#pp-day").value; st.por = num($("#pp-por").value) || 1; refreshSheet(sheetById("planpick")); };
  ACT["pp-pick"] = x => {
    const day_ = $("#pp-day").value || k, por = Math.max(0.5, num($("#pp-por").value) || 1);
    (S.plan[day_] = S.plan[day_] || []).push({ rid: x.id, meal: st.meal, por }); save(); closeSheets(1); UI.tab = "recipes"; UI.recipeTab = "plan"; render(); toast(`Für ${dateLabel(day_)} eingeplant`);
  };
}
ACT["plan-del"] = d => { (S.plan[d.k] || []).splice(+d.i, 1); save(); rerenderView(); };
ACT["plan-to-diary"] = d => {
  let n = 0; (S.plan[d.k] || []).forEach(p => { const r = S.recipes.find(x => x.id === p.rid); if (!r) return; const f = recipeFood(r); day(d.k, true).meals[p.meal].push(mkEntry(f, f.servings[0], p.por)); n++; });
  save(); refreshAll(); toast(`${n} Rezept${n === 1 ? "" : "e"} für ${dateLabel(d.k)} ins Tagebuch übernommen`);
};
ACT["plan-to-shop"] = () => {
  let n = 0; Array.from({ length: 7 }, (_, i) => addDays(dkey(), i)).forEach(k => (S.plan[k] || []).forEach(p => { const r = S.recipes.find(x => x.id === p.rid); if (r) { addRecipeToShop(r, p.por / (r.portions || 1)); n++; } }));
  UI.recipeTab = "shop"; rerenderView(); toast(`Zutaten von ${n} Rezepten hinzugefügt`);
};

/* ---------- Einkaufsliste ---------- */
const SHOP_CATS = ["Obst", "Gemüse", "Getreide & Brot", "Milch & Ei", "Fleisch & Fisch", "Hülsenfrüchte & Nüsse", "Fette & Soßen", "Süßes & Snacks", "Getränke", "Gerichte & Fast Food", "Sonstiges"];
const SHOP_KEYWORDS = [
  ["Milch & Ei", /milch|joghurt|quark|skyr|käse|butter|sahne|\bei\b|eier|mozzarella|feta|gouda/], ["Getreide & Brot", /brot|brötchen|toast|nudel|spaghetti|reis|mehl|hafer|müsli|cornflakes|wrap/],
  ["Fleisch & Fisch", /hack|hähnchen|huhn|pute|schnitzel|steak|wurst|salami|schinken|lachs|thunfisch|fisch|garnele|fleisch/], ["Obst", /apfel|äpfel|banane|birne|orange|beere|traube|kiwi|mango|zitrone|melone|ananas/],
  ["Gemüse", /tomate|gurke|paprika|karotte|möhre|salat|brokkoli|zucchini|spinat|kartoffel|pilz|champignon|mais|erbse|kohl|zwiebel/], ["Getränke", /wasser|saft|cola|bier|wein|kaffee|tee|limo|schorle/],
  ["Süßes & Snacks", /schoko|chips|keks|gummi|riegel|kuchen|zucker|honig|nutella|marmelade/], ["Fette & Soßen", /öl\b|ketchup|mayo|senf|soße|essig|gewürz|pfeffer|salz/],
];
function shopCat(name) { const n = name.toLowerCase(), k = SHOP_KEYWORDS.find(([, re]) => re.test(n)); if (k) return k[0]; const f = BASIC_FOODS.find(x => n.includes(x.name.toLowerCase().split(" ")[0])); return f ? f.cat : "Sonstiges"; }
function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
function parseShop(part) {
  const m = part.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|gr|gramm|kg|ml|l|liter|stück|stk|x|packung(?:en)?|dosen?|flaschen?|becher)?\.?\s+(.+)$/i);
  if (!m) return { name: cap(part.trim()), num: null, unit: "" };
  let unit = (m[2] || "").toLowerCase(); unit = { gr: "g", gramm: "g", liter: "l", stk: "Stück", "stück": "Stück", x: "" }[unit] ?? unit;
  return { name: cap(m[3].trim()), num: num(m[1]), unit };
}
function shopAmount(it) { return it.num ? `${fmt1(it.num)}${it.unit ? " " + it.unit : ""}` : ""; }
function addShop(name, numv, unit) {
  name = cap(String(name).trim()); if (!name) return; const key = norm(name);
  const ex = S.shop.find(x => !x.done && norm(x.name) === key);
  if (ex) { if (numv && ex.num && ex.unit === unit) ex.num += numv; else if (numv && !ex.num) { ex.num = numv; ex.unit = unit; } }
  else S.shop.push({ id: uid(), name, num: numv || null, unit: unit || "", done: false, cat: shopCat(name), t: Date.now() });
}
function addRecipeToShop(r, factor = 1) { r.items.forEach(e => { const bu = e.bu || "g"; let n = e.g * factor, unit = bu; if (n >= 1000) { n /= 1000; unit = bu === "ml" ? "l" : "kg"; } addShop(e.name, r1(n), unit); }); save(); }
function shopView() {
  const open = S.shop.filter(x => !x.done), done = S.shop.filter(x => x.done), sort = S.settings.shopSort;
  const row = it => `<div class="shop-row ${it.done ? "done" : ""}"><button class="shop-item" data-act="shop-toggle" data-id="${it.id}"><span class="check">${it.done ? "✓" : ""}</span><span class="nm">${esc(it.name)}</span>${shopAmount(it) ? `<small class="muted">${esc(shopAmount(it))}</small>` : ""}</button><button class="morebtn" data-act="shop-del" data-id="${it.id}" aria-label="Löschen">✕</button></div>`;
  const sorted = l => sort === "az" ? [...l].sort((a, b) => a.name.localeCompare(b.name, "de")) : [...l].sort((a, b) => (a.t || 0) - (b.t || 0));
  let openHtml;
  if (!open.length) openHtml = `<div class="card empty">${done.length ? "Alles erledigt 🎉" : "Deine Einkaufsliste ist leer.<br>Füge Zutaten aus Rezepten hinzu oder tippe oben etwas ein."}</div>`;
  else if (sort === "cat") openHtml = SHOP_CATS.map(c => [c, sorted(open.filter(x => (x.cat || "Sonstiges") === c))]).filter(([, l]) => l.length).map(([c, l]) => `<div class="section-lbl">${c}</div><div class="card list-card">${l.map(row).join("")}</div>`).join("");
  else openHtml = `<div class="card list-card">${sorted(open).map(row).join("")}</div>`;
  return `<form data-form="shop-add" class="searchbar"><input id="shopin" placeholder="Artikel hinzufügen, z. B. 2 l Milch, Eier" autocomplete="off"><button class="scanbtn" type="submit" aria-label="Hinzufügen">+</button></form>
    <div class="row between" style="margin:12px 2px 2px"><small class="muted">Sortieren</small><div class="seg small">${[["cat", "Abteilung"], ["added", "Reihenfolge"], ["az", "A–Z"]].map(([v, l]) => `<button class="${sort === v ? "on" : ""}" data-act="shop-sort" data-v="${v}">${l}</button>`).join("")}</div></div>
    ${openHtml}
    ${done.length ? `<div class="section-lbl">Erledigt (${done.length})</div><div class="card list-card">${done.map(row).join("")}</div>` : ""}
    ${S.shop.length ? `<div class="btns"><button class="btn" data-act="shop-share">Liste teilen</button></div><div class="btns">${done.length ? `<button class="btn sec" data-act="shop-clear-done">Erledigte entfernen</button>` : ""}<button class="btn danger" data-act="shop-clear">Alle löschen</button></div>` : ""}
    <div style="height:16px"></div>`;
}
FORMS["shop-add"] = () => { const t = $("#shopin").value.trim(); if (!t) return; t.split(/\s*(?:,|;|\bund\b)\s*/).filter(Boolean).forEach(p => { const x = parseShop(p); addShop(x.name, x.num, x.unit); }); save(); rerenderView(); $("#shopin") && $("#shopin").focus(); };
ACT["shop-sort"] = d => { S.settings.shopSort = d.v; save(); rerenderView(); };
ACT["shop-toggle"] = d => { const it = S.shop.find(x => x.id === d.id); if (!it) return; it.done = !it.done; save(); vibrate(15); rerenderView(); };
ACT["shop-del"] = d => { S.shop = S.shop.filter(x => x.id !== d.id); save(); rerenderView(); };
ACT["shop-clear-done"] = () => { S.shop = S.shop.filter(x => !x.done); save(); rerenderView(); };
ACT["shop-clear"] = () => { if (!confirm("Ganze Einkaufsliste löschen?")) return; S.shop = []; save(); rerenderView(); };
ACT["shop-share"] = async () => {
  const text = "🛒 Einkaufsliste\n" + S.shop.filter(x => !x.done).map(x => `• ${x.name}${shopAmount(x) ? " (" + shopAmount(x) + ")" : ""}`).join("\n");
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(text); toast("Liste kopiert"); } catch (e) { toast("Teilen nicht möglich"); }
};
