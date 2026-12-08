// =============================================================
//  🚂 VERA EXPRESS — hotellets eget tog
//  - Vera Station (perron i stueetagen) med billetautomater, afgangstavler, ur,
//    bænke og et tog med lokomotiv + 5 vogne, der kører ind og ud af stationen.
//  - 4 destinationer: Vinterby, Vera Island, Mystik By og Vera By (hver med sin egen perron).
//  - Vognene: 1-2 Passagervogn (2 ⭐), 3 Restaurantvogn (4 ⭐), 4 Loungevogn (6 ⭐), 5 Panoramavogn (10 ⭐).
//    En billet koster 1 ⭐ + vognens pris, og en vinduesplads koster 4 ⭐ ekstra.
//  - Billetten købes i appen "Transport" (hentes gratis i App Butik; hed før "Vera-tog") eller i billetautomaten.
//  - Billetten scannes automatisk i togets dør. Uden billet kommer man ikke ind,
//    og man kan kun sidde på den plads, man har købt (ejeren må alt).
//  - Inde i toget: landskabet suser forbi vinduerne, toget gynger, og skærmene viser
//    næste station, klokken og om toiletterne er optaget. Et WC i hver mellemgang (lås = optaget).
//  - Ejerpanel → 🎉 Events → 🚂 Vera Express: køreplan (rejsetid), tænd/sluk, billetter, gratis billet, WC.
//  Kræver database-67-vera-express.sql. Hentes fra js/panel-forklaring.js, så hotel.html ikke skal ændres.
// =============================================================
(function () {
  "use strict";
  if (window.veraExpressKlar) return;
  window.veraExpressKlar = true;

  // ---------------------------------------------------------------
  //  Data om toget
  // ---------------------------------------------------------------
  const STATIONER = [
    { id: "vera",   navn: "Vera Station", rum: "tg-st-vera",   tema: "hotel",  om: "Hotellets egen station" },
    { id: "vinter", navn: "Vinterby",     rum: "tg-st-vinter", tema: "vinter", om: "Sne, grantræer og varm kakao ❄️" },
    { id: "island", navn: "Vera Island",  rum: "tg-st-island", tema: "island", om: "Sol, strand og palmer 🌴" },
    { id: "mystik", navn: "Mystik By",    rum: "tg-st-mystik", tema: "mystik", om: "Tåge, lanterner og hemmeligheder 🔮" },
    { id: "veraby", navn: "Vera By",      rum: "tg-st-veraby", tema: "by",     om: "Storbyens lys og butikker 🌆" },
  ];
  // stop-nummer: 0 = Vera Station (afgang), 1-4 = destinationerne, 5 = tilbage på Vera Station
  function stNavn(i) { return STATIONER[i % 5].navn; }
  const TYPER = {
    passager:   { navn: "Passagervogn",   pris: 2,  ikon: "💺", om: "Bløde fløjlssæder og god plads til benene" },
    restaurant: { navn: "Restaurantvogn", pris: 4,  ikon: "🍽", om: "Spis ved dækkede borde med lampe og roser" },
    lounge:     { navn: "Loungevogn",     pris: 6,  ikon: "🥂", om: "Dybe klubstole, marmorborde og lille bar" },
    panorama:   { navn: "Panoramavogn",   pris: 10, ikon: "🌄", om: "Kæmpe vinduer og glastag – den bedste udsigt" },
  };
  const VOGNE = [null, "passager", "passager", "restaurant", "lounge", "panorama"];   // vogn 1-5
  const BASIS = 1, VINDUE = 4;
  const TOG_ID = "tg-tog";
  const WC_RUM = function (nr) { return "tg-wc-" + nr; };
  const MAPPE = "billeder/tog/";
  const MOEB = "billeder/moebler/";

  // ---------------------------------------------------------------
  //  Små hjælpere
  // ---------------------------------------------------------------
  function vent(test, gør, gange) {
    let ok = false;
    try { ok = test(); } catch (e) { ok = false; }
    if (ok) { gør(); return; }
    if ((gange || 0) < 400) setTimeout(function () { vent(test, gør, (gange || 0) + 1); }, 250);
  }
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function mig() { try { return FIGUR.navn || ""; } catch (e) { return ""; } }
  function erEjer(n) { try { return (typeof EJER_NAVNE !== "undefined" ? EJER_NAVNE : []).indexOf(n || mig()) >= 0; } catch (e) { return false; } }
  function erPersonale() { try { return erEjer() || (typeof erAnsat === "function" && erAnsat(mig())); } catch (e) { return erEjer(); } }
  function online() { try { return typeof SERVER !== "undefined" && SERVER.til && typeof mitToken === "function" && !!mitToken(); } catch (e) { return false; } }
  function kald(fn, data) { return serverKald(fn, Object.assign({ p_token: mitToken() }, data || {})); }
  function manglerDb(e) { return /function|schema cache|does not exist|Could not find/i.test((e && e.message) || ""); }
  const DB_FEJL = "Vera Express virker, når database-67-vera-express.sql er kørt i Supabase.";
  function sig(t) { try { besked.textContent = t; } catch (e) {} }
  function kl(ms, sek) {
    const d = new Date(ms);
    return ("0" + d.getHours()).slice(-2) + "." + ("0" + d.getMinutes()).slice(-2) + (sek ? "." + ("0" + d.getSeconds()).slice(-2) : "");
  }
  function omTid(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return s + " sek";
    const m = Math.floor(s / 60), r = s % 60;
    return m + " min" + (m < 5 && r ? " " + r + " sek" : "");
  }
  function iRum(id) { try { return rumValg === "vaerelse" && aktivtVaerelse === id; } catch (e) { return false; } }
  function rumId() { try { return rumValg === "vaerelse" ? aktivtVaerelse : ""; } catch (e) { return ""; } }
  function perronNr() { const r = rumId(); for (let i = 0; i < 5; i++) if (STATIONER[i].rum === r) return i; return -1; }
  function iToget() { const r = rumId(); return r === TOG_ID || /^tg-wc-\d$/.test(r); }
  function iTogVerden() { return iToget() || perronNr() >= 0; }
  function vinduePlads(p) { const j = (p - 1) % 4; return j === 0 || j === 3; }
  function pris(vogn, plads) { return BASIS + TYPER[VOGNE[vogn]].pris + (vinduePlads(plads) ? VINDUE : 0); }

  // ---------------------------------------------------------------
  //  ⏱ Køreplanen: alle computere regner det samme ud fra (start, ombord, rejse, ophold)
  // ---------------------------------------------------------------
  let cfg = { aktiv: true, start: Date.UTC(2026, 11, 1, 0, 0, 0), ombord: 120, rejse: 180, ophold: 60 };
  let tidForskel = 0;                     // serverens ur minus mit ur
  function nu() { return Date.now() + tidForskel; }
  function rundeLaengde() { return (cfg.ombord + 5 * cfg.rejse + 4 * cfg.ophold) * 1000; }
  // 👑 ejerens egen køreplan: ejeren kan køre med det samme (kun på ejerens skærm – de andre følger den rigtige køreplan)
  let ejerStart = null;
  function startTid() { return ejerStart != null ? ejerStart : cfg.start; }
  function rundeStart(r) { return startTid() + r * rundeLaengde(); }
  // 🚧 Sporarbejde: højst én forsinkelse pr. runde, midt på en strækning. Samme regnestykke på serveren (hv_tog_forsink_sek).
  function forsinkelse(r, k) {          // ekstra sekunder på strækning k (0-4: fra station k til k+1) i runde r
    const maks = Math.max(0, cfg.ombord - 40);
    const e = (cfg.ekstra || []).find(function (x) { return +x.runde === r; });
    let leg, sek;
    if (e) { leg = +e.k; sek = +e.sek; }
    else if (cfg.spor !== false && ((r * 37 + 11) % 100) < 30) { leg = (r * 7 + 3) % 5; sek = 60 + ((r * 13) % 3) * 30; }
    else return 0;
    if (leg !== k) return 0;
    sek = Math.min(sek, maks);
    return sek >= 20 ? sek : 0;
  }
  function forsinkelseFoer(r, k) { let s = 0; for (let j = 0; j < k; j++) s += forsinkelse(r, j); return s; }   // samlet forsinkelse før station k
  function afgang(r, k) { return rundeStart(r) + (cfg.ombord + k * (cfg.rejse + cfg.ophold) + forsinkelseFoer(r, k)) * 1000; }      // k = 0-4
  function ankomst(r, k) { return rundeStart(r) + (cfg.ombord + k * cfg.rejse + (k - 1) * cfg.ophold + forsinkelseFoer(r, k)) * 1000; } // k = 1-5
  function rundeNu(t) { return Math.floor(((t == null ? nu() : t) - startTid()) / rundeLaengde()); }
  // 👑 "Kør nu": toget holder ved perronen med åbne døre og kører om 20 sek. "Spring frem": næste stop om 3 sek.
  function ejerKoerNu(st) {
    if (!erEjer()) return;
    if (!cfg.aktiv) { visToast("⏸ Toget er slukket. Tænd det i Ejerpanel → 🚂 Vera Express."); return; }
    const R = Math.max(1, rundeNu()), L = rundeLaengde();
    st = Math.max(0, Math.min(4, st || 0));
    ejerStart = nu() + 20000 - R * L - (cfg.ombord + st * (cfg.rejse + cfg.ophold) + forsinkelseFoer(R, st)) * 1000;
    visToast("👑 Toget holder nu ved " + stNavn(st) + " og kører om 20 sek. (Kun for dig – de andre følger den normale køreplan.)");
    opdaterSkaerm();
  }
  function ejerSpringFrem() {
    if (!erEjer()) return;
    const f = fase(), L = rundeLaengde();
    if (ejerStart == null) ejerStart = cfg.start;
    if (f.type === "koerer") {
      const k = f.til;
      ejerStart = nu() + 3000 - f.runde * L - (cfg.ombord + k * cfg.rejse + (k - 1) * cfg.ophold + forsinkelseFoer(f.runde, k)) * 1000;
      visToast("⏩ Vi er fremme i " + stNavn(k) + " om 3 sek.");
    } else if (f.type === "holder") {
      const k = f.st;
      ejerStart = nu() + 3000 - f.runde * L - (cfg.ombord + k * (cfg.rejse + cfg.ophold) + forsinkelseFoer(f.runde, k)) * 1000;
      visToast("⏩ Toget kører om 3 sek.");
    }
    opdaterSkaerm();
  }
  function ejerNormal() { ejerStart = null; visToast("🕒 Du følger nu den normale køreplan igen."); opdaterSkaerm(); }
  // Hvor er toget lige nu?
  //  { type: "holder", st: 0-4, runde, fra, til (ms), doere: true/false }
  //  { type: "koerer", fra: 0-4, til: 1-5, runde, t0, t1, stop: null | { t, slut, sek } }
  function fase(t) {
    t = t == null ? nu() : t;
    if (!cfg.aktiv) return { type: "slukket", st: 0, runde: rundeNu(t), doere: false };
    const r = rundeNu(t);
    // er sidste runde forsinket, kører toget stadig på den sidste strækning
    if (t < ankomst(r - 1, 5)) return paaVej(r - 1, 4);
    if (t < afgang(r, 0)) return { type: "holder", st: 0, runde: r, fra: Math.max(rundeStart(r), ankomst(r - 1, 5)), til: afgang(r, 0), doere: t < afgang(r, 0) - 10000 };
    for (let k = 0; k < 5; k++) {
      if (t < ankomst(r, k + 1)) return paaVej(r, k);
      if (k < 4 && t < afgang(r, k + 1)) return { type: "holder", st: k + 1, runde: r, fra: ankomst(r, k + 1), til: afgang(r, k + 1), doere: t < afgang(r, k + 1) - 10000 };
    }
    return { type: "holder", st: 0, runde: r + 1, fra: t, til: t, doere: true };
    function paaVej(r, k) {
      const t0 = afgang(r, k), d = forsinkelse(r, k);
      const stop = d ? { t: t0 + cfg.rejse * 500, slut: t0 + cfg.rejse * 500 + d * 1000, sek: d } : null;
      return { type: "koerer", fra: k, til: k + 1, runde: r, t0: t0, t1: ankomst(r, k + 1), stop: stop };
    }
  }
  // næste afgange fra en station (k = 0-4)
  function naesteAfgange(k, antal) {
    const ud = [];
    let r = Math.max(0, rundeNu() - 1);
    while (ud.length < antal && r < rundeNu() + 60) {
      const a = afgang(r, k);
      if (a - 10000 > nu()) ud.push({ runde: r, afgang: a });
      r++;
    }
    return ud;
  }
  // hvor langt toget er nået på strækningen (0-1), med fart op og ned i starten og slutningen
  const ACC = 25;   // sekunder til at komme op i fart / bremse
  function koer(s, D) {                       // et stykke med fart op og bremsning: s sek af D → { x 0-1, fart 0-1 }
    s = Math.max(0, Math.min(D, s));
    const a = Math.min(ACC, D / 2), vmax = 1 / (D - a);
    if (s < a) return { x: 0.5 * vmax / a * s * s, fart: s / a };
    if (s > D - a) { const r = D - s; return { x: 1 - 0.5 * vmax / a * r * r, fart: r / a }; }
    return { x: 0.5 * vmax * a + vmax * (s - a), fart: 1 };
  }
  function straekning(f, t) {
    t = t == null ? nu() : t;
    if (!f.stop) return koer((t - f.t0) / 1000, (f.t1 - f.t0) / 1000);
    // sporarbejde: kør halvvejs, hold stille, kør resten
    if (t < f.stop.t) { const a = koer((t - f.t0) / 1000, (f.stop.t - f.t0) / 1000); return { x: a.x * 0.5, fart: a.fart }; }
    if (t < f.stop.slut) return { x: 0.5, fart: 0, holder: true };
    const b = koer((t - f.stop.slut) / 1000, (f.t1 - f.stop.slut) / 1000);
    return { x: 0.5 + b.x * 0.5, fart: b.fart };
  }

  // ---------------------------------------------------------------
  //  🌐 Server (billetter, optagne pladser, WC) + reserve på computeren
  // ---------------------------------------------------------------
  let data = { mine: [], optaget: [], wc: {}, fejl: "" };
  let snydTil = null;      // { runde, st, af }: man skal sættes af ved station st (kontrolløren eller en ansat)
  let sidstHentet = 0, henter = null;
  const LOKAL = "mit-hotel-tog-";
  function lokalHent() {
    try { return JSON.parse(localStorage.getItem(LOKAL + "billetter-" + mig()) || "[]"); } catch (e) { return []; }
  }
  function lokalGem(l) { try { localStorage.setItem(LOKAL + "billetter-" + mig(), JSON.stringify(l)); } catch (e) {} }
  function lokalCfg() {
    try { const c = JSON.parse(localStorage.getItem(LOKAL + "cfg") || "null"); if (c && c.rejse) cfg = Object.assign(cfg, c); } catch (e) {}
  }
  lokalCfg();
  function hent(tving) {
    if (henter) return henter;
    if (!tving && Date.now() - sidstHentet < 2500) return Promise.resolve(data);
    if (!online()) {
      const l = lokalHent();
      data.mine = l; data.optaget = l.map(function (b) { return { runde: b.runde, vogn: b.vogn, plads: b.plads, fra: b.fra, til: b.til }; });
      try { data.wc = JSON.parse(localStorage.getItem(LOKAL + "wc") || "{}"); } catch (e) { data.wc = {}; }
      sidstHentet = Date.now();
      return Promise.resolve(data);
    }
    henter = kald("hv_tog_hent").then(function (r) {
      if (r && r.nu) tidForskel = r.nu - Date.now();
      if (r && r.cfg) cfg = Object.assign({}, cfg, r.cfg);
      data.mine = (r && r.mine) || [];
      ((r && r.afsat) || []).forEach(function (x) {
        if (!iToget() || erPersonale() || (snydTil && snydTil.runde === x.runde)) return;
        snydTil = { runde: x.runde, st: x.st, af: x.af };
        piip(false);
        visScan(false, (x.af || "En togkontrollør") + " har sat dig af. Du skal stige af i " + stNavn(x.st % 5) + ".", "Billetkontrol");
      });
      data.optaget = (r && r.optaget) || [];
      data.wc = {};
      ((r && r.wc) || []).forEach(function (w) { data.wc[w.nr] = w; });
      data.fejl = "";
      sidstHentet = Date.now();
      return data;
    }).catch(function (e) {
      data.fejl = manglerDb(e) ? DB_FEJL : e.message;
      return data;
    }).finally(function () { henter = null; });
    return henter;
  }
  setInterval(function () {
    const travl = iTogVerden() || appAaben() || document.getElementById("tg-vindue");
    if (travl || Date.now() - sidstHentet > 30000) hent();
  }, 3000);

  function wcOptaget(nr) {
    const w = data.wc[nr];
    return !!(w && w.optaget && (!w.tid || nu() - w.tid < 10 * 60000));
  }
  function wcMin(nr) { const w = data.wc[nr]; return !!(w && w.optaget && w.af && w.af.toLowerCase() === mig().toLowerCase()); }

  // Min billet til toget, som det kører lige nu (eller til en bestemt runde/station)
  function gyldigNu(b, f) {
    f = f || fase();
    if (b.runde !== f.runde) return false;
    if (f.type === "holder") return f.st >= b.fra && (f.st < b.til || (f.st === 0 && b.til === 5 && false));
    if (f.type === "koerer") return f.fra >= b.fra && f.til <= b.til;
    return false;
  }
  function minBilletNu() {
    const f = fase();
    return data.mine.find(function (b) { return gyldigNu(b, f); }) || null;
  }
  // billet, man kan stige på med her (station st, mens toget holder)
  function billetTilDoeren(st) {
    const f = fase();
    if (f.type !== "holder" || f.st !== st) return null;
    return data.mine.find(function (b) { return b.runde === f.runde && b.fra === st; }) ||
      data.mine.find(function (b) { return b.runde === f.runde && b.fra < st && b.til > st; }) || null;
  }

  // ---------------------------------------------------------------
  //  🪑 Møblerne (3D-tegnet, skala 0.5)
  // ---------------------------------------------------------------
  const TG_TYPER = [
    { id: "tg-saede", navn: "Togsæde i vinrød fløjl", saede: 34, centrer: true, ankre: [[126, 337], [126, 337], [126, 337], [126, 337]] },
    { id: "tg-pano-stol", navn: "Panorama-lænestol", saede: 34, centrer: true, ankre: [[126, 306], [126, 306], [126, 306], [126, 306]] },
    { id: "tg-lounge-stol", navn: "Klubstol (lounge)", saede: 34, centrer: true, ankre: [[126, 291], [126, 291], [126, 291], [126, 291]] },
    { id: "tg-rest-stol", navn: "Spisestol (restaurantvogn)", saede: 33, centrer: true, ankre: [[126, 321], [126, 321], [126, 321], [126, 321]] },
    { id: "tg-rest-bord", navn: "Spisebord med lampe", felter: [1, 2], ankre: [[126, 354], [222, 354], [126, 354], [222, 354]] },
    { id: "tg-lounge-bord", navn: "Marmorbord", ankre: [[126, 253], [126, 253], [126, 253], [126, 253]] },
    { id: "tg-lounge-bar", navn: "Lille bar", felter: [2, 1], ankre: [[222, 484], [126, 484], [222, 484], [126, 484]] },
    { id: "tg-wc", navn: "Toilet-kabine", felter: [2, 2], ankre: [[222, 578], [222, 578], [222, 578], [222, 578]] },
    { id: "tg-billetautomat", navn: "Billetautomat", ankre: [[126, 405], [126, 405], [126, 405], [126, 405]] },
    { id: "tg-afgangstavle", navn: "Afgangstavle", felter: [2, 1], ankre: [[222, 591], [126, 591], [222, 591], [126, 591]] },
    { id: "tg-ur", navn: "Stationsur", ankre: [[126, 627], [126, 627], [126, 627], [126, 627]] },
    { id: "tg-lygte", navn: "Perronlygte", ankre: [[126, 611], [126, 611], [126, 611], [126, 611]] },
    { id: "tg-baenk", navn: "Perronbænk", felter: [2, 1], saede: 33, centrer: true, ankre: [[222, 331], [126, 331], [222, 331], [126, 331]] },
    { id: "tg-skilt", navn: "Stationsskilt", felter: [2, 1], ankre: [[222, 530], [126, 530], [222, 530], [126, 530]] },
    // 🏘 byerne
    { id: "tb-port", navn: "Byport", felter: [4, 1], ankre: [[414, 794], [126, 794], [414, 794], [126, 794]] },
    { id: "tb-hus-vinter-a", navn: "Vinterhus (creme)", felter: [4, 3], ankre: [[414, 1073], [318, 1073], [414, 1073], [318, 1073]] },
    { id: "tb-hus-vinter-b", navn: "Vinterhus (vinrødt)", felter: [4, 3], ankre: [[414, 1073], [318, 1073], [414, 1073], [318, 1073]] },
    { id: "tb-hus-strand-a", navn: "Strandhus (surf)", felter: [4, 3], ankre: [[414, 1073], [318, 1073], [414, 1073], [318, 1073]] },
    { id: "tb-hus-strand-b", navn: "Strandhus (isbar)", felter: [4, 3], ankre: [[414, 1073], [318, 1073], [414, 1073], [318, 1073]] },
    { id: "tb-hus-mystik-a", navn: "Mystisk hus (måne)", felter: [4, 3], ankre: [[414, 1073], [318, 1073], [414, 1073], [318, 1073]] },
    { id: "tb-hus-mystik-b", navn: "Mystisk hus (stjerne)", felter: [4, 3], ankre: [[414, 1073], [318, 1073], [414, 1073], [318, 1073]] },
    { id: "tb-hus-by-a", navn: "Butik (mursten)", felter: [4, 3], ankre: [[414, 1073], [318, 1073], [414, 1073], [318, 1073]] },
    { id: "tb-hus-by-b", navn: "Butik (creme)", felter: [4, 3], ankre: [[414, 1073], [318, 1073], [414, 1073], [318, 1073]] },
    { id: "tb-skoejtebane", navn: "Skøjtebane", felter: [6, 4], kanGaaPaa: true, ankre: [[606, 576], [414, 576], [606, 576], [414, 576]] },
    { id: "tb-kakaobod", navn: "Kakaobod", felter: [2, 2], ankre: [[222, 677], [222, 677], [222, 677], [222, 677]] },
    { id: "tb-baal", navn: "Bål", ankre: [[126, 253], [126, 253], [126, 253], [126, 253]] },
    { id: "tb-solseng", navn: "Solseng", felter: [2, 1], saede: 22, centrer: true, ankre: [[222, 301], [126, 301], [222, 301], [126, 301]] },
    { id: "tb-strandbar", navn: "Strandbar", felter: [3, 2], ankre: [[318, 763], [222, 763], [318, 763], [222, 763]] },
    { id: "tb-redningstaarn", navn: "Livreddertårn", felter: [2, 2], ankre: [[222, 746], [222, 746], [222, 746], [222, 746]] },
    { id: "tb-spaatelt", navn: "Spåkonens telt", felter: [3, 3], ankre: [[318, 857], [318, 857], [318, 857], [318, 857]] },
    { id: "tb-mystiklygte", navn: "Lilla lanterne", ankre: [[126, 550], [126, 550], [126, 550], [126, 550]] },
    { id: "tb-stjernetaarn", navn: "Stjernetårn", felter: [2, 2], ankre: [[222, 776], [222, 776], [222, 776], [222, 776]] },
    { id: "tb-byur", navn: "Torveur", ankre: [[126, 619], [126, 619], [126, 619], [126, 619]] },
    { id: "tb-avisbod", navn: "Aviskiosk", felter: [2, 1], ankre: [[222, 469], [126, 469], [222, 469], [126, 469]] },
    // 🚌 bussen
    { id: "bus-saede", navn: "Bussæde i blå fløjl", saede: 30, centrer: true, ankre: [[126, 352], [126, 352], [126, 352], [126, 352]] },
    { id: "bus-foerersaede", navn: "Chaufførsæde", saede: 32, centrer: true, ankre: [[126, 390], [126, 390], [126, 390], [126, 390]] },
    { id: "bus-instrument", navn: "Rat og instrumentbræt", ankre: [[126, 360], [126, 360], [126, 360], [126, 360]] },
    { id: "bus-stempel", navn: "Billetstempel", ankre: [[126, 375], [126, 375], [126, 375], [126, 375]] },
    { id: "bus-laeskur", navn: "Læskur", felter: [3, 1], ankre: [[318, 624], [126, 624], [318, 624], [126, 624]] },
    { id: "bus-skilt", navn: "Busstoppested-skilt", ankre: [[126, 589], [126, 589], [126, 589], [126, 589]] },
  ];
  // punkter i billederne (fra 3D-programmet): skærmens hjørner, urets midte, WC-lampen, pladsnummeret
  const TG_MAERKER = /*MAERKER*/{"tg-saede":[{"nummer":[160.9,109.8]},{"nummer":[91.1,109.8]},{"nummer":[91.1,144.7]},{"nummer":[160.9,144.7]}],"tg-pano-stol":[{"nummer":[167.1,85.0]},{"nummer":[84.9,85.0]},{"nummer":[84.9,126.2]},{"nummer":[167.1,126.2]}],"tg-lounge-stol":[{"nummer":[170.9,89.4]},{"nummer":[81.1,89.4]},{"nummer":[81.1,134.3]},{"nummer":[170.9,134.3]}],"tg-wc":[{"lampe":[148.4,230.1]},{"lampe":[337.9,208.9]},{"lampe":[295.6,114.2]},{"lampe":[106.1,135.3]}],"tg-afgangstavle":[{"tl":[77.5,106.8],"tr":[252.0,194.0],"bl":[77.5,236.6]},{"tl":[96.0,194.0],"tr":[270.5,106.8],"bl":[96.0,323.8]},{"tl":[270.5,184.8],"tr":[96.0,97.5],"bl":[270.5,314.6]},{"tl":[252.0,97.5],"tr":[77.5,184.8],"bl":[252.0,227.3]}],"tg-ur":[{"midt":[116.3,153.4],"top":[116.3,122.9],"hoejre":[141.2,165.9]},{"midt":[135.7,153.4],"top":[135.7,122.9],"hoejre":[160.7,140.9]},{"midt":[135.7,143.7],"top":[135.7,113.1],"hoejre":[110.8,131.2]},{"midt":[116.3,143.7],"top":[116.3,113.1],"hoejre":[91.3,156.1]}],"tg-skilt":[{"tl":[81.7,102.1],"tr":[253.8,188.2],"bl":[81.7,147.9]},{"tl":[94.2,188.2],"tr":[266.3,102.1],"bl":[94.2,234.0]},{"tl":[266.3,181.9],"tr":[94.2,95.9],"bl":[266.3,227.7]},{"tl":[253.8,95.9],"tr":[81.7,181.9],"bl":[253.8,141.7]}],"tg-rest-stol":[{"nummer":[155.9,98.1]},{"nummer":[96.1,98.1]},{"nummer":[96.1,128.1]},{"nummer":[155.9,128.1]}],"tb-port":[{"tl":[94.2,192.5],"tr":[393.4,342.1],"bl":[94.2,232.2]},{"tl":[146.6,342.1],"tr":[445.8,192.5],"bl":[146.6,381.8]},{"tl":[445.8,315.9],"tr":[146.6,166.3],"bl":[445.8,355.6]},{"tl":[393.4,166.3],"tr":[94.2,315.9],"bl":[393.4,206.0]}],"tb-hus-by-a":[{"tl":[40.6,487.6],"tr":[352.3,643.4],"bl":[40.6,542.5]},{"tl":[379.7,643.4],"tr":[691.4,487.6],"bl":[379.7,698.4]},{"tl":[691.4,473.8],"tr":[379.7,318.0],"bl":[691.4,528.8]},{"tl":[352.3,318.0],"tr":[40.6,473.8],"bl":[352.3,373.0]}],"tb-hus-by-b":[{"tl":[40.6,487.6],"tr":[352.3,643.4],"bl":[40.6,542.5]},{"tl":[379.7,643.4],"tr":[691.4,487.6],"bl":[379.7,698.4]},{"tl":[691.4,473.8],"tr":[379.7,318.0],"bl":[691.4,528.8]},{"tl":[352.3,318.0],"tr":[40.6,473.8],"bl":[352.3,373.0]}],"tb-byur":[{"midt":[97.3,165.7],"top":[97.3,142.8],"hoejre":[116.0,175.1]},{"midt":[154.7,165.7],"top":[154.7,142.8],"hoejre":[173.4,156.4]},{"midt":[154.7,137.1],"top":[154.7,114.2],"hoejre":[136.0,127.7]},{"midt":[97.3,137.1],"top":[97.3,114.2],"hoejre":[78.6,146.4]}],"bus-skilt":[{"tl":[83.6,264.8],"tr":[141.0,293.5],"bl":[83.6,359.5]},{"tl":[111.0,293.5],"tr":[168.4,264.8],"bl":[111.0,388.2]},{"tl":[168.4,279.8],"tr":[111.0,251.1],"bl":[168.4,374.5]},{"tl":[141.0,251.1],"tr":[83.6,279.8],"bl":[141.0,345.8]}]}/*SLUT*/;
  const KULISSER = /*KULISSER*/{"tgk-lok":{"origo":[[700.0,783.2]],"maerker":[{}]},"tgk-passager":{"origo":[[730.0,783.2]],"maerker":[{"doer":[175.6,663.4],"nr":[1069.5,863.0]}]},"tgk-restaurant":{"origo":[[730.0,783.2]],"maerker":[{"doer":[175.6,663.4],"nr":[1069.5,863.0]}]},"tgk-lounge":{"origo":[[730.0,783.2]],"maerker":[{"doer":[175.6,663.4],"nr":[1069.5,863.0]}]},"tgk-panorama":{"origo":[[730.0,783.2]],"maerker":[{"doer":[175.6,663.4],"nr":[1069.5,863.0]}]},"busk-bus":{"origo":[[780.0,788.8]],"maerker":[{"doer1":[1035.0,1072.7],"doer2":[555.0,832.7],"tl":[636.0,430.4],"tr":[860.4,542.6],"bl":[636.0,467.1]}]}}/*SLUT*/;
  const TG_ID = {};
  TG_TYPER.forEach(function (t) {
    t.skala = 0.5; t.realistisk = true; t.kategori = "Vera Express"; t.tog = true;
    t.retninger = [0, 1, 2, 3].map(function (r) { return MOEB + t.id + "/" + t.id + "-" + r + (/^(tb|bus)-/.test(t.id) ? ".webp" : ".png") + "?r=1"; });
    TG_ID[t.id] = t;
  });

  // ---------------------------------------------------------------
  //  🗺 Rummene
  // ---------------------------------------------------------------
  // Toget indefra: ét langt rum. Bagerst (x 0) vogn 5, forrest (x 60-71) vogn 1, mellemgange med WC imellem.
  const SEG = 15;                 // vogn (12 felter) + mellemgang (3 felter)
  const TOG_B = 72, TOG_D = 5;
  function segFor(vogn) { return 5 - vogn; }                 // vogn 5 → 0 … vogn 1 → 4
  function vognVed(x) { const k = Math.floor(x / SEG); return { vogn: 5 - Math.min(4, k), mellemgang: x - k * SEG >= 12 && k < 4, k: Math.min(4, k), wc: 4 - k }; }
  function udgangX(k) { return k * SEG + 14; }                // døren ud på perronen i mellemgangen efter segment k (k 0-3)
  function wcSeg(nr) { return 4 - nr; }                       // WC 1 ligger mellem vogn 2 og 1 (segment 3) …
  // pladserne (4 pr. række: vindue, midt, midt, vindue)
  function lavVognMoebler(vogn) {
    const k = segFor(vogn), x0 = k * SEG, type = VOGNE[vogn], ud = [];
    const Y = [0, 1, 3, 4];
    let nr = 1;
    const saede = function (t, x, y, j) {
      ud.push({ type: t, x: x0 + x, y: y, retning: 1, spejlet: false, tgVogn: vogn, tgPlads: nr, tgVindue: j === 0 || j === 3 });
      nr++;
    };
    if (type === "passager") {
      [0, 2, 4, 6, 8, 10].forEach(function (x) { Y.forEach(function (y, j) { saede("tg-saede", x, y, j); }); });
    } else if (type === "restaurant") {
      [0, 3, 6, 9].forEach(function (x) {
        Y.forEach(function (y, j) { saede("tg-rest-stol", x, y, j); });
        ud.push({ type: "tg-rest-bord", x: x0 + x + 1, y: 0, retning: 0, spejlet: false });
        ud.push({ type: "tg-rest-bord", x: x0 + x + 1, y: 3, retning: 0, spejlet: false });
      });
    } else if (type === "lounge") {
      [0, 3, 6].forEach(function (x) {
        Y.forEach(function (y, j) { saede("tg-lounge-stol", x, y, j); });
        ud.push({ type: "tg-lounge-bord", x: x0 + x + 1, y: 0, retning: 0, spejlet: false });
        ud.push({ type: "tg-lounge-bord", x: x0 + x + 1, y: 4, retning: 0, spejlet: false });
      });
      ud.push({ type: "tg-lounge-bar", x: x0 + 9, y: 0, retning: 0, spejlet: false });
      ud.push({ type: "iv-barstol", x: x0 + 9, y: 1, retning: 2, spejlet: false });
      ud.push({ type: "iv-barstol", x: x0 + 10, y: 1, retning: 2, spejlet: false });
    } else {
      [1, 4, 7, 10].forEach(function (x) { Y.forEach(function (y, j) { saede("tg-pano-stol", x, y, j); }); });
    }
    if (k < 4) ud.push({ type: "tg-wc", x: x0 + 12, y: 0, retning: 0, spejlet: false, tgWc: 4 - k });
    return ud;
  }
  function antalPladser(vogn) { return { passager: 24, restaurant: 16, lounge: 12, panorama: 16 }[VOGNE[vogn]]; }
  function togMoebler() {
    let l = [];
    for (let v = 1; v <= 5; v++) l = l.concat(lavVognMoebler(v));
    return l;
  }
  // Perronerne. Toget holder bag perronkanten (y < 0) med lokomotivet forrest (mod højre).
  const S_T = 0.78;                                   // togets størrelse på perronen
  const PITCH = 11.5 * S_T;                           // en vogn + koblingen
  const BIL = [null];                                 // vognenes midte langs perronen (x), når toget holder: vogn 1-5
  for (let v = 1; v <= 5; v++) BIL[v] = 0.4 + (5 - v) * PITCH + PITCH / 2;
  const LOK_X = BIL[1] + (5.5 + 0.35 + 5) * S_T, SPOR_Y = -2.05;
  const PER_B = Math.ceil(LOK_X + 5 * S_T + 1), PER_D = 8;
  function doerX(vogn) { return Math.floor(BIL[vogn] - 4.14 * S_T); }
  function perronMoebler(i) {
    const tema = STATIONER[i].tema;
    const l = [
      { type: "tg-billetautomat", x: 3, y: 4, retning: 0 },
      { type: "tg-billetautomat", x: 4, y: 4, retning: 0 },
      { type: "tg-afgangstavle", x: 6, y: 4, retning: 0 },
      { type: "tg-lygte", x: 9, y: 4, retning: 0 },
      { type: "tg-skilt", x: 11, y: 4, retning: 0 },
      { type: "tg-baenk", x: 14, y: 4, retning: 0 },
      { type: "tg-lygte", x: 17, y: 4, retning: 0 },
      { type: "tg-baenk", x: 19, y: 4, retning: 0 },
      { type: "tg-afgangstavle", x: 22, y: 4, retning: 0 },
      { type: "tg-ur", x: 25, y: 4, retning: 0 },
      { type: "tg-billetautomat", x: 27, y: 4, retning: 0 },
      { type: "tg-skilt", x: 29, y: 4, retning: 0 },
      { type: "tg-lygte", x: 32, y: 4, retning: 0 },
      { type: "tg-baenk", x: 34, y: 4, retning: 0 },
      { type: "tg-afgangstavle", x: 38, y: 4, retning: 0 },
      { type: "tg-baenk", x: 41, y: 4, retning: 0 },
      { type: "tg-lygte", x: 44, y: 4, retning: 0 },
      { type: "tg-skilt", x: 46, y: 4, retning: 0 },
      { type: "tg-baenk", x: 49, y: 4, retning: 0 },
      { type: "tg-lygte", x: 52, y: 4, retning: 0 },
    ];
    const pynt = {
      hotel: ["real-plante", "iv-kufferter", "real-palme", "iv-paraplystativ"],
      vinter: ["jul-trae-sne", "jul-snemand", "jul-snedrive", "jul-lanterne"],
      island: ["real-palme", "cafe-plante", "iv-palme", "real-plante"],
      mystik: ["iv-lanterne", "jul-lanterne", "iv-kandelaber", "ev-graeskar"],
      by: ["iv-plantekasse", "real-plante", "iv-kufferter", "iv-standur"],
    }[tema];
    [13, 21, 31, 37, 43, 51].forEach(function (x, n) { l.push({ type: pynt[n % pynt.length], x: x, y: 6, retning: 0 }); });
    if (tema === "vinter") [[17, 6], [40, 7], [48, 6]].forEach(function (p) { l.push({ type: "jul-snedrive", x: p[0], y: p[1], retning: 0 }); });
    return l;
  }
  function wcMoebler() {
    return [
      { type: "iv-toilet", x: 1, y: 0, retning: 0 },
      { type: "iv-haandvask", x: 0, y: 1, retning: 1 },
      { type: "iv-haandklaeder", x: 2, y: 0, retning: 0 },
    ];
  }
  function fast(id) {
    if (erBusRum(id)) return busFast(id);
    if (id === TOG_ID) return togMoebler();
    const p = STATIONER.findIndex(function (s) { return s.rum === id; });
    if (p >= 0) return perronMoebler(p).concat(perronPort(p));
    const b = STATIONER.findIndex(function (s, i) { return i > 0 && byRum(i) === id; });
    if (b > 0) return byMoebler(b).concat([{ type: "bus-skilt", x: 27, y: 12, retning: 0 }]);
    if (/^tg-wc-\d$/.test(id)) return wcMoebler();
    return null;
  }
  function erMitRum(id) { return erBusRum(id) || id === TOG_ID || /^tg-wc-\d$/.test(id) || erByRum(id) || STATIONER.some(function (s) { return s.rum === id; }); }

  // ---------------------------------------------------------------
  //  🏘 Byerne ved stationerne: Vinterby, Vera Island, Mystik By og Vera By
  //  Man går ud gennem porten forrest på perronen og ind i byen. Porten bagerst i byen fører tilbage til perronen.
  // ---------------------------------------------------------------
  const BY_B = 28, BY_D = 22;
  const BY_PORT_X = 12;                       // porten i byens bagkant: x 12-15, y 0
  const PER_UD_X = 26;                        // porten på perronens forkant: x 26-29, y PER_D - 1
  function byRum(i) { return "tg-by-" + STATIONER[i].id; }
  function byNr() { const r = rumId(); for (let i = 1; i < 5; i++) if (byRum(i) === r) return i; return -1; }
  function iBy() { return byNr() > 0; }
  function erByRum(id) { return /^tg-by-/.test(id || ""); }
  function iPortBy(x, y) { return y === 0 && x >= BY_PORT_X && x < BY_PORT_X + 4; }
  function iPortPerron(x, y) { return perronNr() > 0 && y === PER_D - 1 && x >= PER_UD_X && x < PER_UD_X + 4; }
  // skiltene på butikkerne i Vera By (og navnene på husene i de andre byer)
  const BY_SKILTE = ["VERA MODE", "BAGERI", "BOGHANDEL", "BLOMSTER", "SMYKKER", "KONDITORI", "PARFUMERI", "LEGETØJ", "HATTE", "CHOKOLADE"];
  // vandet på Vera Island (forreste rækker) – molen går ud i det
  function vandFelt(x, y) { return byNr() === 2 && y >= 17 && !(x >= 20 && x <= 21); }

  function byHuse(stil, venstreOgsaa) {
    const l = [];
    [0, 4, 8, 16, 20, 24].forEach(function (x, n) { l.push({ type: "tb-hus-" + stil + "-" + (n % 2 ? "b" : "a"), x: x, y: 0, retning: 0, tbSkilt: n }); });
    (venstreOgsaa || [3, 7, 11, 15]).forEach(function (y, n) { l.push({ type: "tb-hus-" + stil + "-" + (n % 2 ? "a" : "b"), x: 0, y: y, retning: 1, tbSkilt: 6 + n }); });
    l.push({ type: "tb-port", x: BY_PORT_X, y: 0, retning: 0, tbPort: true });
    return l;
  }
  function byMoebler(i) {
    const tema = STATIONER[i].tema;
    const s = function (type, x, y, r, ekstra) { l.push(Object.assign({ type: type, x: x, y: y, retning: r || 0 }, ekstra || {})); };
    let l;
    if (tema === "vinter") {
      l = byHuse("vinter");
      s("tb-skoejtebane", 15, 9);
      s("jul-trae-stort", 8, 6);
      s("tb-kakaobod", 22, 4); s("tb-kakaobod", 25, 9, 3);
      s("tb-baal", 9, 15);
      s("fe-baenk", 8, 13); s("fe-baenk", 8, 17, 2); s("fe-baenk", 6, 15, 1); s("fe-baenk", 11, 15, 3);
      s("jul-snemand", 5, 6); s("jul-snemand", 22, 16); s("jul-rensdyr", 18, 4); s("jul-kane", 19, 17);
      [[4, 4], [11, 4], [17, 4], [22, 8], [13, 12], [4, 12], [14, 19], [25, 19]].forEach(function (p) { s("fe-gadelampe", p[0], p[1]); });
      [[3, 20], [7, 20], [26, 14], [21, 20], [26, 4]].forEach(function (p) { s("jul-trae-sne", p[0], p[1]); });
      [[23, 13], [4, 9], [12, 9]].forEach(function (p) { s("jul-lanterne", p[0], p[1]); });
      s("jul-gave-stor", 10, 6); s("jul-gave-stor", 7, 8);
      [[17, 14], [3, 17], [24, 17]].forEach(function (p) { s("jul-snedrive", p[0], p[1]); });
    } else if (tema === "island") {
      l = byHuse("strand", [3, 7, 11]);
      s("tb-strandbar", 18, 5);
      s("tb-redningstaarn", 24, 12);
      [4, 7, 10, 13, 16].forEach(function (x, n) { s("tb-solseng", x, 14); if (n < 4) s("tag-parasol", x + 2, 14); });
      [[4, 4], [11, 4], [17, 4], [26, 4], [4, 10], [25, 9], [9, 9]].forEach(function (p, n) { s(n % 2 ? "iv-palme" : "real-palme", p[0], p[1]); });
      s("tag-isvogn", 14, 9); s("cafe-bord", 21, 9); s("cafe-stol", 20, 9, 1); s("cafe-stol", 22, 9, 3); s("cafe-bord", 21, 11); s("cafe-stol", 20, 11, 1); s("cafe-stol", 22, 11, 3);
      s("tag-loungesofa", 8, 7); s("tag-bord", 8, 6); s("tag-loungesofa", 5, 7);
      s("fe-gadelampe", 19, 16); s("fe-gadelampe", 22, 16);
    } else if (tema === "mystik") {
      l = byHuse("mystik");
      s("tb-spaatelt", 13, 8);
      s("tb-stjernetaarn", 23, 5);
      s("real-springvand", 7, 9);
      [[4, 4], [11, 4], [17, 4], [22, 9], [10, 12], [17, 12], [4, 15], [25, 16], [13, 18], [20, 19], [6, 20]].forEach(function (p) { s("tb-mystiklygte", p[0], p[1]); });
      [[6, 7], [10, 8], [20, 14], [9, 18]].forEach(function (p) { s("ev-graeskar", p[0], p[1]); });
      [[18, 8], [12, 14]].forEach(function (p) { s("ev-kandelaber", p[0], p[1]); });
      s("fe-baenk", 6, 12); s("fe-baenk", 20, 17); s("fe-baenk", 15, 16);
      s("iv-globus", 22, 8); s("iv-buste", 26, 9); s("iv-urne", 3, 9);
      [[24, 20], [26, 12], [3, 19]].forEach(function (p) { s("iv-kandelaber", p[0], p[1]); });
    } else {
      l = byHuse("by");
      s("tb-byur", 13, 10);
      s("fe-springvand", 7, 9);
      s("tb-avisbod", 18, 4);
      // café med udeservering foran bageriet og konditoriet
      [[4, 5], [9, 5], [21, 5], [24, 6]].forEach(function (p) { s("fe-parasolbord", p[0], p[1]); s("cafe-stol", p[0], p[1] + 1, 0); s("cafe-stol", p[0] + 1, p[1] + 1, 0); });
      s("cafe-tavle", 3, 8);
      [[4, 8], [11, 4], [17, 7], [11, 13], [16, 13], [4, 14], [25, 11]].forEach(function (p) { s("fe-gadelampe", p[0], p[1]); });
      // den lille park
      s("fe-trae", 21, 15); s("fe-trae-rosa", 25, 15); s("fe-trae", 24, 19); s("fe-trae-rosa", 20, 20);
      s("fe-baenk", 22, 17); s("fe-baenk", 22, 13);
      [[19, 14], [26, 17], [26, 13]].forEach(function (p) { s("iv-buksbom", p[0], p[1]); });
      s("fe-blomsterkasse", 19, 18); s("fe-blomsterkasse", 19, 19);
      s("iv-plantekasse", 8, 12); s("iv-plantekasse", 14, 15);
    }
    return l;
  }
  // porten forrest på perronerne ved de fire byer
  function perronPort(i) { return i > 0 ? [{ type: "tb-port", x: PER_UD_X, y: PER_D - 1, retning: 0, tbPort: true }] : []; }

  // jorden i byerne
  const BY_FARVER = {
    vinter: { jord: ["#f4f7fa", "#eaf0f5", "#dfe7ee"], sti: ["#b9aea4", "#aca196", "#958a80"], ude: "#e9eff4" },
    island: { jord: ["#ead9b0", "#e2cfa3", "#d4bf90"], sti: ["#c9a46a", "#bf995e", "#a8834c"], ude: "#e4d2a6" },
    mystik: { jord: ["#3e3250", "#382d49", "#2b2238"], sti: ["#57466c", "#4f3f63", "#3c3050"], ude: "#2a2036" },
    by:     { jord: ["#b4aca4", "#aaa29a", "#968e86"], sti: ["#c9bba8", "#bfb19d", "#a89a86"], ude: "#8f8780" },
  };
  function byFeltType(tema, x, y) {
    if (tema === "island") {
      if (y >= 17) return x >= 20 && x <= 21 ? "mole" : "vand";
      if (y >= 15) return "vaadsand";
      if (x >= BY_PORT_X && x < BY_PORT_X + 4 && y < 9) return "sti";
      return "jord";
    }
    if (tema === "by") {
      if (x >= 19 && y >= 13) return "graes";
      if (y >= 19 && x < 19) return "vej";
      if ((x >= BY_PORT_X && x < BY_PORT_X + 4) || (y >= 9 && y <= 12)) return "sti";
      return "jord";
    }
    // sti fra porten ned gennem byen + en tværgade
    if ((x >= BY_PORT_X && x < BY_PORT_X + 4) || (y >= 10 && y <= 11 && x >= 3)) return "sti";
    return "jord";
  }
  function tegnByGulv() {
    const i = byNr(), tema = STATIONER[i].tema, F = BY_FARVER[tema], tid = performance.now();
    // jorden fortsætter uden for byen
    polygon(ctx, [punkt(-7, -7), punkt(BY_B + 12, -7), punkt(BY_B + 12, BY_D + 12), punkt(-7, BY_D + 12)], F.ude);
    if (tema === "island") polygon(ctx, [punkt(-7, 17), punkt(BY_B + 12, 17), punkt(BY_B + 12, BY_D + 12), punkt(-7, BY_D + 12)], "#3f97c4");
    if (tema === "by") polygon(ctx, [punkt(-7, 19), punkt(BY_B + 12, 19), punkt(BY_B + 12, BY_D), punkt(-7, BY_D)], "#4a4644");
    ctx.lineWidth = 0.5;
    for (let x = 0; x < BY_B; x++) for (let y = 0; y < BY_D; y++) {
      const t = byFeltType(tema, x, y), h = (x * 7 + y * 13) % 5;
      const fl = [punkt(x, y), punkt(x + 1, y), punkt(x + 1, y + 1), punkt(x, y + 1)];
      if (t === "vand") {
        const b = Math.sin(tid / 900 + x * 0.7 + y * 1.3) * 0.5 + 0.5;
        polygon(ctx, fl, y === 17 ? "#7cc3dc" : "rgb(" + Math.round(52 + b * 18) + "," + Math.round(140 + b * 20) + "," + Math.round(190 + b * 14) + ")");
        if ((x + y + Math.floor(tid / 700)) % 7 === 0) { const q = punkt(x + 0.5, y + 0.5); ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.fillRect(q.x - 9, q.y, 18, 1.5); }
      } else if (t === "mole") {
        polygon(ctx, fl, "#7a5232", "#4e3220");
        for (let k = 1; k < 4; k++) { const a = punkt(x, y + k / 4), b = punkt(x + 1, y + k / 4); ctx.strokeStyle = "#5a3a22"; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      } else if (t === "vaadsand") {
        polygon(ctx, fl, h < 2 ? "#d6c08e" : "#cdb684", "#bfa775");
      } else if (t === "graes") {
        polygon(ctx, fl, h < 2 ? "#6f8f48" : "#678842", "#5a7a3a");
      } else if (t === "vej") {
        polygon(ctx, fl, "#4a4644", "#3e3a38");
        if (y === 20 && x % 2 === 0) polygon(ctx, [punkt(x + 0.15, 19.95), punkt(x + 0.85, 19.95), punkt(x + 0.85, 20.05), punkt(x + 0.15, 20.05)], "#f2e6c8");
        if (x >= BY_PORT_X && x < BY_PORT_X + 4) for (let k = 0; k < 3; k++) polygon(ctx, [punkt(x + 0.15, 19.2 + k), punkt(x + 0.85, 19.2 + k), punkt(x + 0.85, 19.75 + k), punkt(x + 0.15, 19.75 + k)], "#f2e6c8");
      } else {
        const C = t === "sti" ? F.sti : F.jord;
        if (t === "sti") {         // brosten: 2 x 2 sten pr. felt
          for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
            const hh = (x * 7 + y * 13 + a * 3 + b * 5) % 5;
            polygon(ctx, [punkt(x + a / 2, y + b / 2), punkt(x + a / 2 + 0.5, y + b / 2), punkt(x + a / 2 + 0.5, y + b / 2 + 0.5), punkt(x + a / 2, y + b / 2 + 0.5)], hh < 2 ? C[0] : C[1], C[2]);
          }
        } else polygon(ctx, fl, h < 2 ? C[0] : C[1], tema === "vinter" || tema === "island" ? null : C[2]);
      }
    }
    // Mystik By: en lysende cirkel med runer om spåkonens telt
    if (tema === "mystik") {
      const c = punkt(14.5, 9.5), p = 0.55 + Math.sin(tid / 700) * 0.25;
      ctx.save(); ctx.strokeStyle = "rgba(190,130,255," + p + ")"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, 4.2 * 48, 4.2 * 24, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = "rgba(220,180,255," + p + ")"; ctx.font = "14px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const R = "☾✦☉✧☽★✶☾✦☉✧☽";
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + tid / 9000; ctx.fillText(R[k], c.x + Math.cos(a) * 4.2 * 48, c.y + Math.sin(a) * 4.2 * 24); }
      ctx.restore();
    }
  }
  function tegnByVaegge() {
    const i = byNr(), st = STATIONER[i], L = lavLand(st.tema), tid = performance.now();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const gr = ctx.createLinearGradient(0, 0, 0, laerred.height);
    gr.addColorStop(0, L.himmel[0]); gr.addColorStop(0.7, L.himmel[1]); gr.addColorStop(1, L.himmel[1]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, laerred.width, laerred.height);
    ctx.restore();
    const info = { tema: st.tema, fart: 0, sti: 3000 + i * 4000, station: -1 };
    // landskabet langs venstre bagkant og bagerste bagkant
    ctx.save();
    const v = punkt(-7, BY_D + 8);
    ctx.transform(1, -0.5, 0, 1, v.x, v.y); ctx.scale(1.6, 1.6);
    tegnUdsigt(ctx, -60, -420, (BY_D + 16) * 48 / 1.6, 30, -40, Object.assign({}, info, { sti: info.sti + 1700 }), tid);
    ctx.restore();
    ctx.save();
    const p = punkt(-8, -7);
    ctx.transform(1, 0.5, 0, 1, p.x, p.y); ctx.scale(1.6, 1.6);
    tegnUdsigt(ctx, -100, -420, (BY_B + 16) * 48 / 1.6, 30, -40, info, tid);
    ctx.restore();
  }
  // skiltene (byens navn i porten, butiksnavne) og byuret
  function tegnPortSkilt(m) {
    const R = tavleRamme(m);
    if (!R) return;
    const by = iBy(), i = by ? byNr() : perronNr();
    const navn = by ? "🚉 TIL TOGET" : (STATIONER[i] ? STATIONER[i].navn.toUpperCase() : "");
    iTavle(R, 240, 26, function () {
      ctx.fillStyle = "#5b1220"; ctx.font = "bold 17px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(navn, 120, 14); ctx.textAlign = "start";
    });
  }
  function tegnButikSkilt(m) {
    const R = tavleRamme(m);
    if (!R) return;
    const t = BY_SKILTE[(m.tbSkilt || 0) % BY_SKILTE.length];
    iTavle(R, 250, 36, function () {
      ctx.fillStyle = "#5b1220"; ctx.font = "bold 19px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(t, 125, 19); ctx.textAlign = "start";
    });
  }
  // sne, ildfluer, tåge
  const BY_FNUG = [];
  function tegnByVejr() {
    const tema = STATIONER[byNr()].tema, W = laerred.width, H = laerred.height, tid = performance.now();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (tema === "vinter") {
      if (!BY_FNUG.length) for (let k = 0; k < 140; k++) BY_FNUG.push({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random() * 1.6, v: 0.3 + Math.random() * 0.7 });
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      BY_FNUG.forEach(function (f) {
        const y = ((f.y + tid / 1000 * 0.04 * f.v) % 1) * H, x = ((f.x + Math.sin(tid / 1500 + f.y * 9) * 0.01) % 1) * W;
        ctx.beginPath(); ctx.arc(x, y, f.s * 1.4, 0, 7); ctx.fill();
      });
    } else if (tema === "mystik") {
      const g = ctx.createLinearGradient(0, H * 0.45, 0, H);
      g.addColorStop(0, "rgba(120,80,170,0)"); g.addColorStop(1, "rgba(150,110,200,0.18)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let k = 0; k < 40; k++) {
        const x = (k * 0.618 % 1) * W + Math.sin(tid / 2000 + k) * 30, y = (k * 0.371 % 1) * H + Math.cos(tid / 1700 + k * 2) * 20;
        const a = 0.4 + 0.5 * Math.sin(tid / 400 + k * 3);
        ctx.fillStyle = "rgba(255,225,140," + Math.max(0, a) + ")"; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fill();
      }
    } else if (tema === "by") {
      ctx.fillStyle = "rgba(40,30,70,0.10)"; ctx.fillRect(0, 0, W, H);       // aftenlys
    }
    ctx.restore();
  }
  function byTing(ting) {
    if (!iBy() && perronNr() <= 0) return;
    moeblerIRummet.forEach(function (m) {
      const d = moebelDybde(m);
      if (m.type === "tb-port") ting.push({ dybde: d + 0.02, tegn: function () { tegnPortSkilt(m); } });
      else if (/^tb-hus-by-/.test(m.type)) ting.push({ dybde: d + 0.02, tegn: function () { tegnButikSkilt(m); } });
      else if (m.type === "tb-byur") ting.push({ dybde: d + 0.02, tegn: function () { tegnUr(m); } });
      else if (m.type === "tb-baal") ting.push({ dybde: d + 0.03, tegn: function () { tegnBaalGlød(m); } });
    });
    if (iBy()) ting.push({ dybde: 1e6, tegn: tegnByVejr });
  }
  function tegnBaalGlød(m) {
    const p = punkt(m.x + 0.5, m.y + 0.5), a = 0.25 + 0.1 * Math.sin(performance.now() / 120) + 0.05 * Math.sin(performance.now() / 47);
    const g = ctx.createRadialGradient(p.x, p.y - 20, 4, p.x, p.y - 20, 110);
    g.addColorStop(0, "rgba(255,170,60," + a + ")"); g.addColorStop(1, "rgba(255,120,40,0)");
    ctx.fillStyle = g; ctx.fillRect(p.x - 110, p.y - 130, 220, 220);
  }
  // gå mellem perronen og byen
  let byFra = -1, byPortTid = 0;
  function tilByen(i) { byPortTid = Date.now(); gaaTilVaerelse(byRum(i)); }
  function tilPerronen(i) { byPortTid = Date.now(); byFra = i; gaaTilVaerelse(STATIONER[i].rum); }
  setInterval(function () {
    try {
      if (typeof figur === "undefined" || (figur.rute && figur.rute.length) || figur.sidde) return;
      if (Date.now() - byPortTid < 1500) return;
      const x = Math.round(figur.x), y = Math.round(figur.y);
      if (iBy() && iPortBy(x, y)) tilPerronen(byNr());
      else if (iPortPerron(x, y)) tilByen(perronNr());
    } catch (e) {}
  }, 300);
  function naesteTogTekst(i) {
    if (!cfg.aktiv) return "Toget holder pause lige nu.";
    const a = naesteAfgange(i, 1)[0];
    return a ? "Næste tog videre fra perronen kører kl. " + kl(a.afgang) + " (om " + omTid(a.afgang - nu()) + ")." : "";
  }
  function lavByerne() {
    STATIONER.forEach(function (s, i) {
      if (i === 0) return;
      const id = byRum(i), F = BY_FARVER[s.tema];
      INDBYGGEDE_RUM[id] = { id: id, navn: "🏘 " + s.navn, ejer: EJER_NAVNE[0], bredde: BY_B, dybde: BY_D, vaeg: "#7b5a44", gulv1: F.jord[0], gulv2: F.jord[1], vaegHoejde: 230, doer: null };
      if (typeof RF_STANDARD !== "undefined") RF_STANDARD[id] = { vaeg: "#7b5a44", gulv1: F.jord[0], gulv2: F.jord[1] };
    });
    // man kan gå gennem portene, men ikke ud i vandet
    const pak = function () {
      if (typeof kanGaa !== "function" || kanGaa.tbBy) return;
      const foer = kanGaa;
      const ny = function (x, y) {
        try {
          if (iBy()) { if (vandFelt(x, y)) return false; if (iPortBy(x, y)) return true; }
          else if (iPortPerron(x, y)) return true;
        } catch (e) {}
        return foer.apply(this, arguments);
      };
      ny.tbBy = true; ny.feAb = foer.feAb;
      kanGaa = ny;
    };
    pak(); setInterval(pak, 2000);
    if (typeof elevatorRum === "function") {
      const erFoer = elevatorRum;
      elevatorRum = function () { if (iBy()) return false; return erFoer.apply(this, arguments); };
    }
    const skFoer = skiftRum;
    skiftRum = function () {
      const varBy = iBy(), fra = byFra; byFra = -1;
      skFoer.apply(this, arguments);
      try {
        if (iBy()) {
          const i = byNr(), st = STATIONER[i];
          saetZoom();
          figur.rute = []; figur.x = BY_PORT_X + 1; figur.y = 2; figur.retning = "ned-hoejre";
          centrerPaaFigur(true);
          setTimeout(function () {
            sig({ vinter: "❄️ Velkommen til VINTERBY! Skøjtebanen, kakaoboderne og bålet venter. ",
              island: "🌴 Velkommen til VERA ISLAND! Læg dig på en solseng, tag en drink i strandbaren eller gå ud på molen. ",
              mystik: "🔮 Velkommen til MYSTIK BY! Besøg spåkonen i teltet og kig efter stjerner fra tårnet. ",
              by: "🌆 Velkommen til VERA BY! Butikker, café og en lille park omkring torvet med uret. " }[st.tema] +
              "Porten bagerst fører tilbage til perronen. " + naesteTogTekst(i));
          }, 60);
        } else if (perronNr() > 0 && fra === perronNr()) {
          figur.rute = []; figur.x = PER_UD_X + 1; figur.y = PER_D - 2; figur.retning = "ned-venstre";
          centrerPaaFigur(true);
          setTimeout(function () { sig("🚉 Tilbage på perronen i " + STATIONER[fra].navn + ". " + naesteTogTekst(fra)); }, 80);
        } else if (varBy && !iTogVerden()) {
          if (zoomFoer !== null && typeof brugerZoom !== "undefined") { brugerZoom = zoomFoer; KAMERA.x = 0; KAMERA.y = 0; }
          zoomFoer = null;
        }
      } catch (e) { console.warn("TOG", e); }
      if (!iBy() && !iTogVerden()) ejerStart = null;          // 👑 ejerens egen køreplan slutter, når hun går hjem
    };
    const tvFoer = tegnVaegge;
    tegnVaegge = function () {
      try { if (iBy()) { tegnByVaegge(); return; } } catch (e) { console.warn("TOG", e); }
      return tvFoer.apply(this, arguments);
    };
    const tgFoer = tegnGulv;
    tegnGulv = function () {
      try { if (iBy()) { tegnByGulv(); return; } } catch (e) { console.warn("TOG", e); }
      return tgFoer.apply(this, arguments);
    };
  }

  // ---------------------------------------------------------------
  //  🌄 Landskaberne (tegnes én gang, glider så forbi vinduerne)
  // ---------------------------------------------------------------
  function frø(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  const LAND_B = 1600;            // et lag gentager sig efter 1600 pixels
  const LAND = {};
  function bølge(rnd, n) {        // en glat bølge, der passer sammen i enderne
    const led = [];
    for (let i = 0; i < n; i++) led.push({ f: 1 + Math.floor(rnd() * 5) + i * 2, a: rnd(), p: rnd() * Math.PI * 2 });
    return function (x) {
      let y = 0, s = 0;
      led.forEach(function (l) { y += Math.sin(x / LAND_B * Math.PI * 2 * l.f + l.p) * l.a / l.f; s += l.a / l.f; });
      return y / s;
    };
  }
  function lag(h, tegn) {
    const c = document.createElement("canvas");
    c.width = LAND_B; c.height = h;
    tegn(c.getContext("2d"), LAND_B, h);
    return c;
  }
  function bjerge(g, w, h, rnd, top, farve, sne) {
    const b = bølge(rnd, 6);
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) g.lineTo(x, top + (b(x) * 0.5 + 0.5) * (h - top) * 0.7);
    g.lineTo(w, h); g.closePath(); g.fillStyle = farve; g.fill();
    if (sne) {
      g.save(); g.clip();
      g.fillStyle = sne;
      g.beginPath(); g.moveTo(0, 0);
      for (let x = 0; x <= w; x += 4) g.lineTo(x, top + (b(x) * 0.5 + 0.5) * (h - top) * 0.7 + 14 + Math.sin(x * 0.11) * 5);
      g.lineTo(w, 0); g.closePath(); g.fill(); g.restore();
    }
  }
  function graner(g, w, h, rnd, antal, farve, sne, min, max) {
    for (let i = 0; i < antal; i++) {
      const x = rnd() * w, s = min + rnd() * (max - min), y = h - rnd() * 8;
      for (let dx = -w; dx <= w; dx += w) {
        g.fillStyle = farve;
        g.beginPath(); g.moveTo(x + dx, y - s); g.lineTo(x + dx - s * 0.32, y); g.lineTo(x + dx + s * 0.32, y); g.closePath(); g.fill();
        if (sne) {
          g.fillStyle = sne;
          for (let t = 0; t < 3; t++) {
            const yy = y - s + s * (0.2 + t * 0.28);
            g.beginPath(); g.moveTo(x + dx, yy - s * 0.12); g.lineTo(x + dx - s * 0.11 * (t + 1), yy + 2); g.lineTo(x + dx + s * 0.11 * (t + 1), yy + 2); g.closePath(); g.fill();
          }
        }
      }
    }
  }
  function løvtræer(g, w, h, rnd, antal, farve, lys, min, max) {
    for (let i = 0; i < antal; i++) {
      const x = rnd() * w, s = min + rnd() * (max - min), y = h - rnd() * 6;
      for (let dx = -w; dx <= w; dx += w) {
        g.fillStyle = "#3a2618"; g.fillRect(x + dx - s * 0.05, y - s * 0.45, s * 0.1, s * 0.45);
        g.fillStyle = farve; g.beginPath(); g.ellipse(x + dx, y - s * 0.62, s * 0.34, s * 0.3, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = lys; g.beginPath(); g.ellipse(x + dx - s * 0.08, y - s * 0.7, s * 0.18, s * 0.14, 0, 0, Math.PI * 2); g.fill();
      }
    }
  }
  function palmer(g, w, h, rnd, antal, min, max) {
    for (let i = 0; i < antal; i++) {
      const x = rnd() * w, s = min + rnd() * (max - min), y = h - rnd() * 6, b = (rnd() - 0.5) * 0.4;
      for (let dx = -w; dx <= w; dx += w) {
        g.strokeStyle = "#7a5a34"; g.lineWidth = s * 0.06;
        g.beginPath(); g.moveTo(x + dx, y); g.quadraticCurveTo(x + dx + s * b, y - s * 0.5, x + dx + s * b * 1.6, y - s); g.stroke();
        g.strokeStyle = "#2f6b2a"; g.lineWidth = s * 0.05;
        for (let a = 0; a < 7; a++) {
          const v = -Math.PI * 0.9 + a * (Math.PI * 0.8 / 6) + (a > 3 ? 0.4 : 0);
          g.beginPath(); g.moveTo(x + dx + s * b * 1.6, y - s);
          g.quadraticCurveTo(x + dx + s * b * 1.6 + Math.cos(v) * s * 0.35, y - s + Math.sin(v) * s * 0.25, x + dx + s * b * 1.6 + Math.cos(v) * s * 0.5, y - s + Math.sin(v) * s * 0.05 + s * 0.12);
          g.stroke();
        }
      }
    }
  }
  function huse(g, w, h, rnd, antal, farver, vinduer, min, max) {
    let x = 0;
    while (x < w) {
      const bw = min + rnd() * (max - min), bh = bw * (0.8 + rnd() * 2.2);
      g.fillStyle = farver[Math.floor(rnd() * farver.length)];
      g.fillRect(x, h - bh, bw - 3, bh);
      if (vinduer) {
        for (let yy = h - bh + 8; yy < h - 8; yy += 12) for (let xx = x + 5; xx < x + bw - 10; xx += 10) {
          if (rnd() < 0.45) { g.fillStyle = rnd() < 0.8 ? vinduer : "rgba(255,240,200,0.9)"; g.fillRect(xx, yy, 5, 6); }
        }
      }
      x += bw + rnd() * antal;
    }
  }
  function master(g, w, h) {      // køreledningsmaster ved sporet (giver fart-fornemmelsen)
    for (let x = 30; x < w; x += 200) {
      g.fillStyle = "#3b3330"; g.fillRect(x, h - 150, 6, 150);
      g.fillRect(x - 18, h - 146, 30, 4);
      g.fillStyle = "#5a4c44"; g.fillRect(x + 1, h - 150, 2, 150);
    }
    g.strokeStyle = "rgba(40,30,28,0.8)"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, h - 140); g.lineTo(w, h - 140); g.stroke();
  }
  function lavLand(tema) {
    if (LAND[tema]) return LAND[tema];
    const rnd = frø(({ hotel: 11, vinter: 23, island: 37, mystik: 41, by: 53 })[tema] || 7);
    let L;
    if (tema === "vinter") {
      L = { himmel: ["#9fb6cf", "#e6eef5"], sne: true, lag: [
        { fart: 0.04, y: 0, c: lag(160, function (g, w, h) { bjerge(g, w, h, rnd, 10, "#8ea3bd", "#f4f8fb"); }) },
        { fart: 0.14, y: 40, c: lag(140, function (g, w, h) { bjerge(g, w, h, rnd, 60, "#d9e3ec"); graner(g, w, h, rnd, 70, "#2e4a3e", "#eef4f8", 30, 60); }) },
        { fart: 0.45, y: 70, c: lag(120, function (g, w, h) { g.fillStyle = "#f2f6f9"; g.fillRect(0, h - 26, w, 26); graner(g, w, h - 10, rnd, 40, "#1f3a2e", "#f5f9fb", 50, 90); }) },
        { fart: 1.0, y: 40, c: lag(170, function (g, w, h) { g.fillStyle = "#fbfdff"; g.fillRect(0, h - 16, w, 16); master(g, w, h); for (let x = 0; x < w; x += 46) { g.fillStyle = "#4a3a30"; g.fillRect(x, h - 30, 4, 18); } }) },
      ] };
    } else if (tema === "island") {
      L = { himmel: ["#58a6d8", "#cfeaf6"], lag: [
        { fart: 0.03, y: 30, c: lag(130, function (g, w, h) { g.fillStyle = "#2f86b8"; g.fillRect(0, 60, w, h - 60); g.fillStyle = "rgba(255,255,255,0.35)"; for (let i = 0; i < 160; i++) g.fillRect(rnd() * w, 64 + rnd() * (h - 70), 8 + rnd() * 14, 1.5); for (let i = 0; i < 4; i++) { const x = rnd() * w; g.fillStyle = "#5c8a5a"; g.beginPath(); g.ellipse(x, 62, 40 + rnd() * 50, 12, 0, Math.PI, 0); g.fill(); } }) },
        { fart: 0.16, y: 70, c: lag(110, function (g, w, h) { g.fillStyle = "#ecd9a8"; g.beginPath(); g.moveTo(0, h); const b = bølge(rnd, 4); for (let x = 0; x <= w; x += 8) g.lineTo(x, h - 30 - b(x) * 10); g.lineTo(w, h); g.fill(); palmer(g, w, h - 20, rnd, 26, 50, 90); }) },
        { fart: 0.5, y: 80, c: lag(110, function (g, w, h) { g.fillStyle = "#e3cd96"; g.fillRect(0, h - 30, w, 30); palmer(g, w, h - 10, rnd, 12, 80, 110); for (let i = 0; i < 40; i++) { g.fillStyle = "#6c9a4a"; g.fillRect(rnd() * w, h - 34, 2, 8); } }) },
        { fart: 1.0, y: 40, c: lag(170, function (g, w, h) { g.fillStyle = "#d8c08a"; g.fillRect(0, h - 16, w, 16); master(g, w, h); }) },
      ] };
    } else if (tema === "mystik") {
      L = { himmel: ["#1b0f2e", "#5b3a76"], stjerner: true, maane: true, lag: [
        { fart: 0.03, y: 10, c: lag(160, function (g, w, h) { bjerge(g, w, h, rnd, 20, "#3a2652"); g.fillStyle = "rgba(200,170,230,0.25)"; g.fillRect(0, h - 50, w, 50); }) },
        { fart: 0.15, y: 50, c: lag(130, function (g, w, h) { bjerge(g, w, h, rnd, 70, "#24163a"); graner(g, w, h, rnd, 60, "#140c22", null, 40, 80); for (let i = 0; i < 18; i++) { g.fillStyle = "rgba(255,200,120,0.9)"; g.beginPath(); g.arc(rnd() * w, h - 10 - rnd() * 40, 2, 0, 7); g.fill(); } }) },
        { fart: 0.5, y: 70, c: lag(120, function (g, w, h) { løvtræer(g, w, h, rnd, 26, "#1c1030", "#2c1a44", 70, 110); g.fillStyle = "rgba(190,160,230,0.22)"; g.fillRect(0, h - 40, w, 40); for (let i = 0; i < 10; i++) { const x = rnd() * w; g.fillStyle = "#2a1c18"; g.fillRect(x, h - 50, 3, 50); g.fillStyle = "rgba(255,190,90,0.95)"; g.fillRect(x - 3, h - 58, 9, 9); } }) },
        { fart: 1.0, y: 40, c: lag(170, function (g, w, h) { g.fillStyle = "#1a1224"; g.fillRect(0, h - 16, w, 16); master(g, w, h); }) },
      ] };
    } else if (tema === "by") {
      L = { himmel: ["#2c3e6e", "#f2a66b"], lag: [
        { fart: 0.03, y: 20, c: lag(150, function (g, w, h) { huse(g, w, h, rnd, 6, ["#3b3f63", "#454a70", "#33375a"], "rgba(255,214,140,0.85)", 30, 70); }) },
        { fart: 0.15, y: 50, c: lag(130, function (g, w, h) { huse(g, w, h, rnd, 30, ["#5b3a3a", "#6b4436", "#4e3a4a"], "rgba(255,205,120,0.95)", 40, 90); }) },
        { fart: 0.5, y: 80, c: lag(110, function (g, w, h) { løvtræer(g, w, h, rnd, 22, "#2e4a2a", "#4a6a3a", 50, 80); g.fillStyle = "#6a5a50"; g.fillRect(0, h - 12, w, 12); }) },
        { fart: 1.0, y: 40, c: lag(170, function (g, w, h) { g.fillStyle = "#5a504a"; g.fillRect(0, h - 16, w, 16); master(g, w, h); }) },
      ] };
    } else {
      L = { himmel: ["#e7a77d", "#fde3b8"], lag: [
        { fart: 0.03, y: 10, c: lag(160, function (g, w, h) { bjerge(g, w, h, rnd, 30, "#a8889a"); }) },
        { fart: 0.15, y: 50, c: lag(130, function (g, w, h) { bjerge(g, w, h, rnd, 70, "#8b9a5c"); løvtræer(g, w, h, rnd, 40, "#4f6a36", "#6f8a46", 24, 46); }) },
        { fart: 0.5, y: 80, c: lag(110, function (g, w, h) { g.fillStyle = "#a6a05a"; g.fillRect(0, h - 30, w, 30); for (let x = 0; x < w; x += 6) { g.fillStyle = x % 12 ? "#b4ae64" : "#9a944e"; g.fillRect(x, h - 30, 3, 30); } løvtræer(g, w, h - 20, rnd, 12, "#3f5a2c", "#5d7a3c", 60, 100); }) },
        { fart: 1.0, y: 40, c: lag(170, function (g, w, h) { g.fillStyle = "#8a8048"; g.fillRect(0, h - 16, w, 16); master(g, w, h); }) },
      ] };
    }
    LAND[tema] = L;
    return L;
  }
  // stationen man holder ved (set ud ad vinduet): perron, lygter og skiltet med navnet
  const ST_LAG = {};
  function stationLag(i) {
    if (ST_LAG[i]) return ST_LAG[i];
    const st = STATIONER[i];
    ST_LAG[i] = lag(170, function (g, w, h) {
      g.fillStyle = st.tema === "vinter" ? "#eef3f7" : st.tema === "mystik" ? "#2a2034" : "#b9aa98";
      g.fillRect(0, h - 40, w, 40);
      g.fillStyle = "#f0c54a"; g.fillRect(0, h - 40, w, 3);
      for (let x = 60; x < w; x += 240) {
        g.fillStyle = "#2a201c"; g.fillRect(x, h - 150, 5, 115);
        g.fillStyle = "rgba(255,210,140,0.95)"; g.fillRect(x - 5, h - 160, 15, 14);
      }
      for (let x = 170; x < w; x += 480) {
        g.fillStyle = "#c9a14a"; g.fillRect(x - 4, h - 118, 168, 48);
        g.fillStyle = "#5b1220"; g.fillRect(x, h - 114, 160, 40);
        g.fillStyle = "#fbf0d8"; g.font = "bold 20px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(st.navn.toUpperCase(), x + 80, h - 93);
        g.fillStyle = "#2a201c"; g.fillRect(x + 20, h - 70, 4, 32); g.fillRect(x + 136, h - 70, 4, 32);
      }
    });
    return ST_LAG[i];
  }
  // hvilket landskab man ser lige nu (temaet for stationen, man kører hen imod)
  function udsigt() {
    const f = fase();
    if (f.type === "koerer") {
      const s = straekning(f);
      return { tema: STATIONER[f.til % 5].tema, fart: s.fart, sti: (f.runde * 5 + f.fra) * 9000 + s.x * 9000, station: -1 };
    }
    return { tema: STATIONER[f.st].tema, fart: 0, sti: (f.runde * 5 + (f.st || 5) - 1) * 9000 + 9000, station: f.st };
  }

  // tegn himmel + landskab i et vindue (lokale koordinater: u langs væggen, v nedad; vindue fra (u0,v0) til (u1,v1))
  function tegnUdsigt(g, u0, v0, u1, v1, horisont, info, tid) {
    const L = lavLand(info.tema);
    const gr = g.createLinearGradient(0, v0, 0, horisont + 30);
    gr.addColorStop(0, L.himmel[0]); gr.addColorStop(1, L.himmel[1]);
    g.fillStyle = gr; g.fillRect(u0, v0, u1 - u0, v1 - v0);
    if (L.stjerner) { g.fillStyle = "rgba(255,255,240,0.8)"; for (let i = 0; i < 12; i++) { const su = u0 + ((i * 53 + 17) % 100) / 100 * (u1 - u0), sv = v0 + ((i * 37) % 50) / 100 * (horisont - v0); g.fillRect(su, sv, 1.2, 1.2); } }
    if (L.maane) { g.fillStyle = "rgba(255,245,215,0.9)"; g.beginPath(); g.arc(u0 + (u1 - u0) * 0.7, v0 + 14, 6, 0, 7); g.fill(); }
    const skala = 0.5;
    L.lag.forEach(function (l, n) {
      if (info.station >= 0 && n === L.lag.length - 1) return;
      const bred = LAND_B * skala, h = l.c.height * skala;
      const top = horisont - 60 + l.y * skala;
      let o = ((info.sti * l.fart * 0.6) % bred + bred) % bred;
      for (let u = u0 - ((u0 + o) % bred + bred) % bred; u < u1; u += bred) {
        g.drawImage(l.c, u, top, bred, h);
      }
    });
    if (info.station >= 0) {
      const c = stationLag(info.station), bred = LAND_B * skala;
      for (let u = u0 - (u0 % bred + bred) % bred; u < u1; u += bred) g.drawImage(c, u, horisont - 60 + 40 * skala, bred, c.height * skala);
    }
    if (L.sne) {
      g.fillStyle = "rgba(255,255,255,0.85)";
      for (let i = 0; i < 26; i++) {
        const su = u0 + (((i * 61.7 + tid * 0.012 * (1 + i % 3) + info.sti * 0.3) % (u1 - u0 + 40)) + (u1 - u0 + 40)) % (u1 - u0 + 40) - 20;
        const sv = v0 + ((i * 29.3 + tid * 0.025 * (1 + (i % 4) * 0.4)) % (v1 - v0));
        g.fillRect(su, sv, 1.6, 1.6);
      }
    }
  }

  // ---------------------------------------------------------------
  //  🎨 Tegning af rummene
  // ---------------------------------------------------------------
  function vægTransform(x0, venstre) {
    // lokale koordinater langs væggen: u = 48 pr. felt, v = højde (negativ = op)
    const p = punkt(venstre ? 0 : x0, venstre ? x0 : 0);
    if (venstre) ctx.transform(-1, 0.5, 0, 1, p.x, p.y);
    else ctx.transform(1, 0.5, 0, 1, p.x, p.y);
  }
  const VAEG_FARVE = {
    passager: { panel: "#4b1620", tapet: "#7b2433", stribe: "#8a2b3c", gulv1: "#6e1c2a", gulv2: "#5e1724", lys: "#f6e2bd" },
    restaurant: { panel: "#3a2416", tapet: "#efe1c4", stribe: "#e4d2ae", gulv1: "#5a3a22", gulv2: "#4c311c", lys: "#ffe7b8" },
    lounge: { panel: "#2c1a14", tapet: "#5a1f2a", stribe: "#6a2633", gulv1: "#d9c6a0", gulv2: "#cdb891", lys: "#ffd99a" },
    panorama: { panel: "#3a2a1c", tapet: "#f3e6cc", stribe: "#ead9b8", gulv1: "#b48a5a", gulv2: "#a67d4f", lys: "#fff0cf" },
    gang: { panel: "#2a2524", tapet: "#5c5250", stribe: "#544a48", gulv1: "#3a3634", gulv2: "#33302e", lys: "#e9e2d6" },
  };
  function segType(x) { const v = vognVed(x); return v.mellemgang ? "gang" : VOGNE[v.vogn]; }
  const VH_TOG = 236;
  function tegnTogVaegge() {
    const tid = performance.now();
    const info = udsigt();
    const f = fase();
    const vh = VH_TOG;
    ctx.save();
    vægTransform(0, false);
    for (let x = 0; x < TOG_B; x++) {
      const t = segType(x), F = VAEG_FARVE[t], u = x * 48;
      ctx.fillStyle = F.tapet; ctx.fillRect(u, -vh, 48.5, vh);
      if (t !== "gang") { for (let s = 0; s < 4; s++) { ctx.fillStyle = F.stribe; ctx.fillRect(u + s * 12 + 4, -vh, 4, vh); } }
      ctx.fillStyle = F.panel; ctx.fillRect(u, -62, 48.5, 62);
      ctx.fillStyle = "#c9a04a"; ctx.fillRect(u, -64, 48.5, 3); ctx.fillRect(u, -vh, 48.5, 4); ctx.fillRect(u, -vh + 30, 48.5, 2);
    }
    // vinduer
    for (let k = 0; k < 5; k++) {
      const x0 = k * SEG, type = VOGNE[5 - k];
      const vinduer = [];
      if (type === "panorama") { for (let i = 0; i < 4; i++) vinduer.push([x0 + 0.15 + i * 3, x0 + 2.85 + i * 3, -200, -46]); }
      else if (type === "passager") { for (let i = 0; i < 6; i++) vinduer.push([x0 + 0.25 + i * 2, x0 + 1.75 + i * 2, -158, -74]); }
      else { for (let i = 0; i < 4; i++) vinduer.push([x0 + 0.3 + i * 3, x0 + 2.7 + i * 3, -164, -72]); }
      vinduer.forEach(function (w) {
        const u0 = w[0] * 48, u1 = w[1] * 48, v0 = w[2], v1 = w[3];
        ctx.save();
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(u0, v0, u1 - u0, v1 - v0, 8) : ctx.rect(u0, v0, u1 - u0, v1 - v0); ctx.clip();
        tegnUdsigt(ctx, u0, v0, u1, v1, -112, info, tid);
        // spejling i glasset
        const gl = ctx.createLinearGradient(u0, v0, u1, v1);
        gl.addColorStop(0, "rgba(255,255,255,0.10)"); gl.addColorStop(0.5, "rgba(255,255,255,0)"); gl.addColorStop(0.55, "rgba(255,255,255,0.06)"); gl.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gl; ctx.fillRect(u0, v0, u1 - u0, v1 - v0);
        ctx.restore();
        ctx.strokeStyle = "#c9a04a"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(u0, v0, u1 - u0, v1 - v0, 8) : ctx.rect(u0, v0, u1 - u0, v1 - v0); ctx.stroke();
        // gardiner
        if (type !== "panorama") {
          ctx.fillStyle = type === "restaurant" ? "#7b2433" : "#c8a24e";
          ctx.fillRect(u0 - 4, v0 - 6, 9, v1 - v0 + 10); ctx.fillRect(u1 - 5, v0 - 6, 9, v1 - v0 + 10);
          ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(u0 + 2, v0 - 6, 3, v1 - v0 + 10); ctx.fillRect(u1 + 1, v0 - 6, 3, v1 - v0 + 10);
        }
      });
      // bagagehylde over vinduerne (ikke i panoramavognen)
      if (type === "passager") { ctx.fillStyle = "rgba(201,160,74,0.9)"; ctx.fillRect(x0 * 48, -176, 12 * 48, 3); ctx.fillRect(x0 * 48, -168, 12 * 48, 2); }
      // 📺 skærm midt i vognen
      tegnLedSkaerm(x0 * 48 + 4 * 48, -vh + 6, 4 * 48, 22, 5 - k, f, tid);
      // mellemgangen: dør ud til perronen
      if (k < 4) tegnUdgang(udgangX(k) * 48, f);
    }
    ctx.restore();
    // venstre væg: bagenden af panoramavognen med et stort bagrude
    ctx.save();
    vægTransform(0, true);
    const F = VAEG_FARVE.panorama;
    ctx.fillStyle = F.tapet; ctx.fillRect(0, -vh, TOG_D * 48, vh);
    ctx.fillStyle = F.panel; ctx.fillRect(0, -62, TOG_D * 48, 62);
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(0, -64, TOG_D * 48, 3); ctx.fillRect(0, -vh, TOG_D * 48, 4);
    ctx.save();
    ctx.beginPath(); ctx.rect(40, -200, 160, 150); ctx.clip();
    tegnUdsigt(ctx, 40, -200, 200, -50, -112, Object.assign({}, info, { sti: info.sti * 0.0, station: -1 }), tid);
    ctx.restore();
    ctx.strokeStyle = "#c9a04a"; ctx.lineWidth = 4; ctx.strokeRect(40, -200, 160, 150);
    ctx.restore();
    // lidt mørkere skygge i hjørnet
    ctx.save(); ctx.globalAlpha = 0.12; vægTransform(0, true); ctx.fillStyle = "#000"; ctx.fillRect(0, -vh, 10, vh); ctx.restore();
  }
  // LED-skærm i vognen: næste station, klokken og WC
  function ledTekst(vogn, f) {
    const wc = [1, 2, 3, 4].map(function (n) { return "WC " + n + (wcOptaget(n) ? " ● OPTAGET" : " ○ ledig"); }).join("   ");
    let st;
    if (f.type === "koerer") st = "Næste station: " + stNavn(f.til) + " kl. " + kl(f.t1) + " (om " + omTid(f.t1 - nu()) + ")";
    else if (f.type === "holder") st = stNavn(f.st) + " – toget kører kl. " + kl(f.til);
    else st = "Toget holder stille";
    return "Vogn " + vogn + " · " + TYPER[VOGNE[vogn]].navn + "   ◆   " + st + "   ◆   " + wc + "   ◆   ";
  }
  function tegnLedSkaerm(u, v, w, h, vogn, f, tid) {
    ctx.fillStyle = "#1a1410"; ctx.fillRect(u - 3, v - 3, w + 6, h + 6);
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(u - 3, v - 3, w + 6, 1.5); ctx.fillRect(u - 3, v + h + 1.5, w + 6, 1.5);
    ctx.fillStyle = "#07090c"; ctx.fillRect(u, v, w, h);
    ctx.save();
    ctx.beginPath(); ctx.rect(u + 34, v, w - 34, h); ctx.clip();
    ctx.font = "bold 11px 'Courier New', monospace"; ctx.textBaseline = "middle";
    const t = ledTekst(vogn, f);
    const tw = ctx.measureText(t).width;
    const o = (tid * 0.035) % tw;
    ctx.fillStyle = "#ffb347";
    ctx.shadowColor = "rgba(255,160,60,0.8)"; ctx.shadowBlur = 4;
    ctx.fillText(t, u + 36 - o, v + h / 2 + 0.5);
    ctx.fillText(t, u + 36 - o + tw, v + h / 2 + 0.5);
    ctx.restore();
    ctx.font = "bold 12px 'Courier New', monospace"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffe08a"; ctx.fillText(kl(nu()), u + 2, v + h / 2 + 0.5);
    ctx.fillStyle = "#3a3026"; ctx.fillRect(u + 32, v + 2, 1, h - 4);
  }
  function tegnUdgang(u, f) {
    const v0 = -190, bred = 46;
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(u + 1, v0 - 4, bred, 194);
    const aaben = f.type === "holder" && f.doere;
    ctx.fillStyle = aaben ? "#2b1d14" : "#6d2230"; ctx.fillRect(u + 4, v0, bred - 6, 190);
    if (aaben) {
      ctx.save(); ctx.beginPath(); ctx.rect(u + 4, v0, bred - 6, 190); ctx.clip();
      tegnUdsigt(ctx, u + 4, v0, u + bred - 2, 0, -112, udsigt(), performance.now());
      ctx.restore();
    } else {
      ctx.fillStyle = "rgba(255,230,180,0.25)"; ctx.fillRect(u + 9, v0 + 20, bred - 16, 60);
      ctx.fillStyle = "#3a1018"; ctx.fillRect(u + bred / 2, v0, 1.5, 190);
    }
    ctx.fillStyle = "#14100c"; ctx.fillRect(u + 4, v0 - 26, bred - 6, 16);
    ctx.font = "bold 9px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = aaben ? "#7dff9a" : "#ff6b6b";
    ctx.fillText(aaben ? "◀ UDGANG ▶" : "LÅST", u + bred / 2 + 1, v0 - 18);
    ctx.textAlign = "start";
  }
  // gulvet i toget: tæppe/parket pr. vogn og gummi i mellemgangene
  function tegnTogGulv() {
    for (let x = 0; x < TOG_B; x++) {
      const t = segType(x), F = VAEG_FARVE[t];
      for (let y = 0; y < TOG_D; y++) {
        let farve = (x + y) % 2 ? F.gulv1 : F.gulv2;
        if (t === "passager" && y === 2) farve = (x % 2) ? "#8a2232" : "#7c1e2d";     // løber i midtergangen
        polygon(ctx, diamant(x, y), farve);
        if (t === "passager" && y === 2) { const a = punkt(x + 0.2, 2.5), b = punkt(x + 0.8, 2.5); ctx.strokeStyle = "rgba(201,160,74,0.6)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        if (t === "restaurant" || t === "panorama") { const a = punkt(x, y), b = punkt(x + 1, y); ctx.strokeStyle = "rgba(0,0,0,0.12)"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
    }
  }
  // tværvæggene mellem vogn og mellemgang (glas foroven, dør i midten)
  function tvaervaegTing(ting) {
    for (let k = 0; k < 4; k++) {
      [k * SEG + 12, k * SEG + 15].forEach(function (X) {
        for (let y = 0; y < TOG_D; y++) {
          if (y === 2) { ting.push({ dybde: X + y - 0.45, tegn: function () { tegnDoerkarm(X); } }); continue; }
          (function (X, y) {
            ting.push({ dybde: X + y - 0.4, tegn: function () { tegnTvaerStykke(X, y); } });
          })(X, y);
        }
      });
    }
  }
  function tegnTvaerStykke(X, y) {
    ctx.save();
    const p = punkt(X, y + 1);
    ctx.transform(1, -0.5, 0, 1, p.x, p.y);           // u går fra (X, y+1) hen mod (X, y)
    ctx.fillStyle = "#3a1a14"; ctx.fillRect(0, -62, 48.5, 62);
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(0, -64, 48.5, 3);
    ctx.fillStyle = "rgba(220,235,240,0.16)"; ctx.fillRect(0, -VH_TOG + 6, 48.5, VH_TOG - 70);
    ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(8, -VH_TOG + 20, 3, VH_TOG - 100);
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(0, -VH_TOG, 48.5, 6);
    if (y === 1 || y === 4) ctx.fillRect(46, -VH_TOG, 2, VH_TOG - 62);
    ctx.restore();
  }
  function tegnDoerkarm(X) {
    ctx.save();
    const p = punkt(X, 3);
    ctx.transform(1, -0.5, 0, 1, p.x, p.y);
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(0, -VH_TOG, 48.5, 34); ctx.fillRect(0, -VH_TOG, 4, VH_TOG); ctx.fillRect(44.5, -VH_TOG, 4, VH_TOG);
    ctx.fillStyle = "#3a1a14"; ctx.fillRect(4, -VH_TOG + 4, 40.5, 26);
    ctx.font = "bold 8px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const h = vognVed(X + 0.5);
    ctx.fillStyle = "#f2d48a";
    ctx.fillText(h.mellemgang ? "WC · UDGANG" : "VOGN " + h.vogn, 24, -VH_TOG + 17);
    ctx.textAlign = "start";
    ctx.restore();
  }

  // Perronen
  function tegnPerronVaegge() {
    const i = perronNr(), st = STATIONER[i], L = lavLand(st.tema);
    const tid = performance.now();
    // himlen over det hele
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const gr = ctx.createLinearGradient(0, 0, 0, laerred.height);
    gr.addColorStop(0, L.himmel[0]); gr.addColorStop(0.7, L.himmel[1]); gr.addColorStop(1, L.himmel[1]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, laerred.width, laerred.height);
    ctx.restore();
    // landskabet bag sporet (som en kulisse langs bagkanten, 7 felter bag perronen)
    ctx.save();
    const p = punkt(-8, -7);
    ctx.transform(1, 0.5, 0, 1, p.x, p.y);
    ctx.scale(1.6, 1.6);
    tegnUdsigt(ctx, -100, -420, (PER_B + 16) * 48 / 1.6, 30, -40, { tema: st.tema, fart: 0, sti: 5000, station: -1 }, tid);
    ctx.restore();
    // jorden mellem kulissen og sporet
    const jord = { hotel: "#8f8a52", vinter: "#eef3f7", island: "#e2cc92", mystik: "#2a1e36", by: "#5d5650" }[st.tema];
    polygon(ctx, [punkt(-8, -7), punkt(PER_B + 8, -7), punkt(PER_B + 8, 0), punkt(-8, 0)], jord);
    tegnSpor();
    tegnTogUdefra(i, tid);
    // venstre væg (stationsbygningen)
    const vh = RUM.vaegHoejde || 230;
    for (let y = 0; y < PER_D; y++) pixelVaeg(punkt(0, y + 1), punkt(0, y), vh, true);
    ctx.save(); vægTransform(0, true);
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(0, -vh, PER_D * 48, 6);
    ctx.fillStyle = "#5b1220"; ctx.fillRect(PER_D * 48 - 190, -vh + 16, 170, 36);
    ctx.strokeStyle = "#c9a04a"; ctx.lineWidth = 2; ctx.strokeRect(PER_D * 48 - 190, -vh + 16, 170, 36);
    ctx.save(); ctx.translate(PER_D * 48 - 105, -vh + 35); ctx.scale(-1, 1);        // væggen er spejlet – vend teksten
    ctx.fillStyle = "#fbefd2"; ctx.font = "bold 17px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(st.navn.toUpperCase(), 0, 0); ctx.restore(); ctx.textAlign = "start";
    ctx.restore();
  }
  function z(m) { return m * 76; }           // meter → pixels opad
  function tegnSpor() {
    const Z = z(0.55) * S_T;
    const ned = function (q) { return { x: q.x, y: q.y + Z }; };
    // skærver
    polygon(ctx, [ned(punkt(-8, -3.8)), ned(punkt(PER_B + 8, -3.8)), ned(punkt(PER_B + 8, -0.3)), ned(punkt(-8, -0.3))], "#6f655c");
    // perronkantens væg (betonen ned til sporet)
    polygon(ctx, [punkt(-8, 0), punkt(PER_B + 8, 0), ned(punkt(PER_B + 8, 0)), ned(punkt(-8, 0))], "#8b8178");
    // sveller
    for (let x = -8; x < PER_B + 8; x += 0.7) polygon(ctx, [ned(punkt(x, -3.2)), ned(punkt(x + 0.26, -3.2)), ned(punkt(x + 0.26, -0.9)), ned(punkt(x, -0.9))], "#4a3a2c");
    // skinner
    [SPOR_Y - 0.73, SPOR_Y + 0.73].forEach(function (y) {
      const a = ned(punkt(-8, y)), b = ned(punkt(PER_B + 8, y));
      ctx.strokeStyle = "#3a3634"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a.x, a.y - 2); ctx.lineTo(b.x, b.y - 2); ctx.stroke();
      ctx.strokeStyle = "#c8c4c0"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(a.x, a.y - 3.5); ctx.lineTo(b.x, b.y - 3.5); ctx.stroke();
    });
  }
  // toget set udefra: ankommer fra venstre, holder, kører videre mod højre
  function togForskydning(i) {
    const f = fase();
    if (f.type === "slukket") return i === 0 ? 0 : null;
    if (f.type === "holder") return f.st === i ? 0 : null;
    const varighed = (f.t1 - f.t0) / 1000;
    const s = (nu() - f.t0) / 1000;
    if (f.fra === i && s < 40) return 90 * Math.pow(s / 40, 2);                       // kører ud
    if (f.til % 5 === i && varighed - s < 40) { const r = (varighed - s) / 40; return -110 * r * r; }   // bremser ind
    return null;
  }
  function tegnTogUdefra(i, tid) {
    const dx = togForskydning(i);
    if (dx === null) return;
    const f = fase();
    const aaben = f.type === "holder" && f.st === i && f.doere;
    const ryst = f.type === "koerer" ? Math.sin(tid * 0.03) * 0.6 : 0;
    const biler = [];
    for (let v = 5; v >= 1; v--) biler.push({ navn: "tgk-" + VOGNE[v], x: BIL[v] + dx, vogn: v });
    biler.push({ navn: "tgk-lok", x: LOK_X + dx });
    biler.forEach(function (b) {
      const K = KULISSER[b.navn];
      const img = hentBillede(MAPPE + b.navn + ".png?r=1");
      if (!K || !billedeKlar(img)) return;
      const P = punkt(b.x, SPOR_Y);
      const k = 0.5 * S_T;
      const sx = P.x - K.origo[0][0] * k, sy = P.y - K.origo[0][1] * k + ryst;
      if (sx > BREDDE + 50 || sx + img.naturalWidth * k < -50) return;
      ctx.drawImage(img, sx, sy, img.naturalWidth * k, img.naturalHeight * k);
      // åbne døre: mørk åbning med varmt lys indefra
      if (b.vogn && K.maerker && K.maerker[0].doer) {
        const d = { x: sx + K.maerker[0].doer[0] * k, y: sy + K.maerker[0].doer[1] * k };
        const hb = { x: 27 * S_T, y: 13.5 * S_T }, H = (z(2.25) - 4) * S_T;
        if (aaben) {
          const gr = ctx.createLinearGradient(d.x, d.y - H, d.x, d.y);
          gr.addColorStop(0, "#2a1810"); gr.addColorStop(1, "#6a4024");
          polygon(ctx, [{ x: d.x - hb.x, y: d.y - hb.y - 2 }, { x: d.x + hb.x, y: d.y + hb.y - 2 }, { x: d.x + hb.x, y: d.y + hb.y - H }, { x: d.x - hb.x, y: d.y - hb.y - H }], gr);
          ctx.fillStyle = "rgba(255,210,140,0.35)";
          polygon(ctx, [{ x: d.x - hb.x * 0.6, y: d.y - hb.y * 0.6 - 4 }, { x: d.x + hb.x * 0.6, y: d.y + hb.y * 0.6 - 4 }, { x: d.x + hb.x * 0.6, y: d.y + hb.y * 0.6 - H * 0.8 }, { x: d.x - hb.x * 0.6, y: d.y - hb.y * 0.6 - H * 0.8 }], "rgba(255,210,140,0.22)");
        }
        // vognens nummer ved døren
        const nr = K.maerker[0].nr;
        if (nr) {
          const q = { x: sx + nr[0] * k, y: sy + nr[1] * k };
          ctx.fillStyle = "#c9a04a"; ctx.beginPath(); ctx.arc(q.x, q.y, 10, 0, 7); ctx.fill();
          ctx.fillStyle = "#5b1220"; ctx.beginPath(); ctx.arc(q.x, q.y, 8.5, 0, 7); ctx.fill();
          ctx.fillStyle = "#fbefd2"; ctx.font = "bold 11px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(b.vogn), q.x, q.y + 0.5); ctx.textAlign = "start";
        }
      }
    });
  }
  function tegnPerronGulv() {
    const i = perronNr(), tema = STATIONER[i].tema;
    const F = { hotel: ["#cbbfae", "#c4b7a5", "#b3a593"], vinter: ["#f3f6f9", "#eaf0f4", "#d5dee6"], island: ["#e8d8b4", "#e0cfa9", "#c9b48a"],
      mystik: ["#4a3d56", "#453951", "#33293f"], by: ["#aca59f", "#a49d97", "#8e8781"] }[tema];
    // forpladsen foran perronen (uden for rummet)
    polygon(ctx, [punkt(0, PER_D), punkt(PER_B, PER_D), punkt(PER_B, PER_D + 12), punkt(0, PER_D + 12)], F[2]);
    if (i > 0) {          // stien fra porten ind mod byen
      const S = BY_FARVER[tema].sti;
      for (let x = PER_UD_X; x < PER_UD_X + 4; x++) for (let y = PER_D - 1; y < PER_D + 12; y++)
        polygon(ctx, [punkt(x, y), punkt(x + 1, y), punkt(x + 1, y + 1), punkt(x, y + 1)], (x + y) % 3 ? S[0] : S[1], S[2]);
    }
    ctx.lineWidth = 0.5;
    for (let x = 0; x < PER_B; x++) for (let y = 0; y < PER_D; y++) {
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const h = ((x * 7 + y * 13 + a * 3 + b * 5) % 5);
        polygon(ctx, [punkt(x + a / 2, y + b / 2), punkt(x + a / 2 + 0.5, y + b / 2), punkt(x + a / 2 + 0.5, y + b / 2 + 0.5), punkt(x + a / 2, y + b / 2 + 0.5)], h < 2 ? F[0] : F[1], F[2]);
      }
    }
    // kantsten + gul sikkerhedslinje
    polygon(ctx, [punkt(0, 0), punkt(PER_B, 0), punkt(PER_B, 0.22), punkt(0, 0.22)], "#ece7df");
    polygon(ctx, [punkt(0, 0.42), punkt(PER_B, 0.42), punkt(PER_B, 0.52), punkt(0, 0.52)], "#f0c54a");
    for (let v = 1; v <= 5; v++) {
      const x = doerX(v);
      polygon(ctx, [punkt(x + 0.1, 0.6), punkt(x + 0.9, 0.6), punkt(x + 0.9, 0.95), punkt(x + 0.1, 0.95)], "rgba(201,160,74,0.55)");
      const q = punkt(x + 0.5, 0.78);
      ctx.fillStyle = "#5b1220"; ctx.font = "bold 10px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("VOGN " + v, q.x, q.y); ctx.textAlign = "start";
    }
  }
  // WC-rummet
  function tegnWcVaegge() {
    const vh = 230, B = RUM.bredde, D = RUM.dybde;
    ctx.save(); vægTransform(0, false);
    ctx.fillStyle = "#f4efe6"; ctx.fillRect(0, -vh, B * 48, vh);
    ctx.strokeStyle = "rgba(160,140,120,0.35)"; ctx.lineWidth = 0.8;
    for (let v = -vh; v < 0; v += 16) { ctx.beginPath(); ctx.moveTo(0, v); ctx.lineTo(B * 48, v); ctx.stroke(); }
    for (let u = 0; u < B * 48; u += 16) { ctx.beginPath(); ctx.moveTo(u, -vh); ctx.lineTo(u, 0); ctx.stroke(); }
    ctx.fillStyle = "#7b2433"; ctx.fillRect(0, -70, B * 48, 10);
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(0, -72, B * 48, 2); ctx.fillRect(0, -60, B * 48, 2);
    // lille mat rude
    ctx.save(); ctx.beginPath(); ctx.rect(60, -200, 60, 50); ctx.clip();
    tegnUdsigt(ctx, 60, -200, 120, -150, -170, udsigt(), performance.now());
    ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.fillRect(60, -200, 60, 50);
    ctx.restore();
    ctx.strokeStyle = "#c9a04a"; ctx.lineWidth = 3; ctx.strokeRect(60, -200, 60, 50);
    ctx.restore();
    ctx.save(); vægTransform(0, true);
    ctx.fillStyle = "#ebe4d8"; ctx.fillRect(0, -vh, D * 48, vh);
    ctx.strokeStyle = "rgba(160,140,120,0.35)"; ctx.lineWidth = 0.8;
    for (let v = -vh; v < 0; v += 16) { ctx.beginPath(); ctx.moveTo(0, v); ctx.lineTo(D * 48, v); ctx.stroke(); }
    ctx.fillStyle = "#7b2433"; ctx.fillRect(0, -70, D * 48, 10);
    // døren ud
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(D * 48 - 62, -196, 50, 196);
    ctx.fillStyle = "#6d2230"; ctx.fillRect(D * 48 - 58, -192, 42, 192);
    ctx.fillStyle = "#c9a04a"; ctx.beginPath(); ctx.arc(D * 48 - 52, -96, 3, 0, 7); ctx.fill();
    const nr = +rumId().slice(-1);
    ctx.fillStyle = wcMin(nr) || wcOptaget(nr) ? "#ff4d4d" : "#4dff88";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(D * 48 - 37, -170, 5, 0, 7); ctx.fill();
    ctx.restore();
  }
  function tegnWcGulv() {
    for (let x = 0; x < RUM.bredde; x++) for (let y = 0; y < RUM.dybde; y++) polygon(ctx, diamant(x, y), (x + y) % 2 ? "#e9e2d6" : "#3a3634");
  }

  // ---------------------------------------------------------------
  //  Ting på møblerne: afgangstavlen, uret, stationsskiltet, WC-lampen, pladsnumre
  // ---------------------------------------------------------------
  function maerkeSted(m, navn) {
    const t = MOEBEL_TYPER[m.type], M = TG_MAERKER[m.type];
    if (!t || !M) return null;
    const r = m.retning || 0, mm = M[r] && M[r][navn];
    if (!mm) return null;
    const sted = moebelSted(t, m.x, m.y, drejetTvaers(m));
    const a = (t.ankre && t.ankre[r]) || [126, 300];
    return { x: sted.x - a[0] * 0.5 + mm[0] * 0.5, y: sted.y + FLISE_H / 2 - a[1] * 0.5 + mm[1] * 0.5 };
  }
  function tavleRamme(m) {
    const tl = maerkeSted(m, "tl"), tr = maerkeSted(m, "tr"), bl = maerkeSted(m, "bl");
    if (!tl || !tr || !bl) return null;
    return { tl: tl, ux: { x: (tr.x - tl.x), y: (tr.y - tl.y) }, vy: { x: (bl.x - tl.x), y: (bl.y - tl.y) } };
  }
  function iTavle(R, W, H, tegn) {
    ctx.save();
    ctx.transform(R.ux.x / W, R.ux.y / W, R.vy.x / H, R.vy.y / H, R.tl.x, R.tl.y);
    tegn();
    ctx.restore();
  }
  function tegnAfgangstavle(m) {
    const R = tavleRamme(m);
    if (!R) return;
    const st = perronNr(), W = 200, H = 110;
    iTavle(R, W, H, function () {
      ctx.fillStyle = "#06080c"; ctx.fillRect(0, 0, W, H);
      ctx.font = "bold 10px 'Courier New', monospace"; ctx.textBaseline = "top";
      ctx.fillStyle = "#ffe08a"; ctx.fillText("Tid", 6, 5); ctx.fillText("Til", 46, 5); ctx.textAlign = "right"; ctx.fillText("Spor", W - 6, 5); ctx.textAlign = "start";
      ctx.fillStyle = "#3a3026"; ctx.fillRect(4, 18, W - 8, 1);
      const linjer = afgangsLinjer(st, 5);
      linjer.forEach(function (l, n) {
        const y = 23 + n * 15;
        ctx.fillStyle = n === 0 && l.snart ? "#ffd166" : "#ffb347";
        ctx.fillText(l.tid, 6, y); ctx.fillText(l.til.slice(0, 12), 46, y);
        ctx.textAlign = "right"; ctx.fillText("1", W - 10, y);
        if (l.note) { ctx.fillStyle = "#ff6b6b"; ctx.fillText(l.note, W - 26, y); }
        ctx.textAlign = "start";
      });
      ctx.fillStyle = "#3a3026"; ctx.fillRect(4, H - 18, W - 8, 1);
      ctx.fillStyle = "#ffe08a"; ctx.fillText(kl(nu(), true) + "  VERA EXPRESS", 6, H - 14);
    });
  }
  function afgangsLinjer(st, antal) {
    if (!cfg.aktiv) return [{ tid: "--.--", til: "Ingen afgange", note: "" }];
    const f = fase();
    return naesteAfgange(st, antal).map(function (a) {
      const fra = st, slut = fra === 0 ? 5 : 5;
      const s = fra === 0 ? "Rundtur" : "→ " + stNavn(fra + 1);
      let note = "";
      const fs = forsinkelseFoer(a.runde, st);
      if (f.type === "holder" && f.st === st && f.runde === a.runde) note = f.doere ? "STIG PÅ" : "LUKKER";
      else if (fs) note = "+" + (Math.round(fs / 30) / 2 + "").replace(/^0\.5$/, "½").replace(".5", "½") + " MIN";
      return { tid: kl(a.afgang - fs * 1000), forsinket: fs, til: fra === 0 ? "Vinterby" : stNavn(fra + 1), note: note, snart: !!note && !fs, s: s, slut: slut, runde: a.runde };
    });
  }
  function tegnSkilt(m) {
    const R = tavleRamme(m);
    if (!R) return;
    const navn = STATIONER[perronNr()] ? STATIONER[perronNr()].navn : "Vera Station";
    iTavle(R, 200, 40, function () {
      ctx.fillStyle = "#5b1220"; ctx.font = "bold 24px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(navn.toUpperCase(), 100, 21); ctx.textAlign = "start";
    });
  }
  function tegnUr(m) {
    const c = maerkeSted(m, "midt"), t = maerkeSted(m, "top"), h = maerkeSted(m, "hoejre");
    if (!c || !t || !h) return;
    const d = new Date(nu());
    const vis = function (vinkel, laengde, bred, farve) {
      // urskiven ses skråt: brug de to akser fra midten
      const ux = { x: (h.x - c.x), y: (h.y - c.y) }, uy = { x: (c.x - t.x), y: (c.y - t.y) };
      const sx = Math.sin(vinkel) * laengde, sy = -Math.cos(vinkel) * laengde;
      ctx.strokeStyle = farve; ctx.lineWidth = bred; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + ux.x * sx - uy.x * sy, c.y + ux.y * sx - uy.y * sy); ctx.stroke();
    };
    const tm = d.getHours() % 12 + d.getMinutes() / 60, mi = d.getMinutes() + d.getSeconds() / 60;
    vis(tm / 12 * Math.PI * 2, 0.55, 2.2, "#111");
    vis(mi / 60 * Math.PI * 2, 0.85, 1.6, "#111");
    vis(d.getSeconds() / 60 * Math.PI * 2, 0.9, 0.8, "#b0182a");
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(c.x, c.y, 1.6, 0, 7); ctx.fill();
  }
  function tegnWcLampe(m) {
    const p = maerkeSted(m, "lampe");
    if (!p) return;
    const opt = wcOptaget(m.tgWc);
    ctx.save();
    ctx.fillStyle = opt ? "#ff3b3b" : "#3bff7a"; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, 7); ctx.fill();
    ctx.restore();
    ctx.font = "bold 8px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillStyle = "#5b1220"; ctx.fillText(m.tgWc + "", p.x - 22, p.y + 3);
    ctx.textAlign = "start";
  }
  function tegnNummer(m) {
    const p = maerkeSted(m, "nummer");
    if (!p) return;
    const b = minBilletNu() || minNaesteBillet();
    const minPlads = b && b.vogn === m.tgVogn && b.plads === m.tgPlads;
    ctx.save();
    ctx.font = "bold 8px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const t = String(m.tgPlads) + (m.tgVindue ? "🪟" : "");
    const w = Math.max(14, ctx.measureText(t).width + 6);
    ctx.fillStyle = minPlads ? "#ffd65a" : "#c9a04a";
    ctx.fillRect(p.x - w / 2, p.y - 6, w, 12);
    ctx.fillStyle = minPlads ? "#5b1220" : "#3a1018";
    ctx.fillRect(p.x - w / 2 + 1, p.y - 5, w - 2, 10);
    ctx.fillStyle = minPlads ? "#ffe9a8" : "#f2d48a";
    ctx.fillText(t, p.x, p.y + 0.5);
    ctx.restore();
  }
  function minNaesteBillet() {
    const f = fase();
    return data.mine.find(function (b) { return b.runde === f.runde && f.type === "holder" && b.fra === f.st; }) || null;
  }
  // din plads lyser: gyldent skær på gulvet + pil ovenover
  function tegnMinPlads(m, foran) {
    const p = feltMidte(m.x, m.y);
    const t = performance.now() / 1000;
    if (!foran) {
      ctx.save();
      const a = 0.35 + Math.sin(t * 4) * 0.15;
      ctx.fillStyle = "rgba(255,210,90," + a + ")";
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 40, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    if (figur.sidde && figur.sidde.moebel === m) return;
    const y = p.y - 150 + Math.sin(t * 5) * 6;
    ctx.fillStyle = "#ffd65a"; ctx.strokeStyle = "#5b1220"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x, y + 22); ctx.lineTo(p.x - 12, y + 6); ctx.lineTo(p.x - 5, y + 6); ctx.lineTo(p.x - 5, y - 8); ctx.lineTo(p.x + 5, y - 8); ctx.lineTo(p.x + 5, y + 6); ctx.lineTo(p.x + 12, y + 6); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.font = "bold 11px Georgia, serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fff6d6"; ctx.strokeStyle = "#5b1220"; ctx.lineWidth = 3;
    ctx.strokeText("Din plads", p.x, y - 14); ctx.fillText("Din plads", p.x, y - 14); ctx.textAlign = "start";
  }

  // ---------------------------------------------------------------
  //  🎫 Kontrolløren: går gennem toget på hver strækning og tjekker billetter.
  //  Hvor hun er, regnes ud fra klokken, så alle ser hende samme sted.
  // ---------------------------------------------------------------
  const KONTROL = { navn: "🎫 Kontrollør", valg: null, x: 70, y: 2, retning: "op-venstre", rute: [], trin: 0, sidder: false };
  // uniform: vinrød trøje, mørke bukser (pigen og drengen skiftes til at have vagten)
  const KONTROL_VALG = [
    { type: "pige", farver: { pige: { skjorte: "#6a1222", underdel: "#241c24", sko: "#141012" } }, ting: { pige: {} } },
    { type: "dreng", farver: { dreng: { skjorte: "#6a1222", underdel: "#241c24", sko: "#141012" } }, ting: { dreng: {} } }
  ];
  KONTROL.valg = KONTROL_VALG[0];
  let kontrolTjek = "";
  function kontrolSted() {
    const f = fase();
    if (f.type !== "koerer" || !cfg.aktiv) return null;
    const lang = (f.t1 - f.t0) - (f.stop ? f.stop.sek * 1000 : 0);
    const start = f.t0 + Math.min(15000, lang * 0.1), slut = f.t1 - Math.min(30000, lang * 0.2);
    const frem = (f.runde * 5 + f.fra) % 2 === 0;          // skiftevis fra lokomotivet og fra bagenden
    const a = Math.max(0, Math.min(1, (nu() - start) / (slut - start)));
    return { x: frem ? 70.5 - a * 70 : 0.5 + a * 70, frem: frem, gaar: a > 0 && a < 1, f: f };
  }
  function opdaterKontrol() {
    const k = kontrolSted();
    if (!k) return null;
    KONTROL.x = k.x - 0.5; KONTROL.y = 2;
    KONTROL.valg = KONTROL_VALG[(k.f.runde + k.f.fra) % 2];
    KONTROL.retning = k.gaar ? (k.frem ? "op-venstre" : "ned-hoejre") : "ned";
    KONTROL.rute = k.gaar ? [{ x: KONTROL.x, y: 2 }] : [];
    KONTROL.trin = k.x * 2.2;
    // kommer hun forbi mig?
    if (k.gaar && iRum(TOG_ID)) {
      const fe = figurFelt(), noegle = k.f.runde + ":" + k.f.fra;
      if (kontrolTjek !== noegle && Math.abs(fe.x + 0.5 - k.x) < 1.3) { kontrolTjek = noegle; billetKontrol(k.f); }
    }
    return k;
  }
  function kontrolSiger(t) { try { window.sig(KONTROL, KONTROL.navn, t); } catch (e) {} }
  function billetKontrol(f) {
    kontrolSiger("Billetkontrol 🎫 Må jeg se din billet?");
    setTimeout(function () {
      const b = minBilletNu();
      if (erEjer()) { kontrolSiger("God tur, direktør 👑"); piip(true); return; }
      if (erPersonale()) { kontrolSiger("Hej kollega! God vagt 🛡"); piip(true); return; }
      if (b) {
        piip(true);
        kontrolSiger("Tak! Vogn " + b.vogn + ", plads " + b.plads + ". God rejse 😊");
        visScan(true, "Vogn " + b.vogn + " · Plads " + b.plads + " – god rejse!", "Billetkontrol OK");
        return;
      }
      piip(false);
      snydTil = { runde: f.runde, st: f.til };
      kontrolSiger("Du har ingen gyldig billet til denne strækning. Du bliver sat af i " + stNavn(f.til % 5) + ".");
      visScan(false, "Du har ingen gyldig billet. Du bliver sat af på næste station: " + stNavn(f.til % 5) + ".", "Billetkontrol");
    }, 1400);
  }
  function kontrolTing(ting) {
    if (!iRum(TOG_ID)) return;
    const k = opdaterKontrol();
    if (!k) return;
    ting.push({ dybde: KONTROL.x + KONTROL.y + 0.1, tegn: function () { try { tegnHalGaest(KONTROL); tegnKasket(KONTROL); } catch (e) {} } });
  }
  // en lille togkasket (3D-renderet) oven på hovedet
  function tegnKasket(g) {
    const r = { "ned": 0, "ned-venstre": 0, "venstre": 3, "ned-hoejre": 1, "hoejre": 1, "op-hoejre": 2, "op": 2, "op-venstre": 3 }[g.retning] || 0;
    const im = hentBillede("billeder/tog/kasket-" + r + ".png?r=1");
    if (!billedeKlar(im)) return;
    const h = hovedPaa(g), s = 0.5 * KASKET_S;
    ctx.drawImage(im, Math.round(h.x + KASKET_DX - im.naturalWidth * s / 2), Math.round(h.y + KASKET_DY - im.naturalHeight * s), im.naturalWidth * s, im.naturalHeight * s);
  }
  let KASKET_DX = 0, KASKET_DY = 68, KASKET_S = 1.15;
  function ekstraTing(ting) {
    byTing(ting);
    if (!iTogVerden()) return;
    if (iRum(TOG_ID)) { tvaervaegTing(ting); kontrolTing(ting); }
    const b = iRum(TOG_ID) ? (minBilletNu() || minNaesteBillet()) : null;
    moeblerIRummet.forEach(function (m) {
      if (!TG_ID[m.type] && !m.tgPlads) return;
      const d = moebelDybde(m);
      if (m.type === "tg-afgangstavle") ting.push({ dybde: d + 0.02, tegn: function () { tegnAfgangstavle(m); } });
      else if (m.type === "tg-skilt") ting.push({ dybde: d + 0.02, tegn: function () { tegnSkilt(m); } });
      else if (m.type === "tg-ur") ting.push({ dybde: d + 0.02, tegn: function () { tegnUr(m); } });
      else if (m.type === "tg-wc") ting.push({ dybde: d + 0.02, tegn: function () { tegnWcLampe(m); } });
      if (m.tgPlads) {
        ting.push({ dybde: d + 0.05, tegn: function () { tegnNummer(m); } });
        if (b && b.vogn === m.tgVogn && b.plads === m.tgPlads) {
          ting.push({ dybde: d - 0.3, tegn: function () { tegnMinPlads(m, false); } });
          ting.push({ dybde: 999, tegn: function () { tegnMinPlads(m, true); } });
        }
      }
    });
  }

  // ---------------------------------------------------------------
  //  🔊 Lyd: tog-dunk og "ding-dong" + højttalerstemmen
  // ---------------------------------------------------------------
  let lyd = localStorage.getItem(LOKAL + "lyd") !== "fra";
  let ac = null, stoej = null;
  function lydKlar() {
    if (ac) return true;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const n = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate), d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      stoej = n;
      return true;
    } catch (e) { return false; }
  }
  document.addEventListener("pointerdown", function () { if (iTogVerden() && lyd) lydKlar(); if (ac && ac.state === "suspended") ac.resume(); }, true);
  function dunk(styrke) {
    if (!lyd || !ac || !stoej || ac.state !== "running") return;
    const s = ac.createBufferSource(); s.buffer = stoej;
    const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 260;
    const g = ac.createGain(); g.gain.value = 0.16 * styrke;
    s.connect(f); f.connect(g); g.connect(ac.destination); s.start();
  }
  function dingDong() {
    if (!lyd || !lydKlar() || ac.state !== "running") return;
    [[659, 0], [523, 0.45]].forEach(function (t) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.value = t[0];
      g.gain.setValueAtTime(0, ac.currentTime + t[1]); g.gain.linearRampToValueAtTime(0.16, ac.currentTime + t[1] + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t[1] + 1.4);
      o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + t[1]); o.stop(ac.currentTime + t[1] + 1.5);
    });
  }
  // 🗣 Højttaleren: vælg den bedste danske stemme, browseren har
  function stemmePoint(v) {
    const n = v.name || "";
    return (/natural|neural|online/i.test(n) ? 40 : 0) + (/google/i.test(n) ? 25 : 0) + (/christel|jeppe|helle|sofie|mads|naja/i.test(n) ? 10 : 0) + (v.localService ? 0 : 3);
  }
  function danskeStemmer() {
    try { return speechSynthesis.getVoices().filter(function (v) { return /^da/i.test(v.lang) || /dansk|danish/i.test(v.name); }).sort(function (a, b) { return stemmePoint(b) - stemmePoint(a); }); } catch (e) { return []; }
  }
  function valgtStemme() {
    const l = danskeStemmer(), gemt = localStorage.getItem(LOKAL + "stemme");
    if (gemt === "ingen") return null;
    return l.find(function (v) { return v.name === gemt; }) || l[0] || null;
  }
  try { speechSynthesis.onvoiceschanged = function () { try { opdaterSkaerm(); } catch (e) {} }; speechSynthesis.getVoices(); } catch (e) {}
  let stemmeTip = false;
  function siger(tekst) {
    if (!lyd || !("speechSynthesis" in window)) return;
    try {
      const st = valgtStemme();
      if (!st) {
        // ingen dansk stemme: hellere ding-dong og tekst end en engelsk stemme, der læser dansk
        if (!stemmeTip && !localStorage.getItem(LOKAL + "stemme")) { stemmeTip = true; visToast("🗣 Din browser har ingen dansk stemme. Prøv Edge eller Chrome – eller vælg stemme under 🔊."); }
        return;
      }
      speechSynthesis.cancel();
      // to korte bidder med en lille pause lyder mere som en rigtig togfører
      tekst.split(/(?<=[.!?])\s+/).forEach(function (bid, i) {
        const u = new SpeechSynthesisUtterance(bid);
        u.voice = st; u.lang = st.lang || "da-DK";
        u.rate = /natural|neural|online/i.test(st.name) ? 0.96 : 0.9;
        u.pitch = 1; u.volume = 0.85;
        setTimeout(function () { speechSynthesis.speak(u); }, 1500 + i * 150);
      });
    } catch (e) {}
  }
  function forsinkTekst(sek) { const m = Math.max(0.5, Math.round(sek / 30) / 2); return m === 0.5 ? "et halvt minut" : m === 1 ? "1 minut" : (String(m).replace(".5", "½") + " minutter"); }
  function meddel(tekst, tale) { dingDong(); siger(tale || tekst); sig("🔔 " + tekst); }

  // ---------------------------------------------------------------
  //  🚆 Rejsen: gyngen, dunkene, højttaleren og konduktøren
  // ---------------------------------------------------------------
  let sidstDunk = 0, sidstFase = "", sidstSti = 0;
  function gyng() {
    const f = fase();
    if (!iToget() || f.type !== "koerer") return 0;
    const s = straekning(f).fart, t = performance.now() / 1000;
    return (Math.sin(t * 7.3) * 0.5 + Math.sin(t * 2.1) * 0.7) * s + (performance.now() - sidstDunk < 120 ? 1.3 * s : 0);
  }
  setInterval(function () {
    const f = fase();
    // dunk-dunk ved skinnesamlingerne
    if (iToget() && f.type === "koerer") {
      const s = straekning(f);
      const sti = s.x * 600;
      if (Math.floor(sti) !== Math.floor(sidstSti) && s.fart > 0.15) {
        sidstDunk = performance.now(); dunk(s.fart);
        setTimeout(function () { dunk(s.fart * 0.8); }, 110);
      }
      sidstSti = sti;
    }
    const noegle = f.type + "|" + (f.st != null ? f.st : f.til) + "|" + f.runde;
    if (noegle !== sidstFase) {
      const foer = sidstFase;
      sidstFase = noegle;
      if (foer) faseSkift(f);
    }
    // 🚧 sporarbejde: toget holder ude på strækningen
    if (iToget() && f.type === "koerer" && f.stop) {
      const ind = nu() - f.stop.t, tilbage = f.stop.slut - nu(), min = forsinkTekst(f.stop.sek);
      if (ind > 2500 && ind < 4000) meddel("🚧 Vi holder kort på grund af sporarbejde. Forventet forsinkelse: ca. " + min + ".",
        "Kære passagerer. Vi holder kort her på grund af sporarbejde. Vi forventer at være cirka " + min + " forsinket. Vi beklager.");
      if (tilbage < 7000 && tilbage > 5500) meddel("🚂 Sporet er frit igen. Vi kører videre mod " + stNavn(f.til) + ".",
        "Sporet er frit igen, og vi kører videre mod " + stNavn(f.til) + ". Tak for tålmodigheden.");
    }
    // perronen: forsinket tog på vej hertil
    if (perronNr() >= 0 && f.type === "koerer" && f.stop && (f.til % 5) === perronNr()) {
      const ind = nu() - f.stop.t;
      if (ind > 2500 && ind < 4000) meddel("🚧 Vera Express mod " + stNavn(f.til) + " er ca. " + forsinkTekst(f.stop.sek) + " forsinket på grund af sporarbejde.",
        "Vera Express til " + stNavn(f.til) + " er cirka " + forsinkTekst(f.stop.sek) + " forsinket på grund af sporarbejde. Vi beklager.");
    }
    // 30 sek før ankomst: "Næste station"
    if (iToget() && f.type === "koerer" && f.t1 - nu() < 30000 && f.t1 - nu() > 28500) {
      meddel("Næste station: " + stNavn(f.til) + ". Husk dine ting, når du stiger af.", "Næste station: " + stNavn(f.til) + ". Husk at tage dine ting med, når du stiger af.");
    }
    if (f.type === "holder" && f.til - nu() < 25000 && f.til - nu() > 23500 && (iToget() || perronNr() === f.st)) {
      meddel("Toget kører om lidt. Dørene lukker!", "Pas på. Dørene lukker. Toget kører om lidt.");
    }
    opdaterSkaerm();
  }, 500);
  function faseSkift(f) {
    if (f.type === "koerer" && (iToget() || perronNr() === f.fra)) {
      if (iToget()) {
        // konduktøren: står man i toget efter sin station, hjælpes man af der
        const b = minBilletNu();
        const brugt = data.mine.find(function (x) { return x.runde === f.runde && x.til === f.fra; }) ||
          data.mine.find(function (x) { return x.runde === f.runde - 1 && x.til === 5 && f.fra === 0; });
        if (!b && !erPersonale() && brugt) {
          // man blev siddende efter sin station: hjælpes af med det samme
          const st = brugt.til % 5;
          gaaUdPaaPerron(st, null, "🎫 Kontrolløren: Du skulle af her på " + stNavn(st) + ". Velkommen!");
          return;
        }
        meddel("Velkommen om bord på Vera Express mod " + stNavn(f.til) + ". God tur!", "Velkommen om bord på Vera Express. Næste station er " + stNavn(f.til) + ". Vi ønsker dig en god rejse.");
      }
    }
    if (f.type === "holder" && iToget() && snydTil && snydTil.st % 5 === f.st && (f.runde === snydTil.runde || (snydTil.st === 5 && f.runde === snydTil.runde + 1)) && !erPersonale() && (!minBilletNu() || snydTil.af)) {
      snydTil = null;
      setTimeout(function () { gaaUdPaaPerron(f.st, null, "🎫 Du er sat af på " + stNavn(f.st) + ", fordi du ikke havde en gyldig billet."); }, 2500);
    }
    if (f.type === "holder" && iToget()) {
      meddel(stNavn(f.st) + ". Dørene åbnes i højre side.", "Vi ankommer nu til " + stNavn(f.st) + ". " + stNavn(f.st) + ". Tak fordi du rejste med Vera Express.");
      const b = data.mine.find(function (x) { return x.runde === f.runde && x.til === f.st; }) ||
        (f.st === 0 ? data.mine.find(function (x) { return x.runde === f.runde - 1 && x.til === 5; }) : null);
      if (b) setTimeout(function () { visToast("🚉 Du er fremme i " + stNavn(f.st) + "! Gå ud ad døren i mellemgangen (UDGANG)."); }, 4000);
    }
  }

  // ---------------------------------------------------------------
  //  🚪 Ind og ud af toget
  // ---------------------------------------------------------------
  function gaaIndITog(st, b, vogn) {
    const k = segFor(vogn || (b ? b.vogn : 3));
    const x = k < 4 ? udgangX(k) : udgangX(3);
    try { gaaTilVaerelse(TOG_ID); } catch (e) { console.warn(e); }
    try { figur.x = x; figur.y = 1; figur.rute = []; figur.retning = "ned-venstre"; } catch (e) {}
    centrerPaaFigur(true);
    if (b && online()) kald("hv_tog_scan", { p_id: b.id }).catch(function () {});
  }
  function gaaUdPaaPerron(st, k, tekst) {
    const i = st % 5;
    let vogn = 3;
    if (k != null) vogn = 5 - k;
    try { gaaTilVaerelse(STATIONER[i].rum); } catch (e) { console.warn(e); }
    try { figur.x = doerX(vogn); figur.y = 1; figur.rute = []; figur.retning = "ned-venstre"; } catch (e) {}
    centrerPaaFigur(true);
    if (tekst) setTimeout(function () { sig(tekst); visToast(tekst); }, 60);
  }
  // perronen: står man i en dør, scannes billetten automatisk
  let sidstFelt = "", scanBesked = 0;
  setInterval(function () {
    try {
      const st = perronNr();
      if (st >= 0) {
        if (figur.rute && figur.rute.length) return;          // man stiger kun på, når man er gået hen til døren (ikke når man går forbi)
        const fe = figurFelt(), noegle = st + ":" + fe.x + "," + fe.y;
        if (noegle === sidstFelt) return;
        sidstFelt = noegle;
        if (fe.y !== 0) return;
        let vogn = 0;
        for (let v = 1; v <= 5; v++) if (doerX(v) === fe.x) vogn = v;
        if (!vogn) return;
        const f = fase();
        if (togForskydning(st) !== 0 || f.type !== "holder" || f.st !== st) { visToast("🚆 Toget er her ikke lige nu. Se afgangstavlen."); return; }
        if (!f.doere) { visToast("🚪 Dørene er lukket – toget kører nu."); return; }
        const b = billetTilDoeren(st);
        if (b || erPersonale()) {
          piip(true);
          visScan(true, b ? "Billet OK · Vogn " + b.vogn + " · Plads " + b.plads + (b.vogn !== vogn ? " (find vogn " + b.vogn + " inde i toget)" : "") : erEjer() ? "👑 Ejer – velkommen om bord" : "🛡 Personale – god vagt!");
          setTimeout(function () { gaaIndITog(st, b, vogn); }, 650);
        } else {
          piip(false);
          visScan(false, "Ingen gyldig billet til denne afgang. Køb en i appen Transport eller i billetautomaten.");
          try { figur.rute = []; figur.y = 1; } catch (e) {}
        }
        return;
      }
      if (iRum(TOG_ID)) {
        const fe = figurFelt(), noegle = "t:" + fe.x + "," + fe.y;
        if (noegle === sidstFelt) return;
        sidstFelt = noegle;
        if (fe.y !== 0) return;
        for (let k = 0; k < 4; k++) {
          if (fe.x !== udgangX(k)) continue;
          const f = fase();
          if (f.type !== "holder" || !f.doere) { visToast(f.type === "koerer" ? "🚪 Dørene er låst, mens toget kører." : "🚪 Dørene er lukket."); try { figur.y = 1; } catch (e) {} return; }
          gaaUdPaaPerron(f.st, k, "🚉 Velkommen til " + stNavn(f.st) + "!");
        }
      }
    } catch (e) {}
  }, 150);
  function piip(ok) {
    if (!lydKlar() || !lyd || ac.state !== "running") return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "square"; o.frequency.value = ok ? 1480 : 220;
    g.gain.value = 0.05; o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + (ok ? 0.12 : 0.4));
    if (ok) { const o2 = ac.createOscillator(); o2.type = "square"; o2.frequency.value = 1980; o2.connect(g); o2.start(ac.currentTime + 0.14); o2.stop(ac.currentTime + 0.24); }
  }

  // man må kun sidde på sin egen plads
  function pakSaetDig() {
    if (typeof saetDig !== "function" || saetDig.tg) return;
    const foer = saetDig;
    saetDig = function (m) {
      if (m && m.tgPlads && iRum(TOG_ID) && !erPersonale()) {
        const b = minBilletNu() || minNaesteBillet();
        if (!b || b.vogn !== m.tgVogn || b.plads !== m.tgPlads) {
          const t = b ? "💺 Det er ikke din plads. Din plads er vogn " + b.vogn + ", plads " + b.plads + " (den lyser guld)." : "💺 Du kan kun sidde på den plads, du har købt billet til.";
          sig(t);
          try { traedAfMoeblet(m); } catch (e) {}
          figur.skalSidde = null;
          return;
        }
      }
      return foer.apply(this, arguments);
    };
    saetDig.tg = true;
  }

  // ---------------------------------------------------------------
  //  🚻 WC
  // ---------------------------------------------------------------
  function wcLaas(nr, laas) {
    if (!online()) {
      const w = {}; try { Object.assign(w, JSON.parse(localStorage.getItem(LOKAL + "wc") || "{}")); } catch (e) {}
      w[nr] = laas ? { nr: nr, optaget: true, af: mig(), tid: nu() } : { nr: nr, optaget: false };
      localStorage.setItem(LOKAL + "wc", JSON.stringify(w)); data.wc = w;
      tegnWcPanel(); return Promise.resolve();
    }
    return kald("hv_tog_wc", { p_nr: nr, p_laas: laas }).then(function () { return hent(true); }).then(tegnWcPanel)
      .catch(function (e) { visToast("🚻 " + (manglerDb(e) ? DB_FEJL : e.message)); });
  }
  function gaaIndPaaWc(nr) {
    if (wcOptaget(nr) && !wcMin(nr) && !erEjer()) { piip(false); visToast("🔴 WC " + nr + " er optaget. Vent lidt – lampen bliver grøn, når den er ledig."); return; }
    try { gaaTilVaerelse(WC_RUM(nr)); figur.x = 1; figur.y = 2; figur.rute = []; } catch (e) {}
    setTimeout(function () { visToast("🚻 WC " + nr + ". Tryk 🔒 Lås døren, så skærmene viser OPTAGET."); }, 80);
  }
  function gaaUdAfWc() {
    const nr = +rumId().slice(-1);
    const laast = wcMin(nr);
    const k = wcSeg(nr);
    try { gaaTilVaerelse(TOG_ID); figur.x = k * SEG + 13; figur.y = 2; figur.rute = []; } catch (e) {}
    centrerPaaFigur(true);
    if (laast) wcLaas(nr, false);
  }
  let wcPanel = null;
  function tegnWcPanel() {
    const nr = /^tg-wc-\d$/.test(rumId()) ? +rumId().slice(-1) : 0;
    if (!nr) { if (wcPanel) { wcPanel.remove(); wcPanel = null; } return; }
    if (!wcPanel) { wcPanel = document.createElement("div"); wcPanel.id = "tg-wc-panel"; document.body.appendChild(wcPanel); }
    const min = wcMin(nr), opt = wcOptaget(nr);
    wcPanel.innerHTML = "<b>🚻 WC " + nr + "</b><span class='" + (opt ? "rod" : "gron") + "'>" + (opt ? (min ? "OPTAGET (låst af dig)" : "OPTAGET") : "LEDIG") + "</span>" +
      "<button data-tgwc='laas'>" + (min ? "🔓 Lås op" : "🔒 Lås døren") + "</button><button data-tgwc='ud'>🚪 Gå ud</button>";
  }
  document.addEventListener("click", function (e) {
    const k = e.target.closest && e.target.closest("[data-tgwc]");
    if (!k) return;
    const nr = +rumId().slice(-1);
    if (k.dataset.tgwc === "laas") wcLaas(nr, !wcMin(nr));
    else gaaUdAfWc();
  });

  // ---------------------------------------------------------------
  //  🖱 Klik på togets møbler og dørene
  // ---------------------------------------------------------------
  function underMus(e, filter) {
    const r = laerred.getBoundingClientRect();
    const sx = (e.clientX - r.left) * (BREDDE / r.width), sy = (e.clientY - r.top) * (HOEJDE / r.height);
    let fundet = null;
    moeblerIRummet.forEach(function (m) {
      if (!filter(m)) return;
      const t = MOEBEL_TYPER[m.type];
      const b = hentBillede(t.retninger[m.retning || 0]);
      if (!billedeKlar(b)) return;
      const s = t.skala || 1;
      const sted = moebelSted(t, m.x, m.y, drejetTvaers(m));
      const a = (t.ankre && t.ankre[m.retning || 0]) || [b.naturalWidth / 2, b.naturalHeight];
      const venstre = sted.x - a[0] * s, top = sted.y + FLISE_H / 2 - a[1] * s;
      const w = b.naturalWidth * s, h = b.naturalHeight * s;
      const inde = sx >= venstre + w * 0.2 && sx <= venstre + w * 0.8 && sy >= top + h * 0.1 && sy <= top + h * 0.85;
      if (inde && (!fundet || moebelDybde(m) > moebelDybde(fundet))) fundet = m;
    });
    return { m: fundet, sx: sx, sy: sy };
  }
  let gaarTil = null;
  function gaaHenTil(m, x, y, gør) {
    if (figur.sidde) { figur.sidde = null; figur.skalSidde = null; }
    const fe = figurFelt();
    if (fe.x === x && fe.y === y) { gør(); return; }
    gaaTil(x, y);
    if (figur.rute.length > 0) gaarTil = { x: x, y: y, gør: gør };
    else gør();
  }
  setInterval(function () {
    const g = gaarTil;
    if (!g || figur.rute.length > 0) return;
    gaarTil = null;
    const fe = figurFelt();
    if (Math.abs(fe.x - g.x) + Math.abs(fe.y - g.y) <= 1) g.gør();
  }, 100);
  function klikPaaTogDoer(sx, sy) {
    const st = perronNr();
    if (st < 0 || togForskydning(st) !== 0) return 0;
    for (let v = 1; v <= 5; v++) {
      const x = doerX(v);
      const p = punkt(x + 0.5, -0.9);
      if (Math.abs(sx - p.x) < 28 && sy < p.y + 10 && sy > p.y - 150) return v;
    }
    return 0;
  }
  vent(function () { return typeof laerred !== "undefined" && typeof moebelSted === "function" && typeof gaaTil === "function"; }, function () {
    laerred.addEventListener("click", function (e) {
      if (!iTogVerden() || valgtType || e.ctrlKey || e.metaKey) return;
      if (typeof byggerNu !== "undefined" && byggerNu) return;
      const u = underMus(e, function (m) { return m.type === "tg-billetautomat" || m.type === "tg-afgangstavle" || m.type === "tg-wc"; });
      if (u.m) {
        e.stopImmediatePropagation();
        const m = u.m;
        if (m.type === "tg-wc") { gaaHenTil(m, m.x + (m.tgWc ? 1 : 0), 2, function () { gaaIndPaaWc(m.tgWc); }); return; }
        const foran = { x: m.x, y: m.y + 1 };
        gaaHenTil(m, foran.x, foran.y, function () {
          if (m.type === "tg-billetautomat") aabnVindue("koeb");
          else aabnVindue("afgange");
        });
        return;
      }
      const v = klikPaaTogDoer(u.sx, u.sy);
      if (v) { e.stopImmediatePropagation(); gaaTil(doerX(v), 0); }
    }, true);
  });

  // ---------------------------------------------------------------
  //  Rummene ind i hotellet
  // ---------------------------------------------------------------
  let zoomFoer = null, sidstPos = null, gaarTid = 0;
  function centrerPaaFigur(straks) {
    if (typeof figur === "undefined" || typeof KAMERA === "undefined") return;
    if (straks === true) {
      // START regnes først ud ved næste tegning, så vent to billeder
      requestAnimationFrame(function () { requestAnimationFrame(function () { centrerPaaFigur("nu"); }); });
      return;
    }
    straks = straks === "nu";
    const p = punkt(figur.x + 0.5, figur.y + 0.5);
    const dx = BREDDE / 2 - p.x, dy = HOEJDE * 0.6 - p.y;
    if (straks) { KAMERA.x += dx * ZOOM; KAMERA.y += dy * ZOOM; return; }
    const kx = Math.abs(dx) > BREDDE * 0.22 ? dx - Math.sign(dx) * BREDDE * 0.22 : 0;
    const ky = Math.abs(dy) > HOEJDE * 0.22 ? dy - Math.sign(dy) * HOEJDE * 0.22 : 0;
    KAMERA.x += kx * ZOOM * 0.1; KAMERA.y += ky * ZOOM * 0.1;
  }
  (function foelg() {
    try {
      if ((iTogVerden() || iBy()) && typeof figur !== "undefined") {
        const pos = figur.x + "," + figur.y;
        if (sidstPos !== pos) { sidstPos = pos; gaarTid = performance.now(); }
        const traekker = typeof traek !== "undefined" && traek.nede;
        if (!traekker && performance.now() - gaarTid < 400) centrerPaaFigur(false);
      }
    } catch (e) {}
    requestAnimationFrame(foelg);
  })();
  // zoom, så figurerne har normal størrelse, selvom rummene er meget lange
  function passer(b, d, vh) {
    const r = laerred.getBoundingClientRect();
    const pB = (b + d) * 64 / 2 + 60, pH = (b + d) * 32 / 2 + vh + 110;
    return Math.min(r.width / pB, (r.height - 20) / pH);
  }
  function saetZoom() {
    if (typeof brugerZoom === "undefined") return;
    if (zoomFoer === null) zoomFoer = brugerZoom;
    const r = laerred.getBoundingClientRect();
    const her = passer(RUM.bredde, RUM.dybde, RUM.vaegHoejde || 230);
    const maal = Math.max(0.9, Math.min(2.2, r.height / (iToget() ? 640 : 600)));      // samme størrelse figurer som i et almindeligt rum
    brugerZoom = Math.min(MAKS_ZOOM, maal) / (her * RUM_ZOOM);
  }

  function lavRummene() {
    // møblerne
    TG_TYPER.forEach(function (t) {
      if (MOEBEL_TYPER[t.id]) return;
      MOEBLER.push(t); MOEBEL_TYPER[t.id] = t; forberedRetninger(t);
    });
    const rum = function (id, navn, b, d, vh, farver) {
      INDBYGGEDE_RUM[id] = { id: id, navn: navn, ejer: EJER_NAVNE[0], bredde: b, dybde: d, vaeg: farver[0], gulv1: farver[1], gulv2: farver[2], vaegHoejde: vh, doer: null };
      if (typeof RF_STANDARD !== "undefined") RF_STANDARD[id] = { vaeg: farver[0], gulv1: farver[1], gulv2: farver[2] };
    };
    STATIONER.forEach(function (s) { rum(s.rum, "🚉 " + s.navn, PER_B, PER_D, 230, ["#7b5a44", "#c9bba8", "#bfb19d"]); });
    rum(TOG_ID, "🚂 Vera Express", TOG_B, TOG_D, VH_TOG, ["#7b2433", "#6e1c2a", "#5e1724"]);
    [1, 2, 3, 4].forEach(function (n) { rum(WC_RUM(n), "🚻 Togets WC " + n, 3, 3, 230, ["#f4efe6", "#e9e2d6", "#3a3634"]); });
    if (!NAV_RUM.some(function (r) { return r.id === STATIONER[0].rum; })) {
      NAV_RUM.push({ id: STATIONER[0].rum, etage: "stue", navn: "🚂 Vera Station", om: "Tag Vera Express til Vinterby, Vera Island, Mystik By og Vera By. Billetter i appen Transport.",
        billede: "billeder/rum/vera-station.png", maks: 120, rum: "vaerelse", vaerelse: STATIONER[0].rum });
    }
    // faste møbler (de kan ikke flyttes, så pladsnumrene altid passer)
    const vmFoer = vaerelseMoebler;
    vaerelseMoebler = function (id) {
      if (erMitRum(id) && typeof andreVaerelser !== "undefined" && !(andreVaerelser[id] && andreVaerelser[id].tgFast)) {
        const l = (fast(id) || []).filter(function (m) { return MOEBEL_TYPER[m.type]; }).map(function (m) { return Object.assign({ spejlet: false }, m); });
        l.tgFast = true;
        andreVaerelser[id] = l;
      }
      return vmFoer.apply(this, arguments);
    };
    // fællesrummenes møbler fra serveren (bygmester.js) må ikke overskrive togets, perronernes og byernes faste møbler
    if (typeof brugMoebler === "function") {
      const bmFoer = brugMoebler;
      brugMoebler = function (id) { if (erMitRum(id)) return; return bmFoer.apply(this, arguments); };
    }
    if (typeof sendRum === "function") {
      const srFoer = sendRum;
      sendRum = function (id) { if (erMitRum(id)) return; return srFoer.apply(this, arguments); };
    }
    if (typeof serverKald === "function") {
      const skFoer = serverKald;
      serverKald = async function (funktion) {
        const svar = await skFoer.apply(this, arguments);
        if (funktion === "hv_rum_moebler_hent" && svar && typeof svar === "object") Object.keys(svar).forEach(function (k) { if (erMitRum(k)) delete svar[k]; });
        return svar;
      };
    }
    // ingen elevator inde i toget og på toilettet
    if (typeof elevatorRum === "function") {
      const erFoer = elevatorRum;
      elevatorRum = function () { if (iToget()) return false; return erFoer.apply(this, arguments); };
    }
    // rum-skift
    const skFoer2 = skiftRum;
    skiftRum = function () {
      const var_ = iTogVerden();
      skFoer2.apply(this, arguments);
      const er = iTogVerden();
      if (er) {
        saetZoom();
        if (perronNr() >= 0) {
          try { figur.x = 2; figur.y = 4; figur.retning = "ned-hoejre"; } catch (e) {}
          const st = STATIONER[perronNr()];
          // 👑 ejeren skal aldrig vente: toget kommer med det samme (kun for hende)
          if (erEjer()) { const pn = perronNr(); setTimeout(function () { const f = fase(); if (perronNr() === pn && !(f.type === "holder" && f.st === pn && f.doere && f.til - nu() > 8000)) ejerKoerNu(pn); }, 300); }
          setTimeout(function () {
            sig(perronNr() === 0 ? "🚂 Velkommen til Vera Station! Køb billet i billetautomaten eller i appen Transport. Gå hen til en åben togdør, så scannes billetten automatisk."
              : "🚉 Velkommen til " + st.navn + "! " + st.om + " Gå gennem porten forrest på perronen for at komme ind i byen. Toget videre kører fra denne perron.");
          }, 50);
        }
        if (iRum(TOG_ID)) setTimeout(function () {
          const b = minBilletNu() || minNaesteBillet();
          sig(b ? "🚂 Velkommen om bord! Din plads er vogn " + b.vogn + ", plads " + b.plads + " – den lyser guld." : "🚂 Velkommen om bord på Vera Express!");
        }, 60);
        centrerPaaFigur(true);
        hent(true);
      } else if (var_) {
        if (zoomFoer !== null && typeof brugerZoom !== "undefined") { brugerZoom = zoomFoer; KAMERA.x = 0; KAMERA.y = 0; }
        zoomFoer = null;
      }
      // forlader man toilettet, mens døren er låst, låses den op
      if (!/^tg-wc-\d$/.test(rumId())) {
        [1, 2, 3, 4].forEach(function (n) { if (wcMin(n)) wcLaas(n, false); });
      }
      tegnWcPanel();
      opdaterSkaerm();
    };
    // væggene og gulvet
    const tvFoer = tegnVaegge;
    tegnVaegge = function () {
      try {
        if (iRum(TOG_ID)) { tegnTogVaegge(); return; }
        if (perronNr() >= 0) { tegnPerronVaegge(); if (typeof tegnElevator === "function" && elevatorRum()) { /* elevatoren tegnes af elevator.js */ } return; }
        if (/^tg-wc-\d$/.test(rumId())) { tegnWcVaegge(); return; }
      } catch (e) { console.warn("TOG", e); }
      return tvFoer.apply(this, arguments);
    };
    const tgFoer = tegnGulv;
    tegnGulv = function () {
      try {
        if (iRum(TOG_ID)) { tegnTogGulv(); return; }
        if (perronNr() >= 0) { tegnPerronGulv(); return; }
        if (/^tg-wc-\d$/.test(rumId())) { tegnWcGulv(); return; }
      } catch (e) { console.warn("TOG", e); }
      return tgFoer.apply(this, arguments);
    };
    // gyngen
    const skarpFoer = skarptLaerred;
    skarptLaerred = function () {
      const r = skarpFoer.apply(this, arguments);
      try { const g = gyng(); if (g) START.y += g; } catch (e) {}
      return r;
    };
    // tværvægge, pladsnumre, tavler
    if (typeof andreSpillereTing === "function") {
      const asFoer = andreSpillereTing;
      andreSpillereTing = function (ting) { const r = asFoer.apply(this, arguments); try { ekstraTing(ting); } catch (e) { console.warn("TOG", e); } return r; };
    } else {
      window.andreSpillereTing = function (ting) { try { ekstraTing(ting); } catch (e) {} };
    }
    pakSaetDig();
    setInterval(pakSaetDig, 3000);
    lavByerne();
    // man kan ikke gå ud på sporet/ind i væggene (perronkanten er y 0 – dørene er der)
  }
  vent(function () {
    return typeof INDBYGGEDE_RUM !== "undefined" && typeof NAV_RUM !== "undefined" && typeof gaaTilVaerelse === "function" &&
      typeof MOEBEL_TYPER !== "undefined" && typeof vaerelseMoebler === "function" && typeof forberedRetninger === "function" &&
      typeof EJER_NAVNE !== "undefined" && typeof skiftRum === "function" && typeof tegnVaegge === "function" && typeof pixelVaeg === "function";
  }, function () { try { lavRummene(); } catch (e) { console.warn("TOG", e); } });

  // ---------------------------------------------------------------
  //  📺 Skærmen øverst, når man er i toget (og en lille tavle på perronen)
  // ---------------------------------------------------------------
  let skaerm = null, toastEl = null;
  function visToast(t) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.id = "tg-toast"; document.body.appendChild(toastEl); }
    toastEl.textContent = t;
    toastEl.classList.remove("vis"); void toastEl.offsetWidth; toastEl.classList.add("vis");
    clearTimeout(visToast.t); visToast.t = setTimeout(function () { toastEl.classList.remove("vis"); }, 4200);
  }
  function visScan(ok, tekst, titel) {
    let el = document.getElementById("tg-scan");
    if (!el) { el = document.createElement("div"); el.id = "tg-scan"; document.body.appendChild(el); }
    el.className = ok ? "ok" : "nej";
    el.innerHTML = "<div class='tg-scan-ik'>" + (ok ? "✔" : "✖") + "</div><div><b>" + (titel || (ok ? "Billet scannet" : "Adgang nægtet")) + "</b><span>" + esc(tekst) + "</span></div>";
    el.classList.remove("vis"); void el.offsetWidth; el.classList.add("vis");
    clearTimeout(visScan.t); visScan.t = setTimeout(function () { el.classList.remove("vis"); }, 3200);
  }
  function opdaterSkaerm() {
    const vis = iTogVerden();
    if (!vis) { if (skaerm) skaerm.hidden = true; return; }
    if (!skaerm) {
      skaerm = document.createElement("div"); skaerm.id = "tg-skaerm"; document.body.appendChild(skaerm);
      if (localStorage.getItem(LOKAL + "lille")) skaerm.classList.add("lille");
      skaerm.addEventListener("click", function (e) {
        const k = e.target.closest("[data-tgs]");
        if (!k) return;
        if (k.dataset.tgs === "kontrol") { aabnKontrol(); return; }
        if (k.dataset.tgs === "ejernu") { ejerKoerNu(perronNr()); return; }
        if (k.dataset.tgs === "ejerfrem") { ejerSpringFrem(); return; }
        if (k.dataset.tgs === "ejernormal") { ejerNormal(); return; }
        if (k.dataset.tgs === "stemme") {
          const l = danskeStemmer().map(function (v) { return v.name; }).concat(["ingen"]);
          const nu_ = valgtStemme(), i = nu_ ? l.indexOf(nu_.name) : l.length - 1, ny = l[(i + 1) % l.length];
          localStorage.setItem(LOKAL + "stemme", ny);
          if (ny === "ingen") visToast("🗣 Højttaleren taler ikke – kun ding-dong og tekst." + (l.length === 1 ? " Din browser har ingen dansk stemme." : ""));
          else { visToast("🗣 Stemme: " + ny.replace(/microsoft|google|\(.*?\)|- danish.*$/gi, "").trim()); lydKlar(); dingDong(); siger("Hej. Det er Vera Express, der taler."); }
          return;
        }
        if (k.dataset.tgs === "lyd") { lyd = !lyd; localStorage.setItem(LOKAL + "lyd", lyd ? "til" : "fra"); if (lyd) lydKlar(); else try { speechSynthesis.cancel(); } catch (x) {} opdaterSkaerm(); }
        if (k.dataset.tgs === "lille") { skaerm.classList.toggle("lille"); localStorage.setItem(LOKAL + "lille", skaerm.classList.contains("lille") ? "1" : ""); opdaterSkaerm(); }
        if (k.dataset.tgs === "billet") aabnVindue("mine");
        if (k.dataset.tgs === "koeb") aabnVindue("koeb");
      });
    }
    skaerm.hidden = false;
    const f = fase();
    const b = minBilletNu() || minNaesteBillet();
    let hoved, under;
    if (f.type === "slukket") { hoved = "Ingen afgange lige nu"; under = "Vera Express holder pause"; }
    else if (f.type === "koerer") {
      hoved = "Næste station: <b>" + esc(stNavn(f.til)) + "</b>"; under = "Ankomst " + kl(f.t1) + " · om " + omTid(f.t1 - nu());
      const fs = forsinkelseFoer(f.runde, f.til);
      if (f.stop && nu() >= f.stop.t && nu() < f.stop.slut) { hoved = "🚧 Toget holder · <b>sporarbejde</b>"; under = "Vi kører videre om " + omTid(f.stop.slut - nu()) + " · ankomst " + esc(stNavn(f.til)) + " " + kl(f.t1); }
      else if (fs) under += " · <span class='tg-forsinket'>+" + forsinkTekst(fs) + " forsinket</span>";
    }
    else if (iToget()) { hoved = "<b>" + esc(stNavn(f.st)) + "</b> – toget holder"; under = (f.doere ? "Dørene er åbne · " : "Dørene lukker · ") + "afgang " + kl(f.til) + " (om " + omTid(f.til - nu()) + ")"; }
    else {
      const st = perronNr(), a = naesteAfgange(st, 1)[0];
      const her = f.type === "holder" && f.st === st;
      hoved = her ? "Toget holder ved perronen · <b>" + (f.doere ? "STIG PÅ" : "dørene lukker") + "</b>" : "Næste tog: <b>" + (a ? kl(a.afgang) : "--.--") + "</b>";
      under = her ? "Afgang " + kl(f.til) + " mod " + esc(stNavn(st + 1)) + " (om " + omTid(f.til - nu()) + ")" : (a ? "om " + omTid(a.afgang - nu()) + " · mod " + esc(stNavn(st + 1)) : "");
    }
    // ruten med prikker
    let pos = 0;
    if (f.type === "koerer") pos = f.fra + straekning(f).x;
    else pos = f.st || 0;
    const rute = [0, 1, 2, 3, 4, 5].map(function (k) {
      return "<i class='" + (k < pos ? "forbi" : k === Math.round(pos) && f.type !== "koerer" ? "her" : "") + "' style='left:" + (k * 20) + "%'><em>" + esc(STATIONER[k % 5].navn.replace("Vera Station", "Vera St.")) + "</em></i>";
    }).join("") + "<s style='left:" + (pos * 20) + "%'>🚂</s>";
    const wc = iToget() ? "<div class='tg-s-wc'>" + [1, 2, 3, 4].map(function (n) { return "<span class='" + (wcOptaget(n) ? "rod" : "gron") + "'>WC " + n + " " + (wcOptaget(n) ? "optaget" : "ledig") + "</span>"; }).join("") + "</div>" : "";
    const billet = b ? "<button data-tgs='billet' class='tg-s-billet'>🎟 Vogn " + b.vogn + " · plads " + b.plads + "</button>" : "<button data-tgs='koeb' class='tg-s-billet'>🎟 Køb billet</button>";
    skaerm.innerHTML = "<div class='tg-s-top'><span class='tg-s-logo'>VERA <b>EXPRESS</b></span><span class='tg-s-ur'>" + kl(nu()) + "</span></div>" +
      "<div class='tg-s-hoved'>" + hoved + "</div><div class='tg-s-under'>" + under + "</div>" +
      "<div class='tg-s-rute'>" + rute + "</div>" + wc +
      (erEjer() ? "<div class='tg-s-ejer'>" + (perronNr() >= 0 && !(f.type === "holder" && f.st === perronNr() && f.doere) ? "<button data-tgs='ejernu'>👑 Kør nu</button>" : "") +
        (iRum(TOG_ID) ? "<button data-tgs='ejerfrem'>⏩ Spring frem</button>" : "") + (ejerStart != null ? "<button data-tgs='ejernormal'>🕒 Normal køreplan</button>" : "") + "</div>" : "") +
      "<div class='tg-s-bund'>" + billet + (erPersonale() && iRum(TOG_ID) ? "<button data-tgs='kontrol' class='tg-s-billet' title='Billetkontrol for ansatte'>📟 Kontrol</button>" : "") + "<span></span><button data-tgs='lille' title='Gør skærmen mindre/større'>" + (skaerm.classList.contains("lille") ? "▾" : "▴") + "</button>" + (lyd ? "<button data-tgs='stemme' title='Skift stemme i højttaleren'>🗣</button>" : "") + "<button data-tgs='lyd' title='Lyd til/fra'>" + (lyd ? "🔊" : "🔇") + "</button></div>";
  }

  // ---------------------------------------------------------------
  //  🎟 Billetkøb (bruges både i appen og i billetautomaten/vinduet)
  // ---------------------------------------------------------------
  const valg = { fra: 0, til: 1, runde: null, vogn: 1, plads: 0, fane: "koeb", trin: 1, fejl: "", koeber: false };
  function optagetSet(runde, vogn, fra, til) {
    const s = {};
    data.optaget.forEach(function (o) { if (o.runde === runde && o.vogn === vogn && o.fra < til && fra < o.til) s[o.plads] = true; });
    return s;
  }
  function tilListe(fra) { const l = []; for (let k = fra + 1; k <= 5; k++) if (!(fra === 0 && k === 5)) l.push(k); return l; }
  function tegnKoeb(el, i) {
    const h = [];
    if (!cfg.aktiv) { el.innerHTML = "<div class='tgx-tom'>🚂 Vera Express holder pause lige nu. Prøv igen senere.</div>"; return; }
    if (valg.fra > 4) valg.fra = 0;
    const tl = tilListe(valg.fra);
    if (tl.indexOf(valg.til) < 0) valg.til = tl[0];
    const afg = naesteAfgange(valg.fra, 4);
    if (!afg.some(function (a) { return a.runde === valg.runde; })) valg.runde = afg.length ? afg[0].runde : null;
    // 1) Hvorfra og hvortil
    h.push("<div class='tgx-trin'><span>1</span>Hvor skal du hen?</div><div class='tgx-rejse'>" +
      "<label>Fra<select data-tgx='fra'>" + [0, 1, 2, 3, 4].map(function (k) { return "<option value='" + k + "'" + (k === valg.fra ? " selected" : "") + ">" + esc(stNavn(k)) + "</option>"; }).join("") + "</select></label>" +
      "<div class='tgx-dest'>" + tl.map(function (k) {
        const s = STATIONER[k % 5];
        return "<button data-tgx-til='" + k + "' class='tgx-d tgx-" + s.tema + (k === valg.til ? " valgt" : "") + "'><b>" + esc(s.navn) + "</b><small>" + esc(k === 5 ? "Tilbage til hotellet" : s.om) + "</small></button>";
      }).join("") + "</div></div>");
    // 2) Afgang
    h.push("<div class='tgx-trin'><span>2</span>Vælg afgang</div><div class='tgx-afg'>" + afg.map(function (a) {
      const ank = ankomst(a.runde, valg.til);
      return "<button data-tgx-runde='" + a.runde + "'" + (a.runde === valg.runde ? " class='valgt'" : "") + "><b>" + kl(a.afgang) + "</b><small>→ " + kl(ank) + "</small><em>" + Math.round((ank - a.afgang) / 60000) + " min</em></button>";
    }).join("") + "</div>");
    // 3) Vogn
    h.push("<div class='tgx-trin'><span>3</span>Vælg vogn</div><div class='tgx-vogne'>" + [1, 2, 3, 4, 5].map(function (v) {
      const T = TYPER[VOGNE[v]];
      const frie = antalPladser(v) - Object.keys(valg.runde == null ? {} : optagetSet(valg.runde, v, valg.fra, valg.til)).length;
      return "<button data-tgx-vogn='" + v + "' class='tgx-v tgx-v-" + VOGNE[v] + (v === valg.vogn ? " valgt" : "") + "'><i>" + T.ikon + "</i><b>Vogn " + v + "</b><span>" + T.navn + "</span><em>" + (BASIS + T.pris) + " ⭐</em><small>" + frie + " ledige</small></button>";
    }).join("") + "</div><p class='tgx-om'>" + esc(TYPER[VOGNE[valg.vogn]].om) + "</p>");
    // 4) Plads
    const opt = valg.runde == null ? {} : optagetSet(valg.runde, valg.vogn, valg.fra, valg.til);
    if (opt[valg.plads]) valg.plads = 0;
    const n = antalPladser(valg.vogn), raekker = n / 4;
    let kort = "<div class='tgx-kort tgx-k-" + VOGNE[valg.vogn] + "'><div class='tgx-kort-for'>◀ bagud</div><div class='tgx-kort-gitter' style='grid-template-columns:repeat(" + raekker + ",1fr)'>";
    for (let j = 0; j < 4; j++) {
      for (let r = 0; r < raekker; r++) {
        const p = r * 4 + j + 1, vin = vinduePlads(p);
        kort += "<button data-tgx-plads='" + p + "' class='tgx-p" + (vin ? " vin" : "") + (opt[p] ? " opt" : "") + (p === valg.plads ? " valgt" : "") + "'" + (opt[p] ? " disabled" : "") + " title='Plads " + p + (vin ? " – vinduesplads (+4 ⭐)" : "") + "'>" + p + "</button>";
      }
      if (j === 1) kort += "<div class='tgx-gang' style='grid-column:1/-1'>gang</div>";
    }
    kort += "</div><div class='tgx-kort-for'>kørselsretning ▶</div></div>";
    h.push("<div class='tgx-trin'><span>4</span>Vælg plads</div>" + kort +
      "<div class='tgx-forkl'><i class='p'></i>ledig <i class='p vin'></i>vindue +4 ⭐ <i class='p opt'></i>optaget <i class='p valgt'></i>din</div>");
    // pris + køb
    if (valg.plads) {
      const T = TYPER[VOGNE[valg.vogn]];
      const ialt = erEjer() ? 0 : pris(valg.vogn, valg.plads);
      h.push("<div class='tgx-pris'><div><span>Standardbillet</span><b>" + BASIS + " ⭐</b></div><div><span>" + T.navn + "</span><b>" + T.pris + " ⭐</b></div>" +
        (vinduePlads(valg.plads) ? "<div><span>Vinduesplads</span><b>" + VINDUE + " ⭐</b></div>" : "") +
        (erEjer() ? "<div><span>👑 Ejer</span><b>gratis</b></div>" : "") +
        "<div class='ialt'><span>I alt</span><b>" + ialt + " ⭐</b></div></div>" +
        "<div class='tgx-fejl'>" + esc(valg.fejl || data.fejl) + "</div>" +
        "<button class='tgx-koeb' data-tgx='koeb'" + (valg.koeber ? " disabled" : "") + ">" + (valg.koeber ? "Køber …" : "🎟 Køb billet · " + ialt + " ⭐") + "</button>");
    } else h.push("<div class='tgx-fejl'>" + esc(valg.fejl || data.fejl) + "</div><p class='tgx-hjaelp'>Tryk på en plads i vognen for at se prisen.</p>");
    el.innerHTML = h.join("");
  }
  function stregkode(kode) {
    let s = "";
    String(kode).split("").forEach(function (c, i) {
      const n = c.charCodeAt(0);
      for (let b = 0; b < 6; b++) s += "<i style='width:" + (((n >> b) & 1) + 1) + "px;margin-right:" + (((n + i + b) % 3) + 1) + "px'></i>";
    });
    return "<div class='tgx-streg'>" + s + "</div>";
  }
  function tegnMine(el) {
    const l = data.mine.slice().sort(function (a, b) { return afgang(a.runde, a.fra) - afgang(b.runde, b.fra); })
      .filter(function (b) { return ankomst(b.runde, b.til) > nu() - 3600000; });
    if (!l.length) { el.innerHTML = "<div class='tgx-tom'>🎟 Du har ingen billetter endnu.<br><button data-tgx='tilkoeb'>Køb en billet</button></div>"; return; }
    const f = fase();
    el.innerHTML = l.map(function (b) {
      const dep = afgang(b.runde, b.fra), ank = ankomst(b.runde, b.til);
      let status = "Gyldig", kl_ = "gyldig";
      if (f.type === "holder" && f.runde === b.runde && f.st === b.fra) { status = f.doere ? "Stig på nu!" : "Dørene lukker"; kl_ = "nu"; }
      else if (gyldigNu(b, f)) { status = "På rejse nu"; kl_ = "nu"; }
      else if (ank < nu()) { status = "Brugt"; kl_ = "brugt"; }
      const kanAfbestille = dep - 60000 > nu();
      return "<div class='tgx-billet " + kl_ + "'><div class='tgx-b-top'><span>VERA <b>EXPRESS</b></span><em>" + status + "</em></div>" +
        "<div class='tgx-b-rejse'><div><small>Fra</small><b>" + esc(stNavn(b.fra)) + "</b><span>" + kl(dep) + "</span></div><i>🚂</i><div><small>Til</small><b>" + esc(stNavn(b.til)) + "</b><span>" + kl(ank) + "</span></div></div>" +
        "<div class='tgx-b-info'><div><small>Vogn</small><b>" + b.vogn + "</b></div><div><small>Plads</small><b>" + b.plads + (vinduePlads(b.plads) ? " 🪟" : "") + "</b></div><div><small>Klasse</small><b>" + TYPER[VOGNE[b.vogn]].ikon + " " + esc(TYPER[VOGNE[b.vogn]].navn) + "</b></div><div><small>Pris</small><b>" + b.pris + " ⭐</b></div></div>" +
        stregkode(b.kode || ("T" + b.id)) + "<div class='tgx-b-kode'>" + esc(b.kode || ("T" + b.id)) + (b.scannet ? " · ✔ scannet" : "") + "</div>" +
        (kanAfbestille ? "<button class='tgx-afb' data-tgx-afb='" + b.id + "'>Afbestil (få " + b.pris + " ⭐ tilbage)</button>" : "") + "</div>";
    }).join("");
  }
  function tegnAfgangeListe(el) {
    if (!cfg.aktiv) { el.innerHTML = "<div class='tgx-tom'>🚂 Ingen afgange lige nu.</div>"; return; }
    const f = fase();
    let h = "<div class='tgx-nu'>" + (f.type === "koerer" ? "🚂 Toget kører nu mod <b>" + esc(stNavn(f.til)) + "</b> (ankomst " + kl(f.t1) + ")" : "🚉 Toget holder på <b>" + esc(stNavn(f.st)) + "</b> (afgang " + kl(f.til) + ")") + "</div>";
    h += "<table class='tgx-tavle'><tr><th>Afgang</th>" + [1, 2, 3, 4, 5].map(function (k) { return "<th>" + esc(stNavn(k).replace("Vera Station", "Vera St.")) + "</th>"; }).join("") + "</tr>";
    naesteAfgange(0, 6).forEach(function (a) {
      h += "<tr><td><b>" + kl(a.afgang) + "</b></td>" + [1, 2, 3, 4, 5].map(function (k) { const fs = forsinkelseFoer(a.runde, k); return "<td" + (fs ? " class='tg-forsinket' title='Sporarbejde: +" + forsinkTekst(fs) + "'>" : ">") + kl(ankomst(a.runde, k)) + (fs ? " 🚧" : "") + "</td>"; }).join("") + "</tr>";
    });
    h += "</table><p class='tgx-hjaelp'>Hele turen rundt tager " + Math.round(rundeLaengde() / 60000) + " min. Toget holder " + Math.round(cfg.ophold) + " sek på hver station, og man kan stige på i " + Math.round(cfg.ombord / 60) + " min på Vera Station." + (cfg.spor !== false ? " 🚧 = sporarbejde, toget er lidt forsinket." : "") + "</p>";
    el.innerHTML = h;
  }
  function tegnBilletter(el, sted) {
    if (!el) return;
    const fanerHtml = "<div class='tgx-faner'>" + [["koeb", "🎟 Køb"], ["mine", "🗂 Mine"], ["afgange", "🕒 Afgange"]].map(function (f) {
      return "<button data-tgx-fane='" + f[0] + "'" + (valg.fane === f[0] ? " class='valgt'" : "") + ">" + f[1] + "</button>";
    }).join("") + "</div>";
    const rul = el.querySelector(".tgx-krop"), top = rul ? rul.scrollTop : 0;
    el.innerHTML = fanerHtml + "<div class='tgx-krop'></div>";
    const k = el.querySelector(".tgx-krop");
    if (valg.fane === "mine") tegnMine(k); else if (valg.fane === "afgange") tegnAfgangeListe(k); else tegnKoeb(k, sted);
    k.scrollTop = top;
  }
  function koeb() {
    if (valg.runde == null || !valg.plads) return;
    valg.koeber = true; valg.fejl = ""; tegnAlleSteder();
    const b = { runde: valg.runde, fra: valg.fra, til: valg.til, vogn: valg.vogn, plads: valg.plads };
    let p;
    if (!online()) {
      const l = lokalHent();
      if (l.some(function (x) { return x.runde === b.runde && x.fra < b.til && b.fra < x.til; })) p = Promise.reject(new Error("Du har allerede en billet til den tur."));
      else {
        b.id = Date.now(); b.pris = erEjer() ? 0 : pris(b.vogn, b.plads); b.kode = "T" + Math.random().toString(16).slice(2, 7).toUpperCase();
        l.push(b); lokalGem(l); p = Promise.resolve({});
      }
    } else p = kald("hv_tog_koeb", { p_runde: b.runde, p_fra: b.fra, p_til: b.til, p_vogn: b.vogn, p_plads: b.plads }).then(function (r) {
      if (r && typeof saetPenge === "function") { try { saetPenge({ glimt: r.glimt, stella: r.stella }, false); } catch (x) {} }
      return r;
    });
    p.then(function () { return hent(true); }).then(function () {
      valg.koeber = false; valg.plads = 0; valg.fane = "mine";
      visToast("🎟 Billet købt! Vogn " + b.vogn + ", plads " + b.plads + " – afgang " + kl(afgang(b.runde, b.fra)) + " fra " + stNavn(b.fra) + ".");
      if (typeof window.tlfNotis === "function" && !appAaben()) window.tlfNotis("vera-tog", "Vera Express", "Din billet er klar 🎟");
      tegnAlleSteder();
    }).catch(function (e) {
      valg.koeber = false; valg.fejl = manglerDb(e) ? DB_FEJL : e.message; tegnAlleSteder();
    });
  }
  function afbestil(id) {
    let p;
    if (!online()) { lokalGem(lokalHent().filter(function (b) { return b.id !== id; })); p = Promise.resolve(); }
    else p = kald("hv_tog_afbestil", { p_id: id }).then(function (r) { if (r && typeof saetPenge === "function") { try { saetPenge({ glimt: r.glimt, stella: r.stella }, false); } catch (x) {} } });
    p.then(function () { return hent(true); }).then(function () { visToast("🎟 Billetten er afbestilt, og du har fået dine Glimt tilbage."); tegnAlleSteder(); })
      .catch(function (e) { visToast(manglerDb(e) ? DB_FEJL : e.message); });
  }
  // klik i køb-skærmen (både app og vindue)
  document.addEventListener("click", function (e) {
    const rod = e.target.closest && e.target.closest(".tgx");
    if (!rod) return;
    const t = e.target.closest("button, select");
    if (!t) return;
    const d = t.dataset;
    if (d.tgxFane) { valg.fane = d.tgxFane; valg.fejl = ""; }
    else if (d.tgxTil) { valg.til = +d.tgxTil; valg.plads = 0; }
    else if (d.tgxRunde) { valg.runde = +d.tgxRunde; valg.plads = 0; }
    else if (d.tgxVogn) { valg.vogn = +d.tgxVogn; valg.plads = 0; }
    else if (d.tgxPlads) { valg.plads = +d.tgxPlads; valg.fejl = ""; }
    else if (d.tgxAfb) { afbestil(+d.tgxAfb); return; }
    else if (d.tgx === "koeb") { koeb(); return; }
    else if (d.tgx === "tilkoeb") { valg.fane = "koeb"; }
    else return;
    tegnAlleSteder();
  });
  document.addEventListener("change", function (e) {
    const s = e.target.closest && e.target.closest(".tgx [data-tgx='fra']");
    if (!s) return;
    valg.fra = +s.value; valg.plads = 0; valg.runde = null; tegnAlleSteder();
  });

  // vinduet (billetautomaten / afgangstavlen)
  function aabnVindue(fane) {
    let v = document.getElementById("tg-vindue");
    if (v && !v.querySelector(".tgx")) { v.remove(); v = null; }
    if (!v) {
      v = document.createElement("div"); v.id = "tg-vindue";
      v.innerHTML = "<div class='tg-v-top'><b>🎟 Billetautomat · Vera Express</b><button class='tg-v-luk'>✕</button></div><div class='tgx tg-v-krop'></div>";
      document.body.appendChild(v);
      v.querySelector(".tg-v-luk").addEventListener("click", function () { v.remove(); });
    }
    const st = perronNr();
    if (st >= 0 && fane === "koeb") { valg.fra = st; valg.runde = null; }
    valg.fane = fane;
    hent(true).then(tegnAlleSteder);
    tegnAlleSteder();
  }
  function tegnAlleSteder() {
    const v = document.querySelector("#tg-vindue .tgx");
    if (v) tegnBilletter(v, "automat");
    if (appEl) tegnApp();
    opdaterSkaerm();
  }
  setInterval(function () {
    // hold tiderne friske (men ikke mens man vælger i en liste)
    if (document.activeElement && document.activeElement.tagName === "SELECT") return;
    if (document.getElementById("tg-vindue") || appEl) tegnAlleSteder();
  }, 5000);

  // ---------------------------------------------------------------
  //  📱 Appen "Transport" (gratis i App Butik, id "vera-tog")
  // ---------------------------------------------------------------
  let appApi = null, appEl = null;
  function appAaben() { return !!appEl; }
  const IKON = "<rect x='2.5' y='4' width='12' height='12' rx='2.5' fill='#fbefd2'/><rect x='4' y='6' width='9' height='4' rx='.8' fill='#1d3a6e'/><circle cx='5.6' cy='13.2' r='1.1' fill='#1d3a6e'/><circle cx='11.4' cy='13.2' r='1.1' fill='#1d3a6e'/>" +
    "<path d='M13 9h7.5a1.5 1.5 0 0 1 1.5 1.5V19h-9z' fill='#f2d48a'/><rect x='14.3' y='10.5' width='6.2' height='3' rx='.6' fill='#1d3a6e'/><circle cx='15.5' cy='19.6' r='1.3' fill='#0e1d3c'/><circle cx='20' cy='19.6' r='1.3' fill='#0e1d3c'/>";
  // appen hedder nu "Transport" (blå) med to faner: 🚂 Tog og 🚌 Bus
  let appMode = localStorage.getItem(LOKAL + "app-mode") === "bus" ? "bus" : "tog";
  function tegnApp() {
    if (!appEl) return;
    let k = appEl.querySelector(".tga-krop");
    if (!k || k.dataset.mode !== appMode) {
      appEl.innerHTML = "<div class='tga-top'><button class='tga-hjem' title='Hjem'>‹</button><div><b>Transport</b><small>TOG &amp; BUS</small></div><span class='tga-ur'></span></div>" +
        "<div class='tga-modes'><button data-tga-mode='tog'" + (appMode === "tog" ? " class='valgt'" : "") + ">🚂 Tog</button><button data-tga-mode='bus'" + (appMode === "bus" ? " class='valgt'" : "") + ">🚌 Bus</button></div>" +
        "<div class='tgx " + (appMode === "bus" ? "bsx " : "") + "tga-krop' data-mode='" + appMode + "'></div>";
      appEl.querySelector(".tga-hjem").addEventListener("click", function () { if (appApi && appApi.hjem) appApi.hjem(); else if (appApi && appApi.luk) appApi.luk(); });
      appEl.querySelectorAll("[data-tga-mode]").forEach(function (b) {
        b.addEventListener("click", function () {
          appMode = b.dataset.tgaMode; localStorage.setItem(LOKAL + "app-mode", appMode);
          tegnApp(); if (appMode === "bus") busHent(true).then(tegnApp); else hent(true).then(tegnApp);
        });
      });
      k = appEl.querySelector(".tga-krop");
    }
    const u = appEl.querySelector(".tga-ur"); if (u) u.textContent = kl(nu());
    if (appMode === "bus") tegnBusBilletter(k); else tegnBilletter(k, "app");
  }
  const APP = {
    navn: "Transport", ikSvg: IKON, bg: "linear-gradient(135deg, #3f7fd0, #1d3a6e 55%, #0e1d3c)", butik: true,
    tekst: "🚂🚌 Billetter til Vera Express og Vera-bussen. Tog: vælg destination, afgang, vogn og plads (vinduesplads +4 ⭐). Bus: enkeltbillet 2 ⭐ eller dagsbillet 8 ⭐.",
    tal: function () {
      const f = fase();
      return data.mine.filter(function (b) { return f.type === "holder" && b.runde === f.runde && b.fra === f.st; }).length;
    },
    tegn: function (el, a) {
      appApi = a; appEl = el; el.classList.add("tga-app");
      const st = perronNr(); if (st >= 0) valg.fra = st;
      if (iBusVerden()) appMode = "bus"; else if (iTogVerden()) appMode = "tog";
      tegnApp();
      hent(true).then(tegnApp); busHent(true).then(tegnApp);
    },
    luk: function () { appApi = null; appEl = null; },
  };
  vent(function () { return typeof window.tlfTilfoejApp === "function"; }, function () { window.tlfTilfoejApp("vera-tog", APP); });

  // påmindelse 2 min før afgang
  const mindet = {};
  setInterval(function () {
    data.mine.forEach(function (b) {
      const dep = afgang(b.runde, b.fra), t = dep - nu();
      if (t > 0 && t < 120000 && !mindet[b.id]) {
        mindet[b.id] = true;
        const tekst = "Dit tog til " + stNavn(b.til) + " kører kl. " + kl(dep) + " fra " + stNavn(b.fra) + ". Vogn " + b.vogn + ", plads " + b.plads + ".";
        if (typeof window.tlfNotis === "function") window.tlfNotis("vera-tog", "🚂 Snart afgang", tekst);
        visToast("🚂 " + tekst);
      }
    });
  }, 5000);

  // ---------------------------------------------------------------
  //  👑 Ejerpanel → 🚂 Vera Express
  // ---------------------------------------------------------------
  let pData = null, pUnder = "status", pFejl = "", gratisValg = { spiller: "", runde: null, fra: 0, til: 1, vogn: 1, plads: 1 };
  function maaStyre() { return erPersonale(); }
  function panelAabent() { try { return !ejerVindue.hidden && ejerFane === "tog"; } catch (e) { return false; } }
  function hentPersonale() {
    if (!online()) { pData = { billetter: data.mine.map(function (b) { return Object.assign({ spiller: mig() }, b); }), glimt_ialt: 0 }; tegnPanel(); return Promise.resolve(); }
    return kald("hv_tog_personale").then(function (r) { pData = r; pFejl = ""; if (r && r.cfg) cfg = Object.assign({}, cfg, r.cfg); tegnPanel(); })
      .catch(function (e) { pFejl = manglerDb(e) ? DB_FEJL : e.message; tegnPanel(); });
  }
  vent(function () { return typeof visFane === "function" && typeof ejerIndhold !== "undefined" && document.getElementById("ejer-faner") && typeof rolleMaa === "function" && typeof ROLLE_FANER !== "undefined"; }, function () {
    function giv() { Object.keys(ROLLE_FANER).forEach(function (r) { if (ROLLE_FANER[r].indexOf("tog") < 0) ROLLE_FANER[r].push("tog"); }); }
    giv(); setInterval(giv, 3000);
    const knap = document.createElement("button");
    knap.dataset.fane = "tog";
    knap.innerHTML = "🚂 Vera Express";
    knap.addEventListener("click", function () { ejerFane = "tog"; visFane(); });
    const faner = document.getElementById("ejer-faner");
    const efter = faner.querySelector('[data-fane="cinema"]') || faner.querySelector('[data-fane="biograf"]');
    if (efter) efter.after(knap); else faner.appendChild(knap);
    setInterval(function () { knap.hidden = !(maaStyre() && rolleMaa("tog")); }, 1500);
    knap.hidden = !(maaStyre() && rolleMaa("tog"));
    const vfFoer = visFane;
    visFane = function () {
      const min = ejerFane === "tog";
      if (min) ejerIndhold.innerHTML = "";
      vfFoer.apply(this, arguments);
      knap.classList.toggle("valgt", min);
      if (ejerVindue.hidden || !min || !maaStyre()) return;
      ejerIndhold.innerHTML = "<div id='tg-panel' class='tgp'></div>";
      tegnPanel();
      hentPersonale();
      hent(true).then(tegnPanel);
    };
  });
  setInterval(function () { if (panelAabent()) { const a = document.activeElement; if (!(a && /INPUT|SELECT/.test(a.tagName) && a.closest("#tg-panel"))) hentPersonale(); } }, 6000);
  function tegnPanel() {
    const sek = document.getElementById("tg-panel");
    if (!sek) return;
    const a = document.activeElement;
    if (a && /INPUT|SELECT/.test(a.tagName) && sek.contains(a)) return;
    const f = fase();
    const alle = (pData && pData.billetter) || [];
    const kommende = alle.filter(function (b) { return ankomst(b.runde, b.til) > nu(); });
    const status = f.type === "slukket" ? "⏸ Slukket – toget holder på Vera Station" :
      f.type === "koerer" ? "🚂 Kører mod " + stNavn(f.til) + " (ankomst " + kl(f.t1) + ")" : "🚉 Holder på " + stNavn(f.st) + " (afgang " + kl(f.til) + ")";
    const under = [["status", "🚦 Status"], ["koereplan", "🕒 Køreplan"], ["billetter", "🎟 Billetter"], ["gratis", "🎁 Gratis billet"], ["wc", "🚻 WC"], ["bus", "🚌 Bus"]];
    let h = "<div class='tgp-top'><div class='tgp-logo'>VERA <b>EXPRESS</b></div><div class='tgp-tal'>" +
      "<div><b>" + kommende.length + "</b><small>kommende billetter</small></div>" +
      "<div><b>" + alle.length + "</b><small>billetter (7 dage)</small></div>" +
      "<div><b>" + ((pData && pData.glimt_ialt) || 0) + " ⭐</b><small>tjent i alt</small></div></div></div>" +
      "<div class='tgp-under'>" + under.map(function (u) { return "<button data-tgp-under='" + u[0] + "'" + (u[0] === pUnder ? " class='valgt'" : "") + ">" + u[1] + "</button>"; }).join("") + "</div>" +
      (pFejl ? "<div class='tgp-fejl'>⚠️ " + esc(pFejl) + "</div>" : "");
    if (pUnder === "bus") {
      h += busPanelHtml();
    } else if (pUnder === "status") {
      h += "<div class='tgp-boks'><h4>" + status + "</h4><p>Runde " + f.runde + " · hele turen tager " + Math.round(rundeLaengde() / 60000) + " min.</p>" +
        "<div class='tgp-knapper'><button data-tgp='gaa' data-st='0'>🚉 Gå til Vera Station</button><button data-tgp='ind'>🚂 Gå ind i toget</button>" +
        (erEjer() ? "<button data-tgp='aktiv'>" + (cfg.aktiv ? "⏸ Sluk toget" : "▶ Tænd toget") + "</button>" : "") + "</div>" +
        "<p>Gå til perronerne: " + STATIONER.map(function (s, i) { return "<button class='tgp-lille' data-tgp='gaa' data-st='" + i + "'>" + esc(s.navn) + "</button>"; }).join(" ") + "</p>" +
        "<p>Gå til byerne: " + STATIONER.map(function (s, i) { return i ? "<button class='tgp-lille' data-tgp='by' data-st='" + i + "'>🏘 " + esc(s.navn) + "</button>" : ""; }).join(" ") + "</p></div>";
      h += "<div class='tgp-boks'><h4>Næste afgange fra Vera Station</h4>" + naesteAfgange(0, 4).map(function (a) {
        const n = alle.filter(function (b) { return b.runde === a.runde; }).length;
        return "<div class='tgp-linje'><b>" + kl(a.afgang) + "</b><span>" + n + " billetter solgt</span></div>";
      }).join("") + "</div>";
    } else if (pUnder === "koereplan") {
      h += "<div class='tgp-boks'><h4>🕒 Køreplan</h4>" + (erEjer() ? "" : "<p>Kun ejeren kan ændre køreplanen.</p>") +
        "<label>Stig på ved Vera Station (minutter)<input type='number' min='1' max='30' step='0.5' id='tgp-ombord' value='" + (cfg.ombord / 60) + "'></label>" +
        "<label>Rejsetid mellem to stationer (minutter)<input type='number' min='1' max='60' step='0.5' id='tgp-rejse' value='" + (cfg.rejse / 60) + "'></label>" +
        "<label>Ophold på hver station (minutter)<input type='number' min='0.5' max='15' step='0.5' id='tgp-ophold' value='" + (cfg.ophold / 60) + "'></label>" +
        "<p class='tgp-note'>Når du gemmer, starter en ny tur med det samme på Vera Station. Billetter til ture, der ikke er kørt endnu, bliver afbestilt, og gæsterne får deres Glimt tilbage.</p>" +
        (erEjer() ? "<button data-tgp='gemplan' class='tgp-gem'>💾 Gem køreplan</button>" : "") + "</div>" +
        "<div class='tgp-boks'><h4>🚧 Sporarbejde og forsinkelser</h4>" +
        "<label class='tgp-flue'><input type='checkbox' id='tgp-spor'" + (cfg.spor !== false ? " checked" : "") + (erEjer() ? "" : " disabled") + "> Tilfældigt sporarbejde (ca. hver 3. tur holder toget stille et stykke tid)</label>" +
        (erEjer() ? "<p>Lav sporarbejde på næste strækning: " + [30, 60, 90, 120].filter(function (x) { return x <= Math.max(30, cfg.ombord - 40); })
          .map(function (x) { return "<button class='tgp-lille' data-tgp='forsink' data-sek='" + x + "'>" + (x / 60 + "").replace("0.5", "½").replace(".5", "½") + " min</button>"; }).join(" ") + "</p>" : "") +
        "<p class='tgp-note'>Toget stopper midt på strækningen, højttaleren fortæller om sporarbejdet, og afgangstavlerne viser forsinkelsen. Billetterne gælder stadig. Højst én forsinkelse pr. tur, og højst stig-på-tiden minus 40 sek (lige nu " + Math.max(0, cfg.ombord - 40) + " sek), så næste tur kan køre til tiden.</p>" +
        (naesteStop() ? "<p>🚧 Næste sporarbejde: " + esc(naesteStop()) + "</p>" : "") + "</div>";
    } else if (pUnder === "billetter") {
      h += "<div class='tgp-boks'><h4>🎟 Billetter</h4><table class='tgp-tabel'><tr><th>Afgang</th><th>Gæst</th><th>Rejse</th><th>Vogn/plads</th><th>Pris</th><th>Scannet</th><th></th></tr>" +
        (alle.length ? alle.slice().sort(function (a, b) { return afgang(b.runde, b.fra) - afgang(a.runde, a.fra); }).map(function (b) {
          return "<tr><td>" + kl(afgang(b.runde, b.fra)) + "</td><td>" + esc(b.spiller) + (b.gratis ? " 🎁" : "") + "</td><td>" + esc(stNavn(b.fra)) + " → " + esc(stNavn(b.til)) + "</td><td>" + b.vogn + " / " + b.plads + (vinduePlads(b.plads) ? " 🪟" : "") + "</td><td>" + b.pris + " ⭐</td><td>" + (b.scannet ? "✔ " + kl(b.scannet) : "–") + "</td><td>" +
            (erEjer() ? "<button class='tgp-lille' data-tgp='fjern' data-id='" + b.id + "'>✕</button>" : "") + "</td></tr>";
        }).join("") : "<tr><td colspan='7'>Ingen billetter endnu.</td></tr>") + "</table></div>";
    } else if (pUnder === "gratis") {
      const g = gratisValg;
      const tl = tilListe(g.fra); if (tl.indexOf(g.til) < 0) g.til = tl[0];
      const afg = naesteAfgange(g.fra, 6); if (!afg.some(function (a) { return a.runde === g.runde; })) g.runde = afg.length ? afg[0].runde : null;
      h += "<div class='tgp-boks'><h4>🎁 Giv en gratis billet</h4>" + (erEjer() ? "" : "<p>Kun ejeren kan give gratis billetter.</p>") +
        "<label>Gæstens navn<input id='tgp-g-navn' value='" + esc(g.spiller) + "' placeholder='fx Ida'></label>" +
        "<label>Fra<select id='tgp-g-fra'>" + [0, 1, 2, 3, 4].map(function (k) { return "<option value='" + k + "'" + (k === g.fra ? " selected" : "") + ">" + esc(stNavn(k)) + "</option>"; }).join("") + "</select></label>" +
        "<label>Til<select id='tgp-g-til'>" + tl.map(function (k) { return "<option value='" + k + "'" + (k === g.til ? " selected" : "") + ">" + esc(stNavn(k)) + "</option>"; }).join("") + "</select></label>" +
        "<label>Afgang<select id='tgp-g-runde'>" + afg.map(function (a) { return "<option value='" + a.runde + "'" + (a.runde === g.runde ? " selected" : "") + ">" + kl(a.afgang) + "</option>"; }).join("") + "</select></label>" +
        "<label>Vogn<select id='tgp-g-vogn'>" + [1, 2, 3, 4, 5].map(function (v) { return "<option value='" + v + "'" + (v === g.vogn ? " selected" : "") + ">Vogn " + v + " – " + TYPER[VOGNE[v]].navn + "</option>"; }).join("") + "</select></label>" +
        "<label>Plads<input type='number' id='tgp-g-plads' min='1' max='" + antalPladser(g.vogn) + "' value='" + g.plads + "'></label>" +
        (erEjer() ? "<button data-tgp='gratis' class='tgp-gem'>🎁 Giv billetten</button>" : "") + "</div>";
    } else if (pUnder === "wc") {
      h += "<div class='tgp-boks'><h4>🚻 Togets toiletter</h4>" + [1, 2, 3, 4].map(function (n) {
        const w = data.wc[n] || {};
        return "<div class='tgp-linje'><b>WC " + n + "</b><span>" + (wcOptaget(n) ? "🔴 Optaget" + (w.af ? " af " + esc(w.af) : "") : "🟢 Ledig") + "</span>" +
          (wcOptaget(n) && erEjer() ? "<button class='tgp-lille' data-tgp='wcop' data-nr='" + n + "'>🔓 Lås op</button>" : "") + "</div>";
      }).join("") + "</div>";
    }
    sek.innerHTML = h;
  }
  document.addEventListener("click", function (e) {
    const sek = document.getElementById("tg-panel");
    if (!sek || !sek.contains(e.target)) return;
    const k = e.target.closest("button");
    if (!k) return;
    if (k.dataset.tgpUnder) { pUnder = k.dataset.tgpUnder; tegnPanel(); if (pUnder === "bus") { busHent(true); hentBusSalg(); } return; }
    const hvad = k.dataset.tgp;
    if (hvad === "gaa") { try { ejerVindue.hidden = true; } catch (x) {} gaaUdPaaPerron(+k.dataset.st, 2, ""); }
    if (hvad === "by") { try { ejerVindue.hidden = true; } catch (x) {} tilByen(+k.dataset.st); }
    else if (hvad === "ind") { try { ejerVindue.hidden = true; } catch (x) {} gaaIndITog(0, null, 3); }
    else if (hvad === "aktiv") gemCfg({ aktiv: !cfg.aktiv });
    else if (hvad === "forsink") forsinkNu(+k.dataset.sek);
    else if (hvad === "gemplan") {
      const v = function (id) { return Math.max(0.5, parseFloat(document.getElementById(id).value) || 1); };
      gemCfg({ ombord: Math.round(v("tgp-ombord") * 60), rejse: Math.round(v("tgp-rejse") * 60), ophold: Math.round(v("tgp-ophold") * 60), nyStart: true });
    } else if (hvad === "fjern") {
      if (!online()) return;
      kald("hv_tog_fjern", { p_id: +k.dataset.id }).then(hentPersonale).catch(function (er) { pFejl = er.message; tegnPanel(); });
    } else if (hvad === "gratis") {
      const g = gratisValg;
      g.spiller = document.getElementById("tgp-g-navn").value.trim();
      g.plads = +document.getElementById("tgp-g-plads").value || 1;
      if (!g.spiller) { pFejl = "Skriv gæstens navn."; tegnPanel(); return; }
      if (!online()) { pFejl = "Gratis billetter kræver serveren."; tegnPanel(); return; }
      kald("hv_tog_gratis", { p_spiller: g.spiller, p_runde: g.runde, p_fra: g.fra, p_til: g.til, p_vogn: g.vogn, p_plads: g.plads })
        .then(function () { pFejl = ""; visToast("🎁 " + g.spiller + " har fået en gratis billet."); pUnder = "billetter"; return hentPersonale(); })
        .catch(function (er) { pFejl = er.message; tegnPanel(); });
    } else if (hvad === "wcop") {
      kald("hv_tog_wc", { p_nr: +k.dataset.nr, p_laas: false }).then(function () { return hent(true); }).then(tegnPanel).catch(function (er) { pFejl = er.message; tegnPanel(); });
    }
  });
  document.addEventListener("change", function (e) {
    const sek = document.getElementById("tg-panel");
    if (!sek || !sek.contains(e.target)) return;
    if (e.target.id === "tgp-spor") { gemCfg({ spor: e.target.checked }); return; }
    const g = gratisValg;
    if (e.target.id === "tgp-g-fra") { g.fra = +e.target.value; g.runde = null; }
    else if (e.target.id === "tgp-g-til") g.til = +e.target.value;
    else if (e.target.id === "tgp-g-runde") g.runde = +e.target.value;
    else if (e.target.id === "tgp-g-vogn") g.vogn = +e.target.value;
    else return;
    g.spiller = (document.getElementById("tgp-g-navn") || {}).value || g.spiller;
    e.target.blur();
    tegnPanel();
  });
  // næste strækning, hvor toget kan nå at holde (midten er mindst 15 sek væk), og hvor der ikke allerede har været sporarbejde i runden
  function forsinkSted() {
    const r0 = rundeNu();
    for (let r = r0 - 1; r <= r0 + 2; r++) {
      let brugt = false;
      for (let k = 0; k < 5; k++) if (forsinkelse(r, k) && afgang(r, k) + cfg.rejse * 500 <= nu()) brugt = true;
      if (brugt) continue;
      for (let k = 0; k < 5; k++) if (afgang(r, k) + cfg.rejse * 500 > nu() + 15000) return { runde: r, k: k };
    }
    return null;
  }
  function naesteStop() {
    const r0 = rundeNu();
    for (let r = r0 - 1; r <= r0 + 3; r++) for (let k = 0; k < 5; k++) {
      const d = forsinkelse(r, k);
      if (d && afgang(r, k) + cfg.rejse * 500 + d * 1000 > nu()) return stNavn(k) + " → " + stNavn(k + 1) + " kl. " + kl(afgang(r, k) + cfg.rejse * 500) + " (" + forsinkTekst(d) + ")";
    }
    return "";
  }
  function forsinkNu(sek) {
    const st = forsinkSted();
    if (!st) { pFejl = "Der er ingen strækning lige nu, hvor toget kan nå at holde."; tegnPanel(); return; }
    const ok = function () { visToast("🚧 Sporarbejde mellem " + stNavn(st.k) + " og " + stNavn(st.k + 1) + ": " + forsinkTekst(sek) + " forsinkelse."); pFejl = ""; tegnPanel(); };
    if (!online()) {
      cfg.ekstra = (cfg.ekstra || []).filter(function (x) { return x.runde >= rundeNu() - 1 && x.runde !== st.runde; }).concat([{ runde: st.runde, k: st.k, sek: sek }]);
      localStorage.setItem(LOKAL + "cfg", JSON.stringify(cfg)); ok(); return;
    }
    kald("hv_tog_forsink", { p_runde: st.runde, p_k: st.k, p_sek: sek }).then(function (r) { if (r && r.cfg) cfg = Object.assign({}, cfg, r.cfg); ok(); })
      .catch(function (er) { pFejl = manglerDb(er) ? DB_FEJL : er.message; tegnPanel(); });
  }
  function gemCfg(aendr) {
    const ny = Object.assign({}, cfg, aendr);
    if (aendr.nyStart || aendr.aktiv === true) ny.start = nu();
    delete ny.nyStart;
    if (!online()) { cfg = ny; localStorage.setItem(LOKAL + "cfg", JSON.stringify(cfg)); tegnPanel(); visToast("🚂 Køreplanen er gemt."); return; }
    kald("hv_tog_saet", { p_cfg: ny }).then(function (r) {
      if (r && r.cfg) cfg = Object.assign({}, cfg, r.cfg);
      visToast("🚂 Køreplanen er gemt" + (r && r.refunderet ? " – " + r.refunderet + " billetter blev afbestilt og betalt tilbage." : "."));
      return hentPersonale();
    }).catch(function (er) { pFejl = manglerDb(er) ? DB_FEJL : er.message; tegnPanel(); });
  }

  // ---------------------------------------------------------------
  //  Udseende
  // ---------------------------------------------------------------
  const css = `
#tg-skaerm{position:fixed;top:58px;left:50%;transform:translateX(-50%);z-index:60;width:min(470px,70vw);background:linear-gradient(#17100d,#0b0807);color:#ffe2a8;border:2px solid #c9a04a;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,220,150,.15);padding:6px 12px 8px;font-family:Georgia,serif;pointer-events:auto}
#tg-skaerm.lille .tg-s-rute,#tg-skaerm.lille .tg-s-wc,#tg-skaerm.lille .tg-s-under{display:none}
#tg-skaerm.lille .tg-s-hoved{font-size:14px}
#tg-skaerm[hidden]{display:none}
.tg-s-top{display:flex;justify-content:space-between;align-items:center;font-size:12px;letter-spacing:2px;color:#c9a04a}
.tg-s-logo b{color:#fbefd2}
.tg-s-ur{font-family:'Courier New',monospace;font-weight:bold;font-size:19px;color:#ffb347;text-shadow:0 0 8px rgba(255,160,60,.7);letter-spacing:1px}
.tg-s-hoved{font-size:17px;margin-top:2px;color:#ffe9c2}
.tg-s-hoved b{color:#ffd166}
.tg-s-under{font-size:13px;color:#d9b980;margin-top:2px}
.tg-s-rute{position:relative;height:30px;margin:10px 26px 4px;border-top:3px solid #5a4430}
.tg-s-rute i{position:absolute;top:-8px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#2a201a;border:2px solid #c9a04a}
.tg-s-rute i.forbi{background:#c9a04a}
.tg-s-rute i.her{background:#ffd166;box-shadow:0 0 8px #ffd166}
.tg-s-rute i em{position:absolute;top:13px;left:50%;transform:translateX(-50%);white-space:nowrap;font-style:normal;font-size:10px;color:#d9b980}
.tg-s-rute s{position:absolute;top:-22px;margin-left:-11px;text-decoration:none;font-size:18px;transition:left .5s linear}
.tg-s-wc{display:flex;gap:6px;justify-content:center;margin-top:6px;flex-wrap:wrap}
.tg-s-wc span{font-size:11px;padding:2px 8px;border-radius:9px;font-family:'Courier New',monospace;font-weight:bold}
.tg-s-wc .gron{background:rgba(60,200,110,.15);color:#7dff9a;border:1px solid #3c8a55}
.tg-s-wc .rod{background:rgba(220,50,50,.18);color:#ff7b7b;border:1px solid #8a3c3c}
.tg-s-bund{display:flex;justify-content:space-between;gap:6px;margin-top:6px}
.tg-s-ejer{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}
.tg-s-ejer button{background:linear-gradient(#e2bd62,#b98d36);color:#3a0a14;border:1px solid #fbefd2;border-radius:9px;padding:3px 10px;font-size:12px;font-weight:bold;font-family:Georgia,serif;cursor:pointer}
.tg-s-bund span{flex:1}
.tg-s-bund button{background:#5b1220;color:#fbefd2;border:1px solid #c9a04a;border-radius:9px;padding:3px 10px;font-size:13px;font-family:Georgia,serif;cursor:pointer}
#tg-toast{position:fixed;left:50%;bottom:110px;transform:translate(-50%,20px);opacity:0;z-index:90;background:#2a0f16;color:#fbefd2;border:2px solid #c9a04a;border-radius:12px;padding:10px 18px;font-family:Georgia,serif;font-size:15px;box-shadow:0 8px 20px rgba(0,0,0,.4);transition:.3s;pointer-events:none;max-width:80vw;text-align:center}
#tg-toast.vis{opacity:1;transform:translate(-50%,0)}
#tg-scan{position:fixed;left:50%;top:40%;transform:translate(-50%,-50%) scale(.8);opacity:0;z-index:95;display:flex;gap:14px;align-items:center;background:#fbf4e4;border:3px solid #3bbf6a;border-radius:16px;padding:14px 20px;font-family:Georgia,serif;box-shadow:0 12px 30px rgba(0,0,0,.45);transition:.25s;pointer-events:none;max-width:420px}
#tg-scan.nej{border-color:#d63a3a}
#tg-kontrol{position:fixed;right:18px;top:120px;z-index:96;width:min(420px,92vw);max-height:70vh;overflow:auto;background:#fbf4e4;border:3px solid #c9a04a;border-radius:14px;box-shadow:0 12px 30px rgba(0,0,0,.45);font-family:Georgia,serif;color:#3a1a14}
#tg-kontrol .tg-k-krop{padding:10px 14px}
.tg-k-hjaelp{font-size:12px;color:#6b4a3a;margin:0 0 8px}
.tg-k-linje{display:flex;gap:8px;align-items:center;padding:7px 4px;border-bottom:1px dashed #e0cfa8;font-size:13px}
.tg-k-linje b{min-width:90px}
.tg-k-linje span{flex:1}
.tg-k-ok{color:#2b7a3d}.tg-k-nej{color:#b3261e;font-weight:bold}.tg-k-graa{color:#888}
.tg-k-linje button,.tg-k-igen{background:#7b2433;color:#fff6d6;border:1px solid #c9a04a;border-radius:8px;padding:4px 10px;cursor:pointer;font-family:Georgia,serif}
.tg-k-igen{margin-top:10px}
.tg-k-fejl{color:#b3261e}.tg-k-tom{color:#888;font-style:italic}

.tgp-flue{display:flex!important;gap:8px;align-items:center;flex-direction:row!important;justify-content:flex-start!important;text-align:left}
.tg-forsinket{color:#ff8a7a;font-weight:bold}
#tg-scan.vis{opacity:1;transform:translate(-50%,-50%) scale(1)}
#tg-scan .tg-scan-ik{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-size:30px;color:#fff;background:#3bbf6a;flex:none}
#tg-scan.nej .tg-scan-ik{background:#d63a3a}
#tg-scan b{display:block;font-size:18px;color:#3a1018}
#tg-scan span{font-size:14px;color:#5b3a2a}
#tg-wc-panel{position:fixed;left:50%;bottom:100px;transform:translateX(-50%);z-index:70;display:flex;gap:10px;align-items:center;background:#fbf4e4;border:2px solid #c9a04a;border-radius:14px;padding:10px 16px;font-family:Georgia,serif;box-shadow:0 8px 20px rgba(0,0,0,.35)}
#tg-wc-panel b{color:#5b1220;font-size:16px}
#tg-wc-panel span{font-weight:bold;padding:3px 10px;border-radius:9px}
#tg-wc-panel .gron{background:#dff6e5;color:#1f7a3c}
#tg-wc-panel .rod{background:#fbe0e0;color:#a01c1c}
#tg-wc-panel button{background:#5b1220;color:#fbefd2;border:1px solid #c9a04a;border-radius:9px;padding:6px 12px;font-family:Georgia,serif;cursor:pointer;font-size:14px}
#tg-vindue{position:fixed;right:24px;top:80px;z-index:80;width:420px;max-height:calc(100vh - 120px);display:flex;flex-direction:column;background:#fbf4e4;border:2px solid #c9a04a;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.45);overflow:hidden;font-family:Georgia,serif}
.tg-v-top{display:flex;justify-content:space-between;align-items:center;background:linear-gradient(#7b2433,#5b1220);color:#fbefd2;padding:10px 14px}
.tg-v-luk{background:none;border:0;color:#fbefd2;font-size:18px;cursor:pointer}
.tg-v-krop{overflow:auto;flex:1}
.tgx{font-family:Georgia,serif;color:#3a1a14}
.tgx-faner{display:flex;gap:4px;padding:8px 10px 0;background:#f3e6cc;position:sticky;top:0;z-index:2}
.tgx-faner button{flex:1;border:1px solid #d8c39a;border-bottom:0;background:#efe0c0;border-radius:10px 10px 0 0;padding:7px 4px;font-family:Georgia,serif;cursor:pointer;color:#5b1220}
.tgx-faner button.valgt{background:#fbf4e4;font-weight:bold}
.tgx-krop{padding:10px 12px 16px;overflow:auto}
.tg-v-krop .tgx-krop{overflow:visible}
.tgx-trin{display:flex;align-items:center;gap:8px;font-weight:bold;color:#5b1220;margin:12px 0 6px}
.tgx-trin span{width:22px;height:22px;border-radius:50%;background:#5b1220;color:#fbefd2;display:grid;place-items:center;font-size:12px}
.tgx-rejse label{display:flex;gap:8px;align-items:center;font-size:13px;margin-bottom:6px}
.tgx select,.tgp select,.tgp input{font-family:Georgia,serif;padding:4px 6px;border:1px solid #c9a04a;border-radius:8px;background:#fffaf0}
.tgx-dest{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.tgx-d{border:2px solid transparent;border-radius:12px;padding:10px 8px;text-align:left;cursor:pointer;color:#fff;font-family:Georgia,serif;min-height:58px;box-shadow:inset 0 -30px 30px rgba(0,0,0,.25)}
.tgx-d b{display:block;font-size:15px;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.tgx-d small{font-size:11px;opacity:.95;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.tgx-d.valgt{border-color:#ffd166;box-shadow:0 0 0 2px #5b1220,inset 0 -30px 30px rgba(0,0,0,.25)}
.tgx-vinter{background:linear-gradient(135deg,#9fb6cf,#5d7fa3)}
.tgx-island{background:linear-gradient(135deg,#58a6d8,#e0b25a)}
.tgx-mystik{background:linear-gradient(135deg,#5b3a76,#1b0f2e)}
.tgx-by{background:linear-gradient(135deg,#f2a66b,#2c3e6e)}
.tgx-hotel{background:linear-gradient(135deg,#a8303f,#5b1220)}
.tgx-afg{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.tgx-afg button,.tgx-v{border:1px solid #d8c39a;background:#fffaf0;border-radius:10px;padding:6px 4px;cursor:pointer;font-family:Georgia,serif;color:#3a1a14;display:flex;flex-direction:column;align-items:center}
.tgx-afg button b{font-size:16px}
.tgx-afg small,.tgx-afg em{font-size:11px;color:#7a5a44}
.tgx-afg .valgt,.tgx-v.valgt{background:#5b1220;color:#fbefd2;border-color:#c9a04a}
.tgx-afg .valgt small,.tgx-afg .valgt em{color:#f2d48a}
.tgx-vogne{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
.tgx-v i{font-style:normal;font-size:20px}
.tgx-v b{font-size:12px}
.tgx-v span{font-size:9.5px;text-align:center;line-height:1.1;min-height:21px}
.tgx-v em{font-style:normal;font-weight:bold;color:#a0701a}
.tgx-v.valgt em{color:#ffd166}
.tgx-v small{font-size:9.5px;opacity:.8}
.tgx-om{font-size:12px;color:#7a5a44;margin:6px 2px 0;font-style:italic}
.tgx-kort{background:#efe0c0;border:2px solid #5b1220;border-radius:30px 12px 12px 30px;padding:8px 10px}
.tgx-k-panorama{border-radius:12px 12px 12px 12px;background:linear-gradient(#dbeefa,#efe0c0)}
.tgx-kort-for{font-size:10px;color:#7a5a44;text-align:right}
.tgx-kort-for:first-child{text-align:left}
.tgx-kort-gitter{display:grid;gap:4px;margin:4px 0}
.tgx-p{height:28px;border:1px solid #a88a5a;border-radius:7px 7px 3px 3px;background:#fffaf0;font-family:Georgia,serif;font-size:11px;cursor:pointer;color:#3a1a14}
.tgx-p.vin{background:#e3f0f7;border-color:#7aa6c2}
.tgx-p.opt{background:#c9bfae;color:#8a7f70;cursor:not-allowed;text-decoration:line-through}
.tgx-p.valgt{background:#ffd166;border-color:#5b1220;font-weight:bold;box-shadow:0 0 0 2px #5b1220}
.tgx-gang{font-size:9px;color:#a08a6a;text-align:center;letter-spacing:3px;text-transform:uppercase}
.tgx-forkl{font-size:11px;color:#7a5a44;margin-top:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.tgx-forkl i{display:inline-block;width:14px;height:12px;border-radius:3px;border:1px solid #a88a5a;background:#fffaf0}
.tgx-forkl i.vin{background:#e3f0f7}.tgx-forkl i.opt{background:#c9bfae}.tgx-forkl i.valgt{background:#ffd166}
.tgx-pris{margin-top:12px;background:#fffaf0;border:1px dashed #c9a04a;border-radius:12px;padding:8px 12px}
.tgx-pris div{display:flex;justify-content:space-between;font-size:14px;padding:2px 0}
.tgx-pris .ialt{border-top:1px solid #d8c39a;margin-top:4px;padding-top:6px;font-size:17px;color:#5b1220}
.tgx-koeb{width:100%;margin-top:10px;background:linear-gradient(#a8303f,#5b1220);color:#fbefd2;border:2px solid #c9a04a;border-radius:12px;padding:11px;font-size:17px;font-family:Georgia,serif;cursor:pointer;font-weight:bold}
.tgx-koeb:disabled{opacity:.6}
.tgx-fejl{color:#b0182a;font-size:13px;margin-top:6px;min-height:2px}
.tgx-hjaelp{font-size:12px;color:#7a5a44;text-align:center}
.tgx-tom{text-align:center;padding:30px 10px;color:#7a5a44}
.tgx-tom button{margin-top:10px;background:#5b1220;color:#fbefd2;border:1px solid #c9a04a;border-radius:10px;padding:8px 14px;font-family:Georgia,serif;cursor:pointer}
.tgx-billet{background:#fffaf0;border:2px solid #c9a04a;border-radius:14px;margin-bottom:12px;overflow:hidden;box-shadow:0 3px 8px rgba(0,0,0,.12)}
.tgx-billet.brugt{opacity:.55}
.tgx-billet.nu{box-shadow:0 0 0 3px #ffd166,0 3px 8px rgba(0,0,0,.12)}
.tgx-b-top{display:flex;justify-content:space-between;background:linear-gradient(#7b2433,#5b1220);color:#f2d48a;padding:6px 12px;font-size:12px;letter-spacing:2px}
.tgx-b-top b{color:#fbefd2}
.tgx-b-top em{font-style:normal;letter-spacing:0;color:#fff}
.tgx-b-rejse{display:flex;justify-content:space-between;align-items:center;padding:8px 12px}
.tgx-b-rejse div{display:flex;flex-direction:column}
.tgx-b-rejse div:last-child{text-align:right}
.tgx-b-rejse small,.tgx-b-info small{font-size:10px;color:#a08a6a;text-transform:uppercase;letter-spacing:1px}
.tgx-b-rejse b{font-size:16px}
.tgx-b-rejse span{font-size:20px;font-family:'Courier New',monospace;font-weight:bold;color:#5b1220}
.tgx-b-rejse i{font-style:normal;font-size:22px}
.tgx-b-info{display:grid;grid-template-columns:auto auto 1fr auto;gap:10px;padding:0 12px 6px;border-bottom:1px dashed #d8c39a}
.tgx-b-info div{display:flex;flex-direction:column}
.tgx-b-info b{font-size:13px}
.tgx-streg{display:flex;justify-content:center;height:34px;margin:8px 12px 0}
.tgx-streg i{display:block;background:#1a1410;height:100%}
.tgx-b-kode{text-align:center;font-family:'Courier New',monospace;font-size:12px;letter-spacing:3px;padding:2px 0 8px}
.tgx-afb{display:block;margin:0 auto 10px;background:none;border:1px solid #b0182a;color:#b0182a;border-radius:9px;padding:4px 10px;font-family:Georgia,serif;cursor:pointer;font-size:12px}
.tgx-nu{background:#fffaf0;border:1px solid #d8c39a;border-radius:10px;padding:8px;font-size:13px;margin-bottom:8px}
.tgx-tavle{width:100%;border-collapse:collapse;background:#07090c;color:#ffb347;font-family:'Courier New',monospace;font-size:12px;border-radius:10px;overflow:hidden}
.tgx-tavle th{color:#ffe08a;font-weight:normal;font-size:10px;padding:6px 3px;border-bottom:1px solid #3a3026}
.tgx-tavle td{padding:5px 3px;text-align:center}
.tga-app{display:flex;flex-direction:column;height:100%;background:#fbf4e4}
.tga-top{display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#a8303f,#5b1220);color:#fbefd2;padding:34px 12px 10px}
.tga-top div{flex:1;display:flex;flex-direction:column;font-family:Georgia,serif}
.tga-top b{font-size:18px}
.tga-top small{font-size:9px;letter-spacing:3px;color:#f2d48a}
.tga-hjem{background:rgba(255,255,255,.15);border:0;color:#fff;border-radius:50%;width:30px;height:30px;font-size:20px;cursor:pointer}
.tga-ur{font-family:'Courier New',monospace;font-weight:bold;color:#ffd166}
.tga-krop{flex:1;overflow:auto;display:flex;flex-direction:column;min-height:0}
.tga-krop .tgx-krop{flex:1;overflow:auto;padding:8px 8px 20px}
.tga-krop .tgx-dest{grid-template-columns:1fr}
.tga-krop .tgx-afg{grid-template-columns:repeat(2,1fr)}
.tga-krop .tgx-vogne{grid-template-columns:repeat(3,1fr)}
.tga-krop .tgx-p{height:24px;font-size:10px}
.tgp-top{display:flex;justify-content:space-between;align-items:center;background:linear-gradient(135deg,#7b2433,#3e0d16);color:#fbefd2;border-radius:14px;padding:12px 16px}
.tgp-logo{font-family:Georgia,serif;letter-spacing:3px;color:#f2d48a;font-size:18px}
.tgp-logo b{color:#fbefd2}
.tgp-tal{display:flex;gap:18px}
.tgp-tal div{display:flex;flex-direction:column;align-items:center}
.tgp-tal b{font-size:20px}
.tgp-tal small{font-size:10px;opacity:.8}
.tgp-under{display:flex;gap:6px;margin:10px 0;flex-wrap:wrap}
.tgp-under button,.tgp-knapper button,.tgp-gem{background:#fffaf0;border:1px solid #c9a04a;border-radius:10px;padding:6px 12px;font-family:Georgia,serif;cursor:pointer;color:#5b1220}
.tgp-under .valgt,.tgp-gem{background:#5b1220;color:#fbefd2}
.tgp-boks{background:#fffaf0;border:1px solid #d8c39a;border-radius:12px;padding:12px 14px;margin-bottom:10px}
.tgp-boks h4{margin:0 0 6px;color:#5b1220}
.tgp-boks label{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0;font-size:14px}
.tgp-knapper{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}
.tgp-lille{background:#fffaf0;border:1px solid #c9a04a;border-radius:8px;padding:2px 8px;cursor:pointer;font-family:Georgia,serif;color:#5b1220;font-size:12px}
.tgp-linje{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:4px 0;border-bottom:1px dashed #eadcc0}
.tgp-tabel{width:100%;border-collapse:collapse;font-size:13px}
.tgp-tabel th{text-align:left;color:#7a5a44;font-weight:normal;font-size:11px;border-bottom:1px solid #d8c39a;padding:4px}
.tgp-tabel td{padding:4px;border-bottom:1px dashed #eadcc0}
.tgp-note{font-size:12px;color:#7a5a44}
.tgp-fejl{background:#fbe0e0;color:#a01c1c;border-radius:10px;padding:8px 12px;margin-bottom:8px}

#bs-skaerm{position:fixed;top:58px;left:50%;transform:translateX(-50%);z-index:60;width:min(470px,70vw);background:linear-gradient(#0f1a33,#070c18);color:#dfe9ff;border:2px solid #c9a04a;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.45);padding:6px 12px 8px;font-family:Georgia,serif}
#bs-skaerm[hidden]{display:none}
#bs-skaerm .tg-s-logo b{color:#8fb8ff}
#bs-skaerm .tg-s-bund button{background:#1d3a6e}
#bs-vindue{position:fixed;right:24px;top:80px;z-index:80;width:400px;max-height:calc(100vh - 120px);display:flex;flex-direction:column;background:#f2f6fc;border:2px solid #c9a04a;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.45);overflow:hidden;font-family:Georgia,serif}
#bs-vindue .tg-v-top{background:linear-gradient(#2c56a0,#1d3a6e)}
.bsx-intro{background:#e3ecf9;border:1px solid #9db4d8;border-radius:12px;padding:8px 10px;font-size:13px;color:#14284d;margin-bottom:10px}
.bsx-kort{display:flex;gap:10px;align-items:center;background:#fff;border:2px solid #9db4d8;border-radius:14px;padding:10px;margin-bottom:8px}
.bsx-ik{font-size:28px}
.bsx-tekst{flex:1;display:flex;flex-direction:column}
.bsx-tekst b{font-size:16px;color:#14284d}
.bsx-tekst small{font-size:11.5px;color:#4a5a78}
.bsx-kort button{background:linear-gradient(#3f7fd0,#1d3a6e);color:#fff;border:2px solid #c9a04a;border-radius:12px;padding:9px 12px;font-family:Georgia,serif;font-weight:bold;font-size:15px;cursor:pointer;white-space:nowrap}
.bsx-kort button:disabled{opacity:.6}
.bsx .tgx-billet{border-color:#6f93c9;background:#f8fbff}
.bsx .tgx-b-top{background:linear-gradient(#2c56a0,#1d3a6e);color:#cfe0ff}
.bsx .tgx-b-rejse span,.bsx .tgx-b-rejse b{color:#14284d}
.bsx-tavle td:first-child{padding-left:8px}
.bsp h4{color:#1d3a6e}
.bsp label{display:inline-flex;flex-direction:column;font-size:12px;margin:4px 8px 4px 0}
/* appen Transport er blå */
.tga-app{background:#eef3fb}
.tga-app .tga-top{background:linear-gradient(135deg,#3f7fd0,#1d3a6e 60%,#0e1d3c)}
.tga-modes{display:flex;gap:6px;padding:8px 10px 0;background:#1d3a6e}
.tga-modes button{flex:1;border:0;border-radius:12px 12px 0 0;padding:8px;font-family:Georgia,serif;font-size:15px;cursor:pointer;background:#2c4f8c;color:#cfe0ff}
.tga-modes button.valgt{background:#eef3fb;color:#14284d;font-weight:bold}
.tga-app .tgx-faner{background:#dfe8f6}
.tga-app .tgx-faner button{background:#cfdcf1;border-color:#9db4d8;color:#14284d}
.tga-app .tgx-faner button.valgt{background:#eef3fb}
.tga-app .tgx-trin,.tga-app .tgx-pris .ialt{color:#14284d}
.tga-app .tgx-trin span{background:#1d3a6e}
.tga-app .tgx-afg .valgt,.tga-app .tgx-v.valgt{background:#1d3a6e;border-color:#c9a04a}
.tga-app .tgx-koeb{background:linear-gradient(#3f7fd0,#1d3a6e)}
.tga-app .tgx-tom button{background:#1d3a6e}

.bs-stop{display:flex;align-items:center;gap:10px;margin-top:6px}
.bs-stop button{background:radial-gradient(#ff5a5a,#b0182a);color:#fff;border:3px solid #ffd166;border-radius:22px;padding:6px 18px;font-size:16px;font-weight:bold;font-family:Georgia,serif;cursor:pointer;box-shadow:0 0 10px rgba(255,60,60,.5)}
.bs-stop small{font-size:12px;color:#cfe0ff}
.bs-stop-lys{background:#b0182a;color:#fff;border-radius:10px;padding:4px 12px;font-weight:bold;animation:bsblink 1s infinite}
@keyframes bsblink{50%{opacity:.55}}
`;
  const st = document.createElement("style");
  st.id = "vera-express-css";
  st.textContent = css;
  document.head.appendChild(st);

  // til test og andre filer

  // ---------------------------------------------------------------
  //  📟 Billetkontrol for ansatte (ejeren + alle ansatte, fx Togkontrollør)
  // ---------------------------------------------------------------
  let kData = null, kFejl = "", kHenter = false;
  function gaesterIToget() {
    try { return Object.values(ANDRE_SPILLERE).filter(function (g) { return g.rumId === TOG_ID; }).map(function (g) { return g.navn; }); } catch (e) { return []; }
  }
  function aabnKontrol() {
    let v = document.getElementById("tg-kontrol");
    if (!v) {
      v = document.createElement("div"); v.id = "tg-kontrol";
      v.innerHTML = "<div class='tg-v-top'><b>📟 Billetkontrol</b><button class='tg-v-luk'>✕</button></div><div class='tg-k-krop'></div>";
      document.body.appendChild(v);
      v.querySelector(".tg-v-luk").addEventListener("click", function () { v.remove(); });
      v.addEventListener("click", function (e) {
        const b = e.target.closest("[data-tgk]");
        if (!b) return;
        if (b.dataset.tgk === "igen") hentKontrol();
        if (b.dataset.tgk === "af") afsaet(b.dataset.navn);
      });
    }
    hentKontrol();
  }
  function hentKontrol() {
    const navne = gaesterIToget();
    if (!online()) { kData = { gaester: navne.map(function (n) { return { navn: n }; }), offline: true }; tegnKontrol(); return; }
    kHenter = true; tegnKontrol();
    kald("hv_tog_kontrol", { p_navne: navne }).then(function (r) { kData = r; kFejl = ""; })
      .catch(function (e) { kFejl = manglerDb(e) ? DB_FEJL : e.message; })
      .finally(function () { kHenter = false; tegnKontrol(); });
  }
  function naesteSt() { if (!kData) return 1; return kData.fra != null ? kData.fra + 1 : (kData.st || 0) + 1; }
  function afsaet(navn) {
    if (!online() || !kData) return;
    kald("hv_tog_afsaet", { p_navn: navn, p_runde: kData.runde, p_st: naesteSt() })
      .then(function () { visToast("🎫 " + navn + " bliver sat af i " + stNavn(naesteSt() % 5) + "."); try { window.sig(figur, mig(), navn + ", du har ingen gyldig billet. Du skal af på næste station 🎫"); } catch (x) {} hentKontrol(); })
      .catch(function (e) { kFejl = e.message; tegnKontrol(); });
  }
  function tegnKontrol() {
    const v = document.getElementById("tg-kontrol");
    if (!v) return;
    const k = v.querySelector(".tg-k-krop");
    let h = "<p class='tg-k-hjaelp'>Gæsterne i toget lige nu. ✔ = gyldig billet til strækningen. Har en gæst ingen billet, kan du sætte gæsten af på næste station (" + esc(stNavn(naesteSt() % 5)) + ").</p>";
    if (kFejl) h += "<p class='tg-k-fejl'>" + esc(kFejl) + "</p>";
    const l = (kData && kData.gaester) || [];
    if (!l.length) h += "<p class='tg-k-tom'>" + (kHenter ? "Henter …" : "Der er ingen andre gæster i toget.") + "</p>";
    h += l.map(function (g) {
      let st, knap = "";
      if (kData.offline) st = "<span class='tg-k-graa'>kræver serveren</span>";
      else if (g.ejer) st = "<span class='tg-k-ok'>👑 Ejer</span>";
      else if (g.billet) st = "<span class='tg-k-ok'>✔ Vogn " + g.billet.vogn + " · plads " + g.billet.plads + " · til " + esc(stNavn(g.billet.til % 5)) + "</span>";
      else if (g.afsat) st = "<span class='tg-k-nej'>🚉 Sættes af</span>";
      else { st = "<span class='tg-k-nej'>✖ Ingen billet</span>"; knap = "<button data-tgk='af' data-navn='" + esc(g.navn) + "'>Sæt af</button>"; }
      return "<div class='tg-k-linje'><b>" + esc(g.navn) + (g.ansat && !g.ejer ? " 🛡" : "") + "</b>" + st + knap + "</div>";
    }).join("");
    h += "<button data-tgk='igen' class='tg-k-igen'>🔄 Tjek igen</button>";
    k.innerHTML = h;
  }

  // ---------------------------------------------------------------
  //  🎫 Det nye job: Togkontrollør (samme opsætning som Biograf medhjælper i js/vera-cinema.js)
  // ---------------------------------------------------------------
  const TK_SKILT = "togkontrol";
  const TK_JOB_KAN = ["🚂 Får 🛡-knappen med fanen 🚂 Vera Express (køreplan, billetter, WC)",
    "📟 Får knappen 📟 Kontrol i toget og tjekker passagerernes billetter",
    "🚉 Kan sætte gæster uden billet af på næste station",
    "🎫 Hjælper gæsterne med at finde deres vogn og plads",
    "💼 Får løn hver mandag som de andre ansatte"];
  vent(function () { return typeof SKILTE !== "undefined" && typeof ANSAT_SKILTE !== "undefined"; }, function () {
    if (!SKILTE.some(function (sk) { return sk.id === TK_SKILT; })) {
      let efter = SKILTE.findIndex(function (sk) { return sk.id === "festivalvagt"; });
      if (efter < 0) efter = SKILTE.findIndex(function (sk) { return sk.id === "biografhjaelper"; });
      if (efter < 0) efter = SKILTE.length - 1;
      SKILTE.splice(efter + 1, 0, { id: TK_SKILT, navn: "Togkontrollør", tekst: "Tjekker billetter i Vera Express og hjælper passagererne.",
        fil: "billeder/skilte/togkontrollor.png" });
    }
    if (ANSAT_SKILTE.indexOf(TK_SKILT) < 0) ANSAT_SKILTE.push(TK_SKILT);
    if (typeof JOB_KAN !== "undefined") JOB_KAN[TK_SKILT] = TK_JOB_KAN.concat(typeof PERSONALE_KAN !== "undefined" ? PERSONALE_KAN : []);
  });
  vent(function () { return typeof JOB_BESKRIVELSE !== "undefined" && typeof SKILTE !== "undefined"; }, function () {
    JOB_BESKRIVELSE[TK_SKILT] = "Som togkontrollør kører du med Vera Express og tjekker passagerernes billetter. Tryk 📟 Kontrol på skærmen i toget for at se, hvem der har billet. Gæster uden billet kan du sætte af på næste station. Du hjælper også gæsterne med at finde deres vogn og plads og holder øje med billetterne i fanen 🚂 Vera Express.";
    SKILTE.forEach(function (sk) { if (sk.id === TK_SKILT) sk.beskrivelse = JOB_BESKRIVELSE[TK_SKILT]; });
  });
  vent(function () { return typeof ROLLE_FANER !== "undefined" && typeof ROLLE_NAVN !== "undefined"; }, function () {
    function giv() {
      const fra = (ROLLE_FANER.staff || ["guide", "mitjob", "staffchat"]).filter(function (f) { return f !== "beskeder"; });
      if (!ROLLE_FANER[TK_SKILT]) ROLLE_FANER[TK_SKILT] = [];
      const l = ROLLE_FANER[TK_SKILT];
      fra.concat(["tog"]).forEach(function (f) { if (l.indexOf(f) < 0) l.push(f); });
      if (l.indexOf("guide") > 0) { l.splice(l.indexOf("guide"), 1); l.unshift("guide"); }
      ROLLE_NAVN[TK_SKILT] = "🛡️ Tog-panel";
    }
    giv();
    setInterval(giv, 2000);
  });
  vent(function () { return typeof ROLLE_GUIDE !== "undefined"; }, function () {
    ROLLE_GUIDE[TK_SKILT] = "Du er togkontrollør. Gå til Vera Station (stueetagen) og stig på toget – ansatte kommer altid ind. I toget trykker du 📟 Kontrol på skærmen øverst for at tjekke billetterne. I fanen 🚂 Vera Express ser du alle billetter.";
  });
  vent(function () { return typeof STAFF_RANG !== "undefined"; }, function () {
    if (STAFF_RANG.some(function (r) { return r[0] === TK_SKILT; })) return;
    const i = STAFF_RANG.findIndex(function (r) { return r[0] === "andet"; });
    STAFF_RANG.splice(i < 0 ? STAFF_RANG.length : i, 0, [TK_SKILT, "🎫 Togkontrollør"]);
  });
  vent(function () { return typeof VS_KATEGORIER !== "undefined"; }, function () {
    if (!VS_KATEGORIER.some(function (k) { return k[0] === TK_SKILT; })) VS_KATEGORIER.push([TK_SKILT, "🎫", "Togkontrollør"]);
    if (typeof JOB_KAN !== "undefined" && JOB_KAN[TK_SKILT] && JOB_KAN[TK_SKILT].indexOf("📅 Kan skrive sig på vagter i vagtskemaet") < 0) JOB_KAN[TK_SKILT].push("📅 Kan skrive sig på vagter i vagtskemaet");
  });

  // =================================================================
  //  🚌 VERA-BUSSEN
  //  Kører rundt: Hotel Vera → Vinterby → Vera Island → Mystik By → Vera By → hjem igen.
  //  Busstoppestedet ved hotellet ligger i stueetagen (navigatøren + elevatoren). I byerne går man
  //  ud ad stien i højre side af byen til stoppestedet. Chaufføren stempler billetten, når man stiger på,
  //  og kontrolløren går gennem bussen under turen. Billetter i appen Transport (fanen 🚌 Bus).
  // =================================================================
  const BUS_ID = "tg-bus", BUS_B = 16, BUS_D = 5, VH_BUS = 206;
  const BS_B = 20, BS_D = 6;
  const BS_PORT_X = 15;                          // porten forrest på stoppestedet i byerne (x 15-18) → byen
  const BY_BUS_X = 27, BY_BUS_Y = [10, 11];      // stien i byens højre side → stoppestedet
  const S_B = 0.78, BUS_CX = 9.16, BUS_Y = -1.35;
  const M_T = 1 / 0.77;                          // meter → felter
  const BUS_DOERE = [Math.floor(BUS_CX - 0.55 * M_T * S_B), Math.floor(BUS_CX + 3.3 * M_T * S_B)];   // midterdør, fordør
  const BUS_INDE = [7, 13];                      // dørene inde i bussen (y 0)
  const BUS_PRIS = { enkelt: 2, dag: 8 };
  function bsRum(i) { return "tg-bs-" + STATIONER[i % 5].id; }
  function bsNavn(i) { return i % 5 === 0 ? "Hotel Vera" : STATIONER[i % 5].navn; }
  function stopNr() { const r = rumId(); for (let i = 0; i < 5; i++) if (bsRum(i) === r) return i; return -1; }
  function iBussen() { return iRum(BUS_ID); }
  function iBusVerden() { return iBussen() || stopNr() >= 0; }

  // ---------- køreplan (samme regnestykke for alle, ud fra klokken) ----------
  let bcfg = { aktiv: true, start: Date.UTC(2026, 11, 1, 0, 0, 0), ombord: 60, rejse: 100, ophold: 40 };
  let busEjerStart = null;
  function bStart() { return busEjerStart != null ? busEjerStart : bcfg.start; }
  function bRundeL() { return (bcfg.ombord + 5 * bcfg.rejse + 4 * bcfg.ophold) * 1000; }
  function bRundeStart(r) { return bStart() + r * bRundeL(); }
  function bRundeNu(t) { return Math.floor(((t == null ? nu() : t) - bStart()) / bRundeL()); }
  function bAfgang(r, k) { return bRundeStart(r) + (bcfg.ombord + k * (bcfg.rejse + bcfg.ophold)) * 1000; }
  function bAnkomst(r, k) { return bRundeStart(r) + (bcfg.ombord + k * bcfg.rejse + (k - 1) * bcfg.ophold) * 1000; }
  function bFase(t) {
    t = t == null ? nu() : t;
    if (!bcfg.aktiv) return { type: "slukket", st: 0, runde: bRundeNu(t), doere: false };
    const r = bRundeNu(t);
    if (t < bAfgang(r, 0)) return { type: "holder", st: 0, runde: r, fra: bRundeStart(r), til: bAfgang(r, 0), doere: t < bAfgang(r, 0) - 6000 };
    for (let k = 0; k < 5; k++) {
      if (t < bAnkomst(r, k + 1)) return { type: "koerer", fra: k, til: k + 1, runde: r, t0: bAfgang(r, k), t1: bAnkomst(r, k + 1) };
      if (k < 4 && t < bAfgang(r, k + 1)) return { type: "holder", st: k + 1, runde: r, fra: bAnkomst(r, k + 1), til: bAfgang(r, k + 1), doere: t < bAfgang(r, k + 1) - 6000 };
    }
    return { type: "holder", st: 0, runde: r + 1, fra: t, til: t, doere: true };
  }
  function bStraekning(f) { return koer((nu() - f.t0) / 1000, (f.t1 - f.t0) / 1000); }
  function bNaeste(k, antal) {
    const ud = [];
    let r = Math.max(0, bRundeNu() - 1);
    while (ud.length < antal && r < bRundeNu() + 60) { const a = bAfgang(r, k); if (a - 6000 > nu()) ud.push({ runde: r, afgang: a }); r++; }
    return ud;
  }
  // 👑 ejeren kan køre med det samme (kun for hende selv)
  function busKoerNu(st) {
    if (!erEjer()) return;
    if (!bcfg.aktiv) { visToast("⏸ Bussen er slukket. Tænd den i Ejerpanel → 🚂 Vera Express → 🚌 Bus."); return; }
    st = Math.max(0, Math.min(4, st || 0));
    const R = Math.max(1, bRundeNu()), vent_ = Math.min(20, (st === 0 ? bcfg.ombord : bcfg.ophold) - 2);
    busEjerStart = nu() + vent_ * 1000 - R * bRundeL() - (bcfg.ombord + st * (bcfg.rejse + bcfg.ophold)) * 1000;
    visToast("👑 Bussen holder nu ved " + bsNavn(st) + " og kører om " + vent_ + " sek. (Kun for dig – de andre følger den normale køreplan.)");
    tegnBusSkaerm();
  }
  function busSpringFrem() {
    if (!erEjer()) return;
    const f = bFase(), L = bRundeL();
    if (busEjerStart == null) busEjerStart = bcfg.start;
    if (f.type === "koerer") {
      const k = f.til;
      busEjerStart = nu() + 3000 - f.runde * L - (bcfg.ombord + k * bcfg.rejse + (k - 1) * bcfg.ophold) * 1000;
      visToast("⏩ Vi er ved " + bsNavn(k) + " om 3 sek.");
    } else if (f.type === "holder") {
      const k = f.st;
      busEjerStart = nu() + 3000 - f.runde * L - (bcfg.ombord + k * (bcfg.rejse + bcfg.ophold)) * 1000;
      visToast("⏩ Bussen kører om 3 sek.");
    }
    tegnBusSkaerm();
  }
  function busNormal() { busEjerStart = null; visToast("🕒 Du følger nu bussens normale køreplan igen."); tegnBusSkaerm(); }

  // ---------- billetter ----------
  const BLOKAL = "mit-hotel-bus-";
  const BUS_DB_FEJL = "Bussen virker, når database-68-vera-bus.sql er kørt i Supabase.";
  let bdata = { mine: [], fejl: "" }, bHenter = null, bSidst = 0, busSnyd = null;
  function bLokal() { try { return JSON.parse(localStorage.getItem(BLOKAL + "billetter-" + mig()) || "[]"); } catch (e) { return []; } }
  function bLokalGem(l) { try { localStorage.setItem(BLOKAL + "billetter-" + mig(), JSON.stringify(l)); } catch (e) {} }
  try { const c = JSON.parse(localStorage.getItem(BLOKAL + "cfg") || "null"); if (c && c.rejse) bcfg = Object.assign(bcfg, c); } catch (e) {}
  function busHent(tving) {
    if (bHenter) return bHenter;
    if (!tving && Date.now() - bSidst < 2500) return Promise.resolve(bdata);
    if (!online()) { bdata.mine = bLokal(); bSidst = Date.now(); return Promise.resolve(bdata); }
    bHenter = kald("hv_bus_hent").then(function (r) {
      if (r && r.nu) tidForskel = r.nu - Date.now();
      if (r && r.cfg) bcfg = Object.assign({}, bcfg, r.cfg);
      bdata.mine = (r && r.mine) || []; bdata.fejl = ""; bSidst = Date.now();
      return bdata;
    }).catch(function (e) { bdata.fejl = manglerDb(e) ? BUS_DB_FEJL : e.message; return bdata; })
      .finally(function () { bHenter = null; });
    return bHenter;
  }
  setInterval(function () {
    if (iBusVerden() || busAppAaben() || document.getElementById("bs-vindue") || Date.now() - bSidst > 30000) busHent();
  }, 3000);
  function billetGyldig(b, runde) {
    if (b.type === "dag") return b.gyldig_til > nu();
    return b.stemplet_runde != null && +b.stemplet_runde === runde;
  }
  function busBilletNu(runde) { if (runde == null) runde = bFase().runde; return bdata.mine.find(function (b) { return billetGyldig(b, runde); }) || null; }
  function ubrugtEnkelt() { return bdata.mine.find(function (b) { return b.type === "enkelt" && !b.stemplet; }) || null; }
  function stempel(b, runde) {
    b.stemplet_runde = runde; b.stemplet = nu();
    if (!online()) { const l = bLokal(); l.forEach(function (x) { if (x.id === b.id) { x.stemplet_runde = runde; x.stemplet = b.stemplet; } }); bLokalGem(l); return; }
    kald("hv_bus_stempel", { p_id: b.id, p_runde: runde }).catch(function () {});
  }
  const bvalg = { fane: "koeb", fejl: "", koeber: false };
  function busKoeb(type) {
    bvalg.koeber = true; bvalg.fejl = ""; tegnBusSteder();
    let p;
    if (!online()) {
      const l = bLokal();
      if (type === "enkelt" && l.filter(function (x) { return x.type === "enkelt" && !x.stemplet; }).length >= 5) p = Promise.reject(new Error("Du har allerede 5 ubrugte enkeltbilletter."));
      else {
        l.push({ id: Date.now(), type: type, pris: erEjer() ? 0 : BUS_PRIS[type], kode: Math.random().toString(16).slice(2, 8).toUpperCase(), koebt: nu(),
          gyldig_til: type === "dag" ? nu() + 24 * 3600000 : null, stemplet_runde: null, stemplet: null });
        bLokalGem(l); p = Promise.resolve({});
      }
    } else p = kald("hv_bus_koeb", { p_type: type }).then(function (r) {
      if (r && typeof saetPenge === "function") { try { saetPenge({ glimt: r.glimt, stella: r.stella }, false); } catch (x) {} }
      return r;
    });
    p.then(function () { return busHent(true); }).then(function () {
      bvalg.koeber = false; bvalg.fane = "mine";
      visToast(type === "dag" ? "🎫 Dagsbillet købt! Kør så meget du vil de næste 24 timer." : "🎫 Enkeltbillet købt! Chaufføren stempler den, når du stiger på.");
      tegnBusSteder();
    }).catch(function (e) { bvalg.koeber = false; bvalg.fejl = manglerDb(e) ? BUS_DB_FEJL : e.message; tegnBusSteder(); });
  }

  // ---------- rummene ----------
  function busMoebler() {
    const l = [], s = function (t, x, y, r, e) { l.push(Object.assign({ type: t, x: x, y: y, retning: r == null ? 1 : r, spejlet: false }, e || {})); };
    [0, 1, 2, 3, 4].forEach(function (y) { s("bus-saede", 0, y); });                 // bagerste bænk (5 sæder)
    [2, 4].forEach(function (x) { [0, 1, 3, 4].forEach(function (y) { s("bus-saede", x, y); }); });
    [3, 4].forEach(function (y) { s("bus-saede", 6, y); s("bus-saede", 8, y); });     // ved midterdøren er der plads til barnevogne
    [9, 11].forEach(function (x) { [0, 1].forEach(function (y) { s("bus-saede", x, y); }); });
    [10, 12].forEach(function (x) { [3, 4].forEach(function (y) { s("bus-saede", x, y); }); });
    s("bus-stempel", 8, 0, 0); s("bus-stempel", 14, 0, 0);
    s("bus-foerersaede", 14, 4, 1, { busFoerer: true });
    s("bus-instrument", 15, 4, 1);
    return l;
  }
  function bsMoebler(i) {
    const tema = STATIONER[i].tema, l = [];
    const s = function (t, x, y, r, e) { l.push(Object.assign({ type: t, x: x, y: y, retning: r || 0 }, e || {})); };
    s("bus-skilt", 15, 1); s("bus-laeskur", 2, 1); s("tg-billetautomat", 6, 1);
    s("tg-lygte", 1, 0); s("tg-lygte", 19, 0); s("tg-baenk", 9, 3);
    const pynt = {
      hotel: ["real-plante", "iv-paraplystativ", "real-palme", "iv-kufferter"],
      vinter: ["jul-trae-sne", "jul-snemand", "jul-lanterne", "jul-snedrive"],
      island: ["real-palme", "iv-palme", "cafe-plante", "real-palme"],
      mystik: ["iv-lanterne", "ev-graeskar", "iv-kandelaber", "jul-lanterne"],
      by: ["iv-plantekasse", "real-plante", "iv-standur", "iv-plantekasse"],
    }[tema];
    (i === 0 ? [1, 5, 12, 17] : [1, 5, 12, 13]).forEach(function (x, n) { s(pynt[n], x, 5); });
    if (i > 0) s("tb-port", BS_PORT_X, BS_D - 1, 0, { tbPort: true, bsPort: true });
    return l;
  }
  function erBusRum(id) { return id === "tg-bus" || /^tg-bs-/.test(id || ""); }
  function busFast(id) {
    if (id === BUS_ID) return busMoebler();
    for (let i = 0; i < 5; i++) if (bsRum(i) === id) return bsMoebler(i);
    return null;
  }
  function iBusPort(x, y) { return stopNr() > 0 && y === BS_D - 1 && x >= BS_PORT_X && x < BS_PORT_X + 4; }
  function iByBus(x, y) { return iBy() && x === BY_BUS_X && BY_BUS_Y.indexOf(y) >= 0; }

  // ---------- tegning: stoppestedet ----------
  function busForskydning(i) {
    const f = bFase();
    if (f.type === "slukket") return i === 0 ? 0 : null;
    if (f.type === "holder") return f.st === i ? 0 : null;
    const s = (nu() - f.t0) / 1000, rest = (f.t1 - nu()) / 1000;
    if (f.fra === i && s < 22) return 70 * Math.pow(s / 22, 2);
    if (f.til % 5 === i && rest < 22) { const r = rest / 22; return -80 * r * r; }
    return null;
  }
  function tegnBusUdefra(i, tid) {
    const dx = busForskydning(i);
    if (dx === null) return;
    const K = KULISSER["busk-bus"], img = hentBillede(MAPPE + "busk-bus.webp?r=1");
    if (!K || !billedeKlar(img)) return;
    const f = bFase(), aaben = f.type === "holder" && f.st === i && f.doere;
    const ryst = f.type === "koerer" ? Math.sin(tid * 0.04) * 0.7 : 0;
    const M = K.maerker[0] || {}, k = 0.5 * S_B;
    // bussen lægges, så fordøren (mærket i 3D-billedet, ved jorden) står ud for fordøren på fortovet
    const P = punkt(BUS_CX + dx + 3.3 * M_T * S_B, BUS_Y + 1.22 * M_T * S_B);
    const sx = P.x - (M.doer1 ? M.doer1[0] : K.origo[0][0]) * k, sy = P.y - (M.doer1 ? M.doer1[1] : K.origo[0][1]) * k + ryst;
    // skygge under bussen
    ctx.save(); ctx.globalAlpha = 0.25;
    polygon(ctx, [punkt(BUS_CX + dx - 4.6, BUS_Y - 1.3), punkt(BUS_CX + dx + 4.6, BUS_Y - 1.3), punkt(BUS_CX + dx + 4.6, BUS_Y + 1.4), punkt(BUS_CX + dx - 4.6, BUS_Y + 1.4)], "#000");
    ctx.restore();
    ctx.drawImage(img, sx, sy, img.naturalWidth * k, img.naturalHeight * k);
    // åbne døre: mørk åbning med lys indefra
    if (aaben) ["doer1", "doer2"].forEach(function (n) {
      if (!M[n]) return;
      const d = { x: sx + M[n][0] * k, y: sy + M[n][1] * k - 0.4 * 76 * S_B };
      const hb = { x: 30 * S_B, y: 15 * S_B }, H = 2.3 * 76 * S_B;
      const gr = ctx.createLinearGradient(d.x, d.y - H, d.x, d.y);
      gr.addColorStop(0, "#3a4566"); gr.addColorStop(0.6, "#7d88a6"); gr.addColorStop(1, "#c9c2b0");
      polygon(ctx, [{ x: d.x - hb.x, y: d.y - hb.y }, { x: d.x + hb.x, y: d.y + hb.y }, { x: d.x + hb.x, y: d.y + hb.y - H }, { x: d.x - hb.x, y: d.y - hb.y - H }], gr);
      polygon(ctx, [{ x: d.x - hb.x * 0.6, y: d.y - hb.y * 0.6 - 3 }, { x: d.x + hb.x * 0.6, y: d.y + hb.y * 0.6 - 3 }, { x: d.x + hb.x * 0.6, y: d.y + hb.y * 0.6 - H * 0.8 }, { x: d.x - hb.x * 0.6, y: d.y - hb.y * 0.6 - H * 0.8 }], "rgba(255,236,190,0.35)");
      ctx.strokeStyle = "#c9a04a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(d.x - hb.x, d.y - hb.y - H); ctx.lineTo(d.x - hb.x, d.y - hb.y); ctx.moveTo(d.x + hb.x, d.y + hb.y - H); ctx.lineTo(d.x + hb.x, d.y + hb.y); ctx.stroke();
    });
    // linjeskiltet på siden: hvor bussen kører hen
    if (M.tl && M.tr && M.bl) {
      const R = { tl: { x: sx + M.tl[0] * k, y: sy + M.tl[1] * k }, ux: { x: (M.tr[0] - M.tl[0]) * k, y: (M.tr[1] - M.tl[1]) * k }, vy: { x: (M.bl[0] - M.tl[0]) * k, y: (M.bl[1] - M.tl[1]) * k } };
      const til = f.type === "koerer" ? f.til : f.type === "holder" ? f.st + 1 : 1;
      iTavle(R, 200, 24, function () {
        ctx.fillStyle = "#ffb347"; ctx.font = "bold 15px 'Courier New', monospace"; ctx.textBaseline = "middle";
        ctx.fillText("1  " + bsNavn(til).toUpperCase(), 6, 13);
      });
    }
  }
  function tegnBsVaegge() {
    const i = stopNr(), st = STATIONER[i], L = lavLand(st.tema), tid = performance.now();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const gr = ctx.createLinearGradient(0, 0, 0, laerred.height);
    gr.addColorStop(0, L.himmel[0]); gr.addColorStop(0.7, L.himmel[1]); gr.addColorStop(1, L.himmel[1]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, laerred.width, laerred.height);
    ctx.restore();
    ctx.save();
    const p = punkt(-8, -8);
    ctx.transform(1, 0.5, 0, 1, p.x, p.y); ctx.scale(1.6, 1.6);
    tegnUdsigt(ctx, -100, -420, (BS_B + 16) * 48 / 1.6, 30, -40, { tema: st.tema, fart: 0, sti: 3000 + i * 4000, station: -1 }, tid);
    ctx.restore();
    const jord = { hotel: "#8f8a52", vinter: "#eef3f7", island: "#e2cc92", mystik: "#2a1e36", by: "#5d5650" }[st.tema];
    polygon(ctx, [punkt(-8, -8), punkt(BS_B + 8, -8), punkt(BS_B + 8, -4), punkt(-8, -4)], jord);
    // vejen
    const Z = 10;
    const ned = function (q) { return { x: q.x, y: q.y + Z }; };
    const asfalt = st.tema === "vinter" ? "#6f7378" : st.tema === "mystik" ? "#2b2731" : "#4a4744";
    polygon(ctx, [ned(punkt(-8, -4)), ned(punkt(BS_B + 8, -4)), ned(punkt(BS_B + 8, 0)), ned(punkt(-8, 0))], asfalt);
    for (let x = -8; x < BS_B + 8; x += 2.2) polygon(ctx, [ned(punkt(x, -3.95)), ned(punkt(x + 1.2, -3.95)), ned(punkt(x + 1.2, -3.8)), ned(punkt(x, -3.8))], "#e9e2cf");
    // busbane-felt (gult) ved stoppestedet
    polygon(ctx, [ned(punkt(2, -0.25)), ned(punkt(17, -0.25)), ned(punkt(17, -0.12)), ned(punkt(2, -0.12))], "#f0c54a");
    ctx.fillStyle = "#f0c54a"; ctx.font = "bold 18px Georgia, serif"; ctx.textAlign = "center";
    ctx.save(); const q = ned(punkt(16, -1.4)); ctx.translate(q.x, q.y); ctx.transform(1, 0.5, -1, 0.5, 0, 0); ctx.fillText("BUS", 0, 0); ctx.restore();
    ctx.textAlign = "start";
    if (st.tema === "vinter") for (let x = -8; x < BS_B + 8; x += 0.5) polygon(ctx, [ned(punkt(x, -0.5)), ned(punkt(x + 0.5, -0.5)), ned(punkt(x + 0.5, -0.05)), ned(punkt(x, -0.05))], "rgba(255,255,255," + (0.5 + ((x * 7) % 3) * 0.12) + ")");
    // kantstenen
    polygon(ctx, [punkt(-8, 0), punkt(BS_B + 8, 0), ned(punkt(BS_B + 8, 0)), ned(punkt(-8, 0))], "#a49c92");
    tegnBusUdefra(i, tid);
    // venstre side: hotellets facade (ved hotellet) eller en lav mur med hæk
    const vh = i === 0 ? 230 : 70;
    for (let y = 0; y < BS_D; y++) pixelVaeg(punkt(0, y + 1), punkt(0, y), vh, true);
    ctx.save(); vægTransform(0, true);
    if (i === 0) {
      ctx.fillStyle = "#6e1c2a"; ctx.fillRect(0, -vh, BS_D * 48, vh);
      for (let n = 0; n < 3; n++) {
        const u = 28 + n * 92;
        ctx.fillStyle = "#c9a04a"; ctx.fillRect(u - 3, -186, 58, 96);
        const g2 = ctx.createLinearGradient(0, -183, 0, -93); g2.addColorStop(0, "#ffe6ad"); g2.addColorStop(1, "#d79a52");
        ctx.fillStyle = g2; ctx.fillRect(u, -183, 52, 90);
        ctx.fillStyle = "rgba(91,18,32,0.55)"; ctx.fillRect(u + 24, -183, 3, 90); ctx.fillRect(u, -140, 52, 3);
      }
      ctx.fillStyle = "#c9a04a"; ctx.fillRect(0, -vh, BS_D * 48, 6); ctx.fillRect(0, -62, BS_D * 48, 4);
      ctx.fillStyle = "#4b1620"; ctx.fillRect(0, -58, BS_D * 48, 58);
      ctx.fillStyle = "#1d3a6e"; ctx.fillRect(BS_D * 48 - 150, -vh + 14, 130, 32);
      ctx.strokeStyle = "#c9a04a"; ctx.lineWidth = 2; ctx.strokeRect(BS_D * 48 - 150, -vh + 14, 130, 32);
      ctx.save(); ctx.translate(BS_D * 48 - 85, -vh + 31); ctx.scale(-1, 1);       // væggen er spejlet – vend teksten
      ctx.fillStyle = "#fbefd2"; ctx.font = "bold 15px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("VERA BUS 🚌", 0, 0); ctx.restore(); ctx.textAlign = "start";
    } else {
      ctx.fillStyle = "#9c8f80"; ctx.fillRect(0, -vh, BS_D * 48, vh);
      for (let u = 0; u < BS_D * 48; u += 24) for (let v = -vh; v < 0; v += 12) { ctx.fillStyle = ((u / 24 + v / 12) & 1) ? "#8f8274" : "#a69a8b"; ctx.fillRect(u + ((v / 12) & 1 ? 12 : 0), v, 23, 11); }
      const hk = { vinter: "#e8eef3", island: "#4f8f3a", mystik: "#3a2a50", by: "#3f6b34" }[st.tema];
      for (let u = 0; u < BS_D * 48; u += 9) { ctx.fillStyle = hk; ctx.beginPath(); ctx.arc(u + 4, -vh - 4, 9, 0, 7); ctx.fill(); }
    }
    ctx.restore();
  }
  function tegnBsGulv() {
    const i = stopNr(), tema = STATIONER[i].tema;
    const F = { hotel: ["#cbbfae", "#c4b7a5", "#b3a593"], vinter: ["#f3f6f9", "#eaf0f4", "#d5dee6"], island: ["#e8d8b4", "#e0cfa9", "#c9b48a"],
      mystik: ["#4a3d56", "#453951", "#33293f"], by: ["#aca59f", "#a49d97", "#8e8781"] }[tema];
    polygon(ctx, [punkt(0, BS_D), punkt(BS_B, BS_D), punkt(BS_B, BS_D + 12), punkt(0, BS_D + 12)], F[2]);
    if (i > 0) {
      const S = BY_FARVER[tema].sti;
      for (let x = BS_PORT_X; x < BS_PORT_X + 4; x++) for (let y = BS_D - 1; y < BS_D + 12; y++)
        polygon(ctx, [punkt(x, y), punkt(x + 1, y), punkt(x + 1, y + 1), punkt(x, y + 1)], (x + y) % 3 ? S[0] : S[1], S[2]);
    }
    ctx.lineWidth = 0.5;
    for (let x = 0; x < BS_B; x++) for (let y = 0; y < BS_D; y++) {
      if (i > 0 && y === BS_D - 1 && x >= BS_PORT_X && x < BS_PORT_X + 4) continue;
      polygon(ctx, [punkt(x, y), punkt(x + 1, y), punkt(x + 1, y + 1), punkt(x, y + 1)], (x * 3 + y * 5) % 4 < 2 ? F[0] : F[1], F[2]);
    }
    polygon(ctx, [punkt(0, 0), punkt(BS_B, 0), punkt(BS_B, 0.18), punkt(0, 0.18)], "#ece7df");
    // ledelinjer (riller) hen til dørene
    BUS_DOERE.forEach(function (x, n) {
      polygon(ctx, [punkt(x + 0.08, 0.25), punkt(x + 0.92, 0.25), punkt(x + 0.92, 0.95), punkt(x + 0.08, 0.95)], "#e8c547");
      for (let r = 0; r < 4; r++) polygon(ctx, [punkt(x + 0.18 + r * 0.2, 0.32), punkt(x + 0.26 + r * 0.2, 0.32), punkt(x + 0.26 + r * 0.2, 0.88), punkt(x + 0.18 + r * 0.2, 0.88)], "#c9a332");
      const q = punkt(x + 0.5, 1.25);
      ctx.fillStyle = "#1d3a6e"; ctx.font = "bold 9px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(n ? "FORDØR" : "MIDTERDØR", q.x, q.y); ctx.textAlign = "start";
    });
  }
  function tegnBusSkilt(m) {
    const R = tavleRamme(m);
    if (!R) return;
    const i = stopNr() >= 0 ? stopNr() : byNr(), W = 120, H = 150;
    const linjer = bcfg.aktiv ? bNaeste(i < 0 ? 0 : i, 4) : [];
    iTavle(R, W, H, function () {
      ctx.fillStyle = "#fbf4e4"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#1d3a6e"; ctx.fillRect(0, 0, W, 26);
      ctx.fillStyle = "#fbefd2"; ctx.font = "bold 13px Georgia, serif"; ctx.textBaseline = "middle"; ctx.textAlign = "center";
      ctx.fillText("LINJE 1", W / 2, 13);
      ctx.fillStyle = "#1d3a6e"; ctx.font = "bold 11px Georgia, serif";
      ctx.fillText(bsNavn(i < 0 ? 0 : i).toUpperCase(), W / 2, 38);
      ctx.textAlign = "start"; ctx.font = "bold 12px 'Courier New', monospace";
      if (!linjer.length) { ctx.fillStyle = "#b0182a"; ctx.fillText("Ingen busser", 8, 70); }
      linjer.forEach(function (a, n) {
        ctx.fillStyle = n === 0 ? "#b0182a" : "#2a2420";
        ctx.fillText(kl(a.afgang), 8, 62 + n * 22);
        ctx.font = "10px Georgia, serif"; ctx.fillText("→ " + bsNavn((i < 0 ? 0 : i) + 1).slice(0, 9), 52, 62 + n * 22); ctx.font = "bold 12px 'Courier New', monospace";
      });
    });
  }

  // ---------- tegning: bussen indefra ----------
  function busUdsigt() {
    const f = bFase();
    if (f.type === "koerer") { const s = bStraekning(f); return { tema: STATIONER[f.til % 5].tema, fart: s.fart, sti: (f.runde * 5 + f.fra) * 6000 + s.x * 6000, station: -1 }; }
    return { tema: STATIONER[f.st % 5].tema, fart: 0, sti: (f.runde * 5 + (f.st || 5)) * 6000, station: -1 };
  }
  function tegnBusVaegge() {
    const tid = performance.now(), info = busUdsigt(), f = bFase(), vh = VH_BUS;
    const aaben = f.type === "holder" && f.doere;
    ctx.save(); vægTransform(0, false);
    // væggen: blå nederst, creme øverst, guldlister
    ctx.fillStyle = "#efe6d2"; ctx.fillRect(0, -vh, BUS_B * 48, vh);
    ctx.fillStyle = "#1d2d50"; ctx.fillRect(0, -66, BUS_B * 48, 66);
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(0, -68, BUS_B * 48, 3); ctx.fillRect(0, -vh, BUS_B * 48, 4);
    ctx.fillStyle = "#e3d6ba"; ctx.fillRect(0, -vh + 4, BUS_B * 48, 22);
    // vinduerne
    const vind = [[0.15, 1.85], [2.15, 3.85], [4.15, 5.85], [8.15, 9.85], [10.15, 11.85], [14.15, 15.85]];
    vind.forEach(function (w) {
      const u0 = w[0] * 48, u1 = w[1] * 48, v0 = -172, v1 = -78;
      ctx.save(); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(u0, v0, u1 - u0, v1 - v0, 10) : ctx.rect(u0, v0, u1 - u0, v1 - v0); ctx.clip();
      tegnUdsigt(ctx, u0, v0, u1, v1, -116, info, tid);
      const gl = ctx.createLinearGradient(u0, v0, u1, v1);
      gl.addColorStop(0, "rgba(255,255,255,0.12)"); gl.addColorStop(0.5, "rgba(255,255,255,0)"); gl.addColorStop(1, "rgba(255,255,255,0.05)");
      ctx.fillStyle = gl; ctx.fillRect(u0, v0, u1 - u0, v1 - v0);
      ctx.restore();
      ctx.strokeStyle = "#2a2a2e"; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(u0, v0, u1 - u0, v1 - v0, 10) : ctx.rect(u0, v0, u1 - u0, v1 - v0); ctx.stroke();
      ctx.strokeStyle = "#c9a04a"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = "#2a2a2e"; ctx.fillRect(u0, -128, u1 - u0, 3);         // vinduets tværliste
      // STOP-knap under vinduet
      ctx.fillStyle = "#1d2d50"; ctx.fillRect((u0 + u1) / 2 - 7, -60, 14, 10);
      ctx.fillStyle = "#d63a3a"; ctx.beginPath(); ctx.arc((u0 + u1) / 2, -55, 3.5, 0, 7); ctx.fill();
    });
    // dørene (dobbelte glasdøre, glider til siden når bussen holder)
    BUS_INDE.forEach(function (x) {
      const u0 = x * 48 + 2, u1 = x * 48 + 46, v0 = -186, v1 = 0;
      ctx.save(); ctx.beginPath(); ctx.rect(u0, v0, u1 - u0, v1 - v0); ctx.clip();
      if (aaben) {
        tegnUdsigt(ctx, u0, v0, u1, v1, -120, Object.assign({}, info, { fart: 0 }), tid);
        ctx.fillStyle = "#b8ac9c"; ctx.fillRect(u0, -40, u1 - u0, 40);
        ctx.fillStyle = "#ece7df"; ctx.fillRect(u0, -42, u1 - u0, 4);
      } else {
        tegnUdsigt(ctx, u0, v0, u1, v1, -120, info, tid);
        ctx.fillStyle = "rgba(30,40,70,0.35)"; ctx.fillRect(u0, v0, u1 - u0, v1 - v0);
      }
      ctx.restore();
      const aab = aaben ? 18 : 0;
      ctx.fillStyle = "rgba(170,200,230,0.25)";
      ctx.fillRect(u0 - aab, v0, 22, v1 - v0); ctx.fillRect(u0 + 22 + aab, v0, 22, v1 - v0);
      ctx.strokeStyle = "#c9a04a"; ctx.lineWidth = 2;
      ctx.strokeRect(u0 - aab, v0, 22, v1 - v0); ctx.strokeRect(u0 + 22 + aab, v0, 22, v1 - v0);
      ctx.strokeStyle = "#2a2a2e"; ctx.lineWidth = 4; ctx.strokeRect(u0 - 2, v0 - 2, u1 - u0 + 4, v1 - v0 + 2);
      // lys over døren: grøn når den er åben
      ctx.fillStyle = aaben ? "#3bff7a" : "#5a2a2a"; ctx.beginPath(); ctx.arc((u0 + u1) / 2, -194, 4, 0, 7); ctx.fill();
    });
    // LED-skærmen: næste stop
    const u = 9 * 48, w = 4 * 48;
    ctx.fillStyle = "#0b0d12"; ctx.fillRect(u, -vh + 6, w, 20);
    ctx.strokeStyle = "#c9a04a"; ctx.lineWidth = 1.5; ctx.strokeRect(u, -vh + 6, w, 20);
    ctx.fillStyle = "#ffb347"; ctx.font = "bold 11px 'Courier New', monospace"; ctx.textBaseline = "middle";
    const tekst = f.type === "koerer" ? "NÆSTE STOP: " + bsNavn(f.til).toUpperCase() : f.type === "holder" ? bsNavn(f.st).toUpperCase() + (f.st === 0 && f.runde > 0 ? " · ENDESTATION" : "") : "VERA BUS";
    ctx.save(); ctx.beginPath(); ctx.rect(u + 2, -vh + 6, w - 48, 20); ctx.clip();
    const tw = ctx.measureText(tekst).width;
    ctx.fillText(tekst, tw > w - 56 ? u + w - 48 - ((tid / 25) % (tw + w - 48)) : u + 6, -vh + 16.5);
    ctx.restore();
    ctx.fillStyle = "#ffd166"; ctx.textAlign = "right"; ctx.fillText(kl(nu()), u + w - 4, -vh + 16.5); ctx.textAlign = "start";
    if (f.type === "koerer" && stopTrykket({ runde: f.runde, st: f.til })) {
      ctx.fillStyle = "#b0182a"; ctx.fillRect(u - 70, -vh + 6, 62, 20);
      ctx.fillStyle = (Math.floor(tid / 500) % 2) ? "#ffdede" : "#ff5a5a"; ctx.font = "bold 12px 'Courier New', monospace"; ctx.fillText("STOPPER", u - 66, -vh + 16.5);
    }
    // gul gelænderstang langs loftet
    ctx.fillStyle = "#e3b23c"; ctx.fillRect(0, -vh + 32, BUS_B * 48, 3);
    ctx.restore();
    // bagvæggen med bagruden
    ctx.save(); vægTransform(0, true);
    ctx.fillStyle = "#efe6d2"; ctx.fillRect(0, -vh, BUS_D * 48, vh);
    ctx.fillStyle = "#1d2d50"; ctx.fillRect(0, -66, BUS_D * 48, 66);
    ctx.fillStyle = "#c9a04a"; ctx.fillRect(0, -68, BUS_D * 48, 3); ctx.fillRect(0, -vh, BUS_D * 48, 4);
    ctx.save(); ctx.beginPath(); ctx.rect(30, -180, 180, 96); ctx.clip();
    tegnUdsigt(ctx, 30, -180, 210, -84, -116, Object.assign({}, info, { sti: 0 }), tid);
    ctx.restore();
    ctx.strokeStyle = "#2a2a2e"; ctx.lineWidth = 6; ctx.strokeRect(30, -180, 180, 96);
    ctx.restore();
  }
  function tegnBusGulv() {
    ctx.lineWidth = 0.5;
    for (let x = 0; x < BUS_B; x++) for (let y = 0; y < BUS_D; y++) {
      const gang = y === 2;
      polygon(ctx, [punkt(x, y), punkt(x + 1, y), punkt(x + 1, y + 1), punkt(x, y + 1)], gang ? ((x & 1) ? "#565c72" : "#525870") : ((x + y) & 1 ? "#3b4256" : "#373e52"), "#2c3244");
    }
    // prikker i gummigulvet
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    for (let x = 0; x < BUS_B; x += 0.5) for (let y = 0; y < BUS_D; y += 0.5) { const q = punkt(x + 0.25, y + 0.25); ctx.fillRect(q.x, q.y, 1.5, 1); }
    BUS_INDE.forEach(function (x) {
      polygon(ctx, [punkt(x, 0), punkt(x + 1, 0), punkt(x + 1, 1), punkt(x, 1)], "rgba(232,197,71,0.18)");
      polygon(ctx, [punkt(x, 0.9), punkt(x + 1, 0.9), punkt(x + 1, 1), punkt(x, 1)], "#e8c547");
      polygon(ctx, [punkt(x, 0), punkt(x + 0.08, 0), punkt(x + 0.08, 1), punkt(x, 1)], "#e8c547");
      polygon(ctx, [punkt(x + 0.92, 0), punkt(x + 1, 0), punkt(x + 1, 1), punkt(x + 0.92, 1)], "#e8c547");
    });
    // barnevognsplads ved midterdøren
    const q = punkt(7.5, 3.5);
    ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.font = "bold 16px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("♿ 👶", q.x, q.y); ctx.textAlign = "start";
  }
  // gule stænger at holde fast i
  function busStaenger(ting) {
    [[1.95, 1.95], [5.95, 1.95], [9.95, 1.95], [3.95, 3.05], [7.95, 3.05], [11.95, 3.05]].forEach(function (s) {
      ting.push({ dybde: s[0] + s[1] - 0.2, tegn: function () {
        const a = punkt(s[0], s[1]);
        ctx.strokeStyle = "#c9932c"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x, a.y - VH_BUS + 32); ctx.stroke();
        ctx.strokeStyle = "#f6d27a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(a.x - 1, a.y); ctx.lineTo(a.x - 1, a.y - VH_BUS + 32); ctx.stroke();
        ctx.fillStyle = "#d63a3a"; ctx.fillRect(a.x - 3, a.y - 92, 6, 7);
      } });
    });
  }

  // ---------- chaufføren og kontrolløren (blå uniform + kasket) ----------
  const BLAA = { skjorte: "#1d3a6e", underdel: "#1a2033", sko: "#111317" };
  const BUS_VALG = [
    { type: "dreng", farver: { dreng: BLAA }, ting: { dreng: {} } },
    { type: "pige", farver: { pige: BLAA }, ting: { pige: {} } }
  ];
  const CHAUF = { navn: "🚌 Chauffør", valg: BUS_VALG[0], x: 14, y: 4, retning: "ned-hoejre", rute: [], trin: 0, sidder: true, saede: null };
  const BKONTROL = { navn: "🎫 Buskontrollør", valg: BUS_VALG[1], x: 1, y: 2, retning: "ned-hoejre", rute: [], trin: 0, sidder: false };
  function chauffoerSiger(t) { try { window.sig(CHAUF, CHAUF.navn, t); } catch (e) {} }
  function tegnBusKasket(g) {
    const r = { "ned": 0, "ned-venstre": 0, "venstre": 3, "ned-hoejre": 1, "hoejre": 1, "op-hoejre": 2, "op": 2, "op-venstre": 3 }[g.retning] || 0;
    const im = hentBillede("billeder/tog/bus-kasket-" + r + ".png?r=1");
    if (!billedeKlar(im)) return;
    const h = hovedPaa(g), s = 0.5 * KASKET_S;
    const ned = g.sidder && g.saede ? (MOEBEL_TYPER[g.saede.type].saede || 0) - 10 : 0;
    ctx.drawImage(im, Math.round(h.x + KASKET_DX - im.naturalWidth * s / 2), Math.round(h.y + KASKET_DY + ned - im.naturalHeight * s), im.naturalWidth * s, im.naturalHeight * s);
  }
  let bKontrolTjek = "";
  function bKontrolSted() {
    const f = bFase();
    if (f.type !== "koerer") return null;
    const lang = f.t1 - f.t0, start = f.t0 + 8000, slut = f.t1 - Math.min(25000, lang * 0.25);
    const frem = (f.runde * 5 + f.fra) % 2 === 0;
    const a = Math.max(0, Math.min(1, (nu() - start) / (slut - start)));
    return { x: frem ? 0.8 + a * 11.5 : 12.3 - a * 11.5, frem: frem, gaar: a > 0 && a < 1, f: f };
  }
  function busKontrolTing(ting) {
    const k = bKontrolSted();
    if (!k) return;
    BKONTROL.x = k.x - 0.5; BKONTROL.y = 2;
    BKONTROL.valg = BUS_VALG[(k.f.runde + 1) % 2];
    BKONTROL.retning = k.gaar ? (k.frem ? "ned-hoejre" : "op-venstre") : "ned";
    BKONTROL.rute = k.gaar ? [{ x: BKONTROL.x, y: 2 }] : [];
    BKONTROL.trin = k.x * 2.2;
    if (k.gaar) {
      const fe = figurFelt(), noegle = k.f.runde + ":" + k.f.fra;
      if (bKontrolTjek !== noegle && Math.abs(fe.x + 0.5 - k.x) < 1.3) { bKontrolTjek = noegle; busBilletKontrol(k.f); }
    }
    ting.push({ dybde: BKONTROL.x + BKONTROL.y + 0.1, tegn: function () { try { tegnHalGaest(BKONTROL); tegnBusKasket(BKONTROL); } catch (e) {} } });
  }
  function bKontrolSiger(t) { try { window.sig(BKONTROL, BKONTROL.navn, t); } catch (e) {} }
  function busBilletKontrol(f) {
    bKontrolSiger("Billetkontrol 🎫 Må jeg se din billet?");
    setTimeout(function () {
      if (!iBussen()) return;
      if (erEjer()) { bKontrolSiger("God tur, direktør 👑"); piip(true); return; }
      if (erPersonale()) { bKontrolSiger("Hej kollega! 🛡"); piip(true); return; }
      const b = busBilletNu(f.runde);
      if (b) {
        piip(true);
        bKontrolSiger(b.type === "dag" ? "Dagsbillet – fint! God tur 😊" : "Stemplet og gyldig. God tur 😊");
        visScan(true, b.type === "dag" ? "Dagsbillet gyldig til kl. " + kl(b.gyldig_til) : "Enkeltbillet stemplet på denne tur", "Billetkontrol OK");
        return;
      }
      piip(false);
      busSnyd = { runde: f.runde, st: f.til };
      bKontrolSiger("Du har ingen gyldig billet. Du skal af ved næste stop: " + bsNavn(f.til) + ".");
      visScan(false, "Du har ingen gyldig busbillet. Du bliver sat af ved næste stop: " + bsNavn(f.til) + ".", "Billetkontrol");
    }, 1400);
  }
  function busTing(ting) {
    if (iBussen()) {
      busStaenger(ting);
      const fs = moeblerIRummet.find(function (m) { return m.busFoerer; });
      if (fs) {
        CHAUF.saede = fs; CHAUF.x = fs.x; CHAUF.y = fs.y;
        CHAUF.valg = BUS_VALG[bFase().runde % 2];
        ting.push({ dybde: moebelDybde(fs) + 0.05, tegn: function () { try { tegnHalGaest(CHAUF); tegnBusKasket(CHAUF); } catch (e) {} } });
      }
      busKontrolTing(ting);
    }
    if (iBusVerden() || iBy()) moeblerIRummet.forEach(function (m) {
      if (m.type === "bus-skilt") ting.push({ dybde: moebelDybde(m) + 0.02, tegn: function () { tegnBusSkilt(m); } });
    });
  }

  // ---------- rejsen: meddelelser, ind og ud ----------
  let bSidstFase = "";
  // 🔴 STOP: man skal trykke STOP under turen for at kunne stå af ved næste stoppested
  let busStop = null, busIndVed = null;          // { runde, til }  /  { runde, st }
  function stopTrykket(f) { return !!(busStop && f && busStop.runde === f.runde && busStop.til % 5 === f.st % 5); }
  function trykStop() {
    const f = bFase();
    if (!iBussen() || f.type !== "koerer") return;
    if (stopTrykket({ runde: f.runde, st: f.til })) return;
    busStop = { runde: f.runde, til: f.til };
    try { if (lydKlar() && lyd && ac.state === "running") { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.35); } } catch (e) {}
    chauffoerSiger("Det er modtaget – vi stopper ved " + bsNavn(f.til) + " 👍");
    visToast("🔴 STOP – bussen stopper ved " + bsNavn(f.til) + ".");
    tegnBusSkaerm();
  }
  function busMeddel(tekst, tale) { dingDong(); siger(tale || tekst); sig("🔔 " + tekst); }
  setInterval(function () {
    const f = bFase();
    const noegle = f.type + "|" + (f.st != null ? f.st : f.til) + "|" + f.runde;
    if (noegle !== bSidstFase) { const foer = bSidstFase; bSidstFase = noegle; if (foer) busFaseSkift(f); }
    if (iBussen() && f.type === "koerer" && f.t1 - nu() < 20000 && f.t1 - nu() > 18500)
      busMeddel("Næste stop: " + bsNavn(f.til) + (f.til === 5 ? " – endestation" : stopTrykket({ runde: f.runde, st: f.til }) ? " – bussen stopper" : " – tryk 🔴 STOP, hvis du skal af") + ".", "Næste stop. " + bsNavn(f.til) + ".");
    if (f.type === "holder" && f.til - nu() < 12000 && f.til - nu() > 10500 && (iBussen() || stopNr() === f.st)) {
      if (iBussen()) chauffoerSiger("Vi kører om lidt – pas på dørene 🚪");
      else visToast("🚌 Bussen kører om lidt. Skynd dig, hvis du skal med!");
    }
    tegnBusSkaerm();
  }, 500);
  function busFaseSkift(f) {
    if (!iBussen()) return;
    if (f.type === "koerer") {
      busMeddel("Vera-bussen linje 1 mod " + bsNavn(f.til) + ". God tur!", "Velkommen om bord. Næste stop er " + bsNavn(f.til) + ".");
      return;
    }
    if (f.type !== "holder") return;
    const ende = f.st === 0;
    if (ende) busMeddel(bsNavn(f.st) + ". Endestation – alle bedes stige af.", bsNavn(f.st) + ". Endestation. Alle bedes stige af. Tak for turen.");
    else if (stopTrykket(f)) busMeddel(bsNavn(f.st) + ". Dørene åbner.", bsNavn(f.st) + ".");
    else sig("🚌 " + bsNavn(f.st) + ". Du trykkede ikke STOP, så dørene åbner ikke for dig her. Tryk 🔴 STOP på skærmen, inden I når det stop, du skal af ved.");
    if (busSnyd && busSnyd.st % 5 === f.st && !erPersonale()) {
      busSnyd = null;
      setTimeout(function () { gaaUdPaaStop(f.st, 1, "🎫 Du er sat af ved " + bsNavn(f.st) + ", fordi du ikke havde en gyldig busbillet."); }, 2500);
      return;
    }
    if (ende && !erPersonale() && !busBilletNu(f.runde)) {
      setTimeout(function () { if (iBussen()) gaaUdPaaStop(0, 0, "🚌 Endestation Hotel Vera. Tak fordi du kørte med Vera-bussen!"); }, 6000);
    }
  }
  let busFra = -1, busTid = 0;
  function gaaIndIBus(st, idx) {
    busTid = Date.now(); busFra = -2;
    { const f = bFase(); busIndVed = f.type === "holder" ? { runde: f.runde, st: f.st } : null; }
    try { gaaTilVaerelse(BUS_ID); } catch (e) { console.warn(e); }
    try { figur.x = BUS_INDE[idx]; figur.y = 1; figur.rute = []; figur.retning = "ned-venstre"; } catch (e) {}
    centrerPaaFigur(true);
    setTimeout(function () {
      const b = busBilletNu();
      chauffoerSiger(erEjer() ? "Velkommen om bord, direktør 👑" : b && b.type === "dag" ? "Hej! Dagsbillet – sæt dig bare 😊" : "Hej og velkommen! Find en plads 😊");
    }, 400);
  }
  function gaaUdPaaStop(st, idx, tekst) {
    busTid = Date.now(); busFra = -2;
    try { gaaTilVaerelse(bsRum(st % 5)); } catch (e) { console.warn(e); }
    try { figur.x = BUS_DOERE[idx || 0]; figur.y = 1; figur.rute = []; figur.retning = "ned-venstre"; } catch (e) {}
    centrerPaaFigur(true);
    if (tekst) setTimeout(function () { sig(tekst); visToast(tekst); }, 60);
  }
  function tilStoppestedet(i) { busTid = Date.now(); busFra = i; gaaTilVaerelse(bsRum(i)); }
  function fraStoppestedet(i) { busTid = Date.now(); busFra = 100 + i; gaaTilVaerelse(byRum(i)); }
  let bSidstFelt = "";
  setInterval(function () {
    try {
      if (typeof figur === "undefined") return;
      const st = stopNr();
      // porten / stien mellem byen og stoppestedet
      if (Date.now() - busTid > 1500 && !(figur.rute && figur.rute.length) && !figur.sidde) {
        const x = Math.round(figur.x), y = Math.round(figur.y);
        if (iByBus(x, y)) { tilStoppestedet(byNr()); return; }
        if (iBusPort(x, y)) { fraStoppestedet(st); return; }
      }
      if (st >= 0) {
        if (figur.rute && figur.rute.length) return;          // man stiger kun på, når man er gået hen til døren (ikke når man går forbi)
        const fe = figurFelt(), noegle = st + ":" + fe.x + "," + fe.y;
        if (noegle === bSidstFelt) return;
        bSidstFelt = noegle;
        if (fe.y !== 0) return;
        const idx = BUS_DOERE.indexOf(fe.x);
        if (idx < 0) return;
        const f = bFase();
        if (busForskydning(st) !== 0 || f.type !== "holder" || f.st !== st) { visToast("🚌 Bussen er her ikke lige nu. Se køreplanen på skiltet."); return; }
        if (!f.doere) { visToast("🚪 Dørene er lukket – bussen kører nu."); return; }
        if (erEjer() || erPersonale()) {
          piip(true); visScan(true, erEjer() ? "👑 Ejer – du kører gratis" : "🛡 Personale – god vagt!", "Chaufføren");
          setTimeout(function () { gaaIndIBus(st, idx); }, 600); return;
        }
        let b = busBilletNu(f.runde);
        if (!b) { const u = ubrugtEnkelt(); if (u) { stempel(u, f.runde); b = u; } }
        if (b) {
          piip(true);
          visScan(true, b.type === "dag" ? "Dagsbillet · gyldig til kl. " + kl(b.gyldig_til) : "Enkeltbillet stemplet · " + kl(nu()), "Chaufføren: Værsgo!");
          setTimeout(function () { gaaIndIBus(st, idx); }, 650);
        } else {
          piip(false);
          visScan(false, "Du har ingen busbillet. Køb en i appen Transport (fanen 🚌 Bus) eller i billetautomaten.", "Chaufføren: Billet, tak!");
          try { figur.rute = []; figur.y = 1; } catch (e) {}
        }
        return;
      }
      if (iBussen()) {
        const fe = figurFelt(), noegle = "b:" + fe.x + "," + fe.y;
        if (noegle === bSidstFelt) return;
        bSidstFelt = noegle;
        if (fe.y !== 0) return;
        const idx = BUS_INDE.indexOf(fe.x);
        if (idx < 0) return;
        const f = bFase();
        if (f.type !== "holder" || !f.doere) { visToast(f.type === "koerer" ? "🚪 Dørene er lukket, mens bussen kører. Tryk STOP – vi holder ved næste stoppested." : "🚪 Dørene er lukket."); try { figur.y = 1; } catch (e) {} return; }
        const endestation = f.st === 0 && !(busIndVed && busIndVed.runde === f.runde && busIndVed.st === 0);
        const stegPaaHer = busIndVed && busIndVed.runde === f.runde && busIndVed.st === f.st;
        if (!endestation && !stegPaaHer && !stopTrykket(f)) {
          visToast("🔴 Du trykkede ikke STOP, så chaufføren åbnede ikke dørene her. Tryk STOP på skærmen, inden I når dit stop.");
          try { figur.y = 1; } catch (e) {}
          return;
        }
        busStop = null;
        gaaUdPaaStop(f.st, idx, "🚏 Velkommen til " + bsNavn(f.st) + "!");
      }
    } catch (e) {}
  }, 150);
  // gyngen i bussen
  function busGyng() {
    const f = bFase();
    if (!iBussen() || f.type !== "koerer") return 0;
    const s = bStraekning(f).fart, t = performance.now() / 1000;
    return (Math.sin(t * 5.1) * 0.6 + Math.sin(t * 1.7) * 0.9) * s;
  }

  // ---------- 📺 skærmen øverst ----------
  let bSkaerm = null;
  function tegnBusSkaerm() {
    if (!iBusVerden()) { if (bSkaerm) bSkaerm.hidden = true; return; }
    if (!bSkaerm) {
      bSkaerm = document.createElement("div"); bSkaerm.id = "bs-skaerm"; document.body.appendChild(bSkaerm);
      bSkaerm.addEventListener("click", function (e) {
        const k = e.target.closest("[data-bss]");
        if (!k) return;
        const h = k.dataset.bss;
        if (h === "ejernu") busKoerNu(stopNr());
        else if (h === "ejerfrem") busSpringFrem();
        else if (h === "ejernormal") busNormal();
        else if (h === "stop") trykStop();
        else if (h === "koeb") aabnBusVindue("koeb");
        else if (h === "mine") aabnBusVindue("mine");
        else if (h === "lyd") { lyd = !lyd; localStorage.setItem(LOKAL + "lyd", lyd ? "til" : "fra"); if (lyd) lydKlar(); else try { speechSynthesis.cancel(); } catch (x) {} tegnBusSkaerm(); }
      });
    }
    bSkaerm.hidden = false;
    const f = bFase(), st = stopNr(), b = busBilletNu(f.runde) || ubrugtEnkelt();
    let hoved, under;
    if (f.type === "slukket") { hoved = "Ingen busser lige nu"; under = "Vera-bussen holder pause"; }
    else if (f.type === "koerer") { hoved = "Næste stop: <b>" + esc(bsNavn(f.til)) + "</b>"; under = "Ankomst " + kl(f.t1) + " · om " + omTid(f.t1 - nu()); }
    else if (iBussen()) { hoved = "<b>" + esc(bsNavn(f.st)) + "</b> – bussen holder"; under = (f.doere ? "Dørene er åbne · " : "Dørene lukker · ") + "afgang " + kl(f.til) + " (om " + omTid(f.til - nu()) + ")"; }
    else {
      const a = bNaeste(st, 1)[0], her = f.type === "holder" && f.st === st;
      hoved = her ? "Bussen holder her · <b>" + (f.doere ? "STIG PÅ" : "dørene lukker") + "</b>" : "Næste bus: <b>" + (a ? kl(a.afgang) : "--.--") + "</b>";
      under = her ? "Afgang " + kl(f.til) + " mod " + esc(bsNavn(st + 1)) + " (om " + omTid(f.til - nu()) + ")" : (a ? "om " + omTid(a.afgang - nu()) + " · mod " + esc(bsNavn(st + 1)) : "");
    }
    let pos = f.type === "koerer" ? f.fra + bStraekning(f).x : (f.st || 0);
    const rute = [0, 1, 2, 3, 4, 5].map(function (k) {
      return "<i class='" + (k < pos ? "forbi" : k === Math.round(pos) && f.type !== "koerer" ? "her" : "") + "' style='left:" + (k * 20) + "%'><em>" + esc(bsNavn(k).replace("Hotel Vera", "Hotel")) + "</em></i>";
    }).join("") + "<s style='left:" + (pos * 20) + "%'>🚌</s>";
    const billet = b ? "<button data-bss='mine' class='tg-s-billet'>🎫 " + (b.type === "dag" ? "Dagsbillet" : b.stemplet ? "Stemplet billet" : "Enkeltbillet (ustemplet)") + "</button>" : "<button data-bss='koeb' class='tg-s-billet'>🎫 Køb busbillet</button>";
    bSkaerm.innerHTML = "<div class='tg-s-top'><span class='tg-s-logo'>VERA <b>BUS</b> · linje 1</span><span class='tg-s-ur'>" + kl(nu()) + "</span></div>" +
      "<div class='tg-s-hoved'>" + hoved + "</div><div class='tg-s-under'>" + under + "</div><div class='tg-s-rute'>" + rute + "</div>" +
      (erEjer() ? "<div class='tg-s-ejer'>" + (st >= 0 && !(f.type === "holder" && f.st === st && f.doere) ? "<button data-bss='ejernu'>👑 Kør nu</button>" : "") +
        (iBussen() ? "<button data-bss='ejerfrem'>⏩ Spring frem</button>" : "") + (busEjerStart != null ? "<button data-bss='ejernormal'>🕒 Normal køreplan</button>" : "") + "</div>" : "") +
      (iBussen() && f.type === "koerer" ? (stopTrykket({ runde: f.runde, st: f.til }) ? "<div class='bs-stop'><span class='bs-stop-lys'>🔴 STOPPER ved " + esc(bsNavn(f.til)) + "</span></div>" : "<div class='bs-stop'><button data-bss='stop'>🔴 STOP</button><small>Tryk, hvis du skal af ved " + esc(bsNavn(f.til)) + "</small></div>") : "") +
      "<div class='tg-s-bund'>" + billet + "<span></span><button data-bss='lyd' title='Lyd til/fra'>" + (lyd ? "🔊" : "🔇") + "</button></div>";
  }

  // ---------- 🎫 køb (appen Transport + billetautomaten ved stoppestedet) ----------
  function tegnBusKoeb(el) {
    if (!bcfg.aktiv) { el.innerHTML = "<div class='tgx-tom'>🚌 Vera-bussen holder pause lige nu.</div>"; return; }
    const ejer = erEjer();
    el.innerHTML = "<div class='bsx-intro'>🚌 <b>Linje 1</b> kører rundt: Hotel Vera → Vinterby → Vera Island → Mystik By → Vera By → hjem. Hele turen tager " + Math.round(bRundeL() / 60000) + " min.</div>" +
      [["enkelt", "Enkeltbillet", "Én tur med bussen. Chaufføren stempler den, når du stiger på – så gælder den, til bussen er tilbage ved hotellet.", "🎫"],
       ["dag", "Dagsbillet", "Kør så meget du vil i 24 timer. Stig af og på, hvor du vil.", "🌞"]].map(function (t) {
        return "<div class='bsx-kort'><div class='bsx-ik'>" + t[3] + "</div><div class='bsx-tekst'><b>" + t[1] + "</b><small>" + t[2] + "</small></div>" +
          "<button data-bsx-koeb='" + t[0] + "'" + (bvalg.koeber ? " disabled" : "") + ">" + (ejer ? "Gratis 👑" : BUS_PRIS[t[0]] + " ⭐") + "</button></div>";
      }).join("") +
      "<div class='tgx-fejl'>" + esc(bvalg.fejl || bdata.fejl) + "</div>" +
      "<p class='tgx-hjaelp'>Gå hen til bussens dør ved stoppestedet – så viser du billetten til chaufføren automatisk.</p>";
  }
  function tegnBusMine(el) {
    const f = bFase();
    const l = bdata.mine.slice().filter(function (b) { return b.type === "dag" ? b.gyldig_til > nu() - 3600000 : (!b.stemplet || billetGyldig(b, f.runde) || nu() - b.stemplet < 3600000); }).reverse();
    if (!l.length) { el.innerHTML = "<div class='tgx-tom'>🎫 Du har ingen busbilletter.<br><button data-bsx-fane='koeb'>Køb en billet</button></div>"; return; }
    el.innerHTML = l.map(function (b) {
      let status, kl_ = "";
      if (b.type === "dag") { status = b.gyldig_til > nu() ? "Gyldig til " + kl(b.gyldig_til) : "Udløbet"; kl_ = b.gyldig_til > nu() ? "nu" : "brugt"; }
      else if (!b.stemplet) status = "Ikke stemplet endnu";
      else if (billetGyldig(b, f.runde)) { status = "Stemplet – gælder nu"; kl_ = "nu"; }
      else { status = "Brugt"; kl_ = "brugt"; }
      return "<div class='tgx-billet bsx-billet " + kl_ + "'><div class='tgx-b-top'><span>VERA <b>BUS</b></span><em>" + status + "</em></div>" +
        "<div class='tgx-b-rejse'><div><small>Billet</small><b>" + (b.type === "dag" ? "🌞 Dagsbillet" : "🎫 Enkeltbillet") + "</b></div><i>🚌</i><div><small>Linje</small><b>1 · rundtur</b></div></div>" +
        "<div class='tgx-b-info'><div><small>Købt</small><b>" + kl(b.koebt) + "</b></div><div><small>Stemplet</small><b>" + (b.stemplet ? kl(b.stemplet) : "–") + "</b></div><div></div><div><small>Pris</small><b>" + b.pris + " ⭐</b></div></div>" +
        stregkode(b.kode || ("B" + b.id)) + "<div class='tgx-b-kode'>" + esc(b.kode || ("B" + b.id)) + "</div></div>";
    }).join("");
  }
  function tegnBusAfgange(el) {
    if (!bcfg.aktiv) { el.innerHTML = "<div class='tgx-tom'>🚌 Ingen busser lige nu.</div>"; return; }
    const f = bFase();
    let h = "<div class='tgx-nu'>" + (f.type === "koerer" ? "🚌 Bussen kører nu mod <b>" + esc(bsNavn(f.til)) + "</b> (ankomst " + kl(f.t1) + ")" : "🚏 Bussen holder ved <b>" + esc(bsNavn(f.st)) + "</b> (afgang " + kl(f.til) + ")") + "</div>";
    const runder = bNaeste(0, 3).map(function (a) { return a.runde; });
    if (f.type !== "holder" || f.st !== 0) runder.unshift(f.runde);
    h += "<table class='tgx-tavle bsx-tavle'><tr><th>Stop</th>" + runder.slice(0, 3).map(function () { return "<th>Afgang</th>"; }).join("") + "</tr>" +
      [0, 1, 2, 3, 4].map(function (k) {
        return "<tr><td style='text-align:left'>" + esc(bsNavn(k)) + "</td>" + runder.slice(0, 3).map(function (r) { const t = bAfgang(r, k); return "<td" + (t < nu() ? " style='opacity:.4'" : "") + ">" + kl(t) + "</td>"; }).join("") + "</tr>";
      }).join("") + "</table>";
    el.innerHTML = h;
  }
  function tegnBusBilletter(el) {
    if (!el) return;
    const faner = "<div class='tgx-faner'>" + [["koeb", "🎫 Køb"], ["mine", "🗂 Mine"], ["afgange", "🕒 Køreplan"]].map(function (f) {
      return "<button data-bsx-fane='" + f[0] + "'" + (bvalg.fane === f[0] ? " class='valgt'" : "") + ">" + f[1] + "</button>";
    }).join("") + "</div>";
    const rul = el.querySelector(".tgx-krop"), top = rul ? rul.scrollTop : 0;
    el.innerHTML = faner + "<div class='tgx-krop'></div>";
    const k = el.querySelector(".tgx-krop");
    if (bvalg.fane === "mine") tegnBusMine(k); else if (bvalg.fane === "afgange") tegnBusAfgange(k); else tegnBusKoeb(k);
    k.scrollTop = top;
  }
  document.addEventListener("click", function (e) {
    const t = e.target.closest && e.target.closest(".bsx button");
    if (!t) return;
    if (t.dataset.bsxFane) { bvalg.fane = t.dataset.bsxFane; bvalg.fejl = ""; tegnBusSteder(); }
    else if (t.dataset.bsxKoeb) busKoeb(t.dataset.bsxKoeb);
  });
  function aabnBusVindue(fane) {
    let v = document.getElementById("bs-vindue");
    if (!v) {
      v = document.createElement("div"); v.id = "bs-vindue";
      v.innerHTML = "<div class='tg-v-top'><b>🎫 Billetautomat · Vera-bussen</b><button class='tg-v-luk'>✕</button></div><div class='tgx bsx tg-v-krop'></div>";
      document.body.appendChild(v);
      v.querySelector(".tg-v-luk").addEventListener("click", function () { v.remove(); });
    }
    bvalg.fane = fane || "koeb";
    busHent(true).then(tegnBusSteder);
    tegnBusSteder();
  }
  function tegnBusSteder() {
    const v = document.querySelector("#bs-vindue .bsx");
    if (v) tegnBusBilletter(v);
    if (appEl && appMode === "bus") tegnApp();
    tegnBusSkaerm();
  }
  setInterval(function () { if (document.getElementById("bs-vindue") || (appEl && appMode === "bus")) tegnBusSteder(); }, 5000);
  function busAppAaben() { return !!appEl && appMode === "bus"; }

  // klik ved stoppestedet: billetautomaten, skiltet og bussens døre
  vent(function () { return typeof laerred !== "undefined" && typeof moebelSted === "function" && typeof gaaTil === "function"; }, function () {
    laerred.addEventListener("click", function (e) {
      if (!(iBusVerden() || iBy()) || valgtType || e.ctrlKey || e.metaKey) return;
      if (typeof byggerNu !== "undefined" && byggerNu) return;
      const u = underMus(e, function (m) { return m.type === "tg-billetautomat" || m.type === "bus-skilt" || m.type === "bus-stempel"; });
      if (u.m && (iBusVerden() || u.m.type === "bus-skilt")) {
        e.stopImmediatePropagation();
        const m = u.m;
        if (m.type === "bus-stempel") { const b = busBilletNu(); visToast(b ? "🎫 Din billet er gyldig på denne tur." : "🎫 Du har ingen gyldig billet. Køb en i appen Transport."); return; }
        if (iBy()) { gaaTil(BY_BUS_X, BY_BUS_Y[0]); return; }
        gaaHenTil(m, m.x, m.y + 1, function () { aabnBusVindue(m.type === "bus-skilt" ? "afgange" : "koeb"); });
        return;
      }
      const st = stopNr();
      if (st >= 0 && busForskydning(st) === 0) {
        for (let n = 0; n < 2; n++) {
          const p = punkt(BUS_DOERE[n] + 0.5, -0.9);
          if (Math.abs(u.sx - p.x) < 30 && u.sy < p.y + 10 && u.sy > p.y - 140) { e.stopImmediatePropagation(); gaaTil(BUS_DOERE[n], 0); return; }
        }
      }
    }, true);
  });

  // ---------- 👑 ejerpanel: fanen 🚌 Bus (under 🚂 Vera Express) ----------
  let bsSalg = null, bsSalgFejl = "";
  function hentBusSalg() {
    if (!online()) { bsSalg = bdata.mine.map(function (b) { return Object.assign({ spiller: mig() }, b, { stemplet: !!b.stemplet }); }); tegnPanel(); return; }
    kald("hv_bus_salg").then(function (r) { bsSalg = r || []; bsSalgFejl = ""; tegnPanel(); }).catch(function (e) { bsSalgFejl = manglerDb(e) ? BUS_DB_FEJL : e.message; tegnPanel(); });
  }
  function busPanelHtml() {
    const f = bFase();
    const status = f.type === "slukket" ? "⏸ Slukket – bussen holder ved Hotel Vera" : f.type === "koerer" ? "🚌 Kører mod " + bsNavn(f.til) + " (ankomst " + kl(f.t1) + ")" : "🚏 Holder ved " + bsNavn(f.st) + " (afgang " + kl(f.til) + ")";
    const salg = bsSalg || [];
    const idag = salg.filter(function (s) { return nu() - s.koebt < 86400000; });
    let h = "<div class='tgp-boks bsp'><h4>" + status + "</h4><p>Linje 1 · hele turen tager " + Math.round(bRundeL() / 60000) + " min. Enkeltbillet " + BUS_PRIS.enkelt + " ⭐ · dagsbillet " + BUS_PRIS.dag + " ⭐.</p>" +
      "<div class='tgp-knapper'><button data-bsp='gaa' data-st='0'>🚏 Gå til busstoppestedet</button><button data-bsp='ind'>🚌 Gå ind i bussen</button>" +
      (erEjer() ? "<button data-bsp='aktiv'>" + (bcfg.aktiv ? "⏸ Sluk bussen" : "▶ Tænd bussen") + "</button>" : "") + "</div>" +
      "<p>Stoppesteder: " + [0, 1, 2, 3, 4].map(function (i) { return "<button class='tgp-lille' data-bsp='gaa' data-st='" + i + "'>" + esc(bsNavn(i)) + "</button>"; }).join(" ") + "</p></div>";
    if (erEjer()) h += "<div class='tgp-boks bsp'><h4>🕒 Bussens køreplan</h4>" +
      "<label>Holder ved hotellet (sek) <input type='number' id='bsp-ombord' value='" + bcfg.ombord + "' min='20' max='900'></label> " +
      "<label>Kører mellem stop (sek) <input type='number' id='bsp-rejse' value='" + bcfg.rejse + "' min='20' max='1800'></label> " +
      "<label>Holder ved stop (sek) <input type='number' id='bsp-ophold' value='" + bcfg.ophold + "' min='15' max='600'></label>" +
      "<div class='tgp-knapper'><button data-bsp='gem'>💾 Gem køreplan</button></div><p><small>Når du gemmer, starter bussen forfra ved hotellet.</small></p></div>";
    h += "<div class='tgp-boks bsp'><h4>🎫 Solgte busbilletter (" + idag.length + " i dag · " + idag.reduce(function (s, b) { return s + (b.pris || 0); }, 0) + " ⭐)</h4>" +
      (bsSalgFejl ? "<div class='tgp-fejl'>⚠️ " + esc(bsSalgFejl) + "</div>" : "") +
      (salg.length ? salg.slice(0, 40).map(function (b) {
        return "<div class='tgp-linje'><b>" + esc(b.spiller) + "</b><span>" + (b.type === "dag" ? "🌞 Dagsbillet" : "🎫 Enkelt" + (b.stemplet ? " · stemplet" : "")) + " · " + b.pris + " ⭐ · " + kl(b.koebt) + "</span></div>";
      }).join("") : "<p>Ingen billetter endnu.</p>") + "</div>";
    return h;
  }
  document.addEventListener("click", function (e) {
    const k = e.target.closest && e.target.closest("[data-bsp]");
    if (!k) return;
    const h = k.dataset.bsp;
    if (h === "gaa") { try { ejerVindue.hidden = true; } catch (x) {} tilStoppestedet(+k.dataset.st); }
    else if (h === "ind") { try { ejerVindue.hidden = true; } catch (x) {} gaaIndIBus(0, 0); }
    else if (h === "aktiv" || h === "gem") {
      const ny = Object.assign({}, bcfg);
      if (h === "aktiv") ny.aktiv = !bcfg.aktiv;
      else {
        ["ombord", "rejse", "ophold"].forEach(function (n) { const v = +document.getElementById("bsp-" + n).value; if (v > 0) ny[n] = v; });
        ny.start = nu();
      }
      const gem = function (c) { bcfg = Object.assign(bcfg, c); localStorage.setItem(BLOKAL + "cfg", JSON.stringify(bcfg)); visToast("🚌 Bussens køreplan er gemt."); tegnPanel(); };
      if (!online()) gem(ny);
      else kald("hv_bus_saet", { p_cfg: ny }).then(gem).catch(function (x) { visToast("⚠️ " + (manglerDb(x) ? BUS_DB_FEJL : x.message)); });
    }
  });

  // ---------- sæt det hele i gang ----------
  function lavBussen() {
    const rum = function (id, navn, b, d, vh, farver) {
      INDBYGGEDE_RUM[id] = { id: id, navn: navn, ejer: EJER_NAVNE[0], bredde: b, dybde: d, vaeg: farver[0], gulv1: farver[1], gulv2: farver[2], vaegHoejde: vh, doer: null };
      if (typeof RF_STANDARD !== "undefined") RF_STANDARD[id] = { vaeg: farver[0], gulv1: farver[1], gulv2: farver[2] };
    };
    for (let i = 0; i < 5; i++) rum(bsRum(i), "🚏 " + (i ? bsNavn(i) + " – busstoppested" : "Vera Busstoppested"), BS_B, BS_D, i ? 120 : 230, ["#7b5a44", "#c9bba8", "#bfb19d"]);
    rum(BUS_ID, "🚌 Vera-bussen", BUS_B, BUS_D, VH_BUS, ["#1d2d50", "#3b4256", "#373e52"]);
    if (!NAV_RUM.some(function (r) { return r.id === bsRum(0); })) {
      NAV_RUM.push({ id: bsRum(0), etage: "stue", navn: "🚌 Vera Busstoppested", om: "Tag Vera-bussen rundt til Vinterby, Vera Island, Mystik By og Vera By. Billetter i appen Transport.",
        billede: "billeder/rum/vera-bus.png", maks: 60, rum: "vaerelse", vaerelse: bsRum(0) });
    }
    if (typeof elevatorRum === "function") {
      const erFoer = elevatorRum;
      elevatorRum = function () { if (iBussen()) return false; return erFoer.apply(this, arguments); };
    }
    // man må ikke sidde på chaufførens plads
    const sdFoer = saetDig;
    saetDig = function (m) {
      if (m && m.busFoerer) { sig("🚌 Det er chaufførens plads. Find et sæde bagved."); try { traedAfMoeblet(m); } catch (e) {} figur.skalSidde = null; return; }
      return sdFoer.apply(this, arguments);
    };
    saetDig.tg = true;
    // man kan gå gennem porten på stoppestedet
    const pak = function () {
      if (typeof kanGaa !== "function" || kanGaa.bsBus) return;
      const foer = kanGaa;
      const ny = function (x, y) { try { if (iBusPort(x, y)) return true; } catch (e) {} return foer.apply(this, arguments); };
      ny.bsBus = true; ny.tbBy = foer.tbBy; ny.feAb = foer.feAb;
      kanGaa = ny;
    };
    pak(); setInterval(pak, 2000);
    // rum-skift
    const skFoer = skiftRum;
    skiftRum = function () {
      const fra = busFra; busFra = -1;
      skFoer.apply(this, arguments);
      try {
        if (iBusVerden()) {
          saetZoom();
          const st = stopNr();
          if (st >= 0 && fra !== -2) {
            figur.rute = [];
            if (fra === st && st > 0) { figur.x = BS_PORT_X + 1; figur.y = BS_D - 2; figur.retning = "ned-venstre"; }
            else { figur.x = 3; figur.y = 3; figur.retning = "ned-hoejre"; }
          }
          if (st >= 0) setTimeout(function () {
            const a = bNaeste(st, 1)[0];
            sig("🚏 " + (st === 0 ? "Velkommen til Vera Busstoppested! " : bsNavn(st) + " busstoppested. ") + "Køb billet i appen Transport eller i billetautomaten, og gå hen til bussens dør, når den holder her." +
              (a && bcfg.aktiv ? " Næste bus kører kl. " + kl(a.afgang) + "." : "") + (st > 0 ? " Porten forrest fører ind til byen." : ""));
          }, 80);
          centrerPaaFigur(true);
          busHent(true);
          // 👑 ejeren skal aldrig vente: bussen kommer med det samme (kun for hende)
          if (st >= 0 && erEjer()) setTimeout(function () { const f = bFase(); if (stopNr() === st && !(f.type === "holder" && f.st === st && f.doere && f.til - nu() > 8000)) busKoerNu(st); }, 300);
        } else if (iBy() && fra >= 100) {
          figur.rute = []; figur.x = BY_BUS_X - 1; figur.y = BY_BUS_Y[0]; figur.retning = "op-venstre";
          centrerPaaFigur(true);
          setTimeout(function () { sig("🏘 Velkommen til " + bsNavn(fra - 100) + "! Stien til højre fører tilbage til busstoppestedet."); }, 90);
        } else if (!iTogVerden() && !iBy() && zoomFoer !== null && typeof brugerZoom !== "undefined") {
          brugerZoom = zoomFoer; KAMERA.x = 0; KAMERA.y = 0; zoomFoer = null;
        }
      } catch (e) { console.warn("BUS", e); }
      if (!iBusVerden() && !iBy()) busEjerStart = null;
      tegnBusSkaerm();
    };
    const tvFoer = tegnVaegge;
    tegnVaegge = function () {
      try {
        if (iBussen()) { tegnBusVaegge(); return; }
        if (stopNr() >= 0) { tegnBsVaegge(); return; }
      } catch (e) { console.warn("BUS", e); }
      return tvFoer.apply(this, arguments);
    };
    const tgFoer = tegnGulv;
    tegnGulv = function () {
      try {
        if (iBussen()) { tegnBusGulv(); return; }
        if (stopNr() >= 0) { tegnBsGulv(); return; }
      } catch (e) { console.warn("BUS", e); }
      const r = tgFoer.apply(this, arguments);
      try { if (iBy()) tegnByBusSti(); } catch (e) {}
      return r;
    };
    const skarpFoer = skarptLaerred;
    skarptLaerred = function () {
      const r = skarpFoer.apply(this, arguments);
      try { const g = busGyng(); if (g) START.y += g; } catch (e) {}
      return r;
    };
    const asFoer = andreSpillereTing;
    andreSpillereTing = function (ting) { const r = asFoer.apply(this, arguments); try { busTing(ting); } catch (e) { console.warn("BUS", e); } return r; };
    (function foelg() {
      try {
        if (iBusVerden() && typeof figur !== "undefined") {
          const traekker = typeof traek !== "undefined" && traek.nede;
          if (!traekker && figur.rute && figur.rute.length) centrerPaaFigur(false);
        }
      } catch (e) {}
      requestAnimationFrame(foelg);
    })();
  }
  // stien fra byen ud til stoppestedet (i byens højre side)
  function tegnByBusSti() {
    const tema = STATIONER[byNr()].tema, S = BY_FARVER[tema].sti;
    for (let x = 23; x < BY_B + 8; x++) for (let y = BY_BUS_Y[0]; y <= BY_BUS_Y[1]; y++)
      polygon(ctx, [punkt(x, y), punkt(x + 1, y), punkt(x + 1, y + 1), punkt(x, y + 1)], (x + y) % 3 ? S[0] : S[1], S[2]);
    const q = punkt(BY_BUS_X + 0.5, BY_BUS_Y[1] + 0.5);
    ctx.fillStyle = "#1d3a6e"; ctx.font = "bold 10px Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("🚌 BUS →", q.x, q.y); ctx.textAlign = "start";
  }
  vent(function () {
    return typeof INDBYGGEDE_RUM !== "undefined" && typeof NAV_RUM !== "undefined" && typeof skiftRum === "function" && typeof tegnVaegge === "function" &&
      typeof andreSpillereTing === "function" && typeof saetDig === "function" && typeof skarptLaerred === "function" && typeof EJER_NAVNE !== "undefined";
  }, function () { try { lavBussen(); } catch (e) { console.warn("BUS", e); } });

  window.veraExpress = { tilByen: function (i) { tilByen(i); }, kasket: function (dx, dy, sk) { KASKET_DX = dx; KASKET_DY = dy; KASKET_S = sk; }, kontrol: KONTROL, centrer: centrerPaaFigur, fase: fase, cfg: function () { return cfg; }, data: function () { return data; }, gaaIndITog: gaaIndITog, gaaUdPaaPerron: gaaUdPaaPerron, aabnVindue: aabnVindue, saetCfg: function (c) { cfg = Object.assign(cfg, c); },
    bus: { saetCfg: function (c) { bcfg = Object.assign(bcfg, c); }, tilStop: tilStoppestedet, indIBus: gaaIndIBus, udPaaStop: gaaUdPaaStop, fase: bFase, koeb: busKoeb, aabn: aabnBusVindue, data: function () { return bdata; }, koerNu: busKoerNu, frem: busSpringFrem, kontrol: BKONTROL, stop: trykStop } };
})();
