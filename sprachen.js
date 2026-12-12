/*
 * Sprachen: Vokabeltrainer mit Wiederholung im richtigen Abstand.
 *
 * Jede Sprache hat Stapel mit Karten (Fremdwort, Deutsch, Notiz/Umschrift).
 * Neue Karten kommen pro Tag bis zu einem Limit dazu, gelernte Karten kommen
 * nach einem wachsenden Abstand wieder (vereinfachtes SM-2 wie bei Anki).
 * Startstapel: Griechisch (Alphabet, Grundwortschatz, Tage und Zahlen) und
 * Japanisch (Hiragana, Katakana, Judo-Begriffe, Grundwortschatz).
 *
 * Gespeichert unter „tp-lang“ (mit Zeitstempel t, daher in der Datensicherung).
 * Die App (index.html) ruft TPLANG.view() für den Reiter „Sprachen“ auf, der
 * KI-Coach nutzt TPLANG.addCards() und TPLANG.summary().
 */
(function () {
  "use strict";

  var KEY = "tp-lang";
  var MAX_CARDS = 5000;
  var TTS = [
    ["el-GR", "Griechisch"], ["ja-JP", "Japanisch"], ["en-US", "Englisch"], ["es-ES", "Spanisch"], ["fr-FR", "Französisch"],
    ["it-IT", "Italienisch"], ["pt-PT", "Portugiesisch"], ["tr-TR", "Türkisch"], ["nl-NL", "Niederländisch"], ["pl-PL", "Polnisch"],
    ["ru-RU", "Russisch"], ["sv-SE", "Schwedisch"], ["zh-CN", "Chinesisch"], ["ko-KR", "Koreanisch"], ["ar-SA", "Arabisch"], ["", "ohne Vorlesen"]
  ];

  /* ---------- Startstapel ---------- */
  function kana(chars) {
    var ro = "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n".split(" ");
    return Array.prototype.map.call(chars, function (c, i) { return [c, ro[i], ""]; });
  }
  var SEED = [
    { id: "el", n: "Griechisch", tts: "el-GR", decks: [
      { id: "el-abc", n: "Alphabet", c: [
        ["Α α", "a", "álfa"], ["Β β", "w (wie in „Wasser“)", "víta"], ["Γ γ", "gh, vor e/i wie j", "gháma"], ["Δ δ", "dh (wie engl. „this“)", "dhélta"],
        ["Ε ε", "e (kurz)", "épsilon"], ["Ζ ζ", "s (stimmhaft, wie in „Rose“)", "zíta"], ["Η η", "i", "íta"], ["Θ θ", "th (wie engl. „think“)", "thíta"],
        ["Ι ι", "i", "jóta"], ["Κ κ", "k", "kápa"], ["Λ λ", "l", "lámdha"], ["Μ μ", "m", "mi"], ["Ν ν", "n", "ni"], ["Ξ ξ", "ks", "ksi"],
        ["Ο ο", "o (kurz)", "ómikron"], ["Π π", "p", "pi"], ["Ρ ρ", "r (gerollt)", "ro"], ["Σ σ ς", "s (ς am Wortende)", "sígma"], ["Τ τ", "t", "taf"],
        ["Υ υ", "i", "ípsilon"], ["Φ φ", "f", "fi"], ["Χ χ", "ch (wie in „Bach“ oder „ich“)", "chi"], ["Ψ ψ", "ps", "psi"], ["Ω ω", "o", "oméga"]
      ] },
      { id: "el-basis", n: "Grundwortschatz", c: [
        ["Γεια σου", "Hallo (du)", "jásu"], ["Γεια σας", "Hallo (Sie, mehrere)", "jása"], ["Καλημέρα", "Guten Morgen", "kaliméra"], ["Καλησπέρα", "Guten Abend", "kalispéra"],
        ["Καληνύχτα", "Gute Nacht", "kaliníchta"], ["Ευχαριστώ", "Danke", "efcharistó"], ["Παρακαλώ", "Bitte", "parakaló"], ["Ναι", "Ja", "ne"], ["Όχι", "Nein", "óchi"],
        ["Συγγνώμη", "Entschuldigung", "sighnómi"], ["Τι κάνεις;", "Wie geht's? (du)", "ti kánis"], ["Καλά", "Gut", "kalá"], ["Με λένε …", "Ich heiße …", "me léne"],
        ["Δεν καταλαβαίνω", "Ich verstehe nicht", "dhen katalavéno"], ["Μιλάς αγγλικά;", "Sprichst du Englisch?", "milás angliká"], ["το νερό", "das Wasser", "neró"],
        ["το ψωμί", "das Brot", "psomí"], ["ο καφές", "der Kaffee", "kafés"], ["το φαγητό", "das Essen", "fajitó"], ["το σπίτι", "das Haus", "spíti"],
        ["ο φίλος", "der Freund", "fílos"], ["η φίλη", "die Freundin", "fíli"], ["η θάλασσα", "das Meer", "thálasa"], ["ο ήλιος", "die Sonne", "ílios"],
        ["ο δρόμος", "die Straße, der Weg", "dhrómos"], ["σήμερα", "heute", "símera"], ["αύριο", "morgen", "ávrio"], ["χθες", "gestern", "chthes"],
        ["Πόσο κάνει;", "Was kostet das?", "póso káni"], ["Μου αρέσει", "Das gefällt mir", "mu arési"], ["κουρασμένος", "müde (m.)", "kurazménos"],
        ["τρέχω", "ich laufe, ich renne", "trécho"], ["η προπόνηση", "das Training", "propónisi"], ["το γυμναστήριο", "das Fitnessstudio", "jimnastírio"]
      ] },
      { id: "el-zeit", n: "Wochentage und Zahlen", c: [
        ["η Δευτέρα", "Montag", "dheftéra"], ["η Τρίτη", "Dienstag", "tríti"], ["η Τετάρτη", "Mittwoch", "tetárti"], ["η Πέμπτη", "Donnerstag", "pémpti"],
        ["η Παρασκευή", "Freitag", "paraskeví"], ["το Σάββατο", "Samstag", "sávato"], ["η Κυριακή", "Sonntag", "kiriakí"],
        ["ένα", "eins", "éna"], ["δύο", "zwei", "dhío"], ["τρία", "drei", "tría"], ["τέσσερα", "vier", "tésera"], ["πέντε", "fünf", "pénde"],
        ["έξι", "sechs", "éksi"], ["εφτά", "sieben", "eftá"], ["οχτώ", "acht", "ochtó"], ["εννιά", "neun", "enjá"], ["δέκα", "zehn", "dhéka"]
      ] }
    ] },
    { id: "ja", n: "Japanisch", tts: "ja-JP", decks: [
      { id: "ja-hira", n: "Hiragana", c: kana("あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん") },
      { id: "ja-kata", n: "Katakana", c: kana("アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン") },
      { id: "ja-judo", n: "Judo-Begriffe", c: [
        ["柔道", "Judo, „sanfter Weg“", "じゅうどう · jūdō"], ["道場", "Trainingshalle", "どうじょう · dōjō"], ["礼", "Verbeugung, Gruß", "れい · rei"],
        ["先生", "Lehrer, Trainer", "せんせい · sensei"], ["帯", "Gürtel", "おび · obi"], ["柔道着", "Judoanzug", "じゅうどうぎ · jūdōgi"],
        ["始め", "Anfangen!", "はじめ · hajime"], ["待て", "Stopp, warten!", "まて · matte"], ["一本", "voller Punkt", "いっぽん · ippon"],
        ["技あり", "halber Punkt", "わざあり · waza-ari"], ["受身", "Fallschule", "うけみ · ukemi"], ["受", "Partner, der die Technik empfängt", "うけ · uke"],
        ["取", "wer die Technik ausführt", "とり · tori"], ["乱取り", "freies Üben", "らんどり · randori"], ["投げ技", "Wurftechniken", "なげわざ · nage-waza"],
        ["寝技", "Bodentechniken", "ねわざ · ne-waza"], ["押さえ込み", "Haltegriff", "おさえこみ · osaekomi"], ["参った", "Ich gebe auf", "まいった · maitta"],
        ["内股", "innerer Schenkelwurf", "うちまた · uchi-mata"], ["背負投", "Schulterwurf", "せおいなげ · seoi-nage"], ["大外刈", "große Außensichel", "おおそとがり · ō-soto-gari"]
      ] },
      { id: "ja-basis", n: "Grundwortschatz", c: [
        ["こんにちは", "Hallo, guten Tag", "konnichiwa"], ["おはよう", "Guten Morgen", "ohayō"], ["こんばんは", "Guten Abend", "konbanwa"], ["ありがとう", "Danke", "arigatō"],
        ["すみません", "Entschuldigung", "sumimasen"], ["はい", "Ja", "hai"], ["いいえ", "Nein", "iie"], ["水", "Wasser", "みず · mizu"],
        ["一", "eins", "いち · ichi"], ["二", "zwei", "に · ni"], ["三", "drei", "さん · san"], ["四", "vier", "よん · yon"], ["五", "fünf", "ご · go"],
        ["六", "sechs", "ろく · roku"], ["七", "sieben", "なな · nana"], ["八", "acht", "はち · hachi"], ["九", "neun", "きゅう · kyū"], ["十", "zehn", "じゅう · jū"]
      ] }
    ] }
  ];

  /* ---------- Hilfen ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function today() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function iso(n) { var d = new Date(n * 864e5); return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2); }
  function dayFromIso(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : null; }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function str(v, n) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n); }
  function clamp(v, a, b, d) { v = parseInt(v, 10); return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }
  function say(t) { var el = document.getElementById("sync"); if (el) { el.textContent = t; clearTimeout(say.t); say.t = setTimeout(function () { if (el.textContent === t) el.textContent = ""; }, 4000); } }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function fmtIv(d) { return d < 1 ? "< 10 Min." : d < 31 ? d + (d === 1 ? " Tag" : " Tage") : d < 365 ? Math.round(d / 30) + " Mon." : (Math.round(d / 36.5) / 10).toString().replace(".", ",") + " J."; }

  /* ---------- Daten ---------- */
  var D = null, raw = null;
  function fresh() {
    var o = { v: 1, t: 0, cur: "el", dir: "fb", auto: false, goal: 20, langs: [], decks: [], cards: [], days: {} };
    SEED.forEach(function (L) {
      o.langs.push({ id: L.id, n: L.n, tts: L.tts, nw: L.id === "ja" ? 5 : 10 });
      L.decks.forEach(function (dk) {
        o.decks.push({ id: dk.id, l: L.id, n: dk.n, on: true });
        dk.c.forEach(function (c, i) { o.cards.push({ id: dk.id + "-" + i, l: L.id, dk: dk.id, f: c[0], b: c[1], x: c[2] || "", o: o.cards.length }); });
      });
    });
    return o;
  }
  function clean(o) {
    if (!o || typeof o !== "object" || !Array.isArray(o.langs) || !Array.isArray(o.decks) || !Array.isArray(o.cards)) return null;
    var L = {}, K = {};
    o.langs = o.langs.filter(function (l) { return l && typeof l.id === "string" && !L[l.id] && (L[l.id] = 1); }).map(function (l) {
      return { id: l.id, n: str(l.n, 30) || "Sprache", tts: str(l.tts, 10), nw: clamp(l.nw, 0, 100, 10) };
    });
    o.decks = o.decks.filter(function (d) { return d && typeof d.id === "string" && L[d.l] && !K[d.id] && (K[d.id] = 1); }).map(function (d) {
      return { id: d.id, l: d.l, n: str(d.n, 40) || "Stapel", on: d.on !== false };
    });
    var DL = {}; o.decks.forEach(function (d) { DL[d.id] = d.l; });
    o.cards = o.cards.filter(function (c) { return c && typeof c.id === "string" && DL[c.dk] && typeof c.f === "string"; }).slice(0, MAX_CARDS).map(function (c, i) {
      var k = { id: c.id, l: DL[c.dk], dk: c.dk, f: String(c.f).slice(0, 200), b: String(c.b || "").slice(0, 200), x: String(c.x || "").slice(0, 200), o: typeof c.o === "number" ? c.o : i };
      if (typeof c.due === "number") { k.due = c.due; k.iv = Math.max(0, +c.iv || 0); k.ef = Math.min(3, Math.max(1.3, +c.ef || 2.5)); k.n = Math.max(0, c.n | 0); k.lp = Math.max(0, c.lp | 0); k.s0 = c.s0 | 0; }
      return k;
    });
    if (!o.langs.some(function (l) { return l.id === o.cur; })) o.cur = o.langs.length ? o.langs[0].id : "";
    o.dir = o.dir === "bf" || o.dir === "mix" ? o.dir : "fb";
    o.auto = !!o.auto;
    o.goal = clamp(o.goal, 5, 500, 20);
    if (!o.days || typeof o.days !== "object") o.days = {};
    o.v = 1; o.t = +o.t || 0;
    return o;
  }
  function load() {
    var r = null; try { r = localStorage.getItem(KEY); } catch (e) {}
    if (D && r === raw) return D;
    var o = null; try { o = clean(JSON.parse(r || "null")); } catch (e) {}
    D = o || fresh(); raw = r;
    if (!o) save();
    return D;
  }
  function save() {
    D.t = Date.now();
    var keep = today() - 120; Object.keys(D.days).forEach(function (k) { var n = dayFromIso(k); if (n == null || n < keep) delete D.days[k]; });
    var s = JSON.stringify(D);
    try { localStorage.setItem(KEY, s); raw = s; } catch (e) { say("Speichern fehlgeschlagen (Speicher voll?)."); }
  }
  function lang(id) { return D.langs.filter(function (l) { return l.id === id; })[0] || null; }
  function deck(id) { return D.decks.filter(function (d) { return d.id === id; })[0] || null; }
  function cardsOf(l) { return D.cards.filter(function (c) { return c.l === l; }); }
  function dayRec(n) { var k = iso(n == null ? today() : n); return D.days[k] || (D.days[k] = { r: 0, ok: 0, nw: {}, lr: {} }); }
  function dayGet(n) { return D.days[iso(n)] || null; }
  function newToday(l) { var r = dayGet(today()); return (r && r.nw && r.nw[l]) || 0; }
  function isDue(c, t) { return typeof c.due === "number" && c.due <= t; }

  function stats(l) {
    var t = today(), s = { due: 0, nw: 0, lrn: 0, sure: 0, tot: 0 };
    D.cards.forEach(function (c) {
      if (l && c.l !== l) return;
      var dk = deck(c.dk); s.tot++;
      if (typeof c.due !== "number") { if (dk && dk.on) s.nw++; return; }
      if (c.iv >= 21) s.sure++; else s.lrn++;
      if (c.due <= t && dk && dk.on) s.due++;
    });
    var L = lang(l); s.newLeft = L ? Math.max(0, Math.min(s.nw, L.nw - newToday(l))) : 0;
    return s;
  }
  function streak() {
    var t = today(), n = 0, r = dayGet(t);
    if (!(r && r.r)) t--;
    while (true) { r = dayGet(t); if (r && r.r > 0) { n++; t--; } else break; }
    return n;
  }

  /* ---------- Wiederholung (vereinfachtes SM-2) ---------- */
  /* Bewertung: 1 Nochmal, 2 Schwer, 3 Gut, 4 Leicht. Gibt den neuen Abstand in Tagen zurück (0 = heute nochmal). */
  function preview(c, g) {
    var fresh = typeof c.due !== "number" || c.iv === 0;
    if (fresh) {
      if (g === 1) return 0;
      if (g === 2) return 0;
      if (g === 3) return c.s0 ? 1 : 0;
      return 4;
    }
    var ef = c.ef || 2.5, iv = c.iv || 1;
    if (g === 1) return 0;
    if (g === 2) return Math.max(iv + 1, Math.round(iv * 1.2));
    if (g === 3) return Math.max(iv + 1, Math.round(iv * ef));
    return Math.max(iv + 2, Math.round(iv * ef * 1.3));
  }
  function grade(c, g) {
    var t = today(), wasNew = typeof c.due !== "number", fr = wasNew || c.iv === 0, iv = preview(c, g);
    if (wasNew) { c.ef = 2.5; c.n = 0; c.lp = 0; c.s0 = 0; c.iv = 0; }
    if (fr) {
      if (g === 3 && !c.s0 && iv === 0) c.s0 = 1;
      if (g === 1) c.s0 = 0;
    } else {
      if (g === 1) { c.lp++; c.ef = Math.max(1.3, c.ef - 0.2); c.s0 = 1; }
      else if (g === 2) c.ef = Math.max(1.3, c.ef - 0.15);
      else if (g === 4) c.ef = Math.min(3, c.ef + 0.15);
    }
    c.iv = iv; c.due = t + iv; c.n++;
    var r = dayRec(t);
    r.r++; if (g >= 3) r.ok++;
    if (wasNew) r.nw[c.l] = (r.nw[c.l] || 0) + 1;
    r.lr[c.l] = (r.lr[c.l] || 0) + 1;
    save();
    return iv;
  }

  /* ---------- Lernrunde ---------- */
  var S = null; /* {l, q:[ids], i, show, dirFb, done, ok, extra} */
  function buildQueue(l, extraNew) {
    var t = today(), L = lang(l), on = {};
    D.decks.forEach(function (d) { if (d.l === l && d.on) on[d.id] = 1; });
    var due = D.cards.filter(function (c) { return c.l === l && on[c.dk] && isDue(c, t); }).sort(function (a, b) { return a.due - b.due || a.o - b.o; }).slice(0, 300);
    var room = Math.max(0, (L ? L.nw : 0) - newToday(l)) + (extraNew || 0);
    var dorder = D.decks.filter(function (d) { return on[d.id]; }).map(function (d) { return d.id; });
    var nw = D.cards.filter(function (c) { return c.l === l && on[c.dk] && typeof c.due !== "number"; })
      .sort(function (a, b) { return dorder.indexOf(a.dk) - dorder.indexOf(b.dk) || a.o - b.o; }).slice(0, room);
    /* neue Karten zwischen die Wiederholungen streuen */
    var q = [], step = nw.length ? Math.max(1, Math.floor(due.length / nw.length)) : 0, j = 0;
    due.forEach(function (c, i) { q.push(c.id); if (step && (i + 1) % step === 0 && j < nw.length) q.push(nw[j++].id); });
    while (j < nw.length) q.push(nw[j++].id);
    return q;
  }
  function startSession(l, extraNew) {
    var q = buildQueue(l, extraNew);
    if (!q.length) { say("Gerade nichts fällig."); return; }
    S = { l: l, q: q, i: 0, show: false, done: 0, ok: 0, seen: {} };
    pickDir(); ui.page = "learn"; draw(); window.scrollTo(0, 0);
  }
  function pickDir() { if (S) S.fb = D.dir === "fb" ? true : D.dir === "bf" ? false : Math.random() < 0.5; }
  function curCard() { if (!S || S.i >= S.q.length) return null; var id = S.q[S.i]; return D.cards.filter(function (c) { return c.id === id; })[0] || null; }
  function rate(g) {
    var c = curCard(); if (!c || !S.show) return;
    var iv = grade(c, g);
    if (!S.seen[c.id]) { S.seen[c.id] = 1; S.done++; if (g >= 3) S.ok++; }
    if (iv === 0) { var pos = Math.min(S.q.length, S.i + 1 + (g === 1 ? 3 : 6)); S.q.splice(pos, 0, c.id); }
    S.i++; S.show = false; pickDir(); buzz(15);
    draw();
    if (D.auto) speakCur();
  }

  /* ---------- Vorlesen ---------- */
  function speak(text, code) {
    var ss = window.speechSynthesis; if (!ss || !window.SpeechSynthesisUtterance || !code) return false;
    try {
      ss.cancel();
      var u = new SpeechSynthesisUtterance(String(text).replace(/[·…]/g, " ")); u.lang = code; u.rate = 0.9;
      var vs = (ss.getVoices && ss.getVoices()) || [], pre = code.split("-")[0];
      var v = vs.filter(function (x) { return x.lang === code; })[0] || vs.filter(function (x) { return String(x.lang).indexOf(pre) === 0; })[0];
      if (v) u.voice = v;
      ss.speak(u); return true;
    } catch (e) { return false; }
  }
  function speakCur() { var c = curCard(); if (!c) return; var L = lang(c.l); if (L && L.tts && (S.fb || S.show)) speak(c.f, L.tts); }

  /* ---------- Ansichten ---------- */
  var ui = { page: "home", deck: "", q: "", edit: null, arm: "", imp: null, addLang: false };
  var ICON_SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>';

  function langPills() {
    return '<div class="pills lg-pills" role="group" aria-label="Sprache">' + D.langs.map(function (l) {
      var s = stats(l.id), n = s.due + s.newLeft;
      return '<button class="pill" data-lgl="' + esc(l.id) + '" aria-pressed="' + (D.cur === l.id) + '">' + esc(l.n) + (n ? ' <span class="lg-n">' + n + '</span>' : '') + '</button>';
    }).join("") + '<button class="pill" data-lga="addlang">+ Sprache</button></div>';
  }
  function bars() {
    var t = today(), max = 1, a = [];
    for (var i = 6; i >= 0; i--) { var r = dayGet(t - i); a.push({ d: t - i, n: r ? r.r : 0 }); if (r && r.r > max) max = r.r; }
    var WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
    return '<div class="lg-bars" role="img" aria-label="Wiederholungen der letzten 7 Tage">' + a.map(function (x, i) {
      var wd = WD[new Date(x.d * 864e5).getUTCDay()];
      return '<div class="lg-b' + (i === 6 ? ' now' : '') + '"><span class="wbv">' + (x.n || "") + '</span><span class="wbb"><i style="height:' + Math.round(x.n / max * 100) + '%"></i></span><span class="wbl">' + (i === 6 ? "Heute" : wd) + '</span></div>';
    }).join("") + '</div>';
  }
  function home() {
    var L = lang(D.cur);
    var h = '<div class="pagehead"><h2>Sprachen</h2><div class="sub">Vokabeln lernen mit Wiederholung im richtigen Abstand.</div></div>';
    h += langPills();
    if (ui.addLang) h += addLangForm();
    if (!L) return h + '<div class="empty">Leg oben eine Sprache an.</div>';
    var s = stats(L.id), r = dayGet(today()), done = r ? r.r : 0, todo = s.due + s.newLeft, st = streak();
    var pct = Math.min(100, Math.round(done / D.goal * 100));
    h += '<section class="card lg-today"><div class="lg-th"><h3>' + esc(L.n) + ' heute</h3><span class="lg-streak">' + (st ? st + (st === 1 ? " Tag" : " Tage") + " in Folge" : "Heute starten") + '</span></div>';
    h += '<div class="stats lg-stats"><div class="stat"><b>' + s.due + '</b><span>fällig</span></div><div class="stat"><b>' + s.newLeft + '</b><span>neu heute</span></div><div class="stat"><b>' + s.sure + '</b><span>sicher</span></div></div>';
    h += '<div class="lg-goal"><div class="lg-gl"><span>Tagesziel: ' + done + ' von ' + D.goal + ' Karten</span><span>' + pct + ' %</span></div><div class="t-bar lg-gbar"><div style="width:' + pct + '%"></div></div></div>';
    if (todo) h += '<button class="startbtn lg-go" data-lga="start">Lernen · ' + todo + (todo === 1 ? " Karte" : " Karten") + '</button>';
    else h += '<div class="lg-fin"><b>Für heute alles erledigt.</b><span>' + (s.nw ? "Du kannst zusätzliche neue Karten lernen." : "Leg neue Karten an oder füge eine Liste ein.") + '</span></div>' +
      (s.nw ? '<button class="sbtn wide" data-lga="more">10 weitere neue Karten</button>' : '');
    h += '<div class="lg-dir" role="group" aria-label="Abfragerichtung">' + [["fb", esc(L.n) + " → Deutsch"], ["bf", "Deutsch → " + esc(L.n)], ["mix", "Gemischt"]].map(function (d) {
      return '<button class="pill" data-lgdir="' + d[0] + '" aria-pressed="' + (D.dir === d[0]) + '">' + d[1] + '</button>';
    }).join("") + '</div></section>';

    h += '<h3 class="sec2">Letzte 7 Tage</h3><div class="card">' + bars() + '</div>';

    h += '<div class="jtop lg-dh"><h3 class="sec2">Stapel</h3><button class="startbtn jadd" data-lga="new">+ Karte</button></div><div class="card lg-decks">';
    var dks = D.decks.filter(function (d) { return d.l === L.id; });
    if (!dks.length) h += '<p class="sub">Noch keine Stapel. Leg eine Karte an oder füge eine Liste ein.</p>';
    dks.forEach(function (d) {
      var cs = D.cards.filter(function (c) { return c.dk === d.id; }), nn = 0, sure = 0, lr = 0;
      cs.forEach(function (c) { if (typeof c.due !== "number") nn++; else if (c.iv >= 21) sure++; else lr++; });
      var tot = cs.length || 1;
      h += '<div class="lg-deck' + (d.on ? '' : ' off') + '"><button class="lg-dn" data-lgdeck="' + esc(d.id) + '"><b>' + esc(d.n) + '</b><span class="as">' + cs.length + ' Karten · ' + nn + ' neu · ' + lr + ' am Lernen · ' + sure + ' sicher</span>' +
        '<span class="lg-prog"><i class="p-sure" style="width:' + (sure / tot * 100) + '%"></i><i class="p-lrn" style="width:' + (lr / tot * 100) + '%"></i></span></button>' +
        '<button class="lg-tog" data-lgon="' + esc(d.id) + '" aria-pressed="' + d.on + '" aria-label="' + esc(d.n) + (d.on ? ' pausieren' : ' aktivieren') + '">' + (d.on ? 'aktiv' : 'Pause') + '</button></div>';
    });
    h += '</div>';
    h += '<div class="qbtns lg-acts"><button class="sbtn" data-lga="import">Liste einfügen</button><button class="sbtn" data-lgdeck="">Alle Karten</button><button class="sbtn" data-lga="coach">Mit dem Coach üben</button></div>';

    h += '<h3 class="sec2">Einstellungen</h3><div class="card lg-set">' +
      '<div class="sh-row"><label>Neue Karten pro Tag (' + esc(L.n) + ')<input id="lgNew" type="number" min="0" max="100" inputmode="numeric" value="' + L.nw + '"></label>' +
      '<label>Tagesziel (alle Sprachen)<input id="lgGoal" type="number" min="5" max="500" inputmode="numeric" value="' + D.goal + '"></label></div>' +
      '<div class="sh-row"><label>Vorlesen auf<select id="lgTts">' + TTS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === L.tts ? ' selected' : '') + '>' + x[1] + (x[0] ? ' (' + x[0] + ')' : '') + '</option>'; }).join("") + '</select></label>' +
      '<label class="ck2 lg-auto"><input type="checkbox" id="lgAuto"' + (D.auto ? ' checked' : '') + '> Automatisch vorlesen</label></div>' +
      '<div class="sh-btns"><button class="link danger" data-lga="dellang">' + (ui.arm === "dellang" ? 'Wirklich „' + esc(L.n) + '“ mit allen Karten löschen?' : 'Sprache „' + esc(L.n) + '“ löschen') + '</button></div></div>';
    return h;
  }
  function addLangForm() {
    return '<div class="card lg-add"><h3>Neue Sprache</h3><div class="sh-row"><label>Name<input id="lgLN" type="text" maxlength="30" placeholder="z. B. Spanisch" autocomplete="off"></label>' +
      '<label>Vorlesen auf<select id="lgLT">' + TTS.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join("") + '</select></label></div>' +
      '<div class="sh-msg" id="lgLMsg" role="status"></div><div class="sh-btns"><button class="startbtn" data-lga="savelang">Anlegen</button><button class="link" data-lga="cancellang">Abbrechen</button></div></div>';
  }
  function learn() {
    var c = curCard(), L = lang(S.l);
    var h = '<div class="lg-lhead"><button class="link" data-lga="home">← Sprachen</button><span class="prog2">' + (c ? (S.q.length - S.i) + ' übrig' : '') + '</span></div>';
    if (!c) {
      var pct = S.done ? Math.round(S.ok / S.done * 100) : 0, s = stats(S.l);
      h += '<div class="card lg-done"><h3>Geschafft!</h3><p>' + S.done + (S.done === 1 ? ' Karte' : ' Karten') + ' gelernt, ' + pct + ' % auf Anhieb gewusst.</p>' +
        '<p class="sub">' + (streak() > 1 ? streak() + ' Tage in Folge. ' : '') + 'Morgen sind ' + countDue(S.l, today() + 1) + ' Karten fällig.</p>' +
        '<div class="sh-btns">' + (s.nw ? '<button class="startbtn" data-lga="more">10 weitere neue Karten</button>' : '') + '<button class="link" data-lga="home">Zurück zur Übersicht</button></div></div>';
      return h;
    }
    var dk = deck(c.dk), isNew = typeof c.due !== "number";
    var front = S.fb ? c.f : c.b, back = S.fb ? c.b : c.f, cjk = /[぀-ヿ一-鿿]/;
    h += '<div class="card lg-card' + (S.show ? ' shown' : '') + '">' +
      '<div class="lg-ctop"><span class="chip t-lang">' + esc(dk ? dk.n : "") + '</span>' + (isNew ? '<span class="chip lg-new">neu</span>' : '') +
      ((L && L.tts && (S.fb || S.show)) ? '<button class="lg-spk" data-lga="speak" aria-label="Vorlesen">' + ICON_SPK + '</button>' : '') + '</div>' +
      '<div class="lg-front' + (cjk.test(front) ? ' cjk' : '') + (front.length > 24 ? ' long' : '') + '">' + esc(front) + '</div>' +
      '<div class="lg-hint">' + (S.fb ? esc(L ? L.n : "") + ' → Deutsch' : 'Deutsch → ' + esc(L ? L.n : "")) + '</div>';
    if (S.show) {
      h += '<div class="lg-back' + (cjk.test(back) ? ' cjk' : '') + '">' + esc(back) + '</div>' + (c.x ? '<div class="lg-note">' + esc(c.x) + '</div>' : '');
    }
    h += '</div>';
    if (!S.show) h += '<button class="startbtn lg-reveal" data-lga="show">Antwort zeigen</button>';
    else {
      h += '<div class="lg-rate">' + [[1, "Nochmal"], [2, "Schwer"], [3, "Gut"], [4, "Leicht"]].map(function (g) {
        var d = preview(c, g[0]);
        return '<button class="lg-r r' + g[0] + '" data-lgr="' + g[0] + '"><b>' + g[1] + '</b><span>' + (d === 0 ? (g[0] === 1 ? "gleich nochmal" : "später heute") : fmtIv(d)) + '</span></button>';
      }).join("") + '</div>';
    }
    h += '<div class="lg-foot"><button class="link" data-lgedit="' + esc(c.id) + '">Karte bearbeiten</button></div>';
    return h;
  }
  function countDue(l, t) { return D.cards.filter(function (c) { var d = deck(c.dk); return c.l === l && d && d.on && typeof c.due === "number" && c.due <= t; }).length; }
  function list() {
    var L = lang(D.cur), q = ui.q.toLowerCase(), t = today();
    var dks = D.decks.filter(function (d) { return d.l === D.cur; });
    var h = '<div class="lg-lhead"><button class="link" data-lga="home">← Sprachen</button><button class="startbtn jadd" data-lga="new">+ Karte</button></div>';
    h += '<div class="pagehead"><h2>' + esc(ui.deck ? (deck(ui.deck) || {}).n || "Karten" : "Alle Karten") + '</h2><div class="sub">' + esc(L ? L.n : "") + '</div></div>';
    h += '<div class="pills"><button class="pill" data-lgdeck="" aria-pressed="' + (!ui.deck) + '">Alle</button>' + dks.map(function (d) { return '<button class="pill" data-lgdeck="' + esc(d.id) + '" aria-pressed="' + (ui.deck === d.id) + '">' + esc(d.n) + '</button>'; }).join("") + '</div>';
    h += '<input id="lgQ" class="dinput" type="search" placeholder="Suchen …" value="' + esc(ui.q) + '" autocomplete="off">';
    h += '<div class="card lg-list" id="lgList">' + rows(q, t) + '</div>';
    if (ui.deck) {
      var dk = deck(ui.deck);
      if (dk) h += '<div class="card lg-set"><h3>Stapel</h3><div class="ivsave"><input id="lgDN" type="text" maxlength="40" value="' + esc(dk.n) + '" aria-label="Name des Stapels"><button class="sbtn" data-lga="renamedeck">Umbenennen</button></div>' +
        '<div class="sh-btns"><button class="link" data-lga="resetdeck">' + (ui.arm === "resetdeck" ? 'Wirklich alles als neu markieren?' : 'Lernstand zurücksetzen') + '</button>' +
        '<button class="link danger" data-lga="deldeck">' + (ui.arm === "deldeck" ? 'Wirklich mit allen Karten löschen?' : 'Stapel löschen') + '</button></div></div>';
    }
    return h;
  }
  function rows(q, t) {
    var cs = D.cards.filter(function (c) {
      return c.l === D.cur && (!ui.deck || c.dk === ui.deck) && (!q || (c.f + " " + c.b + " " + c.x).toLowerCase().indexOf(q) >= 0);
    });
    if (!cs.length) return '<p class="sub">Keine Karten gefunden.</p>';
    var more = cs.length > 300; cs = cs.slice(0, 300);
    return cs.map(function (c) {
      var st = typeof c.due !== "number" ? "neu" : (c.due <= t ? "fällig" : "in " + fmtIv(c.due - t));
      return '<button class="act lg-row" data-lgedit="' + esc(c.id) + '"><span class="adot ' + (typeof c.due !== "number" ? 'c-rest' : c.iv >= 21 ? 'c-lauf' : 'c-lang') + '"></span><span class="at"><b>' + esc(c.f) + '</b><span class="as">' + esc(c.b) + (c.x ? ' · ' + esc(c.x) : '') + '</span></span><span class="as lg-st">' + st + '</span></button>';
    }).join("") + (more ? '<p class="sub">Nur die ersten 300. Such genauer.</p>' : '');
  }
  function deckSelect(id, sel, l) {
    return '<select id="' + id + '">' + D.decks.filter(function (d) { return d.l === l; }).map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === sel ? ' selected' : '') + '>' + esc(d.n) + '</option>'; }).join("") + '<option value="__new"' + (!sel ? ' selected' : '') + '>+ Neuer Stapel</option></select>';
  }
  function edit() {
    var e = ui.edit, L = lang(e.l);
    var h = '<div class="lg-lhead"><button class="link" data-lga="back">← Zurück</button></div>';
    h += '<div class="card lg-edit"><h3>' + (e.id ? 'Karte bearbeiten' : 'Neue Karte') + '</h3>' +
      '<label class="nlabel" for="lgF">' + esc(L ? L.n : "Fremdsprache") + '</label><input id="lgF" class="dinput" type="text" maxlength="200" value="' + esc(e.f) + '" autocomplete="off" lang="' + esc(L && L.tts ? L.tts : "") + '">' +
      '<label class="nlabel" for="lgB">Deutsch</label><input id="lgB" class="dinput" type="text" maxlength="200" value="' + esc(e.b) + '" autocomplete="off">' +
      '<label class="nlabel" for="lgX">Notiz oder Umschrift <span class="sub">optional</span></label><input id="lgX" class="dinput" type="text" maxlength="200" value="' + esc(e.x) + '" autocomplete="off">' +
      '<div class="sh-row"><label>Stapel' + deckSelect("lgDk", e.dk, e.l) + '</label><label id="lgDkNRow"' + (e.dk ? ' hidden' : '') + '>Name des neuen Stapels<input id="lgDkN" type="text" maxlength="40" placeholder="z. B. Essen" autocomplete="off"></label></div>' +
      '<div class="sh-msg" id="lgMsg" role="status"></div>' +
      '<div class="sh-btns"><button class="startbtn" data-lga="savecard">Speichern</button>' + (e.id ? '' : '<button class="sbtn" data-lga="savenext">Speichern und nächste</button>') + '<button class="link" data-lga="back">Abbrechen</button>' +
      (e.id ? '<button class="link danger" data-lga="delcard">' + (ui.arm === "delcard" ? 'Wirklich löschen?' : 'Löschen') + '</button>' : '') + '</div></div>';
    return h;
  }
  function importView() {
    var L = lang(D.cur), m = ui.imp || {};
    var h = '<div class="lg-lhead"><button class="link" data-lga="home">← Sprachen</button></div>';
    h += '<div class="card lg-edit"><h3>Liste einfügen</h3><p class="sub">Eine Karte pro Zeile: <b>' + esc(L ? L.n : "Fremdwort") + ' ; Deutsch ; Notiz</b>. Statt Semikolon gehen auch Tab, „=“ oder „ - “. Die Notiz ist optional. So kannst du Listen aus Anki, Notizen oder vom Coach übernehmen.</p>' +
      '<textarea class="note lg-imp" id="lgImp" placeholder="καλημέρα ; Guten Morgen ; kaliméra&#10;νερό ; Wasser">' + esc(m.text || "") + '</textarea>' +
      '<div class="sh-row"><label>In Stapel' + deckSelect("lgDk", m.dk || "", D.cur) + '</label><label id="lgDkNRow"' + (m.dk ? ' hidden' : '') + '>Name des neuen Stapels<input id="lgDkN" type="text" maxlength="40" value="' + esc(m.dn || "") + '" placeholder="z. B. Lektion 1" autocomplete="off"></label></div>' +
      '<div class="sh-msg lg-cnt" id="lgMsg" role="status">' + parseCount(m.text || "") + '</div>' +
      '<div class="sh-btns"><button class="startbtn" data-lga="doimport">Karten anlegen</button><button class="link" data-lga="home">Abbrechen</button></div></div>';
    return h;
  }
  function parseLines(text) {
    return String(text || "").split(/\r?\n/).map(function (ln) {
      ln = ln.trim(); if (!ln) return null;
      var p = ln.indexOf("\t") >= 0 ? ln.split("\t") : ln.indexOf(";") >= 0 ? ln.split(";") : ln.indexOf("=") >= 0 ? ln.split("=") : ln.split(/\s[-–—]\s/);
      p = p.map(function (x) { return x.trim(); });
      if (p.length < 2 || !p[0] || !p[1]) return null;
      return { f: p[0].slice(0, 200), b: p[1].slice(0, 200), x: p.slice(2).join(" · ").slice(0, 200) };
    }).filter(Boolean);
  }
  function parseCount(text) {
    if (!String(text).trim()) return "";
    var n = parseLines(text).length, all = String(text).split(/\r?\n/).filter(function (x) { return x.trim(); }).length;
    return n + (n === 1 ? " Karte" : " Karten") + " erkannt" + (all > n ? ", " + (all - n) + " Zeilen ohne Trenner werden übersprungen." : ".");
  }

  var root = null;
  function inner() {
    load();
    if (ui.page === "learn" && S) return learn();
    if (ui.page === "list") return list();
    if (ui.page === "edit" && ui.edit) return edit();
    if (ui.page === "import") return importView();
    ui.page = "home"; return home();
  }
  function draw() { root = document.getElementById("lgView"); if (root) root.innerHTML = inner(); }
  function go(p) { ui.page = p; ui.arm = ""; draw(); window.scrollTo(0, 0); }

  /* ---------- Aktionen ---------- */
  function ensureDeck(l, sel, name) {
    if (sel && sel !== "__new" && deck(sel)) return sel;
    name = str(name, 40); if (!name) return null;
    var ex = D.decks.filter(function (d) { return d.l === l && d.n.toLowerCase() === name.toLowerCase(); })[0];
    if (ex) return ex.id;
    var d = { id: uid("d"), l: l, n: name, on: true }; D.decks.push(d); return d.id;
  }
  function addCards(l, dk, arr) {
    var known = {}; D.cards.forEach(function (c) { if (c.l === l) known[c.f.toLowerCase() + "|" + c.b.toLowerCase()] = 1; });
    var n = 0, dup = 0, base = D.cards.length;
    arr.forEach(function (c) {
      if (D.cards.length >= MAX_CARDS) return;
      var k = c.f.toLowerCase() + "|" + c.b.toLowerCase(); if (known[k]) { dup++; return; } known[k] = 1;
      D.cards.push({ id: uid("c"), l: l, dk: dk, f: c.f, b: c.b, x: c.x || "", o: base + n }); n++;
    });
    return { n: n, dup: dup };
  }
  function readEdit() {
    return { f: str((document.getElementById("lgF") || {}).value, 200), b: str((document.getElementById("lgB") || {}).value, 200), x: str((document.getElementById("lgX") || {}).value, 200),
      dk: (document.getElementById("lgDk") || {}).value, dn: (document.getElementById("lgDkN") || {}).value };
  }
  function saveCard(next) {
    var e = ui.edit, v = readEdit(), msg = document.getElementById("lgMsg");
    if (!v.f || !v.b) { msg.textContent = "Fülle beide Seiten aus."; return; }
    var dk = ensureDeck(e.l, v.dk, v.dn); if (!dk) { msg.textContent = "Gib dem neuen Stapel einen Namen."; return; }
    if (e.id) {
      var c = D.cards.filter(function (x) { return x.id === e.id; })[0];
      if (c) { c.f = v.f; c.b = v.b; c.x = v.x; c.dk = dk; c.l = deck(dk).l; }
      save(); say("Karte gespeichert.");
    } else {
      var r = addCards(e.l, dk, [{ f: v.f, b: v.b, x: v.x }]); save();
      if (!r.n) { msg.textContent = r.dup ? "Diese Karte gibt es schon." : "Es sind schon " + MAX_CARDS + " Karten angelegt."; return; }
      say("Karte „" + v.f + "“ angelegt.");
      if (next) { ui.edit = { l: e.l, dk: dk, f: "", b: "", x: "" }; draw(); var f = document.getElementById("lgF"); if (f) f.focus(); return; }
    }
    back();
  }
  function back() { var p = ui.ret || "home"; ui.edit = null; ui.ret = null; if (p === "learn" && !S) p = "home"; go(p); }
  function openEdit(id) {
    var c = D.cards.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    ui.ret = ui.page === "edit" ? ui.ret : ui.page; ui.edit = { id: c.id, l: c.l, dk: c.dk, f: c.f, b: c.b, x: c.x }; go("edit");
  }
  function act(a, t) {
    var L = lang(D.cur);
    if (a === "start") { if (L) startSession(L.id, 0); return; }
    if (a === "more") { if (L || S) startSession(S ? S.l : L.id, 10); return; }
    if (a === "home") { S = null; ui.imp = null; go("home"); return; }
    if (a === "back") { back(); return; }
    if (a === "show") { if (S) { S.show = true; draw(); if (D.auto && !S.fb) speakCur(); } return; }
    if (a === "speak") { var c0 = curCard(), L0 = c0 && lang(c0.l); if (c0 && L0 && !speak(c0.f, L0.tts)) say("Vorlesen geht auf diesem Gerät nicht."); return; }
    if (a === "new") { if (!L) return; ui.ret = ui.page; ui.edit = { l: L.id, dk: ui.deck && deck(ui.deck) ? ui.deck : ((D.decks.filter(function (d) { return d.l === L.id; })[0] || {}).id || ""), f: "", b: "", x: "" }; go("edit"); var f = document.getElementById("lgF"); if (f) f.focus(); return; }
    if (a === "savecard") { saveCard(false); return; }
    if (a === "savenext") { saveCard(true); return; }
    if (a === "delcard") {
      if (ui.arm !== "delcard") { ui.arm = "delcard"; t.textContent = "Wirklich löschen?"; return; }
      var id = ui.edit && ui.edit.id; D.cards = D.cards.filter(function (c) { return c.id !== id; });
      if (S) S.q = S.q.filter(function (x) { return x !== id; });
      save(); say("Karte gelöscht."); back(); return;
    }
    if (a === "import") { ui.imp = { text: "", dk: (D.decks.filter(function (d) { return d.l === D.cur; })[0] || {}).id || "" }; go("import"); return; }
    if (a === "doimport") {
      var txt = (document.getElementById("lgImp") || {}).value || "", cs = parseLines(txt), msg = document.getElementById("lgMsg");
      if (!cs.length) { msg.textContent = "Keine Karten erkannt. Trenne Fremdwort und Deutsch mit Semikolon."; return; }
      var dk = ensureDeck(D.cur, (document.getElementById("lgDk") || {}).value, (document.getElementById("lgDkN") || {}).value);
      if (!dk) { msg.textContent = "Gib dem neuen Stapel einen Namen."; return; }
      var r = addCards(D.cur, dk, cs); save();
      say(r.n + (r.n === 1 ? " Karte" : " Karten") + " angelegt" + (r.dup ? ", " + r.dup + " doppelte übersprungen" : "") + ".");
      ui.imp = null; ui.deck = dk; go("list"); return;
    }
    if (a === "coach") {
      var s = L ? stats(L.id) : null;
      var text = "Übe mit mir " + (L ? L.n : "die Sprache") + ": ein kurzes, einfaches Gespräch auf meinem Niveau über mein Training und meinen Tag. Korrigiere meine Fehler kurz und gib die Übersetzung in Klammern.";
      if (window.TPCOACH && window.TPCOACH.ask) window.TPCOACH.ask(text); else say("Der Coach ist nicht verfügbar.");
      return;
    }
    if (a === "addlang") { ui.addLang = !ui.addLang; draw(); var n = document.getElementById("lgLN"); if (n) n.focus(); return; }
    if (a === "cancellang") { ui.addLang = false; draw(); return; }
    if (a === "savelang") {
      var nm = str((document.getElementById("lgLN") || {}).value, 30), code = (document.getElementById("lgLT") || {}).value || "";
      if (!nm) { document.getElementById("lgLMsg").textContent = "Gib der Sprache einen Namen."; return; }
      if (D.langs.some(function (l) { return l.n.toLowerCase() === nm.toLowerCase(); })) { document.getElementById("lgLMsg").textContent = "Diese Sprache gibt es schon."; return; }
      var nl = { id: uid("l"), n: nm, tts: code, nw: 10 }; D.langs.push(nl); D.decks.push({ id: uid("d"), l: nl.id, n: "Meine Wörter", on: true });
      D.cur = nl.id; ui.addLang = false; save(); say("Sprache „" + nm + "“ angelegt. Füge jetzt Karten hinzu."); draw(); return;
    }
    if (a === "dellang") {
      if (!L) return;
      if (ui.arm !== "dellang") { ui.arm = "dellang"; draw(); return; }
      var lid = L.id; D.langs = D.langs.filter(function (l) { return l.id !== lid; }); D.decks = D.decks.filter(function (d) { return d.l !== lid; }); D.cards = D.cards.filter(function (c) { return c.l !== lid; });
      D.cur = D.langs.length ? D.langs[0].id : ""; ui.arm = ""; save(); say("Sprache „" + L.n + "“ gelöscht."); draw(); return;
    }
    if (a === "renamedeck") { var d1 = deck(ui.deck), nn = str((document.getElementById("lgDN") || {}).value, 40); if (d1 && nn) { d1.n = nn; save(); say("Stapel umbenannt."); draw(); } return; }
    if (a === "resetdeck") {
      if (ui.arm !== "resetdeck") { ui.arm = "resetdeck"; draw(); return; }
      D.cards.forEach(function (c) { if (c.dk === ui.deck) { delete c.due; delete c.iv; delete c.ef; delete c.n; delete c.lp; delete c.s0; } });
      ui.arm = ""; save(); say("Lernstand zurückgesetzt."); draw(); return;
    }
    if (a === "deldeck") {
      if (ui.arm !== "deldeck") { ui.arm = "deldeck"; draw(); return; }
      var did = ui.deck, dn = (deck(did) || {}).n; D.decks = D.decks.filter(function (d) { return d.id !== did; }); D.cards = D.cards.filter(function (c) { return c.dk !== did; });
      ui.deck = ""; ui.arm = ""; save(); say("Stapel „" + dn + "“ gelöscht."); go("home"); return;
    }
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-lga],[data-lgl],[data-lgdir],[data-lgr],[data-lgdeck],[data-lgon],[data-lgedit]");
    if (!t || !document.getElementById("lgView") || !document.getElementById("lgView").contains(t)) return;
    load();
    if (t.hasAttribute("data-lga")) { act(t.getAttribute("data-lga"), t); return; }
    if (t.hasAttribute("data-lgl")) { var id = t.getAttribute("data-lgl"); if (lang(id)) { D.cur = id; ui.arm = ""; ui.deck = ""; save(); draw(); } return; }
    if (t.hasAttribute("data-lgdir")) { D.dir = t.getAttribute("data-lgdir"); save(); draw(); return; }
    if (t.hasAttribute("data-lgr")) { rate(parseInt(t.getAttribute("data-lgr"), 10)); return; }
    if (t.hasAttribute("data-lgdeck")) { ui.deck = t.getAttribute("data-lgdeck"); ui.q = ""; go("list"); return; }
    if (t.hasAttribute("data-lgon")) { var d = deck(t.getAttribute("data-lgon")); if (d) { d.on = !d.on; save(); say(d.on ? "„" + d.n + "“ ist wieder aktiv." : "„" + d.n + "“ pausiert: keine neuen Karten und Wiederholungen."); draw(); } return; }
    if (t.hasAttribute("data-lgedit")) { openEdit(t.getAttribute("data-lgedit")); return; }
  });
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t || !t.id || !document.getElementById("lgView")) return;
    if (t.id === "lgQ") { ui.q = t.value; var el = document.getElementById("lgList"); if (el) el.innerHTML = rows(ui.q.toLowerCase(), today()); return; }
    if (t.id === "lgImp") { if (ui.imp) ui.imp.text = t.value; var m = document.getElementById("lgMsg"); if (m) m.textContent = parseCount(t.value); return; }
    if (t.id === "lgDkN" && ui.imp) { ui.imp.dn = t.value; return; }
  });
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t || !t.id || !document.getElementById("lgView")) return;
    load(); var L = lang(D.cur);
    if (t.id === "lgDk") { var r = document.getElementById("lgDkNRow"); if (r) r.hidden = t.value !== "__new"; if (ui.imp) ui.imp.dk = t.value === "__new" ? "" : t.value; return; }
    if (t.id === "lgNew" && L) { L.nw = clamp(t.value, 0, 100, L.nw); save(); draw(); return; }
    if (t.id === "lgGoal") { D.goal = clamp(t.value, 5, 500, D.goal); save(); draw(); return; }
    if (t.id === "lgTts" && L) { L.tts = t.value; save(); if (t.value) speak(t.value.indexOf("ja") === 0 ? "こんにちは" : t.value.indexOf("el") === 0 ? "Γεια σου" : "Hello", t.value); return; }
    if (t.id === "lgAuto") { D.auto = t.checked; save(); return; }
  });
  document.addEventListener("keydown", function (e) {
    if (!S || ui.page !== "learn" || !document.getElementById("lgView")) return;
    var tg = e.target && e.target.tagName; if (tg === "INPUT" || tg === "TEXTAREA" || tg === "SELECT") return;
    if (e.key === " " || e.key === "Enter") { if (!S.show) { e.preventDefault(); act("show"); } return; }
    if (S.show && /^[1-4]$/.test(e.key)) { e.preventDefault(); rate(+e.key); }
  });
  /* Zurück-Taste (Android): zuerst innerhalb der Sprachen zurück */
  window.addEventListener("tp-back", function (e) {
    if (e.defaultPrevented || !document.getElementById("lgView")) return;
    var cp = document.getElementById("cpanel"), sh = document.getElementById("sheet"), ai = document.querySelector(".ai-open");
    if ((cp && !cp.hidden) || (sh && !sh.hidden) || ai) return;
    if (ui.page === "edit") { e.preventDefault(); e.stopImmediatePropagation(); back(); }
    else if (ui.page !== "home") { e.preventDefault(); e.stopImmediatePropagation(); S = null; ui.imp = null; go("home"); }
  }, true);

  /* ---------- Stil ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".lg-pills .pill{display:inline-flex;align-items:center;gap:6px}.lg-n{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--lang);color:var(--surface);font-size:12px;font-weight:700}" +
    ".pill[aria-pressed=\"true\"] .lg-n{background:var(--bg);color:var(--fg)}" +
    ".lg-th{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:10px}.lg-streak{font-size:13px;font-weight:600;color:var(--lang)}" +
    ".lg-stats{margin-bottom:10px}.lg-stats .stat{background:var(--bg);box-shadow:none}html.pop .lg-stats .stat{border-width:2px;box-shadow:none}" +
    ".lg-gl{display:flex;justify-content:space-between;font-size:13px;color:var(--muted)}.lg-gbar{margin:6px 0 12px}.lg-gbar div{background:var(--lang)}" +
    ".lg-go,.lg-reveal{width:100%;min-height:52px;font-size:17px;background:var(--lang);color:var(--surface)}" +
    ".lg-fin{display:grid;gap:2px;background:var(--lang-t);border-radius:10px;padding:10px 12px;margin-bottom:6px}.lg-fin b{color:var(--lang)}.lg-fin span{font-size:14px;color:var(--muted)}" +
    ".lg-dir{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.lg-dir .pill{min-height:36px;font-size:13px}" +
    ".lg-bars{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;align-items:end;height:110px}" +
    ".lg-b{display:grid;grid-template-rows:16px minmax(0,1fr) 16px;height:100%;text-align:center;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}" +
    ".lg-b .wbb{position:relative;display:block;background:color-mix(in srgb,var(--fg) 6%,transparent);border-radius:6px;overflow:hidden}" +
    ".lg-b .wbb i{position:absolute;left:0;right:0;bottom:0;background:var(--lang);border-radius:6px 6px 0 0}.lg-b.now .wbl,.lg-b.now .wbv{color:var(--fg);font-weight:600}" +
    ".lg-dh{margin-top:6px}.lg-dh .sec2{margin:0}" +
    ".lg-decks{padding-top:4px;padding-bottom:4px}.lg-deck{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}" +
    ".lg-deck:first-child{border-top:0}.lg-deck.off .lg-dn{opacity:.55}" +
    ".lg-dn{display:grid;gap:2px;text-align:left;background:none;border:0;padding:0;color:inherit;font:inherit;min-width:0}.lg-dn .as{font-size:13px;color:var(--muted)}" +
    ".lg-prog{display:flex;height:6px;border-radius:3px;background:var(--rest-t);overflow:hidden;margin-top:4px}.lg-prog i{display:block;height:100%}.p-sure{background:var(--lauf)}.p-lrn{background:var(--lang)}" +
    ".lg-tog{min-height:36px;min-width:64px;padding:0 10px;border-radius:18px;border:1.5px solid var(--lang);background:var(--lang-t);color:var(--lang);font-size:13px;font-weight:600}" +
    ".lg-tog[aria-pressed=\"false\"]{background:transparent;border-color:var(--line);color:var(--muted)}" +
    ".lg-acts{margin:12px 0 4px}.lg-set select,.lg-add select{width:100%;height:44px;padding:0 8px;font-size:16px;background:var(--bg);border:1px solid var(--line);border-radius:8px;color:var(--fg)}" +
    ".lg-auto{align-self:end;min-height:44px}.lg-set .sh-btns{margin-top:6px}" +
    ".lg-lhead{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:2px 0 10px}" +
    ".lg-card{min-height:240px;display:flex;flex-direction:column;align-items:center;text-align:center;padding:14px 16px 20px}" +
    ".lg-ctop{display:flex;gap:6px;align-items:center;align-self:stretch;min-height:40px}.lg-new{background:var(--race-t);color:var(--race)}" +
    ".lg-spk{margin-left:auto;width:44px;height:44px;border-radius:50%;border:1.5px solid var(--lang);background:var(--lang-t);color:var(--lang);display:grid;place-items:center;padding:0}" +
    ".lg-spk svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}" +
    ".lg-front{font-family:var(--display);font-weight:700;font-size:40px;line-height:1.15;margin:26px 0 6px;overflow-wrap:anywhere}.lg-front.cjk{font-size:56px;font-weight:500}.lg-front.long{font-size:28px}" +
    ".lg-hint{font-size:13px;color:var(--muted)}" +
    ".lg-back{font-size:26px;font-weight:600;color:var(--lang);margin-top:18px;padding-top:16px;border-top:1px dashed var(--line);align-self:stretch;overflow-wrap:anywhere}.lg-back.cjk{font-size:40px}" +
    ".lg-note{font-size:16px;color:var(--muted);margin-top:6px;overflow-wrap:anywhere}" +
    ".lg-reveal{margin-top:12px}" +
    ".lg-rate{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:12px}" +
    ".lg-r{display:grid;gap:2px;justify-items:center;min-height:60px;padding:6px 2px;border-radius:12px;border:1.5px solid var(--line);background:var(--surface);color:var(--fg)}" +
    ".lg-r b{font-size:15px}.lg-r span{font-size:12px;color:var(--muted)}" +
    ".lg-r.r1{border-color:var(--race);color:var(--race)}.lg-r.r2{border-color:var(--kraft);color:var(--kraft)}.lg-r.r3{border-color:var(--lauf);background:var(--lauf);color:var(--surface)}.lg-r.r3 span{color:inherit;opacity:.85}.lg-r.r4{border-color:var(--lang);color:var(--lang)}" +
    "html.pop .lg-r{border:2px solid var(--ink);box-shadow:2px 2px 0 var(--ink)}" +
    ".lg-foot{margin-top:10px;text-align:center}.lg-done h3{font-size:26px}" +
    ".lg-row .lg-st{white-space:nowrap;font-size:12px}.lg-list{padding-top:4px;padding-bottom:4px}.lg-list .act:first-child{border-top:0}" +
    ".lg-edit .dinput{margin-bottom:10px}.lg-imp{min-height:180px;font-size:15px;margin:8px 0}.lg-cnt{color:var(--muted)}" +
    ".lg-add{margin-bottom:12px}";
  document.head.appendChild(css);

  /* ---------- Schnittstelle ---------- */
  window.TPLANG = {
    view: function () { if (ui.page === "learn" && !S) ui.page = "home"; return '<div id="lgView">' + inner() + '</div>'; },
    /* Kurzinfo für Plan, Startseite und Coach */
    due: function () { load(); var n = 0; D.langs.forEach(function (l) { var s = stats(l.id); n += s.due + s.newLeft; }); return n; },
    summary: function () {
      load(); var r = dayGet(today());
      return { heuteGelernt: r ? r.r : 0, tagesziel: D.goal, tageInFolge: streak(), sprachen: D.langs.map(function (l) {
        var s = stats(l.id); return { sprache: l.n, faellig: s.due, neuHeute: s.newLeft, karten: s.tot, sicher: s.sure, stapel: D.decks.filter(function (d) { return d.l === l.id; }).map(function (d) { return d.n + (d.on ? "" : " (pausiert)"); }) };
      }) };
    },
    /* Karten vom Coach anlegen: {sprache, stapel, karten:[{fremd, deutsch, notiz}]} */
    addCards: function (o) {
      load(); o = o || {};
      var ln = str(o.sprache, 30); if (!ln) return { error: "Sprache fehlt." };
      var L = D.langs.filter(function (l) { return l.n.toLowerCase() === ln.toLowerCase(); })[0];
      if (!L) {
        var code = (TTS.filter(function (x) { return x[1].toLowerCase() === ln.toLowerCase(); })[0] || [""])[0];
        L = { id: uid("l"), n: ln, tts: code, nw: 10 }; D.langs.push(L);
      }
      var dk = ensureDeck(L.id, null, str(o.stapel, 40) || "Vom Coach");
      var cs = (Array.isArray(o.karten) ? o.karten : []).slice(0, 200).map(function (k) { return k && { f: str(k.fremd, 200), b: str(k.deutsch, 200), x: str(k.notiz, 200) }; }).filter(function (k) { return k && k.f && k.b; });
      if (!cs.length) return { error: "Keine gültigen Karten (fremd und deutsch sind Pflicht)." };
      var r = addCards(L.id, dk, cs); save(); D.cur = L.id;
      if (document.getElementById("lgView")) draw();
      return { sprache: L.n, stapel: deck(dk).n, angelegt: r.n, doppelt: r.dup };
    }
  };
})();
