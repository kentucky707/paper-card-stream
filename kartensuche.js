// Sucht eine frei gefilmte Karte unter allen Magic-Karten: Umrisse im Bild finden, Kartenfläche entzerren,
// als kurzen Fingerabdruck mit dem Verzeichnis (daten/fingerabdruck.bin) vergleichen. Läuft komplett im Browser.
if (typeof document === 'undefined' && typeof importScripts === 'function') importScripts('vendor/cv.js', 'geo.js', 'erkennung.js'); // läuft als Worker, damit die Seite flüssig bleibt
const ABDRUCK = (() => { // Vergleichspunkte: [Kanal, Feld]. Kanal 0 Helligkeit der ganzen Karte, Kanal 1 Rot gegen Blau im Bildfeld
  const p = []; for (let i = 0; i < ZELLEN; i++) if (i % RASTER.b && i % RASTER.b < RASTER.b - 1 && i >= RASTER.b && i < ZELLEN - RASTER.b) p.push([0, i]);
  for (let i = 0; i < ZELLEN; i++) if (inKunst(i)) p.push([1, i]); return p;
})();
const WORTE = Math.ceil(ABDRUCK.length / 32);
// Je Punkt ein Bit: heller (oder röter) als die Umgebung? Das übersteht Licht, Farbstich und Glanz.
function fingerabdruck(m) {
  const { b, h } = RASTER, R = 2, aus = new Uint32Array(WORTE), k = [new Float32Array(ZELLEN), new Float32Array(ZELLEN)];
  for (let i = 0; i < ZELLEN; i++) { k[0][i] = m[i * 3] + 2 * m[i * 3 + 1] + m[i * 3 + 2]; k[1][i] = m[i * 3] - m[i * 3 + 2]; }
  ABDRUCK.forEach(([c, i], n) => {
    const x = i % b, y = (i / b) | 0; let s = 0, z = 0;
    for (let v = Math.max(0, y - R); v <= Math.min(h - 1, y + R); v++) for (let u = Math.max(0, x - R); u <= Math.min(b - 1, x + R); u++) { s += k[c][v * b + u]; z++; }
    if (k[c][i] * z > s) aus[n >> 5] |= 1 << (n & 31);
  });
  return aus;
}
const bitzahl = v => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };

// Vierecke mit Kartenform aus Kanten. bild: { width, height, data } in Farbe
function kartenumrisse(bild) {
  const grau = CV.grayscale(bild, new CV.Image()), aus = [], minimal = bild.height * 0.16, nimm = q => {
    const l = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]), a = (l(0, 1) + l(2, 3)) / 2, b = (l(1, 2) + l(3, 0)) / 2, v = Math.min(a, b) / Math.max(a, b);
    if (Math.max(a, b) < minimal || v < 0.6 || v > 0.84) return; if (a > b) q = [q[1], q[2], q[3], q[0]]; // kurze Seite zuerst
    if (!aus.some(p => p.every((e, i) => Math.hypot(e[0] - q[i][0], e[1] - q[i][1]) < 3) || p.every((e, i) => Math.hypot(e[0] - q[(i + 2) % 4][0], e[1] - q[(i + 2) % 4][1]) < 3))) aus.push(q);
  };
  for (const [kern, schwelle] of [[2, 7], [6, 5], [12, 9]]) {
    const s = CV.adaptiveThreshold(grau, new CV.Image(), kern, schwelle), f = CV.findContours(s, []);
    for (const k of f) {
      if (k.length < minimal * 2) continue;
      const p = CV.approxPolyDP(k, k.length * 0.03); if (p.length === 4 && CV.isContourConvex(p)) { let q = p.map(e => [e.x, e.y]), fl = 0; q.forEach((e, i) => { const n = q[(i + 1) % 4]; fl += e[0] * n[1] - n[0] * e[1]; }); if (fl < 0) q.reverse(); nimm(q); }
      const r = kleinstesRechteck(k.map(e => [e.x, e.y])); if (r) nimm(viereck(r.x, r.y, r.w, r.b, r.h));
    }
  }
  const fl = q => flaecheVon(q); return aus.sort((a, b) => fl(b) - fl(a)).slice(0, 14);
}
// Kartenfläche entzerrt auf das Merkmalsraster bringen. rand: Zugabe oder Abzug je Seite, Anteil der Kartenbreite
function rasterAus(bild, q, rand) {
  const { width: W, height: H, data: d } = bild, T = eckenZuH(q), m = new Uint8Array(ZELLEN * 3), F = 3, B = 1 - 2 * rand, rv = rand * KARTE.b / KARTE.h, HV = 1 - 2 * rv;
  for (let r = 0; r < RASTER.h; r++) for (let s = 0; s < RASTER.b; s++) {
    let a0 = 0, a1 = 0, a2 = 0;
    for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) {
      const u = rand + (s + (i + 0.5) / F) / RASTER.b * B, v = rv + (r + (j + 0.5) / F) / RASTER.h * HV, t = T[6] * u + T[7] * v + T[8];
      const x = Math.min(W - 1, Math.max(0, ((T[0] * u + T[1] * v + T[2]) / t) | 0)), y = Math.min(H - 1, Math.max(0, ((T[3] * u + T[4] * v + T[5]) / t) | 0)), o = (y * W + x) * 4; a0 += d[o]; a1 += d[o + 1]; a2 += d[o + 2];
    }
    const o = (r * RASTER.b + s) * 3; m[o] = a0 / F / F; m[o + 1] = a1 / F / F; m[o + 2] = a2 / F / F;
  }
  return m;
}
const RAENDER = [0, 0.03, 0.06, -0.04]; // Umriss ist Karte, Hülle mit Rand oder nur der Innenrahmen
class Kartensuche {
  constructor(tafel) { this.tafel = tafel; this.n = tafel.length / WORTE; } // tafel: Uint32Array, WORTE je Karte
  naechste(f, anzahl = 6) {
    const t = this.tafel, aus = []; let grenze = 1e9;
    for (let i = 0, o = 0; i < this.n; i++, o += WORTE) {
      let s = 0; for (let w = 0; w < WORTE && s < grenze; w++) s += bitzahl(t[o + w] ^ f[w]);
      if (s < grenze) { aus.push({ i, s }); aus.sort((a, b) => a.s - b.s); if (aus.length > anzahl) aus.pop(); if (aus.length === anzahl) grenze = aus[anzahl - 1].s; }
    }
    return aus;
  }
  // Beste Treffer über alle Umrisse, Ränder und beide Leserichtungen: [{ i, s (Anteil abweichender Bits), q }]
  suche(bild, umrisse = kartenumrisse(bild)) {
    let r = this.pruefe(bild, umrisse, RAENDER);
    if (!(r[0]?.s <= SICHER)) r = [...r, ...this.pruefe(bild, rahmenlagen(bild), [0])]; // Karte im eingeblendeten Rahmen, Umriss nicht gefunden
    const best = new Map(); for (const t of r.sort((a, b) => a.s - b.s)) if (!best.has(t.i)) best.set(t.i, t);
    return [...best.values()].slice(0, 12);
  }
  pruefe(bild, umrisse, raender) {
    const aus = [];
    for (const q0 of umrisse) for (const q of [q0, kopfueber(q0)]) for (const rand of raender)
      for (const t of this.naechste(fingerabdruck(rasterAus(bild, q, rand)))) aus.push({ i: t.i, s: t.s / ABDRUCK.length, q });
    return aus;
  }
}
// Falsche Karten lagen in der Messung nie unter 0,25 (nachgestellte Bilder und echte Tischfotos), richtige meist unter 0,2. Der Abstand zur nächsten anderen Karte sichert zusätzlich ab.
const SICHER = 0.24, MOEGLICH = 0.34, VORSPRUNG = 0.05, RAHMEN = 0.8; // RAHMEN: Kartenhöhe im eingeblendeten Rahmen, Anteil der Bildhöhe
function rahmenlagen({ width: W, height: H }) {
  const aus = []; for (const f of [1, 0.93]) for (const dx of [-0.03, 0, 0.03]) for (const dy of [-0.03, 0, 0.03]) { const h = H * RAHMEN * f; aus.push(viereck(W / 2 + dx * H, H / 2 + dy * H, 0, h * KARTE.b / KARTE.h, h)); } return aus;
}

/* Verzeichnis: Kopf (Anzahl, WORTE, Stand JJJJMMTT), Fingerabdrücke, Scryfall-Kennungen (16 Byte), Kartengruppe (gleiche Zahl: gleiche Karte, anderes Bild) */
function liesVerzeichnis(puffer) {
  const [n, w, stand] = new Uint32Array(puffer, 0, 3); if (w !== WORTE || puffer.byteLength < 12 + n * (w * 4 + 18)) throw new Error('Verzeichnis passt nicht');
  const id = new Uint8Array(puffer, 12 + n * w * 4, n * 16), gruppe = new Uint16Array(puffer.slice(12 + n * (w * 4 + 16), 12 + n * (w * 4 + 18)));
  return { stand, gruppe, tafel: new Uint32Array(puffer, 12, n * w), id: i => [...id.subarray(i * 16, i * 16 + 16)].map(b => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-') };
}
// Fasst die Treffer eines Bildes zusammen: sicher, wenn die beste Karte passt und jede andere Karte deutlich schlechter ist.
function urteil(treffer, v) {
  const je = new Map(); for (const t of treffer) if (!je.has(v.gruppe[t.i])) je.set(v.gruppe[t.i], t);
  const [a, b] = [...je.values()]; const vor = b ? b.s - a?.s : 1;
  if (!a || a.s > MOEGLICH || (a.s > 0.26 && vor < 0.03)) return { sicher: false, karten: [] }; // Zufallstreffer gar nicht erst vorschlagen
  return { sicher: a.s <= SICHER && vor >= VORSPRUNG, karten: [...je].slice(0, 3).filter(([, t]) => t.s <= MOEGLICH).map(([gruppe, t]) => ({ gruppe, id: v.id(t.i), s: t.s })), q: a.q };
}
if (typeof document === 'undefined' && typeof importScripts === 'function') {
  let verz, suche;
  onmessage = async ({ data }) => {
    try {
      if (data.lade) { const a = await fetch(data.lade, { cache: 'force-cache' }); if (!a.ok) throw new Error(a.status); verz = liesVerzeichnis(await a.arrayBuffer()); suche = new Kartensuche(verz.tafel); return postMessage({ bereit: true, stand: verz.stand }); }
      postMessage({ urteil: urteil(suche.suche(data.bild), verz) });
    } catch (e) { postMessage({ fehler: String(e.message || e) }); }
  };
}
