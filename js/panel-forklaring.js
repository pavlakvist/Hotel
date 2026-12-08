// =============================================================
//  📘 Forklaringer i panelet (Ejerpanel, Mod-panel, Eventvært- og Staff-panel)
//  - Ny fane "📘 Guide" øverst for alle: hvad panelet er, hvad dit job må,
//    og reglerne for personalet.
//  - Øverst i hver fane står en gul boks "❓ Sådan bruger du fanen", som kan
//    klappes sammen. Den husker, om du har lukket den.
//  Teksterne står i PANEL_HJAELP herunder og kan rettes frit.
// =============================================================
const PANEL_HJAELP = {
  oversigt: { titel: "📊 Oversigt", tekst: "Et hurtigt overblik over hotellet lige nu: hvor mange der er online, nye spillere og hvad der er sket for nylig.",
    punkter: ["Kig her først, når du starter din vagt.", "Tallene opdaterer sig selv."] },
  spillere: { titel: "👥 Spillere og konti", tekst: "Alle spillere på hotellet. Klik på et navn for at se dem og give en straf.",
    punkter: ["⚠️ <b>Advar</b>: spilleren får en rød besked midt på skærmen. Brug det først.",
      "🔇 <b>Timeout</b>: spilleren kan ikke skrive i chatten i den tid, du vælger.",
      "🧊 <b>Frys</b>: spilleren kan hverken gå eller skrive.",
      "⛔ <b>Ban</b>: spilleren kan ikke logge ind. Kun ved grove ting.",
      "Skriv altid en <b>grund</b>, så andre kan se hvorfor.",
      "Under <b>Aktive straffe</b> kan du ophæve en straf igen."] },
  chat: { titel: "💬 Chatlogs", tekst: "Alt hvad der er skrevet højt i rummene, så du kan se, hvad der skete.",
    punkter: ["Brug det, når nogen rapporterer en anden, så du kan se om det passer.", "Søg efter et navn eller et ord."] },
  beskeder: { titel: "✉️ Private beskeder", tekst: "Spillernes private beskeder til hinanden.",
    punkter: ["Fanen er låst for ansatte, indtil ejeren giver adgang. Tryk 🙋 Bed om adgang, hvis du skal bruge den.",
      "Læs kun beskeder, når der er en god grund, fx en rapport om mobning.", "Fortæl aldrig andre, hvad der står i dem."] },
  rapporter: { titel: "🚩 Rapporter og moderation", tekst: "Her lander det, når en spiller trykker Rapportér på en anden.",
    punkter: ["Læs rapporten, og tjek Chatlogs for at se hvad der skete.", "Giv en straf under Spillere og konti, hvis det er nødvendigt.",
      "Tryk ✓ Behandlet bagefter, så de andre ansatte kan se, at den er klaret."] },
  ip: { titel: "🔐 IP og loginhistorik", tekst: "Hvem der har logget ind og hvornår, og hvem der er bannet.", punkter: ["Kun for ejeren."] },
  rum: { titel: "🛋️ Rum og møbler", tekst: "Alle rum på hotellet og hvad der står i dem.", punkter: ["Kun for ejeren."] },
  valuta: { titel: "🪙 Valuta og økonomi", tekst: "Giv eller tag ⭐ Glimt og 🔮 Stella fra spillerne.",
    punkter: ["Vælg en spiller, skriv beløbet og tryk Giv eller Tag.", "🎉 Giv til alle spillere: den gule boks giver alle (undtagen ejerne) det samme beløb. Tryk to gange."] },
  events: { titel: "📰 Events og nyheder", tekst: "Send nyheder og store bannere ud til hele hotellet, og hold styr på events.",
    punkter: ["Skriv en titel og en tekst, og sæt flueben i <b>Vis som stort banner</b>, hvis alle skal se den øverst på skærmen.",
      "Under Udsendte nyheder kan du fjerne et banner igen.", "🎂 Fødselsdage: se hvem der har fødselsdag, og lav et fødselsdagsbanner.",
      "🗝 Nøgler fra events giver en spiller adgang til den hemmelige etage (kun ejeren)."] },
  adminlog: { titel: "📜 Administratorlog", tekst: "En liste over alt, hvad ejeren og de ansatte har gjort i panelet: straffe, penge, ansættelser osv.",
    punkter: ["Den kan ikke slettes, så alle kan se hvem der gjorde hvad."] },
  system: { titel: "⚙️ Systemindstillinger", tekst: "Hotellets indstillinger, fx at låse og åbne event-rummene.", punkter: ["Lås et event-rum, mens I gør klar til et event."] },
  ansaettelse: { titel: "🎖️ Ansættelse", tekst: "Giv en spiller et job eller et skilt.",
    punkter: ["Vælg spilleren til venstre, og klik på et skilt.", "🔥 Fyr fjerner skiltet igen (tryk to gange).", "Læs Jobbeskrivelser nederst for at se, hvad hvert job må."] },
  mitjob: { titel: "📖 Mit job", tekst: "Dit job, og hvad du må og skal.", punkter: ["Er du i tvivl om noget, så skriv til ejeren i Staff chat."] },
  staffchat: { titel: "💬 Staff chat", tekst: "En chat kun for personalet. Fælles chat for alle ansatte, og en privat samtale med hver enkelt.",
    punkter: ["Brug den til at aftale vagter, spørge om hjælp eller sige, hvis der er problemer.", "Ejeren kan her give adgang til private beskeder."] },
  ansoegninger: { titel: "📝 Ansøgninger", tekst: "Ansøgninger om at blive staff fra forsiden.",
    punkter: ["👀 Se ansøgning for at læse den.", "💬 Kontakt via privat besked for at skrive til personen.", "✅ Godkend, ❌ Afvis eller 🎖️ Ansæt direkte."] },
  sletbruger: { titel: "🗑 Slet bruger", tekst: "Slet en spillers profil helt. Det kan ikke fortrydes.", punkter: ["Kun for ejeren. Tryk to gange."] },
};

// Hvad hver rolle skal vide (vises i Guide-fanen)
const ROLLE_GUIDE = {
  ejer: "Du ejer hotellet og kan se alle faner. Det, du giver de ansatte, kan du altid selv.",
  mod: "Du er moderator. Du holder øje med chatten, læser rapporter og giver straffe, når nogen ikke opfører sig ordentligt.",
  eventvaert: "Du er eventvært. Du laver events, sender nyheder og bannere ud og låser event-rummene, mens I gør klar.",
  staff: "Du er en del af personalet. Du holder øje med hotellet og hjælper, hvor der er brug for det.",
  hjaelper: "Du er hjælper. Du byder nye gæster velkommen og svarer på spørgsmål i hallen.",
  bygmester: "Du er bygmester. Møblerne er gratis for dig i de fælles rum, så du kan pynte hallen og event-rummene.",
  support: "Du er support. Du hjælper, når noget driller, fx log ind eller ting der ikke virker.",
  "content-creator": "Du er content creator. Du laver billeder, videoer og opslag om hotellet.",
};
const STAFF_REGLER = ["😊 Vær venlig og rolig, også når andre ikke er det.",
  "⚠️ Advar først. Brug kun ban ved grove ting (fx trusler, snyd eller gentagen mobning).",
  "📝 Skriv altid en grund, når du giver en straf.",
  "🔒 Fortæl aldrig andre om private beskeder eller hvem der har rapporteret.",
  "🙅 Brug aldrig dine knapper på dine venner eller for sjov.",
  "💬 Er du i tvivl, så spørg i Staff chat eller skriv til ejeren."];

const PANEL_HJAELP_NOEGLE = "mit-hotel-panel-hjaelp-lukket";
let hjaelpLukket = {};
try { hjaelpLukket = JSON.parse(localStorage.getItem(PANEL_HJAELP_NOEGLE) || "{}"); } catch (e) {}

// Guide-fanen øverst for alle med et panel
Object.keys(ROLLE_FANER).forEach(function (r) { if (ROLLE_FANER[r].indexOf("guide") < 0) ROLLE_FANER[r].unshift("guide"); });
const guideFane = document.createElement("button");
guideFane.dataset.fane = "guide";
guideFane.textContent = "📘 Guide";
document.getElementById("ejer-faner").prepend(guideFane);
guideFane.addEventListener("click", function () { ejerFane = "guide"; visFane(); });

function guideHtml() {
  const r = minRolle() || "ejer";
  const tilladte = Array.from(document.querySelectorAll("#ejer-faner button")).filter(function (k) {
    return !k.hidden && PANEL_HJAELP[k.dataset.fane];
  });
  return "<div class='pf-guide'><h3>📘 Sådan virker panelet</h3>" +
    "<p class='pf-rolle'>" + rens(ROLLE_GUIDE[r] || ROLLE_GUIDE.staff) + "</p>" +
    "<h4>Dine faner</h4><div class='pf-faner'>" + tilladte.map(function (k) {
      const h = PANEL_HJAELP[k.dataset.fane];
      return "<button type='button' data-pf-gaa='" + k.dataset.fane + "'><b>" + h.titel + "</b><small>" + h.tekst + "</small></button>";
    }).join("") + "</div>" +
    "<h4>Reglerne for personalet</h4><ul class='pf-regler'>" + STAFF_REGLER.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" +
    "<h4>Gode at vide</h4><ul class='pf-regler'>" +
    "<li>🛡️ Knappen i chatbaren åbner og lukker panelet.</li>" +
    "<li>🌙 skifter til mørkt tema, ⤢ gør panelet stort. Træk i toppen for at flytte det.</li>" +
    "<li>🚨 <b>Tilkald hjælp</b> (øverst til venstre) sender en alarm til alle ansatte.</li>" +
    "</ul></div>";
}

const visFaneFoerForklaring = visFane;
visFane = function () {
  visFaneFoerForklaring();
  guideFane.hidden = !minRolle();
  if (ejerVindue.hidden || !minRolle()) return;
  if (ejerFane === "guide") {
    ejerIndhold.innerHTML = guideHtml();
    ejerIndhold.querySelectorAll("[data-pf-gaa]").forEach(function (k) {
      k.addEventListener("click", function () { ejerFane = k.dataset.pfGaa; visFane(); });
    });
    return;
  }
  // De gule "❓ Sådan bruger du fanen"-bokse er fjernet (Pavla 28/10). Forklaringerne står stadig i 📘 Guide.
  return;
  const h = PANEL_HJAELP[ejerFane];
  if (!h || ejerIndhold.querySelector(".pf-hjaelp")) return;
  const boks = document.createElement("details");
  boks.className = "pf-hjaelp";
  boks.open = !hjaelpLukket[ejerFane];
  boks.innerHTML = "<summary>❓ Sådan bruger du fanen " + h.titel + "</summary><p>" + h.tekst + "</p>" +
    (h.punkter.length ? "<ul>" + h.punkter.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" : "");
  const fane = ejerFane;
  boks.addEventListener("toggle", function () {
    if (boks.open) delete hjaelpLukket[fane]; else hjaelpLukket[fane] = true;
    try { localStorage.setItem(PANEL_HJAELP_NOEGLE, JSON.stringify(hjaelpLukket)); } catch (e) {}
  });
  ejerIndhold.prepend(boks);
};
// Første gang man åbner panelet, starter man i Guide
(function () {
  try {
    if (localStorage.getItem("mit-hotel-panel-guide-set")) return;
    ejerFane = "guide";
    localStorage.setItem("mit-hotel-panel-guide-set", "1");
  } catch (e) {}
})();

const forklaringStil = document.createElement("style");
forklaringStil.textContent =
  "#ejer-indhold .pf-hjaelp { margin: 0 0 12px; padding: 8px 12px; background: #fff8dc; border: 2px solid #ecd27e; border-radius: 10px; color: #4a3d14; font-size: 12px; }" +
  "#ejer-indhold .pf-hjaelp summary { cursor: pointer; font-weight: bold; color: #6a5414; }" +
  "#ejer-indhold .pf-hjaelp p { margin: 6px 0 4px; }" +
  "#ejer-indhold .pf-hjaelp ul { margin: 4px 0 2px; padding-left: 18px; }" +
  "#ejer-indhold .pf-hjaelp li { display: list-item; padding: 2px 0; border: 0; }" +
  "#ejer-indhold .pf-guide { max-width: 700px; }" +
  "#ejer-indhold .pf-rolle { padding: 10px 12px; background: #e8f2dc; border: 2px solid #9ccc8f; border-radius: 10px; color: #1f3a1c; }" +
  "#ejer-indhold .pf-faner { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; }" +
  "#ejer-indhold .pf-faner button { display: flex; flex-direction: column; gap: 3px; padding: 8px 10px; text-align: left; border: 2px solid #9ccc8f;" +
  " border-radius: 10px; background: #fff; color: #1f3a1c; font: 12px Verdana, sans-serif; cursor: pointer; }" +
  "#ejer-indhold .pf-faner button:hover { background: #eef7e6; }" +
  "#ejer-indhold .pf-faner small { color: #4d5a48; font-size: 11px; }" +
  "#ejer-indhold ul.pf-regler { padding-left: 20px; }" +
  "#ejer-indhold ul.pf-regler li { display: list-item; padding: 3px 0; border: 0; }";
document.head.appendChild(forklaringStil);

// 📝 Eventnoter, 🏆 vindere og 🎁 gratis gevinst (js/event-vindere.js) hentes herfra,
// så hotel.html ikke skal ændres. Den kører, når alt det andet er klar.
// ⚡ "?t=" + Math.floor(Date.now() / 600000): tallet skifter hvert 10. minut. Så kan browseren
//    gemme filerne imens (hotellet åbner hurtigere), og rettelser ses stadig efter højst 10 min.
(function () {
  const s = document.createElement("script");
  s.src = "js/event-vindere.js?v=4";
  document.body.appendChild(s);
})();

// 🧊 Køleskabet med gulerod, sodavand og is (js/koeleskab.js) hentes også herfra.
(function () {
  if (document.querySelector("script[src^='js/koeleskab.js']")) return;   // står den allerede i hotel.html?
  const s = document.createElement("script");
  s.src = "js/koeleskab.js?v=1";
  document.body.appendChild(s);
})();

// 🌿 Skånsom visning (js/skaansom.js): rarere for øjnene, knap øverst ved 🚪 Log ud.
(function () {
  if (document.querySelector("script[src^='js/skaansom.js']")) return;   // står den allerede i hotel.html?
  const s = document.createElement("script");
  s.src = "js/skaansom.js?v=1";
  document.body.appendChild(s);
})();

// 🍷 Vinrødt hotel-tema (js/vinroed-tema.js): det grønne bliver vinrødt, guld og creme.
(function () {
  if (document.querySelector("script[src^='js/vinroed-tema.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vinroed-tema.js?v=3";
  document.body.appendChild(s);
})();

// 🎵 Elevatormusik (js/elevator-musik.js): hyggelig musik i elevatoren, med 🔊/🔇-knap.
(function () {
  if (document.querySelector("script[src^='js/elevator-musik.js']")) return;
  const s = document.createElement("script");
  s.src = "js/elevator-musik.js?v=1";
  document.body.appendChild(s);
})();

// 🎬 Biografen (js/biograf.js): lærred med film, biografsæder og popcorn.
(function () {
  if (document.querySelector("script[src^='js/biograf.js']")) return;
  const s = document.createElement("script");
  s.src = "js/biograf.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk, så rettelser i biografen ses med det samme
  document.body.appendChild(s);
})();

// ✉️ Postkontoret og postkasserne (js/postkontor.js): skriv breve, postkasse ved din dør, eget navneskilt.
(function () {
  if (document.querySelector("script[src^='js/postkontor.js']")) return;
  const s = document.createElement("script");
  s.src = "js/postkontor.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// ☀️ Tagterrassen (js/tagterrasse.js): blå himmel, skyer, sol, udendørs møbler og en isvogn.
(function () {
  if (document.querySelector("script[src^='js/tagterrasse.js']")) return;
  const s = document.createElement("script");
  s.src = "js/tagterrasse.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🛒 Biografens og tagterrassens møbler kan købes i Shoppen (js/shop-hotel-moebler.js).
(function () {
  if (document.querySelector("script[src^='js/shop-hotel-moebler.js']")) return;
  const s = document.createElement("script");
  s.src = "js/shop-hotel-moebler.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🛒 Køb i Shoppen (js/shop-koeb.js): vælg antal, bekræft købet, og et tal på det, man har.
(function () {
  if (document.querySelector("script[src^='js/shop-koeb.js']")) return;
  const s = document.createElement("script");
  s.src = "js/shop-koeb.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// ☕ Caféen (js/cafe.js): vinrøde og gyldne møbler, kaffe og kage ved disken.
(function () {
  if (document.querySelector("script[src^='js/cafe.js']")) return;
  const s = document.createElement("script");
  s.src = "js/cafe.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🛋 Hyggestue-møbler i pixel-stil (js/pixel-moebler.js): lænestol, sofa, kaktus og reol.
(function () {
  if (document.querySelector("script[src^='js/pixel-moebler.js']")) return;
  const s = document.createElement("script");
  s.src = "js/pixel-moebler.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🕹📚 Spillehjørnet og Læsehjørnet (js/hjoerner.js): arkadespil, billard, skak, bogreoler og kamin.
(function () {
  if (document.querySelector("script[src^='js/hjoerner.js']")) return;
  const s = document.createElement("script");
  s.src = "js/hjoerner.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🚶 Rettet gang for pigen og drengen (js/gang-rettet.js): hovedet hopper ikke mere, når de går.
(function () {
  if (document.querySelector("script[src^='js/gang-rettet.js']")) return;
  const s = document.createElement("script");
  s.src = "js/gang-rettet.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// ✨ Realistisk hotel (js/realistisk.js): gulv af egeplanker, vægge med tapet og træpanel, og en rød fløjlslænestol.
(function () {
  if (document.querySelector("script[src^='js/realistisk.js']")) return;
  const s = document.createElement("script");
  s.src = "js/realistisk.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🪵 Realistiske vinduer (js/realistisk-ui.js): træ, læder, messing og papir i panelet.
(function () {
  if (document.querySelector("script[src^='js/realistisk-ui.js']")) return;
  const s = document.createElement("script");
  s.src = "js/realistisk-ui.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🛗 Realistisk elevator (js/realistisk-elevator.js): messing, mahogni og bronzedøre.
(function () {
  if (document.querySelector("script[src^='js/realistisk-elevator.js']")) return;
  const s = document.createElement("script");
  s.src = "js/realistisk-elevator.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🧍 Realistiske figurer (js/figurer-real.js): pigen og drengen fra de grønne ChatGPT-ark.
(function () {
  if (document.querySelector("script[src^='js/figurer-real.js']")) return;
  const s = document.createElement("script");
  s.src = "js/figurer-real.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 👕 Rigtigt tøjskift (js/toej-rigtigt.js): sko med farve, mønstre (tern, striber, prikker, camo),
// "Tag af" i Shoppen, og dit eget tøj under Overdel/Underdel i Skift udseende.
(function () {
  if (document.querySelector("script[src^='js/toej-rigtigt.js']")) return;
  const s = document.createElement("script");
  s.src = "js/toej-rigtigt.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🛗 Kun elevator i de fælles rum (js/kun-elevator.js): ingen døre i hallen og event-rummene.
(function () {
  if (document.querySelector("script[src^='js/kun-elevator.js']")) return;
  const s = document.createElement("script");
  s.src = "js/kun-elevator.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎪 Staff-møbler til events (js/staff-moebler.js): gratis kategori kun for staff og ejeren.
(function () {
  if (document.querySelector("script[src^='js/staff-moebler.js']")) return;
  const s = document.createElement("script");
  s.src = "js/staff-moebler.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 📦🔄 Mine ting bliver åben + drej med Shift (js/lager-shift.js)
(function () {
  if (document.querySelector("script[src^='js/lager-shift.js']")) return;
  const s = document.createElement("script");
  s.src = "js/lager-shift.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎨 Gulv & vægge (js/rum-farver.js): skift farve på gulv, tapet og træpanel i dine egne rum.
(function () {
  if (document.querySelector("script[src^='js/rum-farver.js']")) return;
  const s = document.createElement("script");
  s.src = "js/rum-farver.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🦴 Fælles skelet for gangen (js/skelet-gang.js): små skridt, skiftevis venstre og højre ben.
// 🪑 Sæder og højder (js/saeder.js): figuren sidder på sædefladen, armlænet ud mod skærmen er foran.
(function () {
  ["js/skelet-gang.js", "js/saeder.js"].forEach(function (fil) {
    if (document.querySelector("script[src^='" + fil + "']")) return;
    const s = document.createElement("script");
    s.src = fil + "?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
    document.body.appendChild(s);
  });
})();

// 🎲 Terninger på gulv og væg (alle kan slå) + 👢 :kick (js/terninger.js). Skal komme efter staff-møblerne.
(function () {
  if (document.querySelector("script[src^='js/terninger.js']")) return;
  function hent() {
    if (typeof STAFF_TYPER === "undefined") { setTimeout(hent, 200); return; }
    const s = document.createElement("script");
    s.src = "js/terninger.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
    document.body.appendChild(s);
  }
  hent();
})();

// 📅 Vagtskema for de ansatte (js/vagtskema.js): fanen i panelet + knappen ude i hotellet.
(function () {
  if (document.querySelector("script[src^='js/vagtskema.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vagtskema.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🧺 Loppemarkedet hver søndag (js/loppemarked.js)
(function () {
  if (document.querySelector("script[src^='js/loppemarked.js']")) return;
  const s = document.createElement("script");
  s.src = "js/loppemarked.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// ⏱ Fartmåler (js/fart-maaler.js): skriv :fart i chatten for at se, hvad der får hotellet til at lagge.
(function () {
  if (document.querySelector("script[src^='js/fart-maaler.js']")) return;
  const s = document.createElement("script");
  s.src = "js/fart-maaler.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🏛 Hotellets Museum (js/museum.js): stort rum med fire afdelinger, museumsmøbler og skilte.
(function () {
  if (document.querySelector("script[src^='js/museum.js']")) return;
  const s = document.createElement("script");
  s.src = "js/museum.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎪 Event-reklame med Følg-knap (js/event-reklame.js): stort skilt midt på skærmen + vinderne i Events og nyheder.
(function () {
  if (document.querySelector("script[src^='js/event-reklame.js']")) return;
  const s = document.createElement("script");
  s.src = "js/event-reklame.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🔨 Byggetilstand (js/byggetilstand.js): byg i rummet med værktøjer øverst og møbelpanel forneden.
(function () {
  if (document.querySelector("script[src^='js/byggetilstand.js']")) return;
  const s = document.createElement("script");
  s.src = "js/byggetilstand.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// ✨ Det enkle Ejerpanel (js/ejer-enkel.js): grupper i siden, hurtigmenu, favoritter, søgefelt og 🎨 farvevalg.
(function () {
  if (document.querySelector("script[src^='js/ejer-enkel.js']")) return;
  const s = document.createElement("script");
  s.src = "js/ejer-enkel.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎨 Hotellets farve (js/hotel-farve.js): knappen "🎨 Farve" øverst, hver spiller vælger selv farven.
(function () {
  if (document.querySelector("script[src^='js/hotel-farve.js']")) return;
  const s = document.createElement("script");
  s.src = "js/hotel-farve.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 👗 Den nye garderobe (js/garderobe-ny.js): faner, tøj-gitter, farvepalet, gemte udseender og 🎨 farve på vinduet.
(function () {
  if (document.querySelector("script[src^='js/garderobe-ny.js']")) return;
  const s = document.createElement("script");
  s.src = "js/garderobe-ny.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 📱 Telefonen (js/telefon.js): venne-knappen i chatbaren åbner en mobiltelefon med apps, farver og baggrunde.
(function () {
  if (document.querySelector("script[src^='js/telefon.js']")) return;
  const s = document.createElement("script");
  s.src = "js/telefon.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 💱 Vekselbørsen (js/vekselboers.js): veksl Glimt og Stella (4 = 1) + Ejerpanel → 📈 Hotellets økonomi.
(function () {
  if (document.querySelector("script[src^='js/vekselboers.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vekselboers.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 💼 Løn til de ansatte hver mandag (js/ansat-loen.js) + Ejerpanel → Personale → 💼 Løn.
(function () {
  if (document.querySelector("script[src^='js/ansat-loen.js']")) return;
  const s = document.createElement("script");
  s.src = "js/ansat-loen.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// ⏰ Loppemarkedets åbningstider + banner "Loppemarkedet har åbent nu" (js/loppe-tider.js).
(function () {
  if (document.querySelector("script[src^='js/loppe-tider.js']")) return;
  const s = document.createElement("script");
  s.src = "js/loppe-tider.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🔒 Private beskeder kun for ejeren (js/beskeder-adgang.js): ansatte beder om adgang i Staff chat,
// ejeren får en notifikation og kan godkende, afvise og fjerne adgangen igen.
(function () {
  if (document.querySelector("script[src^='js/beskeder-adgang.js']")) return;
  const s = document.createElement("script");
  s.src = "js/beskeder-adgang.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 📻 Vera-radio (js/vera-radio.js): Radiovært-job, radiostudie, Radio-fane i ejerpanelet,
// lytte-knap i hotellet og appen Vera-radio på telefonen. Kræver database-45-radio.sql.
(function () {
  if (document.querySelector("script[src^='js/vera-radio.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vera-radio.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎬 Vera-cinema (js/vera-cinema.js): appen Vera-cinema på telefonen (program, arrangementer, billetter),
// Ejerpanel → 🎟 Vera-cinema og numre på sæderne i biografen. Kræver database-46-cinema.sql.
(function () {
  if (document.querySelector("script[src^='js/vera-cinema.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vera-cinema.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🗺 Vera-maps (js/vera-maps.js): hotellets eget kort, som man henter i App Butik på telefonen.
// Etager, værelser, lejligheder, butikker, offentlige rum, medarbejdere, søg og rute.
(function () {
  if (document.querySelector("script[src^='js/vera-maps.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vera-maps.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🌐 Vera-translate (js/vera-translate.js): oversætter-app, som man henter i App Butik på telefonen.
// Oversæt mellem 13 sprog, oversæt chatten, svar på andres sprog og brug parløren.
(function () {
  if (document.querySelector("script[src^='js/vera-translate.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vera-translate.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 👕 Tøjlag (js/toej-lag.js): rigtigt tøj oven på figuren (først den røde T-shirt), som alle spillere kan se.
// Vælges i garderoben under Overdele og gemmes på profilen. Kræver database-47-toej.sql.
(function () {
  if (document.querySelector("script[src^='js/toej-lag.js']")) return;
  const s = document.createElement("script");
  s.src = "js/toej-lag.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎬 Biografens forhal (js/biograf-forhal.js): kiosk med popcorn, sodavand og slik, billetpult
// og dørene ind til salen, som først åbner, når billetten er scannet. Kræver database-48-biograf-forhal.sql.
(function () {
  if (document.querySelector("script[src^='js/biograf-forhal.js']")) return;
  const s = document.createElement("script");
  s.src = "js/biograf-forhal.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🧍‍♀️ Vera, den nye 3D-figur (js/avatar-vera.js): vælges under "Krop" i garderoben,
// med 3 frisurer under "Hår" (knold, langt løst hår, hestehale). Billeder i billeder/figurer/vera/.
(function () {
  if (document.querySelector("script[src^='js/avatar-vera.js']")) return;
  const s = document.createElement("script");
  s.src = "js/avatar-vera.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 👑 VIP-medlemskab (js/vip.js): bliv VIP for 1000 Glimt (for evigt), 👑-knap ved pengene,
// flot VIP-navn, velkomstgave, ugens gave hver mandag, VIP-kommandoer (:hjerter …) og Ejerpanel → 👑 VIP.
// Kræver database-52-vip.sql.
(function () {
  if (document.querySelector("script[src^='js/vip.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vip.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 👑🪪 VIP-spillerkort (js/vip-kort.js): VIP kan designe sit eget spillerkort (baggrund, mønster, rammer,
// skrift, titel, ekstra bokse, klistermærker og effekter) i VIP-vinduet → 🪪 Mit kort. Kræver database-53-vip-kort.sql.
(function () {
  if (document.querySelector("script[src^='js/vip-kort.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vip-kort.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 👥 Ansatte i rummet (js/ansatte-i-rummet.js): i Ejerpanelets venstre side kan ansatte og ejeren se,
// hvilke andre ansatte der er i samme rum (🟢 navn, skilt · rum). Klik → Staff chat. Ingen ny SQL.
(function () {
  if (document.querySelector("script[src^='js/ansatte-i-rummet.js']")) return;
  const s = document.createElement("script");
  s.src = "js/ansatte-i-rummet.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎪 Event-app (js/event-app.js): telefon-app for Eventfolk, Eventværter og ejeren. Kommer selv på telefonen,
// når man bliver ansat, og forsvinder igen. Faner: Events, Lege, Vindere og Team (med chat). Sætter også
// skiltet Eventfolk tilbage i Ansættelse. Kræver database-55-event-app.sql.
(function () {
  if (document.querySelector("script[src^='js/event-app.js']")) return;
  const s = document.createElement("script");
  s.src = "js/event-app.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// ❓ Hotel-quiz (js/hotel-quiz.js): hver 10. minut kommer et spørgsmål op på hele hotellet. Man svarer med
// :S og svaret i chatten, og den første med det rigtige svar vinder 2 Glimt. Ejerpanel → 🎉 Events → ❓ Hotel-quiz.
// Spørgsmålene står i js/hotel-quiz-spoergsmaal.js. Kræver database-56-hotel-quiz.sql.
(function () {
  if (document.querySelector("script[src^='js/hotel-quiz.js']")) return;
  const s = document.createElement("script");
  s.src = "js/hotel-quiz.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 💡 Lysreaktion (js/lysreaktion.js): event-rum på 1. sal med et lysende dansegulv, lyspaneler og lyssøjler.
// Lyset styres fra Event-appen (🎲 Lege → 💡 Lysreaktion): sluk, ét felt ad gangen, disko, bølge og spillet
// Lysreaktion (den første på det lysende felt får et point). Kræver database-57-lysreaktion.sql.
(function () {
  if (document.querySelector("script[src^='js/lysreaktion.js']")) return;
  const s = document.createElement("script");
  s.src = "js/lysreaktion.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🏟 Vera arena (js/vera-arena.js): stort gameshow-rum på 1. sal med hovedscene, udfordringsbane og tribuner.
// Tre store skærme (YouTube eller tekst), scene-lys, skilt og nedtælling styres fra Event-appen (fanen 🏟 Arena).
// Banen skifter spil med :skift i chatten (kun Eventfolk, Eventværter og ejeren). Kræver database-58-vera-arena.sql.
(function () {
  if (document.querySelector("script[src^='js/vera-arena.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vera-arena.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🤖 Test-botter (js/test-botter.js): KUN for ejeren. Ejerpanel → ⚙️ System → 🤖 Test-botter. Lav så mange botter,
// du vil, til at teste spil (de kan stå, gå rundt og jage lyset i Lysreaktion), og slet dem igen (én ad gangen eller alle).
// Botter tæller ikke som spillere og kan aldrig få Glimt, VIP eller gevinster. Kræver database-59-test-botter.sql.
(function () {
  if (document.querySelector("script[src^='js/test-botter.js']")) return;
  const s = document.createElement("script");
  s.src = "js/test-botter.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎡 Vera Festival (js/vera-festival.js): det store udendørs festivalområde med Hovedscene, Spil-strøget, Festival-gaden
// og Oplevelsesområdet. Ejeren, Eventværter og Eventfolk styrer alt fra appen "Festival" (lys på hver bod, scene,
// lyskæder, skærme, effekter, program). Gæster får appen "Vera Festival" med programmet. Kræver database-61-vera-festival.sql.
(function () {
  if (document.querySelector("script[src^='js/vera-festival.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vera-festival.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🏨 Indretning (js/indretning-moebler.js): mange møbler i vinrød, guld og creme til at indrette alle rum
// (sofaer, borde, senge, lamper, planter, tæpper, gulvfliser, billeder, reception, scene, køkken/bad, vægge).
// Kan købes i Shoppen og stilles med 🔨 Byggetilstand. Billederne hentes først, når et møbel skal vises.
(function () {
  if (document.querySelector("script[src^='js/indretning-moebler.js']")) return;
  const s = document.createElement("script");
  s.src = "js/indretning-moebler.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎄 Juletema (js/jul-lobby.js): 24 julemøbler (juletræer, gaver, kranse, nisser, rensdyr, kane, snemand, julepejs ...)
// i Shoppen under 🎄 Jul, og en fyldig juleindretning af velkomsthallen. Ejeren tænder og slukker juletemaet i
// Ejerpanel → ⚙️ System → 🎄 Juletema (den gamle lobby gemmes og kommer tilbage, når man slukker).
(function () {
  if (document.querySelector("script[src^='js/jul-lobby.js']")) return;
  const s = document.createElement("script");
  s.src = "js/jul-lobby.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 💜 Vera-Messenger (js/vera-messenger.js): app i App Butik på telefonen for 5 Glimt (ejeren gratis).
// Alle gæster og ansatte kan skrive sammen uden at være venner + fælles chat for hele hotellet.
// Mute/frys/ban og chatfilter gælder også her. Ejeren kan læse alle samtaler. Kræver database-64-vera-messenger.sql.
(function () {
  if (document.querySelector("script[src^='js/vera-messenger.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vera-messenger.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🎨 Telefon-temaer (js/telefon-temaer.js): 6 temaer til Vera-telefonen (Grand Hotel, Enchanted, Y2K, Neon Night,
// Vintage, Ice Crystal) til 10 Stella stykket. Købes i App Butik → 🎨 Temaer og skiftes i Indstillinger → Tema.
// Hele telefonen skifter: baggrund, ikoner, farver, knapper og skrift. Ejeren har alle gratis.
// Kræver database-65-telefon-temaer.sql.
(function () {
  if (document.querySelector("script[src^='js/telefon-temaer.js']")) return;
  const s = document.createElement("script");
  s.src = "js/telefon-temaer.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🔄 Møbelbytte (js/moebelbytte.js): klik på en anden spiller i samme rum → 🔄 Byt møbler. Begge lægger møbler fra
// Mine ting i byttevinduet og trykker ✔ Godkend. Serveren passer på møblerne og bytter dem på én gang, så ingen kan snyde.
// Ejeren og MOD ser bytte-loggen i Ejerpanel → 🪙 Penge → 🔄 Møbelbytte. Kræver database-66-moebelbytte.sql.
(function () {
  if (document.querySelector("script[src^='js/moebelbytte.js']")) return;
  const s = document.createElement("script");
  s.src = "js/moebelbytte.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 🚂 Vera Express (js/vera-express.js): hotellets tog. Vera Station (perron med billetautomater, afgangstavler og ur)
// og et tog med lokomotiv + 5 vogne (passager, restaurant, lounge, panorama), der kører til Vinterby, Vera Island,
// Mystik By og Vera By. Billetter købes i appen Vera-tog (App Butik) eller i billetautomaten og scannes automatisk
// i togets dør. Inde i toget suser landskabet forbi, og skærmene viser næste station, klokken og om WC er optaget.
// Ejeren styrer køreplanen i Ejerpanel → 🚂 Vera Express. Kræver database-67-vera-express.sql.
(function () {
  if (document.querySelector("script[src^='js/vera-express.js']")) return;
  const s = document.createElement("script");
  s.src = "js/vera-express.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();

// 📰 Hello Vera Hotelavis (js/hotelavis.js): ejeren laver avisen i Ejerpanel → 🎉 Events → 📰 Hotelavis med en stor
// avis-editor (frit design, tekster, billeder, figurer, emojier, skrifttyper, farver, spalter, op til 40 sider).
// 🚀 Udgiv → alle spillere kan læse den i appen 📰 Hotelavis på telefonen. Kræver database-69-hotelavis.sql.
(function () {
  if (document.querySelector("script[src^='js/hotelavis.js']")) return;
  const s = document.createElement("script");
  s.src = "js/hotelavis.js?t=" + Math.floor(Date.now() / 600000);   // hentes altid frisk
  document.body.appendChild(s);
})();
