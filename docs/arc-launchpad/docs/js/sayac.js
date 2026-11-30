/* sayac.js — anonymous visit counter (30 Nov 2026).
 * Sends only: the page path (plus the first "#/word" of the app route; no query string, no address or token value),
 * a "visit" mark, a "first visit today" flag, and the seconds the page stayed visible.
 * No cookie, no identifier, no device data. The counter (a Cloudflare Worker) keeps daily totals per page only.
 * The date of the last visit stays in this browser (localStorage) and is never sent. Automated browsers are not counted. */
(function () {
  "use strict";
  try {
    if (navigator.webdriver) return;
    var ADRES = "https://arcpulse-sayac.arcpulse.workers.dev/h";
    var yol = function () {
      var m = /^#\/([a-z][a-z0-9-]{0,23})(?=$|[\/?&#=])/i.exec(location.hash || "");
      return (location.pathname || "/") + (m ? "#/" + m[1].toLowerCase() : "");
    };
    var gonder = function (o) {
      try {
        var b = JSON.stringify(o);
        if (navigator.sendBeacon && navigator.sendBeacon(ADRES, new Blob([b], { type: "text/plain" }))) return;
        if (window.fetch) fetch(ADRES, { method: "POST", body: b, keepalive: true, credentials: "omit", headers: { "content-type": "text/plain" } }).catch(function () {});
      } catch (e) { /* counting must never break the page */ }
    };
    var ilk = function () {
      try {
        var g = new Date().toISOString().slice(0, 10);
        if (localStorage.getItem("arcp-sayac-gun") === g) return 0;
        localStorage.setItem("arcp-sayac-gun", g);
        return 1;
      } catch (e) { return 0; }
    };
    var p = yol(), bas = 0, toplam = 0;
    var basla = function () { if (!bas && document.visibilityState !== "hidden") bas = Date.now(); };
    var durdur = function () { if (bas) { toplam += Date.now() - bas; bas = 0; } };
    var bosalt = function () {
      durdur();
      var s = Math.round(toplam / 1000);
      toplam = 0;
      if (s > 0) gonder({ t: "s", p: p, s: s });
    };
    var ziyaret = function () { gonder({ t: "v", p: p, u: ilk() }); basla(); };

    ziyaret();
    document.addEventListener("visibilitychange", function () {
      try { if (document.visibilityState === "hidden") bosalt(); else basla(); } catch (e) {}
    });
    window.addEventListener("pagehide", function () { try { bosalt(); } catch (e) {} });
    window.addEventListener("pageshow", function (e) { try { if (e.persisted) { p = yol(); ziyaret(); } } catch (x) {} });
    window.addEventListener("hashchange", function () {
      try {
        var yeni = yol();
        if (yeni === p) return;
        bosalt();
        p = yeni;
        ziyaret();
      } catch (e) {}
    });
  } catch (e) { /* never break the page */ }
})();
