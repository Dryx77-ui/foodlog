"use strict";
/* =========================================================
   profile.js – Einrichtung (Onboarding), Profil, Einstellungen
   ========================================================= */
const OB = { step: 0 };
const PACES = [[0.25, "🐢", "Langsam", "0,25 kg pro Woche"], [0.5, "🚶", "Empfohlen", "0,5 kg pro Woche"], [0.75, "🏃", "Schnell", "0,75 kg pro Woche"], [1, "🚀", "Sehr schnell", "1 kg pro Woche"]];
function obSteps() { const p = S.profile, s = ["welcome", "goal", "sex", "body", "weight"]; if (p.goal !== "keep") s.push("target"); s.push("activity"); if (p.goal !== "keep") s.push("pace"); s.push("result"); return s; }
function opt(act, val, cur, e, t, sub) { return `<button class="opt ${String(cur) === String(val) ? "on" : ""}" data-act="${act}" data-v="${val}"><span class="e">${e}</span><span><b>${t}</b>${sub ? `<small class="muted">${sub}</small>` : ""}</span></button>`; }
function renderOnboarding() {
  const steps = obSteps(), st = steps[OB.step], p = S.profile, pr = OB.step / (steps.length - 1) * 100;
  let body = "";
  if (st === "welcome") body = `<div class="ob-hero">🥗</div><h1 class="center">Willkommen bei Foodlog</h1><p class="muted center">Beantworte ein paar Fragen, dann berechne ich deinen persönlichen Plan – Kalorien, Makros und wann du dein Ziel erreichst.</p>
    ${hasV2Data() && !S.importedV2 ? `<div class="card" style="margin-top:18px"><b>Daten aus Version 2 gefunden</b><small class="muted" style="display:block;margin:4px 0 10px">Deine Einträge, eigenen Lebensmittel, Rezepte, Favoriten und dein Gewicht übernehmen?</small><button class="btn sec" data-act="ob-import">Übernehmen</button></div>` : S.importedV2 ? `<div class="card" style="margin-top:18px">✅ Daten aus Version 2 übernommen.</div>` : ""}`;
  if (st === "goal") body = `<h1>Was ist dein Ziel?</h1><div class="opts">${opt("ob-set", "lose", p.goal, "📉", "Gewicht verlieren")}${opt("ob-set", "keep", p.goal, "⚖️", "Gewicht halten")}${opt("ob-set", "gain", p.goal, "📈", "Gewicht zunehmen")}</div>`;
  if (st === "sex") body = `<h1>Dein Geschlecht</h1><p class="muted">Für die Berechnung deines Grundumsatzes.</p><div class="opts">${opt("ob-sex", "f", p.sex, "👩", "Weiblich")}${opt("ob-sex", "m", p.sex, "👨", "Männlich")}</div>`;
  if (st === "body") body = `<h1>Wie alt und wie groß bist du?</h1><label>Alter (Jahre)</label><input id="ob-age" class="bigin" type="number" inputmode="numeric" value="${p.age}"><label>Größe (cm)</label><input id="ob-height" class="bigin" type="number" inputmode="numeric" value="${p.height}">`;
  if (st === "weight") body = `<h1>Wie viel wiegst du aktuell?</h1><label>Gewicht (kg)</label><input id="ob-weight" class="bigin" type="number" inputmode="decimal" step="0.1" value="${p.startWeight}">`;
  if (st === "target") body = `<h1>Was ist dein Zielgewicht?</h1><label>Zielgewicht (kg)</label><input id="ob-target" class="bigin" type="number" inputmode="decimal" step="0.1" value="${p.target}">
    <p class="muted">BMI bei Zielgewicht: ${fmt1(bmiOf(p.target, p.height))} (${bmiLabel(bmiOf(p.target, p.height))})</p>`;
  if (st === "activity") body = `<h1>Wie aktiv bist du im Alltag?</h1><p class="muted">Ohne Sport – Training trägst du später extra ein.</p><div class="opts">${ACT_LEVELS.map(a => opt("ob-act", a[0], p.activity, ["🪑", "🚶", "🧑‍🍳", "👷"][ACT_LEVELS.indexOf(a)], a[1], a[2])).join("")}</div>`;
  if (st === "pace") body = `<h1>Wie schnell möchtest du dein Ziel erreichen?</h1><div class="opts">${PACES.map(a => opt("ob-pace", a[0], p.pace, a[1], a[2], `${p.goal === "gain" ? "+" : "−"}${a[3]}`)).join("")}</div>`;
  if (st === "result") {
    const c = calcPlan(p, p.startWeight), mg = macroGoals(c.kcal);
    body = `<div class="ob-hero">🎯</div><h1 class="center">Dein persönlicher Plan</h1>
      <div class="card center" style="margin-top:14px"><small class="muted">Tägliches Kalorienziel</small><div class="result-kcal">${fmt(c.kcal)} kcal</div>
        ${p.goal !== "keep" ? `<p style="margin:6px 0 0">Du erreichst <b>${fmt1(p.target)} kg</b> voraussichtlich am <b>${c.reach.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })}</b>.</p>` : "<p>Damit hältst du dein Gewicht.</p>"}</div>
      <div class="card"><div class="stat-grid"><div><b>${fmt(mg.c)} g</b><small>Kohlenhydrate</small></div><div><b>${fmt(mg.p)} g</b><small>Eiweiß</small></div><div><b>${fmt(mg.f)} g</b><small>Fett</small></div></div>
      <p class="muted" style="margin:10px 0 0;font-size:.88rem">Grundumsatz ${fmt(c.bmr)} kcal · Gesamtbedarf ${fmt(c.tdee)} kcal. Alles kannst du später im Profil ändern.</p></div>`;
  }
  return `<div class="ob"><div class="row"><div class="prog grow"><i style="width:${pr}%"></i></div>${st !== "result" ? `<button class="link" data-act="ob-skip">Überspringen</button>` : ""}</div>
    <div class="ob-body">${body}</div>
    <div class="foot">${OB.step > 0 ? `<button class="btn sec" style="width:35%" data-act="ob-back">Zurück</button>` : ""}<button class="btn" data-act="ob-next">${st === "welcome" ? "Los geht's" : st === "result" ? "Zum Tagebuch" : "Weiter"}</button></div></div>`;
}
function obRead() {
  const g = id => { const el = document.getElementById(id); return el ? num(el.value) : null; }, p = S.profile;
  const a = g("ob-age"), h = g("ob-height"), w = g("ob-weight"), t = g("ob-target");
  if (a) p.age = a; if (h) p.height = h; if (w) p.startWeight = w; if (t) p.target = t;
}
ACT["ob-set"] = d => { S.profile.goal = d.v; render(); };
ACT["ob-sex"] = d => { S.profile.sex = d.v; render(); };
ACT["ob-act"] = d => { S.profile.activity = +d.v; render(); };
ACT["ob-pace"] = d => { S.profile.pace = +d.v; render(); };
ACT["ob-back"] = () => { obRead(); OB.step--; render(); };
ACT["ob-import"] = () => { if (importV2()) toast("Daten übernommen"); render(); };
ACT["ob-skip"] = () => { finishOnboarding(); };
ACT["ob-next"] = () => {
  obRead(); const st = obSteps()[OB.step], p = S.profile;
  if (st === "body" && (p.age < 14 || p.age > 100 || p.height < 120 || p.height > 230)) return toast("Bitte Alter und Größe prüfen");
  if (st === "weight" && (p.startWeight < 35 || p.startWeight > 300)) return toast("Bitte Gewicht prüfen");
  if (st === "target" && p.goal === "lose" && p.target >= p.startWeight) return toast("Zielgewicht sollte unter deinem Gewicht liegen");
  if (st === "target" && p.goal === "gain" && p.target <= p.startWeight) return toast("Zielgewicht sollte über deinem Gewicht liegen");
  if (st === "result") return finishOnboarding();
  OB.step++; render(); window.scrollTo(0, 0);
};
function finishOnboarding() {
  const p = S.profile; if (p.goal === "keep") p.target = p.startWeight;
  p.startDate = dkey(); if (!S.weights.some(w => w.date === dkey())) S.weights.push({ date: dkey(), kg: p.startWeight });
  S.goals.water = Math.max(1500, Math.round(p.startWeight * 35 / 250) * 250);
  S.onboarded = true; save(); try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  UI.tab = "diary"; render();
}

/* ---------- Profil ---------- */
VIEWS.profile = () => {
  const p = S.profile, g = S.goals, lw = latestWeight(), bmi = bmiOf(lw, p.height), plan = calcPlan(p), mg = macroGoals(baseGoal());
  const pct = p.startWeight === p.target ? 1 : clamp01((p.startWeight - lw) / (p.startWeight - p.target));
  const item = (act, ico, txt, sub = "") => `<button class="list-btn" data-act="${act}"><span class="ico">${ico}</span><span class="grow">${txt}${sub ? `<small class="muted" style="display:block">${sub}</small>` : ""}</span><span class="arrow">›</span></button>`;
  return `<header class="topbar"><h1>Profil</h1></header>
    <div class="card"><div class="row between"><div><small class="muted">${{ lose: "Gewicht verlieren", keep: "Gewicht halten", gain: "Gewicht zunehmen" }[p.goal]}</small><br><b style="font-size:1.3rem">${fmt1(lw)} kg</b> <span class="muted">→ ${fmt1(p.target)} kg</span></div>
      <div class="center"><b>${fmt1(bmi)}</b><small class="muted" style="display:block">BMI · ${bmiLabel(bmi)}</small></div></div>
      ${p.goal !== "keep" ? `<div style="margin-top:12px">${bar(pct, 1, "var(--good)")}<small class="muted">Start ${fmt1(p.startWeight)} kg · ${fmt(pct * 100)} % geschafft${plan.weeks > 0 && pct < 1 ? ` · Ziel voraussichtlich ${plan.reach.toLocaleDateString("de-DE", { month: "long", year: "numeric" })}` : ""}</small></div>` : ""}</div>
    <div class="card"><div class="row between"><div><small class="muted">Kalorienziel${g.auto ? " (automatisch)" : ""}</small><br><b style="font-size:1.3rem">${fe(baseGoal())}</b></div><button class="btn small" data-act="goals-edit">Ändern</button></div>
      <div class="legend"><span><span class="dot" style="background:var(--carb)"></span>KH ${fmt(mg.c)} g</span><span><span class="dot" style="background:var(--prot)"></span>Eiweiß ${fmt(mg.p)} g</span><span><span class="dot" style="background:var(--fat)"></span>Fett ${fmt(mg.f)} g</span></div></div>
    <div class="section-lbl">Ziele & Ernährung</div>
    <div class="card list-card">
      ${item("goals-edit", "🎯", "Kalorienziel", g.auto ? "Automatisch aus deinen Daten" : "Manuell festgelegt")}
      ${item("diet-edit", "🥑", "Ernährungsweise & Makros", `${(DIETS.find(x => x[0] === g.diet) || DIETS[0])[1]} · ${g.cPct}/${g.pPct}/${g.fPct} %`)}
      ${item("nutrients-edit", "🧂", "Nährstoffziele", `Zucker ${g.sugar} g · Ballaststoffe ${g.fiber} g · Salz ${g.salt} g`)}
      ${item("split-edit", "🍽️", "Kalorienverteilung der Mahlzeiten", MEALS.map(m => `${g.split[m.id]} %`).join(" · "))}
      ${mod("water") ? item("water-settings", "💧", "Wasserziel", `${fmt1(g.water / 1000)} l`) : ""}
      ${mod("activity") ? item("steps-goal", "👟", "Schrittziel", fmt(g.steps)) : ""}
    </div>
    <div class="section-lbl">Persönliches</div>
    <div class="card list-card">
      ${item("profile-edit", "👤", "Persönliche Daten", `${p.sex === "m" ? "Männlich" : "Weiblich"} · ${p.age} Jahre · ${p.height} cm`)}
      ${item("body-all", "⚖️", "Gewicht & Körperwerte", `${S.weights.length} Einträge`)}
      ${item("own-list", "⭐", "Meine Lebensmittel & Mahlzeiten", `${S.foods.length} Lebensmittel · ${S.savedMeals.length} Mahlzeiten`)}
    </div>
    <div class="section-lbl">Einstellungen</div>
    <div class="card list-card">
      ${item("modules-edit", "🧩", "Bereiche ein- & ausschalten", `${MODULES.filter(m => mod(m[0])).length} von ${MODULES.length} aktiv`)}
      ${item("units-edit", "📐", "Einheiten & Berechnung", `${EU()} · Aktivität ${S.settings.addBurned ? "wird" : "wird nicht"} zum Ziel addiert`)}
      <div class="list-btn"><span class="ico">🌗</span><span class="grow">Darstellung</span><div class="seg small">${[["auto", "Auto"], ["light", "Hell"], ["dark", "Dunkel"]].map(([v, l]) => `<button class="${S.settings.theme === v ? "on" : ""}" data-act="theme" data-v="${v}">${l}</button>`).join("")}</div></div>
    </div>
    <div class="section-lbl">Daten</div>
    <div class="card list-card">
      ${item("backup-export", "💾", "Backup speichern", "Alle Daten als Datei sichern")}
      ${item("backup-import", "📂", "Backup laden", "Aus einer Datei wiederherstellen")}
      ${hasV2Data() ? item("v2-import", "↪️", "Daten aus Version 2 übernehmen", S.importedV2 ? "Bereits übernommen" : "Einträge, Lebensmittel, Rezepte") : ""}
      ${item("redo-onboarding", "🔁", "Einrichtung neu starten", "Ziel und Plan neu berechnen")}
      ${item("about", "ℹ️", "Über Foodlog")}
      <button class="list-btn" data-act="reset"><span class="ico">🗑️</span><span class="grow bad-t">Alle Daten löschen</span></button>
    </div>
    <input type="file" id="importfile" accept="application/json,.json" data-chg="import" style="display:none"><div style="height:16px"></div>`;
};
ACT.theme = d => { S.settings.theme = d.v; save(); applyTheme(); rerenderView(); };
ACT["goals-edit"] = () => {
  const plan = calcPlan(S.profile);
  openSheet({ id: "goals", render: () => `${head("Kalorienziel")}
    <div class="seg"><button class="${S.goals.auto ? "on" : ""}" data-act="goal-auto" data-v="1">Automatisch</button><button class="${!S.goals.auto ? "on" : ""}" data-act="goal-auto" data-v="0">Manuell</button></div>
    ${S.goals.auto ? `<div class="card" style="margin-top:12px"><div class="result-kcal">${fe(plan.kcal)}</div><p class="muted center" style="margin:4px 0 0">Grundumsatz ${fe(plan.bmr)} · Gesamtbedarf ${fe(plan.tdee)}${S.profile.goal !== "keep" ? ` · ${S.profile.goal === "lose" ? "−" : "+"}${fmt1(S.profile.pace)} kg/Woche` : ""}</p></div>
      <small class="muted">Wird aus deinen persönlichen Daten und deinem aktuellen Gewicht berechnet und passt sich an, wenn du abnimmst.</small>`
    : `<form data-form="goal-manual"><label>Kalorien pro Tag (kcal)</label><input name="kcal" type="number" inputmode="numeric" value="${S.goals.kcal}"><div class="btns"><button class="btn" type="submit">Speichern</button></div></form>`}` });
};
ACT["goal-auto"] = d => { S.goals.auto = d.v === "1"; if (!S.goals.auto) S.goals.kcal = calcPlan(S.profile).kcal; save(); refreshSheet(sheetById("goals")); rerenderView(); };
FORMS["goal-manual"] = f => { const k = num(f.elements.kcal.value); if (k < 800 || k > 6000) return toast("Bitte ein realistisches Ziel eingeben"); S.goals.kcal = r0(k); save(); closeSheets(1); rerenderView(); };
ACT["diet-edit"] = () => openSheet({ id: "diet", full: true, render: () => {
  const g = S.goals;
  return `${head("Ernährungsweise")}<div class="plan-grid">${DIETS.map(([id, l, c, p, f]) => `<button class="plan-tile ${g.diet === id ? "on" : ""}" data-act="diet-set" data-v="${id}"><b>${l}</b><small>${c != null ? `KH ${c} % · E ${p} % · F ${f} %` : "Selbst festlegen"}</small></button>`).join("")}</div>
    <form data-form="macros" class="card" style="margin-top:14px"><h3>Makro-Verteilung in %</h3><div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
      <div><label>Kohlenh.</label><input name="c" type="number" inputmode="numeric" value="${g.cPct}" data-in="pctsum"></div><div><label>Eiweiß</label><input name="p" type="number" inputmode="numeric" value="${g.pPct}" data-in="pctsum"></div><div><label>Fett</label><input name="f" type="number" inputmode="numeric" value="${g.fPct}" data-in="pctsum"></div></div>
      <small class="muted" id="pctsum" style="display:block;margin-top:8px">Summe: ${g.cPct + g.pPct + g.fPct} %</small><div class="btns"><button class="btn" type="submit">Speichern</button></div></form>`;
} });
ACT["diet-set"] = d => { const x = DIETS.find(y => y[0] === d.v); S.goals.diet = d.v; if (x[2] != null) Object.assign(S.goals, { cPct: x[2], pPct: x[3], fPct: x[4] }); save(); refreshSheet(sheetById("diet")); rerenderView(); };
INP.pctsum = () => { const f = document.querySelector('[data-form="macros"]'), s = num(f.c.value) + num(f.p.value) + num(f.f.value), el = $("#pctsum"); el.textContent = `Summe: ${fmt(s)} %${Math.abs(s - 100) > 0.5 ? " – muss 100 % sein" : ""}`; el.style.color = Math.abs(s - 100) < 0.5 ? "" : "var(--bad)"; };
FORMS.macros = f => { const c = num(f.c.value), p = num(f.p.value), fa = num(f.f.value); if (Math.abs(c + p + fa - 100) > 0.5) return toast("Die Summe muss 100 % ergeben"); Object.assign(S.goals, { cPct: c, pPct: p, fPct: fa }); const m = DIETS.find(x => x[2] === c && x[3] === p && x[4] === fa); S.goals.diet = m ? m[0] : "custom"; save(); closeSheets(1); rerenderView(); toast("Gespeichert"); };
ACT["nutrients-edit"] = () => openSheet({ id: "nutr", render: () => `${head("Nährstoffziele")}
  <form data-form="nutr"><label>Zucker höchstens (g)</label><input name="sugar" type="number" inputmode="numeric" value="${S.goals.sugar}">
  <label>Ballaststoffe mindestens (g)</label><input name="fiber" type="number" inputmode="numeric" value="${S.goals.fiber}">
  <label>Salz höchstens (g)</label><input name="salt" type="number" step="0.5" inputmode="decimal" value="${S.goals.salt}">
  <small class="muted" style="display:block;margin-top:8px">Richtwerte für Erwachsene: max. 50 g Zucker, mind. 30 g Ballaststoffe, max. 6 g Salz.</small>
  <div class="btns"><button class="btn" type="submit">Speichern</button></div></form>` });
FORMS.nutr = f => { Object.assign(S.goals, { sugar: Math.max(1, r0(num(f.sugar.value))), fiber: Math.max(1, r0(num(f.fiber.value))), salt: Math.max(0.5, num(f.salt.value)) }); save(); closeSheets(1); rerenderView(); };
ACT["split-edit"] = () => openSheet({ id: "split", render: () => `${head("Kalorienverteilung")}
  <form data-form="split"><p class="muted" style="margin-top:0">Wie viel Prozent deines Tagesziels empfohlen werden pro Mahlzeit.</p>
  <div class="grid2">${MEALS.map(m => `<div><label>${m.ico} ${m.name} (%)</label><input name="${m.id}" type="number" inputmode="numeric" value="${S.goals.split[m.id]}"></div>`).join("")}</div>
  <div class="btns"><button class="btn" type="submit">Speichern</button></div></form>` });
FORMS.split = f => { const v = MEALS.map(m => num(f[m.id].value)), s = v.reduce((a, b) => a + b, 0); if (Math.abs(s - 100) > 0.5) return toast(`Summe ist ${fmt(s)} % – muss 100 % sein`); MEALS.forEach((m, i) => S.goals.split[m.id] = v[i]); save(); closeSheets(1); refreshAll(); };
ACT["steps-goal"] = () => openSheet({ id: "stepsgoal", render: () => `${head("Schrittziel")}<form data-form="stepsgoal"><input name="steps" type="number" inputmode="numeric" step="500" value="${S.goals.steps}"><div class="btns"><button class="btn" type="submit">Speichern</button></div></form>` });
FORMS.stepsgoal = f => { S.goals.steps = Math.max(500, r0(num(f.steps.value))); save(); closeSheets(1); rerenderView(); };
ACT["profile-edit"] = () => {
  const p = S.profile, sel = (n, o, c) => `<select name="${n}">${o.map(([v, l]) => `<option value="${v}" ${String(v) === String(c) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  openSheet({ id: "profile", full: true, render: () => `${head("Persönliche Daten")}
    <form data-form="profile"><div class="card"><label style="margin-top:0">Ziel</label>${sel("goal", [["lose", "Gewicht verlieren"], ["keep", "Gewicht halten"], ["gain", "Gewicht zunehmen"]], p.goal)}
      <label>Geschlecht</label>${sel("sex", [["f", "Weiblich"], ["m", "Männlich"]], p.sex)}
      <div class="grid2"><div><label>Alter</label><input name="age" type="number" inputmode="numeric" value="${p.age}"></div><div><label>Größe (cm)</label><input name="height" type="number" inputmode="numeric" value="${p.height}"></div>
      <div><label>Startgewicht (kg)</label><input name="startWeight" type="number" step="0.1" inputmode="decimal" value="${p.startWeight}"></div><div><label>Zielgewicht (kg)</label><input name="target" type="number" step="0.1" inputmode="decimal" value="${p.target}"></div></div>
      <label>Aktivität im Alltag</label>${sel("activity", ACT_LEVELS.map(a => [a[0], `${a[1]} – ${a[2]}`]), p.activity)}
      <label>Tempo</label>${sel("pace", PACES.map(a => [a[0], `${a[2]} (${a[3]})`]), p.pace)}</div>
      <button class="btn" type="submit">Speichern</button></form>` });
};
FORMS.profile = f => {
  const e = f.elements; Object.assign(S.profile, { goal: e.goal.value, sex: e.sex.value, age: num(e.age.value) || 30, height: num(e.height.value) || 175, startWeight: num(e.startWeight.value) || S.profile.startWeight, target: num(e.target.value) || S.profile.target, activity: num(e.activity.value), pace: num(e.pace.value) });
  if (S.profile.goal === "keep") S.profile.target = latestWeight();
  save(); closeSheets(1); refreshAll(); toast(S.goals.auto ? `Neues Kalorienziel: ${fe(baseGoal())}` : "Gespeichert");
};
ACT["own-list"] = () => openSheet({ id: "ownlist", full: true, live: true, render: () => `${head("Meine Lebensmittel", `<button class="btn small" data-act="own-food-new">+ Neu</button>`)}
  <div class="section-lbl">Mahlzeiten</div>${S.savedMeals.length ? `<div class="card list-card">${S.savedMeals.map(sm => `<button class="list-btn" data-act="sm-open" data-id="${sm.id}"><span class="ico">🍽️</span><span class="grow">${esc(sm.name)}<small class="muted" style="display:block">${sm.items.length} Lebensmittel · ${fe(sumN(sm.items.map(entryN)).kcal)}</small></span><span class="arrow">›</span></button>`).join("")}</div>` : `<div class="empty small">Noch keine Mahlzeiten.</div>`}
  <button class="btn sec small" data-act="meal-create">+ Mahlzeit erstellen</button>
  <div class="section-lbl">Lebensmittel</div>${S.foods.length ? `<div class="card list-card">${S.foods.map(f => `<button class="list-btn" data-act="own-food-edit" data-key="${esc(f.key)}"><span class="ico">⭐</span><span class="grow">${esc(f.name)}<small class="muted" style="display:block">${esc([f.brand, per100Line(f)].filter(Boolean).join(" · "))}</small></span><span class="arrow">›</span></button>`).join("")}</div>` : `<div class="empty small">Noch keine eigenen Lebensmittel.</div>`}
  <div class="section-lbl">Favoriten</div>${S.favs.length ? `<div class="card list-card">${S.favs.map(f => `<div class="list-btn"><span class="ico">♥</span><span class="grow">${esc(f.name)}</span><button class="morebtn" data-act="fav-del" data-key="${esc(f.key)}" aria-label="Entfernen">✕</button></div>`).join("")}</div>` : `<div class="empty small">Noch keine Favoriten.</div>`}` });
ACT["fav-del"] = d => { S.favs = S.favs.filter(f => f.key !== d.key); save(); refreshAll(); };
ACT["modules-edit"] = () => openSheet({ id: "modules", live: true, render: () => `${head("Bereiche")}
  <p class="muted" style="margin-top:0">Schalte aus, was du nicht brauchst. Deine Daten bleiben dabei erhalten.</p>
  <div class="card list-card">${MODULES.map(([k, i, l, s]) => `<label class="list-btn toggle-row"><span class="ico">${i}</span><span class="grow">${l}<small class="muted" style="display:block">${s}</small></span><input type="checkbox" class="switch" ${mod(k) ? "checked" : ""} data-chg="mod-toggle" data-k="${k}"></label>`).join("")}</div>` });
CHG["mod-toggle"] = t => { S.settings.modules[t.dataset.k] = t.checked; save(); render(); };
ACT["units-edit"] = () => openSheet({ id: "units", live: true, render: () => `${head("Einheiten & Berechnung")}
  <div class="card"><b>Energie</b><div class="seg" style="margin-top:8px">${[["kcal", "Kalorien (kcal)"], ["kj", "Kilojoule (kJ)"]].map(([v, l]) => `<button class="${S.settings.energy === v ? "on" : ""}" data-act="unit-energy" data-v="${v}">${l}</button>`).join("")}</div></div>
  <label class="card toggle-row" style="display:flex"><span class="grow"><b>Verbrannte Kalorien zum Ziel addieren</b><small class="muted" style="display:block">Training und Schritte erhöhen dein Tagesbudget (wie in Yazio).</small></span><input type="checkbox" class="switch" ${S.settings.addBurned ? "checked" : ""} data-chg="addburned"></label>` });
ACT["unit-energy"] = d => { S.settings.energy = d.v; save(); refreshAll(); render(); };
CHG.addburned = t => { S.settings.addBurned = t.checked; save(); refreshAll(); };
ACT["backup-export"] = () => {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `foodlog-backup-${dkey()}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast("Backup wird im Ordner „Downloads“ gespeichert", 3000);
};
ACT["backup-import"] = () => $("#importfile").click();
CHG.import = t => {
  const file = t.files && t.files[0]; if (!file) return; const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!d || !d.days) throw 0; if (!confirm("Backup laden? Deine aktuellen Daten werden ersetzt.")) return;
    if (d.v === 3) S = mergeDeep(defaults(), d); else { localStorage.setItem(V2_KEY, JSON.stringify(d)); S = mergeDeep(defaults(), { onboarded: true }); importV2(); }
    save(); UI.date = dkey(); render(); toast("Backup geladen"); } catch (e) { toast("Diese Datei ist kein gültiges Backup"); } t.value = ""; };
  r.readAsText(file);
};
ACT["v2-import"] = () => { if (S.importedV2 && !confirm("Schon übernommen. Nochmal übernehmen? Einträge könnten doppelt erscheinen.")) return; importV2(); refreshAll(); toast("Daten aus Version 2 übernommen"); };
ACT["redo-onboarding"] = () => { if (!confirm("Einrichtung neu starten? Deine Einträge bleiben erhalten.")) return; S.onboarded = false; OB.step = 1; save(); render(); };
ACT.reset = () => { if (!confirm("Wirklich ALLE Daten löschen?")) return; if (!confirm("Ganz sicher? Das kann nicht rückgängig gemacht werden.")) return; localStorage.removeItem(STORE_KEY); S = defaults(); OB.step = 0; UI.tab = "diary"; render(); };
ACT.about = () => openSheet({ id: "about", render: () => `${head("Über Foodlog")}
  <p>Foodlog 3 – dein privater Kalorienzähler nach dem Vorbild von Yazio. Alle Daten bleiben nur auf diesem Handy. Kein Konto, keine Werbung, keine Kosten.</p>
  <p class="muted" style="font-size:.9rem">Produktdaten und Barcodes: <b>Open Food Facts</b> (frei, Lizenz ODbL). Kalorienbedarf nach Mifflin-St Jeor – ein Richtwert, keine ärztliche Beratung. Fastenphasen sind grobe Durchschnittswerte.</p>
  <p class="muted" style="font-size:.9rem">Nicht möglich als Web-App: automatische Schritte aus Samsung Health/Google, Foto-Erkennung mit KI, Erinnerungen bei geschlossener App.</p>
  <p class="muted" style="font-size:.8rem">Version 3.0 · Version 2 erreichst du unter …/foodlog/v2/</p>` });
