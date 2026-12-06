"use strict";
/* =========================================================
   analysis.js – Auswertung (Ernährung, Aktivität, Körper, Fasten)
   ========================================================= */
const RANGES = [[7, "Woche"], [30, "Monat"], [90, "3 Monate"], [180, "6 Monate"], [365, "Jahr"]];
const ANA_TABS = [["nutrition", "Ernährung"], ["activity", "Aktivität", "activity"], ["body", "Körper", "body"], ["water", "Wasser", "water"], ["fasting", "Fasten", "fasting"]];
function rangeKeys(N) { const t = dkey(); return Array.from({ length: N }, (_, i) => addDays(t, i - N + 1)); }
// Bei langen Zeiträumen werden Tage zu Wochen bzw. Monaten zusammengefasst
function bucketize(keys, valFn, mode = "avg") {
  const N = keys.length, size = N <= 31 ? 1 : N <= 180 ? 7 : 30, out = [];
  for (let i = 0; i < N; i += size) {
    const ks = keys.slice(i, i + size), vals = ks.map(valFn).filter(v => v != null);
    const v = !vals.length ? 0 : mode === "sum" ? vals.reduce((s, x) => s + x, 0) : vals.reduce((s, x) => s + x, 0) / vals.length;
    out.push({ k: ks[0], v, size });
  }
  return out;
}
function bucketLabels(bs, N) {
  return bs.map((b, i) => { const d = parseKey(b.k);
    if (N === 7) return d.toLocaleDateString("de-DE", { weekday: "short" }).slice(0, 2);
    const every = Math.ceil(bs.length / 6); return i % every === 0 ? (b.size >= 30 ? d.toLocaleDateString("de-DE", { month: "short" }) : `${d.getDate()}.${d.getMonth() + 1}.`) : ""; });
}
VIEWS.analysis = () => {
  const N = UI.anaRange, tabs = ANA_TABS.filter(t => !t[2] || mod(t[2]));
  if (!tabs.some(t => t[0] === UI.anaTab)) UI.anaTab = "nutrition";
  const body = { nutrition: anaNutrition, activity: anaActivity, body: anaBody, water: anaWater, fasting: anaFasting }[UI.anaTab](N);
  return `<header class="topbar"><h1>Auswertung</h1></header>
    <div class="chips">${tabs.map(([v, l]) => `<button class="chip ${UI.anaTab === v ? "on" : ""}" data-act="ana-tab" data-v="${v}">${l}</button>`).join("")}</div>
    <div class="seg" style="margin:6px 0 4px">${RANGES.map(([n, l]) => `<button class="${N === n ? "on" : ""}" data-act="ana-range" data-n="${n}">${l}</button>`).join("")}</div>
    ${body}<div style="height:16px"></div>`;
};
ACT["ana-tab"] = d => { UI.anaTab = d.v; rerenderView(); };
ACT["ana-range"] = d => { UI.anaRange = +d.n; rerenderView(); };
function anaNutrition(N) {
  const keys = rangeKeys(N), logged = keys.filter(k => dayEntries(k).length), L = logged.length || 1;
  const avg = key => logged.reduce((s, k) => s + dayN(k)[key], 0) / L;
  const bs = bucketize(keys, k => dayEntries(k).length ? En(dayN(k).kcal) : null), gs = bucketize(keys, k => En(goalKcal(k)));
  const inGoal = logged.filter(k => { const n = dayN(k).kcal, g = goalKcal(k); return n <= g * 1.05 && n >= g * 0.8; }).length;
  const ac = avg("c"), ap = avg("p"), af = avg("f"), ek = ac * 4 + ap * 4 + af * 9 || 1, g = S.goals;
  const nutr = [["Zucker", avg("sugar"), g.sugar, "max.", "var(--carb)"], ["Ballaststoffe", avg("fiber"), g.fiber, "mind.", "var(--good)"], ["Salz", avg("salt"), g.salt, "max.", "var(--muted)"], ["Gesättigte Fette", avg("satfat"), Math.round(baseGoal() * .1 / 9), "max.", "var(--fat)"]];
  const mealsAvg = MEALS.map(m => [m, logged.reduce((s, k) => s + mealN(k, m.id).kcal, 0) / L]);
  const counts = {}; logged.forEach(k => dayEntries(k).forEach(e => { (counts[e.name] = counts[e.name] || { n: 0, kcal: 0 }); counts[e.name].n++; counts[e.name].kcal += entryN(e).kcal; }));
  const top = Object.entries(counts).sort((a, b) => b[1].n - a[1].n).slice(0, 10);
  const topKcal = Object.entries(counts).sort((a, b) => b[1].kcal - a[1].kcal).slice(0, 5);
  if (!logged.length) return `<div class="card empty">In diesem Zeitraum gibt es noch keine Einträge.</div>`;
  return `<div class="card"><div class="row between"><h3 style="margin:0">Kalorien</h3><small class="muted">Ø pro Tag</small></div>${barChart(bs.map(b => b.v), gs.map(b => b.v), bucketLabels(bs, N))}
      <div class="stat-grid" style="margin-top:10px"><div><b>${fen(avg("kcal"))}</b><small>Ø ${EU()} / Tag</small></div><div><b>${fen(keys.reduce((s, k) => s + goalKcal(k), 0) / N)}</b><small>Ø Ziel</small></div><div><b>${inGoal}/${logged.length}</b><small>Tage im Ziel</small></div></div></div>
    <div class="card"><h3>Makronährstoffe (Ø)</h3><div class="row" style="gap:18px">${donut([{ v: ac * 4, color: "var(--carb)" }, { v: ap * 4, color: "var(--prot)" }, { v: af * 9, color: "var(--fat)" }], 120, 18, `<b>Ø</b><span>pro Tag</span>`)}
      <div class="grow">${[["Kohlenhydrate", ac, ac * 4, "var(--carb)", g.cPct], ["Eiweiß", ap, ap * 4, "var(--prot)", g.pPct], ["Fett", af, af * 9, "var(--fat)", g.fPct]].map(m => `<div style="margin:6px 0"><span class="dot" style="background:${m[3]}"></span><b>${m[0]}</b><br><small class="muted">${fmt(m[1])} g · ${fmt(m[2] / ek * 100)} % (Ziel ${m[4]} %)</small></div>`).join("")}</div></div></div>
    <div class="card"><h3>Nährstoffe (Ø pro Tag)</h3>${nutr.map(x => `<div class="nrow"><div class="row between"><span>${x[0]}</span><span><b>${fmt1(x[1])} g</b> <small class="muted">/ ${x[3]} ${x[2]} g</small></span></div>${bar(x[1], x[2], x[4])}</div>`).join("")}</div>
    <div class="card"><h3>Mahlzeiten (Ø ${EU()})</h3>${mealsAvg.map(([m, v]) => `<div class="nrow"><div class="row between"><span>${m.ico} ${m.name}</span><b>${fe(v)}</b></div>${bar(v, baseGoal() * S.goals.split[m.id] / 100, "var(--accent)")}</div>`).join("")}</div>
    ${top.length ? `<div class="card list-card"><h3 style="padding-top:12px">Am häufigsten gegessen</h3>${top.map(([n, v], i) => `<div class="entry"><span class="pill">${i + 1}</span><div class="grow"><div class="nm">${esc(n)}</div></div><span class="kc">${v.n}×</span></div>`).join("")}</div>` : ""}
    ${topKcal.length ? `<div class="card list-card"><h3 style="padding-top:12px">Größte Kalorienquellen</h3>${topKcal.map(([n, v]) => `<div class="entry"><div class="grow"><div class="nm">${esc(n)}</div></div><span class="kc">${fe(v.kcal)}</span></div>`).join("")}</div>` : ""}`;
}
function anaActivity(N) {
  const keys = rangeKeys(N), steps = bucketize(keys, k => day(k).steps || 0), kc = bucketize(keys, k => En(burned(k).total));
  const actDays = keys.filter(k => burned(k).total > 0), sd = keys.filter(k => day(k).steps > 0);
  const kinds = {}; keys.forEach(k => day(k).acts.forEach(a => { (kinds[a.name] = kinds[a.name] || { n: 0, kcal: 0, ico: a.ico }); kinds[a.name].n++; kinds[a.name].kcal += a.kcal; }));
  return `<div class="card"><h3>Schritte</h3>${barChart(steps.map(b => b.v), steps.map(() => S.goals.steps), bucketLabels(steps, N), { noOver: true, color: "var(--good)" })}
      <div class="stat-grid" style="margin-top:10px"><div><b>${sd.length ? fmt(sd.reduce((s, k) => s + day(k).steps, 0) / sd.length) : "–"}</b><small>Ø Schritte</small></div><div><b>${keys.filter(k => day(k).steps >= S.goals.steps).length}</b><small>Tage im Ziel</small></div><div><b>${fmt(keys.reduce((s, k) => s + day(k).steps, 0))}</b><small>gesamt</small></div></div></div>
    <div class="card"><h3>Verbrannte Energie</h3>${barChart(kc.map(b => b.v), null, bucketLabels(kc, N), { color: "var(--prot)" })}
      <div class="stat-grid" style="margin-top:10px"><div><b>${actDays.length ? fen(actDays.reduce((s, k) => s + burned(k).total, 0) / actDays.length) : "–"}</b><small>Ø ${EU()} / Tag</small></div><div><b>${keys.reduce((s, k) => s + day(k).acts.length, 0)}</b><small>Trainings</small></div><div><b>${fen(keys.reduce((s, k) => s + burned(k).total, 0))}</b><small>${EU()} gesamt</small></div></div></div>
    ${Object.keys(kinds).length ? `<div class="card list-card"><h3 style="padding-top:12px">Deine Trainings</h3>${Object.entries(kinds).sort((a, b) => b[1].n - a[1].n).map(([n, v]) => `<div class="entry"><span style="font-size:1.3rem">${v.ico}</span><div class="grow"><div class="nm">${esc(n)}</div><small class="muted">${v.n}×</small></div><span class="kc">${fe(v.kcal)}</span></div>`).join("")}</div>` : ""}`;
}
function anaBody(N) {
  const keys = rangeKeys(N), from = parseKey(keys[0]).getTime(), to = parseKey(dkey()).getTime();
  const wp = sortedWeights().filter(w => w.date >= keys[0]).map(w => ({ t: parseKey(w.date).getTime(), y: w.kg }));
  const chg = wp.length >= 2 ? wp[wp.length - 1].y - wp[0].y : null, lw = latestWeight(), p = S.profile;
  const total = lw - p.startWeight, toGo = lw - p.target;
  const pct = p.startWeight === p.target ? 1 : clamp01((p.startWeight - lw) / (p.startWeight - p.target));
  return `<div class="card"><h3>Gewicht</h3>${lineChart(wp, from, to, p.target)}
      <div class="stat-grid" style="margin-top:10px"><div><b>${fmt1(lw)}</b><small>kg aktuell</small></div><div><b>${chg == null ? "–" : (chg > 0 ? "+" : "") + fmt1(chg)}</b><small>im Zeitraum</small></div><div><b>${fmt1(bmiOf(lw, p.height))}</b><small>BMI</small></div></div></div>
    <div class="card"><h3>Dein Fortschritt</h3><div class="row between"><small class="muted">Start ${fmt1(p.startWeight)} kg</small><small class="muted">Ziel ${fmt1(p.target)} kg</small></div>${bar(pct, 1, "var(--good)")}
      <p style="margin:8px 0 0">${p.goal === "keep" ? "Ziel: Gewicht halten." : `${total > 0 ? "+" : ""}${fmt1(total)} kg seit Start · noch ${fmt1(Math.abs(toGo))} kg bis zum Ziel (${fmt(pct * 100)} %).`}</p></div>
    ${BODY_TYPES.filter(([k]) => k !== "bp").map(([k, l, u]) => { const pts = S.body.filter(b => b.type === k && b.date >= keys[0]).sort((a, b) => a.date < b.date ? -1 : 1).map(b => ({ t: parseKey(b.date).getTime(), y: +b.v })); return pts.length ? `<div class="card"><h3>${l} (${u})</h3>${lineChart(pts, from, to)}</div>` : ""; }).join("")}`;
}
function anaWater(N) {
  const keys = rangeKeys(N), w = bucketize(keys, k => (day(k).water || 0) / 1000), wd = keys.filter(k => day(k).water > 0);
  return `<div class="card"><h3>Wasser (Liter)</h3>${barChart(w.map(b => b.v), w.map(() => S.goals.water / 1000), bucketLabels(w, N), { noOver: true, color: "var(--water)" })}
    <div class="stat-grid" style="margin-top:10px"><div><b>${wd.length ? fmt1(wd.reduce((s, k) => s + day(k).water, 0) / wd.length / 1000) : "–"} l</b><small>Ø pro Tag</small></div><div><b>${keys.filter(k => day(k).water >= S.goals.water).length}</b><small>Tage im Ziel</small></div><div><b>${fmt1(keys.reduce((s, k) => s + day(k).water, 0) / 1000)} l</b><small>gesamt</small></div></div></div>`;
}
function anaFasting(N) {
  const from = parseKey(rangeKeys(N)[0]).getTime(), h = S.fasting.history.filter(x => x.start >= from);
  const keys = rangeKeys(N), bs = bucketize(keys, k => { const l = h.filter(x => dkey(new Date(x.end)) === k); return l.length ? Math.max(...l.map(x => (x.end - x.start) / 36e5)) : null; });
  const durs = h.map(x => (x.end - x.start) / 36e5);
  return `<div class="card"><h3>Fastenzeiten (Stunden)</h3>${barChart(bs.map(b => b.v), bs.map(() => fastGoalH()), bucketLabels(bs, N), { noOver: true })}
    <div class="stat-grid" style="margin-top:10px"><div><b>${h.length}</b><small>Fastenzeiten</small></div><div><b>${durs.length ? fmt1(durs.reduce((s, x) => s + x, 0) / durs.length) : "–"}</b><small>Ø Stunden</small></div><div><b>${h.filter(x => (x.end - x.start) / 36e5 >= x.goalH).length}</b><small>Ziel erreicht</small></div></div></div>`;
}
