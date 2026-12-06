"use strict";
/* ============ Gespeicherte Mahlzeiten ============ */
function smKcal(sm) { return sumN(sm.items.map(entryN)).kcal; }
function savedMealsHtml() {
  if (!S.savedMeals.length) return `<div class="empty">Noch keine festen Mahlzeiten.<br>Im Tagebuch bei einer Mahlzeit auf ⋯ tippen → „Als feste Mahlzeit speichern“.</div>`;
  return S.savedMeals.map(sm => `<div class="food-row"><button class="open" data-act="sm-open" data-id="${sm.id}"><span class="ph">${sm.ico || "🍽️"}</span><span class="grow"><div class="nm">${esc(sm.name)}</div><small class="muted">${sm.items.length} Lebensmittel · ${fmt(smKcal(sm))} kcal</small></span></button>
    <button class="plus" data-act="sm-add" data-id="${sm.id}">+</button></div>`).join("");
}
ACT["meal-save"] = d => {
  const items = day(UI.date).meals[d.meal];
  const name = ($("#savemealname").value || "").trim() || `Mein ${MEAL[d.meal].name}`;
  S.savedMeals.unshift({ id: uid(), name, ico: MEAL[d.meal].ico, items: items.map(e => ({ ...e, id: uid() })) });
  save(); closeSheets(1); toast("Gespeichert – findest du beim Hinzufügen unter „Mahlzeiten“", 3000);
};
ACT["sm-add"] = d => {
  const sm = S.savedMeals.find(x => x.id === d.id); if (!sm) return;
  const copies = sm.items.map(e => ({ ...e, id: uid() }));
  if (ADD.mode === "recipe") {
    RD.items.push(...copies); const ed = sheetById("recipe-edit"); if (ed) refreshSheet(ed);
  } else {
    day(ADD.date, true).meals[ADD.meal].push(...copies); save(); rerenderView();
  }
  vibrate(); toast(`${sm.name} eingetragen (${fmt(smKcal(sm))} kcal)`);
  const add = sheetById("add"); if (add) closeSheets(sheets.length - sheets.indexOf(add));
};
ACT["sm-open"] = d => {
  const sm = S.savedMeals.find(x => x.id === d.id); if (!sm) return;
  const t = sumN(sm.items.map(entryN));
  openSheet({ id: "sm", render: () => `${head(esc(sm.name))}
    <div class="card"><div class="stat-grid"><div><b>${fmt(t.kcal)}</b><small class="muted">kcal</small></div><div><b>${fmt(t.p)} g</b><small class="muted">Eiweiß</small></div><div><b>${fmt(t.sugar)} g</b><small class="muted">Zucker</small></div></div>
    <div class="entries">${sm.items.map(e => `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))}</small></div><span class="kc">${fmt(entryN(e).kcal)} kcal</span></div>`).join("")}</div></div>
    <button class="btn" data-act="sm-add" data-id="${sm.id}">Alles eintragen</button>
    <div class="btns"><button class="btn danger" data-act="sm-del" data-id="${sm.id}">Mahlzeit löschen</button></div>` });
};
ACT["sm-del"] = d => {
  if (!confirm("Diese feste Mahlzeit löschen?")) return;
  S.savedMeals = S.savedMeals.filter(x => x.id !== d.id); save(); closeSheets(1); refreshAddResults();
};

/* ============ Spracheingabe ============ */
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
function listen(onText, onEnd) {
  if (!SpeechRec) { toast("Spracheingabe klappt nur in Chrome – du kannst aber auch tippen", 3000); return null; }
  const r = new SpeechRec(); r.lang = "de-DE"; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  let finalText = "";
  r.onresult = e => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) { const tr = e.results[i][0].transcript; if (e.results[i].isFinal) finalText += tr + " "; else interim += tr; }
    onText && onText((finalText + interim).trim());
  };
  r.onerror = e => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") toast("Mikrofon-Zugriff wurde abgelehnt – erlaube ihn in den Browser-Einstellungen", 3500);
    else if (e.error === "no-speech") toast("Ich hab nichts gehört – nochmal versuchen");
    else if (e.error === "network") toast("Spracheingabe braucht Internet");
    else if (e.error !== "aborted") toast("Spracheingabe fehlgeschlagen");
  };
  r.onend = () => onEnd && onEnd(finalText.trim());
  try { r.start(); } catch (e) { return null; }
  return r;
}
const NUMWORDS = { ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, "fünf": 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, "zwölf": 12, zwanzig: 20, "dreißig": 30, vierzig: 40, "fünfzig": 50, hundert: 100, anderthalb: 1.5, eineinhalb: 1.5, zweieinhalb: 2.5, dreieinhalb: 3.5 };
const UNITWORDS = [[/^(g|gr|gramm)$/, "g"], [/^(kg|kilo|kilogramm)$/, "kg"], [/^(ml|milliliter)$/, "ml"], [/^(l|liter)$/, "l"], [/^(stück|stk|stücke|stückchen)$/, "Stück"], [/^scheiben?$/, "Scheibe"], [/^portion(en)?$/, "Portion"], [/^(esslöffel|el)$/, "Esslöffel"], [/^(teelöffel|tl)$/, "Teelöffel"], [/^(glas|gläser|glässer)$/, "Glas"], [/^tassen?$/, "Tasse"], [/^becher$/, "Becher"], [/^dosen?$/, "Dose"], [/^flaschen?$/, "Flasche"], [/^(packung|packungen|pack|päckchen)$/, "Packung"], [/^handvoll$/, "Handvoll"], [/^riegel$/, "Riegel"], [/^kugeln?$/, "Kugel"], [/^reihen?$/, "Reihe"], [/^(messlöffel|scoop)$/, "Messlöffel"], [/^(teller)$/, "Portion"], [/^(schale|schüssel)$/, "Portion"]];
const UNIT_GUESS = { "Esslöffel": 10, "Teelöffel": 5, "Glas": 200, "Tasse": 150, "Becher": 150, "Scheibe": 30, "Handvoll": 30, "Kugel": 60, "Portion": 150, "Stück": 100, "Dose": 330, "Flasche": 500, "Packung": 250, "Riegel": 40, "Reihe": 25, "Messlöffel": 30 };
const FILLER = new Set(["von", "vom", "der", "die", "das", "des", "dem", "den", "etwas", "so", "ca", "circa", "ungefähr", "noch", "ich", "hab", "habe", "hatte", "gegessen", "getrunken", "gab", "es", "zum", "frühstück", "mittag", "abend", "abendessen", "mittagessen", "heute", "bisschen", "ein", "bisserl", "großes", "große", "großen", "kleines", "kleine", "kleinen", "normale", "normales"]);
const IRREG = { eier: "ei", "äpfel": "apfel", "nüsse": "nuss", "kartoffeln": "kartoffel", "nudeln": "nudel", "möhren": "karotte", "möhre": "karotte", "mohrrübe": "karotte", "hähnchen": "hähnchenbrust", nutella: "nougat", "nuss-nougat-creme": "nougat", schoki: "schokolade", hack: "hackfleisch", "hackfleisch": "rinderhackfleisch", "hühnchen": "hähnchenbrust", "pute": "putenbrust", "quark": "magerquark", "joghurt": "joghurt", "cola": "cola", "kaffee": "kaffee" };
function parseSpeech(text) {
  const t = String(text || "").toLowerCase().replace(/(\d),(\d)/g, "$1.$2").replace(/[.!?]+$/g, "");
  return t.split(/\s*(?:,|;|\+|\bund\b|\bplus\b|\bdazu\b|\bsowie\b|\bmit\b)\s*/).map(s => s.trim()).filter(Boolean).map(parsePart).filter(Boolean);
}
function parsePart(p) {
  const words = p.replace(/(\d)\s*(g|gr|kg|ml|l)\b/g, "$1 $2").split(/\s+/).filter(Boolean);
  let qty = null, unit = null; const rest = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^\d+(\.\d+)?$/.test(w)) { qty = +w; continue; }
    if (/^(halb|halbe|halber|halbes|halben)$/.test(w)) { qty = qty === 1 && /^ein/.test(words[i - 1] || "") ? 0.5 : qty ? qty + 0.5 : 0.5; continue; }
    if (qty == null && w in NUMWORDS && !(w === "ein" && rest.length)) { qty = NUMWORDS[w]; continue; }
    if (!unit) { const u = UNITWORDS.find(([re]) => re.test(w)); if (u) { unit = u[1]; continue; } }
    if (FILLER.has(w)) continue;
    rest.push(w);
  }
  const word = rest.join(" ").trim();
  return word ? { word, qty, unit } : null;
}
function singulars(w) {
  const s = new Set([w]);
  if (IRREG[w]) s.add(norm(IRREG[w]));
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
    if (f.src === "recipe" && nameWords.length > ws.length + 1) return; // Rezepte nur bei passendem Namen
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
    const g = UNIT_GUESS[unit] || 100;
    return { units: [...units, { label: unit, g }], idx: units.length, qty: qty || 1 };
  }
  const last = lastUnitFor(food);
  if (last && (qty == null || last.idx > 0)) return { units, idx: last.idx, qty: qty == null ? last.qty : qty };
  if (units.length > 1) return { units, idx: 1, qty: qty == null ? 1 : qty };
  return { units, idx: 0, qty: qty == null ? 100 : qty >= 20 ? qty : qty * 100 };
}
const VOICE = { items: [], listening: false, rec: null, meal: "breakfast", date: dkey(), swapIdx: -1 };
function setVoiceFood(it, food) {
  reg(food); it.food = food;
  const r = resolveAmount(food, it.pq, it.pu);
  it.units = r.units; it.idx = r.idx; it.qty = r.qty;
}
function addParsed(text) {
  const parts = parseSpeech(text);
  if (!parts.length) { toast("Das hab ich nicht verstanden – sag z. B. „200 Gramm Hähnchen“"); return; }
  parts.forEach(p => {
    const it = { word: p.word, pq: p.qty, pu: p.unit, food: null };
    const f = matchFood(p.word); if (f) setVoiceFood(it, f);
    VOICE.items.push(it);
  });
}
function voiceItemN(it) { return nutOf(it.food.per100, it.qty * it.units[it.idx].g); }
function voiceTotal() { return VOICE.items.filter(i => i.food).reduce((s, i) => s + voiceItemN(i).kcal, 0); }
function openVoice(ctx) {
  VOICE.items = []; VOICE.meal = ctx.meal || guessMeal(); VOICE.date = ctx.date || UI.date;
  openSheet({ id: "voice", full: true, onClose: () => { try { VOICE.rec && VOICE.rec.abort(); } catch (e) {} VOICE.listening = false; }, render: renderVoice });
  if (SpeechRec) startVoice();
}
function renderVoice() {
  const ok = VOICE.items.filter(i => i.food).length;
  return `${head("Sprechen oder tippen")}
    <div class="voicebox"><button class="micbig ${VOICE.listening ? "on" : ""}" data-act="v-mic">🎤</button>
      <div class="grow"><b>${VOICE.listening ? "Ich höre zu …" : VOICE.items.length ? "Noch was? Einfach nochmal tippen." : "Sag, was du gegessen hast"}</b><small class="muted" style="display:block">z. B. „200 Gramm Hähnchen, eine Banane und zwei Scheiben Toast“</small></div></div>
    <form data-form="v-text" class="searchbar"><input id="vtext" placeholder="oder eintippen: 2 Eier, 10 g Butter" autocomplete="off"><button class="btn small" type="submit">OK</button></form>
    <div style="margin-top:12px">${VOICE.items.map((it, i) => `<div class="card vitem"><div class="row">
        <div class="grow"><b>${it.food ? esc(it.food.name) : "❓ " + esc(it.word)}</b><small class="muted" style="display:block">${it.food ? `gehört: „${esc(it.word)}“${it.food.brand && it.food.src !== "recipe" ? " · " + esc(it.food.brand) : ""}` : "Nicht gefunden – tippe auf Suchen"}</small></div>
        <button class="btn sec small" data-act="v-swap" data-i="${i}">${it.food ? "Tauschen" : "Suchen"}</button><button class="morebtn" data-act="v-del" data-i="${i}">✕</button></div>
      ${it.food ? `<div class="amount" style="margin-top:10px"><input type="number" inputmode="decimal" step="any" value="${it.qty}" data-in="v-amt" data-i="${i}">
        <select data-chg="v-unit" data-i="${i}">${it.units.map((u, k) => `<option value="${k}" ${k === it.idx ? "selected" : ""}>${esc(u.label)}${u.g !== 1 ? ` (${fmt1(u.g)} ${baseUnit(it.food)})` : ""}</option>`).join("")}</select></div>
        <small class="muted" id="vk${i}" style="display:block;margin-top:6px">${vkText(it)}</small>` : ""}</div>`).join("")}</div>
    ${VOICE.items.length ? `<label>Mahlzeit</label><select data-chg="v-meal">${MEALS.map(m => `<option value="${m.id}" ${m.id === VOICE.meal ? "selected" : ""}>${m.ico} ${m.name}</option>`).join("")}</select>
      <div class="btns"><button class="btn" data-act="v-save" id="vsave" ${ok ? "" : "disabled"}>${ok} ${ok === 1 ? "Eintrag" : "Einträge"} speichern · ${fmt(voiceTotal())} kcal</button></div>` : ""}`;
}
function vkText(it) { const n = voiceItemN(it); return `${fmt(n.kcal)} kcal · KH ${fmt1(n.c)} g · E ${fmt1(n.p)} g · F ${fmt1(n.f)} g${it.food.per100.sugar != null ? ` · Zucker ${fmt1(n.sugar)} g` : ""}`; }
function startVoice() {
  const sh = sheetById("voice"); if (!sh) return;
  VOICE.listening = true; refreshSheet(sh);
  VOICE.rec = listen(txt => { const el = $("#vtext"); if (el) el.value = txt; }, final => {
    VOICE.listening = false; VOICE.rec = null;
    if (final) addParsed(final);
    const s = sheetById("voice"); if (s) refreshSheet(s);
  });
  if (!VOICE.rec) { VOICE.listening = false; refreshSheet(sh); }
}
ACT["fab-voice"] = () => openVoice({ meal: guessMeal(), date: UI.date });
ACT["voice-from-add"] = () => { const ctx = { meal: ADD.meal, date: ADD.date }; closeSheets(1); openVoice(ctx); };
ACT["v-mic"] = () => { if (VOICE.listening && VOICE.rec) { VOICE.rec.stop(); return; } startVoice(); };
FORMS["v-text"] = () => { const el = $("#vtext"); const t = el.value.trim(); if (!t) return; addParsed(t); refreshSheet(sheetById("voice")); };
INP["v-amt"] = t => {
  const it = VOICE.items[+t.dataset.i]; it.qty = Math.max(0, num(t.value));
  const k = $("#vk" + t.dataset.i); if (k) k.textContent = vkText(it);
  const s = $("#vsave"); if (s) { const ok = VOICE.items.filter(i => i.food).length; s.textContent = `${ok} ${ok === 1 ? "Eintrag" : "Einträge"} speichern · ${fmt(voiceTotal())} kcal`; }
};
CHG["v-unit"] = t => {
  const it = VOICE.items[+t.dataset.i], old = it.units[it.idx]; it.idx = +t.value; const nu = it.units[it.idx];
  if (old.g === 1 && nu.g !== 1) it.qty = 1; else if (old.g !== 1 && nu.g === 1) it.qty = r0(it.qty * old.g);
  refreshSheet(sheetById("voice"));
};
CHG["v-meal"] = t => { VOICE.meal = t.value; };
ACT["v-del"] = d => { VOICE.items.splice(+d.i, 1); refreshSheet(sheetById("voice")); };
ACT["v-swap"] = d => { VOICE.swapIdx = +d.i; ADD.tab = "recent"; openAdd({ mode: "swap", q: VOICE.items[+d.i].word, meal: VOICE.meal, date: VOICE.date }); };
function voiceSwap(food) {
  const it = VOICE.items[VOICE.swapIdx]; if (!it) return;
  it.pq = null; it.pu = null; setVoiceFood(it, food);
  const v = sheetById("voice"); if (!v) return;
  closeSheets(sheets.length - 1 - sheets.indexOf(v));
  refreshSheet(v);
}
ACT["fd-swap"] = () => voiceSwap(FD.food);
ACT["v-save"] = () => {
  const list = VOICE.items.filter(i => i.food && i.qty > 0); if (!list.length) return;
  const meals = day(VOICE.date, true).meals[VOICE.meal];
  list.forEach(it => { const u = it.units[it.idx]; rememberAmt(it.food, u, it.qty); meals.push(mkEntry(it.food, u, it.qty)); pushRecent(it.food); });
  save(); vibrate(); closeSheets(sheets.length); rerenderView();
  toast(`${list.length} ${list.length === 1 ? "Eintrag" : "Einträge"} bei ${MEAL[VOICE.meal].name} gespeichert`);
};

/* ============ Küche: Einkaufsliste, Wochenplan, Rezepte ============ */
UI.kitchen = "shop";
const SHOP_CATS = ["Obst", "Gemüse", "Getreide & Brot", "Milch & Ei", "Fleisch & Fisch", "Hülsenfrüchte & Nüsse", "Fette & Soßen", "Süßes & Snacks", "Getränke", "Gerichte & Fast Food", "Sonstiges"];
const SHOP_KEYWORDS = [
  ["Milch & Ei", /milch|joghurt|quark|skyr|käse|kaese|butter|sahne|\bei\b|eier|mozzarella|feta|gouda/],
  ["Getreide & Brot", /brot|brötchen|toast|nudel|spaghetti|reis|mehl|hafer|müsli|cornflakes|wrap|baguette/],
  ["Fleisch & Fisch", /hack|hähnchen|huhn|pute|schnitzel|steak|wurst|salami|schinken|lachs|thunfisch|fisch|garnele|speck|fleisch/],
  ["Obst", /apfel|äpfel|banane|birne|orange|beere|traube|kiwi|mango|zitrone|melone|ananas/],
  ["Gemüse", /tomate|gurke|paprika|karotte|möhre|salat|brokkoli|zucchini|spinat|kartoffel|pilz|champignon|mais|erbse|kohl|zwiebel|knoblauch/],
  ["Getränke", /wasser|saft|cola|bier|wein|kaffee|tee|limo|schorle|drink|energy/],
  ["Süßes & Snacks", /schoko|chips|keks|gummi|eis\b|riegel|kuchen|zucker|honig|nutella|marmelade|konfitüre/],
  ["Fette & Soßen", /öl\b|oel|ketchup|mayo|senf|soße|sosse|essig|gewürz|paprikapulver|pfeffer|salz/],
];
function shopCat(name) {
  const n = name.toLowerCase();
  const f = matchFood(n);
  if (f && f.cat) return f.cat;
  const k = SHOP_KEYWORDS.find(([, re]) => re.test(n));
  return k ? k[0] : "Sonstiges";
}
function parseShop(part) {
  const m = part.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|gr|gramm|kg|ml|l|liter|stück|stk|x|packung(?:en)?|dosen?|flaschen?|becher)?\.?\s+(.+)$/i);
  if (!m) return { name: cap(part.trim()), num: null, unit: "" };
  let unit = (m[2] || "").toLowerCase(); unit = { gr: "g", gramm: "g", liter: "l", stk: "Stück", "stück": "Stück", x: "" }[unit] ?? unit;
  return { name: cap(m[3].trim()), num: num(m[1]), unit };
}
function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
function shopAmount(it) { return it.num ? `${fmt1(it.num)}${it.unit ? " " + it.unit : ""}` : ""; }
function addShop(name, numv, unit, silent) {
  name = cap(String(name).trim()); if (!name) return;
  const key = norm(name);
  const ex = S.shop.find(x => !x.done && norm(x.name) === key);
  if (ex) {
    if (numv && ex.num && ex.unit === unit) ex.num += numv;
    else if (numv && !ex.num) { ex.num = numv; ex.unit = unit; }
  } else S.shop.push({ id: uid(), name, num: numv || null, unit: unit || "", done: false, cat: shopCat(name) });
  const h = S.shopHist[key] || { name, n: 0 }; h.n++; h.name = name; S.shopHist[key] = h;
  if (!silent) save();
}
function addShopText(text) {
  const parts = String(text).split(/\s*(?:,|;|\bund\b|\n)\s*/).filter(s => s.trim());
  parts.forEach(p => { const x = parseShop(p); addShop(x.name, x.num, x.unit, true); });
  save(); return parts.length;
}
function addRecipeToShop(r, factor = 1) {
  r.items.forEach(e => {
    const bu = e.bu || "g";
    let n = e.g * factor, unit = bu;
    if (n >= 1000) { n = n / 1000; unit = bu === "ml" ? "l" : "kg"; }
    addShop(e.name, r1(n), unit, true);
  });
  save();
}
function shopView() {
  const open = S.shop.filter(x => !x.done), done = S.shop.filter(x => x.done);
  const onList = new Set(open.map(x => norm(x.name)));
  const freq = Object.values(S.shopHist).filter(h => !onList.has(norm(h.name))).sort((a, b) => b.n - a.n).slice(0, 14);
  const row = it => `<div class="shop-row"><button class="shop-item ${it.done ? "done" : ""}" data-act="shop-toggle" data-id="${it.id}"><span class="check">✓</span><span class="grow"><span class="nm">${esc(it.name)}</span>${shopAmount(it) ? ` <small class="muted">${esc(shopAmount(it))}</small>` : ""}</span></button><button class="morebtn" data-act="shop-del" data-id="${it.id}">✕</button></div>`;
  const groups = SHOP_CATS.map(c => [c, open.filter(x => (x.cat || "Sonstiges") === c)]).filter(([, l]) => l.length);
  return `<form data-form="shop-add" class="searchbar"><input id="shopin" placeholder="Was brauchst du? z. B. Milch, 6 Eier" autocomplete="off">
      <button type="button" class="scanbtn" style="background:var(--card);color:var(--text)" data-act="shop-mic">🎤</button><button class="scanbtn" type="submit">+</button></form>
    ${freq.length ? `<div class="section-lbl">Oft gekauft – antippen zum Hinzufügen</div><div class="chips" style="flex-wrap:wrap">${freq.map(h => `<button class="chip" data-act="shop-freq" data-name="${esc(h.name)}">+ ${esc(h.name)}</button>`).join("")}</div>` : ""}
    ${open.length ? groups.map(([c, l]) => `<div class="section-lbl">${c}</div><div class="card" style="padding:4px 14px">${l.map(row).join("")}</div>`).join("")
      : `<div class="card empty">Die Einkaufsliste ist leer.<br>Tipp oben etwas ein, sprich es ein 🎤 oder hol dir die Zutaten aus einem Rezept oder dem Wochenplan.</div>`}
    ${done.length ? `<div class="row between"><div class="section-lbl">Im Wagen (${done.length})</div><button class="btn small sec" data-act="shop-clear-done">Erledigte löschen</button></div><div class="card" style="padding:4px 14px">${done.map(row).join("")}</div>` : ""}
    ${S.shop.length ? `<div class="btns"><button class="btn sec" data-act="shop-share">📤 Liste teilen</button><button class="btn danger" data-act="shop-clear">Alles löschen</button></div>` : ""}`;
}
FORMS["shop-add"] = () => { const el = $("#shopin"); const t = el.value.trim(); if (!t) return; addShopText(t); rerenderView(); const n = $("#shopin"); if (n) n.focus(); };
ACT["shop-freq"] = d => { addShop(d.name, null, ""); vibrate(); rerenderView(); };
ACT["shop-toggle"] = d => { const it = S.shop.find(x => x.id === d.id); if (!it) return; it.done = !it.done; save(); vibrate(15); rerenderView(); };
ACT["shop-del"] = d => { S.shop = S.shop.filter(x => x.id !== d.id); save(); rerenderView(); };
ACT["shop-clear-done"] = () => { S.shop = S.shop.filter(x => !x.done); save(); rerenderView(); };
ACT["shop-clear"] = () => { if (!confirm("Ganze Einkaufsliste löschen?")) return; S.shop = []; save(); rerenderView(); };
ACT["shop-mic"] = () => {
  const btn = document.querySelector('[data-act="shop-mic"]');
  if (btn) { btn.textContent = "…"; btn.style.background = "var(--warn)"; btn.style.color = "#fff"; }
  const r = listen(t => { const el = $("#shopin"); if (el) el.value = t; }, final => {
    if (final) { const n = addShopText(final); toast(`${n} ${n === 1 ? "Sache" : "Sachen"} hinzugefügt`); }
    rerenderView();
  });
  if (!r) rerenderView();
};
ACT["shop-share"] = async () => {
  const open = S.shop.filter(x => !x.done);
  const text = "🛒 Einkaufsliste\n" + SHOP_CATS.map(c => open.filter(x => (x.cat || "Sonstiges") === c)).filter(l => l.length).map(l => l.map(x => `• ${x.name}${shopAmount(x) ? " (" + shopAmount(x) + ")" : ""}`).join("\n")).join("\n");
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(text); toast("Liste kopiert – du kannst sie jetzt z. B. in WhatsApp einfügen", 3000); } catch (e) { toast("Teilen nicht möglich"); }
};
ACT["recipe-to-shop"] = d => {
  const r = allRecipes().find(x => x.id === d.id); if (!r) return;
  addRecipeToShop(r); vibrate(); toast(`${r.items.length} Zutaten auf die Einkaufsliste gesetzt`);
};

/* Wochenplan */
function planDays() { return Array.from({ length: 7 }, (_, i) => addDays(dkey(), i)); }
function planView() {
  const days = planDays();
  const any = days.some(k => (S.plan[k] || []).length);
  return `<p class="muted" style="margin:4px 4px 10px;font-size:.9rem">Plan deine Rezepte für die nächsten 7 Tage – die Zutaten landen mit einem Tipp auf der Einkaufsliste.</p>
    ${days.map(k => {
      const list = (S.plan[k] || []).map((p, i) => ({ ...p, i, r: allRecipes().find(x => x.id === p.rid) })).filter(p => p.r);
      const kcal = list.reduce((s, p) => s + recipePortionN(p.r).kcal * p.por, 0);
      return `<div class="card plan-day"><div class="row between"><div><b>${dateLabel(k)}</b>${k === dkey() || k === addDays(dkey(), 1) ? ` <small class="muted">${parseKey(k).toLocaleDateString("de-DE", { day: "numeric", month: "short" })}</small>` : ""}${kcal ? `<small class="muted" style="display:block">${fmt(kcal)} kcal geplant</small>` : ""}</div>
        <button class="btn small sec" data-act="plan-add" data-k="${k}">+ Rezept</button></div>
        ${list.length ? `<div style="margin-top:6px">${list.map(p => `<span class="chip"><span data-act="recipe-open" data-id="${esc(p.r.id)}">${p.r.emoji || "🍽️"} ${esc(p.r.name)}${p.por !== 1 ? ` ×${fmt1(p.por)}` : ""}</span><span data-act="plan-del" data-k="${k}" data-i="${p.i}" style="color:var(--muted);padding-left:4px">✕</span></span>`).join("")}</div>` : ""}</div>`;
    }).join("")}
    ${any ? `<button class="btn" data-act="plan-to-shop">🛒 Zutaten der Woche auf die Einkaufsliste</button>` : ""}<div style="height:10px"></div>`;
}
ACT["plan-add"] = d => {
  openSheet({ id: "planpick", full: true, render: () => `${head("Rezept für " + dateLabel(d.k))}
    <label>Portionen</label><input id="planpor" type="number" inputmode="decimal" value="1" step="0.5">
    <div class="card" style="margin-top:12px">${allRecipes().map(r => `<button class="list-btn" data-act="plan-pick" data-k="${d.k}" data-id="${esc(r.id)}"><span class="ico">${r.emoji || "🍽️"}</span><span class="grow">${esc(r.name)}<small class="muted" style="display:block">${fmt(recipePortionN(r).kcal)} kcal / Portion</small></span><span class="arrow">+</span></button>`).join("")}</div>` });
};
ACT["plan-pick"] = d => {
  const por = Math.max(0.5, num($("#planpor").value) || 1);
  (S.plan[d.k] = S.plan[d.k] || []).push({ rid: d.id, por });
  save(); closeSheets(1); rerenderView(); toast("Eingeplant");
};
ACT["plan-del"] = d => { const l = S.plan[d.k] || []; l.splice(+d.i, 1); save(); rerenderView(); };
ACT["plan-to-shop"] = () => {
  let n = 0;
  planDays().forEach(k => (S.plan[k] || []).forEach(p => { const r = allRecipes().find(x => x.id === p.rid); if (r) { addRecipeToShop(r, p.por / (r.portions || 1)); n++; } }));
  vibrate(); UI.kitchen = "shop"; rerenderView(); toast(`Zutaten von ${n} ${n === 1 ? "Rezept" : "Rezepten"} hinzugefügt`);
};

VIEWS.recipes = () => {
  const k = UI.kitchen;
  let body;
  if (k === "shop") body = shopView();
  else if (k === "plan") body = planView();
  else body = `<input type="search" placeholder="Rezepte durchsuchen" value="${esc(UI.recipeFilter)}" data-in="recipe-filter" style="background:var(--card)"><div id="reclist">${recipeList()}</div>`;
  return `<header class="topbar"><h1>Küche</h1>${k === "recipes" ? `<button class="btn small" data-act="recipe-new">+ Neues Rezept</button>` : ""}</header>
    <div class="seg" style="margin-bottom:12px">${[["shop", "🛒 Einkauf"], ["plan", "📅 Plan"], ["recipes", "📖 Rezepte"]].map(([v, l]) => `<button class="${k === v ? "on" : ""}" data-act="kitchen" data-v="${v}">${l}</button>`).join("")}</div>${body}`;
};
ACT.kitchen = d => { UI.kitchen = d.v; rerenderView(); };

/* Tagebuch: heute Geplantes anzeigen */
const _diaryView = VIEWS.diary;
VIEWS.diary = () => {
  let html = _diaryView();
  const planned = UI.date === dkey() ? (S.plan[dkey()] || []).map(p => allRecipes().find(x => x.id === p.rid)).filter(Boolean) : [];
  if (planned.length) {
    const banner = `<div class="card" style="padding:12px 14px"><small class="muted">📅 Heute geplant – antippen zum Eintragen</small><div class="chips" style="flex-wrap:wrap;margin-top:6px">${planned.map(r => `<button class="chip" data-act="recipe-open" data-id="${esc(r.id)}">${r.emoji || "🍽️"} ${esc(r.name)}</button>`).join("")}</div></div>`;
    html = html.replace("<h2>Ernährung</h2>", banner + "<h2>Ernährung</h2>");
  }
  return html;
};

boot();
