// =============================================================
//  📰 HELLO VERA HOTELAVIS
//  • Ejeren laver avisen i Ejerpanel → 🎉 Events → 📰 Hotelavis → ✏️ Rediger.
//    Avis-editoren fylder hele skærmen. Man kan frit lægge tekster, overskrifter,
//    billeder, figurer, streger og emojier på siderne, flytte dem, gøre dem større,
//    dreje dem og give dem farver, skrifttyper, spalter, skygger, rammer osv.
//  • En avis kan have op til 40 sider. Færdige side-skabeloner (forside, artikel,
//    billedside, interview, annoncer, underholdning, events, bagside).
//  • 🚀 Udgiv: så kan alle spillere læse avisen i appen 📰 Hotelavis på telefonen
//    (den ligger på alle telefoner) og får en notifikation, når der er en ny avis.
//  • Kun ejeren kan lave og rette aviser. Ejeren kan også læse dem som alle andre.
//  Kræver database-69-hotelavis.sql. Hentes fra js/panel-forklaring.js (hotel.html ikke rørt).
// =============================================================
(function () {
  if (window.hotelAvis) return;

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
  function erEjer(n) {
    try {
      const liste = typeof EJER_NAVNE !== "undefined" ? EJER_NAVNE : (typeof EJERE !== "undefined" ? EJERE : []);
      return liste.indexOf(n || mig()) >= 0;
    } catch (e) { return false; }
  }
  // 📰 Avismedarbejdere (skiltet "avismedarbejder" i Ansættelse) må lave avisen ligesom ejeren
  const AVIS_SKILT = "avismedarbejder";
  function erAvisMedarbejder() { try { return typeof ansatte !== "undefined" && ansatte[mig()] === AVIS_SKILT; } catch (e) { return false; } }
  function maaLave() { return erEjer() || erAvisMedarbejder(); }
  function online() { try { return typeof SERVER !== "undefined" && SERVER.til && typeof mitToken === "function" && !!mitToken(); } catch (e) { return false; } }
  function kald(fn, data) { return serverKald(fn, Object.assign({ p_token: mitToken() }, data || {})); }
  function manglerDb(e) { return /function|schema cache|does not exist|Could not find/i.test((e && e.message) || ""); }
  const DB_FEJL = "Hotelavisen virker, når database-69-hotelavis.sql er kørt i Supabase.";
  function fejlTekst(e) { return manglerDb(e) ? DB_FEJL : ((e && e.message) || "Noget gik galt."); }
  let idTael = 0;
  function nyId() { return "e" + Date.now().toString(36) + (idTael++).toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function kopi(o) { return JSON.parse(JSON.stringify(o)); }
  const MDR = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
  const DAGE = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
  function datoTekst(t) { const d = t ? new Date(t) : new Date(); return DAGE[d.getDay()] + " d. " + d.getDate() + ". " + MDR[d.getMonth()] + " " + d.getFullYear(); }
  function kortDato(t) { const d = new Date(t); return d.getDate() + ". " + MDR[d.getMonth()].slice(0, 3) + ". " + d.getFullYear(); }

  function toast(t) {
    let el = document.getElementById("ha-toast");
    if (!el) { el = document.createElement("div"); el.id = "ha-toast"; document.body.appendChild(el); }
    el.textContent = t;
    el.classList.remove("vis"); void el.offsetWidth; el.classList.add("vis");
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.classList.remove("vis"); }, 3800);
  }
  // Egen lille spørgeboks (pænere end browserens)
  function spoerg(tekst, knapper, felt) {
    return new Promise(function (svar) {
      const b = document.createElement("div");
      b.className = "ha-spoerg";
      b.innerHTML = "<div class='ha-spoerg-boks'><p>" + tekst + "</p>" +
        (felt != null ? "<input type='text' class='ha-spoerg-felt' value='" + esc(felt) + "'>" : "") +
        "<div class='ha-spoerg-knapper'>" + knapper.map(function (k, i) {
          return "<button data-i='" + i + "' class='" + (k.klasse || "") + "'>" + k.tekst + "</button>";
        }).join("") + "</div></div>";
      document.body.appendChild(b);
      const inp = b.querySelector("input");
      if (inp) { inp.focus(); inp.select(); }
      b.addEventListener("click", function (e) {
        const k = e.target.closest("button[data-i]");
        if (!k && e.target !== b) return;
        const i = k ? +k.dataset.i : -1;
        b.remove();
        svar(i < 0 ? null : (felt != null ? (i === 0 ? null : inp.value) : knapper[i].v));
      });
      if (inp) inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { const v = inp.value; b.remove(); svar(v); }
        if (e.key === "Escape") { b.remove(); svar(null); }
        e.stopPropagation();
      });
    });
  }

  // ---------------------------------------------------------------
  //  Siderne, skrifter og farver
  // ---------------------------------------------------------------
  const W = 800, H = 1130, MAKS_SIDER = 40, MARGEN = 40;
  const FONTE = [
    ["Playfair Display", "'Playfair Display', Georgia, serif"],
    ["Merriweather", "Merriweather, Georgia, serif"],
    ["Lora", "Lora, Georgia, serif"],
    ["Libre Baskerville", "'Libre Baskerville', Georgia, serif"],
    ["Old Standard TT", "'Old Standard TT', 'Times New Roman', serif"],
    ["Gotisk avishoved", "UnifrakturMaguntia, 'Old English Text MT', serif"],
    ["Abril Fatface", "'Abril Fatface', Georgia, serif"],
    ["Cinzel", "Cinzel, Georgia, serif"],
    ["Oswald", "Oswald, 'Arial Narrow', sans-serif"],
    ["Bebas Neue", "'Bebas Neue', Impact, sans-serif"],
    ["Roboto", "Roboto, Arial, sans-serif"],
    ["Skrivemaskine", "'Special Elite', 'Courier New', monospace"],
    ["Pacifico", "Pacifico, cursive"],
    ["Dancing Script", "'Dancing Script', cursive"],
    ["Lobster", "Lobster, cursive"],
    ["Georgia", "Georgia, serif"],
    ["Times New Roman", "'Times New Roman', Times, serif"],
    ["Arial", "Arial, Helvetica, sans-serif"],
    ["Verdana", "Verdana, sans-serif"],
    ["Courier New", "'Courier New', monospace"],
    ["Comic Sans", "'Comic Sans MS', 'Comic Neue', cursive"],
    ["Impact", "Impact, 'Arial Black', sans-serif"],
  ];
  function fontFamilie(navn) { const f = FONTE.find(function (x) { return x[0] === navn; }); return f ? f[1] : FONTE[1][1]; }
  (function hentSkrifter() {
    if (document.getElementById("ha-skrifter")) return;
    const l = document.createElement("link");
    l.id = "ha-skrifter"; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400;1,700" +
      "&family=Merriweather:ital,wght@0,300;0,400;0,700;1,400&family=Lora:ital,wght@0,400;0,700;1,400" +
      "&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Old+Standard+TT:ital,wght@0,400;0,700;1,400" +
      "&family=UnifrakturMaguntia&family=Abril+Fatface&family=Cinzel:wght@400;700;900&family=Oswald:wght@300;400;700" +
      "&family=Bebas+Neue&family=Roboto:ital,wght@0,300;0,400;0,700;1,400&family=Special+Elite&family=Pacifico" +
      "&family=Dancing+Script:wght@400;700&family=Lobster&display=swap";
    document.head.appendChild(l);
  })();
  const PALET = ["#5a0f1e", "#7a1628", "#a3243b", "#c9a14a", "#e8c872", "#fbf6ea", "#f3e6c8", "#ffffff",
    "#1c1410", "#3a2a20", "#6b6b6b", "#bdbdbd", "#1d3a6e", "#3f7fd0", "#2f6b3a", "#7cb342",
    "#d9534f", "#f0ad4e", "#ffd54f", "#8e44ad", "#ff7eb6", "#00a3a3", "#000000", "transparent"];
  const SKYGGER = ["none", "0 2px 6px rgba(0,0,0,.25)", "0 6px 18px rgba(0,0,0,.35)", "0 14px 34px rgba(0,0,0,.45)", "6px 6px 0 rgba(0,0,0,.85)", "0 0 18px rgba(232,200,114,.9)"];
  const TSKYGGER = ["none", "1px 1px 2px rgba(0,0,0,.45)", "2px 3px 6px rgba(0,0,0,.55)", "3px 3px 0 rgba(0,0,0,.9)", "0 0 10px rgba(255,220,130,.95)", "0 0 3px #fff, 0 0 8px #fff"];
  const EMOJIER = ("📰 ⭐ 🌟 ✨ 🎉 🎊 🎈 🎁 🏨 🛎 🔑 🍷 🥂 🍾 ☕ 🍰 🍕 🍔 🍿 🎬 🎵 🎶 🎤 📻 📷 🎨 🖼 📚 ✏️ 📅 ⏰ 🏆 🥇 👑 💎 💰 🪙 ❤️ 💛 💜 🔥 ❄️ 🎄 🎅 ☃️ 🌹 🌸 🌻 🌙 ☀️ 🌈 ⚡ 🚂 🚌 ✈️ 🎡 🎢 🎮 🕹 🎲 🧩 ⚽ 🏀 🐶 🐱 🦄 👍 👋 😀 😂 😍 😎 🤩 😮 😢 😡 🙈 💬 📢 📣 ❗ ❓ ✅ ❌ 🆕 🆒").split(" ");
  const FORMER = [["firkant", "▭ Firkant"], ["cirkel", "◯ Cirkel"], ["trekant", "△ Trekant"], ["stjerne", "☆ Stjerne"], ["hjerte", "♡ Hjerte"],
    ["sekskant", "⬡ Sekskant"], ["ruder", "◇ Ruder"], ["pil", "➜ Pil"], ["taleboble", "💬 Taleboble"], ["baand", "🎀 Bånd"], ["skjold", "🛡 Skjold"]];
  const FORM_STI = {
    trekant: "M50 0 L100 100 L0 100 Z",
    stjerne: "M50 0 L61 35 L98 35 L68 57 L79 91 L50 70 L21 91 L32 57 L2 35 L39 35 Z",
    hjerte: "M50 92 C20 70 0 52 0 30 C0 12 13 2 27 2 C38 2 46 8 50 18 C54 8 62 2 73 2 C87 2 100 12 100 30 C100 52 80 70 50 92 Z",
    sekskant: "M25 0 L75 0 L100 50 L75 100 L25 100 L0 50 Z",
    ruder: "M50 0 L100 50 L50 100 L0 50 Z",
    pil: "M0 30 L62 30 L62 4 L100 50 L62 96 L62 70 L0 70 Z",
    taleboble: "M8 0 L92 0 Q100 0 100 8 L100 66 Q100 74 92 74 L40 74 L18 100 L24 74 L8 74 Q0 74 0 66 L0 8 Q0 0 8 0 Z",
    baand: "M0 0 L100 0 L88 50 L100 100 L0 100 L12 50 Z",
    skjold: "M50 0 L100 12 L100 50 C100 78 76 94 50 100 C24 94 0 78 0 50 L0 12 Z",
  };
  const MOENSTRE = [["ingen", "Glat papir"], ["avis", "Avispapir"], ["gammel", "Gammelt papir"], ["linjer", "Linjer"], ["tern", "Tern"], ["prikker", "Prikker"], ["striber", "Striber"], ["damask", "Luksus-mønster"]];
  const RAMMER = [["ingen", "Ingen ramme"], ["tynd", "Tynd streg"], ["dobbelt", "Dobbelt streg"], ["guld", "Guldkant"], ["vinroed", "Vinrød kant"], ["hjoerner", "Pynt i hjørnerne"]];

  // ---------------------------------------------------------------
  //  🖼 Billeder: gemmes på serveren for sig og hentes kun én gang
  // ---------------------------------------------------------------
  const BILLEDER = {}, venterBilleder = {};
  let billedKoe = [], billedTimer = null;
  function billedSrc(src) {
    if (!src) return "";
    const m = /^hvb:(\d+)$/.exec(src);
    if (!m) return /^(https?:|data:image\/)/i.test(src) ? src : "";
    if (BILLEDER[m[1]]) return BILLEDER[m[1]];
    if (!venterBilleder[m[1]]) { venterBilleder[m[1]] = true; billedKoe.push(+m[1]); if (!billedTimer) billedTimer = setTimeout(hentKoe, 30); }
    return "";
  }
  function hentKoe() {
    billedTimer = null;
    const ids = billedKoe.splice(0, 30);
    if (!ids.length) return;
    serverKald("hv_avis_billeder_hent", { p_ids: ids }).then(function (r) {
      Object.keys(r || {}).forEach(function (id) { BILLEDER[id] = r[id]; });
      document.querySelectorAll("img[data-hvb]").forEach(function (img) {
        const v = BILLEDER[img.dataset.hvb];
        if (v && img.getAttribute("src") !== v) img.src = v;
      });
      document.querySelectorAll("[data-hvbbg]").forEach(function (d) {
        const v = BILLEDER[d.dataset.hvbbg];
        if (v) d.style.backgroundImage = "url(" + v + ")";
      });
    }).catch(function () {
      ids.forEach(function (id) { delete venterBilleder[id]; });
    }).then(function () { if (billedKoe.length) hentKoe(); });
  }
  // Gør et billede mindre (højst 1600 punkter) og gem det som webp (jpg hvis browseren ikke kan webp)
  function formindsk(kilde, maks, kval) {
    return new Promise(function (ok, fejl) {
      const img = new Image();
      img.onload = function () {
        const f = Math.min(1, maks / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * f));
        c.height = Math.max(1, Math.round(img.naturalHeight * f));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        let d = "";
        try { d = c.toDataURL("image/webp", kval); } catch (e) { fejl(e); return; }
        if (d.indexOf("data:image/webp") !== 0) d = c.toDataURL("image/jpeg", kval);
        ok({ data: d, b: c.width, h: c.height });
      };
      img.onerror = function () { fejl(new Error("Billedet kunne ikke læses.")); };
      img.src = kilde;
    });
  }
  function filTilData(fil) {
    return new Promise(function (ok, fejl) {
      const r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = function () { fejl(new Error("Filen kunne ikke læses.")); };
      r.readAsDataURL(fil);
    });
  }
  function gemBillede(dataUrl, navn) {
    return Promise.all([formindsk(dataUrl, 1600, 0.86), formindsk(dataUrl, 220, 0.7)]).then(function (r) {
      return kald("hv_avis_billede_gem", { p_data: r[0].data, p_lille: r[1].data, p_navn: navn || "", p_bredde: r[0].b, p_hoejde: r[0].h })
        .then(function (svar) { BILLEDER[svar.id] = r[0].data; return { src: "hvb:" + svar.id, b: r[0].b, h: r[0].h }; });
    });
  }

  // ---------------------------------------------------------------
  //  🧼 Tekst fra editoren gøres "ren" (kun pæn formatering, intet farligt)
  // ---------------------------------------------------------------
  const TAGS = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, BR: 1, DIV: 1, P: 1, SPAN: 1, FONT: 1, A: 1, UL: 1, OL: 1, LI: 1, SUB: 1, SUP: 1, BIG: 1, SMALL: 1, MARK: 1 };
  const SMID = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, IMG: 1, SVG: 1, MATH: 1, LINK: 1, META: 1, FORM: 1, INPUT: 1, TEXTAREA: 1, BUTTON: 1, SELECT: 1, VIDEO: 1, AUDIO: 1 };
  const STIL_OK = ["color", "background-color", "font-weight", "font-style", "text-decoration", "text-decoration-line", "font-size", "font-family", "text-align", "letter-spacing"];
  function rensHtml(html) {
    const t = document.createElement("template");
    t.innerHTML = String(html == null ? "" : html);
    (function gaa(n) {
      Array.from(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) return;
        if (c.nodeType !== 1) { c.remove(); return; }
        if (SMID[c.tagName]) { c.remove(); return; }
        gaa(c);
        if (!TAGS[c.tagName]) { while (c.firstChild) c.parentNode.insertBefore(c.firstChild, c); c.remove(); return; }
        const stil = c.getAttribute("style") || "", farve = c.getAttribute("color"), str = c.getAttribute("size"), face = c.getAttribute("face"), href = c.getAttribute("href");
        Array.from(c.attributes).forEach(function (a) { c.removeAttribute(a.name); });
        if (stil) {
          const ny = [];
          stil.split(";").forEach(function (d) {
            const i = d.indexOf(":"); if (i < 0) return;
            const k = d.slice(0, i).trim().toLowerCase(), v = d.slice(i + 1).trim();
            if (STIL_OK.indexOf(k) >= 0 && !/url\(|expression|javascript/i.test(v)) ny.push(k + ":" + v);
          });
          if (ny.length) c.setAttribute("style", ny.join(";"));
        }
        if (c.tagName === "FONT") { if (farve && /^[#\w(),.\s%]+$/.test(farve)) c.setAttribute("color", farve); if (str && /^\d$/.test(str)) c.setAttribute("size", str); if (face && /^[\w\s,'-]+$/.test(face)) c.setAttribute("face", face); }
        if (c.tagName === "A" && href && /^https?:\/\//i.test(href)) { c.setAttribute("href", href); c.setAttribute("target", "_blank"); c.setAttribute("rel", "noopener"); }
      });
    })(t.content);
    return t.innerHTML;
  }

  // ---------------------------------------------------------------
  //  🖨 Tegn en side (bruges af editoren, læseren, telefonen og panelet)
  // ---------------------------------------------------------------
  function erstat(html, info) {
    return html.replace(/\{(nummer|dato|side|sider|titel|undertitel)\}/g, function (_, k) {
      if (k === "nummer") return esc(info.nummer || 1);
      if (k === "dato") return esc(datoTekst(info.udgivet || Date.now()));
      if (k === "side") return esc(info.side || 1);
      if (k === "sider") return esc(info.sider || 1);
      if (k === "titel") return esc(info.titel || "Hello Vera Hotelavis");
      return esc(info.undertitel || "");
    });
  }
  function baggrund(s) {
    const lag = [];
    const m = s.moenster || "ingen";
    if (m === "avis") lag.push("radial-gradient(rgba(60,40,20,.07) 1px, transparent 1.4px) 0 0/5px 5px", "linear-gradient(180deg, rgba(255,255,255,.25), rgba(120,90,50,.06))");
    if (m === "gammel") lag.push("radial-gradient(ellipse at center, rgba(255,250,235,0) 55%, rgba(140,95,40,.28) 100%)", "radial-gradient(rgba(90,60,20,.08) 1px, transparent 1.6px) 0 0/7px 7px");
    if (m === "linjer") lag.push("repeating-linear-gradient(180deg, transparent 0 27px, rgba(90,15,30,.13) 27px 28px)");
    if (m === "tern") lag.push("linear-gradient(rgba(90,15,30,.08) 1px, transparent 1px) 0 0/24px 24px", "linear-gradient(90deg, rgba(90,15,30,.08) 1px, transparent 1px) 0 0/24px 24px");
    if (m === "prikker") lag.push("radial-gradient(rgba(201,161,74,.45) 2px, transparent 2.5px) 0 0/22px 22px");
    if (m === "striber") lag.push("repeating-linear-gradient(90deg, rgba(201,161,74,.12) 0 18px, transparent 18px 36px)");
    if (m === "damask") lag.push("radial-gradient(circle at 25% 25%, rgba(201,161,74,.18) 0 6px, transparent 7px) 0 0/48px 48px", "radial-gradient(circle at 75% 75%, rgba(201,161,74,.12) 0 10px, transparent 11px) 0 0/48px 48px", "linear-gradient(45deg, rgba(122,22,40,.05) 25%, transparent 25% 75%, rgba(122,22,40,.05) 75%) 0 0/48px 48px");
    const bund = s.bg2 ? "linear-gradient(" + (s.bgVinkel || 180) + "deg, " + (s.bg || "#fbf6ea") + ", " + s.bg2 + ")" : (s.bg || "#fbf6ea");
    return { lag: lag, bund: bund };
  }
  function tegnSide(side, el, info, redigering) {
    side = side || {};
    el.innerHTML = "";
    el.classList.add("ha-side");
    const b = baggrund(side);
    el.style.background = b.lag.concat([b.bund]).join(", ");
    if (side.bgBillede) {
      const bb = document.createElement("div");
      bb.className = "ha-side-bb";
      const src = billedSrc(side.bgBillede);
      const m = /^hvb:(\d+)$/.exec(side.bgBillede);
      if (m) bb.dataset.hvbbg = m[1];
      if (src) bb.style.backgroundImage = "url(" + src + ")";
      bb.style.opacity = side.bgBilledeLys == null ? 1 : side.bgBilledeLys;
      bb.style.backgroundSize = side.bgBilledeFit || "cover";
      el.appendChild(bb);
    }
    el.dataset.ramme = side.ramme || "ingen";
    (side.el || []).forEach(function (e, i) {
      if (e.skjult && !redigering) return;
      el.appendChild(tegnElement(e, info, redigering, i));
    });
    return el;
  }
  function kantCss(e) { return e.kant ? e.kant + "px " + (e.kantStil || "solid") + " " + (e.kantFarve || "#1c1410") : "none"; }
  function tegnElement(e, info, redigering, z) {
    const d = document.createElement("div");
    d.className = "ha-el ha-" + e.t + (e.skjult ? " ha-skjult" : "");
    d.dataset.id = e.id;
    const s = d.style;
    s.left = e.x + "px"; s.top = e.y + "px"; s.width = e.w + "px"; s.height = e.h + "px";
    s.zIndex = z + 1;
    if (e.rot) s.transform = "rotate(" + e.rot + "deg)";
    if (e.o != null && e.o < 1) s.opacity = e.o;
    if (e.t === "tekst") {
      if (e.fyld) s.background = e.fyld2 ? "linear-gradient(" + (e.vinkel || 180) + "deg, " + e.fyld + ", " + e.fyld2 + ")" : e.fyld;
      s.border = kantCss(e);
      if (e.radius) s.borderRadius = e.radius + "px";
      if (e.skygge) s.boxShadow = SKYGGER[e.skygge] || "none";
      if (e.kantVenstre) s.borderLeft = e.kantVenstre + "px solid " + (e.kantFarve || "#c9a14a");
      s.padding = (e.pad || 0) + "px";
      s.justifyContent = e.lodret === "midt" ? "center" : e.lodret === "bund" ? "flex-end" : "flex-start";
      const t = document.createElement("div");
      t.className = "ha-tekst" + (e.drop ? " ha-drop" : "");
      const ts = t.style;
      ts.fontFamily = fontFamilie(e.font);
      ts.fontSize = (e.str || 16) + "px";
      ts.color = e.farve || "#1c1410";
      ts.fontWeight = e.fed ? (e.fed === true ? 700 : e.fed) : 400;
      ts.fontStyle = e.kursiv ? "italic" : "normal";
      ts.textDecoration = [e.under ? "underline" : "", e.gennem ? "line-through" : ""].join(" ").trim() || "none";
      ts.textAlign = e.just || "left";
      ts.lineHeight = e.lh || 1.35;
      ts.letterSpacing = (e.ls || 0) + "px";
      if (e.store) ts.textTransform = e.store;
      if (e.spalter > 1) { ts.columnCount = e.spalter; ts.columnGap = (e.spalteMellem || 22) + "px"; if (e.spalteLinje) ts.columnRule = "1px solid " + (e.kantFarve || "rgba(0,0,0,.25)"); }
      if (e.tskygge) ts.textShadow = TSKYGGER[e.tskygge] || "none";
      if (e.omrids) { ts.webkitTextStroke = e.omrids + "px " + (e.omridsFarve || "#000"); ts.paintOrder = "stroke fill"; }
      if (e.farve2) { ts.backgroundImage = "linear-gradient(" + (e.vinkel2 || 90) + "deg, " + (e.farve || "#000") + ", " + e.farve2 + ")"; ts.webkitBackgroundClip = "text"; ts.backgroundClip = "text"; ts.color = "transparent"; }
      if (e.drop) t.style.setProperty("--ha-drop-farve", e.dropFarve || "#7a1628");
      t.innerHTML = erstat(rensHtml(e.tekst || ""), info || {});
      d.appendChild(t);
    } else if (e.t === "billede") {
      if (e.radius) s.borderRadius = e.form === "cirkel" ? "50%" : e.radius + "px";
      else if (e.form === "cirkel") s.borderRadius = "50%";
      s.border = kantCss(e);
      if (e.skygge) s.boxShadow = SKYGGER[e.skygge] || "none";
      if (e.fyld) s.background = e.fyld;
      if (e.pad) s.padding = e.pad + "px";
      const img = document.createElement("img");
      img.alt = "";
      img.draggable = false;
      const m = /^hvb:(\d+)$/.exec(e.src || "");
      if (m) img.dataset.hvb = m[1];
      const src = billedSrc(e.src);
      if (src) img.src = src; else if (!m) d.classList.add("ha-tomt");
      img.style.objectFit = e.fit || "cover";
      img.style.objectPosition = (e.fx == null ? 50 : e.fx) + "% " + (e.fy == null ? 50 : e.fy) + "%";
      if (e.form === "cirkel" || e.radius) img.style.borderRadius = "inherit";
      const f = [];
      if (e.gra) f.push("grayscale(" + e.gra + "%)");
      if (e.sepia) f.push("sepia(" + e.sepia + "%)");
      if (e.lys != null && e.lys !== 100) f.push("brightness(" + e.lys + "%)");
      if (e.kontrast != null && e.kontrast !== 100) f.push("contrast(" + e.kontrast + "%)");
      if (e.maet != null && e.maet !== 100) f.push("saturate(" + e.maet + "%)");
      if (e.sloer) f.push("blur(" + e.sloer + "px)");
      if (f.length) img.style.filter = f.join(" ");
      const tr = [];
      if (e.spejl) tr.push("scaleX(-1)");
      if (e.zoom && e.zoom !== 100) tr.push("scale(" + e.zoom / 100 + ")");
      if (tr.length) img.style.transform = tr.join(" ");
      d.appendChild(img);
      if (!src && !m) { const p = document.createElement("span"); p.className = "ha-tomt-tekst"; p.textContent = redigering ? "🖼 Dobbeltklik for at vælge billede" : ""; d.appendChild(p); }
    } else if (e.t === "form") {
      if (e.skygge) s.filter = "drop-shadow(" + (SKYGGER[e.skygge] || "none").replace(/rgba\(0,0,0,\.(\d+)\)/, "rgba(0,0,0,.$1)") + ")";
      const gid = "hag" + e.id;
      const fyld = e.fyld2 ? "url(#" + gid + ")" : (e.fyld || "none");
      const kant = e.kant ? " stroke='" + esc(e.kantFarve || "#1c1410") + "' stroke-width='" + e.kant + "' vector-effect='non-scaling-stroke'" + (e.kantStil === "dashed" ? " stroke-dasharray='8 6'" : e.kantStil === "dotted" ? " stroke-dasharray='2 5' stroke-linecap='round'" : "") : "";
      let figur;
      if (e.form === "cirkel") figur = "<ellipse cx='50' cy='50' rx='50' ry='50' fill='" + esc(fyld) + "'" + kant + "/>";
      else if (FORM_STI[e.form]) figur = "<path d='" + FORM_STI[e.form] + "' fill='" + esc(fyld) + "'" + kant + "/>";
      else {
        const r = Math.min(50, (e.radius || 0) / Math.max(1, Math.min(e.w, e.h)) * 100);
        figur = "<rect x='0' y='0' width='100' height='100' rx='" + (r * Math.min(e.w, e.h) / e.w) + "' ry='" + (r * Math.min(e.w, e.h) / e.h) + "' fill='" + esc(fyld) + "'" + kant + "/>";
      }
      d.innerHTML = "<svg viewBox='-1 -1 102 102' preserveAspectRatio='none' width='100%' height='100%' style='overflow:visible'>" +
        (e.fyld2 ? "<defs><linearGradient id='" + gid + "' gradientTransform='rotate(" + ((e.vinkel || 180) - 90) + " .5 .5)'><stop offset='0' stop-color='" + esc(e.fyld || "#fff") + "'/><stop offset='1' stop-color='" + esc(e.fyld2) + "'/></linearGradient></defs>" : "") +
        figur + "</svg>";
    } else if (e.t === "linje") {
      const l = document.createElement("div");
      l.className = "ha-linje-streg";
      const tyk = e.tyk || 2;
      l.style.borderTop = (e.stil === "double" ? Math.max(3, tyk) : tyk) + "px " + (e.stil || "solid") + " " + (e.farve || "#1c1410");
      d.appendChild(l);
    } else if (e.t === "emoji") {
      d.textContent = e.tegn || "⭐";
      s.fontSize = Math.round(Math.min(e.w, e.h) * 0.86) + "px";
      if (e.tskygge) s.textShadow = TSKYGGER[e.tskygge] || "none";
    }
    if (e.link && !redigering && /^https?:\/\//i.test(e.link)) {
      d.classList.add("ha-har-link");
      d.addEventListener("click", function () { window.open(e.link, "_blank", "noopener"); });
    }
    return d;
  }

  // ---------------------------------------------------------------
  //  🧩 Nye ting og skabeloner
  // ---------------------------------------------------------------
  const STD_TEKST = { t: "tekst", font: "Merriweather", str: 15, farve: "#1c1410", lh: 1.5, just: "left", pad: 0 };
  function ny(type, mere) {
    const base = type === "tekst" ? STD_TEKST : type === "billede" ? { t: "billede", fit: "cover", src: "" } :
      type === "form" ? { t: "form", form: "firkant", fyld: "#c9a14a" } : type === "linje" ? { t: "linje", tyk: 2, farve: "#1c1410", stil: "solid" } :
      { t: "emoji", tegn: "⭐" };
    return Object.assign({ id: nyId(), x: 100, y: 100, w: 300, h: 120, rot: 0 }, kopi(base), mere || {});
  }
  const LOREM = "Skriv din artikel her. Klik to gange på teksten for at skrive. Du kan vælge skrift, størrelse, farve og spalter i panelet til højre.<br><br>" +
    "Hotellets gæster har haft en travl uge med fester i arenaen, ture med Vera Express og hyggelige aftener i caféen. Her kan du fortælle om alt det, der sker på HELLO VERA.";
  const T = {
    overskrift: function (m) { return ny("tekst", Object.assign({ font: "Playfair Display", str: 52, fed: 900, lh: 1.05, tekst: "Stor overskrift", h: 130, w: 720, x: 40 }, m)); },
    underrubrik: function (m) { return ny("tekst", Object.assign({ font: "Lora", str: 22, kursiv: true, farve: "#5a0f1e", lh: 1.3, tekst: "En kort tekst, der fortæller hvad artiklen handler om", h: 70, w: 720, x: 40 }, m)); },
    broed: function (m) { return ny("tekst", Object.assign({ font: "Merriweather", str: 14, lh: 1.6, just: "justify", spalter: 2, spalteMellem: 26, tekst: LOREM, w: 720, h: 360, x: 40, drop: true }, m)); },
    byline: function (m) { return ny("tekst", Object.assign({ font: "Oswald", str: 13, store: "uppercase", ls: 1.5, farve: "#7a1628", tekst: "Af Pavla · chefredaktør", h: 26, w: 360, x: 40 }, m)); },
    kicker: function (m) { return ny("tekst", Object.assign({ font: "Oswald", str: 15, fed: 700, store: "uppercase", ls: 2, farve: "#fff", fyld: "#7a1628", pad: 6, tekst: "Nyhed", h: 34, w: 140, x: 40, just: "center", lodret: "midt" }, m)); },
    billedtekst: function (m) { return ny("tekst", Object.assign({ font: "Lora", str: 12, kursiv: true, farve: "#5c4a3c", tekst: "Billedtekst: hvem, hvad og hvor", h: 40, w: 420, x: 40 }, m)); },
    citat: function (m) { return ny("tekst", Object.assign({ font: "Playfair Display", str: 26, kursiv: true, farve: "#5a0f1e", lh: 1.3, kantVenstre: 6, kantFarve: "#c9a14a", pad: 16, tekst: "»Et godt citat fra artiklen står her«", h: 150, w: 330, x: 430 }, m)); },
    fakta: function (m) { return ny("tekst", Object.assign({ font: "Roboto", str: 14, lh: 1.5, fyld: "#f3e6c8", kant: 2, kantFarve: "#c9a14a", radius: 8, pad: 16, tekst: "<b>FAKTA</b><br>• Første punkt<br>• Andet punkt<br>• Tredje punkt", h: 170, w: 260, x: 500 }, m)); },
    billede: function (m) { return ny("billede", Object.assign({ x: 40, y: 300, w: 720, h: 380 }, m)); },
    streg: function (m) { return ny("linje", Object.assign({ x: 40, w: 720, h: 12, tyk: 2 }, m)); },
  };
  function avishoved(y) {
    return [
      ny("linje", { x: 40, y: y, w: 720, h: 12, tyk: 4, stil: "double", farve: "#7a1628" }),
      ny("tekst", { x: 40, y: y + 14, w: 720, h: 112, font: "Gotisk avishoved", str: 84, farve: "#5a0f1e", just: "center", lh: 1.15, tekst: "Hello Vera", tskygge: 0 }),
      ny("tekst", { x: 40, y: y + 124, w: 720, h: 30, font: "Cinzel", str: 18, fed: 700, ls: 10, farve: "#c9a14a", just: "center", tekst: "HOTELAVIS" }),
      ny("linje", { x: 40, y: y + 156, w: 720, h: 12, tyk: 4, stil: "double", farve: "#7a1628" }),
      ny("tekst", { x: 40, y: y + 170, w: 720, h: 24, font: "Old Standard TT", str: 13, kursiv: true, farve: "#3a2a20", just: "center", tekst: "Nr. {nummer} · {dato} · Gratis for alle gæster på HELLO VERA" }),
      ny("linje", { x: 40, y: y + 196, w: 720, h: 8, tyk: 1, farve: "#3a2a20" }),
    ];
  }
  function sidetal() { return ny("tekst", { x: 40, y: 1086, w: 720, h: 22, font: "Old Standard TT", str: 12, farve: "#6b5848", just: "center", tekst: "{titel} · Nr. {nummer} · Side {side} af {sider}" }); }
  const SKABELONER = [
    { id: "forside", navn: "📰 Forside", lav: function () {
      return { bg: "#fbf6ea", moenster: "avis", el: avishoved(30).concat([
        T.kicker({ y: 250, tekst: "Forsiden" }),
        T.overskrift({ y: 290, h: 140, str: 60, tekst: "Den store nyhed fra hotellet" }),
        T.underrubrik({ y: 430, h: 60 }),
        T.billede({ y: 500, h: 330 }),
        T.billedtekst({ y: 834, w: 720 }),
        T.broed({ y: 880, h: 190, w: 470, str: 13 }),
        T.fakta({ x: 530, y: 880, w: 230, h: 190, tekst: "<b>I DAGENS AVIS</b><br>• Ugens gæst – side 2<br>• Events – side 3<br>• Quiz og horoskop – side 4" }),
      ]) };
    } },
    { id: "artikel", navn: "📝 Artikel", lav: function () {
      return { bg: "#fbf6ea", moenster: "avis", el: [
        T.kicker({ y: 40 }), T.overskrift({ y: 84, h: 120 }), T.underrubrik({ y: 206 }), T.byline({ y: 280 }), T.streg({ y: 310, tyk: 1 }),
        T.billede({ y: 330, h: 340 }), T.billedtekst({ y: 674, w: 720 }),
        T.broed({ y: 720, h: 350, spalter: 3, str: 13 }), sidetal(),
      ] };
    } },
    { id: "billeder", navn: "🖼 Billedside", lav: function () {
      return { bg: "#1c1410", el: [
        T.overskrift({ y: 40, h: 80, str: 46, farve: "#e8c872", just: "center", tekst: "Ugens billeder" }),
        T.streg({ y: 124, farve: "#c9a14a" }),
        T.billede({ x: 40, y: 150, w: 350, h: 400, kant: 6, kantFarve: "#fbf6ea" }), T.billede({ x: 410, y: 150, w: 350, h: 400, kant: 6, kantFarve: "#fbf6ea", rot: 2 }),
        T.billede({ x: 40, y: 600, w: 350, h: 400, kant: 6, kantFarve: "#fbf6ea", rot: -2 }), T.billede({ x: 410, y: 600, w: 350, h: 400, kant: 6, kantFarve: "#fbf6ea" }),
        T.billedtekst({ x: 40, y: 1014, w: 720, farve: "#f3e6c8", just: "center", tekst: "Send dine bedste billeder til redaktionen!" }),
        Object.assign(sidetal(), { farve: "#c9a14a" }),
      ] };
    } },
    { id: "interview", navn: "🎤 Interview", lav: function () {
      return { bg: "#f3e6c8", moenster: "damask", el: [
        T.kicker({ y: 40, tekst: "Ugens gæst" }),
        T.billede({ x: 40, y: 90, w: 300, h: 300, form: "cirkel", kant: 6, kantFarve: "#c9a14a", skygge: 2 }),
        T.overskrift({ x: 370, y: 110, w: 390, h: 170, str: 44, tekst: "Mød hotellets gæst" }),
        T.underrubrik({ x: 370, y: 290, w: 390, h: 90, str: 19 }),
        T.broed({ y: 430, h: 460, spalter: 2, drop: false, tekst: "<b>Hvor længe har du boet på hotellet?</b><br>Skriv svaret her.<br><br><b>Hvad er dit yndlingsrum?</b><br>Skriv svaret her.<br><br><b>Hvem er din bedste ven på hotellet?</b><br>Skriv svaret her.<br><br><b>Hvad ønsker du dig mest?</b><br>Skriv svaret her." }),
        T.citat({ x: 120, y: 900, w: 560, h: 150, just: "center", kantVenstre: 0, kant: 0, tekst: "»Det bedste citat fra interviewet«" }),
        sidetal(),
      ] };
    } },
    { id: "events", navn: "📅 Events", lav: function () {
      const el = [T.overskrift({ y: 40, h: 90, just: "center", tekst: "Det sker på HELLO VERA" }), T.streg({ y: 136, tyk: 4, stil: "double", farve: "#7a1628" })];
      ["Mandag", "Onsdag", "Fredag", "Lørdag", "Søndag"].forEach(function (d, i) {
        const y = 170 + i * 175;
        el.push(ny("form", { x: 40, y: y, w: 720, h: 155, form: "firkant", fyld: i % 2 ? "#f3e6c8" : "#fbf6ea", kant: 2, kantFarve: "#c9a14a", radius: 14 }));
        el.push(ny("tekst", { x: 60, y: y + 20, w: 150, h: 115, font: "Bebas Neue", str: 40, farve: "#7a1628", just: "center", lodret: "midt", tekst: d + "<br><span style='font-size:22px'>kl. 19.00</span>", lh: 1 }));
        el.push(ny("tekst", { x: 230, y: y + 20, w: 510, h: 115, font: "Merriweather", str: 15, lh: 1.5, lodret: "midt", tekst: "<b>Navn på eventet</b><br>Hvad sker der, og hvor? Fx quiz i arenaen eller film i biografen." }));
      });
      el.push(sidetal());
      return { bg: "#fbf6ea", el: el };
    } },
    { id: "annoncer", navn: "📢 Annoncer", lav: function () {
      const el = [T.overskrift({ y: 40, h: 80, str: 44, just: "center", tekst: "Annoncer" })];
      [["#7a1628", "#fff", "TIL SALG"], ["#c9a14a", "#1c1410", "SØGES"], ["#1d3a6e", "#fff", "TILBUD"], ["#2f6b3a", "#fff", "NYHED"]].forEach(function (a, i) {
        const x = 40 + (i % 2) * 370, y = 150 + Math.floor(i / 2) * 460;
        el.push(ny("tekst", { x: x, y: y, w: 350, h: 430, fyld: a[0], farve: a[1], radius: 10, pad: 22, skygge: 1, font: "Oswald", str: 18, just: "center", lodret: "midt", lh: 1.4,
          tekst: "<span style='font-size:44px;font-weight:700'>" + a[2] + "</span><br><br>Skriv din annonce her. Hvad, hvor meget og hvem man skal skrive til." }));
      });
      el.push(sidetal());
      return { bg: "#fbf6ea", moenster: "prikker", el: el };
    } },
    { id: "sjov", navn: "🧩 Underholdning", lav: function () {
      return { bg: "#fbf6ea", el: [
        T.overskrift({ y: 40, h: 80, just: "center", tekst: "Sjov & spil" }),
        ny("tekst", { x: 40, y: 150, w: 350, h: 420, fyld: "#f3e6c8", radius: 12, pad: 18, kant: 2, kantFarve: "#c9a14a", font: "Merriweather", str: 15, lh: 1.6, tekst: "<b style='font-size:24px'>❓ Ugens quiz</b><br><br>1. Hvad hedder hotellets tog?<br>2. Hvor mange Glimt koster en Stella?<br>3. Hvem er hotellets ejer?<br><br><i>Svarene står på bagsiden!</i>" }),
        ny("tekst", { x: 410, y: 150, w: 350, h: 420, fyld: "#1c1410", farve: "#f3e6c8", radius: 12, pad: 18, font: "Lora", str: 15, lh: 1.6, tekst: "<b style='font-size:24px;color:#e8c872'>🔮 Horoskop</b><br><br><b>Vædderen:</b> En ny ven venter i caféen.<br><b>Tyren:</b> Spar dine Glimt i denne uge.<br><b>Tvillingerne:</b> Dans løs i Lysreaktion!" }),
        ny("tekst", { x: 40, y: 600, w: 720, h: 200, fyld: "#7a1628", farve: "#fff", radius: 12, pad: 22, font: "Pacifico", str: 24, just: "center", lodret: "midt", tekst: "😂 Ugens vits:<br>Hvorfor tog piccoloen stigen med? Fordi han skulle på tagterrassen!" }),
        ny("emoji", { x: 640, y: 540, w: 120, h: 120, tegn: "🎲", rot: 12 }),
        ny("tekst", { x: 40, y: 830, w: 720, h: 230, font: "Merriweather", str: 15, kant: 2, kantStil: "dashed", kantFarve: "#7a1628", pad: 18, radius: 12, tekst: "<b style='font-size:22px'>✉️ Brevkassen</b><br>Har du et spørgsmål til redaktionen? Skriv til Pavla, så kommer svaret måske i næste nummer." }),
        sidetal(),
      ] };
    } },
    { id: "bagside", navn: "🔚 Bagside", lav: function () {
      return { bg: "#5a0f1e", bg2: "#2a0710", el: [
        ny("tekst", { x: 40, y: 360, w: 720, h: 130, font: "Gotisk avishoved", str: 90, farve: "#e8c872", just: "center", tekst: "Hello Vera" }),
        ny("tekst", { x: 40, y: 500, w: 720, h: 60, font: "Cinzel", str: 22, ls: 6, farve: "#f3e6c8", just: "center", tekst: "TAK FORDI DU LÆSTE MED" }),
        ny("linje", { x: 250, y: 570, w: 300, h: 10, farve: "#c9a14a", tyk: 2 }),
        ny("tekst", { x: 40, y: 600, w: 720, h: 120, font: "Lora", str: 18, kursiv: true, farve: "#f3e6c8", just: "center", tekst: "Næste nummer udkommer snart.<br>Se det i appen 📰 Hotelavis på din telefon." }),
        ny("emoji", { x: 350, y: 220, w: 100, h: 100, tegn: "🛎" }),
      ] };
    } },
    { id: "tom", navn: "⬜ Tom side", lav: function () { return { bg: "#fbf6ea", el: [] }; } },
  ];
  function skabelon(id) { const s = SKABELONER.find(function (x) { return x.id === id; }) || SKABELONER[SKABELONER.length - 1]; return s.lav(); }

  // ---------------------------------------------------------------
  //  📡 Serveren
  // ---------------------------------------------------------------
  let liste = { aviser: [], mine_laest: [], ejer: false }, listeHentet = false, listeFejl = "";
  function hentListe() {
    if (!online()) { listeFejl = "Log ind for at se Hotelavisen."; return Promise.resolve(liste); }
    return kald("hv_avis_liste").then(function (r) { liste = r || liste; listeHentet = true; listeFejl = ""; tjekNyAvis(); return liste; })
      .catch(function (e) { listeFejl = fejlTekst(e); return liste; });
  }
  function hentAvis(id) { return kald("hv_avis_hent", { p_id: id }); }

  // ===============================================================
  //  ✏️ AVIS-EDITOREN (kun ejeren)
  // ===============================================================
  const ed = { avis: null, sider: [], nr: 0, valgt: null, zoom: 0.7, gitter: false, snap: true, margen: true,
    undo: [], redo: [], infoBeskidt: false, gemmer: false, fane: "side", tilfoej: "tekst", tekstEl: null, udklip: null, rod: null };
  let sidstSnap = 0, sidstSnapNoegle = "";
  function side() { return ed.sider[ed.nr] ? ed.sider[ed.nr].data : { el: [] }; }
  function valgtEl() { const s = side(); return (s.el || []).find(function (e) { return e.id === ed.valgt; }) || null; }
  function infoFor(nr) {
    const a = ed.avis || {};
    return { nummer: a.nummer, titel: a.titel, undertitel: a.undertitel, udgivet: a.udgivet, side: nr + 1, sider: ed.sider.length };
  }
  function $(sel) { return ed.rod ? ed.rod.querySelector(sel) : null; }

  function aabnEditor(id) {
    if (!maaLave()) { toast("Kun ejeren og avismedarbejdere kan lave Hotelavisen."); return; }
    if (!online()) { toast("Log ind på serveren for at lave avisen."); return; }
    toast("📰 Åbner avisen …");
    hentAvis(id).then(function (r) {
      ed.avis = r.avis; ed.sider = (r.sider || []).map(function (s) { return { id: s.id, data: rydSide(s.data), beskidt: false }; });
      ed.nr = 0; ed.valgt = null; ed.undo = []; ed.redo = []; ed.infoBeskidt = false; ed.fane = "side";
      byggEditor();
      tilpasZoom();
      tegnAlt();
    }).catch(function (e) { toast("⚠️ " + fejlTekst(e)); });
  }
  function rydSide(d) { d = d && typeof d === "object" ? d : {}; if (!Array.isArray(d.el)) d.el = []; return d; }

  function byggEditor() {
    if (ed.rod) ed.rod.remove();
    const r = document.createElement("div");
    r.id = "ha-ed";
    r.innerHTML =
      "<header class='ha-top'>" +
        "<div class='ha-logo'><span>📰</span><b>HELLO VERA</b><i>Hotelavis</i></div>" +
        "<label class='ha-top-felt ha-top-titel'><small>Avisens navn</small><input data-info='titel' maxlength='60'></label>" +
        "<label class='ha-top-felt ha-top-nr'><small>Nr.</small><input data-info='nummer' type='number' min='1' max='9999'></label>" +
        "<label class='ha-top-felt ha-top-under'><small>Undertitel / tema</small><input data-info='undertitel' maxlength='80' placeholder='fx Juleudgaven'></label>" +
        "<span class='ha-status'></span>" +
        "<span class='ha-mellem'></span>" +
        "<button data-h='fortryd' title='Fortryd (Ctrl+Z)'>↶</button><button data-h='gentag' title='Gentag (Ctrl+Y)'>↷</button>" +
        "<span class='ha-zoom'><button data-h='zoom-'>−</button><b class='ha-zoom-tal'>70%</b><button data-h='zoom+'>+</button><button data-h='zoom-tilpas' title='Tilpas til skærmen'>⤢</button></span>" +
        "<button data-h='vis' title='Se avisen som spillerne ser den'>👁 Forhåndsvis</button>" +
        "<button data-h='print' title='Udskriv eller gem som PDF'>🖨</button>" +
        "<button data-h='gem' class='ha-gem'>💾 Gem</button>" +
        "<button data-h='udgiv' class='ha-udgiv'>🚀 Udgiv</button>" +
        "<button data-h='luk' class='ha-luk' title='Gem og luk'>✕</button>" +
      "</header>" +
      "<div class='ha-krop'>" +
        "<aside class='ha-sider'><div class='ha-sider-top'><b>Sider</b><span class='ha-sidetal'></span></div><div class='ha-sider-liste'></div>" +
          "<button data-h='ny-side' class='ha-ny-side'>➕ Ny side</button></aside>" +
        "<aside class='ha-tilfoej'><div class='ha-tilfoej-faner'></div><div class='ha-tilfoej-indhold'></div></aside>" +
        "<main class='ha-midt'>" +
          "<div class='ha-vaerktoej'>" +
            "<label><input type='checkbox' data-skift='snap'> 🧲 Hæft til kanter</label>" +
            "<label><input type='checkbox' data-skift='gitter'> # Gitter</label>" +
            "<label><input type='checkbox' data-skift='margen'> ▭ Margen</label>" +
            "<span class='ha-mellem'></span><span class='ha-tip'>Træk for at flytte · træk i hjørnerne for at ændre størrelse · ⟳ drejer · dobbeltklik på tekst for at skrive</span>" +
          "</div>" +
          "<div class='ha-scroll'><div class='ha-ark-holder'><div class='ha-lag'><div class='ha-ark'></div><div class='ha-hjaelpelinjer'></div><div class='ha-valg' hidden>" +
            "<i data-greb='nw'></i><i data-greb='n'></i><i data-greb='ne'></i><i data-greb='e'></i><i data-greb='se'></i><i data-greb='s'></i><i data-greb='sw'></i><i data-greb='w'></i><b data-greb='rot' title='Drej'>⟳</b>" +
          "</div></div></div></div>" +
          "<div class='ha-tekstbar' hidden>" +
            "<button data-cmd='bold' title='Fed'><b>F</b></button><button data-cmd='italic' title='Kursiv'><i>K</i></button><button data-cmd='underline' title='Understreget'><u>U</u></button><button data-cmd='strikeThrough' title='Gennemstreget'><s>S</s></button>" +
            "<label title='Farve på det markerede'>🎨<input type='color' data-cmdfarve='foreColor' value='#7a1628'></label>" +
            "<label title='Overstreg det markerede'>🖍<input type='color' data-cmdfarve='hiliteColor' value='#ffe58a'></label>" +
            "<button data-cmd='insertUnorderedList' title='Punktliste'>•</button><button data-cmd='insertOrderedList' title='Nummerliste'>1.</button>" +
            "<button data-cmd='superscript' title='Hævet'>x²</button><button data-cmd='createLink' title='Link'>🔗</button>" +
            "<select data-indsaet title='Indsæt automatisk tekst'><option value=''>{ } Indsæt</option><option value='{nummer}'>Avisens nummer</option><option value='{dato}'>Dato</option><option value='{side}'>Sidetal</option><option value='{sider}'>Antal sider</option><option value='{titel}'>Avisens navn</option><option value='{undertitel}'>Undertitel</option></select>" +
            "<button data-cmd='removeFormat' title='Fjern formatering'>⌫</button><button data-h='tekst-faerdig' class='ha-faerdig'>✔ Færdig</button>" +
          "</div>" +
        "</main>" +
        "<aside class='ha-hoejre'><div class='ha-hoejre-faner'><button data-fane='valgt'>✏️ Valgt</button><button data-fane='side'>📄 Side</button><button data-fane='lag'>🗂 Lag</button></div><div class='ha-hoejre-indhold'></div></aside>" +
      "</div>" +
      "<input type='file' accept='image/*' class='ha-fil' hidden multiple>";
    document.body.appendChild(r);
    ed.rod = r;
    document.body.classList.add("ha-ed-aaben");

    r.addEventListener("click", klikEditor);
    r.addEventListener("input", inputEditor);
    r.addEventListener("change", inputEditor);
    const ark = $(".ha-ark-holder");
    ark.addEventListener("pointerdown", trykArk);
    ark.addEventListener("dblclick", dobbeltKlik);
    $(".ha-scroll").addEventListener("pointerdown", function (e) { if (e.target === this || e.target.classList.contains("ha-ark-holder")) vaelg(null); });
    $(".ha-scroll").addEventListener("wheel", function (e) { if (e.ctrlKey) { e.preventDefault(); saetZoom(ed.zoom * (e.deltaY < 0 ? 1.1 : 0.9)); } }, { passive: false });
    // træk billeder ind fra computeren
    ark.addEventListener("dragover", function (e) { e.preventDefault(); });
    ark.addEventListener("drop", function (e) {
      e.preventDefault();
      const filer = Array.from((e.dataTransfer && e.dataTransfer.files) || []).filter(function (f) { return /^image\//.test(f.type); });
      if (!filer.length) return;
      const p = punkt(e);
      uploadFiler(filer, p.x, p.y);
    });
    r.querySelector(".ha-fil").addEventListener("change", function () {
      const filer = Array.from(this.files || []);
      this.value = "";
      if (filer.length) uploadFiler(filer);
    });
    $(".ha-tekstbar").addEventListener("mousedown", function (e) { if (e.target.tagName !== "SELECT" && e.target.tagName !== "INPUT") e.preventDefault(); });
    tegnTilfoej();
  }
  function tegnAlt() { tegnTop(); tegnSiderListe(); tegnArk(); tegnHoejre(); }

  function tegnTop() {
    const a = ed.avis;
    ed.rod.querySelectorAll("[data-info]").forEach(function (i) { if (document.activeElement !== i) i.value = a[i.dataset.info] == null ? "" : a[i.dataset.info]; });
    const st = $(".ha-status");
    st.className = "ha-status " + (a.status === "udgivet" ? "udgivet" : "kladde");
    st.textContent = a.status === "udgivet" ? "🟢 Udgivet" : "📝 Kladde";
    $(".ha-udgiv").textContent = a.status === "udgivet" ? "⏸ Træk tilbage" : "🚀 Udgiv";
    visGemStatus();
    ed.rod.querySelectorAll("[data-skift]").forEach(function (c) { c.checked = !!ed[c.dataset.skift]; });
  }
  function beskidt() { return ed.infoBeskidt || ed.sider.some(function (s) { return s.beskidt; }); }
  function visGemStatus() {
    const g = $(".ha-gem");
    if (!g) return;
    g.textContent = ed.gemmer ? "⏳ Gemmer …" : beskidt() ? "💾 Gem" : "✔ Gemt";
    g.classList.toggle("beskidt", beskidt());
  }

  // ---------- Siderne i venstre side ----------
  function tegnSiderListe() {
    const l = $(".ha-sider-liste");
    l.innerHTML = "";
    ed.sider.forEach(function (s, i) {
      const k = document.createElement("div");
      k.className = "ha-thumb" + (i === ed.nr ? " valgt" : "");
      k.dataset.nr = i;
      k.innerHTML = "<div class='ha-thumb-ark'><div class='ha-thumb-side'></div></div><div class='ha-thumb-bund'><b>" + (i + 1) + "</b>" +
        "<span><button data-h='side-op' data-nr='" + i + "' title='Flyt op'>▲</button><button data-h='side-ned' data-nr='" + i + "' title='Flyt ned'>▼</button>" +
        "<button data-h='side-kopi' data-nr='" + i + "' title='Kopiér siden'>⧉</button><button data-h='side-slet' data-nr='" + i + "' title='Slet siden'>🗑</button></span></div>";
      tegnSide(s.data, k.querySelector(".ha-thumb-side"), infoFor(i), false);
      l.appendChild(k);
    });
    $(".ha-sidetal").textContent = ed.sider.length + " / " + MAKS_SIDER;
    $(".ha-ny-side").disabled = ed.sider.length >= MAKS_SIDER;
  }
  let thumbTimer = null;
  function opdaterThumb() {
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(function () {
      const k = ed.rod && ed.rod.querySelector(".ha-thumb[data-nr='" + ed.nr + "'] .ha-thumb-side");
      if (k) tegnSide(side(), k, infoFor(ed.nr), false);
    }, 250);
  }

  // ---------- Selve siden i midten ----------
  function tegnArk() {
    const ark = $(".ha-ark");
    tegnSide(side(), ark, infoFor(ed.nr), true);
    ark.classList.toggle("ha-gitter", ed.gitter);
    ark.classList.toggle("ha-margen", ed.margen);
    if (ed.tekstEl) ed.tekstEl = null;
    $(".ha-tekstbar").hidden = true;
    tegnValg();
  }
  function saetZoom(z) {
    ed.zoom = Math.max(0.25, Math.min(2.5, z));
    const h = $(".ha-ark-holder");
    h.style.width = W * ed.zoom + "px"; h.style.height = H * ed.zoom + "px";
    h.style.setProperty("--z", ed.zoom);
    $(".ha-zoom-tal").textContent = Math.round(ed.zoom * 100) + "%";
  }
  function tilpasZoom() {
    const sc = $(".ha-scroll");
    const b = sc.clientWidth - 40, h = sc.clientHeight - 40;
    saetZoom(Math.min(b / W, h / H, 1.2));
  }
  function tegnValg() {
    const v = $(".ha-valg");
    const e = valgtEl();
    if (!e) { v.hidden = true; return; }
    v.hidden = false;
    v.style.left = e.x + "px"; v.style.top = e.y + "px"; v.style.width = e.w + "px"; v.style.height = e.h + "px";
    v.style.transform = e.rot ? "rotate(" + e.rot + "deg)" : "";
    v.classList.toggle("laast", !!e.laast);
  }
  function vaelg(id) {
    if (ed.tekstEl) slutTekst();
    ed.valgt = id;
    if (id) ed.fane = "valgt"; else if (ed.fane === "valgt") ed.fane = "side";
    tegnValg();
    tegnHoejre();
  }

  // ---------- Fortryd ----------
  function snap(noegle) {
    const n = Date.now();
    if (noegle && noegle === sidstSnapNoegle && n - sidstSnap < 800) { sidstSnap = n; return; }
    sidstSnap = n; sidstSnapNoegle = noegle || "";
    ed.undo.push({ nr: ed.nr, data: JSON.stringify(side()), valgt: ed.valgt });
    if (ed.undo.length > 80) ed.undo.shift();
    ed.redo = [];
  }
  function fortryd(tilbage) {
    const fra = tilbage ? ed.undo : ed.redo, til = tilbage ? ed.redo : ed.undo;
    const s = fra.pop();
    if (!s || !ed.sider[s.nr]) return;
    til.push({ nr: s.nr, data: JSON.stringify(ed.sider[s.nr].data), valgt: ed.valgt });
    ed.sider[s.nr].data = JSON.parse(s.data);
    ed.sider[s.nr].beskidt = true;
    ed.nr = s.nr;
    ed.valgt = (ed.sider[s.nr].data.el || []).some(function (e) { return e.id === s.valgt; }) ? s.valgt : null;
    sidstSnapNoegle = "";
    tegnSiderListe(); tegnArk(); tegnHoejre(); visGemStatus();
  }
  function aendret(hurtig) {
    if (ed.sider[ed.nr]) ed.sider[ed.nr].beskidt = true;
    if (hurtig) {
      // kun det ene element tegnes igen (hurtigt mens man trækker)
      const e = valgtEl();
      const gl = e && $(".ha-ark").querySelector(".ha-el[data-id='" + e.id + "']");
      if (gl) { const i = side().el.indexOf(e); gl.replaceWith(tegnElement(e, infoFor(ed.nr), true, i)); }
      tegnValg();
    } else {
      tegnArk();
    }
    opdaterThumb();
    visGemStatus();
  }

  // ---------- ➕ Tilføj (venstre) ----------
  const TILFOEJ_FANER = [["tekst", "🅣 Tekst"], ["billeder", "🖼 Billeder"], ["former", "⬛ Former"], ["emoji", "😀 Emoji"], ["faerdige", "🧩 Færdige"]];
  const TEKST_TING = [
    ["overskrift", "Stor overskrift", "font-family:'Playfair Display',serif;font-weight:900;font-size:22px"],
    ["underrubrik", "Underrubrik", "font-family:Lora,serif;font-style:italic;font-size:15px;color:#5a0f1e"],
    ["broed", "Brødtekst i spalter", "font-family:Merriweather,serif;font-size:12px"],
    ["kicker", "MÆRKAT", "font-family:Oswald,sans-serif;font-weight:700;background:#7a1628;color:#fff;padding:2px 8px;letter-spacing:1px"],
    ["byline", "AF PAVLA · CHEFREDAKTØR", "font-family:Oswald,sans-serif;font-size:11px;color:#7a1628;letter-spacing:1px"],
    ["billedtekst", "Billedtekst", "font-family:Lora,serif;font-style:italic;font-size:12px;color:#5c4a3c"],
    ["citat", "»Citat«", "font-family:'Playfair Display',serif;font-style:italic;font-size:17px;color:#5a0f1e;border-left:4px solid #c9a14a;padding-left:8px"],
    ["fakta", "FAKTABOKS", "font-family:Roboto,sans-serif;font-weight:700;font-size:12px;background:#f3e6c8;border:2px solid #c9a14a;padding:4px 8px;border-radius:6px"],
    ["enkel", "Almindelig tekst", "font-family:Georgia,serif;font-size:14px"],
    ["skilt", "Bånd med tekst", "font-family:'Bebas Neue',sans-serif;font-size:18px;background:linear-gradient(90deg,#c9a14a,#e8c872);color:#5a0f1e;padding:2px 10px"],
    ["stempel", "NY!", "font-family:'Bebas Neue',sans-serif;font-size:20px;color:#d9534f;border:3px solid #d9534f;border-radius:50%;padding:6px 10px;display:inline-block;transform:rotate(-12deg)"],
    ["haandskrift", "Håndskrift", "font-family:'Dancing Script',cursive;font-size:22px;color:#7a1628"],
    ["skrivemaskine", "Skrivemaskine", "font-family:'Special Elite',monospace;font-size:15px"],
  ];
  function nyTekst(type) {
    if (T[type]) return T[type]({ w: type === "broed" ? 500 : (T[type]().w), x: 0, y: 0 });
    if (type === "enkel") return ny("tekst", { font: "Georgia", str: 18, tekst: "Skriv her", w: 320, h: 60 });
    if (type === "skilt") return ny("tekst", { font: "Bebas Neue", str: 34, farve: "#5a0f1e", fyld: "#c9a14a", fyld2: "#e8c872", vinkel: 90, pad: 8, just: "center", lodret: "midt", tekst: "SIDSTE NYT", w: 360, h: 62 });
    if (type === "stempel") return ny("tekst", { font: "Bebas Neue", str: 44, farve: "#d9534f", kant: 5, kantFarve: "#d9534f", radius: 999, just: "center", lodret: "midt", tekst: "NY!", w: 140, h: 140, rot: -12 });
    if (type === "haandskrift") return ny("tekst", { font: "Dancing Script", str: 34, farve: "#7a1628", tekst: "Kærlig hilsen Vera", w: 380, h: 70 });
    if (type === "skrivemaskine") return ny("tekst", { font: "Skrivemaskine", str: 16, lh: 1.5, tekst: "Kære læser …", w: 380, h: 120 });
    return ny("tekst", { tekst: "Tekst" });
  }
  let arkiv = null, arkivMaal = null;
  function tegnTilfoej() {
    const faner = $(".ha-tilfoej-faner"), ind = $(".ha-tilfoej-indhold");
    faner.innerHTML = TILFOEJ_FANER.map(function (f) { return "<button data-tf='" + f[0] + "'" + (f[0] === ed.tilfoej ? " class='valgt'" : "") + ">" + f[1] + "</button>"; }).join("");
    let h = "";
    if (ed.tilfoej === "tekst") {
      h = "<p class='ha-lille'>Klik for at lægge på siden:</p>" + TEKST_TING.map(function (t) {
        return "<button class='ha-tf-tekst' data-ny-tekst='" + t[0] + "'><span style=\"" + t[2] + "\">" + esc(t[1]) + "</span></button>";
      }).join("");
    } else if (ed.tilfoej === "billeder") {
      h = (arkivMaal ? "<div class='ha-maal'>👉 Klik på et billede i arkivet for at bruge det " + (arkivMaal.type === "side" ? "som baggrund på siden" : "i det valgte billede") + ". <button data-h='maal-stop'>Fortryd</button></div>" : "") +
        "<button class='ha-stor' data-h='upload'>⬆️ Hent billede fra computeren</button>" +
        "<p class='ha-lille'>Du kan også trække billeder ind på siden eller sætte ind med Ctrl+V.</p>" +
        "<button class='ha-stor' data-h='url'>🌐 Billede fra nettet (link)</button>" +
        "<button class='ha-stor' data-h='rumfoto'>📸 Billede af rummet lige nu</button>" +
        "<button class='ha-stor' data-h='tom-ramme'>⬜ Tom billedramme</button>" +
        "<h4>🗂 Billedarkiv</h4><div class='ha-arkiv'>" + (arkiv == null ? "<p class='ha-lille'>Henter …</p>" :
          arkiv.length ? arkiv.map(function (b) {
            return "<div class='ha-arkiv-b' data-arkiv='" + b.id + "' title='" + esc(b.navn || "") + " (" + b.bredde + "×" + b.hoejde + ")'><img src='" + esc(b.lille) + "' alt=''><button data-h='arkiv-slet' data-id='" + b.id + "' title='Slet fra arkivet'>✕</button></div>";
          }).join("").replace(erEjer() ? /$^/ : /<button data-h='arkiv-slet'[^>]*>✕<\/button>/g, "") : "<p class='ha-lille'>Ingen billeder endnu. Billeder du henter, kommer her.</p>") + "</div>";
      if (arkiv == null) hentArkiv();
    } else if (ed.tilfoej === "former") {
      h = "<div class='ha-gitter-knapper'>" + FORMER.map(function (f) { return "<button data-ny-form='" + f[0] + "'>" + f[1] + "</button>"; }).join("") + "</div>" +
        "<h4>Streger</h4><div class='ha-gitter-knapper'>" +
        "<button data-ny-linje='solid'>━ Streg</button><button data-ny-linje='tyk'>▬ Tyk streg</button><button data-ny-linje='dashed'>┅ Stiplet</button>" +
        "<button data-ny-linje='dotted'>┈ Prikker</button><button data-ny-linje='double'>═ Dobbelt</button><button data-ny-linje='guld'>━ Guldstreg</button></div>";
    } else if (ed.tilfoej === "emoji") {
      h = "<div class='ha-emojier'>" + EMOJIER.map(function (m) { return "<button data-ny-emoji='" + m + "'>" + m + "</button>"; }).join("") + "</div>";
    } else {
      h = "<button class='ha-stor' data-faerdig='hoved'>📰 Avishoved (HELLO VERA)</button>" +
        "<button class='ha-stor' data-faerdig='sidetal'>🔢 Sidetal nederst</button>" +
        "<button class='ha-stor' data-faerdig='dato'>📅 Dato og nummer</button>" +
        "<button class='ha-stor' data-faerdig='billedtekst'>🖼 Billede med billedtekst</button>" +
        "<button class='ha-stor' data-faerdig='artikel'>📝 Artikel (overskrift + tekst)</button>" +
        "<button class='ha-stor' data-faerdig='polaroid'>📷 Polaroid-billede</button>" +
        "<button class='ha-stor' data-faerdig='boks'>🟨 Ramme-boks med tekst</button>" +
        "<p class='ha-lille'>Automatisk tekst: skriv {nummer}, {dato}, {side}, {sider}, {titel} eller {undertitel} i en tekst, så bliver det skiftet ud med det rigtige.</p>";
    }
    ind.innerHTML = h;
  }
  function hentArkiv() {
    kald("hv_avis_billedarkiv").then(function (r) { arkiv = r || []; if (ed.rod && ed.tilfoej === "billeder") tegnTilfoej(); })
      .catch(function (e) { arkiv = []; toast("⚠️ " + fejlTekst(e)); if (ed.rod) tegnTilfoej(); });
  }
  function midtPaaSkaerm() {
    const sc = $(".ha-scroll");
    const x = (sc.scrollLeft + sc.clientWidth / 2 - 20) / ed.zoom, y = (sc.scrollTop + sc.clientHeight / 2 - 20) / ed.zoom;
    return { x: Math.max(0, Math.min(W, x)), y: Math.max(0, Math.min(H, y)) };
  }
  function laegPaa(elementer, ved) {
    if (!Array.isArray(elementer)) elementer = [elementer];
    snap();
    const m = ved || midtPaaSkaerm();
    // gruppen centreres på det sted man kigger
    const minX = Math.min.apply(null, elementer.map(function (e) { return e.x; })), minY = Math.min.apply(null, elementer.map(function (e) { return e.y; }));
    const maxX = Math.max.apply(null, elementer.map(function (e) { return e.x + e.w; })), maxY = Math.max.apply(null, elementer.map(function (e) { return e.y + e.h; }));
    const dx = Math.round(Math.max(0, Math.min(W - (maxX - minX), m.x - (maxX - minX) / 2)) - minX);
    const dy = Math.round(Math.max(0, Math.min(H - (maxY - minY), m.y - (maxY - minY) / 2)) - minY);
    elementer.forEach(function (e) { e.x += dx; e.y += dy; side().el.push(e); });
    ed.valgt = elementer[elementer.length - 1].id;
    ed.fane = "valgt";
    aendret();
    tegnHoejre();
  }
  function faerdig(id) {
    if (id === "hoved") return avishoved(0);
    if (id === "sidetal") { const s = sidetal(); s.y = 0; return s; }
    if (id === "dato") return ny("tekst", { w: 520, h: 26, font: "Old Standard TT", str: 14, kursiv: true, just: "center", tekst: "Nr. {nummer} · {dato}" });
    if (id === "billedtekst") return [T.billede({ x: 0, y: 0, w: 420, h: 300 }), T.billedtekst({ x: 0, y: 306, w: 420 })];
    if (id === "artikel") return [T.overskrift({ x: 0, y: 0, w: 480, h: 80, str: 36 }), T.byline({ x: 0, y: 88 }), T.broed({ x: 0, y: 122, w: 480, h: 300, str: 13 })];
    if (id === "polaroid") return ny("billede", { w: 300, h: 340, pad: 16, fyld: "#ffffff", skygge: 2, rot: -4, kant: 1, kantFarve: "#e0d6c2" });
    return ny("tekst", { w: 320, h: 200, fyld: "#f3e6c8", kant: 3, kantFarve: "#7a1628", kantStil: "double", radius: 6, pad: 18, font: "Lora", str: 15, tekst: "<b>Overskrift</b><br>Skriv din tekst her." });
  }

  // ---------- ✏️ Egenskaber (højre) ----------
  function farveFelt(p, v, maal, tom) {
    const vv = v && /^#[0-9a-f]{6}$/i.test(v) ? v : "#ffffff";
    return "<div class='ha-farve'><input type='color' data-p='" + p + "' data-type='farve' data-maal='" + maal + "' value='" + vv + "'>" +
      "<span class='ha-farve-vis' style='background:" + esc(v || "transparent") + "'>" + (v ? "" : "ingen") + "</span>" +
      "<div class='ha-swatches'>" + PALET.filter(function (c) { return tom || c !== "transparent"; }).map(function (c) {
        return "<button data-satfarve='" + p + "' data-maal='" + maal + "' data-v='" + c + "' style='background:" + c + "' title='" + (c === "transparent" ? "Ingen" : c) + "'></button>";
      }).join("") + "</div></div>";
  }
  function tal(p, v, maal, min, max, trin, enhed) {
    return "<div class='ha-tal'><input type='range' data-p='" + p + "' data-type='tal' data-maal='" + maal + "' min='" + min + "' max='" + max + "' step='" + (trin || 1) + "' value='" + (v == null ? 0 : v) + "'>" +
      "<input type='number' data-p='" + p + "' data-type='tal' data-maal='" + maal + "' min='" + min + "' max='" + max + "' step='" + (trin || 1) + "' value='" + (v == null ? 0 : v) + "'>" + (enhed ? "<small>" + enhed + "</small>" : "") + "</div>";
  }
  function valg(p, v, maal, liste) {
    return "<select data-p='" + p + "' data-type='valg' data-maal='" + maal + "'>" + liste.map(function (x) {
      return "<option value='" + esc(x[0]) + "'" + (String(v == null ? "" : v) === String(x[0]) ? " selected" : "") + ">" + esc(x[1]) + "</option>";
    }).join("") + "</select>";
  }
  function knapValg(p, v, maal, liste) {
    return "<div class='ha-seg'>" + liste.map(function (x) {
      return "<button data-saet='" + p + "' data-maal='" + maal + "' data-v='" + esc(x[0]) + "'" + (String(v == null ? "" : v) === String(x[0]) ? " class='valgt'" : "") + " title='" + esc(x[2] || "") + "'>" + x[1] + "</button>";
    }).join("") + "</div>";
  }
  function slaa(p, v, maal, tekst) { return "<button class='ha-slaa" + (v ? " valgt" : "") + "' data-slaa='" + p + "' data-maal='" + maal + "'>" + tekst + "</button>"; }
  function raekke(navn, html) { return "<div class='ha-raekke'><label>" + navn + "</label>" + html + "</div>"; }
  function gruppe(navn, html, lukket) { return "<details class='ha-gruppe'" + (lukket ? "" : " open") + "><summary>" + navn + "</summary>" + html + "</details>"; }
  const STIL_LISTE = [["solid", "━ Streg"], ["dashed", "┅ Stiplet"], ["dotted", "┈ Prikker"], ["double", "═ Dobbelt"]];
  const NAVN = { tekst: "🅣 Tekst", billede: "🖼 Billede", form: "⬛ Form", linje: "━ Streg", emoji: "😀 Emoji" };
  function kantGruppe(e, medRadius) {
    return gruppe("🖼 Kant og skygge",
      raekke("Kant", tal("kant", e.kant || 0, "el", 0, 30, 1, "px")) +
      (e.kant ? raekke("Kantfarve", farveFelt("kantFarve", e.kantFarve || "#1c1410", "el")) + raekke("Kantstil", valg("kantStil", e.kantStil || "solid", "el", STIL_LISTE)) : "") +
      (medRadius ? raekke("Runde hjørner", tal("radius", e.radius || 0, "el", 0, 300, 1, "px")) : "") +
      raekke("Skygge", knapValg("skygge", e.skygge || 0, "el", [[0, "Ingen"], [1, "Lille"], [2, "Mellem"], [3, "Stor"], [4, "Retro"], [5, "Gløder"]])), true);
  }
  function tegnHoejre() {
    if (!ed.rod) return;
    ed.rod.querySelectorAll(".ha-hoejre-faner button").forEach(function (b) { b.classList.toggle("valgt", b.dataset.fane === ed.fane); });
    const ind = $(".ha-hoejre-indhold");
    const scroll = ind.scrollTop;
    const aabne = Array.from(ind.querySelectorAll("details.ha-gruppe")).map(function (d) { return d.open; });
    const e = valgtEl();
    let h = "";
    if (ed.fane === "valgt" && e) {
      h += "<div class='ha-el-top'><b>" + NAVN[e.t] + "</b>" + (e.laast ? " <span class='ha-lille'>🔒 låst</span>" : "") + "</div>" +
        "<div class='ha-handlinger'>" +
          "<button data-h='kopi' title='Kopiér (Ctrl+D)'>⧉ Kopiér</button><button data-h='slet' title='Slet (Delete)' class='ha-roed'>🗑 Slet</button>" +
          "<button data-h='forrest' title='Læg forrest'>⤒ Forrest</button><button data-h='frem' title='Et lag frem'>↑ Frem</button>" +
          "<button data-h='tilbage' title='Et lag tilbage'>↓ Tilbage</button><button data-h='bagerst' title='Læg bagerst'>⤓ Bagerst</button>" +
          "<button data-h='laas'>" + (e.laast ? "🔓 Lås op" : "🔒 Lås") + "</button><button data-h='skjul'>" + (e.skjult ? "👁 Vis" : "🙈 Skjul") + "</button>" +
        "</div>";
      if (e.t === "tekst") {
        h += "<button class='ha-stor ha-guld' data-h='skriv'>✍️ Skriv i teksten</button>";
        h += gruppe("🔤 Skrift",
          raekke("Skrifttype", "<select data-p='font' data-type='valg' data-maal='el' class='ha-fontvalg'>" + FONTE.map(function (f) {
            return "<option value='" + esc(f[0]) + "'" + (e.font === f[0] ? " selected" : "") + " style=\"font-family:" + f[1] + "\">" + esc(f[0]) + "</option>";
          }).join("") + "</select>") +
          raekke("Størrelse", tal("str", e.str || 16, "el", 6, 220, 1, "px")) +
          raekke("Farve", farveFelt("farve", e.farve || "#1c1410", "el")) +
          raekke("Tykkelse", knapValg("fed", e.fed === true ? 700 : (e.fed || 400), "el", [[300, "Tynd"], [400, "Normal"], [700, "<b>Fed</b>"], [900, "<b>Ekstra</b>"]])) +
          raekke("Stil", slaa("kursiv", e.kursiv, "el", "<i>Kursiv</i>") + slaa("under", e.under, "el", "<u>Under</u>") + slaa("gennem", e.gennem, "el", "<s>Gennem</s>")) +
          raekke("Bogstaver", knapValg("store", e.store || "", "el", [["", "Aa"], ["uppercase", "AA"], ["lowercase", "aa"], ["capitalize", "Aa Aa"]])));
        h += gruppe("📐 Placering af teksten",
          raekke("Vandret", knapValg("just", e.just || "left", "el", [["left", "⇤", "Venstre"], ["center", "↔", "Midten"], ["right", "⇥", "Højre"], ["justify", "☰", "Lige kanter"]])) +
          raekke("Lodret", knapValg("lodret", e.lodret || "top", "el", [["top", "⤒ Top"], ["midt", "↕ Midt"], ["bund", "⤓ Bund"]])) +
          raekke("Linjeafstand", tal("lh", e.lh || 1.35, "el", 0.7, 3, 0.05)) +
          raekke("Bogstavafstand", tal("ls", e.ls || 0, "el", -3, 20, 0.5, "px")) +
          raekke("Spalter", knapValg("spalter", e.spalter || 1, "el", [[1, "1"], [2, "2"], [3, "3"], [4, "4"]])) +
          ((e.spalter || 1) > 1 ? raekke("Spalteafstand", tal("spalteMellem", e.spalteMellem || 22, "el", 0, 80, 1, "px")) + raekke("Streg mellem", slaa("spalteLinje", e.spalteLinje, "el", "│ Streg")) : "") +
          raekke("Stort forbogstav", slaa("drop", e.drop, "el", "A̲ Til") + (e.drop ? farveFelt("dropFarve", e.dropFarve || "#7a1628", "el") : "")) +
          raekke("Luft indeni", tal("pad", e.pad || 0, "el", 0, 80, 1, "px")));
        h += gruppe("✨ Effekter",
          raekke("Tekstskygge", knapValg("tskygge", e.tskygge || 0, "el", [[0, "Ingen"], [1, "Blød"], [2, "Dyb"], [3, "Retro"], [4, "Guld-glød"], [5, "Hvid glød"]])) +
          raekke("Omrids", tal("omrids", e.omrids || 0, "el", 0, 10, 0.5, "px") + (e.omrids ? farveFelt("omridsFarve", e.omridsFarve || "#000000", "el") : "")) +
          raekke("Farveovergang", slaa("_farve2", !!e.farve2, "el", "🌈 Til") + (e.farve2 ? farveFelt("farve2", e.farve2, "el") + tal("vinkel2", e.vinkel2 || 90, "el", 0, 360, 5, "°") : "")), true);
        h += gruppe("🟨 Baggrund",
          raekke("Farve", farveFelt("fyld", e.fyld || "", "el", true)) +
          (e.fyld ? raekke("Overgang til", slaa("_fyld2", !!e.fyld2, "el", "🌈 Til") + (e.fyld2 ? farveFelt("fyld2", e.fyld2, "el") + tal("vinkel", e.vinkel || 180, "el", 0, 360, 5, "°") : "")) : "") +
          raekke("Streg i venstre side", tal("kantVenstre", e.kantVenstre || 0, "el", 0, 20, 1, "px")), !e.fyld);
        h += kantGruppe(e, true);
      } else if (e.t === "billede") {
        h += "<div class='ha-handlinger'><button data-h='skift-billede'>🔄 Skift billede</button><button data-h='arkiv-til-el'>🗂 Fra arkivet</button><button data-h='url-til-el'>🌐 Link</button></div>";
        h += gruppe("🖼 Billedet",
          raekke("Tilpas", knapValg("fit", e.fit || "cover", "el", [["cover", "Fyld rammen"], ["contain", "Hele billedet"], ["fill", "Stræk"]])) +
          raekke("Form", knapValg("form", e.form || "", "el", [["", "▭ Firkant"], ["cirkel", "◯ Cirkel"]])) +
          raekke("Zoom ind", tal("zoom", e.zoom || 100, "el", 100, 400, 5, "%")) +
          raekke("Vis mere til venstre/højre", tal("fx", e.fx == null ? 50 : e.fx, "el", 0, 100, 1, "%")) +
          raekke("Vis mere op/ned", tal("fy", e.fy == null ? 50 : e.fy, "el", 0, 100, 1, "%")) +
          raekke("Spejlvend", slaa("spejl", e.spejl, "el", "⇋ Spejl")) +
          raekke("Ramme-luft (polaroid)", tal("pad", e.pad || 0, "el", 0, 60, 1, "px") + (e.pad ? farveFelt("fyld", e.fyld || "#ffffff", "el") : "")));
        h += gruppe("🎨 Filtre",
          raekke("Sort-hvid", tal("gra", e.gra || 0, "el", 0, 100, 5, "%")) +
          raekke("Gammeldags (sepia)", tal("sepia", e.sepia || 0, "el", 0, 100, 5, "%")) +
          raekke("Lysstyrke", tal("lys", e.lys == null ? 100 : e.lys, "el", 20, 200, 5, "%")) +
          raekke("Kontrast", tal("kontrast", e.kontrast == null ? 100 : e.kontrast, "el", 20, 200, 5, "%")) +
          raekke("Farvestyrke", tal("maet", e.maet == null ? 100 : e.maet, "el", 0, 300, 5, "%")) +
          raekke("Sløret", tal("sloer", e.sloer || 0, "el", 0, 20, 0.5, "px")) +
          "<button data-h='filter-nul'>↺ Nulstil filtre</button>", true);
        h += kantGruppe(e, true);
      } else if (e.t === "form") {
        h += gruppe("⬛ Formen",
          raekke("Form", valg("form", e.form || "firkant", "el", FORMER)) +
          raekke("Farve", farveFelt("fyld", e.fyld || "", "el", true)) +
          raekke("Overgang til", slaa("_fyld2", !!e.fyld2, "el", "🌈 Til") + (e.fyld2 ? farveFelt("fyld2", e.fyld2, "el") + tal("vinkel", e.vinkel || 180, "el", 0, 360, 5, "°") : "")));
        h += kantGruppe(e, (e.form || "firkant") === "firkant");
      } else if (e.t === "linje") {
        h += gruppe("━ Stregen",
          raekke("Farve", farveFelt("farve", e.farve || "#1c1410", "el")) +
          raekke("Tykkelse", tal("tyk", e.tyk || 2, "el", 1, 40, 1, "px")) +
          raekke("Stil", knapValg("stil", e.stil || "solid", "el", STIL_LISTE)));
      } else if (e.t === "emoji") {
        h += gruppe("😀 Emoji", "<div class='ha-emojier lille'>" + EMOJIER.map(function (m) { return "<button data-saet='tegn' data-maal='el' data-v='" + m + "'>" + m + "</button>"; }).join("") + "</div>" +
          raekke("Skygge", knapValg("tskygge", e.tskygge || 0, "el", [[0, "Ingen"], [1, "Blød"], [2, "Dyb"], [4, "Guld-glød"]])));
      }
      h += gruppe("📍 Placering og størrelse",
        "<div class='ha-xy'>" + ["x", "y", "w", "h"].map(function (k) {
          return "<label>" + { x: "Fra venstre", y: "Fra toppen", w: "Bredde", h: "Højde" }[k] + "<input type='number' data-p='" + k + "' data-type='tal' data-maal='el' value='" + Math.round(e[k]) + "'></label>";
        }).join("") + "</div>" +
        raekke("Drej", tal("rot", e.rot || 0, "el", -180, 180, 1, "°")) +
        raekke("Synlighed", tal("o", Math.round((e.o == null ? 1 : e.o) * 100), "el", 5, 100, 5, "%")) +
        raekke("Ret ind på siden", "<div class='ha-seg'><button data-ret='v' title='Venstre margen'>⇤</button><button data-ret='mv' title='Midt vandret'>↔</button><button data-ret='h' title='Højre margen'>⇥</button>" +
          "<button data-ret='t' title='Top margen'>⤒</button><button data-ret='ml' title='Midt lodret'>↕</button><button data-ret='b' title='Bund margen'>⤓</button><button data-ret='bred' title='Hele bredden'>⟷</button></div>") +
        (e.t === "tekst" || e.t === "billede" ? raekke("Link når man klikker", "<input type='text' data-p='link' data-type='tekst' data-maal='el' placeholder='https://…' value='" + esc(e.link || "") + "'>") : ""), true);
    } else if (ed.fane === "lag") {
      const el = side().el || [];
      h += "<p class='ha-lille'>Øverst på listen = forrest på siden. Klik for at vælge.</p><div class='ha-lagliste'>" +
        (el.length ? el.slice().reverse().map(function (x) {
          const navn = x.t === "tekst" ? (x.tekst || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim().slice(0, 26) || "Tekst" : x.t === "emoji" ? x.tegn : x.t === "form" ? (FORMER.find(function (f) { return f[0] === (x.form || "firkant"); }) || ["", "Form"])[1] : x.t === "linje" ? "Streg" : "Billede";
          return "<div class='ha-lag-r" + (x.id === ed.valgt ? " valgt" : "") + (x.skjult ? " skjult" : "") + "' data-lag='" + x.id + "'><span>" + NAVN[x.t].split(" ")[0] + "</span><b>" + esc(navn) + "</b>" +
            "<button data-lagh='skjul' data-id='" + x.id + "' title='Vis/skjul'>" + (x.skjult ? "🙈" : "👁") + "</button><button data-lagh='laas' data-id='" + x.id + "' title='Lås'>" + (x.laast ? "🔒" : "🔓") + "</button></div>";
        }).join("") : "<p class='ha-lille'>Siden er tom.</p>") + "</div>";
    } else {
      if (ed.fane === "valgt") h += "<p class='ha-tom'>👆 Klik på noget på siden for at ændre det – eller tilføj noget nyt fra listen til venstre.</p>";
      const s = side();
      h += gruppe("📄 Side " + (ed.nr + 1) + " – baggrund",
        raekke("Farve", farveFelt("bg", s.bg || "#fbf6ea", "side")) +
        raekke("Overgang til", slaa("_bg2", !!s.bg2, "side", "🌈 Til") + (s.bg2 ? farveFelt("bg2", s.bg2, "side") + tal("bgVinkel", s.bgVinkel || 180, "side", 0, 360, 5, "°") : "")) +
        raekke("Papir / mønster", valg("moenster", s.moenster || "ingen", "side", MOENSTRE)) +
        raekke("Ramme om siden", valg("ramme", s.ramme || "ingen", "side", RAMMER)));
      h += gruppe("🖼 Baggrundsbillede",
        (s.bgBillede ? raekke("Synlighed", tal("bgBilledeLys", Math.round((s.bgBilledeLys == null ? 1 : s.bgBilledeLys) * 100), "side", 5, 100, 5, "%")) +
          raekke("Tilpas", knapValg("bgBilledeFit", s.bgBilledeFit || "cover", "side", [["cover", "Fyld"], ["contain", "Hele"], ["auto", "Gentag"]])) +
          "<button data-h='bg-fjern'>✕ Fjern baggrundsbillede</button>" : "") +
        "<div class='ha-handlinger'><button data-h='bg-upload'>⬆️ Fra computeren</button><button data-h='bg-arkiv'>🗂 Fra arkivet</button></div>", !s.bgBillede);
      h += gruppe("🧩 Skabelon",
        "<p class='ha-lille'>Skift hele siden ud med en færdig skabelon (det, der står på siden nu, forsvinder – men du kan fortryde).</p>" +
        "<div class='ha-gitter-knapper'>" + SKABELONER.map(function (k) { return "<button data-skabelon='" + k.id + "'>" + k.navn + "</button>"; }).join("") + "</div>", true);
      h += gruppe("⌨️ Genveje",
        "<p class='ha-lille'><b>Delete</b> sletter · <b>Ctrl+Z</b> fortryd · <b>Ctrl+Y</b> gentag · <b>Ctrl+C / Ctrl+V</b> kopiér og sæt ind (også på andre sider) · <b>Ctrl+D</b> kopiér · <b>Piletaster</b> flytter (med Shift 10 ad gangen) · <b>Shift</b> mens man trækker i hjørnet holder formen · <b>Ctrl+S</b> gem · <b>Page Up/Down</b> skifter side · <b>Ctrl + musehjul</b> zoomer</p>", true);
    }
    ind.innerHTML = h;
    const nyeAabne = ind.querySelectorAll("details.ha-gruppe");
    if (nyeAabne.length === aabne.length) nyeAabne.forEach(function (d, i) { d.open = aabne[i]; });
    ind.scrollTop = scroll;
  }

  // ---------- Klik på knapper i editoren ----------
  function klikEditor(ev) {
    const t = ev.target;
    const k = t.closest("button, [data-arkiv], .ha-thumb, [data-lag]");
    if (!k || !ed.rod.contains(k)) return;
    const d = k.dataset;
    if (d.h) { handling(d.h, d, ev); return; }
    if (d.tf) { ed.tilfoej = d.tf; tegnTilfoej(); return; }
    if (d.fane) { ed.fane = d.fane; tegnHoejre(); return; }
    if (d.nyTekst) { laegPaa(nyTekst(d.nyTekst)); return; }
    if (d.nyForm) { laegPaa(ny("form", { form: d.nyForm, w: d.nyForm === "pil" || d.nyForm === "baand" ? 260 : 200, h: d.nyForm === "pil" ? 110 : d.nyForm === "baand" ? 80 : 200, fyld: d.nyForm === "taleboble" ? "#ffffff" : "#c9a14a", kant: d.nyForm === "taleboble" ? 2 : 0, kantFarve: "#1c1410" })); return; }
    if (d.nyLinje) {
      const l = { solid: { tyk: 2 }, tyk: { tyk: 8 }, dashed: { stil: "dashed", tyk: 2 }, dotted: { stil: "dotted", tyk: 3 }, double: { stil: "double", tyk: 5 }, guld: { tyk: 3, farve: "#c9a14a" } }[d.nyLinje];
      laegPaa(ny("linje", Object.assign({ w: 500, h: 14 }, l))); return;
    }
    if (d.nyEmoji) { laegPaa(ny("emoji", { tegn: d.nyEmoji, w: 110, h: 110 })); return; }
    if (d.faerdig) { laegPaa(faerdig(d.faerdig)); return; }
    if (d.skabelon) {
      spoerg("Skift side " + (ed.nr + 1) + " ud med skabelonen <b>" + esc((SKABELONER.find(function (s) { return s.id === d.skabelon; }) || {}).navn || "") + "</b>?", [{ tekst: "Annullér", v: false }, { tekst: "Ja, skift", v: true, klasse: "ha-guld" }]).then(function (ja) {
        if (!ja) return;
        snap(); ed.sider[ed.nr].data = skabelon(d.skabelon); ed.valgt = null; aendret(); tegnHoejre();
      });
      return;
    }
    if (d.arkiv) {
      if (t.closest("[data-h]")) return;
      brugArkiv(+d.arkiv);
      return;
    }
    if (d.lag) {
      if (t.closest("[data-lagh]")) {
        const x = side().el.find(function (e) { return e.id === t.closest("[data-lagh]").dataset.id; });
        if (!x) return;
        snap();
        const hv = t.closest("[data-lagh]").dataset.lagh;
        if (hv === "skjul") x.skjult = !x.skjult; else x.laast = !x.laast;
        aendret(); tegnHoejre(); return;
      }
      ed.valgt = d.lag; tegnValg(); tegnHoejre(); return;
    }
    if (k.classList.contains("ha-thumb")) {
      if (t.closest("button")) return;
      skiftSide(+d.nr); return;
    }
    if (d.satfarve) { saetVaerdi(d.maal, d.satfarve, d.v === "transparent" ? "" : d.v); tegnHoejre(); return; }
    if (d.saet) { const v = /^-?\d+(\.\d+)?$/.test(d.v) ? +d.v : d.v; saetVaerdi(d.maal, d.saet, v); tegnHoejre(); return; }
    if (d.slaa) {
      const obj = d.maal === "side" ? side() : valgtEl();
      if (!obj) return;
      if (d.slaa.charAt(0) === "_") {
        // slå farveovergang til/fra
        const p = d.slaa.slice(1);
        saetVaerdi(d.maal, p, obj[p] ? "" : (p === "bg2" ? "#f3e6c8" : p === "farve2" ? "#c9a14a" : "#e8c872"));
      } else saetVaerdi(d.maal, d.slaa, !obj[d.slaa]);
      tegnHoejre(); return;
    }
    if (d.ret) { retInd(d.ret); return; }
    if (d.cmd) { tekstKommando(d.cmd); return; }
  }
  function saetVaerdi(maal, p, v) {
    const obj = maal === "side" ? side() : valgtEl();
    if (!obj) return;
    snap(maal + p);
    if (p === "o" || p === "bgBilledeLys") v = Math.max(0.05, Math.min(1, v / 100));
    if (v === "" || v == null) delete obj[p]; else obj[p] = v;
    if (maal === "el" && (p === "x" || p === "y" || p === "w" || p === "h")) { obj[p] = Math.round(+v || 0); if (p === "w" || p === "h") obj[p] = Math.max(4, obj[p]); }
    aendret(maal === "el" && /^(x|y|w|h|rot|o)$/.test(p));
  }
  function inputEditor(ev) {
    const t = ev.target;
    if (t.dataset.info) {
      const k = t.dataset.info;
      ed.avis[k] = k === "nummer" ? Math.max(1, parseInt(t.value, 10) || 1) : t.value;
      ed.infoBeskidt = true;
      if (ev.type === "change" || k !== "nummer") { tegnArkSnart(); }
      visGemStatus();
      return;
    }
    if (t.dataset.skift) { ed[t.dataset.skift] = t.checked; tegnArk(); return; }
    if (t.dataset.cmdfarve) { tekstKommando(t.dataset.cmdfarve, t.value); return; }
    if (t.dataset.indsaet != null && t.value) { tekstKommando("insertText", t.value); t.value = ""; return; }
    if (!t.dataset.p) return;
    let v = t.value;
    if (t.dataset.type === "tal") { v = parseFloat(v); if (isNaN(v)) return; }
    if (t.dataset.type === "farve") { const vis = t.parentNode.querySelector(".ha-farve-vis"); if (vis) { vis.style.background = v; vis.textContent = ""; } }
    // hold talfelt og skyder ens
    if (t.dataset.type === "tal") t.parentNode.querySelectorAll("input[data-p='" + t.dataset.p + "']").forEach(function (i) { if (i !== t) i.value = v; });
    if (t.dataset.p === "link" && v && !/^https?:\/\//i.test(v)) { if (ev.type === "change") toast("Et link skal starte med https://"); return; }
    saetVaerdi(t.dataset.maal, t.dataset.p, v);
    if (t.dataset.type === "valg" || ev.type === "change" && /^(kant|omrids|pad|spalter)$/.test(t.dataset.p)) tegnHoejre();
  }
  let arkTimer = null;
  function tegnArkSnart() { clearTimeout(arkTimer); arkTimer = setTimeout(function () { if (ed.rod) { tegnArk(); tegnSiderListe(); } }, 400); }

  function retInd(hv) {
    const e = valgtEl(); if (!e) return;
    snap();
    if (hv === "v") e.x = MARGEN; if (hv === "h") e.x = W - MARGEN - e.w; if (hv === "mv") e.x = Math.round((W - e.w) / 2);
    if (hv === "t") e.y = MARGEN; if (hv === "b") e.y = H - MARGEN - e.h; if (hv === "ml") e.y = Math.round((H - e.h) / 2);
    if (hv === "bred") { e.x = MARGEN; e.w = W - 2 * MARGEN; }
    aendret(); tegnHoejre();
  }
  function flytLag(hv) {
    const el = side().el, e = valgtEl(); if (!e) return;
    const i = el.indexOf(e);
    snap();
    el.splice(i, 1);
    const ni = hv === "forrest" ? el.length : hv === "bagerst" ? 0 : hv === "frem" ? Math.min(el.length, i + 1) : Math.max(0, i - 1);
    el.splice(ni, 0, e);
    aendret(); tegnHoejre();
  }
  function kopierEl(e, forskyd) {
    const k = kopi(e); k.id = nyId(); k.x += forskyd; k.y += forskyd; delete k.laast; return k;
  }
  function handling(h, d) {
    const e = valgtEl();
    if (h === "fortryd") return fortryd(true);
    if (h === "gentag") return fortryd(false);
    if (h === "zoom+") return saetZoom(ed.zoom * 1.15);
    if (h === "zoom-") return saetZoom(ed.zoom / 1.15);
    if (h === "zoom-tilpas") return tilpasZoom();
    if (h === "gem") return gem();
    if (h === "udgiv") return udgiv();
    if (h === "luk") return lukEditor();
    if (h === "vis") { slutTekst(); return aabnLaeser(ed.avis, ed.sider.map(function (s) { return { data: s.data }; }), ed.nr); }
    if (h === "print") { slutTekst(); return printAvis(ed.avis, ed.sider.map(function (s) { return { data: s.data }; })); }
    if (h === "ny-side") return nySide();
    if (h === "side-op" || h === "side-ned") return flytSide(+d.nr, h === "side-op" ? -1 : 1);
    if (h === "side-kopi") return kopierSide(+d.nr);
    if (h === "side-slet") return sletSide(+d.nr);
    if (h === "upload") { ed.erstat = null; ed.bgTil = false; return ed.rod.querySelector(".ha-fil").click(); }
    if (h === "skift-billede") { ed.erstat = ed.valgt; ed.bgTil = false; return ed.rod.querySelector(".ha-fil").click(); }
    if (h === "bg-upload") { ed.erstat = null; ed.bgTil = true; return ed.rod.querySelector(".ha-fil").click(); }
    if (h === "bg-fjern") { snap(); delete side().bgBillede; aendret(); return tegnHoejre(); }
    if (h === "bg-arkiv") { arkivMaal = { type: "side" }; ed.tilfoej = "billeder"; return tegnTilfoej(); }
    if (h === "arkiv-til-el") { arkivMaal = { type: "el", id: ed.valgt }; ed.tilfoej = "billeder"; return tegnTilfoej(); }
    if (h === "maal-stop") { arkivMaal = null; return tegnTilfoej(); }
    if (h === "arkiv-slet") {
      return spoerg("Slet billedet fra arkivet? (Billeder, der allerede er brugt i en avis, forsvinder også dér.)", [{ tekst: "Annullér", v: false }, { tekst: "🗑 Slet", v: true, klasse: "ha-roed" }]).then(function (ja) {
        if (!ja) return;
        kald("hv_avis_billede_slet", { p_id: +d.id }).then(function () { arkiv = (arkiv || []).filter(function (b) { return b.id !== +d.id; }); tegnTilfoej(); }).catch(function (er) { toast("⚠️ " + fejlTekst(er)); });
      });
    }
    if (h === "url" || h === "url-til-el") {
      return spoerg("Indsæt et link til et billede (skal starte med https://):", [{ tekst: "Annullér" }, { tekst: "✔ Brug billedet", klasse: "ha-guld" }], "https://").then(function (u) {
        if (!u || !/^https:\/\/.+/i.test(u.trim())) { if (u) toast("Linket skal starte med https://"); return; }
        if (h === "url-til-el" && e) { snap(); e.src = u.trim(); aendret(); return; }
        laegPaa(ny("billede", { src: u.trim(), w: 420, h: 300 }));
      });
    }
    if (h === "rumfoto") {
      const c = document.getElementById("spil");
      let data = "";
      try { data = c && c.toDataURL("image/png"); } catch (er) { data = ""; }
      if (!data || data.length < 200) { toast("📸 Billede af rummet virker kun på GitHub Pages (ikke når hotellet er åbnet som fil)."); return; }
      toast("📸 Gemmer billedet af rummet …");
      return gemBillede(data, "rummet").then(function (b) { arkiv = null; laegPaa(ny("billede", { src: b.src, w: 600, h: Math.round(600 * b.h / b.b) })); }).catch(function (er) { toast("⚠️ " + fejlTekst(er)); });
    }
    if (h === "tom-ramme") return laegPaa(ny("billede", { w: 400, h: 280 }));
    if (h === "skriv") return startTekst(ed.valgt);
    if (h === "tekst-faerdig") return slutTekst();
    if (h === "filter-nul") { if (!e) return; snap(); ["gra", "sepia", "lys", "kontrast", "maet", "sloer"].forEach(function (k) { delete e[k]; }); aendret(); return tegnHoejre(); }
    if (!e) return;
    if (h === "slet") { snap(); side().el = side().el.filter(function (x) { return x !== e; }); ed.valgt = null; ed.fane = "side"; aendret(); return tegnHoejre(); }
    if (h === "kopi") { const k = kopierEl(e, 20); snap(); side().el.push(k); ed.valgt = k.id; aendret(); return tegnHoejre(); }
    if (h === "forrest" || h === "frem" || h === "tilbage" || h === "bagerst") return flytLag(h);
    if (h === "laas") { snap(); e.laast = !e.laast; aendret(); return tegnHoejre(); }
    if (h === "skjul") { snap(); e.skjult = !e.skjult; aendret(); return tegnHoejre(); }
  }

  // ---------- 🖼 Billeder ind i avisen ----------
  function uploadFiler(filer, x, y) {
    let i = 0;
    const erstat = ed.erstat, bg = ed.bgTil;
    ed.erstat = null; ed.bgTil = false;
    function naeste() {
      if (i >= filer.length) { arkiv = null; if (ed.rod && ed.tilfoej === "billeder") tegnTilfoej(); return; }
      const f = filer[i++];
      toast("⬆️ Gemmer " + (f.name || "billedet") + " …");
      filTilData(f).then(function (d) { return gemBillede(d, f.name); }).then(function (b) {
        if (!ed.rod) return;
        if (bg) { snap(); side().bgBillede = b.src; aendret(); tegnHoejre(); }
        else if (erstat) {
          const e = side().el.find(function (x) { return x.id === erstat; });
          if (e) { snap(); e.src = b.src; aendret(); tegnHoejre(); }
        } else {
          const w = Math.min(500, b.b), h = Math.round(w * b.h / b.b);
          laegPaa(ny("billede", { src: b.src, w: w, h: Math.min(h, 900) }), x != null ? { x: x + (i - 1) * 30, y: y + (i - 1) * 30 } : null);
        }
        toast("✔ Billedet er gemt");
      }).catch(function (er) { toast("⚠️ " + fejlTekst(er)); }).then(naeste);
    }
    naeste();
  }
  function brugArkiv(id) {
    const b = (arkiv || []).find(function (x) { return x.id === id; });
    const src = "hvb:" + id;
    if (arkivMaal && arkivMaal.type === "side") { snap(); side().bgBillede = src; arkivMaal = null; aendret(); ed.fane = "side"; tegnHoejre(); tegnTilfoej(); return; }
    if (arkivMaal && arkivMaal.type === "el") {
      const e = side().el.find(function (x) { return x.id === arkivMaal.id; });
      arkivMaal = null; tegnTilfoej();
      if (e) { snap(); e.src = src; aendret(); tegnHoejre(); }
      return;
    }
    const w = b ? Math.min(500, b.bredde || 500) : 400, h = b && b.bredde ? Math.round(w * b.hoejde / b.bredde) : 300;
    laegPaa(ny("billede", { src: src, w: w, h: Math.min(900, h) }));
  }

  // ---------- 🖱 Flyt, størrelse og drej ----------
  function punkt(ev) {
    const r = $(".ha-ark-holder").getBoundingClientRect();
    return { x: (ev.clientX - r.left) / ed.zoom, y: (ev.clientY - r.top) / ed.zoom };
  }
  function hjaelpeLinjer(linjer) {
    const h = $(".ha-hjaelpelinjer");
    h.innerHTML = (linjer || []).map(function (l) { return "<i class='" + l[0] + "' style='" + (l[0] === "lod" ? "left:" : "top:") + l[1] + "px'></i>"; }).join("");
  }
  function hæftPunkter(e) {
    const xs = [0, MARGEN, W / 2, W - MARGEN, W], ys = [0, MARGEN, H / 2, H - MARGEN, H];
    side().el.forEach(function (o) {
      if (o === e || o.skjult || o.rot) return;
      xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h);
    });
    return { xs: xs, ys: ys };
  }
  function hæft(vaerdier, kandidater) {
    // vaerdier = [venstre, midt, højre] → bedste flytning (eller 0)
    const graense = 6 / ed.zoom;
    let bedst = null;
    vaerdier.forEach(function (v) {
      kandidater.forEach(function (k) { const d = k - v; if (Math.abs(d) <= graense && (bedst == null || Math.abs(d) < Math.abs(bedst.d))) bedst = { d: d, k: k }; });
    });
    return bedst;
  }
  let traek = null;
  function trykArk(ev) {
    if (ev.button !== 0) return;
    const greb = ev.target.closest("[data-greb]");
    const p = punkt(ev);
    if (greb) {
      const e = valgtEl(); if (!e || e.laast) return;
      ev.preventDefault();
      traek = { type: greb.dataset.greb === "rot" ? "drej" : "stoerrelse", greb: greb.dataset.greb, e: e, start: p, org: { x: e.x, y: e.y, w: e.w, h: e.h, rot: e.rot || 0 }, flyttet: false };
    } else {
      const d = ev.target.closest(".ha-el");
      if (ed.tekstEl && d && d.dataset.id === ed.tekstEl.id) return;     // man skriver i teksten
      if (ed.tekstEl) slutTekst();
      if (!d) {
        if (ev.target.closest(".ha-valg")) {
          const e = valgtEl(); if (!e) return;
          ev.preventDefault();
          if (!e.laast) traek = { type: "flyt", e: e, start: p, org: { x: e.x, y: e.y }, flyttet: false };
          return;
        }
        vaelg(null); return;
      }
      ev.preventDefault();
      const e = side().el.find(function (x) { return x.id === d.dataset.id; });
      if (!e) return;
      if (ed.valgt !== e.id) vaelg(e.id);
      if (!e.laast) traek = { type: "flyt", e: e, start: p, org: { x: e.x, y: e.y }, flyttet: false };
    }
    window.addEventListener("pointermove", traekker);
    window.addEventListener("pointerup", slipper, { once: true });
  }
  function traekker(ev) {
    if (!traek || !ed.rod) return;
    const p = punkt(ev), e = traek.e, o = traek.org;
    let dx = p.x - traek.start.x, dy = p.y - traek.start.y;
    if (!traek.flyttet) { if (Math.abs(dx) + Math.abs(dy) < 3 / ed.zoom) return; traek.flyttet = true; snap(); }
    const linjer = [];
    if (traek.type === "flyt") {
      let nx = Math.round(o.x + dx), ny2 = Math.round(o.y + dy);
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) ny2 = o.y; else nx = o.x; }
      if (ed.snap && !ev.altKey) {
        const k = hæftPunkter(e);
        const bx = hæft([nx, nx + e.w / 2, nx + e.w], k.xs), by = hæft([ny2, ny2 + e.h / 2, ny2 + e.h], k.ys);
        if (bx) { nx = Math.round(nx + bx.d); linjer.push(["lod", bx.k]); }
        if (by) { ny2 = Math.round(ny2 + by.d); linjer.push(["vand", by.k]); }
      }
      if (ed.gitter && !ev.altKey) { nx = Math.round(nx / 10) * 10; ny2 = Math.round(ny2 / 10) * 10; }
      e.x = nx; e.y = ny2;
      const gl = $(".ha-ark").querySelector(".ha-el[data-id='" + e.id + "']");
      if (gl) { gl.style.left = e.x + "px"; gl.style.top = e.y + "px"; }
      tegnValg();
    } else if (traek.type === "stoerrelse") {
      const g = traek.greb, sx = g.indexOf("e") >= 0 ? 1 : g.indexOf("w") >= 0 ? -1 : 0, sy = g.indexOf("s") >= 0 ? 1 : g.indexOf("n") >= 0 ? -1 : 0;
      const a = (o.rot || 0) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
      const lx = dx * cos + dy * sin, ly = -dx * sin + dy * cos;
      let nw = Math.max(8, o.w + sx * lx), nh = Math.max(8, o.h + sy * ly);
      const hold = (e.t === "billede" || e.t === "emoji") ? !ev.shiftKey : ev.shiftKey;
      if (hold && sx && sy) { const f = Math.max(nw / o.w, nh / o.h); nw = Math.max(8, o.w * f); nh = Math.max(8, o.h * f); }
      if (!a && ed.snap && !ev.altKey) {
        // hæft kanten man trækker i
        const k = hæftPunkter(e);
        if (sx) { const kant = sx > 0 ? o.x + nw : o.x + o.w - nw; const b = hæft([kant], k.xs); if (b) { nw += sx * b.d; linjer.push(["lod", b.k]); } }
        if (sy) { const kant = sy > 0 ? o.y + nh : o.y + o.h - nh; const b = hæft([kant], k.ys); if (b) { nh += sy * b.d; linjer.push(["vand", b.k]); } }
      }
      const cx0 = o.x + o.w / 2, cy0 = o.y + o.h / 2;
      const ox = sx * (nw - o.w) / 2, oy = sy * (nh - o.h) / 2;
      const cx = cx0 + ox * cos - oy * sin, cy = cy0 + ox * sin + oy * cos;
      e.w = Math.round(nw); e.h = Math.round(nh); e.x = Math.round(cx - nw / 2); e.y = Math.round(cy - nh / 2);
      aendret(true);
    } else if (traek.type === "drej") {
      const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      let v = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90;
      if (ev.shiftKey) v = Math.round(v / 15) * 15;
      else { const n = Math.round(v / 45) * 45; if (Math.abs(n - v) < 4) v = n; }
      v = ((Math.round(v) + 540) % 360) - 180;
      e.rot = v;
      aendret(true);
    }
    hjaelpeLinjer(linjer);
  }
  function slipper() {
    window.removeEventListener("pointermove", traekker);
    hjaelpeLinjer([]);
    if (traek && traek.flyttet) { aendret(); tegnHoejre(); }
    traek = null;
  }
  function dobbeltKlik(ev) {
    const d = ev.target.closest(".ha-el") || (ev.target.closest(".ha-valg") && $(".ha-ark").querySelector(".ha-el[data-id='" + ed.valgt + "']"));
    if (!d) return;
    const e = side().el.find(function (x) { return x.id === d.dataset.id; });
    if (!e) return;
    if (e.t === "tekst") startTekst(e.id);
    else if (e.t === "billede") { ed.erstat = e.id; ed.bgTil = false; ed.rod.querySelector(".ha-fil").click(); }
    else if (e.t === "emoji") { ed.fane = "valgt"; tegnHoejre(); }
  }

  // ---------- ✍️ Skriv i en tekst ----------
  let gemtMarkering = null;
  function startTekst(id) {
    const e = side().el.find(function (x) { return x.id === id; });
    if (!e || e.t !== "tekst") return;
    if (ed.valgt !== id) vaelg(id);
    const d = $(".ha-ark").querySelector(".ha-el[data-id='" + id + "'] .ha-tekst");
    if (!d) return;
    snap("tekst" + id);
    d.innerHTML = rensHtml(e.tekst || "");
    d.contentEditable = "true";
    d.spellcheck = true;
    ed.tekstEl = { id: id, node: d, foer: e.tekst || "" };
    $(".ha-valg").classList.add("skriver");
    $(".ha-tekstbar").hidden = false;
    d.focus();
    try { document.execCommand("styleWithCSS", false, true); } catch (er) {}
    const r = document.createRange(); r.selectNodeContents(d); r.collapse(false);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    d.addEventListener("input", function () { if (ed.sider[ed.nr]) ed.sider[ed.nr].beskidt = true; visGemStatus(); });
  }
  function slutTekst() {
    const t = ed.tekstEl;
    if (!t) return;
    ed.tekstEl = null;
    const e = side().el.find(function (x) { return x.id === t.id; });
    if (e) {
      let html = rensHtml(t.node.innerHTML);
      if (/^(<br>|\s|&nbsp;)*$/.test(html)) html = "";
      e.tekst = html;
      if (html !== t.foer && ed.sider[ed.nr]) ed.sider[ed.nr].beskidt = true;
    }
    t.node.contentEditable = "false";
    $(".ha-valg").classList.remove("skriver");
    $(".ha-tekstbar").hidden = true;
    gemtMarkering = null;
    tegnArk();
    // teksten vokser automatisk, hvis man skriver mere end der er plads til
    if (e && (e.spalter || 1) <= 1) {
      const boks = $(".ha-ark").querySelector(".ha-el[data-id='" + e.id + "']");
      const ind = boks && boks.querySelector(".ha-tekst");
      if (ind) {
        ind.style.maxHeight = "none";
        const mangler = ind.scrollHeight + 2 * (e.pad || 0) + 2 * (e.kant || 0) - e.h;
        if (mangler > 2) { e.h = Math.min(H, Math.ceil(e.h + mangler + 2)); if (ed.sider[ed.nr]) ed.sider[ed.nr].beskidt = true; tegnArk(); }
        else ind.style.maxHeight = "";
      }
    }
    opdaterThumb(); visGemStatus();
  }
  document.addEventListener("selectionchange", function () {
    if (!ed.tekstEl) return;
    const s = window.getSelection();
    if (s.rangeCount && ed.tekstEl.node.contains(s.anchorNode)) gemtMarkering = s.getRangeAt(0).cloneRange();
  });
  function tekstKommando(cmd, v) {
    if (!ed.tekstEl) return;
    ed.tekstEl.node.focus();
    if (gemtMarkering) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(gemtMarkering); }
    try { document.execCommand("styleWithCSS", false, true); } catch (er) {}
    if (cmd === "createLink") {
      const gemt = gemtMarkering;
      spoerg("Link (skal starte med https://):", [{ tekst: "Annullér" }, { tekst: "✔ Lav link", klasse: "ha-guld" }], "https://").then(function (u) {
        if (!u || !/^https?:\/\//i.test(u) || !ed.tekstEl) return;
        ed.tekstEl.node.focus();
        if (gemt) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(gemt); }
        document.execCommand("createLink", false, u);
      });
      return;
    }
    if (cmd === "hiliteColor") { if (!document.execCommand("hiliteColor", false, v)) document.execCommand("backColor", false, v); }
    else document.execCommand(cmd, false, v == null ? null : v);
    if (ed.sider[ed.nr]) ed.sider[ed.nr].beskidt = true;
    visGemStatus();
  }

  // ---------- ⌨️ Tastatur og indsæt ----------
  window.addEventListener("keydown", function (ev) {
    if (!ed.rod) return;
    if (ev.target.closest && ev.target.closest(".ha-spoerg")) return;
    if (document.querySelector(".ha-laeser")) return;
    ev.stopPropagation();                  // spillet skal ikke reagere, mens editoren er åben
    const ctrl = ev.ctrlKey || ev.metaKey, tast = ev.key.toLowerCase();
    if (ctrl && tast === "s") { ev.preventDefault(); gem(); return; }
    const skriver = ed.tekstEl || /INPUT|SELECT|TEXTAREA/.test(ev.target.tagName) || ev.target.isContentEditable;
    if (skriver) { if (ev.key === "Escape" && ed.tekstEl) slutTekst(); return; }
    const e = valgtEl();
    if (ctrl && tast === "z") { ev.preventDefault(); fortryd(!ev.shiftKey); return; }
    if (ctrl && tast === "y") { ev.preventDefault(); fortryd(false); return; }
    if (ctrl && tast === "c" && e) { ed.udklip = kopi(e); toast("⧉ Kopieret"); return; }
    if (ctrl && tast === "x" && e) { ed.udklip = kopi(e); handling("slet", {}); return; }
    if (ctrl && tast === "v" && ed.udklip) {
      ev.preventDefault();
      const k = kopierEl(ed.udklip, side().el.some(function (x) { return x.x === ed.udklip.x && x.y === ed.udklip.y; }) ? 20 : 0);
      snap(); side().el.push(k); ed.valgt = k.id; ed.fane = "valgt"; ed.udklip = kopi(k); aendret(); tegnHoejre(); return;
    }
    if (ctrl && tast === "d" && e) { ev.preventDefault(); handling("kopi", {}); return; }
    if (ev.key === "PageDown") { ev.preventDefault(); skiftSide(Math.min(ed.sider.length - 1, ed.nr + 1)); return; }
    if (ev.key === "PageUp") { ev.preventDefault(); skiftSide(Math.max(0, ed.nr - 1)); return; }
    if (ev.key === "Escape") { vaelg(null); return; }
    if (!e) return;
    if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); handling("slet", {}); return; }
    if (ev.key === "Enter" && e.t === "tekst") { ev.preventDefault(); startTekst(e.id); return; }
    const skridt = ev.shiftKey ? 10 : 1;
    const flyt = { ArrowLeft: [-skridt, 0], ArrowRight: [skridt, 0], ArrowUp: [0, -skridt], ArrowDown: [0, skridt] }[ev.key];
    if (flyt && !e.laast) { ev.preventDefault(); snap("pil"); e.x += flyt[0]; e.y += flyt[1]; aendret(true); }
  }, true);
  window.addEventListener("keyup", function (ev) { if (ed.rod && !document.querySelector(".ha-laeser")) ev.stopPropagation(); }, true);
  window.addEventListener("paste", function (ev) {
    if (!ed.rod || ed.tekstEl || /INPUT|TEXTAREA/.test((ev.target || {}).tagName || "")) {
      // i en tekst: sæt kun almindelig tekst ind (så der ikke kommer mærkelig formatering med)
      if (ed.tekstEl && ev.clipboardData) {
        const txt = ev.clipboardData.getData("text/plain");
        if (txt) { ev.preventDefault(); document.execCommand("insertText", false, txt); }
      }
      return;
    }
    const filer = Array.from((ev.clipboardData && ev.clipboardData.files) || []).filter(function (f) { return /^image\//.test(f.type); });
    if (filer.length) { ev.preventDefault(); uploadFiler(filer); }
  }, true);

  // ---------- 📄 Sider: skift, ny, kopiér, flyt, slet ----------
  function skiftSide(nr) {
    if (nr === ed.nr || !ed.sider[nr]) return;
    if (ed.tekstEl) slutTekst();
    ed.nr = nr; ed.valgt = null; if (ed.fane === "valgt") ed.fane = "side";
    tegnSiderListe(); tegnArk(); tegnHoejre();
    const k = ed.rod.querySelector(".ha-thumb[data-nr='" + nr + "']");
    if (k && k.scrollIntoView) k.scrollIntoView({ block: "nearest" });
  }
  function nySideMed(data, efter) {
    if (ed.sider.length >= MAKS_SIDER) { toast("En avis kan højst have " + MAKS_SIDER + " sider."); return Promise.resolve(); }
    return kald("hv_avis_side_gem", { p_avis: ed.avis.id, p_side: null, p_data: data, p_efter: efter }).then(function (r) {
      ed.sider.splice(efter, 0, { id: r.id, data: data, beskidt: false });
      ed.avis.orden = ed.sider.map(function (s) { return s.id; });
      ed.nr = efter; ed.valgt = null; ed.fane = "side";
      tegnSiderListe(); tegnArk(); tegnHoejre();
    }).catch(function (e) { toast("⚠️ " + fejlTekst(e)); });
  }
  function nySide() {
    if (ed.sider.length >= MAKS_SIDER) { toast("En avis kan højst have " + MAKS_SIDER + " sider."); return; }
    const b = document.createElement("div");
    b.className = "ha-spoerg";
    b.innerHTML = "<div class='ha-spoerg-boks ha-skabeloner'><h3>➕ Ny side – vælg en skabelon</h3><div class='ha-skab-liste'>" + SKABELONER.map(function (s) {
      return "<button data-skab='" + s.id + "'><div class='ha-skab-ark'><div class='ha-skab-side'></div></div><b>" + s.navn + "</b></button>";
    }).join("") + "</div><div class='ha-spoerg-knapper'><button data-skab=''>Annullér</button></div></div>";
    document.body.appendChild(b);
    b.querySelectorAll("[data-skab]").forEach(function (k) {
      const s = k.querySelector(".ha-skab-side");
      if (s) tegnSide(skabelon(k.dataset.skab), s, infoFor(ed.sider.length), false);
    });
    b.addEventListener("click", function (ev) {
      const k = ev.target.closest("[data-skab]");
      if (!k && ev.target !== b) return;
      b.remove();
      if (k && k.dataset.skab) nySideMed(skabelon(k.dataset.skab), ed.nr + 1);
    });
  }
  function kopierSide(nr) {
    const d = kopi(ed.sider[nr].data);
    (d.el || []).forEach(function (e) { e.id = nyId(); });
    nySideMed(d, nr + 1);
  }
  function flytSide(nr, retning) {
    const til = nr + retning;
    if (til < 0 || til >= ed.sider.length) return;
    const gl = ed.sider.slice();
    const s = ed.sider.splice(nr, 1)[0];
    ed.sider.splice(til, 0, s);
    if (ed.nr === nr) ed.nr = til; else if (ed.nr === til) ed.nr = nr;
    tegnSiderListe(); tegnArk();
    kald("hv_avis_orden", { p_avis: ed.avis.id, p_orden: ed.sider.map(function (x) { return x.id; }) })
      .then(function (a) { ed.avis.orden = a.orden; })
      .catch(function (e) { ed.sider = gl; tegnSiderListe(); tegnArk(); toast("⚠️ " + fejlTekst(e)); });
  }
  function sletSide(nr) {
    if (ed.sider.length <= 1) { toast("En avis skal have mindst én side."); return; }
    spoerg("Slet side " + (nr + 1) + "? Det kan ikke fortrydes.", [{ tekst: "Annullér", v: false }, { tekst: "🗑 Slet siden", v: true, klasse: "ha-roed" }]).then(function (ja) {
      if (!ja) return;
      kald("hv_avis_side_slet", { p_avis: ed.avis.id, p_side: ed.sider[nr].id }).then(function () {
        ed.sider.splice(nr, 1);
        ed.undo = ed.undo.filter(function (u) { return u.nr !== nr; }).map(function (u) { if (u.nr > nr) u.nr--; return u; }); ed.redo = [];
        if (ed.nr >= ed.sider.length) ed.nr = ed.sider.length - 1; else if (ed.nr > nr) ed.nr--;
        ed.valgt = null;
        tegnSiderListe(); tegnArk(); tegnHoejre();
      }).catch(function (e) { toast("⚠️ " + fejlTekst(e)); });
    });
  }

  // ---------- 💾 Gem, udgiv og luk ----------
  function gem() {
    if (!ed.rod || ed.gemmer) return Promise.resolve(false);
    if (ed.tekstEl) slutTekst();
    if (!beskidt()) { visGemStatus(); return Promise.resolve(true); }
    ed.gemmer = true; visGemStatus();
    let ok = true;
    let kæde = Promise.resolve();
    if (ed.infoBeskidt) {
      ed.infoBeskidt = false;
      kæde = kæde.then(function () {
        return kald("hv_avis_info", { p_id: ed.avis.id, p_titel: ed.avis.titel, p_nummer: +ed.avis.nummer || 1, p_undertitel: ed.avis.undertitel || "" })
          .catch(function (e) { ok = false; ed.infoBeskidt = true; toast("⚠️ " + fejlTekst(e)); });
      });
    }
    ed.sider.forEach(function (s) {
      if (!s.beskidt) return;
      kæde = kæde.then(function () {
        s.beskidt = false;
        const data = s.data;
        if (JSON.stringify(data).length > 2500000) toast("⚠️ Siden er meget stor. Brug billeder fra arkivet i stedet for links med billeder i.");
        return kald("hv_avis_side_gem", { p_avis: ed.avis.id, p_side: s.id, p_data: data, p_efter: null })
          .catch(function (e) { ok = false; s.beskidt = true; toast("⚠️ Side kunne ikke gemmes: " + fejlTekst(e)); });
      });
    });
    return kæde.then(function () {
      ed.gemmer = false; visGemStatus();
      if (ok) hentListe().then(opdaterPanel);
      return ok;
    });
  }
  setInterval(function () { if (ed.rod && !ed.gemmer && !ed.tekstEl && !traek && beskidt()) gem(); }, 30000);
  window.addEventListener("beforeunload", function (ev) { if (ed.rod && beskidt()) { gem(); ev.preventDefault(); ev.returnValue = ""; } });
  function udgiv() {
    const udgivet = ed.avis.status === "udgivet";
    spoerg(udgivet ? "Træk avisen tilbage? Så kan spillerne ikke læse den, før du udgiver den igen." :
      "🚀 Udgiv <b>" + esc(ed.avis.titel) + " nr. " + esc(ed.avis.nummer) + "</b> (" + ed.sider.length + " sider)?<br>Alle spillere kan derefter læse den i appen 📰 Hotelavis og får besked om den nye avis.",
      [{ tekst: "Annullér", v: false }, { tekst: udgivet ? "⏸ Træk tilbage" : "🚀 Udgiv nu", v: true, klasse: "ha-guld" }]).then(function (ja) {
      if (!ja) return;
      gem().then(function (ok) {
        if (!ok) return;
        return kald("hv_avis_udgiv", { p_id: ed.avis.id, p_udgiv: !udgivet }).then(function (a) {
          ed.avis.status = a.status; ed.avis.udgivet = a.udgivet;
          if (ed.rod) { tegnTop(); tegnArk(); tegnSiderListe(); }
          toast(a.status === "udgivet" ? "🚀 Avisen er udgivet! Alle kan nu læse den i appen Hotelavis." : "⏸ Avisen er trukket tilbage og er en kladde igen.");
          hentListe().then(opdaterPanel);
        });
      }).catch(function (e) { toast("⚠️ " + fejlTekst(e)); });
    });
  }
  function lukEditor() {
    const luk = function () {
      if (!ed.rod) return;
      ed.rod.remove(); ed.rod = null; ed.tekstEl = null; traek = null; arkivMaal = null;
      document.body.classList.remove("ha-ed-aaben");
      hentListe().then(opdaterPanel);
    };
    if (!beskidt()) { luk(); return; }
    gem().then(function (ok) {
      if (ok) { luk(); return; }
      spoerg("Noget kunne ikke gemmes. Vil du lukke alligevel?", [{ tekst: "Bliv", v: false }, { tekst: "Luk uden at gemme", v: true, klasse: "ha-roed" }]).then(function (ja) { if (ja) luk(); });
    });
  }

  // ===============================================================
  //  📖 LÆSEREN (alle spillere – og ejerens forhåndsvisning)
  // ===============================================================
  function aabnLaeser(avis, sider, start) {
    const gl = document.querySelector(".ha-laeser"); if (gl) gl.remove();
    const ts = document.getElementById("ha-toast"); if (ts) ts.classList.remove("vis");
    const l = document.createElement("div");
    l.className = "ha-laeser";
    l.innerHTML = "<div class='ha-l-top'><div class='ha-logo'><span>📰</span><b>" + esc(avis.titel || "Hello Vera Hotelavis") + "</b><i>Nr. " + esc(avis.nummer) +
      (avis.undertitel ? " · " + esc(avis.undertitel) : "") + "</i></div><span class='ha-mellem'></span><span class='ha-l-nr'></span>" +
      "<button data-l='opslag' title='Vis én eller to sider ad gangen'>📖</button><button data-l='luk' class='ha-luk' title='Luk (Esc)'>✕</button></div>" +
      "<div class='ha-l-scene'><button data-l='forrige' class='ha-l-pil venstre'>‹</button><div class='ha-l-opslag'></div><button data-l='naeste' class='ha-l-pil hoejre'>›</button></div>" +
      "<div class='ha-l-strip'></div>";
    document.body.appendChild(l);
    const info = function (i) { return { nummer: avis.nummer, titel: avis.titel, undertitel: avis.undertitel, udgivet: avis.udgivet, side: i + 1, sider: sider.length }; };
    let nr = Math.max(0, Math.min(sider.length - 1, start || 0));
    let to = window.innerWidth > 1000 && localStorage.getItem("mit-hotel-avis-opslag") !== "en";
    const strip = l.querySelector(".ha-l-strip");
    sider.forEach(function (s, i) {
      const k = document.createElement("button");
      k.className = "ha-l-mini"; k.dataset.nr = i;
      k.innerHTML = "<div class='ha-l-mini-ark'><div class='ha-l-mini-side'></div></div><b>" + (i + 1) + "</b>";
      tegnSide(s.data, k.querySelector(".ha-l-mini-side"), info(i), false);
      strip.appendChild(k);
    });
    function synlige() {
      if (!to || sider.length < 3) return [nr];
      if (nr === 0) return [0];
      const v = nr % 2 === 1 ? nr : nr - 1;
      return v + 1 < sider.length ? [v, v + 1] : [v];
    }
    function vis(retning) {
      const op = l.querySelector(".ha-l-opslag");
      const sc = l.querySelector(".ha-l-scene");
      const vis2 = synlige();
      const hoejde = sc.clientHeight - 30, bredde = sc.clientWidth - 140;
      const z = Math.min(hoejde / H, bredde / (W * vis2.length));
      op.innerHTML = "";
      op.className = "ha-l-opslag" + (retning ? " blad-" + (retning > 0 ? "frem" : "tilbage") : "");
      vis2.forEach(function (i) {
        const ramme = document.createElement("div");
        ramme.className = "ha-l-ramme";
        ramme.style.width = W * z + "px"; ramme.style.height = H * z + "px";
        const s = document.createElement("div");
        s.style.transform = "scale(" + z + ")";
        tegnSide(sider[i].data, s, info(i), false);
        ramme.appendChild(s);
        op.appendChild(ramme);
      });
      l.querySelector(".ha-l-nr").textContent = vis2.length > 1 ? "Side " + (vis2[0] + 1) + "–" + (vis2[1] + 1) + " af " + sider.length : "Side " + (vis2[0] + 1) + " af " + sider.length;
      strip.querySelectorAll(".ha-l-mini").forEach(function (m) { m.classList.toggle("valgt", vis2.indexOf(+m.dataset.nr) >= 0); });
      const aktiv = strip.querySelector(".ha-l-mini.valgt");
      if (aktiv && aktiv.scrollIntoView) aktiv.scrollIntoView({ block: "nearest", inline: "center" });
      l.querySelector(".ha-l-pil.venstre").disabled = vis2[0] === 0;
      l.querySelector(".ha-l-pil.hoejre").disabled = vis2[vis2.length - 1] >= sider.length - 1;
    }
    function blad(r) {
      const vis2 = synlige();
      const ny2 = r > 0 ? vis2[vis2.length - 1] + 1 : vis2[0] - 1;
      if (ny2 < 0 || ny2 >= sider.length) return;
      nr = ny2; vis(r);
    }
    l.addEventListener("click", function (ev) {
      const k = ev.target.closest("[data-l], .ha-l-mini");
      if (!k) return;
      if (k.classList.contains("ha-l-mini")) { const n = +k.dataset.nr; const r = n > nr ? 1 : -1; nr = n; vis(r); return; }
      const h = k.dataset.l;
      if (h === "luk") luk();
      if (h === "forrige") blad(-1);
      if (h === "naeste") blad(1);
      if (h === "opslag") { to = !to; localStorage.setItem("mit-hotel-avis-opslag", to ? "to" : "en"); vis(); }
    });
    // stryg på telefon/tablet
    let sx = null;
    l.querySelector(".ha-l-scene").addEventListener("pointerdown", function (ev) { sx = ev.clientX; });
    l.querySelector(".ha-l-scene").addEventListener("pointerup", function (ev) { if (sx != null && Math.abs(ev.clientX - sx) > 60) blad(ev.clientX < sx ? 1 : -1); sx = null; });
    function tast(ev) {
      ev.stopPropagation();
      if (ev.key === "Escape") luk();
      if (ev.key === "ArrowRight" || ev.key === "PageDown") blad(1);
      if (ev.key === "ArrowLeft" || ev.key === "PageUp") blad(-1);
    }
    function stort() { vis(); }
    function luk() { window.removeEventListener("keydown", tast, true); window.removeEventListener("resize", stort); l.remove(); }
    window.addEventListener("keydown", tast, true);
    window.addEventListener("resize", stort);
    vis();
  }
  function laesAvis(id, start) {
    toast("📰 Henter avisen …");
    hentAvis(id).then(function (r) {
      aabnLaeser(r.avis, r.sider || [], start || 0);
      if (liste.mine_laest.indexOf(id) < 0) liste.mine_laest.push(id);
      gemSet(id);
      tegnAppIgen();
    }).catch(function (e) { toast("⚠️ " + fejlTekst(e)); });
  }

  // ---------- 🖨 Udskriv / gem som PDF ----------
  function printAvis(avis, sider) {
    const gl = document.getElementById("ha-print"); if (gl) gl.remove();
    const p = document.createElement("div");
    p.id = "ha-print";
    sider.forEach(function (s, i) {
      const d = document.createElement("div");
      tegnSide(s.data, d, { nummer: avis.nummer, titel: avis.titel, undertitel: avis.undertitel, udgivet: avis.udgivet, side: i + 1, sider: sider.length }, false);
      p.appendChild(d);
    });
    document.body.appendChild(p);
    document.body.classList.add("ha-printer");
    toast("🖨 Vælg din printer – eller »Gem som PDF«");
    setTimeout(function () {
      window.print();
      setTimeout(function () { document.body.classList.remove("ha-printer"); p.remove(); }, 500);
    }, 700);
  }

  // ===============================================================
  //  👑 Ejerpanel → 📰 Hotelavis
  // ===============================================================
  function panelAabent() { try { return !ejerVindue.hidden && ejerFane === "avis"; } catch (e) { return false; } }
  function miniForside(a, bredde) {
    const holder = document.createElement("div");
    holder.className = "ha-mini";
    holder.style.width = bredde + "px"; holder.style.height = Math.round(bredde * H / W) + "px";
    const s = document.createElement("div");
    s.style.transform = "scale(" + bredde / W + ")";
    tegnSide(a.forside || {}, s, { nummer: a.nummer, titel: a.titel, undertitel: a.undertitel, udgivet: a.udgivet, side: 1, sider: a.sider }, false);
    holder.appendChild(s);
    return holder;
  }
  function opdaterPanel() {
    const sek = document.getElementById("ha-panel");
    if (!sek) return;
    const aviser = liste.aviser || [];
    let h = "<div class='ha-p-top'><div class='ha-p-logo'>📰 HELLO VERA <b>HOTELAVIS</b></div>" +
      "<div class='ha-p-tal'><div><b>" + aviser.filter(function (a) { return a.status === "udgivet"; }).length + "</b><small>udgivet</small></div>" +
      "<div><b>" + aviser.filter(function (a) { return a.status !== "udgivet"; }).length + "</b><small>kladder</small></div>" +
      "<div><b>" + aviser.reduce(function (s, a) { return s + (a.laest || 0); }, 0) + "</b><small>gange læst</small></div></div>" +
      "<button class='ha-p-ny' data-hp='ny'>➕ Ny avis</button></div>" +
      (listeFejl ? "<div class='ha-p-fejl'>⚠️ " + esc(listeFejl) + "</div>" : "") +
      "<p class='ha-p-info'>Lav avisen her – med op til " + MAKS_SIDER + " sider. Når du trykker <b>🚀 Udgiv</b>, kan alle spillere læse den i appen <b>📰 Hotelavis</b> på telefonen. " +
        (erEjer() ? "Kun du og dine avismedarbejdere (skiltet 📰 Avismedarbejder i Ansættelse) kan lave og rette aviser." : "Du er avismedarbejder: du kan lave, rette og udgive aviser. Kun ejeren kan slette en hel avis.") + "</p>" +
      "<div class='ha-p-liste'></div>";
    sek.innerHTML = h;
    const l = sek.querySelector(".ha-p-liste");
    if (!aviser.length && listeHentet) l.innerHTML = "<p class='ha-p-tom'>Der er ingen aviser endnu. Tryk <b>➕ Ny avis</b> for at lave den første! 🎉</p>";
    aviser.forEach(function (a) {
      const k = document.createElement("div");
      k.className = "ha-p-kort " + a.status;
      k.appendChild(miniForside(a, 120));
      const t = document.createElement("div");
      t.className = "ha-p-tekst";
      t.innerHTML = "<b>" + esc(a.titel) + " · nr. " + esc(a.nummer) + "</b>" + (a.undertitel ? "<i>" + esc(a.undertitel) + "</i>" : "") +
        "<span class='ha-p-status " + a.status + "'>" + (a.status === "udgivet" ? "🟢 Udgivet " + kortDato(a.udgivet) : "📝 Kladde") + "</span>" +
        "<small>" + a.sider + " sider · rettet " + kortDato(a.rettet) + (a.status === "udgivet" ? " · 👀 læst af " + a.laest : "") + "</small>" +
        "<div class='ha-p-knapper'><button data-hp='ret' data-id='" + a.id + "' class='ha-guld'>✏️ Rediger</button><button data-hp='laes' data-id='" + a.id + "'>👁 Læs</button>" +
        "<button data-hp='udgiv' data-id='" + a.id + "'>" + (a.status === "udgivet" ? "⏸ Træk tilbage" : "🚀 Udgiv") + "</button>" +
        "<button data-hp='kopi' data-id='" + a.id + "' title='Lav en kopi som næste nummer'>⧉ Kopiér</button>" + (erEjer() ? "<button data-hp='slet' data-id='" + a.id + "' class='ha-roed'>🗑</button>" : "") + "</div>";
      k.appendChild(t);
      l.appendChild(k);
    });
  }
  document.addEventListener("click", function (ev) {
    const k = ev.target.closest && ev.target.closest("#ha-panel [data-hp]");
    if (!k) return;
    const id = +k.dataset.id, h = k.dataset.hp;
    const a = (liste.aviser || []).find(function (x) { return x.id === id; });
    if (h === "ny") {
      kald("hv_avis_ny", { p_titel: "Hello Vera Hotelavis", p_side: skabelon("forside") }).then(function (ny2) {
        liste.aviser.unshift(ny2); opdaterPanel(); aabnEditor(ny2.id);
      }).catch(function (e) { toast("⚠️ " + fejlTekst(e)); });
    }
    if (h === "ret") aabnEditor(id);
    if (h === "laes") laesAvis(id);
    if (h === "kopi") kald("hv_avis_kopier", { p_id: id }).then(function () { toast("⧉ Kopien er lavet som en ny kladde."); hentListe().then(opdaterPanel); }).catch(function (e) { toast("⚠️ " + fejlTekst(e)); });
    if (h === "udgiv" && a) {
      const ud = a.status !== "udgivet";
      spoerg(ud ? "🚀 Udgiv <b>" + esc(a.titel) + " nr. " + esc(a.nummer) + "</b>? Alle spillere kan derefter læse den." : "Træk avisen tilbage, så spillerne ikke kan læse den?",
        [{ tekst: "Annullér", v: false }, { tekst: ud ? "🚀 Udgiv" : "⏸ Træk tilbage", v: true, klasse: "ha-guld" }]).then(function (ja) {
        if (ja) kald("hv_avis_udgiv", { p_id: id, p_udgiv: ud }).then(function () { toast(ud ? "🚀 Avisen er udgivet!" : "⏸ Avisen er trukket tilbage."); hentListe().then(opdaterPanel); }).catch(function (e) { toast("⚠️ " + fejlTekst(e)); });
      });
    }
    if (h === "slet" && a) {
      spoerg("Slet <b>" + esc(a.titel) + " nr. " + esc(a.nummer) + "</b> med alle " + a.sider + " sider? Det kan ikke fortrydes.", [{ tekst: "Annullér", v: false }, { tekst: "🗑 Slet avisen", v: true, klasse: "ha-roed" }]).then(function (ja) {
        if (ja) kald("hv_avis_slet", { p_id: id }).then(function () { toast("🗑 Avisen er slettet."); hentListe().then(opdaterPanel); }).catch(function (e) { toast("⚠️ " + fejlTekst(e)); });
      });
    }
  });
  vent(function () { return typeof visFane === "function" && typeof ejerIndhold !== "undefined" && document.getElementById("ejer-faner"); }, function () {
    const knap = document.createElement("button");
    knap.dataset.fane = "avis";
    knap.innerHTML = "📰 Hotelavis";
    knap.addEventListener("click", function () { ejerFane = "avis"; visFane(); });
    const faner = document.getElementById("ejer-faner");
    const efter = faner.querySelector('[data-fane="events"]');
    if (efter) efter.after(knap); else faner.appendChild(knap);
    function synlig() { knap.hidden = !maaLave(); }
    synlig(); setInterval(synlig, 2000);
    const vfFoer = visFane;
    visFane = function () {
      const min = ejerFane === "avis";
      if (min) ejerIndhold.innerHTML = "";
      vfFoer.apply(this, arguments);
      knap.classList.toggle("valgt", min);
      if (ejerVindue.hidden || !min || !maaLave()) return;
      ejerIndhold.innerHTML = "<div id='ha-panel'></div>";
      opdaterPanel();
      hentListe().then(opdaterPanel);
    };
  });

  // ===============================================================
  //  📱 Appen "Hotelavis" (ligger på alle telefoner)
  // ===============================================================
  const SET_NOEGLE = "mit-hotel-avis-set";
  function setListe() { try { return JSON.parse(localStorage.getItem(SET_NOEGLE + "-" + mig().toLowerCase()) || "[]"); } catch (e) { return []; } }
  function gemSet(id) { const l = setListe(); if (l.indexOf(id) < 0) { l.push(id); try { localStorage.setItem(SET_NOEGLE + "-" + mig().toLowerCase(), JSON.stringify(l.slice(-200))); } catch (e) {} } }
  function ulaeste() {
    const set = setListe();
    return (liste.aviser || []).filter(function (a) { return a.status === "udgivet" && set.indexOf(a.id) < 0 && (liste.mine_laest || []).indexOf(a.id) < 0; });
  }
  let appEl = null, appApi = null;
  function tegnAppIgen() { if (appEl) tegnApp(); try { if (window.tlfOpdaterHjem) window.tlfOpdaterHjem(); } catch (e) {} }
  function tegnApp() {
    if (!appEl) return;
    const udgivne = (liste.aviser || []).filter(function (a) { return a.status === "udgivet"; });
    const nye = ulaeste().map(function (a) { return a.id; });
    appEl.innerHTML = "<div class='ha-app-top'><button class='ha-app-hjem' title='Hjem'>‹</button><div><b>Hotelavis</b><small>HELLO VERA</small></div><span>📰</span></div>" +
      "<div class='ha-app-krop'>" +
      (listeFejl && !udgivne.length ? "<p class='ha-app-tom'>" + esc(listeFejl) + "</p>" :
        !udgivne.length ? "<p class='ha-app-tom'>" + (listeHentet ? "Der er ingen avis endnu.<br>Når hotellets avis udkommer, kan du læse den her! 📰" : "Henter …") + "</p>" : "") +
      "</div>";
    appEl.querySelector(".ha-app-hjem").addEventListener("click", function () { if (appApi && appApi.hjem) appApi.hjem(); else if (appApi && appApi.luk) appApi.luk(); });
    const krop = appEl.querySelector(".ha-app-krop");
    udgivne.forEach(function (a, i) {
      const k = document.createElement("button");
      k.className = "ha-app-avis" + (i === 0 ? " nyeste" : "");
      k.dataset.avis = a.id;
      k.appendChild(miniForside(a, i === 0 ? 150 : 64));
      const t = document.createElement("div");
      t.innerHTML = (i === 0 ? "<em>Nyeste avis</em>" : "") + "<b>" + esc(a.titel) + "</b><span>Nr. " + esc(a.nummer) + (a.undertitel ? " · " + esc(a.undertitel) : "") + "</span>" +
        "<small>" + kortDato(a.udgivet) + " · " + a.sider + " sider</small>" + (nye.indexOf(a.id) >= 0 ? "<i class='ha-ny'>NY</i>" : "") +
        (i === 0 ? "<u>📖 Læs avisen</u>" : "");
      k.appendChild(t);
      k.addEventListener("click", function () { laesAvis(a.id); });
      krop.appendChild(k);
    });
  }
  const APP = {
    navn: "Hotelavis", fast: true,
    ikSvg: "<rect x='3' y='4' width='18' height='16' rx='1.5' fill='#fbf6ea'/><rect x='5' y='6' width='14' height='3' fill='#7a1628'/><rect x='5' y='10.5' width='6' height='5' fill='#c9a14a'/>" +
      "<rect x='12.5' y='10.5' width='6.5' height='1.2' fill='#3a2a20'/><rect x='12.5' y='12.6' width='6.5' height='1.2' fill='#3a2a20'/><rect x='12.5' y='14.6' width='6.5' height='1.2' fill='#3a2a20'/><rect x='5' y='17' width='14' height='1.2' fill='#3a2a20'/>",
    bg: "linear-gradient(135deg, #a3243b, #5a0f1e 60%, #2a0710)",
    tal: function () { return ulaeste().length; },
    tegn: function (el, a) {
      appEl = el; appApi = a; el.classList.add("ha-app");
      tegnApp();
      hentListe().then(tegnApp);
    },
    luk: function () { appEl = null; appApi = null; },
  };
  vent(function () { return typeof window.tlfTilfoejApp === "function"; }, function () { window.tlfTilfoejApp("hotelavis", APP); });

  // 🔔 Besked, når en ny avis udkommer
  const KENDT_NOEGLE = "mit-hotel-avis-kendt";
  function tjekNyAvis() {
    const navn = mig().toLowerCase();
    if (!navn) return;
    let kendt;
    try { kendt = JSON.parse(localStorage.getItem(KENDT_NOEGLE + "-" + navn) || "null"); } catch (e) { kendt = null; }
    const udgivne = (liste.aviser || []).filter(function (a) { return a.status === "udgivet"; });
    const ids = udgivne.map(function (a) { return a.id; });
    if (kendt) {
      const nye = udgivne.filter(function (a) { return kendt.indexOf(a.id) < 0 && (liste.mine_laest || []).indexOf(a.id) < 0 && setListe().indexOf(a.id) < 0; });
      if (nye.length && !maaLave()) {
        const a = nye[0];
        const tekst = a.titel + " nr. " + a.nummer + " er udkommet! Læs den i appen Hotelavis.";
        try { if (typeof window.tlfNotis === "function") window.tlfNotis("hotelavis", "📰 Ny avis", tekst); } catch (e) {}
        visNyAvisBoks(a);
      }
    }
    try { localStorage.setItem(KENDT_NOEGLE + "-" + navn, JSON.stringify(ids.concat(kendt || []).slice(0, 300))); } catch (e) {}
    tegnAppIgen();
  }
  function visNyAvisBoks(a) {
    const gl = document.getElementById("ha-ny-boks"); if (gl) gl.remove();
    const b = document.createElement("div");
    b.id = "ha-ny-boks";
    b.innerHTML = "<span class='ha-ny-ikon'>📰</span><div><b>Ny avis!</b><span>" + esc(a.titel) + " nr. " + esc(a.nummer) + " er udkommet</span></div><button data-ny='laes'>📖 Læs</button><button data-ny='luk' title='Luk'>✕</button>";
    document.body.appendChild(b);
    b.addEventListener("click", function (ev) {
      const k = ev.target.closest("[data-ny]");
      if (!k) return;
      b.remove();
      if (k.dataset.ny === "laes") laesAvis(a.id);
    });
    setTimeout(function () { if (b.parentNode) b.remove(); }, 20000);
  }
  vent(function () { return online() && !!mig(); }, function () {
    hentListe().then(function () { if (panelAabent()) opdaterPanel(); });
    setInterval(function () { if (!document.hidden) hentListe().then(function () { if (panelAabent() && !document.querySelector("#ha-panel :focus")) opdaterPanel(); }); }, 90000);
  });

  // ===============================================================
  //  🪪 Jobbet "Avismedarbejder" (Ansættelse → skilt). Får KUN 🛡-knappen med fanen 📰 Hotelavis
  //  (ingen løn, Staff chat, vagtskema eller andre faner). Søges under Ansættelse.
  // ===============================================================
  const AVIS_JOB_KAN = ["📰 Får 🛡-knappen med kun fanen 📰 Hotelavis",
    "✏️ Kan lave nye aviser og rette i dem i avis-editoren (op til 40 sider)",
    "🚀 Kan udgive avisen, så alle spillere kan læse den i appen Hotelavis",
    "🖼 Kan hente billeder ind i avisen og bruge billedarkivet"];
  vent(function () { return typeof SKILTE !== "undefined"; }, function () {
    if (!SKILTE.some(function (sk) { return sk.id === AVIS_SKILT; })) {
      let efter = SKILTE.findIndex(function (sk) { return sk.id === "togkontrol"; });
      if (efter < 0) efter = SKILTE.findIndex(function (sk) { return sk.id === "festivalvagt"; });
      if (efter < 0) efter = SKILTE.length - 1;
      SKILTE.splice(efter + 1, 0, { id: AVIS_SKILT, navn: "Avismedarbejder", tekst: "Laver og udgiver Hello Vera Hotelavis.",
        fil: "billeder/skilte/avismedarbejder.png" });
    }
    // bevidst IKKE i ANSAT_SKILTE: avismedarbejdere får kun avisen (ingen Staff chat, løn, vagtskema m.m.)
    if (typeof JOB_KAN !== "undefined") JOB_KAN[AVIS_SKILT] = AVIS_JOB_KAN.slice();
  });
  vent(function () { return typeof JOB_BESKRIVELSE !== "undefined" && typeof SKILTE !== "undefined"; }, function () {
    JOB_BESKRIVELSE[AVIS_SKILT] = "Som avismedarbejder laver du Hello Vera Hotelavis. Tryk på 🛡-knappen og åbn fanen 📰 Hotelavis. Tryk ➕ Ny avis eller ✏️ Rediger, skriv artikler, sæt billeder ind og design siderne, som du vil. Når avisen er klar, trykker du 🚀 Udgiv, så alle spillere kan læse den i appen Hotelavis på telefonen.";
    SKILTE.forEach(function (sk) { if (sk.id === AVIS_SKILT) sk.beskrivelse = JOB_BESKRIVELSE[AVIS_SKILT]; });
  });
  vent(function () { return typeof ROLLE_FANER !== "undefined" && typeof ROLLE_NAVN !== "undefined"; }, function () {
    function giv() {
      if (!ROLLE_FANER[AVIS_SKILT]) ROLLE_FANER[AVIS_SKILT] = [];
      const l = ROLLE_FANER[AVIS_SKILT];
      ["guide", "mitjob", "avis"].forEach(function (f) { if (l.indexOf(f) < 0) l.push(f); });
      ROLLE_NAVN[AVIS_SKILT] = "🛡️ Avis-panel";
    }
    giv();
    setInterval(giv, 2000);
  });
  vent(function () { return typeof ROLLE_GUIDE !== "undefined"; }, function () {
    ROLLE_GUIDE[AVIS_SKILT] = "Du er avismedarbejder. Åbn fanen 📰 Hotelavis for at lave avisen. Dobbeltklik på en tekst for at skrive i den, og træk i tingene for at flytte dem. Tryk 🚀 Udgiv, når avisen er færdig.";
  });

  window.hotelAvis = { aabnEditor: aabnEditor, laes: laesAvis, tegnSide: tegnSide, liste: function () { return liste; } };

  // ===============================================================
  //  🎨 Udseende (vinrød, guld og creme)
  // ===============================================================
  const css = document.createElement("style");
  css.id = "ha-stil";
  css.textContent = `
  #ha-toast{position:fixed;left:50%;bottom:90px;transform:translate(-50%,20px);background:#2a0710;color:#fbf6ea;border:1px solid #c9a14a;padding:10px 18px;border-radius:12px;font:600 14px system-ui,sans-serif;z-index:100002;opacity:0;pointer-events:none;transition:.25s;box-shadow:0 8px 24px rgba(0,0,0,.4);max-width:80vw;text-align:center}
  #ha-toast.vis{opacity:1;transform:translate(-50%,0)}
  .ha-spoerg{position:fixed;inset:0;background:rgba(20,5,10,.55);z-index:100001;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif}
  .ha-spoerg-boks{background:#fbf6ea;border:2px solid #c9a14a;border-radius:16px;padding:20px 22px;max-width:440px;box-shadow:0 20px 60px rgba(0,0,0,.5);color:#2a1a12}
  .ha-spoerg-boks p{margin:0 0 14px;line-height:1.45;font-size:15px}
  .ha-spoerg-felt{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #c9a14a;border-radius:8px;font-size:14px;margin-bottom:12px}
  .ha-spoerg-knapper{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
  .ha-spoerg button,.ha-ed button,.ha-laeser button,#ha-panel button,#ha-ny-boks button{font:600 13px system-ui,sans-serif;cursor:pointer;border-radius:8px;border:1px solid #d8c39a;background:#fffaf0;color:#3a1a14;padding:6px 10px}
  .ha-spoerg button:hover,.ha-ed button:hover,#ha-panel button:hover{border-color:#c9a14a;background:#fff3d6}
  .ha-guld{background:linear-gradient(180deg,#e8c872,#c9a14a)!important;border-color:#a88232!important;color:#3a1a0a!important}
  .ha-roed{background:#7a1628!important;color:#fff!important;border-color:#5a0f1e!important}
  .ha-skabeloner{max-width:820px}
  .ha-skabeloner h3{margin:0 0 12px;color:#5a0f1e;font-family:'Playfair Display',Georgia,serif}
  .ha-skab-liste{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin-bottom:12px;max-height:60vh;overflow:auto}
  .ha-skab-liste button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px!important}
  .ha-skab-ark{width:96px;height:136px;overflow:hidden;position:relative;box-shadow:0 2px 6px rgba(0,0,0,.25)}
  .ha-skab-side{transform:scale(.12);transform-origin:0 0}

  /* --- selve siden --- */
  .ha-side{position:relative;width:${W}px;height:${H}px;overflow:hidden;transform-origin:0 0;box-sizing:border-box;flex:none}
  .ha-side-bb{position:absolute;inset:0;background-position:center;background-repeat:repeat;pointer-events:none}
  .ha-side[data-ramme]:not([data-ramme=ingen])::after{content:"";position:absolute;pointer-events:none;z-index:9999}
  .ha-side[data-ramme=tynd]::after{inset:18px;border:1px solid #3a2a20}
  .ha-side[data-ramme=dobbelt]::after{inset:16px;border:4px double #3a2a20}
  .ha-side[data-ramme=guld]::after{inset:12px;border:3px solid #c9a14a;box-shadow:inset 0 0 0 2px #fbf6ea,inset 0 0 0 4px #c9a14a}
  .ha-side[data-ramme=vinroed]::after{inset:0;border:14px solid #7a1628;box-shadow:inset 0 0 0 2px #c9a14a}
  .ha-side[data-ramme=hjoerner]::after{inset:14px;background:linear-gradient(#c9a14a,#c9a14a) 0 0/60px 3px no-repeat,linear-gradient(#c9a14a,#c9a14a) 0 0/3px 60px no-repeat,linear-gradient(#c9a14a,#c9a14a) 100% 0/60px 3px no-repeat,linear-gradient(#c9a14a,#c9a14a) 100% 0/3px 60px no-repeat,linear-gradient(#c9a14a,#c9a14a) 0 100%/60px 3px no-repeat,linear-gradient(#c9a14a,#c9a14a) 0 100%/3px 60px no-repeat,linear-gradient(#c9a14a,#c9a14a) 100% 100%/60px 3px no-repeat,linear-gradient(#c9a14a,#c9a14a) 100% 100%/3px 60px no-repeat}
  .ha-el{position:absolute;box-sizing:border-box;transform-origin:50% 50%}
  .ha-el.ha-tekst, .ha-el.ha-tekst>.ha-tekst{overflow:hidden}
  .ha-el.ha-tekst{display:flex;flex-direction:column}
  .ha-el>.ha-tekst{overflow-wrap:break-word;word-break:normal;hyphens:auto;outline:none;max-height:100%}
  .ha-el>.ha-tekst p,.ha-el>.ha-tekst ul,.ha-el>.ha-tekst ol{margin:0 0 .5em}
  .ha-el>.ha-tekst a{color:inherit}
  .ha-drop::first-letter{float:left;font-size:3.4em;line-height:.85;margin:.06em .08em 0 0;font-family:'Playfair Display',Georgia,serif;font-weight:900;color:var(--ha-drop-farve,#7a1628)}
  .ha-el.ha-billede{overflow:hidden}
  .ha-el.ha-billede img{width:100%;height:100%;display:block;pointer-events:none;user-select:none}
  .ha-el.ha-tomt{background:repeating-linear-gradient(45deg,#efe4cc 0 12px,#e6d7b5 12px 24px)}
  .ha-el.ha-tomt img{display:none}
  .ha-tomt-tekst{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;color:#7a5c3a;font:600 14px system-ui,sans-serif;padding:10px}
  .ha-el.ha-linje{display:flex;align-items:center}
  .ha-linje-streg{width:100%;height:0}
  .ha-el.ha-emoji{display:flex;align-items:center;justify-content:center;line-height:1;user-select:none}
  .ha-el.ha-form svg{display:block}
  .ha-har-link{cursor:pointer}
  .ha-skjult{opacity:.25!important;outline:1px dashed #999}

  /* --- editoren --- */
  body.ha-ed-aaben{overflow:hidden}
  #ha-ed{position:fixed;inset:0;z-index:100000;background:#2a1418;display:flex;flex-direction:column;font:13px system-ui,sans-serif;color:#2a1a12}
  .ha-top{display:flex;align-items:center;gap:8px;padding:8px 12px;background:linear-gradient(180deg,#7a1628,#5a0f1e);border-bottom:2px solid #c9a14a;color:#fbf6ea;flex-wrap:wrap}
  .ha-logo{display:flex;align-items:baseline;gap:6px;margin-right:6px}
  .ha-logo span{font-size:22px}.ha-logo b{font-family:Cinzel,Georgia,serif;letter-spacing:2px;color:#e8c872;font-size:16px}.ha-logo i{font-family:'Playfair Display',Georgia,serif;color:#fbf6ea}
  .ha-top-felt{display:flex;flex-direction:column;gap:1px}
  .ha-top-felt small{font-size:10px;color:#f3e6c8;opacity:.8}
  .ha-top-felt input{border:1px solid #c9a14a;border-radius:6px;padding:4px 7px;background:#fbf6ea;font-size:13px}
  .ha-top-titel input{width:180px}.ha-top-nr input{width:56px}.ha-top-under input{width:150px}
  .ha-status{padding:3px 9px;border-radius:20px;font-weight:700;font-size:12px}
  .ha-status.kladde{background:#f3e6c8;color:#5a0f1e}.ha-status.udgivet{background:#2f6b3a;color:#fff}
  .ha-mellem{flex:1}
  .ha-zoom{display:flex;align-items:center;gap:3px;background:rgba(0,0,0,.2);border-radius:8px;padding:2px}
  .ha-zoom b{min-width:44px;text-align:center}
  .ha-gem.beskidt{background:#fff3d6!important;border-color:#e8c872!important}
  .ha-luk{font-size:15px!important}
  .ha-krop{flex:1;display:flex;min-height:0}
  .ha-sider{width:132px;background:#3a1a1f;display:flex;flex-direction:column;border-right:1px solid #5a2a30;color:#f3e6c8}
  .ha-sider-top{display:flex;justify-content:space-between;padding:8px 10px;font-size:12px}
  .ha-sider-liste{flex:1;overflow:auto;padding:0 8px}
  .ha-thumb{margin-bottom:10px;cursor:pointer;border-radius:6px;padding:4px;border:2px solid transparent}
  .ha-thumb.valgt{border-color:#e8c872;background:rgba(232,200,114,.12)}
  .ha-thumb-ark{width:104px;height:147px;overflow:hidden;position:relative;box-shadow:0 2px 8px rgba(0,0,0,.5);background:#fff}
  .ha-thumb-side{transform:scale(.13)}
  .ha-thumb-bund{display:flex;justify-content:space-between;align-items:center;margin-top:3px}
  .ha-thumb-bund span{display:none;gap:1px}
  .ha-thumb:hover .ha-thumb-bund span,.ha-thumb.valgt .ha-thumb-bund span{display:flex}
  .ha-thumb-bund button{padding:1px 3px!important;font-size:10px!important;border-radius:4px!important}
  .ha-ny-side{margin:8px;background:linear-gradient(180deg,#e8c872,#c9a14a)!important;border-color:#a88232!important}
  .ha-tilfoej{width:200px;background:#fbf6ea;border-right:1px solid #d8c39a;display:flex;flex-direction:column}
  .ha-tilfoej-faner{display:flex;flex-wrap:wrap;gap:3px;padding:6px;background:#f3e6c8;border-bottom:1px solid #d8c39a}
  .ha-tilfoej-faner button{flex:1 1 45%;padding:5px 4px!important;font-size:12px!important}
  .ha-tilfoej-faner button.valgt,.ha-hoejre-faner button.valgt{background:#7a1628!important;color:#fff!important;border-color:#5a0f1e!important}
  .ha-tilfoej-indhold{flex:1;overflow:auto;padding:8px}
  .ha-tilfoej-indhold h4{margin:12px 0 6px;color:#5a0f1e}
  .ha-tf-tekst{display:block;width:100%;text-align:left;margin-bottom:6px;padding:8px!important;background:#fff!important;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .ha-stor{display:block;width:100%;margin-bottom:6px;text-align:left;padding:8px 10px!important}
  .ha-lille{font-size:11px;color:#6b5848;line-height:1.4;margin:4px 0 8px}
  .ha-gitter-knapper{display:grid;grid-template-columns:1fr 1fr;gap:5px}
  .ha-gitter-knapper button{padding:7px 4px!important;font-size:12px!important}
  .ha-emojier{display:grid;grid-template-columns:repeat(5,1fr);gap:3px}
  .ha-emojier button{font-size:22px!important;padding:3px!important;background:#fff!important;border-color:#eadfc6!important}
  .ha-emojier.lille{grid-template-columns:repeat(8,1fr)}.ha-emojier.lille button{font-size:16px!important;padding:1px!important}
  .ha-arkiv{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  .ha-arkiv-b{position:relative;aspect-ratio:1;border-radius:6px;overflow:hidden;cursor:pointer;border:2px solid #eadfc6;background:#fff}
  .ha-arkiv-b:hover{border-color:#c9a14a}
  .ha-arkiv-b img{width:100%;height:100%;object-fit:cover;display:block}
  .ha-arkiv-b button{position:absolute;top:2px;right:2px;padding:0 5px!important;font-size:11px!important;display:none}
  .ha-arkiv-b:hover button{display:block}
  .ha-maal{background:#fff3d6;border:1px solid #e8c872;border-radius:8px;padding:8px;margin-bottom:8px;font-size:12px;line-height:1.4}
  .ha-midt{flex:1;display:flex;flex-direction:column;min-width:0;position:relative}
  .ha-vaerktoej{display:flex;gap:14px;align-items:center;padding:6px 12px;background:#3a1a1f;color:#f3e6c8;font-size:12px}
  .ha-vaerktoej label{display:flex;gap:4px;align-items:center;cursor:pointer}
  .ha-tip{opacity:.7;font-size:11px}
  .ha-scroll{flex:1;overflow:auto;padding:20px;background:radial-gradient(circle at 50% 0,#4a2228,#241014)}
  .ha-ark-holder{position:relative;margin:0 auto;box-shadow:0 10px 40px rgba(0,0,0,.6);--z:.7}
  .ha-lag{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform:scale(var(--z));transform-origin:0 0}
  .ha-ark{position:absolute;inset:0;cursor:default;user-select:none}
  .ha-ark .ha-el{cursor:move}
  .ha-ark .ha-tekst[contenteditable=true]{cursor:text;user-select:text;outline:none}
  .ha-ark.ha-gitter::before{content:"";position:absolute;inset:0;z-index:9998;pointer-events:none;background:linear-gradient(rgba(63,127,208,.18) 1px,transparent 1px) 0 0/20px 20px,linear-gradient(90deg,rgba(63,127,208,.18) 1px,transparent 1px) 0 0/20px 20px}
  .ha-ark.ha-margen::before{content:"";position:absolute;inset:${MARGEN}px;border:1px dashed rgba(122,22,40,.35);z-index:9998;pointer-events:none}
  .ha-ark.ha-margen.ha-gitter::before{inset:0;border:0}
  .ha-hjaelpelinjer{position:absolute;inset:0;pointer-events:none;z-index:10001}
  .ha-hjaelpelinjer i{position:absolute;background:#ff3d8b}
  .ha-hjaelpelinjer i.lod{top:0;bottom:0;width:calc(1px / var(--z))}
  .ha-hjaelpelinjer i.vand{left:0;right:0;height:calc(1px / var(--z))}
  .ha-valg{position:absolute;z-index:10000;outline:calc(2px / var(--z)) solid #3f7fd0;cursor:move;box-sizing:border-box}
  .ha-valg.laast{outline-color:#999;outline-style:dashed;cursor:default}
  .ha-valg.laast i,.ha-valg.laast b{display:none}
  .ha-valg.skriver{pointer-events:none;outline:calc(2px / var(--z)) dashed #c9a14a}
  .ha-valg.skriver i,.ha-valg.skriver b{display:none}
  .ha-valg i{position:absolute;width:calc(11px / var(--z));height:calc(11px / var(--z));background:#fff;border:calc(2px / var(--z)) solid #3f7fd0;border-radius:2px;box-sizing:border-box;margin:calc(-5.5px / var(--z)) 0 0 calc(-5.5px / var(--z))}
  .ha-valg i[data-greb=nw]{left:0;top:0;cursor:nwse-resize}.ha-valg i[data-greb=n]{left:50%;top:0;cursor:ns-resize}.ha-valg i[data-greb=ne]{left:100%;top:0;cursor:nesw-resize}
  .ha-valg i[data-greb=e]{left:100%;top:50%;cursor:ew-resize}.ha-valg i[data-greb=se]{left:100%;top:100%;cursor:nwse-resize}.ha-valg i[data-greb=s]{left:50%;top:100%;cursor:ns-resize}
  .ha-valg i[data-greb=sw]{left:0;top:100%;cursor:nesw-resize}.ha-valg i[data-greb=w]{left:0;top:50%;cursor:ew-resize}
  .ha-valg b{position:absolute;left:50%;top:calc(-34px / var(--z));width:calc(22px / var(--z));height:calc(22px / var(--z));margin-left:calc(-11px / var(--z));border-radius:50%;background:#3f7fd0;color:#fff;font-size:calc(14px / var(--z));line-height:calc(22px / var(--z));text-align:center;cursor:grab}
  .ha-tekstbar{position:absolute;left:50%;top:46px;transform:translateX(-50%);display:flex;gap:3px;align-items:center;background:#fbf6ea;border:2px solid #c9a14a;border-radius:10px;padding:4px 6px;box-shadow:0 6px 20px rgba(0,0,0,.4);z-index:5}
  .ha-tekstbar[hidden]{display:none}
  .ha-tekstbar button{padding:4px 8px!important}
  .ha-tekstbar label{position:relative;cursor:pointer;padding:3px 5px;border-radius:6px;border:1px solid #d8c39a;background:#fffaf0}
  .ha-tekstbar label input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}
  .ha-tekstbar select{border:1px solid #d8c39a;border-radius:6px;padding:4px;background:#fffaf0;font-size:12px}
  .ha-faerdig{background:#2f6b3a!important;color:#fff!important}
  .ha-hoejre{width:300px;background:#fbf6ea;border-left:1px solid #d8c39a;display:flex;flex-direction:column}
  .ha-hoejre-faner{display:flex;gap:3px;padding:6px;background:#f3e6c8;border-bottom:1px solid #d8c39a}
  .ha-hoejre-faner button{flex:1}
  .ha-hoejre-indhold{flex:1;overflow:auto;padding:10px}
  .ha-tom{background:#fff;border:1px dashed #c9a14a;border-radius:10px;padding:12px;line-height:1.45;color:#5a0f1e}
  .ha-el-top{font-size:15px;margin-bottom:8px;color:#5a0f1e}
  .ha-handlinger{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:10px}
  .ha-handlinger button{padding:5px 7px!important;font-size:12px!important}
  .ha-gruppe{background:#fff;border:1px solid #eadfc6;border-radius:10px;margin-bottom:8px;padding:0 10px}
  .ha-gruppe summary{cursor:pointer;padding:9px 0;font-weight:700;color:#5a0f1e}
  .ha-gruppe[open]{padding-bottom:8px}
  .ha-raekke{margin-bottom:9px}
  .ha-raekke>label{display:block;font-size:11px;color:#6b5848;margin-bottom:3px;font-weight:600}
  .ha-raekke select,.ha-raekke input[type=text]{width:100%;box-sizing:border-box;padding:5px 7px;border:1px solid #d8c39a;border-radius:6px;background:#fffaf0;font-size:13px}
  .ha-fontvalg{font-size:15px!important}
  .ha-tal{display:flex;align-items:center;gap:6px}
  .ha-tal input[type=range]{flex:1;accent-color:#7a1628;min-width:0}
  .ha-tal input[type=number]{width:58px;padding:3px 4px;border:1px solid #d8c39a;border-radius:6px;font-size:12px}
  .ha-tal small{color:#6b5848;font-size:11px;min-width:14px}
  .ha-seg{display:flex;flex-wrap:wrap;gap:3px}
  .ha-seg button{padding:4px 7px!important;font-size:12px!important}
  .ha-seg button.valgt,.ha-slaa.valgt{background:#7a1628!important;color:#fff!important;border-color:#5a0f1e!important}
  .ha-slaa{margin-right:4px;padding:4px 8px!important;font-size:12px!important}
  .ha-farve{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:3px}
  .ha-farve input[type=color]{width:34px;height:28px;padding:0;border:1px solid #d8c39a;border-radius:6px;background:none;cursor:pointer}
  .ha-farve-vis{display:none}
  .ha-swatches{display:grid;grid-template-columns:repeat(12,1fr);gap:2px;flex:1;min-width:180px}
  .ha-swatches button{width:100%;aspect-ratio:1;padding:0!important;border-radius:3px!important;border:1px solid rgba(0,0,0,.2)!important;min-height:14px}
  .ha-swatches button[data-v=transparent]{background:linear-gradient(135deg,#fff 45%,#d9534f 45% 55%,#fff 55%)!important}
  .ha-xy{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:9px}
  .ha-xy label{font-size:11px;color:#6b5848;display:flex;flex-direction:column;gap:2px}
  .ha-xy input{padding:4px 6px;border:1px solid #d8c39a;border-radius:6px}
  .ha-lagliste{display:flex;flex-direction:column;gap:3px}
  .ha-lag-r{display:flex;align-items:center;gap:6px;padding:5px 6px;background:#fff;border:1px solid #eadfc6;border-radius:6px;cursor:pointer}
  .ha-lag-r.valgt{border-color:#3f7fd0;background:#eef4ff}.ha-lag-r.skjult{opacity:.5}
  .ha-lag-r b{flex:1;font-weight:500;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .ha-lag-r button{padding:1px 4px!important}

  /* --- læseren --- */
  .ha-laeser{position:fixed;inset:0;z-index:100001;background:radial-gradient(circle at 50% 30%,#4a1a24,#14060a);display:flex;flex-direction:column;font-family:system-ui,sans-serif;color:#fbf6ea}
  .ha-l-top{display:flex;align-items:center;gap:10px;padding:10px 16px;background:linear-gradient(180deg,#7a1628,#5a0f1e);border-bottom:2px solid #c9a14a}
  .ha-l-nr{font-weight:600;color:#f3e6c8}
  .ha-l-scene{flex:1;display:flex;align-items:center;justify-content:center;gap:16px;min-height:0;perspective:2000px;touch-action:pan-y}
  .ha-l-opslag{display:flex;box-shadow:0 20px 60px rgba(0,0,0,.7)}
  .ha-l-ramme{overflow:hidden;position:relative;background:#fff}
  .ha-l-ramme+.ha-l-ramme{box-shadow:inset 12px 0 18px -12px rgba(0,0,0,.45)}
  .ha-l-ramme:first-child:not(:last-child){box-shadow:inset -12px 0 18px -12px rgba(0,0,0,.35)}
  .ha-l-ramme>.ha-side{position:absolute;left:0;top:0}
  .ha-l-opslag.blad-frem{animation:ha-frem .45s ease-out}
  .ha-l-opslag.blad-tilbage{animation:ha-tilbage .45s ease-out}
  @keyframes ha-frem{from{transform:rotateY(-14deg) translateX(40px);opacity:.3}to{transform:none;opacity:1}}
  @keyframes ha-tilbage{from{transform:rotateY(14deg) translateX(-40px);opacity:.3}to{transform:none;opacity:1}}
  .ha-l-pil{width:54px;height:54px;border-radius:50%!important;font-size:30px!important;line-height:1;background:rgba(251,246,234,.12)!important;color:#e8c872!important;border:1px solid #c9a14a!important;flex:none}
  .ha-l-pil:disabled{opacity:.2;cursor:default}
  .ha-l-strip{display:flex;gap:8px;padding:10px 16px;overflow-x:auto;background:rgba(0,0,0,.35)}
  .ha-l-mini{flex:none;padding:3px!important;background:transparent!important;border:2px solid transparent!important;display:flex;flex-direction:column;align-items:center;color:#f3e6c8!important}
  .ha-l-mini.valgt{border-color:#e8c872!important}
  .ha-l-mini-ark{width:48px;height:68px;overflow:hidden;position:relative;background:#fff}
  .ha-l-mini-side{transform:scale(.06);pointer-events:none}
  .ha-l-mini b{font-size:11px;margin-top:2px}

  /* --- panelet --- */
  #ha-panel{font-family:system-ui,sans-serif;color:#2a1a12}
  .ha-p-top{display:flex;align-items:center;gap:16px;flex-wrap:wrap;background:linear-gradient(135deg,#7a1628,#5a0f1e);color:#fbf6ea;border:2px solid #c9a14a;border-radius:14px;padding:12px 16px;margin-bottom:10px}
  .ha-p-logo{font-family:Cinzel,Georgia,serif;font-size:18px;letter-spacing:2px}.ha-p-logo b{color:#e8c872}
  .ha-p-tal{display:flex;gap:14px;flex:1}
  .ha-p-tal div{display:flex;flex-direction:column;align-items:center}.ha-p-tal b{font-size:20px;color:#e8c872}.ha-p-tal small{font-size:11px;opacity:.85}
  .ha-p-ny{background:linear-gradient(180deg,#e8c872,#c9a14a)!important;border-color:#a88232!important;font-size:14px!important;padding:8px 14px!important}
  .ha-p-info{font-size:13px;line-height:1.45;margin:0 0 10px;color:#5a3a2a}
  .ha-p-fejl{background:#fde8e8;border:1px solid #d9534f;border-radius:8px;padding:8px 12px;margin-bottom:10px;color:#7a1628}
  .ha-p-tom{text-align:center;padding:30px;background:#fbf6ea;border:2px dashed #c9a14a;border-radius:14px}
  .ha-p-liste{display:flex;flex-direction:column;gap:10px}
  .ha-p-kort{display:flex;gap:14px;background:#fbf6ea;border:1px solid #e0cfa8;border-radius:14px;padding:10px;align-items:flex-start}
  .ha-p-kort.udgivet{border-color:#c9a14a;box-shadow:0 0 0 1px #c9a14a}
  .ha-mini{position:relative;overflow:hidden;flex:none;box-shadow:0 3px 10px rgba(0,0,0,.3);background:#fff}
  .ha-mini>.ha-side{position:absolute;left:0;top:0;pointer-events:none}
  .ha-p-tekst{display:flex;flex-direction:column;gap:4px;flex:1}
  .ha-p-tekst>b{font-family:'Playfair Display',Georgia,serif;font-size:17px;color:#5a0f1e}
  .ha-p-tekst>i{color:#7a5c3a}
  .ha-p-status{align-self:flex-start;padding:2px 9px;border-radius:20px;font-weight:700;font-size:12px;background:#f3e6c8;color:#5a0f1e}
  .ha-p-status.udgivet{background:#2f6b3a;color:#fff}
  .ha-p-tekst small{color:#6b5848}
  .ha-p-knapper{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}

  /* --- telefon-appen --- */
  .ha-app{background:linear-gradient(180deg,#fbf6ea,#f3e6c8);display:flex;flex-direction:column;height:100%;font-family:system-ui,sans-serif;color:#2a1a12}
  .ha-app-top{display:flex;align-items:center;gap:8px;padding:10px 10px 8px;background:linear-gradient(180deg,#7a1628,#5a0f1e);color:#fbf6ea;border-bottom:2px solid #c9a14a}
  .ha-app-top div{flex:1;display:flex;flex-direction:column}.ha-app-top b{font-family:'Playfair Display',Georgia,serif;font-size:17px}.ha-app-top small{font-size:9px;letter-spacing:3px;color:#e8c872}
  .ha-app-top span{font-size:20px}
  .ha-app-hjem{background:none;border:0;color:#fbf6ea;font-size:24px;cursor:pointer;padding:0 4px}
  .ha-app-krop{flex:1;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:8px}
  .ha-app-tom{text-align:center;color:#6b5848;padding:30px 10px;line-height:1.5}
  .ha-app-avis{display:flex;gap:10px;align-items:center;text-align:left;background:#fff;border:1px solid #e0cfa8;border-radius:12px;padding:8px;cursor:pointer;position:relative;font-family:inherit;color:inherit}
  .ha-app-avis.nyeste{flex-direction:column;background:linear-gradient(180deg,#fff,#fbf6ea);border:2px solid #c9a14a}
  .ha-app-avis>div:not(.ha-mini){display:flex;flex-direction:column;gap:2px;flex:1}
  .ha-app-avis.nyeste>div:not(.ha-mini){align-items:center;text-align:center}
  .ha-app-avis em{font-style:normal;font-size:10px;letter-spacing:2px;color:#a3243b;font-weight:700;text-transform:uppercase}
  .ha-app-avis b{font-family:'Playfair Display',Georgia,serif;color:#5a0f1e;font-size:14px}
  .ha-app-avis span{font-size:12px;color:#5a3a2a}.ha-app-avis small{font-size:11px;color:#8a7360}
  .ha-app-avis u{text-decoration:none;margin-top:6px;background:linear-gradient(180deg,#e8c872,#c9a14a);border-radius:8px;padding:6px 14px;font-weight:700;color:#3a1a0a;font-size:13px}
  .ha-ny{position:absolute;top:6px;right:6px;background:#d9534f;color:#fff;font-style:normal;font-weight:800;font-size:10px;padding:2px 6px;border-radius:10px}
  #ha-ny-boks{position:fixed;top:70px;right:20px;z-index:9000;display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#7a1628,#5a0f1e);color:#fbf6ea;border:2px solid #c9a14a;border-radius:14px;padding:10px 12px;box-shadow:0 10px 30px rgba(0,0,0,.45);font-family:system-ui,sans-serif;animation:ha-ind .5s ease-out}
  #ha-ny-boks div{display:flex;flex-direction:column}#ha-ny-boks b{color:#e8c872;font-family:'Playfair Display',Georgia,serif;font-size:16px}#ha-ny-boks span{font-size:12px}
  .ha-ny-ikon{font-size:28px}
  @keyframes ha-ind{from{transform:translateX(120%)}to{transform:none}}

  /* --- udskriv --- */
  #ha-print{display:none}
  @media print{
    @page{size:${W}px ${H}px;margin:0}
    body.ha-printer>*:not(#ha-print){display:none!important}
    body.ha-printer #ha-print{display:block}
    body.ha-printer #ha-print .ha-side{page-break-after:always;break-after:page;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  }
  `;
  document.head.appendChild(css);
})();
