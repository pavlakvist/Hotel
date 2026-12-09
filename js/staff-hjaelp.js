// =============================================================
//  ❓ Hjælp + 📕 Sanktionsguide i Ejerpanelet (9/12-2026)
//  Ny gruppe "❓ Hjælp" i panelets venstre side med to faner:
//   • ❓ Hjælp: sådan håndterer du en sag (6 trin), straf-trappen,
//     "tag det seriøst", "giv ejeren besked ved" og dine værktøjer.
//   • 📕 Sanktionsguide: hvilken overtrædelse giver hvilken straf
//     (1. gang, 2. gang, 3. gang+), med søgefelt.
//  Alle med et panel (ejer, MOD, eventvært og andre ansatte) kan se begge
//  faner. Ejeren ser altid alt.
//  Hentes fra toppen af js/ejer-enkel.js (?t=), så hotel.html ikke skal ændres.
//  Gruppen "hjaelp" står i GRUPPER i js/ejer-enkel.js.
//  Ingen SQL.
// =============================================================
(function () {
  if (window.__staffHjaelp) return;
  window.__staffHjaelp = true;
  if (typeof visFane !== "function" || typeof ROLLE_FANER === "undefined") return;
  const faner = document.getElementById("ejer-faner");
  if (!faner) return;

  const MINE = ["hjaelp", "sanktioner"];

  function rensH(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; });
  }
  function harPanel() { return typeof minRolle === "function" && !!minRolle(); }

  // Alle roller med et panel må se Hjælp og Sanktionsguide
  function giv() {
    Object.keys(ROLLE_FANER).forEach(function (r) {
      MINE.forEach(function (f) { if (ROLLE_FANER[r].indexOf(f) < 0) ROLLE_FANER[r].push(f); });
    });
  }
  giv();

  // -----------------------------------------------------------
  //  Fane-knapperne
  // -----------------------------------------------------------
  function lavKnap(id, tekst) {
    const k = document.createElement("button");
    k.dataset.fane = id;
    k.textContent = tekst;
    k.addEventListener("click", function () { ejerFane = id; visFane(); });
    faner.appendChild(k);
    return k;
  }
  const knapHjaelp = lavKnap("hjaelp", "❓ Hjælp");
  const knapSank = lavKnap("sanktioner", "📕 Sanktionsguide");
  function opdaterKnapper() {
    giv();
    const vis = harPanel();
    knapHjaelp.hidden = !vis;
    knapSank.hidden = !vis;
  }
  opdaterKnapper();
  setInterval(opdaterKnapper, 1500);

  if (typeof PANEL_HJAELP !== "undefined") {
    PANEL_HJAELP.hjaelp = { titel: "❓ Hjælp", tekst: "Sådan håndterer du en sag, straf-trappen, og hvornår du skal give ejeren besked.", punkter: [] };
    PANEL_HJAELP.sanktioner = { titel: "📕 Sanktionsguide", tekst: "Hvilken overtrædelse giver hvilken straf: 1. gang, 2. gang og 3. gang.", punkter: [] };
  }

  // -----------------------------------------------------------
  //  Indholdet
  // -----------------------------------------------------------
  const TRIN = [
    ["👀", "Se det tidligt", "Hold øje med chatten og 🚩 Rapporter. Grib ind, før det bliver værre."],
    ["🧊", "Stop situationen", "Er det groft, så giv 🧊 Frys eller 🔇 Mute i 5-10 min, mens du finder ud af, hvad der skete."],
    ["💬", "Snak med spilleren", "Vær rolig og venlig. Lyt, og forklar hvilken regel der blev brudt."],
    ["⚠️", "Giv en advarsel", "Tryk ⚠️ Advar under 👥 Spillere. Skriv altid en grund. Spilleren får en advarsel på skærmen og ⚠️ over hovedet."],
    ["⚖️", "Straf efter trappen", "Gør det igen? Se spillerens historik og giv næste trin på straf-trappen. Skriv § fra sanktionsguiden i grunden, fx \"§3 Mobning\"."],
    ["📝", "Gem beviser", "Sæt flueben ved beskederne i 💬 Chatlogs. Så bliver det en ⚖️ Straf-rapport, som de andre ansatte kan se. Alt står også i 📜 Administratorlog."]
  ];
  const TRAPPE = [
    ["⚠️", "Advarsel", "snak + advarsel"],
    ["🔇", "Mute", "10 min"],
    ["🔇", "Mute", "30 min"],
    ["🧊", "Frys", "1 time"],
    ["⛔", "Ban", "24 timer"],
    ["⛔", "Ban", "48 timer"],
    ["⛔", "Ban", "for altid", "kun ejeren"]
  ];
  const SERIOEST = ["Racisme, homofobi og had", "Seksuelle eller ulækre ting", "Trusler", "At dele andres private oplysninger"];
  const BESKED_VED = [
    "Trusler, eller hvis en spiller virker utryg eller i fare",
    "Nogen deler adresse, telefon, skole eller billeder af andre",
    "Handel med rigtige penge eller salg af konti",
    "Snyd med Glimt/Stella eller fejl i spillet, der bliver udnyttet",
    "En ansat, der misbruger sine knapper",
    "Når nogen skal bannes for altid",
    "Når du er i tvivl"
  ];
  const VAERKTOEJ = [
    ["spillere", "👥 Spillere", "Find spilleren, se historik, giv ⚠️ Advar / 🔇 Mute / 🧊 Frys / ⛔ Ban."],
    ["rapporter", "🚩 Rapporter", "Vurdér rapporter: ✅ Løst eller 🚫 Misbrug af rapport-knap."],
    ["chat", "💬 Chatlogs", "Søg i al chat og sæt flueben ved beviser."],
    ["strafrapporter", "⚖️ Straf-rapporter", "Se alle straffe med beviser."],
    ["staffchat", "💬 Staff chat", "Spørg de andre ansatte eller ejeren."],
    ["adminlog", "📜 Administratorlog", "Alt, hvad de ansatte har gjort."]
  ];

  // overtrædelse → straf. [§, ikon, navn, eksempler, 1. gang, 2. gang, 3. gang+, giv ejeren besked]
  const SANKTIONER = [
    [1, "🤬", "Grimme ord", "Bandeord og grimme ord i chatten", "⚠️ Advarsel", "🔇 Mute 10 min", "🔇 Mute 30 min → videre ad trappen", false],
    [2, "📢", "Spam", "Samme besked mange gange, STORE BOGSTAVER, flood", "🔇 Mute 5 min", "🔇 Mute 30 min", "🧊 Frys 1 time", false],
    [3, "😠", "Mobning", "At være grim, udelukke eller gøre grin med andre", "⚠️ Advarsel", "🔇 Mute 30 min", "⛔ Ban 24 timer", false],
    [4, "🙏", "Tigger", "Tigger om Glimt, Stella eller møbler", "⚠️ Advarsel", "🔇 Mute 10 min", "🔇 Mute 1 time", false],
    [5, "🏷️", "Upassende navn eller motto", "Grimt eller ulækkert navn/motto", "⚠️ Advarsel + bed dem rette det", "🧊 Frys 1 time", "⛔ Ban 24 timer", false],
    [6, "🚪", "Upassende rum", "Rum med grimt navn eller grim indretning", "⚠️ Advarsel + bed dem rette det", "🧊 Frys 1 time", "⛔ Ban 24 timer", false],
    [7, "🪪", "Lader som om de er ansat", "Siger de er MOD/ejer, eller bruger falske skilte", "⚠️ Advarsel", "🔇 Mute 30 min", "⛔ Ban 24 timer", false],
    [8, "📣", "Reklame", "Links og reklame for andre hoteller, spil eller sider", "🔇 Mute 30 min", "⛔ Ban 24 timer", "⛔ Ban 48 timer", false],
    [9, "🕵️", "Spørger om private ting", "Adresse, telefon, skole, alder, billeder", "🔇 Mute 30 min + advarsel", "⛔ Ban 24 timer", "⛔ Ban 48 timer", true],
    [10, "🔓", "Deler andres private ting", "Lægger andres adresse, navn, billeder eller kode ud", "⛔ Ban 48 timer", "⛔ Ban for altid (ejeren)", "", true],
    [11, "🚫", "Racisme, homofobi og had", "Hader nogen for hudfarve, tro, hvem de er eller hvem de elsker", "🔇 Mute 30 min", "⛔ Ban 24 timer", "⛔ Ban 48 timer", false],
    [12, "🔞", "Seksuelle eller ulækre ting", "Seksuel snak, ulækre billeder, møbler eller rum", "🧊 Frys 1 time", "⛔ Ban 48 timer", "⛔ Ban for altid (ejeren)", true],
    [13, "⚡", "Trusler", "Truer med at gøre nogen ondt, også \"for sjov\"", "🧊 Frys straks", "⛔ Ban 48 timer", "⛔ Ban for altid (ejeren)", true],
    [14, "🔄", "Snyd ved bytte", "Snyder i møbelbytte eller lover noget de ikke giver", "🧊 Frys 1 time", "⛔ Ban 48 timer", "⛔ Ban for altid (ejeren)", true],
    [15, "💸", "Rigtige penge og konti", "Sælger/køber Glimt, Stella, møbler eller konti for rigtige penge", "⛔ Ban 24 timer", "⛔ Ban for altid (ejeren)", "", true],
    [16, "🐞", "Udnytter fejl i spillet", "Bruger en fejl til at få Glimt, Stella eller møbler", "🧊 Frys + ejeren retter det", "⛔ Ban 48 timer", "⛔ Ban for altid (ejeren)", true],
    [17, "🚩", "Misbrug af rapport-knap", "Rapporterer for sjov eller for at drille", "Sker af sig selv: 3. gang advarsel", "4. gang og mere: 🔇 Mute 60 min af sig selv", "", false],
    [18, "🛡️", "Ansat misbruger sin magt", "Straffer venner, straffer for sjov, deler private beskeder", "Ejeren bestemmer", "", "", true]
  ];

  function hjaelpHtml() {
    let h = "<div class='sh-side'>";
    h += "<section class='sh-kort'><h3>Sådan håndterer du en sag</h3><div class='sh-trin'>" + TRIN.map(function (t, i) {
      return "<div><h4><span class='sh-nr'>" + (i + 1) + "</span>" + t[0] + " " + t[1] + "</h4><p>" + t[2] + "</p></div>";
    }).join("") + "</div></section>";

    h += "<section class='sh-kort'><h3>Straf-trappen</h3><div class='sh-trappe'>" + TRAPPE.map(function (t, i) {
      return "<div" + (t[3] ? " class='sh-ejer'" : "") + "><b>" + (i + 1) + "</b><span>" + t[0] + " " + t[1] + "</span><small>" + t[2] + "</small>" +
        (t[3] ? "<em>" + t[3] + "</em>" : "") + "</div>";
    }).join("") + "</div>" +
      "<p class='sh-note'>Normalt giver du spillerens <b>næste trin</b>. Se, hvad de har fået før, under 👥 Spillere → historik. " +
      "Straffe, der er ældre end 30 dage, tæller ikke med. Ved grove ting (se sanktionsguiden) må du springe trin over.</p></section>";

    h += "<div class='sh-to'><section class='sh-kort'><h3>Tag det seriøst</h3><p>Ved disse ting skal du være hurtig og tydelig. " +
      "Snak er ikke nok: giv straf med det samme, og spring trin over, hvis det fortsætter.</p><ul>" +
      SERIOEST.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></section>";
    h += "<section class='sh-kort'><h3>Giv ejeren besked i Staff chat ved</h3><ul>" +
      BESKED_VED.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></section></div>";

    const synlige = VAERKTOEJ.filter(function (v) {
      const k = faner.querySelector("button[data-fane='" + v[0] + "']");
      return k && !k.hidden;
    });
    if (synlige.length) {
      h += "<section class='sh-kort'><h3>Dine værktøjer</h3><div class='sh-vaerk'>" + synlige.map(function (v) {
        return "<button type='button' data-sh-gaa='" + v[0] + "'><b>" + v[1] + "</b><small>" + v[2] + "</small></button>";
      }).join("") + "</div></section>";
    }
    if (typeof minRolle === "function" && minRolle() !== "ejer" && minRolle() !== "mod") {
      h += "<p class='sh-note'>💡 Kun MOD og ejeren kan give straffe. Ser du noget, så skriv det i 💬 Staff chat, eller tryk 🚨 Tilkald hjælp.</p>";
    }
    h += "<p class='sh-note'>📕 Se hvilken straf der passer til hvad i <a href='#' data-sh-gaa='sanktioner'>Sanktionsguiden</a>.</p>";
    return h + "</div>";
  }

  let soeg = "";
  function sanktionHtml() {
    const q = soeg.trim().toLowerCase();
    const rækker = SANKTIONER.filter(function (s) {
      return !q || ("§" + s[0] + " " + s[2] + " " + s[3]).toLowerCase().indexOf(q) >= 0;
    });
    let h = "<div class='sh-side'><section class='sh-kort'><h3>📕 Sanktionsguide</h3>" +
      "<p class='sh-note'>Find overtrædelsen, og giv straffen for den gang, det er. Skriv § og navnet i grunden, fx <b>§3 Mobning</b>, " +
      "så alle ansatte kan se, hvorfor straffen blev givet. 🔔 = giv også ejeren besked i Staff chat.</p>" +
      "<div class='sh-soeg'><input type='text' id='sh-soeg' placeholder='🔍 Søg, fx spam, trusler eller §9 …' value='" + rensH(soeg) + "' autocomplete='off'></div>" +
      "<div class='sh-tabel-wrap'><table class='sh-tabel'><thead><tr><th>§</th><th>Overtrædelse</th><th>1. gang</th><th>2. gang</th><th>3. gang og mere</th></tr></thead><tbody>" +
      (rækker.length ? rækker.map(function (s) {
        return "<tr><td class='sh-par'>§" + s[0] + "</td><td><b>" + s[1] + " " + s[2] + (s[7] ? " <span title='Giv ejeren besked'>🔔</span>" : "") + "</b><small>" + s[3] + "</small></td>" +
          "<td>" + (s[4] || "–") + "</td><td>" + (s[5] || "–") + "</td><td>" + (s[6] || "–") + "</td></tr>";
      }).join("") : "<tr><td colspan='5'>Ingen regel passer til \"" + rensH(soeg) + "\". Spørg i Staff chat.</td></tr>") +
      "</tbody></table></div>" +
      "<p class='sh-note'>Guiden er en hjælp, ikke en lov. Er noget meget groft, må du gå højere op. Er det et lille uheld, er en snak nok. " +
      "⛔ Ban for altid giver kun ejeren.</p></section></div>";
    return h;
  }

  function gaaTil(fane) {
    const k = faner.querySelector("button[data-fane='" + fane + "']");
    if (k && !k.hidden) k.click();
  }

  // -----------------------------------------------------------
  //  Vis fanerne
  // -----------------------------------------------------------
  const visFaneFoerHjaelp = visFane;
  visFane = function () {
    const min = typeof ejerFane !== "undefined" && MINE.indexOf(ejerFane) >= 0;
    if (min) ejerIndhold.innerHTML = "";
    visFaneFoerHjaelp();
    if (ejerVindue.hidden || !min || !harPanel()) return;
    ejerIndhold.innerHTML = ejerFane === "hjaelp" ? hjaelpHtml() : sanktionHtml();
    ejerIndhold.querySelectorAll("[data-sh-gaa]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.preventDefault(); gaaTil(b.dataset.shGaa); });
    });
    const felt = ejerIndhold.querySelector("#sh-soeg");
    if (felt) {
      felt.addEventListener("input", function () {
        soeg = felt.value;
        const pos = felt.selectionStart;
        visFane();
        const ny = ejerIndhold.querySelector("#sh-soeg");
        if (ny) { ny.focus(); try { ny.setSelectionRange(pos, pos); } catch (e) {} }
      });
    }
  };

  // -----------------------------------------------------------
  //  Udseende: vinrød, guld og creme (følger panelets farvevalg)
  // -----------------------------------------------------------
  const V = "#ejer-vindue #ejer-indhold";
  const css = [
    V + " .sh-side { display: flex; flex-direction: column; gap: 12px; }",
    V + " .sh-kort { background: #fbf4e6; border: 1.5px solid var(--ee-guld, #d9a441); border-radius: 12px; padding: 12px 14px; color: #3a2228; }",
    V + " .sh-kort h3 { margin: 0 0 10px; color: var(--ee-moerk, #7a1f2e); font-size: 16px; }",
    V + " .sh-kort ul { margin: 0; padding-left: 20px; } " + V + " .sh-kort li { margin: 3px 0; }",
    V + " .sh-kort p { margin: 0 0 6px; }",
    V + " .sh-trin { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px 16px; }",
    V + " .sh-trin h4 { margin: 0 0 3px; font-size: 14px; text-transform: none !important; letter-spacing: normal !important; display: flex; align-items: center; gap: 6px; color: #3a2228; }",
    V + " .sh-trin p { margin: 0; font-size: 13px; opacity: .85; }",
    V + " .sh-nr { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 6px;" +
      " background: var(--ee-guld, #d9a441); color: #3a2228; font-weight: bold; font-size: 13px; flex: none; }",
    V + " .sh-trappe { display: grid; grid-template-columns: repeat(auto-fit, minmax(76px, 1fr)); gap: 6px; margin-bottom: 8px; }",
    V + " .sh-trappe div { background: var(--ee-moerk, #7a1f2e); color: #fff3dc; border-radius: 10px; padding: 8px 4px; text-align: center; border: 1px solid var(--ee-guld, #d9a441); }",
    V + " .sh-trappe b { display: block; font-size: 20px; color: var(--ee-guld, #d9a441); }",
    V + " .sh-trappe span { display: block; font-size: 13px; font-weight: bold; } " + V + " .sh-trappe small { display: block; font-size: 12px; opacity: .85; }",
    V + " .sh-trappe em { display: block; font-size: 10px; font-style: normal; margin-top: 2px; color: var(--ee-guld, #d9a441); }",
    V + " .sh-trappe .sh-ejer { background: #3a2228; }",
    V + " .sh-note { font-size: 13px; opacity: .85; } " + V + " .sh-note a { color: var(--ee-moerk, #7a1f2e); font-weight: bold; }",
    V + " .sh-to { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }",
    V + " .sh-vaerk { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 8px; }",
    V + " .sh-vaerk button { text-align: left; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--ee-guld, #d9a441); background: #fff; color: #3a2228; cursor: pointer; }",
    V + " .sh-vaerk button:hover { background: #f6e6c4; } " + V + " .sh-vaerk b { display: block; font-size: 13px; } " + V + " .sh-vaerk small { font-size: 12px; opacity: .8; }",
    V + " .sh-soeg input { width: 100%; box-sizing: border-box; padding: 7px 10px; border-radius: 8px; border: 1px solid var(--ee-guld, #d9a441); margin: 4px 0 10px; }",
    V + " .sh-tabel-wrap { overflow-x: auto; }",
    V + " .sh-tabel { width: 100%; border-collapse: collapse; font-size: 13px; }",
    V + " .sh-tabel th { background: var(--ee-moerk, #7a1f2e) !important; color: #fff3dc !important; text-align: left; padding: 6px 8px; }",
    V + " .sh-tabel td { padding: 6px 8px; border-bottom: 1px solid rgba(217,164,65,.5); vertical-align: top; }",
    V + " .sh-tabel tr:nth-child(even) td { background: rgba(217,164,65,.1); }",
    V + " .sh-tabel td small { display: block; opacity: .7; font-size: 12px; }",
    V + " .sh-par { font-weight: bold; color: var(--ee-moerk, #7a1f2e); white-space: nowrap; }",
    // mørkt tema (🌙)
    "#ejer-vindue.moerkt #ejer-indhold .sh-kort { background: #2a1c20; color: #f3e6cf; }",
    "#ejer-vindue.moerkt #ejer-indhold .sh-kort h3, #ejer-vindue.moerkt #ejer-indhold .sh-par, #ejer-vindue.moerkt #ejer-indhold .sh-note a { color: var(--ee-guld, #d9a441); }",
    "#ejer-vindue.moerkt #ejer-indhold .sh-trin h4 { color: #f3e6cf; }",
    "#ejer-vindue.moerkt #ejer-indhold .sh-vaerk button { background: #3a272c; color: #f3e6cf; }",
    "#ejer-vindue.moerkt #ejer-indhold .sh-vaerk button:hover { background: #4a3036; }",
    "#ejer-vindue.moerkt #ejer-indhold .sh-soeg input { background: #3a272c; color: #f3e6cf; }",
    "@media (max-width: 700px) { " + V + " .sh-to { grid-template-columns: 1fr; } }"
  ].join("\n");
  const stil = document.createElement("style");
  stil.id = "staff-hjaelp-stil";
  stil.textContent = css;
  document.head.appendChild(stil);
})();
