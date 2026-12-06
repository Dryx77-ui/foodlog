"use strict";
/* =========================================================
   Der letzte Fisch – Spiellogik (ohne Grafik)
   ========================================================= */
const OCEAN0 = (typeof SIMCFG !== "undefined" && SIMCFG.n0) || 3.5e12;           // Fische im Ozean zu Beginn
const REGEN_K = 0.0004;          // Nachwachsen (logistisch) pro Sekunde
const COST_GROW = 1.15;
const PAYBACK0 = (typeof SIMCFG !== "undefined" && SIMCFG.p0) || 90, PAYBACK_GROW = (typeof SIMCFG !== "undefined" && SIMCFG.pg) || 1.85;

const TIERS = [
  { id: "kollege", ico: "🧑", name: "Angelkollege", desc: "Ein Kumpel mit Klappstuhl und Dosenbier. Angelt neben dir am Steg.", cost: 15, rate: 0 },
  { id: "boot", ico: "🚣", name: "Netzboot", desc: "Ruderboot mit Stellnetz. Nicht mehr ganz so gemütlich.", cost: 160, rate: 0 },
  { id: "boje", ico: "⚡", name: "Schock-Boje", desc: "Lockt Fische mit Licht an und brät sie mit 10.000 Volt.", cost: 2000, rate: 0 },
  { id: "trawler", ico: "🚢", name: "Schlepp-Trawler", desc: "Zieht ein Netz so groß wie ein Fußballfeld über den Grund.", cost: 28000.0, rate: 0 },
  { id: "bomber", ico: "✈️", name: "Wasserbomber", desc: "Wirft Tiefenbomben. Die Fische treiben danach von selbst nach oben.", cost: 400000.0, rate: 0 },
  { id: "sub", ico: "🛥️", name: "Jagd-U-Boot", desc: "Jagt Schwärme in der Tiefe mit Torpedos.", cost: 6000000.0, rate: 0 },
  { id: "mine", ico: "💣", name: "Minenfeld", desc: "Tausende Seeminen. Was vorbeischwimmt, schwimmt nicht weiter.", cost: 90000000.0, rate: 0 },
  { id: "sauger", ico: "🌀", name: "Ozean-Staubsauger", desc: "Saugt ganze Schwärme durch ein Rohr mit 40 m Durchmesser.", cost: 1400000000.0, rate: 0 },
  { id: "fabrik", ico: "🏭", name: "Fabrikschiff-Armada", desc: "Schwimmende Fabriken, die nie anlegen. Fangen, verarbeiten, weiter.", cost: 22000000000.0, rate: 0 },
  { id: "laser", ico: "🛰️", name: "Orbital-Laser", desc: "Kocht das Meer aus dem Weltall. Abendessen für Milliarden.", cost: 360000000000.0, rate: 0 },
  { id: "pumpe", ico: "🕳️", name: "Ozean-Abpumpstation", desc: "Pumpt das Meer einfach ab. Was übrig bleibt, wird aufgesammelt.", cost: 6000000000000.0, rate: 0 },
  { id: "loch", ico: "⚫", name: "Schwarzes-Loch-Generator", desc: "Ein kleines schwarzes Loch über dem Pazifik. Was soll schon passieren?", cost: 110000000000000.0, rate: 0 },
];
TIERS.forEach((t, i) => t.rate = t.cost / (PAYBACK0 * Math.pow(PAYBACK_GROW, i)));
// Wie stark eine Maschine darunter leidet, dass es weniger Fische gibt (1 = voll, 0 = gar nicht)
const DENSITY = { kollege: 3, boot: 2.6, boje: 2.2, trawler: 2, bomber: 1.7, sub: 1.5, mine: 1.3, sauger: 1.1, fabrik: .9, laser: .6, pumpe: .2, loch: 0 };
TIERS.forEach(t => t.dens = DENSITY[t.id]);
const TIER = Object.fromEntries(TIERS.map(t => [t.id, t]));
// Freischaltung: von der vorigen Stufe 5 Stück besitzen
const UNLOCK_NEED = 5;

// Verdopplungs-Upgrades pro Maschine (ab Besitz x)
const UP_STEPS = [[1, 10], [10, 120], [25, 2500], [50, 6e4], [100, 3e6]];
const UP_NAMES = {
  kollege: ["Klappstühle", "Kühlbox voller Bier", "Dynamit-Köder", "Kollegen ohne Gewissen", "Angel-Gewerkschaft"],
  boot: ["Engmaschige Netze", "Außenbordmotoren", "Treibnetze (verboten)", "Netze aus Stahlseil", "Nachtschicht mit Flutlicht"],
  boje: ["Stärkere Akkus", "Lockduft „Wurm Deluxe“", "Starkstromkabel vom AKW", "Blitzableiter rückwärts", "Gewitter auf Knopfdruck"],
  trawler: ["Breitere Netze", "Grundschleppnetze", "Doppelte Flotte", "Netze bis zum Meeresboden", "Netze bis UNTER den Meeresboden"],
  bomber: ["Größere Bombenschächte", "Napalm-Beimischung", "Tag-und-Nacht-Einsätze", "Strategische Bomberstaffeln", "Teppichbombardement"],
  sub: ["Zielsuchende Torpedos", "Sonar der Marine", "Atomantrieb", "Schwarm-Torpedos", "Torpedos, die Torpedos abfeuern"],
  mine: ["Magnetminen", "Minen mit Ködern", "Kettenreaktion", "Treibminen in allen Strömungen", "Das ganze Meer ist eine Mine"],
  sauger: ["Turbo-Düse", "Zweites Rohr", "Saugkraft Stufe 11", "Rohre bis in die Tiefsee", "Der Sauger saugt auch Sauger"],
  fabrik: ["Fließbänder", "Roboterfilets", "Schiffe bauen Schiffe", "Schwimmende Megacity", "Fabrik-Kontinent"],
  laser: ["Fokuslinsen", "Zweiter Satellit", "Satellitenschwarm", "Dauerfeuer", "Die Sonne als Laser"],
  pumpe: ["Größere Pumpen", "Pumpen ins All", "Meeresboden-Bohrung", "Kontinentalpumpe", "Das Meer verdampfen"],
  loch: ["Stabilisierung (fast)", "Ereignishorizont-Netz", "Zweites schwarzes Loch", "Gravitationsangel", "Raum-Zeit-Reuse"],
};
// Projekte: einmalig, verändern Spielregeln
const PROJECTS = [
  // Angel (Handarbeit)
  { id: "carbon", ico: "🎣", name: "Carbon-Angel", desc: "Jeder Tipp fängt doppelt so viel.", cost: 40, req: () => true, fx: s => s.tapMul *= 2 },
  { id: "rolle", ico: "⚙️", name: "Elektro-Rolle", desc: "Deine Angel holt von selbst ein: 2 Tipps pro Sekunde automatisch.", cost: 300, req: () => G.catchTotal >= 100, fx: s => s.autoTap += 2 },
  { id: "drilling", ico: "🪝", name: "Drillingshaken ×10", desc: "Jeder Tipp fängt dreimal so viel.", cost: 2500, req: () => has("carbon"), fx: s => s.tapMul *= 3 },
  { id: "sonarangel", ico: "📡", name: "Sonar-Angel", desc: "Jeder Tipp fängt zusätzlich 2 % deiner Fische pro Sekunde.", cost: 25000, req: () => has("drilling"), fx: s => s.tapPct += .02 },
  { id: "harpune", ico: "🔱", name: "Harpunenkanone", desc: "Jeder Tipp +5 % deiner Fische pro Sekunde, Automatik 5 Tipps/s.", cost: 8e5, req: () => has("sonarangel"), fx: s => { s.tapPct += .05; s.autoTap += 3; } },
  { id: "raketenhaken", ico: "🚀", name: "Raketenhaken", desc: "Jeder Tipp +15 % deiner Fische pro Sekunde, Automatik 15 Tipps/s.", cost: 5e8, req: () => has("harpune"), fx: s => { s.tapPct += .15; s.autoTap += 10; } },
  // Verarbeitung (Fisch → Geld)
  { id: "raeucherei", ico: "🔥", name: "Räucherei", desc: "Geräucherter Fisch bringt 30 % mehr.", cost: 500, req: () => G.catchTotal >= 200, fx: s => s.price *= 1.3 },
  { id: "konserven", ico: "🥫", name: "Konservenfabrik", desc: "Alles in die Dose. 50 % mehr pro Fisch.", cost: 40000, req: () => has("raeucherei"), fx: s => s.price *= 1.5 },
  { id: "fischmehl", ico: "🏭", name: "Fischmehlwerk", desc: "Was nicht in die Dose passt, wird Tierfutter. 50 % mehr pro Fisch.", cost: 5e6, req: () => has("konserven"), fx: s => s.price *= 1.5 },
  { id: "biodiesel", ico: "🛢️", name: "Biodiesel-Raffinerie", desc: "Fischöl als Treibstoff für deine Flotte. 50 % mehr pro Fisch, alle Maschinen +25 %.", cost: 1e9, req: () => has("fischmehl") && own("trawler") >= 10, fx: s => { s.price *= 1.5; s.allMul *= 1.25; } },
  { id: "boerse", ico: "📈", name: "Fisch-Börse", desc: "Du spekulierst mit dem Aussterben. Doppelter Preis.", cost: 2e11, req: () => has("biodiesel"), fx: s => s.price *= 2 },
  { id: "monopol", ico: "👑", name: "Weltmonopol", desc: "Dir gehört aller Fisch der Welt. Doppelter Preis.", cost: 5e13, req: () => has("boerse") && depl() > .5, fx: s => s.price *= 2 },
  // Nachwachsen stoppen
  { id: "laich", ico: "☠️", name: "Laichgründe vergiften", desc: "Der Ozean wächst nur noch halb so schnell nach.", cost: 5e7, req: () => depl() > .02, fx: s => s.regen *= .5 },
  { id: "korallen", ico: "🪸", name: "Korallenriffe sprengen", desc: "Keine Kinderstube mehr. Nachwachsen noch mal halbiert.", cost: 3e10, req: () => has("laich"), fx: s => s.regen *= .5 },
  { id: "virus", ico: "🧬", name: "Fisch-Virus", desc: "Ein Labor-Virus macht alle Fische unfruchtbar. Kein Nachwachsen mehr.", cost: 2e13, req: () => has("korallen") && depl() > .6, fx: s => s.regen = 0 },
  // Synergien
  { id: "lockboje", ico: "💡", name: "Lockboje + Netz", desc: "Netzboote fangen +2 % pro Schock-Boje.", cost: 2e4, req: () => own("boje") >= 10, fx: s => s.syn.boot = ["boje", .02] },
  { id: "bombenradar", ico: "🎯", name: "U-Boot-Zielerfassung", desc: "Wasserbomber +2 % pro Jagd-U-Boot.", cost: 2e7, req: () => own("sub") >= 10, fx: s => s.syn.bomber = ["sub", .02] },
  { id: "minenfischer", ico: "🧲", name: "Minen-Trawler", desc: "Trawler +3 % pro Minenfeld.", cost: 4e9, req: () => own("mine") >= 10, fx: s => s.syn.trawler = ["mine", .03] },
  { id: "laserpumpe", ico: "🔆", name: "Laser-Verdampfung", desc: "Abpumpstationen +2 % pro Orbital-Laser.", cost: 1e14, req: () => own("laser") >= 25, fx: s => s.syn.pumpe = ["laser", .02] },
  { id: "kollegenarmee", ico: "🪖", name: "Angler-Armee", desc: "Angelkollegen +1 % pro Maschine, die du insgesamt besitzt.", cost: 1e6, req: () => own("kollege") >= 50, fx: s => s.syn.kollege = ["*", .01] },
];
const PROJ = Object.fromEntries(PROJECTS.map(p => [p.id, p]));
// Aktive Fähigkeiten
const ABILITIES = [
  { id: "schock", ico: "⚡", name: "Schockwelle", desc: "Alle Bojen gleichzeitig: fängt sofort 30 Sekunden deiner Produktion.", req: "boje", cd: 45, sec: 30, autoCost: 5e5 },
  { id: "bombe", ico: "💣", name: "Wasserbombe", desc: "Ein Bomber wirft eine riesige Tiefenbombe: 3 Minuten Produktion auf einen Schlag.", req: "bomber", cd: 150, sec: 180, autoCost: 5e8 },
  { id: "torpedo", ico: "🚀", name: "Torpedo-Salve", desc: "Alle U-Boote feuern: 6 Minuten Produktion.", req: "sub", cd: 300, sec: 360, autoCost: 2e10 },
  { id: "orbital", ico: "☄️", name: "Orbitalschlag", desc: "Vernichtet sofort 1 % aller Fische, die noch im Ozean sind.", req: "laser", cd: 600, pct: .01, autoCost: 5e14 },
];

/* ---------- Spielstand ---------- */
const KEY = "letzterfisch1";
function freshState() { return { v: 1, ocean: OCEAN0, money: 0, catchTotal: 0, moneyTotal: 0, own: {}, ups: [], proj: [], cd: {}, auto: {}, start: Date.now(), last: Date.now(), taps: 0, bombs: 0, ended: false, endTime: 0, lastFishPhase: false, buyN: 1 }; }
let G = freshState();
function loadState() { try { const r = localStorage.getItem(KEY); if (r) G = Object.assign(freshState(), JSON.parse(r)); } catch (e) {} recalc(); }
function saveState() { G.last = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) {} }
const own = id => G.own[id] || 0;
const has = id => G.proj.includes(id);
const depl = () => 1 - G.ocean / OCEAN0;

/* ---------- Abgeleitete Werte ---------- */
let ST = null;
function recalc() {
  const s = { tapMul: 1, tapPct: 0, autoTap: 0, price: 1, regen: REGEN_K, allMul: 1, syn: {}, mul: {} };
  TIERS.forEach(t => s.mul[t.id] = 1);
  G.ups.forEach(u => { const [tid] = u.split(":"); s.mul[tid] *= 2; });
  G.proj.forEach(p => PROJ[p] && PROJ[p].fx(s));
  ST = s;
}
function tierRate(t) {
  let m = ST.mul[t.id] * ST.allMul;
  const sy = ST.syn[t.id];
  if (sy) { const n = sy[0] === "*" ? TIERS.reduce((a, x) => a + own(x.id), 0) : own(sy[0]); m *= 1 + n * sy[1]; }
  return t.rate * m * own(t.id) * densityEff(t.dens);
}
// Fangquote: Bei wenig Fischen finden Angeln und Netze kaum noch etwas
function densityEff(p) { return Math.pow(Math.max(G.ocean, 1) / OCEAN0, p); }
function prodRate() { return TIERS.reduce((a, t) => a + tierRate(t), 0); }
function tapValue() { return (ST.tapMul + prodRate() * ST.tapPct) * densityEff(1); }
function catchRate() { return prodRate() + ST.autoTap * tapValue(); }
// Preis pro Fisch: steigt, je seltener Fische werden
function fishPrice() { return ST.price * (1 + 4 * Math.pow(depl(), 2)); }
function regenRate() { const N = G.ocean; return ST.regen * N * (1 - N / OCEAN0); }
function tierCost(t, n = 1) { const o = own(t.id); let c = 0; for (let i = 0; i < n; i++) c += t.cost * Math.pow(COST_GROW, o + i); return c; }
function maxAfford(t) { let n = 0, c = 0; const o = own(t.id); while (n < 1000) { const nc = t.cost * Math.pow(COST_GROW, o + n); if (c + nc > G.money) break; c += nc; n++; } return n; }
function tierUnlocked(i) { return i === 0 || own(TIERS[i - 1].id) >= UNLOCK_NEED || own(TIERS[i].id) > 0; }
function availableUps() {
  const out = [];
  TIERS.forEach(t => UP_STEPS.forEach(([n, f], i) => { const id = `${t.id}:${i}`; if (own(t.id) >= n && !G.ups.includes(id)) out.push({ id, tier: t, name: UP_NAMES[t.id][i], cost: t.cost * f, desc: `${t.name} fangen doppelt so viel.` }); }));
  PROJECTS.forEach(p => { if (!has(p.id) && p.req()) out.push({ id: "p:" + p.id, proj: p, name: p.name, cost: p.cost, desc: p.desc, ico: p.ico }); });
  return out.sort((a, b) => a.cost - b.cost);
}
function abilityReady(a) { return own(a.req) > 0 && (G.cd[a.id] || 0) <= 0; }

/* ---------- Aktionen ---------- */
const HOOKS = { onCatch: null, onAbility: null, onEnd: null };
function catchFish(n, src) {
  if (G.ended) return 0;
  // Der allerletzte Fisch kann nur von Hand gefangen werden
  const floor = src === "tap" ? 0 : 1;
  const take = Math.max(0, Math.min(n, G.ocean - floor));
  G.ocean -= take; G.catchTotal += take;
  const earn = take * fishPrice(); G.money += earn; G.moneyTotal += earn;
  if (G.ocean <= 1 && src !== "tap") G.lastFishPhase = true;
  if (G.ocean <= 0) { G.ocean = 0; G.ended = true; G.endTime = Date.now(); HOOKS.onEnd && HOOKS.onEnd(); }
  return take;
}
function doTap() { G.taps++; const v = G.lastFishPhase ? 1 : tapValue(); const got = catchFish(v, "tap"); HOOKS.onCatch && HOOKS.onCatch(got, "tap"); return got; }
function buyTier(id, n) {
  const t = TIER[id], i = TIERS.indexOf(t); if (!tierUnlocked(i)) return false;
  n = n === "max" ? maxAfford(t) : n; if (n <= 0) return false;
  const c = tierCost(t, n); if (G.money < c) return false;
  G.money -= c; G.own[id] = own(id) + n; recalc(); return true;
}
function buyUp(uid) {
  const u = availableUps().find(x => x.id === uid); if (!u || G.money < u.cost) return false;
  G.money -= u.cost; if (u.proj) G.proj.push(u.proj.id); else G.ups.push(u.id); recalc(); return true;
}
function useAbility(id, auto) {
  const a = ABILITIES.find(x => x.id === id); if (!abilityReady(a)) return 0;
  G.cd[id] = a.cd; G.bombs++;
  const n = a.pct ? G.ocean * a.pct : catchRate() * a.sec;
  const got = catchFish(n, "ability"); HOOKS.onAbility && HOOKS.onAbility(a, got, auto); return got;
}
function buyAuto(id) { const a = ABILITIES.find(x => x.id === id); if (G.auto[id] || G.money < a.autoCost) return false; G.money -= a.autoCost; G.auto[id] = true; return true; }

/* ---------- Spiel-Takt ---------- */
function update(dt) {
  if (G.ended) return;
  // Nachwachsen
  G.ocean = Math.min(OCEAN0, G.ocean + regenRate() * dt);
  if (G.lastFishPhase) G.ocean = Math.min(G.ocean, 1);
  // Fangen
  const n = catchRate() * dt; const got = catchFish(n, "auto");
  HOOKS.onCatch && got > 0 && HOOKS.onCatch(got, "auto");
  // Abklingzeiten & Autopilot
  ABILITIES.forEach(a => { if (G.cd[a.id] > 0) G.cd[a.id] = Math.max(0, G.cd[a.id] - dt); if (G.auto[a.id] && abilityReady(a)) useAbility(a.id, true); });
}
// Offline: in groben Schritten nachrechnen (max. 8 Std.)
function offlineProgress() {
  const away = Math.min((Date.now() - G.last) / 1000, 8 * 3600);
  if (away < 30 || G.ended) return null;
  const m0 = G.money, f0 = G.catchTotal, steps = Math.min(400, Math.ceil(away / 10)), dt = away / steps;
  const save = HOOKS.onCatch, sa = HOOKS.onAbility; HOOKS.onCatch = null; HOOKS.onAbility = null;
  for (let i = 0; i < steps; i++) update(dt);
  HOOKS.onCatch = save; HOOKS.onAbility = sa;
  return { away, money: G.money - m0, fish: G.catchTotal - f0 };
}
if (typeof module !== "undefined") module.exports = { G: () => G, setG: x => { G = x; recalc(); }, freshState, recalc, update, doTap, buyTier, buyUp, useAbility, buyAuto, availableUps, TIERS, ABILITIES, tierCost, catchRate, prodRate, regenRate, fishPrice, tierUnlocked, depl, own, has, maxAfford };
