// Animation für W20 und Münze auf dem Spielfeld. Das Ergebnis steht vorher fest und wird nur gezeigt.
// Bewegt werden ausschließlich transform und opacity: Das übernimmt die Grafikkarte, die Kartenerkennung läuft ungestört weiter.
const Wurf = (() => {
  const ROLLEN = 1200, ZEIGEN = 1700, WEG = 300; // Millisekunden
  const PHI = (1 + Math.sqrt(5)) / 2, KANTE = 2, INNEN = PHI * PHI / Math.sqrt(3), AUSSEN = Math.hypot(1, PHI);
  const minus = (a, b) => a.map((v, i) => v - b[i]), kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const eins = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, skalar = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  // Anordnung wie auf einem echten W20: gegenüberliegende Seiten ergeben zusammen 21.
  const ZAHLEN = [1, 7, 13, 5, 15, 19, 17, 3, 11, 9, 10, 16, 8, 4, 6, 14, 18, 12, 2, 20];
  const SEITEN = (() => {
    const e = [], s = []; for (const a of [-1, 1]) for (const b of [-PHI, PHI]) e.push([0, a, b], [a, b, 0], [b, 0, a]);
    const nah = (a, b) => Math.abs(Math.hypot(...minus(a, b)) - KANTE) < 0.01;
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (nah(e[i], e[j]) && nah(e[j], e[k]) && nah(e[i], e[k])) {
      const m = [0, 1, 2].map(a => (e[i][a] + e[j][a] + e[k][a]) / 3), z = eins(m), y = eins(minus(m, e[i]));
      s.push({ zahl: ZAHLEN[s.length], x: kreuz(y, z), y, z }); // Achsen der Seite: rechts, unten, nach außen
    }
    return s;
  })();
  const teil = (klasse, ...kinder) => { const e = document.createElement('div'); e.className = klasse; e.append(...kinder); return e; };

  function w20(wert, r) {
    const oben = SEITEN.find(s => s.zahl === wert), f = r / AUSSEN, b = KANTE * f, h = b * Math.sqrt(3) / 2, koerper = teil('w20');
    for (const s of SEITEN) {
      // Helligkeit gilt für die Endlage, das Licht kommt von links oben
      const n = [skalar(s.z, oben.x), skalar(s.z, oben.y), skalar(s.z, oben.z)], dunkel = Math.min(0.62, Math.max(0, 0.5 - 0.5 * skalar(n, eins([-0.35, -0.6, 1])))) + (s === oben ? 0 : 0.1);
      const e = teil('w20seite', Object.assign(document.createElement('span'), { textContent: s.zahl })); if (s.zahl === 6 || s.zahl === 9) e.classList.add('strich');
      Object.assign(e.style, { width: b + 'px', height: h + 'px', left: -b / 2 + 'px', top: -h * 2 / 3 + 'px', fontSize: b * 0.36 + 'px', backgroundImage: `linear-gradient(rgb(20 4 8/${dunkel}),rgb(20 4 8/${dunkel}))`,
        transform: `matrix3d(${[...s.x, 0, ...s.y, 0, ...s.z, 0, ...s.z.map(v => v * INNEN * f), 1].map(v => v.toFixed(5))})` });
      koerper.append(e);
    }
    // Umkehrung der Seitenlage: Die gewürfelte Seite schaut genau nach vorn und steht aufrecht.
    koerper.style.transform = `matrix3d(${[0, 1, 2].flatMap(i => [oben.x[i], oben.y[i], oben.z[i], 0]).concat(0, 0, 0, 1).map(v => v.toFixed(5))})`;
    return koerper;
  }
  function muenze(wert, r) {
    const kopf = teil('muenzseite kopf'), zahl = teil('muenzseite zahl', '1'), koerper = teil('muenze'), dick = r * 0.14;
    for (let i = 0; i < 6; i++) { const rand = teil('muenzrand'); rand.style.transform = `translateZ(${(i / 5 - 0.5) * dick * 0.96}px)`; koerper.append(rand); }
    const vorn = `translateZ(${dick / 2}px)`; kopf.style.transform = wert ? vorn : `rotateX(180deg) ${vorn}`; zahl.style.transform = wert ? `rotateX(180deg) ${vorn}` : vorn;
    koerper.append(kopf, zahl); Object.assign(koerper.style, { width: 2 * r + 'px', height: 2 * r + 'px', margin: -r + 'px', fontSize: r * 1.15 + 'px' });
    return koerper;
  }

  // Zeigt einen Wurf auf dem Brett. Eigene kommen von unten, die des Gegenübers von oben. „gelandet“ wird genau einmal aufgerufen.
  function zeige(brett, { art, wert, eigen, text, gelandet, wer = 0, ort }) { // ort: Mitte in Prozent, sonst oben oder unten
    const W = brett.clientWidth, H = brett.clientHeight, r = Math.min(68, Math.max(38, Math.min(W, H) * 0.12)), klasse = eigen ? 'eigen' : 'gegner';
    brett.querySelector(`:scope>.wurf.von${wer}`)?.remove(); // ein neuer Wurf ersetzt den vorigen derselben Seite
    const w = art === 'w20', ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches, seite = eigen ? 1 : -1;
    const dreher = teil('dreher', w ? w20(wert, r) : muenze(wert, r)), sprung = teil('sprung', dreher), schatten = teil('wurfschatten'), lauf = teil('lauf', schatten, sprung), schild = teil('wurftext'), b = teil(`wurf ${klasse} von${wer}`, lauf, schild);
    lauf.ariaHidden = 'true'; schild.setAttribute('role', 'status');
    Object.assign(schatten.style, { width: 2 * r + 'px', height: 2 * r + 'px', margin: -r + 'px' }); schild.style.top = r * 1.25 + 'px';
    b.style.top = `${ort ? ort[1] : eigen ? 66 : 30}%`; if (ort) b.style.left = ort[0] + '%'; brett.append(b);
    const landen = () => { schild.textContent = text; schild.classList.add('da'); gelandet(); };
    if (ruhig) landen(); else {
      const zeit = { duration: ROLLEN, fill: 'backwards' }, rollen = { ...zeit, easing: 'cubic-bezier(.16,.62,.36,1)' };
      if (w) { // rollt schräg herein, die Drehachse liegt quer zur Laufrichtung
        const dx = (Math.random() < 0.5 ? -1 : 1) * W * (0.2 + Math.random() * 0.15), dy = seite * H * 0.45, l = Math.hypot(dx, dy) || 1, grad = Math.min(1080, Math.max(540, l / r * 57.3 * 1.6));
        lauf.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], rollen);
        dreher.animate([{ transform: `rotate3d(${dy / l},${-dx / l},0,${-grad}deg)` }, { transform: `rotate3d(${dy / l},${-dx / l},0,0deg)` }], rollen);
        sprung.animate([1.5, 1, 1.22, 1, 1.07, 1, 1].map((s, i) => ({ transform: `scale(${s})`, offset: [0, 0.22, 0.38, 0.54, 0.64, 0.74, 1][i], easing: i % 2 ? 'ease-out' : 'ease-in' })), zeit);
      } else { // fliegt hoch, dreht sich und fällt zurück
        lauf.animate([{ transform: `translateY(${seite * H * 0.3}px)` }, { transform: 'none' }], { ...zeit, easing: 'ease-out' });
        dreher.animate([{ transform: 'rotateX(1800deg)' }, { transform: 'rotateX(0deg)', offset: 0.86 }, { transform: 'rotateX(0deg)' }], zeit);
        sprung.animate([[0.7, 0, 'ease-out'], [1.8, 0.45, 'ease-in'], [1, 0.86, 'ease-out'], [1.06, 0.93, 'ease-in'], [1, 1, 'linear']].map(([s, offset, easing]) => ({ transform: `scale(${s})`, offset, easing })), zeit);
      }
      schatten.animate([{ opacity: 0.2 }, { opacity: 1 }], { ...zeit, easing: 'ease-in' });
      setTimeout(landen, ROLLEN);
    }
    const dauer = (ruhig ? 0 : ROLLEN) + ZEIGEN;
    b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: WEG, delay: dauer, fill: 'forwards' });
    setTimeout(() => b.remove(), dauer + WEG);
  }
  return { zeige };
})();
