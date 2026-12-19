/*
 * Judo-Trainingsplanung (übernommen aus der FA Judo-Plattform, Azatum/fa-judo-plattform).
 *
 * - Übungsvorrat: judo-uebungen.js (window.TPJUDO, erzeugt mit tools/judo_import.py).
 *   TPJUDO.lib() liefert die Übungen im Format der Übungsbibliothek (Kennung "j:<Schlüssel>");
 *   index.html hängt sie beim Aufbau der Bibliothek an. Darum wird diese Datei VOR dem
 *   Hauptskript geladen; die Oberfläche baut sie erst, wenn die Seite fertig ist.
 * - Trainingsplanung: Einheiten mit Datum, Gruppe, Dauer und Ziel, frei kombinierbaren
 *   Abschnitten (Aufwärmen, Fallschule, Technik Stand …) und Übungen mit Minuten,
 *   Vorlagen, „Wie letztes Mal“, Vorschlag aus einer Beschreibung (im Gerät, ohne KI),
 *   als Text teilen und mit dem Timer der App abspielen (window.TP.startPlan).
 * - Gespeichert unter localStorage "tp-judo" (damit in der Datensicherung enthalten).
 */
(function () {
  "use strict";
  var J = window.TPJUDO;
  if (!J) return;

  var CATM = {}, EXM = {};
  J.cats.forEach(function (c) { CATM[c.k] = c; });
  J.ex.forEach(function (e) { EXM["j:" + e.k] = e; });

  /* Bereiche der Plattform → Kategorien der Übungsbibliothek */
  var DOJO_CAT = { warm: "Aufwärmen", ukemi: "Fallschule", turnen: "Koordination", stand: "Judo", boden: "Judo", randori: "Judo", kata: "Judo",
    jj: "Ju-Jutsu", koord: "Koordination", schnell: "Koordination", kraft: "Kraft", ausd: "Cardio", beweg: "Mobilität", spiel: "Spiele",
    theo: "Theorie & Werte", cool: "Entspannung" };

  J.lib = function () {
    return J.ex.map(function (e) {
      var extra = [e.v ? "Variante: " + e.v : "", e.int ? "Intensität: " + e.int : "", e.soz ? "Sozialform: " + e.soz : ""].filter(Boolean).join(" · ");
      return { id: "j:" + e.k, n: e.n, cat: DOJO_CAT[e.c] || "Judo", mus: CATM[e.c].n + (e.kyu ? " · " + e.kyu : ""), eq: e.mat || "Matte",
        lvl: (e.a || []).join(", ") || "alle", mode: "time", s: 1, sec: e.m * 60, rest: 30, side: false, fig: null,
        c: e.d + (e.s && e.s.length ? " Ablauf: " + e.s.join("; ") + "." : ""), t: extra, fa: e.c };
    });
  };

  /* ---------- Daten ---------- */
  var LSK = "tp-judo", MAXU = 300, MAXT = 40;
  var STATUS = [["draft", "Entwurf"], ["ready", "Geplant"], ["done", "Durchgeführt"]];
  function str(v, n) { return String(v == null ? "" : v).slice(0, n); }
  function int(v, lo, hi, d) { v = parseInt(v, 10); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; }
  function cleanBlock(b) {
    if (!b || typeof b !== "object") return null;
    return { name: str(b.name || "Abschnitt", 40), c: /^#[0-9a-f]{6}$/i.test(b.c) ? b.c : "#607D8B",
      cats: (Array.isArray(b.cats) ? b.cats : []).filter(function (k) { return CATM[k]; }).slice(0, 6),
      items: (Array.isArray(b.items) ? b.items : []).filter(function (it) { return it && typeof it.x === "string"; }).slice(0, 30)
        .map(function (it) { return { x: str(it.x, 40), m: int(it.m, 1, 90, 5) }; }) };
  }
  function cleanUnit(u, tpl) {
    if (!u || typeof u !== "object") return null;
    var o = { id: str(u.id || ("u" + Date.now().toString(36)), 24), title: str(u.title, 60), grp: J.ages.indexOf(u.grp) >= 0 ? u.grp : "",
      dur: int(u.dur, 10, 240, 90), goal: str(u.goal, 120), blocks: (Array.isArray(u.blocks) ? u.blocks : []).slice(0, 20).map(cleanBlock).filter(Boolean) };
    if (!tpl) {
      o.date = /^\d{4}-\d{2}-\d{2}$/.test(u.date) ? u.date : today();
      o.status = STATUS.some(function (s) { return s[0] === u.status; }) ? u.status : "draft";
      o.note = str(u.note, 1000);
      if (u.blk) o.blk = str(u.blk, 24);
    }
    return o;
  }
  function cleanSec(s) {
    if (!s || !s.n) return null;
    return { n: str(s.n, 40), c: /^#[0-9a-f]{6}$/i.test(s.c) ? s.c : "#607D8B", cats: (Array.isArray(s.cats) ? s.cats : []).filter(function (k) { return CATM[k]; }) };
  }
  function load() {
    var d = null; try { d = JSON.parse(localStorage.getItem(LSK) || "null"); } catch (e) {}
    d = d && typeof d === "object" ? d : {};
    return { t: Number(d.t) || 0,
      units: (Array.isArray(d.units) ? d.units : []).map(function (u) { return cleanUnit(u); }).filter(Boolean).slice(-MAXU),
      tpl: (Array.isArray(d.tpl) ? d.tpl : []).map(function (u) { return cleanUnit(u, true); }).filter(Boolean).slice(0, MAXT),
      secs: (Array.isArray(d.secs) ? d.secs : []).map(cleanSec).filter(Boolean).slice(0, 30),
      blk: (Array.isArray(d.blk) ? d.blk : []).map(function (b) { return cleanBlk(b); }).filter(Boolean).slice(0, 60) };
  }
  var D = load(), saveT = null, savedAt = 0;
  function persist() {
    D.t = Date.now();
    try { localStorage.setItem(LSK, JSON.stringify(D)); savedAt = Date.now(); } catch (e) { savedAt = -1; }
    var s = document.getElementById("jp-saved"); if (s) s.textContent = savedAt > 0 ? "gespeichert ✓" : "Speicher voll!";
  }
  function dirty() { var s = document.getElementById("jp-saved"); if (s) s.textContent = "…"; clearTimeout(saveT); saveT = setTimeout(persist, 600); }
  function flush() { if (saveT) { clearTimeout(saveT); saveT = null; persist(); } }

  /* ---------- Helfer ---------- */
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  var WDS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"], MON = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
  function fmtD(s) { var p = s.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]); return WDS[d.getDay()] + ", " + d.getDate() + ". " + MON[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : ""); }
  var LIBC = null;
  function libMap() {
    if (!LIBC && window.TP && window.TP.library) { LIBC = {}; window.TP.library().forEach(function (x) { LIBC[x.id] = x; }); }
    return LIBC || {};
  }
  function favs() { try { return window.TP && window.TP.favs ? window.TP.favs() : []; } catch (e) { return []; } }
  function exOf(x) {
    var e = EXM[x]; if (e) return { n: e.n, cat: CATM[e.c].n, col: CATM[e.c].c, m: e.m, fa: e };
    var l = libMap()[x]; if (l) return { n: l.n, cat: l.cat, col: "#78909C", m: 5, fa: null };
    return { n: "(Übung nicht mehr vorhanden)", cat: "", col: "#9E9E9E", m: 5, fa: null };
  }
  function blockMin(b) { return b.items.reduce(function (s, it) { return s + it.m; }, 0); }
  function unitMin(u) { return u.blocks.reduce(function (s, b) { return s + blockMin(b); }, 0); }
  function unitEx(u) { return u.blocks.reduce(function (s, b) { return s + b.items.length; }, 0); }
  function allSecs() { return J.secs.concat(D.secs); }
  function findUnit(id) { return D.units.filter(function (u) { return u.id === id; })[0] || null; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function ageOfTitle(t) {
    var n = norm(t);
    if (/u50|ue50|senior/.test(n)) return "Ü50";
    var a = [["mini", "Minis"], ["kid", "Kids"], ["kinder", "Kids"], ["jugend", "Jugend"], ["erwachsen", "Erwachsene"]].filter(function (x) { return n.indexOf(x[0]) >= 0; })[0];
    return a ? a[1] : "";
  }
  function toast(msg) {
    var t = document.getElementById("jp-toast"); if (!t) return;
    t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 3500);
  }

  /* ---------- Vorschlag aus einer Beschreibung (aus plan.js der Plattform, im Gerät, ohne KI) ---------- */
  var ORDER = ["warm", "schnell", "ukemi", "turnen", "stand", "boden", "jj", "kata", "randori", "kraft", "ausd", "koord", "theo", "spiel", "cool"];
  var WORDS = [["bodenturn", "turnen"], ["turnen", "turnen"], ["turner", "turnen"], ["akrobat", "turnen"], ["schnell", "schnell"], ["reaktion", "schnell"], ["sprint", "schnell"],
    ["zirkel", "ausd"], ["tabata", "ausd"], ["intervall", "ausd"], ["aufwarm", "warm"], ["warmmach", "warm"], ["erwarm", "warm"], ["fallschul", "ukemi"], ["fallen", "ukemi"], ["fallubung", "ukemi"], ["ukemi", "ukemi"], ["rolle", "ukemi"], ["rollen", "ukemi"],
    ["wurf", "stand"], ["wurfe", "stand"], ["werfen", "stand"], ["=stand", "stand"], ["standtechnik", "stand"], ["nagewaza", "stand"], ["tachiwaza", "stand"],
    ["boden", "boden"], ["newaza", "boden"], ["haltegriff", "boden"], ["festhalte", "boden"], ["randori", "randori"], ["uchikomi", "randori"], ["nagekomi", "randori"], ["kampf", "randori"], ["kampfe", "randori"], ["kampfen", "randori"],
    ["wettkampf", "randori"], ["griffkampf", "randori"], ["kata", "kata"], ["selbstverteidigung", "jj"], ["jujutsu", "jj"], ["=sv", "jj"], ["koordination", "koord"], ["kraft", "kraft"], ["ausdauer", "ausd"], ["kondition", "ausd"],
    ["dehn", "beweg"], ["beweglich", "beweg"], ["stretch", "beweg"], ["spiel", "spiel"], ["spiele", "spiel"], ["theorie", "theo"], ["werte", "theo"], ["etikette", "theo"], ["japanisch", "theo"],
    ["abschluss", "cool"], ["ausklang", "cool"], ["cooldown", "cool"], ["entspann", "cool"]];
  var AGEW = [["mini", "Minis"], ["kid", "Kids"], ["kinder", "Kids"], ["jugend", "Jugend"], ["erwachsen", "Erwachsene"], ["u50", "Ü50"], ["senior", "Ü50"]];
  var BELTS = [["weissgelb", 8], ["gelborange", 6], ["orangegrun", 4], ["gelb", 7], ["orange", 5], ["grun", 3], ["blau", 2], ["braun", 1]];
  var NUMW = { zwanzig: 20, dreissig: 30, vierzig: 40, funfundvierzig: 45, funfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90, hundert: 100, hundertzwanzig: 120 };
  function norm(s) { return String(s || "").toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss").replace(/[^a-z0-9.,]+/g, " ").trim(); }
  function compact(s) { return norm(s).replace(/[^a-z0-9]/g, ""); }
  function techKeys(e) {
    var base = e.n.split(/ – | \(| \+ /)[0].trim();
    if (!(base.indexOf("-") >= 0 || base.indexOf(" ") < 0)) return null;
    var full = compact(base); if (full.length < 6) return null;
    var sfx = compact(base.split("-").slice(-2).join(""));
    return { full: full, sfx: sfx.length >= 6 && sfx !== full ? sfx : null };
  }
  function vParse(text) {
    var n = norm(text), words = n.split(/[ .,]+/).filter(Boolean), c = compact(text), m,
      r = { age: null, min: null, kyu: null, cats: [], no: [], tech: [], warmSpiel: false };
    if ((m = n.match(/(\d+)\s*(min|minute)/))) r.min = +m[1];
    else if ((m = n.match(/([a-z]+)\s*minute/)) && NUMW[m[1]]) r.min = NUMW[m[1]];
    else if ((m = n.match(/(\d+(?:[.,]5)?)\s*(std|stunde)/))) r.min = Math.round(parseFloat(m[1].replace(",", ".")) * 60);
    else if (/(eineinhalb|anderthalb) stunde/.test(n)) r.min = 90; else if (/(zwei|2) stunden/.test(n)) r.min = 120; else if (/halbe stunde/.test(n)) r.min = 30; else if (/(eine|einer|1) stunde/.test(n)) r.min = 60;
    if (r.min) r.min = Math.max(15, Math.min(240, r.min));
    if ((m = n.match(/([1-8])\s*\.?\s*kyu/))) r.kyu = +m[1];
    else if (/gurt|prufung/.test(c)) { var b = BELTS.filter(function (x) { return c.indexOf(x[0]) >= 0; })[0]; if (b) r.kyu = b[1]; }
    var NEG = ["ohne", "kein", "keine", "keinen", "keinem", "nicht"], FILL = ["das", "die", "den", "ein", "eine", "einen", "so", "zu", "viel", "mehr", "heute"];
    words.forEach(function (w, i) {
      var a = AGEW.filter(function (x) { return w.indexOf(x[0]) === 0; })[0]; if (a && !r.age) r.age = a[1];
      var k = WORDS.filter(function (x) { return x[0][0] === "=" ? w === x[0].slice(1) : w.indexOf(x[0]) === 0; })[0]; if (!k) return;
      var j = i - 1; while (j >= 0 && FILL.indexOf(words[j]) >= 0) j--;
      if (j >= 0 && NEG.indexOf(words[j]) >= 0) { if (r.no.indexOf(k[1]) < 0) r.no.push(k[1]); } else if (r.cats.indexOf(k[1]) < 0) r.cats.push(k[1]);
    });
    r.cats = r.cats.filter(function (x) { return r.no.indexOf(x) < 0; });
    if (/aufwarmspiel|spiel\w* zum (auf|er)warm|zum (auf|er)warm\w* (ein |eine |mit )?\w*spiel/.test(n.replace(/ +/g, " "))) {
      r.warmSpiel = true;
      if (words.filter(function (w) { return w.indexOf("spiel") === 0 || /spiel$/.test(w); }).length < 2) r.cats = r.cats.filter(function (x) { return x !== "spiel"; });
    }
    var keys = J.ex.map(function (e) { return [e, techKeys(e)]; }).filter(function (x) { return x[1]; });
    var full = keys.filter(function (x) { return c.indexOf(x[1].full) >= 0; }), fullK = full.map(function (x) { return x[1].full; });
    var sfx = keys.filter(function (x) { return fullK.indexOf(x[1].full) < 0 && x[1].sfx && c.indexOf(x[1].sfx) >= 0 && !fullK.some(function (f) { return f.indexOf(x[1].sfx) >= 0; }); });
    r.tech = full.map(function (x) { return { id: "j:" + x[0].k, cat: x[0].c, w: 20 }; }).concat(sfx.map(function (x) { return { id: "j:" + x[0].k, cat: x[0].c, w: 12 }; }))
      .filter(function (t) { return r.no.indexOf(t.cat) < 0; });
    return r;
  }
  function rand(seed) { var a = seed * 2654435761 >>> 0; return function () { a = a + 0x6D2B79F5 >>> 0; var t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function vBuild(p, unit, seed) {
    var dur = p.min || unit.dur || 90, age = p.age || unit.grp || ageOfTitle(unit.title), kid = age === "Minis" || age === "Kids", rnd = rand(seed || 1), w = {}, fv = favs();
    function want(c, x) { if (p.no.indexOf(c) < 0) w[c] = Math.max(w[c] || 0, x); }
    p.cats.filter(function (c) { return c !== "warm" && c !== "cool"; }).forEach(function (c) { want(c, 2); });
    p.tech.forEach(function (t) { want(t.cat, 2); });
    if (p.kyu && !Object.keys(w).length) { want("stand", 2); want("boden", 2); if (p.kyu >= 7) want("ukemi", 1); }
    if (!Object.keys(w).length) (/ju.?jutsu|selbstverteid/i.test(unit.title || "") ? ["jj", "randori", "ukemi"] : kid ? ["ukemi", "stand", "spiel"] : ["stand", "boden", "randori"]).forEach(function (c) { want(c, 1); });
    if (w.stand && !w.ukemi && (kid || (p.kyu || 0) >= 6)) want("ukemi", 1);
    var beweg = w.beweg; delete w.beweg;
    var warm = p.no.indexOf("warm") >= 0 ? 0 : Math.max(5, Math.min(15, Math.round(dur * 0.15))), cool = p.no.indexOf("cool") >= 0 ? 0 : (dur >= 40 ? (beweg ? 8 : 5) : 0);
    var cats = Object.keys(w), rest = dur - warm - cool;
    while (cats.length > 1 && rest / cats.length < 8) {
      var drop = cats.slice().sort(function (a, b) { return w[a] - w[b]; })[0];
      if (w[drop] > 1 && cats.every(function (x) { return w[x] > 1; })) break;
      cats = cats.filter(function (x) { return x !== drop; });
    }
    var sw = cats.reduce(function (s, c) { return s + w[c]; }, 0), secs = allSecs();
    function secOf(c) { return secs.filter(function (s) { return s.cats.indexOf(c) >= 0; }).sort(function (a, b) { return (b.cats[0] === c) - (a.cats[0] === c); })[0]; }
    var blocks = [];
    function add(c, min, cats2) {
      var s = secOf(c); if (!s || min <= 0) return;
      var b = blocks.filter(function (x) { return x.sec === s; })[0];
      if (!b) blocks.push(b = { sec: s, cat: c, cats: [], min: 0 });
      b.min += min; cats2.forEach(function (x) { if (b.cats.indexOf(x) < 0) b.cats.push(x); });
    }
    add("warm", warm, p.warmSpiel ? ["spiel", "warm"] : ["warm"]);
    var used = 0;
    cats.sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); }).forEach(function (c, i) {
      var mm = i === cats.length - 1 ? rest - used : Math.max(5, Math.round(rest * w[c] / sw)); used += mm; add(c, mm, [c]);
    });
    add("cool", cool, beweg ? ["beweg", "cool"] : ["cool"]);
    blocks.sort(function (a, b) { return ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat); });
    var tech = {}; p.tech.forEach(function (t) { tech[t.id] = t.w; });
    var kyuS = p.kyu ? p.kyu + ". Kyu" : "";
    var out = blocks.map(function (b) {
      var cand = J.ex.filter(function (e) { return b.cats.indexOf(e.c) >= 0; });
      var fit = cand.filter(function (e) { return !age || e.a.indexOf(age) >= 0; }); if (fit.length) cand = fit;
      function sc(e) { var id = "j:" + e.k; return (tech[id] || 0) + (kyuS && e.kyu === kyuS ? 5 : 0) + (kyuS && e.kyu ? 1 : 0) + (fv.indexOf(id) >= 0 ? 3 : 0) + (e.c === b.cats[0] ? 1 : 0) + rnd() * 2.5; }
      var ranked = cand.map(function (e) { return [e, sc(e)]; }).sort(function (a, c) { return c[1] - a[1]; });
      var pick = [], sum = 0;
      for (var i = 0; i < ranked.length; i++) {
        var e = ranked[i][0], s = ranked[i][1];
        if (pick.length >= 4) break;
        if (s >= 12 || sum < b.min - 2 || (pick.length < 2 && b.min >= 20)) { pick.push(e); sum += e.m; }
      }
      function cap(e) { return Math.max(e.m * 2, e.m + 5); }
      var items = pick.map(function (e) { return { x: "j:" + e.k, m: Math.max(2, Math.min(cap(e), Math.round(e.m * b.min / Math.max(1, sum)))) }; });
      var diff = b.min - items.reduce(function (s, it) { return s + it.m; }, 0);
      if (items.length) { var l = items[items.length - 1]; l.m = Math.max(2, Math.min(cap(EXM[l.x]), l.m + diff)); }
      return { name: b.sec.n, c: b.sec.c, cats: b.sec.cats.slice(), items: items };
    }).filter(function (b) { return b.items.length; });
    var tw = p.tech.some(function (x) { return x.w >= 20; }) ? 20 : 12;
    var tn = p.tech.filter(function (t) { return t.w >= tw; }).map(function (t) { return EXM[t.id].n.split(/ – | \(| \+ /)[0]; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    return { blocks: out, goal: kyuS ? kyuS + " vorbereiten" : tn.slice(0, 3).join(", "), dur: dur, age: age };
  }

  /* ---------- Themenblöcke: Training über einen Zeitraum (wie „Saison“ in der Plattform, s11.js) ---------- */
  var PHASES = ["Kennenlernen", "Festigen", "Anwenden", "Überprüfen"];
  var BCOLS = ["#1565C0", "#8E6CC8", "#2E7D46", "#C62828", "#F29A1F", "#00695C", "#EC407A", "#6D4C41"];
  var WDN = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  /* Aufbau-Vorschlag: Wochen gleichmäßig auf die Phasen verteilen, letzte Woche = Überprüfen (ab 3 Wochen) */
  function phases(n) {
    var o = [];
    for (var i = 0; i < n; i++) o.push(n >= 3 && i === n - 1 ? "Überprüfen" : PHASES[Math.min(n >= 3 ? 2 : 3, Math.floor(i * (n >= 3 ? 3 : 4) / Math.max(1, n >= 3 ? n - 1 : n)))]);
    return o;
  }
  function pd(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addD(s, n) { var d = pd(s); d.setDate(d.getDate() + n); return iso(d); }
  function monOf(s) { var d = pd(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
  function dayDiff(a, b) { return Math.round((pd(b) - pd(a)) / 864e5); }
  function fmtS(s) { var d = pd(s); return d.getDate() + ". " + MON[d.getMonth()]; }
  function cleanBlk(b) {
    if (!b || typeof b !== "object") return null;
    var weeks = int(b.weeks, 1, 26, 4), wk = Array.isArray(b.wk) ? b.wk : [];
    return { id: str(b.id || ("b" + Date.now().toString(36)), 24), title: str(b.title || "Themenblock", 60), c: /^#[0-9a-f]{6}$/i.test(b.c) ? b.c : BCOLS[0],
      from: /^\d{4}-\d{2}-\d{2}$/.test(b.from) ? monOf(b.from) : monOf(today()), weeks: weeks, grp: J.ages.indexOf(b.grp) >= 0 ? b.grp : "",
      days: (Array.isArray(b.days) ? b.days : []).map(Number).filter(function (d, i, a) { return d >= 0 && d <= 6 && a.indexOf(d) === i; }).sort(),
      dur: int(b.dur, 10, 240, 90), goal: str(b.goal, 120),
      wk: Array.apply(null, Array(weeks)).map(function (_, i) { var w = wk[i] || {}; return { f: str(w.f, 40), n: str(w.n, 300) }; }) };
  }
  function findBlk(id) { return D.blk.filter(function (b) { return b.id === id; })[0] || null; }
  function blkEnd(b) { return addD(b.from, b.weeks * 7 - 1); }
  /* Themenblock einer Einheit: fest zugeordnet oder Zeitraum + Gruppe passen */
  function blockFor(u) {
    if (!u || !u.date) return null;
    var b = u.blk ? findBlk(u.blk) : null;
    if (!b) b = D.blk.filter(function (x) { return u.date >= x.from && u.date <= blkEnd(x) && (!x.grp || !u.grp || x.grp === u.grp); })[0] || null;
    if (!b || u.date < b.from || u.date > blkEnd(b)) return b && u.blk ? { b: b, w: -1 } : (b ? null : null);
    var w = Math.floor(dayDiff(b.from, u.date) / 7);
    return { b: b, w: w, f: b.wk[w].f, n: b.wk[w].n };
  }
  function blkText(z) { return [z.b.title, z.b.goal, z.f || "", z.n || ""].join(" "); }
  /* Übungen, deren Technikname im Thema vorkommt („passt zum Themenblock“) */
  function blkTech(u) {
    var z = blockFor(u); if (!z || z.w < 0) return {};
    var o = {}; vParse(blkText(z)).tech.forEach(function (t) { o[t.id] = 1; }); return o;
  }
  function blkNote(u) {
    var z = blockFor(u); if (!z) return "";
    if (z.w < 0) return '<div class="jp-snote" style="border-left-color:' + z.b.c + '"><small>Themenblock</small><b>' + esc(z.b.title) + "</b><span>Die Einheit liegt außerhalb des Zeitraums.</span></div>";
    return '<div class="jp-snote" style="border-left-color:' + z.b.c + '"><small>Themenblock · Woche ' + (z.w + 1) + " von " + z.b.weeks + '</small><b>' + esc(z.b.title) + (z.f ? " · " + esc(z.f) : "") + "</b>" +
      (z.n ? "<span>" + esc(z.n) + "</span>" : "") + (z.b.goal ? "<span>Ziel: " + esc(z.b.goal) + "</span>" : "") +
      '<button class="link" data-j="blkopen" data-v="' + esc(z.b.id) + '">Themenblock öffnen</button></div>';
  }
  /* Termine im Zeitraum an den Trainingstagen */
  function blkDates(b, fromToday) {
    var out = [], t = today();
    for (var i = 0; i < b.weeks * 7; i++) {
      var d = addD(b.from, i);
      if (b.days.indexOf(i % 7) < 0 || (fromToday && d < t)) continue;
      out.push({ date: d, w: Math.floor(i / 7) });
    }
    return out;
  }
  function unitsOn(b, date) { return D.units.filter(function (u) { return u.date === date && (u.blk === b.id || (!u.blk && (!b.grp || !u.grp || u.grp === b.grp) && blockFor(u) && blockFor(u).b === b)); }); }
  function blkStats(b) {
    var ds = blkDates(b, false), done = 0;
    ds.forEach(function (x) { if (unitsOn(b, x.date).some(function (u) { return u.blocks.length; })) done++; });
    return { n: ds.length, done: done };
  }
  function blkCard(b) {
    var st = blkStats(b), t = today(), w = t >= b.from && t <= blkEnd(b) ? Math.floor(dayDiff(b.from, t) / 7) : -1;
    return '<button class="jp-uc" data-j="blkopen" data-v="' + esc(b.id) + '" style="border-left:6px solid ' + b.c + '"><span class="jp-ud">' + esc(fmtS(b.from)) + " – " + esc(fmtS(blkEnd(b))) + " · " + b.weeks + (b.weeks === 1 ? " Woche" : " Wochen") + "</span>" +
      "<b>" + esc(b.title) + "</b>" +
      '<span class="sub">' + [b.grp, b.days.map(function (d) { return WDN[d]; }).join(", "), b.goal ? "Ziel: " + esc(b.goal) : ""].filter(Boolean).join(" · ") + "</span>" +
      '<span class="sub">' + (st.n ? st.done + " von " + st.n + " Einheiten geplant" : "Noch keine Trainingstage gewählt") + (w >= 0 ? " · jetzt Woche " + (w + 1) + (b.wk[w].f ? ": " + esc(b.wk[w].f) : "") : "") + "</span>" +
      '<span class="jp-bars">' + b.wk.map(function (x, i) { return '<i style="flex:1;background:' + b.c + ";opacity:" + (i === w ? 1 : 0.35) + '"></i>'; }).join("") + "</span></button>";
  }
  function blkList() {
    var h = '<p class="sub">Ein Themenblock plant mehrere Wochen am Stück, z. B. „4 Wochen Fallschule“ oder „Vorbereitung 7. Kyu“: Zeitraum, Gruppe, Trainingstage und für jede Woche ein Schwerpunkt. Daraus entstehen auf Wunsch alle Einheiten als Entwurf, die aufeinander aufbauen.</p>';
    h += '<button class="startbtn newbtn" data-j="blknew">+ Neuer Themenblock</button>';
    var t = today(), cur = D.blk.filter(function (b) { return blkEnd(b) >= t; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; }),
      old = D.blk.filter(function (b) { return blkEnd(b) < t; }).sort(function (a, b) { return a.from < b.from ? 1 : -1; });
    h += cur.length ? cur.map(blkCard).join("") : '<div class="empty">Noch kein Themenblock geplant.</div>';
    if (old.length) h += '<h3 class="sec2">Abgeschlossen</h3>' + old.map(blkCard).join("");
    return h;
  }
  function blkView() {
    var b = findBlk(S.bid); if (!b) { S.view = "list"; return listView(); }
    var h = '<div class="jp-top"><button class="link" data-j="back">‹ Alle Themenblöcke</button><span class="sub" id="jp-saved">' + (savedAt > 0 ? "gespeichert ✓" : "") + "</span></div>";
    h += '<div class="card jp-form" style="border-left:6px solid ' + b.c + '">' +
      '<label class="jp-f jp-wide">Thema<input data-b="title" type="text" maxlength="60" placeholder="z. B. Fallschule festigen, O-goshi, Vorbereitung 7. Kyu" value="' + esc(b.title) + '"></label>' +
      '<label class="jp-f jp-wide">Ziel<input data-b="goal" type="text" maxlength="120" placeholder="z. B. alle können Ushiro- und Yoko-ukemi aus dem Stand" value="' + esc(b.goal) + '"></label>' +
      '<label class="jp-f">Beginn (Montag)<input data-b="from" type="date" value="' + esc(b.from) + '"></label>' +
      '<label class="jp-f">Wochen<input data-b="weeks" type="text" inputmode="numeric" value="' + b.weeks + '"></label>' +
      '<div class="jp-f jp-wide"><span class="jp-wk">' + [1, 2, 4, 6, 8, 12].map(function (n) { return '<button class="pill" data-j="blkweeks" data-v="' + n + '" aria-pressed="' + (b.weeks === n) + '">' + n + "</button>"; }).join("") +
      '</span><span class="sub">' + esc(fmtD(b.from)) + " bis " + esc(fmtD(blkEnd(b))) + "</span></div>" +
      '<label class="jp-f">Gruppe<select data-b="grp"><option value="">alle</option>' + J.ages.map(function (a) { return "<option" + (b.grp === a ? " selected" : "") + ">" + a + "</option>"; }).join("") + "</select></label>" +
      '<label class="jp-f">Dauer je Einheit (Min.)<input data-b="dur" type="text" inputmode="numeric" value="' + b.dur + '"></label>' +
      '<div class="jp-f jp-wide">Trainingstage<span class="jp-wk">' + WDN.map(function (n, i) { return '<button class="pill" data-j="blkday" data-v="' + i + '" aria-pressed="' + (b.days.indexOf(i) >= 0) + '">' + n + "</button>"; }).join("") + "</span></div>" +
      '<div class="jp-f jp-wide">Farbe<span class="jp-wk">' + BCOLS.map(function (c) { return '<button class="jp-col" data-j="blkcol" data-v="' + c + '" style="background:' + c + '" aria-pressed="' + (b.c === c) + '" aria-label="Farbe ' + c + '"></button>'; }).join("") + "</span></div></div>";
    h += '<div class="jp-top"><h3 class="sec2" style="margin:0">Fahrplan</h3><button class="link" data-j="blkphase">Aufbau vorschlagen</button></div>' +
      '<p class="sub">Was ist jede Woche dran? Schwerpunkt und Stichpunkte (Techniken, Übungen). Die Einheit zeigt dann „Woche 2 von 6 · Festigen“, und passende Übungen stehen in der Auswahl oben.</p>';
    var dates = blkDates(b, false);
    h += b.wk.map(function (x, i) {
      var mon = addD(b.from, i * 7), dw = dates.filter(function (d) { return d.w === i; });
      return '<div class="jp-blk" style="border-left-color:' + b.c + '"><div class="jp-bh"><b style="color:' + b.c + '">Woche ' + (i + 1) + '</b><span class="sub">' + esc(fmtS(mon)) + " – " + esc(fmtS(addD(mon, 6))) + "</span></div>" +
        '<div class="jp-wrow"><select data-w="' + i + '" data-wk="f" aria-label="Schwerpunkt Woche ' + (i + 1) + '"><option value="">Schwerpunkt …</option>' + PHASES.concat(x.f && PHASES.indexOf(x.f) < 0 ? [x.f] : []).map(function (p) { return "<option" + (x.f === p ? " selected" : "") + ">" + esc(p) + "</option>"; }).join("") + "</select>" +
        '<input data-w="' + i + '" data-wk="n" type="text" maxlength="300" placeholder="Stichpunkte, z. B. O-goshi, Rolle vorwärts" value="' + esc(x.n) + '"></div>' +
        (dw.length ? '<div class="jp-dts">' + dw.map(function (d) {
          var us = unitsOn(b, d.date), u = us[0], st = u ? (u.blocks.length ? "geplant" : "leer") : "";
          return '<button class="jp-dt' + (st === "geplant" ? " ok" : "") + '" data-j="blkunit" data-v="' + d.date + '">' + WDN[(pd(d.date).getDay() + 6) % 7] + " " + esc(fmtS(d.date)) + (st ? " · " + st : " · +") + "</button>";
        }).join("") + "</div>" : "") + "</div>";
    }).join("");
    h += '<div class="jp-acts"><button class="startbtn" data-j="drafts"' + (b.days.length ? "" : " disabled") + ">Einheiten als Entwurf …</button>" +
      '<button class="link danger" data-j="blkdel">Themenblock löschen</button></div>' +
      (b.days.length ? "" : '<p class="sub">Für Entwürfe erst die Trainingstage wählen.</p>');
    return h;
  }
  /* Entwürfe: für jeden Termin ab heute ein Plan aus Thema, Ziel, Schwerpunkt und Stichpunkten (wie „Training beschreiben“) */
  function draftsBuild(b, seed) {
    return blkDates(b, true).map(function (x, i) {
      var us = unitsOn(b, x.date), planned = us.filter(function (u) { return u.blocks.length; })[0];
      if (planned) return { date: x.date, w: x.w, keep: planned };
      var f = b.wk[x.w].f, txt = [b.title, b.goal, f, b.wk[x.w].n, b.grp, b.dur + " Minuten"].join(" ");
      if (/anwend|randori|kampf/i.test(f) && !/randori/i.test(txt)) txt += " Randori";
      var u0 = { title: b.title, grp: b.grp, dur: b.dur };
      var plan = vBuild(vParse(txt), u0, seed * 97 + i + 1);
      plan.dur = b.dur;
      return { date: x.date, w: x.w, empty: us[0] || null, plan: plan, goal: (b.title + " · Woche " + (x.w + 1) + "/" + b.weeks + (f ? ": " + f : "")).slice(0, 120) };
    });
  }
  function draftsView() {
    var b = findBlk(S.bid); if (!b) { S.view = "list"; return listView(); }
    var list = S.drafts || (S.drafts = draftsBuild(b, S.dSeed)), todo = list.filter(function (x) { return !x.keep && x.plan.blocks.length; });
    var h = '<div class="jp-top"><button class="link" data-j="toblk">‹ Zum Themenblock</button><b>Einheiten als Entwurf</b></div>';
    h += '<p class="sub">Für jeden Trainingstag ab heute baut die App einen Plan aus Thema, Ziel, Schwerpunkt und Stichpunkten der Woche. Schon geplante Einheiten bleiben, wie sie sind. Danach kannst du jede Einheit wie gewohnt anpassen.</p>';
    if (!list.length) return h + '<div class="empty">Im Zeitraum gibt es ab heute keinen Trainingstag mehr.</div>';
    h += list.map(function (x) {
      var dl = WDN[(pd(x.date).getDay() + 6) % 7] + " " + fmtS(x.date);
      if (x.keep) return '<div class="jp-drow keep"><b>' + esc(dl) + '</b><span class="sub">schon geplant: ' + esc(x.keep.title || "Training") + "</span></div>";
      return '<div class="jp-drow"><b>' + esc(dl) + "</b><span class=\"sub\">Woche " + (x.w + 1) + (b.wk[x.w].f ? " · " + esc(b.wk[x.w].f) : "") + "</span>" +
        '<span class="jp-bars">' + x.plan.blocks.map(function (bl) { return '<i style="background:' + bl.c + ";flex:" + Math.max(1, blockMin(bl)) + '"></i>'; }).join("") + "</span>" +
        '<span class="jp-dsec">' + x.plan.blocks.map(function (bl) { return esc(bl.name) + " " + blockMin(bl) + "′"; }).join(" · ") + "</span></div>";
    }).join("");
    h += '<div class="jp-foot jp-acts"><button class="sbtn" data-j="dagain">Anderer Vorschlag</button><button class="startbtn" data-j="dapply"' + (todo.length ? "" : " disabled") + ">" + todo.length + (todo.length === 1 ? " Entwurf" : " Entwürfe") + " anlegen</button></div>";
    return h;
  }

  /* ---------- Zustand der Oberfläche ---------- */
  var S = { view: "list", tab: "units", uid: null, bi: -1, pickAll: false, pickLib: false, pickQ: "", picked: 0, ex: null, exFrom: "list",
    libQ: "", libCat: "", libAge: "", bid: null, drafts: null, dSeed: 1, vText: "", vSeed: 1, vRes: null, addSec: false, past: false, shareTxt: "" };
  function unit() { return findUnit(S.uid); }

  /* ---------- Ansichten ---------- */
  function statusChip(s) { var x = STATUS.filter(function (a) { return a[0] === s; })[0] || STATUS[0]; return '<span class="jp-st jp-st-' + x[0] + '">' + x[1] + "</span>"; }
  function unitCard(u) {
    var m = unitMin(u), z = blockFor(u);
    return '<button class="jp-uc" data-j="open" data-v="' + esc(u.id) + '"' + (z ? ' style="border-left:6px solid ' + z.b.c + '"' : "") + '><span class="jp-ud">' + esc(fmtD(u.date)) + (z && z.w >= 0 ? " · " + esc(z.b.title) + " W" + (z.w + 1) + (z.f ? " " + esc(z.f) : "") : "") + "</span>" +
      '<b>' + esc(u.title || "Training") + "</b>" +
      '<span class="sub">' + (u.grp ? esc(u.grp) + " · " : "") + m + " von " + u.dur + " Min. · " + unitEx(u) + " Übungen" + (u.goal ? " · " + esc(u.goal) : "") + "</span>" +
      '<span class="jp-bars">' + u.blocks.map(function (b) { return '<i style="background:' + b.c + ";flex:" + Math.max(1, blockMin(b)) + '"></i>'; }).join("") + "</span>" + statusChip(u.status) + "</button>";
  }
  function listView() {
    var h = '<div class="pills jp-seg" role="group" aria-label="Bereich">' + [["units", "Einheiten"], ["blk", "Themenblöcke"], ["tpl", "Vorlagen"], ["lib", "Übungsvorrat"]].map(function (t) {
      return '<button class="pill" data-j="tab" data-v="' + t[0] + '" aria-pressed="' + (S.tab === t[0]) + '">' + t[1] + "</button>";
    }).join("") + "</div>";
    if (S.tab === "tpl") return h + tplList();
    if (S.tab === "blk") return h + blkList();
    if (S.tab === "lib") return h + libList();
    h += '<button class="startbtn newbtn" data-j="new">+ Neue Trainingseinheit</button>';
    if (window.TPCOACH) h += '<button class="sbtn wide" data-j="coach">Mit dem KI-Coach planen</button>';
    var t = today(), up = D.units.filter(function (u) { return u.date >= t; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }),
      past = D.units.filter(function (u) { return u.date < t; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    h += '<h3 class="sec2">Kommende Einheiten</h3>' + (up.length ? up.map(unitCard).join("") : '<div class="empty">Noch nichts geplant. Leg eine Einheit an: Abschnitte wählen, Übungen aus dem Vorrat einsetzen, Minuten anpassen. Oder beschreib das Training in einem Satz und lass dir einen Vorschlag bauen.</div>');
    if (past.length) {
      var show = S.past ? past : past.slice(0, 5);
      h += '<h3 class="sec2">Vergangene Einheiten</h3>' + show.map(unitCard).join("") + (past.length > show.length ? '<button class="link" data-j="past">Alle ' + past.length + " anzeigen</button>" : "");
    }
    return h;
  }
  function tplList() {
    var h = '<p class="sub">Vorlagen sind Einheiten ohne Datum. Speichere eine fertige Einheit unter „Als Vorlage“ und starte später neue Einheiten daraus.</p>';
    if (!D.tpl.length) return h + '<div class="empty">Noch keine Vorlagen.</div>';
    return h + D.tpl.map(function (t, i) {
      return '<div class="card jp-tpl"><b>' + esc(t.title || "Vorlage") + '</b><div class="sub">' + (t.grp ? esc(t.grp) + " · " : "") + unitMin(t) + " Min. · " + t.blocks.length + " Abschnitte" + (t.goal ? " · " + esc(t.goal) : "") + "</div>" +
        '<div class="jp-row"><button class="sbtn" data-j="tplnew" data-v="' + i + '">Neue Einheit daraus</button><button class="link danger" data-j="tpldel" data-v="' + i + '">Löschen</button></div></div>';
    }).join("");
  }
  function libFilter(q, cat, age) {
    q = q.toLowerCase();
    return J.ex.filter(function (e) {
      if (cat && e.c !== cat) return false;
      if (age && e.a.indexOf(age) < 0) return false;
      if (q && (e.n + " " + e.d + " " + (e.kyu || "")).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function exRow(e, act, extra) {
    return '<div class="jp-xr"><button class="jp-xm" data-j="' + act + '" data-v="j:' + esc(e.k) + '"><i class="jp-dot" style="background:' + CATM[e.c].c + '"></i><span><b>' + esc(e.n) + "</b>" +
      '<span class="sub">' + esc(CATM[e.c].n) + " · " + e.m + " Min. · " + esc(e.a.join(", ")) + (e.kyu ? " · " + esc(e.kyu) : "") + "</span></span></button>" + (extra || "") + "</div>";
  }
  function libList() {
    var rows = libFilter(S.libQ, S.libCat, S.libAge);
    var h = '<input class="search" id="jp-libq" type="search" placeholder="In ' + J.ex.length + ' Übungen suchen" autocomplete="off" value="' + esc(S.libQ) + '">';
    h += '<div class="pills chips" role="group" aria-label="Bereich"><button class="pill" data-j="libcat" data-v="" aria-pressed="' + (!S.libCat) + '">Alle Bereiche</button>' +
      J.cats.map(function (c) { return '<button class="pill" data-j="libcat" data-v="' + c.k + '" aria-pressed="' + (S.libCat === c.k) + '"><i class="jp-dot" style="background:' + c.c + '"></i>' + esc(c.n) + "</button>"; }).join("") + "</div>";
    h += '<div class="pills chips" role="group" aria-label="Gruppe"><button class="pill" data-j="libage" data-v="" aria-pressed="' + (!S.libAge) + '">Alle Gruppen</button>' +
      J.ages.map(function (a) { return '<button class="pill" data-j="libage" data-v="' + a + '" aria-pressed="' + (S.libAge === a) + '">' + a + "</button>"; }).join("") + "</div>";
    h += '<div class="sub" style="margin-bottom:6px">' + rows.length + " Übungen. Alle stehen auch unter „Übungen“ in der App und lassen sich dort in eigene Workouts übernehmen.</div>";
    return h + '<div id="jp-librows">' + (rows.length ? rows.slice(0, 150).map(function (e) { return exRow(e, "ex"); }).join("") : '<div class="empty">Keine Übung gefunden.</div>') +
      (rows.length > 150 ? '<p class="sub">… ' + (rows.length - 150) + " weitere, Suche verfeinern.</p>" : "") + "</div>";
  }

  function unitView() {
    var u = unit(); if (!u) { S.view = "list"; return listView(); }
    var tot = unitMin(u), pct = Math.min(100, Math.round(tot * 100 / u.dur)), over = tot > u.dur;
    var h = '<div class="jp-top"><button class="link" data-j="back">' + (S.fromBlk ? "‹ Zum Themenblock" : "‹ Alle Einheiten") + '</button><span class="sub" id="jp-saved">' + (savedAt > 0 ? "gespeichert ✓" : "") + "</span></div>";
    h += '<div class="card jp-form">' +
      '<label class="jp-f jp-wide">Titel<input data-u="title" type="text" maxlength="60" placeholder="z. B. Kids Montag" value="' + esc(u.title) + '"></label>' +
      '<label class="jp-f">Datum<input data-u="date" type="date" value="' + esc(u.date) + '"></label>' +
      '<label class="jp-f">Dauer (Min.)<input data-u="dur" type="text" inputmode="numeric" value="' + u.dur + '"></label>' +
      '<label class="jp-f">Gruppe<select data-u="grp"><option value="">alle</option>' + J.ages.map(function (a) { return "<option" + (u.grp === a ? " selected" : "") + ">" + a + "</option>"; }).join("") + "</select></label>" +
      '<label class="jp-f">Status<select data-u="status">' + STATUS.map(function (s) { return '<option value="' + s[0] + '"' + (u.status === s[0] ? " selected" : "") + ">" + s[1] + "</option>"; }).join("") + "</select></label>" +
      '<label class="jp-f jp-wide">Ziel<input data-u="goal" type="text" maxlength="120" placeholder="z. B. 8. Kyu vorbereiten" value="' + esc(u.goal) + '"></label></div>';
    h += blkNote(u);
    h += '<div class="jp-time"><div class="jp-tbar"><i class="' + (over ? "over" : "") + '" style="width:' + pct + '%"></i></div><span id="jp-tot">' + tot + " von " + u.dur + " Min." + (over ? " · " + (tot - u.dur) + " Min. zu viel" : tot < u.dur ? " · " + (u.dur - tot) + " Min. frei" : " · passt genau") + "</span></div>";
    if (!u.blocks.length) {
      var last = lastLike(u);
      h += '<div class="card jp-quick"><b>Schnell starten</b>' +
        '<button class="sbtn wide" data-j="vor">✨ Training beschreiben → Vorschlag</button>' +
        (last ? '<button class="sbtn wide" data-j="last">Wie letztes Mal (' + esc(fmtD(last.date)) + ")</button>" : "") +
        (D.tpl.length ? '<button class="sbtn wide" data-j="tplpick">Aus Vorlage übernehmen</button>' : "") +
        '<button class="sbtn wide" data-j="std">Standardablauf: Aufwärmen, Technik, Spiel, Abschluss</button></div>';
    }
    h += u.blocks.map(function (b, bi) {
      return '<div class="jp-blk" style="border-left-color:' + b.c + '"><div class="jp-bh"><b style="color:' + b.c + '">' + esc(b.name) + '</b><span class="sub">' + blockMin(b) + " Min.</span>" +
        '<span class="jp-btns"><button class="sbtn" data-j="bmv" data-v="' + bi + '" data-d="-1" aria-label="Abschnitt nach oben"' + (bi === 0 ? " disabled" : "") + '>↑</button><button class="sbtn" data-j="bmv" data-v="' + bi + '" data-d="1" aria-label="Abschnitt nach unten"' + (bi === u.blocks.length - 1 ? " disabled" : "") + '>↓</button><button class="sbtn" data-j="brm" data-v="' + bi + '" aria-label="Abschnitt entfernen">✕</button></span></div>' +
        b.items.map(function (it, ii) {
          var x = exOf(it.x);
          return '<div class="jp-it"><button class="jp-in" data-j="ex" data-v="' + esc(it.x) + '">' + esc(x.n) + "</button>" +
            '<label class="jp-min"><input data-i="' + bi + "." + ii + '" type="text" inputmode="numeric" value="' + it.m + '" aria-label="Minuten"> Min.</label>' +
            '<span class="jp-btns"><button class="sbtn" data-j="imv" data-v="' + bi + "." + ii + '" data-d="-1" aria-label="nach oben"' + (ii === 0 ? " disabled" : "") + '>↑</button><button class="sbtn" data-j="irm" data-v="' + bi + "." + ii + '" aria-label="entfernen">✕</button></span></div>';
        }).join("") +
        '<button class="link" data-j="pick" data-v="' + bi + '">+ Übung</button></div>';
    }).join("");
    if (S.addSec) {
      h += '<div class="card"><b>Abschnitt hinzufügen</b><p class="sub">Jeder Abschnitt darf mehrmals vorkommen.</p><div class="jp-secs">' + allSecs().map(function (s, i) {
        return '<button class="pill" data-j="addsec" data-v="' + i + '"><i class="jp-dot" style="background:' + s.c + '"></i>' + esc(s.n) + "</button>";
      }).join("") + '</div><div class="jp-row"><input id="jp-secn" type="text" maxlength="40" placeholder="Eigener Abschnitt, z. B. Wettkampfvorbereitung"><button class="sbtn" data-j="ownsec">Anlegen</button></div>' +
        '<button class="link" data-j="secclose">Schließen</button></div>';
    } else h += '<button class="sbtn wide" data-j="secopen">+ Abschnitt hinzufügen</button>';
    h += '<label class="jp-f jp-wide jp-note">Notiz (nach dem Training: was lief gut, was beim nächsten Mal?)<textarea data-u="note" rows="3" maxlength="1000">' + esc(u.note) + "</textarea></label>";
    h += '<div class="jp-acts">' +
      '<button class="startbtn" data-j="run"' + (unitEx(u) ? "" : " disabled") + '>▶ Mit Timer starten</button>' +
      '<button class="sbtn" data-j="share"' + (unitEx(u) ? "" : " disabled") + ">Als Text teilen</button>" +
      (u.blocks.length ? '<button class="sbtn" data-j="vor">✨ Neu vorschlagen</button>' : "") +
      '<button class="sbtn" data-j="savetpl"' + (u.blocks.length ? "" : " disabled") + ">Als Vorlage</button>" +
      (D.tpl.length && u.blocks.length ? '<button class="sbtn" data-j="tplpick">Aus Vorlage</button>' : "") +
      '<button class="sbtn" data-j="copy">Kopieren</button>' +
      '<button class="link danger" data-j="del">Einheit löschen</button></div>';
    if (S.shareTxt) h += '<textarea class="jp-share" id="jp-share" rows="8" readonly>' + esc(S.shareTxt) + "</textarea>";
    return h;
  }
  function lastLike(u) {
    return D.units.filter(function (x) { return x.id !== u.id && x.blocks.length && x.date <= u.date && ((u.title && x.title === u.title) || (u.grp && x.grp === u.grp)); })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0] || null;
  }
  function tplPickView() {
    return '<div class="jp-top"><button class="link" data-j="tounit">‹ Zur Einheit</button></div><h3 class="sec2">Aus Vorlage übernehmen</h3><p class="sub">Ersetzt die Abschnitte der Einheit.</p>' +
      D.tpl.map(function (t, i) { return '<button class="jp-uc" data-j="tplapply" data-v="' + i + '"><b>' + esc(t.title || "Vorlage") + '</b><span class="sub">' + unitMin(t) + " Min. · " + t.blocks.length + " Abschnitte" + (t.goal ? " · " + esc(t.goal) : "") + "</span></button>"; }).join("");
  }

  function pickRows() {
    var u = unit(), b = u && u.blocks[S.bi]; if (!b) return "";
    var q = S.pickQ.toLowerCase(), cnt = {};
    b.items.forEach(function (it) { cnt[it.x] = (cnt[it.x] || 0) + 1; });
    function mark(id) { var n = cnt[id]; return '<span class="jp-plus' + (n ? " on" : "") + '">' + (n ? "✓" + (n > 1 ? n : "") : "+") + "</span>"; }
    if (S.pickLib) {
      var lib = window.TP ? window.TP.library().filter(function (x) { return x.id.indexOf("j:") !== 0 && (!q || (x.n + " " + x.cat).toLowerCase().indexOf(q) >= 0); }) : [];
      return lib.slice(0, 120).map(function (x) {
        return '<div class="jp-xr"><button class="jp-xm" data-j="padd" data-v="' + esc(x.id) + '"><i class="jp-dot" style="background:#78909C"></i><span><b>' + esc(x.n) + '</b><span class="sub">' + esc(x.cat) + " · " + esc(x.eq || "ohne") + "</span></span>" + mark(x.id) + "</button></div>";
      }).join("") || '<div class="empty">Nichts gefunden.</div>';
    }
    var fv = favs(), age = u.grp, st = blkTech(u);
    var list = J.ex.filter(function (e) { return (S.pickAll || !b.cats.length || b.cats.indexOf(e.c) >= 0) && (!q || (e.n + " " + e.d).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, c) {
        var fa = fv.indexOf("j:" + a.k) >= 0, fc = fv.indexOf("j:" + c.k) >= 0;
        return ((st["j:" + c.k] || 0) - (st["j:" + a.k] || 0)) || (fc - fa) || ((age ? c.a.indexOf(age) >= 0 : 0) - (age ? a.a.indexOf(age) >= 0 : 0)) || ((parseInt(c.kyu, 10) || 0) - (parseInt(a.kyu, 10) || 0)) || a.n.localeCompare(c.n, "de");
      });
    return list.slice(0, 120).map(function (e) {
      var id = "j:" + e.k, fit = !age || e.a.indexOf(age) >= 0;
      return '<div class="jp-xr' + (fit ? "" : " jp-dim") + '"><button class="jp-xm" data-j="padd" data-v="' + id + '"><i class="jp-dot" style="background:' + CATM[e.c].c + '"></i><span><b>' + (fv.indexOf(id) >= 0 ? "★ " : "") + esc(e.n) + "</b>" + (st[id] ? '<em class="jp-fit">passt zum Themenblock</em>' : "") +
        '<span class="sub">' + esc(CATM[e.c].n) + " · " + e.m + " Min. · " + esc(e.a.join(", ")) + (e.kyu ? " · " + esc(e.kyu) : "") + "</span></span>" + mark(id) + "</button>" +
        '<button class="jp-info" data-j="ex" data-v="' + id + '" aria-label="Details zu ' + esc(e.n) + '">i</button></div>';
    }).join("") + (list.length > 120 ? '<p class="sub">… ' + (list.length - 120) + " weitere, Suche verfeinern.</p>" : "") || '<div class="empty">Nichts gefunden.</div>';
  }
  function pickView() {
    var u = unit(), b = u && u.blocks[S.bi]; if (!b) { S.view = "unit"; return unitView(); }
    var h = '<div class="jp-top"><button class="link" data-j="pickdone">‹ Zur Einheit</button><b>Übung → ' + esc(b.name) + "</b></div>";
    h += '<input class="search" id="jp-pq" type="search" placeholder="Suchen …" autocomplete="off" value="' + esc(S.pickQ) + '">';
    h += '<div class="pills jp-seg" role="group" aria-label="Auswahl">' +
      (b.cats.length ? '<button class="pill" data-j="pmode" data-v="fit" aria-pressed="' + (!S.pickAll && !S.pickLib) + '">Passend zu „' + esc(b.name) + "“</button>" : "") +
      '<button class="pill" data-j="pmode" data-v="all" aria-pressed="' + ((S.pickAll || !b.cats.length) && !S.pickLib) + '">Alle Bereiche</button>' +
      '<button class="pill" data-j="pmode" data-v="lib" aria-pressed="' + S.pickLib + '">Meine Bibliothek</button></div>';
    h += '<p class="sub">Antippen fügt hinzu, du kannst mehrere nacheinander wählen.' + (u.grp ? " Übungen für „" + esc(u.grp) + "“ stehen oben." : "") + "</p>";
    h += '<div id="jp-prows">' + pickRows() + "</div>";
    h += '<div class="jp-foot"><button class="startbtn" data-j="pickdone">✓ Fertig' + (S.picked ? " (" + S.picked + " hinzugefügt)" : "") + "</button></div>";
    return h;
  }
  function exView() {
    var id = S.ex, e = EXM[id];
    var h = '<div class="jp-top"><button class="link" data-j="exback">‹ Zurück</button></div>';
    if (!e) { var l = libMap()[id]; return h + '<div class="card"><h3>' + esc(l ? l.n : "Übung") + '</h3><p class="sub">Übung aus deiner Bibliothek. Details findest du unter „Übungen“.</p></div>'; }
    var c = CATM[e.c];
    h += '<div class="card jp-exd"><h3>' + esc(e.n) + "</h3>" +
      '<div class="jp-tags"><span class="jp-tag" style="background:' + c.c + '">' + esc(c.n) + "</span><span>" + e.m + " Min.</span><span>" + esc(e.a.join(", ")) + "</span>" + (e.kyu ? "<span>" + esc(e.kyu) + "</span>" : "") +
      (e.int ? "<span>Intensität: " + esc(e.int) + "</span>" : "") + (e.soz ? "<span>" + esc(e.soz) + "</span>" : "") + "</div>" +
      "<p>" + esc(e.d) + "</p>" +
      (e.s && e.s.length ? "<h4>Ablauf</h4><ol>" + e.s.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>" : "") +
      (e.v ? "<h4>Variante</h4><p>" + esc(e.v) + "</p>" : "") +
      (e.mat ? "<h4>Material</h4><p>" + esc(e.mat) + "</p>" : "") +
      '<div class="jp-row"><a class="sbtn jp-a" href="https://www.youtube.com/results?search_query=' + encodeURIComponent(e.n.split(/ – | \(/)[0] + " Judo") + '" target="_blank" rel="noopener">▶ Videos auf YouTube</a>' +
      (S.exFrom === "pick" ? '<button class="startbtn" data-j="padd" data-v="' + id + '">In „' + esc(unit().blocks[S.bi].name) + "“ übernehmen</button>" : "") + "</div></div>";
    return h;
  }
  function vorView() {
    var u = unit(); if (!u) { S.view = "list"; return listView(); }
    var h = '<div class="jp-top"><button class="link" data-j="tounit">‹ Zur Einheit</button><b>Training beschreiben</b></div>';
    h += '<p class="sub">Schreib oder diktiere (Mikrofon der Tastatur) in einem Satz, was dran kommen soll. Erkannt werden Gruppe, Dauer, Bereiche (Aufwärmen, Fallschule, Würfe, Boden, Randori, Kata, Selbstverteidigung, Kraft, Ausdauer, Spiel …), Techniknamen, Gürtel/Kyu und „ohne …“. Läuft im Gerät, ohne Internet.</p>';
    h += '<textarea id="jp-vt" rows="3" maxlength="400" placeholder="Kids, 60 Minuten, O-goshi und Fallschule, zum Schluss ein Spiel, ohne Randori">' + esc(S.vText) + "</textarea>";
    h += '<div class="jp-row"><button class="startbtn" data-j="vgo">Vorschlag erstellen</button>' + (S.vRes ? '<button class="sbtn" data-j="vagain">Anderer Vorschlag</button>' : "") + "</div>";
    var r = S.vRes;
    if (r) {
      var tot = r.blocks.reduce(function (s, b) { return s + blockMin(b); }, 0);
      h += '<div class="card"><b>Vorschlag</b><div class="sub">' + (r.age ? esc(r.age) + " · " : "") + tot + " von " + r.dur + " Min." + (r.goal ? " · Ziel: " + esc(r.goal) : "") + "</div>" +
        r.blocks.map(function (b) {
          return '<div class="jp-blk" style="border-left-color:' + b.c + '"><div class="jp-bh"><b style="color:' + b.c + '">' + esc(b.name) + '</b><span class="sub">' + blockMin(b) + " Min.</span></div>" +
            b.items.map(function (it) { return '<div class="jp-it jp-ro"><span>' + esc(exOf(it.x).n) + "</span><span class=\"sub\">" + it.m + " Min.</span></div>"; }).join("") + "</div>";
        }).join("") + (r.blocks.length ? '<button class="startbtn" data-j="vapply">Übernehmen' + (u.blocks.length ? " (ersetzt die Abschnitte)" : "") + "</button>" : '<p class="sub">Dazu passt nichts im Vorrat. Formulier es anders.</p>') + "</div>";
    }
    return h;
  }

  /* ---------- Gerüst ---------- */
  var css = "" +
    "body.jp-open{overflow:hidden}" +
    ".jp-p{position:fixed;inset:0;z-index:30;background:var(--bg);color:var(--fg);display:flex;flex-direction:column;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}" +
    ".jp-p[hidden]{display:none}" +
    ".jp-h{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:2px solid var(--line);background:var(--surface)}" +
    ".jp-h h2{flex:1;font-family:var(--display);font-size:24px;margin:0}" +
    ".jp-h button{border:1.5px solid var(--line);background:var(--surface);border-radius:10px;min-height:40px;padding:0 12px;font-size:22px;line-height:1}" +
    ".jp-b{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px}" +
    ".jp-in0{max-width:620px;margin:0 auto;padding-bottom:40px}" +
    ".jp-seg{flex-wrap:nowrap;overflow-x:auto}" +
    ".jp-uc{display:grid;gap:3px;width:100%;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-bottom:8px;position:relative;color:inherit}" +
    "html.pop .jp-uc,html.pop .jp-blk{border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink)}" +
    ".jp-uc b{font-size:17px;padding-right:96px}.jp-ud{font-size:13px;color:var(--muted);font-weight:600}" +
    ".jp-bars{display:flex;gap:2px;height:6px;margin-top:4px}.jp-bars i{border-radius:3px}" +
    ".jp-st{position:absolute;right:10px;top:10px;font-size:12px;font-weight:700;border-radius:6px;padding:2px 8px;background:var(--rest-t);color:var(--rest)}" +
    ".jp-st-ready{background:var(--lauf-t);color:var(--lauf)}.jp-st-done{background:var(--dehn-t);color:var(--dehn)}" +
    ".jp-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}.jp-row input{flex:1;min-width:160px;min-height:40px;border:1px solid var(--line);border-radius:8px;padding:0 10px;background:var(--bg);color:var(--fg);font-size:16px}" +
    ".jp-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}" +
    ".jp-form{display:grid;grid-template-columns:1fr 1fr;gap:8px}.jp-f{display:grid;gap:3px;font-size:13px;font-weight:600}.jp-wide{grid-column:1/-1}" +
    ".jp-f input,.jp-f select,.jp-f textarea,#jp-vt,.jp-share{width:100%;box-sizing:border-box;min-height:42px;border:1px solid var(--line);border-radius:8px;padding:6px 10px;background:var(--bg);color:var(--fg);font-size:16px;font-weight:400;font-family:inherit}" +
    ".jp-note{margin:10px 0}.jp-share{font-size:13px;margin-top:8px}" +
    ".jp-time{margin:4px 0 12px}.jp-time span{font-size:14px;color:var(--muted)}.jp-tbar{height:8px;background:var(--rest-t);border-radius:4px;overflow:hidden;margin-bottom:4px}.jp-tbar i{display:block;height:100%;background:var(--dehn)}.jp-tbar i.over{background:var(--race)}" +
    ".jp-quick{display:grid;gap:2px}" +
    ".jp-blk{background:var(--surface);border:1px solid var(--line);border-left:6px solid;border-radius:10px;padding:8px 10px;margin-bottom:10px}" +
    ".jp-bh{display:flex;align-items:center;gap:8px}.jp-bh b{flex:1;text-transform:uppercase;letter-spacing:.03em}" +
    ".jp-btns{display:flex;gap:4px}.jp-btns .sbtn{min-height:34px;min-width:34px;padding:0 6px}" +
    ".jp-it{display:flex;align-items:center;gap:6px;border-top:1px solid var(--line);padding:6px 0}.jp-it.jp-ro{justify-content:space-between}" +
    ".jp-in{flex:1;min-width:0;text-align:left;border:0;background:none;color:inherit;padding:4px 0;font-size:15px;overflow-wrap:anywhere;text-decoration:underline dotted;text-underline-offset:3px}" +
    ".jp-min{display:flex;align-items:center;gap:3px;font-size:13px;color:var(--muted)}.jp-min input{width:44px;min-height:34px;text-align:center;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);font-size:15px}" +
    ".jp-secs{display:flex;flex-wrap:wrap;gap:6px}" +
    ".jp-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;flex:none}" +
    ".jp-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px}" +
    ".jp-xr{display:flex;align-items:stretch;gap:6px;margin-bottom:6px}.jp-xr.jp-dim{opacity:.6}" +
    ".jp-xm{flex:1;min-width:0;display:flex;align-items:center;gap:6px;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:8px 10px;color:inherit}" +
    ".jp-xm>span{flex:1;min-width:0;display:grid;gap:2px}.jp-xm b{font-weight:600;overflow-wrap:anywhere}" +
    ".jp-plus{font-size:20px;font-weight:700;min-width:30px;text-align:center}.jp-plus.on{color:var(--dehn)}" +
    ".jp-info{min-width:44px;border:1px solid var(--line);border-radius:10px;background:var(--surface);font-weight:700;font-style:italic;color:inherit}" +
    ".jp-foot{position:sticky;bottom:0;padding:10px 0;background:var(--bg)}.jp-foot .startbtn{width:100%}" +
    ".jp-exd h4{margin:12px 0 4px}.jp-exd ol{margin:0;padding-left:20px}.jp-exd li{margin:3px 0}" +
    ".jp-tags{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.jp-tags span{font-size:13px;border-radius:6px;padding:2px 8px;background:var(--rest-t)}.jp-tags .jp-tag{color:#fff;font-weight:700}" +
    ".jp-a{display:inline-flex;align-items:center;text-decoration:none;color:inherit}" +
    ".jp-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:31;background:var(--fg);color:var(--bg);border-radius:10px;padding:10px 16px;max-width:90%;font-weight:600}" +
    ".danger{color:var(--race)}" +
    ".jp-snote{display:grid;gap:2px;background:var(--surface);border:1px solid var(--line);border-left:6px solid;border-radius:10px;padding:8px 12px;margin:0 0 10px}.jp-snote small{color:var(--muted);font-weight:600}.jp-snote span{font-size:14px}.jp-snote .link{justify-self:start;min-height:32px;margin-top:4px}" +
    ".jp-fit{display:block;font-style:normal;font-size:12px;font-weight:700;color:var(--dehn)}" +
    ".jp-wk{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}.jp-wk .pill{min-height:36px;min-width:42px}" +
    ".jp-col{width:34px;height:34px;border-radius:50%;border:2px solid var(--surface);box-shadow:0 0 0 1px var(--line)}.jp-col[aria-pressed=true]{box-shadow:0 0 0 3px var(--fg)}" +
    ".jp-wrow{display:grid;grid-template-columns:minmax(0,10em) minmax(0,1fr);gap:6px;margin-top:6px}.jp-wrow select,.jp-wrow input{min-height:40px;border:1px solid var(--line);border-radius:8px;padding:0 8px;background:var(--bg);color:var(--fg);font-size:15px;min-width:0}" +
    ".jp-dts{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.jp-dt{border:1px dashed var(--line);border-radius:8px;background:var(--bg);color:inherit;min-height:34px;padding:0 10px;font-size:13px}.jp-dt.ok{border-style:solid;background:var(--dehn-t);color:var(--dehn);font-weight:600}" +
    ".jp-drow{display:grid;gap:3px;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-bottom:8px}.jp-drow.keep{opacity:.6}.jp-dsec{font-size:13px}" +
    ".hero-l .jp-hl{font-weight:700}";

  var panel, body, lastFocus = null;
  function build() {
    var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    panel = document.createElement("div");
    panel.className = "jp-p"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "jp-title");
    panel.innerHTML = '<div class="jp-h"><h2 id="jp-title">Training planen</h2><button type="button" id="jp-close" aria-label="Schließen">×</button></div>' +
      '<div class="jp-b" id="jp-body"><div class="jp-in0" id="jp-in"></div></div><div class="jp-toast" id="jp-toast" role="status" hidden></div>';
    document.body.appendChild(panel);
    body = panel.querySelector("#jp-in");
    var hl = document.querySelector(".hero-l");
    if (hl) { var b = document.createElement("button"); b.type = "button"; b.className = "hlink jp-hl"; b.setAttribute("data-judoplan", "1"); b.textContent = "Training planen"; hl.appendChild(b); }
    panel.querySelector("#jp-close").addEventListener("click", close);
    panel.addEventListener("click", onClick);
    panel.addEventListener("input", onInput);
    panel.addEventListener("change", onChange);
    document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-judoplan]")) open(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel && !panel.hidden) { e.stopImmediatePropagation(); back(); } }, true);
    /* Android-Zurück: vor der App (Capture), eine Ebene zurück */
    window.addEventListener("tp-back", function (e) { if (panel && !panel.hidden) { back(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    document.addEventListener("visibilitychange", function () { if (document.hidden) flush(); });
  }
  function draw(keepScroll) {
    var sc = panel.querySelector("#jp-body"), y = sc.scrollTop;
    body.innerHTML = S.view === "unit" ? unitView() : S.view === "pick" ? pickView() : S.view === "ex" ? exView() : S.view === "vor" ? vorView() : S.view === "tplpick" ? tplPickView() : S.view === "blk" ? blkView() : S.view === "drafts" ? draftsView() : listView();
    sc.scrollTop = keepScroll ? y : 0;
  }
  function open() {
    lastFocus = document.activeElement; LIBC = null;
    panel.hidden = false; document.body.classList.add("jp-open"); draw();
    panel.querySelector("#jp-close").focus();
  }
  function close() {
    flush(); panel.hidden = true; document.body.classList.remove("jp-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function back() {
    if (S.view === "ex") { S.view = S.exFrom; draw(true); return; }
    if (S.view === "pick" || S.view === "vor" || S.view === "tplpick") { S.view = "unit"; S.picked = 0; draw(); return; }
    if (S.view === "drafts") { S.view = "blk"; draw(); return; }
    if (S.view === "unit" && S.fromBlk && findBlk(S.fromBlk)) { flush(); S.view = "blk"; S.bid = S.fromBlk; S.fromBlk = null; draw(); return; }
    if (S.view === "unit" || S.view === "blk") { flush(); S.view = "list"; S.shareTxt = ""; S.fromBlk = null; draw(); return; }
    close();
  }

  /* ---------- Aktionen ---------- */
  function newUnit(from) {
    var u = cleanUnit(Object.assign({}, from ? clone(from) : {}, { id: "u" + Date.now().toString(36), date: today(), status: "draft", note: "" }));
    if (!u.title) u.title = "";
    D.units.push(u); if (D.units.length > MAXU) D.units.shift();
    persist(); S.uid = u.id; S.view = "unit"; S.addSec = false; S.shareTxt = ""; draw();
  }
  function stdBlocks(u) {
    var kid = u.grp === "Minis" || u.grp === "Kids";
    var names = kid ? ["Aufwärmen", "Fallschule", "Technik Stand", "Spiel", "Abschluss"] : ["Aufwärmen", "Technik Stand", "Technik Boden", "Randori", "Abschluss"];
    return names.map(function (n) { var s = J.secs.filter(function (x) { return x.n === n; })[0]; return { name: s.n, c: s.c, cats: s.cats.slice(), items: [] }; });
  }
  function shareText(u) {
    var t = (u.title || "Training") + " · " + fmtD(u.date) + "\n" + (u.grp ? u.grp + " · " : "") + unitMin(u) + " Min." + (u.goal ? " · Ziel: " + u.goal : "") + "\n";
    u.blocks.forEach(function (b) {
      t += "\n" + b.name.toUpperCase() + " (" + blockMin(b) + " Min.)\n";
      b.items.forEach(function (it) { var x = exOf(it.x); t += "• " + it.m + "′ " + x.n + (x.fa && x.fa.mat ? " (" + x.fa.mat + ")" : "") + "\n"; });
    });
    if (u.note) t += "\nNotiz: " + u.note + "\n";
    return t;
  }
  function runUnit(u) {
    var items = [];
    u.blocks.forEach(function (b) { b.items.forEach(function (it) { items.push({ x: it.x, mode: "time", s: 1, sec: Math.min(1800, it.m * 60), rest: 0, side: false }); }); });
    if (!window.TP || !window.TP.startPlan) { toast("Der Timer ist gerade nicht bereit."); return; }
    if (items.length > 40) toast("Der Timer nimmt höchstens 40 Übungen, der Rest fehlt.");
    flush(); close();
    window.TP.startPlan({ n: (u.title || "Judo-Training").slice(0, 40), mode: "sets", rounds: 1, items: items.slice(0, 40) });
  }
  function onClick(e) {
    var t = e.target.closest("[data-j]"); if (!t || t.disabled) return;
    var a = t.getAttribute("data-j"), v = t.getAttribute("data-v"), u = unit();
    switch (a) {
      case "tab": S.tab = v; draw(); break;
      case "past": S.past = true; draw(true); break;
      case "new": newUnit(); break;
      case "coach": flush(); close(); window.TPCOACH.ask("Plane mir eine Judo-Einheit und speichere sie. Gruppe: , Datum: , Dauer: 90 Min., Thema: "); break;
      case "open": S.uid = v; S.view = "unit"; S.addSec = false; S.shareTxt = ""; S.vText = ""; S.fromBlk = null; draw(); break;
      case "blknew":
        var nb = cleanBlk({ id: "b" + Date.now().toString(36), title: "", c: BCOLS[D.blk.length % BCOLS.length], from: today(), weeks: 4, dur: 90 });
        nb.title = ""; nb.wk = phases(nb.weeks).map(function (f) { return { f: f, n: "" }; });
        D.blk.push(nb); persist(); S.bid = nb.id; S.view = "blk"; draw(); break;
      case "blkopen": flush(); S.bid = v; S.view = "blk"; draw(); break;
      case "toblk": S.view = "blk"; draw(); break;
      case "blkweeks": var bw = findBlk(S.bid); if (bw) { setWeeks(bw, +v); persist(); draw(true); } break;
      case "blkday": var bd = findBlk(S.bid); if (bd) { var di = +v, ix = bd.days.indexOf(di); if (ix >= 0) bd.days.splice(ix, 1); else { bd.days.push(di); bd.days.sort(); } persist(); draw(true); } break;
      case "blkcol": var bc = findBlk(S.bid); if (bc) { bc.c = v; persist(); draw(true); } break;
      case "blkphase": var bp = findBlk(S.bid); if (bp) { var ph = phases(bp.weeks); bp.wk.forEach(function (x, i) { if (!x.f) x.f = ph[i]; }); persist(); draw(true); } break;
      case "blkdel":
        var bx = findBlk(S.bid);
        if (bx && confirm("Themenblock „" + (bx.title || "Themenblock") + "“ löschen? Die Einheiten bleiben erhalten.")) {
          D.units.forEach(function (x) { if (x.blk === bx.id) delete x.blk; });
          D.blk = D.blk.filter(function (x) { return x !== bx; }); persist(); S.view = "list"; S.tab = "blk"; draw();
        }
        break;
      case "blkunit":
        var bu = findBlk(S.bid); if (!bu) break;
        var ex0 = unitsOn(bu, v)[0];
        if (!ex0) {
          var w0 = Math.floor(dayDiff(bu.from, v) / 7);
          ex0 = cleanUnit({ id: "u" + Date.now().toString(36), title: bu.title, date: v, grp: bu.grp, dur: bu.dur, status: "draft",
            goal: (bu.title + " · Woche " + (w0 + 1) + "/" + bu.weeks + (bu.wk[w0].f ? ": " + bu.wk[w0].f : "")).slice(0, 120), blk: bu.id, blocks: [] });
          D.units.push(ex0); if (D.units.length > MAXU) D.units.shift(); persist();
        }
        S.uid = ex0.id; S.fromBlk = bu.id; S.view = "unit"; S.addSec = false; S.shareTxt = ""; S.vText = ""; draw(); break;
      case "drafts": flush(); S.drafts = null; S.dSeed = 1; S.view = "drafts"; draw(); break;
      case "dagain": S.dSeed++; S.drafts = null; draw(true); break;
      case "dapply":
        var bb2 = findBlk(S.bid); if (!bb2 || !S.drafts) break;
        var made = 0;
        S.drafts.forEach(function (x) {
          if (x.keep || !x.plan.blocks.length) return;
          var tu = x.empty;
          if (!tu) { tu = cleanUnit({ id: "u" + Date.now().toString(36) + made, title: bb2.title, date: x.date, grp: bb2.grp, dur: bb2.dur, status: "draft" }); D.units.push(tu); }
          tu.blocks = clone(x.plan.blocks); tu.goal = x.goal; tu.blk = bb2.id; tu.dur = bb2.dur;
          if (!tu.note) tu.note = "Automatisch angelegt aus dem Themenblock „" + bb2.title + "“.";
          made++;
        });
        while (D.units.length > MAXU) D.units.shift();
        persist(); S.drafts = null; S.view = "blk"; draw(); toast(made + (made === 1 ? " Entwurf" : " Entwürfe") + " angelegt. Antippen zum Anpassen.");
        break;
      case "back": back(); break;
      case "tounit": S.view = "unit"; draw(); break;
      case "libcat": S.libCat = v; draw(true); break;
      case "libage": S.libAge = v; draw(true); break;
      case "ex": S.exFrom = S.view === "ex" ? S.exFrom : S.view; S.ex = v; S.view = "ex"; draw(); break;
      case "exback": back(); break;
      case "tplnew": if (D.tpl[+v]) newUnit(D.tpl[+v]); break;
      case "tpldel": if (D.tpl[+v] && confirm("Vorlage „" + (D.tpl[+v].title || "Vorlage") + "“ löschen?")) { D.tpl.splice(+v, 1); persist(); draw(true); } break;
      case "tplpick": S.view = "tplpick"; draw(); break;
      case "tplapply": if (u && D.tpl[+v]) { var tp = D.tpl[+v]; u.blocks = clone(tp.blocks); if (!u.goal) u.goal = tp.goal; if (!u.title) u.title = tp.title; if (!u.grp) u.grp = tp.grp; persist(); S.view = "unit"; draw(); toast("Vorlage übernommen."); } break;
      case "last": var l = u && lastLike(u); if (l) { u.blocks = clone(l.blocks); if (!u.goal) u.goal = l.goal; persist(); draw(true); toast("Plan vom letzten Mal übernommen, jetzt anpassen."); } break;
      case "std": if (u) { u.blocks = stdBlocks(u); persist(); draw(true); } break;
      case "secopen": S.addSec = true; draw(true); break;
      case "secclose": S.addSec = false; draw(true); break;
      case "addsec": var s = allSecs()[+v]; if (u && s) { u.blocks.push({ name: s.n, c: s.c, cats: s.cats.slice(), items: [] }); S.addSec = false; persist(); S.bi = u.blocks.length - 1; S.pickQ = ""; S.pickAll = false; S.pickLib = false; S.picked = 0; S.view = "pick"; draw(); } break;
      case "ownsec":
        var inp = document.getElementById("jp-secn"), nm = inp ? inp.value.trim() : "";
        if (!nm) { toast("Gib dem Abschnitt einen Namen."); break; }
        var cols = ["#607D8B", "#795548", "#009688", "#3F51B5", "#E91E63", "#FF9800"], ns = { n: nm.slice(0, 40), c: cols[D.secs.length % cols.length], cats: [] };
        if (!allSecs().some(function (x) { return x.n === ns.n; })) D.secs.push(ns);
        if (u) u.blocks.push({ name: ns.n, c: ns.c, cats: [], items: [] });
        S.addSec = false; persist(); draw(true); break;
      case "bmv": var bi = +v, d = +t.getAttribute("data-d"), j = bi + d;
        if (u && j >= 0 && j < u.blocks.length) { var tmp = u.blocks[bi]; u.blocks[bi] = u.blocks[j]; u.blocks[j] = tmp; persist(); draw(true); } break;
      case "brm": if (u && u.blocks[+v] && (!u.blocks[+v].items.length || confirm("Abschnitt „" + u.blocks[+v].name + "“ mit " + u.blocks[+v].items.length + " Übungen entfernen?"))) { u.blocks.splice(+v, 1); persist(); draw(true); } break;
      case "imv": var p = v.split("."), b = u && u.blocks[+p[0]], k = +p[1];
        if (b && k > 0) { var t2 = b.items[k]; b.items[k] = b.items[k - 1]; b.items[k - 1] = t2; persist(); draw(true); } break;
      case "irm": var p2 = v.split("."), b2 = u && u.blocks[+p2[0]]; if (b2) { b2.items.splice(+p2[1], 1); persist(); draw(true); } break;
      case "pick": S.bi = +v; S.pickQ = ""; S.pickAll = false; S.pickLib = false; S.picked = 0; S.view = "pick"; draw(); break;
      case "pmode": S.pickAll = v === "all"; S.pickLib = v === "lib"; draw(); break;
      case "padd":
        var bb = u && u.blocks[S.bi]; if (!bb) break;
        if (bb.items.length >= 30) { toast("Höchstens 30 Übungen pro Abschnitt."); break; }
        bb.items.push({ x: v, m: exOf(v).m }); S.picked++; persist();
        if (S.view === "ex") { S.view = "pick"; draw(); toast("„" + exOf(v).n + "“ hinzugefügt."); }
        else { var pr = document.getElementById("jp-prows"); if (pr) pr.innerHTML = pickRows(); var fb = panel.querySelector(".jp-foot .startbtn"); if (fb) fb.textContent = "✓ Fertig (" + S.picked + " hinzugefügt)"; }
        break;
      case "pickdone": S.view = "unit"; S.picked = 0; draw(); break;
      case "vor": S.view = "vor"; S.vRes = null; if (!S.vText && u) { var zz = blockFor(u); S.vText = [u.grp, u.dur + " Minuten", u.goal, zz && zz.w >= 0 ? [zz.b.title, zz.f, zz.n].filter(Boolean).join(", ") : ""].filter(Boolean).join(", "); } draw(); break;
      case "vgo": case "vagain":
        var ta = document.getElementById("jp-vt"); S.vText = ta ? ta.value : S.vText;
        S.vSeed = a === "vagain" ? S.vSeed + 1 : Math.floor(Math.random() * 1e6) + 1;
        S.vRes = vBuild(vParse(S.vText), u, S.vSeed); draw(true); break;
      case "vapply":
        if (u && S.vRes) { u.blocks = clone(S.vRes.blocks); if (!u.goal && S.vRes.goal) u.goal = S.vRes.goal; if (S.vRes.age && !u.grp) u.grp = S.vRes.age; if (S.vRes.dur) u.dur = S.vRes.dur; persist(); S.view = "unit"; S.vRes = null; draw(); toast("Vorschlag übernommen, jetzt nach Belieben anpassen."); }
        break;
      case "run": if (u) runUnit(u); break;
      case "share":
        if (!u) break;
        var txt = shareText(u);
        if (navigator.share) { navigator.share({ title: u.title || "Training", text: txt }).catch(function () {}); break; }
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { toast("Plan kopiert, z. B. in einen Chat einfügen."); }, function () { S.shareTxt = txt; draw(true); }); break; }
        S.shareTxt = txt; draw(true); break;
      case "savetpl":
        if (!u) break;
        if (D.tpl.length >= MAXT) { toast("Es gibt schon " + MAXT + " Vorlagen. Bitte erst eine löschen."); break; }
        var tt = cleanUnit(Object.assign(clone(u), { id: "t" + Date.now().toString(36) }), true);
        var name = prompt("Name der Vorlage", u.title || "Vorlage"); if (name === null) break;
        tt.title = name.trim().slice(0, 60) || "Vorlage"; D.tpl.push(tt); persist(); toast("Als Vorlage gespeichert."); break;
      case "copy": if (u) { newUnit(Object.assign(clone(u), { title: u.title })); toast("Kopie angelegt (Datum heute)."); } break;
      case "del": if (u && confirm("Einheit „" + (u.title || "Training") + "“ vom " + fmtD(u.date) + " löschen?")) { D.units = D.units.filter(function (x) { return x.id !== u.id; }); persist(); S.view = "list"; draw(); } break;
    }
  }
  function updTime(u) {
    var tot = unitMin(u), el = document.getElementById("jp-tot"), bar = panel.querySelector(".jp-tbar i"), over = tot > u.dur;
    if (el) el.textContent = tot + " von " + u.dur + " Min." + (over ? " · " + (tot - u.dur) + " Min. zu viel" : tot < u.dur ? " · " + (u.dur - tot) + " Min. frei" : " · passt genau");
    if (bar) { bar.style.width = Math.min(100, Math.round(tot * 100 / u.dur)) + "%"; bar.className = over ? "over" : ""; }
  }
  function onInput(e) {
    var t = e.target;
    if (t.id === "jp-libq") { S.libQ = t.value; var lr = document.getElementById("jp-librows"); if (lr) { var rows = libFilter(S.libQ, S.libCat, S.libAge); lr.innerHTML = rows.length ? rows.slice(0, 150).map(function (x) { return exRow(x, "ex"); }).join("") : '<div class="empty">Keine Übung gefunden.</div>'; } return; }
    if (t.id === "jp-pq") { S.pickQ = t.value; var pr = document.getElementById("jp-prows"); if (pr) pr.innerHTML = pickRows(); return; }
    if (t.id === "jp-vt") { S.vText = t.value; return; }
    if (S.view === "blk") { blkInput(t, false); return; }
    var u = unit(); if (!u) return;
    var k = t.getAttribute("data-u");
    if (k === "title" || k === "goal" || k === "note") { u[k] = t.value.slice(0, k === "note" ? 1000 : k === "goal" ? 120 : 60); dirty(); return; }
    if (k === "dur") { var dv = parseInt(t.value, 10); if (dv >= 10 && dv <= 240) { u.dur = dv; dirty(); updTime(u); } return; }
    var i = t.getAttribute("data-i");
    if (i) {
      var p = i.split("."), it = u.blocks[+p[0]] && u.blocks[+p[0]].items[+p[1]], m = parseInt(t.value, 10);
      if (it && m >= 1 && m <= 90) {
        it.m = m; dirty(); updTime(u);
        var bh = t.closest(".jp-blk").querySelector(".jp-bh .sub"); if (bh) bh.textContent = blockMin(u.blocks[+p[0]]) + " Min.";
      }
    }
  }
  function setWeeks(b, n) {
    n = Math.max(1, Math.min(26, n)); var ph = phases(n);
    /* unveränderter Aufbau-Vorschlag wird für die neue Länge neu verteilt, eigene Schwerpunkte bleiben */
    var auto = b.wk.map(function (x) { return x.f; }).join("|") === phases(b.wk.length).join("|");
    while (b.wk.length < n) b.wk.push({ f: ph[b.wk.length] || "", n: "" });
    b.wk.length = n; b.weeks = n;
    if (auto) b.wk.forEach(function (x, i) { x.f = ph[i]; });
  }
  function blkInput(t, change) {
    var b = findBlk(S.bid); if (!b) return;
    var k = t.getAttribute("data-b"), w = t.getAttribute("data-w");
    if (k === "title" || k === "goal") { b[k] = t.value.slice(0, k === "goal" ? 120 : 60); dirty(); return; }
    if (k === "from" && change && /^\d{4}-\d{2}-\d{2}$/.test(t.value)) { b.from = monOf(t.value); persist(); draw(true); return; }
    if (k === "grp" && change) { b.grp = J.ages.indexOf(t.value) >= 0 ? t.value : ""; persist(); draw(true); return; }
    if (k === "dur") { var dv = parseInt(t.value, 10); if (dv >= 10 && dv <= 240) { b.dur = dv; dirty(); } else if (change) t.value = b.dur; return; }
    if (k === "weeks" && change) { var wn = parseInt(t.value, 10); if (wn >= 1 && wn <= 26) { setWeeks(b, wn); persist(); } draw(true); return; }
    if (w !== null) { var x = b.wk[+w]; if (!x) return; x[t.getAttribute("data-wk")] = t.value.slice(0, t.getAttribute("data-wk") === "f" ? 40 : 300); if (change) persist(); else dirty(); }
  }
  function onChange(e) {
    if (S.view === "blk") { blkInput(e.target, true); return; }
    var t = e.target, u = unit(); if (!u) return;
    var k = t.getAttribute("data-u");
    if (k === "date" && /^\d{4}-\d{2}-\d{2}$/.test(t.value)) { u.date = t.value; persist(); }
    else if (k === "grp") { u.grp = J.ages.indexOf(t.value) >= 0 ? t.value : ""; persist(); }
    else if (k === "status") { u.status = t.value; persist(); }
    else if (k === "dur") { t.value = u.dur; }
    else if (t.getAttribute("data-i")) { var p = t.getAttribute("data-i").split("."), it = u.blocks[+p[0]] && u.blocks[+p[0]].items[+p[1]]; if (it) t.value = it.m; flush(); }
  }

  /* Schnittstelle (z. B. für Tests und den KI-Coach) */
  /* Einheit vom KI-Coach anlegen: Abschnitte mit Namen der Standard-Abschnitte bekommen deren Farbe und Bereiche.
     u = {title, date, grp, dur, goal, note, blocks:[{name, items:[{x, m}]}]}. Unbekannte Übungen fallen weg. */
  function addUnit(u) {
    var lib = libMap() || {}, bad = [];
    var blocks = (Array.isArray(u && u.blocks) ? u.blocks : []).slice(0, 12).map(function (b) {
      var nm = str(b && b.name || "Abschnitt", 40), sec = allSecs().filter(function (x) { return x.n.toLowerCase() === nm.toLowerCase(); })[0];
      var items = (Array.isArray(b && b.items) ? b.items : []).filter(function (it) {
        var ok = it && typeof it.x === "string" && (EXM[it.x] || lib[it.x]); if (!ok) bad.push(it && it.x); return ok;
      });
      return { name: nm, c: sec ? sec.c : "#607D8B", cats: sec ? sec.cats.slice() : [], items: items };
    });
    var c = cleanUnit({ id: "u" + Date.now().toString(36), title: u && u.title, date: u && u.date, grp: u && u.grp, dur: u && u.dur, goal: u && u.goal, note: u && u.note, status: "draft", blocks: blocks });
    if (!c || !c.blocks.some(function (b) { return b.items.length; })) return { error: "Keine gültigen Übungen." + (bad.length ? " Unbekannt: " + bad.join(", ") : "") };
    if (!c.title) c.title = "Judo-Training";
    var sum = unitMin(c); if (!u.dur && sum >= 10) c.dur = Math.min(240, sum);
    D.units.push(c); if (D.units.length > MAXU) D.units.shift(); persist();
    var r = { id: c.id, titel: c.title, datum: c.date, minuten: sum, abschnitte: c.blocks.length, uebungen: unitEx(c) };
    if (bad.length) r.hinweis = "Nicht gefunden und weggelassen: " + bad.join(", ");
    return r;
  }
  function showUnit(id) {
    if (!panel || !findUnit(id)) return false;
    open(); S.uid = id; S.view = "unit"; S.addSec = false; S.shareTxt = ""; S.vText = ""; S.fromBlk = null; draw(); return true;
  }
  J.planner = { open: function () { if (panel) open(); }, units: function () { return clone(D.units); }, suggest: function (text, u) { return vBuild(vParse(text), cleanUnit(u || {}), 1); },
    add: addUnit, show: showUnit, has: function (id) { return !!findUnit(id); } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
