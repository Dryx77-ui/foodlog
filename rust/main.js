"use strict";
/* =========================================================
   Rust and Dust – Welt, Kunden, Oberfläche
   ========================================================= */
const VW = 320, VH = 180, FLOOR = 152;
const $ = s => document.querySelector(s);
const cv = $("#world"), cx = cv.getContext("2d"); cv.width = VW; cv.height = VH; cx.imageSmoothingEnabled = false;

/* ---------- Ton ---------- */
let AC = null; function ac() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} return AC; }
function tone(f, d = .08, type = "square", vol = .03, slide) { if (!G || !G.sound) return; const a = ac(); if (!a) return; try { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d); } catch (e) {} }
const Sfx = {
  click: () => tone(660, .05), screw: () => { tone(900, .04); setTimeout(() => tone(1200, .05), 50); }, found: () => tone(880, .12, "triangle", .04),
  solder: g => tone(g >= 100 ? 1320 : g >= 80 ? 990 : 700, .1, "triangle", .04), miss: () => tone(140, .2, "sawtooth", .04, 90),
  thunk: () => tone(120, .12, "square", .05), scrub: () => tone(300 + Math.random() * 200, .03, "triangle", .015), tick: () => tone(1500, .015, "square", .01),
  cash: () => { [1046, 1318, 1568].forEach((f, i) => setTimeout(() => tone(f, .09, "square", .03), i * 60)); }, bell: () => { tone(1760, .25, "sine", .04); setTimeout(() => tone(1318, .3, "sine", .03), 120); },
  jingle: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .14, "square", .03), i * 90)), bad: () => tone(200, .25, "sawtooth", .03, 120), step: () => tone(90, .02, "square", .01),
};
function vib() {}
function toast(h, cls = "", ms = 2600) { const d = document.createElement("div"); d.className = "toast " + cls; d.innerHTML = h; $("#toasts").appendChild(d); setTimeout(() => d.remove(), ms); }

/* ---------- Welt-Layout ---------- */
const L = {
  door: { x: 4, w: 18 }, sign: { x: 22, y: 78 },
  regal: i => ({ x: 30 + i * 30, y: 92, w: 26, h: 60 }),
  slotPos: s => { const r = Math.floor(s / 3), lv = s % 3, R = L.regal(r); return { x: R.x + R.w / 2, y: R.y + 16 + lv * 19 }; },
  vitrine: { x: 152, y: 98, w: 22, h: 54 }, counter: { x: 180, y: 122, w: 32 }, register: { x: 200, y: 112 }, cashier: 208,
  wall: { x: 218, w: 6 }, phone: { x: 232, y: 96 }, bench: { x: 246, y: 120, w: 48 }, benchSpot: 270, cab: { x: 298, y: 96, w: 18, h: 56 },
};
const SPOTS = { register: 206, bench: 270, phone: 234, cab: 294, sign: 28, vitrine: 163 };

/* ---------- Spieler ---------- */
const P = { x: 120, tx: 120, dir: 1, anim: 0, act: null };
function walkTo(x, fn) { P.tx = Math.max(10, Math.min(312, x)); P.act = fn || null; }
function playerAt(x, tol = 6) { return Math.abs(P.x - x) <= tol; }
function inWorkshop() { return P.x > L.wall.x + 4; }

/* ---------- Kunden ---------- */
let CUST = [], spawnAcc = 0, cidN = 1, dialogOpen = false;
function spawnCustomer(forceIntent, order) {
  const c = order ? CUSTOMERS.find(x => x.id === order.owner) : rollCustomer();
  let intent = forceIntent;
  if (!intent) { const r = Math.random(); intent = r < c.sell * .55 ? "sell" : r < c.sell * .55 + c.repair * .6 ? "repair" : "buy"; if (intent === "buy" && !shelfItems().some(i => !i.res)) intent = Math.random() < .5 ? "sell" : "browse"; }
  CUST.push({ id: cidN++, c, x: -8, tx: 0, dir: 1, anim: 0, intent, state: "enter", visits: 0, slot: -1, item: null, offer: 0, pat: 0, order, bubble: null, bt: 0, mood: 0 });
}
function queue() { return CUST.filter(k => k.state === "queue" || k.state === "toCounter"); }
function queueX(k) { const q = CUST.filter(z => z.state === "queue"); const i = q.indexOf(k); return L.counter.x - 8 - (i < 0 ? q.length : i) * 13; }
function bubble(k, t, s = 2.2) { k.bubble = t; k.bt = s; }
function custThink(k, dt) {
  k.bt -= dt; if (k.bt <= 0) k.bubble = null;
  const walk = sp => { const d = k.tx - k.x; if (Math.abs(d) < 1) { k.x = k.tx; return true; } k.dir = Math.sign(d); k.x += Math.sign(d) * Math.min(Math.abs(d), sp * dt); k.anim += dt * 8; return false; };
  switch (k.state) {
    case "enter": k.tx = 30; if (walk(40)) { if (k.intent === "buy" || k.intent === "browse") pickShelf(k); else { k.state = "toCounter"; } } break;
    case "toShelf": if (walk(38)) { k.state = "look"; k.pat = 1.6; } break;
    case "look": k.pat -= dt; if (k.pat <= 0) decide(k); break;
    case "toCounter": k.tx = queueX(k); if (walk(40)) { k.state = "queue"; k.pat = 28 * k.c.patience * (up("klingel") ? 1.4 : 1); Sfx.bell(); if (k.intent === "sell") bubble(k, "verkaufen?", 3); if (k.intent === "repair") bubble(k, "reparieren?", 3); if (k.intent === "pickup") bubble(k, "abholen", 3); if (k.intent === "haggle") bubble(k, "Rabatt?", 3); } break;
    case "queue": k.tx = queueX(k); walk(40); k.pat -= dt; if (k.pat < 6 && !k.bubble) bubble(k, "...", 1); if (k.pat <= 0) { leave(k, true); } else if (G.ups && sk("b3") && inWorkshop() && k.intent === "buy" && CUST.filter(z => z.state === "queue")[0] === k) { checkout(k, true); } break;
    case "leave": k.tx = -14; if (walk(46)) k.dead = true; break;
  }
}
function pickShelf(k) {
  const av = shelfItems().filter(i => !i.res); if (!av.length || k.visits >= 3) { if (k.visits) bubble(k, pickT(["nix dabei", "schade", "hm."])); k.state = "leave"; return; }
  let it = av.find(i => k.c.likes.includes(i.cat) && Math.random() < .6) || av[Math.floor(Math.random() * av.length)];
  k.item = it; k.visits++; k.tx = L.slotPos(it.slot).x; k.state = "toShelf";
}
function pickT(a) { return a[Math.floor(Math.random() * a.length)]; }
function decide(k) {
  const it = k.item; if (!it || it.loc !== "shelf" || it.res) return pickShelf(k);
  const W = willingness(k.c, it);
  if (it.price <= W) { it.res = k.id; k.intent = "buy"; k.state = "toCounter"; bubble(k, "nehm ich!"); }
  else if (it.price <= W * 1.3 && Math.random() < k.c.haggle + .25) { it.res = k.id; k.intent = "haggle"; k.offer = Math.max(5, Math.round(W / 5) * 5); k.state = "toCounter"; bubble(k, "zu teuer..."); }
  else { bubble(k, pickT(["zu teuer!", "hmm...", "nee"])); pickShelf(k); }
}
function leave(k, angry) { if (k.item && k.item.res === k.id) k.item.res = null; if (angry) { repChange(-1); G.today.lost++; G.stats.lost++; bubble(k, "Frechheit!", 2); Sfx.bad(); if (k.intent === "pickup" && k.order) { k.order.pickT = null; } } k.state = "leave"; }
function updateCustomers(dt) {
  if (G.phase === "open" && !dialogOpen) {
    spawnAcc += dt * custRate(); if (spawnAcc >= 1 && CUST.length < 7) { spawnAcc -= 1; spawnCustomer(); }
    G.items.filter(i => i.order && i.order.due === G.day && i.order.pickT != null && G.clock >= i.order.pickT && !i.order.spawned).forEach(i => { i.order.spawned = true; spawnCustomer("pickup", i.order); CUST[CUST.length - 1].item = i; });
  }
  CUST.forEach(k => custThink(k, dialogOpen ? 0 : dt)); CUST = CUST.filter(k => !k.dead);
}

/* ---------- Kasse / Transaktionen ---------- */
function serveNext() { const k = CUST.filter(z => z.state === "queue")[0]; if (!k) { toast("Gerade niemand an der Kasse."); return; } transaction(k); }
function checkout(k, auto) { const it = k.item; if (!it || it.loc !== "shelf") { leave(k); return; } sellItem(it, it.price); Sfx.cash(); floatText("+" + fmt(it.price) + " €", L.register.x, L.register.y - 10, "#ffd35a"); bubble(k, auto ? "danke!" : pickT(["danke!", "super!", "top!"])); k.item = null; k.state = "leave"; }
function transaction(k) {
  dialogOpen = true; const c = k.c, it = k.item;
  const close = () => { dialogOpen = false; closeOv(); };
  if (k.intent === "buy") { checkout(k); dialogOpen = false; return; }
  if (k.intent === "haggle") {
    ov(`<div class="dh"><img src="${sprImg("c_" + c.id + "", 5) }" class="por"><div><b>${c.name}</b><p>„Würden Sie mir ${it.name} für <b>${fmt(k.offer)} €</b> geben?“<br><small>Dein Preis: ${fmt(it.price)} € · Wert ca. ${fmt(repairedValue(it))} €</small></p></div></div>
      <div class="row"><button class="btn" data-x="ok">Deal: ${fmt(k.offer)} €</button><button class="btn ghost" data-x="mid">Mitte: ${fmt((k.offer + it.price) / 2)} €</button><button class="btn ghost" data-x="no">Nein</button></div>`);
    $("#ov").onclick = e => { const x = e.target.dataset.x; if (!x) return;
      if (x === "ok") { it.price = k.offer; checkout(k); }
      if (x === "mid") { const p = Math.round((k.offer + it.price) / 2); if (Math.random() < haggleChance((p - k.offer) / k.offer)) { it.price = p; checkout(k); } else { bubble(k, "dann nicht."); leave(k); it.res = null; } }
      if (x === "no") { bubble(k, "schade."); it.res = null; k.item = null; k.state = "leave"; }
      $("#ov").onclick = null; close(); };
    return;
  }
  if (k.intent === "sell") {
    if (!k.item) { k.item = randomItem([62, 28, 8, 2]); k.offer = Math.round(brokenValue(k.item) * (.9 + Math.random() * .6) / 5) * 5; }
    const v = brokenValue(it || k.item), item = k.item;
    ov(`<div class="dh"><img src="${sprImg("c_" + c.id, 5)}" class="por"><div><b>${c.name}</b><p>„Ich hab hier ${art(item)} – ${item.name}. Kaputt, aber vielleicht was für Sie? <b>${fmt(k.offer)} €</b>.“</p></div></div>
      <div class="itemCard"><img src="${sprImg(itemSpr(item), 4)}"><div><b>${item.name}</b> <span style="color:${RARITY[item.rar].col}">${RARITY[item.rar].name}</span><br><small>Repariert wert ca. ${fmt(repairedValue(item, 75))} € · Defekte noch unbekannt</small></div></div>
      <div class="row"><button class="btn" data-x="ok" ${G.money < k.offer ? "disabled" : ""}>Kaufen: ${fmt(k.offer)} €</button><button class="btn ghost" data-x="h1">${fmt(k.offer * .85)} €?</button><button class="btn ghost" data-x="h2">${fmt(k.offer * .7)} €?</button><button class="btn ghost" data-x="no">Nein danke</button></div>`);
    $("#ov").onclick = e => { const x = e.target.dataset.x; if (!x || e.target.disabled) return;
      const buy = p => { if (G.money < p) { toast("Nicht genug Geld!"); return false; } buyFromCustomer(item, p); Sfx.cash(); bubble(k, "danke!"); k.item = null; k.state = "leave"; return true; };
      if (x === "ok") buy(k.offer);
      if (x === "h1" || x === "h2") { const pct = x === "h1" ? .15 : .3, p = Math.round(k.offer * (1 - pct)); if (Math.random() < haggleChance(pct) * (1 + c.haggle * .3)) buy(p); else { bubble(k, "nee, dann nicht!"); k.state = "leave"; k.item = null; } }
      if (x === "no") { bubble(k, "schade"); k.state = "leave"; k.item = null; }
      $("#ov").onclick = null; close(); };
    return;
  }
  if (k.intent === "repair") {
    const item = k.item || (k.item = randomItem([80, 18, 2, 0])); const eil = c.id === "pendler"; const fee = Math.round(item.base * RARITY[item.rar].mul * (eil ? .55 : .38) / 5) * 5;
    ov(`<div class="dh"><img src="${sprImg("c_" + c.id, 5)}" class="por"><div><b>${c.name}</b><p>„Können Sie ${art(item)} reparieren? ${eil ? "Ich brauch's <b>heute noch</b>!" : "Ich hol's <b>morgen</b> ab."} Ich zahle <b>${fmt(fee)} €</b>.“</p></div></div>
      <div class="itemCard"><img src="${sprImg(itemSpr(item), 4)}"><div><b>${item.name}</b><br><small>Bezahlt wird bei Abholung. Gute Qualität = volles Geld und mehr Ruf.</small></div></div>
      <div class="row"><button class="btn" data-x="ok">Auftrag annehmen</button><button class="btn ghost" data-x="no">Ablehnen</button></div>`);
    $("#ov").onclick = e => { const x = e.target.dataset.x; if (!x) return;
      if (x === "ok") { item.order = { owner: c.id, fee, due: eil ? G.day : G.day + 1, pickT: eil ? Math.min(DAY_SECONDS - 20, G.clock + 170 + Math.random() * 80) : 60 + Math.random() * 250 }; addItem(item, "bench"); G.stats.orders++; G.today.orders++; bubble(k, "super, danke!"); Sfx.click(); toast(`🔧 Auftrag: ${item.name}<small>Abholung ${eil ? "heute" : "morgen"} · ${fmt(fee)} €</small>`); }
      else bubble(k, "schade");
      k.item = null; k.state = "leave"; $("#ov").onclick = null; close(); };
    return;
  }
  if (k.intent === "pickup") {
    const item = k.item; const ready = item && item.quality != null;
    const pay = ready ? Math.round(item.order.fee * (.6 + .5 * item.quality / 100)) : 0;
    ov(`<div class="dh"><img src="${sprImg("c_" + c.id, 5)}" class="por"><div><b>${c.name}</b><p>${ready ? `„Ist mein ${item.name} fertig?“<br><small>Qualität ${item.quality} % → Bezahlung ${fmt(pay)} €</small>` : `„Wo ist mein ${item ? item.name : "Gerät"}?! Das sollte doch fertig sein!“`}</p></div></div>
      <div class="row">${ready ? `<button class="btn" data-x="ok">Übergeben: +${fmt(pay)} €</button>` : `<button class="btn ghost" data-x="sorry">Entschuldigen (Ruf –)</button>`}</div>`);
    $("#ov").onclick = e => { const x = e.target.dataset.x; if (!x) return;
      if (x === "ok") { removeItem(item); G.money += pay; G.today.revenue += pay; G.stats.revenue += pay; repChange(item.quality >= 80 ? 2.5 : 1); gainXp(8 + pay / 20); Sfx.cash(); bubble(k, item.quality >= 80 ? "wie neu!" : "danke"); floatText("+" + fmt(pay) + " €", L.register.x, L.register.y - 10, "#ffd35a"); }
      else { repChange(-3); bubble(k, "unmöglich!"); if (item) item.order.due = G.day + 1, item.order.spawned = false, item.order.pickT = 120; }
      k.state = "leave"; $("#ov").onclick = null; close(); };
    return;
  }
  dialogOpen = false;
}
const art = it => ({ radio: "ein Radio", konsole: "eine Spielkonsole", fahrrad: "ein Fahrrad", kamera: "eine Kamera", platte: "einen Plattenspieler" }[it.cat] || "etwas");

/* ---------- Effekte ---------- */
const FX = [];
function floatText(t, x, y, col) { FX.push({ t, x, y, col, life: 1.4 }); }

/* ---------- Zeichnen ---------- */
function R(x, y, w, h, c) { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), w, h); }
function drawWorld(dt) {
  const night = G.phase === "closed" && G.evening;
  // Laden-Wand
  R(0, 0, L.wall.x, FLOOR, "#7a5a48"); for (let x = 0; x < L.wall.x; x += 12) R(x, 0, 1, FLOOR, "#6e5040"); R(0, 60, L.wall.x, 3, "#5a4032");
  for (let x = 0; x < L.wall.x; x += 6) R(x, 63, 3, 89, "#6a4a3a");
  // Werkstatt-Wand
  R(L.wall.x, 0, VW - L.wall.x, FLOOR, "#56606a"); for (let y = 8; y < FLOOR; y += 10) R(L.wall.x, y, VW - L.wall.x, 1, "#4a535c"); for (let y = 8, o = 0; y < FLOOR; y += 10, o ^= 1) for (let x = L.wall.x + (o ? 10 : 0); x < VW; x += 20) R(x, y, 1, 10, "#4a535c");
  // Boden
  R(0, FLOOR, VW, VH - FLOOR, "#5a3e2a"); for (let x = 0; x < L.wall.x; x += 16) R(x, FLOOR, 1, VH - FLOOR, "#4a3222"); R(0, FLOOR, VW, 2, "#3a2818"); R(L.wall.x, FLOOR + 2, VW - L.wall.x, VH - FLOOR, "#4a4f55");
  // Zwischenwand mit Durchgang
  R(L.wall.x, 0, L.wall.w, 92, "#3a2a20"); R(L.wall.x - 2, 92, L.wall.w + 4, 3, "#2a1e16");
  // Fenster
  R(60, 14, 70, 36, "#2a1e16"); R(62, 16, 66, 32, night ? "#1a2a4a" : "#9fd3f5"); R(94, 16, 2, 32, "#2a1e16"); R(62, 31, 66, 2, "#2a1e16"); if (night) { R(70, 20, 1, 1, "#fff"); R(110, 24, 1, 1, "#fff"); R(80, 40, 1, 1, "#ffd"); } else { R(64, 40, 28, 6, "#7fb85a"); R(98, 38, 28, 8, "#7fb85a"); }
  // Ladenschild
  R(146, 18, 62, 22, "#2a1e16"); R(148, 20, 58, 18, "#8a5a32"); px("RUST&DUST", 159, 26, "#ffd35a");
  // Tür + Schild
  R(L.door.x, 72, L.door.w, 80, "#4a3222"); R(L.door.x + 2, 74, L.door.w - 4, 76, G.phase === "open" ? "#9fd3f5" : "#3a4a6a"); R(L.door.x + 12, 112, 2, 4, "#ffd35a");
  const sOpen = G.phase === "open"; R(L.sign.x - 9, L.sign.y, 18, 9, sOpen ? "#4fae5c" : "#c43a3a"); px(sOpen ? "AUF" : "ZU", L.sign.x - (sOpen ? 7 : 5), L.sign.y + 2, "#fff"); R(L.sign.x - 1, L.sign.y - 6, 1, 6, "#2a1e16");
  // Regale
  for (let r = 0; r < 1 + up("regal"); r++) { const g = L.regal(r); R(g.x, g.y, g.w, g.h, "#6a4228"); R(g.x + 2, g.y + 2, g.w - 4, g.h - 2, "#4a2e1a"); for (let l = 0; l < 3; l++) R(g.x, g.y + 18 + l * 19, g.w, 3, "#8a5a32"); }
  shelfItems().forEach(it => { const p = L.slotPos(it.slot), s = SPR[itemSpr(it)]; cx.drawImage(s, Math.round(p.x - s.width / 2), Math.round(p.y + 2 - s.height + 2)); R(p.x - 6, p.y + 3, 12, 5, "#f4e9d8"); px(String(it.price).length > 3 ? "€" : String(it.price), p.x - 5, p.y + 4, "#2a1e16", .6); });
  // Vitrine
  const v = L.vitrine; R(v.x, v.y, v.w, v.h, "#3a2a1e"); R(v.x + 2, v.y + 2, v.w - 4, v.h - 6, "rgba(180,220,255,.25)"); vitrineItems().forEach((it, i) => { const s = SPR[itemSpr(it)]; cx.drawImage(s, Math.round(v.x + v.w / 2 - s.width / 2), v.y + 4 + i * 16, s.width, Math.min(s.height, 14)); }); R(v.x + 3, v.y + 3, 2, v.h - 10, "rgba(255,255,255,.35)");
  // Theke + Kasse
  const c = L.counter; R(c.x, c.y, c.w + 6, FLOOR - c.y, "#7a4a28"); R(c.x - 2, c.y, c.w + 10, 4, "#a8703f"); R(c.x + 4, c.y + 10, c.w - 2, 14, "#6a3e20");
  R(L.register.x - 6, L.register.y, 14, 10, "#3a3a3a"); R(L.register.x - 4, L.register.y + 2, 10, 3, "#7fe07f"); R(L.register.x - 6, L.register.y + 8, 14, 2, "#222");
  // Werkstatt: Telefon, Werkbank, Schrank, Lampe
  R(L.phone.x - 4, L.phone.y, 10, 14, "#2a2a2a"); R(L.phone.x - 2, L.phone.y + 2, 6, 4, "#c43a3a"); R(L.phone.x, L.phone.y + 14, 1, 12, "#2a2a2a");
  const b = L.bench; R(b.x, b.y, b.w, 4, "#8a5a32"); R(b.x + 2, b.y + 4, 3, FLOOR - b.y - 4, "#6a4228"); R(b.x + b.w - 5, b.y + 4, 3, FLOOR - b.y - 4, "#6a4228"); R(b.x, b.y - 40, b.w, 30, "#6a5a48"); for (let i = 0; i < 5; i++) R(b.x + 5 + i * 9, b.y - 34, 2, 12 + (i % 2) * 6, "#c0c0c0");
  if (up("licht")) { R(b.x + b.w / 2 - 4, b.y - 48, 8, 4, "#3a3a3a"); cx.fillStyle = "rgba(255,240,170,.18)"; cx.beginPath(); cx.moveTo(b.x + b.w / 2 - 4, b.y - 44); cx.lineTo(b.x - 4, b.y); cx.lineTo(b.x + b.w + 4, b.y); cx.lineTo(b.x + b.w / 2 + 4, b.y - 44); cx.fill(); }
  const bi = G.items.filter(i => i.loc === "bench"); bi.slice(0, 3).forEach((it, i) => { const s = SPR[itemSpr(it)]; cx.drawImage(s, b.x + 2 + i * 15, b.y - s.height, Math.min(s.width, 15), s.height); }); if (bi.length > 3) px("+" + (bi.length - 3), b.x + b.w - 10, b.y - 8, "#ffd35a");
  const k = L.cab; R(k.x, k.y, k.w, k.h, "#5a6a5a"); for (let i = 0; i < 4; i++) { R(k.x + 2, k.y + 2 + i * 13, k.w - 4, 11, "#4a584a"); R(k.x + 7, k.y + 7 + i * 13, 4, 2, "#c0c0c0"); }
  if (sk("b3")) { const s = SPR.apprentice[0]; cx.drawImage(s, L.cashier - 2, FLOOR - 22); }
  // Kunden
  CUST.forEach(k => { const s = SPR["c_" + k.c.id][k.state === "queue" || k.state === "look" ? 0 : 1 + (Math.floor(k.anim) % 2)]; drawSpr(s, k.x, k.dir); if (k.bubble) speech(k.bubble, k.x, FLOOR - 26); if (k.state === "queue") { const f = Math.max(0, k.pat / (28 * k.c.patience * (up("klingel") ? 1.4 : 1))); R(k.x - 6, FLOOR - 30, 12, 2, "#3a2a1e"); R(k.x - 6, FLOOR - 30, 12 * f, 2, f > .4 ? "#6fdc8c" : "#ff6a4a"); } });
  // Spieler
  drawSpr(SPR.player[P.x === P.tx ? 0 : 1 + (Math.floor(P.anim) % 2)], P.x, P.dir);
  // Abend-Abdunklung
  if (night) { cx.fillStyle = "rgba(10,10,40,.28)"; cx.fillRect(0, 0, VW, VH); }
  // Hover
  if (HOV) { cx.strokeStyle = "#ffd35a"; cx.lineWidth = 1; cx.setLineDash([2, 2]); cx.strokeRect(HOV.x + .5, HOV.y + .5, HOV.w, HOV.h); cx.setLineDash([]); px(HOV.label, Math.max(2, Math.min(VW - HOV.label.length * 4 - 2, HOV.x + HOV.w / 2 - HOV.label.length * 2)), Math.max(2, HOV.y - 8), "#ffd35a"); }
  // Texte
  for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.life -= dt; f.y -= 12 * dt; if (f.life <= 0) { FX.splice(i, 1); continue; } px(f.t, f.x - f.t.length * 2, f.y, f.col); }
}
function drawSpr(s, x, dir) { if (dir < 0) { cx.save(); cx.translate(Math.round(x) + 6, 0); cx.scale(-1, 1); cx.drawImage(s, -6, FLOOR - 22); cx.restore(); } else cx.drawImage(s, Math.round(x) - 6, FLOOR - 22); }
function speech(t, x, y) { const w = t.length * 4 + 6; const bx = Math.max(2, Math.min(VW - w - 2, Math.round(x - w / 2))); R(bx, y - 10, w, 9, "#f4e9d8"); R(bx + 1, y - 1, w - 2, 1, "#c8bca8"); R(Math.round(x) - 1, y - 1, 3, 2, "#f4e9d8"); px(t, bx + 3, y - 8, "#2a1e16"); }
/* Mini-Pixelschrift 3×5 */
const FONT = (() => { const d = { A: "7557575", B: "6575756", C: "7444447", D: "6555556", E: "7464447", F: "7464444", G: "7445557", H: "5557555", I: "7222227", J: "1111557", K: "5566655", L: "4444447", M: "5775555", N: "6555555", O: "7555557", P: "7557444", Q: "7555571", R: "7557655", S: "7447117", T: "7222222", U: "5555557", V: "5555552", W: "5555775", X: "5552555", Y: "5557222", Z: "7112447", "0": "7555557", "1": "2622227", "2": "7117447", "3": "7117117", "4": "5557111", "5": "7447117", "6": "7447557", "7": "7111111", "8": "7557557", "9": "7557117", "!": "2222202", "?": "7110202", ".": "0000002", ",": "0000024", "-": "0007000", "+": "0027200", "€": "3464643", ":": "0200200", "/": "1112444", "&": "2525656", " ": "0000000", "%": "5112445" }; return d; })();
function px(t, x, y, col, sc = 1) { cx.fillStyle = col; t = String(t).toUpperCase().replace(/Ä/g, "A").replace(/Ö/g, "O").replace(/Ü/g, "U").replace(/ß/g, "SS"); let ox = x; for (const ch of t) { const g = FONT[ch] || FONT["?"]; for (let r = 0; r < 7; r++) { const bits = parseInt(g[r], 10); for (let b = 0; b < 3; b++) if (bits & (4 >> b)) cx.fillRect(Math.round(ox + b * sc), Math.round(y + r * sc * .72), Math.ceil(sc), Math.ceil(sc * .72)); } ox += 4 * sc; } }

/* ---------- Klick-Ziele ---------- */
let HOV = null;
function targets() {
  const t = [];
  t.push({ x: L.sign.x - 9, y: L.sign.y, w: 18, h: 9, label: G.phase === "open" ? "GEOFFNET" : "LADEN OFFNEN", spot: SPOTS.sign, fn: () => { if (G.phase === "closed") startDay(); else toast("Der Laden schließt um 18:00 Uhr."); } });
  for (let r = 0; r < 1 + up("regal"); r++) { const g = L.regal(r); t.push({ x: g.x, y: g.y, w: g.w, h: g.h, label: "REGAL", spot: g.x + g.w / 2, fn: () => openShelves() }); }
  t.push({ x: L.vitrine.x, y: L.vitrine.y, w: L.vitrine.w, h: L.vitrine.h, label: "VITRINE", spot: SPOTS.vitrine, fn: () => openVitrine() });
  t.push({ x: L.counter.x, y: L.register.y - 4, w: L.counter.w + 6, h: FLOOR - L.register.y + 4, label: "KASSE", spot: SPOTS.register, fn: () => serveNext() });
  t.push({ x: L.phone.x - 6, y: L.phone.y - 2, w: 14, h: 30, label: "TELEFON", spot: SPOTS.phone, fn: () => openPhone() });
  t.push({ x: L.bench.x, y: L.bench.y - 42, w: L.bench.w, h: FLOOR - L.bench.y + 42, label: "WERKBANK", spot: SPOTS.bench, fn: () => openBench() });
  t.push({ x: L.cab.x, y: L.cab.y, w: L.cab.w, h: L.cab.h, label: "TEILESCHRANK", spot: SPOTS.cab, fn: () => openParts() });
  return t;
}
function worldPos(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; }
cv.addEventListener("pointermove", e => { const p = worldPos(e); HOV = targets().find(t => p.x >= t.x && p.x <= t.x + t.w && p.y >= t.y && p.y <= t.y + t.h) || null; cv.style.cursor = HOV ? "pointer" : "default"; });
cv.addEventListener("pointerleave", () => HOV = null);
cv.addEventListener("pointerdown", e => { if ($("#ov").classList.contains("on")) return; ac(); const p = worldPos(e); const t = targets().find(t => p.x >= t.x && p.x <= t.x + t.w && p.y >= t.y && p.y <= t.y + t.h); if (t) walkTo(t.spot, t.fn); else walkTo(p.x); });
const KEYS = {};
document.addEventListener("keydown", e => { if ($("#mini").classList.contains("on")) return; if ($("#ov").classList.contains("on")) { if (e.code === "Escape") closeOv(); return; } KEYS[e.code] = true; if (e.code === "KeyE" || e.code === "Space") { e.preventDefault(); const t = targets().filter(t => Math.abs(t.spot - P.x) < 14).sort((a, b) => Math.abs(a.spot - P.x) - Math.abs(b.spot - P.x))[0]; if (t) t.fn(); } if (e.code === "KeyT") openPhone(); });
document.addEventListener("keyup", e => KEYS[e.code] = false);

/* ---------- Overlays ---------- */
function ov(h, wide) { $("#ov").innerHTML = `<div class="modal ${wide ? "wide" : ""}">${h}</div>`; $("#ov").classList.add("on"); }
function closeOv() { $("#ov").classList.remove("on"); $("#ov").onclick = null; dialogOpen = false; save(); }
document.addEventListener("click", e => { const a = e.target.closest("[data-a]"); if (!a || a.disabled) return; const f = ACT[a.dataset.a]; if (f) { ac(); Sfx.click(); f(a, e); } });
const ACT = {
  close: () => closeOv(),
  repair: a => startRepair(G.items.find(i => i.uid === +a.dataset.id)),
  toShelf: a => { const it = G.items.find(i => i.uid === +a.dataset.id); if (!putOnShelf(it)) toast("Kein freier Regalplatz!"); openBench(); },
  toVit: a => { const it = G.items.find(i => i.uid === +a.dataset.id); if (!putInVitrine(it)) toast("Vitrine voll oder Stück nicht selten genug."); openBench(); },
  fromVit: a => { const it = G.items.find(i => i.uid === +a.dataset.id); it.loc = "bench"; openVitrine(); },
  sellJunk: a => { const it = G.items.find(i => i.uid === +a.dataset.id); const p = Math.round(brokenValue(it) * .5); removeItem(it); G.money += p; toast(`Als Ersatzteil-Spender verkauft: +${fmt(p)} €`); openBench(); },
  price: a => { const it = G.items.find(i => i.uid === +a.dataset.id); it.price = Math.max(1, Math.round(it.price * (1 + +a.dataset.d) / 1) ); openShelves(); },
  priceRec: a => { const it = G.items.find(i => i.uid === +a.dataset.id); it.price = repairedValue(it); openShelves(); },
  unshelf: a => { const it = G.items.find(i => i.uid === +a.dataset.id); if (it.res) return toast("Ein Kunde will das gerade kaufen!"); takeFromShelf(it); openShelves(); },
  shelfAll: () => { G.items.filter(i => i.loc === "bench" && i.quality != null && !i.order && !i.master).forEach(i => putOnShelf(i)); openShelves(); },
  part: a => { if (!buyPart(a.dataset.id, +a.dataset.n || 1)) toast(partCount() >= partCap() ? "Teileschrank voll!" : "Nicht genug Geld!"); else Sfx.cash(); phoneTab("teile"); },
  box: a => { const r = openBox(a.dataset.id); if (!r) toast("Nicht genug Geld!"); else showBox(r); },
  dealer: () => { if (!buyDealer()) toast("Nicht genug Geld!"); else Sfx.jingle(); phoneTab("haendler"); },
  ad: a => { if (!buyAd(a.dataset.id)) toast(G.ad ? "Es läuft schon Werbung." : "Nicht genug Geld!"); else Sfx.jingle(); phoneTab("werbung"); },
  up: a => { if (!buyUp(a.dataset.id)) toast("Nicht genug Geld!"); else Sfx.jingle(); phoneTab("upgrades"); },
  ptab: a => phoneTab(a.dataset.t),
  learn: a => { if (!learn(a.dataset.id)) toast("Nicht möglich."); else Sfx.jingle(); openSkills(); },
  skills: () => openSkills(), phone: () => openPhone(), menu: () => openMenu(),
  master: () => { const it = startMaster(); if (it) { toast("🏆 Meisterstück liegt auf der Werkbank!", "gold", 3500); openBench(); } },
  nextDay: () => closeOv(),
  contest: () => showContest(),
  sound: () => { G.sound = !G.sound; openMenu(); },
  reset: () => ov(`<h2>Alles löschen?</h2><p>Dein Laden und alles darin wird verkauft.</p><div class="row"><button class="btn red" data-a="resetOk">Ja, neu anfangen</button><button class="btn ghost" data-a="close">Abbrechen</button></div>`),
  resetOk: () => { localStorage.removeItem(KEY); fresh(); CUST = []; P.x = P.tx = 120; closeOv(); intro(); },
};

/* ---------- Werkbank & Reparatur ---------- */
function itemRow(it, btns) { const st = it.quality != null ? `<span class="q" style="color:${qCol(it.quality)}">Qualität ${it.quality} %</span>` : `<span class="q">${it.found ? defectsOpen(it).length + " Defekte offen" : it.opened ? "Fehler suchen" : "Kaputt"}</span>`;
  return `<div class="irow"><img src="${sprImg(itemSpr(it), 3)}"><div class="it"><b>${it.name}</b> <span style="color:${RARITY[it.rar].col}">${RARITY[it.rar].name}</span>${it.order ? ` <span class="tag">Auftrag · ${it.order.due === G.day ? "heute" : "morgen"}</span>` : ""}${it.master ? ` <span class="tag gold">Meisterstück</span>` : ""}<br>${st} <small>${it.quality != null ? (it.order ? "" : `· Wert ${fmt(repairedValue(it))} €`) : `· repariert ca. ${fmt(repairedValue(it, 80))} €`}</small></div><div class="ib">${btns}</div></div>`; }
const qCol = q => q >= 90 ? "#ffd35a" : q >= 75 ? "#6fdc8c" : q >= 50 ? "#f4e9d8" : "#ff7a5a";
function openBench() {
  const all = G.items.filter(i => i.loc === "bench"); const broken = all.filter(i => i.quality == null), done = all.filter(i => i.quality != null);
  let h = `<h2>🔧 Werkbank</h2>`;
  if (masterReady()) h += `<div class="hint gold">Alle 4 Meisterstück-Teile beisammen! <button class="btn gold" data-a="master">Meisterstück auf die Werkbank</button></div>`;
  h += `<h3>Zu reparieren (${broken.length})</h3>` + (broken.length ? broken.map(it => itemRow(it, `<button class="btn" data-a="repair" data-id="${it.uid}">Reparieren</button>${!it.order && !it.master ? `<button class="btn ghost sm" data-a="sellJunk" data-id="${it.uid}" title="Für die Hälfte des Schrottwerts loswerden">Schrott</button>` : ""}`)).join("") : `<p class="dim">Nichts zu tun. Kauf Kisten über das Telefon oder warte auf Kunden, die etwas verkaufen.</p>`);
  h += `<h3>Fertig (${done.length})</h3>` + (done.length ? done.map(it => itemRow(it, it.order ? `<span class="dim sm">wartet auf Abholung</span>` : it.master ? `<span class="dim sm">für den Wettbewerb</span>` : `<button class="btn" data-a="toShelf" data-id="${it.uid}">Ins Regal</button>${it.rar >= 2 ? `<button class="btn ghost sm" data-a="toVit" data-id="${it.uid}">Vitrine</button>` : ""}`)).join("") : `<p class="dim">Noch nichts fertig.</p>`);
  h += `<div class="row"><button class="btn ghost" data-a="close">Schließen</button></div>`; ov(h, true);
}
let REP = null;
function startRepair(it) { REP = it; repairScreen(); }
function repairScreen() {
  const it = REP; if (!it) return;
  const steps = []; steps.push({ k: "open", label: "Gehäuse aufschrauben", done: it.opened, game: "screws" }); steps.push({ k: "find", label: "Fehler suchen", done: it.found, game: "find", lock: !it.opened });
  if (it.found) it.defects.forEach((d, i) => steps.push({ k: "d" + i, label: d.label, done: d.done, score: d.score, game: DEFECTS[d.k].game, d, need: d.part && !(G.parts[d.part] > 0) && !d.done }));
  let h = `<div class="rhead"><img src="${sprImg(itemSpr(it), 5)}"><div><h2>${it.name}</h2><span style="color:${RARITY[it.rar].col}">${RARITY[it.rar].name}</span>${it.quality != null ? `<p>Fertig! Qualität <b style="color:${qCol(it.quality)}">${it.quality} %</b></p>` : ""}</div></div><div class="steps">`;
  steps.forEach((s, i) => { const nextIdx = steps.findIndex(x => !x.done && !x.lock); h += `<div class="step ${s.done ? "ok" : ""}"><span>${s.done ? "✔" : "•"}</span><div>${s.label}${s.need ? ` <small class="red">Teil fehlt: ${PARTS[s.d.part].name}</small>` : ""}${s.done && s.score != null && s.k[0] === "d" ? ` <small style="color:${qCol(s.score)}">${s.score} %</small>` : ""}</div>${!s.done && !s.lock ? `<button class="btn ${i === nextIdx ? "" : "ghost"}" data-g="${i}" ${s.need ? "disabled" : ""}>${{ screws: "🔩", find: "🔦", solder: "🔥", swap: "🔄", clean: "🧽", adjust: "⚙️" }[s.game]} Los</button>` : ""}</div>`; });
  if (!it.found && it.opened) h += `<p class="dim">Erst Fehler suchen, dann siehst du die Defekte.</p>`;
  h += `</div><div class="row">${it.quality != null && !it.order && !it.master ? `<button class="btn" data-a="toShelf" data-id="${it.uid}">Ins Regal</button>` : ""}<button class="btn ghost" data-a="close">Zurück</button></div>`;
  ov(h, true);
  $("#ov").onclick = e => { const b = e.target.closest("[data-g]"); if (!b || b.disabled) return; const s = steps[+b.dataset.g]; runMini(s); };
}
function runMini(s) {
  const it = REP; $("#ov").classList.remove("on"); $("#mini").classList.add("on"); dialogOpen = true;
  Mini.start(s.game, it, s.d, score => {
    if (s.k === "open") { it.opened = true; floatMsg("Gehäuse offen!"); }
    else if (s.k === "find") { it.found = true; floatMsg(`${it.defects.length} Defekt${it.defects.length > 1 ? "e" : ""} gefunden`); }
    else finishDefect(it, s.d, score);
    if (s.k[0] === "d") floatMsg(score >= 90 ? "Perfekt!" : score >= 70 ? "Gut!" : score >= 45 ? "Geht so" : "Mist...", qCol(score));
    setTimeout(() => { $("#mini").classList.remove("on"); repairScreen(); }, 650);
  });
}
function floatMsg(t, col = "#ffd35a") { const m = $("#mmsg"); m.textContent = t; m.style.color = col; m.classList.remove("show"); void m.offsetWidth; m.classList.add("show"); }
$("#mclose").onclick = () => { Mini.stop(); $("#mini").classList.remove("on"); repairScreen(); };

/* ---------- Regal, Vitrine, Teile ---------- */
function openShelves() {
  const items = shelfItems().sort((a, b) => a.slot - b.slot); const ready = G.items.filter(i => i.loc === "bench" && i.quality != null && !i.order && !i.master);
  let h = `<h2>🗄️ Regale <small class="dim">${items.length} / ${shelfSlots()} Plätze</small></h2>`;
  h += items.length ? items.map(it => { const v = repairedValue(it); return itemRow(it, `<div class="pr"><button class="btn ghost sm" data-a="price" data-id="${it.uid}" data-d="-.1">−</button><b>${fmt(it.price)} €</b><button class="btn ghost sm" data-a="price" data-id="${it.uid}" data-d=".1">+</button></div><small class="dim">${it.price > v * 1.2 ? "teuer" : it.price < v * .85 ? "günstig" : "fair"} · <a href="#" data-a="priceRec" data-id="${it.uid}">Empfehlung</a></small><button class="btn ghost sm" data-a="unshelf" data-id="${it.uid}">Raus</button>`); }).join("") : `<p class="dim">Die Regale sind leer.</p>`;
  if (ready.length) h += `<div class="hint">${ready.length} fertige Stück(e) auf der Werkbank. <button class="btn" data-a="shelfAll">Alle einräumen</button></div>`;
  h += `<p class="dim sm">Tipp: Höhere Preise bringen mehr Geld, aber Kunden kaufen seltener oder wollen feilschen.</p><div class="row"><button class="btn ghost" data-a="close">Schließen</button></div>`; ov(h, true);
}
function openVitrine() {
  const v = vitrineItems(); let h = `<h2>💎 Sammler-Vitrine <small class="dim">${v.length} / ${vitrineSlots()}</small></h2><p class="dim">Seltene, reparierte Stücke ausstellen statt verkaufen. Jedes Stück: +5 % Kunden, mehr Sammler, jeden Abend etwas Ruf.</p>`;
  h += v.length ? v.map(it => itemRow(it, `<button class="btn ghost sm" data-a="fromVit" data-id="${it.uid}">Rausnehmen</button>`)).join("") : `<p class="dim">Leer. Seltene Stücke (blau/gold) kannst du an der Werkbank hier hineinstellen.</p>`;
  h += `<div class="row"><button class="btn ghost" data-a="close">Schließen</button></div>`; ov(h, true);
}
function openParts() {
  const own = Object.entries(G.parts).filter(([k, n]) => n > 0 && PARTS[k]);
  let h = `<h2>🧰 Teileschrank <small class="dim">${partCount()} / ${partCap()}</small></h2>` + (own.length ? `<div class="pgrid">${own.map(([k, n]) => `<div class="pcell"><img src="${sprImg("p_" + PARTS[k].ico, 4)}"><b>${n}×</b><small>${PARTS[k].name}</small></div>`).join("")}</div>` : `<p class="dim">Leer.</p>`);
  const m = MASTER.parts; h += `<h3>Meisterstück-Teile ${m.filter(p => G.master[p[0]]).length} / 4</h3><div class="pgrid">${m.map(p => `<div class="pcell ${G.master[p[0]] ? "" : "lock"}"><img src="${sprImg("p_" + p[0], 4)}"><small>${G.master[p[0]] ? p[1] : "???"}</small></div>`).join("")}</div>`;
  h += `<div class="row"><button class="btn" data-a="phone">📞 Teile bestellen</button><button class="btn ghost" data-a="close">Schließen</button></div>`; ov(h, true);
}

/* ---------- Telefon (Einkauf, Upgrades, Werbung) ---------- */
let PTAB = "kisten";
function openPhone() { phoneTab(PTAB); }
function phoneTab(t) {
  PTAB = t; const tabs = [["kisten", "📦 Kisten"], ["teile", "🔩 Teile"], ["haendler", "🏺 Händler"], ["upgrades", "🛠️ Upgrades"], ["werbung", "📣 Werbung"]];
  let h = `<h2>📞 Telefon <small class="dim">${fmt(G.money)} €</small></h2><div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${k === t ? "on" : ""}" data-a="ptab" data-t="${k}">${n}</button>`).join("")}</div><div class="pbody">`;
  if (t === "kisten") h += BOXES.map(b => `<div class="irow"><img src="${sprImg("b_" + (b.id === "wuehl" ? "radio_0" : b.id === "dach" ? "konsole_1" : "kamera_3"), 3)}"><div class="it"><b>${b.name}</b><br><small>${b.desc}</small><br><small class="dim">${b.rare.map((w, i) => `<span style="color:${RARITY[i].col}">${Math.round(w / b.rare.reduce((a, c) => a + c, 0) * 100)} %</span>`).join(" · ")}</small></div><div class="ib">${G.level >= b.lv ? `<button class="btn" data-a="box" data-id="${b.id}" ${G.money < b.cost ? "disabled" : ""}>${fmt(b.cost)} €</button>` : `<span class="dim sm">ab Level ${b.lv}</span>`}</div></div>`).join("") + `<p class="dim sm">Gekaufte Kisten landen auf der Werkbank. Freigeschaltet: ${unlockedCats().map(c => CATS[c].name).join(", ")}.</p>`;
  if (t === "teile") { const need = new Set(); CAT_ORDER.filter(c => G.level >= CATS[c].lv).forEach(c => CATS[c].defects.forEach(d => d[0] === "teil" && need.add(d[1]))); h += `<p class="dim sm">Schrank: ${partCount()} / ${partCap()} · Teile kommen sofort.</p>` + [...need].map(k => `<div class="irow"><img src="${sprImg("p_" + PARTS[k].ico, 3)}"><div class="it"><b>${PARTS[k].name}</b><br><small>Im Schrank: ${G.parts[k] || 0}</small></div><div class="ib"><button class="btn" data-a="part" data-id="${k}">${fmt(partCost(k))} €</button><button class="btn ghost sm" data-a="part" data-id="${k}" data-n="5">5× ${fmt(partCost(k) * 5)} €</button></div></div>`).join(""); }
  if (t === "haendler") { const d = G.dealer; h += `<p class="dim">Der Antiquitätenhändler hat jeden Tag ein anderes Angebot.</p>` + (!d ? `<p>Heute schon gekauft. Morgen gibt es Neues.</p>` : d.kind === "part" ? `<div class="irow gold"><img src="${sprImg("p_" + d.part[0], 4)}"><div class="it"><b>${d.part[1]}</b><br><small>Teil für das Meisterstück „${MASTER.name}“!</small></div><div class="ib"><button class="btn gold" data-a="dealer" ${G.money < d.price ? "disabled" : ""}>${fmt(d.price)} €</button></div></div>` : itemRow(d.item, `<button class="btn" data-a="dealer" ${G.money < d.price ? "disabled" : ""}>${fmt(d.price)} €</button>`)); h += `<p class="dim sm">Meisterstück-Teile: ${MASTER.parts.filter(p => G.master[p[0]]).length} / 4. Mal gibt's sie beim Händler, mal in Sammler-Nachlässen.</p>`; }
  if (t === "upgrades") h += UPGRADES.map(u => { const c = upCost(u); return `<div class="irow"><div class="ico">${{ shelf: "🗄️", lamp: "💡", iron: "🔥", ultra: "🫧", drill: "🪛", cab: "🧰", bell: "🔔", win: "🪟" }[u.ico]}</div><div class="it"><b>${u.name}</b> <small class="dim">Stufe ${up(u.id)}/${u.cost.length}</small><br><small>${u.desc}</small></div><div class="ib">${c == null ? `<span class="dim sm">MAX</span>` : `<button class="btn" data-a="up" data-id="${u.id}" ${G.money < c ? "disabled" : ""}>${fmt(c)} €</button>`}</div></div>`; }).join("");
  if (t === "werbung") h += (G.ad ? `<div class="hint">Läuft gerade: ${ADS.find(a => a.id === G.ad.id).name} (noch ${G.ad.days} Tag${G.ad.days > 1 ? "e" : ""})</div>` : "") + ADS.map(a => `<div class="irow"><div class="ico">📣</div><div class="it"><b>${a.name}</b><br><small>${a.desc}</small></div><div class="ib"><button class="btn" data-a="ad" data-id="${a.id}" ${G.money < a.cost || G.ad ? "disabled" : ""}>${fmt(a.cost)} €</button></div></div>`).join("");
  h += `</div><div class="row"><button class="btn ghost" data-a="close">Auflegen</button></div>`; ov(h, true);
}
function showBox(res) {
  let h = `<h2>📦 Kiste geöffnet!</h2><div class="boxrow">`;
  res.forEach((r, i) => { if (r.masterPart) h += `<div class="bcard flip gold" style="animation-delay:${i * .35}s"><img src="${sprImg("p_" + r.masterPart[0], 5)}"><b>${r.masterPart[1]}</b><small>MEISTERSTÜCK-TEIL!</small></div>`; else h += `<div class="bcard flip" style="--rc:${RARITY[r.rar].col};animation-delay:${i * .35}s"><img src="${sprImg(itemSpr(r), 4)}"><b>${r.name}</b><small style="color:${RARITY[r.rar].col}">${RARITY[r.rar].name}</small><small class="dim">bis ${fmt(repairedValue(r, 95))} €</small></div>`; });
  h += `</div><div class="row"><button class="btn" data-a="phone">Weiter einkaufen</button><button class="btn ghost" data-a="close">Zur Werkstatt</button></div>`; ov(h, true);
  res.forEach((r, i) => setTimeout(() => { const rr = r.masterPart ? 3 : r.rar; tone(400 + rr * 200, .12, "square", .03); if (rr >= 2) Sfx.jingle(); }, 300 + i * 350));
}

/* ---------- Skills, Menü ---------- */
function openSkills() {
  let h = `<h2>⭐ Skills <small class="dim">Level ${G.level} · ${G.sp} Punkt${G.sp === 1 ? "" : "e"} frei</small></h2><div class="tree">`;
  BRANCHES.forEach((b, bi) => { h += `<div><h4 style="color:${b.col}">${b.name}</h4>`; SKILLS.filter(s => s.br === bi).forEach(s => { const r = sk(s.id), lock = s.req && sk(s.req[0]) < s.req[1]; h += `<button class="sk ${skillOk(s) ? "can" : ""} ${lock ? "lock" : ""}" data-a="learn" data-id="${s.id}"><b>${s.name}</b><small>${s.d(Math.max(1, r))}</small><span class="pips">${Array.from({ length: s.max }, (_, k) => `<i style="${k < r ? `background:${b.col}` : ""}"></i>`).join("")}</span>${lock ? `<small class="red">braucht ${SKILLS.find(x => x.id === s.req[0]).name} ${s.req[1]}</small>` : ""}</button>`; }); h += `</div>`; });
  h += `</div><div class="row"><button class="btn ghost" data-a="close">Schließen</button></div>`; ov(h, true);
}
function statRows() { return [["Tag", `${Math.min(G.day, FINAL_DAY)} / ${FINAL_DAY}`], ["Verkauft", G.stats.sold], ["Umsatz", fmt(G.stats.revenue) + " €"], ["Repariert", G.stats.repaired], ["Aufträge", G.stats.orders], ["Teuerster Verkauf", fmt(G.stats.best) + " €"], ["Verlorene Kunden", G.stats.lost], ["Ruf", "★".repeat(Math.floor(stars())) + "☆".repeat(5 - Math.floor(stars()))]].map(r => `<div class="stat"><span>${r[0]}</span><b>${r[1]}</b></div>`).join(""); }
function openMenu() { ov(`<h2>📒 Geschäftsbuch</h2>${statRows()}<div class="row"><button class="btn ghost" data-a="sound">${G.sound ? "🔊 Ton an" : "🔇 Ton aus"}</button><button class="btn ghost red" data-a="reset">Neu anfangen</button><button class="btn" data-a="close">Zurück</button></div><p class="dim sm">Steuerung: Klicken = hinlaufen & benutzen · A/D oder ←/→ = laufen · E/Leertaste = benutzen · T = Telefon</p>`); }

/* ---------- Tagesablauf ---------- */
function startDay() { if (!openShop()) return; G.evening = false; Sfx.bell(); toast(`☀️ Tag ${G.day}: Laden ist offen!`); }
function endDay() {
  CUST.forEach(k => { if (k.item && k.item.res === k.id) k.item.res = null; k.state = "leave"; });
  const r = closeShop(); G.evening = true; Sfx.jingle();
  const lvUp = G.level - r.lv0;
  let h = `<h2>🌙 Feierabend – Tag ${r.day}</h2><div class="stat"><span>Verkauft</span><b>${r.sold}</b></div><div class="stat"><span>Einnahmen</span><b class="good">+${fmt(r.revenue)} €</b></div><div class="stat"><span>Ausgaben</span><b class="red">−${fmt(r.spent)} €</b></div><div class="stat"><span>Repariert</span><b>${r.repaired}</b></div><div class="stat"><span>Neue Aufträge</span><b>${r.orders}</b></div><div class="stat"><span>Verlorene Kunden</span><b>${r.lost}</b></div>${lvUp ? `<div class="hint gold">⭐ +${lvUp} Level! Du hast ${G.sp} Skillpunkt(e).</div>` : ""}`;
  if (G.contest) h += `<div class="hint gold">🏆 Morgen ist der große Restaurier-Wettbewerb!</div><div class="row"><button class="btn gold" data-a="contest">Zum Wettbewerb</button></div>`;
  else h += `<p class="dim">${FINAL_DAY - G.day + 1} Tage bis zum Wettbewerb. Jetzt in Ruhe vorbereiten: Kisten, Teile, Upgrades, Skills. Dann das Schild auf „AUF“ drehen.</p><div class="row">${G.sp ? `<button class="btn ghost" data-a="skills">Skills verteilen</button>` : ""}<button class="btn ghost" data-a="phone">📞 Telefon</button><button class="btn" data-a="close">Weiter</button></div>`;
  ov(h); save();
}
function showContest() {
  const e = contestEntry(); const m = G.items.find(i => i.master);
  let h = `<h2>🏆 Großer Restaurier-Wettbewerb</h2><p>Die Jury begutachtet die Stücke. Dein Beitrag: <b>${e.item ? e.item.name : "nichts"}</b>${e.item && e.item.quality != null ? ` (Qualität ${e.item.quality} %)` : ""}.</p>`;
  if (!m || m.quality == null) h += `<p class="red">Ohne fertiges Meisterstück wird es sehr schwer…</p>`;
  h += `<div class="row"><button class="btn gold" id="goC">Ergebnis verkünden</button></div>`; ov(h);
  $("#goC").onclick = () => { const r = runContest(); Sfx.jingle(); let t = `<h2>${r.place === 1 ? "🥇 Du hast gewonnen!" : r.place === 2 ? "🥈 Zweiter Platz!" : r.place === 3 ? "🥉 Dritter Platz" : "Platz " + r.place}</h2><p>${r.place === 1 ? "Die Jury ist sprachlos. Rust and Dust ist die beste Werkstatt des Landes!" : "Knapp daneben – aber dein Laden ist stadtbekannt."}</p>`;
    t += r.board.map((b, i) => `<div class="stat ${b.me ? "me" : ""}"><span>${i + 1}. ${b.name}</span><b>${b.score} Punkte</b></div>`).join("") + `<h3>Deine Bilanz</h3>${statRows()}<div class="row"><button class="btn" data-a="resetOk">Neues Spiel</button><button class="btn ghost" data-a="close">Weiter im Laden stöbern</button></div>`; ov(t); save(); };
}
function intro() { ov(`<h2>🔧 Rust and Dust</h2><p>Du hast dir einen kleinen, verstaubten Laden mit Werkstatt gekauft. Auf der Werkbank liegen zwei kaputte Radios. In <b>${FINAL_DAY} Tagen</b> ist der große <b>Restaurier-Wettbewerb</b>.</p><p><b>So geht's:</b><br>• Klick irgendwohin zum Laufen, klick auf Dinge zum Benutzen.<br>• <b>Werkbank</b> (rechts): reparieren · <b>Regal</b>: verkaufen · <b>Kasse</b>: Kunden bedienen · <b>Telefon</b>: einkaufen.<br>• Bereite dich in Ruhe vor, dann dreh das Schild an der Tür auf <b>AUF</b>.</p><div class="row"><button class="btn" data-a="close">Los geht's!</button></div>`); G.introDone = true; }

/* ---------- HUD & Tipps ---------- */
function hud() {
  $("#hMoney").textContent = fmt(G.money) + " €"; $("#hDay").textContent = `Tag ${Math.min(G.day, FINAL_DAY)}/${FINAL_DAY}`; $("#hClock").textContent = G.phase === "open" ? hourStr() : "geschlossen";
  $("#hClock").className = G.phase === "open" ? "open" : ""; $("#hLv").textContent = "Lv " + G.level; $("#hXp").style.width = (G.xp / lvNeed() * 100) + "%";
  const s = stars(); $("#hRep").textContent = "★".repeat(Math.floor(s)) + "☆".repeat(5 - Math.floor(s)); $("#hSp").hidden = !G.sp; $("#hSp").textContent = G.sp;
  const q = CUST.filter(k => k.state === "queue").length; $("#hQueue").hidden = !q; $("#hQueue").textContent = `🔔 ${q} an der Kasse`;
  $("#hint").textContent = tip();
}
function tip() {
  if (G.finished) return "Der Wettbewerb ist vorbei. Du kannst weiterspielen oder neu anfangen.";
  if (G.stats.repaired === 0) return G.items.some(i => i.opened) ? "Weiter reparieren an der Werkbank!" : "👉 Geh zur WERKBANK (rechts) und reparier ein Radio.";
  if (shelfItems().length === 0 && G.items.some(i => i.loc === "bench" && i.quality != null && !i.order && !i.master)) return "👉 Stell das reparierte Radio ins REGAL (links).";
  if (G.phase === "closed" && G.day === 1) return "👉 Klick auf das Schild „ZU“ an der Tür, um den Laden zu öffnen.";
  if (CUST.some(k => k.state === "queue")) return "🔔 Kundschaft an der KASSE!";
  if (G.phase === "open") return "Der Laden ist offen. Kunden bedienen, nebenbei reparieren.";
  if (!G.items.some(i => i.loc === "bench" && i.quality == null)) return "Nachschub: Über das TELEFON kannst du Kisten mit kaputten Sachen kaufen.";
  return "Vorbereiten: reparieren, einräumen, einkaufen – dann das Schild auf „AUF“ drehen.";
}

/* ---------- Hauptschleife ---------- */
let last = performance.now(), saveT = 0;
function loop(now) {
  const dt = Math.min(.1, (now - last) / 1000) * (window.SPEED || 1); last = now;
  // Spieler
  const kd = (KEYS.KeyA || KEYS.ArrowLeft ? -1 : 0) + (KEYS.KeyD || KEYS.ArrowRight ? 1 : 0);
  if (kd && !dialogOpen) { P.tx = Math.max(10, Math.min(312, P.x + kd * 20)); P.act = null; }
  const d = P.tx - P.x; if (Math.abs(d) > .5) { P.dir = Math.sign(d); P.x += Math.sign(d) * Math.min(Math.abs(d), 70 * dt); P.anim += dt * 9; } else { P.x = P.tx; if (P.act) { const f = P.act; P.act = null; f(); } }
  // Zeit
  if (G.phase === "open" && !dialogOpen) { G.clock += dt; if (G.clock >= DAY_SECONDS) { G.clock = DAY_SECONDS; endDay(); } }
  updateCustomers(dt);
  drawWorld(dt); hud();
  saveT += dt; if (saveT > 6) { saveT = 0; save(); }
  requestAnimationFrame(loop);
}
function fit() { const a = $("#stage"), r = a.getBoundingClientRect(); const s = Math.max(1, Math.floor(Math.min(r.width / VW, r.height / VH) * 2) / 2); cv.style.width = VW * s + "px"; cv.style.height = VH * s + "px"; }
addEventListener("resize", fit);

/* ---------- Hooks ---------- */
HOOK.level = (L, nc) => { Sfx.jingle(); toast(`⭐ Level ${L}! +1 Skillpunkt${nc.length ? `<small>Neu: ${nc.map(c => CATS[c].name).join(", ")} in Kisten & beim Ankauf</small>` : ""}`, "gold", 3500); };
HOOK.repaired = it => { Sfx.jingle(); toast(`✔ ${it.name} repariert!<small>Qualität ${it.quality} %${it.order ? " · Auftrag fertig" : ` · Wert ${fmt(repairedValue(it))} €`}</small>`, it.quality >= 90 ? "gold" : ""); if (it.master) { G.masterDone = true; } };

/* ---------- Start ---------- */
buildAll(); Mini.init(); load(); fit(); P.x = P.tx = 120; G.phase = "closed"; G.clock = 0;
if (!G.introDone) intro(); else if (G.contest && !G.finished) setTimeout(showContest, 300);
requestAnimationFrame(loop);
addEventListener("beforeunload", save);
