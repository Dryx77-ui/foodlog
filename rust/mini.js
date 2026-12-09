"use strict";
/* =========================================================
   Rust and Dust – Reparatur-Minispiele
   Jedes Spiel ruft am Ende done(score 0–100) auf.
   ========================================================= */
const Mini = (() => {
  const W = 480, H = 270;
  let cv, cx, state = null, raf = 0, ptr = { x: 0, y: 0, down: false, inside: false };
  function init() {
    cv = document.getElementById("mcv"); cx = cv.getContext("2d"); cx.imageSmoothingEnabled = false;
    const pos = e => { const r = cv.getBoundingClientRect(); ptr.x = (e.clientX - r.left) / r.width * W; ptr.y = (e.clientY - r.top) / r.height * H; };
    cv.addEventListener("pointerdown", e => { pos(e); ptr.down = true; cv.setPointerCapture(e.pointerId); state && state.down && state.down(); });
    cv.addEventListener("pointermove", e => { pos(e); ptr.inside = true; });
    cv.addEventListener("pointerup", e => { ptr.down = false; state && state.up && state.up(); });
    cv.addEventListener("pointerleave", () => ptr.inside = false);
    document.addEventListener("keydown", e => { if (state && state.key && document.getElementById("mini").classList.contains("on")) { if (e.code === "Space") { e.preventDefault(); state.key(); } } });
  }
  function text(t, x, y, size = 14, col = "#f4e9d8", align = "center") { cx.font = `${size}px "Press Start 2P", monospace`; cx.textAlign = align; cx.fillStyle = "#1a1410"; cx.fillText(t, x + 2, y + 2); cx.fillStyle = col; cx.fillText(t, x, y); }
  function bg() { cx.fillStyle = "#2a1f18"; cx.fillRect(0, 0, W, H); cx.fillStyle = "#3a2a1e"; for (let y = 0; y < H; y += 24) cx.fillRect(0, y, W, 2); }
  function drawItem(it, cxp, cyp, scale) { const s = SPR[itemSpr(it)]; const w = s.width * scale, h = s.height * scale; cx.drawImage(s, Math.round(cxp - w / 2), Math.round(cyp - h / 2), w, h); return { x: cxp - w / 2, y: cyp - h / 2, w, h }; }
  function start(kind, it, d, done) {
    cancelAnimationFrame(raf); const t0 = performance.now(); let last = t0;
    let fired = false; const fin = score => { if (fired) return; fired = true; cancelAnimationFrame(raf); state = null; done(Math.round(score)); }; curFin = fin; state = GAMES[kind](it, d, fin);
    document.getElementById("mtitle").textContent = state.title; document.getElementById("mhint").textContent = state.hint;
    const loop = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (!state) return; bg(); state.step(dt, (now - t0) / 1000); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  }
  let curFin = null; function _finish(sc) { if (curFin) curFin(sc); }
  function stop() { cancelAnimationFrame(raf); state = null; }

  const GAMES = {
    /* 1 – Aufschrauben: Schrauben gedrückt halten */
    screws(it, d, done) {
      const n = 4, need = Math.max(.12, .55 * Math.pow(.55, up("schrauber"))), auto = Math.floor(n * .33 * sk("b4"));
      const sc = Array.from({ length: n }, (_, i) => ({ x: [0, 1, 0, 1][i], y: [0, 0, 1, 1][i], p: i < auto ? 1 : 0 }));
      let box = null, cur = -1;
      return { title: "Gehäuse aufschrauben", hint: "Halte jede Schraube gedrückt, bis sie rauskommt.",
        step(dt) {
          box = drawItem(it, W / 2, H / 2 + 10, Math.floor(200 / SPR[itemSpr(it)].width));
          cx.fillStyle = "rgba(0,0,0,.25)"; cx.fillRect(box.x, box.y, box.w, box.h);
          cur = -1;
          sc.forEach((s, i) => { const x = box.x + 14 + s.x * (box.w - 28), y = box.y + 14 + s.y * (box.h - 28); s.sx = x; s.sy = y;
            if (s.p >= 1) { cx.fillStyle = "#1a1410"; cx.fillRect(x - 4, y - 4, 8, 8); return; }
            const hov = Math.hypot(ptr.x - x, ptr.y - y) < 16; if (hov && ptr.down) { cur = i; s.p = Math.min(1, s.p + dt / need); if (s.p >= 1) Sfx.screw(); }
            cx.fillStyle = "#c0c0c0"; cx.fillRect(x - 7, y - 7, 14, 14); cx.fillStyle = "#808080"; cx.fillRect(x - 7, y + 5, 14, 2);
            cx.save(); cx.translate(x, y); cx.rotate(s.p * 12); cx.fillStyle = "#505050"; cx.fillRect(-6, -1, 12, 3); cx.fillRect(-1, -6, 3, 12); cx.restore();
            if (s.p > 0) { cx.strokeStyle = "#ffc24a"; cx.lineWidth = 3; cx.beginPath(); cx.arc(x, y, 12, -Math.PI / 2, -Math.PI / 2 + s.p * 6.283); cx.stroke(); }
          });
          text(`${sc.filter(s => s.p >= 1).length} / ${n}`, W / 2, 34, 12);
          if (sc.every(s => s.p >= 1)) done(100);
        } };
    },
    /* 2 – Fehler finden: mit der Lampe absuchen */
    find(it, d, done) {
      const R = 46 + 14 * up("licht"), spots = it.defects.map(x => ({ d: x, t: 0, ok: false })), need = .45;
      let box = null;
      return { title: "Fehler suchen", hint: "Fahr mit der Lampe über das Innenleben. Defekte leuchten auf.",
        step(dt) {
          box = drawItem(it, W / 2, H / 2 + 10, Math.floor(230 / SPR[itemSpr(it)].width));
          cx.fillStyle = "#2f6a3a"; cx.fillRect(box.x + 10, box.y + 10, box.w - 20, box.h - 20);
          for (let i = 0; i < 14; i++) { cx.fillStyle = i % 3 ? "#d8c27a" : "#7a7a7a"; cx.fillRect(box.x + 20 + (i * 37) % (box.w - 40), box.y + 20 + (i * 23) % (box.h - 40), 10, 4); }
          spots.forEach(s => { const x = box.x + s.d.x * box.w, y = box.y + s.d.y * box.h; s.sx = x; s.sy = y;
            if (!s.ok && ptr.inside && Math.hypot(ptr.x - x, ptr.y - y) < R * .55) { s.t += dt; if (s.t >= need) { s.ok = true; Sfx.found(); } }
            if (s.ok) { cx.strokeStyle = "#ff5a3a"; cx.lineWidth = 3; cx.strokeRect(x - 12, y - 12, 24, 24); } });
          // Dunkelheit mit Lichtkegel
          cx.save(); cx.fillStyle = "rgba(10,6,4,.88)"; cx.beginPath(); cx.rect(0, 0, W, H); if (ptr.inside) cx.arc(ptr.x, ptr.y, R, 0, 6.283, true); cx.fill("evenodd"); cx.restore();
          spots.forEach(s => { if (s.ok) { text("!", s.sx, s.sy - 16, 14, "#ff7a5a"); } });
          text(`Gefunden: ${spots.filter(s => s.ok).length} / ${spots.length}`, W / 2, 30, 12);
          if (spots.every(s => s.ok)) done(100);
        } };
    },
    /* 3 – Löten: Timing-Kreis */
    solder(it, d, done) {
      const zones = 2 + (it.rar >= 2 ? 1 : 0) + (it.master ? 2 : 0), wdeg = 46 * (1 + .15 * sk("h1")) * (1 + .25 * up("loet")), spd = 170 + it.rar * 30 + (it.master ? 60 : 0);
      let ang = 0, dir = 1, zs = 0, ze = 0, hits = [], miss = 0, shake = 0;
      const nz = () => { const c = ang + dir * (70 + Math.random() * 150); zs = c - wdeg / 2; ze = c + wdeg / 2; };
      nz();
      const grade = () => { const c = (zs + ze) / 2, dd = Math.abs(ang - c); if (dd <= wdeg * .1) return 100; if (dd <= wdeg * .35) return 80; if (dd <= wdeg * .5) return 55; return 0; };
      const fin = () => { const s = hits.reduce((a, b) => a + b, 0) / Math.max(1, hits.length); done(miss > 2 ? Math.min(s, 35) : s); };
      const hit = () => { const g = grade(); if (!g) { miss++; hits.push(0); shake = .3; Sfx.miss(); if (miss > 2 || hits.length >= zones + 2) fin(); return; } hits.push(g); Sfx.solder(g); if (hits.filter(h => h).length >= zones) fin(); else { dir *= -1; nz(); } };
      return { title: "Löten", hint: "Klick (oder Leertaste), wenn der Zeiger in der Zone ist. Mitte = perfekt.", down: hit, key: hit,
        step(dt) {
          const R = 90, X = W / 2, Y = H / 2 + 14;
          if (shake > 0) shake -= dt; else { ang += dir * spd * dt; if (dir > 0 ? ang > ze : ang < zs) { miss++; hits.push(0); shake = .3; Sfx.miss(); zs += 360 * dir; ze += 360 * dir; if (miss > 2) return fin(); } }
          cx.strokeStyle = "#4a3a2e"; cx.lineWidth = 16; cx.beginPath(); cx.arc(X, Y, R, 0, 6.283); cx.stroke();
          const arc = (a1, a2, col) => { cx.strokeStyle = col; cx.lineWidth = 16; cx.beginPath(); cx.arc(X, Y, R, (a1 - 90) * Math.PI / 180, (a2 - 90) * Math.PI / 180); cx.stroke(); };
          const c = (zs + ze) / 2; arc(zs, ze, "#7a7a6a"); arc(zs + wdeg * .15, ze - wdeg * .15, "#4fae5c"); arc(c - wdeg * .1, c + wdeg * .1, "#ffc24a");
          const j = shake > 0 ? (Math.random() - .5) * 10 : 0, a = (ang + j - 90) * Math.PI / 180;
          cx.strokeStyle = "#f4e9d8"; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(X + Math.cos(a) * (R + 14), Y + Math.sin(a) * (R + 14)); cx.stroke();
          cx.fillStyle = "#c0c0c0"; cx.fillRect(X - 10, Y - 10, 20, 20); cx.fillStyle = "#ff7a3a"; cx.fillRect(X - 4, Y - 4, 8, 8);
          text(`${hits.filter(h => h).length} / ${zones}`, W / 2, 26, 12); text("Fehler: " + "X".repeat(miss), W - 20, 26, 10, "#ff7a5a", "right");
        } };
    },
    /* 4 – Teil tauschen: altes raus, neues rein */
    swap(it, d, done) {
      const has = (G.parts[d.part] || 0) > 0; let stage = 0, drag = null, box = null; const t0 = performance.now();
      const old = { x: 0, y: 0 }, neu = { x: 80, y: H - 50 };
      return { title: "Teil tauschen", hint: has ? "Zieh das kaputte Teil in die Kiste, dann das neue Teil an seinen Platz." : "Dieses Ersatzteil fehlt im Lager! Bestell es über das Telefon.",
        down() { if (!has) return; if (stage === 0 && Math.hypot(ptr.x - old.x, ptr.y - old.y) < 28) drag = "old"; if (stage === 1 && Math.hypot(ptr.x - neu.x, ptr.y - neu.y) < 28) drag = "new"; },
        up() { if (drag === "old" && ptr.x > W - 120 && ptr.y > H - 90) { stage = 1; Sfx.thunk(); } if (drag === "new" && box && Math.hypot(ptr.x - (box.x + d.x * box.w), ptr.y - (box.y + d.y * box.h)) < 34) { useParts(d.part); Sfx.click(); const t = (performance.now() - t0) / 1000; done(t < 6 ? 100 : t < 10 ? 90 : 80); } drag = null; },
        step() {
          box = drawItem(it, W / 2, H / 2 - 10, Math.floor(200 / SPR[itemSpr(it)].width));
          cx.fillStyle = "#2f6a3a"; cx.fillRect(box.x + 10, box.y + 10, box.w - 20, box.h - 20);
          const tx = box.x + d.x * box.w, ty = box.y + d.y * box.h; old.x = tx; old.y = ty;
          cx.fillStyle = "#806040"; cx.fillRect(W - 110, H - 80, 96, 64); cx.fillStyle = "#604020"; cx.fillRect(W - 110, H - 80, 96, 8); text("Müll", W - 62, H - 40, 10);
          const ps = SPR["p_" + PARTS[d.part].ico];
          if (stage === 0) { const x = drag === "old" ? ptr.x : tx, y = drag === "old" ? ptr.y : ty; cx.globalAlpha = .9; cx.drawImage(ps, x - 20, y - 20, 40, 40); cx.globalAlpha = 1; cx.strokeStyle = "#ff5a3a"; cx.lineWidth = 2; if (drag !== "old") cx.strokeRect(tx - 22, ty - 22, 44, 44); }
          else { cx.strokeStyle = "#ffc24a"; cx.setLineDash([4, 4]); cx.strokeRect(tx - 22, ty - 22, 44, 44); cx.setLineDash([]); }
          if (has) { const x = drag === "new" ? ptr.x : neu.x, y = drag === "new" ? ptr.y : neu.y; cx.fillStyle = "#3a2e24"; cx.fillRect(neu.x - 30, neu.y - 30, 60, 60); if (stage === 1 || drag !== "new") cx.drawImage(ps, x - 20, y - 20, 40, 40); text(`Lager: ${G.parts[d.part]}`, neu.x, H - 6, 9); }
          else text("Teil fehlt!", W / 2, H - 20, 14, "#ff7a5a");
        } };
    },
    /* 5 – Reinigen: Dreck wegwischen */
    clean(it, d, done) {
      const R = 16 * (1 + .25 * sk("h2")) * (1 + .4 * up("ultra")), dur = it.master ? 7 : 8; let t = 0, box = null, dirt = null, total = 0, left = 0, fin = false;
      return { title: d.k === "rost" ? "Rost entfernen" : "Reinigen", hint: "Halte die Maustaste gedrückt und schrubb über den Dreck!",
        step(dt) {
          box = drawItem(it, W / 2, H / 2 + 10, Math.floor(230 / SPR[itemSpr(it)].width));
          if (!dirt) { dirt = document.createElement("canvas"); dirt.width = W; dirt.height = H; const g = dirt.getContext("2d"); const col = d.k === "rost" ? ["#8a4a1a", "#a0602a", "#6a3a14"] : ["#5a4a3a", "#6a5a48", "#4a3a2e"]; for (let i = 0; i < 260; i++) { g.fillStyle = col[i % 3]; const x = box.x + Math.random() * box.w, y = box.y + Math.random() * box.h; g.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4, 8 + Math.random() * 14, 8 + Math.random() * 10); } const dd = g.getImageData(0, 0, W, H).data; for (let i = 3; i < dd.length; i += 16) if (dd[i]) total++; }
          if (ptr.down && t > 0) { const g = dirt.getContext("2d"); g.save(); g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(ptr.x, ptr.y, R, 0, 6.283); g.fill(); g.restore(); if (Math.random() < .3) Sfx.scrub(); }
          cx.drawImage(dirt, 0, 0);
          t += dt;
          if (((t * 10) | 0) % 3 === 0 || fin) { const dd = dirt.getContext("2d").getImageData(0, 0, W, H).data; left = 0; for (let i = 3; i < dd.length; i += 16) if (dd[i]) left++; }
          const pct = total ? 1 - left / total : 1;
          if (ptr.inside) { cx.strokeStyle = "rgba(255,255,255,.6)"; cx.lineWidth = 2; cx.beginPath(); cx.arc(ptr.x, ptr.y, R, 0, 6.283); cx.stroke(); }
          text(`Sauber: ${Math.round(pct * 100)} %`, W / 2, 26, 12); cx.fillStyle = "#4a3a2e"; cx.fillRect(40, H - 18, W - 80, 8); cx.fillStyle = t > dur * .75 ? "#ff7a5a" : "#ffc24a"; cx.fillRect(40, H - 18, (W - 80) * Math.max(0, 1 - t / dur), 8);
          if (!fin && (pct >= .97 || t >= dur)) { fin = true; done(Math.min(100, pct * 104)); }
        } };
    },
    /* 6 – Justieren: Zeiger in der grünen Zone halten */
    adjust(it, d, done) {
      const zw = .15 * (1 + .2 * sk("h3")) * (it.master ? .8 : 1), need = 3, dur = 10; let t = 0, inT = 0, needle = .5, zc = .5, fin = false;
      return { title: "Justieren", hint: "Führ den Zeiger mit der Maus und halte ihn in der grünen Zone.",
        step(dt) {
          t += dt; zc = .5 + Math.sin(t * .9) * .28 + Math.sin(t * 2.3) * .1;
          if (ptr.inside) needle += (Math.max(.02, Math.min(.98, (ptr.x - 40) / (W - 80))) - needle) * Math.min(1, dt * 5);
          const inside = Math.abs(needle - zc) < zw / 2; if (inside) inT += dt;
          const X = x => 40 + x * (W - 80);
          cx.fillStyle = "#3a2e24"; cx.fillRect(30, 90, W - 60, 90); cx.fillStyle = "#e8dcc0"; cx.fillRect(40, 100, W - 80, 70);
          for (let i = 0; i <= 20; i++) { cx.fillStyle = "#6a5a48"; cx.fillRect(X(i / 20) - 1, 100, 2, i % 5 ? 10 : 18); }
          cx.fillStyle = inside ? "#6fdc8c" : "#4fae5c"; cx.fillRect(X(zc - zw / 2), 130, (W - 80) * zw, 36);
          cx.fillStyle = "#c43a3a"; cx.fillRect(X(needle) - 2, 104, 4, 64); cx.fillRect(X(needle) - 6, 164, 12, 6);
          text(d.label, W / 2, 60, 11, "#d8c8b0");
          cx.fillStyle = "#4a3a2e"; cx.fillRect(40, H - 40, W - 80, 10); cx.fillStyle = "#6fdc8c"; cx.fillRect(40, H - 40, (W - 80) * Math.min(1, inT / need), 10);
          if (inside && Math.random() < .1) Sfx.tick();
          if (!fin && (inT >= need || t >= dur)) { fin = true; done(inT >= need ? Math.max(60, 100 - Math.max(0, t - need - 1) * 6) : inT / need * 70); }
        } };
    },
  };
  return { init, start, stop, GAMES, _finish };
})();
