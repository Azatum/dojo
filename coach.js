/*
 * KI-Coach: Chat mit Claude zum Planen von Training.
 *
 * Läuft komplett im Gerät: Die App ruft die Claude-API direkt mit dem eigenen
 * API-Schlüssel auf, den du im Bereich „Einstellungen“ der App einträgst. Der Schlüssel
 * bleibt nur auf diesem Gerät (localStorage „ai-key“, bewusst ohne „tp-“, damit er nicht
 * in der Datensicherung landet) und steht nirgends im Quelltext oder in der APK.
 *
 * Der Coach kennt die Übungsbibliothek und den aktuellen Stand (Plan-Woche, letzte
 * Workouts und Läufe, Kraftwerte, Health Connect, Fitnesstests, Judo-Einheiten) und kann
 * Workouts, Intervall-Vorlagen, Vokabeln und Judo-Einheiten anlegen, das GPS-Zieltempo setzen
 * und Plan-Änderungen vorschlagen (erst nach „Übernehmen“ geändert). Im Bereich Essen schlägt er Rezepte,
 * Einkaufsartikel, Ernährungsziele, Gewicht und Mahlzeiten vor, ebenfalls erst nach „Übernehmen“ gespeichert.
 * Die Schnittstelle zur App ist window.TP (am Ende von index.html).
 */
(function () {
  "use strict";

  var API = "https://api.anthropic.com/v1/messages";
  var API_VERSION = "2026-10-21";
  var MODELS = [
    { id: "claude-opus-5-5", n: "Claude Opus 5.5", d: "beste Planung (empfohlen)", fb: true },
    { id: "claude-sonnet-5-5", n: "Claude Sonnet 5.5", d: "schnell und günstiger", fb: true },
    { id: "claude-haiku-5-5", n: "Claude Haiku 5.5", d: "am günstigsten, für kurze Fragen", fb: false }
  ];
  var KEY_LS = "ai-key", CHAT_LS = "ai-chat", CFG_LS = "tp-ai-cfg";
  var MAX_TOOL_ROUNDS = 6;
  var SUGGEST = [
    "Plane mir die nächste Woche: Judo Mo/Di/Do, sonst frei.",
    "Ich habe heute 30 Minuten und keine Geräte. Was soll ich machen?",
    "Erstelle mir ein Workout für Rumpf und Hüfte, ca. 20 Minuten.",
    "Ich bin müde und die Beine sind schwer. Passe meinen Plan an.",
    "Werte meine letzte Woche aus. Was sollte ich nächste Woche anders machen?",
    "Wie soll ich die Gewichte diese Woche steigern?",
    "Ich will meinen Plan anpassen. Was schlägst du vor?",
    "Leg mir 20 griechische Vokabeln rund ums Training als Karten an.",
    "Schlag mir ein eiweißreiches Abendessen vor, das zu meinen Allergien passt."
  ];

  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) {}
    return null;
  }
  /* Hat die Person einen Trainingsplan importiert, bekommt Claude ihn kurz beschrieben. */
  function planText() {
    var P = window.TPPLAN && window.TPPLAN.data && window.TPPLAN.data();
    if (!P) return "";
    return "Plan: In der App liegt ein importierter Trainingsplan „" + (P.name || "Trainingsplan") + "“ über " +
      P.wochen.length + " Wochen" + (P.ziel ? " mit dem Ziel " + P.ziel : "") + ". Er ist eine Startidee. " +
      "Richte dich nach dem, was die Person jetzt will, und schlage ruhig Abweichungen vom Plan vor, wenn sie besser passen. Erkläre kurz, warum.\n\n";
  }

  function cfg() {
    var c = {}; try { c = JSON.parse(ls(CFG_LS) || "{}") || {}; } catch (e) {}
    if (!MODELS.some(function (m) { return m.id === c.model; })) c.model = MODELS[0].id;
    if (typeof c.profile !== "string") c.profile = "";
    return c;
  }
  /* hc: Gesundheitsdaten aus Health Connect mitschicken (nur wenn ausdrücklich eingeschaltet). Unbekannte Felder bleiben. */
  function saveCfg(c) { var o = cfg(); Object.keys(c).forEach(function (k) { o[k] = c[k]; }); o.profile = String(o.profile || "").slice(0, 2000); o.hc = !!o.hc; o.t = Date.now(); ls(CFG_LS, JSON.stringify(o)); }
  function loadChat() {
    var c = null; try { c = JSON.parse(ls(CHAT_LS) || "null"); } catch (e) {}
    if (!c || !Array.isArray(c.msgs)) c = { msgs: [], res: {} };
    if (!c.res || typeof c.res !== "object") c.res = {};
    return c;
  }
  function saveChat() {
    var s = JSON.stringify(chat);
    if (s.length > 3e6) { warn = "Das Gespräch ist sehr lang. Starte bald ein neues (Knopf „Neu“)."; }
    try { localStorage.setItem(CHAT_LS, s); } catch (e) { warn = "Gespräch konnte nicht gespeichert werden (Speicher voll). Starte ein neues."; }
  }

  var chat = loadChat(), busy = false, live = null, warn = "", setWarn = "", abortCtl = null;

  /* ---------- Werkzeuge für Claude ---------- */
  var TOOLS = [
    {
      name: "workout_speichern",
      description: "Legt ein eigenes Workout in der App an (Reiter Workouts → Meine Workouts). Danach kann die Person es mit Timer und Sprachansage abspielen. Nur Übungs-IDs aus der Übungsbibliothek im Systemprompt verwenden. Nutze das Werkzeug, wenn die Person ein Workout haben will oder einem Vorschlag zustimmt; bei reinen Fragen erst beschreiben.",
      input_schema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Kurzer Name, max. 40 Zeichen, z. B. „Rumpf 20 · Zuhause“" },
          ablauf: { type: "string", enum: ["sets", "circuit"], description: "sets = alle Sätze einer Übung nacheinander; circuit = Zirkel, alle Übungen hintereinander, mehrere Runden" },
          runden: { type: "integer", description: "Nur bei circuit: Anzahl Runden (1–10)" },
          uebungen: {
            type: "array",
            description: "Übungen in Reihenfolge (max. 40)",
            items: {
              type: "object",
              properties: {
                id: { type: "string", description: "Übungs-ID aus der Bibliothek, z. B. k:goblet" },
                art: { type: "string", enum: ["reps", "time"], description: "reps = Wiederholungen, time = auf Zeit" },
                saetze: { type: "integer", description: "Sätze (nur bei ablauf sets), 1–20" },
                wdh: { type: "integer", description: "Wiederholungen bei art reps" },
                sekunden: { type: "integer", description: "Dauer in Sekunden bei art time (5–1800)" },
                pause: { type: "integer", description: "Pause nach jedem Satz in Sekunden (0–600)" },
                pro_seite: { type: "boolean", description: "true, wenn links und rechts getrennt" }
              },
              required: ["id"]
            }
          }
        },
        required: ["name", "ablauf", "uebungen"]
      }
    },
    {
      name: "intervall_speichern",
      description: "Speichert eine Intervall-Vorlage im Timer (z. B. Laufintervalle, Tabata, Steigerungen). Alle Zeiten in Sekunden.",
      input_schema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Name, max. 40 Zeichen" },
          vorbereitung: { type: "integer", description: "Vorlauf in Sekunden (0–600)" },
          belastung: { type: "integer", description: "Belastungsphase in Sekunden" },
          pause: { type: "integer", description: "Pause zwischen Runden in Sekunden" },
          runden: { type: "integer", description: "Runden pro Satz (1–99)" },
          saetze: { type: "integer", description: "Sätze (1–20)" },
          satzpause: { type: "integer", description: "Pause zwischen Sätzen in Sekunden" },
          abkuehlen: { type: "integer", description: "Abkühlen am Ende in Sekunden" },
          text_belastung: { type: "string", description: "Ansage für die Belastung, z. B. „Laufen“ (max. 30 Zeichen)" },
          text_pause: { type: "string", description: "Ansage für die Pause, z. B. „Gehen“ (max. 30 Zeichen)" }
        },
        required: ["name", "belastung", "runden"]
      }
    },
    {
      name: "vokabeln_speichern",
      description: "Legt Vokabelkarten im Vokabeltrainer der App an (Reiter Sprachen). Gibt es die Sprache noch nicht, wird sie angelegt. Doppelte Karten werden übersprungen. Nutze das Werkzeug, wenn die Person Vokabeln, Sätze oder Begriffe zum Lernen haben will.",
      input_schema: {
        type: "object",
        properties: {
          sprache: { type: "string", description: "Name der Sprache auf Deutsch, z. B. „Griechisch“ oder „Japanisch“" },
          stapel: { type: "string", description: "Name des Stapels, max. 40 Zeichen, z. B. „Training und Sport“" },
          karten: {
            type: "array",
            description: "Karten (max. 200)",
            items: {
              type: "object",
              properties: {
                fremd: { type: "string", description: "Wort oder Satz in der Fremdsprache, in ihrer Schrift (Griechisch mit Akzenten, Japanisch in Kana/Kanji)" },
                deutsch: { type: "string", description: "Deutsche Bedeutung" },
                notiz: { type: "string", description: "Optional: Umschrift/Aussprache, Lesung in Kana, Artikel oder kurze Erklärung" }
              },
              required: ["fremd", "deutsch"]
            }
          }
        },
        required: ["sprache", "karten"]
      }
    },
    {
      name: "plan_aendern",
      description: "Schlägt Änderungen am importierten Trainingsplan vor, z. B. bei Müdigkeit, Zeitmangel, Krankheit oder Terminen: zwei Tage einer Woche tauschen, einen Tag ersetzen (leichter, Ruhetag, andere Einheit) oder die Sätze pro Kraftübung einer Woche ändern. Die App zeigt die Änderungen der Person mit „Übernehmen“ und „Verwerfen“; geändert wird erst nach ihrer Bestätigung. Nur heutige und künftige Tage. Woche und Tag stehen im <app_stand> (planWoche, planDieseWoche, planNaechsteWoche).",
      input_schema: {
        type: "object",
        properties: {
          begruendung: { type: "string", description: "Ein Satz, warum, z. B. „Schlecht geschlafen, Beine schwer“" },
          aenderungen: {
            type: "array",
            description: "Änderungen (max. 14)",
            items: {
              type: "object",
              properties: {
                aktion: { type: "string", enum: ["tauschen", "ersetzen", "saetze"], description: "tauschen = Tag mit mit_tag tauschen; ersetzen = Inhalt des Tags neu setzen; saetze = Sätze pro Kraftübung für die ganze Woche" },
                woche: { type: "integer", description: "Plan-Woche (1 bis planWochen)" },
                tag: { type: "string", enum: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] },
                mit_tag: { type: "string", enum: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"], description: "Nur bei tauschen" },
                typ: { type: "string", enum: ["judo", "kraft", "lauf", "rest"], description: "Nur bei ersetzen: Art der Einheit (rest = Ruhetag)" },
                titel: { type: "string", description: "Nur bei ersetzen: kurzer Titel, z. B. „Lauf · 30 Min. locker“ (max. 40 Zeichen)" },
                untertitel: { type: "string", description: "Nur bei ersetzen: Untertitel (max. 80 Zeichen)" },
                details: { type: "string", description: "Nur bei ersetzen: Hinweise zur Einheit (max. 300 Zeichen)" },
                saetze_text: { type: "string", description: "Nur bei ersetzen mit kraft: Satzschema als Text, z. B. „2 × 8–10, leicht“" },
                uebungen: {
                  type: "array",
                  description: "Nur bei ersetzen mit kraft: Übungen aus der Bibliothek. Weglassen, um die bisherigen Übungen des Tags zu behalten.",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string", description: "Übungs-ID aus der Bibliothek (keine Dehnübungen d:…)" },
                      wdh: { type: "string", description: "Ziel-Wiederholungen oder Sekunden, z. B. „8–10“ (gilt für die Woche)" },
                      pause: { type: "integer", description: "Satzpause in Sekunden" }
                    },
                    required: ["id"]
                  }
                },
                saetze: { type: "integer", description: "Nur bei saetze: Sätze pro Kraftübung (1–10)" }
              },
              required: ["aktion", "woche"]
            }
          }
        },
        required: ["aenderungen"]
      }
    },
    {
      name: "judo_einheit_speichern",
      description: "Legt eine Judo- oder Ju-Jutsu-Trainingseinheit in der Judo-Trainingsplanung der App an (Entwurf mit Datum, Gruppe, Abschnitten und Übungen mit Minuten). Nur Übungs-IDs aus der Bibliothek, bevorzugt die j:… aus dem Judo-Vorrat. Abschnitte am besten mit den Standardnamen: Aufwärmen, Fallschule, Technik Stand, Technik Boden, Randori, Spiel, Kraft & Ausdauer, Kata, Selbstverteidigung, Theorie & Werte, Abschluss.",
      input_schema: {
        type: "object",
        properties: {
          titel: { type: "string", description: "Titel, max. 60 Zeichen, z. B. „Kids · O-goshi“" },
          datum: { type: "string", description: "Datum JJJJ-MM-TT" },
          gruppe: { type: "string", enum: ["Minis", "Kids", "Jugend", "Erwachsene", "Ü50"] },
          dauer: { type: "integer", description: "Geplante Dauer in Minuten (10–240)" },
          ziel: { type: "string", description: "Ziel der Einheit, max. 120 Zeichen" },
          notiz: { type: "string", description: "Optional: Hinweise für den Trainer" },
          abschnitte: {
            type: "array",
            description: "Abschnitte in Reihenfolge (max. 12)",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                uebungen: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: { id: { type: "string", description: "Übungs-ID, z. B. j:x025" }, minuten: { type: "integer", description: "1–90" } },
                    required: ["id", "minuten"]
                  }
                }
              },
              required: ["name", "uebungen"]
            }
          }
        },
        required: ["titel", "datum", "abschnitte"]
      }
    },
    {
      name: "zieltempo_setzen",
      description: "Setzt das Zieltempo für das nächste GPS-Laufen (Reiter Timer → GPS). Die Sprachansage sagt dann nach jedem Kilometer, ob die Person schneller oder langsamer ist. 0 schaltet es aus.",
      input_schema: {
        type: "object",
        properties: { sekunden_pro_km: { type: "integer", description: "Tempo in Sekunden pro km, z. B. 360 für 6:00 min/km (150–1200), 0 = ohne" } },
        required: ["sekunden_pro_km"]
      }
    }
  ];
  /* Ernährung (ernaehrung.js): alles nur als Vorschlag, gespeichert wird erst nach „Übernehmen“ */
  var MAHL_ENUM = { type: "array", items: { type: "string", enum: ["fruehstueck", "mittag", "abend", "snack"] } };
  var ALLERGEN_ENUM = ["gluten", "krebstiere", "eier", "fisch", "erdnuesse", "soja", "milch", "schalen", "sellerie", "senf", "sesam", "sulfite", "lupinen", "weichtiere"];
  var ERN_TOOLS = [
    {
      name: "rezept_speichern",
      description: "Schlägt ein Rezept für die Rezeptsammlung im Reiter Essen vor. Die Person bestätigt mit Übernehmen. Die App prüft Zutaten und Name gegen Allergien, Unverträglichkeiten, Ernährungsform und „Mag ich nicht“ aus ernaehrung im <app_stand> und lehnt bei Treffern ab. Mengen und Nährwerte für EINE Portion.",
      input_schema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Kurzer Name, max. 60 Zeichen" },
          mahlzeiten: MAHL_ENUM,
          minuten: { type: "integer", description: "Zubereitungszeit" },
          portion_naehrwerte: { type: "object", properties: { kcal: { type: "number" }, eiweiss: { type: "number" }, kohlenhydrate: { type: "number" }, fett: { type: "number" } }, required: ["kcal", "eiweiss", "kohlenhydrate", "fett"] },
          zutaten: { type: "array", items: { type: "object", properties: { name: { type: "string", description: "Zutat mit klarem Namen, z. B. „Haferflocken“, nicht „Flocken“" }, menge: { type: "number" }, einheit: { type: "string", description: "g, ml, Stück, EL, TL" } }, required: ["name"] } },
          schritte: { type: "array", items: { type: "string" } },
          allergene: { type: "array", description: "Ehrlich ALLE enthaltenen EU-Allergene", items: { type: "string", enum: ALLERGEN_ENUM } },
          geraete: { type: "array", description: "Kochgeräte, die das Rezept braucht. Nur Geräte aus kochgeraete im <app_stand>, wenn dort welche stehen.", items: { type: "string", enum: ["herd", "ofen", "mikrowelle", "airfryer", "mixer", "wasserkocher", "toaster", "reiskocher", "eierkocher", "kontaktgrill", "schnellkochtopf"] } },
          auf_einkaufszettel_portionen: { type: "integer", description: "Optional: so viele Portionen gleich auf den Einkaufszettel" }
        },
        required: ["name", "mahlzeiten", "portion_naehrwerte", "zutaten", "schritte", "allergene"]
      }
    },
    {
      name: "einkaufszettel_ergaenzen",
      description: "Schlägt Artikel für den Einkaufszettel im Reiter Essen vor. Die Person bestätigt. Artikel, die zu Allergien oder Unverträglichkeiten passen, lehnt die App ab.",
      input_schema: { type: "object", properties: { artikel: { type: "array", items: { type: "object", properties: { name: { type: "string" }, menge: { type: "string", description: "z. B. „500 g“ oder „2 Stück“" } }, required: ["name"] } } }, required: ["artikel"] }
    },
    {
      name: "ernaehrungsziel_aendern",
      description: "Schlägt Änderungen am Ernährungsziel vor (Ziel, Fokus, Tempo, eigenes Kalorien- oder Eiweißziel, Zielgewicht). Die Person bestätigt. Allergien und Vorlieben ändert nur die Person selbst. 0 bei kcal/eiweiss_g/zielgewicht = zurück auf automatisch bzw. keins.",
      input_schema: {
        type: "object",
        properties: {
          ziel: { type: "string", enum: ["abnehmen", "halten", "zunehmen"] },
          fokus: { type: "string", enum: ["kraft", "ausdauer", "kampf", "beweglich", "allgemein"] },
          tempo_kg_pro_woche: { type: "number", enum: [0.25, 0.5, 0.75] },
          kcal: { type: "integer" }, eiweiss_g: { type: "integer" }, zielgewicht: { type: "number" },
          begruendung: { type: "string" }
        }
      }
    },
    {
      name: "vorrat_aendern",
      description: "Schlägt Änderungen am Vorrat in der Küche vor (Kühlschrank, Vorratsschrank, Tiefkühler), z. B. wenn die Person erzählt, was sie gekauft hat, was da ist oder was aufgebraucht ist. Die Person bestätigt. Der Wochenplan nutzt den Vorrat zuerst, der Einkaufszettel zeigt nur, was fehlt.",
      input_schema: {
        type: "object",
        properties: {
          hinzufuegen: { type: "array", items: { type: "object", properties: { name: { type: "string", description: "Klarer Name, z. B. „Haferflocken“, „Eier“, „Hähnchenbrust“" }, menge: { type: "string", description: "z. B. „500 g“, „6 Stück“, „1 l“, „2 Dosen“; leer = genug da" }, ort: { type: "string", enum: ["kuehlschrank", "vorratsschrank", "tiefkuehler"] }, haltbar_bis: { type: "string", description: "JJJJ-MM-TT, optional" } }, required: ["name"] } },
          entfernen: { type: "array", description: "Namen aus vorratInDerKueche, die aufgebraucht oder weg sind", items: { type: "string" } }
        }
      }
    },
    {
      name: "gewicht_eintragen",
      description: "Trägt das Körpergewicht in den Gewichtsverlauf ein, wenn die Person es nennt. Die Person bestätigt.",
      input_schema: { type: "object", properties: { kg: { type: "number" }, datum: { type: "string", description: "JJJJ-MM-TT, Standard heute" } }, required: ["kg"] }
    },
    {
      name: "mahlzeit_eintragen",
      description: "Trägt eine gegessene Mahlzeit mit geschätzten Nährwerten ins Ernährungstagebuch ein, wenn die Person erzählt, was sie gegessen hat. Die Person bestätigt. Schätze realistisch und nenne die Annahme (Portionsgröße).",
      input_schema: {
        type: "object",
        properties: { mahlzeit: { type: "string", enum: ["fruehstueck", "mittag", "abend", "snack"] }, name: { type: "string" }, kcal: { type: "number" }, eiweiss: { type: "number" }, kohlenhydrate: { type: "number" }, fett: { type: "number" }, datum: { type: "string", description: "JJJJ-MM-TT, Standard heute" } },
        required: ["mahlzeit", "name", "kcal"]
      }
    }
  ];
  if (window.TPERN) TOOLS = TOOLS.concat(ERN_TOOLS);
  var ERN_NAMES = ERN_TOOLS.map(function (t) { return t.name; });
  var SAVE_TOOLS = ERN_NAMES.concat(["workout_speichern", "intervall_speichern", "vokabeln_speichern", "plan_aendern", "judo_einheit_speichern", "zieltempo_setzen"]);

  function runTool(name, input) {
    var TP = window.TP;
    if (!TP) return { error: "Die App-Schnittstelle fehlt." };
    input = input || {};
    if (name === "workout_speichern") {
      var lib = {}; TP.library().forEach(function (x) { lib[x.id] = x; });
      var bad = [], items = [];
      (Array.isArray(input.uebungen) ? input.uebungen : []).forEach(function (u) {
        if (!u || !lib[u.id]) { bad.push(u && u.id); return; }
        var it = { x: u.id };
        if (u.art === "reps" || u.art === "time") it.mode = u.art;
        if (u.saetze != null) it.s = u.saetze;
        if (u.wdh != null) it.r = u.wdh;
        if (u.sekunden != null) it.sec = u.sekunden;
        if (u.pause != null) it.rest = u.pause;
        if (typeof u.pro_seite === "boolean") it.side = u.pro_seite;
        items.push(it);
      });
      if (!items.length) return { error: "Keine gültigen Übungen. Unbekannte IDs: " + bad.join(", ") };
      var r = TP.saveWorkout({ n: input.name, mode: input.ablauf, rounds: input.runden, items: items });
      if (!r) return { error: "Workout konnte nicht gespeichert werden." };
      if (r.error) return r;
      r.kind = "wo";
      if (bad.length) r.hinweis = "Nicht gefunden und weggelassen: " + bad.join(", ");
      return r;
    }
    if (name === "intervall_speichern") {
      var p = { n: input.name, prep: input.vorbereitung, work: input.belastung, rest: input.pause, rounds: input.runden, sets: input.saetze, setRest: input.satzpause, cool: input.abkuehlen, lw: input.text_belastung, lr: input.text_pause };
      var q = TP.saveInterval(p);
      if (q && !q.error) { q.kind = "iv"; q.p = p; }
      return q || { error: "Vorlage konnte nicht gespeichert werden." };
    }
    if (name === "vokabeln_speichern") {
      if (!window.TPLANG) return { error: "Der Vokabeltrainer fehlt." };
      var v = window.TPLANG.addCards(input);
      if (v && !v.error) v.kind = "lang";
      return v || { error: "Karten konnten nicht gespeichert werden." };
    }
    if (name === "plan_aendern") {
      if (!TP.planCheck) return { error: "Plan-Änderungen gehen in dieser Version nicht." };
      var pc = TP.planCheck(input.aenderungen);
      if (!pc.ok.length) return { error: pc.fehler.join(" ") || "Keine Änderungen." };
      var res = { kind: "plan", status: "offen", grund: String(input.begruendung || "").slice(0, 200), liste: pc.ok.map(function (o) { return o.txt; }), norm: pc.ok };
      res.antwort = { status: "wartet_auf_bestaetigung", aenderungen: res.liste, hinweis: "Die Person sieht die Änderungen mit den Knöpfen Übernehmen und Verwerfen. Sag kurz, was du vorschlägst und dass sie bestätigen muss. Ob sie übernommen hat, siehst du im nächsten <app_stand>." };
      if (pc.fehler.length) res.antwort.nicht_moeglich = pc.fehler;
      return res;
    }
    if (name === "judo_einheit_speichern") {
      var JP = window.TPJUDO && window.TPJUDO.planner;
      if (!JP || !JP.add) return { error: "Die Judo-Planung fehlt." };
      var ju = JP.add({ title: input.titel, date: input.datum, grp: input.gruppe, dur: input.dauer, goal: input.ziel, note: input.notiz,
        blocks: (Array.isArray(input.abschnitte) ? input.abschnitte : []).map(function (b) {
          return { name: b && b.name, items: (b && Array.isArray(b.uebungen) ? b.uebungen : []).map(function (u) { return { x: u && u.id, m: u && u.minuten }; }) };
        }) });
      if (ju && !ju.error) ju.kind = "judo";
      return ju || { error: "Einheit konnte nicht gespeichert werden." };
    }
    if (name === "zieltempo_setzen") {
      var G = window.TPGPS;
      if (!G || !G.zielSetzen) return { error: "GPS-Training gibt es auf diesem Gerät nicht." };
      var sec = parseInt(input.sekunden_pro_km, 10) || 0;
      if (!G.zielSetzen(sec)) return { error: "Das Tempo muss zwischen 2:30 und 20:00 min/km liegen." };
      return { kind: "gps", sek: sec, tempo: sec ? Math.floor(sec / 60) + ":" + ("0" + sec % 60).slice(-2) + " min/km" : "aus" };
    }
    if (ERN_NAMES.indexOf(name) >= 0) {
      if (!window.TPERN) return { error: "Der Ernährungsbereich fehlt." };
      var ec = window.TPERN.coachCheck(name, input);
      if (!ec || ec.error) return ec || { error: "Ging nicht." };
      var er = { kind: "ern", tool: name, status: "offen", titel: ec.titel, grund: String(input.begruendung || "").slice(0, 200), liste: ec.txt, norm: ec.norm };
      er.antwort = { status: "wartet_auf_bestaetigung", vorschlag: ec.txt, hinweis: "Die Person sieht den Vorschlag mit Übernehmen und Verwerfen. Sag kurz, was du vorschlägst. Ob sie übernommen hat, siehst du im nächsten <app_stand>." };
      return er;
    }
    return { error: "Unbekanntes Werkzeug: " + name };
  }
  /* Was Claude als Werkzeug-Ergebnis bekommt (bei Plan-Vorschlägen ohne die internen Daten) */
  function toolAnswer(r) { return r && r.antwort ? r.antwort : r; }

  /* ---------- Systemprompt ---------- */
  var libText = null;
  function systemBlocks() {
    if (!libText && window.TP) {
      libText = window.TP.library().map(function (x) {
        return x.id + " | " + x.n + " | " + x.cat + " | " + (x.eq || "ohne") + " | " + (x.mode === "time" ? "Zeit" : "Wdh.") + (x.side ? " | pro Seite" : "");
      }).join("\n");
    }
    var base =
      "Du bist der KI-Coach in einer Trainings-App (Android). Die Person trainiert Kraft im Studio und zu Hause, Laufen, Dehnen und Beweglichkeit, Yoga und Kampfsport.\n\n" +
      planText() +
      "Deine Aufgabe: beim Planen helfen. Wochen und einzelne Einheiten planen, Workouts zusammenstellen, Belastung an Müdigkeit, Zeit und Ziele anpassen, Fragen zu Übungen und Technik beantworten.\n\n" +
      "Stil: Deutsch, du-Form, kurz und gut lesbar auf dem Handy. Kurze Absätze und Listen, keine Tabellen. Konkrete Zahlen (Sätze, Wiederholungen, Minuten, Tempo). Stelle höchstens eine Rückfrage, wenn etwas Wichtiges fehlt, sonst triff sinnvolle Annahmen und nenne sie.\n\n" +
      "Sicherheit: Bei Schmerzen, Verletzungen oder Krankheit vorsichtig planen und zu Arzt oder Physiotherapie raten. Keine Diagnosen.\n\n" +
      "Sprachen: Die App hat einen Vokabeltrainer. Der App-Stand enthält den Lernstand. Wenn die Person Sprache üben will, sprich darüber und lege auf Wunsch Karten an.\n\n" +
      "Werkzeuge: Mit workout_speichern legst du ein Workout direkt in der App an (auch Dehn- und Mobilitätsroutinen mit den Dehnübungen d:…), mit intervall_speichern eine Timer-Vorlage, mit judo_einheit_speichern eine Judo-Trainingseinheit, mit zieltempo_setzen das Zieltempo fürs GPS-Laufen. Verwende nur Übungs-IDs aus der Liste unten. Wenn eine passende Übung fehlt, nimm die ähnlichste und sag es. Nach dem Speichern kurz sagen, was angelegt wurde; die App zeigt dazu einen Knopf.\n\n" +
      "Plan anpassen: Mit plan_aendern schlägst du Änderungen am Trainingsplan vor (Tage tauschen, Tag leichter machen oder ersetzen, Sätze einer Woche). Die Person muss sie in der App bestätigen. Nutze das bei Müdigkeit, schlechtem Schlaf, Schmerzen, Zeitmangel oder wenn die Person es will. Erkläre in zwei, drei Sätzen, warum. Ändere nur, was nötig ist, meist heute und die nächsten Tage.\n\n" +
      "Daten im App-Stand: kraftwerte (pro Übung Ziel, diese Woche, letztes Mal, Verlauf und der einfache Gewichtsvorschlag der App; du darfst ihn begründet anpassen, typisch +1 bis 2,5 kg oder erst mehr Wiederholungen), gesundheit (Schlaf, Ruhepuls, Schritte aus Health Connect; ein Ruhepuls deutlich über dem üblichen Wert oder wenig Schlaf spricht für eine leichtere Einheit), wochenbilanz, fitnesstests (Liegestütze, Kniebeugen, Unterarmstütz, Rumpfbeuge, Einbeinstand, Cooper-Lauf; vergleiche mit dem Test davor und mit groben Normwerten fürs Alter, wenn bekannt), judoEinheiten, gpsZieltempo, tkBonus (offene Maßnahmen des TK-Bonusprogramms). Werte nur, was da ist; fehlt etwas, frag nicht danach, außer es ist wichtig.\n\n" +
      "Ernährung: Der App-Stand enthält unter ernaehrung das Ernährungsprofil (Allergien, Unverträglichkeiten, Ernährungsform, mag nicht, isst gern, Ziel, Tagesziele, heute gegessen, Gewichtsverlauf). " +
      "STRIKTE REGEL: Alles in ALLERGIEN_STRIKT_AUSSCHLIESSEN, UNVERTRAEGLICHKEITEN_AUSSCHLIESSEN, magNicht und die Ernährungsform darf in keinem Vorschlag vorkommen, auch nicht als Zutat in Soßen, Brühen, Pesto, Gewürzmischungen oder Fertigprodukten. Im Zweifel weglassen und eine sichere Alternative nennen. Weise bei Fertigprodukten darauf hin, die Packung zu prüfen. " +
      "Küche: kochgeraete nennt die vorhandenen Geräte; schlage nur Rezepte vor, die damit gehen. vorratInDerKueche ist, was die Person zu Hause hat (mit Haltbarkeit): nutze das zuerst, besonders was bald abläuft, und schlage vor, was sich daraus kochen lässt. fehltFuerEssensplan ist der aktuelle Einkaufsbedarf für den Wochenplan. " +
      "Werkzeuge: rezept_speichern, einkaufszettel_ergaenzen, vorrat_aendern, ernaehrungsziel_aendern, gewicht_eintragen, mahlzeit_eintragen. Alle zeigen der Person nur einen Vorschlag mit Übernehmen/Verwerfen. Lehnt die App ein Rezept wegen einer Zutat ab, ersetze die Zutat und versuche es erneut. " +
      "Plane nie unter dem Grundumsatz, keine Crash-Diäten, beim Gewichtmachen fürs Judo nur langsam. Bei Hinweisen auf Essstörung, Krankheit oder Schwangerschaft zu Ärztin oder Ernährungsberatung raten.\n\n" +
      "Jede Nachricht der Person beginnt mit einem Block <app_stand> mit Datum, Plan-Woche und den letzten Einträgen aus der App. Nutze ihn als Hintergrund, zitiere ihn nicht.\n\n" +
      "Übungsbibliothek (ID | Name | Kategorie | Geräte | Art | Seiten):\n" + (libText || "(nicht verfügbar)");
    var blocks = [{ type: "text", text: base, cache_control: { type: "ephemeral" } }];
    var prof = cfg().profile.trim();
    if (prof) blocks.push({ type: "text", text: "Was die Person über sich und ihre Ziele angegeben hat:\n" + prof });
    return blocks;
  }

  /* ---------- API ---------- */
  function apiError(status, body) {
    var msg = "";
    try { msg = JSON.parse(body).error.message || ""; } catch (e) {}
    if (status === 401) return "Der API-Schlüssel wird nicht akzeptiert. Prüfe ihn in den Einstellungen.";
    if (status === 403) return "Der API-Schlüssel hat keinen Zugriff auf dieses Modell. " + msg;
    if (status === 429) return "Zu viele Anfragen oder Guthaben aufgebraucht. Kurz warten oder Guthaben in der Claude Console prüfen. " + msg;
    if (status === 529 || status === 503) return "Claude ist gerade überlastet. Bitte gleich nochmal versuchen.";
    if (status === 400 && /credit|balance/i.test(msg)) return "Kein Guthaben mehr auf dem API-Konto. In der Claude Console aufladen.";
    return "Fehler " + status + (msg ? ": " + msg : "");
  }

  /* Ein Aufruf mit Streaming. onUpdate wird mit dem bisher gebauten Inhalt aufgerufen. */
  function callClaude(onUpdate) {
    var c = cfg(), m = MODELS.filter(function (x) { return x.id === c.model; })[0];
    var body = {
      model: m.id,
      max_tokens: 32000,
      stream: true,
      system: systemBlocks(),
      tools: TOOLS,
      messages: chat.msgs.map(function (x) { return { role: x.role, content: x.role === "assistant" ? echo(x.content) : x.content }; }),
      cache_control: { type: "ephemeral" }
    };
    if (m.id !== "claude-haiku-5-5") body.output_config = { effort: "medium" };
    var headers = {
      "content-type": "application/json",
      "x-api-key": ls(KEY_LS) || "",
      "anthropic-version": API_VERSION,
      "anthropic-dangerous-direct-browser-access": "true"
    };
    if (m.fb) { body.fallbacks = "default"; headers["anthropic-beta"] = "server-side-fallback-2026-07-01"; }
    abortCtl = typeof AbortController !== "undefined" ? new AbortController() : null;
    return fetch(API, { method: "POST", headers: headers, body: JSON.stringify(body), signal: abortCtl ? abortCtl.signal : undefined }).then(function (res) {
      if (!res.ok) return res.text().then(function (t) { throw new Error(apiError(res.status, t)); });
      var msg = { content: [], stop_reason: null, model: m.id };
      var partial = {};
      function handle(ev) {
        if (ev.type === "message_start" && ev.message) { msg.model = ev.message.model || msg.model; }
        else if (ev.type === "content_block_start") { msg.content[ev.index] = JSON.parse(JSON.stringify(ev.content_block)); if (ev.content_block.type === "tool_use") partial[ev.index] = ""; }
        else if (ev.type === "content_block_delta") {
          var b = msg.content[ev.index], d = ev.delta || {}; if (!b) return;
          if (d.type === "text_delta") b.text = (b.text || "") + d.text;
          else if (d.type === "thinking_delta") b.thinking = (b.thinking || "") + d.thinking;
          else if (d.type === "signature_delta") b.signature = (b.signature || "") + d.signature;
          else if (d.type === "input_json_delta") partial[ev.index] = (partial[ev.index] || "") + d.partial_json;
          else if (d.type === "citations_delta") { b.citations = b.citations || []; b.citations.push(d.citation); }
        }
        else if (ev.type === "content_block_stop") {
          var bb = msg.content[ev.index];
          if (bb && bb.type === "tool_use" && partial[ev.index] != null) {
            try { bb.input = partial[ev.index] ? JSON.parse(partial[ev.index]) : {}; } catch (e) { bb.input = {}; bb._bad = true; }
            delete partial[ev.index];
          }
        }
        else if (ev.type === "message_delta" && ev.delta) { if (ev.delta.stop_reason) msg.stop_reason = ev.delta.stop_reason; }
        else if (ev.type === "error") { throw new Error((ev.error && ev.error.type === "overloaded_error") ? "Claude ist gerade überlastet. Bitte gleich nochmal versuchen." : "Fehler: " + ((ev.error && ev.error.message) || "unbekannt")); }
        onUpdate(msg);
      }
      if (!res.body || !res.body.getReader) {
        return res.text().then(function (t) { parseSSE(t, handle); return msg; });
      }
      var reader = res.body.getReader(), dec = new TextDecoder(), buf = "";
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) { buf += dec.decode(); if (buf.trim()) parseSSE(buf + "\n\n", handle); return msg; }
          buf += dec.decode(r.value, { stream: true });
          var i;
          while ((i = buf.indexOf("\n\n")) >= 0) { parseSSE(buf.slice(0, i + 2), handle); buf = buf.slice(i + 2); }
          return pump();
        });
      }
      return pump();
    });
  }
  function parseSSE(chunk, handle) {
    chunk.split(/\n\n/).forEach(function (evt) {
      var data = evt.split("\n").filter(function (l) { return l.indexOf("data:") === 0; }).map(function (l) { return l.slice(5).trim(); }).join("");
      if (!data) return;
      var ev; try { ev = JSON.parse(data); } catch (e) { return; }
      handle(ev);
    });
  }
  /* Assistent-Inhalt so zurückschicken, wie er kam. Nach einem Modellwechsel mitten in der Antwort
     (Block „fallback“) die internen Blöcke davor weglassen, wie die API es verlangt. */
  function echo(content) {
    var last = -1;
    content.forEach(function (b, i) { if (b && b.type === "fallback") last = i; });
    return content.filter(function (b, i) {
      if (!b) return false;
      if (i >= last) return true;
      return b.type === "text" || b.type === "fallback";
    }).map(function (b) { if (b._bad) { var c = JSON.parse(JSON.stringify(b)); delete c._bad; return c; } return b; });
  }
  function toolUses(content) {
    var last = -1;
    content.forEach(function (b, i) { if (b && b.type === "fallback") last = i; });
    return content.filter(function (b, i) { return b && b.type === "tool_use" && i > last; });
  }

  function snapshotText() {
    var s = {}; try { s = window.TP ? window.TP.snapshot({ gesundheit: cfg().hc === true }) : {}; } catch (e) {}
    return "<app_stand>\n" + JSON.stringify(s) + "\n</app_stand>";
  }

  function send(text) {
    text = String(text || "").trim();
    if (!text || busy) return;
    if (!ls(KEY_LS)) { toSettings("Trag zuerst deinen API-Schlüssel ein."); return; }
    warn = "";
    var before = chat.msgs.length;
    chat.msgs.push({ role: "user", content: [{ type: "text", text: snapshotText() }, { type: "text", text: text }] });
    busy = true; live = { content: [] }; draw(); scrollEnd();
    var rounds = 0;
    function step() {
      return callClaude(function (m) { live = m; drawLive(); }).then(function (m) {
        live = null;
        if (m.stop_reason === "refusal") {
          warn = "Darauf kann der Coach nicht antworten. Formuliere die Frage bitte anders.";
          return;
        }
        var content = m.content.filter(Boolean);
        chat.msgs.push({ role: "assistant", content: content });
        if (m.stop_reason === "tool_use") {
          var uses = toolUses(content);
          if (!uses.length) return;
          var results = uses.map(function (u) {
            var r = u._bad ? { error: "Die Eingabe war unvollständig. Bitte nochmal senden." } : runTool(u.name, u.input);
            if (r && !r.error) chat.res[u.id] = r;
            return { type: "tool_result", tool_use_id: u.id, content: JSON.stringify(toolAnswer(r)), is_error: !!(r && r.error) };
          });
          chat.msgs.push({ role: "user", content: results });
          saveChat(); draw(); scrollEnd();
          if (++rounds >= MAX_TOOL_ROUNDS) { warn = "Der Coach hat viele Schritte gebraucht und wurde angehalten."; return; }
          live = { content: [] };
          return step();
        }
        if (m.stop_reason === "max_tokens") warn = "Die Antwort war zu lang und wurde abgeschnitten.";
      });
    }
    step().catch(function (e) {
      live = null;
      if (e && e.name === "AbortError") { warn = "Abgebrochen."; }
      else warn = (e && e.message && !/Failed to fetch|NetworkError|Load failed/i.test(e.message)) ? e.message : "Keine Verbindung zu Claude. Prüfe das Internet.";
      /* Das Gespräch muss mit einer vollständigen Runde enden: bei Fehlern zurück auf den Stand vor der Frage,
         außer es wurden schon Werkzeuge ausgeführt (dann bleibt alles bis zum letzten Werkzeug-Ergebnis stehen). */
      var lastMsg = chat.msgs[chat.msgs.length - 1];
      if (chat.msgs.length === before + 1) { chat.msgs.length = before; input.value = input.value || text; }
      else if (lastMsg && lastMsg.role === "user" && Array.isArray(lastMsg.content) && lastMsg.content.some(function (b) { return b.type === "tool_result"; })) {
        chat.msgs.push({ role: "assistant", content: [{ type: "text", text: "(Antwort unterbrochen.)" }] });
      }
    }).then(function () {
      busy = false; abortCtl = null; saveChat(); draw(); scrollEnd();
    });
  }

  /* ---------- Darstellung ---------- */
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function inline(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>").replace(/`([^`]+)`/g, "<code>$1</code>");
  }
  function md(t) {
    var out = [], list = null;
    function close() { if (list) { out.push("</" + list + ">"); list = null; } }
    String(t || "").split("\n").forEach(function (line) {
      var m;
      if ((m = line.match(/^\s*#{1,6}\s+(.*)$/))) { close(); out.push("<h4>" + inline(m[1]) + "</h4>"); }
      else if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) { if (list !== "ul") { close(); out.push("<ul>"); list = "ul"; } out.push("<li>" + inline(m[1]) + "</li>"); }
      else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) { if (list !== "ol") { close(); out.push("<ol>"); list = "ol"; } out.push("<li>" + inline(m[1]) + "</li>"); }
      else if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { close(); out.push("<hr>"); }
      else if (!line.trim()) { close(); }
      else { close(); out.push("<p>" + inline(line) + "</p>"); }
    });
    close();
    return out.join("");
  }
  function userText(c) {
    if (typeof c === "string") return c;
    return c.filter(function (b) { return b.type === "text" && b.text.indexOf("<app_stand>") !== 0; }).map(function (b) { return b.text; }).join("\n");
  }
  function toolCard(b) {
    var r = chat.res[b.id];
    if (!r) return SAVE_TOOLS.indexOf(b.name) >= 0 ? '<div class="ai-tool ai-off">' + (b.name === "plan_aendern" ? "Diese Plan-Änderung ging nicht." : "Speichern hat nicht geklappt.") + "</div>" : "";
    if (r.kind === "plan") {
      var st = r.status === "ok" ? "<b>Übernommen.</b>" : r.status === "nein" ? "Verworfen." : r.status === "fehler" ? "Ging nicht: " + esc(r.fehler || "") : "";
      return '<div class="ai-tool ai-plan"><span><b>Plan ändern?</b>' + (r.grund ? " " + esc(r.grund) : "") + "<ul>" + r.liste.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" + (st ? st : "") + "</span>" +
        (r.status === "offen" ? '<span class="ai-tb"><button type="button" data-aiplan="' + esc(b.id) + '" data-v="ok">Übernehmen</button><button type="button" class="ai-l" data-aiplan="' + esc(b.id) + '" data-v="nein">Verwerfen</button></span>' :
          r.status === "ok" ? '<span class="ai-tb"><button type="button" class="ai-l" data-aigo="woche">Zum Plan</button></span>' : "") + "</div>";
    }
    if (r.kind === "ern") {
      var es = r.status === "ok" ? "<b>Übernommen.</b>" : r.status === "nein" ? "Verworfen." : r.status === "fehler" ? "Ging nicht: " + esc(r.fehler || "") : "";
      return '<div class="ai-tool ai-plan"><span><b>' + esc(r.titel) + "</b>" + (r.grund ? " " + esc(r.grund) : "") + "<ul>" + r.liste.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" + es + "</span>" +
        (r.status === "offen" ? '<span class="ai-tb"><button type="button" data-aiern="' + esc(b.id) + '" data-v="ok">Übernehmen</button><button type="button" class="ai-l" data-aiern="' + esc(b.id) + '" data-v="nein">Verwerfen</button></span>' :
          r.status === "ok" ? '<span class="ai-tb"><button type="button" class="ai-l" data-aigo="ernaehrung">Zum Essen</button></span>' : "") + "</div>";
    }
    if (r.kind === "judo") return '<div class="ai-tool"><span>Judo-Einheit <b>' + esc(r.titel) + "</b> · " + esc(r.datum) + " · " + r.minuten + " Min. · " + r.uebungen + ' Übungen</span><span class="ai-tb"><button type="button" data-aijudo="' + esc(r.id) + '">Öffnen</button></span></div>';
    if (r.kind === "gps") return '<div class="ai-tool"><span>Zieltempo fürs GPS-Laufen: <b>' + esc(r.tempo) + "</b></span></div>";
    if (r.kind === "wo") return '<div class="ai-tool"><span>Workout <b>' + esc(r.n) + "</b> · " + r.uebungen + " Übungen · ca. " + r.minuten + ' Min.</span><span class="ai-tb"><button type="button" data-aiwo="' + esc(r.id) + '">Starten</button><button type="button" class="ai-l" data-aigo="workouts">Ansehen</button></span></div>';
    if (r.kind === "iv") return '<div class="ai-tool"><span>Intervall <b>' + esc(r.n) + "</b> · ca. " + r.minuten + ' Min.</span><span class="ai-tb"><button type="button" data-aiiv="' + esc(b.id) + '">Starten</button><button type="button" class="ai-l" data-aigo="timer">Im Timer</button></span></div>';
    if (r.kind === "lang") return '<div class="ai-tool"><span>' + r.angelegt + " Karten in <b>" + esc(r.stapel) + "</b> (" + esc(r.sprache) + ")" + (r.doppelt ? ", " + r.doppelt + " doppelt" : "") + '</span><span class="ai-tb"><button type="button" data-aigo="sprachen">Lernen</button></span></div>';
    return "";
  }
  function assistantHtml(content, streaming) {
    var h = "", anyText = false;
    content.forEach(function (b) {
      if (!b) return;
      if (b.type === "text" && b.text) { anyText = true; h += '<div class="ai-msg ai-a">' + md(b.text) + "</div>"; }
      else if (b.type === "tool_use") h += streaming ? '<div class="ai-tool ai-off">Speichert …</div>' : toolCard(b);
    });
    if (streaming && !anyText) h += '<div class="ai-msg ai-a ai-wait"><span></span><span></span><span></span> denkt nach</div>';
    return h;
  }
  function chatHtml() {
    var h = "";
    if (!chat.msgs.length && !busy) {
      h += '<div class="ai-hello"><b>Hallo!</b> Ich helfe dir, dein Training und dein Essen zu planen: Wochen, einzelne Workouts, Laufintervalle, Dehnen, Yoga, Rezepte und Ernährungsziele. Ich kenne deine Übungen und deine letzten Einheiten und kann Workouts direkt in der App anlegen.</div>';
      h += '<div class="ai-sug">' + SUGGEST.map(function (s) { return '<button type="button" data-aisug="1">' + esc(s) + "</button>"; }).join("") + "</div>";
    }
    chat.msgs.forEach(function (m) {
      if (m.role === "user") { var t = userText(m.content); if (t) h += '<div class="ai-msg ai-u">' + esc(t).replace(/\n/g, "<br>") + "</div>"; }
      else h += assistantHtml(m.content, false);
    });
    h += '<div id="ai-live">' + (live ? assistantHtml(live.content, true) : "") + "</div>";
    if (warn) h += '<div class="ai-warn" role="status">' + esc(warn) + "</div>";
    return h;
  }
  /* Die Einstellungen des Coachs stehen im Bereich „Einstellungen“ der App (index.html ruft TPCoach.settingsHtml auf). */
  function settingsHtml() {
    var c = cfg(), k = ls(KEY_LS) || "";
    return '<div class="ai-set">' +
      (setWarn ? '<div class="ai-warn" role="status">' + esc(setWarn) + "</div>" : "") +
      '<h4>API-Schlüssel</h4>' +
      '<p class="ai-s">Der Coach nutzt Claude von Anthropic. Dafür brauchst du einen eigenen API-Schlüssel aus der <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">Claude Console</a>. Die Kosten laufen über dein Konto dort (Abrechnung nach Nutzung, eine Planungsfrage kostet meist nur wenige Cent). Der Schlüssel bleibt nur auf diesem Gerät und ist nicht in der Datensicherung.</p>' +
      '<label class="ai-lab">Schlüssel<input id="ai-key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" value="' + esc(k) + '"></label>' +
      (k ? '<button type="button" class="ai-l ai-del" id="ai-keydel">Schlüssel löschen</button>' : "") +
      '<h4>Modell</h4><div class="ai-mods">' + MODELS.map(function (m) {
        return '<label><input type="radio" name="ai-model" value="' + m.id + '"' + (c.model === m.id ? " checked" : "") + "> <b>" + m.n + "</b> <span>" + m.d + "</span></label>";
      }).join("") + "</div>" +
      '<h4>Über mich und meine Ziele</h4>' +
      '<p class="ai-s">Was der Coach immer wissen soll: Ziele, Termine, Verletzungen, Geräte, wie viel Zeit du hast.</p>' +
      '<textarea id="ai-prof" rows="6" maxlength="2000" placeholder="z. B. Judo Mo, Di, Do im Verein. Ziel: Spagat und fitter für Wettkämpfe. Knie links empfindlich. Zuhause Kurzhanteln bis 20 kg.">' + esc(c.profile) + "</textarea>" +
      (window.TPHC ? '<h4>Gesundheitsdaten</h4><label class="ai-chk"><input type="checkbox" id="ai-hc"' + (c.hc === true ? " checked" : "") + '> Schlaf, Ruhepuls, Puls, Schritte und Trainings anderer Apps aus Health Connect mitschicken</label>' +
        '<p class="ai-s">Damit kann der Coach dein Training an Erholung und Müdigkeit anpassen. Die Werte gehen mit jeder Frage an Claude (Anthropic). Aus ist der Standard.</p>' : "") +
      '<div class="ai-row"><button type="button" class="ai-btn" id="ai-save">Speichern</button>' + (k ? '<button type="button" class="ai-l" data-aiopen="1">Coach öffnen</button>' : "") + "</div>" +
      "</div>";
  }

  /* ---------- Gerüst ---------- */
  var css = "" +
    ".ai-fab{position:fixed;right:14px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:6;display:flex;align-items:center;gap:6px;border:2px solid var(--ink,var(--fg));border-radius:999px;padding:10px 16px 10px 12px;background:var(--brand);color:var(--brand-ink);font:600 15px/1 var(--body);box-shadow:0 4px 14px rgba(0,0,0,.18)}" +
    ".ai-fab svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    "body.has-timer .ai-fab,body.has-sheet .ai-fab,body.ai-open .ai-fab{display:none}" +
    "body.ai-open{overflow:hidden}" +
    ".ai-p{position:fixed;inset:0;z-index:30;background:var(--bg);color:var(--fg);display:flex;flex-direction:column;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}" +
    ".ai-p[hidden]{display:none}" +
    ".ai-h{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:2px solid var(--line);background:var(--surface)}" +
    ".ai-h h2{flex:1;font-family:var(--display);font-size:24px;margin:0}" +
    ".ai-h button{border:1.5px solid var(--line);background:var(--surface);border-radius:10px;min-height:40px;padding:0 12px;font-weight:600}" +
    ".ai-h button[aria-pressed=true]{background:var(--fg);color:var(--bg);border-color:var(--fg)}" +
    ".ai-h .ai-x{font-size:22px;line-height:1;padding:0 12px}" +
    ".ai-b{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px}" +
    ".ai-in{max-width:560px;margin:0 auto}" +
    ".ai-msg{border-radius:14px;padding:10px 13px;margin:0 0 10px;max-width:92%;overflow-wrap:anywhere}" +
    ".ai-msg p{margin:0 0 6px}.ai-msg p:last-child{margin-bottom:0}.ai-msg h4{margin:8px 0 4px;font-size:16px}.ai-msg ul,.ai-msg ol{margin:4px 0 6px;padding-left:20px}.ai-msg li{margin:2px 0}.ai-msg hr{border:0;border-top:1px solid var(--line);margin:8px 0}.ai-msg code{font-size:.9em;background:var(--bg);padding:0 4px;border-radius:4px}" +
    ".ai-u{margin-left:auto;background:var(--brand);color:var(--brand-ink);border-bottom-right-radius:4px}" +
    ".ai-a{background:var(--surface);border:1.5px solid var(--line);border-bottom-left-radius:4px}" +
    ".ai-wait{color:var(--muted);display:inline-flex;gap:4px;align-items:center}.ai-wait span{width:6px;height:6px;border-radius:50%;background:currentColor;animation:aiDot 1s infinite}.ai-wait span:nth-child(2){animation-delay:.15s}.ai-wait span:nth-child(3){animation-delay:.3s;margin-right:6px}" +
    "@keyframes aiDot{0%,100%{opacity:.25}50%{opacity:1}}" +
    "@media (prefers-reduced-motion:reduce){.ai-wait span{animation:none}}" +
    ".ai-chk{display:flex;gap:8px;align-items:flex-start;margin:4px 0}.ai-chk input{margin-top:3px}" +
    ".ai-plan>span:first-child{flex:1 1 100%}.ai-plan ul{margin:6px 0;padding-left:18px}.ai-plan li{margin:2px 0}" +
    ".ai-tool{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin:0 0 10px;padding:10px 12px;border-radius:12px;background:var(--brand-soft);color:var(--soft-ink,var(--fg));border:1.5px solid var(--line)}" +
    ".ai-tool.ai-off{background:var(--surface);color:var(--muted)}" +
    ".ai-tb{display:flex;gap:6px}.ai-tb button{border:0;border-radius:10px;min-height:38px;padding:0 12px;font-weight:600;background:var(--brand);color:var(--brand-ink)}" +
    ".ai-tb .ai-l{background:var(--surface);color:var(--fg);border:1.5px solid var(--line)}" +
    ".ai-hello{background:var(--surface);border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;margin-bottom:12px}" +
    ".ai-sug{display:grid;gap:8px}.ai-sug button{text-align:left;border:1.5px solid var(--line);background:var(--surface);border-radius:12px;padding:10px 12px;min-height:44px}" +
    ".ai-warn{background:var(--race-t,#fbe2df);color:var(--race,#a3201a);border-radius:10px;padding:8px 12px;margin:0 0 10px;font-weight:600}" +
    ".ai-f{display:flex;align-items:flex-end;gap:8px;padding:10px 14px;border-top:2px solid var(--line);background:var(--surface)}" +
    ".ai-f .ai-in{display:flex;gap:8px;width:100%;align-items:flex-end}" +
    ".ai-f textarea{flex:1;resize:none;min-height:44px;max-height:140px;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--bg);font-size:16px}" +
    ".ai-btn{border:0;border-radius:12px;min-height:44px;padding:0 16px;font-weight:700;background:var(--brand);color:var(--brand-ink)}" +
    ".ai-btn[disabled]{opacity:.5}" +
    ".ai-set h4{font-size:16px;margin:16px 0 6px}.ai-set h4:first-child,.ai-set .ai-warn+h4{margin-top:4px}" +
    ".ai-s{color:var(--muted);font-size:14px;margin:0 0 8px}.ai-s a{color:inherit}" +
    ".ai-set .ai-lab{display:grid;gap:4px;padding:0;border:0;background:none;font-weight:600;font-size:14px}" +
    ".ai-set input[type=password],.ai-set textarea{width:100%;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--surface);font-size:16px}" +
    ".ai-mods{display:grid;gap:6px}.ai-mods label{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--surface)}.ai-mods span{color:var(--muted);font-size:14px}" +
    ".ai-row{display:flex;gap:12px;align-items:center;margin-top:14px}.ai-row .ai-l{border:1.5px solid var(--line);background:var(--surface);color:var(--fg);border-radius:12px;padding:0 16px;font-weight:600;min-height:44px}.ai-del{border:1.5px solid color-mix(in srgb,var(--race,#a3201a) 45%,var(--line));background:var(--surface);color:var(--race,#a3201a);border-radius:10px;min-height:40px;padding:0 14px;font-weight:600;margin-top:6px}" +
    ".hero-l .ai-hl{font-weight:700}";

  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var fab = document.createElement("button");
  fab.type = "button"; fab.className = "ai-fab"; fab.setAttribute("aria-label", "KI-Coach öffnen");
  fab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>Coach';
  document.body.appendChild(fab);

  var panel = document.createElement("div");
  panel.className = "ai-p"; panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "ai-title");
  panel.innerHTML =
    '<div class="ai-h"><h2 id="ai-title">KI-Coach</h2>' +
    '<button type="button" id="ai-new">Neu</button>' +
    '<button type="button" id="ai-cfg">Einstellungen</button>' +
    '<button type="button" class="ai-x" id="ai-close" aria-label="Schließen">×</button></div>' +
    '<div class="ai-b" id="ai-body"><div class="ai-in" id="ai-list"></div></div>' +
    '<form class="ai-f" id="ai-form"><div class="ai-in"><textarea id="ai-input" rows="1" placeholder="Frag deinen Coach …" aria-label="Nachricht an den Coach"></textarea>' +
    '<button type="submit" class="ai-btn" id="ai-send">Senden</button></div></form>';
  document.body.appendChild(panel);

  var list = panel.querySelector("#ai-list"), bodyEl = panel.querySelector("#ai-body"), input = panel.querySelector("#ai-input"),
    sendBtn = panel.querySelector("#ai-send"), form = panel.querySelector("#ai-form"), cfgBtn = panel.querySelector("#ai-cfg");

  /* Zusätzlich ein Link oben bei „Farben“ */
  var hl = document.querySelector(".hero-l");
  if (hl) { var b = document.createElement("button"); b.type = "button"; b.className = "hlink ai-hl"; b.setAttribute("data-aiopen", "1"); b.textContent = "KI-Coach"; hl.appendChild(b); }

  function draw() {
    list.innerHTML = chatHtml();
    sendBtn.textContent = busy ? "Stopp" : "Senden";
    sendBtn.disabled = false;
  }
  var liveRaf = 0;
  function drawLive() {
    if (liveRaf) return;
    liveRaf = requestAnimationFrame(function () {
      liveRaf = 0;
      var el = document.getElementById("ai-live");
      if (!el || !live) return;
      var near = bodyEl.scrollHeight - bodyEl.scrollTop - bodyEl.clientHeight < 80;
      el.innerHTML = assistantHtml(live.content, true);
      if (near) scrollEnd();
    });
  }
  function scrollEnd() { bodyEl.scrollTop = bodyEl.scrollHeight; }
  function grow() { input.style.height = "auto"; input.style.height = Math.min(140, input.scrollHeight) + "px"; }

  var lastFocus = null;
  function open() {
    if (!ls(KEY_LS)) { toSettings("Trag zuerst deinen API-Schlüssel ein, dann kann der Coach loslegen."); return; }
    lastFocus = document.activeElement;
    panel.hidden = false; document.body.classList.add("ai-open");
    draw(); scrollEnd(); input.focus();
  }
  function close(noFocus) {
    panel.hidden = true; document.body.classList.remove("ai-open");
    if (!noFocus && lastFocus && lastFocus.focus) lastFocus.focus();
  }
  /* Springt in den Bereich „Einstellungen“ zum Abschnitt KI-Coach */
  function toSettings(msg) {
    setWarn = msg || "";
    if (!panel.hidden) close(true);
    if (!window.TP) return;
    window.TP.go("einstellungen");
    var el = document.getElementById("set-coach");
    if (el) { el.scrollIntoView({ block: "start" }); var ki = document.getElementById("ai-key"); if (ki && !ki.value) ki.focus({ preventScroll: true }); }
  }

  fab.addEventListener("click", open);
  /* Für andere Bereiche (z. B. Sprachen): Coach öffnen und eine Nachricht vorschlagen */
  window.TPCOACH = { open: open, ask: function (text) { if (busy) { open(); return; } open(); if (!panel.hidden) { input.value = String(text || ""); grow(); input.focus(); } } };
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-aiopen]")) open(); });
  panel.querySelector("#ai-close").addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) close(); });
  cfgBtn.addEventListener("click", function () { toSettings(""); });
  panel.querySelector("#ai-new").addEventListener("click", function () {
    if (busy) return;
    if (chat.msgs.length && !confirm("Neues Gespräch beginnen? Das bisherige wird gelöscht. Angelegte Workouts bleiben.")) return;
    chat = { msgs: [], res: {} }; warn = ""; saveChat(); draw(); input.focus();
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) { if (abortCtl) abortCtl.abort(); return; }
    var t = input.value; input.value = ""; grow(); send(t);
  });
  input.addEventListener("input", grow);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && window.matchMedia("(pointer:fine)").matches) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit")); } });

  list.addEventListener("click", function (e) {
    var t = e.target.closest("button,[data-aisug]"); if (!t) return;
    if (t.hasAttribute("data-aisug")) { input.value = t.textContent; grow(); input.focus(); return; }
    if (t.hasAttribute("data-aiwo")) { close(); window.TP && window.TP.startWorkout(t.getAttribute("data-aiwo")); return; }
    if (t.hasAttribute("data-aiiv")) { var r = chat.res[t.getAttribute("data-aiiv")]; close(); if (r && r.p && window.TP) window.TP.startInterval(r.p); return; }
    if (t.hasAttribute("data-aigo")) { close(); window.TP && window.TP.go(t.getAttribute("data-aigo")); return; }
    if (t.hasAttribute("data-aijudo")) {
      var JP = window.TPJUDO && window.TPJUDO.planner;
      if (JP && JP.show) { close(true); if (!JP.show(t.getAttribute("data-aijudo"))) { open(); warn = "Die Einheit gibt es nicht mehr."; draw(); } }
      return;
    }
    if (t.hasAttribute("data-aiern")) {
      var ep = chat.res[t.getAttribute("data-aiern")];
      if (!ep || ep.kind !== "ern" || ep.status !== "offen" || busy) return;
      if (t.getAttribute("data-v") === "ok") {
        var eo = window.TPERN ? window.TPERN.coachApply(ep.tool, ep.norm) : { error: "Der Ernährungsbereich fehlt." };
        if (eo && eo.error) { ep.status = "fehler"; ep.fehler = eo.error; } else ep.status = "ok";
      } else ep.status = "nein";
      saveChat(); draw(); return;
    }
    if (t.hasAttribute("data-aiplan")) {
      var pr = chat.res[t.getAttribute("data-aiplan")];
      if (!pr || pr.kind !== "plan" || pr.status !== "offen" || busy) return;
      if (t.getAttribute("data-v") === "ok") {
        var out = window.TP && window.TP.planApply ? window.TP.planApply(pr.norm) : { error: "Plan-Änderungen gehen in dieser Version nicht." };
        if (out && out.error) { pr.status = "fehler"; pr.fehler = out.error; } else pr.status = "ok";
      } else pr.status = "nein";
      saveChat(); draw();
    }
  });
  /* Knöpfe „Mit Coach besprechen“ in der App: Coach öffnen, Frage vorschlagen */
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-aiask]"); if (!t) return;
    window.TPCOACH.ask(t.getAttribute("data-aiask"));
  });

  /* Einstellungen im Bereich „Einstellungen“ der App */
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest(".ai-set button"); if (!t) return;
    var root = t.closest(".ai-set");
    if (t.id === "ai-keydel") { if (confirm("API-Schlüssel von diesem Gerät löschen?")) { ls(KEY_LS, null); setWarn = ""; refresh("Schlüssel gelöscht."); } return; }
    if (t.id === "ai-save") {
      var k = (root.querySelector("#ai-key").value || "").trim();
      var c = cfg();
      var sel = root.querySelector('input[name="ai-model"]:checked'); if (sel) c.model = sel.value;
      c.profile = root.querySelector("#ai-prof").value || "";
      var hcb = root.querySelector("#ai-hc"); if (hcb) c.hc = hcb.checked;
      saveCfg(c);
      if (k) ls(KEY_LS, k);
      setWarn = k ? "" : "Ohne API-Schlüssel kann der Coach nicht antworten.";
      refresh(k ? "Coach-Einstellungen gespeichert." : "");
    }
  });
  function refresh(msg) { if (window.TP && window.TP.refresh) window.TP.refresh(msg); }

  /* Einzelne Anfrage ohne Chat (z. B. Foto vom Essen auswerten). Antwort als JSON nach schema
     (Structured Outputs, „output_config.format“). content: Inhalt der Nutzer-Nachricht (Text, Bilder).
     Ergebnis: Promise mit dem geprüften JSON-Objekt; Fehler als Error mit deutscher Meldung. */
  function anfrage(o) {
    if (!ls(KEY_LS)) return Promise.reject(new Error("Für die Foto-Erkennung braucht der KI-Coach deinen API-Schlüssel (Einstellungen → KI-Coach)."));
    var c = cfg(), m = MODELS.filter(function (x) { return x.id === c.model; })[0];
    var body = {
      model: m.id,
      max_tokens: 16000,
      system: o.system,
      messages: [{ role: "user", content: o.content }],
      output_config: { format: { type: "json_schema", schema: o.schema } }
    };
    if (m.id !== "claude-haiku-5-5") body.output_config.effort = o.effort || "medium";
    var headers = {
      "content-type": "application/json",
      "x-api-key": ls(KEY_LS) || "",
      "anthropic-version": API_VERSION,
      "anthropic-dangerous-direct-browser-access": "true"
    };
    if (m.fb) { body.fallbacks = "default"; headers["anthropic-beta"] = "server-side-fallback-2026-07-01"; }
    return fetch(API, { method: "POST", headers: headers, body: JSON.stringify(body), signal: o.signal }).then(function (res) {
      return res.text().then(function (t) {
        if (!res.ok) throw new Error(apiError(res.status, t));
        var msg = JSON.parse(t);
        if (msg.stop_reason === "refusal") throw new Error("Claude wollte dieses Bild nicht auswerten. Versuch ein anderes Foto.");
        if (msg.stop_reason === "max_tokens") throw new Error("Die Antwort war zu lang. Bitte nochmal versuchen.");
        var txt = (msg.content || []).filter(function (b) { return b && b.type === "text"; }).map(function (b) { return b.text; }).join("");
        try { return JSON.parse(txt); } catch (e) { throw new Error("Die Antwort war unvollständig. Bitte nochmal versuchen."); }
      });
    }, function (e) {
      if (e && e.name === "AbortError") throw e;
      throw new Error("Keine Verbindung zu Claude. Prüfe das Internet.");
    });
  }

  window.TPCoach = {
    anfrage: anfrage,
    hatSchluessel: function () { return !!ls(KEY_LS); },
    settingsHtml: settingsHtml,
    status: function () { var c = cfg(), m = MODELS.filter(function (x) { return x.id === c.model; })[0]; return { key: !!ls(KEY_LS), model: m ? m.n : "" }; },
    open: open
  };
  if (location.hash === "#einstellungen") refresh();
})();
