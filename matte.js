// Die Spielmatte als SVG in Millimetern: Grundlage für den Druck und für den Probetisch.
function markerSVG(id, x, y, gr) {
  const w = new AR.Dictionary('ARUCO_MIP_36h12'), code = w.codeList[id], n = w.markSize - 2, z = gr / (n + 2);
  let s = `<rect x="${x - z}" y="${y - z}" width="${gr + 2 * z}" height="${gr + 2 * z}" fill="#fff"/><rect x="${x}" y="${y}" width="${gr}" height="${gr}" fill="#000"/>`;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (code[r * n + c] === '1')
    s += `<rect x="${x + z * (c + 1)}" y="${y + z * (r + 1)}" width="${z * 1.01}" height="${z * 1.01}" fill="#fff"/>`;
  return s;
}
function matteInhalt(zonen) {
  const { b, h, marker: m, rand: r } = MATTE;
  const ecken = [[r, r], [b - r - m, r], [b - r - m, h - r - m], [r, h - r - m]];
  return `<rect width="${b}" height="${h}" fill="#f7f1e6"/>` + zonen.map(z => {
    const x = z.x * b, y = z.y * h, w = z.w * b, k = z.h * h, feld = z.art === 'feld';
    return `<rect x="${x}" y="${y}" width="${w}" height="${k}" rx="4" fill="${feld ? '#fbf8f1' : '#efe3cf'}" stroke="#7a2a32" stroke-width=".7"/>` +
      `<text x="${x + w / 2}" y="${y + k / 2 + 2}" text-anchor="middle" font-family="Georgia,serif" font-size="${feld ? 9 : 7.5}" fill="#7a2a32" opacity=".55">${z.name}</text>`;
  }).join('') + ecken.map(([x, y], i) => markerSVG(MARKER_IDS[i], x, y, m)).join('');
}
const matteSVG = (zonen, px = 1830) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MATTE.b} ${MATTE.h}" width="${px}" height="${px * MATTE.h / MATTE.b}">${matteInhalt(zonen)}</svg>`;
