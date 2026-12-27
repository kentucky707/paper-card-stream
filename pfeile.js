// Pfeile auf dem gemeinsamen Tisch: Zeichnen und Prüfen. Woran sie hängen, weiß app.js.
const Pfeile = (() => {
  const NS = 'http://www.w3.org/2000/svg', HOECHSTENS = 20;
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  // Vom Mittelpunkt eines Kastens in Richtung (dx, dy) bis an seinen Rand
  const rand = ({ x, y, b, h }, dx, dy, luft) => { const l = Math.hypot(dx, dy) || 1, t = Math.min((b / 2) / (Math.abs(dx) || 1e-6), (h / 2) / (Math.abs(dy) || 1e-6)) + (b ? luft / l : 0); return [x + dx * t, y + dy * t]; };
  function bild(wo) {
    const svg = el('svg', { id: 'pfeile' }); wo.append(svg); let stand = '', klick = () => { };
    return {
      beiKlick(f) { klick = f; },
      male(liste) {
        const neu = JSON.stringify(liste, (k, v) => typeof v === 'number' ? Math.round(v) : v); if (neu === stand) return; stand = neu;
        svg.replaceChildren(...liste.flatMap(({ wer, klasse, nr, von, nach }) => {
          const dx = nach.x - von.x, dy = nach.y - von.y; if (Math.hypot(dx, dy) < 4) return [];
          const a = rand(von, dx, dy, -8), z = rand(nach, -dx, -dy, 3), w = Math.atan2(z[1] - a[1], z[0] - a[0]), p = (r, d) => [z[0] - r * Math.cos(w + d), z[1] - r * Math.sin(w + d)].map(Math.round).join(',');
          const g = el('g', { class: `pfeil ${klasse}` }), linie = `M${a.map(Math.round)}L${p(12, 0)}`;
          g.append(el('path', { class: 'schatten', d: linie }), el('path', { class: 'linie', d: linie }), el('polygon', { points: [z.map(Math.round).join(','), p(24, 0.45), p(24, -0.45)].join(' ') }));
          if (nr) { const t = el('path', { class: 'treffer', d: linie }), n = el('title', {}); n.textContent = 'Antippen entfernt den Pfeil'; t.append(n); t.addEventListener('click', e => { e.stopPropagation(); klick(wer, nr); }); g.append(t); }
          return [g];
        }));
      },
    };
  }
  // Pfeile von Mitspielern nie ungeprüft übernehmen
  const ende = e => e && [1, 2, 3, 4].includes(e.p) && (e.id === null || Number.isInteger(e.id)) ? { p: e.p, id: e.id } : null;
  const pruefe = l => (Array.isArray(l) ? l : []).slice(0, HOECHSTENS).map(a => ({ nr: a?.nr, von: ende(a?.von), nach: ende(a?.nach) })).filter(a => Number.isInteger(a.nr) && a.nr > 0 && a.von && a.nach);
  return { bild, pruefe, HOECHSTENS };
})();
