"use strict";
/* =========================================================
   Wildwuchs – Garten-Incremental, Spiellogik
   ========================================================= */
const CFG = Object.assign({ lvBase: 400, lvGrow: 1.38, upGrow: 1.55, valGrow: 1.35, finale: 5e12, finLv: 20, soilGrow: 1.6 }, (typeof SIMCFG !== "undefined" && SIMCFG) || {});

/* ---------- Pflanzen ---------- */
// grow: Sekunden bis reif · v: Grundwert · lv: Freischalt-Level (0 = nur aus Samentüten) · r: Seltenheit in Tüten
const PLANTS = [
  { id: "kresse",  ico: "🌱", name: "Kresse",       grow: 4,   v: 1,    lv: 1,  r: "c", desc: "Wächst sofort. Schmeckt nach nichts." },
  { id: "moehre",  ico: "🥕", name: "Möhre",        grow: 8,   v: 5,    lv: 2,  r: "c", desc: "Klassiker. Gut für die Augen." },
  { id: "salat",   ico: "🥬", name: "Salat",        grow: 15,  v: 23,   lv: 3,  r: "c", desc: "Die Schnecken lieben ihn." },
  { id: "sonne",   ico: "🌻", name: "Sonnenblume",  grow: 30,  v: 50,   lv: 5,  r: "r", desc: "Nachbar-Beete wachsen 30 % schneller.", buff: "grow" },
  { id: "tomate",  ico: "🍅", name: "Tomate",       grow: 30,  v: 120,   lv: 6,  r: "r", desc: "Rot, rund, rentabel." },
  { id: "biene",   ico: "🐝", name: "Bienenstock",  grow: 0,   v: 0,    lv: 8,  r: "e", desc: "Kein Ertrag, aber Nachbar-Beete +40 % Wert.", buff: "value" },
  { id: "erdbeere",ico: "🍓", name: "Erdbeere",     grow: 50,  v: 500,  lv: 9,  r: "r", desc: "Süß und teuer." },
  { id: "mais",    ico: "🌽", name: "Mais",         grow: 80,  v: 2000,  lv: 12, r: "e", desc: "Wird höher als der Zaun." },
  { id: "kuerbis", ico: "🎃", name: "Kürbis",       grow: 120, v: 7500, lv: 15, r: "e", desc: "Der Stolz jedes Gartens." },
  { id: "pilz",    ico: "🍄", name: "Riesenpilz",   grow: 45,  v: 800,  lv: 0,  r: "e", desc: "Nur aus Samentüten. Wächst im Schatten." },
  { id: "kaktus",  ico: "🌵", name: "Goldkaktus",   grow: 100, v: 6000, lv: 0,  r: "e", desc: "Nur aus Samentüten. Sticht, zahlt aber." },
  { id: "kirsche", ico: "🌸", name: "Glückskirsche",grow: 90,  v: 2700, lv: 0,  r: "l", desc: "Nur aus Samentüten. Jede Ernte: 5 % Chance auf ein Kleeblatt.", clover: .05 },
  { id: "bohne",   ico: "🫘", name: "Wunderbohne",  grow: 150, v: 40000, lv: 0,  r: "l", desc: "Nur aus Samentüten. Unfassbar wertvoll." },
];
const PL = Object.fromEntries(PLANTS.map(p => [p.id, p]));
const RAR = [{ id: "c", name: "Gewöhnlich", w: 60, col: "#a3b18a" }, { id: "r", name: "Selten", w: 28, col: "#4fa8ff" }, { id: "e", name: "Episch", w: 9, col: "#b57bff" }, { id: "l", name: "Legendär", w: 3, col: "#ffb020" }];
const STAR_MAX = 5, PACK_COST = 8, PLV_MAX = 15;

/* ---------- Skills ---------- */
const SKILLS = [
  { id: "w1", br: 0, ico: "🌿", name: "Grüner Daumen",       max: 5, d: r => `Alles wächst ${r * 8} % schneller` },
  { id: "w2", br: 0, ico: "🌻", name: "Sonnenanbeter",       max: 3, req: ["w1", 2], d: r => `Sonnenblumen-Bonus +${r * 50} %` },
  { id: "w3", br: 0, ico: "⛈️", name: "Wetterfrosch",        max: 5, req: ["w1", 1], d: r => `Spezialaktionen ${r * 8} % schneller bereit` },
  { id: "w4", br: 0, ico: "🪱", name: "Tiefe Wurzeln",       max: 3, req: ["w3", 2], d: r => `Zwerge ernten mit ${75 + r * 8} % statt 75 % Wert` },
  { id: "e1", br: 1, ico: "💰", name: "Marktschreier",       max: 5, d: r => `Alle Ernten +${r * 12} % Wert` },
  { id: "e2", br: 1, ico: "⚡", name: "Ernte-Rausch",         max: 3, req: ["e1", 1], d: r => `Ernte-Combo bis ×${(1.5 + r * .25).toFixed(2)}` },
  { id: "e3", br: 1, ico: "🧙", name: "Zwergen-Gewerkschaft",max: 5, req: ["e1", 2], d: r => `Zwerge ${r * 15} % schneller` },
  { id: "e4", br: 1, ico: "🧺", name: "Großhändler",         max: 4, req: ["e3", 2], d: r => `${r * 5} % Chance auf doppelte Ernte` },
  { id: "g1", br: 2, ico: "🍀", name: "Glückspilz",          max: 5, d: r => `Mutationen ${r * 25} % häufiger` },
  { id: "g2", br: 2, ico: "☘️", name: "Kleeblattsammler",    max: 3, req: ["g1", 1], d: r => `+${r * 25} % Kleeblätter` },
  { id: "g3", br: 2, ico: "🐾", name: "Dachs-Flüsterer",     max: 3, req: ["g1", 2], d: r => `Der Dachs kommt ${r * 30} % öfter` },
  { id: "g4", br: 2, ico: "🌈", name: "Regenbogen-Seele",    max: 3, req: ["g1", 3], d: r => `Regenbogen-Mutationen ×${1 + r}` },
];
const SK = Object.fromEntries(SKILLS.map(s => [s.id, s]));
const BRANCHES = [{ name: "Wachstum", col: "#7bd88f" }, { name: "Ernte", col: "#ffcf5a" }, { name: "Glück", col: "#7ec8ff" }];

/* ---------- Spezialaktionen ---------- */
const ACTIVES = [
  { id: "regen",  ico: "⛈️", name: "Gewitter",       desc: "Alle wachsenden Pflanzen sind sofort reif.",       cd: 120, lv: 4 },
  { id: "bienen", ico: "🐝", name: "Bienenschwarm",  desc: "Erntet alles Reife mit ×2 Wert.",                  cd: 150, lv: 7 },
  { id: "dung",   ico: "💩", name: "Wunderdünger",   desc: "30 Sekunden lang ×3 Wert auf alle Ernten.",        cd: 240, lv: 11 },
  { id: "mond",   ico: "🌕", name: "Vollmond",       desc: "25 Sekunden lang ×10 Mutationschance.",            cd: 360, lv: 14 },
];
const ACT = Object.fromEntries(ACTIVES.map(a => [a.id, a]));
const GRID_COST = { 3: 0, 4: 5000, 5: 2e6, 6: 5e9 }, GRID_LV = { 4: 4, 5: 9, 6: 15 };

/* ---------- Spielstand ---------- */
const KEY = "wildwuchs1";
function newBed() { return { p: null, t: 0, ready: false, mut: 0, snail: false, wait: 0 }; }
function freshState() {
  const beds = Array.from({ length: 9 }, newBed); beds[4].p = "kresse";
  return { v: 1, coins: 0, coinsTot: 0, xp: 0, level: 1, sp: 0, skills: {}, clover: 0, cloverTot: 0, size: 3, beds, plv: {}, soil: 0, stars: {}, gnome: 0,
    cd: {}, dungUntil: 0, mondUntil: 0, combo: 0, comboT: 0, harvests: 0, golden: 0, rainbow: 0, pulls: 0, pityE: 0, pityL: 0,
    mole: null, moleNext: 120, snailNext: 90, moles: 0, t: 0, last: Date.now(), tree: 0, ended: false, seen: {}, sound: true };
}
let G = freshState();
let rnd = Math.random;
const sk = id => G.skills[id] || 0;
const plv = id => G.plv[id] || 0;
const stars = id => G.stars[id] || 0;
const HOOK = {}; const fire = (k, ...a) => HOOK[k] && HOOK[k](...a);

/* ---------- Abgeleitete Werte ---------- */
function unlocked(p) { return p.lv ? G.level >= p.lv : stars(p.id) > 0; }
function neighbors(i) { const s = G.size, r = Math.floor(i / s), c = i % s, out = []; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dr, dc]) => { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < s && cc >= 0 && cc < s) out.push(rr * s + cc); }); return out; }
function nCount(i, id) { return neighbors(i).filter(j => G.beds[j].p === id).length; }
function growSpeed(i) { return (1 + .08 * sk("w1")) * (1 + .3 * (1 + .5 * sk("w2")) * nCount(i, "sonne")); }
function soilMul() { return Math.pow(1.2, G.soil); }
function soilCost() { return 1000 * Math.pow(CFG.soilGrow, G.soil); }
function plantValue(id) { const p = PL[id]; return p.v * Math.pow(CFG.valGrow, plv(id)) * (1 + .4 * stars(id)) * (1 + .12 * sk("e1")) * soilMul(); }
function bedValue(i) { const b = G.beds[i]; if (!b.p || !PL[b.p].grow) return 0; return plantValue(b.p) * (1 + .4 * nCount(i, "biene")) * (G.t < G.dungUntil ? 3 : 1); }
function mutChance() { return .02 * (1 + .25 * sk("g1")) * (G.t < G.mondUntil ? 10 : 1); }
function gnomeDelay() { return G.gnome ? 20 * Math.pow(.72, G.gnome - 1) / (1 + .15 * sk("e3")) : Infinity; }
function gnomeEff() { return .75 + .08 * sk("w4"); }
function gnomeCost() { return 60 * Math.pow(5, G.gnome); }
function upCost(id) { return PL[id].v * 25 * Math.pow(CFG.upGrow, plv(id)); }
function lvNeed(L = G.level) { return CFG.lvBase * Math.pow(CFG.lvGrow, L - 1); }
function cdMul() { return 1 - .08 * sk("w3"); }
function comboMax() { return 1.5 + .25 * sk("e2"); }
function comboMul() { return Math.min(comboMax(), 1 + .05 * G.combo); }
function incomeRate() { // erwartete Taler pro Sekunde (für Anzeige & Offline)
  let s = 0; G.beds.forEach((b, i) => { if (b.p && PL[b.p].grow && !b.snail) s += bedValue(i) / (PL[b.p].grow / growSpeed(i) + Math.min(gnomeDelay(), 30)) * (G.gnome ? gnomeEff() : .5); }); return s;
}
function finaleCost() { return CFG.finale; }
function finaleOpen() { return G.level >= CFG.finLv; }
function nextGrid() { return G.size < 6 ? G.size + 1 : null; }
function gridOk() { const n = nextGrid(); return n && G.level >= GRID_LV[n]; }

/* ---------- Aktionen ---------- */
function addClover(n) { n = Math.max(1, Math.round(n * (1 + .25 * sk("g2")))); G.clover += n; G.cloverTot += n; return n; }
function gainXp(x) { G.xp += x; while (G.xp >= lvNeed()) { G.xp -= lvNeed(); G.level++; G.sp++; const c = addClover(5); fire("level", G.level, c); } }
function harvest(i, manual = true, mul = 1) {
  const b = G.beds[i]; if (!b || !b.p || !b.ready || G.ended) return 0;
  if (manual) { if (G.t - G.comboT < 1.3) G.combo++; else G.combo = 0; G.comboT = G.t; }
  const p = PL[b.p], mm = b.mut === 2 ? 100 : b.mut === 1 ? 10 : 1;
  let v = bedValue(i) * mm * mul * (manual ? comboMul() : gnomeEff());
  const dbl = rnd() < .05 * sk("e4"); if (dbl) v *= 2;
  G.coins += v; G.coinsTot += v; G.harvests++;
  gainXp(p.grow * (b.mut ? 3 : 1));
  let cl = 0; if (b.mut === 1) G.golden++; if (b.mut === 2) { G.rainbow++; cl += addClover(2); }
  if (p.clover && rnd() < p.clover) cl += addClover(1);
  const mut = b.mut; b.ready = false; b.t = 0; b.mut = 0; b.wait = 0;
  fire("harvest", i, v, mut, manual, dbl, cl); return v;
}
function plant(i, id) { const b = G.beds[i], p = PL[id]; if (!b || !p || !unlocked(p) || G.ended) return false; b.p = id; b.t = 0; b.ready = false; b.mut = 0; b.wait = 0; fire("plant", i, id); return true; }
function buySoil() { const c = soilCost(); if (G.coins < c || G.level < 6) return false; G.coins -= c; G.soil++; fire("soil"); return true; }
function upgradePlant(id) { if (!unlocked(PL[id]) || !PL[id].grow || plv(id) >= PLV_MAX) return false; const c = upCost(id); if (G.coins < c) return false; G.coins -= c; G.plv[id] = plv(id) + 1; fire("upgrade", id); return true; }
function buyGnome() { if (G.level < 3) return false; const c = gnomeCost(); if (G.coins < c || G.gnome >= 10) return false; G.coins -= c; G.gnome++; fire("gnome"); return true; }
function buyGrid() {
  const n = nextGrid(); if (!n || !gridOk() || G.coins < GRID_COST[n]) return false; G.coins -= GRID_COST[n];
  const old = G.beds, os = G.size, nb = Array.from({ length: n * n }, newBed);
  old.forEach((b, i) => { const r = Math.floor(i / os), c = i % os; nb[r * n + c] = b; });
  G.beds = nb; G.size = n; fire("grid", n); return true;
}
function skillOk(s) { if (G.sp < 1 || sk(s.id) >= s.max) return false; if (s.req && sk(s.req[0]) < s.req[1]) return false; return true; }
function learn(id) { const s = SK[id]; if (!skillOk(s)) return false; G.sp--; G.skills[id] = sk(id) + 1; fire("skill", s); return true; }
function respec() { if (G.clover < 10) return false; G.clover -= 10; const n = Object.values(G.skills).reduce((a, b) => a + b, 0); G.sp += n; G.skills = {}; fire("respec"); return true; }
function actOpen(a) { return G.level >= a.lv; }
function actReady(a) { return actOpen(a) && (G.cd[a.id] || 0) <= 0; }
function useActive(id) {
  const a = ACT[id]; if (!actReady(a) || G.ended) return null; G.cd[id] = a.cd * cdMul(); let res = {};
  if (id === "regen") { G.beds.forEach((b, i) => { if (b.p && PL[b.p].grow && !b.ready) { b.t = PL[b.p].grow; makeReady(i); } }); }
  if (id === "bienen") { let sum = 0, n = 0; G.beds.forEach((b, i) => { if (b.ready) { sum += harvest(i, false, 2 / gnomeEff()); n++; } }); res = { sum, n }; }
  if (id === "dung") G.dungUntil = G.t + 30;
  if (id === "mond") G.mondUntil = G.t + 25;
  fire("active", a, res); return res;
}
function makeReady(i) {
  const b = G.beds[i]; b.ready = true; b.wait = 0;
  const r = rnd(), mc = mutChance();
  if (r < mc * .1 * (1 + sk("g4"))) b.mut = 2; else if (r < mc) b.mut = 1; else b.mut = 0;
  fire("ready", i, b.mut);
}
function tapMole() {
  if (!G.mole) return null; const i = G.mole.bed; G.mole = null; G.moles++; let res;
  if (rnd() < .5) res = { kind: "clover", n: addClover(2 + Math.floor(rnd() * 3)) };
  else { const v = Math.max(20, incomeRate() * 60); G.coins += v; G.coinsTot += v; res = { kind: "coins", n: v }; }
  fire("mole", i, res); return res;
}
function tapSnail(i) { const b = G.beds[i]; if (!b || !b.snail) return false; b.snail = false; const v = Math.max(5, incomeRate() * 5); G.coins += v; G.coinsTot += v; fire("snail", i, v); return true; }
function rollRarity() {
  G.pityE++; G.pityL++; if (G.pityL >= 40) return "l";
  let r = rnd() * 100, a = 0, out = "c"; for (const x of RAR) { a += x.w; if (r < a) { out = x.id; break; } }
  if (G.pityE >= 10 && (out === "c" || out === "r")) out = "e"; return out;
}
function openPack(n = 1) {
  const cost = n === 10 ? PACK_COST * 9 : PACK_COST * n; if (G.clover < cost) return null; G.clover -= cost; const res = [];
  for (let k = 0; k < n; k++) {
    const r = rollRarity(); if (r === "e" || r === "l") G.pityE = 0; if (r === "l") G.pityL = 0;
    const pool = PLANTS.filter(p => p.r === r); const p = pool[Math.floor(rnd() * pool.length)];
    const s = stars(p.id); let refund = 0; const isNew = !s && !p.lv;
    if (s >= STAR_MAX) { refund = { c: 2, r: 4, e: 10, l: 25 }[r]; G.clover += refund; } else G.stars[p.id] = s + 1;
    G.pulls++; res.push({ p, stars: stars(p.id), isNew, refund });
  }
  fire("pack", res); return res;
}
function buyFinale() { if (!finaleOpen() || G.coins < finaleCost() || G.tree) return false; G.coins -= finaleCost(); G.tree = .0001; fire("tree"); return true; }

/* ---------- Takt ---------- */
function update(dt) {
  if (G.ended) return; G.t += dt;
  const gd = gnomeDelay();
  G.beds.forEach((b, i) => {
    if (!b.p || !PL[b.p].grow) return;
    if (!b.ready) { if (b.snail) return; b.t += dt * growSpeed(i); if (b.t >= PL[b.p].grow) makeReady(i); }
    else { b.wait += dt; if (b.wait >= gd) harvest(i, false); }
  });
  ACTIVES.forEach(a => { if (G.cd[a.id] > 0) G.cd[a.id] = Math.max(0, G.cd[a.id] - dt); });
  if (G.level >= 3) {
    if (G.mole) { G.mole.left -= dt; if (G.mole.left <= 0) { G.mole = null; fire("moleGone"); } }
    else { G.moleNext -= dt * (1 + .3 * sk("g3")); if (G.moleNext <= 0) { G.moleNext = 90 + rnd() * 90; const i = Math.floor(rnd() * G.beds.length); G.mole = { bed: i, left: 7 }; fire("moleSpawn", i); } }
  }
  if (G.level >= 7) { G.snailNext -= dt; if (G.snailNext <= 0) { G.snailNext = 60 + rnd() * 60; const c = G.beds.map((b, i) => i).filter(i => G.beds[i].p && PL[G.beds[i].p].grow && !G.beds[i].ready && !G.beds[i].snail); if (c.length) { const i = c[Math.floor(rnd() * c.length)]; G.beds[i].snail = true; fire("snailSpawn", i); } } }
  G.beds.forEach(b => { if (b.snail && b.ready) b.snail = false; });
  if (G.tree) { G.tree += dt / 60; if (G.tree >= 1) { G.tree = 1; G.ended = true; fire("end"); } }
}
function offline() { const away = Math.min((Date.now() - G.last) / 1000, 8 * 3600); if (away < 30 || G.ended) return null; const v = incomeRate() * away * .5; G.coins += v; G.coinsTot += v; return { away, coins: v }; }
function save() { G.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) {} }
function load() { try { const r = localStorage.getItem(KEY); if (r) G = Object.assign(freshState(), JSON.parse(r)); } catch (e) {} }
function fmt(n) {
  if (!isFinite(n)) return "∞"; n = Math.max(0, n);
  if (n < 1e4) return n < 10 && n % 1 ? n.toLocaleString("de-DE", { maximumFractionDigits: 1 }) : Math.floor(n).toLocaleString("de-DE");
  for (const [v, s] of [[1e18, "Trio."], [1e15, "Brd."], [1e12, "Bio."], [1e9, "Mrd."], [1e6, "Mio."], [1e3, "Tsd."]]) if (n >= v) return (n / v).toLocaleString("de-DE", { maximumFractionDigits: n / v < 100 ? 2 : 1 }) + " " + s;
  return String(Math.floor(n));
}
if (typeof module !== "undefined") module.exports = { get G() { return G; }, set G(x) { G = x; }, freshState, update, harvest, plant, upgradePlant, buyGnome, buyGrid, buySoil, soilCost, PLV_MAX, learn, useActive, tapMole, tapSnail, openPack, buyFinale, finaleOpen, finaleCost, PLANTS, PL, SKILLS, ACTIVES, unlocked, upCost, gnomeCost, nextGrid, GRID_COST, GRID_LV, gridOk, skillOk, actReady, plantValue, incomeRate, fmt, setRnd: f => rnd = f, HOOK };
