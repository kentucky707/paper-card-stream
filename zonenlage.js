// Zonen nach den Karten legen, die schon auf dem Tisch liegen. Reine Rechnung in Millimetern, ohne Oberfläche.
// Zuerst entscheidet die Lage: Kartenrücken am Rand, Stapel daneben, Reihen in der Mitte. Die Kartenart benennt dann die Reihen.
const Zonenlage = (() => {
  const STAPEL = { b: 74, h: 97 }, LUFT = 14, FUGE = 3; // kleinster Stapelplatz, Luft um Karten, Abstand zwischen Zonen
  const HOEHE = { 'Kreaturen': 0.17, 'Artefakte und Verzauberungen': 0.5, 'Länder': 0.83, 'Länder und Übriges': 0.75 }; // übliche Höhe im Feld, 0 ist die Seite des Gegners
  const mitte = (a, b) => (a + b) / 2, klemme = (v, a, b) => Math.max(a, Math.min(b, v));
  const ueberlappt = (a, b, rand = 0) => a.x0 < b.x1 + rand && a.x1 > b.x0 - rand && a.y0 < b.y1 + rand && a.y1 > b.y0 - rand;
  const huelle = l => ({ x0: Math.min(...l.map(k => k.x0)), y0: Math.min(...l.map(k => k.y0)), x1: Math.max(...l.map(k => k.x1)), y1: Math.max(...l.map(k => k.y1)) });
  const mx = r => mitte(r.x0, r.x1), my = r => mitte(r.y0, r.y1);

  // Kartenart aus der englischen Typzeile von Scryfall. Bei doppelseitigen Karten zählt die Seite, die auf dem Tisch liegen kann.
  function art(typ) {
    const s = (typ || '').split(' // '), t = /Instant|Sorcery/.test(s[0]) && /Land/.test(s[1] || '') ? s[1] : s[0];
    return !t ? null : /Creature/.test(t) ? 'kreatur' : /Land/.test(t) ? 'land' : /Instant|Sorcery/.test(t) ? 'zauber' : 'uebrig';
  }
  const legendaer = typ => /Legendary/.test(typ || '') && /Creature|Planeswalker|Vehicle/.test(typ);

  // Karten, die aufeinander oder aneinandergeschoben liegen, gehören zusammen.
  function haufen(karten) {
    const aus = [];
    for (const k of karten) {
      const dazu = aus.filter(h => h.karten.some(a => Math.min(a.x1, k.x1) - Math.max(a.x0, k.x0) > 8 && Math.min(a.y1, k.y1) - Math.max(a.y0, k.y0) > 8));
      for (const h of dazu) aus.splice(aus.indexOf(h), 1); const l = [k, ...dazu.flatMap(h => h.karten)]; aus.push({ karten: l, ...huelle(l) });
    }
    return aus;
  }

  // Welche Haufen sind Stapel am Rand (Bibliothek, Friedhof, Exil, Kommandeur …)? Liefert Zonenname -> Haufen.
  function stapelSuchen(alle, namen, B) {
    const aus = new Map(), frei = n => namen.includes(n) && !aus.has(n), rest = new Set(alle), nimm = (n, h) => { aus.set(n, h); rest.delete(h); };
    const typen = h => h.karten.map(k => art(k.typ)), nurZauber = h => typen(h).every(t => t === 'zauber');
    const abstand = h => Math.min(1e3, ...[...rest].filter(a => a !== h && Math.min(a.y1, h.y1) - Math.max(a.y0, h.y0) > 25).map(a => Math.max(a.x0 - h.x1, h.x0 - a.x1))); // Lücke zum Nachbarn in derselben Reihe
    const aussen = h => ![...rest].some(a => a !== h && Math.min(a.y1, h.y1) - Math.max(a.y0, h.y0) > 25 && (mx(h) > B / 2 ? a.x0 > mx(h) : a.x1 < mx(h)));
    const allein = (h, luecke) => h.karten.length < 3 && abstand(h) > luecke;
    const ruecken = [...rest].filter(h => h.karten.some(k => k.verdeckt)).sort((a, b) => Math.min(a.x0, B - a.x1) - Math.min(b.x0, B - b.x1))[0];
    const seite = ruecken && Math.min(ruecken.x0, B - ruecken.x1) < B * 0.3 ? mx(ruecken) > B / 2 : null; // true: Bibliothek rechts
    if (seite !== null && frei('Bibliothek')) {
      nimm('Bibliothek', ruecken);
      // Neben der Bibliothek, in derselben Spalte: erst Friedhof, dann Exil. Eine Karte, die nur das Ende einer Reihe ist, bleibt in der Reihe.
      const spalte = [...rest].filter(h => Math.abs(mx(h) - mx(ruecken)) < 42 && (nurZauber(h) || allein(h, 16))).sort((a, b) => Math.abs(my(a) - my(ruecken)) - Math.abs(my(b) - my(ruecken)));
      for (const h of spalte) { const n = ['Friedhof', 'Exil'].find(frei); if (n) nimm(n, h); }
    }
    // Der Kommandeur liegt einzeln am Rand: mit deutlicher Lücke zur Reihe oder in der Höhe gegen sie versetzt.
    const versetzt = h => ![...rest].some(a => a !== h && Math.abs(my(a) - my(h)) < 12);
    const kommandeur = [...rest].filter(h => h.karten.length === 1 && legendaer(h.karten[0].typ) && aussen(h) && allein(h, versetzt(h) ? 8 : 28) && Math.min(h.x0, B - h.x1) < B * 0.2 && (seite === null || seite !== mx(h) > B / 2)).sort((a, b) => Math.min(a.x0, B - a.x1) - Math.min(b.x0, B - b.x1))[0];
    if (kommandeur && frei('Kommandeur')) nimm('Kommandeur', kommandeur);
    // Spontanzauber und Hexereien bleiben nicht im Spiel: Sie liegen im Friedhof oder werden gerade gewirkt.
    for (const h of [...rest].filter(nurZauber)) { const n = (mx(h) > B / 2) === (seite ?? true) ? ['Friedhof', 'Zauber', 'Exil'].find(frei) : ['Zauber', 'Friedhof', 'Exil'].find(frei); if (n) nimm(n, h); }
    return { stapel: aus, feld: [...rest], seite: seite ?? true };
  }

  // Übrige Karten zu Reihen ordnen. Liegen in einer Reihe zwei Arten deutlich getrennt nebeneinander, werden daraus zwei Bereiche.
  function reihen(feld, zone) {
    const aus = []; for (const h of feld.slice().sort((a, b) => my(a) - my(b))) { const r = aus.at(-1); if (r && my(h) - r.reduce((s, a) => s + my(a), 0) / r.length < 48) r.push(h); else aus.push([h]); }
    const baue = l => { const st = {}; for (const h of l) for (const k of h.karten) { const n = zone(k); if (n) st[n] = (st[n] || 0) + 1; } return { teile: l, stimmen: st, haupt: Object.keys(st).sort((a, b) => st[b] - st[a])[0] || null, ...huelle(l) }; };
    const zeilen = aus.map(baue), fertig = [];
    zeilen.forEach((r, nr) => {
      const l = r.teile.slice().sort((a, b) => a.x0 - b.x0); let schnitt = 0;
      for (let i = 1; i < l.length; i++) {
        const a = baue(l.slice(0, i)), b = baue(l.slice(i)); if (l[i].x0 - a.x1 < 25 || !a.haupt || !b.haupt || a.haupt === b.haupt || Object.keys(a.stimmen).length > 1 || Object.keys(b.stimmen).length > 1) continue;
        if (!zeilen.some(z => z !== r && (z.haupt === a.haupt || z.haupt === b.haupt))) schnitt = i;
      }
      for (const t of schnitt ? [l.slice(0, schnitt), l.slice(schnitt)] : [l]) fertig.push({ ...baue(t), nr });
    });
    return { bereiche: fertig, baue };
  }

  // Bereiche und Zonennamen so zusammenbringen, dass möglichst viele Kartenarten passen. Ohne bekannte Art zählt die übliche Höhe.
  function benenne(bereiche, namen, H, baue) {
    const vereine = (i, j) => { const [a, b] = [bereiche[i], bereiche[j]]; bereiche.splice(j, 1); bereiche[i] = { ...baue([...a.teile, ...b.teile]), nr: a.nr }; };
    const uebereinander = (a, b) => a.nr !== b.nr;
    for (let i = 0; i + 1 < bereiche.length;) if (bereiche[i].haupt && bereiche[i].haupt === bereiche[i + 1].haupt && uebereinander(bereiche[i], bereiche[i + 1])) vereine(i, i + 1); else i++;
    while (bereiche.length > namen.length) { let best = 0; for (let i = 1; i + 1 < bereiche.length; i++) if (my(bereiche[i + 1]) - my(bereiche[i]) < my(bereiche[best + 1]) - my(bereiche[best])) best = i; vereine(best, best + 1); }
    let best = { p: -1e9, wahl: [] };
    const probiere = (i, wahl, p) => {
      if (i === bereiche.length) { if (p > best.p) best = { p, wahl }; return; }
      const b = bereiche[i], summe = Object.values(b.stimmen).reduce((s, n) => s + n, 0) || 1;
      for (const n of namen) if (!wahl.includes(n)) probiere(i + 1, [...wahl, n], p + (b.stimmen[n] || 0) / summe - 0.5 * Math.abs(my(b) / H - (HOEHE[n] ?? 0.5)));
    };
    probiere(0, [], 0); return best.wahl;
  }

  // karten: [{ x0, y0, x1, y1, typ, verdeckt }] in Millimetern, zonen: bisherige Zonen, mass: Feldgröße, vorlage: übliche Zonen der Spielart,
  // ohne: Namen üblicher Zonen, die der Spieler gelöscht oder umbenannt hat
  function anpassen({ karten, zonen, mass: { b: B, h: H }, vorlage, ohne = [] }) {
    const gewollt = vorlage.filter(z => !ohne.includes(z.name)), feldnamen = (gewollt.some(z => z.art === 'feld') ? gewollt : vorlage).filter(z => z.art === 'feld').map(z => z.name), bekannt = new Set([...vorlage.map(z => z.name), 'Spielfeld', 'Länder und Übriges', ...Object.keys(HOEHE)]);
    const eigene = zonen.filter(z => !bekannt.has(z.name)), stapelnamen = gewollt.filter(z => z.art !== 'feld').map(z => z.name);
    const innen = karten.map(k => ({ ...k, x0: klemme(k.x0, 0, B), x1: klemme(k.x1, 0, B), y0: klemme(k.y0, 0, H), y1: klemme(k.y1, 0, H) })).filter(k => k.x1 - k.x0 > 15 && k.y1 - k.y0 > 15);
    if (!innen.length) return null;
    const inhalt = new Map(), offen = new Set(innen);
    for (const z of eigene) { const l = [...offen].filter(k => mx(k) >= z.x * B && mx(k) <= (z.x + z.w) * B && my(k) >= z.y * H && my(k) <= (z.y + z.h) * H); if (l.length) { inhalt.set(z.name, huelle(l)); l.forEach(k => offen.delete(k)); } }
    const { stapel, feld, seite } = stapelSuchen(haufen([...offen]), stapelnamen, B); for (const [n, h] of stapel) inhalt.set(n, h);
    const zone = k => { const a = art(k.typ), n = a === 'kreatur' ? 'Kreaturen' : a === 'land' ? 'Länder' : a === 'uebrig' ? 'Artefakte und Verzauberungen' : null; return n && !feldnamen.includes(n) ? feldnamen.at(-1) : n; };
    const { bereiche, baue } = reihen(feld, zone), wahl = benenne(bereiche, feldnamen, H, baue), felder = bereiche.map((b, i) => ({ ...b, name: wahl[i] }));

    const fertig = new Map(), belegt = () => [...fertig.values()];
    // 1. Stapel: Karte mit Luft, mindestens ein Stapelplatz, ohne in Nachbarn zu ragen
    const fest = [...inhalt].map(([name, h]) => ({ name, h }));
    for (const { name, h } of fest) {
      const b = Math.min(B, Math.max(STAPEL.b, h.x1 - h.x0 + 8)), t = Math.min(H, Math.max(STAPEL.h, h.y1 - h.y0 + 8)), x = klemme(mx(h) - b / 2, 0, B - b), y = klemme(my(h) - t / 2, 0, H - t), r = { x0: x, y0: y, x1: x + b, y1: y + t };
      for (const a of [...fest.filter(q => q.h !== h).map(q => q.h), ...felder]) trenne(r, h, a);
      fertig.set(name, r);
    }
    // 2. Reihen: Grenze zur Nachbarreihe in der Mitte dazwischen, sonst etwas Luft
    for (const f of felder) {
      const drueber = felder.filter(a => a.nr !== f.nr && my(a) < my(f)), drunter = felder.filter(a => a.nr !== f.nr && my(a) > my(f)), fehlt = Math.max(LUFT, (STAPEL.h - f.y1 + f.y0) / 2);
      const oben = Math.max(0, ...drueber.map(a => mitte(a.y1, f.y0) + FUGE / 2)), unten = Math.min(H, ...drunter.map(a => mitte(a.y0, f.y1) - FUGE / 2));
      f.r = { x0: f.x0, x1: f.x1, y0: Math.max(oben, f.y0 - fehlt), y1: Math.min(unten, f.y1 + fehlt) };
    }
    // 3. Leere Stapel an den Rand, möglichst dorthin, wo sie üblicherweise liegen
    const ohnePlatz = [], bib = inhalt.get('Bibliothek'), hindernis = () => [...belegt(), ...felder.map(f => f.r)];
    const rand = (rechts, spalte = 0) => rechts ? B - STAPEL.b - 2 - spalte * (STAPEL.b + FUGE) : 2 + spalte * (STAPEL.b + FUGE);
    const leere = [...stapelnamen.filter(n => !inhalt.has(n)), ...eigene.filter(z => !inhalt.has(z.name)).map(z => z.name)];
    for (const n of leere) {
      const z = eigene.find(a => a.name === n), beiBib = ['Bibliothek', 'Friedhof', 'Exil'].includes(n), rechts = beiBib ? seite : !seite, anker = beiBib ? fertig.get('Friedhof') && n === 'Exil' ? fertig.get('Friedhof') : bib && fertig.get('Bibliothek') : null;
      const ziel = z ? [z.x * B, z.y * H] : anker ? [anker.x0, anker.y1 + FUGE] : [rand(rechts), { Bibliothek: 0.05, Kommandeur: 0.05, Friedhof: 0.36, Zauber: 0.36, Exil: 0.68, Spielsteine: 0.68 }[n] * H];
      const xs = [rand(true), rand(false), rand(true, 1), rand(false, 1), ...(anker ? [klemme(anker.x0, 0, B - STAPEL.b)] : []), ...(z ? [klemme(ziel[0], 0, B - STAPEL.b)] : [])]; let best = null;
      for (const x of xs) for (let y = 2; y + STAPEL.h <= H; y += 4) {
        const r = { x0: x, y0: y, x1: x + STAPEL.b, y1: y + STAPEL.h }; if (hindernis().some(a => ueberlappt(r, a, FUGE - 0.5))) continue;
        const p = Math.abs(x - ziel[0]) + Math.abs(y - ziel[1]); if (!best || p < best.p) best = { p, r };
      }
      if (best) fertig.set(n, best.r); else ohnePlatz.push(n);
    }
    // 4. Leere Reihen in die freien Streifen dazwischen
    const wichtig = ['Kreaturen', 'Länder', 'Länder und Übriges'], leereReihen = feldnamen.filter(n => !wahl.includes(n)).sort((a, b) => wichtig.includes(b) - wichtig.includes(a)), kanten = felder.map(f => f.r).sort((a, b) => a.y0 - b.y0), streifen = []; let y = 0;
    for (const r of [...kanten, { y0: H, y1: H }]) { if (r.y0 - y >= STAPEL.h + FUGE) streifen.push({ y0: y ? y + FUGE : FUGE, y1: r.y0 - FUGE, n: [] }); y = Math.max(y, r.y1); }
    // Kreaturen bleiben vor den Ländern, außer der Spieler legt sie selbst andersherum
    const verkehrt = felder.some(a => felder.some(b => HOEHE[a.name] < HOEHE[b.name] && my(a) > my(b) + 40));
    const passt = (n, s) => verkehrt || !felder.some(f => HOEHE[f.name] < HOEHE[n] ? my(f) > s.y1 : my(f) < s.y0);
    for (const n of leereReihen) {
      const s = streifen.filter(s => passt(n, s) && (s.y1 - s.y0 + FUGE) / (s.n.length + 1) >= STAPEL.h).sort((a, b) => Math.max(a.y0 - HOEHE[n] * H, HOEHE[n] * H - a.y1) - Math.max(b.y0 - HOEHE[n] * H, HOEHE[n] * H - b.y1))[0];
      if (s) s.n.push(n); else ohnePlatz.push(n);
    }
    for (const s of streifen) { s.n.sort((a, b) => HOEHE[a] - HOEHE[b]); const h = Math.min(130, (s.y1 - s.y0 - FUGE * (s.n.length - 1)) / s.n.length); s.n.forEach((name, i) => { const y0 = s.y0 > FUGE && s.y1 < H - FUGE || !felder.length ? s.y0 + i * (h + FUGE) : s.y0 > FUGE ? s.y0 + i * (h + FUGE) : s.y1 - (s.n.length - i) * (h + FUGE) + FUGE; felder.push({ name, nr: `leer ${name}`, leer: true, r: { x0: 0, x1: 0, y0, y1: y0 + h } }); }); }
    // 5. Reihen seitlich bis an die Stapel oder den Rand ziehen, möglichst alle gleich breit
    for (const f of felder) {
      const daneben = [...belegt(), ...felder.filter(a => a !== f && a.nr === f.nr)].map(a => a.r ? { x0: mitte(a.x0, a.x0 > f.x0 ? f.x1 : a.x0), x1: mitte(a.x1, a.x0 > f.x0 ? a.x1 : f.x0), y0: a.r.y0, y1: a.r.y1 } : a).filter(a => a.y0 < f.r.y1 && a.y1 > f.r.y0);
      const m = f.leer ? B / 2 : mitte(f.x0, f.x1); f.r.x0 = Math.max(0, ...daneben.filter(a => mx(a) < m).map(a => a.x1 + FUGE)); f.r.x1 = Math.min(B, ...daneben.filter(a => mx(a) >= m).map(a => a.x0 - FUGE));
    }
    const ganze = felder.filter(f => !felder.some(a => a !== f && a.nr === f.nr)), links = Math.max(...ganze.map(f => f.r.x0)), rechts = Math.min(...ganze.map(f => f.r.x1));
    if (ganze.every(f => f.leer || f.x0 >= links + 2)) ganze.forEach(f => f.r.x0 = links); if (ganze.every(f => f.leer || f.x1 <= rechts - 2)) ganze.forEach(f => f.r.x1 = rechts);
    for (const f of felder) if (f.r.x1 - f.r.x0 > 40) fertig.set(f.name, f.r); else ohnePlatz.push(f.name);

    const reihenfolge = [...vorlage, ...eigene], liste = reihenfolge.filter(z => fertig.has(z.name)).map(z => { const r = fertig.get(z.name), alt = zonen.find(a => a.name === z.name); return { name: z.name, art: alt?.art || z.art, ...(alt?.aus && { aus: true }), x: r.x0 / B, y: r.y0 / H, w: (r.x1 - r.x0) / B, h: (r.y1 - r.y0) / H }; });
    return { zonen: liste, ohnePlatz };
  }
  // Zone r um den Inhalt h so weit zurücknehmen, dass sie nicht in den Nachbarn a ragt. Die Grenze liegt in der Mitte der Lücke.
  function trenne(r, h, a) {
    if (!ueberlappt(r, a, FUGE)) return;
    const l = [[a.x0 - h.x1, () => { r.x1 = Math.min(r.x1, Math.max(h.x1, mitte(a.x0, h.x1) - FUGE / 2)); }], [h.x0 - a.x1, () => { r.x0 = Math.max(r.x0, Math.min(h.x0, mitte(a.x1, h.x0) + FUGE / 2)); }], [a.y0 - h.y1, () => { r.y1 = Math.min(r.y1, Math.max(h.y1, mitte(a.y0, h.y1) - FUGE / 2)); }], [h.y0 - a.y1, () => { r.y0 = Math.max(r.y0, Math.min(h.y0, mitte(a.y1, h.y0) + FUGE / 2)); }]];
    l.sort((p, q) => q[0] - p[0])[0][1]();
  }
  return { anpassen, art };
})();
if (typeof module !== 'undefined') module.exports = Zonenlage;
