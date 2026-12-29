// Kartenerkennung: vergleicht das entzerrte Feld mit dem leeren Feld, findet Kartenumrisse
// und ordnet sie den Karten des eigenen Decks über Bildvergleich zu. Läuft komplett im Browser.
const KARTE = { b: 63, h: 88 };
const RASTER = { b: 20, h: 28 };              // Merkmal: 20 x 28 Farbfelder je Karte
const ZELLEN = RASTER.b * RASTER.h;
const ANTEILE = [1, 0.94, 0.89];                // Karte im Umriss: ohne Hülle, dünner Rand, breiter farbiger Hüllenrand
const inKunst = i => { const x = i % RASTER.b, y = (i / RASTER.b) | 0; return y >= 3 && y < 15 && x >= 2 && x < 18; };
const GEWICHT = Float32Array.from({ length: ZELLEN }, (_, i) => inKunst(i) ? 1 : 0.12);

// Korrelation zweier Merkmale je Farbkanal, unempfindlich gegen Helligkeit und Farbstich.
function aehnlich(a, b, maske) {
  let sum = 0;
  for (let k = 0; k < 3; k++) {
    let n = 0, ma = 0, mb = 0;
    for (let i = 0; i < ZELLEN; i++) if (!maske || maske[i]) { const w = GEWICHT[i]; n += w; ma += w * a[i * 3 + k]; mb += w * b[i * 3 + k]; }
    if (n < 40) return -1;
    ma /= n; mb /= n; let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < ZELLEN; i++) if (!maske || maske[i]) { const w = GEWICHT[i], x = a[i * 3 + k] - ma, y = b[i * 3 + k] - mb; ab += w * x * y; aa += w * x * x; bb += w * y * y; }
    sum += ab / Math.sqrt(aa * bb + 1);
  }
  return sum / 3;
}
// Ähnlichkeit weniger Felder zweier Aufnahmen vom selben Tisch. Hier zählt auch die Farbe selbst, denn das Licht ist dasselbe.
function streifenGleich(a, b, maske) {
  let n = 0, d = 0, ab = 0, aa = 0, bb = 0; for (let i = 0; i < ZELLEN; i++) n += maske[i]; if (n < 30) return -1;
  for (let k = 0; k < 3; k++) {
    let ma = 0, mb = 0; for (let i = 0; i < ZELLEN; i++) if (maske[i]) { ma += a[i * 3 + k]; mb += b[i * 3 + k]; } ma /= n; mb /= n; d += Math.abs(ma - mb) / 3;
    for (let i = 0; i < ZELLEN; i++) if (maske[i]) { const x = a[i * 3 + k] - ma, y = b[i * 3 + k] - mb; ab += x * y; aa += x * x; bb += y * y; }
  }
  return ab / Math.sqrt(aa * bb + 1) - d / 90;
}
// Jedes Farbfeld nur mit seiner Umgebung vergleichen: Glanz und Schatten ändern Flächen, aber kaum die Zeichnung darin.
function lokal(m) {
  const { b, h } = RASTER, R = 2, o = new Float32Array(ZELLEN * 3);
  for (let k = 0; k < 3; k++) for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
    const y1 = Math.min(h - 1, y + R), x0 = Math.max(0, x - R), x1 = Math.min(b - 1, x + R); let n = 0, s = 0, q = 0;
    for (let j = Math.max(0, y - R); j <= y1; j++) for (let i = x0; i <= x1; i++) { const a = m[(j * b + i) * 3 + k]; n++; s += a; q += a * a; }
    const mw = s / n; o[(y * b + x) * 3 + k] = (m[(y * b + x) * 3 + k] - mw) / (Math.sqrt(Math.max(0, q / n - mw * mw)) + 12) * 30;
  }
  return o;
}
// Standardländer gibt es mit Hunderten Bildern, das große Manasymbol unten bleibt aber gleich.
const LAND = /^(Snow-Covered )?(Plains|Island|Swamp|Mountain|Forest|Wastes)$/;
const SYMBOL = Uint8Array.from({ length: ZELLEN }, (_, i) => { const x = i % RASTER.b, y = (i / RASTER.b) | 0; return y >= 17 && y < 26 && x >= 2 && x < 18 ? 1 : 0; });
function symbolGleich(a, b) {
  let sum = 0;
  for (let k = 0; k < 3; k++) {
    let n = 0, ma = 0, mb = 0, ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < ZELLEN; i++) if (SYMBOL[i]) { n++; ma += a[i * 3 + k]; mb += b[i * 3 + k]; }
    ma /= n; mb /= n; for (let i = 0; i < ZELLEN; i++) if (SYMBOL[i]) { const x = a[i * 3 + k] - ma, y = b[i * 3 + k] - mb; ab += x * y; aa += x * x; bb += y * y; }
    sum += ab / Math.sqrt(aa * bb + 1);
  }
  return sum / 3;
}
// Ohne erkannte Karte ist die Leserichtung offen: aufrecht oder nach rechts getappt annehmen, nie auf dem Kopf.
const aufrecht = w => { w = Math.atan2(Math.sin(w), Math.cos(w)); return w <= -Math.PI / 3 ? w + Math.PI : w > Math.PI * 2 / 3 ? w - Math.PI : w; };
// Merkmal aus einem fertigen Kartenbild (Scryfall).
function merkmalAusBild(img) {
  const c = document.createElement('canvas'), f = 4; c.width = RASTER.b * f; c.height = RASTER.h * f;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(ZELLEN * 3);
  for (let r = 0; r < RASTER.h; r++) for (let s = 0; s < RASTER.b; s++) for (let k = 0; k < 3; k++) {
    let t = 0; for (let a = 0; a < f; a++) for (let b = 0; b < f; b++) t += d[((r * f + a) * c.width + s * f + b) * 4 + k];
    m[(r * RASTER.b + s) * 3 + k] = t / f / f;
  }
  return m;
}
// Konvexe Hülle und kleinstes umschließendes Rechteck.
function kleinstesRechteck(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const halb = q => { const h = []; for (const v of q) { while (h.length > 1 && kr(h.at(-2), h.at(-1), v) <= 0) h.pop(); h.push(v); } h.pop(); return h; };
  const h = [...halb(p), ...halb([...p].reverse())]; let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length], w = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(w), s = Math.sin(w);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of h) { const u = x * c + y * s, v = y * c - x * s; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const fl = (x1 - x0) * (y1 - y0);
    if (!best || fl < best.fl) { const u = (x0 + x1) / 2, v = (y0 + y1) / 2; best = { fl, x: u * c - v * s, y: u * s + v * c, b: x1 - x0, h: y1 - y0, w }; }
  }
  return best;
}

// Viereck einer Karte in Millimetern: oben links, oben rechts, unten rechts, unten links (in Leserichtung).
const viereck = (x, y, w, b = KARTE.b, h = KARTE.h) => { const c = Math.cos(w), s = Math.sin(w); return [[-b, -h], [b, -h], [b, h], [-b, h]].map(([u, v]) => [x + (u * c - v * s) / 2, y + (u * s + v * c) / 2]); };
const kopfueber = q => [q[2], q[3], q[0], q[1]];
const mitteVon = q => [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];
const winkelVon = q => Math.atan2(q[1][1] - q[0][1] + q[2][1] - q[3][1], q[1][0] - q[0][0] + q[2][0] - q[3][0]);
const flaecheVon = q => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
const abstandVon = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const TISCHREST = 26, KANTE = 20;               // Farbabstand zum leeren Feld, Sprung an einer Kartenkante

class Erkenner {
  constructor() {
    this.leinwand = document.createElement('canvas'); this.bild = new Bild(this.leinwand);
    this.kopie = document.createElement('canvas'); this.ctx = this.kopie.getContext('2d', { willReadFrequently: true });
    this.vorlagen = [];                         // { name, img, m: Uint8Array }
    this.laender = {};                          // Standardland -> { name, img }, falls es nicht in der Deckliste steht
    this.symbole = {};                          // Standardland -> mittleres Merkmal
    this.frist = 280;
    this.fort = [];                             // kürzlich verschwundene Karten, falls sie wieder auftauchen
    this.spuren = []; this.rest = []; this.restAlt = []; this.nr = Date.now() % 1e9; /* nach dem Neuladen keine alten Kennungen vergeben, sonst springen Markierung und Foto beim Gegenüber auf eine andere Karte */ this.ebene = 0; this.leer = null; this.vorher = null; this.gestoert = 0;
    this.anteil = null; this.anteilStimmen = {}; // wie viel vom Umriss die Karte in dieser Hülle ausfüllt
  }
  // Entzerrtes Bild des Feldes mit 2 Bildpunkten je Millimeter
  hole(video, ecken, mass) {
    const f = Math.min(2, 1600 / mass.b); this.f = f; this.mass = mass; this.ecken = ecken;
    const W = this.W = Math.round(mass.b * f), H = this.H = Math.round(mass.h * f);
    if (this.leinwand.width !== W || this.leinwand.height !== H) { this.leinwand.width = this.kopie.width = W; this.leinwand.height = this.kopie.height = H; }
    this.bild.zeichne(video, eckenZuH(ecken), [{ r: [0, 0, 1, 1], d: [0, 0, W, H] }]);
    this.ctx.drawImage(this.leinwand, 0, 0);
    return this.px = this.ctx.getImageData(0, 0, W, H).data;
  }
  // Halbe Auflösung reicht für Umrisse und dämpft Rauschen.
  klein(px) {
    const w = this.w = this.W >> 1, h = this.h = this.H >> 1, o = new Uint8Array(w * h * 3), W = this.W;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) {
      const i = (y * 2 * W + x * 2) * 4 + k; o[(y * w + x) * 3 + k] = (px[i] + px[i + 4] + px[i + W * 4] + px[i + W * 4 + 4]) >> 2;
    }
    return o;
  }
  merkeLeer(video, ecken, mass) { const k = this.klein(this.hole(video, ecken, mass)); this.leer = k.slice(); this.runde = 0; this.vergessen(k); this.leerMass = `${this.w}x${this.h}`; this.spuren = []; this.rest = []; this.restAlt = []; this.vorher = null; this.gestoert = 0; this.merkbild = null; }
  // Wohin ist das Kamerabild gerutscht? Vergleicht mit dem letzten ruhigen Bild und liefert die neuen Feldecken.
  // Von selbst nur bei eindeutigem Ergebnis: Punkte weit über das Feld verteilt, und kaum etwas ist an seinem Platz geblieben.
  versatz(k, sicher = true) {
    const alt = this.merkbild?.length === k.length ? this.merkbild : this.leer; if (!alt || alt.length !== k.length) return null;
    const { w, h } = this, r = findeVersatz(alt, k, w, h); this.letzterVersatz = r; if (!r || r.bewegt < 4) return null;
    if (sicher ? r.treffer < 16 || r.weite < w * 0.25 || r.hoehe < h * 0.15 || r.ruhend > r.treffer * 0.5 : r.treffer < 10) return null;
    const K = eckenZuH(this.ecken), ecken = [[0, 0], [w, 0], [w, h], [0, h]].map(p => { const [u, v] = abbilden(r.H, ...p); return abbilden(K, u / w, v / h); });
    return istKonvex(ecken) && ecken.every(p => p.every(n => n > -0.6 && n < 1.6)) ? ecken : null;
  }
  // Das leere Feld neu lernen, während Karten liegen: alles, was sich vom Tisch abhebt, wird aus dem Bild herausgerechnet.
  // Die Karten behalten ihre Namen, sobald sie an ihrem neuen Platz wiedererkannt werden.
  lerneUmKarten(video, ecken, mass) {
    const alt = [...this.spuren.filter(s => s.name && !s.verdeckt), ...this.fort]; this.merkeLeer(video, ecken, mass); const k = this.klein(this.px); this.leer = k.slice(); this.vergessen(k, null, true);
    this.fort = alt.map(s => Object.assign(s, { seit: Date.now() }));
  }
  get bereit() { return !!this.leer; }

  // Kleine Verschiebung der Kamera (bis etwa 7 mm) am leeren Bild ausgleichen.
  ausrichten(k) {
    const { w, h, leer } = this, R = 7, g = this.verstaerkung(k), grau = (b, i, v) => b[i * 3] * v[0] + b[i * 3 + 1] * v[1] + b[i * 3 + 2] * v[2], eins = [1, 1, 1], punkte = [];
    for (let y = R + 3; y < h - R - 3; y += 5) for (let x = R + 3; x < w - R - 3; x += 5) { const i = y * w + x, a = grau(leer, i + 3, g) - grau(leer, i - 3, g), b = grau(leer, i + 3 * w, g) - grau(leer, i - 3 * w, g); if (Math.abs(a) + Math.abs(b) > 45) punkte.push(i); }
    if (punkte.length < 25) return; // gleichmäßiger Tisch: Verschiebung ist unsichtbar und stört nicht
    // Kanten vergleichen statt Helligkeit, damit ein Schatten nicht als Verschiebung zählt
    const kosten = (dx, dy) => { let s = 0; for (const i of punkte) { const j = i + dy * w + dx; s += Math.min(60, Math.abs(grau(k, j + 3, eins) - grau(k, j - 3, eins) - grau(leer, i + 3, g) + grau(leer, i - 3, g))) + Math.min(60, Math.abs(grau(k, j + 3 * w, eins) - grau(k, j - 3 * w, eins) - grau(leer, i + 3 * w, g) + grau(leer, i - 3 * w, g))); } return s; };
    const null0 = kosten(0, 0); let best = [null0, 0, 0];
    for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) { const c = kosten(dx, dy); if (c < best[0]) best = [c, dx, dy]; }
    const [, bx, by] = best; for (let dy = by - 1; dy <= by + 1; dy++) for (let dx = bx - 1; dx <= bx + 1; dx++) { const c = kosten(dx, dy); if (c < best[0]) best = [c, dx, dy]; }
    // Bei Streifen (Holzmaserung) ist nur eine Richtung messbar: die andere dann nicht raten
    if (best[1]) { const c = kosten(0, best[2]); if (c < best[0] * 1.12) best = [c, 0, best[2]]; }
    if (best[2]) { const c = kosten(best[1], 0); if (c < best[0] * 1.12) best = [c, best[1], 0]; }
    if (best[0] > null0 * 0.85 || !(best[1] || best[2])) return;
    const [, dx, dy] = best, neu = new Uint8Array(leer.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const j = (Math.min(h - 1, Math.max(0, y - dy)) * w + Math.min(w - 1, Math.max(0, x - dx))) * 3, i = (y * w + x) * 3; neu[i] = leer[j]; neu[i + 1] = leer[j + 1]; neu[i + 2] = leer[j + 2]; }
    this.leer = neu; const mx = dx * 2 / this.f, my = dy * 2 / this.f;
    for (const s of this.spuren) this.setze(s, s.q.map(([x, y]) => [x + mx, y + my]));
  }
  verstaerkung(k) {
    const n = k.length, g = [1, 1, 1];
    for (let c = 0; c < 3; c++) { const q = []; for (let i = c; i < n; i += 3 * 97) if (this.leer[i] > 20) q.push(k[i] / this.leer[i]); q.sort((a, b) => a - b); g[c] = Math.min(2.2, Math.max(0.45, q[q.length >> 1] || 1)); }
    return g;
  }
  // Was liegt auf dem Tisch? Licht ändert sich weich, Karten haben Kanten. Erst die zusammenhängende Tischfläche suchen,
  // daraus den Lichtunterschied an jeder Stelle schätzen und dann vergleichen.
  maske(k) {
    const { w, h, leer } = this, n = w * h, g = this.verstaerkung(k), d = new Int16Array(n * 3);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) d[i * 3 + c] = k[i * 3 + c] - leer[i * 3 + c] * g[c];
    const glatt = new Uint8Array(n);
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x; let e = 0;
      for (let c = 0; c < 3; c++) e = Math.max(e, Math.abs(d[(i + 2) * 3 + c] - d[(i - 2) * 3 + c]), Math.abs(d[(i + 2 * w) * 3 + c] - d[(i - 2 * w) * 3 + c]));
      glatt[i] = e < KANTE ? 1 : 0;
    }
    const mm2 = (2 / this.f) ** 2, { marke, liste } = this.flecken(glatt), gross = new Uint8Array(liste.length + 1); let tisch = 0;
    for (const f of liste) if (f.n * mm2 > KARTE.b * KARTE.h * 2.2) { gross[f.nr] = 1; tisch += f.n; }
    // Lichtunterschied in groben Feldern, Lücken unter Karten aus der Nachbarschaft füllen
    const B = 8, bw = Math.ceil(w / B), bh = Math.ceil(h / B), L = new Float32Array(bw * bh * 3), F = new Float32Array(bw * bh * 3), N = new Uint8Array(bw * bh);
    if (tisch > n * 0.06) {
      for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
        let z = 0; const s = [0, 0, 0], t = [0, 0, 0]; for (let y = by * B; y < Math.min(h, by * B + B); y++) for (let x = bx * B; x < Math.min(w, bx * B + B); x++) { const i = y * w + x; if (gross[marke[i]]) { z++; for (let c = 0; c < 3; c++) { s[c] += d[i * 3 + c]; t[c] += leer[i * 3 + c]; } } }
        const b = by * bw + bx; if (z >= 12) { N[b] = 1; for (let c = 0; c < 3; c++) { L[b * 3 + c] = s[c] / z; F[b * 3 + c] = t[c] / z; } }
      }
      let voll = N.slice(), offen = true;
      while (offen) { offen = false; const nx = voll.slice(); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const b = y * bw + x; if (voll[b]) continue; let z = 0; const s = [0, 0, 0]; for (const [q, ok] of [[b - 1, x], [b + 1, x < bw - 1], [b - bw, y], [b + bw, y < bh - 1]]) if (ok && voll[q]) { z++; for (let c = 0; c < 3; c++) s[c] += L[q * 3 + c]; } if (z) { nx[b] = 1; for (let c = 0; c < 3; c++) L[b * 3 + c] = s[c] / z; } else offen = true; } voll = nx; }
      for (let r = 0; r < 60; r++) for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const b = y * bw + x; if (N[b]) continue; for (let c = 0; c < 3; c++) L[b * 3 + c] = (L[(x ? b - 1 : b) * 3 + c] + L[(x < bw - 1 ? b + 1 : b) * 3 + c] + L[(y ? b - bw : b) * 3 + c] + L[(y < bh - 1 ? b + bw : b) * 3 + c]) / 4; }
    }
    const m = new Uint8Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = Math.max(0, Math.min(bw - 1.001, (x + 0.5) / B - 0.5)), fy = Math.max(0, Math.min(bh - 1.001, (y + 0.5) / B - 0.5)), x0 = fx | 0, y0 = fy | 0, u = fx - x0, v = fy - y0, a = y0 * bw + x0, i = y * w + x; let r = 0, r2 = N[a] ? 0 : 255;
      const x1 = x0 < bw - 1 ? 1 : 0, y1 = y0 < bh - 1 ? bw : 0;
      for (let c = 0; c < 3; c++) {
        const l = (L[a * 3 + c] * (1 - u) + L[(a + x1) * 3 + c] * u) * (1 - v) + (L[(a + y1) * 3 + c] * (1 - u) + L[(a + y1 + x1) * 3 + c] * u) * v;
        r = Math.max(r, Math.abs(d[i * 3 + c] - l)); if (r2 < 255) r2 = Math.max(r2, Math.abs(d[i * 3 + c] - l * leer[i * 3 + c] / Math.max(12, F[a * 3 + c]))); // Licht wirkt als Zuschlag (Glanz) oder als Faktor (Schatten)
      }
      r = Math.min(r, r2);
      m[i] = r > TISCHREST ? 1 : 0;
    }
    const filter = (q, mind) => { const o = new Uint8Array(n); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; o[i] = q[i - w - 1] + q[i - w] + q[i - w + 1] + q[i - 1] + q[i] + q[i + 1] + q[i + w - 1] + q[i + w] + q[i + w + 1] >= mind ? 1 : 0; } return o; };
    return filter(filter(m, 5), 5);
  }
  // Karten ohne Vergleich mit dem leeren Feld suchen: alles, was sich mit deutlichen Kanten von der Tischfläche abhebt.
  // Findet Karten, die beim Merken schon dalagen, und nimmt sie nachträglich aus dem leeren Feld heraus.
  vergessen(k, m, alles = false) {
    const { w, h } = this, n = w * h, mm = 2 / this.f, glatt = new Uint8Array(n); let neu = 0;
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; let e = 0; for (let c = 0; c < 3; c++) e = Math.max(e, Math.abs(k[(i + 2) * 3 + c] - k[(i - 2) * 3 + c]), Math.abs(k[(i + 2 * w) * 3 + c] - k[(i - 2 * w) * 3 + c])); glatt[i] = e < KANTE ? 1 : 0; }
    const { marke, liste } = this.flecken(glatt), tisch = new Set(liste.filter(f => f.n * mm * mm > KARTE.b * KARTE.h * 2.2).map(f => f.nr)), z = new Uint8Array(n);
    for (let i = 0; i < n; i++) z[i] = tisch.has(marke[i]) || m?.[i] ? 0 : 1;
    if (alles) {
      const loch = new Uint8Array(n).fill(1), R = Math.ceil(5 / mm), { marke: mk, liste: teile } = this.flecken(this.kern(z, 1)), gross = new Set(teile.filter(f => f.n * mm * mm > 700).map(f => f.nr));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (gross.has(mk[y * w + x])) for (let v = Math.max(0, y - R); v <= Math.min(h - 1, y + R); v++) loch.fill(0, v * w + Math.max(0, x - R), v * w + Math.min(w, x + R + 1));
      this.fuelle(loch); return gross.size;
    }
    for (const f of this.flecken(this.kern(z, 3)).liste) {
      if (f.n * mm * mm < 2500) continue; const form = this.kartenform(f); if (!form) continue;
      if (this.spuren.some(s => Math.hypot(s.x - mitteVon(form.q)[0], s.y - mitteVon(form.q)[1]) < 30)) continue;
      if (!this.vorlagen.length || !this.sicher(this.bestimmeFrei(form.q))) continue; // nur Karten aus der Deckliste, sonst gälten Muster einer Matte als Karten
      // Tischfarbe rundherum weich in die Kartenfläche übernehmen
      const loch = new Uint8Array(n).fill(1); this.raeume(loch, form.q, 6); this.fuelle(loch); neu++;
    }
    return neu;
  }
  // Tischfarbe vom Rand her weich in die Lücken des leeren Felds übernehmen
  fuelle(loch) {
    const { w, h } = this, quelle = this.leer.slice(), S = new Float32Array(w * h * 4);
    const lauf = (start, schritt, laenge) => { let d = 0, j = -1; for (let n = 0, i = start; n < laenge; n++, i += schritt) { if (loch[i]) { j = i * 3; d = 0; continue; } d++; if (j < 0) continue; const g = 1 / d; for (let c = 0; c < 3; c++) S[i * 4 + c] += quelle[j + c] * g; S[i * 4 + 3] += g; } };
    for (let y = 0; y < h; y++) { lauf(y * w, 1, w); lauf(y * w + w - 1, -1, w); } for (let x = 0; x < w; x++) { lauf(x, w, h); lauf((h - 1) * w + x, -w, h); }
    for (let i = 0; i < w * h; i++) if (!loch[i] && S[i * 4 + 3]) for (let c = 0; c < 3; c++) this.leer[i * 3 + c] = S[i * 4 + c] / S[i * 4 + 3];
  }
  flecken(m) {
    const { w, h } = this, marke = new Int32Array(w * h), aus = [], st = [];
    for (let s = 0; s < w * h; s++) {
      if (!m[s] || marke[s]) continue;
      const nr = aus.length + 1, f = { nr, n: 0, x0: w, x1: 0, y0: h, y1: 0, rand: [] }; st.push(s); marke[s] = nr;
      while (st.length) {
        const i = st.pop(), x = i % w, y = (i / w) | 0; f.n++;
        if (x < f.x0) f.x0 = x; if (x > f.x1) f.x1 = x; if (y < f.y0) f.y0 = y; if (y > f.y1) f.y1 = y;
        let r = false;
        for (const j of [x && i - 1, x < w - 1 && i + 1, y && i - w, y < h - 1 && i + w]) { if (!j || !m[j]) { r = true; continue; } if (!marke[j]) { marke[j] = nr; st.push(j); } }
        if (r) f.rand.push([x, y]);
      }
      aus.push(f);
    }
    return { marke, liste: aus };
  }
  // Nur kräftige Flächen behalten: dünne Reste (Maserung, Kabel, Schattenkanten) fallen weg.
  kern(m, r = 4) {
    const { w, h } = this, summe = q => { const S = new Int32Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let z = 0; for (let x = 0; x < w; x++) { z += q[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + z; } } return S; };
    const zaehle = (S, x, y) => { const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1); return S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]; };
    const voll = (2 * r + 1) ** 2, A = summe(m), k = new Uint8Array(w * h), o = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) k[y * w + x] = zaehle(A, x, y) > voll * 0.9 ? 1 : 0;
    const K = summe(k); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = m[y * w + x] && zaehle(K, x, y) ? 1 : 0;
    return o;
  }
  // Viereck eines Flecks, falls er wie eine Karte aussieht. Verträgt eine leicht schräg hängende Kamera.
  // zurNot: auch eine zu große, unbekannte Fläche gilt als Karte, wenn sie sich nicht anders erklären lässt.
  kartenform(fl, zurNot = false) {
    const mm = 2 / this.f, r = kleinstesRechteck(fl.rand.slice()); if (!r) return null;
    const w = aufrecht(r.b < r.h ? r.w : r.w + Math.PI / 2), c = Math.cos(w), s = Math.sin(w), b = Math.min(r.b, r.h), h = Math.max(r.b, r.h), eck = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => {
      let best = null, bw = -1e9; for (const [x, y] of fl.rand) { const u = ((x - r.x) * c + (y - r.y) * s) / b, v = ((y - r.y) * c - (x - r.x) * s) / h, z = a * u + e * v; if (z > bw) { bw = z; best = [x, y]; } } return [best[0] + a * 0.5 * c - e * 0.5 * s, best[1] + a * 0.5 * s + e * 0.5 * c];
    });
    const q = eck.map(([x, y]) => [(x + 0.5) * mm, (y + 0.5) * mm]), kurz = (abstandVon(q[0], q[1]) + abstandVon(q[3], q[2])) / 2, lang = (abstandVon(q[1], q[2]) + abstandVon(q[0], q[3])) / 2, fl4 = flaecheVon(q);
    // Dicke Hüllen, ein hoher Stapel oder ein ungenauer Maßstab lassen Karten größer erscheinen als gemessen.
    const gross = kurz > 78 || lang > 108, amRand = fl.x0 < 3 || fl.y0 < 3 || fl.x1 > this.w - 4 || fl.y1 > this.h - 4;
    if (kurz < 42 || lang < 59) return null;
    const flach = (gross || amRand) && this.einfarbig(this.merkmal(q).m), stapel = amRand && flach; // ein Stapel darf über den Feldrand hinausragen
    if (kurz > (stapel ? 120 : 100) || lang > (stapel ? 150 : 138) || kurz / lang < 0.58 || kurz / lang > (stapel ? 1 : 0.87)) return null;
    if (fl4 / (r.b * r.h * mm * mm) < 0.85 || fl.n * mm * mm / fl4 < 0.6) return null;
    // Ein Schatten oder Fleck hat keine geraden Kanten: der Rand muss dem Viereck folgen
    let nah = 0; for (const [x, y] of fl.rand) { const p = [(x + 0.5) * mm, (y + 0.5) * mm]; let d = 1e9; for (let i = 0; i < 4; i++) { const a = q[i], e = q[(i + 1) % 4]; d = Math.min(d, Math.abs((e[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (e[1] - a[1])) / abstandVon(a, e)); } if (d < 3) nah++; }
    if (nah * mm <= (kurz + lang) * 1.3) return null;
    if (gross && !flach && !(zurNot && kurz < 92 && lang < 124) && !(this.vorlagen.length && this.sicher(this.bestimmeFrei(q)))) return null;
    return { q, w };
  }
  // Ein aufgefächerter oder über den Rand ragender Stapel verdeckter Karten: darin die einfarbige oberste Karte suchen.
  stapelIn(fl, frei) {
    const mm = 2 / this.f, r = kleinstesRechteck(fl.rand.slice()); if (!r) return null;
    const w = aufrecht(r.b < r.h ? r.w : r.w + Math.PI / 2), b = Math.min(r.b, r.h) * mm, h = Math.max(r.b, r.h) * mm; if (b < KARTE.b * 0.95 || h < KARTE.h * 0.95 || b > 125 || h > 150 || fl.n * mm * mm / (b * h) < 0.78) return null;
    const c = Math.cos(w), s = Math.sin(w), X = (r.x + 0.5) * mm, Y = (r.y + 0.5) * mm, du = Math.max(0, b - KARTE.b) / 2 - 4, dv = Math.max(0, h - KARTE.h) / 2 - 4;
    for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]]) {
      const u = i * Math.max(0, du), v = j * Math.max(0, dv), q = viereck(X + u * c - v * s, Y + u * s + v * c, w), e = this.merkmal(q, frei);
      if (e.sicht > 0.97 && this.einfarbig(e.m, 12)) { const g = (a, d) => [X + a * b / 2 * c - d * h / 2 * s, Y + a * b / 2 * s + d * h / 2 * c]; return { q, umriss: [g(-1, -1), g(1, -1), g(1, 1), g(-1, 1)] }; }
    }
    return null;
  }
  // Mögliche Kartenlagen in einem Fleck aus mehreren Karten: an jede gerade Kante und jede vorstehende Ecke eine Karte legen.
  eckLagen(fl) {
    const mm = 2 / this.f, w = this.w, da = new Set(fl.rand.map(([x, y]) => y * w + x)), kette = [], start = fl.rand[0]; let p = start, von = 4;
    // Umriss der Reihe nach ablaufen
    const N = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    for (let n = 0; n < 6000; n++) {
      kette.push([(p[0] + 0.5) * mm, (p[1] + 0.5) * mm]); let q = null;
      for (let i = 1; i <= 8; i++) { const r = (von + i) % 8, a = [p[0] + N[r][0], p[1] + N[r][1]]; if (a[0] >= 0 && a[0] < w && da.has(a[1] * w + a[0])) { q = a; von = (r + 4) % 8; break; } }
      if (!q || n > 2 && q[0] === start[0] && q[1] === start[1]) break; p = q;
    }
    if (kette.length < 60) return [];
    // Auf gerade Stücke vereinfachen (Douglas-Peucker, 2.5 mm)
    const halb = kette.length >> 1, behalte = new Set([0, halb, kette.length - 1]), st = [[0, halb], [halb, kette.length - 1]];
    while (st.length) { const [a, b] = st.pop(), A = kette[a], B = kette[b], L = abstandVon(A, B) || 1; let bi = -1, bd = 2.5; for (let i = a + 1; i < b; i++) { const d = Math.abs((B[0] - A[0]) * (A[1] - kette[i][1]) - (A[0] - kette[i][0]) * (B[1] - A[1])) / L; if (d > bd) { bd = d; bi = i; } } if (bi > 0) { behalte.add(bi); st.push([a, bi], [bi, b]); } }
    const e = [...behalte].sort((a, b) => a - b).map(i => kette[i]), kanten = []; e.forEach((a, i) => { const b = e[(i + 1) % e.length], l = abstandVon(a, b); if (l > 22) kanten.push([a, b, l]); });
    const { h, W, H, f } = this, T = [], drin = q => { const x = Math.round(q[0] / mm), y = Math.round(q[1] / mm); return x >= 0 && y >= 0 && x < w && y < h; };
    // Bei schräger Kamera sind Karten am Rand kleiner als in der Mitte: übliche Größe von den frei liegenden übernehmen
    const g0 = this.spuren.filter(s => s.frei && s.name && !s.verdeckt).map(s => Math.sqrt(flaecheVon(s.q) / KARTE.b / KARTE.h)).sort((a, b) => a - b), groessen = g0.length > 1 ? [g0[g0.length >> 1], g0[g0.length >> 1] * 0.94] : [1, 0.94];
    for (const [a, b, l] of kanten.sort((x, y) => y[2] - x[2]).slice(0, 12)) {
      const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-u[1], u[0]]; // Umlauf rechtsherum: innen liegt bei +n
      for (const g of groessen) for (const [breit, tief] of [[KARTE.b * g, KARTE.h * g], [KARTE.h * g, KARTE.b * g]]) { if (l > breit + 12) continue; for (const [o, r] of [[a, 1], [b, -1]]) {
        const m = [o[0] + u[0] * r * breit / 2 + n[0] * tief / 2, o[1] + u[1] * r * breit / 2 + n[1] * tief / 2]; if (!drin(m)) continue;
        const wi = aufrecht(Math.atan2(u[1], u[0]) + (breit < tief ? 0 : Math.PI / 2));
        if (!T.some(t => Math.hypot(t[0] - m[0], t[1] - m[1]) < 3 && Math.abs(Math.sin(t[2] - wi)) < 0.06 && t[3] === g)) T.push([...m, wi, g]);
      } }
    }
    return T.map(([x, y, wi, g]) => viereck(x, y, wi, KARTE.b * g, KARTE.h * g));
  }
  // Oberste, ganz sichtbare Karte in einer Gruppe überlappender Karten.
  oberste(fl, frei, belegt) {
    let best = null; const anteile = this.anteil ? [this.anteil] : ANTEILE, lagen = this.eckLagen(fl).filter(l => { const [x, y] = mitteVon(l), w = winkelVon(l); return this.merkmal(l, frei).sicht > 0.84 && !belegt.some(s => Math.hypot(s.x - x, s.y - y) < 6 && Math.abs(Math.sin(s.w - w)) < 0.3); });
    for (const l of lagen) for (const a of anteile) { const t = this.bestimme(l, null, a); if (this.sicher(t) && (!best || t.p > best.p)) best = t; }
    if (!best || best.p < 0.8) for (const l of lagen) { const t = this.bestimmeLand(l); if (t && (!best || t.p > best.p)) best = { ...t, q: t.q.map(([x, y]) => [x + t.dx, y + t.dy]) }; }
    if (!best || best.land) return best;
    // Lage genau einpassen, davon hängen die Karten darunter ab
    const wert = q => aehnlich(lokal(this.merkmal(q, null, best.anteil).m), best.v.l ||= lokal(best.v.m)); best.p = wert(best.q);
    for (const z of [2, 1, 0.6]) for (let mal = 0; mal < 3; mal++) { const [mx, my] = mitteVon(best.q), alt = best.q; let q0 = null; for (const [dx, dy, dw] of [[z, 0, 0], [-z, 0, 0], [0, z, 0], [0, -z, 0], [0, 0, z / 80], [0, 0, -z / 80]]) { const c = Math.cos(dw), s = Math.sin(dw), q = alt.map(([x, y]) => [mx + dx + (x - mx) * c - (y - my) * s, my + dy + (x - mx) * s + (y - my) * c]), p = wert(q); if (p > best.p + 0.002) { best.p = p; q0 = q; } } if (!q0) break; best.q = q0; }
    return best;
  }
  // Was ragt unter einer ganz sichtbaren Karte hervor? Aufgefächerte Karten zeigen je einen Streifen mit demselben Kartenrand.
  // Liefert ihre Lagen, die nächste zuerst.
  faecher(T, m) {
    const { w, h, W, H, f, px } = this, mm = 2 / f, O = T[0], b = abstandVon(T[0], T[1]), t = abstandVon(T[0], T[3]), wi = winkelVon(T), c = Math.cos(wi), s = Math.sin(wi), an = (u, v) => [O[0] + u * c - v * s, O[1] + u * s + v * c];
    const da = (u, v) => { const [x, y] = an(u, v), X = Math.floor(x / mm), Y = Math.floor(y / mm); return X >= 0 && Y >= 0 && X < w && Y < h && m[Y * w + X]; };
    // Je Seite: wie weit reicht die Kartenfläche über den Rand der oberen Karte hinaus?
    const seiten = [['x', -1], ['x', 1], ['y', -1], ['y', 1]].map(([achse, r]) => {
      const quer = achse === 'x' ? t : b, tief = achse === 'x' ? b : t, l = []; for (let q = 4; q < quer - 3; q += 3) { let d = 1.5, luecke = 0, ende = 0; for (; d < tief + 60; d += 1) { const a = r < 0 ? -d : tief + d; if (achse === 'x' ? da(a, q) : da(q, a)) { ende = d; luecke = 0; } else if (++luecke > 2) break; } l.push(ende); }
      const lang = l.filter(d => d > 4.5); if (lang.length < l.length * 0.5) return { achse, r, weit: 0 };
      lang.sort((x, y) => x - y); return { achse, r, weit: lang[lang.length >> 1] + 0.5, l };
    });
    const wahl = a => seiten.filter(z => z.achse === a).sort((x, y) => y.weit - x.weit)[0], X = wahl('x'), Y = wahl('y'), haupt = X.weit > Y.weit ? X : Y, neben = haupt === X ? Y : X; if (haupt.weit < 5) return [];
    const laengs = haupt.achse === 'x', quer = laengs ? t : b, tief = laengs ? b : t, r = haupt.r, grenze = haupt.weit;
    // Farbverlauf quer durch die Streifen, gemittelt entlang der Kante. n: Abstand nach außen (negativ: in der oberen Karte), k: Neigung
    const farbe = (n, q, k) => { const a = n + k * (q - quer / 2), e = r < 0 ? -a : tief + a, [x, y] = laengs ? an(e, q) : an(q, e), i = (Math.min(H - 1, Math.max(0, Math.round(y * f))) * W + Math.min(W - 1, Math.max(0, Math.round(x * f)))) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    const v0 = neben.weit && neben.r > 0 ? neben.weit : 4, v1 = quer - (neben.weit && neben.r < 0 ? neben.weit : 4), TIEFE = 5, S = 0.5, zeile = (n, k) => { const z = [0, 0, 0]; let a = 0; for (let q = v0; q < v1; q += 2) { const p = farbe(n, q, k); a++; for (let i = 0; i < 3; i++) z[i] += p[i]; } return z.map(e => e / a); };
    const muster = []; for (let i = 0; i <= TIEFE / S; i++) muster.push(zeile(-i * S, 0));
    const gleich = (n, k) => { let g = 0, sa = 0, sb = 0, sab = 0; const A = muster, B = A.map((_, i) => zeile(n - i * S, k)); for (let q = 0; q < 3; q++) { const ma = A.reduce((x, y) => x + y[q], 0) / A.length, mb = B.reduce((x, y) => x + y[q], 0) / A.length; for (let i = 0; i < A.length; i++) { const x = A[i][q] - ma, y = B[i][q] - mb; sab += x * y; sa += x * x; sb += y * y; } g += (ma - mb) ** 2; } return sab / Math.sqrt(sa * sb + 1) * Math.min(1, Math.sqrt((sb + 1) / (sa + 1)) * 2); };
    const kand = []; for (let n = 5; n < grenze - 4; n += S) { let best = [-1, 0]; for (const k of [0, 0.02, -0.02, 0.04, -0.04, 0.06, -0.06]) { const g = gleich(n, k); if (g > best[0]) best = [g, k]; } kand.push([best[0], n, best[1]]); }
    this.verlauf = kand;
    const kanten = [[1, grenze, 0]]; for (const k of kand.slice().sort((x, y) => y[0] - x[0])) { if (k[0] < 0.72) break; if (kanten.every(a => Math.abs(a[1] - k[1]) >= 7)) kanten.push(k); else if (kanten[0].length === 3 && grenze - k[1] < 4.5 && !kanten[0].genau) { kanten[0] = [1, k[1], k[2]]; kanten[0].genau = true; } }
    // Neigung der untersten Karte am Umriss messen
    if (!kanten[0].genau) { const p = []; haupt.l.forEach((d, i) => { if (Math.abs(d + 0.5 - grenze) < 7) p.push([4 + i * 3 - quer / 2, d + 0.5]); }); if (p.length > 8) { const mx = p.reduce((a, q) => a + q[0], 0) / p.length, my = p.reduce((a, q) => a + q[1], 0) / p.length, k = p.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / p.reduce((a, q) => a + (q[0] - mx) ** 2, 1); if (Math.abs(k) < 0.09) { kanten[0][1] = my - k * mx; kanten[0][2] = k; } } }
    return kanten.sort((x, y) => x[1] - y[1]).map(([, n, k]) => {
      const g = neben.weit ? neben.weit * n / grenze * neben.r : 0, d = n * r, dreh = Math.atan(k) * (laengs ? (r < 0 ? 1 : -1) : (r < 0 ? -1 : 1)), [mx, my] = laengs ? an(b / 2 + d, t / 2 + g) : an(b / 2 + g, t / 2 + d);
      return viereck(mx, my, wi + dreh, b, t);
    });
  }
  // Name eines schmalen Streifens: sichtbare Felder mit den Karten des Decks vergleichen. Die Farbe des Lichts kommt von der Karte darüber.
  bestimmeStreifen(q, frei, oben, nurLand = false) {
    const a = this.anteil || oben?.anteil || 0.94, zaehle = e => { let n = 0; for (let i = 0; i < ZELLEN; i++) n += e.maske[i]; return n; }; if (zaehle(this.merkmal(q, frei, a)) < 12) return null;
    let licht = [1, 1, 1]; if (oben) { const o = this.merkmal(oben.q, null, a).m; licht = [0, 1, 2].map(k => { const v = []; for (let i = k; i < ZELLEN * 3; i += 6) if (oben.v.m[i] > 25) v.push((o[i] + 4) / (oben.v.m[i] + 4)); v.sort((x, y) => x - y); return v[v.length >> 1] || 1; }); }
    const kand = this.vorlagen.concat(Object.values(this.laender).filter(l => l.m && !this.vorlagen.some(v => v.name === l.name))), best = new Map();
    // Der Umriss sitzt auf ein bis zwei Millimeter genau: beste Lage in der Nähe nehmen
    for (const dx of [0, 1.8, -1.8]) for (const dy of [0, 1.8, -1.8]) { const e = this.merkmal(q.map(([x, y]) => [x + dx, y + dy]), frei, a), zahl = zaehle(e); if (zahl < 10) continue; for (const v of kand) {
      if (nurLand && !LAND.test(v.name)) continue; let d = 0, sab = 0, sa = 0, sb = 0; for (let k = 0; k < 3; k++) { let ma = 0, mb = 0; for (let i = 0; i < ZELLEN; i++) if (e.maske[i]) { ma += e.m[i * 3 + k] / licht[k]; mb += v.m[i * 3 + k]; } ma /= zahl; mb /= zahl; d += Math.abs(ma - mb) / 3; for (let i = 0; i < ZELLEN; i++) if (e.maske[i]) { const x = e.m[i * 3 + k] / licht[k] - ma, y = v.m[i * 3 + k] - mb; sab += x * y; sa += x * x; sb += y * y; } }
      const p = sab / Math.sqrt(sa * sb + 1) - d / 90; if (!(best.get(v.name)?.p > p)) best.set(v.name, { v, p, q, anteil: a, sicht: zahl / ZELLEN });
    } }
    const l = [...best.values()].sort((x, y) => y.p - x.p); return l[0] && { ...l[0], abstand: l[0].p - (l[1]?.p ?? 0), zweiter: l[1]?.v.name };
  }
  // Reicht der Vorsprung im ganzen Deck nicht, unter den Standardländern entscheiden: unter einem Land liegt fast immer ein Land.
  streifenName(q, frei, oben) {
    // Gleiche Länder liegen oft beieinander: zuerst mit denen vergleichen, die offen auf dem Tisch liegen, auch wenn diese Ausgabe nicht im Deck steht
    if (oben && LAND.test(oben.v.name)) {
      const best = new Map(), offene = [{ v: oben.v, q: oben.q }, ...this.spuren.filter(s => s.frei && !s.fehlt && LAND.test(s.name || '')).map(s => ({ v: { name: s.name, img: s.img }, q: s.q }))].map(o => ({ v: o.v, m: this.merkmal(o.q).m }));
      let mitte = [0, 0], hoch = 0; const sieh = (dx, dy) => { let besser = false; for (const lage of [q, kopfueber(q)]) { const e = this.merkmal(lage.map(([x, y]) => [x + dx, y + dy]), frei); for (const o of offene) { const p = streifenGleich(e.m, o.m, e.maske), alt = best.get(o.v.name); if (alt && alt.p >= p) continue; if (p > Math.max(...[...best.values()].map(a => a.p), -1)) { besser = true; let v = RASTER.h, b = 0; for (let i = 0; i < ZELLEN; i++) if (e.maske[i]) { const z = (i / RASTER.b) | 0; v = Math.min(v, z); b = Math.max(b, z); } hoch = b - v; } best.set(o.v.name, { v: o.v, p }); } } if (besser) mitte = [dx, dy]; };
      for (const weite of [1.6, 0.8, 0.4]) { const [x, y] = mitte; for (const dx of [0, weite, -weite]) for (const dy of [0, weite, -weite]) sieh(x + dx, y + dy); }
      // Ein Streifen über die ganze Höhe zeigt Bild und Textfeld. Unten am Rand sehen sich alle Länder ähnlich, dort muss es genauer passen.
      const [a, b] = [...best.values()].sort((x, y) => y.p - x.p); if (a && a.p > (hoch > RASTER.h * 0.7 ? 0.9 : 0.94) && a.p - (b?.p ?? 0) > 0.1) return a;
    }
    const t = this.bestimmeStreifen(q, frei, oben); if (!t || t.p < 0.78) return null; if (t.abstand > 0.06) return { v: t.v, p: t.p };
    if (!oben || !LAND.test(oben.v.name)) return null;
    const l = this.bestimmeStreifen(q, frei, oben, true); return l && l.p > t.p - 0.05 && l.abstand > 0.085 ? { v: l.v, p: l.p, vermutet: true } : null;
  }
  // Überdeckte Karten behalten: Der noch sichtbare Streifen muss aussehen wie vorher. decken: Vierecke der Karten darüber.
  streifenBleibt(s, m, decken) {
    const e = this.merkmal(s.q, m), T = eckenZuH(s.q), D = decken.map(q => homographie(q, EINHEIT)), z = new Uint8Array(ZELLEN); let n = 0, gut = 0, voll = 0;
    const g = [0, 1, 2].map(c => { const v = []; for (let i = 0; i < ZELLEN; i++) if (s.m[i * 3 + c] > 20) { const [x, y] = abbilden(T, (i % RASTER.b + 0.5) / RASTER.b, (((i / RASTER.b) | 0) + 0.5) / RASTER.h); if (!D.some(d => { const [a, b] = abbilden(d, x, y); return a > -0.02 && b > -0.02 && a < 1.02 && b < 1.02; })) v.push(e.m[i * 3 + c] / s.m[i * 3 + c]); } v.sort((a, b) => a - b); return Math.min(2, Math.max(0.5, v[v.length >> 1] || 1)); });
    for (let i = 0; i < ZELLEN; i++) {
      const [x, y] = abbilden(T, (i % RASTER.b + 0.5) / RASTER.b, (((i / RASTER.b) | 0) + 0.5) / RASTER.h); if (D.some(d => { const [a, b] = abbilden(d, x, y); return a > -0.02 && b > -0.02 && a < 1.02 && b < 1.02; })) continue;
      n++; if (!e.maske[i]) continue; voll++; if ([0, 1, 2].every(c => Math.abs(e.m[i * 3 + c] - s.m[i * 3 + c] * g[c]) < 32)) { gut++; z[i] = 1; }
    }
    if (n < 20 || voll <= n * 0.75) return null; return gut > n * 0.5 ? z : gut < n * 0.45 ? false : null; // false: dort liegt sicher etwas anderes
  }
  // Farbfelder einer gedachten Karte im Viereck q; optional nur Flächen aus der Maske. a: Anteil der Karte am Umriss.
  merkmal(q, frei, a = 1) {
    const m = new Uint8Array(ZELLEN * 3), maske = frei && new Uint8Array(ZELLEN), { f, W, H, px } = this, T = eckenZuH(q); let sicht = 0;
    for (let r = 0; r < RASTER.h; r++) for (let s = 0; s < RASTER.b; s++) {
      const z = r * RASTER.b + s; let R = 0, G = 0, B = 0, n = 0, ok = 0;
      for (let i = 0; i < 3; i++) for (let e = 0; e < 3; e++) {
        const u = 0.5 + ((s + (e + 0.5) / 3) / RASTER.b - 0.5) * a, v = 0.5 + ((r + (i + 0.5) / 3) / RASTER.h - 0.5) * a, t = T[6] * u + T[7] * v + T[8];
        const X = Math.round((T[0] * u + T[1] * v + T[2]) / t * f), Y = Math.round((T[3] * u + T[4] * v + T[5]) / t * f);
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const j = (Y * W + X) * 4; R += px[j]; G += px[j + 1]; B += px[j + 2]; n++;
        if (frei && frei[Math.min(this.h - 1, Y >> 1) * this.w + Math.min(this.w - 1, X >> 1)]) ok++;
      }
      if (n) { m[z * 3] = R / n; m[z * 3 + 1] = G / n; m[z * 3 + 2] = B / n; }
      if (frei && ok >= 6) { maske[z] = 1; sicht++; }
    }
    return { m, maske, sicht: frei ? sicht / ZELLEN : 1 };
  }
  // Beste Karte für eine Lage; beide Leserichtungen werden geprüft.
  bestimme(q, frei, a = 1) {
    const kand = [], lagen = [q, kopfueber(q)], [mx, my] = mitteVon(q);
    for (const l of [0, 1]) {
      const e = this.merkmal(lagen[l], frei, a); if (e.sicht < 0.4) return null; const f = lokal(e.m);
      for (const v of this.vorlagen) kand.push({ v, l, q: lagen[l], p: aehnlich(f, v.l ||= lokal(v.m), e.maske), sicht: e.sicht });
    }
    kand.sort((x, y) => y.p - x.p); const namen = new Set(), top = [];
    for (const k of kand) { if (namen.has(k.v.name)) continue; namen.add(k.v.name); top.push(k); if (top.length === 5) break; }
    // Feinausrichtung nur für die besten Kandidaten
    for (const [dx, dy, dw] of [[2, 0, 0], [-2, 0, 0], [0, 2, 0], [0, -2, 0], [0, 0, 0.03], [0, 0, -0.03], [1.5, 1.5, 0], [-1.5, -1.5, 0], [1.5, -1.5, 0], [-1.5, 1.5, 0]]) {
      const zu = [], c = Math.cos(dw), s = Math.sin(dw);
      for (const k of top) { const n = lagen[k.l].map(([x, y]) => [mx + dx + (x - mx) * c - (y - my) * s, my + dy + (x - mx) * s + (y - my) * c]), e = zu[k.l] ||= (z => ({ f: lokal(z.m), maske: z.maske }))(this.merkmal(n, frei, a)), p = aehnlich(e.f, k.v.l, e.maske); if (p > k.p) { k.p = p; k.q = n; } }
    }
    top.sort((x, y) => y.p - x.p);
    return top[0] && { ...top[0], anteil: a, abstand: top[0].p - (top[1]?.p ?? 0) };
  }
  // Frei liegende Karte: Hüllenrand mitprüfen. Gleiche Hüllen im Deck: der gefundene Anteil gilt danach zuerst.
  // Liegt genau auf der Karte jetzt eine andere, wie auf dem Friedhof? Rahmen und Textfeld ähneln sich, das sieht sonst wie halb verdeckt aus.
  vertauscht(s, l, m, bewegt) {
    if (s.streifen || l.sicht < 0.55 || !s.name && !s.m) return false;
    // Etwas, das eine Karte nur teilweise verdeckt, ragt über sie hinaus: eine Nachbarkarte, ein Arm. Ist ringsum nichts, liegt eine Karte auf der anderen.
    const b = abstandVon(s.q[0], s.q[1]), h = abstandVon(s.q[0], s.q[3]), T = homographie(EINHEIT, s.q), mm = 2 / this.f; let n = 0, voll = 0;
    const andere = this.spuren.filter(a => a !== s && !a.fehlt && Math.hypot(a.x - s.x, a.y - s.y) < 140).map(a => homographie(a.q, EINHEIT));
    for (const d of [14, 18, 22]) for (let i = 0; i < 80; i++) {
      const t = i / 80 * 4, k = t | 0, f = t - k, u = [f, 1, 1 - f, 0][k], v = [0, f, 1, 1 - f][k], [x, y] = abbilden(T, 0.5 + (u - 0.5) * (1 + 2 * d / b), 0.5 + (v - 0.5) * (1 + 2 * d / h));
      if (andere.some(A => { const [p, q] = abbilden(A, x, y); return p > -0.06 && q > -0.05 && p < 1.06 && q < 1.05; })) continue;
      const X = Math.round(x / mm), Y = Math.round(y / mm); if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue; n++; voll += m[Y * this.w + X];
    }
    if (voll > n * 0.06 || this.spuren.some(a => a !== s && !a.fehlt && a.ebene > s.ebene && Math.hypot(a.x - s.x, a.y - s.y) < 75 && Math.hypot(a.x - s.x, a.y - s.y) > 20)) return false;
    const p = aehnlich(lokal(l.m), lokal(s.m)); if (p > 0.6) return false;
    s.anders = (s.anders || 0) + 1; return true;
  }
  ersetzt(s) {
    if (s.verdeckt || !this.vorlagen.length || (s.teils = (s.teils || 0) + 1) > 6 && s.teils % 8) return false;
    const t = this.bestimme(s.q, null, this.anteil || 0.94); return !!t && t.v.name !== s.name && t.p > 0.68 && t.abstand > 0.2;
  }
  bestimmeFrei(q) {
    let best = null; const klein = abstandVon(q[0], q[1]) < 60 ? [1.07] : []; // schwarzer Kartenrand auf dunklem Tisch: Umriss ist zu klein
    for (const a of [...new Set([...(this.anteil ? [this.anteil] : []), ...ANTEILE, ...klein])]) {
      const t = this.bestimme(q, null, a); if (!t) continue;
      if (!best || t.p > best.p) best = t;
      if (a === this.anteil && this.sicher(t)) break;
    }
    if (!this.sicher(best)) {
      const l = this.bestimmeLand(q); if (l) return l;
      // Klarer Favorit, aber der Umriss passt schlecht, etwa weil eine Ecke verdeckt ist oder eine Nachbarkarte anliegt? Ecken nachziehen und neu vergleichen.
      const [mx, my] = mitteVon(q); let nah = best; for (const dw of [0.1, -0.1]) { const c = Math.cos(dw), s = Math.sin(dw), t = this.bestimme(q.map(([x, y]) => [mx + (x - mx) * c - (y - my) * s, my + (x - mx) * s + (y - my) * c]), null, this.anteil || 0.94); if (t && t.p > (nah?.p ?? 0)) nah = t; }
      if (nah && nah.p > 0.4 && nah.abstand > 0.12) { const t = this.bestimme(this.nachziehen(nah), null, nah.anteil); if (this.sicher(t) && t.v.name === nah.v.name && t.abstand > 0.2) best = { ...t, neueLage: true }; }
    }
    if (this.sicher(best) && !this.anteil) { const n = this.anteilStimmen[best.anteil] = (this.anteilStimmen[best.anteil] || 0) + 1; if (n >= 3) this.anteil = best.anteil; }
    return best;
  }
  // Auf einem Stapel ragen die unteren Karten ein paar Millimeter hervor, der Umriss gehört dann zu keiner einzelnen Karte.
  // Deshalb Lagen in Kartengröße rund um den Umriss probieren, je Versuch eine Drehung.
  ausStapel(q, versuch) {
    const [mx, my] = mitteVon(q), w = winkelVon(q) + [0, 0.045, -0.045][versuch % 3], a = this.anteil || 0.94, g = this.spuren.filter(s => s.frei && s.name && !s.verdeckt).map(s => Math.sqrt(flaecheVon(s.q) / KARTE.b / KARTE.h)).sort((x, y) => x - y), mass = Math.min(g[g.length >> 1] || 1 / a, Math.sqrt(flaecheVon(q) / KARTE.b / KARTE.h)); let nah = null;
    for (const dy of [0, 3, -3]) for (const dx of [0, 3, -3]) { const t = this.bestimme(viereck(mx + dx, my + dy, w, KARTE.b * mass, KARTE.h * mass), null, a); if (t && t.p > (nah?.p ?? 0)) nah = t; }
    if (!nah || nah.p < 0.45 || nah.abstand < 0.1) return null;
    const t = this.bestimme(this.nachziehen(nah), null, a); return this.sicher(t) && t.v.name === nah.v.name && t.abstand > 0.2 ? { ...t, neueLage: true } : null;
  }
  nachziehen({ q, v, anteil }) {
    let best = -1; const wert = n => aehnlich(lokal(this.merkmal(n, null, anteil).m), v.l), nimm = n => { const p = wert(n); if (p > best) { best = p; q = n; } }; nimm(q);
    for (const r of [4, 2, 1]) for (let mal = 0; mal < 2; mal++) {
      for (const [x, y] of [[r, 0], [-r, 0], [0, r], [0, -r]]) nimm(q.map(a => [a[0] + x, a[1] + y]));
      for (let i = 0; i < 4; i++) for (const [x, y] of [[r, 0], [-r, 0], [0, r], [0, -r]]) nimm(q.map((a, j) => j === i ? [a[0] + x, a[1] + y] : a)); // Ecke
      for (let i = 0; i < 4; i++) for (const [x, y] of [[r, 0], [-r, 0], [0, r], [0, -r]]) nimm(q.map((a, j) => j === i || j === (i + 1) % 4 ? [a[0] + x, a[1] + y] : a)); // Kante
    }
    return q;
  }
  // Standardland am großen Manasymbol erkennen, egal welche Illustration.
  bestimmeLand(q) {
    const da = new Map(this.vorlagen.filter(v => LAND.test(v.name)).map(v => [v.name.replace('Snow-Covered ', ''), v])), namen = Object.keys(this.symbole); if (!namen.length) return null;
    const best = {}, [mx, my] = mitteVon(q);
    for (const l of [q, kopfueber(q)]) for (const a of ANTEILE) for (const [dx, dy] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
      const n = l.map(([x, y]) => [x + dx, y + dy]), e = this.merkmal(n, null, a);
      for (const k of namen) { const p = symbolGleich(e.m, this.symbole[k]); if (!best[k] || p > best[k].p) best[k] = { p, q: l, a, dx, dy }; }
    }
    // Sitzt der Umriss etwas daneben, die beiden besten Symbole noch genauer einpassen
    const rang = () => Object.entries(best).sort((x, y) => y[1].p - x[1].p); if (rang()[0][1].p < 0.55) return null;
    for (const [k, b] of rang().slice(0, 2)) for (let n = 0, weiter = true; weiter && n < 7; n++) {
      weiter = false; const { dx, dy } = b; for (const [i, j] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const p = symbolGleich(this.merkmal(b.q.map(([x, y]) => [x + dx + i, y + dy + j]), null, b.a).m, this.symbole[k]); if (p > b.p + 0.003) { Object.assign(b, { p, dx: dx + i, dy: dy + j }); weiter = true; } }
    }
    const [[n, b], [, z]] = rang();
    const fremd = !da.has(n), v = da.get(n) || this.laender[n]; // Standardländer erkennt die App auch, wenn sie in der Deckliste fehlen
    const blass = n === 'Plains'; // das helle Sonnensymbol gleicht einem leeren Textfeld
    const klar = b.p > (blass ? 0.82 : fremd ? 0.76 : 0.7) && b.p - z.p > (blass ? 0.2 : fremd ? 0.18 : 0.12);
    // Totenkopf und Baum sind sich ähnlich: passt ein Symbol fast vollkommen, genügt ein kleinerer Vorsprung
    const genau = !blass && b.p > 0.84 && b.p - z.p > 0.04 && 1 - b.p < 0.65 * (1 - z.p);
    return v && (klar || genau) ? { v, q: b.q, p: Math.max(0.82, b.p), abstand: 0.2, sicht: 1, anteil: b.a, dx: b.dx, dy: b.dy, land: true } : null;
  }
  // Teilweise verdeckte Karten müssen deutlicher passen als frei liegende.
  sicher(t) { return !!t && (t.sicht < 0.9 ? t.p > 0.68 && t.abstand > 0.2 : t.p > 0.63 && t.abstand > 0.17 || t.p > 0.8 && t.abstand > 0.1); }
  // Einfarbige Fläche in Kartengröße: Rückseite einer Hülle.
  einfarbig(m, grenze = 9) {
    let s = 0, q = 0, n = 0; for (let r = 4; r < RASTER.h - 4; r++) for (let c = 3; c < RASTER.b - 3; c++) { const i = (r * RASTER.b + c) * 3, g = (m[i] + m[i + 1] + m[i + 2]) / 3; s += g; q += g * g; n++; }
    return Math.sqrt(Math.max(0, q / n - (s / n) ** 2)) < grenze;
  }
  setze(s, q) { s.q = q; [s.x, s.y] = mitteVon(q); s.w = winkelVon(q); }
  // Fläche eines Vierecks (mit Zugabe in mm) aus der Maske nehmen, bei teils verdeckten Karten nur die sichtbaren Felder.
  raeume(m, q, zugabe, zellen) {
    const mm = 2 / this.f, T = homographie(q, EINHEIT), xs = q.map(p => p[0]), ys = q.map(p => p[1]), zu = zugabe / KARTE.b, zv = zugabe / KARTE.h;
    for (let y = Math.max(0, Math.floor((Math.min(...ys) - zugabe) / mm)); y <= Math.min(this.h - 1, (Math.max(...ys) + zugabe) / mm); y++) for (let x = Math.max(0, Math.floor((Math.min(...xs) - zugabe) / mm)); x <= Math.min(this.w - 1, (Math.max(...xs) + zugabe) / mm); x++) {
      const [u, v] = abbilden(T, (x + 0.5) * mm, (y + 0.5) * mm); if (u < -zu || v < -zv || u > 1 + zu || v > 1 + zv) continue;
      if (!zellen || zellen[Math.min(RASTER.h - 1, Math.max(0, (v * RASTER.h) | 0)) * RASTER.b + Math.min(RASTER.b - 1, Math.max(0, (u * RASTER.b) | 0))]) m[y * this.w + x] = 0;
    }
  }
  // Liegt eine bekannte Karte noch unverändert da? Liefert den Anteil der Felder, die noch passen.
  liegt(s, m) {
    const e = this.merkmal(s.q, m); let bestZ = null, best = 0;
    // Lichtwechsel je Farbkanal herausrechnen, einmal als Faktor und einmal ohne
    const faktor = [0, 1, 2].map(c => { const v = []; for (let i = 0; i < ZELLEN; i += 2) if (s.zellen[i] && s.m[i * 3 + c] > 20 && e.m[i * 3 + c] > 8) v.push(e.m[i * 3 + c] / s.m[i * 3 + c]); v.sort((a, b) => a - b); return Math.min(2.5, Math.max(0.4, v[v.length >> 1] || 1)); });
    for (const x of [[1, 1, 1], faktor]) { const z = new Uint8Array(ZELLEN); let n = 0; for (let i = 0; i < ZELLEN; i++) { if (!s.zellen[i] || !e.maske[i]) continue; let d = 0; for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(e.m[i * 3 + c] / Math.max(1, x[c]) - s.m[i * 3 + c] * Math.min(1, x[c]))); if (d < 30) { z[i] = 1; n++; } } if (n > best) { best = n; bestZ = z; } }
    return { anteil: best / Math.max(1, s.anzahl), zellen: bestZ, m: e.m, sicht: e.sicht };
  }
  // Sucht dieselbe Karte um eine Vierteldrehung versetzt in der Nähe. Verglichen wird mit ihrem eigenen Aussehen, nicht mit dem ganzen Deck.
  gedreht(s, bisher, belegt) {
    const [mx, my] = mitteVon(s.q); let best = { p: 0 };
    const lage = (dx, dy, w) => { const c = Math.cos(w), n = Math.sin(w); return s.q.map(([x, y]) => [mx + dx + (x - mx) * c - (y - my) * n, my + dy + (x - mx) * n + (y - my) * c]); };
    const pruefe = (dx, dy, w) => { if (belegt.some(a => Math.hypot(a.x - mx - dx, a.y - my - dy) < 9)) return; const p = aehnlich(this.merkmal(lage(dx, dy, w)).m, s.m, s.zellen); if (p > best.p) best = { p, dx, dy, w }; };
    for (const w of [Math.PI / 2, -Math.PI / 2]) for (let dy = -25; dy <= 25; dy += 5) for (let dx = -25; dx <= 25; dx += 5) pruefe(dx, dy, w);
    if (best.p < 0.45) return null;
    for (const [e, z] of [[3, 0.08], [2, 0.05], [1, 0.03], [1, 0.02]]) { const b = best; for (const [x, y, w] of [[e, 0, 0], [-e, 0, 0], [0, e, 0], [0, -e, 0], [0, 0, z], [0, 0, -z], [e, 0, z], [-e, 0, z], [e, 0, -z], [-e, 0, -z], [0, e, z], [0, -e, z], [0, e, -z], [0, -e, -z]]) pruefe(b.dx + x, b.dy + y, b.w + w); }
    return best.p > 0.82 && best.p > bisher + 0.15 ? lage(best.dx, best.dy, best.w) : null;
  }
  aussehen(s, m) { const e = this.merkmal(s.q, m); s.m = e.m; s.zellen = e.maske; s.anzahl = e.maske.reduce((a, b) => a + b, 0); if (s.anzahl < ZELLEN * 0.3) { s.zellen.fill(1); s.anzahl = ZELLEN; } }
  // Ein Durchgang: liefert Karten und nicht erklärte Flächen in Millimetern.
  suche(video, ecken, mass) {
    const px = this.hole(video, ecken, mass), k = this.klein(px);
    if (!this.leer || this.leerMass !== `${this.w}x${this.h}`) return null;
    // Wo bewegt sich gerade etwas? Dort nichts entscheiden, der Rest läuft weiter. Reine Helligkeitssprünge zählen nicht.
    const { w, h } = this, B = 16, bw = Math.ceil(w / B), bh = Math.ceil(h / B), unruhe = new Uint8Array(bw * bh);
    if (this.vorher) {
      const g = [1, 1, 1]; for (let c = 0; c < 3; c++) { const q = []; for (let i = c; i < k.length; i += 3 * 97) if (this.vorher[i] > 20) q.push(k[i] / this.vorher[i]); q.sort((a, b) => a - b); g[c] = q[q.length >> 1] || 1; }
      const z = new Uint16Array(bw * bh); let n = 0;
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 3; if (Math.max(Math.abs(k[i] - this.vorher[i] * g[0]), Math.abs(k[i + 1] - this.vorher[i + 1] * g[1]), Math.abs(k[i + 2] - this.vorher[i + 2] * g[2])) > 35) z[((y / B) | 0) * bw + ((x / B) | 0)]++; }
      for (let i = 0; i < z.length; i++) if (z[i] > 8) { unruhe[i] = 1; n++; }
      // Nach jeder Unruhe prüfen, ob das ganze Bild verrutscht ist, bevor irgendeine Karte als bewegt gilt
      this.stoss = null; if (n > unruhe.length * 0.01) this.aufruhr = true;
      else if (this.aufruhr || this.gestoert && this.gestoert % 4 === 1) { this.aufruhr = false; const e = this.versatz(k); if (e) { this.stoss = e; this.vorher = null; return null; } }
      if (!this.aufruhr && !this.gestoert) this.merkbild = k;
      this.unruhig = n > unruhe.length * 0.6; if (this.unruhig) { this.vorher = k; return null; } // ganzes Bild in Bewegung. Ein Arm im Bild hält den Rest nicht auf.
    }
    this.vorher = k; this.runde = (this.runde || 0) + 1; this.ausrichten(k);
    const mm = 2 / this.f, bewegt = q => { const xs = q.map(p => p[0] / mm / B), ys = q.map(p => p[1] / mm / B); for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(bh - 1, Math.max(...ys)); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(bw - 1, Math.max(...xs)); x++) if (unruhe[y * bw + x]) return true; return false; }; this.bewegt = bewegt;
    let m = this.maske(k); if (this.runde % 5 === 3 && this.vergessen(k, m)) m = this.maske(k);
    // Außerhalb des Kamerabilds liegt nichts: dort steht die Füllfarbe aus bild.js
    for (let i = 0; i < m.length; i++) if (m[i] && k[i * 3] === 33 && k[i * 3 + 1] === 13 && k[i * 3 + 2] === 18) m[i] = 0;
    let belegt = 0; for (let i = 0; i < m.length; i++) belegt += m[i];
    if (belegt > m.length * 0.6) { this.gestoert++; return null; } // Kamera verrutscht oder Feld geändert
    this.gestoert = 0;

    // 1. Bekannte Karten, die noch daliegen, behalten ihren Namen
    const bleibt = [], weg = [], halb = [], neu = []; let offen = m.slice(), fremd = null;
    // Gleiche Länder sehen auch versetzt ähnlich aus. Ragt neben einem Land etwas Unbekanntes hervor, kann es unter einer neuen Karte liegen.
    const daneben = s => { if (!fremd) { fremd = m.slice(); for (const a of this.spuren) if (!a.fehlt) this.raeume(fremd, a.q, 3); } return this.merkmal(viereck(s.x, s.y, s.w, abstandVon(s.q[0], s.q[1]) + 24, abstandVon(s.q[0], s.q[3]) + 24), fremd).sicht > 0.05; };
    for (const s of this.spuren.slice().sort((a, b) => b.ebene - a.ebene)) { // oberste zuerst
      if (bewegt(s.q)) { bleibt.push(s); this.raeume(offen, s.q, 3); continue; }
      const l = this.liegt(s, m); s.da = l.anteil;
      // Liegt jetzt eine andere Karte darauf? Dann ist hier etwas Neues, auch wenn Rahmen und Textfeld gleich aussehen und die neue Karte noch keinen Namen hat.
      if (l.anteil < 0.92 && this.vertauscht(s, l, m, bewegt)) { if (s.anders > 1) { weg.push(s); continue; } } else s.anders = 0;
      if (l.anteil < 0.72 && s.name && !s.verdeckt) {
        // Frei sichtbar, nur anders beleuchtet? Sonst: an Ort und Stelle gedreht, also getappt oder enttappt?
        const p = aehnlich(l.m, s.m, s.zellen); if (p > 0.92) l.anteil = 1, l.zellen = null;
        else { const d = this.gedreht(s, p, bleibt); if (d) { this.setze(s, d); s.fehlt = 0; s.frei = true; this.raeume(offen, s.q, 3); bleibt.push(s); continue; } }
      }
      if (l.anteil >= 0.72 && (l.anteil > 0.92 || !LAND.test(s.name || '') || !this.vorlagen.length || !daneben(s))) { s.fehlt = 0; s.teils = 0; for (let i = 0; i < ZELLEN; i++) if (!l.zellen || l.zellen[i]) for (let c = i * 3; c < i * 3 + 3; c++) s.m[c] = l.m[c]; this.raeume(offen, s.q, 3); s.frei = !s.streifen || l.anteil > 0.9 && !this.spuren.some(a => a !== s && a.ebene > s.ebene && !a.fehlt && Math.hypot(a.x - s.x, a.y - s.y) < 60); if (s.frei) s.streifen = false; bleibt.push(s); }
      else halb.push([s, l]);
    }
    // Liegt etwas Neues auf einer bekannten Karte? Erst die oberste Karte der Gruppe suchen, dann prüfen, was von den unteren noch herausschaut.
    if (halb.some(([s]) => s.name) && this.vorlagen.length) {
      const frei = m.slice(); for (const s of bleibt) if (s.frei) this.raeume(frei, s.q, 1); const { marke, liste } = this.flecken(this.kern(frei));
      for (const fl of liste) {
        const da = halb.filter(([s]) => { const T = eckenZuH(s.q); let n = 0; for (const u of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const v of [0.1, 0.3, 0.5, 0.7, 0.9]) { const [x, y] = abbilden(T, u, v), X = Math.round(x / mm), Y = Math.round(y / mm); if (X >= 0 && Y >= 0 && X < w && Y < h && marke[Y * w + X] === fl.nr) n++; } return n > 12; }); if (!da.length || fl.n * mm * mm < 5000) continue;
        const teil = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) if (marke[i] === fl.nr) teil[i] = 1;
        const t = this.oberste(fl, teil, bleibt.filter(s => s.frei)); if (t && !bewegt(t.q)) { neu.push({ q: t.q, t, frei: true }); this.raeume(offen, t.q, 3); }
      }
    }
    for (const [s, l] of halb.sort((a, b) => b[0].ebene - a[0].ebene)) {
      // Schaut an der Stelle der Tisch hervor und gehört der Rest einer anderen Karte, ist diese hier weg
      const leer = (s, l) => { if (l.sicht > 0.75) return false; const ohne = m.slice(); for (const a of bleibt) if ((a.frei || a.da > 0.9) && !a.fehlt) this.raeume(ohne, a.q, 2); return this.merkmal(s.q, ohne).sicht < 0.08; };
      const weit = n => { const [x, y] = mitteVon(n.q); return Math.hypot(x - s.x, y - s.y); };
      if (l.anteil >= 0.72 && !neu.some(n => weit(n) >= 5 && weit(n) < 60)) { for (const n of neu.slice()) if (weit(n) < 5) neu.splice(neu.indexOf(n), 1); s.fehlt = 0; s.teils = 0; s.frei = !s.streifen; this.raeume(offen, s.q, 3); bleibt.push(s); continue; }
      const decken = [...neu.map(n => n.q), ...bleibt.filter(a => a.ebene > s.ebene && Math.hypot(a.x - s.x, a.y - s.y) < 120).map(a => a.q)], z = (s.name || s.streifen) && decken.length ? this.streifenBleibt(s, m, decken) : null;
      if (z !== false) s.falsch = 0;
      if (z) { s.fehlt = 0; this.raeume(offen, s.q, 2); s.frei = false; s.streifen = true; bleibt.push(s); }
      else if (z === false && s.streifen && (s.falsch = (s.falsch || 0) + 1) > 3) this.fort.push(Object.assign(s, { seit: Date.now() })); // die Karte wurde unter den anderen weggezogen
      else if (l.anteil >= 0.22 && s.name && l.sicht > 0.3 && !leer(s, l) && !this.ersetzt(s) && !neu.some(n => Math.hypot(mitteVon(n.q)[0] - s.x, mitteVon(n.q)[1] - s.y) < 60)) { s.fehlt = 0; this.raeume(offen, s.q, 2, l.zellen); s.frei = false; bleibt.push(s); }
      else weg.push(s);
    }
    for (const s of bleibt) if (s.umriss) this.raeume(offen, s.umriss, 4);
    if (this.runde % 4 === 1) this.nachmessen(bleibt, m, bewegt, offen);
    // Verschwundene Karten, die unverändert wieder zum Vorschein kommen
    for (const s of this.fort.slice()) {
      if (bewegt(s.q) || bleibt.concat(weg).some(a => a.id === s.id || Math.hypot(a.x - s.x, a.y - s.y) < 8)) continue; const l = this.liegt(s, offen);
      if (l.anteil >= 0.5) { this.fort.splice(this.fort.indexOf(s), 1); s.fehlt = 0; s.frei = l.anteil >= 0.72; this.raeume(offen, s.q, s.frei ? 3 : 2, s.frei ? null : l.zellen); bleibt.push(s); }
    }
    // 2. Neue Flecken: einzelne Karten oder überlappende Karten
    const rest = [], unter = [], ahnungen = [];
    // Ragt neben einer bekannten Karte ein Streifen hervor, liegen darunter weitere Karten
    const faechern = T => {
      const l = this.faecher(T.q, m), da = [...bleibt, ...weg.filter(s => s.name)], decken = [T.q], frei = m.slice(); this.raeume(frei, T.q, 1); let n = 0;
      for (const s of bleibt) if (s !== T.s && s.ebene > (T.s?.ebene ?? 1e9)) { this.raeume(frei, s.q, 1); decken.push(s.q); }
      // Was zu einer Karte daneben gehört, ist kein Streifen dieses Stapels. Bekannte Karten weiter unten im Stapel verdecken dagegen nichts.
      const nebenan = frei.slice(); for (const s of bleibt) if (s !== T.s && !l.some(q => Math.hypot(s.x - mitteVon(q)[0], s.y - mitteVon(q)[1]) < 9)) this.raeume(nebenan, s.q, 2); for (const n of neu) if (n.q !== T.q) this.raeume(nebenan, n.q, 3);
      for (let i = 0; i < l.length; i++) {
        const q = l[i], [x, y] = mitteVon(q), bekannt = da.find(s => s !== T.s && Math.hypot(s.x - x, s.y - y) < 9 && Math.abs(Math.sin(s.w - winkelVon(q))) < 0.3) || [...neu, ...unter].find(a => Math.hypot(mitteVon(a.q)[0] - x, mitteVon(a.q)[1] - y) < 9);
        if (!bekannt && !bewegt(q)) {
          const e = this.merkmal(q, nebenan), sicht = this.merkmal(q, frei).sicht; if (sicht > 0.045 && e.sicht > sicht * 0.5) { const t = this.streifenName(q, frei, T.t); if (!t && !LAND.test(T.t?.v.name || '')) continue; if (!t && da.some(s => s !== T.s && Math.hypot(s.x - x, s.y - y) < 16)) continue;
            // Eine Linie auf der Karte dahinter, etwa der Titelbalken, kann wie ein Kartenrand aussehen. Passt die nächste Karte ohne diesen Streifen, gibt es ihn nicht.
            if (!t && T.t && l[i + 1] && (this.bestimmeStreifen(q, frei, T.t)?.p ?? 0) < 0.7 && (this.bestimmeStreifen(l[i + 1], frei, T.t)?.p ?? 0) > 0.8) { l.splice(i--, 1); continue; }
            // Ein Arm am Kartenrand sieht kurz ähnlich aus: erst glauben, wenn der Streifen mehrere Durchgänge bleibt
            const ahnung = (this.ahnung || []).find(a => Math.hypot(a.x - x, a.y - y) < 4), mal = (ahnung?.mal || 0) + 1; ahnungen.push({ x, y, mal });
            if (!T.s) n++; if (mal >= (!t ? 4 : T.s ? 2 : 1)) { unter.push({ q, streifen: frei.slice(), name: t, unter: T }); n++; } }
        }
        this.raeume(frei, q, 1); this.raeume(nebenan, q, 1);
      }
      for (const q of l) this.raeume(offen, q, 3); return n;
    };
    if (this.vorlagen.length) for (const s of bleibt.slice()) {
      if (s.fehlt || !s.frei || s.umriss || s.verdeckt || !s.name || bewegt(s.q)) continue;
      const um = viereck(s.x, s.y, s.w, abstandVon(s.q[0], s.q[1]) + 24, abstandVon(s.q[0], s.q[3]) + 24), e = this.merkmal(um, offen); if (e.sicht < 0.03) continue;
      const v = this.vorlagen.find(v => v.name === s.name && v.img === s.img) || this.vorlagen.find(v => v.name === s.name) || this.laender[s.name]; faechern({ q: s.q, s, t: v?.m ? { v, q: s.q, anteil: this.anteil || 0.94 } : null });
    }
    for (const n of neu.slice()) faechern({ q: n.q, t: n.t });
    // Eine Fläche, die größer ist als eine Karte, ist oft ein kleiner Stapel
    const alsStapel = (fl, marke, form) => {
      if (!this.vorlagen.length || abstandVon(form.q[0], form.q[1]) < 69 && abstandVon(form.q[1], form.q[2]) < 93.5) return false;
      const teil = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) if (marke[i] === fl.nr) teil[i] = 1; const t = this.oberste(fl, teil, bleibt); if (!t || bewegt(t.q)) return false;
      const ganz = this.bestimmeFrei(form.q); if (this.sicher(ganz) && ganz.p > t.p - 0.1) return false; // nur eine Karte, die etwas größer gemessen wurde
      const n = { q: t.q, t, frei: true }; if (!faechern(n)) return false; neu.push(n); this.raeume(offen, t.q, 3); return true;
    }; { const { marke, liste } = this.flecken(offen); for (const fl of liste) { const form = fl.n * mm * mm > 2500 && this.kartenform(fl), nah = form && [[fl.x0, fl.y0], [fl.x1, fl.y0], [fl.x1, fl.y1], [fl.x0, fl.y1]].map(([x, y]) => [x * mm, y * mm]); if (!form) continue; if (!bewegt(nah) && alsStapel(fl, marke, form)) continue; if (!bewegt(nah)) neu.push({ q: form.q, frei: true }); for (let i = 0; i < offen.length; i++) if (marke[i] === fl.nr) offen[i] = 0; } }
    const { marke, liste } = this.flecken(this.kern(offen));
    for (const fl of liste) {
      if (fl.n * mm * mm < 900) continue;
      const kasten = [[fl.x0, fl.y0], [fl.x1, fl.y0], [fl.x1, fl.y1], [fl.x0, fl.y1]].map(([x, y]) => [x * mm, y * mm]); if (bewegt(kasten)) continue;
      const form = this.kartenform(fl); if (form) { if (!alsStapel(fl, marke, form)) neu.push({ q: form.q, frei: true }); continue; }
      if (this.vorlagen.length && fl.n * mm * mm > 5000) { const teil = new Uint8Array(m.length); for (let i = 0; i < m.length; i++) if (marke[i] === fl.nr) teil[i] = 1; const t = this.oberste(fl, teil, bleibt), vorher = unter.length; if (t && !bewegt(t.q)) { const n = { q: t.q, t, frei: true }; if (faechern(n)) { neu.push(n); this.raeume(offen, t.q, 3); let frei = 0; for (let y = fl.y0; y <= fl.y1; y++) for (let x = fl.x0; x <= fl.x1; x++) frei += marke[y * w + x] === fl.nr && offen[y * w + x]; if (frei * mm * mm < 900) continue; for (let i = 0; i < m.length; i++) if (marke[i] === fl.nr && !offen[i]) marke[i] = 0; } else unter.length = vorher; } }
      if (fl.n * mm * mm < 2500 && !this.vorlagen.length) continue;
      // Schon mehrfach vergeblich untersucht: nur noch jeden vierten Durchgang erneut versuchen
      const alt = this.restAlt.filter(a => a.n >= 3 && a.r[0] >= kasten[0][0] - 6 && a.r[1] >= kasten[0][1] - 6 && a.r[0] + a.r[2] <= kasten[2][0] + 6 && a.r[1] + a.r[3] <= kasten[2][1] + 6);
      if (alt.length === 1 && alt[0].r[2] * alt[0].r[3] > (fl.x1 - fl.x0) * (fl.y1 - fl.y0) * mm * mm * 0.8 && this.runde % 4) { rest.push(alt[0].r); continue; }
      // Überlappende Karten: von den Ecken her eine nach der anderen erklären
      const r = kleinstesRechteck(fl.rand.slice()), frei = new Uint8Array(m.length); let rund = 0; const stapel = [];
      for (let y = fl.y0; y <= fl.y1; y++) for (let x = fl.x0; x <= fl.x1; x++) if (marke[y * w + x] === fl.nr) { frei[y * w + x] = 1; rund++; }
      const schraeg = Math.abs(r.w % (Math.PI / 2)), grund = schraeg < 0.12 || schraeg > Math.PI / 2 - 0.12 ? 0 : r.w, anteile = this.anteil ? [this.anteil] : ANTEILE;
      for (let runde = 0; runde < 14 && rund * mm * mm > 900; runde++) {
        const c = Math.cos(grund), s = Math.sin(grund), teile = this.flecken(frei).liste.filter(q => q.n * mm * mm > 900); let best = null;
        for (const q of teile) {
          let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; const lagen = this.eckLagen(q);
          for (const [x, y] of q.rand) { const u = (x * c + y * s) * mm, v = (y * c - x * s) * mm; u0 = Math.min(u0, u); u1 = Math.max(u1, u + mm); v0 = Math.min(v0, v); v1 = Math.max(v1, v + mm); }
          for (const [b, e, dreh] of [[KARTE.b, KARTE.h, 0], [KARTE.h, KARTE.b, Math.PI / 2]]) for (const u of [u0 + b / 2 + 1, u1 - b / 2 - 1]) for (const v of [v0 + e / 2 + 1, v1 - e / 2 - 1]) lagen.push(viereck(u * c - v * s, u * s + v * c, grund + dreh));
          for (const l of lagen) for (const a of anteile) {
            const t = this.bestimme(l, frei, a); if (!t) break;
            if (this.sicher(t) && t.p * (0.7 + 0.3 * t.sicht) > (best ? best.p * (0.7 + 0.3 * best.sicht) : 0)) best = t;
          }
        }
        if (!best) for (const q of teile) for (const l of this.eckLagen(q)) { if (this.merkmal(l, frei).sicht < 0.93) continue; const t = this.bestimmeLand(l); if (t && (!best || t.p > best.p)) best = t; }
        if (!best) break;
        stapel.push({ q: best.q, t: best, frei: best.sicht > 0.9 }); this.raeume(frei, best.q, 4); rund = 0; for (let i = 0; i < frei.length; i++) rund += frei[i];
      }
      neu.push(...stapel.reverse()); // unterste zuerst
      for (const q of this.flecken(frei).liste) if (q.n * mm * mm > 1500) { const form = this.kartenform(q, true); const st = !form && this.stapelIn(q, frei); if (form) neu.push({ q: form.q, frei: true }); else if (st) neu.push({ ...st, frei: true }); else rest.push([q.x0 * mm, q.y0 * mm, (q.x1 - q.x0 + 1) * mm, (q.y1 - q.y0 + 1) * mm]); }
    }
    this.ahnung = ahnungen;
    return this.verfolge(bleibt, weg, neu, rest, m, unter);
  }
  // Wurde eine Karte halb verdeckt gefunden, sitzt ihr Umriss nur ungefähr. Liegt sie später frei, gilt der echte Umriss.
  nachmessen(karten, m, bewegt, offen) {
    const mm = 2 / this.f, frei = karten.filter(s => (s.frei || s.name) && !s.umriss && !s.verdeckt && !bewegt(s.q)); if (!frei.length) return;
    for (const fl of this.flecken(m).liste) {
      const x = (fl.x0 + fl.x1) / 2 * mm, y = (fl.y0 + fl.y1) / 2 * mm, da = frei.filter(s => Math.hypot(s.x - x, s.y - y) < 25); if (da.length !== 1 || fl.n * mm * mm < 2500) continue;
      const s = da[0]; if (karten.some(a => a !== s && a.streifen && Math.hypot(a.x - s.x, a.y - s.y) < 45) || this.ahnung?.some(a => Math.hypot(a.x - s.x, a.y - s.y) < 45)) continue; // der Umriss gehört zu einem Stapel
      const form = this.kartenform(fl); if (!form) continue;
      const q = Math.cos(winkelVon(form.q) - s.w) < 0 ? kopfueber(form.q) : form.q; if (Math.abs(Math.sin(winkelVon(q) - s.w)) > 0.35 || s.frei && Math.max(...q.map((p, i) => abstandVon(p, s.q[i]))) < 5) continue;
      if (!s.frei) { const t = this.vorlagen.length && this.bestimmeFrei(q); if (!t || !this.sicher(t) || t.v.name !== s.name) continue; s.frei = true; } // sieht jetzt anders aus als im verdeckten Zustand gemerkt
      this.setze(s, q); this.aussehen(s, m); this.raeume(offen, s.q, 3);
    }
  }
  // Zwei Karten können nicht fast denselben Platz einnehmen. Nach einem Arm im Bild wird dieselbe Karte manchmal ein Stück versetzt
  // ein zweites Mal gefunden. Zwei echte Karten übereinander erkennt man daran, dass beide neben der anderen noch Fläche belegen.
  verschmelze(spuren, m) {
    const liste = spuren.slice().sort((a, b) => b.ebene - a.ebene), aus = new Set();
    const allein = (a, b) => { const T = homographie(EINHEIT, a.q), B = homographie(b.q, EINHEIT), w = this.w, mm = 2 / this.f; let n = 0, voll = 0; for (let v = 0.02; v < 1; v += 0.02) for (let u = 0.02; u < 1; u += 0.03) { const [x, y] = abbilden(T, u, v), [r, s] = abbilden(B, x, y); if (r > 0 && r < 1 && s > 0 && s < 1) continue; const X = (x / mm) | 0, Y = (y / mm) | 0; if (X < 0 || Y < 0 || X >= w || Y >= this.h) continue; n++; voll += m[Y * w + X]; } return n ? voll / n : 0; };
    for (const a of liste) for (const b of liste) {
      if (a === b || aus.has(a) || aus.has(b) || a.ebene < b.ebene) continue; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 15 || Math.abs(Math.sin(a.w - b.w)) > 0.5 && d >= 8) continue;
      if (!a.streifen && !b.streifen && !a.name !== !b.name && !a.fehlt && !b.fehlt) { aus.add(a.name ? b : a); continue; } // Rest der Karte darunter
      let weg = b; if (d >= 8 && (a.streifen || b.streifen || this.bewegt?.(a.q) || this.bewegt?.(b.q))) continue; // bekannter Stapel, oder gerade bewegt sich etwas
      if (d >= 8) { const fa = allein(a, b), fb = allein(b, a); if (Math.min(fa, fb) > 0.55) continue; weg = fa < fb ? a : b; }
      const bleibt = weg === a ? b : a; aus.add(weg);
      if (weg.name && weg.name === bleibt.name && weg.id < bleibt.id) Object.assign(bleibt, { id: weg.id, basis: weg.basis, getappt: weg.getappt }); // dieselbe Karte behält ihre Kennung
    }
    return spuren.filter(s => !aus.has(s));
  }
  verfolge(bleibt, weg, neu, rest, m, unter = []) {
    const spuren = [...bleibt];
    for (const n of neu) {
      // Verschoben oder getappt? Dann bleibt der Name, ohne neu zu raten.
      const s = { id: 0, stimmen: {}, name: null, img: null }; this.setze(s, n.t ? n.t.q : n.q); let alt = null, best = 0.86;
      if (!n.t) for (const q of [s.q, kopfueber(s.q)]) { const e = this.merkmal(q); for (const a of weg) if (a.name && !a.verdeckt) { const p = aehnlich(e.m, a.m, a.zellen); if (p > best) { best = p; alt = a; s.neuQ = q; } } }
      if (alt) { Object.assign(s, { id: alt.id, basis: alt.basis, getappt: alt.getappt, stimmen: alt.stimmen, name: alt.name, img: alt.img, fest: alt.fest }); this.setze(s, s.neuQ); }
      else { alt = weg.find(a => !a.name && Math.hypot(a.x - s.x, a.y - s.y) < 18); s.id = alt ? alt.id : ++this.nr; }
      if (alt) weg.splice(weg.indexOf(alt), 1);
      delete s.neuQ; s.frei = n.frei; s.t = n.t; s.umriss = n.umriss; if (s.umriss) { s.name = 'Verdeckte Karte'; s.img = null; s.verdeckt = true; } s.ebene = ++this.ebene; s.fehlt = 0; this.aussehen(s, m); spuren.push(s);
    }
    // Karten, von denen nur ein Streifen unter einer anderen hervorschaut
    for (const n of unter) {
      const [x, y] = mitteVon(n.q); let s = weg.find(a => Math.hypot(a.x - x, a.y - y) < 9 && a.name); if (s) weg.splice(weg.indexOf(s), 1); else { s = { id: ++this.nr, stimmen: {}, name: n.name?.v.name || null, img: n.name?.v.img || null, vermutet: !!n.name?.vermutet }; }
      const oben = n.unter.s || spuren.find(a => Math.hypot(a.x - mitteVon(n.unter.q)[0], a.y - mitteVon(n.unter.q)[1]) < 5), e = this.merkmal(n.q, m), z = this.merkmal(n.q, n.streifen).maske; this.setze(s, n.q); if (oben && Math.cos(oben.w - s.w) < 0) this.setze(s, kopfueber(n.q));
      Object.assign(s, { m: e.m, zellen: new Uint8Array(ZELLEN).fill(1), anzahl: ZELLEN, sichtbar: z, frei: false, streifen: true, fehlt: 0, t: null, ebene: (oben ? oben.ebene : ++this.ebene) - 0.01 * (1 + unter.indexOf(n)) }); if (oben && s.getappt === undefined) { s.getappt = oben.getappt; s.basis = oben.basis; } spuren.push(s);
    }
    // Länger verschwundene Karten merken: Wer eine Karte hochnimmt und woanders hinlegt, meint noch dieselbe.
    this.fort = this.fort.filter(a => Date.now() - a.seit < 90000);
    // Kurz nicht gesehen: noch zwei Durchgänge behalten, außer an derselben Stelle liegt jetzt etwas anderes
    // Ist der Tisch dort leer, verschwindet die Karte rasch. Liegt noch etwas darüber, etwa eine Hand, bleibt sie länger stehen.
    const gelegt = spuren.slice(bleibt.length), ohne = weg.length ? m.slice() : m; if (weg.length) for (const s of bleibt) if (!s.fehlt) this.raeume(ohne, s.q, 1);
    // Eine liegende Nachbarkarte zählt nicht als Hand: entscheidend ist der Teil der Stelle, den keine bekannte Karte belegt
    const bedeckt = a => { const alles = this.merkmal(a.q, m).sicht, rest = this.merkmal(a.q, ohne).sicht; return alles > 0.5 && !(1 - alles > 0.2 && rest < 0.5 * (1 - alles + rest)); };
    for (const a of weg) if (a.streifen && !a.name) continue; else if ((a.fehlt ||= Date.now()) > Date.now() - (bedeckt(a) ? 20000 : 700) && !gelegt.some(s => Math.hypot(s.x - a.x, s.y - a.y) < 30)) spuren.push(a); else if (a.name && !a.verdeckt) this.fort.push(Object.assign(a, { seit: Date.now() }));
    // 3. Namen bestimmen, bis genug Durchgänge übereinstimmen. Danach bleibt der Name, solange die Karte liegt.
    // Höchstens gut eine Viertelsekunde am Stück rechnen, der Rest folgt im nächsten Durchgang: so bleibt die Seite bedienbar.
    const ende = performance.now() + this.frist;
    for (const s of spuren.slice().sort((a, b) => (a.versuche || 0) - (b.versuche || 0))) {
      if (s.fest || s.fehlt || !s.frei && !s.t) { s.t = null; continue; }
      if (s.bekannt !== this.vorlagen.length) { s.bekannt = this.vorlagen.length; s.versuche = 0; }
      if (!s.t && performance.now() > ende) continue;
      if (!s.t && (s.versuche = (s.versuche || 0) + 1) > 6 && this.runde % 4) continue; // bleibt sie unbekannt, seltener prüfen
      let t = s.t || this.bestimmeFrei(s.q); if (!s.name && !s.t && !this.sicher(t) && s.versuche > 1) t = this.ausStapel(s.q, s.versuche) || t; s.t = null; if (t?.neueLage) { this.setze(s, t.q); this.aussehen(s, m); } const ok = this.sicher(t);
      if (ok) {
        for (const n in s.stimmen) s.stimmen[n] *= 0.8; s.stimmen[t.v.name] = (s.stimmen[t.v.name] || 0) + t.p; s.verdeckt = false; s.vermutet = false;
        const [n, p] = Object.entries(s.stimmen).sort((a, b) => b[1] - a[1])[0]; if (p > 0.9 || t.p > 0.8) { if (s.name !== n) { s.img = null; const alt = [...this.fort, ...spuren.filter(a => a.fehlt && a !== s)].filter(a => a.name === n).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; if (alt && !spuren.some(a => a !== alt && a.id === alt.id)) { this.fort = this.fort.filter(a => a !== alt); if (spuren.includes(alt)) spuren.splice(spuren.indexOf(alt), 1); s.id = alt.id; s.basis = alt.basis; s.getappt = alt.getappt; } } s.name = n; if (t.v.name === n) { s.img = t.v.img; if (Math.cos(winkelVon(t.q) - s.w) < 0) { this.setze(s, kopfueber(s.q)); this.aussehen(s, m); } } }
        if (p > 1.9) s.fest = true;
      } else if (!s.name && this.einfarbig(s.m)) { s.name = 'Verdeckte Karte'; s.img = null; s.verdeckt = true; }
      else if (s.verdeckt && !this.einfarbig(s.m, s.umriss ? 14 : 9)) { s.name = null; s.verdeckt = false; }
    }
    for (const s of spuren) this.tappen(s);
    // Wer zuletzt gelegt wurde, liegt oben
    for (const s of spuren) s.lage = spuren.filter(a => a !== s && a.ebene > s.ebene && Math.hypot(a.x - s.x, a.y - s.y) < 80).length;
    this.spuren = this.verschmelze(spuren, m);
    const nah = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3]) < 40;
    this.restAlt = rest.map(r => ({ r, n: (this.restAlt.find(a => nah(a.r, r))?.n || 0) + 1 })); this.rest = this.restAlt.filter(a => a.n >= 3).map(a => a.r);
    return { karten: this.spuren, rest: this.rest };
  }
  // Getappt heißt: etwa eine Vierteldrehung gegenüber der Lage, in der die Karte ungetappt lag.
  // Zwischen den Schwellen bleibt der alte Zustand, damit eine schief liegende Karte nicht hin und her springt.
  tappen(s) {
    const d = (a, b) => Math.abs(Math.asin(Math.min(1, Math.abs(Math.sin(a - b))))) * 180 / Math.PI; // 0 = gleiche Achse, 90 = quer
    if (s.getappt === undefined) { s.getappt = d(s.w, 0) > 50; s.basis = s.getappt ? 0 : s.w; return; }
    const v = d(s.w, s.basis); if (!s.getappt && v > 58) s.getappt = true; else if (s.getappt && v < 35) s.getappt = false;
    if (!s.getappt) s.basis = s.w;
  }
  // Entzerrter Ausschnitt einer Karte als kleines Bild, solange sie noch keinen Namen hat.
  foto(s) {
    const b = 126, h = 176, c = document.createElement('canvas'); c.width = b; c.height = h; const x = c.getContext('2d'), d = x.createImageData(b, h), T = eckenZuH(s.q), { f, W, H, px } = this;
    for (let r = 0; r < h; r++) for (let q = 0; q < b; q++) { const u = (q + 0.5) / b, v = (r + 0.5) / h, t = T[6] * u + T[7] * v + T[8], X = Math.min(W - 1, Math.max(0, Math.round((T[0] * u + T[1] * v + T[2]) / t * f))), Y = Math.min(H - 1, Math.max(0, Math.round((T[3] * u + T[4] * v + T[5]) / t * f))), i = (Y * W + X) * 4; d.data.set([px[i], px[i + 1], px[i + 2], 255], (r * b + q) * 4); }
    x.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', 0.7);
  }
  // Vom Spieler bestätigt: Aussehen merken, damit dieselbe Karte künftig von allein erkannt wird.
  // Mit dem Kartenbild als Vorlage ergeben sich Leserichtung und Hüllenrand von selbst.
  lerne(spur, name, img, vorlage) {
    let best = { p: 0.5, q: spur.q, a: this.anteil || 1 };
    if (vorlage) for (const a of ANTEILE) for (const q of [spur.q, kopfueber(spur.q)]) { const p = aehnlich(this.merkmal(q, null, a).m, vorlage); if (p > best.p) best = { p, q, a }; }
    this.setze(spur, best.q); const e = this.merkmal(spur.q, null, best.a); this.vorlagen.push({ name, img, m: e.m, gelernt: true });
    const g = this.merkmal(spur.q); spur.m = g.m; spur.zellen = new Uint8Array(ZELLEN).fill(1); spur.anzahl = ZELLEN;
    Object.assign(spur, { name, img, fest: true, verdeckt: false, stimmen: { [name]: 3 } }); return e.m;
  }
  // Eine einzelne, gerade liegende Karte liefert den Maßstab des Feldes. Zwei gleiche Messungen, damit keine Hand gemessen wird.
  // viele: Es liegen schon mehrere Karten da. Dann gilt die Größe, die am häufigsten vorkommt, denn zwei aneinanderliegende Karten haben fast die Form einer Karte.
  messe(video, ecken, mass, viele = false) {
    const k = this.klein(this.hole(video, ecken, mass)); if (!this.leer || this.leerMass !== `${this.w}x${this.h}`) return null;
    let neu = null; const moeglich = [];
    for (const f of this.flecken(this.maske(k)).liste.sort((a, b) => b.n - a.n).slice(0, viele ? 30 : 4)) {
      if (f.n < 60 || f.x0 < 3 || f.y0 < 3 || f.x1 > this.w - 4 || f.y1 > this.h - 4) continue;
      const r = kleinstesRechteck(f.rand.slice()), b = Math.min(r.b, r.h) + 1, h = Math.max(r.b, r.h) + 1, v = b / h, mm = 2 / this.f; if (f.n / (b * h) < 0.8 || v < 0.5 || v > 0.95) continue;
      // Das Seitenverhältnis des Feldes ist aus dem Kamerabild bekannt, die Karte liefert nur den Maßstab. Passt ihre Form nicht dazu, beide Richtungen einzeln messen.
      const s = Math.sqrt(KARTE.b * KARTE.h / (b * h)) / mm, schief = Math.abs(v / (KARTE.b / KARTE.h) - 1) > 0.15, bb = f.x1 - f.x0 + 1, bh = f.y1 - f.y0 + 1; if (schief && (bb > bh || f.n / (bb * bh) < 0.8)) continue;
      const n = schief ? { b: KARTE.b * this.w / bb, h: KARTE.h * this.h / bh } : { b: mass.b * s, h: mass.h * s }; if (n.b < 200 || n.b > 2000 || n.h < 150 || n.h > 2000) continue; if (!viele) { neu = n; break; } if (!schief && (!moeglich.length || f.n > moeglich[0].n * 0.35)) moeglich.push({ ...n, n: f.n });
    }
    if (moeglich.length) { const nah = a => moeglich.filter(b => Math.abs(a.b / b.b - 1) < 0.1), g = moeglich.map(nah).sort((a, b) => b.length - a.length || b[0].b - a[0].b)[0].sort((a, b) => a.b - b.b), m = g[g.length >> 1]; neu = { b: m.b, h: m.h }; }
    const alt = this.messung; this.messung = neu; if (!neu || !alt || Math.abs(alt.b / neu.b - 1) > 0.04 || Math.abs(alt.h / neu.h - 1) > 0.04) return null;
    this.messung = null; const leer = this.leer, aw = this.w, ah = this.h; this.hole(video, ecken, neu); this.w = this.W >> 1; this.h = this.H >> 1;
    this.leer = new Uint8Array(this.w * this.h * 3); this.leerMass = `${this.w}x${this.h}`; this.vorher = null; // Leerbild auf den neuen Maßstab bringen
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const i = (((y * ah / this.h) | 0) * aw + ((x * aw / this.w) | 0)) * 3; this.leer.set(leer.subarray(i, i + 3), (y * this.w + x) * 3); }
    return neu;
  }
}
