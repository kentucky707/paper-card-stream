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

class Erkenner {
  constructor() {
    this.leinwand = document.createElement('canvas'); this.bild = new Bild(this.leinwand);
    this.kopie = document.createElement('canvas'); this.ctx = this.kopie.getContext('2d', { willReadFrequently: true });
    this.vorlagen = [];                         // { name, img, m: Uint8Array }
    this.spuren = []; this.nr = 0; this.leer = null; this.vorher = null;
    this.anteil = null; this.anteilStimmen = {}; // wie viel vom Umriss die Karte in dieser Hülle ausfüllt
  }
  // Entzerrtes Bild des Feldes mit 2 Bildpunkten je Millimeter
  hole(video, ecken, mass) {
    const f = Math.min(2, 1600 / mass.b); this.f = f; this.mass = mass;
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
  merkeLeer(video, ecken, mass) { this.leer = this.klein(this.hole(video, ecken, mass)); this.leerMass = `${this.w}x${this.h}`; this.spuren = []; this.vorher = null; }
  get bereit() { return !!this.leer; }
  maske(k) {
    const { w, h, leer } = this, n = w * h, g = [1, 1, 1];
    for (let c = 0; c < 3; c++) { const q = []; for (let i = c; i < n * 3; i += 3 * 97) if (leer[i] > 20) q.push(k[i] / leer[i]); q.sort((a, b) => a - b); g[c] = Math.min(1.6, Math.max(0.6, q[q.length >> 1] || 1)); }
    let m = new Uint8Array(n);
    for (let i = 0; i < n; i++) { let d = 0; for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(k[i * 3 + c] - leer[i * 3 + c] * g[c])); m[i] = d > 30 ? 1 : 0; }
    const filter = (q, mind) => { const o = new Uint8Array(n); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; o[i] = q[i - w - 1] + q[i - w] + q[i - w + 1] + q[i - 1] + q[i] + q[i + 1] + q[i + w - 1] + q[i + w] + q[i + w + 1] >= mind ? 1 : 0; } return o; };
    return filter(filter(m, 5), 5);
  }
  // Das leere Feld langsam an wechselndes Licht anpassen, aber nur dort, wo nichts liegt.
  nachfuehren(k, m) {
    const { w, h, leer } = this;
    for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) { const i = y * w + x; if (m[i] || m[i - 4] || m[i + 4] || m[i - 4 * w] || m[i + 4 * w]) continue; for (let c = i * 3; c < i * 3 + 3; c++) leer[c] += Math.round((k[c] - leer[c]) * 0.15); }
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
  // Farbfelder einer gedachten Karte an Position (mm), Winkel w; optional nur unerklärte Flächen.
  merkmal(x, y, w, frei, b = KARTE.b, h = KARTE.h) {
    const m = new Uint8Array(ZELLEN * 3), maske = frei && new Uint8Array(ZELLEN), c = Math.cos(w), s = Math.sin(w), { f, W, H, px } = this; let sicht = 0;
    for (let r = 0; r < RASTER.h; r++) for (let q = 0; q < RASTER.b; q++) {
      const z = r * RASTER.b + q; let R = 0, G = 0, B = 0, n = 0, ok = 0;
      for (let a = 0; a < 3; a++) for (let e = 0; e < 3; e++) {
        const u = ((q + (e + 0.5) / 3) / RASTER.b - 0.5) * b, v = ((r + (a + 0.5) / 3) / RASTER.h - 0.5) * h;
        const X = Math.round((x + u * c - v * s) * f), Y = Math.round((y + u * s + v * c) * f);
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const i = (Y * W + X) * 4; R += px[i]; G += px[i + 1]; B += px[i + 2]; n++;
        if (frei && frei[Math.min(this.h - 1, Y >> 1) * this.w + Math.min(this.w - 1, X >> 1)]) ok++;
      }
      if (n) { m[z * 3] = R / n; m[z * 3 + 1] = G / n; m[z * 3 + 2] = B / n; }
      if (frei && ok >= 6) { maske[z] = 1; sicht++; }
    }
    return { m, maske, sicht: frei ? sicht / ZELLEN : 1 };
  }
  // Beste Karte für eine Lage; beide Leserichtungen werden geprüft.
  bestimme(x, y, w, frei, b, h) {
    let kand = [];
    for (const d of [w, w + Math.PI]) {
      const e = this.merkmal(x, y, d, frei, b, h); if (e.sicht < 0.4) return null;
      for (const v of this.vorlagen) kand.push({ v, w: d, p: aehnlich(e.m, v.m, e.maske), sicht: e.sicht, x, y });
    }
    kand.sort((a, c) => c.p - a.p); const namen = new Set(), top = [];
    for (const k of kand) { if (namen.has(k.v.name)) continue; namen.add(k.v.name); top.push(k); if (top.length === 5) break; }
    // Feinausrichtung nur für die besten Kandidaten
    for (const [dx, dy, dw] of [[2, 0, 0], [-2, 0, 0], [0, 2, 0], [0, -2, 0], [0, 0, 0.03], [0, 0, -0.03], [1.5, 1.5, 0], [-1.5, -1.5, 0], [1.5, -1.5, 0], [-1.5, 1.5, 0]]) {
      const zu = new Map();
      for (const k of top) { const s = k.w === w ? 0 : 1; let e = zu.get(s); if (!e) zu.set(s, e = this.merkmal(x + dx, y + dy, (s ? w + Math.PI : w) + dw, frei, b, h)); const p = aehnlich(e.m, k.v.m, e.maske); if (p > k.p) { k.p = p; k.x = x + dx; k.y = y + dy; } }
    }
    top.sort((a, c) => c.p - a.p);
    return top[0] && { ...top[0], abstand: top[0].p - (top[1]?.p ?? 0) };
  }
  // Frei liegende Karte: Hüllenrand mitprüfen. Gleiche Hüllen im Deck: der gefundene Anteil gilt danach zuerst.
  bestimmeFrei(x, y, w) {
    let best = null;
    for (const a of this.anteil ? [this.anteil, ...ANTEILE.filter(q => q !== this.anteil)] : ANTEILE) {
      const t = this.bestimme(x, y, w, null, KARTE.b * a, KARTE.h * a); if (!t) continue;
      t.anteil = a; if (!best || t.p > best.p) best = t;
      if (a === this.anteil && this.sicher(t)) break;
    }
    if (this.sicher(best) && !this.anteil) { const n = this.anteilStimmen[best.anteil] = (this.anteilStimmen[best.anteil] || 0) + 1; if (n >= 3) this.anteil = best.anteil; }
    return best;
  }
  // Teilweise verdeckte Karten müssen deutlicher passen als frei liegende.
  sicher(t) { return !!t && (t.sicht < 0.9 ? t.p > 0.78 && t.abstand > 0.15 : t.p > 0.7 && t.abstand > 0.12 || t.p > 0.85 && t.abstand > 0.04); }
  // Ein Durchgang: liefert Karten und nicht erklärte Flächen in Millimetern.
  suche(video, ecken, mass) {
    const px = this.hole(video, ecken, mass), k = this.klein(px);
    if (!this.leer || this.leerMass !== `${this.w}x${this.h}`) return null;
    if (this.vorher) { let n = 0; for (let i = 0; i < k.length; i += 15) if (Math.abs(k[i] - this.vorher[i]) > 35) n++; this.vorher = k; if (n / (k.length / 15) > 0.012) return null; } // Hand im Bild
    this.vorher = k;
    const m = this.maske(k); this.nachfuehren(k, m);
    const { marke, liste } = this.flecken(m), mm = 2 / this.f, karten = [], rest = [];
    for (const fl of liste) {
      if (fl.n * mm * mm < 250) continue;
      const r = kleinstesRechteck(fl.rand), kurz = Math.min(r.b, r.h) * mm, lang = Math.max(r.b, r.h) * mm, cx = (r.x + 0.5) * mm, cy = (r.y + 0.5) * mm;
      const w = aufrecht(r.b < r.h ? r.w : r.w + Math.PI / 2);
      if (kurz > 55 && kurz < 74 && lang > 78 && lang < 100) {
        const t = this.bestimmeFrei(cx, cy, w); karten.push({ x: cx, y: cy, w: this.sicher(t) ? t.w : w, t: this.sicher(t) ? t : null, m: true }); continue;
      }
      // Überlappende Karten: von den Ecken her eine nach der anderen erklären
      const frei = new Uint8Array(m.length); let offen = 0;
      for (let y = fl.y0; y <= fl.y1; y++) for (let x = fl.x0; x <= fl.x1; x++) if (marke[y * this.w + x] === fl.nr) { frei[y * this.w + x] = 1; offen++; }
      const grund = Math.abs(r.w % (Math.PI / 2)) < 0.12 || Math.abs(r.w % (Math.PI / 2)) > Math.PI / 2 - 0.12 ? 0 : r.w;
      for (let runde = 0; runde < 14 && offen * mm * mm > 900; runde++) {
        const c = Math.cos(grund), s = Math.sin(grund), teile = this.flecken(frei).liste.filter(q => q.n * mm * mm > 900); let best = null;
        for (const q of teile) {
          let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
          for (const [x, y] of q.rand) { const u = (x * c + y * s) * mm, v = (y * c - x * s) * mm; u0 = Math.min(u0, u); u1 = Math.max(u1, u + mm); v0 = Math.min(v0, v); v1 = Math.max(v1, v + mm); }
          for (const [b, h, dreh] of [[KARTE.b, KARTE.h, 0], [KARTE.h, KARTE.b, Math.PI / 2]]) for (const u of [u0 + b / 2 + 1, u1 - b / 2 - 1]) for (const v of [v0 + h / 2 + 1, v1 - h / 2 - 1]) {
            const t = this.bestimme(u * c - v * s, u * s + v * c, grund + dreh, frei, KARTE.b * (this.anteil || 1), KARTE.h * (this.anteil || 1));
            if (t && this.sicher(t) && t.p * (0.7 + 0.3 * t.sicht) > (best ? best.p * (0.7 + 0.3 * best.sicht) : 0)) best = t;
          }
        }
        if (!best) break;
        karten.push({ x: best.x, y: best.y, w: best.w, t: best, lage: runde });
        const cc = Math.cos(best.w), ss = Math.sin(best.w);
        for (let y = fl.y0; y <= fl.y1; y++) for (let x = fl.x0; x <= fl.x1; x++) { const i = y * this.w + x; if (!frei[i]) continue; const dx = x * mm - best.x, dy = y * mm - best.y; if (Math.abs(dx * cc + dy * ss) < 34.5 && Math.abs(dy * cc - dx * ss) < 47) { frei[i] = 0; offen--; } }
      }
      for (const q of this.flecken(frei).liste) if (q.n * mm * mm > 400) rest.push([q.x0 * mm, q.y0 * mm, (q.x1 - q.x0 + 1) * mm, (q.y1 - q.y0 + 1) * mm]);
    }
    return this.verfolge(karten, rest);
  }
  // Über mehrere Bilder abstimmen, damit einzelne Fehlgriffe nicht aufblitzen.
  verfolge(karten, rest) {
    const alt = new Set(this.spuren), neu = [];
    for (const k of karten) {
      let s = null, d = 18; for (const a of alt) { const e = Math.hypot(a.x - k.x, a.y - k.y); if (e < d) { d = e; s = a; } }
      if (s) alt.delete(s); else s = { id: ++this.nr, stimmen: {}, name: null, img: null };
      if (d > 8 && s.fest) { s.fest = false; } // verschoben: neu prüfen
      s.x = k.x; s.y = k.y; s.lage = k.lage ?? 0; s.fehlt = 0;
      if (k.t) s.w = k.t.w;
      else s.w = (s.name || s.gedreht) && Math.cos(k.w - s.w) < 0 ? k.w + Math.PI : k.w; // bekannte Leserichtung behalten
      if (k.t && !s.fest) {
        for (const n in s.stimmen) s.stimmen[n] *= 0.6; s.stimmen[k.t.v.name] = (s.stimmen[k.t.v.name] || 0) + k.t.p;
        const [n, p] = Object.entries(s.stimmen).sort((a, b) => b[1] - a[1])[0]; if (p > 0.9 || k.t.p > 0.8) { s.name = n; s.img = k.t.v.name === n ? k.t.v.img : s.img; }
      } else if (!k.t && !s.fest) { s.ohne = (s.ohne || 0) + 1; if (s.ohne > 3) { s.name = null; s.stimmen = {}; } }
      if (k.t) s.ohne = 0;
      neu.push(s);
    }
    for (const a of alt) if (++a.fehlt < 2) neu.push(a);
    this.spuren = neu; this.rest = rest;
    return { karten: neu, rest };
  }
  // Vom Spieler bestätigt: Aussehen merken, damit dieselbe Karte künftig von allein erkannt wird.
  // Mit dem Kartenbild als Vorlage ergeben sich Leserichtung und Hüllenrand von selbst.
  lerne(spur, name, img, vorlage) {
    let best = { p: 0.5, w: spur.w, a: this.anteil || 1 };
    if (vorlage) for (const a of ANTEILE) for (const w of [spur.w, spur.w + Math.PI]) { const p = aehnlich(this.merkmal(spur.x, spur.y, w, null, KARTE.b * a, KARTE.h * a).m, vorlage); if (p > best.p) best = { p, w, a }; }
    spur.w = best.w; const e = this.merkmal(spur.x, spur.y, spur.w, null, KARTE.b * best.a, KARTE.h * best.a); this.vorlagen.push({ name, img, m: e.m, gelernt: true });
    Object.assign(spur, { name, img, fest: true, stimmen: { [name]: 3 } }); return e.m;
  }
  // Eine einzelne, gerade liegende Karte liefert den Maßstab des Feldes.
  messe(video, ecken, mass) {
    const k = this.klein(this.hole(video, ecken, mass)); if (!this.leer) return null;
    const f = this.flecken(this.maske(k)).liste.sort((a, b) => b.n - a.n)[0]; if (!f || f.n < 60) return null;
    const b = f.x1 - f.x0 + 1, h = f.y1 - f.y0 + 1, v = (b / this.w * mass.b) / (h / this.h * mass.h);
    if (f.n / (b * h) < 0.8 || v < 0.5 || v > 0.95) return null;
    const neu = { b: KARTE.b * this.w / b, h: KARTE.h * this.h / h }; if (neu.b < 200 || neu.b > 2000 || neu.h < 150 || neu.h > 2000) return null;
    const alt = this.leer, aw = this.w, ah = this.h; this.hole(video, ecken, neu); this.w = this.W >> 1; this.h = this.H >> 1;
    this.leer = new Uint8Array(this.w * this.h * 3); this.leerMass = `${this.w}x${this.h}`; this.vorher = null; // Leerbild auf den neuen Maßstab bringen
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const i = (((y * ah / this.h) | 0) * aw + ((x * aw / this.w) | 0)) * 3; this.leer.set(alt.subarray(i, i + 3), (y * this.w + x) * 3); }
    return neu;
  }
}
