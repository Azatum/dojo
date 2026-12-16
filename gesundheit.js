/*
 * Health Connect (nur Android-App).
 *
 * Dünne Brücke zum nativen Plugin "Gesundheit" (GesundheitPlugin.kt). Die Oberfläche und die
 * Zuordnung der Trainings stehen in index.html (Einstellungen → Health Connect und Fortschritt).
 * Im Browser und in der iPhone-Web-App gibt es kein window.TPHC; dort bleibt alles ausgeblendet.
 *
 * window.TPHC:
 *   status()           {status:"ok"|"fehlt"|"update", granted:[...], android}
 *   request(types)     Berechtigungsdialog von Health Connect, liefert {granted:[...]}
 *   openSettings()     Health Connect öffnen (Rechte und Daten verwalten)
 *   install()          Health Connect im Play Store öffnen
 *   summary(days)      {schritte:[{d,n}], puls:{avg,min,max}, ruhepuls:{bpm,at}, schlaf:{min,start,end}}
 *   sessions(days)     Trainings anderer Apps {items:[{id,app,type,title,notes,start,end}]}
 *   write(items)       [{cid,type,title,notes,start,end,km}] schreiben; type als Name, z. B. "MARTIAL_ARTS"; rec "aktiv" = vom Handy aufgezeichnet (GPS) (gleiche cid ersetzt)
 *   remove(cids)       eigene Trainings in Health Connect löschen
 */
(function () {
  var cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
  if (cap.getPlatform && cap.getPlatform() !== "android") return;
  if (cap.isPluginAvailable && !cap.isPluginAvailable("Gesundheit")) return;

  function call(method, opts) {
    try { return cap.nativePromise("Gesundheit", method, opts || {}); }
    catch (e) { return Promise.reject(e); }
  }

  window.TPHC = {
    status: function () { return call("status"); },
    request: function (types) { return call("request", { types: types || [] }); },
    openSettings: function () { return call("openSettings"); },
    install: function () { return call("install"); },
    summary: function (days) { return call("summary", { days: days || 7 }); },
    sessions: function (days) { return call("sessions", { days: days || 14 }); },
    write: function (items) { return items && items.length ? call("write", { items: items }) : Promise.resolve({ written: 0 }); },
    remove: function (cids) { return cids && cids.length ? call("remove", { cids: cids }) : Promise.resolve({ removed: 0 }); }
  };
})();
