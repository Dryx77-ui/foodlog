"use strict";
/* =========================================================
   Rust and Dust – Spieldaten (alles Inhaltliche steht hier)
   ========================================================= */
const DAY_SECONDS = 420;          // echte Sekunden pro Öffnungstag (9–18 Uhr)
const OPEN_H = 9, CLOSE_H = 18;
const FINAL_DAY = 30;

// Defekt-Typen → Minispiel
const DEFECTS = {
  loet:    { name: "Kalte Lötstelle",      game: "solder" },
  staub:   { name: "Verdreckt",             game: "clean" },
  rost:    { name: "Rost / Korrosion",      game: "clean" },
  justier: { name: "Verstellt",             game: "adjust" },
  teil:    { name: "Teil kaputt",           game: "swap" },
};

// Ersatzteile
const PARTS = {
  lautsprecher: { name: "Lautsprecher",     ico: "spk",  cost: 14 },
  roehre:       { name: "Radioröhre",       ico: "tube", cost: 22 },
  knopf:        { name: "Knopf-Set",        ico: "btn",  cost: 10 },
  modul:        { name: "Platinen-Modul",   ico: "chip", cost: 30 },
  schlauch:     { name: "Fahrradschlauch",  ico: "tire", cost: 9 },
  bremse:       { name: "Bremsbeläge",      ico: "brk",  cost: 12 },
  verschluss:   { name: "Verschluss-Einheit",ico: "shut", cost: 38 },
  riemen:       { name: "Antriebsriemen",   ico: "belt", cost: 11 },
  nadel:        { name: "Tonabnehmer-Nadel",ico: "ndl",  cost: 26 },
};

// Kategorien: Modelle, mögliche Defekte, Freischalt-Level
const CATS = {
  radio: { name: "Radio", lv: 1, models: [["Kofferradio", 60], ["Küchenradio", 75], ["Röhrenradio", 140], ["Weltempfänger", 190]],
    defects: [["loet"], ["staub"], ["justier", "Frequenz verstellt"], ["teil", "lautsprecher"], ["teil", "roehre"]] },
  konsole: { name: "Spielkonsole", lv: 2, models: [["Handkonsole", 80], ["Heimkonsole", 120], ["Taschenspiel", 70], ["Retro-Station", 210]],
    defects: [["staub", "Kontakte verdreckt"], ["teil", "knopf"], ["loet"], ["teil", "modul"]] },
  fahrrad: { name: "Fahrrad", lv: 3, models: [["Hollandrad", 110], ["Rennrad", 220], ["Klapprad", 90], ["Lastenrad", 280]],
    defects: [["teil", "schlauch"], ["rost", "Kette rostig"], ["justier", "Kette zu locker"], ["teil", "bremse"]] },
  kamera: { name: "Kamera", lv: 5, models: [["Sucherkamera", 130], ["Spiegelreflex", 240], ["Sofortbildkamera", 160], ["Mittelformat", 330]],
    defects: [["staub", "Linse verschmutzt"], ["justier", "Fokus verstellt"], ["teil", "verschluss"], ["rost", "Batteriefach korrodiert"]] },
  platte: { name: "Plattenspieler", lv: 7, models: [["Koffer-Spieler", 150], ["Hifi-Dreher", 260], ["DJ-Spieler", 300], ["Kristall-Dreher", 400]],
    defects: [["teil", "riemen"], ["teil", "nadel"], ["justier", "Drehzahl falsch"], ["loet"]] },
};
const CAT_ORDER = ["radio", "konsole", "fahrrad", "kamera", "platte"];

// Seltenheit
const RARITY = [
  { id: 0, name: "Gewöhnlich", mul: 1,   col: "#b9b9b9" },
  { id: 1, name: "Gut erhalten", mul: 1.5, col: "#6fdc8c" },
  { id: 2, name: "Selten",     mul: 2.5, col: "#5fb4ff" },
  { id: 3, name: "Sammlerstück", mul: 5, col: "#ffc24a" },
];

// Kundentypen
const CUSTOMERS = [
  { id: "rentner",  name: "Rentner",          w: 26, budget: 1.05, haggle: .15, patience: 1.4, sell: .45, repair: .15, likes: ["radio", "platte"], look: { hair: "#d8d8d8", top: "#b7a07a", legs: "#5a5040", hat: null, extra: "cane" } },
  { id: "schueler", name: "Schüler",          w: 24, budget: .75, haggle: .35, patience: .8,  sell: .2,  repair: .05, likes: ["konsole"],         look: { hair: "#3a2a1a", top: "#4fae5c", legs: "#2f4f7f", hat: "#d24a3a", extra: "bag" } },
  { id: "pendler",  name: "Pendler",          w: 20, budget: 1.0, haggle: .1,  patience: .7,  sell: .05, repair: .45, likes: ["fahrrad"],         look: { hair: "#6a4a2a", top: "#f0c63a", legs: "#3a3a4a", hat: "#e0e0e0", extra: null } },
  { id: "sammler",  name: "Sammler",          w: 10, budget: 1.6, haggle: .1,  patience: 1.2, sell: .3,  repair: .05, likes: ["kamera", "platte", "radio"], look: { hair: "#4a3a3a", top: "#7a4fa0", legs: "#2a2a3a", hat: "#3a2a4a", extra: "glasses" } },
  { id: "geizig",   name: "Schnäppchenjäger", w: 20, budget: .85, haggle: .8,  patience: 1.0, sell: .25, repair: .1, likes: [], look: { hair: null, top: "#e08a3a", legs: "#4a4a4a", hat: null, extra: "bag" } },
];

// Kisten (Glücksmomente)
const BOXES = [
  { id: "wuehl",  name: "Wühlkiste vom Flohmarkt", ico: "box1", cost: 45,  n: 2, rare: [70, 24, 5, .6], lv: 1, desc: "2 Gegenstände, meist einfach." },
  { id: "dach",   name: "Dachboden-Kiste",         ico: "box2", cost: 160, n: 3, rare: [45, 35, 16, 4],  lv: 3, desc: "3 Gegenstände, oft gut erhalten." },
  { id: "nachlass",name: "Sammler-Nachlass",       ico: "box3", cost: 650, n: 3, rare: [15, 35, 35, 15], lv: 6, desc: "3 Gegenstände, viele Raritäten. Manchmal ein Meisterstück-Teil." },
];

// Meisterstück für den Wettbewerb
const MASTER = { name: "Prunkradio „Aurora“", base: 3000, parts: [
  ["m_gehaeuse", "Edelholz-Gehäuse"], ["m_roehre", "Goldene Röhre"], ["m_skala", "Kristall-Skala"], ["m_lautsprecher", "Seidenlautsprecher"] ] };
const RIVALS = [["Heinz Schraube", 74], ["Lötkolben-Lisa", 82], ["Meister Kurbel", 89]];

// Upgrades (Geld)
const UPGRADES = [
  { id: "regal",    name: "Weiteres Regal",        desc: "+3 Verkaufsplätze.",                         cost: [250, 900, 2600],  ico: "shelf" },
  { id: "licht",    name: "Werkbank-Lampe",         desc: "Fehler werden schneller gefunden.",          cost: [180, 700],        ico: "lamp" },
  { id: "loet",     name: "Lötstation",             desc: "Größere Lötzonen.",                          cost: [300, 1200],       ico: "iron" },
  { id: "ultra",    name: "Ultraschall-Reiniger",   desc: "Putzt doppelt so schnell.",                  cost: [400, 1500],       ico: "ultra" },
  { id: "schrauber",name: "Akkuschrauber",          desc: "Schrauben gehen viel schneller raus.",       cost: [150, 600],        ico: "drill" },
  { id: "schrank",  name: "Teileschrank",           desc: "+10 Lagerplätze für Ersatzteile.",           cost: [200, 800, 2000],  ico: "cab" },
  { id: "klingel",  name: "Türklingel",             desc: "Kunden warten 40 % länger an der Kasse.",    cost: [220],             ico: "bell" },
  { id: "fenster",  name: "Schaufenster",           desc: "+25 % Kunden pro Stufe.",                    cost: [500, 1800, 5000], ico: "win" },
];
const ADS = [
  { id: "flyer",  name: "Flyer verteilen",  desc: "Morgen +40 % Kunden.",                  cost: 60,  days: 1, mul: 1.4, sam: 1 },
  { id: "zeitung",name: "Zeitungsanzeige",  desc: "3 Tage lang +50 % Kunden.",             cost: 260, days: 3, mul: 1.5, sam: 1.3 },
  { id: "radio",  name: "Radiospot",        desc: "Morgen doppelt so viele Kunden, viele Sammler.", cost: 700, days: 1, mul: 2, sam: 2.5 },
];

// Skills
const SKILLS = [
  { id: "h1", br: 0, name: "Ruhige Hand",        max: 3, d: r => `Lötzonen +${r * 15} %` },
  { id: "h2", br: 0, name: "Putzteufel",         max: 3, d: r => `Putzen +${r * 25} % schneller` },
  { id: "h3", br: 0, name: "Feinmotorik",        max: 3, req: ["h1", 1], d: r => `Justieren +${r * 20} % leichter` },
  { id: "h4", br: 0, name: "Meisterhand",        max: 3, req: ["h3", 2], d: r => `+${r * 4} Qualität auf jede Reparatur` },
  { id: "k1", br: 1, name: "Verhandlungsgeschick",max: 3, d: r => `Feilschen klappt ${r * 12} % öfter` },
  { id: "k2", br: 1, name: "Stammkundschaft",    max: 3, d: r => `+${r * 15} % Kunden` },
  { id: "k3", br: 1, name: "Verkaufstalent",     max: 3, req: ["k1", 1], d: r => `Kunden zahlen bis zu ${r * 8} % mehr` },
  { id: "k4", br: 1, name: "Sammlernetzwerk",    max: 3, req: ["k2", 2], d: r => `Sammler kommen ${r * 40} % öfter` },
  { id: "b1", br: 2, name: "Großhandel",         max: 3, d: r => `Ersatzteile ${r * 12} % billiger` },
  { id: "b2", br: 2, name: "Kistenkenner",       max: 3, d: r => `Bessere Kisten-Funde (+${r * 25} %)` },
  { id: "b3", br: 2, name: "Lehrling",           max: 1, req: ["b1", 1], d: r => `Ein Lehrling kassiert, wenn du in der Werkstatt bist` },
  { id: "b4", br: 2, name: "Schnellreparatur",   max: 3, req: ["b3", 1], d: r => `Lehrling öffnet Gehäuse für dich (${r * 33} % der Schrauben)` },
];
const BRANCHES = [{ name: "Handwerk", col: "#ff9d4a" }, { name: "Handel", col: "#6fdc8c" }, { name: "Betrieb", col: "#5fb4ff" }];
