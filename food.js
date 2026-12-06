"use strict";
/* =========================================================
   food.js – Hinzufügen, Suche, Scanner, Detail, Eigene
   ========================================================= */
const ADD = { mode: "diary", meal: "breakfast", date: dkey(), tab: "recent" };
const SR = { q: "", online: null, loading: false, error: "", ctrl: null, timer: null };
ACT["add-food"] = d => openAdd({ mode: "diary", meal: d.meal || "breakfast", date: UI.date });
function openAdd(ctx) {
  Object.assign(ADD, ctx); SR.q = ""; SR.online = null; SR.loading = false; SR.error = "";
  openSheet({ id: "add", full: true, onClose: () => { SR.ctrl && SR.ctrl.abort(); }, render: () => {
    const title = ADD.mode === "recipe" ? "Zutat hinzufügen" : ADD.mode === "meal" ? "Zur Mahlzeit hinzufügen" : null;
    return `<div class="sheet-head"><button class="iconbtn" data-act="close" aria-label="Schließen">✕</button>
        ${title ? `<h3>${title}</h3>` : `<select class="head-select" data-chg="add-meal">${MEALS.map(m => `<option value="${m.id}" ${m.id === ADD.meal ? "selected" : ""}>${m.name}</option>`).join("")}</select>`}
        <span class="muted small-date">${ADD.mode === "diary" ? dateLabel(ADD.date) : ""}</span></div>
      <div class="searchbar"><input id="q" type="search" placeholder="Suche nach Lebensmitteln" autocomplete="off" data-in="search" value="${esc(SR.q)}"><button class="scanbtn" data-act="scan" aria-label="Barcode scannen">▥</button></div>
      <div id="addres">${addResults()}</div>`;
  } });
}
CHG["add-meal"] = t => { ADD.meal = t.value; };
function refreshAddResults() { const el = $("#addres"); if (el) el.innerHTML = addResults(); }
function foodRow(f) {
  reg(f);
  const pic = f.img ? `<img src="${esc(f.img)}" loading="lazy" alt="">` : `<span class="ph">${f.emoji || catEmoji(f)}</span>`;
  const da = defaultAmount(f), u = unitsOf(f)[da.idx];
  const sub = [f.brand && !["recipe", "basic"].includes(f.src) ? f.brand : "", amountText({ unit: u, qty: da.qty, g: da.qty * u.g, bu: baseUnit(f) })].filter(Boolean).join(" · ");
  return `<div class="food-row"><button class="open" data-act="open-food" data-key="${esc(f.key)}">${pic}<span class="grow"><div class="nm">${esc(f.name)}</div><small class="muted">${esc(sub)}</small></span><span class="fr-kcal">${fen(nutOf(f.per100, da.qty * u.g).kcal)}<small>${EU()}</small></span></button>
    <button class="plus" data-act="quick-add" data-key="${esc(f.key)}" aria-label="Hinzufügen">+</button></div>`;
}
function localSearch(q) {
  const words = norm(q).split(/\s+/).filter(Boolean); if (!words.length) return [];
  const pool = [...S.foods, ...S.savedMeals.map(mealFood), ...S.recipes.map(recipeFood), ...S.favs, ...S.recent, ...BASIC_FOODS];
  const seen = new Set(), out = [];
  for (const f of pool) { if (seen.has(f.key)) continue; const hay = norm(f.name + " " + (f.brand || "")); if (words.every(w => hay.includes(w))) { seen.add(f.key); out.push(f); } }
  out.sort((a, b) => (norm(b.name).startsWith(words[0]) - norm(a.name).startsWith(words[0])) || a.name.length - b.name.length);
  return out.slice(0, 25);
}
const ADD_TABS = [["recent", "Zuletzt"], ["favs", "Favoriten"], ["own", "Meine"]];
function addResults() {
  if (SR.q.trim()) {
    const loc = localSearch(SR.q);
    let html = loc.length ? `<div class="section-lbl">Meine & Grundnahrungsmittel</div><div class="card list-card">${loc.map(foodRow).join("")}</div>` : "";
    html += `<div class="section-lbl">Produkte</div>`;
    if (SR.loading) html += `<div class="spinner"></div>`;
    else if (SR.error) html += `<div class="empty">${esc(SR.error)}</div>`;
    else if (SR.online && SR.online.length) html += `<div class="card list-card">${SR.online.map(foodRow).join("")}</div>`;
    else if (SR.online) html += `<div class="empty">Keine Produkte gefunden.</div>`;
    return html + `<div class="btns"><button class="btn sec" data-act="own-food-new">Lebensmittel erstellen</button></div>`;
  }
  const quick = `<div class="quick-row">
      <button class="qbtn" data-act="scan"><span>▥</span>Barcode</button>
      ${ADD.mode === "diary" ? `<button class="qbtn" data-act="quick-kcal"><span>⚡</span>Kalorien</button>` : ""}
      <button class="qbtn" data-act="own-food-new"><span>➕</span>Erstellen</button>
      ${ADD.mode === "diary" ? `<button class="qbtn" data-act="meal-create"><span>🍽️</span>Mahlzeit</button>` : ""}</div>`;
  const tabs = `<div class="seg" style="margin:12px 0 4px">${ADD_TABS.map(([id, l]) => `<button class="${ADD.tab === id ? "on" : ""}" data-act="add-tab" data-tab="${id}">${l}</button>`).join("")}</div>`;
  let body = "";
  if (ADD.tab === "recent") body = S.recent.length ? `<div class="card list-card">${S.recent.map(foodRow).join("")}</div>` : `<div class="empty">Hier erscheinen deine zuletzt eingetragenen Lebensmittel.<br>Such oben nach einem Lebensmittel oder scanne einen Barcode.</div>`;
  if (ADD.tab === "favs") body = S.favs.length ? `<div class="card list-card">${S.favs.map(foodRow).join("")}</div>` : `<div class="empty">Noch keine Favoriten.<br>Öffne ein Lebensmittel und tippe oben rechts auf ♡.</div>`;
  if (ADD.tab === "own") {
    const meals = ADD.mode !== "meal" ? S.savedMeals.map(mealFood) : [];
    const recs = mod("recipes") ? S.recipes.map(recipeFood) : [];
    body = `${meals.length ? `<div class="section-lbl">Mahlzeiten</div><div class="card list-card">${meals.map(foodRow).join("")}</div>` : ""}
      ${recs.length ? `<div class="section-lbl">Rezepte</div><div class="card list-card">${recs.map(foodRow).join("")}</div>` : ""}
      <div class="section-lbl">Lebensmittel</div>${S.foods.length ? `<div class="card list-card">${S.foods.map(foodRow).join("")}</div>` : `<div class="empty small">Noch keine eigenen Lebensmittel.</div>`}
      <div class="section-lbl">Grundnahrungsmittel</div><div class="card list-card">${BASIC_FOODS.map(foodRow).join("")}</div>`;
  }
  return quick + tabs + body;
}
ACT["add-tab"] = d => { ADD.tab = d.tab; refreshAddResults(); };
INP.search = t => {
  SR.q = t.value; clearTimeout(SR.timer); SR.ctrl && SR.ctrl.abort();
  SR.online = null; SR.error = ""; SR.loading = SR.q.trim().length >= 2; refreshAddResults();
  if (SR.q.trim().length >= 2) SR.timer = setTimeout(runOnlineSearch, 450);
};
async function runOnlineSearch() {
  const q = SR.q.trim(); if (q.length < 2) return;
  const ctrl = new AbortController(); SR.ctrl = ctrl;
  try { const list = await offSearch(q, ctrl.signal); if (ctrl.signal.aborted || q !== SR.q.trim()) return; SR.online = list; SR.loading = false; }
  catch (e) { if (q !== SR.q.trim()) return; SR.loading = false; SR.online = null; SR.error = navigator.onLine === false ? "Keine Internetverbindung – Grundnahrungsmittel und Eigene funktionieren trotzdem." : "Die Produktsuche antwortet gerade nicht. Versuch es gleich nochmal."; }
  refreshAddResults();
}

/* ---------- Open Food Facts ---------- */
const OFF_FIELDS = "code,product_name,product_name_de,generic_name_de,brands,nutriments,serving_size,serving_quantity,image_front_small_url,image_small_url,quantity,product_quantity,countries_tags,unique_scans_n";
async function fetchT(url, signal, ms) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  const on = () => c.abort(); signal && signal.addEventListener("abort", on);
  try { return await fetch(url, { signal: c.signal }); } finally { clearTimeout(t); signal && signal.removeEventListener("abort", on); }
}
function pickStr(v) { if (!v) return ""; if (Array.isArray(v)) return v.filter(Boolean).join(", "); if (typeof v === "object") return v.de || v.main || v.en || Object.values(v)[0] || ""; return String(v); }
function offToFood(p) {
  if (!p) return null;
  const n = p.nutriments || {};
  let kcal = n["energy-kcal_100g"]; if (kcal == null && n["energy_100g"] != null) kcal = n["energy_100g"] / 4.184;
  if (kcal == null || isNaN(kcal)) return null;
  const name = pickStr(p.product_name_de) || pickStr(p.product_name) || pickStr(p.generic_name_de); if (!name) return null;
  const isMl = /\d\s*(ml|cl|l)\b/i.test(pickStr(p.quantity)), servings = [];
  const sq = parseFloat(p.serving_quantity); if (sq > 0) servings.push({ label: "Portion", g: sq });
  const pq = parseFloat(p.product_quantity); if (pq > 0 && pq < 5000) servings.push({ label: "Packung", g: pq });
  const v = k => { const x = parseFloat(n[k + "_100g"]); return isFinite(x) ? x : null; };
  const countries = Array.isArray(p.countries_tags) ? p.countries_tags : [];
  return { key: "off:" + p.code, barcode: p.code, name, brand: pickStr(p.brands).split(",")[0].trim(), img: p.image_front_small_url || p.image_small_url || "", unit: isMl ? "ml" : "g", src: "off", servings,
    per100: { kcal: +kcal, p: v("proteins") || 0, c: v("carbohydrates") || 0, f: v("fat") || 0, sugar: v("sugars"), fiber: v("fiber"), salt: v("salt"), satfat: v("saturated-fat") },
    _de: countries.includes("en:germany") || !!p.product_name_de, _scans: +p.unique_scans_n || 0, _full: v("sugars") != null && v("proteins") != null };
}
function rankOff(list, q) {
  const words = norm(q).split(/\s+/).filter(Boolean), seen = new Set();
  return list.filter(f => { const k = norm(f.name + "|" + f.brand); if (seen.has(k)) return false; seen.add(k); return true; })
    .map((f, i) => { const nm = norm(f.name), nw = nm.split(/[^a-z0-9]+/), br = norm(f.brand); let s = 0;
      words.forEach(w => { if (nw.includes(w)) s += 4; else if (nm.includes(w)) s += 2.5; else if (br.includes(w)) s += 1.5; else s -= 3; });
      if (words[0] && nm.startsWith(words[0])) s += 2; if (f._de) s += 3; if (f.img) s += 1; if (f._full) s += 1;
      return [s + Math.min(4, Math.log10(f._scans + 1) * 1.5) - i * 0.03, f]; })
    .sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
async function offSearch(q, signal) {
  let list = [];
  try { const r = await fetchT(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=60&langs=de&fields=${OFF_FIELDS}`, signal, 7000); if (r.ok) { const j = await r.json(); list = (j.hits || []).map(offToFood).filter(Boolean); } }
  catch (e) { if (signal.aborted) throw e; }
  if (!list.length) {
    const r2 = await fetchT(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=50&lc=de&cc=de&sort_by=unique_scans_n&fields=${OFF_FIELDS}`, signal, 14000);
    if (!r2.ok) throw new Error("http"); list = ((await r2.json()).products || []).map(offToFood).filter(Boolean);
  }
  return rankOff(list, q).slice(0, 40);
}
async function offBarcode(code) {
  const r = await fetchT(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`, null, 12000);
  if (r.status === 404) return null; if (!r.ok) throw new Error("http");
  const j = await r.json(); if (j.status !== 1 || !j.product) return null;
  return offToFood({ ...j.product, code });
}

/* ---------- Barcode-Scanner ---------- */
let SCAN = null;
ACT.scan = () => openSheet({ id: "scan", full: true, onClose: stopScanner, render: () => `${head("Barcode scannen")}
  <div class="scanwrap"><video playsinline muted autoplay></video><div class="scanframe"></div><div class="scanline"></div></div>
  <p id="scanmsg" class="muted center">Halte den Barcode in den Rahmen.</p>
  <label>Oder Nummer eintippen</label>
  <div class="searchbar"><input id="manualcode" inputmode="numeric" placeholder="z. B. 4000417025005"><button class="btn small" data-act="scan-manual">Suchen</button></div>`,
  mount: o => startScanner(o) });
ACT["scan-manual"] = () => { const c = ($("#manualcode").value || "").replace(/\D/g, ""); if (c.length < 6) return toast("Bitte gültige Nummer eingeben"); stopScanner(); closeSheets(1); lookupBarcode(c); };
function scanMsg(t) { const m = $("#scanmsg"); if (m) m.textContent = t; }
async function startScanner(o) {
  const video = $("video", o.sh); SCAN = { active: true, stream: null, reader: null }; const me = SCAN;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { scanMsg("Kamera nicht verfügbar – tippe die Nummer unten ein."); return; }
  try {
    if ("BarcodeDetector" in window) {
      let formats = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code", "data_matrix"];
      try { const sup = await BarcodeDetector.getSupportedFormats(); formats = formats.filter(f => sup.includes(f)); } catch (e) {}
      const det = new BarcodeDetector({ formats });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (!me.active) { stream.getTracks().forEach(t => t.stop()); return; }
      me.stream = stream; video.srcObject = stream; await video.play().catch(() => {});
      const loop = async () => { if (!me.active) return; try { if (video.readyState >= 2) { const codes = await det.detect(video); if (codes.length) { onCode(codes[0].rawValue); if (!me.active) return; } } } catch (e) {} setTimeout(loop, 160); };
      loop();
    } else {
      scanMsg("Scanner wird geladen …");
      await loadScript("https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js"); if (!me.active) return;
      const reader = new ZXing.BrowserMultiFormatReader(); me.reader = reader; scanMsg("Halte den Barcode in den Rahmen.");
      reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } }, video, res => { if (res && me.active) onCode(res.getText()); });
    }
  } catch (e) { scanMsg(e && e.name === "NotAllowedError" ? "Kamera-Zugriff wurde abgelehnt. Erlaube ihn in den Browser-Einstellungen oder tippe die Nummer ein." : "Kamera konnte nicht gestartet werden – tippe die Nummer unten ein."); }
}
function loadScript(src) { return new Promise((res, rej) => { if (window.ZXing) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
function stopScanner() { if (!SCAN) return; SCAN.active = false; try { SCAN.stream && SCAN.stream.getTracks().forEach(t => t.stop()); } catch (e) {} try { SCAN.reader && SCAN.reader.reset(); } catch (e) {} SCAN = null; }
function extractGtin(raw) {
  const s = String(raw || "").trim(), clean = g => { while (g.length > 13 && g[0] === "0") g = g.slice(1); return g; };
  if (/^\d{8,14}$/.test(s)) return clean(s);
  let m = s.match(/\/01\/(\d{8,14})(?=[\/?#]|$)/); if (m) return clean(m[1]);
  m = s.replace(/^\][A-Za-z]\d/, "").replace(/\x1d/g, "").match(/^\(?01\)?(\d{14})/); if (m) return clean(m[1]);
  m = s.match(/[?&](?:gtin|ean|barcode|code)=(\d{8,14})/i); if (m) return clean(m[1]);
  return null;
}
function onCode(raw) {
  if (!SCAN || !SCAN.active) return;
  const code = extractGtin(raw);
  if (!code) { if (SCAN.lastBad !== raw) { SCAN.lastBad = raw; vibrate(20); scanMsg("Dieser Code enthält keine Produktnummer."); } return; }
  vibrate(80); stopScanner(); if (topSheet() && topSheet().id === "scan") closeSheets(1); lookupBarcode(code);
}
async function lookupBarcode(code) {
  const ctx = { ...ADD };
  const own = S.foods.find(f => f.barcode === code) || S.recent.find(f => f.barcode === code) || S.favs.find(f => f.barcode === code);
  if (own) return openFood(own, ctx);
  toast("Suche Produkt …", 4000);
  try {
    const f = await offBarcode(code); document.querySelectorAll(".toast").forEach(t => t.remove());
    if (f) return openFood(f, ctx);
    openSheet({ id: "notfound", render: () => `${head("Produkt nicht gefunden")}<div class="empty"><div style="font-size:3rem">🔍</div>Der Barcode <b>${esc(code)}</b> ist noch nicht in der Datenbank.<br>Leg das Produkt einfach selbst an – die Nährwerte stehen auf der Packung.</div>
      <button class="btn" data-act="own-food-new" data-barcode="${esc(code)}">Lebensmittel erstellen</button>` });
  } catch (e) { document.querySelectorAll(".toast").forEach(t => t.remove()); toast("Keine Verbindung zur Produktdatenbank"); }
}

/* ---------- Detailseite ---------- */
const FD = { food: null, ctx: null, amount: 100, unitIdx: 0 };
ACT["open-food"] = d => { const f = foodCache.get(d.key); if (f) openFood(f, ADD); };
ACT["quick-add"] = d => {
  const f = foodCache.get(d.key); if (!f) return;
  if (f.src === "meal") return addSavedMeal(f.mealId);
  const da = defaultAmount(f);
  if (!addEntry(f, unitsOf(f)[da.idx], da.qty, ADD)) return;
  vibrate(); toast(`${f.name} hinzugefügt`);
};
function openFood(food, ctx) {
  if (food.src === "meal") return ACT["sm-open"]({ id: food.mealId });
  reg(food); FD.food = food; FD.ctx = { ...ctx };
  const units = unitsOf(food);
  if (ctx.mode === "edit") {
    const e = ctx.entry; let idx = units.findIndex(u => u.label === e.unit.label && Math.abs(u.g - e.unit.g) < 0.01);
    if (idx < 0) { food.servings = [...(food.servings || []), e.unit]; idx = units.length; }
    FD.unitIdx = idx; FD.amount = e.qty;
  } else if (ctx.preset) { FD.unitIdx = ctx.preset.idx; FD.amount = ctx.preset.qty; }
  else { const da = defaultAmount(food); FD.unitIdx = da.idx; FD.amount = da.qty; }
  openSheet({ id: "food", full: true, render: renderFood });
}
function fdUnit() { return unitsOf(FD.food)[FD.unitIdx] || { g: 1, label: "g" }; }
function fdGrams() { return FD.amount * fdUnit().g; }
function renderFoodLive() {
  const n = nutOf(FD.food.per100, fdGrams()), ek = n.c * 4 + n.p * 4 + n.f * 9 || 1;
  return `<div class="row" style="gap:16px;margin-top:14px">${donut([{ v: n.c * 4, color: "var(--carb)" }, { v: n.p * 4, color: "var(--prot)" }, { v: n.f * 9, color: "var(--fat)" }], 96, 12, `<b>${fen(n.kcal)}</b><span>${EU()}</span>`)}
    <div class="grow">${[["Kohlenhydrate", n.c, n.c * 4, "var(--carb)"], ["Eiweiß", n.p, n.p * 4, "var(--prot)"], ["Fett", n.f, n.f * 9, "var(--fat)"]].map(m => `<div class="row between" style="margin:4px 0"><span><span class="dot" style="background:${m[3]}"></span>${m[0]}</span><span><b>${fmt1(m[1])} g</b> <small class="muted">${fmt(m[2] / ek * 100)} %</small></span></div>`).join("")}</div></div>`;
}
function nutTable(p) {
  const row = (l, v, unit = "g", sub) => `<tr class="${sub ? "sub" : ""}"><td>${l}</td><td>${v == null ? "–" : (unit === "E" ? fe(v) : fmt1(v) + " " + unit)}</td></tr>`;
  return `<table class="nut">${row("Energie", p.kcal, "E")}${row("Kohlenhydrate", p.c)}${row("davon Zucker", p.sugar, "g", 1)}${row("Ballaststoffe", p.fiber)}${row("Eiweiß", p.p)}${row("Fett", p.f)}${row("davon gesättigt", p.satfat, "g", 1)}${row("Salz", p.salt)}</table>`;
}
function renderFood() {
  const f = FD.food, c = FD.ctx, fav = isFav(f.key), units = unitsOf(f), rt = rateFood(f.per100);
  const pic = f.img ? `<img src="${esc(f.img)}" alt="">` : `<div class="ph">${f.emoji || catEmoji(f)}</div>`;
  let buttons;
  if (c.mode === "edit") buttons = `<label>Mahlzeit</label><select data-chg="fd-meal">${MEALS.map(m => `<option value="${m.id}" ${m.id === c.meal ? "selected" : ""}>${m.name}</option>`).join("")}</select>
    <div class="btns"><button class="btn danger" data-act="fd-delete">Löschen</button><button class="btn" data-act="fd-save">Speichern</button></div>`;
  else if (c.mode === "recipe" || c.mode === "meal") buttons = `<div class="btns"><button class="btn" data-act="fd-add">Hinzufügen</button></div>`;
  else buttons = `<label>Mahlzeit</label><select data-chg="fd-meal">${MEALS.map(m => `<option value="${m.id}" ${m.id === c.meal ? "selected" : ""}>${m.name}</option>`).join("")}</select>
    <div class="btns"><button class="btn" data-act="fd-add">Hinzufügen</button></div>`;
  const extra = [];
  if (f.src === "own") extra.push(`<button class="btn sec small" data-act="own-food-edit" data-key="${esc(f.key)}">Bearbeiten</button>`);
  if (f.src === "recipe" && f.recipeId) extra.push(`<button class="btn sec small" data-act="recipe-open" data-id="${esc(f.recipeId)}">Zum Rezept</button>`);
  if (f.src === "off") extra.push(`<button class="btn sec small" data-act="off-to-own" data-key="${esc(f.key)}">Werte bearbeiten</button>`);
  return `<div class="sheet-head"><button class="iconbtn" data-act="close" aria-label="Schließen">✕</button><h3></h3><button class="iconbtn fav ${fav ? "on" : ""}" data-act="fav" aria-label="Favorit">${fav ? "♥" : "♡"}</button></div>
    <div class="food-hero">${pic}<div class="grow"><h1>${esc(f.name)}</h1><small class="muted">${esc([f.brand, f.src === "basic" ? "Durchschnittswerte" : ""].filter(Boolean).join(" · "))}</small></div></div>
    <div class="card">
      <div class="amount2"><input id="fdamt" class="bigsel" type="number" inputmode="decimal" step="any" value="${FD.amount}" data-in="fd-amount" aria-label="Menge">
        <select class="bigsel" data-chg="fd-unit" aria-label="Einheit">${units.map((u, i) => `<option value="${i}" ${i === FD.unitIdx ? "selected" : ""}>${i === 0 ? baseLabel(f) : `${esc(u.label)} (${fmt1(u.g)} ${baseUnit(f)})`}</option>`).join("")}</select></div>
      <div id="fdlive">${renderFoodLive()}</div>
      ${buttons}
    </div>
    <div class="card rating ${rt.level}"><div class="row"><span class="rt-badge">${{ good: "👍", ok: "👌", bad: "⚠️" }[rt.level]}</span><div class="grow"><b>Lebensmittelbewertung: ${rt.label}</b>
      <small class="muted" style="display:block">${[...rt.pros.map(x => "✓ " + x), ...rt.cons.map(x => "✗ " + x)].join(" · ") || "Durchschnittliche Nährwerte"}</small></div></div></div>
    <div class="card"><h3>Nährwerte pro 100 ${baseUnit(f)}</h3>${nutTable(f.per100)}</div>
    ${extra.length ? `<div class="row" style="flex-wrap:wrap;gap:8px">${extra.join("")}</div>` : ""}`;
}
INP["fd-amount"] = t => { FD.amount = Math.max(0, num(t.value)); const l = $("#fdlive"); if (l) l.innerHTML = renderFoodLive(); };
CHG["fd-unit"] = t => {
  const units = unitsOf(FD.food), old = units[FD.unitIdx]; FD.unitIdx = +t.value; const nu = units[FD.unitIdx];
  if (old.g === 1 && nu.g !== 1) FD.amount = 1; else if (old.g !== 1 && nu.g === 1) FD.amount = r0(FD.amount * old.g);
  $("#fdamt").value = FD.amount; $("#fdlive").innerHTML = renderFoodLive();
};
CHG["fd-meal"] = t => { FD.ctx.meal = t.value; };
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "fdamt") { e.preventDefault(); e.target.blur(); (FD.ctx.mode === "edit" ? ACT["fd-save"] : ACT["fd-add"])(); } });
ACT.fav = () => {
  const f = FD.food;
  if (isFav(f.key)) S.favs = S.favs.filter(x => x.key !== f.key); else S.favs.unshift(slim(f));
  save(); refreshSheet(sheetById("food")); refreshAddResults(); toast(isFav(f.key) ? "Zu Favoriten hinzugefügt" : "Aus Favoriten entfernt");
};
function addEntry(food, unit, qty, ctx) {
  if (!(qty > 0)) { toast("Bitte eine Menge eingeben"); return false; }
  rememberAmt(food, unit, qty);
  const e = mkEntry(food, unit, qty);
  if (ctx.mode === "recipe") { RD.items.push(e); const ed = sheetById("recipe-edit"); if (ed) refreshSheet(ed); }
  else if (ctx.mode === "meal") { MD.items.push(e); const ed = sheetById("meal-edit"); if (ed) refreshSheet(ed); }
  else { day(ctx.date, true).meals[ctx.meal].push(e); pushRecent(food); refreshAll(); }
  save(); return true;
}
ACT["fd-add"] = () => {
  if (!addEntry(FD.food, fdUnit(), FD.amount, FD.ctx)) return;
  vibrate(); toast(FD.ctx.mode === "diary" ? `Zu ${MEAL[FD.ctx.meal].name} hinzugefügt` : "Hinzugefügt");
  sheetById("add") ? closeUpTo("add") : closeSheets(1);
};
ACT["fd-save"] = () => {
  const c = FD.ctx, e = c.entry, unit = fdUnit(); if (!(FD.amount > 0)) return toast("Bitte eine Menge eingeben");
  const d = day(c.date, true); Object.keys(d.meals).forEach(m => d.meals[m] = d.meals[m].filter(x => x.id !== e.id));
  Object.assign(e, { unit: { label: unit.label, g: unit.g }, qty: FD.amount, g: FD.amount * unit.g, servings: FD.food.servings || [] });
  d.meals[c.meal].push(e); rememberAmt(FD.food, unit, FD.amount); save(); closeSheets(1); refreshAll(); toast("Gespeichert");
};
ACT["fd-delete"] = () => {
  const c = FD.ctx, d = day(c.date, true); Object.keys(d.meals).forEach(m => d.meals[m] = d.meals[m].filter(x => x.id !== c.entry.id));
  save(); closeSheets(1); refreshAll(); toast("Eintrag gelöscht");
};

/* ---------- Kalorien schnell eintragen ---------- */
ACT["quick-kcal"] = () => openSheet({ id: "quickkcal", render: () => `${head("Kalorien schnell eintragen")}
  <form data-form="quick"><label>Bezeichnung (optional)</label><input name="name" placeholder="z. B. Restaurant">
  <label>Energie (${EU()})</label><input name="kcal" type="number" inputmode="decimal" required>
  <div class="grid2" style="grid-template-columns:1fr 1fr 1fr"><div><label>Kohlenh. (g)</label><input name="c" type="number" inputmode="decimal"></div><div><label>Eiweiß (g)</label><input name="p" type="number" inputmode="decimal"></div><div><label>Fett (g)</label><input name="f" type="number" inputmode="decimal"></div></div>
  <div class="btns"><button class="btn" type="submit">Zu ${MEAL[ADD.meal].name} hinzufügen</button></div></form>` });
FORMS.quick = f => {
  const v = n => num(f.elements[n].value); let kcal = v("kcal"); if (!(kcal > 0)) return toast("Bitte Energie eingeben");
  if (S.settings.energy === "kj") kcal /= 4.184;
  const food = { key: "q:" + uid(), name: f.elements.name.value.trim() || "Schnelleintrag", per100: { kcal, p: v("p"), c: v("c"), f: v("f"), sugar: null, fiber: null, salt: null, satfat: null }, servings: [{ label: "Portion", g: 100 }], unit: "g", src: "quick", emoji: "⚡" };
  day(ADD.date, true).meals[ADD.meal].push(mkEntry(food, { label: "Portion", g: 100 }, 1)); save(); refreshAll(); closeUpTo("add"); toast("Eingetragen");
};

/* ---------- Eigene Lebensmittel ---------- */
let OWN_EDIT = null, OWN_AFTER = null;
ACT["own-food-new"] = d => {
  if (topSheet() && topSheet().id === "notfound") closeSheets(1);
  OWN_AFTER = sheetById("add") ? { ...ADD } : null;
  openOwnFood({ key: null, name: d.barcode ? "" : SR.q || "", brand: "", barcode: d.barcode || "", unit: "g", per100: {}, servings: [] });
};
ACT["own-food-edit"] = d => { const f = S.foods.find(x => x.key === d.key); if (f) { OWN_AFTER = null; openOwnFood(f); } };
ACT["off-to-own"] = d => { const f = foodCache.get(d.key); if (!f) return; OWN_AFTER = null; openOwnFood({ key: null, name: f.name, brand: f.brand, barcode: f.barcode || "", unit: f.unit, per100: { ...f.per100 }, servings: [...(f.servings || [])], img: f.img }); };
function openOwnFood(f) {
  OWN_EDIT = f; const v = k => f.per100[k] == null ? "" : r1(f.per100[k]), s = (f.servings || []).find(x => x.label !== "Packung") || {};
  openSheet({ id: "ownfood", full: true, render: () => `${head(f.key ? "Lebensmittel bearbeiten" : "Lebensmittel erstellen")}
    <form data-form="ownfood">
      <div class="card"><label style="margin-top:0">Name *</label><input name="name" value="${esc(f.name)}" required>
      <label>Marke</label><input name="brand" value="${esc(f.brand)}"><label>Barcode</label><input name="barcode" inputmode="numeric" value="${esc(f.barcode || "")}">
      <label>Kategorie</label><select name="cat"><option value="">–</option>${[...new Set(BASIC_FOODS.map(x => x.cat))].map(c => `<option ${f.cat === c ? "selected" : ""}>${c}</option>`).join("")}</select>
      <label>Nährwerte pro</label><select name="unit"><option value="g" ${f.unit !== "ml" ? "selected" : ""}>100 g</option><option value="ml" ${f.unit === "ml" ? "selected" : ""}>100 ml</option></select></div>
      <div class="card"><h3>Nährwerte pro 100 g / ml</h3><div class="grid2">
        <div><label>Energie (kcal) *</label><input name="kcal" type="number" step="any" inputmode="decimal" value="${v("kcal")}" required></div>
        <div><label>Kohlenhydrate (g)</label><input name="c" type="number" step="any" inputmode="decimal" value="${v("c")}"></div>
        <div><label>davon Zucker (g)</label><input name="sugar" type="number" step="any" inputmode="decimal" value="${v("sugar")}"></div>
        <div><label>Ballaststoffe (g)</label><input name="fiber" type="number" step="any" inputmode="decimal" value="${v("fiber")}"></div>
        <div><label>Eiweiß (g)</label><input name="p" type="number" step="any" inputmode="decimal" value="${v("p")}"></div>
        <div><label>Fett (g)</label><input name="f" type="number" step="any" inputmode="decimal" value="${v("f")}"></div>
        <div><label>davon gesättigt (g)</label><input name="satfat" type="number" step="any" inputmode="decimal" value="${v("satfat")}"></div>
        <div><label>Salz (g)</label><input name="salt" type="number" step="any" inputmode="decimal" value="${v("salt")}"></div></div></div>
      <div class="card"><h3>Portionsgröße (optional)</h3><div class="grid2"><div><label>Bezeichnung</label><input name="slabel" placeholder="z. B. Stück, Riegel" value="${esc(s.label || "")}"></div>
        <div><label>Gramm / ml</label><input name="sg" type="number" step="any" inputmode="decimal" value="${s.g || ""}"></div></div></div>
      <button class="btn" type="submit">Speichern</button>
      ${f.key ? `<div class="btns"><button type="button" class="btn danger" data-act="own-food-del">Löschen</button></div>` : ""}</form>` });
}
FORMS.ownfood = form => {
  const el = form.elements, v = n => el[n].value.trim() === "" ? null : num(el[n].value);
  const name = el.name.value.trim(); if (!name) return toast("Bitte einen Namen eingeben"); if (v("kcal") == null) return toast("Bitte Energie eingeben");
  const servings = (OWN_EDIT.servings || []).filter(x => x.label === "Packung");
  if (el.slabel.value.trim() && v("sg") > 0) servings.unshift({ label: el.slabel.value.trim(), g: v("sg") });
  const food = { key: OWN_EDIT.key || "own:" + uid(), name, brand: el.brand.value.trim(), barcode: el.barcode.value.replace(/\D/g, ""), unit: el.unit.value, cat: el.cat.value, img: OWN_EDIT.img || "", src: "own", servings,
    per100: { kcal: v("kcal"), p: v("p") || 0, c: v("c") || 0, f: v("f") || 0, sugar: v("sugar"), fiber: v("fiber"), salt: v("salt"), satfat: v("satfat") } };
  const i = S.foods.findIndex(x => x.key === food.key); if (i >= 0) S.foods[i] = food; else S.foods.unshift(food);
  save(); closeSheets(1); if (topSheet() && topSheet().id === "food") closeSheets(1);
  sheets.forEach(s => s.live && refreshSheet(s)); refreshAddResults(); toast("Lebensmittel gespeichert");
  if (OWN_AFTER) { const ctx = OWN_AFTER; OWN_AFTER = null; openFood(food, ctx); }
};
ACT["own-food-del"] = () => {
  if (!confirm("Dieses Lebensmittel löschen? Einträge im Tagebuch bleiben erhalten.")) return;
  S.foods = S.foods.filter(x => x.key !== OWN_EDIT.key); save(); closeSheets(1); if (topSheet() && topSheet().id === "food") closeSheets(1);
  sheets.forEach(s => s.live && refreshSheet(s)); refreshAddResults();
};

/* ---------- Mahlzeiten (gespeicherte Kombinationen) ---------- */
let MD = null;
function mealFood(sm) { const t = sumN(sm.items.map(entryN)), g = sm.items.reduce((s, e) => s + e.g, 0) || 1; const per100 = {}; NKEYS.forEach(k => per100[k] = t[k] * 100 / g);
  return { key: "m:" + sm.id, name: sm.name, brand: `${sm.items.length} Lebensmittel`, per100, servings: [{ label: "Mahlzeit", g }], unit: "g", src: "meal", emoji: "🍽️", mealId: sm.id }; }
function addSavedMeal(id) {
  const sm = S.savedMeals.find(x => x.id === id); if (!sm) return;
  const copies = sm.items.map(e => ({ ...e, id: uid(), t: Date.now() }));
  if (ADD.mode === "recipe") { RD.items.push(...copies); const ed = sheetById("recipe-edit"); if (ed) refreshSheet(ed); }
  else { day(ADD.date, true).meals[ADD.meal].push(...copies); save(); refreshAll(); }
  vibrate(); toast(`${sm.name} hinzugefügt`);
  if (sheetById("add")) closeUpTo("add");
}
ACT["sm-open"] = d => {
  const sm = S.savedMeals.find(x => x.id === d.id); if (!sm) return;
  openSheet({ id: "sm", render: () => { const t = sumN(sm.items.map(entryN)); return `${head(esc(sm.name))}
    <div class="card"><div class="stat-grid"><div><b>${fen(t.kcal)}</b><small>${EU()}</small></div><div><b>${fmt(t.c)} g</b><small>Kohlenh.</small></div><div><b>${fmt(t.p)} g</b><small>Eiweiß</small></div></div>
    <div class="entries">${sm.items.map(e => `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))}</small></div><span class="kc">${fen(entryN(e).kcal)}</span></div>`).join("")}</div></div>
    ${sheetById("add") ? `<button class="btn" data-act="sm-add" data-id="${sm.id}">Mahlzeit hinzufügen</button>` : ""}
    <div class="btns"><button class="btn sec" data-act="sm-edit" data-id="${sm.id}">Bearbeiten</button><button class="btn danger" data-act="sm-del" data-id="${sm.id}">Löschen</button></div>`; } });
};
ACT["sm-add"] = d => addSavedMeal(d.id);
ACT["sm-del"] = d => { if (!confirm("Mahlzeit löschen?")) return; S.savedMeals = S.savedMeals.filter(x => x.id !== d.id); save(); closeSheets(1); refreshAddResults(); sheets.forEach(s => s.live && refreshSheet(s)); };
ACT["sm-edit"] = d => { const sm = S.savedMeals.find(x => x.id === d.id); if (!sm) return; closeSheets(1); openMealEditor({ id: sm.id, name: sm.name, items: sm.items.map(e => ({ ...e })) }); };
ACT["meal-create"] = () => { if (sheetById("add")) closeUpTo("add"); openMealEditor({ id: null, name: "", items: [] }); };
function openMealEditor(draft) {
  MD = draft;
  openSheet({ id: "meal-edit", full: true, render: () => { const t = sumN(MD.items.map(entryN)); return `${head(MD.id ? "Mahlzeit bearbeiten" : "Mahlzeit erstellen")}
    <div class="card"><label style="margin-top:0">Name</label><input value="${esc(MD.name)}" data-in="md-name" placeholder="z. B. Mein Frühstück"></div>
    <div class="card"><div class="row between"><h3 style="margin:0">Lebensmittel</h3><button class="btn small" data-act="md-add">+ Hinzufügen</button></div>
      ${MD.items.length ? `<div class="entries">${MD.items.map(e => `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))} · ${fe(entryN(e).kcal)}</small></div><button class="morebtn" data-act="md-del" data-id="${e.id}" aria-label="Entfernen">✕</button></div>`).join("")}</div>
      <div class="stat-grid" style="margin-top:12px"><div><b>${fen(t.kcal)}</b><small>${EU()}</small></div><div><b>${fmt(t.c)} g</b><small>Kohlenh.</small></div><div><b>${fmt(t.p)} g</b><small>Eiweiß</small></div></div>` : `<div class="empty small">Noch nichts hinzugefügt.</div>`}</div>
    <button class="btn" data-act="md-save">Mahlzeit speichern</button>`; } });
}
INP["md-name"] = t => { MD.name = t.value; };
ACT["md-add"] = () => { const keep = { ...ADD }; ADD.tab = "recent"; openAdd({ mode: "meal", meal: keep.meal, date: keep.date }); sheetById("add").onClose = () => Object.assign(ADD, keep); };
ACT["md-del"] = d => { MD.items = MD.items.filter(e => e.id !== d.id); refreshSheet(sheetById("meal-edit")); };
ACT["md-save"] = () => {
  if (!MD.name.trim()) return toast("Bitte einen Namen eingeben"); if (!MD.items.length) return toast("Bitte mindestens ein Lebensmittel hinzufügen");
  const sm = { id: MD.id || uid(), name: MD.name.trim(), ico: "🍽️", items: MD.items };
  const i = S.savedMeals.findIndex(x => x.id === sm.id); if (i >= 0) S.savedMeals[i] = sm; else S.savedMeals.unshift(sm);
  save(); closeSheets(1); refreshAddResults(); sheets.forEach(s => s.live && refreshSheet(s)); toast("Mahlzeit gespeichert");
};
