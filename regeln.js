// Spielregeln, soweit das Feld sie abbildet: Zugablauf, Niederlagen, Kommandeur und der Zustand einzelner Karten.
// Keine Regelprüfung: Die App erinnert und räumt auf, entscheiden tun die Spieler. Regelnummern: Comprehensive Rules.
const PHASEN = [
  { k: 'beginn', name: 'Beginn', text: 'Enttappen, Versorgung, eine Karte ziehen.' },
  { k: 'haupt1', name: 'Haupt 1', text: 'Ein Land legen, Zaubersprüche wirken.' },
  { k: 'angriff', name: 'Angriff', text: 'Tappe deine Angreifer. Sie werden dann von selbst markiert, mit Wachsamkeit markierst du sie von Hand.' },
  { k: 'block', name: 'Blocken', text: 'Der verteidigende Spieler wählt seine Blocker. Blocken tappt nicht.' },
  { k: 'schaden', name: 'Schaden', text: 'Kampfschaden verteilen, Lebenspunkte anpassen.' },
  { k: 'haupt2', name: 'Haupt 2', text: 'Noch einmal Karten spielen, falls du in diesem Zug noch kein Land gelegt hast auch ein Land.' },
  { k: 'ende', name: 'Ende', text: 'Auf sieben Handkarten abwerfen. Schaden auf Kreaturen verschwindet.' },
];
const KAMPF = [2, 3, 4];
const MARKENARTEN = ['Loyalität', 'Ladung', 'Schild', 'Betäubung', 'Sage', 'Zeit', 'Verteidigung', 'Öl', 'Andere'];
const SPIELERMARKEN = [['gift', 'Gift'], ['energie', 'Energie'], ['erfahrung', 'Erfahrung'], ['strahlung', 'Strahlung']];
const ganz = (v, a, b, d) => Number.isInteger(v) ? Math.min(b, Math.max(a, v)) : d;

/* Spielmodus. Beide werden hier zu zweit gespielt. */
const MODI = {
  standard: { name: 'Standard', leben: 20, vorlage: 'standard', kommandeur: false, text: '20 Lebenspunkte, Deck ab 60 Karten, höchstens 4 gleiche.' }, // 100.2a, 103.4
  commander: { name: 'Commander', leben: 40, vorlage: 'commander', kommandeur: true, text: '40 Lebenspunkte, genau 100 Karten, jede nur einmal, dazu Kommandozone und Kommandeurschaden.' }, // 103.4c, 903.5
};
const pruefeModus = m => Object.hasOwn(MODI, m) ? m : null;

/* Zug: { platz, nr, phase, v }. v zählt jede Änderung im Zug, damit auch ein Schritt zurück beim Gegenüber ankommt. */
const pruefeZug = z => z && [1, 2].includes(z.platz) && Number.isInteger(z.nr) ? { platz: z.platz, nr: z.nr, phase: ganz(z.phase, 0, PHASEN.length - 1, 0), v: ganz(z.v, 0, 1e6, 0) } : null;
const istNeuer = (a, b) => a.nr > b.nr || a.nr === b.nr && a.v > (b.v || 0);
const zurPhase = (z, phase) => ({ ...z, phase, v: (z.v || 0) + 1 });
const naechsterZug = z => ({ platz: 3 - z.platz, nr: z.nr + 1, phase: 0, v: 0 });
// Im Spiel zu zweit zieht der erste Spieler in seinem ersten Zug keine Karte (103.8a).
const phasenText = z => z.nr === 1 && z.phase === 0 ? 'Erster Zug des Spiels: Du ziehst keine Karte.' : PHASEN[z.phase].text;

/* Spieler. kmd: Kampfschaden je gegnerischem Kommandeur, gewirkt: wie oft der eigene aus der Kommandozone gewirkt wurde (je zwei wegen Partner). */
function pruefeWerte(s) {
  const zwei = (v, max) => [0, 1].map(i => ganz(Array.isArray(v) ? v[i] : 0, 0, max, 0)), aus = { kmd: zwei(s.kmd ?? [s.kommandeur], 999), gewirkt: zwei(s.gewirkt, 99), partner: !!s.partner };
  for (const [k] of SPIELERMARKEN) aus[k] = ganz(s[k], 0, 999, 0);
  return aus;
}
const steuer = n => 2 * n; // 903.8
function niederlage(p, modus = 'commander') { // 704.5a, 704.5c, 903.10a
  if (p.leben <= 0) return 'Keine Lebenspunkte mehr'; if (p.gift >= 10) return '10 Giftmarken';
  return MODI[modus].kommandeur && p.kmd.some(n => n >= 21) ? '21 Kampfschaden von einem Kommandeur' : '';
}

/* Zustand einzelner Karten */
const LEER = { plus: 0, schaden: 0, anzahl: 1, art: '', zahl: 0, angriff: false, blockt: '', an: '' };
const istLeer = m => Object.keys(LEER).every(k => m[k] === LEER[k]);
const text100 = v => typeof v === 'string' ? v.slice(0, 100) : '';
const pruefeMarken = l => (Array.isArray(l) ? l : []).slice(0, 120).filter(m => m && Number.isInteger(m.id)).map(m => ({
  id: m.id, plus: ganz(m.plus, -999, 999, 0), schaden: ganz(m.schaden, 0, 999, 0), anzahl: ganz(m.anzahl, 1, 999, 1), art: MARKENARTEN.includes(m.art) ? m.art : '', zahl: ganz(m.zahl, 0, 999, 0), angriff: m.angriff === true, blockt: text100(m.blockt), an: text100(m.an) }));

const zoneVon = (k, zonen) => zonen.find(z => k.x >= z.x && k.x <= z.x + z.w && k.y >= z.y && k.y <= z.y + z.h);
// Alle großen Felder und die Spielsteine sind zusammen das Spielfeld. Wer dort umsortiert, wechselt keine Regelzone.
const bereichVon = (k, zonen) => { const z = zoneVon(k, zonen); return !z ? null : z.art === 'feld' || /spielstein|token/i.test(z.name) ? 'feld' : z.name; };
const VERGISS = 120000, NAH = 0.12; // eine verschwundene Karte behält ihre Marken zwei Minuten

// Gleicht den Zustand mit den gesehenen Karten ab. Eine Karte, die die Zone wechselt, ist ein neues Objekt (400.7) und verliert alles.
// Verliert die Erkennung eine Karte und findet sie am selben Platz neu, bekommt sie ihren Zustand zurück.
function gleicheAb(marken, karten, zonen, jetzt) {
  const nach = new Map(karten.map(k => [k.id, k])), vergeben = new Set(marken.filter(m => nach.has(m.id)).map(m => m.id)), aus = [];
  for (const alt of marken) {
    const m = { ...alt }; let k = nach.get(m.id);
    if (!k) {
      k = karten.filter(c => c.name === m.name && !vergeben.has(c.id) && Math.hypot(c.x - m.x, c.y - m.y) < NAH).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
      if (k) { m.id = k.id; vergeben.add(k.id); }
    }
    if (!k) { m.weg ||= jetzt; if (jetzt - m.weg < VERGISS) aus.push(m); continue; }
    delete m.weg; const b = bereichVon(k, zonen);
    if (b && b !== m.bereich) { if (m.fremd) continue; m.fremd = true; aus.push(m); continue; } // erst beim zweiten Mal, eine Hand kann die Lage kurz verfälschen
    delete m.fremd; m.x = k.x; m.y = k.y; m.name = k.name; aus.push(m);
  }
  return aus;
}
const markeFuer = (marken, k, zonen) => marken.find(m => m.id === k.id) || { ...LEER, id: k.id, name: k.name, x: k.x, y: k.y, bereich: bereichVon(k, zonen) };
const setzeMarke = (marken, m) => [...marken.filter(a => a.id !== m.id), ...(istLeer(m) ? [] : [m])];
const wechsleTap = (vorher, karten) => karten.filter(k => vorher.has(k.id) && vorher.get(k.id) !== !!k.getappt);

// Beim Erklären der Angreifer tappt man sie (508.1f). Wer in diesem Segment eine Kreatur tappt, greift also an.
function angriffDurchTappen(marken, vorher, karten, zonen) {
  for (const k of wechsleTap(vorher, karten)) if (/kreatur|creature/i.test(zoneVon(k, zonen)?.name || '')) marken = setzeMarke(marken, { ...markeFuer(marken, k, zonen), angriff: !!k.getappt });
  return marken;
}
// Nach dem Kampf enden Angreifen und Blocken (511.3), am Zugende verschwindet der Schaden (514.2).
function raeumeAuf(marken, alt, neu) {
  const zugVorbei = neu.nr !== alt.nr, kampfVorbei = zugVorbei || !KAMPF.includes(neu.phase);
  return marken.map(m => ({ ...m, ...(kampfVorbei ? { angriff: false, blockt: '' } : {}), ...(zugVorbei ? { schaden: 0 } : {}) })).filter(m => !istLeer(m));
}

/* Kommandeur: zwei Plätze wegen Partner. Wer aus der Kommandozone aufs Feld oder zum Wirken wandert, wurde gewirkt (903.8). */
const istZone = (z, muster) => !!z && z.art !== 'feld' && muster.test(z.name), KOMMANDOZONE = /kommand|command/i, WIRKEN = /zauber|stapel|stack/i;
function beobachteKommandeur(liste, karten, zonen) {
  const neu = liste.map(k => ({ ...k })), gewirkt = [];
  for (const c of karten) {
    if (!c.name || c.name === 'Verdeckte Karte') continue; const z = zoneVon(c, zonen); let k = neu.find(a => a.name === c.name);
    if (istZone(z, KOMMANDOZONE)) { if (!k && neu.length < 2) neu.push(k = { name: c.name }); if (k) { k.drin = true; k.fort = 0; } }
    else if (k?.drin && (z?.art === 'feld' || istZone(z, WIRKEN)) && ++k.fort >= 2) { k.drin = false; gewirkt.push(neu.indexOf(k)); } // zweimal gesehen, damit eine Bewegung nicht zählt
  }
  return { liste: neu, gewirkt };
}

/* Friedhof und Exil liegen als Stapel, die Kamera sieht nur die oberste Karte. Beide sind offen (404.2, 406.3), deshalb merkt sich die App, was dort landet. */
const OFFENE_STAPEL = [['friedhof', 'Friedhof', /friedhof|graveyard/i], ['exil', 'Exil', /exil/i]];
function beobachteStapel(liste, oben) {
  if (!oben || liste.at(-1) === oben) return liste;
  return liste.at(-2) === oben ? liste.slice(0, -1) : [...liste, oben].slice(-150); // die vorletzte Karte wieder oben: die oberste wurde weggenommen
}
const obersteKarte = (karten, zonen, muster) => karten.filter(k => istZone(zoneVon(k, zonen), muster)).sort((a, b) => (a.lage || 0) - (b.lage || 0))[0]?.name || '';
const pruefeNamen = (l, n) => (Array.isArray(l) ? l : []).slice(0, n).filter(t => typeof t === 'string').map(text100);

/* Deckprüfung: nur Hinweise, sperrt nichts. */
function zaehleDeck(text) {
  const aus = []; let teil = 'deck';
  for (let z of text.split('\n')) {
    z = z.trim(); if (!z || /^(\/\/|#)/.test(z)) continue;
    const kopf = /^(deck|mainboard|commanders?|kommandeur|sideboard|maybeboard|companion|about|name .*)\s*(\(\d+\))?\s*:?$/i.exec(z);
    if (kopf) { const k = kopf[1].toLowerCase(); teil = /^komm|^commander/.test(k) ? 'kommandeur' : k === 'sideboard' || k === 'companion' ? 'side' : k === 'maybeboard' || /^(about|name)/.test(k) ? '' : 'deck'; continue; }
    const m = /^(?:(\d+)\s*x?\s+)?(.+?)(?:\s+\(\w{2,6}\).*)?$/.exec(z.replace(/\s*(\*[A-Z]+\*|\[[^\]]*\]|\^[^^]*\^|#.*)/g, '')); if (!m || !teil) continue;
    aus.push({ n: +(m[1] || 1), name: m[2].trim(), teil: /\*CMDR\*/i.test(z) ? 'kommandeur' : teil });
  }
  return aus;
}
const kurzname = n => n.toLowerCase().split(' // ')[0];
// daten: Kartenobjekte von Scryfall. Was dort nicht gefunden wurde, bleibt ungeprüft.
function pruefeDeck(modus, liste, daten) {
  const nach = new Map(); for (const d of daten) for (const n of [d.name, d.printed_name]) if (n) nach.set(kurzname(n), d);
  const cmd = modus === 'commander', haupt = liste.filter(k => k.teil !== 'side'), side = liste.filter(k => k.teil === 'side'), summe = l => l.reduce((s, k) => s + k.n, 0), aus = [], n = summe(haupt);
  const nenne = l => [...new Set(l)].slice(0, 5).join(', ') + (new Set(l).size > 5 ? ' und weitere' : '');
  if (cmd && n !== 100) aus.push(`${n} statt genau 100 Karten`); if (!cmd && n < 60) aus.push(`${n} statt mindestens 60 Karten`);
  if (cmd && side.length) aus.push('Commander hat kein Sideboard'); if (!cmd && summe(side) > 15) aus.push(`${summe(side)} statt höchstens 15 Karten im Sideboard`);
  const menge = new Map(); for (const k of cmd ? haupt : liste) { const d = nach.get(kurzname(k.name)), a = d?.name || k.name; menge.set(a, { n: (menge.get(a)?.n || 0) + k.n, d }); }
  const max = cmd ? 1 : 4, frei = d => /\bBasic\b/.test(d?.type_line || '') || /A deck can have (any number|up to)/.test(d?.oracle_text || ''), alle = [...menge];
  const zuviel = alle.filter(([, m]) => m.d && m.n > max && !frei(m.d)).map(([a]) => a), gesperrt = alle.filter(([, m]) => m.d && !['legal', 'restricted'].includes(m.d.legalities?.[modus])).map(([a]) => a);
  if (zuviel.length) aus.push(`Mehr als ${max}-mal: ${nenne(zuviel)}`); if (gesperrt.length) aus.push(`Nicht erlaubt in ${MODI[modus].name}: ${nenne(gesperrt)}`);
  if (cmd) {
    const k = liste.filter(k => k.teil === 'kommandeur'), kd = k.map(k => nach.get(kurzname(k.name)));
    if (!k.length) aus.push('Kommandeur nicht angegeben. Schreib „Commander“ in eine eigene Zeile über den Namen');
    else if (kd.every(Boolean)) { const f = new Set(kd.flatMap(d => d.color_identity || [])), falsch = alle.filter(([, m]) => m.d?.color_identity?.some(c => !f.has(c))).map(([a]) => a); if (falsch.length) aus.push(`Passt nicht zur Farbidentität: ${nenne(falsch)}`); }
  }
  return aus;
}

// Kurze Schilder auf der Karte
const schilder = m => [m.angriff && ['angriff', 'Greift an'], m.blockt && ['block', `Blockt ${m.blockt}`], m.anzahl > 1 && ['anzahl', `× ${m.anzahl}`], m.plus && ['plus', `${m.plus > 0 ? '+' : '−'}${Math.abs(m.plus)}/${m.plus > 0 ? '+' : '−'}${Math.abs(m.plus)}`],
  m.art && ['marke', `${m.art === 'Andere' ? 'Marken' : m.art} ${m.zahl}`], m.schaden && ['schaden', `${m.schaden} Schaden`], m.an && ['an', `An ${m.an}`]].filter(Boolean);
if (typeof module !== 'undefined') module.exports = { MODI, pruefeModus, zaehleDeck, pruefeDeck, PHASEN, pruefeZug, istNeuer, zurPhase, naechsterZug, phasenText, pruefeWerte, steuer, niederlage, LEER, pruefeMarken, bereichVon, gleicheAb, markeFuer, setzeMarke, angriffDurchTappen, raeumeAuf, schilder, beobachteKommandeur, beobachteStapel, obersteKarte, OFFENE_STAPEL, pruefeNamen };
