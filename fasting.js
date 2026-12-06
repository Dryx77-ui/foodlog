"use strict";
/* =========================================================
   fasting.js – Intervallfasten (Tagespläne & Fastentage)
   ========================================================= */
const FAST_PLANS = {
  "12:12": { type: "hours", h: 12, level: "Einsteiger", desc: "Das leichteste Fasten: 12 Std. fasten, 12 Std. essen." },
  "13:11": { type: "hours", h: 13, level: "Einsteiger", desc: "Sanfter Einstieg mit 13 Std. Essenspause." },
  "14:10": { type: "hours", h: 14, level: "Einsteiger", desc: "Der einfache Einstieg: 14 Std. fasten, 10 Std. essen." },
  "15:9": { type: "hours", h: 15, level: "Fortgeschritten", desc: "15 Std. fasten, 9 Std. Essensfenster." },
  "16:8": { type: "hours", h: 16, level: "Fortgeschritten", desc: "Der Klassiker: 16 Std. fasten, 8 Std. essen. Meist fällt das Frühstück weg." },
  "17:7": { type: "hours", h: 17, level: "Fortgeschritten", desc: "17 Std. fasten, 7 Std. essen." },
  "18:6": { type: "hours", h: 18, level: "Profi", desc: "18 Std. fasten, 6 Std. für zwei Mahlzeiten." },
  "19:5": { type: "hours", h: 19, level: "Profi", desc: "19 Std. fasten, 5 Std. essen." },
  "20:4": { type: "hours", h: 20, level: "Profi", desc: "20 Std. fasten, 4 Std. Essensfenster („Warrior Diet“)." },
  "23:1": { type: "hours", h: 23, level: "Profi", desc: "Eine Mahlzeit am Tag (OMAD)." },
  "36 Std.": { type: "hours", h: 36, level: "Profi", desc: "Einmal einen ganzen Tag und zwei Nächte fasten." },
  "6:1": { type: "days", n: 1, level: "Fastentage", desc: "6 Tage normal essen, 1 Fastentag mit ca. 500 kcal." },
  "5:2": { type: "days", n: 2, level: "Fastentage", desc: "5 Tage normal essen, 2 Fastentage mit je ca. 500 kcal." },
  "1:1": { type: "days", alt: true, level: "Fastentage", desc: "Jeden zweiten Tag ein Fastentag mit ca. 500 kcal (Alternate Day)." },
};
const FAST_PHASES = [
  [0, "🍽️", "Blutzucker steigt", "Dein Körper verdaut die letzte Mahlzeit, Insulin wird ausgeschüttet."],
  [3, "📉", "Blutzucker sinkt", "Der Blutzucker normalisiert sich, Insulin fällt."],
  [9, "⚖️", "Blutzucker stabil", "Der Körper nutzt seine Zuckerspeicher in Leber und Muskeln."],
  [12, "🔥", "Fettverbrennung", "Die Zuckerspeicher leeren sich, Fett wird verstärkt als Energie genutzt."],
  [16, "⚡", "Ketose", "Die Leber bildet Ketonkörper aus Fett als Energiequelle."],
  [18, "♻️", "Autophagie", "Zellen beginnen mit dem Recycling alter Bestandteile."],
  [24, "✨", "Tiefe Autophagie", "Lange Fastenphase – denk an genug Flüssigkeit."],
];
const WEEKDAYS = [[1, "Mo"], [2, "Di"], [3, "Mi"], [4, "Do"], [5, "Fr"], [6, "Sa"], [0, "So"]];
function fastPlan() { return FAST_PLANS[S.fasting.plan] || FAST_PLANS["16:8"]; }
function fastGoalH() { const a = S.fasting.active; return a ? a.goalH : fastPlan().h || 16; }
function hms(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return `${z2(Math.floor(s / 3600))}:${z2(Math.floor(s / 60) % 60)}:${z2(s % 60)}`; }
function hm(ms) { const m = Math.max(0, Math.floor(ms / 60000)); return `${Math.floor(m / 60)} Std. ${m % 60} Min.`; }
function curPhase(h) { return FAST_PHASES.filter(p => h >= p[0]).length - 1; }
// Nächster geplanter Fastenstart (aus der Startzeit im Plan)
function nextPlannedStart() { const [hh, mm] = (S.fasting.start || "20:00").split(":").map(Number); const d = new Date(); d.setHours(hh, mm, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1); return d; }
function fastingDiaryCard() {
  const a = S.fasting.active, el = Date.now() - a.start, h = el / 36e5, pct = el / (a.goalH * 36e5), ph = FAST_PHASES[curPhase(h)];
  return `<button class="card fast-card" data-act="tab" data-tab="fasting">${ring(56, 6, pct, pct >= 1 ? "var(--good)" : "var(--accent)", `<span style="font-size:1.3rem">${ph[1]}</span>`)}
    <span class="grow"><b>${pct >= 1 ? "Fastenziel erreicht!" : "Du fastest"}</b><small class="muted" style="display:block">${hm(el)} von ${a.goalH} Std. · ${ph[2]}</small></span><span class="arrow">›</span></button>`;
}
VIEWS.fasting = () => {
  const F = S.fasting, pl = fastPlan(), a = F.active, now = Date.now();
  let top;
  if (pl.type === "days") {
    const k = dkey(), fd = isFastingDay(k), n = dayN(k).kcal;
    top = `<div class="card center">${ring(220, 16, fd ? n / 500 : n / goalKcal(k), fd && n > 500 ? "var(--bad)" : "var(--accent)", `<span>${fd ? "Heute ist Fastentag" : "Heute normal essen"}</span><b>${fen(n)}</b><span>von ${fen(fd ? 500 : goalKcal(k))} ${EU()}</span>`)}
      <p class="muted" style="margin:12px 0 0">${pl.desc}</p></div>
      <div class="card"><b>${pl.alt ? "Fastentage im Wechsel" : `Deine ${pl.n} Fastentag${pl.n > 1 ? "e" : ""} pro Woche`}</b>
      ${pl.alt ? `<p class="muted" style="margin:6px 0">Start des Rhythmus:</p><div class="row"><input type="date" value="${F.altStart || dkey()}" data-chg="fast-alt"></div>`
        : `<div class="wdays">${WEEKDAYS.map(([v, l]) => `<button class="${F.weekdays.includes(v) ? "on" : ""}" data-act="fast-wd" data-v="${v}">${l}</button>`).join("")}</div>`}
      <div class="week-mini">${Array.from({ length: 7 }, (_, i) => { const x = addDays(k, i); return `<div class="${isFastingDay(x) ? "on" : ""}"><small>${parseKey(x).toLocaleDateString("de-DE", { weekday: "short" }).slice(0, 2)}</small><b>${parseKey(x).getDate()}</b></div>`; }).join("")}</div>
      <small class="muted">An Fastentagen liegt dein Kalorienziel im Tagebuch automatisch bei 500 ${EU() === "kJ" ? "kcal" : "kcal"}.</small></div>`;
  } else if (a) {
    const el = now - a.start, h = el / 36e5, pct = el / (a.goalH * 36e5), done = pct >= 1, ci = curPhase(h);
    // Phasen-Markierungen auf dem Ring
    const marks = FAST_PHASES.filter(p => p[0] > 0 && p[0] < a.goalH).map(p => { const ang = (p[0] / a.goalH) * 2 * Math.PI - Math.PI / 2, R = 101; return `<span class="pmark ${h >= p[0] ? "on" : ""}" style="left:${110 + R * Math.cos(ang)}px;top:${110 + R * Math.sin(ang)}px">${p[1]}</span>`; }).join("");
    top = `<div class="card center"><div class="fast-ring">${ring(220, 16, pct, done ? "var(--good)" : "var(--accent)", `<span>${done ? "Geschafft! 🎉" : "Verstrichene Zeit"}</span><b id="fasttime">${hms(el)}</b><span id="fastleft">${done ? `+${hm(el - a.goalH * 36e5)}` : `noch ${hm(a.goalH * 36e5 - el)}`}</span>`)}${marks}</div>
      <div class="row between fast-times"><button data-act="fast-edit-start"><small class="muted">Gestartet</small><b>${dateLabel(dkey(new Date(a.start))) === "Heute" ? "" : dateLabel(dkey(new Date(a.start))) + ", "}${timeStr(a.start)} ✎</b></button>
        <div style="text-align:right"><small class="muted">Ziel (${a.goalH} Std.)</small><b style="display:block">${timeStr(a.start + a.goalH * 36e5)}</b></div></div>
      <button class="btn ${done ? "" : "sec"}" data-act="fast-stop">${done ? "Fasten beenden" : "Fasten vorzeitig beenden"}</button></div>
      <div class="card phase-now"><div class="row"><span style="font-size:2rem">${FAST_PHASES[ci][1]}</span><div class="grow"><small class="muted">Körperstatus</small><b style="display:block">${FAST_PHASES[ci][2]}</b><small class="muted">${FAST_PHASES[ci][3]}</small></div></div></div>`;
  } else {
    const last = F.history[F.history.length - 1], ns = nextPlannedStart();
    top = `<div class="card center">${ring(220, 16, 0, "var(--accent)", `<span>${last ? "Essensfenster seit" : "Bereit zum Fasten"}</span><b id="fasttime">${last ? hms(now - last.end) : S.fasting.plan}</b><span>${last ? `Geplanter Start ${timeStr(ns)}` : pl.desc.split(":")[0]}</span>`)}
      <div class="btns"><button class="btn" data-act="fast-start">Fasten starten</button></div>
      <div class="btns"><button class="btn sec" data-act="fast-start-at">Mit anderer Startzeit beginnen</button></div></div>`;
  }
  const hist = [...F.history].reverse().slice(0, 20), durs = F.history.map(h => (h.end - h.start) / 36e5);
  const reached = F.history.filter(h => (h.end - h.start) / 36e5 >= h.goalH).length;
  let fstreak = 0; { let k = dkey(); const days = new Set(F.history.filter(h => (h.end - h.start) / 36e5 >= h.goalH).map(h => dkey(new Date(h.end)))); if (!days.has(k)) k = addDays(k, -1); while (days.has(k)) { fstreak++; k = addDays(k, -1); } }
  return `<header class="topbar"><h1>Intervallfasten</h1></header>
    <button class="card plan-card" data-act="fast-plans"><span class="plan-badge">${esc(S.fasting.plan)}</span><span class="grow"><b>Dein Fastenplan</b><small class="muted" style="display:block">${pl.type === "days" ? (pl.alt ? "Jeden 2. Tag ein Fastentag" : `Fastentage: ${WEEKDAYS.filter(([v]) => S.fasting.weekdays.includes(v)).map(w => w[1]).join(", ") || "noch keine gewählt"}`) : `${pl.level} · ${pl.h} Std. fasten, Start ${S.fasting.start}`}</small></span><span class="arrow">Ändern ›</span></button>
    ${top}
    ${pl.type === "hours" ? `<h2>Fastenphasen</h2><div class="card list-card">${FAST_PHASES.filter(p => p[0] <= Math.max(fastGoalH(), 16)).map((p, i) => { const h = a ? (now - a.start) / 36e5 : -1, on = h >= p[0], cur = a && i === curPhase(h); return `<div class="phase ${on ? "on" : ""} ${cur ? "cur" : ""}"><span class="pi">${p[1]}</span><div class="grow"><b>${p[2]}</b> <small class="muted">ab ${p[0]} Std.</small><br><small class="muted">${p[3]}</small></div></div>`; }).join("")}</div>` : ""}
    <h2>Statistik</h2>
    <div class="card"><div class="stat-grid"><div><b>${F.history.length}</b><small>Fastenzeiten</small></div><div><b>${durs.length ? fmt1(durs.reduce((s, x) => s + x, 0) / durs.length) : "–"}</b><small>Ø Stunden</small></div><div><b>${fstreak}</b><small>Tage in Folge</small></div></div>
      ${F.history.length ? `<p class="muted" style="margin:10px 0 0;font-size:.9rem">Ziel erreicht: ${reached} von ${F.history.length} · Längste: ${fmt1(Math.max(...durs))} Std.</p>` : ""}</div>
    ${hist.length ? `<h2>Verlauf</h2><div class="card list-card">${hist.map(h => { const d = (h.end - h.start) / 36e5; return `<button class="entry" data-act="fast-hist" data-s="${h.start}"><span style="font-size:1.2rem">${d >= h.goalH ? "✅" : "⏹️"}</span><div class="grow"><div class="nm">${new Date(h.start).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" })}</div><small class="muted">${timeStr(h.start)} – ${timeStr(h.end)} · Ziel ${h.goalH} Std.</small></div><span class="kc">${fmt1(d)} Std.</span></button>`; }).join("")}</div>` : ""}
    <div style="height:16px"></div>`;
};
ACT["fast-plans"] = () => openSheet({ id: "fastplans", full: true, render: () => {
  const groups = ["Einsteiger", "Fortgeschritten", "Profi", "Fastentage"];
  return `${head("Fastenplan wählen")}${groups.map(g => `<div class="section-lbl">${g}</div><div class="plan-grid">${Object.entries(FAST_PLANS).filter(([, p]) => p.level === g).map(([k, p]) => `<button class="plan-tile ${S.fasting.plan === k ? "on" : ""}" data-act="fast-plan" data-p="${k}"><b>${k}</b><small>${esc(p.desc)}</small></button>`).join("")}</div>`).join("")}
    <div class="card" style="margin-top:14px"><label style="margin-top:0">Geplanter Fastenstart (für Tagespläne)</label><input type="time" value="${S.fasting.start}" data-chg="fast-starttime">
    <small class="muted" style="display:block;margin-top:6px">Ab dann beginnt deine Fastenzeit, z. B. nach dem Abendessen.</small></div>`;
} });
ACT["fast-plan"] = d => {
  S.fasting.plan = d.p; const p = FAST_PLANS[d.p];
  if (S.fasting.active && p.type === "hours") S.fasting.active.goalH = p.h;
  if (p.type === "days") { S.fasting.active = null; if (!p.alt && S.fasting.weekdays.length !== p.n) S.fasting.weekdays = p.n === 1 ? [1] : [1, 4]; if (p.alt && !S.fasting.altStart) S.fasting.altStart = dkey(); }
  save(); closeSheets(1); render(); toast(`Fastenplan ${d.p} gewählt`);
};
CHG["fast-starttime"] = t => { if (t.value) { S.fasting.start = t.value; save(); rerenderView(); } };
CHG["fast-alt"] = t => { if (t.value) { S.fasting.altStart = t.value; save(); rerenderView(); } };
ACT["fast-wd"] = d => {
  const v = +d.v, w = S.fasting.weekdays, pl = fastPlan();
  if (w.includes(v)) S.fasting.weekdays = w.filter(x => x !== v);
  else { if (w.length >= pl.n) w.shift(); w.push(v); }
  save(); rerenderView();
};
ACT["fast-start"] = () => { S.fasting.active = { start: Date.now(), goalH: fastPlan().h }; save(); vibrate(); rerenderView(); toast("Fasten gestartet – viel Erfolg!"); };
ACT["fast-start-at"] = () => openSheet({ id: "faststartat", render: () => `${head("Fastenstart")}
  <label>Wann hast du zuletzt gegessen?</label><input type="datetime-local" id="fsa" value="${dtLocal(Date.now())}">
  <div class="btns"><button class="btn" data-act="fast-start-at-ok">Starten</button></div>` });
ACT["fast-start-at-ok"] = () => { const v = new Date($("#fsa").value).getTime(); if (!v || v > Date.now()) return toast("Bitte eine Zeit in der Vergangenheit wählen"); S.fasting.active = { start: v, goalH: fastPlan().h }; save(); closeSheets(1); rerenderView(); };
ACT["fast-edit-start"] = () => openSheet({ id: "fastedit", render: () => `${head("Startzeit ändern")}
  <input type="datetime-local" id="fse" value="${dtLocal(S.fasting.active.start)}"><div class="btns"><button class="btn" data-act="fast-edit-ok">Speichern</button></div>` });
ACT["fast-edit-ok"] = () => { const v = new Date($("#fse").value).getTime(); if (!v || v > Date.now()) return toast("Startzeit darf nicht in der Zukunft liegen"); S.fasting.active.start = v; save(); closeSheets(1); rerenderView(); };
ACT["fast-stop"] = () => {
  const a = S.fasting.active; if (!a) return;
  const done = Date.now() - a.start >= a.goalH * 36e5;
  if (!done && !confirm("Fasten jetzt beenden? Dein Ziel ist noch nicht erreicht.")) return;
  if (Date.now() - a.start > 10 * 60000) S.fasting.history.push({ start: a.start, end: Date.now(), goalH: a.goalH });
  S.fasting.active = null; save(); rerenderView(); toast(done ? "Super gemacht! 🎉" : "Fasten beendet");
};
ACT["fast-hist"] = d => {
  const h = S.fasting.history.find(x => String(x.start) === d.s); if (!h) return;
  openSheet({ id: "fasthist", render: () => `${head("Fastenzeit bearbeiten")}
    <label>Start</label><input type="datetime-local" id="fhs" value="${dtLocal(h.start)}"><label>Ende</label><input type="datetime-local" id="fhe" value="${dtLocal(h.end)}">
    <div class="btns"><button class="btn danger" data-act="fast-hist-del" data-s="${h.start}">Löschen</button><button class="btn" data-act="fast-hist-save" data-s="${h.start}">Speichern</button></div>` });
};
ACT["fast-hist-save"] = d => { const h = S.fasting.history.find(x => String(x.start) === d.s); const s = new Date($("#fhs").value).getTime(), e = new Date($("#fhe").value).getTime(); if (!s || !e || e <= s) return toast("Bitte Zeiten prüfen"); h.start = s; h.end = e; save(); closeSheets(1); rerenderView(); };
ACT["fast-hist-del"] = d => { S.fasting.history = S.fasting.history.filter(x => String(x.start) !== d.s); save(); closeSheets(1); rerenderView(); };
// Timer jede Sekunde aktualisieren
setInterval(() => {
  if (!S.onboarded) return;
  const a = S.fasting.active, el = $("#fasttime");
  if (UI.tab === "fasting" && el) {
    if (a) { const ms = Date.now() - a.start; el.textContent = hms(ms); const l = $("#fastleft"); if (l) l.textContent = ms >= a.goalH * 36e5 ? `+${hm(ms - a.goalH * 36e5)}` : `noch ${hm(a.goalH * 36e5 - ms)}`; }
    else { const last = S.fasting.history[S.fasting.history.length - 1]; if (last) el.textContent = hms(Date.now() - last.end); }
    if (new Date().getSeconds() === 0 && !sheets.length) rerenderView();
  }
}, 1000);
