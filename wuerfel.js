// Würfel auf Karten: liest die oben liegende Seite sechsseitiger Würfel ab. Läuft komplett im Browser.
// Die Kamera sieht nur eine Zahl. Welche Art Counter gemeint ist, legt der Spieler im Kartenmenü fest (marken.js).
{
const FEIN = 4, RAND = 9;                      // Bildpunkte je Millimeter, Rand um die Karte in Millimetern
// Augen auf dem 3x3-Raster, zeilenweise als Bits. Zwei, Drei und Sechs gibt es in zwei Drehungen.
const AUGEN = new Map([[0b100000001, 2], [0b001000100, 2], [0b100010001, 3], [0b001010100, 3], [0b101000101, 4], [0b101010101, 5], [0b101101101, 6], [0b111000111, 6]]);
const RUND = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
const mitte = l => { const s = l.slice().sort((a, b) => a - b); return s[s.length >> 1]; };

// Ausschnitt des Feldes mit schnellen Flächenmitteln
class Ausschnitt {
  constructor(d, B, b, h, dx, dy, x0, y0) { // d: Bilddaten der Leinwand mit Breite B, Ausschnitt ab dx, dy, linke obere Ecke x0, y0 in Millimetern
    Object.assign(this, { b, h, x0, y0 }); const z = b + 1, S = this.S = [0, 1, 2].map(() => new Float64Array(z * (h + 1)));
    for (let k = 0; k < 3; k++) for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < b; x++) { r += d[((y + dy) * B + x + dx) * 4 + k]; S[k][(y + 1) * z + x + 1] = S[k][y * z + x + 1] + r; } }
  }
  // Mittlere Farbe um einen Punkt (Millimeter), r in Bildpunkten
  farbe(x, y, r = 2) {
    const X = Math.round((x - this.x0) * FEIN), Y = Math.round((y - this.y0) * FEIN), a = Math.max(0, X - r), c = Math.min(this.b, X + r + 1), e = Math.max(0, Y - r), g = Math.min(this.h, Y + r + 1), z = this.b + 1;
    if (c <= a || g <= e) return null; const n = (c - a) * (g - e); return this.S.map(S => (S[g * z + c] - S[e * z + c] - S[g * z + a] + S[e * z + a]) / n);
  }
  // Runde Punkte, die sich nach fast allen Seiten gleich deutlich abheben
  punkte() {
    const { b, h, S } = this, z = b + 1, mittel = (s, x, y, r) => { const a = x - r, c = x + r + 1, e = y - r, g = y + r + 1; return (s[g * z + c] - s[e * z + c] - s[g * z + a] + s[e * z + a]) / ((c - a) * (g - e)); }, roh = [], W = [0, 0, 0, 0, 0, 0, 0, 0];
    for (const R of [7, 9, 14]) { // Abstand der Umgebung: kleine, übliche und große Augen
      const ecke = Math.round(R * 0.71), N = [[R, 0], [-R, 0], [0, R], [0, -R], [ecke, ecke], [-ecke, ecke], [ecke, -ecke], [-ecke, -ecke]], rand = R + 2;
      for (let y = rand; y < h - rand; y += 2) for (let x = rand; x < b - rand; x += 2) for (let k = 0; k < 3; k++) {
        const s = S[k], m = mittel(s, x, y, 2); let hell = 0, dunkel = 0;
        for (let i = 0; i < 8; i++) { const v = W[i] = mittel(s, x + N[i][0], y + N[i][1], 1) - m; if (v > 18) dunkel++; else if (v < -18) hell++; }
        if (dunkel < 6 && hell < 6) continue; const p = dunkel >= 6 ? 1 : -1, w = W.map(v => v * p).sort((c, d) => c - d)[2]; roh.push({ x: x / FEIN + this.x0, y: y / FEIN + this.y0, w, p, k, R });
      }
    }
    // Je Auge ein Punkt: Schwerpunkt aller fast gleich guten Treffer in der Nähe
    const aus = [], zelle = new Map(), key = (x, y) => (x >> 1) * 1000 + (y >> 1);
    for (const r of roh.sort((c, d) => d.w - c.w)) {
      const X = Math.round(r.x - this.x0), Y = Math.round(r.y - this.y0); let da = null;
      for (let i = -2; i <= 2 && !da; i += 2) for (let j = -2; j <= 2 && !da; j += 2) da = zelle.get(key(X + i, Y + j))?.find(a => a.p === r.p && Math.hypot(a.mx - r.x, a.my - r.y) < 1.7);
      if (da) { if (r.w > da.w * 0.85) { da.sx += r.x; da.sy += r.y; da.n++; } continue; }
      if (aus.length >= 320) continue; const n = { mx: r.x, my: r.y, sx: r.x, sy: r.y, n: 1, w: r.w, p: r.p }; aus.push(n); const k = key(X, Y); if (!zelle.has(k)) zelle.set(k, []); zelle.get(k).push(n);
    }
    for (const a of aus) { a.x = a.sx / a.n; a.y = a.sy / a.n; } return aus;
  }
}
const abstand = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

// Zwei gegenüberliegende Augen legen Mitte, Drehung und Größe fest. Danach alle neun Plätze prüfen.
function liesAugen(A, P) {
  const funde = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j]; if (a.p !== b.p) continue; const dx = b.x - a.x, dy = b.y - a.y, g = Math.hypot(dx, dy) / Math.SQRT2 / 2; if (g < 2.5 || g > 6) continue;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, w = Math.atan2(dy, dx) - Math.PI / 4, c = Math.cos(w), s = Math.sin(w), an = (u, v) => [x + (u * c - v * s) * g, y + (u * s + v * c) * g];
    const flaeche = []; for (const [u, v] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], [-.5, 0], [.5, 0], [0, -.5], [0, .5], [-1.5, -.5], [-1.5, .5], [1.5, -.5], [1.5, .5], [-.5, -1.5], [.5, -1.5], [-.5, 1.5], [.5, 1.5]]) { const f = A.farbe(...an(u, v), 1); if (f) flaeche.push(f); }
    if (flaeche.length < 16) continue; const F = [0, 1, 2].map(k => mitte(flaeche.map(f => f[k]))), fa = A.farbe(a.x, a.y, 2), fb = A.farbe(b.x, b.y, 2), R = [0, 1, 2].map(k => (fa[k] + fb[k]) / 2 - F[k]), L = R[0] ** 2 + R[1] ** 2 + R[2] ** 2, kontrast = Math.sqrt(L);
    if (kontrast < 30 || abstand(fa, fb) > kontrast * 0.45) continue;
    const eben = flaeche.filter(f => abstand(f, F) < Math.max(12, kontrast * 0.3)).length; if (eben < 13) continue;
    let bits = 0, unklar = 0, rest = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const f = A.farbe(...an(u, v), 2), q = ((f[0] - F[0]) * R[0] + (f[1] - F[1]) * R[1] + (f[2] - F[2]) * R[2]) / L; bits = bits << 1 | (q > 0.5 ? 1 : 0); if (q > 0.36 && q < 0.64) unklar++; rest += q > 0.5 ? Math.min(1, Math.abs(1 - q)) : Math.min(1, Math.abs(q)); }
    const wert = AUGEN.get(bits); if (!wert) continue;
    // Ein weiteres Auge auf derselben Fläche heißt: das hier ist nur ein Teil einer größeren Zahl
    if (P.some(p => { if (p.p !== a.p || p.w < Math.min(a.w, b.w) * 0.5) return false; const u = ((p.x - x) * c + (p.y - y) * s) / g, v = ((p.y - y) * c - (p.x - x) * s) / g; return Math.max(Math.abs(u), Math.abs(v)) < 2.1 && Math.min(...[-1, 0, 1].flatMap(m => [-1, 0, 1].map(n => Math.hypot(u - m, v - n)))) > 0.42; })) continue;
    let kanten = 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ([-1, 0, 1].filter(t => { const f = A.farbe(...an(u * 2.7 + v * t, v * 2.7 + u * t), 1); return f && abstand(f, F) > 14; }).length > 1) kanten++;
    if (kanten < 2) continue;
    funde.push({ x, y, w, b: g * 4, wert, F, guete: eben / 16 - rest / 9 - unklar * 0.1 + kanten * 0.04 + wert * 0.05, klar: !unklar && eben > 13 && kanten > 2 });
  }
  return funde;
}
// Die Eins hat nur ein Auge. Dafür muss rundherum eine quadratische, einfarbige Fläche liegen.
function liesEins(A, P) {
  const funde = [];
  for (const p of P) {
    const nah = RUND.map(([c, s]) => A.farbe(p.x + c * 3.8, p.y + s * 3.8, 1)); if (nah.some(f => !f)) continue; const F = [0, 1, 2].map(k => mitte(nah.map(f => f[k]))), kern = A.farbe(p.x, p.y, 2), kontrast = abstand(kern, F); if (kontrast < 30) continue;
    const grenze = Math.max(13, Math.min(26, kontrast * 0.25)); if (nah.filter(f => abstand(f, F) < grenze).length < 14) continue;
    // Ein Auge ist rund. Eine Ziffer wie 8 oder 0 ist deutlich höher als breit.
    const halb = RUND.map(([c, s]) => { for (let r = 0.5; r < 3.8; r += 0.125) { const f = A.farbe(p.x + c * r, p.y + s * r, 0); if (!f || abstand(f, F) < kontrast / 2) return r; } return 3.8; }), achse = [0, 1, 2, 3, 4, 5, 6, 7].map(i => halb[i] + halb[i + 8]), rund = Math.max(...achse) / Math.min(...achse); if (rund > 1.45) continue;
    const weit = RUND.map(([c, s]) => { for (let r = 4; r < 17; r += 0.5) { const f = A.farbe(p.x + c * r, p.y + s * r, 1); if (!f || abstand(f, F) > grenze) return r; } return 17; });
    let best = null; for (let b = 10; b <= 22; b += 0.5) for (let i = 0; i < 9; i++) { const w = i * Math.PI / 18; let n = 0; RUND.forEach(([c, s], j) => { const u = Math.abs(c * Math.cos(w) + s * Math.sin(w)), v = Math.abs(s * Math.cos(w) - c * Math.sin(w)); if (Math.abs(weit[j] - b / 2 / Math.max(u, v)) < 0.9) n++; }); if (!best || n > best.n) best = { n, b, w }; }
    if (best.n < 11) continue; funde.push({ x: p.x, y: p.y, w: best.w, b: best.b, wert: 1, F, guete: best.n / 16 - 0.4, klar: best.n > 12 && rund < 1.3 });
  }
  return funde;
}
function lies(A) {
  const P = A.punkte(), alle = [...liesAugen(A, P), ...liesEins(A, P)].sort((a, b) => b.guete - a.guete), aus = [];
  // Zwei Würfel können nicht näher beieinander liegen als eine Würfelbreite. Was näher sitzt, ist eine Seitenfläche desselben Würfels.
  for (const f of alle) if (!aus.some(a => Math.hypot(a.x - f.x, a.y - f.y) < Math.max(a.b, f.b) * 0.95)) aus.push(f);
  // Seitenflächen sieht die Kamera verkürzt, die obere Seite ist die größte.
  return aus.filter(f => !aus.some(a => a !== f && f.b < a.b * 0.88 && Math.hypot(a.x - f.x, a.y - f.y) < a.b * 1.25));
}

// Welche Farbfelder einer Karte sehen anders aus als im Vergleichsbild? Verträgt anderes Licht und einen Versatz um ein Feld.
// Ergebnis je Feld: 0 gleich, 1 anders, 2 deutlich anders
function fremd(m, alt) {
  const { b, h } = RASTER, aus = new Uint8Array(ZELLEN), d = new Float32Array(ZELLEN * 3);
  for (let k = 0; k < 3; k++) {
    const v = []; for (let i = k; i < ZELLEN * 3; i += 3) if (alt[i] > 12) v.push(m[i] / alt[i]); const g = Math.min(3, Math.max(0.3, mitte(v.length ? v : [1]))), grenze = 20 * Math.min(1.1, Math.max(0.55, g));
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
      let lo = 1e9, hi = -1e9; for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(b - 1, x + 1); i++) { const q = alt[(j * b + i) * 3 + k] * g; if (q < lo) lo = q; if (q > hi) hi = q; }
      const i = (y * b + x) * 3 + k; d[i] = m[i] < lo ? m[i] - lo : m[i] > hi ? m[i] - hi : 0;
    }
    // Glanz und Schatten verändern große Flächen gleichmäßig: diesen Anteil abziehen
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) { const n = []; for (let j = Math.max(0, y - 6); j <= Math.min(h - 1, y + 6); j += 2) for (let i = Math.max(0, x - 6); i <= Math.min(b - 1, x + 6); i += 2) n.push(d[(j * b + i) * 3 + k]); const v = d[(y * b + x) * 3 + k], t = Math.min(Math.abs(v - mitte(n)), Math.abs(v)); if (t > grenze) aus[y * b + x] = Math.max(aus[y * b + x], t > grenze * 1.6 ? 2 : 1); }
  }
  return aus;
}
// Zusammenhängende fremde Felder in Würfelgröße. Aufgelegte Karten, Schriftreste und Glanzstreifen fallen heraus.
function gegenstaende(f, m, alt) {
  const { b, h } = RASTER, da = f.slice(), aus = [];
  for (let s = 0; s < ZELLEN; s++) if (da[s]) {
    const st = [s], l = []; let stark = 0; da[s] = 0; while (st.length) { const i = st.pop(), x = i % b, y = (i / b) | 0; l.push([x, y]); if (f[i] > 1) stark++; for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < b - 1], [i - b, y > 0], [i + b, y < h - 1]]) if (ok && da[j]) { da[j] = 0; st.push(j); } }
    const xs = l.map(p => p[0]), ys = l.map(p => p[1]), w = Math.max(...xs) - Math.min(...xs) + 1, t = Math.max(...ys) - Math.min(...ys) + 1;
    if (l.length < 9 || stark < l.length * 0.3 || w < 3 || t < 3 || w > 14 || t > 14 || l.length > 120 || l.length / w / t < 0.4) continue;
    // Schimmert die Zeichnung der Karte noch durch, ist es Lampenglanz und kein Gegenstand
    let ab = 0, aa = 0, bb = 0; for (const [x, y] of l) for (const [i, j] of [[1, 0], [0, 1]]) { if (x + i >= b || y + j >= h || !f[(y + j) * b + x + i]) continue; for (let k = 0; k < 3; k++) { const p = (y * b + x) * 3 + k, q = ((y + j) * b + x + i) * 3 + k, c = m[q] - m[p], d = alt[q] - alt[p]; ab += c * d; aa += c * c; bb += d * d; } }
    if (ab / Math.sqrt(aa * bb + 1) > 0.45) continue;
    aus.push({ u: (xs.reduce((p, q) => p + q) / l.length + 0.5) / b, v: (ys.reduce((p, q) => p + q) / l.length + 0.5) / h, r: Math.max(w, t) * 1.6 });
  }
  return aus;
}

// Punktmuster, die das Kartenbild selbst enthält, etwa Manasymbole oder Augen einer Figur
const bildmuster = new Map();
function musterVon(img) {
  if (!img) return []; if (bildmuster.has(img)) return bildmuster.get(img); bildmuster.set(img, null);
  const i = new Image(); i.crossOrigin = 'anonymous'; i.onerror = () => bildmuster.set(img, []);
  i.onload = () => { const b = KARTE.b * FEIN, h = KARTE.h * FEIN, c = document.createElement('canvas'); c.width = b; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); try { x.drawImage(i, 0, 0, b, h); bildmuster.set(img, lies(new Ausschnitt(x.getImageData(0, 0, b, h).data, b, b, h, 0, 0, 0, 0)).map(w => [w.x / KARTE.b, w.y / KARTE.h])); } catch { bildmuster.set(img, []); } };
  i.src = img; return null;
}

// Verfolgt die Würfel je Karte. Orte (u, v) gelten auf der Karte, damit die Würfel beim Verschieben und Tappen mitwandern.
class Suche {
  constructor() { this.karten = new Map(); this.leinwand = document.createElement('canvas'); this.kopie = document.createElement('canvas'); this.nr = 0; }
  // Nach jedem Durchgang der Kartenerkennung. Liefert [Kennung, Würfel] für jede Karte, bei der sich etwas geändert hat.
  // Gelesen wird nur, wo sich das Bild geändert hat, und höchstens zwei Karten je Durchgang: so bleibt die Seite flüssig.
  pruefe(er, video, hoechstens = 2) {
    const jetzt = new Set(er.spuren.map(s => s.id).concat(er.fort.map(s => s.id))), offen = []; for (const id of this.karten.keys()) if (!jetzt.has(id)) this.karten.delete(id);
    for (const s of er.spuren) {
      if (s.fehlt || s.verdeckt || !s.frei || !s.name || er.bewegt?.(s.q)) continue;
      const m = er.merkmal(s.q).m; let k = this.karten.get(s.id); if (!k) this.karten.set(s.id, k = { liste: [], lesungen: [], zuletzt: null, sauber: null, runde: 0 });
      if (k.name !== s.name) { k.name = s.name; k.sauber = null; k.zuletzt = null; }
      let n = 0; if (k.zuletzt) for (let i = 0; i < ZELLEN; i++) if (abstand(m.subarray(i * 3, i * 3 + 3), k.zuletzt.subarray(i * 3, i * 3 + 3)) > 16) n++;
      if (!k.zuletzt || n > 2 || k.fertig && er.runde - k.runde > (k.liste.length ? 5 : 40)) { // liegt schon ein Würfel, regelmäßig nachsehen: beim Weiterdrehen ändern sich nur die Augen
        k.lesungen = []; k.fertig = false; k.eilig = !k.zuletzt || n > 2; k.zuletzt = m; }
      if (!k.fertig) offen.push([s, k, m]);
    }
    const neu = []; for (const [s, k, m] of offen.sort((a, b) => (b[1].eilig ? 1 : 0) - (a[1].eilig ? 1 : 0) || a[1].runde - b[1].runde).slice(0, hoechstens)) { k.runde = er.runde; if (this.lies(er, video, s, k, m)) neu.push([s.id, k.liste]); } return neu;
  }
  lies(er, video, s, k, m) {
    const T = homographie(s.q, EINHEIT), Z = eckenZuH(s.q);
    // Vergleich mit der Karte ohne Würfel: am besten mit ihrem eigenen früheren Aussehen, sonst mit dem Kartenbild
    const vorlage = !k.sauber && er.vorlagen.find(v => v.name === s.name && v.img === s.img && !v.gelernt), muster = k.sauber ? k.muster : vorlage ? musterVon(s.img) : []; if (!muster) return false; // das Kartenbild lädt noch
    let f = k.sauber ? fremd(m, k.sauber) : vorlage ? fremd(er.merkmal(s.q, null, er.anteil || 1).m, vorlage.m) : null; const l = [];
    if (!k.sauber && f && f.reduce((p, q) => p + (q ? 1 : 0), 0) > ZELLEN * 0.35) f = null; // andere Ausgabe oder Sprache: das Kartenbild taugt nicht zum Vergleich
    // Nur dort genau hinsehen, wo sich die Karte verändert hat oder schon ein Würfel lag
    let orte = s.q; if (k.sauber) { orte = k.liste.map(w => abbilden(Z, w.u, w.v)); f.forEach((n, i) => { const x = i % RASTER.b, y = (i / RASTER.b) | 0; if (n && (x && f[i - 1] || x < RASTER.b - 1 && f[i + 1] || y && f[i - RASTER.b] || f[i + RASTER.b])) orte.push(abbilden(Z, (x + 0.5) / RASTER.b, (y + 0.5) / RASTER.h)); }); }
    const roh = orte.length ? this.sieh(er, video, orte, k.sauber ? 13 : RAND).map(w => ({ ...w, ort: abbilden(T, w.x, w.y) })) : [];
    const wieFremd = (u, v, r, g = f) => { let n = 0, z = 0; for (let y = 0; y < RASTER.h; y++) for (let x = 0; x < RASTER.b; x++) if (Math.hypot(((x + 0.5) / RASTER.b - u) * KARTE.b, ((y + 0.5) / RASTER.h - v) * KARTE.h) < r) { n++; z += g[y * RASTER.b + x] ? 1 : 0; } return n ? z / n : 0; };
    for (const w of roh) {
      const [u, v] = w.ort; if (u < -0.05 || v < -0.04 || u > 1.05 || v > 1.04) continue; if (er.spuren.some(a => a !== s && a.ebene > s.ebene && !a.fehlt && abbilden(homographie(a.q, EINHEIT), w.x, w.y).every(n => n > 0 && n < 1))) continue; // gehört zur Karte darüber
      if (f ? wieFremd(u, v, w.b / 2) < (muster.some(a => Math.hypot((a[0] - u) * KARTE.b, (a[1] - v) * KARTE.h) < (k.sauber ? 5 : 7)) ? 0.5 : w.klar && w.wert > 1 && k.sauber ? 0.08 : k.sauber ? 0.3 : w.klar && w.wert > 3 ? 0.15 : w.klar && w.wert > 1 ? 0.35 : 0.5) : !w.klar || w.wert < 4) continue;
      l.push({ u, v, r: w.b * 0.9, wert: w.wert, sicher: w.klar && (!!k.sauber || w.wert > 1) });
    }
    if (k.sauber) for (const g of gegenstaende(f, m, k.sauber)) if (!l.some(w => Math.hypot((w.u - g.u) * KARTE.b, (w.v - g.v) * KARTE.h) < w.r + g.r * 0.6)) l.push({ ...g, wert: null, sicher: false });
    // Gerade nicht lesbar, etwa wegen Glanz, aber es liegt noch etwas an derselben Stelle: den letzten Wert behalten
    const seither = k.liste.length && !k.sauber && k.mit ? fremd(m, k.mit) : null; // ohne sauberes Vergleichsbild: sieht die Stelle noch aus wie mit Würfel?
    for (const a of k.liste) {
      const da = l.find(w => Math.hypot((w.u - a.u) * KARTE.b, (w.v - a.v) * KARTE.h) < 8);
      if (!da && l.some(w => w.wert === a.wert && !k.liste.some(q => q !== a && Math.hypot((w.u - q.u) * KARTE.b, (w.v - q.v) * KARTE.h) < 8))) continue; // derselbe Würfel, nur ein Stück verschoben
      if (da ? da.wert === null && a.wert !== null : k.sauber ? wieFremd(a.u, a.v, 6) > 0.2 : seither && wieFremd(a.u, a.v, 6, seither) < 0.3) { if (da) l.splice(l.indexOf(da), 1); l.push({ u: a.u, v: a.v, r: a.r, wert: a.wert, sicher: false }); }
    }
    // Erst wenn mehrere Bilder dasselbe zeigen, gilt es
    k.lesungen.push(l); const L = k.lesungen, gleich = (a, b) => a.length === b.length && a.every(p => b.some(q => p.wert === q.wert && Math.hypot((p.u - q.u) * KARTE.b, (p.v - q.v) * KARTE.h) < 6)), einig = L.filter(q => gleich(q, l)).length, noetig = l.some(w => !w.sicher) ? 3 : l.length || k.sauber || k.liste.length ? 2 : 1; // eine neue Karte ohne Würfel gleich als Vergleichsbild merken
    if (einig < noetig && L.length < 8) return false;
    k.fertig = true; let e = l; if (einig < noetig) e = L.map(q => [L.filter(r => gleich(r, q)).length, q]).sort((p, q) => q[0] - p[0])[0][1].map(w => ({ ...w, sicher: false })); // uneinig: häufigste Lesung, als unsicher gekennzeichnet
    if (!e.length && einig >= noetig && (!k.sauber || f.reduce((p, q) => p + (q ? 1 : 0), 0) < 5)) { k.sauber = m; k.muster = roh.map(w => w.ort); } // was die Karte selbst an Punktmustern zeigt
    const alt = k.liste.slice(), neu = e.map(w => { let best = null, d = 1e9; for (const a of alt) { const q = Math.hypot((a.u - w.u) * KARTE.b, (a.v - w.v) * KARTE.h) + (a.wert === w.wert ? 0 : 15); if (q < d) { d = q; best = a; } } if (best) alt.splice(alt.indexOf(best), 1); return { ...w, nr: best ? best.nr : ++this.nr }; });
    const kern = q => JSON.stringify(q.map(w => [w.nr, w.wert, w.sicher])), anders = !k.gemeldet || kern(neu) !== kern(k.liste); k.gemeldet = true; k.liste = neu; k.mit = neu.length ? m : null; return anders;
  }
  // Ausschnitt um die genannten Punkte in feiner Auflösung lesen
  sieh(er, video, orte, rand) {
    const xs = orte.map(p => p[0]), ys = orte.map(p => p[1]), x0 = Math.min(...xs) - rand, y0 = Math.min(...ys) - rand, b = Math.round((Math.max(...xs) + rand - x0) * FEIN), h = Math.round((Math.max(...ys) + rand - y0) * FEIN); this.bild ||= new Bild(this.leinwand);
    for (const c of [this.leinwand, this.kopie]) if (c.width !== b || c.height !== h) { c.width = b; c.height = h; }
    this.bild.zeichne(video, eckenZuH(er.ecken), [{ r: [x0 / er.mass.b, y0 / er.mass.h, b / FEIN / er.mass.b, h / FEIN / er.mass.h], d: [0, 0, b, h] }]);
    const c = this.kopie.getContext('2d', { willReadFrequently: true }); c.drawImage(this.leinwand, 0, 0); return lies(new Ausschnitt(c.getImageData(0, 0, b, h).data, b, b, h, 0, 0, x0, y0));
  }
  // Nach dem Abräumen: was noch auf den Karten liegt, neu lesen und noch einmal melden
  neu() { for (const k of this.karten.values()) { k.gemeldet = false; k.zuletzt = null; } }
  // „Das ist kein Würfel“: So sieht die Karte ab jetzt normal aus.
  vergiss(er, id) { const k = this.karten.get(id), s = er.spuren.find(s => s.id === id); if (k && s) { k.sauber = er.merkmal(s.q).m; k.muster = [...(k.muster || []), ...k.liste.map(w => [w.u, w.v])]; k.liste = []; k.zuletzt = null; } }
}
window.Wuerfel = { Ausschnitt, lies, Suche, FEIN, RAND };
}
