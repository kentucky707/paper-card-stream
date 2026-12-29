// Tokens aus Papier: Liegt eine Karte auf dem Tisch, die nicht zum Deck passt, wird sie mit allen Token-Bildern verglichen (daten/tokens.json).
// Der Fingerabdruck wählt nur aus. Passende Bilder kommen zu den Vorlagen, danach entscheidet die normale Erkennung wie bei jeder anderen Karte.
const Papiertokens = (() => {
  const NAH = 0.32, BESTE = 3; // Anteil abweichender Bits, bis zu dem ein Bild geladen wird, und wie viele Namen höchstens
  let verzeichnis = null; const bilder = new Map();
  const lade = () => verzeichnis ||= fetch('daten/tokens.json').then(a => { if (!a.ok) throw new Error(a.status); return a.json(); }).then(d => {
    if (d.worte !== WORTE) throw new Error('Verzeichnis passt nicht'); const b = Uint8Array.from(atob(d.tafel), c => c.charCodeAt(0));
    return { namen: d.namen, tokens: d.tokens.map(([id, seite, n, t]) => ({ id, seite, name: d.namen[n], typ: d.typen[t] })), suche: new Kartensuche(new Uint32Array(b.buffer)) };
  }).catch(e => { setTimeout(() => { verzeichnis = null; }, 30000); throw e; });
  const vorlage = t => { // Bildadressen von Scryfall ergeben sich aus der Kennung
    const k = t.id + t.seite, u = g => `https://cards.scryfall.io/${g}/${t.seite ? 'back' : 'front'}/${t.id[0]}/${t.id[1]}/${t.id}.jpg`;
    if (!bilder.has(k)) bilder.set(k, ladeVorlage({ name: t.name, img: u('normal'), klein: u('small'), typ: t.typ }).catch(() => { bilder.delete(k); return null; })); return bilder.get(k);
  };
  // Bestes Bild je Name, das ähnlichste zuerst: [{ t, s }]
  function aehnliche(v, er, q, erlaubt) {
    const je = new Map(); for (const a of ANTEILE) for (const lage of [q, kopfueber(q)]) for (const { i, s } of v.suche.naechste(fingerabdruck(er.merkmal(lage, null, a).m), erlaubt ? v.tokens.length : 12)) {
      const t = v.tokens[i], anteil = s / ABDRUCK.length; if (erlaubt && !erlaubt(t)) continue; if (!(je.get(t.name)?.s <= anteil)) je.set(t.name, { t, s: anteil });
    }
    return [...je.values()].sort((a, b) => a.s - b.s);
  }
  // Nach jedem Durchgang der Erkennung. Jede unbekannte Karte wird höchstens viermal nachgeschlagen, mit Abstand, falls gerade Glanz oder eine Hand stört.
  let beschaeftigt = false;
  async function pruefe(er) {
    if (beschaeftigt) return; const s = er.spuren.find(s => !s.name && !s.verdeckt && !s.fehlt && s.frei && !s.streifen && (s.versuche || 0) > 1 && (s.nachgeschlagen || 0) < 4 && !(s.wieder > er.runde)); if (!s) return;
    beschaeftigt = true; s.nachgeschlagen = (s.nachgeschlagen || 0) + 1; s.wieder = er.runde + 8 * s.nachgeschlagen;
    try {
      const v = await lade(); if (s.name || !er.spuren.includes(s) || er.bewegt?.(s.q)) return;
      const l = aehnliche(v, er, s.q), neu = await Promise.all(l.filter(e => e.s < NAH && e.s < l[0].s + 0.05).slice(0, BESTE).map(e => vorlage(e.t)));
      for (const n of neu) if (n && !er.vorlagen.some(a => a.img === n.img)) er.vorlagen.push(n);
    } catch { /* ohne Verbindung bleibt die Karte offen und lässt sich von Hand benennen */ } finally { beschaeftigt = false; }
  }
  // Von Hand benannt: die Ausgabe dieses Tokens, die der Karte auf dem Tisch am ähnlichsten sieht
  async function finde(name, er, q) {
    const n = name.trim().toLowerCase().replace(/\s+token$/, ''), v = await lade().catch(() => null), b = v && aehnliche(v, er, q, t => t.name.toLowerCase() === n)[0]; if (!b) return null;
    const m = await vorlage(b.t); return m && { ...m, s: b.s };
  }
  return { pruefe, finde, namen: () => lade().then(v => v.namen, () => []) };
})();
