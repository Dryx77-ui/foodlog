"use strict";
/* ============ Rezepte ============ */
let RD = null;
const RECIPE_EMOJIS = ["🍽️", "🥣", "🍳", "🥗", "🍝", "🍲", "🍗", "🐟", "🥩", "🌯", "🥪", "🍕", "🥞", "🍰", "🥤", "🌶️", "🥔", "🍚"];
function recipePortionN(r) { const t = sumN(r.items.map(entryN)), p = r.portions || 1; const o = {}; NKEYS.forEach(k => o[k] = t[k] / p); return o; }
function recipeCard(r) {
  const n = recipePortionN(r);
  return `<button class="recipe-card" data-act="recipe-open" data-id="${esc(r.id)}"><span class="em">${r.emoji || "🍽️"}</span><b>${esc(r.name)}</b>
    <small class="muted">${fmt(n.kcal)} kcal / Portion</small><small class="muted">KH ${fmt(n.c)} · E ${fmt(n.p)} · F ${fmt(n.f)} g</small></button>`;
}
function recipeList() {
  const q = norm(UI.recipeFilter);
  const f = r => !q || norm(r.name).includes(q);
  const mine = S.recipes.filter(f), ideas = STARTERS.filter(f);
  return `<h2>Meine Rezepte</h2>${mine.length ? `<div class="recipe-grid">${mine.map(recipeCard).join("")}</div>` : `<div class="card empty">Noch keine eigenen Rezepte.<br>Leg eins an oder speichere eine Mahlzeit aus dem Tagebuch als Rezept (⋯ neben der Mahlzeit).</div>`}
    <h2>Ideen zum Start</h2>${ideas.length ? `<div class="recipe-grid">${ideas.map(recipeCard).join("")}</div>` : `<div class="empty">Nichts gefunden.</div>`}<div style="height:10px"></div>`;
}
VIEWS.recipes = () => `<header class="topbar"><h1>Rezepte</h1><button class="btn small" data-act="recipe-new">+ Neues Rezept</button></header>
  <input type="search" placeholder="Rezepte durchsuchen" value="${esc(UI.recipeFilter)}" data-in="recipe-filter" style="background:var(--card)">
  <div id="reclist">${recipeList()}</div>`;
INP["recipe-filter"] = t => { UI.recipeFilter = t.value; $("#reclist").innerHTML = recipeList(); };
ACT["recipe-new"] = () => openRecipeEditor({ id: null, name: "", portions: 1, emoji: "🍽️", steps: "", items: [] });
ACT["recipe-open"] = d => {
  const r = allRecipes().find(x => x.id === d.id); if (!r) return toast("Rezept nicht gefunden");
  openSheet({ id: "recipe", full: true, render: () => {
    const n = recipePortionN(r);
    return `${head("")}
      <div style="text-align:center"><div style="font-size:3.4rem">${r.emoji || "🍽️"}</div><h1>${esc(r.name)}</h1><small class="muted">${r.portions} ${r.portions === 1 ? "Portion" : "Portionen"}${r.builtin ? " · Starter-Rezept" : ""}</small></div>
      <div class="card" style="margin-top:14px"><div class="bigkcal" style="margin-top:0"><b>${fmt(n.kcal)}</b> <span class="muted">kcal pro Portion</span></div>
        <div class="mini-macros"><div><b style="color:var(--carb)">${fmt1(n.c)} g</b><small class="muted">Kohlenhydrate</small></div><div><b style="color:var(--prot)">${fmt1(n.p)} g</b><small class="muted">Eiweiß</small></div><div><b style="color:var(--fat)">${fmt1(n.f)} g</b><small class="muted">Fett</small></div><div><b style="color:var(--sugar)">${fmt1(n.sugar)} g</b><small class="muted">Zucker</small></div></div>
        <div class="btns"><button class="btn" data-act="recipe-to-diary" data-id="${esc(r.id)}">Zum Tagebuch hinzufügen</button></div>
        <div class="btns"><button class="btn sec" data-act="recipe-to-shop" data-id="${esc(r.id)}">🛒 Zutaten auf Einkaufsliste</button></div></div>
      <div class="card"><h3>Zutaten (gesamt)</h3>${r.items.map(e => `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))}</small></div><span class="kc">${fmt(entryN(e).kcal)} kcal</span></div>`).join("")}</div>
      ${r.steps ? `<div class="card"><h3>Zubereitung</h3><p style="margin:0;white-space:pre-wrap">${esc(r.steps)}</p></div>` : ""}
      <div class="btns">${r.builtin ? `<button class="btn sec" data-act="recipe-copy" data-id="${esc(r.id)}">Kopieren & anpassen</button>` :
        `<button class="btn sec" data-act="recipe-edit" data-id="${esc(r.id)}">Bearbeiten</button><button class="btn danger" data-act="recipe-del" data-id="${esc(r.id)}">Löschen</button>`}</div>`;
  } });
};
ACT["recipe-to-diary"] = d => {
  const r = allRecipes().find(x => x.id === d.id); if (!r) return;
  const ctx = { mode: "diary", meal: UI.tab === "diary" ? guessMeal() : guessMeal(), date: UI.tab === "diary" ? UI.date : dkey() };
  Object.assign(ADD, ctx);
  closeSheets(1);
  openFood(recipeFood(r), ctx);
};
function cloneItems(items) { return items.map(e => JSON.parse(JSON.stringify({ ...e, id: uid() }))); }
ACT["recipe-edit"] = d => { const r = S.recipes.find(x => x.id === d.id); if (!r) return; closeSheets(1); openRecipeEditor({ ...r, items: cloneItems(r.items) }); };
ACT["recipe-copy"] = d => { const r = STARTERS.find(x => x.id === d.id); if (!r) return; closeSheets(1); openRecipeEditor({ id: null, name: r.name, portions: r.portions, emoji: r.emoji, steps: r.steps, items: cloneItems(r.items) }); };
ACT["recipe-del"] = d => {
  if (!confirm("Rezept löschen?")) return;
  S.recipes = S.recipes.filter(x => x.id !== d.id); S.favs = S.favs.filter(f => f.key !== "r:" + d.id);
  save(); closeSheets(1); rerenderView(); toast("Rezept gelöscht");
};
function openRecipeEditor(draft) {
  RD = draft;
  openSheet({ id: "recipe-edit", full: true, render: () => {
    const t = sumN(RD.items.map(entryN)), p = RD.portions || 1;
    return `${head(RD.id ? "Rezept bearbeiten" : "Neues Rezept")}
      <div class="card"><label style="margin-top:0">Name</label><input value="${esc(RD.name)}" data-in="rd-name" placeholder="z. B. Omas Gulasch">
        <label>Portionen</label><input type="number" inputmode="numeric" min="1" value="${p}" data-chg="rd-portions">
        <label>Symbol</label><div class="chips">${RECIPE_EMOJIS.map(e => `<button class="chip ${e === RD.emoji ? "on" : ""}" data-act="rd-emoji" data-e="${e}">${e}</button>`).join("")}</div></div>
      <div class="card"><div class="row between"><h3 style="margin:0">Zutaten</h3><button class="btn small" data-act="rd-add">+ Zutat</button></div>
        ${RD.items.length ? `<div class="entries">${RD.items.map(e => `<div class="entry"><div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))} · ${fmt(entryN(e).kcal)} kcal</small></div><button class="morebtn" data-act="rd-del" data-id="${e.id}">✕</button></div>`).join("")}</div>` : `<div class="empty">Noch keine Zutaten.</div>`}
        ${RD.items.length ? `<div class="stat-grid" style="margin-top:12px"><div><b>${fmt(t.kcal / p)}</b><small class="muted">kcal / Portion</small></div><div><b>${fmt(t.p / p)} g</b><small class="muted">Eiweiß</small></div><div><b>${fmt(t.kcal)}</b><small class="muted">kcal gesamt</small></div></div>` : ""}</div>
      <div class="card"><label style="margin-top:0">Zubereitung (optional)</label><textarea rows="4" data-in="rd-steps">${esc(RD.steps || "")}</textarea></div>
      <button class="btn" data-act="rd-save">Rezept speichern</button>`;
  } });
}
INP["rd-name"] = t => { RD.name = t.value; };
INP["rd-steps"] = t => { RD.steps = t.value; };
CHG["rd-portions"] = t => { RD.portions = Math.max(1, r0(num(t.value)) || 1); refreshSheet(sheetById("recipe-edit")); };
ACT["rd-emoji"] = d => { RD.emoji = d.e; refreshSheet(sheetById("recipe-edit")); };
ACT["rd-del"] = d => { RD.items = RD.items.filter(e => e.id !== d.id); refreshSheet(sheetById("recipe-edit")); };
ACT["rd-add"] = () => { ADD.tab = "recent"; openAdd({ mode: "recipe" }); };
ACT["rd-save"] = () => {
  if (!RD.name.trim()) return toast("Bitte einen Namen eingeben");
  if (!RD.items.length) return toast("Bitte mindestens eine Zutat hinzufügen");
  const r = { id: RD.id || uid(), name: RD.name.trim(), portions: RD.portions || 1, emoji: RD.emoji || "🍽️", steps: RD.steps || "", items: RD.items };
  const i = S.recipes.findIndex(x => x.id === r.id);
  if (i >= 0) S.recipes[i] = r; else S.recipes.unshift(r);
  save(); closeSheets(1); if (UI.tab === "recipes") rerenderView(); toast("Rezept gespeichert");
};

/* ============ Intervallfasten ============ */
const FAST_PLANS = { "12:12": 12, "14:10": 14, "16:8": 16, "18:6": 18, "20:4": 20, "23:1": 23, "36 Std.": 36 };
const PHASES = [
  [0, "🍽️", "Verdauung", "Der Körper verarbeitet die letzte Mahlzeit."],
  [4, "📉", "Blutzucker sinkt", "Insulin geht zurück, der Körper greift auf Speicher zu."],
  [10, "🔄", "Umstellung", "Die Zuckerspeicher leeren sich langsam."],
  [14, "🔥", "Fettverbrennung", "Fettreserven werden verstärkt als Energie genutzt."],
  [18, "⚡", "Ketose", "Der Körper bildet vermehrt Ketonkörper."],
  [24, "✨", "Tiefe Fastenphase", "Lange Fastenzeit – genug trinken!"],
];
function fastGoalH() { const a = S.fasting.active; return a ? a.goalH : FAST_PLANS[S.fasting.plan] || 16; }
function hms(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return `${z2(Math.floor(s / 3600))}:${z2(Math.floor(s / 60) % 60)}:${z2(s % 60)}`; }
function hm(ms) { const m = Math.max(0, Math.floor(ms / 60000)); return `${Math.floor(m / 60)} Std. ${m % 60} Min.`; }
function fastElapsedText() { const a = S.fasting.active; return a ? hm(Date.now() - a.start) : ""; }
function timeStr(t) { return new Date(t).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }); }
function dtLocal(t) { const d = new Date(t); return `${dkey(d)}T${z2(d.getHours())}:${z2(d.getMinutes())}`; }
VIEWS.fasting = () => {
  const F = S.fasting, a = F.active, goalH = fastGoalH(), now = Date.now();
  const el = a ? now - a.start : 0, pct = a ? el / (goalH * 3600000) : 0, done = pct >= 1;
  const last = F.history[F.history.length - 1];
  let inner;
  if (a) inner = `<span>${done ? "Ziel erreicht! 🎉" : "Du fastest seit"}</span><b id="fasttime">${hms(el)}</b><span id="fastpct">${fmt(pct * 100)} %</span>`;
  else inner = `<span>${last ? "Essensfenster seit" : "Bereit?"}</span><b id="fasttime">${last ? hms(now - last.end) : "00:00:00"}</b><span>Plan ${esc(F.plan)}</span>`;
  const hist = [...F.history].reverse().slice(0, 14);
  const durs = F.history.map(h => (h.end - h.start) / 3600000);
  const reached = F.history.filter(h => (h.end - h.start) / 3600000 >= h.goalH).length;
  const curPhase = a ? PHASES.filter(p => el / 3600000 >= p[0]).length - 1 : -1;
  return `<header class="topbar"><h1>Intervallfasten</h1></header>
    <div class="chips">${Object.keys(FAST_PLANS).map(p => `<button class="chip ${p === F.plan ? "on" : ""}" data-act="fast-plan" data-p="${p}">${p}</button>`).join("")}</div>
    <div class="card"><div class="fast-ring">${ring(250, 18, a ? pct : 0, done ? "var(--primary)" : "var(--carb)", inner)}</div>
      ${a ? `<div class="row between" style="margin:8px 0 14px"><div><small class="muted">Start</small><br><b>${timeStr(a.start)}</b></div><div style="text-align:right"><small class="muted">Ziel (${goalH} Std.)</small><br><b>${timeStr(a.start + goalH * 3600000)}</b></div></div>
        <button class="btn ${done ? "" : "danger"}" data-act="fast-stop">${done ? "Fasten beenden ✓" : "Fasten vorzeitig beenden"}</button>
        <label>Startzeit ändern</label><input type="datetime-local" value="${dtLocal(a.start)}" data-chg="fast-start">`
      : `<button class="btn" data-act="fast-start" style="margin-top:10px">Fasten starten (${esc(F.plan)})</button>`}
    </div>
    <h2>Fastenphasen</h2>
    <div class="card">${PHASES.filter(p => p[0] <= Math.max(goalH, 16)).map((p, i) => `<div class="phase ${a && i <= curPhase ? "on" : ""} ${i === curPhase ? "cur" : ""}"><span class="pi">${p[1]}</span><div class="grow"><b>${p[2]}</b> <small class="muted">ab ${p[0]} Std.</small><br><small class="muted">${p[3]}</small></div></div>`).join("")}
      <small class="muted" style="display:block;margin-top:8px">Grobe Richtwerte – jeder Körper ist anders.</small></div>
    <h2>Statistik</h2>
    <div class="card"><div class="stat-grid"><div><b>${F.history.length}</b><small class="muted">Fastenzeiten</small></div><div><b>${durs.length ? fmt1(durs.reduce((s, x) => s + x, 0) / durs.length) : "–"}</b><small class="muted">Ø Stunden</small></div><div><b>${durs.length ? fmt1(Math.max(...durs)) : "–"}</b><small class="muted">Längste</small></div></div>
      ${F.history.length ? `<p class="muted" style="margin:12px 0 0;font-size:.88rem">Ziel erreicht: ${reached} von ${F.history.length}</p>` : ""}</div>
    ${hist.length ? `<h2>Verlauf</h2><div class="card">${hist.map(h => { const d = (h.end - h.start) / 3600000, ok = d >= h.goalH; return `<button class="entry" data-act="fast-del" data-s="${h.start}"><span style="font-size:1.2rem">${ok ? "✅" : "⏹️"}</span><div class="grow"><div class="nm">${new Date(h.start).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" })}</div><small class="muted">${timeStr(h.start)} – ${timeStr(h.end)} · Ziel ${h.goalH} Std.</small></div><span class="kc">${fmt1(d)} Std.</span></button>`; }).join("")}</div>` : ""}
    <div style="height:10px"></div>`;
};
ACT["fast-plan"] = d => { S.fasting.plan = d.p; if (S.fasting.active) S.fasting.active.goalH = FAST_PLANS[d.p]; save(); rerenderView(); };
ACT["fast-start"] = () => { S.fasting.active = { start: Date.now(), goalH: FAST_PLANS[S.fasting.plan] }; save(); vibrate(); rerenderView(); toast("Fasten gestartet – viel Erfolg!"); };
ACT["fast-stop"] = () => {
  const a = S.fasting.active; if (!a) return;
  const done = Date.now() - a.start >= a.goalH * 3600000;
  if (!done && !confirm("Fasten jetzt beenden? Das Ziel ist noch nicht erreicht.")) return;
  if (Date.now() - a.start > 10 * 60000) S.fasting.history.push({ start: a.start, end: Date.now(), goalH: a.goalH });
  S.fasting.active = null; save(); rerenderView(); toast(done ? "Super gemacht! 🎉" : "Fasten beendet");
};
CHG["fast-start"] = t => {
  const v = new Date(t.value).getTime();
  if (!v || v > Date.now()) return toast("Startzeit darf nicht in der Zukunft liegen");
  S.fasting.active.start = v; save(); rerenderView();
};
ACT["fast-del"] = d => { if (!confirm("Diesen Eintrag löschen?")) return; S.fasting.history = S.fasting.history.filter(h => String(h.start) !== d.s); save(); rerenderView(); };

/* ============ Diagramme ============ */
function barChart(vals, goals, labels) {
  const W = 320, H = 160, pl = 34, pb = 18, pt = 8, n = vals.length;
  const avgGoal = goals.reduce((s, x) => s + x, 0) / (goals.length || 1);
  const max = Math.max(avgGoal * 1.3, ...vals, 1);
  const bw = (W - pl) / n, ih = H - pt - pb, y = v => pt + ih * (1 - v / max);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  vals.forEach((v, i) => {
    const w = Math.max(1.5, bw * 0.7), x = pl + i * bw + (bw - w) / 2, h = v > 0 ? Math.max(2, ih * v / max) : 2;
    s += `<rect x="${x}" y="${H - pb - h}" width="${w}" height="${h}" rx="${Math.min(4, w / 2)}" fill="${v === 0 ? "var(--line)" : v > goals[i] * 1.05 ? "var(--warn)" : "var(--primary)"}"/>`;
    if (labels[i]) s += `<text x="${pl + i * bw + bw / 2}" y="${H - 4}" text-anchor="middle">${labels[i]}</text>`;
  });
  s += `<line x1="${pl}" x2="${W}" y1="${y(avgGoal)}" y2="${y(avgGoal)}" stroke="var(--muted)" stroke-dasharray="4 4"/><text x="0" y="${y(avgGoal) + 3}">${fmt(avgGoal)}</text><text x="0" y="${H - pb}">0</text>`;
  return s + `</svg>`;
}
function lineChart(points, from, to, target) {
  if (points.length < 2) return `<div class="empty" style="padding:14px">Trag dein Gewicht an mindestens zwei Tagen ein, dann siehst du hier deinen Verlauf.</div>`;
  const W = 320, H = 160, pl = 34, pb = 18, pt = 10, pr = 8;
  const ys = points.map(p => p.y).concat(target ? [target] : []);
  const mn = Math.floor(Math.min(...ys) - 1), mx = Math.ceil(Math.max(...ys) + 1);
  const x = t => pl + (W - pl - pr) * ((t - from) / Math.max(1, to - from)), y = v => pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn));
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  if (target) s += `<line x1="${pl}" x2="${W - pr}" y1="${y(target)}" y2="${y(target)}" stroke="var(--primary)" stroke-dasharray="4 4"/><text x="0" y="${y(target) + 3}">${fmt1(target)}</text>`;
  s += `<text x="0" y="${pt + 6}">${mx}</text>`;
  if (!target || Math.abs(y(target) - y(mn)) > 12) s += `<text x="0" y="${H - pb}">${mn}</text>`;
  s += `<polyline fill="none" stroke="var(--fat)" stroke-width="2.5" stroke-linejoin="round" points="${points.map(p => `${x(p.t)},${y(p.y)}`).join(" ")}"/>`;
  points.forEach(p => s += `<circle cx="${x(p.t)}" cy="${y(p.y)}" r="3.5" fill="var(--card)" stroke="var(--fat)" stroke-width="2"/>`);
  const fl = new Date(from).toLocaleDateString("de-DE", { day: "numeric", month: "short" }), tl = new Date(to).toLocaleDateString("de-DE", { day: "numeric", month: "short" });
  s += `<text x="${pl}" y="${H - 3}">${fl}</text><text x="${W - pr}" y="${H - 3}" text-anchor="end">${tl}</text>`;
  return s + `</svg>`;
}
function donut(segs, size = 130, stroke = 20, inner = "") {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, tot = segs.reduce((s, x) => s + x.v, 0) || 1;
  let off = 0, arcs = "";
  segs.forEach(sg => { const len = c * sg.v / tot; if (len > 0) arcs += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${sg.color}" stroke-width="${stroke}" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}"/>`; off += len; });
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--card2)" stroke-width="${stroke}"/>${arcs}</svg><div class="ring-txt">${inner}</div></div>`;
}

/* ============ Analyse ============ */
VIEWS.analysis = () => {
  const N = UI.anaRange, today = dkey();
  const keys = Array.from({ length: N }, (_, i) => addDays(today, i - N + 1));
  const data = keys.map(k => ({ k, n: dayN(k), goal: goalKcal(k), logged: dayEntries(k).length > 0, d: day(k), b: burned(k) }));
  const logged = data.filter(x => x.logged), L = logged.length || 1;
  const avg = key => logged.reduce((s, x) => s + x.n[key], 0) / L;
  const labels = keys.map((k, i) => { const d = parseKey(k); if (N === 7) return d.toLocaleDateString("de-DE", { weekday: "short" }).slice(0, 2); const step = N === 30 ? 5 : 15; return (N - 1 - i) % step === 0 ? `${d.getDate()}.${d.getMonth() + 1}.` : ""; });
  const inGoal = logged.filter(x => x.n.kcal <= x.goal * 1.05 && x.n.kcal >= x.goal * 0.75).length;
  const ac = avg("c"), ap = avg("p"), af = avg("f"), ekcal = ac * 4 + ap * 4 + af * 9 || 1;
  const nutr = [["Zucker", avg("sugar"), S.goals.sugar, "max.", "var(--carb)"], ["Ballaststoffe", avg("fiber"), 30, "mind.", "var(--primary)"], ["Salz", avg("salt"), 6, "max.", "var(--fat)"], ["Gesättigte Fette", avg("satfat"), 22, "max.", "var(--prot)"]];
  const from = parseKey(keys[0]).getTime(), to = parseKey(today).getTime();
  const wpts = sortedWeights().filter(w => w.date >= keys[0]).map(w => ({ t: parseKey(w.date).getTime(), y: w.kg }));
  const wchg = wpts.length >= 2 ? wpts[wpts.length - 1].y - wpts[0].y : null;
  const waterDays = data.filter(x => x.d.water > 0), waterOk = data.filter(x => x.d.water >= S.goals.water).length;
  const counts = {};
  logged.forEach(x => dayEntries(x.k).forEach(e => { counts[e.name] = counts[e.name] || { n: 0, kcal: 0 }; counts[e.name].n++; counts[e.name].kcal += entryN(e).kcal; }));
  const top = Object.entries(counts).sort((a, b) => b[1].n - a[1].n || b[1].kcal - a[1].kcal).slice(0, 8);
  const actDays = data.filter(x => x.b.total > 0);
  return `<header class="topbar"><h1>Analyse</h1></header>
    <div class="seg">${[7, 30, 90].map(n => `<button class="${N === n ? "on" : ""}" data-act="ana-range" data-n="${n}">${n} Tage</button>`).join("")}</div>
    ${!logged.length ? `<div class="card empty" style="margin-top:12px">In diesem Zeitraum gibt es noch keine Einträge. Trag ein paar Tage dein Essen ein, dann füllt sich die Analyse.</div>` : ""}
    <h2>Kalorien</h2>
    <div class="card">${barChart(data.map(x => x.n.kcal), data.map(x => x.goal), labels)}
      <div class="stat-grid" style="margin-top:10px"><div><b>${fmt(avg("kcal"))}</b><small class="muted">Ø kcal / Tag</small></div><div><b>${fmt(data.reduce((s, x) => s + x.goal, 0) / N)}</b><small class="muted">Ø Ziel</small></div><div><b>${inGoal}/${logged.length}</b><small class="muted">Tage im Ziel</small></div></div>
      <small class="muted" style="display:block;margin-top:8px">Durchschnitt nur über Tage mit Einträgen.</small></div>
    <h2>Makronährstoffe</h2>
    <div class="card"><div class="row" style="gap:18px">${donut([{ v: ac * 4, color: "var(--carb)" }, { v: ap * 4, color: "var(--prot)" }, { v: af * 9, color: "var(--fat)" }], 130, 20, `<b style="font-size:1.1rem">Ø</b><span>pro Tag</span>`)}
      <div class="grow">${[["Kohlenhydrate", ac, ac * 4, "var(--carb)", S.goals.cPct], ["Eiweiß", ap, ap * 4, "var(--prot)", S.goals.pPct], ["Fett", af, af * 9, "var(--fat)", S.goals.fPct]].map(m => `<div style="margin:6px 0"><span class="dot" style="background:${m[3]}"></span><b>${m[0]}</b><br><small class="muted">${fmt(m[1])} g · ${fmt(m[2] / ekcal * 100)} % (Ziel ${m[4]} %)</small></div>`).join("")}</div></div></div>
    <h2>Nährstoffe (Ø pro Tag)</h2>
    <div class="card">${nutr.map(x => `<div style="margin-bottom:10px"><div class="row between"><b>${x[0]}</b><span>${fmt1(x[1])} g <small class="muted">/ ${x[3]} ${x[2]} g</small></span></div>${bar(x[1], x[2], x[4])}</div>`).join("")}
      <small class="muted">Richtwerte für Erwachsene. Bei Produkten ohne Angabe fehlen Werte.</small></div>
    <h2>Gewicht</h2>
    <div class="card">${lineChart(wpts, from, to, S.profile.target)}
      <div class="stat-grid" style="margin-top:10px"><div><b>${fmt1(latestWeight())}</b><small class="muted">aktuell kg</small></div><div><b>${wchg == null ? "–" : (wchg > 0 ? "+" : "") + fmt1(wchg)}</b><small class="muted">Veränderung</small></div><div><b>${fmt1(S.profile.target)}</b><small class="muted">Ziel kg</small></div></div></div>
    <h2>Wasser & Bewegung</h2>
    <div class="card"><div class="stat-grid"><div><b>${waterDays.length ? fmt1(waterDays.reduce((s, x) => s + x.d.water, 0) / waterDays.length / 1000) : "–"} L</b><small class="muted">Ø Wasser</small></div><div><b>${waterOk}</b><small class="muted">Tage Wasserziel</small></div><div><b>${actDays.length ? fmt(actDays.reduce((s, x) => s + x.b.total, 0) / actDays.length) : "–"}</b><small class="muted">Ø kcal verbrannt</small></div></div></div>
    ${top.length ? `<h2>Am häufigsten gegessen</h2><div class="card">${top.map(([n, v], i) => `<div class="entry"><span class="pill">${i + 1}</span><div class="grow"><div class="nm">${esc(n)}</div></div><span class="kc">${v.n}×</span></div>`).join("")}</div>` : ""}
    <div style="height:10px"></div>`;
};
ACT["ana-range"] = d => { UI.anaRange = +d.n; rerenderView(); };

/* ============ Profil ============ */
VIEWS.profile = () => {
  const p = S.profile, g = S.goals, lw = latestWeight(), bmi = bmiOf(lw, p.height), mg = macroGoals(g.kcal);
  const startW = p.weight, prog = startW === p.target ? 1 : Math.max(0, Math.min(1, (startW - lw) / (startW - p.target)));
  const item = (act, ico, txt, sub = "") => `<button class="list-btn" data-act="${act}"><span class="ico">${ico}</span><span class="grow">${txt}${sub ? `<small class="muted" style="display:block">${sub}</small>` : ""}</span><span class="arrow">›</span></button>`;
  return `<header class="topbar"><h1>Profil</h1></header>
    <div class="card" style="text-align:center"><div style="font-size:3.2rem">🙂</div><b style="font-size:1.15rem">${{ lose: "Abnehmen", keep: "Gewicht halten", gain: "Zunehmen" }[p.goal]}</b>
      <div class="stat-grid" style="margin-top:14px"><div><b>${fmt1(lw)}</b><small class="muted">kg aktuell</small></div><div><b>${fmt1(p.target)}</b><small class="muted">kg Ziel</small></div><div><b>${fmt1(bmi)}</b><small class="muted">BMI · ${bmiLabel(bmi)}</small></div></div>
      ${p.goal !== "keep" ? `<div style="margin-top:14px;text-align:left"><small class="muted">Fortschritt seit Start (${fmt1(startW)} kg)</small>${bar(prog, 1, "var(--primary)", true)}<small class="muted">${fmt(prog * 100)} % geschafft</small></div>` : ""}</div>
    <div class="card"><div class="row between"><div><small class="muted">Tagesziel</small><br><b style="font-size:1.3rem">${fmt(g.kcal)} kcal</b></div><button class="btn small sec" data-act="goals-edit">Ändern</button></div>
      <div class="legend"><span><span class="dot" style="background:var(--carb)"></span>KH ${fmt(mg.c)} g</span><span><span class="dot" style="background:var(--prot)"></span>Eiweiß ${fmt(mg.p)} g</span><span><span class="dot" style="background:var(--fat)"></span>Fett ${fmt(mg.f)} g</span><span>💧 ${fmt1(g.water / 1000)} L</span><span>👣 ${fmt(g.steps)}</span></div></div>
    <div class="card">
      ${item("goals-edit", "🎯", "Ziele & Nährwerte", "Kalorien, Makros, Wasser, Schritte")}
      ${item("profile-edit", "👤", "Persönliche Daten", "Alter, Größe, Aktivität, Ziel")}
      ${item("weight-list", "⚖️", "Gewichtsverlauf", `${S.weights.length} Einträge`)}
      ${item("body-list", "📏", "Körpermaße", "Bauch, Hüfte, Brust, Arme …")}
      ${item("own-list", "⭐", "Eigene Lebensmittel", `${S.foods.length} gespeichert`)}
    </div>
    <div class="card">
      <div class="toggle"><span>Verbrannte Kalorien zum Tagesziel addieren<small class="muted" style="display:block">Sport und Schritte erhöhen dein Budget</small></span><input type="checkbox" ${S.settings.addBurned ? "checked" : ""} data-chg="addburned"></div>
      <label style="margin-top:4px">Darstellung</label>
      <div class="seg">${[["auto", "Automatisch"], ["light", "Hell"], ["dark", "Dunkel"]].map(([v, l]) => `<button class="${S.settings.theme === v ? "on" : ""}" data-act="theme" data-v="${v}">${l}</button>`).join("")}</div>
    </div>
    <div class="card">
      ${item("backup-export", "💾", "Backup speichern", "Alle Daten als Datei sichern")}
      ${item("backup-import", "📂", "Backup laden", "Daten aus einer Datei wiederherstellen")}
      ${item("about", "ℹ️", "Über Foodlog")}
      <button class="list-btn" data-act="reset"><span class="ico">🗑️</span><span class="grow" style="color:var(--warn)">Alle Daten löschen</span></button>
    </div>
    <input type="file" id="importfile" accept="application/json,.json" data-chg="import" style="display:none">
    <div style="height:10px"></div>`;
};
CHG.addburned = t => { S.settings.addBurned = t.checked; save(); };
ACT.theme = d => { S.settings.theme = d.v; save(); applyTheme(); rerenderView(); };
ACT["goals-edit"] = () => {
  const g = S.goals, auto = calcKcal({ ...S.profile, weight: latestWeight() }).kcal;
  openSheet({ id: "goals", full: true, render: () => `${head("Ziele & Nährwerte")}
    <form data-form="goals">
      <div class="card"><label style="margin-top:0">Kalorien pro Tag</label><input name="kcal" type="number" inputmode="numeric" value="${g.kcal}">
        <button type="button" class="btn sec small" style="margin-top:8px" data-act="goals-auto" data-v="${auto}">Automatisch berechnen (${fmt(auto)} kcal)</button></div>
      <div class="card"><h3>Makro-Verteilung in %</h3><div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
        <div><label>Kohlenh.</label><input name="cPct" type="number" inputmode="numeric" value="${g.cPct}" data-in="pctsum"></div>
        <div><label>Eiweiß</label><input name="pPct" type="number" inputmode="numeric" value="${g.pPct}" data-in="pctsum"></div>
        <div><label>Fett</label><input name="fPct" type="number" inputmode="numeric" value="${g.fPct}" data-in="pctsum"></div></div>
        <small class="muted" id="pctsum" style="display:block;margin-top:8px">Summe: ${g.cPct + g.pPct + g.fPct} % (muss 100 % sein)</small>
        <div class="chips" style="margin-top:10px"><button type="button" class="chip" data-act="macro-preset" data-v="50,20,30">Standard</button><button type="button" class="chip" data-act="macro-preset" data-v="40,30,30">Mehr Eiweiß</button><button type="button" class="chip" data-act="macro-preset" data-v="20,30,50">Low Carb</button><button type="button" class="chip" data-act="macro-preset" data-v="45,35,20">Muskelaufbau</button></div></div>
      <div class="card"><div class="grid2"><div><label style="margin-top:0">Wasser (ml)</label><input name="water" type="number" inputmode="numeric" step="250" value="${g.water}"></div>
        <div><label style="margin-top:0">Glasgröße (ml)</label><input name="glass" type="number" inputmode="numeric" value="${S.settings.glassMl}"></div>
        <div><label>Schritte</label><input name="steps" type="number" inputmode="numeric" step="500" value="${g.steps}"></div>
        <div><label>Zucker max. (g)</label><input name="sugar" type="number" inputmode="numeric" value="${g.sugar}"></div></div>
        <small class="muted" style="display:block;margin-top:8px">Zucker: Die WHO empfiehlt höchstens 50 g freien Zucker am Tag, besser 25 g. Foodlog zählt allen Zucker (auch aus Obst und Milch), deshalb ist 50 g ein guter Richtwert.</small></div>
      <button class="btn" type="submit">Speichern</button></form>` });
};
ACT["goals-auto"] = d => { const i = document.querySelector('[name="kcal"]'); if (i) i.value = d.v; };
ACT["macro-preset"] = d => { const [c, p, f] = d.v.split(","); const fm = document.querySelector('[data-form="goals"]'); fm.cPct.value = c; fm.pPct.value = p; fm.fPct.value = f; INP.pctsum(); };
INP.pctsum = () => { const fm = document.querySelector('[data-form="goals"]'); const s = num(fm.cPct.value) + num(fm.pPct.value) + num(fm.fPct.value); const el = $("#pctsum"); el.textContent = `Summe: ${fmt(s)} % (muss 100 % sein)`; el.style.color = Math.abs(s - 100) < 0.5 ? "" : "var(--warn)"; };
FORMS.goals = f => {
  const e = f.elements, c = num(e.cPct.value), p = num(e.pPct.value), fa = num(e.fPct.value);
  if (Math.abs(c + p + fa - 100) > 0.5) return toast("Die Makro-Verteilung muss zusammen 100 % ergeben");
  const kcal = num(e.kcal.value); if (kcal < 800 || kcal > 6000) return toast("Bitte ein realistisches Kalorienziel eingeben");
  Object.assign(S.goals, { kcal: r0(kcal), cPct: c, pPct: p, fPct: fa, water: Math.max(250, r0(num(e.water.value))), steps: Math.max(0, r0(num(e.steps.value))), sugar: Math.max(1, r0(num(e.sugar.value)) || 50) });
  S.settings.glassMl = Math.max(50, r0(num(e.glass.value)) || 250);
  save(); closeSheets(1); rerenderView(); toast("Ziele gespeichert");
};
ACT["profile-edit"] = () => {
  const p = S.profile;
  const sel = (name, opts, cur) => `<select name="${name}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  openSheet({ id: "profile", full: true, render: () => `${head("Persönliche Daten")}
    <form data-form="profile"><div class="card">
      <label style="margin-top:0">Ziel</label>${sel("goal", [["lose", "Abnehmen"], ["keep", "Gewicht halten"], ["gain", "Zunehmen"]], p.goal)}
      <label>Geschlecht</label>${sel("sex", [["m", "Männlich"], ["f", "Weiblich"]], p.sex)}
      <div class="grid2"><div><label>Alter</label><input name="age" type="number" inputmode="numeric" value="${p.age}"></div><div><label>Größe (cm)</label><input name="height" type="number" inputmode="numeric" value="${p.height}"></div>
      <div><label>Startgewicht (kg)</label><input name="weight" type="number" step="0.1" inputmode="decimal" value="${p.weight}"></div><div><label>Zielgewicht (kg)</label><input name="target" type="number" step="0.1" inputmode="decimal" value="${p.target}"></div></div>
      <label>Aktivität im Alltag</label>${sel("activity", ACT_LEVELS.map(a => [a[0], `${a[2]} – ${a[3]}`]), p.activity)}
      <label>Tempo</label>${sel("pace", PACES.map(a => [a[0], `${a[2]} (${a[3]})`]), p.pace)}
      <div class="toggle"><span>Kalorienziel neu berechnen</span><input type="checkbox" name="recalc" checked></div></div>
      <button class="btn" type="submit">Speichern</button></form>` });
};
FORMS.profile = f => {
  const e = f.elements;
  const p = Object.assign(S.profile, { goal: e.goal.value, sex: e.sex.value, age: num(e.age.value), height: num(e.height.value), weight: num(e.weight.value), target: num(e.target.value), activity: num(e.activity.value), pace: num(e.pace.value) });
  if (p.goal === "keep") p.target = latestWeight();
  if (e.recalc.checked) S.goals.kcal = calcKcal({ ...p, weight: latestWeight() }).kcal;
  save(); closeSheets(1); rerenderView(); toast(e.recalc.checked ? `Neues Tagesziel: ${fmt(S.goals.kcal)} kcal` : "Gespeichert");
};
ACT["weight-list"] = () => {
  openSheet({ id: "weightlist", full: true, render: () => {
    const ws = sortedWeights();
    const pts = ws.map(w => ({ t: parseKey(w.date).getTime(), y: w.kg }));
    return `${head("Gewichtsverlauf", `<button class="btn small" data-act="add-weight">+ Eintragen</button>`)}
      <div class="card">${lineChart(pts, pts.length ? pts[0].t : 0, pts.length ? pts[pts.length - 1].t : 1, S.profile.target)}</div>
      <div class="card">${[...ws].reverse().map((w, i, arr) => { const prev = arr[i + 1]; const df = prev ? w.kg - prev.kg : null; return `<button class="entry" data-act="weight-del" data-date="${w.date}"><div class="grow"><div class="nm">${parseKey(w.date).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</div>${df != null ? `<small class="muted">${df > 0 ? "+" : ""}${fmt1(df)} kg</small>` : ""}</div><span class="kc">${fmt1(w.kg)} kg</span></button>`; }).join("") || `<div class="empty">Noch keine Einträge.</div>`}
      <small class="muted">Tippe auf einen Eintrag, um ihn zu löschen.</small></div>`;
  } });
};
ACT["weight-del"] = d => {
  if (S.weights.length <= 1) return toast("Der letzte Eintrag bleibt erhalten");
  if (!confirm("Diesen Gewichtseintrag löschen?")) return;
  S.weights = S.weights.filter(w => w.date !== d.date); save(); refreshSheet(sheetById("weightlist")); rerenderView();
};
const BODY_FIELDS = [["waist", "Bauch (cm)"], ["hip", "Hüfte (cm)"], ["chest", "Brust (cm)"], ["arm", "Oberarm (cm)"], ["thigh", "Oberschenkel (cm)"], ["fat", "Körperfett (%)"]];
ACT["body-list"] = () => {
  openSheet({ id: "body", full: true, render: () => {
    const list = [...S.body].sort((a, b) => a.date < b.date ? 1 : -1);
    const last = list[0] || {};
    return `${head("Körpermaße")}
      <form data-form="body" class="card"><label style="margin-top:0">Datum</label><input name="date" type="date" value="${dkey()}">
        <div class="grid2">${BODY_FIELDS.map(([k, l]) => `<div><label>${l}</label><input name="${k}" type="number" step="0.1" inputmode="decimal" placeholder="${last[k] != null ? fmt1(last[k]) : ""}"></div>`).join("")}</div>
        <div class="btns"><button class="btn" type="submit">Speichern</button></div></form>
      ${list.length ? `<div class="card">${list.map(b => `<button class="entry" data-act="body-del" data-id="${b.id}"><div class="grow"><div class="nm">${parseKey(b.date).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })}</div><small class="muted">${BODY_FIELDS.filter(([k]) => b[k] != null).map(([k, l]) => `${l.split(" ")[0]} ${fmt1(b[k])}`).join(" · ")}</small></div></button>`).join("")}<small class="muted">Tippe auf einen Eintrag, um ihn zu löschen.</small></div>` : ""}`;
  } });
};
FORMS.body = f => {
  const e = f.elements, rec = { id: uid(), date: e.date.value || dkey() }; let any = false;
  BODY_FIELDS.forEach(([k]) => { if (e[k].value.trim() !== "") { rec[k] = num(e[k].value); any = true; } });
  if (!any) return toast("Bitte mindestens einen Wert eintragen");
  S.body.push(rec); save(); refreshSheet(sheetById("body")); toast("Maße gespeichert");
};
ACT["body-del"] = d => { if (!confirm("Eintrag löschen?")) return; S.body = S.body.filter(b => b.id !== d.id); save(); refreshSheet(sheetById("body")); };
ACT["own-list"] = () => {
  openSheet({ id: "ownlist", full: true, render: () => `${head("Eigene Lebensmittel", `<button class="btn small" data-act="own-food-new">+ Neu</button>`)}
    <div class="card">${S.foods.length ? S.foods.map(f => `<button class="list-btn" data-act="own-food-edit" data-key="${esc(f.key)}"><span class="ico">⭐</span><span class="grow">${esc(f.name)}<small class="muted" style="display:block">${esc([f.brand, per100Line(f)].filter(Boolean).join(" · "))}</small></span><span class="arrow">›</span></button>`).join("") : `<div class="empty">Noch keine eigenen Lebensmittel. Du kannst sie auch direkt beim Hinzufügen oder nach einem Scan anlegen.</div>`}</div>` });
};
ACT["backup-export"] = () => {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `foodlog-backup-${dkey()}.json`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast("Backup wird gespeichert (Ordner „Downloads“)", 3000);
};
ACT["backup-import"] = () => $("#importfile").click();
CHG.import = t => {
  const file = t.files && t.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!d || typeof d !== "object" || !d.days || !d.profile) throw 0;
      if (!confirm("Backup laden? Deine aktuellen Daten werden dadurch ersetzt.")) return;
      localStorage.setItem(STORE_KEY, JSON.stringify(d)); S = load(); UI.date = dkey(); render(); toast("Backup geladen");
    } catch (e) { toast("Diese Datei ist kein gültiges Foodlog-Backup"); }
    t.value = "";
  };
  r.readAsText(file);
};
ACT.reset = () => {
  if (!confirm("Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.")) return;
  if (!confirm("Ganz sicher? Tipp: Vorher ein Backup speichern.")) return;
  localStorage.removeItem(STORE_KEY); S = defaults(); OB.step = 0; UI.tab = "diary"; render();
};
ACT.about = () => {
  openSheet({ id: "about", render: () => `${head("Über Foodlog")}
    <div style="text-align:center;font-size:3rem">🥗</div>
    <p>Dein persönlicher Kalorienzähler. Alle Einträge bleiben nur auf diesem Handy gespeichert – kein Konto, keine Werbung, keine Kosten.</p>
    <p class="muted" style="font-size:.9rem">Produktdaten und Barcodes kommen aus <b>Open Food Facts</b>, einer freien Datenbank, an der jeder mitmachen kann (Lizenz ODbL). Grundnahrungsmittel sind Durchschnittswerte. Die Kalorienberechnung nutzt die Mifflin-St-Jeor-Formel – sie ist ein Richtwert und ersetzt keine ärztliche Beratung.</p>
    <p class="muted" style="font-size:.9rem">Wichtig: Wenn du die Browserdaten löschst, sind auch die Einträge weg. Speicher ab und zu ein Backup.</p>
    <p class="muted" style="font-size:.8rem">Version 1.0</p>` });
};

/* ============ Start ============ */
function boot() {
  render();
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
  let lastToday = dkey();
  setInterval(() => {
    const t = dkey();
    if (t !== lastToday) { if (UI.date === lastToday) UI.date = t; lastToday = t; if (S.profile && !sheets.length) rerenderView(); }
    if (UI.tab === "fasting" && S.profile) {
      const el = $("#fasttime"); const a = S.fasting.active, last = S.fasting.history[S.fasting.history.length - 1];
      if (el) el.textContent = a ? hms(Date.now() - a.start) : last ? hms(Date.now() - last.end) : "00:00:00";
      const p = $("#fastpct"); if (p && a) p.textContent = fmt((Date.now() - a.start) / (a.goalH * 36000)) + " %";
      if (new Date().getSeconds() === 0 && !sheets.length && !(document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName))) rerenderView();
    }
  }, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && S.profile && !sheets.length) { const t = dkey(); if (UI.date !== t && UI.date === lastToday) UI.date = t; lastToday = t; rerenderView(); } });
}
