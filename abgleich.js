// Findet heraus, wie sich das Kamerabild nach einem Stoß gegen die Halterung verschoben hat.
// Vergleicht markante Punkte auf Karten und Tisch in zwei entzerrten Bildern und liefert die Abbildung alt -> neu.
const PAARE = (() => { let z = 7; const r = () => ((z = z * 48271 % 2147483647) / 2147483647 + (z = z * 48271 % 2147483647) / 2147483647 - 1) * 14; return Array.from({ length: 256 }, () => [r(), r(), r(), r()]); })();
function grauVon(k, w, h) { const g = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = (k[i * 3] + 2 * k[i * 3 + 1] + k[i * 3 + 2]) / 4; return { g, w, h }; }
function verkleinert({ g, w, h }, s) {
  const W = Math.round(w * s), H = Math.round(h * s), a = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = Math.min(w - 1.01, x / s), v = Math.min(h - 1.01, y / s), i = u | 0, j = v | 0, p = u - i, q = v - j, n = j * w + i; a[y * W + x] = (g[n] * (1 - p) + g[n + 1] * p) * (1 - q) + (g[n + w] * (1 - p) + g[n + w + 1] * p) * q; }
  return { g: a, w: W, h: H };
}
function geglaettet({ g, w, h }) {
  const t = new Float32Array(w * h), a = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; t[i] = (g[i - 2] + g[i - 1] + g[i] + g[i + 1] + g[i + 2]) / 5; }
  for (let y = 2; y < h - 2; y++) for (let x = 0; x < w; x++) { const i = y * w + x; a[i] = (t[i - 2 * w] + t[i - w] + t[i] + t[i + w] + t[i + 2 * w]) / 5; }
  return a;
}
// Ecken mit starkem Kontrast in zwei Richtungen, gleichmäßig über das Bild verteilt, je mit drehfestem Kurzmerkmal
function punkteVon(bild, masstab = 1) {
  const { g, w, h } = bild, R = 21, feld = 14, xx = new Float32Array(w * h), yy = new Float32Array(w * h), xy = new Float32Array(w * h), glatt = geglaettet(bild), aus = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, a = g[i + 1] - g[i - 1], b = g[i + w] - g[i - w]; xx[i] = a * a; yy[i] = b * b; xy[i] = a * b; }
  const A = geglaettet({ g: xx, w, h }), B = geglaettet({ g: yy, w, h }), C = geglaettet({ g: xy, w, h });
  for (let cy = R; cy < h - R; cy += feld) for (let cx = R; cx < w - R; cx += feld) {
    let best = 6, bi = -1; for (let y = cy; y < Math.min(h - R, cy + feld); y++) for (let x = cx; x < Math.min(w - R, cx + feld); x++) { const i = y * w + x, s = A[i] + B[i], e = (s - Math.sqrt((A[i] - B[i]) ** 2 + 4 * C[i] * C[i])) / 2; if (e > best) { best = e; bi = i; } }
    if (bi < 0) continue;
    const x = bi % w, y = (bi / w) | 0; let mx = 0, my = 0; for (let v = -12; v <= 12; v += 2) for (let u = -12; u <= 12; u += 2) if (u * u + v * v <= 150) { const n = glatt[(y + v) * w + x + u]; mx += u * n; my += v * n; }
    const W = Math.atan2(my, mx), c = Math.cos(W), s = Math.sin(W), d = new Uint32Array(8);
    PAARE.forEach(([a, b, e, f], n) => { const p = glatt[Math.round(y + a * s + b * c) * w + Math.round(x + a * c - b * s)], q = glatt[Math.round(y + e * s + f * c) * w + Math.round(x + e * c - f * s)]; if (p < q) d[n >> 5] |= 1 << (n & 31); });
    aus.push({ x: x / masstab, y: y / masstab, d });
  }
  return aus;
}
const bits = n => { n -= (n >>> 1) & 0x55555555; n = (n & 0x33333333) + ((n >>> 2) & 0x33333333); return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
// Beste Abbildung zu vielen Punktpaaren (kleinste Quadrate)
function passeAn(paare) {
  const M = Array.from({ length: 8 }, () => new Float64Array(9)), S = 300;
  for (const [x0, y0, u0, v0] of paare) { const x = x0 / S, y = y0 / S, u = u0 / S, v = v0 / S; for (const [z, r] of [[[x, y, 1, 0, 0, 0, -u * x, -u * y], u], [[0, 0, 0, x, y, 1, -v * x, -v * y], v]]) for (let i = 0; i < 8; i++) { for (let j = 0; j < 8; j++) M[i][j] += z[i] * z[j]; M[i][8] += z[i] * r; } }
  for (let i = 0; i < 8; i++) { let p = i; for (let j = i + 1; j < 8; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-9) return null; for (let j = 0; j < 8; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k < 9; k++) M[j][k] -= f * M[i][k]; } }
  const a = M.map((z, i) => z[8] / z[i]); return [a[0], a[1], a[2] * S, a[3], a[4], a[5] * S, a[6] / S, a[7] / S, 1];
}
// alt, neu: verkleinerte Farbbilder gleicher Größe. Ergebnis in Bildpunkten: { H, treffer, weite, bewegt } oder null
function findeVersatz(alt, neu, w, h) {
  const a = punkteVon(grauVon(alt, w, h)), n0 = grauVon(neu, w, h), n = [1, 0.86, 1.16].flatMap(s => punkteVon(s === 1 ? n0 : verkleinert(n0, s), s)), paare = [];
  for (const p of a) {
    let b1 = 999, b2 = 999, q1 = null; for (const q of n) { let d = 0; for (let i = 0; i < 8 && d < b2; i++) d += bits(p.d[i] ^ q.d[i]); if (d < b1) { if (!q1 || Math.hypot(q.x - q1.x, q.y - q1.y) > 6) b2 = b1; b1 = d; q1 = q; } else if (d < b2 && Math.hypot(q.x - q1.x, q.y - q1.y) > 6) b2 = d; }
    if (q1 && b1 < 70 && b1 < b2 * 0.86) paare.push([p.x, p.y, q1.x, q1.y]);
  }
  if (paare.length < 10) return null;
  let z = 11, best = [], zufall = () => (z = z * 48271 % 2147483647) % paare.length;
  for (let i = 0; i < 3000; i++) { // Drehung, Größe und Verschiebung aus zwei Paaren raten
    const [x1, y1, u1, v1] = paare[zufall()], [x2, y2, u2, v2] = paare[zufall()], dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy; if (l < 1600) continue;
    const c = ((u2 - u1) * dx + (v2 - v1) * dy) / l, s = ((v2 - v1) * dx - (u2 - u1) * dy) / l, g = Math.hypot(c, s); if (g < 0.7 || g > 1.4) continue;
    const da = paare.filter(([x, y, u, v]) => Math.hypot(u1 + c * (x - x1) - s * (y - y1) - u, v1 + s * (x - x1) + c * (y - y1) - v) < 9); if (da.length > best.length) best = da;
  }
  let H = null; for (const r of [14, 9, 6, 4, 3, 3]) { if (best.length < 8) return null; H = passeAn(best); if (!H) return null; best = paare.filter(([x, y, u, v]) => { const [p, q] = abbilden(H, x, y); return Math.hypot(p - u, q - v) < r; }); }
  if (best.length < 8) return null;
  const xs = best.map(p => p[0]), ys = best.map(p => p[1]), ecken = [[0, 0], [w, 0], [w, h], [0, h]];
  return { H, treffer: best.length, paare: paare.length, ruhend: paare.filter(([x, y, u, v]) => Math.hypot(u - x, v - y) < 3).length, weite: Math.max(...xs) - Math.min(...xs), hoehe: Math.max(...ys) - Math.min(...ys), bewegt: Math.max(...ecken.map(([x, y]) => { const [u, v] = abbilden(H, x, y); return Math.hypot(u - x, v - y); })) };
}
