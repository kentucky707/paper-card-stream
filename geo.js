// Geometrie: Zonen in Mattenkoordinaten (0..1) und Entzerrung über eine Homographie.
const MATTE = { b: 610, h: 355, marker: 28, rand: 6 }; // Millimeter
const MARKER_IDS = [0, 1, 2, 3]; // oben links, oben rechts, unten rechts, unten links

const mm = (x, y, w, h) => ({ x: x / MATTE.b, y: y / MATTE.h, w: w / MATTE.b, h: h / MATTE.h });
const VORLAGEN = {
  commander: [
    { name: 'Kreaturen', art: 'feld', ...mm(84, 6, 442, 112) },
    { name: 'Artefakte und Verzauberungen', art: 'feld', ...mm(84, 121.5, 442, 112) },
    { name: 'Länder', art: 'feld', ...mm(84, 237, 442, 112) },
    { name: 'Kommandeur', art: 'stapel', ...mm(6, 37, 74, 92) },
    { name: 'Zauber', art: 'stapel', ...mm(6, 131.5, 74, 92) },
    { name: 'Spielsteine', art: 'stapel', ...mm(6, 226, 74, 92) },
    { name: 'Bibliothek', art: 'stapel', ...mm(530, 37, 74, 92) },
    { name: 'Friedhof', art: 'stapel', ...mm(530, 131.5, 74, 92) },
    { name: 'Exil', art: 'stapel', ...mm(530, 226, 74, 92) },
  ],
  standard: [
    { name: 'Kreaturen', art: 'feld', ...mm(6, 40, 520, 135) },
    { name: 'Länder und Übriges', art: 'feld', ...mm(6, 180, 520, 135) },
    { name: 'Bibliothek', art: 'stapel', ...mm(530, 37, 74, 92) },
    { name: 'Friedhof', art: 'stapel', ...mm(530, 131.5, 74, 92) },
    { name: 'Exil', art: 'stapel', ...mm(530, 226, 74, 92) },
  ],
};

// Zonen passend zur gemessenen Größe des Feldes: jede Zone fasst mindestens eine ganze Karte in Hülle.
const ZONE_MIN = { b: 72, h: 97 };
function passendeZonen(art, mass) {
  const v = VORLAGEN[art] || VORLAGEN.commander, g = 4, B = mass.b, H = mass.h, zh = ZONE_MIN.h, zb = ZONE_MIN.b;
  const jeSpalte = Math.max(1, Math.floor((H - g) / (zh + g))), wichtig = ['Bibliothek', 'Friedhof', 'Kommandeur', 'Exil', 'Zauber', 'Spielsteine'];
  const platz = Math.max(1, Math.floor(B * 0.36 / (zb + g))) * jeSpalte, stapel = v.filter(z => z.art !== 'feld').sort((a, b) => wichtig.indexOf(a.name) - wichtig.indexOf(b.name)).slice(0, platz), spalten = Math.ceil(stapel.length / jeSpalte);
  const links = spalten > 1 ? Math.floor(spalten / 2) : 0, rechts = spalten - links, zone = (name, a, x, y, w, h) => ({ name, art: a, x: x / B, y: y / H, w: Math.min(w, B) / B, h: Math.min(h, H) / H }), aus = [];
  const reihen = Math.min(v.filter(z => z.art === 'feld').length, Math.max(1, Math.floor((H - g) / (zh + g)))), namen = reihen === 3 ? v.filter(z => z.art === 'feld').map(z => z.name) : reihen === 2 ? ['Kreaturen', 'Länder und Übriges'] : ['Spielfeld'];
  const x0 = g + links * (zb + g), fb = B - x0 - g - rechts * (zb + g), fh = (H - g * (reihen + 1)) / reihen;
  namen.forEach((n, i) => aus.push(zone(n, 'feld', x0, g + i * (fh + g), fb, fh)));
  const sh = Math.min(fh > zh ? Math.max(zh, (H - g * (jeSpalte + 1)) / jeSpalte) : zh, 120);
  stapel.forEach((z, i) => { const s = Math.floor(i / jeSpalte), x = s < rechts ? B - (s + 1) * (zb + g) : g + (s - rechts) * (zb + g); aus.push(zone(z.name, 'stapel', x, g + (i % jeSpalte) * (sh + g), zb, sh)); });
  return aus;
}

// 3x3-Matrix (zeilenweise), die vier Punkte `von` auf vier Punkte `nach` abbildet.
function homographie(von, nach) {
  const A = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = von[i], [u, v] = nach[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-10) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return [...A.map((z, i) => z[8] / z[i]), 1];
}

const EINHEIT = [[0, 0], [1, 0], [1, 1], [0, 1]];
const IDENT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const abbilden = (H, x, y) => {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
};
const eckenZuH = ecken => homographie(EINHEIT, ecken);

// Aus den Mittelpunkten der vier Eckmarker die Ecken der ganzen Matte berechnen.
function markerZuEcken(mitten) {
  const r = MATTE.rand + MATTE.marker / 2, l = r / MATTE.b, o = r / MATTE.h;
  const H = homographie([[l, o], [1 - l, o], [1 - l, 1 - o], [l, 1 - o]], mitten);
  return H && EINHEIT.map(([x, y]) => abbilden(H, x, y));
}

const istKonvex = p => {
  const s = p.map((a, i) => {
    const b = p[(i + 1) % 4], c = p[(i + 2) % 4];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  });
  return s.every(v => v > 1e-5) || s.every(v => v < -1e-5);
};

// Kacheln für die aufbereitete Ansicht: Spielfelder groß übereinander, Stapel in einer Spalte rechts.
// daneben: Platz in Millimetern, der rechts neben den Spielfeldern für Tokens frei bleiben soll
function kacheln(zonen, W, H, mass = MATTE, luecke = 10, kopf = 24, daneben = 0) {
  const felder = zonen.filter(z => z.art === 'feld'), stapel = zonen.filter(z => z.art !== 'feld');
  const aus = [], verh = z => (z.w * mass.b) / (z.h * mass.h);
  let sb = 0;
  if (stapel.length) {
    const sp = stapel.length > 3 ? 2 : 1, zeilen = Math.ceil(stapel.length / sp);
    const max = felder.length ? W * (sp === 2 ? 0.27 : 0.17) : W;
    const zh = (H - luecke * (zeilen - 1)) / zeilen - kopf;
    const kb = Math.max(20, Math.min((max - luecke * (sp - 1)) / sp, ...stapel.map(z => zh * verh(z))));
    sb = kb * sp + luecke * sp;
    const hoch = Math.max(...stapel.map(z => kb / verh(z))) + kopf;
    const oben = Math.max(0, (H - hoch * zeilen - luecke * (zeilen - 1)) / 2);
    stapel.forEach((z, i) => aus.push({ z, x: W - sb + luecke + (i % sp) * (kb + luecke), y: oben + kopf + Math.floor(i / sp) * (hoch + luecke), w: kb, h: kb / verh(z) }));
  }
  if (felder.length) {
    const fb = W - sb, fest = felder.length * kopf + (felder.length - 1) * luecke;
    const summe = felder.reduce((s, z) => s + fb / verh(z), 0);
    const jeMm = Math.max(...felder.map(z => 1 / (z.w * mass.b))), k = Math.min(1 / (1 + daneben * jeMm), (H - fest) / summe);
    let y = Math.max(0, (H - fest - summe * k) / 2);
    for (const z of felder) {
      const w = fb * k, h = w / verh(z);
      aus.push({ z, x: Math.max(0, Math.min((fb - w) / 2, fb - w - daneben * jeMm * fb * k)), y: y + kopf, w, h });
      y += h + kopf + luecke;
    }
  }
  return aus;
}
if (typeof module !== 'undefined') module.exports = { homographie, abbilden, eckenZuH, markerZuEcken, istKonvex, kacheln, VORLAGEN, MATTE, EINHEIT };
