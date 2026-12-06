"use strict";
/* main.js – Start der App */
(function boot() {
  render();
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
  let lastToday = dkey();
  const roll = () => { const t = dkey(); if (t !== lastToday) { if (UI.date === lastToday) UI.date = t; lastToday = t; if (S.onboarded && !sheets.length) rerenderView(); } };
  setInterval(roll, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) roll(); });
})();
