"use strict";
/* =========================================================
   Rust and Dust – Pixel-Sprites (alle selbst gezeichnet, per Code)
   ========================================================= */
const SPR = {};
function mk(w, h, fn) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); const p = (a, b, ww, hh, col) => { x.fillStyle = col; x.fillRect(a, b, ww, hh); }; fn(p, x); return c; }
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255; r = Math.max(0, Math.min(255, r * f)); g = Math.max(0, Math.min(255, g * f)); b = Math.max(0, Math.min(255, b * f)); return "#" + ((1 << 24) + (r << 16) + (g << 8) + (b | 0)).toString(16).slice(1); }

/* ---------- Figuren (12×22) ---------- */
function person(look, frame, apron) {
  return mk(12, 22, p => {
    const skin = look.skin || "#f0c49a";
    // Beine
    const L = look.legs, sh = "#2a2420";
    if (frame === 1) { p(3, 16, 2, 5, L); p(7, 15, 2, 5, L); p(2, 21, 3, 1, sh); p(7, 20, 3, 1, sh); }
    else if (frame === 2) { p(3, 15, 2, 5, L); p(7, 16, 2, 5, L); p(3, 20, 3, 1, sh); p(6, 21, 3, 1, sh); }
    else { p(3, 16, 2, 5, L); p(7, 16, 2, 5, L); p(3, 21, 3, 1, sh); p(7, 21, 3, 1, sh); }
    // Körper
    p(2, 9, 8, 8, look.top); p(2, 9, 8, 1, shade(look.top, 1.15)); p(1, 10, 1, 5, look.top); p(10, 10, 1, 5, look.top);
    p(1, 15, 1, 1, skin); p(10, 15, 1, 1, skin);
    if (apron) { p(3, 11, 6, 6, "#8a5a32"); p(3, 11, 6, 1, "#a8703f"); p(5, 13, 2, 1, "#c79a5a"); }
    // Kopf
    p(3, 2, 6, 7, skin); p(4, 8, 4, 1, shade(skin, .9));
    p(7, 4, 1, 1, "#2a1a14"); p(4, 4, 1, 1, "#2a1a14"); p(5, 6, 2, 1, shade(skin, .8));
    if (look.hair) { p(3, 1, 6, 2, look.hair); p(2, 2, 1, 4, look.hair); p(9, 2, 1, 2, look.hair); }
    if (look.hat) { p(2, 0, 8, 2, look.hat); p(2, 2, 9, 1, shade(look.hat, .8)); }
    if (look.extra === "glasses") { p(3, 4, 2, 1, "#222"); p(6, 4, 2, 1, "#222"); p(5, 4, 1, 1, "#555"); }
    if (look.extra === "bag") { p(9, 11, 3, 4, "#6a4a2a"); p(10, 10, 1, 1, "#6a4a2a"); }
    if (look.extra === "cane") { p(11, 12, 1, 9, "#5a3a22"); p(10, 12, 1, 1, "#5a3a22"); }
  });
}
const PLAYER_LOOK = { hair: "#7a4a22", top: "#3f6fb0", legs: "#3a3a52", hat: null, extra: null };
function buildPeople() {
  SPR.player = [0, 1, 2].map(f => person(PLAYER_LOOK, f, true));
  SPR.apprentice = [0, 1, 2].map(f => person({ hair: "#d0a050", top: "#c0503a", legs: "#3a3a52" }, f, true));
  CUSTOMERS.forEach(c => SPR["c_" + c.id] = [0, 1, 2].map(f => person(c.look, f, false)));
}

/* ---------- Gegenstände ---------- */
// Jede Kategorie hat 4 Modelle; Farbe variiert pro Modell
const ITEM_COL = { radio: ["#c4513b", "#5fa3d9", "#8a5a32", "#3a4a3a"], konsole: ["#9a9aa8", "#4a4a5a", "#d8c27a", "#7a4fa0"], fahrrad: ["#c43a3a", "#3a7ac4", "#4fae5c", "#d18b2a"], kamera: ["#2a2a2a", "#4a4a4a", "#e8e0d0", "#6a4a32"], platte: ["#8a5a32", "#2a2a2a", "#4a4a5a", "#b0c8d8"], master: ["#7a4a22", "#7a4a22", "#7a4a22", "#7a4a22"] };
function itemSprite(cat, model, broken) {
  const col = ITEM_COL[cat][model % 4], d = shade(col, .7), l = shade(col, 1.25);
  const S = {
    radio: [18, 13, p => { p(1, 3, 16, 10, col); p(1, 3, 16, 1, l); p(1, 12, 16, 1, d); p(3, 5, 6, 6, "#e8dcc0"); for (let i = 0; i < 3; i++) p(4, 6 + i * 2, 4, 1, "#9a8a70"); p(11, 5, 5, 2, "#f2e6a0"); p(12, 6, 1, 1, "#c43a3a"); p(11, 9, 2, 2, "#2a2a2a"); p(14, 9, 2, 2, "#2a2a2a"); p(4, 0, 1, 3, "#888"); p(4, 1, 9, 1, "#888"); p(12, 0, 1, 3, "#888"); }],
    konsole: [18, 11, p => { p(1, 2, 16, 8, col); p(1, 2, 16, 1, l); p(1, 9, 16, 1, d); p(5, 3, 8, 5, "#2a3a2a"); p(6, 4, 6, 3, "#7ab87a"); p(2, 5, 2, 1, "#2a2a2a"); p(2, 4, 1, 3, "#2a2a2a"); p(14, 4, 1, 1, "#c43a3a"); p(15, 6, 1, 1, "#3a7ac4"); }],
    fahrrad: [24, 15, p => { const W = "#2a2a2a"; [[5, 10], [19, 10]].forEach(([cx, cy]) => { for (let a = 0; a < 16; a++) { const t = a / 16 * 6.283; p(Math.round(cx + Math.cos(t) * 4), Math.round(cy + Math.sin(t) * 4), 1, 1, W); } p(cx, cy, 1, 1, "#888"); }); p(5, 10, 7, 1, col); p(11, 5, 1, 6, col); p(11, 5, 7, 1, col); p(12, 6, 7, 1, col); p(18, 5, 1, 5, col); p(9, 3, 4, 1, "#3a2a1a"); p(17, 2, 3, 1, "#888"); p(18, 3, 1, 2, "#888"); }],
    kamera: [16, 12, p => { p(1, 3, 14, 8, col); p(1, 3, 14, 1, l); p(1, 10, 14, 1, d); p(4, 1, 4, 2, col); p(11, 2, 2, 1, "#c43a3a"); p(5, 5, 6, 5, "#1a1a1a"); p(6, 6, 4, 3, "#4a6a9a"); p(7, 6, 1, 1, "#cfe6ff"); p(2, 5, 2, 1, "#c0c0c0"); }],
    platte: [20, 12, p => { p(1, 5, 18, 7, col); p(1, 5, 18, 1, l); p(1, 11, 18, 1, d); p(3, 2, 10, 4, "#1a1a1a"); p(4, 1, 8, 1, "#1a1a1a"); p(7, 3, 2, 1, "#c43a3a"); p(15, 1, 1, 5, "#c0c0c0"); p(12, 1, 4, 1, "#c0c0c0"); p(3, 8, 2, 2, "#c0c0c0"); p(16, 8, 1, 2, "#888"); }],
    master: [20, 15, p => { p(1, 3, 18, 12, "#7a4a22"); p(1, 3, 18, 1, "#ffd35a"); p(1, 14, 18, 1, "#ffd35a"); p(1, 3, 1, 12, "#ffd35a"); p(18, 3, 1, 12, "#ffd35a"); p(3, 5, 7, 8, "#efe0b0"); for (let i = 0; i < 4; i++) p(4, 6 + i * 2, 5, 1, "#b89a50"); p(12, 5, 5, 3, "#bfefff"); p(13, 6, 1, 1, "#c43a3a"); p(12, 10, 2, 2, "#ffd35a"); p(15, 10, 2, 2, "#ffd35a"); p(5, 0, 10, 1, "#ffd35a"); p(4, 1, 12, 2, "#a0602a"); }],
  };
  const s = S[cat]; return mk(s[0], s[1], (p, x) => { s[2](p); if (broken) { x.globalAlpha = .55; for (let i = 0; i < 9; i++) { const a = (i * 7 + model * 3) % s[0], b = (i * 5 + 2) % s[1]; p(a, b, 2, 1, i % 2 ? "#6a3a1a" : "#5a5a4a"); } x.globalAlpha = 1; } });
}
function buildItems() { for (const c of [...CAT_ORDER, "master"]) for (let m = 0; m < 4; m++) { SPR[`i_${c}_${m}`] = itemSprite(c, m, false); SPR[`b_${c}_${m}`] = itemSprite(c, m, true); } }

/* ---------- Ersatzteile (10×10) ---------- */
function buildParts() {
  const P = {
    spk: p => { p(1, 1, 8, 8, "#3a3a3a"); p(2, 2, 6, 6, "#6a6a6a"); p(4, 4, 2, 2, "#1a1a1a"); },
    tube: p => { p(3, 1, 4, 6, "#bfe6ff"); p(4, 2, 2, 3, "#ffb04a"); p(2, 7, 6, 2, "#5a5a5a"); },
    btn: p => { p(1, 3, 3, 3, "#c43a3a"); p(6, 1, 3, 3, "#3a7ac4"); p(6, 6, 3, 3, "#4fae5c"); },
    chip: p => { p(1, 2, 8, 6, "#2f6a3a"); p(3, 4, 4, 2, "#1a1a1a"); for (let i = 0; i < 4; i++) { p(2 + i * 2, 1, 1, 1, "#d8c27a"); p(2 + i * 2, 8, 1, 1, "#d8c27a"); } },
    tire: p => { for (let a = 0; a < 20; a++) { const t = a / 20 * 6.283; p(Math.round(5 + Math.cos(t) * 4), Math.round(5 + Math.sin(t) * 4), 1, 1, "#2a2a2a"); } },
    brk: p => { p(1, 3, 3, 4, "#8a8a8a"); p(6, 3, 3, 4, "#8a8a8a"); p(1, 3, 3, 1, "#c0c0c0"); p(6, 3, 3, 1, "#c0c0c0"); },
    shut: p => { p(1, 1, 8, 8, "#4a4a4a"); p(3, 3, 4, 4, "#1a1a1a"); p(4, 4, 2, 2, "#4a6a9a"); },
    belt: p => { p(1, 2, 8, 1, "#2a2a2a"); p(1, 7, 8, 1, "#2a2a2a"); p(0, 3, 1, 4, "#2a2a2a"); p(9, 3, 1, 4, "#2a2a2a"); },
    ndl: p => { p(1, 2, 6, 3, "#c0c0c0"); p(6, 5, 1, 3, "#888"); p(6, 8, 1, 1, "#ffd35a"); },
    m_gehaeuse: p => { p(1, 1, 8, 8, "#7a4a22"); p(1, 1, 8, 1, "#ffd35a"); p(2, 3, 6, 5, "#a0602a"); },
    m_roehre: p => { p(3, 0, 4, 7, "#ffe9a0"); p(4, 2, 2, 3, "#ff9d2a"); p(2, 7, 6, 2, "#ffd35a"); },
    m_skala: p => { p(1, 2, 8, 6, "#bfefff"); p(2, 4, 6, 1, "#7ab0c8"); p(5, 3, 1, 3, "#c43a3a"); },
    m_lautsprecher: p => { p(1, 1, 8, 8, "#e8d8b0"); for (let i = 0; i < 3; i++) p(2, 2 + i * 2, 6, 1, "#c8b080"); },
  };
  for (const [k, fn] of Object.entries(P)) SPR["p_" + k] = mk(10, 10, fn);
}
function buildAll() { buildPeople(); buildItems(); buildParts(); }
function spriteURL(c, scale = 4) { const o = mk(c.width * scale, c.height * scale, (p, x) => { x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, c.width * scale, c.height * scale); }); return o.toDataURL(); }
const URLC = {};
function sprImg(key, scale = 4) { const k = key + "@" + scale; if (!URLC[k]) { let s = SPR[key]; if (Array.isArray(s)) s = s[0]; URLC[k] = spriteURL(s, scale); }; return URLC[k]; }
