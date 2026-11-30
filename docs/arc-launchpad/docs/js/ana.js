/* ===========================================================================
 * ana.js — boot, navigation and routing
 *
 * The rail, the top nav and the mobile tab bar are all rendered from
 * yol.js. None of them is written in markup, which is why the navigation
 * cannot list a module that does not exist or miss one that does — the old
 * page kept its sections in HTML and the two had already drifted apart.
 *
 * ROUTING IS BY HASH
 *   Deliberate. This is served as static files from docs/, including on
 *   GitHub Pages, where a path-based router returns 404 on refresh for
 *   every route but the index. A hash route survives a refresh, a bookmark
 *   and a shared link, which is the whole point of having routes.
 *
 * VIEWS LOAD LAZILY
 *   `import()` per module, so opening the terminal does not pay for the
 *   chart library and opening a documentation page pays for almost nothing.
 *
 * A MODULE'S STATE IS ENFORCED HERE, NOT TRUSTED TO THE VIEW
 *   A route marked "yapim" or "dagitim" renders the honest state from
 *   ui.js and its view module is never even imported. That way a module
 *   cannot accidentally ship a live-looking screen: the router will not let
 *   it, and the only way to make a screen live is to change its `durum`
 *   and mean it.
 * =========================================================================== */

import { YOLLAR, GRUPLAR, yolBul, grubunYollari, ustSayfa } from "./yol.js";
import { el, temizle, dagitimBekliyor, yapimda, hata, iskelet, ikon, GRUP_RENK } from "./ui.js";
import { sponsorYeri } from "./sponsor.js";
import { cuzdan, cuzdanUygulamalari, mobilMi, tarayiciCuzdani, WC_ACIK } from "./cuzdan.js";
import { davetYakala } from "./davet.js";
/* Pulse alerts (15 Nov 2026): checked in this browser while the app is open; idle when there are none */
import("./alarm.js").then((m) => m.baslat(cuzdan)).catch(() => {});

const VARSAYILAN = "kesfet";

/* ---- the shell (12 Nov 2026 redesign) ---------------------------------------
   ONE NAVIGATION PER SCREEN SIZE
     Desktop: the left rail is the navigation, grouped by what a visitor came to do
     (Explore, Launch, Launch for…, You, ARCP & DAO, Build, Trust & data; yol.js GRUPLAR).
     The top bar holds only search, the presale chip, Create and the wallet: it used to
     list seven routes and a "More" menu of twenty-five, the same list as the rail in a
     different order.
     Phone: a bottom bar of five equal columns (Discover, Trade, Create, Portfolio, More);
     More (#/daha) is quick access plus every group. Every route has a home in both, which
     scripts/ray-kapsami.js checks. */
/* 23 Nov 2026 (owner: "trade de önemliymiş, orda 6 sekme olsun"): six slots — Home, Trade, Launch (raised), Perps, Portfolio, Radar (owner: "6. olarak radar koy"; #/radar: Launch Radar +
   Perp Radar). The bar gives every slot an equal column (duzen.css .sekmebar). */
const ALT_BAR = ["kesfet", "terminal", "olustur", "perps-trade", "portfoy", "radar"];
/* 16 Nov 2026 redesign: the phone bar is Home, Trade, Launch (raised), Perps, Portfolio; More moved to the header */
const ALT_AD = { kesfet: "Home", radar: "Radar", terminal: "Trade", olustur: "Launch", "perps-trade": "Perps", portfoy: "Portfolio" };
/* the desktop top navigation (the left rail is gone on desktop; every module stays in More, #/daha) */
const UST_NAV = [["kesfet", "Discover", "#/kesfet"], ["terminal", "Trade", "#/terminal"], ["perps-trade", "Perps", "#/perps/trade"], ["akis", "Hot", "#/akis"], ["radar", "Radar", "#/radar"], ["olustur", "Launch", "#/olustur"], ["warp", "Warp", "#/warp"], ["portfoy", "Portfolio", "#/portfoy"], ["daha", "More", "#/daha"]];
let kUstNav = null;
function ustNavCiz() {
  if (!kUstNav) { kUstNav = el("nav", { sinif: "ust-nav", attr: { "aria-label": "Main" } }); const m = document.querySelector(".ustbar__marka"); if (m) m.after(kUstNav); }
  temizle(kUstNav);
  for (const [yol, ad, href] of UST_NAV) {
    if (yol === "portfoy" && !cuzdan.hesap()) continue;   // the wallet's own page shows once a wallet is connected
    kUstNav.append(el("a", { sinif: "ust-nav__oge", attr: { href }, veri: { yol }, yazi: ad }));
  }
}

const kIcerik = document.getElementById("icerik");
const kRay = document.getElementById("ray");
const kUstYol = document.getElementById("ust-yol");
const kSekme = document.getElementById("sekmebar");
const kAra = document.getElementById("ust-ara");
const kCuzdanDugme = document.getElementById("cuzdan-dugme");

/* ---- phone layout ---------------------------------------------------------
   Phones open the phone layout (12 Nov 2026, user: phone first; app.html's viewport is width=device-width).
   The switch to the full desktop layout lives in More (#/daha) and in the wallet menu; in the desktop
   layout on a phone, the foot of the rail switches back. The choice is kept on this device only. */
const GORUNUM = "arcpulse-gorunum";
const gorunumOku = () => { try { return localStorage.getItem(GORUNUM); } catch (e) { return null; } };
if (gorunumOku() === "masaustu") {
  const m = document.querySelector('meta[name="viewport"]');
  if (m) m.setAttribute("content", "width=1280, viewport-fit=cover");
}
function gorunumDegistir() {
  try { localStorage.setItem(GORUNUM, gorunumOku() === "masaustu" ? "mobil" : "masaustu"); } catch (e) { /* storage may be blocked */ }
  location.reload();
}
window.addEventListener("arcpulse-gorunum", gorunumDegistir);

/* ---- navigation ------------------------------------------------------ */

const DURUM_ROZET = { dagitim: "Soon", yapim: "Soon" };
function yolLinki(y, sinifEk = "") {
  return el("a", {
    sinif: "yol-oge" + (y.durum === "yapim" ? " yol-oge--yapim" : "") + (y.ebeveyn ? " yol-oge--alt" : "") + sinifEk,
    /* a route with its own site (y.site, e.g. Designs -> designs/) opens it; its #/ route stays */
    attr: { href: y.site || "#/" + y.yol, title: y.ozet || y.ad },
    veri: { yol: y.yol }
  }, [
    el("span", { sinif: "yol-oge__ikon", html: ikon(y.ikon, "yol-oge__ikon") }),
    el("span", { sinif: "yol-oge__etiket", yazi: y.ad + (y.site && y.site !== "presale.html" && !y.site.startsWith("#") ? " ↗" : "") }),
    /* the rail marks state before anybody clicks, in the two words used everywhere: Live (no badge) and Coming soon */
    DURUM_ROZET[y.durum] ? el("span", { sinif: "etiket etiket--uyari", yazi: DURUM_ROZET[y.durum], attr: { title: "Coming soon" } }) : null
  ]);
}

/* The rail folds: thirty-seven modules at once read as a wall. Explore and the group of the open page
   stay open; the others fold to their heading and open with a click. A visitor's own folding is kept on
   this device only (a convenience, nothing else is stored). */
const RAY_ANAHTAR = "arcpulse-ray3";   // 16 Nov 2026: new default (main links on top, every group folded)
const rayOku = () => { try { return JSON.parse(localStorage.getItem(RAY_ANAHTAR) || "{}"); } catch (e) { return {}; } };
const OK_SVG = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* the rail's sponsor tile shows only on browsing pages: never on money or trust pages, and not where the page has its own slot */
const RAY_SPONSOR_YOLLARI = ["launches", "liderlik", "analitik", "genesis", "pazar", "gelistirici",
  "communities", "creators", "agents", "projects", "daos", "games", "baskets"];
let kRaySponsor = null;
function rayiCiz() {
  temizle(kRay);
  const secim = rayOku();
  const aktif = yolBul(hashiCoz().yol);
  const nav = el("nav", { sinif: "ray__nav", attr: { "aria-label": "Main navigation" } });
  /* 16 Nov 2026 (owner: "platform hala çok acemi"): six main links on top, as a trading app has; every group stays
     below, folded, so nothing is removed. Portfolio only with a wallet connected. */
  const ANA = [["kesfet", "Discover"], ["terminal", "Trade"], ["perps-trade", "Perps"], ["akis", "Hot"], ["radar", "Radar"], ["olustur", "Launch"], ["warp", "Warp"], ...(cuzdan.hesap() ? [["portfoy", "Portfolio"]] : [])];
  const anaYollar = ANA.map(([k]) => k);
  nav.append(el("div", { sinif: "ray__grup ray__ana" }, ANA.map(([k, ad]) => { const y = yolBul(k); return y ? yolLinki({ ...y, ebeveyn: null, ad, durum: "canli" }) : null; }).filter(Boolean)));
  nav.append(el("div", { sinif: "ray__ayrac", yazi: "All sections" }));
  for (const g of GRUPLAR) {
    /* 16 Nov 2026 (owner): the wallet's own group (Portfolio, P&L, invites, points) shows only once a wallet is connected */
    if (g.anahtar === "sen" && !cuzdan.hesap()) continue;
    const ogeler = grubunYollari(g.anahtar);
    if (!ogeler.length) continue;
    const acik = g.anahtar in secim ? secim[g.anahtar] : !!(aktif && aktif.grup === g.anahtar && !anaYollar.includes(altYol() || aktif.yol));
    const grup = el("div", { sinif: "ray__grup", veri: { grup: g.anahtar, kapali: acik ? "0" : "1" } });
    const baslik = el("button", { sinif: "ray__baslik ray__baslik--dugme", attr: { type: "button", "aria-expanded": String(acik), style: "--gr:" + (GRUP_RENK[g.anahtar] || "") } }, [
      el("b", {}, [el("i"), g.ad]), el("span", { sinif: "ray__sayi", yazi: String(ogeler.length) }), el("span", { html: OK_SVG })]);
    baslik.addEventListener("click", () => {
      const kapali = grup.dataset.kapali !== "1";
      grup.dataset.kapali = kapali ? "1" : "0";
      baslik.setAttribute("aria-expanded", String(!kapali));
      const yeni = rayOku(); yeni[g.anahtar] = !kapali;
      try { localStorage.setItem(RAY_ANAHTAR, JSON.stringify(yeni)); } catch (e) { /* storage may be blocked */ }
    });
    grup.append(baslik, ...ogeler.map((y) => yolLinki(y)));
    nav.append(grup);
  }
  /* the foot: every module, a sponsor tile when one is booked, and the way back to the phone layout */
  kRaySponsor = el("div", { sinif: "ray__sponsor" }, [sponsorYeri("rail", "rail")]);
  const ayak = el("div", { sinif: "ray__ayak" }, [
    yolLinki({ yol: "daha", ad: "All modules", ikon: "daha", durum: "canli", ozet: "Every module, its state and what each one is for." }),
    kRaySponsor,
    mobilMi() && gorunumOku() === "masaustu"
      ? el("button", { sinif: "dugme dugme--sade dugme--kucuk", attr: { type: "button" }, yazi: "Phone layout", on: { click: gorunumDegistir } }) : null,
  ]);
  kRay.append(nav, ayak);
}

/* the top bar: the presale chip (the one persistent ARCP entry) and Create, beside search and the wallet */
function ustYoluCiz() {
  temizle(kUstYol);
  kUstYol.append(
    el("a", { sinif: "ust-cip", attr: { href: "presale.html", title: "ARCP 2 presale on Arc" }, veri: { yol: "presale" } }, [el("i", { attr: { "aria-hidden": "true" } }), el("span", { sinif: "ust-cip__uzun", yazi: "ARCP presale" }), el("span", { sinif: "ust-cip__kisa", yazi: "Presale" })]),
    /* 16 Nov 2026: Feed on phones (the bottom bar is full): a small chip in the header; desktop has it in the top nav */
    el("a", { sinif: "ust-akis", attr: { href: "#/akis", title: "Hot tokens: checked tokens across 13 chains" }, veri: { yol: "akis" }, yazi: "🔥 Hot" }),
    el("a", { sinif: "ust-daha", attr: { href: "#/daha", "aria-label": "More: every module" }, veri: { yol: "daha" }, html: ikon("daha", "yol-oge__ikon") }));
}

function sekmeleriCiz() {
  temizle(kSekme);
  for (const ad of ALT_BAR) {   // the phone bar: Discover, Trade, Create (raised, centre), Portfolio, then More
    const y = yolBul(ad);
    if (!y) continue;
    /* 16 Nov 2026 (owner): the wallet's own page shows only once connected; until then its slot connects a wallet */
    if (ad === 'portfoy' && !cuzdan.hesap()) {
      kSekme.append(el('button', { sinif: 'sekme-oge', attr: { type: 'button' }, on: { click: () => cuzdanSec() } }, [
        el('span', { sinif: 'sekme-oge__kap', html: ikon(y.ikon, 'sekme-oge__ikon') }), el('span', { yazi: 'Connect' })]));
      continue;
    }
    kSekme.append(el("a", {
      sinif: "sekme-oge" + (ad === "olustur" ? " sekme-oge--olustur" : ""),
      attr: { href: "#/" + y.yol },
      veri: { yol: y.yol }
    }, [
      el("span", { sinif: "sekme-oge__kap", html: ikon(ad === "olustur" ? "arti" : y.ikon, "sekme-oge__ikon") }),
      el("span", { yazi: ALT_AD[ad] || y.kisa || y.ad })
    ]));
  }
}

/* Search: tokens by name, symbol or address (Enter), and pages by name (the list under the box).
   On a phone the box is an icon that opens a full-width row under the bar. */
function sayfaAra(q) {
  q = q.toLowerCase();
  if (q.length < 2) return [];
  const puan = (y) => {
    const ad = (y.ad + " " + (y.kisa || "")).toLowerCase();
    if (ad.startsWith(q)) return 3;
    if (ad.split(/[\s/&…·-]+/).some((w) => w.startsWith(q))) return 2;
    return (y.ozet || "").toLowerCase().includes(q) && q.length >= 4 ? 1 : 0;
  };
  return YOLLAR.map((y) => ({ y, p: puan(y) })).filter((x) => x.p).sort((a, b) => b.p - a.p).slice(0, 6).map((x) => x.y);
}
function aramayiCiz() {
  temizle(kAra);
  const oneri = el("div", { sinif: "ust-ara__oneri", attr: { role: "listbox", hidden: true } });
  const kapat = () => { oneri.hidden = true; };
  const girdi = el("input", {
    sinif: "girdi",
    attr: {
      type: "search",
      placeholder: "Search tokens, launches or pages",
      "aria-label": "Search tokens and pages",
      autocomplete: "off",
      spellcheck: "false"
    },
    on: {
      input: () => {
        const bul = sayfaAra(girdi.value.trim());
        temizle(oneri);
        if (!bul.length) { kapat(); return; }
        oneri.append(el("div", { sinif: "ust-ara__et", yazi: "Pages" }), ...bul.map((y) => el("a", { attr: { href: y.site || "#/" + y.yol, role: "option" },
          on: { click: () => { kapat(); aramaKapat(); } } }, [el("span", { html: ikon(y.ikon) }), el("span", { yazi: y.ad })])),
          el("div", { sinif: "ust-ara__et", yazi: "Enter: search tokens for “" + girdi.value.trim() + "”" }));
        oneri.hidden = false;
      },
      blur: () => setTimeout(kapat, 200),
      keydown: (ev) => {
        if (ev.key === "Escape") { kapat(); aramaKapat(); return; }
        if (ev.key !== "Enter") return;
        const q = girdi.value.trim();
        if (!q) return;
        kapat(); aramaKapat();
        /* An address goes straight to its terminal; anything else filters
           the discovery list. Guessing which one the user meant is worse
           than deciding by shape. */
        location.hash = /^0x[0-9a-fA-F]{40}$/.test(q)
          ? "#/terminal?t=" + q
          : "#/kesfet?q=" + encodeURIComponent(q);
      }
    }
  });
  const ustbar = kAra.closest(".ustbar");
  const aramaKapat = () => { if (ustbar) ustbar.dataset.ara = "0"; acDugme.setAttribute("aria-expanded", "false"); };
  const acDugme = el("button", { sinif: "ust-ara__ac", attr: { type: "button", "aria-label": "Search", "aria-expanded": "false" }, html: ikon("ara"),
    on: { click: () => {
      const acik = ustbar && ustbar.dataset.ara === "1";
      if (ustbar) ustbar.dataset.ara = acik ? "0" : "1";
      acDugme.setAttribute("aria-expanded", String(!acik));
      if (!acik) setTimeout(() => girdi.focus(), 0);
    } } });
  kAra.before(acDugme);
  kAra.append(girdi, oneri);
  window.addEventListener("hashchange", aramaKapat);
}

/* #/perps/trade|targets|alerts sit inside the "perps" route; their own rail entries are perps-trade etc. */
const altYol = () => { const h = location.hash || ""; if (/^#\/(launch-radar|perp-radar)(?![\w-])/.test(h)) return "radar"; const m = h.match(/^#\/perps\/(trade|targets|alerts)(?![\w-])/); return m ? "perps-" + m[1] : null; };
function etkinIsaretle(aktif) {
  const alt = altYol();
  for (const a of document.querySelectorAll("[data-yol]")) {
    if (alt ? a.dataset.yol === alt : a.dataset.yol === aktif) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

/* ---- Back --------------------------------------------------------------
   Context-aware: back through this visit's own trail when there is one (the visitor came here by
   a link inside the app), otherwise to the page's parent: its group's home (Proposals → Platform DAO,
   Collateral vaults → Security, a launch form → Create …), never always to Discover. The trail lives
   in memory only. */
const iz = [location.hash || "#/"];
window.addEventListener("hashchange", () => {
  const h = location.hash || "#/";
  if (iz.length > 1 && iz[iz.length - 2] === h) iz.pop();   // the browser's or our Back
  else if (iz[iz.length - 1] !== h) iz.push(h);
});
function geriSatiri(yol) {
  const ust = ustSayfa(yol);
  const gecmis = iz.length > 1;
  if (!gecmis && !ust) return [];
  const dugme = el("button", {
    sinif: "geri-dugme", attr: { type: "button", "aria-label": gecmis ? "Back" : "Back to " + ust.ad },
    html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    on: { click: () => { if (iz.length > 1) history.back(); else location.hash = ust.site && !GORUNUMLER[ust.yol] ? ust.site : "#/" + ust.yol; } }
  });
  dugme.append(el("span", { yazi: gecmis ? "Back" : ust.ad }));
  return [el("div", { sinif: "geri-satir" }, [dugme])];
}

/* ---- routing -------------------------------------------------------- */

function hashiCoz() {
  const h = (location.hash || "").replace(/^#\/?/, "");
  let [yol, sorgu] = h.split("?");
  const param = new URLSearchParams(sorgu || "");
  /* #/designs/<sub> (the on-chain license URI is #/designs/license): the
     "designs" route with the rest in param "alt" */
  if (yol && yol.startsWith("designs/")) { param.set("alt", yol.slice(8)); yol = "designs"; }
  /* #/perps/trade (15 Nov 2026): Hyperliquid trading, inside the Perps Radar route (gorunum/perps.js hands it to hl-trade.js) */
  if (yol === "perps-trade" || yol === "perps-targets" || yol === "perps-alerts" || yol === "perps-patterns") yol = yol.replace("-", "/");
  /* #/perps/patterns (18 Nov 2026): Pattern Hunter, gorunum/formasyon.js */
  if (yol === "perps/patterns") { param.set("alt", "patterns"); yol = "perps"; }
  if (yol === "perps/trade") { param.set("alt", "trade"); yol = "perps"; }
  /* #/perps/targets (15 Nov 2026): Target Radar, gorunum/hl-hedef.js */
  if (yol === "perps/targets") { param.set("alt", "targets"); yol = "perps"; }
  /* #/perps/alerts (15 Nov 2026): Pulse alerts, gorunum/hl-alarm.js (watched by alarm.js) */
  if (yol === "perps/alerts") { param.set("alt", "alerts"); yol = "perps"; }
  return {
    yol: yol || VARSAYILAN,
    param
  };
}

/* One module per route. Listed rather than built from the route name so a
   missing file is a clear error instead of a silent 404 import. */
const GORUNUMLER = {
  kesfet: () => import("./gorunum/kesfet.js"),
  akis: () => import("./gorunum/akis.js"),
  radar: () => import("./gorunum/radar.js"),   // Radar tab: Launch Radar + Perp Radar under one switch (23 Nov 2026)
  "perp-radar": () => import("./gorunum/perp-radar.js"),   // Perp Radar: Hyperliquid perps by four published rules (23 Nov 2026)
  "launch-radar": () => import("./gorunum/launch-radar.js"),   // Launch Radar: new tokens on 13 chains and their launchpads, five checks (23 Nov 2026)
  "pulse-wallet": () => import("./gorunum/pulse-wallet.js"),   // Pulse Wallet PREVIEW, in no menu until approved   // Feed: who buys what, follow wallets (16 Nov 2026)
  olustur: () => import("./gorunum/merkez.js"),   // the one-pool launch: 5 collateral slots, any chain
  merkez: () => import("./gorunum/merkez.js"),
  "olustur-move": () => import("./gorunum/olustur.js"),   // paying from a Sui or Aptos wallet
  fthm: () => import("./gorunum/fthm-al-sat.js"),
  genesis: () => import("./gorunum/genesis.js"),
  terminal: () => import("./gorunum/terminal.js"),
  "move-token": () => import("./gorunum/move-token.js"),
  kasalar: () => import("./gorunum/kasalar.js"),
  portfoy: () => import("./gorunum/portfoy.js"),
  kalkan: () => import("./gorunum/kalkan.js"),
  zincirler: () => import("./gorunum/zincirler.js"),
  analitik: () => import("./gorunum/analitik.js"),
  liderlik: () => import("./gorunum/liderlik.js"),
  davet: () => import("./gorunum/davet.js"),   // referrals (DavetKaydi + DavetOdemesi)
  points: () => import("./gorunum/puan.js"),   // Pulse Points (13 Nov 2026)
  guvenlik: () => import("./gorunum/guvenlik.js"),
  /* Governance. These two read and WRITE to the live Governor, which is
     the one contract in this product that is already deployed. */
  dao: () => import("./gorunum/dao.js"),
  pazar: () => import("./gorunum/pazar.js"),
  gelistirici: () => import("./gorunum/gelistirici.js"),
  teklifler: () => import("./gorunum/teklifler.js"),
  dokuman: () => import("./gorunum/dokuman.js"),
  daha: () => import("./gorunum/daha.js"),
  advertise: () => import("./gorunum/advertise.js"),   // the sponsor menu (12 Nov 2026)
  squad: () => import("./gorunum/squad.js"),   // the Pulse Squad (12 Nov 2026)
  /* products (1 Nov 2026): one page per TurKaydi type, shared code in urun.js.
     "designs" (TasarimNFT, live 1 Nov 2026) has its own view, below. */
  communities: () => import("./gorunum/communities.js"),
  creators: () => import("./gorunum/creators.js"),
  agents: () => import("./gorunum/agents.js"),
  projects: () => import("./gorunum/projects.js"),
  daos: () => import("./gorunum/daos.js"),
  games: () => import("./gorunum/games.js"),
  baskets: () => import("./gorunum/baskets.js"),
  designs: () => import("./gorunum/designs.js"),
  vitrin: () => import("./gorunum/vitrin.js"),   // Market, demo (9 Nov 2026)
launches: () => import("./gorunum/launchlar.js"),   // every launch from ARC PULSE (12 Nov 2026)
    perps: () => import("./gorunum/perps.js"),   // Perps Radar (15 Nov 2026)
    warp: () => import("./gorunum/warp.js")   // Warp (11 Nov 2026)
};

let sonCizim = 0;

/* A long page (four sections or more) gets "On this page": its section titles as chips under the
   cover, each one a jump to its section. Built from what the page already shows; nothing new is read. */
function sayfaIcindekiler(parca) {
  const basliklar = [...parca.querySelectorAll(":scope > .panel > .panel__baslik, :scope > .panel .panel__baslik")].filter((b, i, a) => a.indexOf(b) === i);
  return;   /* 16 Nov 2026 redesign: no "On this page" chips anywhere (owner found them cluttered); the code below stays */
  const serit = el("nav", { sinif: "icindekiler", attr: { "aria-label": "On this page" } }, [el("span", { sinif: "icindekiler__et", yazi: "On this page" })]);
  basliklar.forEach((b, i) => {
    const bolum = b.closest(".panel");
    if (!bolum.id) bolum.id = "bolum-" + (i + 1);
    const tam = (b.textContent || "").trim().replace(/\s+/g, " ").split(" · ")[0];   // the short title, cut at a word, never mid-word
    const yazi = tam.length > 40 ? tam.slice(0, 40).replace(/\s+\S*$/, "") + "…" : tam;
    serit.append(el("button", { attr: { type: "button" }, yazi, on: { click: () => bolum.scrollIntoView({ behavior: "smooth", block: "start" }) } }));
  });
  const kapak = parca.querySelector(".sayfa-ust");
  if (kapak) kapak.after(serit); else parca.prepend(serit);
}

async function ciz() {
  const { yol, param } = hashiCoz();
  const kayit = yol === "daha"
    ? { yol: "daha", ad: "All modules", durum: "canli", ikon: "daha" }
    : yolBul(yol);

  etkinIsaretle(yol);
  document.body.classList.toggle("terminal-acik", yol === "terminal");
  document.body.dataset.yol = yol;
  /* the rail's sponsor tile: browsing pages only (never money or trust pages) */
  if (kRaySponsor) kRaySponsor.hidden = !RAY_SPONSOR_YOLLARI.includes(yol);
  /* every page but the home and Trade (a bottom-bar tab; a token page has its own way back) opens with Back */
  const geri = () => yol === "kesfet" || yol === "terminal" ? [] : geriSatiri(yol);

  if (!kayit) {
    temizle(kIcerik).append(...geri(), hata("No such page", "You asked for: /" + yol));
    kIcerik.dataset.cizildi = "1";
    return;
  }

  document.title = kayit.ad === "Discover" ? "ARC PULSE" : kayit.ad + " — ARC PULSE";

  /* The router, not the view, decides whether a module may render. */
  if (kayit.durum === "yapim") {
    temizle(kIcerik).append(...geri(), yapimda(kayit));
    kIcerik.dataset.cizildi = "1";
    kIcerik.focus({ preventScroll: true });
    return;
  }

  /* a route that is its own page (presale.html) with no view here: go there */
  if (kayit.site && !GORUNUMLER[yol]) { location.replace(kayit.site); return; }

  const yukle = GORUNUMLER[yol];
  if (!yukle) {
    temizle(kIcerik).append(...geri(), yapimda(kayit));
    kIcerik.dataset.cizildi = "1";
    return;
  }

  /* A render in flight must not overwrite a newer one — the user can
     change route faster than an RPC round trip returns. */
  const bu = ++sonCizim;
  temizle(kIcerik).append(iskelet(4));

  /* 16 Nov 2026: a tab left open across a publish can hold old scripts next to new ones, and then a page's module
     fails to load ("Importing a module script failed"). Reload once, quietly, instead of showing the error. */
  const yeniden = (e) => {
    if (!/module script|dynamically imported module|Importing a module|error loading dynamically|import.*failed/i.test(String(e && e.message))) return false;
    let son = 0; try { son = Number(sessionStorage.getItem("arcpulse-modul-yenile")) || 0; } catch (x) { /* blocked */ }
    if (Date.now() - son < 60000) return false;
    try { sessionStorage.setItem("arcpulse-modul-yenile", String(Date.now())); } catch (x) { /* blocked */ }
    location.reload(); return true;
  };
  try {
    const mod = await yukle().catch((e) => { if (yeniden(e)) return new Promise(() => {}); throw e; });
    if (bu !== sonCizim) return;
    const parca = await mod.ciz({ kayit, param, cuzdan });
    if (bu !== sonCizim) return;
    temizle(kIcerik).append(...geri(), parca);
    if (yol !== "kesfet" && !(parca.dataset && parca.dataset.icindekilerYok)) sayfaIcindekiler(parca);   // a page may opt out (trading screens)   // Discover leads with its live board
  } catch (e) {
    if (bu !== sonCizim) return;
    temizle(kIcerik).append(...geri(),
      hata("This section failed to load", (e && e.message) || String(e))
    );
  }
  kIcerik.dataset.cizildi = "1";
  kIcerik.focus({ preventScroll: true });
}

/* ---- wallet button -------------------------------------------------- */

/* 16 Nov 2026 (owner: "cüzdan ağını yukarda belirt"): the wallet button shows the network the wallet is on (a coloured
   dot, and its name where there is room) and a ◎ when a Solana wallet is linked too; the menu switches networks and
   links or unlinks the Solana wallet. Holdings never depend on the network: every chain is read whatever it is on. */
const AG_GORUNUM = { 5042: ["Arc", "#7c5cff"], 8453: ["Base", "#0052ff"], 42161: ["Arbitrum", "#28a0f0"], 1: ["Ethereum", "#627eea"], 56: ["BNB", "#f0b90b"],
  43114: ["Avalanche", "#e84142"], 143: ["Monad", "#836ef9"], 999: ["HyperEVM", "#50e3c2"], 4663: ["Robinhood", "#ccff00"], 99901: ["Elysium", "#c6f86b"] };
let _solHesap = null;
import("./solana-ikiz.js").then((m) => { const bak = () => { const a = m.solanaCuzdan.hesap(); if (a !== _solHesap) { _solHesap = a; cuzdanDugmesiniTazele(); } }; setInterval(bak, 3000); }).catch(() => {});
function cuzdanDugmesiniTazele() {
  const h = cuzdan.hesap();
  if (h) {
    const zid = cuzdan.zincirId() ? parseInt(cuzdan.zincirId(), 16) : null;
    const [agAd, agRenk] = AG_GORUNUM[zid] || [zid ? "Chain " + zid : "?", "#8f8f9e"];
    kCuzdanDugme.replaceChildren(el("i", { sinif: "ag-nokta", attr: { style: "--z:" + agRenk, title: "Network: " + agAd, "aria-hidden": "true" } }),
      el("span", { sinif: "ag-ad", yazi: agAd }), el("span", { sinif: "adr-uzun", yazi: h.slice(0, 6) + "…" + h.slice(-4) }), el("span", { sinif: "adr-kisa", yazi: "…" + h.slice(-4) }), _solHesap ? el("span", { sinif: "sol-isaret", attr: { title: "Solana wallet linked" }, yazi: "◎" }) : "");
    kCuzdanDugme.title = "Network: " + agAd + (_solHesap ? " · Solana linked" : "");
    kCuzdanDugme.classList.remove("dugme--marka");
    kCuzdanDugme.classList.add("mono");
  } else {
    kCuzdanDugme.replaceChildren("Connect", el("span", { sinif: "cuzdan-uzun", yazi: "wallet" }));   // the button's own gap spaces the two words
    kCuzdanDugme.classList.add("dugme--marka");
    kCuzdanDugme.classList.remove("mono");
  }
}

kCuzdanDugme.addEventListener("click", () => {
  if (cuzdan.hesap()) { hesapMenusu(); return; }
  cuzdanSec();
});

/* the network row of the wallet menu: where the wallet is now, and a one-tap switch to any of our chains */
function agSecici(kapat) {
  const zid = cuzdan.zincirId() ? parseInt(cuzdan.zincirId(), 16) : null;
  const ac = el("div", { sinif: "ag-liste", attr: { hidden: true } });
  const bas = el("button", { sinif: "hesap-menu__oge", attr: { type: "button" } }, [el("i", { sinif: "ag-nokta", attr: { style: "--z:" + ((AG_GORUNUM[zid] || [])[1] || "#8f8f9e") } }),
    " Network: " + ((AG_GORUNUM[zid] || [])[0] || (zid ? "Chain " + zid : "?")) + " ▾"]);
  bas.addEventListener("click", async (e) => {
    e.stopPropagation(); ac.hidden = !ac.hidden; if (ac.childElementCount) return;
    const { AGLAR } = await import("./aglar.js");
    for (const id of Object.keys(AG_GORUNUM).map(Number)) {
      const ag = AGLAR.find((a) => a.id === id); if (!ag) continue;
      ac.append(el("button", { sinif: "hesap-menu__oge ag-oge", attr: { type: "button", "aria-current": String(id === zid) } }, [el("i", { sinif: "ag-nokta", attr: { style: "--z:" + AG_GORUNUM[id][1] } }), " " + AG_GORUNUM[id][0]]));
      ac.lastChild.addEventListener("click", async () => { kapat(); try { await cuzdan.agaGec(ag); } catch (x) { /* the wallet said no */ } cuzdanDugmesiniTazele(); });
    }
  });
  return el("div", {}, [bas, ac]);
}

/* Connected: the address button opens a small menu — portfolio, copy, disconnect. */
function hesapMenusu() {
  const eski = document.querySelector(".hesap-menu");
  if (eski) { eski.remove(); return; }
  const h = cuzdan.hesap();
  const kapat = () => { menu.remove(); document.removeEventListener("click", disari, true); };
  const disari = (e) => { if (!menu.contains(e.target) && e.target !== kCuzdanDugme) kapat(); };
  const satir = (yazi, f, tehlike) => el("button", { sinif: "hesap-menu__oge" + (tehlike ? " hesap-menu__oge--kirmizi" : ""), attr: { type: "button", role: "menuitem" }, yazi, on: { click: async () => { await f(); } } });
  const r = kCuzdanDugme.getBoundingClientRect();
  const menu = el("div", { sinif: "hesap-menu", attr: { role: "menu", style:
    "top:" + Math.round(r.bottom + 6) + "px;right:" + Math.max(8, Math.round(innerWidth - r.right)) + "px" } }, [
    el("div", { sinif: "hesap-menu__adres mono", yazi: h.slice(0, 10) + "…" + h.slice(-8) }),
    agSecici(kapat),
    el("div", { sinif: "hesap-menu__adres", yazi: _solHesap ? "Solana: " + _solHesap.slice(0, 6) + "…" + _solHesap.slice(-4) : "Solana: not linked" }),
    _solHesap ? null : satir("Link a Solana wallet (Phantom…)", async () => { kapat(); try { const m = await import("./solana-ikiz.js"); _solHesap = await m.solanaCuzdan.baglan(); cuzdanDugmesiniTazele(); } catch (e) { alert((e && e.message) || "No Solana wallet in this browser. Open the site in Phantom's browser to link one."); } }),
    satir("Portfolio", () => { kapat(); location.hash = "#/portfoy"; }),
    satir("Copy address", async () => { try { await navigator.clipboard.writeText(h); } catch (e) { /* clipboard blocked */ } kapat(); }),
    satir("Disconnect", async () => { kapat(); await cuzdan.kes(); }, true),
    satir("Disconnect and forget this device", async () => { kapat(); await cuzdan.unut(); }, true),
    mobilMi() ? satir(gorunumOku() === "masaustu" ? "Phone layout" : "Desktop layout", () => { kapat(); gorunumDegistir(); }) : null,
  ]);
  document.body.append(menu);
  setTimeout(() => document.addEventListener("click", disari, true), 0);
}

/* Only a new account redraws the view. A chain switch is often the page's
   own doing in the middle of a send (a launch asks the wallet to move to
   its chain); redrawing then threw away the form and the send's progress. */
let _sonHesap = cuzdan.hesap();
cuzdan.dinle(({ hesap }) => {
  cuzdanDugmesiniTazele();
  if ((hesap || "").toLowerCase() === (_sonHesap || "").toLowerCase()) return;
  _sonHesap = hesap;
  rayiCiz();
  ustNavCiz();
  sekmeleriCiz();
  ciz();
});

/* The connect dialog. Every way in, in one place: the wallet already in
   this browser, WalletConnect (any wallet, QR on a computer, a link on a
   phone), and when the browser has no wallet, the wallet apps' own links
   that open this page inside them, or where to install one. Views that
   need a wallet and find none land here too ("cuzdan-yok"). */
let _secimAcik = false;
function cuzdanSec() {
  if (_secimAcik) return;
  _secimAcik = true;
  const kapat = () => { _secimAcik = false; document.removeEventListener("keydown", esc); perde.remove(); };
  const esc = (e) => { if (e.key === "Escape") kapat(); };
  const RENK = { "MetaMask": "#f6851b", "Coinbase Wallet": "#0052ff", "Trust Wallet": "#3375bb", "Rabby": "#7084ff", "WalletConnect": "#3b99fc" };
  const durum = el("p", { sinif: "cuzdan-kutu__metin", attr: { role: "status", "aria-live": "polite" } });
  const rozet = (ad, ikonUrl) => ikonUrl
    ? el("img", { sinif: "cuzdan-secenek__harf", attr: { src: ikonUrl, alt: "", style: "background:#fff;padding:3px" } })
    : el("span", { sinif: "cuzdan-secenek__harf", attr: { style: "background:" + (RENK[ad] || "var(--marka)"), "aria-hidden": "true" }, yazi: ad[0] });
  const govde = (ad, alt, etiket, ikonUrl) => [
    rozet(ad, ikonUrl),
    el("span", {}, [el("span", { sinif: "cuzdan-secenek__ad", yazi: ad }), el("span", { sinif: "cuzdan-secenek__alt", yazi: alt })]),
    etiket ? el("span", { sinif: "cuzdan-secenek__etiket", yazi: etiket }) : null,
  ];
  const baglanti = (ad, alt, url, etiket, yeniSekme) => el("a", {
    sinif: "cuzdan-secenek", attr: { href: url, rel: "noopener", target: yeniSekme ? "_blank" : null } }, govde(ad, alt, etiket));
  const eylem = (ad, alt, etiket, ikonUrl, f) => el("button", {
    sinif: "cuzdan-secenek", attr: { type: "button", style: "width:100%;text-align:left;font:inherit;cursor:pointer" },
    on: { click: async () => {
      durum.textContent = "Waiting for the wallet…";
      try { await f(); kapat(); }
      catch (e) { durum.textContent = e && (e.code === 4001 || /reject|closed|cancel/i.test(e.message || "")) ? "Connection cancelled." : "Could not connect: " + ((e && e.message) || e); }
    } } }, govde(ad, alt, etiket, ikonUrl));

  const mobil = mobilMi();
  const tarayici = tarayiciCuzdani();
  const liste = [];
  if (tarayici) liste.push(el("div", { sinif: "cuzdan-grup", yazi: "Found in this browser" }), eylem(tarayici.ad, "Connect the wallet in this browser", "Detected", tarayici.ikon, () => cuzdan.bagla()));
  if (tarayici) liste.push(el("div", { sinif: "cuzdan-grup", yazi: "Other ways" }));
  if (WC_ACIK) liste.push(eylem("WalletConnect", mobil ? "Any wallet app on this phone" : "Scan a QR code with any wallet app", tarayici ? null : "Any wallet", null,
    /* hidden, not closed, while the WalletConnect modal is up: if pairing
       fails the error still has a dialog to land in */
    async () => {
      perde.style.display = "none";
      try { await cuzdan.walletConnect(); } finally { perde.style.display = ""; }
    }));
  /* on a phone the wallet apps open this page in their own browser, where the wallet is built in */
  if (mobil) for (const u of cuzdanUygulamalari()) liste.push(baglanti(u.ad, "Open this page in the " + u.ad + " app", u.url, tarayici ? null : "App", false));
  if (!tarayici && !mobil) {
    liste.push(baglanti("MetaMask", "Install the browser extension", "https://metamask.io/download/", null, true));
    liste.push(baglanti("Rabby", "Install the browser extension", "https://rabby.io/", null, true));
    liste.push(el("p", { sinif: "cuzdan-kutu__metin", yazi: "On your phone: open " + location.host + " in your wallet app's browser (MetaMask, Trust, Coinbase, OKX)." }));
  }

  const kutu = el("div", { sinif: "cuzdan-kutu", attr: { role: "dialog", "aria-modal": "true", "aria-labelledby": "cuzdan-baslik" } }, [
    el("div", { sinif: "cuzdan-tutamak", attr: { "aria-hidden": "true" } }),
    el("div", { sinif: "cuzdan-kutu__ust" }, [
      el("div", {}, [el("h2", { sinif: "cuzdan-kutu__baslik", attr: { id: "cuzdan-baslik" }, yazi: "Connect a wallet" }),
        el("p", { sinif: "cuzdan-kutu__metin", attr: { style: "font-size:13px;margin-top:4px" }, yazi: "Pick the wallet you already use. You stay on this page." })]),
      el("button", { sinif: "dugme dugme--sade", attr: { type: "button", "aria-label": "Close" }, yazi: "✕", on: { click: kapat } }),
    ]),
    el("div", { sinif: "cuzdan-liste" }, liste),
    durum,
    el("ul", { sinif: "cuzdan-guven" }, [
      el("li", { yazi: "Connecting is free. Nothing moves until you approve something in your wallet." }),
      el("li", { yazi: "We never ask for a seed phrase or a private key." }),
      el("li", { yazi: "Private by design: no accounts, no cookies. We count anonymous page visits and time on page as daily totals — no IP address, no identifier, nothing about you." })]),
    el("button", { sinif: "dugme dugme--sade", attr: { type: "button" }, yazi: "Disconnect and forget this device",
      on: { click: async () => { await cuzdan.unut(); durum.textContent = "Disconnected. Nothing about you is stored in this browser now."; } } }),
    el("p", { sinif: "cuzdan-kutu__guven", attr: { style: "opacity:.7" }, yazi: "WalletConnect: Portions © 2025 Reown, Inc. All Rights Reserved." }),
  ]);
  const perde = el("div", { sinif: "cuzdan-perde", on: { click: (e) => { if (e.target === perde) kapat(); } } }, [kutu]);
  document.addEventListener("keydown", esc);
  document.body.append(perde);
  const ilk = kutu.querySelector(".cuzdan-secenek");
  if (ilk) ilk.focus();
}
window.addEventListener("cuzdan-yok", cuzdanSec);

/* 16 Nov 2026: after a deploy an open tab keeps running the scripts it loaded; when the publish marker (veri/surum.json, rewritten by every publish) changes, a slim bar offers a refresh (checked at most every 2 minutes, on navigation and when the tab returns) */
{
  let ilkEtiket = null, sonKontrol = 0, gosterildi = false;
  const etiketOku = () => fetch(new URL("veri/surum.json", location.href), { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => j && j.t).catch(() => null);
  etiketOku().then((e) => { ilkEtiket = e; });
  const kontrol = async () => {
    if (gosterildi || !ilkEtiket || Date.now() - sonKontrol < 120000) return;
    sonKontrol = Date.now();
    const e = await etiketOku();
    if (!e || e === ilkEtiket) return;
    gosterildi = true;
    const bar = el("button", { attr: { type: "button", style: "position:fixed;left:50%;transform:translateX(-50%);top:64px;z-index:2000;padding:10px 16px;border-radius:999px;border:1px solid var(--marka-cizgi);background:#1c1730;color:#e6deff;font:600 13.5px var(--yazi-tipi);box-shadow:0 8px 24px rgba(0,0,0,.45);cursor:pointer" }, yazi: "A new version of ARC PULSE is out · tap to refresh" });
    bar.addEventListener("click", () => location.reload());
    document.body.append(bar);
  };
  window.addEventListener("hashchange", kontrol);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") kontrol(); });
  setInterval(kontrol, 300000);
}

/* ---- boot ----------------------------------------------------------- */

rayiCiz();
ustYoluCiz();
ustNavCiz();
sekmeleriCiz();
aramayiCiz();
cuzdanDugmesiniTazele();

/* an invite link (?ref=<address or code>): remembered in this browser until the visitor links it on Arc */
try { davetYakala({ cuzdan }); } catch (e) { /* never block the app on an invite */ }
window.addEventListener("hashchange", ciz);
if (!location.hash) location.replace("#/" + VARSAYILAN);
ciz();
