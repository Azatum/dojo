/*
 * Essen per Foto: Bild aufnehmen oder wählen, verkleinern und vom KI-Coach (Claude) auswerten lassen.
 *
 * Zwei Arten:
 *  - „essen“: Foto vom Teller → Gericht, Portion, kcal, Eiweiß, Kohlenhydrate, Fett (geschätzt).
 *  - „packung“: Foto von Verpackung, Nährwerttabelle oder Zutatenliste → Produkt, Füllmenge,
 *    Nährwerte je 100 g/ml, Zutaten, Allergene, Mindesthaltbarkeit (abgelesen).
 *
 * Hier wird nichts gespeichert: Das Ergebnis geht an den Ernährungsbereich (ernaehrung.js), wo die
 * Person alles prüft, korrigiert und erst dann einträgt. Das Foto selbst bleibt nicht in der App.
 * Der Aufruf läuft über TPCoach.anfrage (coach.js) mit dem API-Schlüssel und Modell des Coachs.
 */
(function () {
  "use strict";

  var MAX_KANTE = 1568; /* längere Bildkante in Pixeln, mehr bringt der KI nichts */

  function nativ() { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); }
  function bereit() { return !!(window.TPCoach && window.TPCoach.anfrage); }
  function hatSchluessel() { return bereit() && window.TPCoach.hatSchluessel(); }

  /* Öffnet Kamera oder Bildauswahl. Muss direkt aus einem Klick heraus aufgerufen werden. */
  function waehlen(kamera, fertig) {
    var inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*";
    if (kamera) inp.setAttribute("capture", "environment");
    inp.style.display = "none";
    inp.addEventListener("change", function () {
      var f = inp.files && inp.files[0];
      if (inp.parentNode) inp.parentNode.removeChild(inp);
      if (f) fertig(f);
    });
    document.body.appendChild(inp);
    inp.click();
  }

  /* Bild laden, auf MAX_KANTE verkleinern, als JPEG. Liefert { data (Base64), media_type, vorschau (kleine Daten-URL) } */
  function verkleinern(file) {
    return new Promise(function (ok, fehler) {
      if (!file || !/^image\//.test(file.type || "image/")) { fehler(new Error("Das ist kein Bild.")); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth, h = img.naturalHeight;
          if (!w || !h) throw new Error("leer");
          function bild(kante, q) {
            var s = Math.min(1, kante / Math.max(w, h)), c = document.createElement("canvas");
            c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
            var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
            return c.toDataURL("image/jpeg", q);
          }
          var gross = bild(MAX_KANTE, 0.85), klein = bild(360, 0.7);
          URL.revokeObjectURL(url);
          ok({ data: gross.slice(gross.indexOf(",") + 1), media_type: "image/jpeg", vorschau: klein });
        } catch (e) { URL.revokeObjectURL(url); fehler(new Error("Das Bild ließ sich nicht lesen.")); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); fehler(new Error("Das Bild ließ sich nicht öffnen. Versuch ein JPG- oder PNG-Foto.")); };
      img.src = url;
    });
  }

  function zahl(v, max) { var x = typeof v === "number" ? v : parseFloat(String(v == null ? "" : v).replace(",", ".")); return isFinite(x) && x >= 0 ? Math.min(max, x) : 0; }
  function text(v, n) { return String(v == null ? "" : v).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n); }
  function rund(x, d) { var f = Math.pow(10, d || 0); return Math.round(x * f) / f; }

  /* ---------- Foto vom Essen ---------- */
  var SCHEMA_ESSEN = {
    type: "object", additionalProperties: false,
    required: ["ist_essen", "gericht", "bestandteile", "portion", "kcal", "eiweiss_g", "kohlenhydrate_g", "fett_g", "sicherheit", "hinweis", "plan_treffer"],
    properties: {
      ist_essen: { type: "boolean", description: "false, wenn auf dem Bild kein Essen oder Getränk mit Kalorien zu erkennen ist" },
      gericht: { type: "string", description: "Kurzer deutscher Name, max. 60 Zeichen, z. B. „Hähnchen mit Reis und Brokkoli“" },
      bestandteile: { type: "string", description: "Was erkannt wurde, mit geschätzter Menge, z. B. „ca. 150 g Hähnchen, 200 g Reis gekocht, 100 g Brokkoli, Soße“" },
      portion: { type: "string", description: "Geschätzte Gesamtmenge, z. B. „ca. 450 g“ oder „1 großer Teller“" },
      kcal: { type: "number", description: "Kalorien der ganzen sichtbaren Portion" },
      eiweiss_g: { type: "number" }, kohlenhydrate_g: { type: "number" }, fett_g: { type: "number" },
      sicherheit: { type: "string", enum: ["hoch", "mittel", "niedrig"], description: "Wie sicher die Schätzung ist" },
      hinweis: { type: "string", description: "Ein kurzer Satz, was unsicher ist (z. B. Öl, Soße, Portionsgröße). Leer, wenn nichts." },
      plan_treffer: { type: "string", description: "Wenn das Essen deutlich einem der geplanten Gerichte entspricht: dessen Name genau wie angegeben, sonst leer" }
    }
  };
  var SYS_ESSEN = "Du schätzt für eine Ernährungs-App die Nährwerte einer Mahlzeit auf einem Foto. " +
    "Erkenne das Gericht und seine Bestandteile. Schätze die Mengen über Größenvergleiche (Teller, Besteck, Hand, Verpackungen) und rechne mit typischer Zubereitung " +
    "(Öl, Butter, Soße, Dressing zählen mit; Kantinen- und Restaurantessen eher großzügig ansetzen). Gib Werte für die ganze sichtbare Portion an, nicht je 100 g. " +
    "Sei ehrlich bei der Sicherheit. Wenn kein Essen zu sehen ist, setze ist_essen auf false und alle Zahlen auf 0. Schreibe auf Deutsch, knapp und ohne Werbung.";

  function essen(bild, kontext) {
    if (!bereit()) return Promise.reject(new Error("Der KI-Coach ist nicht geladen."));
    var k = kontext || {}, t = "Bitte schätze dieses Essen.";
    if (k.mahlzeit) t += "\nMahlzeit laut Uhrzeit: " + k.mahlzeit + ".";
    if (k.plan && k.plan.length) t += "\nHeute geplant (für plan_treffer): " + k.plan.map(function (p) { return "„" + p + "“"; }).join(", ") + ".";
    if (k.notiz) t += "\nAngabe der Person: " + text(k.notiz, 200);
    return window.TPCoach.anfrage({
      system: SYS_ESSEN, schema: SCHEMA_ESSEN,
      content: [{ type: "image", source: { type: "base64", media_type: bild.media_type, data: bild.data } }, { type: "text", text: t }]
    }).then(function (r) {
      r = r || {};
      var plan = text(r.plan_treffer, 80);
      return {
        istEssen: r.ist_essen !== false,
        n: text(r.gericht, 80) || "Mahlzeit vom Foto",
        teile: text(r.bestandteile, 300), portion: text(r.portion, 60),
        kcal: Math.round(zahl(r.kcal, 5000)), p: rund(zahl(r.eiweiss_g, 500)), k: rund(zahl(r.kohlenhydrate_g, 800)), f: rund(zahl(r.fett_g, 400)),
        sicher: ["hoch", "mittel", "niedrig"].indexOf(r.sicherheit) >= 0 ? r.sicherheit : "niedrig",
        hinweis: text(r.hinweis, 200),
        plan: k.plan && k.plan.indexOf(plan) >= 0 ? plan : ""
      };
    });
  }

  /* ---------- Foto von Verpackung oder Nährwerttabelle ---------- */
  function schemaPackung(allergene) {
    return {
      type: "object", additionalProperties: false,
      required: ["ist_lebensmittel", "produkt", "marke", "fuellmenge", "einheit", "naehrwerte_gelesen", "werte_geschaetzt", "je100", "portion_g", "zutaten", "allergene", "mindesthaltbar", "sicherheit", "hinweis"],
      properties: {
        ist_lebensmittel: { type: "boolean", description: "false, wenn auf dem Bild kein Lebensmittel und keine Nährwertangabe zu sehen ist" },
        produkt: { type: "string", description: "Produkt auf Deutsch ohne Marke, kurz, z. B. „Skyr natur“ oder „Haferflocken zart“" },
        marke: { type: "string", description: "Marke, leer wenn nicht sichtbar" },
        fuellmenge: { type: "number", description: "Inhalt der ganzen Packung in g oder ml, 0 wenn nicht lesbar" },
        einheit: { type: "string", enum: ["g", "ml"] },
        naehrwerte_gelesen: { type: "boolean", description: "true, wenn die Nährwerte von einer Tabelle auf dem Bild abgelesen wurden" },
        werte_geschaetzt: { type: "boolean", description: "true, wenn keine Tabelle lesbar war und die Werte typische Werte für dieses Produkt sind" },
        je100: {
          type: "object", additionalProperties: false, required: ["kcal", "eiweiss_g", "kohlenhydrate_g", "fett_g"],
          properties: { kcal: { type: "number" }, eiweiss_g: { type: "number" }, kohlenhydrate_g: { type: "number" }, fett_g: { type: "number" } },
          description: "Nährwerte je 100 g bzw. 100 ml (nicht je Portion). Alles 0, wenn weder lesbar noch sinnvoll schätzbar."
        },
        portion_g: { type: "number", description: "Angegebene Portionsgröße in g/ml, 0 wenn keine" },
        zutaten: { type: "string", description: "Zutatenliste wie aufgedruckt (gekürzt auf das Wichtige), leer wenn nicht sichtbar" },
        allergene: { type: "array", items: { type: "string", enum: allergene }, description: "Enthaltene Allergene laut Zutatenliste oder Kennzeichnung (nicht „Kann Spuren enthalten“)" },
        mindesthaltbar: { type: "string", description: "Mindesthaltbarkeits- oder Verbrauchsdatum als JJJJ-MM-TT. Nur Monat und Jahr: letzter Tag des Monats. Leer, wenn nicht sichtbar." },
        sicherheit: { type: "string", enum: ["hoch", "mittel", "niedrig"] },
        hinweis: { type: "string", description: "Ein kurzer Satz, was nicht lesbar oder unsicher war. Leer, wenn nichts." }
      }
    };
  }
  var SYS_PACKUNG = "Du liest für eine Ernährungs-App Angaben von Lebensmittelverpackungen auf Fotos ab: Produkt, Marke, Füllmenge, Nährwerttabelle, Zutatenliste, Allergene und Mindesthaltbarkeit. " +
    "Lies genau ab und erfinde nichts. Nährwerte immer je 100 g bzw. 100 ml angeben; steht nur ein Wert je Portion da, rechne ihn mit der Portionsgröße um. " +
    "Ist keine Nährwerttabelle lesbar, das Produkt aber klar erkennbar, darfst du typische Werte schätzen und werte_geschaetzt auf true setzen. " +
    "Was nicht lesbar ist, bleibt leer bzw. 0. Schreibe auf Deutsch.";

  function packung(bild, kontext) {
    if (!bereit()) return Promise.reject(new Error("Der KI-Coach ist nicht geladen."));
    var k = kontext || {}, al = (k.allergene && k.allergene.length) ? k.allergene : ["gluten"];
    var heute = new Date(), t = "Bitte lies diese Verpackung ab. Heute ist der " + heute.getFullYear() + "-" + ("0" + (heute.getMonth() + 1)).slice(-2) + "-" + ("0" + heute.getDate()).slice(-2) + ".";
    if (k.notiz) t += "\nAngabe der Person: " + text(k.notiz, 200);
    return window.TPCoach.anfrage({
      system: SYS_PACKUNG, schema: schemaPackung(al),
      content: [{ type: "image", source: { type: "base64", media_type: bild.media_type, data: bild.data } }, { type: "text", text: t }]
    }).then(function (r) {
      r = r || {};
      var j = r.je100 || {}, mhd = /^\d{4}-\d{2}-\d{2}$/.test(r.mindesthaltbar || "") ? r.mindesthaltbar : "";
      return {
        istEssen: r.ist_lebensmittel !== false,
        n: text(r.produkt, 60) || "Produkt vom Foto", marke: text(r.marke, 40),
        g: Math.round(zahl(r.fuellmenge, 100000)) || null, u: r.einheit === "ml" ? "ml" : "g",
        gelesen: !!r.naehrwerte_gelesen, geschaetzt: !!r.werte_geschaetzt && !r.naehrwerte_gelesen,
        nw: { kcal: Math.round(zahl(j.kcal, 900)), p: rund(zahl(j.eiweiss_g, 100), 1), k: rund(zahl(j.kohlenhydrate_g, 100), 1), f: rund(zahl(j.fett_g, 100), 1) },
        portion: Math.round(zahl(r.portion_g, 5000)) || null,
        zutaten: text(r.zutaten, 600),
        al: (Array.isArray(r.allergene) ? r.allergene : []).filter(function (a, i, s) { return al.indexOf(a) >= 0 && s.indexOf(a) === i; }),
        ab: mhd,
        sicher: ["hoch", "mittel", "niedrig"].indexOf(r.sicherheit) >= 0 ? r.sicherheit : "niedrig",
        hinweis: text(r.hinweis, 200)
      };
    });
  }

  window.TPFOTO = { nativ: nativ, bereit: bereit, hatSchluessel: hatSchluessel, waehlen: waehlen, verkleinern: verkleinern, essen: essen, packung: packung };
})();
