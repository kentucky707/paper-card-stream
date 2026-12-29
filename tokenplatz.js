// Rein digitale Plätze für Tokens: einer neben den Kreaturen, einer neben den Ländern.
// Sie liegen in der freien Fläche neben den Zonen und nehmen echten Karten keinen Platz weg.
const Tokenplatz = (() => {
  const NAMEN = { k: 'Kreatur-Tokens', l: 'Andere Tokens' }, LUECKE = 14;
  const breite = k => k.getappt ? 88 : 63, hoehe = k => k.getappt ? 63 : 88;
  // Karten nebeneinander, bei wenig Platz überlappend. s: Bildpunkte je Millimeter
  function reihe(karten, x, y, w, h, s, orte) {
    const b = karten.map(k => breite(k) * s), summe = b.reduce((a, c) => a + c, 0), n = karten.length, abstand = n > 1 ? Math.min(8, (w - 12 - summe) / (n - 1)) : 0; let px = x + 6;
    karten.forEach((k, i) => { orte.set(k.id, { x: px + b[i] / 2, y: y + h / 2, b: b[i], h: hoehe(k) * s, s }); px += b[i] + abstand; });
  }
  const bedarf = (karten, s) => 12 + karten.reduce((a, k) => a + breite(k) * s + 8, -8);
  // teile: Kacheln { d: [x, y, w, h] in Bildpunkten, r: [x, y, w, h] im Feld, z: Zone }, W: Breite der Fläche, leere: auch leere Plätze zeigen, plus: Feld zum Anlegen am Ende
  function rechne(teile, karten, W, mass, leere, plus) {
    const orte = new Map(), plaetze = [], felder = teile.filter(t => t.z?.art === 'feld'), alle = felder.length ? felder : teile; if (!alle.length) return { orte, plaetze };
    const ziel = { k: alle.find(t => /kreatur/i.test(t.z?.name)) || alle[0], l: alle.find(t => /l[aä]nd/i.test(t.z?.name)) || alle[alle.length - 1] }, belegt = [];
    for (const art of ['k', 'l']) {
      const l = karten.filter(k => k.tokenplatz === art); if (!l.length && !leere) continue;
      const [x, y, w, h] = ziel[art].d, s = Math.min(w / (ziel[art].r[2] * mass.b), h / 92), hier = [...teile.filter(t => t !== ziel[art]).map(t => t.d), ...belegt].filter(d => d[1] < y + h && d[1] + d[3] > y);
      const rechts = Math.min(W, ...hier.filter(d => d[0] >= x + w - 1).map(d => d[0])) - x - w - 2 * LUECKE, links = x - Math.max(0, ...hier.filter(d => d[0] + d[2] <= x + 1).map(d => d[0] + d[2])) - 2 * LUECKE;
      const pb = plus ? Math.max(24, 40 * s) + 8 : 0, will = Math.max(bedarf(l, s), 100 * s) + pb, anRechts = rechts >= Math.min(will, links), frei = Math.max(anRechts ? rechts : links, 63 * s + 12 + pb), pw = Math.min(will, frei);
      const px = Math.max(0, Math.min(W - pw, anRechts ? x + w + LUECKE : x - LUECKE - pw)), d = [px, y, pw, h]; belegt.push(d); plaetze.push({ art, name: NAMEN[art], d, pb }); reihe(l, px, y, pw - pb, h, s, orte);
    }
    return { orte, plaetze };
  }
  return { rechne, reihe, NAMEN };
})();
