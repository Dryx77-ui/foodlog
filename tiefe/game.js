"use strict";
/* =========================================================
   Tiefenrausch – Tiefsee-Angel-Incremental, Spiellogik
   ========================================================= */
const CFG = Object.assign({ kg: 4.4, density: 5, finalDepth: 11000, priceG: 3.6, ng: 2.9, dr: .0015, dg: 4, chest: .00025 }, (typeof SIMCFG !== "undefined" && SIMCFG) || {});

/* ---------- Zonen & Fische ---------- */
const ZONES = [
  { from: 0,    name: "Sonnenzone",       col: [70, 170, 220], fish: [["sardine", "🐟", "Sardine", 1], ["makrele", "🐟", "Makrele", 3], ["kugel", "🐡", "Kugelfisch", 6], ["kroete", "🐢", "Meeresschildkröte", 25]] },
  { from: 150,  name: "Dämmerzone",       col: [30, 90, 150],  fish: [["kalmar", "🦑", "Kalmar", 14], ["laterne", "🐠", "Laternenfisch", 28], ["schwert", "🐟", "Schwertfisch", 70], ["mond", "🐡", "Mondfisch", 220]] },
  { from: 600,  name: "Mitternachtszone", col: [12, 40, 80],   fish: [["angler", "🎣", "Anglerfisch", 180], ["riesenkalmar", "🦑", "Riesenkalmar", 450], ["vampir", "🐙", "Vampirkrake", 1100], ["geisterhai", "🦈", "Geisterhai", 4000]] },
  { from: 2000, name: "Abyssal",          col: [8, 20, 45],    fish: [["blob", "🫧", "Blobfisch", 2500], ["glas", "🐙", "Glasoktopus", 6000], ["drache", "🐉", "Drachenfisch", 14000], ["schlinger", "🐍", "Schlingaal", 45000]] },
  { from: 5000, name: "Hadal-Graben",     col: [10, 10, 30],   fish: [["schnecke", "🐌", "Schneckenfisch", 4e4], ["assel", "🦐", "Riesenassel", 1e5], ["seeteufel", "👹", "Seeteufel-König", 2.6e5], ["krabbe", "🦀", "Kristallkrabbe", 8e5]] },
  { from: 8000, name: "Der Abgrund",      col: [18, 4, 24],    fish: [["knochen", "🦴", "Knochenfisch", 6e5], ["schatten", "🐋", "Schattenwal", 1.6e6], ["kristall", "💎", "Kristallfisch", 4e6], ["auge", "👁️", "Das Auge", 1.2e7]] },
];
const RARW = [55, 30, 12, 3];               // Gewöhnlich, Ungewöhnlich, Selten, Legendär
const RARN = ["Gewöhnlich", "Ungewöhnlich", "Selten", "Legendär"], RARC = ["#9fb8c8", "#5fd0a0", "#4fa8ff", "#ffb020"];
const FISH = {}; ZONES.forEach((z, zi) => z.fish.forEach((f, k) => FISH[f[0]] = { id: f[0], ico: f[1], name: f[2], v: f[3], zone: zi, rar: k }));
function zoneAt(d) { let z = 0; ZONES.forEach((x, i) => { if (d >= x.from) z = i; }); return z; }

/* ---------- Upgrades ---------- */
const UPS = [
  { id: "kabel",  ico: "🪝", name: "Kabeltrommel", desc: "Längeres Kabel, tiefer tauchen.",          base: 25,  g: CFG.kg, max: 40, val: L => Math.min(CFG.finalDepth, Math.round(120 * Math.pow(1.35, L))), fmt: v => fmtM(v) },
  { id: "motor",  ico: "⚙️", name: "Sinkmotor",    desc: "Schneller abwärts.",                         base: 40,  g: 2.1, max: 40, val: L => 12 * Math.pow(1.16, L), fmt: v => v.toFixed(0) + " m/s" },
  { id: "luft",   ico: "🫁", name: "Sauerstoff",   desc: "Länger unten bleiben.",                      base: 30,  g: 1.9, max: 40, val: L => 20 + 5 * L, fmt: v => v.toFixed(0) + " s" },
  { id: "netz",   ico: "🕸️", name: "Netz",         desc: "Mehr Fische pro Tauchgang.",                base: 50,  g: CFG.ng, max: 30, val: L => 4 + 2 * L, fmt: v => v + " Plätze" },
  { id: "greif",  ico: "🦾", name: "Greifarm",     desc: "Fängt Fische aus größerem Abstand.",         base: 80,  g: 2.6, max: 10, val: L => .065 + .009 * L, fmt: v => Math.round(v * 100) + " %" },
  { id: "lampe",  ico: "🔦", name: "Tiefseelampe", desc: "Mehr Sicht im Dunkeln, seltene Fische öfter.", base: 300, g: 2.5, max: 12, val: L => L, fmt: v => "Stufe " + v },
  { id: "markt",  ico: "🏪", name: "Fischmarkt",   desc: "Bessere Preise für alles.",                  base: 150, g: CFG.priceG, max: 40, val: L => Math.pow(1.25, L), fmt: v => "×" + v.toFixed(2) },
];
const UP = Object.fromEntries(UPS.map(u => [u.id, u]));

/* ---------- Skills ---------- */
const SKILLS = [
  { id: "t1", br: 0, ico: "🫁", name: "Lungenvolumen", max: 5, d: r => `+${r * 10} % Sauerstoff` },
  { id: "t2", br: 0, ico: "🐬", name: "Stromlinie",    max: 5, req: ["t1", 1], d: r => `+${r * 8} % Sinkgeschwindigkeit` },
  { id: "t3", br: 0, ico: "🚀", name: "Turbo-Düse",    max: 3, req: ["t2", 2], d: r => `+${r} Turbo pro Tauchgang` },
  { id: "t4", br: 0, ico: "🛡️", name: "Druckpanzer",   max: 4, req: ["t1", 3], d: r => `${r * 20} % Schutz vor Quallen` },
  { id: "f1", br: 1, ico: "🕸️", name: "Großes Netz",   max: 5, d: r => `+${r} Netzplätze` },
  { id: "f2", br: 1, ico: "🦾", name: "Langer Arm",    max: 5, req: ["f1", 1], d: r => `+${r * 8} % Greifweite` },
  { id: "f3", br: 1, ico: "⚡", name: "Combo-Meister",  max: 3, req: ["f2", 2], d: r => `Combo bis ×${(2 + r * .5).toFixed(1)}` },
  { id: "f4", br: 1, ico: "🧲", name: "Magnet-Puls",   max: 3, req: ["f1", 3], d: r => `+${r} Magnet-Puls pro Tauchgang` },
  { id: "h1", br: 2, ico: "💰", name: "Feilschen",     max: 5, d: r => `+${r * 12} % Fischpreise` },
  { id: "h2", br: 2, ico: "📖", name: "Forscherdrang", max: 3, req: ["h1", 1], d: r => `Neue Lexikon-Einträge ×${1 + r * 2} wert` },
  { id: "h3", br: 2, ico: "🧰", name: "Schatzsucher",  max: 4, req: ["h1", 2], d: r => `Schatzkisten ${r * 30} % häufiger` },
  { id: "h4", br: 2, ico: "🤖", name: "Drohnen-Chef",  max: 5, req: ["h3", 1], d: r => `Drohnen +${r * 25} % Ertrag` },
];
const SK = Object.fromEntries(SKILLS.map(s => [s.id, s]));
const BRANCHES = [{ name: "Tauchen", col: "#6fd3ff" }, { name: "Fang", col: "#7dffb0" }, { name: "Handel", col: "#ffd35a" }];

/* ---------- Relikte (Gacha) ---------- */
const RELICS = [
  { id: "muschel",  r: 0, ico: "🐚", name: "Singende Muschel",   e: ["price", .08] },
  { id: "anker",    r: 0, ico: "⚓", name: "Rostiger Anker",       e: ["speed", .06] },
  { id: "flasche",  r: 0, ico: "🍾", name: "Flaschenpost",         e: ["xp", .12] },
  { id: "kompass",  r: 0, ico: "🧭", name: "Verbogener Kompass",   e: ["radius", .05] },
  { id: "perle",    r: 1, ico: "🦪", name: "Schwarze Perle",       e: ["price", .15] },
  { id: "helm",     r: 1, ico: "🤿", name: "Alter Taucherhelm",    e: ["air", .12] },
  { id: "karte",    r: 1, ico: "🗺️", name: "Seekarte",            e: ["chest", .2] },
  { id: "dreizack", r: 2, ico: "🔱", name: "Dreizack eines Königs",e: ["rare", .25] },
  { id: "uhr",      r: 2, ico: "⏱️", name: "Taschenuhr ohne Zeit", e: ["air", .25] },
  { id: "krone",    r: 2, ico: "👑", name: "Versunkene Krone",     e: ["drone", .3] },
  { id: "herz",     r: 3, ico: "💠", name: "Herz des Ozeans",      e: ["price", .5] },
  { id: "schuppe",  r: 3, ico: "🐉", name: "Drachenschuppe",       e: ["cap", 2] },
];
const RL = Object.fromEntries(RELICS.map(r => [r.id, r]));
const RELIC_MAX = 5, CHEST_COST = 10;
function relicDesc(r, l) { const v = r.e[1] * Math.max(1, l), p = x => "+" + Math.round(x * 100) + " %";
  return { price: `Preise ${p(v)}`, speed: `Sinken ${p(v)}`, xp: `Erfahrung ${p(v)}`, radius: `Greifweite ${p(v)}`, air: `Sauerstoff ${p(v)}`, chest: `Kisten ${p(v)} öfter`, rare: `Seltene Fische ${p(v)} öfter`, drone: `Drohnen ${p(v)}`, cap: `+${v} Netzplätze` }[r.e[0]]; }

/* ---------- Spielstand ---------- */
const KEY = "tiefenrausch1";
function freshState() {
  return { v: 1, coins: 0, coinsTot: 0, pearls: 0, pearlsTot: 0, xp: 0, level: 1, sp: 0, skills: {}, ups: {}, relics: {}, drones: 0, lex: {}, best: 0, bestDive: 0,
    dives: 0, caught: 0, chestsFound: 0, pulls: 0, pityE: 0, pityL: 0, t: 0, last: Date.now(), ended: false, sound: true, droneAcc: 0 };
}
let G = freshState();
let rnd = Math.random;
const HOOK = {}; const fire = (k, ...a) => HOOK[k] && HOOK[k](...a);
const sk = id => G.skills[id] || 0, ul = id => G.ups[id] || 0, rl = id => G.relics[id] || 0;
function relicSum(type) { let s = 0; RELICS.forEach(r => { if (r.e[0] === type) s += r.e[1] * rl(r.id); }); return s; }

/* ---------- Werte ---------- */
const S = {
  depth: () => UP.kabel.val(ul("kabel")),
  speed: () => UP.motor.val(ul("motor")) * (1 + .08 * sk("t2")) * (1 + relicSum("speed")),
  air: () => UP.luft.val(ul("luft")) * (1 + .1 * sk("t1")) * (1 + relicSum("air")),
  cap: () => UP.netz.val(ul("netz")) + sk("f1") + relicSum("cap"),
  radius: () => UP.greif.val(ul("greif")) * (1 + .08 * sk("f2")) * (1 + relicSum("radius")),
  price: () => UP.markt.val(ul("markt")) * (1 + .12 * sk("h1")) * (1 + relicSum("price")),
  rare: () => (1 + .15 * ul("lampe")) * (1 + relicSum("rare")),
  chest: () => (1 + .3 * sk("h3")) * (1 + relicSum("chest")),
  comboMax: () => 2 + .5 * sk("f3"),
  turbo: () => 1 + sk("t3"),
  pulse: () => (G.level >= 4 ? 1 : 0) + sk("f4"),
  jellyProt: () => .2 * sk("t4"),
};
function upCost(id) { const u = UP[id]; return Math.round(u.base * Math.pow(u.g, ul(id))); }
function fishValue(f) { return f.v * S.price(); }
function lvNeed(L = G.level) { return 40 * Math.pow(1.45, L - 1); }
function droneCost() { return 5000 * Math.pow(CFG.dg, G.drones); }
function droneRate() { return G.drones * G.bestDive * CFG.dr * (1 + .25 * sk("h4")) * (1 + relicSum("drone")); }
function finaleOpen() { return S.depth() >= CFG.finalDepth; }

/* ---------- Tauchgang ---------- */
let D = null; // aktiver Tauchgang
function genWorld(maxD) {
  const obj = [], step = 100 / CFG.density;
  for (let y = 25; y < maxD; y += step * (.6 + rnd() * .8)) {
    const z = ZONES[zoneAt(y)], rw = RARW.map((w, k) => k >= 2 ? w * S.rare() : w), tot = rw.reduce((a, b) => a + b, 0);
    let r = rnd() * tot, k = 0; while (r > rw[k]) { r -= rw[k]; k++; }
    const f = FISH[z.fish[k][0]];
    obj.push({ k: "fish", f, y, x: .08 + rnd() * .84, vx: (rnd() < .5 ? -1 : 1) * (.04 + rnd() * .1) * (1 + k * .25), hit: false });
    if (y > 150 && rnd() < .28) obj.push({ k: "jelly", y: y + step * .5, x: rnd(), vx: (rnd() - .5) * .05, hit: false });
    if (rnd() < CFG.chest * S.chest() * (1 + zoneAt(y) * .4)) obj.push({ k: "chest", y: y + step * .3, x: .1 + rnd() * .8, vx: 0, hit: false });
  }
  if (maxD >= CFG.finalDepth) obj.push({ k: "boss", y: CFG.finalDepth - 40, x: .5, vx: .12, hit: false });
  return obj;
}
function startDive() {
  if (D || G.ended) return null;
  D = { y: 0, x: .5, tx: .5, maxD: S.depth(), air: S.air(), net: [], chests: 0, combo: 0, comboT: -9, t: 0, turbo: S.turbo(), turboT: 0, pulse: S.pulse(), obj: null, done: false, boss: false, newLex: [] };
  D.obj = genWorld(D.maxD);
  fire("diveStart", D); return D;
}
function steer(x) { if (D) D.tx = Math.max(0, Math.min(1, x)); }
function useTurbo() { if (!D || D.turbo <= 0 || D.done) return false; D.turbo--; D.turboT = 3; fire("turbo"); return true; }
function usePulse() {
  if (!D || D.pulse <= 0 || D.done) return false; D.pulse--;
  let n = 0; D.obj.forEach(o => { if (!o.hit && (o.k === "fish" || o.k === "chest") && Math.abs(o.y - D.y) < 60 + D.y * .02) { if (catchObj(o)) n++; } });
  fire("pulse", n); return true;
}
function netFull() { return D.net.length >= S.cap(); }
function catchObj(o) {
  if (o.k === "chest") { o.hit = true; D.chests++; fire("chest", o); return true; }
  if (o.k === "boss") { if (netFull()) return false; o.hit = true; D.boss = true; fire("boss", o); return true; }
  if (netFull()) return false;
  o.hit = true;
  if (D.t - D.comboT < 1.6) D.combo++; else D.combo = 0; D.comboT = D.t;
  const mul = Math.min(S.comboMax(), 1 + .1 * D.combo);
  const isNew = !G.lex[o.f.id] && !D.newLex.includes(o.f.id); if (isNew) D.newLex.push(o.f.id);
  const v = fishValue(o.f) * mul * (isNew ? 1 + 2 * sk("h2") : 1);
  D.net.push({ f: o.f, v, isNew }); fire("catch", o, v, D.combo, isNew); return true;
}
function stepDive(dt) {
  if (!D || D.done) return;
  D.t += dt; D.air -= dt;
  const sp = S.speed() * (D.turboT > 0 ? 4 : 1); if (D.turboT > 0) D.turboT -= dt;
  const y0 = D.y; D.y = Math.min(D.maxD, D.y + sp * dt);
  const dx = D.tx - D.x, mv = 1.6 * dt; D.x += Math.abs(dx) < mv ? dx : Math.sign(dx) * mv;
  const r = S.radius(), win = 4;
  for (const o of D.obj) {
    if (o.hit) continue;
    if (o.y > D.y + 400) break;
    o.x += o.vx * dt; if (o.x < .03 || o.x > .97) { o.vx *= -1; o.x = Math.max(.03, Math.min(.97, o.x)); }
    if (o.y >= y0 - win && o.y <= D.y + win && Math.abs(o.x - D.x) < r * (o.k === "chest" ? 1.3 : o.k === "boss" ? 1.6 : 1)) {
      if (o.k === "jelly") { o.hit = true; if (rnd() >= S.jellyProt() && D.net.length) { const lost = D.net.pop(); fire("jelly", o, lost); } else fire("jelly", o, null); }
      else catchObj(o);
    }
  }
  if (D.y >= D.maxD || D.air <= 0 || D.boss) endDive();
}
function endDive() {
  if (!D || D.done) return null; D.done = true;
  const sum = D.net.reduce((a, b) => a + b.v, 0);
  G.coins += sum; G.coinsTot += sum; G.dives++; G.caught += D.net.length; G.best = Math.max(G.best, D.y); G.bestDive = Math.max(G.bestDive, sum);
  D.newLex.forEach(id => G.lex[id] = 1); D.net.forEach(n => G.lex[n.f.id] = (G.lex[n.f.id] || 0) + (n.isNew ? 0 : 1));
  const xp = D.net.reduce((a, n) => a + 1 + n.f.zone * 2 + n.f.rar, 0) * (1 + relicSum("xp")); gainXp(xp);
  const pearls = D.chests ? addPearls(D.chests * (2 + Math.floor(rnd() * 3))) : 0; G.chestsFound += D.chests;
  const res = { sum, n: D.net.length, depth: D.y, chests: D.chests, pearls, newLex: D.newLex.slice(), boss: D.boss, net: D.net };
  D = null; fire("diveEnd", res);
  if (res.boss) { G.ended = true; fire("end"); }
  return res;
}
function addPearls(n) { G.pearls += n; G.pearlsTot += n; return n; }
function gainXp(x) { G.xp += x; while (G.xp >= lvNeed()) { G.xp -= lvNeed(); G.level++; G.sp++; const p = addPearls(3); fire("level", G.level, p); } }

/* ---------- Oberfläche (Hafen) ---------- */
function buyUp(id) { const u = UP[id]; if (ul(id) >= u.max) return false; if (id === "kabel" && S.depth() >= CFG.finalDepth) return false; const c = upCost(id); if (G.coins < c || D) return false; G.coins -= c; G.ups[id] = ul(id) + 1; fire("up", u); return true; }
function buyDrone() { if (G.level < 3 || G.drones >= 8) return false; const c = droneCost(); if (G.coins < c) return false; G.coins -= c; G.drones++; fire("drone"); return true; }
function skillOk(s) { if (G.sp < 1 || sk(s.id) >= s.max) return false; if (s.req && sk(s.req[0]) < s.req[1]) return false; return true; }
function learn(id) { const s = SK[id]; if (!skillOk(s)) return false; G.sp--; G.skills[id] = sk(id) + 1; fire("skill", s); return true; }
function respec() { if (G.pearls < 10) return false; G.pearls -= 10; G.sp += Object.values(G.skills).reduce((a, b) => a + b, 0); G.skills = {}; return true; }
function rollRar() { G.pityE++; G.pityL++; if (G.pityL >= 35) return 3; const w = [58, 28, 11, 3]; let r = rnd() * 100, k = 0; while (r > w[k]) { r -= w[k]; k++; } if (G.pityE >= 10 && k < 2) k = 2; return k; }
function openChest(n = 1) {
  const cost = n === 10 ? CHEST_COST * 9 : CHEST_COST * n; if (G.pearls < cost) return null; G.pearls -= cost; const res = [];
  for (let i = 0; i < n; i++) { const k = rollRar(); if (k >= 2) G.pityE = 0; if (k === 3) G.pityL = 0; const pool = RELICS.filter(r => r.r === k), r = pool[Math.floor(rnd() * pool.length)]; const l = rl(r.id); let refund = 0; if (l >= RELIC_MAX) { refund = [2, 4, 10, 25][k]; G.pearls += refund; } else G.relics[r.id] = l + 1; G.pulls++; res.push({ r, lvl: rl(r.id), isNew: !l, refund }); }
  fire("chestOpen", res); return res;
}
function update(dt) {
  if (G.ended) return; G.t += dt;
  const dr = droneRate(); if (dr > 0) { const v = dr * dt; G.coins += v; G.coinsTot += v; G.droneAcc += v; }
  if (D) stepDive(dt);
}
function offline() { const away = Math.min((Date.now() - G.last) / 1000, 8 * 3600); if (away < 30 || G.ended) return null; const v = droneRate() * away; if (v <= 0) return null; G.coins += v; G.coinsTot += v; return { away, coins: v }; }
function save() { G.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) {} }
function load() { try { const r = localStorage.getItem(KEY); if (r) G = Object.assign(freshState(), JSON.parse(r)); } catch (e) {} }
function fmt(n) {
  if (!isFinite(n)) return "∞"; n = Math.max(0, n);
  if (n < 1e4) return n < 10 && n % 1 ? n.toLocaleString("de-DE", { maximumFractionDigits: 1 }) : Math.floor(n).toLocaleString("de-DE");
  for (const [v, s] of [[1e18, "Trio."], [1e15, "Brd."], [1e12, "Bio."], [1e9, "Mrd."], [1e6, "Mio."], [1e3, "Tsd."]]) if (n >= v) return (n / v).toLocaleString("de-DE", { maximumFractionDigits: n / v < 100 ? 2 : 1 }) + " " + s;
  return String(Math.floor(n));
}
function fmtM(m) { return m >= 1000 ? (m / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " km" : Math.round(m) + " m"; }
if (typeof module !== "undefined") module.exports = { get G() { return G; }, set G(x) { G = x; }, get D() { return D; }, freshState, update, startDive, steer, useTurbo, usePulse, endDive, buyUp, buyDrone, learn, skillOk, openChest, upCost, droneCost, droneRate, UPS, UP, SKILLS, S, FISH, ZONES, finaleOpen, fmt, fmtM, setRnd: f => rnd = f, HOOK, lvNeed };
