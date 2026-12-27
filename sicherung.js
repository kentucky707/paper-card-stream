// Schutz für „Meine Decks“: dauerhafter Speicher, Zweitkopie im Browser und eine Sicherungsdatei, die sich selbst aktuell hält.
// Die Datei ist freiwillig. Beim Start wird sie eingelesen, nach jeder Änderung geschrieben. In ihr verschwindet nie ein Deck, das hier nur fehlt.
const Sicherung = (() => {
  const KANN = 'showSaveFilePicker' in window && 'showOpenFilePicker' in window && window.self === window.top;
  const TYP = [{ description: 'Papiertisch-Decks', accept: { 'application/json': ['.json'] } }];
  let griff = null, zustand = 'keine', fehler = '', wann = 0, dauerhaft = false, beiAenderung = () => { }, B = null;
  const db = new Promise((ja, nein) => { const a = indexedDB.open('papiertisch', 1); a.onupgradeneeded = () => a.result.createObjectStore('decks'); a.onsuccess = () => ja(a.result); a.onerror = () => nein(a.error); });
  const idb = async (art, f) => { const d = await db; return new Promise((ja, nein) => { const t = d.transaction('decks', art), a = f(t.objectStore('decks')); t.oncomplete = () => ja(a.result); t.onerror = t.onabort = () => nein(t.error); }); };
  const lies = k => idb('readonly', s => s.get(k)).catch(() => undefined), merke = (k, v) => idb('readwrite', s => s.put(v, k)).catch(() => { });
  const setze = (z, f = '') => { zustand = z; fehler = f; beiAenderung(); };
  const nacheinander = f => navigator.locks ? navigator.locks.request('pt-sicherung', f) : f(); // mehrere offene Tabs

  // Browser und Datei vereinen. Je Deck gewinnt die neuere Fassung. Ist sie nicht aus der älteren entstanden, wurde an zwei Geräten
  // unabhängig geändert: Dann bleibt die ältere Fassung als eigenes Deck erhalten. Eine Löschung gilt nur für die Fassung, die gelöscht wurde.
  function vereine(hier, dort) {
    const da = new Map(hier.decks.map(d => [d.id, d])), weg = new Map(), inhalt = d => JSON.stringify([d.name, d.modus, d.text]);
    for (const d of dort.decks) {
      const h = da.get(d.id); if (!h) { da.set(d.id, d); continue; }
      const [neu, alt] = d.zeit > h.zeit ? [d, h] : [h, d]; da.set(d.id, neu);
      if (inhalt(d) !== inhalt(h) && !(neu.ahnen.includes(alt.zeit) || (neu.ahnen.length === 30 && alt.zeit < neu.ahnen[0]))) { const id = `${d.id.slice(0, 26)}-${alt.zeit.toString(36)}`; if (!da.has(id)) da.set(id, { ...alt, id, name: `${alt.name.slice(0, 44)} (andere Fassung)` }); }
    }
    for (const d of [...hier.korb, ...dort.korb]) { const w = weg.get(d.id); if (!w || d.zeit > w.zeit || (d.zeit === w.zeit && !d.text && w.text)) weg.set(d.id, d); }
    for (const [id, d] of weg) if (da.has(id)) { if (d.zeit >= da.get(id).zeit) da.delete(id); else weg.delete(id); }
    return { decks: [...da.values()], korb: [...weg.values()] };
  }
  const gleich = (a, b) => { const n = x => JSON.stringify([x.decks, x.korb].map(l => l.map(d => `${d.id} ${d.zeit} ${d.weg} ${!d.text}`).sort())); return n(a) === n(b); };

  async function schreibe(neu) {
    const text = B.alsText(neu), w = await griff.createWritable(); // Chrome ersetzt die Datei erst beim Schließen, ein Abbruch lässt die alte stehen
    try { await w.write(text); await w.close(); } catch (e) { await w.abort?.().catch(() => { }); throw e; }
    if (await (await griff.getFile()).text() !== text) throw new Error('Die Sicherung ließ sich nicht prüfen.');
  }
  // aktion: Aufruf aus einem Klick heraus, dann darf der Browser nach der Erlaubnis fragen
  const abgleich = aktion => nacheinander(async () => {
    if (!griff) return;
    try {
      let e = await griff.queryPermission({ mode: 'readwrite' }); if (e !== 'granted' && aktion) e = await griff.requestPermission({ mode: 'readwrite' }).catch(() => 'prompt');
      if (e !== 'granted') return setze('erlaubnis');
      const text = await (await griff.getFile()).text(), dort = text.trim() ? B.ausText(text, true) : { decks: [], korb: [] };
      if (!dort) return setze('fehler', `„${griff.name}“ ist beschädigt oder keine Deck-Sicherung. Die Datei bleibt unverändert, deine Decks hier auch.`);
      const hier = B.bestand(), neu = vereine(hier, dort); // ab hier ohne Pause bis zum Übernehmen, damit keine Änderung dazwischenkommt
      if (!gleich(neu, hier) && !B.uebernimm(neu)) return setze('fehler', 'Der Speicher dieses Browsers ist voll oder gesperrt. Neue Decks aus der Sicherung fehlen hier.');
      if (!gleich(neu, dort)) await schreibe(neu);
      merke('kopie', neu); wann = Date.now(); setze('ok');
    } catch (e) { setze('fehler', e.name === 'NotFoundError' ? `„${griff.name}“ ist gerade nicht erreichbar. Deine Decks hier sind unverändert.` : `Die Sicherung hat nicht geklappt (${e.message}).`); }
  });
  async function verbinde(g) { griff = g; await merke('griff', g); await abgleich(true); }
  const wahl = async f => { try { return await f(); } catch (e) { if (e.name !== 'AbortError') setze('fehler', `Die Datei ließ sich nicht öffnen (${e.message}).`); return null; } };
  // Neue Datei: Der Speichern-Dialog leert eine vorhandene Datei sofort. Darum ein eigener Name je Tag und für vorhandene Dateien der Weg über „Öffnen“.
  async function neueDatei() { const t = new Date(), g = await wahl(() => showSaveFilePicker({ suggestedName: `papiertisch-decks-${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}.json`, types: TYP })); if (g) await verbinde(g); return !!g; }
  async function vorhandeneDatei() { const g = await wahl(async () => (await showOpenFilePicker({ types: TYP }))[0]); if (g) await verbinde(g); return !!g; }
  async function trenne() { griff = null; await idb('readwrite', s => s.delete('griff')).catch(() => { }); setze('keine'); }

  // b: { bestand(): { decks, korb }, alsText(bestand), ausText(text, streng): bestand|null, uebernimm(bestand): boolean, retten(kopie) }
  async function starte(b, f) {
    B = b; beiAenderung = f; navigator.storage?.persisted?.().then(j => { dauerhaft = j; beiAenderung(); }).catch(() => { });
    const kopie = await lies('kopie'); if (kopie) b.retten(kopie); geaendert(false);
    griff = await lies('griff') || null; if (griff) await abgleich(false); else beiAenderung();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && griff && Date.now() - wann > 60000) abgleich(false); }); // inzwischen am anderen Gerät geändert?
  }
  // Nach jeder Änderung an den Decks
  function geaendert(aktion) {
    const b = B.bestand(); if (b.decks.length + b.korb.length) merke('kopie', b);
    if (aktion && b.decks.length && !dauerhaft) navigator.storage?.persist?.().then(j => { dauerhaft = j; beiAenderung(); }).catch(() => { });
    return abgleich(aktion);
  }
  return { KANN, starte, geaendert, abgleich, vereine, neueDatei, vorhandeneDatei, trenne, stand: () => ({ zustand, fehler, wann, dauerhaft, datei: griff?.name || '' }) };
})();
