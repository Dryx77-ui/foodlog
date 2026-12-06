"use strict";
/* =========================================================
   diary.js – Tagebuch (wie Yazio)
   ========================================================= */
function weekStart(k) { const d = parseKey(k), wd = (d.getDay() + 6) % 7; return addDays(k, -wd); }
function weekStrip(k) {
  const ws = weekStart(k), today = dkey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  return `<div class="week"><button class="wk-arrow" data-act="week" data-v="-7">‹</button>${days.map(x => {
    const d = parseKey(x), n = dayN(x).kcal, g = goalKcal(x), has = dayEntries(x).length;
    const p = has ? clamp01(n / g) : 0, over = n > g * 1.02;
    return `<button class="wd ${x === k ? "on" : ""} ${x === today ? "today" : ""}" data-act="pick-day" data-k="${x}">
      <small>${d.toLocaleDateString("de-DE", { weekday: "short" }).slice(0, 2)}</small>
      ${ring(34, 3.5, p, over ? "var(--bad)" : "var(--accent)", `<b>${d.getDate()}</b>`)}${isFastingDay(x) ? `<i class="fdot"></i>` : ""}</button>`;
  }).join("")}<button class="wk-arrow" data-act="week" data-v="7">›</button></div>`;
}
VIEWS.diary = () => {
  const k = UI.date, n = dayN(k), goal = goalKcal(k), mg = macroGoals(goal), b = burned(k), left = goal - n.kcal, over = left < 0, st = streak();
  const inner = UI.sumMode === "left"
    ? `<b class="${over ? "bad" : ""}">${fen(Math.abs(left))}</b><span>${over ? `${EU()} zu viel` : "Übrig"}</span>`
    : `<b>${fen(n.kcal)}</b><span>von ${fen(goal)}</span>`;
  const macro = (name, v, g, col) => `<div class="macro"><span class="mn">${name}</span>${bar(v, g, col)}<span class="mv">${fmt(v)} / ${fmt(g)} g</span></div>`;
  const summary = `<section class="dash" data-act="day-nutrients">
      <div class="dash-row">
        <div class="dash-side"><b>${fen(n.kcal)}</b><span>Gegessen</span></div>
        <div data-act="sum-toggle">${ring(150, 11, n.kcal / goal, over ? "var(--bad)" : "#fff", inner, "rgba(255,255,255,.28)")}</div>
        <div class="dash-side"><b>${fen(b.total)}</b><span>Verbrannt</span></div>
      </div>
      <div class="macros">${macro("Kohlenhydrate", n.c, mg.c, "#fff")}${macro("Eiweiß", n.p, mg.p, "#fff")}${macro("Fett", n.f, mg.f, "#fff")}</div>
      ${isFastingDay(k) ? `<div class="dash-note">⏱️ Fastentag – Ziel 500 ${EU()}</div>` : ""}
    </section>`;
  const fa = mod("fasting") && S.fasting.active && k === dkey() ? fastingDiaryCard() : "";
  const meals = MEALS.map(m => {
    const list = day(k).meals[m.id], mn = mealN(k, m.id), rec = mealGoal(k, m.id);
    const names = list.slice(0, 3).map(e => e.name).join(", ") + (list.length > 3 ? ` +${list.length - 3}` : "");
    return `<div class="row-card"><button class="rc-main" data-act="meal-open" data-meal="${m.id}"><span class="rc-ico">${m.ico}</span>
        <span class="grow"><b>${m.name}</b><small class="muted">${list.length ? esc(names) : `Empfohlen: ${fen(rec)}`}</small></span>
        <span class="rc-kcal">${list.length ? `${fen(mn.kcal)}` : ""}</span></button>
      <button class="addbtn" data-act="add-food" data-meal="${m.id}" aria-label="${m.name} hinzufügen">+</button></div>`;
  }).join("");
  let html = `<header class="topbar"><button class="date-title" data-act="day-pick">${dateLabel(k)} <span class="muted">▾</span></button>
      ${st > 0 ? `<span class="streak" title="Tage in Folge">🔥 ${st}</span>` : ""}
      <input type="date" id="daypick" value="${k}" data-chg="daypick" class="hidden-date"></header>
    ${weekStrip(k)}${summary}${fa}
    <div class="sec-head"><h2>Ernährung</h2><button class="link" data-act="day-nutrients">Mehr</button></div>
    <div class="card list-card">${meals}</div>`;
  if (mod("activity")) html += activitySection(k);
  if (mod("water")) html += waterSection(k);
  if (mod("body")) html += bodySection(k);
  if (mod("notes")) html += notesSection(k);
  return html + `<div style="height:16px"></div>`;
};
ACT.week = d => { UI.date = addDays(UI.date, +d.v); rerenderView(); };
ACT["pick-day"] = d => { UI.date = d.k; rerenderView(); };
ACT["day-pick"] = () => { const i = $("#daypick"); try { i.showPicker(); } catch (e) { i.click(); } };
CHG.daypick = t => { if (t.value) { UI.date = t.value; rerenderView(); } };
ACT["sum-toggle"] = (d, t, e) => { e.stopPropagation(); UI.sumMode = UI.sumMode === "left" ? "eaten" : "left"; rerenderView(); };

/* ---------- Tages-Nährwerte (Detail) ---------- */
ACT["day-nutrients"] = () => openSheet({ id: "daynut", full: true, live: true, render: () => {
  const k = UI.date, n = dayN(k), goal = goalKcal(k), mg = macroGoals(goal), g = S.goals, b = burned(k);
  const row = (l, v, gl, unit = "g", col = "var(--accent)", max) => `<div class="nrow"><div class="row between"><span>${l}</span><span><b>${fmt1(v)}</b> <span class="muted">/ ${max ? "max. " : ""}${fmt(gl)} ${unit}</span></span></div>${bar(v, gl, col)}</div>`;
  const ek = n.c * 4 + n.p * 4 + n.f * 9 || 1;
  return `${head(`Nährwerte · ${dateLabel(k)}`)}
    <div class="card"><div class="row" style="gap:18px">${donut([{ v: n.c * 4, color: "var(--carb)" }, { v: n.p * 4, color: "var(--prot)" }, { v: n.f * 9, color: "var(--fat)" }], 120, 18, `<b>${fen(n.kcal)}</b><span>${EU()}</span>`)}
      <div class="grow">${[["Kohlenhydrate", n.c * 4, "var(--carb)", g.cPct], ["Eiweiß", n.p * 4, "var(--prot)", g.pPct], ["Fett", n.f * 9, "var(--fat)", g.fPct]].map(m => `<div style="margin:5px 0"><span class="dot" style="background:${m[2]}"></span><b>${m[0]}</b> <span class="muted">${fmt(m[1] / ek * 100)} % (Ziel ${m[3]} %)</span></div>`).join("")}</div></div></div>
    <div class="card"><h3>Energie</h3>
      <div class="nrow"><div class="row between"><span>Ziel (Grundbedarf${b.total && S.settings.addBurned ? " + Aktivität" : ""})</span><b>${fe(goal)}</b></div></div>
      ${row("Gegessen", En(n.kcal), En(goal), EU())}
      ${mod("activity") ? `<div class="nrow"><div class="row between"><span>Verbrannt (Training ${fen(b.acts)}, Schritte ${fen(b.steps)})</span><b>${fe(b.total)}</b></div></div>` : ""}</div>
    <div class="card"><h3>Makronährstoffe</h3>${row("Kohlenhydrate", n.c, mg.c, "g", "var(--carb)")}${row("davon Zucker", n.sugar, g.sugar, "g", "var(--carb)", true)}${row("Ballaststoffe", n.fiber, g.fiber, "g", "var(--good)")}${row("Eiweiß", n.p, mg.p, "g", "var(--prot)")}${row("Fett", n.f, mg.f, "g", "var(--fat)")}${row("davon gesättigt", n.satfat, Math.round(goal * 0.1 / 9), "g", "var(--fat)", true)}${row("Salz", n.salt, g.salt, "g", "var(--muted)", true)}</div>
    <div class="card"><h3>Nach Mahlzeit</h3>${MEALS.map(m => { const mn = mealN(k, m.id); return `<div class="nrow"><div class="row between"><span>${m.ico} ${m.name}</span><span><b>${fen(mn.kcal)}</b> <span class="muted">/ ${fen(mealGoal(k, m.id))}</span></span></div><small class="muted">KH ${fmt1(mn.c)} g · E ${fmt1(mn.p)} g · F ${fmt1(mn.f)} g</small></div>`; }).join("")}</div>
    <small class="muted center">Bei Produkten ohne Angabe fehlen Zucker, Ballaststoffe oder Salz in der Summe.</small>`;
} });

/* ---------- Mahlzeit-Detail ---------- */
ACT["meal-open"] = d => { UI.meal = d.meal; openSheet({ id: "meal", full: true, live: true, render: renderMeal }); };
function renderMeal() {
  const m = MEAL[UI.meal], k = UI.date, list = day(k).meals[m.id], n = mealN(k, m.id), rec = mealGoal(k, m.id);
  const yest = day(addDays(k, -1)).meals[m.id];
  return `${head(`${m.ico} ${m.name}`, `<button class="iconbtn" data-act="meal-menu" data-meal="${m.id}" aria-label="Mehr">⋯</button>`)}
    <div class="card"><div class="row between"><div><b style="font-size:1.6rem">${fen(n.kcal)}</b> <span class="muted">/ ${fe(rec)}</span></div><small class="muted">${dateLabel(k)}</small></div>
      ${bar(n.kcal, rec, "var(--accent)")}
      <div class="mini-macros" style="margin-top:10px"><div><b>${fmt1(n.c)} g</b><small>Kohlenh.</small></div><div><b>${fmt1(n.p)} g</b><small>Eiweiß</small></div><div><b>${fmt1(n.f)} g</b><small>Fett</small></div></div></div>
    ${list.length ? `<div class="card list-card">${list.map(e => `<button class="entry" data-act="edit-entry" data-meal="${m.id}" data-id="${e.id}">
        ${e.img ? `<img src="${esc(e.img)}" alt="">` : `<span class="ph">${e.emoji || catEmoji(e)}</span>`}
        <div class="grow"><div class="nm">${esc(e.name)}</div><small class="muted">${esc(amountText(e))}${e.brand && e.src !== "recipe" ? " · " + esc(e.brand) : ""}</small></div>
        <span class="kc">${fen(entryN(e).kcal)}</span></button>`).join("")}</div>`
      : `<div class="empty">Noch nichts eingetragen.${yest.length ? `<br><button class="btn sec small" style="margin-top:12px" data-act="meal-repeat" data-meal="${m.id}">Von gestern übernehmen (${fe(mealN(addDays(k, -1), m.id).kcal)})</button>` : ""}</div>`}
    <button class="btn" data-act="add-food" data-meal="${m.id}">+ Lebensmittel hinzufügen</button>`;
}
ACT["meal-repeat"] = d => {
  day(addDays(UI.date, -1)).meals[d.meal].forEach(e => day(UI.date, true).meals[d.meal].push({ ...e, id: uid() }));
  save(); vibrate(); refreshAll(); toast(`${MEAL[d.meal].name} von gestern übernommen`);
};
ACT["meal-menu"] = d => {
  const m = MEAL[d.meal], has = day(UI.date).meals[m.id].length;
  openSheet({ id: "mealmenu", render: () => `${head(m.name)}
    ${has ? `<div class="card"><b>Als Mahlzeit speichern</b><small class="muted" style="display:block">Später mit einem Tipp unter „Mahlzeiten“ eintragen.</small>
      <div class="row" style="margin-top:10px"><input id="savemealname" value="Mein ${m.name}"><button class="btn small" data-act="meal-save" data-meal="${m.id}">Speichern</button></div></div>
    <div class="card"><b>Kopieren</b><label>Auf Datum</label><input type="date" id="copydate" value="${addDays(UI.date, 1)}">
      <label>In Mahlzeit</label><select id="copymeal">${MEALS.map(x => `<option value="${x.id}" ${x.id === m.id ? "selected" : ""}>${x.name}</option>`).join("")}</select>
      <button class="btn sec" style="margin-top:10px" data-act="meal-copy" data-meal="${m.id}">Kopieren</button></div>` : ""}
    <div class="card list-card">
      ${mod("recipes") && has ? `<button class="list-btn" data-act="meal-to-recipe" data-meal="${m.id}"><span class="ico">📖</span><span class="grow">Als Rezept speichern</span><span class="arrow">›</span></button>` : ""}
      ${day(addDays(UI.date, -1)).meals[m.id].length ? `<button class="list-btn" data-act="meal-repeat-close" data-meal="${m.id}"><span class="ico">↻</span><span class="grow">Von gestern übernehmen</span><span class="arrow">›</span></button>` : ""}
      ${has ? `<button class="list-btn" data-act="meal-clear" data-meal="${m.id}"><span class="ico">🗑️</span><span class="grow bad-t">Alle Einträge löschen</span></button>` : ""}
    </div>` });
};
ACT["meal-repeat-close"] = d => { closeSheets(1); ACT["meal-repeat"](d); };
ACT["meal-save"] = d => {
  const items = day(UI.date).meals[d.meal], name = ($("#savemealname").value || "").trim() || `Mein ${MEAL[d.meal].name}`;
  S.savedMeals.unshift({ id: uid(), name, ico: MEAL[d.meal].ico, items: items.map(e => ({ ...e, id: uid() })) });
  save(); closeSheets(1); toast("Mahlzeit gespeichert – findest du beim Hinzufügen unter „Mahlzeiten“", 3000);
};
ACT["meal-copy"] = d => {
  const to = $("#copydate").value, tm = $("#copymeal").value; if (!to) return;
  const src = day(UI.date).meals[d.meal]; src.forEach(e => day(to, true).meals[tm].push({ ...e, id: uid() }));
  save(); closeSheets(1); refreshAll(); toast(`${src.length} Einträge nach ${dateLabel(to)} kopiert`);
};
ACT["meal-clear"] = d => { if (!confirm("Alle Einträge dieser Mahlzeit löschen?")) return; day(UI.date, true).meals[d.meal] = []; save(); closeSheets(1); refreshAll(); };
ACT["meal-to-recipe"] = d => {
  const items = day(UI.date).meals[d.meal].map(e => ({ ...e, id: uid() }));
  closeSheets(1); openRecipeEditor({ id: null, name: `Mein ${MEAL[d.meal].name}`, portions: 1, emoji: "🍽️", steps: [], items, time: 0, tags: [d.meal] });
};
ACT["edit-entry"] = d => {
  const e = day(UI.date).meals[d.meal].find(x => x.id === d.id); if (!e) return;
  openFood(foodFromEntry(e), { mode: "edit", meal: d.meal, date: UI.date, entry: e });
};

/* ---------- Aktivitäten & Schritte ---------- */
function activitySection(k) {
  const d = day(k), b = burned(k);
  return `<div class="sec-head"><h2>Aktivitäten</h2></div>
    <div class="card list-card">
      <div class="row-card"><div class="rc-main"><span class="rc-ico">👟</span><span class="grow"><b>Schritte</b><small class="muted">${fmt(d.steps)} / ${fmt(S.goals.steps)} · ${fe(b.steps)}</small>${bar(d.steps, S.goals.steps, "var(--good)", "thin")}</span></div>
        <button class="addbtn" data-act="steps-edit" aria-label="Schritte eintragen">✎</button></div>
      ${d.acts.map(a => `<div class="row-card"><button class="rc-main" data-act="act-edit" data-id="${a.id}"><span class="rc-ico">${a.ico || "🏅"}</span><span class="grow"><b>${esc(a.name)}</b><small class="muted">${a.min ? a.min + " Min." : "Eigener Eintrag"}</small></span><span class="rc-kcal">${fe(a.kcal)}</span></button></div>`).join("")}
      <div class="row-card"><button class="rc-main" data-act="add-activity"><span class="rc-ico">🏋️</span><span class="grow"><b>Training</b><small class="muted">${d.acts.length ? `${d.acts.length} eingetragen · ${fe(b.acts)}` : "Aktivität hinzufügen"}</small></span></button>
        <button class="addbtn" data-act="add-activity" aria-label="Training hinzufügen">+</button></div>
    </div>`;
}
ACT["steps-edit"] = () => openSheet({ id: "steps", render: () => `${head("Schritte")}
  <form data-form="steps"><label>Schritte am ${dateLabel(UI.date)}</label><input name="steps" type="number" inputmode="numeric" value="${day(UI.date).steps || ""}" placeholder="0" autofocus>
  <div class="chips" style="margin-top:10px">${[2000, 5000, 8000, 10000, 12000].map(v => `<button type="button" class="chip" data-act="steps-chip" data-v="${v}">${fmt(v)}</button>`).join("")}</div>
  <small class="muted" style="display:block;margin-top:8px">Die App kann keine Schritte automatisch vom Handy lesen. Übertrag sie z. B. aus Samsung Health oder deiner Uhr.</small>
  <div class="btns"><button class="btn" type="submit">Speichern</button></div></form>` });
ACT["steps-chip"] = d => { document.querySelector('[name="steps"]').value = d.v; };
FORMS.steps = f => { day(UI.date, true).steps = Math.max(0, r0(num(f.elements.steps.value))); save(); closeSheets(1); refreshAll(); };
ACT["add-activity"] = () => {
  const w = weightOn(UI.date);
  openSheet({ id: "acts", full: true, render: () => `${head("Training hinzufügen")}
    <div class="card"><b>Eigener Eintrag</b><form data-form="act-custom" class="row" style="margin-top:8px"><input name="name" placeholder="z. B. Fitness-Uhr" style="flex:1.4"><input name="kcal" type="number" inputmode="numeric" placeholder="${EU()}" style="flex:.8"><button class="btn small" type="submit">+</button></form></div>
    <div class="card list-card">${ACTIVITIES.map((a, i) => `<button class="list-btn" data-act="act-pick" data-i="${i}"><span class="ico">${a[2]}</span><span class="grow">${a[0]}<small class="muted" style="display:block">ca. ${fe(a[1] * w / 2)} / 30 Min.</small></span><span class="arrow">›</span></button>`).join("")}</div>` });
};
ACT["act-pick"] = d => {
  const a = ACTIVITIES[+d.i], w = weightOn(UI.date), calc = min => a[1] * w * min / 60;
  openSheet({ id: "actdur", render: () => `${head(a[2] + " " + a[0])}
    <label>Dauer (Minuten)</label><input id="actmin" type="number" inputmode="numeric" value="30" data-in="actmin">
    <div class="chips" style="margin-top:10px">${[15, 30, 45, 60, 90].map(v => `<button class="chip" data-act="actmin-chip" data-v="${v}">${v} Min.</button>`).join("")}</div>
    <div class="bigkcal"><b id="actkcal">${fen(calc(30))}</b> <span class="muted">${EU()} verbrannt</span></div>
    <button class="btn" data-act="act-save" data-i="${d.i}">Eintragen</button>` });
  INP.actmin = t => { $("#actkcal").textContent = fen(calc(num(t.value))); };
  ACT["actmin-chip"] = c => { $("#actmin").value = c.v; INP.actmin($("#actmin")); };
};
ACT["act-save"] = d => {
  const a = ACTIVITIES[+d.i], min = num($("#actmin").value); if (!(min > 0)) return toast("Bitte Dauer eingeben");
  day(UI.date, true).acts.push({ id: uid(), name: a[0], ico: a[2], min, met: a[1], kcal: r0(a[1] * weightOn(UI.date) * min / 60) });
  save(); closeSheets(2); refreshAll(); toast("Training eingetragen");
};
FORMS["act-custom"] = f => {
  let kcal = num(f.elements.kcal.value); if (!(kcal > 0)) return toast(`Bitte ${EU()} eingeben`);
  if (S.settings.energy === "kj") kcal /= 4.184;
  day(UI.date, true).acts.push({ id: uid(), name: f.elements.name.value.trim() || "Aktivität", ico: "🏅", min: 0, kcal: r0(kcal) });
  save(); closeSheets(1); refreshAll(); toast("Training eingetragen");
};
ACT["act-edit"] = d => {
  const a = day(UI.date).acts.find(x => x.id === d.id); if (!a) return;
  openSheet({ id: "actedit", render: () => `${head(esc(a.name))}
    ${a.met ? `<label>Dauer (Minuten)</label><input id="actedmin" type="number" inputmode="numeric" value="${a.min}">` : `<label>${EU()}</label><input id="actedkcal" type="number" inputmode="numeric" value="${r0(En(a.kcal))}">`}
    <div class="btns"><button class="btn" data-act="act-upd" data-id="${a.id}">Speichern</button></div>
    <div class="btns"><button class="btn danger" data-act="act-del" data-id="${a.id}">Löschen</button></div>` });
};
ACT["act-upd"] = d => {
  const a = day(UI.date).acts.find(x => x.id === d.id); if (!a) return;
  if (a.met) { a.min = Math.max(1, num($("#actedmin").value)); a.kcal = r0(a.met * weightOn(UI.date) * a.min / 60); }
  else { let k = num($("#actedkcal").value); if (S.settings.energy === "kj") k /= 4.184; a.kcal = r0(k); }
  save(); closeSheets(1); refreshAll();
};
ACT["act-del"] = d => { const dd = day(UI.date, true); dd.acts = dd.acts.filter(a => a.id !== d.id); save(); closeSheets(1); refreshAll(); };

/* ---------- Wasser ---------- */
function waterSection(k) {
  const d = day(k), gm = S.settings.glassMl, goal = S.goals.water, filled = Math.floor(d.water / gm), total = Math.max(Math.ceil(goal / gm), filled + 1);
  return `<div class="sec-head"><h2>Wasser</h2><button class="link" data-act="water-settings">Ziel</button></div>
    <div class="card"><div class="row between"><div><b style="font-size:1.2rem">${fmt1(d.water / 1000)} l</b> <span class="muted">/ ${fmt1(goal / 1000)} l</span></div>
      <div class="row"><button class="iconbtn" data-act="water" data-v="-1" aria-label="Weniger">−</button><button class="iconbtn" data-act="water" data-v="1" aria-label="Mehr">+</button></div></div>
      <div class="glasses">${Array.from({ length: total }, (_, i) => `<button class="glass ${i < filled ? "full" : i === filled ? "next" : ""}" data-act="glass" data-i="${i}" aria-label="Glas ${i + 1}">${i === filled ? "+" : ""}</button>`).join("")}</div>
      <small class="muted">1 Glas = ${gm} ml${d.water >= goal ? " · Ziel erreicht 🎉" : ""}</small></div>`;
}
ACT.water = d => { const dd = day(UI.date, true); dd.water = Math.max(0, dd.water + (+d.v) * S.settings.glassMl); save(); vibrate(); rerenderView(); };
ACT.glass = d => { const dd = day(UI.date, true), gm = S.settings.glassMl, f = Math.floor(dd.water / gm), i = +d.i; dd.water = i < f ? i * gm : (i + 1) * gm; save(); vibrate(); rerenderView(); };
ACT["water-settings"] = () => openSheet({ id: "waterset", render: () => `${head("Wasser")}
  <form data-form="waterset"><label>Tagesziel (ml)</label><input name="goal" type="number" inputmode="numeric" step="250" value="${S.goals.water}">
  <label>Größe eines Glases (ml)</label><select name="glass">${[150, 200, 250, 300, 330, 500].map(v => `<option ${v === S.settings.glassMl ? "selected" : ""}>${v}</option>`).join("")}</select>
  <small class="muted" style="display:block;margin-top:8px">Empfehlung: etwa 35 ml pro kg Körpergewicht = ${fmt(Math.round(latestWeight() * 35 / 250) * 250)} ml.</small>
  <div class="btns"><button class="btn" type="submit">Speichern</button></div></form>` });
FORMS.waterset = f => { S.goals.water = Math.max(250, r0(num(f.elements.goal.value))); S.settings.glassMl = +f.elements.glass.value; save(); closeSheets(1); rerenderView(); };

/* ---------- Körperwerte ---------- */
const BODY_TYPES = [
  ["fat", "Körperfett", "%"], ["waist", "Taillenumfang", "cm"], ["hip", "Hüftumfang", "cm"], ["chest", "Brustumfang", "cm"],
  ["arm", "Oberarmumfang", "cm"], ["thigh", "Oberschenkelumfang", "cm"], ["bp", "Blutdruck", "mmHg"], ["glucose", "Blutzucker", "mg/dl"],
];
const BODY = Object.fromEntries(BODY_TYPES.map(b => [b[0], b]));
function bodyLatest(type) { const l = S.body.filter(b => b.type === type).sort((a, b) => a.date < b.date ? -1 : 1); return l[l.length - 1]; }
function bodySection(k) {
  const lw = weightOn(k), ws = sortedWeights(), prev = ws.filter(w => w.date < k).pop(), today = S.weights.find(w => w.date === k);
  const diff = today && prev ? today.kg - prev.kg : null, tgt = S.profile.target;
  const others = BODY_TYPES.map(t => bodyLatest(t[0])).filter(Boolean);
  return `<div class="sec-head"><h2>Körperwerte</h2><button class="link" data-act="body-all">Alle</button></div>
    <div class="card"><div class="row"><span class="rc-ico">⚖️</span><div class="grow"><b style="font-size:1.25rem">${fmt1(lw)} kg</b>
        <small class="muted" style="display:block">${today ? (diff != null ? `${diff > 0 ? "+" : ""}${fmt1(diff)} kg seit ${dateLabel(prev.date)}` : "heute eingetragen") : "Heute noch nicht gewogen"} · Ziel ${fmt1(tgt)} kg</small></div>
      <button class="iconbtn" data-act="w-quick" data-v="-0.1" aria-label="Minus">−</button><button class="iconbtn" data-act="w-quick" data-v="0.1" aria-label="Plus">+</button></div>
      ${others.length ? `<div class="body-chips">${others.map(b => `<span class="pill">${BODY[b.type][1]}: <b>${esc(b.v)}</b> ${BODY[b.type][2]}</span>`).join("")}</div>` : ""}
      <button class="btn sec small" style="margin-top:12px" data-act="body-add">+ Körperwert eintragen</button></div>`;
}
// +/- ändert das Gewicht für den gewählten Tag (wie Yazio)
ACT["w-quick"] = d => {
  const k = UI.date, cur = S.weights.find(w => w.date === k), base = cur ? cur.kg : weightOn(k);
  const kg = r1(base + (+d.v)); S.weights = S.weights.filter(w => w.date !== k); S.weights.push({ date: k, kg });
  save(); vibrate(15); rerenderView();
};
ACT["body-add"] = () => openSheet({ id: "bodyadd", render: () => `${head("Körperwert eintragen")}
  <form data-form="bodyadd"><label>Datum</label><input name="date" type="date" value="${UI.date}">
  <label>Gewicht (kg)</label><input name="weight" type="number" step="0.1" inputmode="decimal" placeholder="${fmt1(weightOn(UI.date))}">
  <div class="grid2">${BODY_TYPES.map(([k, l, u]) => `<div><label>${l} (${u})</label><input name="${k}" ${k === "bp" ? `placeholder="120/80"` : `type="number" step="0.1" inputmode="decimal"`}></div>`).join("")}</div>
  <div class="btns"><button class="btn" type="submit">Speichern</button></div></form>` });
FORMS.bodyadd = f => {
  const e = f.elements, date = e.date.value || dkey(); let any = false;
  if (e.weight.value.trim()) { const kg = num(e.weight.value); if (kg < 30 || kg > 350) return toast("Bitte Gewicht prüfen"); S.weights = S.weights.filter(w => w.date !== date); S.weights.push({ date, kg: r1(kg) }); any = true; }
  BODY_TYPES.forEach(([k]) => { const v = e[k].value.trim(); if (v) { S.body = S.body.filter(b => !(b.type === k && b.date === date)); S.body.push({ id: uid(), type: k, date, v: k === "bp" ? v : num(v) }); any = true; } });
  if (!any) return toast("Bitte mindestens einen Wert eintragen");
  save(); closeSheets(1); refreshAll(); toast("Gespeichert");
};
ACT["body-all"] = () => openSheet({ id: "bodyall", full: true, live: true, render: () => {
  const ws = [...sortedWeights()].reverse();
  const pts = sortedWeights().map(w => ({ t: parseKey(w.date).getTime(), y: w.kg }));
  return `${head("Körperwerte", `<button class="btn small" data-act="body-add">+ Neu</button>`)}
    <div class="card"><h3>Gewicht</h3>${lineChart(pts, pts.length ? pts[0].t : 0, pts.length ? pts[pts.length - 1].t : 1, S.profile.target)}</div>
    <div class="card list-card">${ws.map((w, i) => { const p = ws[i + 1], df = p ? w.kg - p.kg : null; return `<button class="entry" data-act="weight-del" data-date="${w.date}"><div class="grow"><div class="nm">${longDate(w.date)}</div>${df != null ? `<small class="muted">${df > 0 ? "+" : ""}${fmt1(df)} kg</small>` : ""}</div><span class="kc">${fmt1(w.kg)} kg</span></button>`; }).join("") || `<div class="empty">Noch kein Gewicht eingetragen.</div>`}</div>
    ${BODY_TYPES.map(([k, l, u]) => { const list = S.body.filter(b => b.type === k).sort((a, b) => a.date < b.date ? 1 : -1); return list.length ? `<div class="card list-card"><h3 style="padding-top:12px">${l}</h3>${list.map(b => `<button class="entry" data-act="body-del" data-id="${b.id}"><div class="grow"><div class="nm">${longDate(b.date)}</div></div><span class="kc">${esc(b.v)} ${u}</span></button>`).join("")}</div>` : ""; }).join("")}
    <small class="muted center">Tippe auf einen Eintrag, um ihn zu löschen.</small>`;
} });
ACT["weight-del"] = d => { if (!confirm("Gewichtseintrag löschen?")) return; S.weights = S.weights.filter(w => w.date !== d.date); save(); refreshAll(); };
ACT["body-del"] = d => { if (!confirm("Eintrag löschen?")) return; S.body = S.body.filter(b => b.id !== d.id); save(); refreshAll(); };

/* ---------- Notizen ---------- */
const MOODS = [["5", "😄", "Super"], ["4", "🙂", "Gut"], ["3", "😐", "Okay"], ["2", "🙁", "Schlecht"], ["1", "😣", "Mies"]];
const NOTE_TAGS = ["Heißhunger", "Satt & zufrieden", "Energiegeladen", "Müde", "Gestresst", "Gut geschlafen", "Schlecht geschlafen", "Sport gemacht", "Blähbauch", "Kopfschmerzen", "Krank", "Party / Ausnahme", "Periode", "Alkohol"];
function notesSection(k) {
  const n = day(k).note;
  return `<div class="sec-head"><h2>Notizen</h2></div>
    <button class="card note-card" data-act="note-edit">${n && (n.mood || n.text || (n.tags || []).length)
      ? `<div class="row"><span style="font-size:1.8rem">${n.mood ? MOODS.find(m => m[0] === n.mood)[1] : "📝"}</span><div class="grow">${n.text ? `<div>${esc(n.text)}</div>` : ""}${(n.tags || []).length ? `<div class="body-chips">${n.tags.map(t => `<span class="pill">${esc(t)}</span>`).join("")}</div>` : ""}</div></div>`
      : `<div class="row"><span class="rc-ico">📝</span><span class="grow muted">Wie geht's dir heute? Notiz hinzufügen</span><span class="arrow">›</span></div>`}</button>`;
}
let NOTE_DRAFT = null;
ACT["note-edit"] = () => {
  const n = day(UI.date).note || {}; NOTE_DRAFT = { mood: n.mood || "", text: n.text || "", tags: [...(n.tags || [])] };
  openSheet({ id: "note", full: true, render: () => `${head(`Notiz · ${dateLabel(UI.date)}`)}
    <div class="card"><b>Wie fühlst du dich?</b><div class="moods">${MOODS.map(m => `<button class="mood ${NOTE_DRAFT.mood === m[0] ? "on" : ""}" data-act="note-mood" data-v="${m[0]}"><span>${m[1]}</span><small>${m[2]}</small></button>`).join("")}</div></div>
    <div class="card"><b>Tags</b><div class="chips wrap" style="margin-top:8px">${NOTE_TAGS.map(t => `<button class="chip ${NOTE_DRAFT.tags.includes(t) ? "on" : ""}" data-act="note-tag" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</div></div>
    <div class="card"><b>Notiz</b><textarea rows="4" data-in="note-text" style="margin-top:8px" placeholder="Was ist dir heute aufgefallen?">${esc(NOTE_DRAFT.text)}</textarea></div>
    <button class="btn" data-act="note-save">Speichern</button>` });
};
ACT["note-mood"] = d => { NOTE_DRAFT.mood = NOTE_DRAFT.mood === d.v ? "" : d.v; refreshSheet(sheetById("note")); };
ACT["note-tag"] = d => { const i = NOTE_DRAFT.tags.indexOf(d.t); i >= 0 ? NOTE_DRAFT.tags.splice(i, 1) : NOTE_DRAFT.tags.push(d.t); refreshSheet(sheetById("note")); };
INP["note-text"] = t => { NOTE_DRAFT.text = t.value; };
ACT["note-save"] = () => { day(UI.date, true).note = { ...NOTE_DRAFT, text: NOTE_DRAFT.text.trim() }; save(); closeSheets(1); rerenderView(); };
