"use strict";
/* =========================================================
   Hölle GmbH – Spiellogik (ohne Grafik, auch im Node-Bot nutzbar)
   ========================================================= */
const CFG = Object.assign({ p0: 20, pg: 2, cm: 100, cg: 1.15, finale: 1e20, gold: 1, un: 25 }, (typeof SIMCFG !== "undefined" && SIMCFG) || {});

/* ---------- Abteilungen (Generatoren) ---------- */
const DEPTS = [
  { id: "imp",      ico: "😈", name: "Kitzel-Teufelchen",         desc: "Kitzeln Sünder an den Füßen. Für immer." ,                 cost: 15 },
  { id: "hotline",  ico: "📞", name: "Ewige Warteschleife",       desc: "„Ihr Anruf ist uns wichtig.“ Seit 1.000 Jahren.",          cost: 170 },
  { id: "lego",     ico: "🧱", name: "Legostein-Teppich",         desc: "Barfuß. Im Dunkeln. Auf ewig.",                            cost: 1900 },
  { id: "lift",     ico: "🎵", name: "Fahrstuhlmusik-Saal",       desc: "Dieselbe Melodie, 24/7, leicht verstimmt.",                cost: 22000 },
  { id: "amt",      ico: "📋", name: "Amt für Formulare",         desc: "Formular 27B fehlt. Bitte ziehen Sie eine Nummer.",        cost: 260000 },
  { id: "lava",     ico: "🌋", name: "Lava-Whirlpool",            desc: "Wellness, aber komplett falsch.",                          cost: 3.2e6 },
  { id: "werbung",  ico: "📺", name: "Unüberspringbare Werbung",  desc: "„Werbung endet in 5 … 4 …“ – nie.",                        cost: 4e7 },
  { id: "grill",    ico: "🍖", name: "Seelen-Grill",              desc: "Jeden Sonntag Grillfest. Jeder Tag ist Sonntag.",          cost: 5.2e8 },
  { id: "moebel",   ico: "🪛", name: "Möbel ohne Schrauben",      desc: "Anleitung nur rückwärts. Eine Schraube fehlt immer.",      cost: 7e9 },
  { id: "steuer",   ico: "🧾", name: "Steuererklärungs-Kerker",   desc: "Jedes Jahr. Ohne Software. Mit Belegen von 1987.",         cost: 1e11 },
];
DEPTS.forEach((d, i) => { d.cost = Math.round(15 * Math.pow(CFG.cm, i)); d.rate = d.cost / (CFG.p0 * Math.pow(CFG.pg, i)); });
const DEPT = Object.fromEntries(DEPTS.map(d => [d.id, d]));
const MILESTONES = [10, 25, 50, 100, 150, 200, 300, 400];

/* ---------- Sünder (Gacha-Karten) ---------- */
const RAR = [
  { id: "c", name: "Gewöhnlich", w: 62, col: "#9aa4b2" },
  { id: "r", name: "Selten",     w: 26, col: "#4aa8ff" },
  { id: "e", name: "Episch",     w: 9,  col: "#b56bff" },
  { id: "l", name: "Legendär",   w: 3,  col: "#ffb020" },
];
const CARDS = [
  { id: "parker",   r: "c", ico: "🚗", name: "Falschparker",                   e: ["dept", "imp", .15] },
  { id: "kino",     r: "c", ico: "🍿", name: "Der Typ, der im Kino redet",     e: ["dept", "hotline", .15] },
  { id: "replyall", r: "c", ico: "📧", name: "„Allen antworten“-Klicker",      e: ["dept", "lego", .15] },
  { id: "sandale",  r: "c", ico: "🧦", name: "Socken-in-Sandalen-Träger",      e: ["dept", "lift", .15] },
  { id: "wagen",    r: "c", ico: "🛒", name: "Einkaufswagen-Stehenlasser",     e: ["dept", "amt", .15] },
  { id: "spoiler",  r: "r", ico: "🎬", name: "Serien-Spoilerer",               e: ["dept", "lava", .2] },
  { id: "laub",     r: "r", ico: "🍂", name: "Laubbläser um 7 Uhr",            e: ["dept", "werbung", .2] },
  { id: "drängler", r: "r", ico: "🏎️", name: "Lichthupen-Drängler",           e: ["dept", "grill", .2] },
  { id: "vordr",    r: "r", ico: "🧍", name: "Vordrängler an der Kasse",       e: ["dept", "moebel", .2] },
  { id: "sprach",   r: "r", ico: "🎙️", name: "5-Minuten-Sprachnachricht",     e: ["dept", "steuer", .2] },
  { id: "influ",    r: "e", ico: "🤳", name: "Influencer mit Ringlicht",       e: ["tap", null, .5] },
  { id: "callboss", r: "e", ico: "🎧", name: "Callcenter-Chef",                e: ["all", null, .08] },
  { id: "steuerb",  r: "e", ico: "💼", name: "Kreativer Steuerberater",        e: ["cost", null, .03] },
  { id: "spammer",  r: "l", ico: "📨", name: "Der allererste Spammer",         e: ["gold", null, .15] },
  { id: "buerokrat",r: "l", ico: "🗂️", name: "Erfinder der Bürokratie",       e: ["all", null, .2] },
  { id: "pakt",     r: "l", ico: "⏳", name: "Kunde mit „nur kurzer Frage“",   e: ["cd", null, .06] },
];
const CARD = Object.fromEntries(CARDS.map(c => [c.id, c]));
const CARD_MAX = 5, PULL_COST = 15;
function cardDesc(c, lvl) {
  const v = c.e[2] * Math.max(1, lvl);
  const p = x => "+" + Math.round(x * 100) + " %";
  switch (c.e[0]) {
    case "dept": return `${DEPT[c.e[1]].name} ${p(v)}`;
    case "tap": return `Peitsche ${p(v)}`;
    case "all": return `Alle Abteilungen ${p(v)}`;
    case "cost": return `Alles ${Math.round(v * 100)} % billiger`;
    case "gold": return `Verirrte Seelen ${p(v)} öfter`;
    case "cd": return `Spezialaktionen ${Math.round(v * 100)} % schneller bereit`;
  }
}

/* ---------- Spezialaktionen ---------- */
const ACTIVES = [
  { id: "feuer",  ico: "🔥", name: "Höllenfeuer",   desc: "Sofort 30 Sekunden deiner Produktion.",                                  cd: 90,  req: () => true, auto: 2e5 },
  { id: "schicht",ico: "⏱️", name: "Doppelschicht", desc: "20 Sekunden lang ×3 Produktion.",                                       cd: 150, req: () => own("lego") > 0, auto: 5e7 },
  { id: "pakt",   ico: "🎲", name: "Teufelspakt",   desc: "Glücksspiel: ×7 für 15 s, ODER sofort 5 Minuten Produktion, ODER Satan lacht dich aus.", cd: 300, req: () => own("amt") > 0, auto: 2e10 },
  { id: "apo",    ico: "☄️", name: "Apokalypse",    desc: "Sofort 10 Minuten Produktion. Der Bildschirm bebt.",                    cd: 900, req: () => own("grill") > 0, auto: 5e12 },
];
const ACT = Object.fromEntries(ACTIVES.map(a => [a.id, a]));

/* ---------- Einmal-Upgrades ---------- */
const UPGRADES = [
  { id: "peitsche",  ico: "🪢", name: "Lederpeitsche",           desc: "Peitsche ×2.",                                       cost: 60,    req: () => G.taps >= 15,           fx: s => s.tapMul *= 2 },
  { id: "dreizack",  ico: "🔱", name: "Dreizack",                desc: "Jeder Hieb +0,5 % deiner Seelen/s.",                 cost: 600,   req: () => has("peitsche"),        fx: s => s.tapPct += .005 },
  { id: "kaffee",    ico: "☕", name: "Kaffee aus Lava",         desc: "Alle Abteilungen +25 %.",                            cost: 3000,  req: () => own("hotline") >= 5,    fx: s => s.all *= 1.25 },
  { id: "wut",       ico: "💢", name: "Wutmanagement-Kurs",      desc: "Raserei lädt doppelt so schnell.",                   cost: 9000,  req: () => G.rageTotal >= 1,       fx: s => s.rageMul *= 2 },
  { id: "kleeblatt", ico: "🍀", name: "Verfluchtes Kleeblatt",   desc: "Verirrte Seelen kommen 30 % öfter.",                 cost: 4e4,   req: () => G.goldCaught >= 2,      fx: s => s.gold *= 1.3 },
  { id: "goldzack",  ico: "✨", name: "Goldener Dreizack",       desc: "Jeder Hieb +1 % deiner Seelen/s.",                   cost: 2e5,   req: () => has("dreizack") && own("lift") >= 5, fx: s => s.tapPct += .01 },
  { id: "teamevent", ico: "🎉", name: "Teambuilding im Fegefeuer",desc: "Alle Abteilungen +50 %.",                           cost: 1.5e6, req: () => own("amt") >= 10,       fx: s => s.all *= 1.5 },
  { id: "schwefel",  ico: "🟡", name: "Schwefel-Mine",           desc: "50 % mehr Schwefel aus allen Quellen.",             cost: 8e6,   req: () => G.pulls >= 5,           fx: s => s.sulfur *= 1.5 },
  { id: "kurz",      ico: "⚡", name: "Kürzere Mittagspause",    desc: "Spezialaktionen 15 % schneller bereit.",             cost: 5e7,   req: () => G.activesUsed >= 10,    fx: s => s.cd *= .85 },
  { id: "berater",   ico: "📈", name: "Unternehmensberater",     desc: "Alle Abteilungen ×2.",                               cost: 8e8,   req: () => own("werbung") >= 10,   fx: s => s.all *= 2 },
  { id: "rage2",     ico: "🌪️", name: "Unendliche Wut",          desc: "Raserei hält doppelt so lang.",                     cost: 3e9,   req: () => has("wut") && G.rageTotal >= 8, fx: s => s.rageLen *= 2 },
  { id: "lobby",     ico: "🏛️", name: "Lobbyarbeit",             desc: "Alles 10 % billiger.",                               cost: 4e10,  req: () => own("grill") >= 10,     fx: s => s.costMul *= .9 },
  { id: "golddz",    ico: "👑", name: "Platin-Dreizack",         desc: "Jeder Hieb +2 % deiner Seelen/s.",                   cost: 2e11,  req: () => has("goldzack") && own("moebel") >= 5, fx: s => s.tapPct += .02 },
  { id: "fusion",    ico: "🤝", name: "Fusion mit dem Fegefeuer",desc: "Alle Abteilungen ×2.",                               cost: 5e12,  req: () => own("steuer") >= 5,     fx: s => s.all *= 2 },
  { id: "kleeblatt2",ico: "☘️", name: "Kleeblatt aus Platin",    desc: "Verirrte Seelen bringen doppelt so viel.",          cost: 2e13,  req: () => has("kleeblatt") && own("steuer") >= 10, fx: s => s.goldVal *= 2 },
];
const UPG = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

/* ---------- Spielstand ---------- */
const KEY = "hoellegmbh1";
function freshState() {
  return { v: 1, souls: 0, total: 0, sulfur: 0, sulfurTotal: 0, own: {}, ups: [], cards: {}, cd: {}, auto: {},
    buffMul: 1, buffUntil: 0, frenzyUntil: 0, rage: 0, rageUntil: 0, rageTotal: 0, taps: 0, activesUsed: 0,
    goldNext: 45, golden: null, goldCaught: 0, pulls: 0, pityE: 0, pityL: 0, quest: 0, claimed: [],
    t: 0, start: Date.now(), last: Date.now(), ended: false, endT: 0, buyN: 1, msClaimed: {}, sound: true };
}
let G = freshState();
const own = id => G.own[id] || 0;
const has = id => G.ups.includes(id);
let ST = null;

function recalc() {
  const s = { tapMul: 1, tapPct: 0, all: 1, dept: {}, rageMul: 1, rageLen: 1, gold: 1, goldVal: 1, sulfur: 1, cd: 1, costMul: 1 };
  DEPTS.forEach(d => s.dept[d.id] = 1);
  G.ups.forEach(u => UPG[u] && UPG[u].fx(s));
  for (const [id, lvl] of Object.entries(G.cards)) {
    const c = CARD[id]; if (!c || !lvl) continue; const v = c.e[2] * lvl;
    if (c.e[0] === "dept") s.dept[c.e[1]] *= 1 + v;
    if (c.e[0] === "tap") s.tapMul *= 1 + v;
    if (c.e[0] === "all") s.all *= 1 + v;
    if (c.e[0] === "cost") s.costMul *= 1 - v;
    if (c.e[0] === "gold") s.gold *= 1 + v;
    if (c.e[0] === "cd") s.cd *= 1 - v;
  }
  ST = s;
}
function msCount(n) { let k = 0; for (const m of MILESTONES) if (n >= m) k++; return k; }
function nextMs(n) { return MILESTONES.find(m => m > n) || null; }
function deptRate(d) { return d.rate * own(d.id) * Math.pow(2, msCount(own(d.id))) * ST.dept[d.id] * ST.all; }
function baseSps() { return DEPTS.reduce((a, d) => a + deptRate(d), 0); }
function buffMul() { let m = 1; if (G.t < G.buffUntil) m *= G.buffMul; if (G.t < G.frenzyUntil) m *= 7; return m; }
function sps() { return baseSps() * buffMul(); }
function rageOn() { return G.t < G.rageUntil; }
function tapValue() { return (1 + baseSps() * ST.tapPct) * ST.tapMul * (rageOn() ? 5 : 1) * (G.t < G.frenzyUntil ? 7 : 1); }
function deptCost(d, n = 1) { const o = own(d.id); let c = 0; for (let i = 0; i < n; i++) c += d.cost * Math.pow(CFG.cg, o + i); return c * ST.costMul; }
function maxAfford(d) { let n = 0, c = 0; const o = own(d.id); while (n < 500) { const nc = d.cost * Math.pow(CFG.cg, o + n) * ST.costMul; if (c + nc > G.souls) break; c += nc; n++; } return n; }
function deptVisible(i) { return i === 0 || own(DEPTS[i - 1].id) >= CFG.un || own(DEPTS[i].id) > 0; }
function deptShown(i) { return i === 0 || own(DEPTS[i - 1].id) > 0 || own(DEPTS[i].id) > 0; }
function upCost(u) { return u.cost * ST.costMul; }
function availUps() { return UPGRADES.filter(u => !has(u.id) && u.req()).sort((a, b) => a.cost - b.cost); }
function actReady(a) { return a.req() && (G.cd[a.id] || 0) <= 0; }
function finaleCost() { return CFG.finale; }
function finaleOpen() { return own("steuer") >= 10; }

/* ---------- Ereignis-Hooks für die Grafik ---------- */
const HOOK = {};
const fire = (k, ...a) => HOOK[k] && HOOK[k](...a);

/* ---------- Aktionen ---------- */
function gain(n) { G.souls += n; G.total += n; }
function addSulfur(n) { n = Math.round(n * ST.sulfur); G.sulfur += n; G.sulfurTotal += n; return n; }
function tap() {
  if (G.ended) return 0;
  G.taps++; const v = tapValue(); gain(v);
  if (!rageOn()) { G.rage = Math.min(1, G.rage + .022 * ST.rageMul); if (G.rage >= 1) { G.rage = 0; G.rageUntil = G.t + 10 * ST.rageLen; G.rageTotal++; fire("rage"); } }
  fire("tap", v); return v;
}
function buyDept(id, n) {
  const d = DEPT[id], i = DEPTS.indexOf(d); if (!deptVisible(i)) return false;
  n = n === "max" ? maxAfford(d) : n; if (n <= 0) return false;
  const c = deptCost(d, n); if (G.souls < c) return false;
  const before = msCount(own(id)); G.souls -= c; G.own[id] = own(id) + n;
  const after = msCount(own(id));
  for (let k = before; k < after; k++) { const s = addSulfur(1 + k); fire("milestone", d, MILESTONES[k], s); }
  recalc(); fire("buy", d, n); return true;
}
function buyUp(id) { const u = UPG[id]; if (!u || has(id) || !u.req() || G.souls < upCost(u)) return false; G.souls -= upCost(u); G.ups.push(id); recalc(); fire("upgrade", u); return true; }
function useActive(id, auto) {
  const a = ACT[id]; if (!actReady(a) || G.ended) return null;
  G.cd[id] = a.cd * ST.cd; G.activesUsed++;
  let res = { kind: "", amount: 0 };
  const base = baseSps();
  if (id === "feuer") { res.amount = base * 30; gain(res.amount); res.kind = "instant"; }
  if (id === "schicht") { G.buffMul = 3; G.buffUntil = G.t + 20; res.kind = "buff"; res.mul = 3; res.len = 20; }
  if (id === "pakt") { const r = rnd(); if (r < .5) { G.buffMul = 7; G.buffUntil = G.t + 15; res.kind = "buff"; res.mul = 7; res.len = 15; } else if (r < .85) { res.amount = base * 300; gain(res.amount); res.kind = "instant"; } else res.kind = "fail"; }
  if (id === "apo") { res.amount = base * 600; gain(res.amount); res.kind = "instant"; }
  fire("active", a, res, auto); return res;
}
function buyAuto(id) { const a = ACT[id]; if (G.auto[id] || !a.req() || G.souls < a.auto * ST.costMul) return false; G.souls -= a.auto * ST.costMul; G.auto[id] = true; fire("auto", a); return true; }
function catchGolden() {
  if (!G.golden) return null; G.golden = null; G.goldCaught++;
  const r = rnd(); let res;
  if (r < .5) { const v = Math.max(50, baseSps() * 120) * ST.goldVal; gain(v); res = { kind: "souls", amount: v }; }
  else if (r < .8) { const s = addSulfur(2 + Math.floor(rnd() * 4)); res = { kind: "sulfur", amount: s }; }
  else { G.frenzyUntil = G.t + 30; res = { kind: "frenzy" }; }
  fire("golden", res); return res;
}
/* Gacha mit Mitleids-Zähler: spätestens jede 10. Ziehung Episch+, jede 40. Legendär */
let rnd = Math.random;
function rollRarity() {
  G.pityE++; G.pityL++;
  if (G.pityL >= 40) return "l";
  let r = rnd() * 100, acc = 0, out = "c";
  for (const x of RAR) { acc += x.w; if (r < acc) { out = x.id; break; } }
  if (G.pityE >= 10 && (out === "c" || out === "r")) out = "e";
  return out;
}
function pull(n = 1) {
  const cost = n === 10 ? PULL_COST * 9 : PULL_COST * n;
  if (G.sulfur < cost) return null;
  G.sulfur -= cost; const res = [];
  for (let i = 0; i < n; i++) {
    const r = rollRarity(); if (r === "e" || r === "l") G.pityE = 0; if (r === "l") G.pityL = 0;
    const pool = CARDS.filter(c => c.r === r); const c = pool[Math.floor(rnd() * pool.length)];
    const lvl = G.cards[c.id] || 0; let refund = 0, isNew = !lvl;
    if (lvl >= CARD_MAX) { refund = { c: 2, r: 4, e: 10, l: 25 }[r]; G.sulfur += refund; } else G.cards[c.id] = lvl + 1;
    G.pulls++; res.push({ card: c, lvl: G.cards[c.id], isNew, refund });
  }
  recalc(); fire("pull", res); return res;
}

/* ---------- Ziele (Quartalsziele) ---------- */
const QUESTS = [];
(function buildQuests() {
  const q = (t, chk, r) => QUESTS.push({ t, chk, r });
  q("Peitsche 25 Mal", () => G.taps >= 25, 5);
  q("Stelle 5 Kitzel-Teufelchen ein", () => own("imp") >= 5, 5);
  q("Benutze Höllenfeuer", () => G.activesUsed >= 1, 5);
  q("Eröffne die Ewige Warteschleife", () => own("hotline") >= 1, 8);
  q("Fange eine verirrte Seele", () => G.goldCaught >= 1, 8);
  q("Erreiche 10 Seelen pro Sekunde", () => baseSps() >= 10, 8);
  q("Ziehe deinen ersten Sünder", () => G.pulls >= 1, 6);
  q("Löse eine Raserei aus", () => G.rageTotal >= 1, 8);
  DEPTS.forEach((d, i) => { if (i >= 2) q(`Eröffne: ${d.name}`, () => own(d.id) >= 1, 8 + i * 2); q(`Besitze 25× ${d.name}`, () => own(d.id) >= 25, 10 + i * 3); });
  [100, 1e3, 1e4, 1e5, 1e6, 1e8, 1e10, 1e12, 1e14, 1e16].forEach((v, i) => q(`Erreiche ${fmt(v)} Seelen pro Sekunde`, () => baseSps() >= v, 10 + i * 3));
  [10, 30, 60, 100].forEach(v => q(`Benutze ${v} Spezialaktionen`, () => G.activesUsed >= v, 12));
  [10, 30, 60].forEach(v => q(`Ziehe ${v} Sünder`, () => G.pulls >= v, 15));
  [5, 15, 30].forEach(v => q(`Fange ${v} verirrte Seelen`, () => G.goldCaught >= v, 15));
  q("Sammle einen legendären Sünder", () => CARDS.some(c => c.r === "l" && G.cards[c.id]), 25);
})();
function openQuests() { return QUESTS.map((q, i) => ({ ...q, i })).filter(q => !G.claimed.includes(q.i)).slice(0, 3); }
function claimQuest(i) { const q = QUESTS[i]; if (!q || G.claimed.includes(i) || !q.chk()) return 0; G.claimed.push(i); const s = addSulfur(q.r); fire("quest", q, s); return s; }

/* ---------- Finale ---------- */
function buyFinale() { if (!finaleOpen() || G.souls < finaleCost() || G.ended) return false; G.souls -= finaleCost(); G.ended = true; G.endT = G.t; fire("end"); return true; }

/* ---------- Takt ---------- */
function update(dt) {
  if (G.ended) return;
  G.t += dt;
  const p = sps() * dt; if (p > 0) gain(p);
  if (!rageOn()) G.rage = Math.max(0, G.rage - .05 * dt);
  ACTIVES.forEach(a => { if (G.cd[a.id] > 0) G.cd[a.id] = Math.max(0, G.cd[a.id] - dt); if (G.auto[a.id] && actReady(a)) useActive(a.id, true); });
  if (G.golden) { G.golden.left -= dt; if (G.golden.left <= 0) { G.golden = null; fire("goldenGone"); } }
  else { G.goldNext -= dt * ST.gold * CFG.gold; if (G.goldNext <= 0) { G.goldNext = 70 + rnd() * 80; G.golden = { left: 9, id: Math.random() }; fire("goldenSpawn"); } }
}
function offline() {
  const away = Math.min((Date.now() - G.last) / 1000, 8 * 3600);
  if (away < 30 || G.ended) return null;
  const v = baseSps() * away * .5; gain(v); // offline nur halbe Leistung, ohne Aktionen
  return { away, souls: v };
}
function save() { G.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) {} }
function load() { try { const r = localStorage.getItem(KEY); if (r) G = Object.assign(freshState(), JSON.parse(r)); } catch (e) {} recalc(); }

/* ---------- Zahlen ---------- */
function fmt(n) {
  if (!isFinite(n)) return "∞"; n = Math.max(0, n);
  if (n < 1e4) return (n < 10 && n % 1 ? n.toLocaleString("de-DE", { maximumFractionDigits: 1 }) : Math.floor(n).toLocaleString("de-DE"));
  const u = [[1e21, "Trd."], [1e18, "Trio."], [1e15, "Brd."], [1e12, "Bio."], [1e9, "Mrd."], [1e6, "Mio."], [1e3, "Tsd."]];
  for (const [v, s] of u) if (n >= v) return (n / v).toLocaleString("de-DE", { maximumFractionDigits: n / v < 100 ? 2 : 1 }) + " " + s;
  return String(Math.floor(n));
}

if (typeof module !== "undefined") module.exports = { get G() { return G; }, set G(x) { G = x; recalc(); }, freshState, recalc, update, tap, buyDept, buyUp, useActive, buyAuto, catchGolden, pull, openQuests, claimQuest, buyFinale, finaleOpen, finaleCost, DEPTS, ACTIVES, UPGRADES, deptCost, maxAfford, deptVisible, availUps, upCost, actReady, baseSps, sps, tapValue, own, has, fmt, setRnd: f => rnd = f, HOOK, CARDS };
