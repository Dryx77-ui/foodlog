"use strict";
/* =========================================================
   Rust and Dust – Spiellogik (Zustand, Wirtschaft, Fortschritt)
   ========================================================= */
const KEY = "rustanddust1";
let G = null, UID = 1;
const rnd = Math.random, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[Math.floor(rnd() * a.length)];
const sk = id => G.skills[id] || 0, up = id => G.ups[id] || 0;
const HOOK = {}; const fire = (k, ...a) => HOOK[k] && HOOK[k](...a);

function fresh() {
  G = { v: 1, day: 1, money: 150, rep: 0, xp: 0, level: 1, sp: 0, skills: {}, ups: {}, ad: null, items: [], parts: { lautsprecher: 1, roehre: 1 }, master: {},
    phase: "closed", clock: 0, uid: 1, dealer: null, pityBox: 0, finished: false, result: null, sound: true,
    stats: { sold: 0, revenue: 0, repaired: 0, bought: 0, lost: 0, best: 0, orders: 0 }, today: null, introDone: false, tut: 0 };
  UID = 1;
  addItem(makeItem("radio", 0, 0, 2), "bench"); addItem(makeItem("radio", 1, 0, 1), "bench");
  newToday(); rollDealer();
  return G;
}
function newToday() { G.today = { sold: 0, revenue: 0, bought: 0, spent: 0, lost: 0, repaired: 0, orders: 0, xp0: G.xp, lv0: G.level }; }

/* ---------- Gegenstände ---------- */
function makeItem(cat, model, rar, nDef) {
  const C = CATS[cat], base = C.models[model][1] * (0.9 + rnd() * .2);
  const pool = C.defects.slice(); const defects = []; const n = Math.min(pool.length, nDef ?? (1 + Math.min(3, rar) + (rnd() < .4 ? 1 : 0)));
  // genau ein Teil-Defekt höchstens zweimal; Reihenfolge zufällig
  for (let i = 0; i < n && pool.length; i++) { const k = Math.floor(rnd() * pool.length); const d = pool.splice(k, 1)[0]; defects.push({ k: d[0], part: d[0] === "teil" ? d[1] : null, label: d[0] === "teil" ? PARTS[d[1]].name + " kaputt" : (d[1] || DEFECTS[d[0]].name), done: false, score: 0, x: .2 + rnd() * .6, y: .25 + rnd() * .5 }); }
  return { uid: G.uid++, cat, model, name: C.models[model][0], rar, base: Math.round(base), defects, opened: false, found: false, quality: null, price: 0, loc: "bench", slot: -1, order: null, paid: 0 };
}
function makeMaster() { const it = { uid: G.uid++, cat: "master", model: 0, name: MASTER.name, rar: 3, base: MASTER.base, master: true, opened: false, found: false, quality: null, price: 0, loc: "bench", slot: -1, order: null, paid: 0,
  defects: [{ k: "staub", label: "Jahrzehnte Staub", x: .3, y: .4 }, { k: "loet", label: "Brüchige Lötstellen", x: .6, y: .6 }, { k: "justier", label: "Skala verstellt", x: .7, y: .3 }, ...MASTER.parts.map((p, i) => ({ k: "teil", part: p[0], label: p[1] + " einsetzen", x: .2 + i * .18, y: .7 }))].map(d => ({ ...d, done: false, score: 0 })) };
  return it; }
function addItem(it, loc) { it.loc = loc; G.items.push(it); return it; }
function removeItem(it) { G.items = G.items.filter(x => x !== it); }
function itemSpr(it) { return (it.quality == null ? "b_" : "i_") + it.cat + "_" + it.model; }
function repairedValue(it, q = it.quality ?? 70) { return Math.round(it.base * RARITY[it.rar].mul * (.35 + .85 * q / 100)); }
function brokenValue(it) { return Math.round(it.base * RARITY[it.rar].mul * .3); }
function unlockedCats() { return CAT_ORDER.filter(c => G.level >= CATS[c].lv); }
function randomItem(rarW, extra = 0) {
  const cats = unlockedCats(), cat = pick(cats); const w = rarW.slice(); const shift = .25 * sk("b2") + extra;
  w[1] *= 1 + shift; w[2] *= 1 + shift * 1.5; w[3] *= 1 + shift * 2; const tot = w.reduce((a, b) => a + b, 0); let r = rnd() * tot, k = 0; while (r > w[k]) { r -= w[k]; k++; }
  const model = Math.min(3, Math.floor(rnd() * (k >= 2 ? 4 : 3)));
  return makeItem(cat, model, k);
}

/* ---------- Reparatur ---------- */
function defectsOpen(it) { return it.defects.filter(d => !d.done); }
function finishDefect(it, d, score) { d.done = true; d.score = Math.max(0, Math.min(100, Math.round(score))); fire("defectDone", it, d); if (!defectsOpen(it).length) completeRepair(it); }
function completeRepair(it) {
  const avg = it.defects.reduce((a, d) => a + d.score, 0) / it.defects.length;
  it.quality = Math.min(100, Math.round(avg + 4 * sk("h4")));
  G.stats.repaired++; G.today.repaired++;
  gainXp(12 + it.quality / 5 + it.rar * 10);
  if (it.order) { /* Auftrag: wird bei Abholung bezahlt */ }
  else it.price = repairedValue(it);
  fire("repaired", it);
}
function useParts(part) { if ((G.parts[part] || 0) < 1) return false; G.parts[part]--; return true; }
function partCap() { return 10 + 10 * up("schrank"); }
function partCount() { return Object.values(G.parts).reduce((a, b) => a + b, 0); }
function partCost(id) { return Math.round(PARTS[id].cost * (1 - .12 * sk("b1"))); }
function buyPart(id, n = 1) { const c = partCost(id) * n; if (G.money < c || partCount() + n > partCap()) return false; G.money -= c; G.today.spent += c; G.parts[id] = (G.parts[id] || 0) + n; fire("buy"); return true; }

/* ---------- Laden ---------- */
function shelfSlots() { return 3 * (1 + up("regal")); }
function shelfItems() { return G.items.filter(i => i.loc === "shelf"); }
function freeSlot() { const used = new Set(shelfItems().map(i => i.slot)); for (let s = 0; s < shelfSlots(); s++) if (!used.has(s)) return s; return -1; }
function putOnShelf(it, slot) { if (it.quality == null || it.order || it.master) return false; if (slot == null) slot = freeSlot(); if (slot < 0) return false; it.loc = "shelf"; it.slot = slot; if (!it.price) it.price = repairedValue(it); fire("shelf", it); return true; }
function takeFromShelf(it) { it.loc = "bench"; it.slot = -1; }
function vitrineSlots() { return 3; }
function vitrineItems() { return G.items.filter(i => i.loc === "vitrine"); }
function putInVitrine(it) { if (it.quality == null || it.rar < 2 || it.order || vitrineItems().length >= vitrineSlots()) return false; it.loc = "vitrine"; it.slot = -1; fire("vitrine", it); return true; }
function sellItem(it, price) { removeItem(it); G.money += price; G.stats.sold++; G.stats.revenue += price; G.today.sold++; G.today.revenue += price; G.stats.best = Math.max(G.stats.best, price); repChange(it.quality >= 80 ? 1 : it.quality >= 55 ? .5 : -.5); gainXp(4 + Math.min(40, price / 25)); fire("sold", it, price); }
function buyFromCustomer(it, price) { G.money -= price; G.today.spent += price; G.stats.bought++; G.today.bought++; it.paid = price; addItem(it, "bench"); gainXp(3); fire("bought", it, price); }

/* ---------- Ruf & Kunden ---------- */
function repChange(d) { G.rep = Math.max(0, Math.min(100, G.rep + d)); }
function stars() { return Math.min(5, Math.floor(G.rep / 20 * 10) / 10 + 0); }
function custRate() { // Kunden pro Öffnungs-Sekunde
  let r = 1 / 30; r *= 1 + .25 * up("fenster"); r *= 1 + .15 * sk("k2"); r *= 1 + G.rep * .012; r *= 1 + vitrineItems().length * .05; r *= Math.min(2.2, 1 + (G.level - 1) * .06);
  if (G.ad) r *= ADS.find(a => a.id === G.ad.id).mul; return r;
}
function custWeights() { return CUSTOMERS.map(c => c.id === "sammler" ? c.w * (1 + .4 * sk("k4")) * (G.ad ? ADS.find(a => a.id === G.ad.id).sam : 1) * (1 + vitrineItems().length * .2) : c.w); }
function rollCustomer() { const w = custWeights(), t = w.reduce((a, b) => a + b, 0); let r = rnd() * t, k = 0; while (r > w[k]) { r -= w[k]; k++; } return CUSTOMERS[k]; }
function willingness(c, it) { let m = c.budget * (c.likes.includes(it.cat) ? 1.15 : 1) * (1 + .08 * sk("k3")) * (.88 + rnd() * .24); if (c.id === "sammler" && it.quality < 70) m *= .7; if (c.id === "sammler" && it.rar >= 2) m *= 1.25; return repairedValue(it) * m; }
function haggleChance(stepPct) { return Math.max(.05, Math.min(.95, .75 - stepPct * 1.6 + .12 * sk("k1"))); }

/* ---------- Kisten & Händler ---------- */
function openBox(id) {
  const b = BOXES.find(x => x.id === id); if (G.money < b.cost || G.level < b.lv) return null; G.money -= b.cost; G.today.spent += b.cost;
  const res = []; G.pityBox++;
  for (let i = 0; i < b.n; i++) { let it = randomItem(b.rare, G.pityBox >= 8 && i === 0 ? 1.5 : 0); if (it.rar >= 2) G.pityBox = 0; it.paid = Math.round(b.cost / b.n); res.push(addItem(it, "bench")); }
  if (id === "nachlass") { const miss = MASTER.parts.filter(p => !G.master[p[0]]); if (miss.length && rnd() < .15) { const p = pick(miss); G.master[p[0]] = 1; res.push({ masterPart: p }); } }
  fire("box", b, res); return res;
}
function rollDealer() {
  const miss = MASTER.parts.filter(p => !G.master[p[0]]);
  const force = [9, 15, 21, 26].includes(G.day) && miss.length;
  if (miss.length && G.day >= 5 && (force || rnd() < .3)) { const p = pick(miss); G.dealer = { kind: "part", part: p, price: Math.round((700 + rnd() * 600) * (1 + G.day * .02)) }; }
  else { const it = randomItem([0, 0, 70, 30]); G.dealer = { kind: "item", item: it, price: Math.round(brokenValue(it) * (1.1 + rnd() * .3)) }; }
}
function buyDealer() {
  const d = G.dealer; if (!d || G.money < d.price) return false; G.money -= d.price; G.today.spent += d.price;
  if (d.kind === "part") G.master[d.part[0]] = 1; else { d.item.paid = d.price; addItem(d.item, "bench"); }
  G.dealer = null; fire("dealer", d); return true;
}
function masterReady() { return MASTER.parts.every(p => G.master[p[0]]) && !G.items.some(i => i.master) && !G.masterDone; }
function startMaster() { if (!masterReady()) return null; const it = addItem(makeMaster(), "bench"); MASTER.parts.forEach(p => G.parts[p[0]] = 1); fire("master", it); return it; }

/* ---------- Upgrades, Werbung, Skills ---------- */
function upCost(u) { const L = up(u.id); return L < u.cost.length ? u.cost[L] : null; }
function buyUp(id) { const u = UPGRADES.find(x => x.id === id), c = upCost(u); if (c == null || G.money < c) return false; G.money -= c; G.today.spent += c; G.ups[id] = up(id) + 1; fire("upgrade", u); return true; }
function buyAd(id) { const a = ADS.find(x => x.id === id); if (G.money < a.cost || G.ad) return false; G.money -= a.cost; G.today.spent += a.cost; G.ad = { id, days: a.days }; fire("ad", a); return true; }
function skillOk(s) { return G.sp > 0 && sk(s.id) < s.max && (!s.req || sk(s.req[0]) >= s.req[1]); }
function learn(id) { const s = SKILLS.find(x => x.id === id); if (!skillOk(s)) return false; G.sp--; G.skills[id] = sk(id) + 1; fire("skill", s); return true; }
function lvNeed(L = G.level) { return Math.round(60 * Math.pow(1.33, L - 1)); }
function gainXp(x) { G.xp += x; while (G.xp >= lvNeed()) { G.xp -= lvNeed(); G.level++; G.sp++; const nc = CAT_ORDER.filter(c => CATS[c].lv === G.level); fire("level", G.level, nc); } }

/* ---------- Tagesablauf ---------- */
function openShop() { if (G.phase !== "closed" || G.finished) return false; G.phase = "open"; G.clock = 0; fire("open"); return true; }
function closeShop() {
  G.phase = "closed"; fire("close");
  // Aufträge prüfen: überfällig?
  G.items.filter(i => i.order && i.order.due <= G.day && i.quality == null).forEach(i => { repChange(-3); });
  if (G.ad) { G.ad.days--; if (G.ad.days <= 0) G.ad = null; }
  repChange(vitrineItems().length * .5);
  const rep = { ...G.today, day: G.day, xp: G.xp };
  G.day++; rollDealer(); newToday();
  if (G.day > FINAL_DAY) { G.contest = true; }
  return rep;
}
function hourStr() { const h = OPEN_H + (CLOSE_H - OPEN_H) * (G.clock / DAY_SECONDS); const hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 15) * 15; return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`; }

/* ---------- Wettbewerb ---------- */
function contestEntry() { const m = G.items.find(i => i.master && i.quality != null); if (m) return { item: m, score: Math.round(m.quality * .85 + stars() * 3) }; const best = G.items.filter(i => i.quality != null).sort((a, b) => (b.rar * 30 + b.quality) - (a.rar * 30 + a.quality))[0]; return best ? { item: best, score: Math.round(best.quality * .45 + best.rar * 8 + stars() * 2) } : { item: null, score: Math.round(stars() * 2) }; }
function runContest() { const e = contestEntry(); const board = [...RIVALS.map(r => ({ name: r[0], score: r[1] })), { name: "Du", score: e.score, me: true }].sort((a, b) => b.score - a.score); const place = board.findIndex(b => b.me) + 1; G.finished = true; G.result = { place, board, entry: e.item ? e.item.name : "nichts", score: e.score }; fire("contest", G.result); return G.result; }

/* ---------- Speichern ---------- */
function save() { try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) {} }
function load() { try { const r = localStorage.getItem(KEY); if (r) { G = Object.assign(fresh(), JSON.parse(r)); return true; } } catch (e) {} fresh(); return false; }
function fmt(n) { return Math.round(n).toLocaleString("de-DE"); }
