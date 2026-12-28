{
const $ = id => document.getElementById(id), el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
const gespeichert = (k, d) => { try { return JSON.parse(localStorage.getItem('pt-' + k)) ?? d; } catch { return d; } };
const speichere = (k, v) => { try { localStorage.setItem('pt-' + k, JSON.stringify(v)); } catch { } };
const zahl = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
const kopie = o => JSON.parse(JSON.stringify(o));
const gekuerzt = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';
const neuerCode = () => [...crypto.getRandomValues(new Uint32Array(8))].map(n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
const saubererCode = s => (s || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 8);

// Platz 0 im Link heißt: nimm den nächsten freien Platz (ab drei Spielern).
// Kameracode = Spielcode + Platz, damit er sich nicht mit dem Spielcode verwechseln lässt.
const leseKameracode = s => { const m = /^([A-Z2-9]{8})([0-4])$/.exec((s || '').toUpperCase().replace(/[^A-Z0-9]/g, '')); return m && { code: m[1], platz: +m[2] }; };
// Der Code steht vor dem #, weil der Teil dahinter bei vorgeschalteten Anmeldeseiten verloren geht. Alte Links mit # gelten weiter.
const einladung = (() => {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), k = leseKameracode(q.get('kamera')), t = leseKameracode(q.get('spiel'));
  if (k?.platz) return { ...k, rolle: 'kamera' }; if (t) return { ...t, rolle: 'tisch' };
  return { code: saubererCode(h.get('raum')), platz: h.get('platz') === '2' ? 2 : 1, rolle: h.get('rolle') === 'kamera' ? 'kamera' : 'tisch' };
})();
const link = (code, platz, rolle) => `${location.origin}${location.pathname}?${rolle || 'spiel'}=${code}${platz}`;

let wach; const bleibWach = async () => { try { wach = await navigator.wakeLock?.request('screen'); } catch { } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('start').checkVisibility?.()) bleibWach(); });

const EINGEBETTET = window.self !== window.top; // Vorschau: keine Verbindung zu anderen Geräten, kein Scryfall
const KAMERA = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 15, max: 30 } };
const kameraFehler = e => EINGEBETTET && e.name === 'NotAllowedError' ? 'Die Kamera ist hier gesperrt. Öffne diese Seite im Browser statt in der Claude-App und erlaube den Kamerazugriff.' : ({ NotAllowedError: 'Der Kamerazugriff ist nicht erlaubt. Bitte im Browser für diese Seite freigeben.', NotFoundError: 'Keine Kamera gefunden.', NotReadableError: 'Die Kamera wird gerade von einer anderen App benutzt.' }[e.name] || 'Die Kamera ist hier nicht verfügbar. Kamerazugriff braucht eine https-Adresse.');
async function holeKamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('keine Kamera');
  const s = await navigator.mediaDevices.getUserMedia({ video: { ...KAMERA, ...video }, audio: false });
  return s;
}

// Kameras für das Einlesen von Decks. Das Handy koppelt am Code von „Allein testen“ und bleibt dafür verbunden.
const scankamera = () => holeKamera({ facingMode: { ideal: 'environment' } }).catch(e => { throw new Error(kameraFehler(e)); });
function scankopplung(beiBild) {
  const code = gespeichert('solocode', null) || neuerCode(); speichere('solocode', code);
  const netz = new Netz({ code, platz: 1, rolle: 'tisch', on: { status() { }, daten() { }, link: (w, an) => { if (an && w.rolle === 'kamera') netz.an(1, 'kamera', { t: 'hallo', name: $('name').value.trim() }); }, stream: (w, art, s) => { if (art === 'matte' && w.platz === 1) beiBild(s); } } });
  const q = qrcode(0, 'M'); q.addData(link(code, 1, 'kamera')); q.make();
  return { bild: q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }), code: `${code.slice(0, 4)} ${code.slice(4)} 1`, ende: () => netz.schliesse() };
}

/* ---------- Handy als Kamera ---------- */
function kameraSeite(ziel) {
  $('start').hidden = true; $('kamera').hidden = false; document.title = 'Tafelrunde Kamera';
  $('kamfalsch').onclick = () => location.assign(location.pathname);
  if (!ziel) { // ohne Link: Code vom Spieltisch eintippen
    $('kamtext').textContent = 'Am Gerät, an dem du spielst, steht unter „Kamera verbinden“ ein Kameracode.';
    $('kamform').hidden = false; $('kamstart').hidden = true; $('kamcode').focus();
    $('kamform').onsubmit = e => {
      e.preventDefault(); const k = leseKameracode($('kamcode').value);
      if (k?.platz) location.assign(link(k.code, k.platz, 'kamera')); else $('kamstatus').textContent = 'Der Kameracode hat 9 Zeichen und endet mit einer Zahl von 1 bis 4. Der kürzere Spielcode ist für Mitspieler.';
    };
    return;
  }
  let langsam = false; setTimeout(() => { langsam = true; status(); }, 12000);
  let strom, name = '', lage = 'Verbinde mit deinem Spieltisch …', fehler = ''; const tische = {};
  const status = () => {
    const mein = tische[ziel.platz], gegen = PLAETZE.some(p => p !== ziel.platz && tische[p]);
    $('kamtitel').textContent = name ? `Kamera von ${name}` : 'Dieses Handy ist die Kamera';
    $('kamtext').textContent = strom ? 'Lass diese Seite offen und häng das Handy über deinen Tisch. Weiter geht es am anderen Gerät.' : 'Es filmt nur deinen Tisch. Gespielt wird am anderen Gerät.';
    $('kamstatus').textContent = fehler || lage || (!mein ? `Suche deinen Spieltisch. Lass die Seite dort offen.${langsam ? ` Klappt es nicht: beide Geräte ins selbe WLAN bringen und VPN ausschalten.${navigator.brave ? ' In Brave außerdem auf das Löwen-Symbol tippen und den Schutz für diese Seite ausschalten.' : ''}` : ''}` : !strom ? '✓ Mit deinem Spieltisch verbunden. Tippe jetzt auf „Kamera starten“.' : `✓ Das Bild läuft zu deinem Tisch${gegen ? ' und zu Mitspielern, die gerade dein Livebild ansehen' : ''}.`);
  };
  const netz = new Netz({ code: ziel.code, platz: ziel.platz, rolle: 'kamera', on: {
    status: (s, f) => { lage = s === 'bereit' ? '' : s === 'belegt' ? 'An diesem Tisch ist schon eine andere Kamera verbunden. Schließ sie dort, ein neuer Versuch läuft …' : `Keine Verbindung (${f}). Neuer Versuch läuft …`; status(); },
    link: (w, an) => { tische[w.platz] = an; status(); },
    daten: (w, d) => { if (w.rolle === 'tisch' && d.t === 'frisch') return netz.frisch(netz.name(w.platz)); if (w.rolle === 'tisch' && w.platz === ziel.platz && d.t === 'zuschauer' && Array.isArray(d.l)) return netz.setzeZuschauer(d.l); if (w.rolle === 'tisch' && w.platz === ziel.platz && d.t === 'hallo') { name = gekuerzt(d.name, 24); status(); } }, stream() { } } });
  async function starte(video) {
    strom?.getTracks().forEach(t => t.stop());
    try { strom = await holeKamera(video); fehler = ''; } catch (e) { strom = null; fehler = kameraFehler(e); $('kamstart').hidden = false; return status(); }
    $('kamvideo').srcObject = strom; $('kamvideo').hidden = false; bleibWach(); $('kamstart').hidden = true; $('kamera').classList.add('laeuft');
    netz.sende('matte', strom); status();
    const spur = strom.getVideoTracks()[0], geraete = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    $('kamwahl').hidden = geraete.length < 2;
    $('kamwahl').replaceChildren(...geraete.map((d, i) => el('option', { value: d.deviceId, textContent: d.label || `Kamera ${i + 1}`, selected: d.deviceId === spur.getSettings().deviceId })));
    $('licht').hidden = !spur.getCapabilities?.().torch;
  }
  $('kamstart').onclick = () => starte({ facingMode: { ideal: 'environment' } });
  $('kamwahl').onchange = e => starte({ deviceId: { exact: e.target.value } });
  let an = false; $('licht').onclick = () => strom.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: an = !an }] }).catch(() => { });
  status();
}

/* ---------- Spieltisch ---------- */
// Der Modus setzt nur Zonenvorlage und Startwerte.
// n: übliche Spielerzahl, vorausgewählt auf der Startseite. Beide Modi gehen mit zwei bis vier Spielern.
const MODI = { standard: { name: 'Standard', leben: 20, n: 2 }, commander: { name: 'Commander', leben: 40, n: 4 } };
const ANZAHL = { 2: 'zu zweit', 3: 'zu dritt', 4: 'zu viert' };
// Kommandeurschaden je Gegner: Stelle 0 bis 3 gehört zu Platz 1 bis 4
const pruefeKommandeur = (k, sonst = 2) => PLAETZE.map(p => Array.isArray(k) ? Math.round(zahl(k[p - 1], 0, 999, 0)) : p === sonst ? zahl(k, 0, 999, 0) : 0);
// Runde: Modus, Zahl der Plätze und wer ausgeschieden ist. Bei allen gleich, die höhere Nummer gilt.
const pruefeRunde = r => r && typeof r === 'object' && pruefeModus(r.modus) && [2, 3, 4].includes(r.n) && Number.isInteger(r.nr) ? { modus: r.modus, n: r.n, nr: r.nr, raus: PLAETZE.filter(p => Array.isArray(r.raus) && r.raus.includes(p)) } : null;
const pruefeModus = m => typeof m === 'string' && Object.hasOwn(MODI, m) ? m : null;
const GANZES_BILD = [[0, 0], [1, 0], [1, 1], [0, 1]];
const gedreht = (p, r) => p.map((_, i) => p[(i - r + 8) % 4]); // Eckenfolge nach r Vierteldrehungen im Uhrzeigersinn
const NAMENSZEILE = 17; // Höhe der Zonennamen auf dem gemeinsamen Tisch, siehe tisch.css
const TISCH = { b: 680, h: 382 }; // Annahme ohne Matte, bis eine Karte gemessen wurde
function pruefeSpieler(s) { // Daten vom Gegenüber nie ungeprüft übernehmen
  if (!s || typeof s !== 'object') return null;
  const ecken = Array.isArray(s.ecken) && s.ecken.length === 4 && s.ecken.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) < 4)) ? s.ecken : GANZES_BILD;
  return { modus: pruefeModus(s.modus) || 'commander', einr: zahl(s.einr, 0, 2, 2), name: gekuerzt(s.name, 24) || 'Gegner', leben: zahl(s.leben, -999, 9999, 0), gift: zahl(s.gift, 0, 99, 0), kommandeur: pruefeKommandeur(s.kommandeur), kam: !!s.kam, ecken, mass: { b: zahl(s.mass?.b, 200, 2000, MATTE.b), h: zahl(s.mass?.h, 150, 2000, MATTE.h) },
    zonen: (Array.isArray(s.zonen) ? s.zonen : []).slice(0, 24).map(z => ({ name: gekuerzt(z?.name, 40), art: z?.art === 'feld' ? 'feld' : 'stapel', aus: !!z?.aus, x: zahl(z?.x, 0, 1, 0), y: zahl(z?.y, 0, 1, 0), w: zahl(z?.w, 0.02, 1, 0.1), h: zahl(z?.h, 0.02, 1, 0.1) })) };
}

function pruefeKarten(d) {
  const z = v => Number.isFinite(v);
  return { karten: (Array.isArray(d.k) ? d.k : []).slice(0, 120).filter(k => k && z(k.x) && z(k.y) && z(k.w) && Number.isInteger(k.id)).map(k => ({ id: k.id, name: gekuerzt(k.name, 100), img: BILD_OK.test(k.img || '') ? k.img : null, getappt: !!k.getappt, x: k.x, y: k.y, w: k.w, lage: zahl(k.lage, 0, 20, 0), ...Marken.zusatz(k) })), marken: Marken.pruefeListe(d.m),
    rest: (Array.isArray(d.r) ? d.r : []).slice(0, 80).filter(r => Array.isArray(r) && r.length === 4 && r.every(z)) };
}

async function spieltisch({ code, platz, name, modus, n = 2, probe, solo, deck = null, deckFest }) {
  const lies = probe ? (k, d) => d : gespeichert, merke = probe ? () => { } : speichere; // der Probetisch hinterlässt nichts
  $('start').hidden = true; $('tisch').hidden = false; bleibWach();
  const alt = lies(`spiel-${code}-${platz}`, null);
  const startmodus = pruefeModus(alt?.modus) || (alt ? 'commander' : modus), zk = k => ich.modus === 'standard' ? k + '-standard' : k; // eigene Zonen je Modus
  const ich = alt || { name, leben: MODI[startmodus].leben, gift: 0, kommandeur: [0, 0, 0, 0], ecken: lies('ecken', GANZES_BILD), matte: lies('matte', false), mass: lies('mass', TISCH), gemessen: lies('gemessen', false), dreh: lies('dreh', 0), hoch: lies('hoch', null), zonen: lies(startmodus === 'standard' ? 'zonen-standard' : 'zonen', kopie(VORLAGEN[startmodus])) };
  ich.modus = startmodus; delete ich.deck; // die Deckwahl geht den Mitspieler nichts an
  ich.name = name || ich.name; ich.kommandeur = pruefeKommandeur(ich.kommandeur, 3 - platz);
  let zug = alt?.zug || { platz: 1, nr: 1 }, netz = null, probetische = [];
  // Mitspieler nach Platz: Spielstand, Erreichbarkeit, Mikrofon, Fotos unerkannter Karten. „du“ ist der, den das große Brett zeigt.
  let runde = pruefeRunde(alt?.runde) || { modus: startmodus, n: solo ? 2 : platz === 1 ? n : Math.max(2, platz), nr: platz === 1 ? 1 : 0, raus: [] }; runde.modus = startmodus;
  const mit = {}, da = {}, hoert = {}, fotosVon = Object.fromEntries(PLAETZE.map(p => [p, new Map()])), namen = { ...(alt?.namen || {}) };
  const viele = () => runde.n > 2, istRaus = p => runde.raus.includes(p), andere = () => PLAETZE.slice(1).map((_, i) => (platz + i) % 4 + 1).filter(p => p <= runde.n && p !== platz); // im Uhrzeigersinn ab dem nächsten
  const nameVon = p => p === platz ? ich.name : mit[p]?.name || gekuerzt(namen[p], 24) || (viele() ? `Spieler ${p}` : 'Gegner');
  // Wer nach diesem Platz an der Reihe ist: im Uhrzeigersinn, leere Plätze und Ausgeschiedene übersprungen
  const naechster = p => { if (!viele()) return 3 - p; for (let i = 1; i < runde.n; i++) { const q = (p - 1 + i) % runde.n + 1; if (!istRaus(q) && (q === platz || mit[q])) return q; } return p; };
  let du = null, blick = andere()[0];
  if (solo) { du = mit[2] = Object.create(ich); du.name = 'Gegnersicht'; for (const id of ['pgegner', 'zug', 'partie', 'ton', 'gesicht', 'gesten', 'geraete', 'einladen', 'sprechen', 'partieteil']) $(id).hidden = true; $('reiter').querySelector('span').textContent = 'Gegnersicht'; if (EINGEBETTET) $('qrteil').hidden = true; }
  const video = {}; for (const w of ['gegner', 'eigen']) video[w] = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true });
  const S = { sicht: 'gegner', art: 'digital', geste: 'zeigen', dreh: false, hell: 1.15, scharf: true, eigen: 'ecken', wahl: -1, auto: lies('auto', true), gefunden: 0, lupe: null, meins: lies('meinsicht', true), gross: false, decks: false, mehr: false, vorschau: lies('vorschau', true) };

  const sichern = () => { merke(zk('zonen'), ich.zonen); merke('ecken', ich.ecken); for (const k of ['matte', 'mass', 'gemessen', 'dreh', 'hoch']) merke(k, ich[k]); if (!probe) merke(`spiel-${code}-${platz}`, { ...ich, zug, runde, namen, deck: deck?.id || '' }); };
  const melde = () => { netz?.daten({ t: 'stand', s: ich, zug, runde }); sendeFriedhof(); sichern(); };
  const notiz = t => { $('verlauf').prepend(el('li', { textContent: t })); while ($('verlauf').children.length > 12) $('verlauf').lastChild.remove(); };
  // Zählt neue Kamerabilder und merkt sich, wie alt das zuletzt gezeigte ist
  const setze = (v, s) => {
    v.srcObject = s; v.play().catch(() => { }); v.lauf = (v.lauf || 0) + 1; v.nr = 0; v.alter = null; const lauf = v.lauf;
    const neu = (jetzt, m) => { if (v.lauf !== lauf) return; v.nr++; v.zuletzt = performance.now(); if (m.captureTime) v.alter = Math.max(0, jetzt - m.captureTime); v.requestVideoFrameCallback(neu); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(neu);
  };
  const setzeEigen = s => { setze(video.eigen, s); if (solo) setze(video.gegner, s); };

  /* Brett zeichnen */
  const brett = $('brett'), bild = new Bild(brett.querySelector('canvas')), lupenbild = new Bild($('lupe').querySelector('canvas'));
  let teile = [], planStand = '', marken = null; // marken: eigene Tokens und Counter, siehe marken.js
  const einpassen = (W, H, v) => { const w = Math.min(W, H * v), h = w / v; return [(W - w) / 2, (H - h) / 2, w, h]; };
  const besitzer = () => S.sicht === 'gegner' ? du : ich;
  // Gemeinsamer Tisch: oben das Feld des Gegners, unten das eigene. Beide Kreaturenreihen treffen sich in der Mitte.
  // Ab drei Spielern: jeder Platz ein Feld, reihum im Uhrzeigersinn. Alle gleich groß oder eines groß (S.gross) und die übrigen darunter.
  const tischsicht = () => S.sicht === 'gegner' && !solo, rund = () => tischsicht() && viele(), gemeinsam = () => tischsicht() && S.meins && !viele();
  const vorn = p => p !== platz && p === blick && (!rund() || S.gross); // zeigt das große Brett diesen Platz?
  const sichtbar = p => tischsicht() && (p === platz ? S.meins : viele() ? !!mit[p] : true);
  const roh = () => S.sicht === 'eigen' && S.eigen === 'ecken';
  // Zonen für die Gegneransicht: mindestens kartengroß und so weit, dass überstehende Karten ganz zu sehen sind.
  function sichtZonen(p, merker = sichtMerker) {
    const { b, h } = p.mass, zonen = p.zonen.filter(z => !z.aus), box = zonen.map(z => { const w = Math.min(1, Math.max(z.w, 70 / b)), e = Math.min(1, Math.max(z.h, 96 / h)), x = zahl(z.x + z.w / 2 - w / 2, 0, 1 - w, 0), y = zahl(z.y + z.h / 2 - e / 2, 0, 1 - e, 0); return [x, y, x + w, y + e]; });
    for (const k of p.karten || []) {
      const i = zoneVon(zonen, k, p.mass, merker); if (i < 0) continue; const [u, v] = halbe(k, p.mass), q = box[i], r = (n, f, g) => zahl(f(n * g / 12) * 12 / g, 0, 1, 0);
      q[0] = Math.min(q[0], r(k.x - u, Math.floor, b)); q[1] = Math.min(q[1], r(k.y - v, Math.floor, h)); q[2] = Math.max(q[2], r(k.x + u, Math.ceil, b)); q[3] = Math.max(q[3], r(k.y + v, Math.ceil, h));
    }
    return zonen.map((z, i) => ({ ...z, x: box[i][0], y: box[i][1], w: box[i][2] - box[i][0], h: box[i][3] - box[i][1], nr: i }));
  }
  // Eine Karte gehört zu der Zone, in der ihr größter Teil liegt. Berührt sie keine, zählt die nächste.
  // An der Grenze behält sie ihre Zone, bis eine andere deutlich mehr von ihr abdeckt. So springt sie nicht hin und her.
  const sichtMerker = new Map(), halbe = (k, m) => { const c = Math.abs(Math.cos(k.w || 0)), s = Math.abs(Math.sin(k.w || 0)); return [(34 * c + 47 * s) / m.b, (47 * c + 34 * s) / m.h]; };
  function zoneVon(zonen, k, m, merker) {
    const [u, v] = halbe(k, m), lage = JSON.stringify(zonen.map(z => [z.x, z.y, z.w, z.h])); if (merker.lage !== lage) { merker.clear(); merker.lage = lage; }
    const teil = zonen.map(z => Math.max(0, Math.min(k.x + u, z.x + z.w) - Math.max(k.x - u, z.x)) * Math.max(0, Math.min(k.y + v, z.y + z.h) - Math.max(k.y - v, z.y)) / (4 * u * v));
    let i = teil.indexOf(Math.max(...teil)); if (i < 0) return -1; if (!teil[i]) i = zoneFuer(zonen, k.x, k.y);
    const alt = merker.get(k.id); if (alt !== undefined && teil[alt] > 0 && teil[i] - teil[alt] < 0.15) i = alt;
    merker.set(k.id, i); return i;
  }
  function zoneFuer(zonen, x, y) { let best = -1, dm = 1e9; zonen.forEach((z, i) => { const dx = Math.max(z.x - x, 0, x - z.x - z.w), dy = Math.max(z.y - y, 0, y - z.y - z.h), e = dx * dx + dy * dy; if (e < dm) { dm = e; best = i; } }); return best; }
  function plane() {
    const W = brett.clientWidth, H = brett.clientHeight, p = besitzer(), v = video[S.sicht], hat = v.videoWidth > 0 || tischsicht() && S.art === 'digital' && !!p; // das digitale Spielbrett braucht kein Livebild
    const stand = JSON.stringify([W, H, p?.zonen, roh() && [ich.ecken, ich.dreh], S.sicht, S.art, S.eigen, S.wahl, S.dreh, gemeinsam(), rund(), blick, p?.mass, p?.kam, S.art === 'digital' && [p?.stand, p?.einr, fotosVon[blick].size], S.sicht === 'gegner' && p && S.art !== 'matte' && sichtZonen(p), S.sicht === 'eigen' && ['karten', 'marken'].includes(S.eigen) && funde, S.eigen === 'marken' && marken?.stand, S.sicht === 'gegner' && friedhofVon(blick).daten().liste.length, hat, v.videoWidth, v.videoHeight]);
    if (stand === planStand || ziehen || brett.hidden) return; planStand = stand;
    const dpr = Math.min(2, devicePixelRatio || 1), c = bild.canvas; c.width = W * dpr; c.height = H * dpr;
    $('unten').replaceChildren(); if (S.sicht !== 'gegner' || S.art !== 'digital' || !hat) zeigeDigital([]);
    const R = $('rahmen'); R.replaceChildren();
    $('leer').textContent = hat ? '' : S.sicht === 'eigen' ? 'Noch kein Bild von deiner Matte. Über „Kamera verbinden“ dein Handy koppeln.' : du ? !tischsicht() ? 'Noch kein Kamerabild. Über „Kamera verbinden“ dein Handy koppeln.' : du.kam ? `Das Livebild von ${du.name} kommt gleich …` : `${du.name} ist da. Das Kamerabild fehlt noch.` : 'Noch niemand gegenüber. Über „Mitspieler einladen“ den Link schicken.';
    teile = []; if (!hat || !p) return;
    const lage = (e, x, y, w, h) => { Object.assign(e.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); return e; };
    if (roh()) {
      // Kamerabild gedreht zeigen, mit etwas Rand, damit sich die Griffe am Bildrand fassen lassen
      const quer = ich.dreh % 2, rand = 30, d = einpassen(W - 2 * rand, H - 2 * rand, quer ? v.videoHeight / v.videoWidth : v.videoWidth / v.videoHeight); d[0] += rand; d[1] += rand;
      teile = [{ r: [0, 0, 1, 1], d, roh: true }];
      const zurKamera = eckenZuH(gedreht(GANZES_BILD, ich.dreh)), zurAnsicht = homographie(gedreht(GANZES_BILD, ich.dreh), EINHEIT);
      const px = p => { const [x, y] = abbilden(zurAnsicht, ...p); return [d[0] + x * d[2], d[1] + y * d[3]]; };
      const lies4 = () => ich.ecken.map(px), mitte = q => [q.reduce((s, a) => s + a[0], 0) / 4, q.reduce((s, a) => s + a[1], 0) / 4];
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), pg = document.createElementNS(NS, 'polygon'), linien = p.zonen.map(() => document.createElementNS(NS, 'polygon'));
      linien.forEach(l => l.setAttribute('class', 'zonenlinie')); svg.append(...linien, pg); R.append(svg);
      const griffe = [], setzeAlle = () => {
        const q = lies4(), F = eckenZuH(ich.ecken); pg.setAttribute('points', q.join(' '));
        p.zonen.forEach((z, i) => linien[i].setAttribute('points', [[z.x, z.y], [z.x + z.w, z.y], [z.x + z.w, z.y + z.h], [z.x, z.y + z.h]].map(a => px(abbilden(F, ...a))).join(' ')));
        for (const g of griffe) { const [x, y] = g.ort(q); g.e.style.left = x + 'px'; g.e.style.top = y + 'px'; }
      };
      const imBild = q => q.every(([x, y]) => x >= d[0] - 0.5 && y >= d[1] - 0.5 && x <= d[0] + d[2] + 0.5 && y <= d[1] + d[3] + 0.5);
      const nimmEcken = q => { const n = q.map(([x, y]) => abbilden(zurKamera, (x - d[0]) / d[2], (y - d[1]) / d[3]).map(w => zahl(w, 0, 1, 0))); if (!istKonvex(n)) return; ich.ecken = n; setzeAlle(); };
      const grenze = ([x, y]) => [zahl(x, d[0], d[0] + d[2], 0), zahl(y, d[1], d[1] + d[3], 0)];
      const fertig = () => { S.auto = false; merke('auto', false); feldGezogen(); werkzeug(); };
      const griff = (klasse, titel, ort, bewege) => {
        const e = el('button', { type: 'button', className: klasse, title: titel, ariaLabel: titel }); griffe.push({ e, ort }); R.append(e);
        zieh(e, (dx, dy, s) => bewege(dx, dy, s), lies4, fertig);
        e.onkeydown = a => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[a.key]; if (k) { a.preventDefault(); const m = a.shiftKey ? 10 : 1; bewege(k[0] * m, k[1] * m, lies4()); fertig(); melde(); } };
      };
      griff('griffmitte', 'Feld verschieben', mitte, (dx, dy, s) => { // am Bildrand anhalten, statt das Feld zu verformen
        const xs = s.map(q => q[0]), ys = s.map(q => q[1]); dx = zahl(dx, d[0] - Math.min(...xs), d[0] + d[2] - Math.max(...xs), 0); dy = zahl(dy, d[1] - Math.min(...ys), d[1] + d[3] - Math.max(...ys), 0); nimmEcken(s.map(([x, y]) => [x + dx, y + dy]));
      });
      ['Obere', 'Rechte', 'Untere', 'Linke'].forEach((n, i) => griff('kante', n + ' Kante verschieben', q => [(q[i][0] + q[(i + 1) % 4][0]) / 2, (q[i][1] + q[(i + 1) % 4][1]) / 2], (dx, dy, s) => {
        const a = s[i], b = s[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, t = dx * nx + dy * ny; // nur quer zur Kante
        nimmEcken(s.map((q, k) => k === i || k === (i + 1) % 4 ? grenze([q[0] + nx * t, q[1] + ny * t]) : q));
      }));
      ['oben links', 'oben rechts', 'unten rechts', 'unten links'].forEach((n, i) => griff('ecke', 'Ecke ' + n, q => q[i], (dx, dy, s) => nimmEcken(s.map((q, k) => k === i ? grenze([q[0] + dx, q[1] + dy]) : q))));
      winkel = grad => { // Feld um seine Mitte drehen und so weit verkleinern, dass es im Bild bleibt
        const s = lies4(), m = mitte(s), c = Math.cos(grad * Math.PI / 180), i = Math.sin(grad * Math.PI / 180);
        for (let f = 1; f > 0.2; f -= 0.005) { const q = s.map(([x, y]) => [m[0] + f * ((x - m[0]) * c - (y - m[1]) * i), m[1] + f * ((x - m[0]) * i + (y - m[1]) * c)]); if (imBild(q)) { nimmEcken(q); break; } }
        fertig(); melde();
      };
      setzeAlle();
      return;
    }
    if (S.sicht === 'gegner' && S.art !== 'matte') {
      const eng = gemeinsam() || rund(), digital = S.art === 'digital'; // eng: kleinere Zonennamen, die Reihen stehen gespiegelt
      teile = alsTeile(eng ? kacheln(sichtZonen(p), W, H, p.mass, 6, NAMENSZEILE).map(k => ({ ...k, y: H - k.y - k.h + NAMENSZEILE })) : kacheln(sichtZonen(p), W, H, p.mass));
      for (const t of teile) R.append(lage(el('div', { className: eng ? 'zone knapp' : 'zone' }, ...(eng && digital ? [] : [zonenname(t, teile)])), ...t.d));
      for (const t of teile) if (Friedhof.istZone(t.z)) friedhofSchild(R, blick, t.d[0] + t.d[2] - 4, t.d[1] + 4);
      if (S.art === 'digital') {
        for (const t of teile) $('unten').append(lage(el('div', {}, ...(eng ? [zonenname(t, teile)] : [])), ...t.d)); zeigeDigital(p.karten || []);
        for (const q of reste()) $('unten').append(lage(el('span', { textContent: 'Weitere Karten, siehe „Live nach Zonen“' }), ...q));
        if (!(p.karten || []).length) $('leer').textContent = p.einr === 0 ? `Digitales Spielbrett. ${solo ? 'Merke zuerst unter „Mein Feld“ das leere Feld' : `${p.name} richtet die Kartenerkennung noch ein`}.` : p.einr === 1 ? `Digitales Spielbrett. ${solo ? 'Lade unter „Mein Feld“ deine Deckliste' : `${p.name} hat noch keine Deckliste geladen`}.` : 'Digitales Spielbrett. Karten erscheinen hier, sobald sie auf dem Tisch liegen.';
      }
      return;
    }
    const d = einpassen(W, H, p.mass.b / p.mass.h), dreh = S.dreh && S.sicht === 'gegner'; teile = [{ r: [0, 0, 1, 1], d }];
    if (S.sicht === 'eigen' && S.eigen === 'karten') {
      for (const s of er.spuren) {
        const um = s.umriss || s.q, xs = um.map(a => a[0]), ys = um.map(a => a[1]), x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys)), bb = (Math.min(p.mass.b, Math.max(...xs)) - x0) / p.mass.b * d[2], hh = (Math.min(p.mass.h, Math.max(...ys)) - y0) / p.mass.h * d[3]; // der echte Umriss auf dem Tisch
        const f = lage(el('button', { className: `fund${s.name ? ' sicher' : ''}`, title: 'Karte festlegen', onclick: () => { if (!$('kartendialog').open) frageKarte(s); }, onpointerdown: e => { e.preventDefault(); frageKarte(s); } }, el('b', { textContent: s.name || (probe || EINGEBETTET ? 'Antippen' : !deckDa() ? 'Deckliste fehlt' : s.versuche > 5 ? 'Nicht in deinem Deck gefunden. Zum Benennen antippen' : 'Wird erkannt …') })), d[0] + x0 / p.mass.b * d[2], d[1] + y0 / p.mass.h * d[3], bb, hh); R.append(f);
      }
      for (const [x, y, w, h] of er.rest) R.append(lage(el('div', { className: 'fund unklar' }, el('b', { textContent: 'Nicht erkannt' })), d[0] + x / p.mass.b * d[2], d[1] + y / p.mass.h * d[3], w / p.mass.b * d[2], h / p.mass.h * d[3]));
      return;
    }
    p.zonen.forEach((z, i) => {
      const x = dreh ? 1 - z.x - z.w : z.x, y = dreh ? 1 - z.y - z.h : z.y, bearb = S.sicht === 'eigen' && S.eigen !== 'marken';
      if (z.aus && !bearb) return;
      if (S.sicht === 'gegner' && Friedhof.istZone(z)) friedhofSchild(R, blick, d[0] + (x + z.w) * d[2] - 4, d[1] + y * d[3] + 4);
      const e = lage(el('div', { className: `zone innen${bearb ? ' bearbeiten' : ''}${bearb && i === S.wahl ? ' gewaehlt' : ''}` }, el('b', { textContent: z.name + (z.aus ? ' (ausgeblendet)' : '') })), d[0] + x * d[2], d[1] + y * d[3], z.w * d[2], z.h * d[3]);
      if (bearb) {
        const zeige = () => lage(e, d[0] + z.x * d[2], d[1] + z.y * d[3], z.w * d[2], z.h * d[3]);
        zieh(e, (dx, dy, s) => { z.x = zahl(s.x + dx / d[2], 0, 1 - z.w, 0); z.y = zahl(s.y + dy / d[3], 0, 1 - z.h, 0); zeige(); }, () => ({ ...z }), () => { S.wahl = i; zonenHand(); werkzeug(); });
        // Griffe an allen Ecken und Kanten: [waagerecht, senkrecht], -1 links/oben, 1 rechts/unten
        for (const [a, o] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]]) {
          const g = el('i', { className: a && o ? 'eckgriff' : 'kantengriff', title: 'Größe ändern' }); Object.assign(g.style, { left: (a + 1) * 50 + '%', top: (o + 1) * 50 + '%', cursor: a && o ? (a === o ? 'nwse-resize' : 'nesw-resize') : a ? 'ew-resize' : 'ns-resize' }); e.append(g);
          zieh(g, (dx, dy, s) => {
            if (a > 0) z.w = zahl(s.w + dx / d[2], 0.04, 1 - s.x, 0.1); if (a < 0) { z.x = zahl(s.x + dx / d[2], 0, s.x + s.w - 0.04, 0); z.w = s.x + s.w - z.x; }
            if (o > 0) z.h = zahl(s.h + dy / d[3], 0.06, 1 - s.y, 0.1); if (o < 0) { z.y = zahl(s.y + dy / d[3], 0, s.y + s.h - 0.06, 0); z.h = s.y + s.h - z.y; } zeige();
          }, () => ({ ...z }), () => { S.wahl = i; zonenHand(); werkzeug(); });
        }
      }
      R.append(e);
    });
    if (S.sicht === 'eigen' && S.eigen === 'marken') zeigeMarken(R, d, p.mass, lage);
  }
  // Eigenes Feld mit virtuellen Tokens über dem Livebild. Antippen öffnet das Menü, Tokens lassen sich ziehen.
  let feldlage = null; // wo das eigene Feld im Reiter „Tokens und Counter“ liegt
  function zeigeMarken(R, d, mass, lage) {
    feldlage = d;
    const b = 63 / mass.b * d[2], h = 88 / mass.h * d[3];
    for (const s of er.spuren) {
      const quer = Math.abs(Math.sin(s.w)) > 0.7, bb = quer ? 88 / mass.b * d[2] : b, hh = quer ? 63 / mass.h * d[3] : h, auf = e => marken.klick(s.id, e);
      const f = lage(el('button', { type: 'button', className: `fund still${marken.wahl.has(s.id) ? ' gewaehlt' : ''}`, ariaLabel: `Counter auf ${s.name || 'unbenannte Karte'}`, title: s.name || 'Noch nicht erkannte Karte', onclick: auf }), d[0] + s.x / mass.b * d[2] - bb / 2, d[1] + s.y / mass.h * d[3] - hh / 2, bb, hh);
      const a = Marken.auflage({ m: marken.counter(s.id) }, b); a.style.inset = 0; f.dataset.id = s.id; zieh(f, () => { }, () => { }, () => { }); f.append(a); R.append(f); // während des Drückens wird nicht neu gezeichnet
    }
    for (const t of marken.tokens()) {
      const bb = t.getappt ? h : b, hh = t.getappt ? b : h, ort = q => lage(e, d[0] + q.x * d[2] - bb / 2, d[1] + q.y * d[3] - hh / 2, bb, hh); let gezogen = false;
      const bild = el('img', { className: 'karte token', alt: '' }); if (t.img) bild.src = t.img; Object.assign(bild.style, { width: b + 'px', height: h + 'px', transform: `translate(-50%,-50%) rotate(${t.getappt ? 90 : 0}deg)` });
      const a = Marken.auflage(t, b); a.style.inset = 0;
      const e = el('button', { type: 'button', className: `eigentoken${marken.wahl.has(t.id) ? ' gewaehlt' : ''}`, ariaLabel: `Token ${t.name}`, title: t.name, onclick: e => { if (!gezogen) marken.klick(t.id, e); gezogen = false; } }, bild, a); e.dataset.id = t.id;
      zieh(e, (dx, dy) => { if (fokus.haelt()) return; if (gezogen || Math.hypot(dx, dy) > 6) { gezogen = true; const q = marken.bewege(t.id, t.x + dx / d[2], t.y + dy / d[3]); if (q) ort(q); } }, () => { gezogen = false; }, () => { if (gezogen) marken.abgelegt(t.id); });
      R.append(ort(t));
    }
  }
  // Digitales Feld: erkannte Karten als Scryfall-Bild, nicht erkannte als eigenes Foto. Das Livebild erscheint hier nie.
  // Name über der Zone. In der linken Stapelspalte läuft er nach links ins Freie, damit er auch über schmalen Stapeln ganz zu lesen ist.
  const zonenname = (t, alle) => el('b', { textContent: t.z.name, className: t.z.art === 'feld' ? '' : alle.every(a => a.z.art === 'feld' || a.d[0] >= t.d[0] - 1) ? 'links' : 'schmal' });
  const alsTeile = l => l.map(k => ({ r: [k.z.x, k.z.y, k.z.w, k.z.h], d: [k.x, k.y, k.w, k.h], z: k.z }));
  const meinFeld = $('meinfeld'), meineFotos = new Map(); let meineKarten = [], meinStand = 0;
  // Das große Brett und das eigene Feld. Ab drei Spielern kommt je Mitspieler ein kleines Feld dazu.
  const FELD = {
    gegner: { brett, wurzel: $('digital'), bilder: new Map(), auflagen: new Map(), merker: sichtMerker, get fotos() { return fotosVon[blick]; }, spieler: () => besitzer(), teile: () => teile, karten: () => du?.karten || [], dreh: () => S.dreh, digital: () => S.art === 'digital' },
    mein: { brett: meinFeld, wurzel: meinFeld.querySelector('.digital'), bilder: new Map(), auflagen: new Map(), merker: new Map(), fotos: meineFotos, spieler: () => ich, teile: () => FELD.mein.kacheln, kacheln: [], karten: () => meineKarten, stand: () => meinStand, dreh: () => false, digital: () => true },
  };
  const kachelIn = (f, x, y, k) => { const p = f.spieler(), zonen = p.zonen.filter(z => !z.aus), i = k ? zoneVon(zonen, k, p.mass, f.merker) : zoneFuer(zonen, x, y); return f.teile().find(t => t.z?.nr === i); };
  const kachelFuer = (x, y, k) => kachelIn(FELD.gegner, x, y, k), zeigeDigital = karten => maleKarten(FELD.gegner, karten);
  // Ein Platz am runden Tisch: Namensschild und darunter das Feld. Das Feld ist das kleine digitale, das eigene oder das große Brett.
  const sitze = {};
  function sitz(p) {
    if (sitze[p]) return sitze[p];
    const schild = el('div', { className: 'schild' }), feld = el('div', { className: 'kleinfeld' }, el('div', { className: 'unten' }), el('div', { className: 'digital' }), el('p')), s = sitze[p] = { p, schild, feld, e: el('section', { className: 'sitz' }, schild) }; s.e.setAttribute('aria-label', `Platz ${p}`);
    s.f = p === platz ? FELD.mein : { brett: feld, wurzel: feld.querySelector('.digital'), bilder: new Map(), auflagen: new Map(), merker: new Map(), fotos: fotosVon[p], spieler: () => mit[p], teile: () => s.f.kacheln, kacheln: [], karten: () => mit[p]?.karten || [], stand: () => mit[p]?.stand || 0, dreh: () => false, digital: () => true };
    schild.addEventListener('click', () => { if (!geradeGezogen && p !== platz && mit[p]) vergroessere(S.gross && blick === p ? 0 : p); });
    if (p !== platz) { feld.addEventListener('click', e => kleinKlick(p, e)); feld.addEventListener('dblclick', () => { if (mit[p]) vergroessere(p); }); }
    return s;
  }
  const feldVon = p => p === platz ? FELD.mein : vorn(p) || !viele() ? FELD.gegner : sitz(p).f;
  const schildVon = p => rund() ? sitz(p).schild : $(p === platz ? 'schildmein' : 'schildgegner');
  function blickAuf(p) { // wen „du“ und das große Brett meinen
    if (p === blick && du === (mit[p] || null)) return; const neu = p !== blick; blick = p; du = mit[p] || null; planStand = ''; if (!neu) return;
    for (const m of [FELD.gegner.bilder, FELD.gegner.auflagen]) { for (const e of m.values()) (e.e || e).remove(); m.clear(); } sichtMerker.clear();
    if (probe) setze(video.gegner, p === 2 ? probebild.srcObject : null); else video.gegner.srcObject = null; if (S.lupe?.sicht === 'gegner') { S.lupe = null; $('lupe').hidden = true; }
  }
  function vergroessere(p) { if (p) blickAuf(p); S.gross = !!p; if (!p && S.art !== 'digital') S.art = 'digital'; ordne(); werkzeug(); anzeigen(); } // im Überblick gibt es nur das digitale Bild
  // Stellt die Felder auf: zu zweit untereinander wie gewohnt, ab drei Spielern reihum
  let ordnung = '';
  function ordne() {
    const r = rund(), reihe = r ? [platz, ...andere()].filter(p => p !== platz || S.meins) : [], neu = JSON.stringify([r, reihe, S.gross, blick, S.meins]); if (neu === ordnung) return; ordnung = neu; planStand = '';
    const F = $('flaeche'), T = $('sitze'); T.hidden = !r; F.classList.toggle('rund', r); brett.hidden = r && !S.gross;
    if (!r) { F.prepend(brett); $('mittellinie').after(meinFeld); T.replaceChildren(); return; }
    T.className = S.gross ? 'einesgross' : `alle n${reihe.length}`; T.style.setProperty('--klein', reihe.length - 1);
    T.replaceChildren(...reihe.map(p => {
      const s = sitz(p), nr = (p - platz + runde.n) % runde.n; s.e.className = `sitz lage${nr}${S.gross && p === blick ? ' vorn' : ''}`; s.oben = !S.gross && p !== platz && (runde.n === 3 || nr < 3); // die obere Reihe steht gespiegelt, Kreaturen zur Mitte
      const inhalt = p === platz ? meinFeld : vorn(p) ? brett : s.feld; s.e.replaceChildren(s.schild, inhalt); return s.e;
    }));
    if (!S.gross) F.prepend(brett);
  }
  // Kleine Felder so, wie sie bei den anderen ankommen. Das eigene gehört dazu.
  function planeKleine() {
    ordne(); const g = gemeinsam(), r = rund(); $('flaeche').classList.toggle('gemeinsam', g); meinFeld.hidden = !(g || r && S.meins); $('mittellinie').hidden = !tischsicht() || r;
    if (!meinFeld.hidden) planeKlein(platz, FELD.mein, false); if (r) for (const p of andere()) if (!vorn(p)) planeKlein(p, sitz(p).f, sitz(p).oben);
  }
  function planeKlein(p, f, oben) {
    const mitNamen = !(rund() && S.gross), q = f.spieler(), W = f.brett.clientWidth, H = f.brett.clientHeight, stand = JSON.stringify([W, H, q?.zonen, q?.mass, f.stand(), q?.einr, oben, !!q, da[p], runde.n, mitNamen, friedhofVon(p).daten().liste.length]); if (stand === f.plan) return; f.plan = stand;
    f.kacheln = !q ? [] : alsTeile(kacheln(sichtZonen({ ...q, karten: f.karten() }, f.merker), W, H, q.mass, 6, mitNamen ? NAMENSZEILE : 0).map(k => oben ? { ...k, y: H - k.y - k.h + (mitNamen ? NAMENSZEILE : 0) } : k));
    f.brett.querySelector('.unten').replaceChildren(...f.kacheln.map(t => { const e = el('div', {}, ...(mitNamen ? [zonenname(t, f.kacheln)] : [])); Object.assign(e.style, { left: t.d[0] + 'px', top: t.d[1] + 'px', width: t.d[2] + 'px', height: t.d[3] + 'px' }); return e; }));
    f.brett.querySelectorAll('.friedhofzahl').forEach(e => e.remove()); for (const t of f.kacheln) if (Friedhof.istZone(t.z)) friedhofSchild(f.brett, p, t.d[0] + t.d[2] - 4, t.d[1] + 4);
    f.brett.querySelector('p').textContent = f.karten().length ? '' : p !== platz ? (!q ? namen[p] ? `${nameVon(p)} ist gerade nicht verbunden.` : 'Dieser Platz ist noch frei.' : q.einr === 2 ? 'Noch keine Karten auf dem Tisch.' : `${q.name} richtet das Feld noch ein.`) : er.bereit ? 'Dein Feld. Karten erscheinen hier, sobald sie auf dem Tisch liegen.' : 'Dein Feld erscheint hier, sobald es eingerichtet ist.';
    maleKarten(f, q ? f.karten() : []);
  }
  // Wo eine Karte gerade gezeichnet ist, in Bildpunkten des jeweiligen Felds
  function ortVon(f, k) {
    const p = f.spieler(); if (!p) return null;
    const t = f.digital() ? kachelIn(f, k.x, k.y, k) : f.teile().find(t => k.x >= t.r[0] && k.y >= t.r[1] && k.x <= t.r[0] + t.r[2] && k.y <= t.r[1] + t.r[3]); if (!t) return null;
    let u = (k.x - t.r[0]) / t.r[2], v = (k.y - t.r[1]) / t.r[3]; if (f.dreh()) { u = 1 - u; v = 1 - v; }
    const s = t.d[2] / (t.r[2] * p.mass.b); return { x: t.d[0] + u * t.d[2], y: t.d[1] + v * t.d[3], b: (k.getappt ? 88 : 63) * s, h: (k.getappt ? 63 : 88) * s };
  }
  function maleKarten(f, karten) {
    const { bilder: kartenBilder, auflagen, fotos } = f, da = new Set();
    for (const k of karten) {
      const t = kachelIn(f, k.x, k.y, k); if (!t) continue; da.add(k.id);
      let e = kartenBilder.get(k.id); if (!e) { e = el('img', { className: 'karte' }); kartenBilder.set(k.id, e); f.wurzel.append(e); }
      const src = k.name ? k.img : fotos.get(k.id); e.className = k.token ? 'karte token' : k.name ? 'karte' : 'karte offen'; e.alt = k.name || 'Noch nicht erkannte Karte'; e.title = e.alt; if (src) { if (e.getAttribute('src') !== src) e.src = src; } else e.removeAttribute('src');
      const s = t.d[2] / (t.r[2] * f.spieler().mass.b), b = 63 * s, h = 88 * s; let u = (k.x - t.r[0]) / t.r[2], v = (k.y - t.r[1]) / t.r[3], w = k.w;
      // Ruhiges Spielbrett: Karten liegen genau gerade oder genau quer, auch wenn sie auf dem Tisch schief liegen
      w = k.getappt ? (Math.sin(w) < 0 ? -1 : 1) * Math.PI / 2 : Math.cos(w) < 0 ? Math.PI : 0;
      if (f.dreh()) { u = 1 - u; v = 1 - v; w += Math.PI; }
      Object.assign(e.style, { width: b + 'px', height: h + 'px', left: t.d[0] + u * t.d[2] - b / 2 + 'px', top: t.d[1] + v * t.d[3] - h / 2 + 'px', transform: `rotate(${w}rad)`, zIndex: 20 - k.lage });
      const inhalt = JSON.stringify([k.m, k.n, k.token && [k.name, k.img, k.wert], Math.round(b)]); let a = auflagen.get(k.id); // Counter stehen aufrecht, auch auf getappten Karten
      if (a?.inhalt !== inhalt) { a?.e.remove(); a = { inhalt, e: Marken.auflage(k, b) }; auflagen.set(k.id, a); e.after(a.e); }
      a.e.classList.toggle('gewaehlt', f === FELD.mein && marken.wahl.has(k.id));
      const bb = k.getappt ? h : b, hh = k.getappt ? b : h; Object.assign(a.e.style, { width: bb + 'px', height: hh + 'px', left: t.d[0] + u * t.d[2] - bb / 2 + 'px', top: t.d[1] + v * t.d[3] - hh / 2 + 'px', zIndex: 20 - k.lage });
    }
    for (const [id, e] of kartenBilder) if (!da.has(id)) { e.remove(); kartenBilder.delete(id); auflagen.get(id)?.e.remove(); auflagen.delete(id); }
    if (karten.length) for (const id of fotos.keys()) if (!da.has(id)) fotos.delete(id);
  }
  const reste = () => (du.rest || []).flatMap(q => [kachelFuer(q[0] + q[2] / 2, q[1] + q[3] / 2)].filter(Boolean).flatMap(t => {
    const x0 = Math.max(q[0], t.r[0]), y0 = Math.max(q[1], t.r[1]), x1 = Math.min(q[0] + q[2], t.r[0] + t.r[2]), y1 = Math.min(q[1] + q[3], t.r[1] + t.r[3]); if (x1 <= x0 || y1 <= y0) return [];
    let u = (x0 - t.r[0]) / t.r[2], v = (y0 - t.r[1]) / t.r[3]; const b = (x1 - x0) / t.r[2], h = (y1 - y0) / t.r[3]; if (S.dreh) { u = 1 - u - b; v = 1 - v - h; }
    return [[t.d[0] + u * t.d[2], t.d[1] + v * t.d[3], b * t.d[2], h * t.d[3]]];
  }));
  let ziehen = false, winkel = () => { };
  function zieh(e, bewege, anfang, ende) {
    e.addEventListener('pointerdown', a => {
      a.preventDefault(); a.stopPropagation(); e.setPointerCapture(a.pointerId); const s = anfang(); ziehen = true;
      const m = b => bewege(b.clientX - a.clientX, b.clientY - a.clientY, s);
      const u = () => { e.removeEventListener('pointermove', m); ziehen = false; planStand = ''; ende(); melde(); };
      e.addEventListener('pointermove', m); e.addEventListener('pointerup', u, { once: true }); e.addEventListener('pointercancel', u, { once: true });
    });
  }
  let gemalt = '';
  function rahmenbild() {
    requestAnimationFrame(rahmenbild); ordne(); plane(); planeKleine(); bestelle(); zeigeZeiger(); malePfeile(); fokus.male();
    const v = video[S.sicht], p = besitzer(), dpr = Math.min(2, devicePixelRatio || 1), fein = { hell: S.hell, scharf: S.scharf ? 0.7 : 0 };
    // Nur zeichnen, wenn es ein neues Bild oder eine neue Einstellung gibt. Sonst bleibt die Grafikkarte ohne Nutzen ausgelastet.
    const digital = S.sicht === 'gegner' && S.art === 'digital', stand = JSON.stringify([planStand, digital && !S.lupe ? 0 : v.requestVideoFrameCallback ? [v.lauf, v.nr] : performance.now(), S.lupe && [S.lupe, video[S.lupe.sicht].nr], fein, S.dreh, p?.ecken, v.readyState > 1]);
    if (stand === gemalt) return; gemalt = stand;
    if (!teile.length || v.readyState < 2) { if (!teile.length) bild.zeichne(null); }
    else if (digital) bild.zeichne(null);
    else bild.zeichne(v, roh() ? eckenZuH(gedreht(GANZES_BILD, ich.dreh)) : eckenZuH(p.ecken), (S.sicht === 'gegner' && S.art === 'digital' ? [] : teile).map(t => ({ r: t.r, d: t.d.map(n => n * dpr) })), { ...fein, hell: S.sicht === 'gegner' ? S.hell : 1, dreh: S.dreh && S.sicht === 'gegner' });
    $('lupe').querySelector('canvas').hidden = !S.lupe || video[S.lupe.sicht].readyState < 2; // nur eine nachgeschlagene Karte: kein leeres Lupenfeld darüber
    if (S.lupe) {
      const lv = video[S.lupe.sicht], lp = S.lupe.sicht === 'gegner' ? du : ich;
      if (lv.readyState >= 2 && lp) { const w = 96 / lp.mass.b, h = 96 / lp.mass.h; lupenbild.zeichne(lv, eckenZuH(lp.ecken), [{ r: [S.lupe.x - w / 2, S.lupe.y - h / 2, w, h], d: [0, 0, 640, 640] }], { ...fein, dreh: S.lupe.dreh }); }
    }
  }

  /* Zeigen und Lupe */
  // Jeder Spieler hat höchstens eine Markierung, auf dem Feld von Platz z.p. Sie haftet an der Karte und bleibt, bis man sie wegnimmt.
  const zeiger = {}, zeigerbilder = {}, fremdeAuf = p => PLAETZE.filter(w => w !== platz && zeiger[w]?.p === p);
  function markiere(wer, z) { zeiger[wer] = z; } // z = null nimmt die Markierung weg
  const sendeZeiger = () => { const z = zeiger[platz]; netz?.daten(z ? { t: 'ping', p: z.p, x: z.x, y: z.y, id: z.id } : { t: 'ping', weg: platz }); };
  const nimmWeg = l => { for (const w of l) { markiere(w, null); netz?.daten({ t: 'ping', weg: w }); } }; // Markierungen anderer auf dem eigenen Feld
  function zeigeZeiger() { // in jedem Bild, damit die Markierung der Karte folgt
    for (const wer of PLAETZE) {
      const z = zeiger[wer]; let f = null;
      if (z && z.id !== null) {
        const k = karteVon(z); if (k) { z.x = k.x; z.y = k.y; z.quer = !!k.getappt; z.fehlt = 0; } else if (Date.now() - (z.fehlt ||= Date.now()) > 5000) { zeiger[wer] = null; continue; } // Karte ist weg
      }
      if (z) f = S.sicht === 'eigen' ? z.p === platz && !roh() ? { ...FELD.gegner, dreh: () => false, digital: () => false } : null : solo || sichtbar(z.p) ? feldVon(z.p) : null;
      let e = zeigerbilder[wer]; const o = f?.spieler() && ortVon(f, { ...z, id: z.id ?? 0, getappt: z.quer, w: z.quer ? Math.PI / 2 : 0 }); if (!o) { if (e) e.hidden = true; continue; }
      e ||= zeigerbilder[wer] = el('div', { className: 'zeiger' }); if (e.parentNode !== f.brett) f.brett.append(e);
      const karte = z.id !== null, b = karte ? o.b + 10 : 56, h = karte ? o.h + 10 : 56; e.hidden = false; e.className = `zeiger${karte ? '' : ' kreis'}${viele() ? ` sitz${wer}` : ''}`; Object.assign(e.style, { width: b + 'px', height: h + 'px', left: o.x - b / 2 + 'px', top: o.y - h / 2 + 'px' });
    }
  }

  /* Pfeile von Karte zu Karte oder Spieler. Jeder Spieler hat seine eigenen, alle sehen alle. */
  const pfeile = { 1: [], 2: [], 3: [], 4: [] }, pfeilbild = Pfeile.bild($('flaeche')); let pfeilNr = 0, vorschau = null, geradeGezogen = false;
  const sendePfeile = () => { netz?.daten({ t: 'pfeile', l: pfeile[platz] }); werkzeug(); };
  const relativ = (e, x, y, b, h) => { const r = e.getBoundingClientRect(), f = $('flaeche').getBoundingClientRect(); return { x: r.left - f.left + (x ?? r.width / 2), y: r.top - f.top + (y ?? r.height / 2), b: b ?? r.width, h: h ?? r.height }; };
  function ortAufTisch(e) { // Kasten eines Pfeilendes. Ist das eigene Feld ausgeblendet, zeigt der Pfeil auf das Namensschild.
    if (e.p > runde.n) return null; const f = feldVon(e.p);
    if (e.id !== null && sichtbar(e.p)) { const k = f.karten().find(k => k.id === e.id), o = k && ortVon(f, k); return o && relativ(f.brett, o.x, o.y, o.b, o.h); }
    if (rund() && !sichtbar(e.p)) return null;
    return relativ(schildVon(e.p));
  }
  const pfeilklasse = wer => viele() ? `sitz${wer}` : wer === platz ? 'mein' : 'gegner', kartenVon = p => p === platz ? meineKarten : mit[p]?.karten || [];
  function malePfeile() {
    if (!tischsicht()) return pfeilbild.male([]);
    const l = []; let weg = false;
    for (const wer of [...andere(), platz]) for (const a of pfeile[wer].slice()) {
      const fehlt = [a.von, a.nach].some(e => e.id !== null && !kartenVon(e.p).some(k => k.id === e.id));
      if (!fehlt) a.fehlt = 0; else if (wer === platz && Date.now() - (a.fehlt ||= Date.now()) > 5000) { pfeile[platz].splice(pfeile[platz].indexOf(a), 1); weg = true; } // Karte ist weg
      const von = !fehlt && ortAufTisch(a.von), nach = !fehlt && ortAufTisch(a.nach); if (von && nach) l.push({ wer, klasse: pfeilklasse(wer), nr: a.nr, von, nach });
    }
    if (vorschau) { const von = ortAufTisch(vorschau.von); if (von) l.push({ wer: platz, klasse: pfeilklasse(platz), nr: 0, von, nach: vorschau.nach }); }
    pfeilbild.male(l); if (weg) sendePfeile();
  }
  pfeilbild.beiKlick((wer, nr) => { if (wer === platz) { pfeile[platz] = pfeile[platz].filter(a => a.nr !== nr); sendePfeile(); } else { pfeile[wer] = pfeile[wer].filter(a => a.nr !== nr); netz?.an(wer, 'tisch', { t: 'pfeilweg', nr }); } });
  function karteBei(f, e) { // oberste Karte unter dem Mauszeiger
    const b = f.brett.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (x < 0 || y < 0 || x > b.width || y > b.height) return null;
    return f.karten().reduce((a, k) => { const o = ortVon(f, k); return o && Math.abs(o.x - x) <= o.b / 2 && Math.abs(o.y - y) <= o.h / 2 && (!a || k.lage <= a.lage) ? k : a; }, null);
  }
  // Karte unter dem Zeiger, egal in welcher Ansicht. false heißt: hier ist kein Spielfeld zu sehen.
  function unterZeiger(e) {
    if (S.sicht === 'eigen' && S.eigen !== 'marken' || !$('tisch').offsetWidth) return false; const x = e && document.elementFromPoint(e.clientX, e.clientY); if (!x?.closest('#flaeche')) return null;
    if (S.sicht === 'eigen') { const id = +x.closest('[data-id]')?.dataset.id; return id ? { p: platz, id } : null; }
    if (solo) { const k = karteBei(FELD.gegner, e); return k ? { p: platz, id: k.id } : null; }
    for (const p of [platz, ...andere()]) if (sichtbar(p) && (mit[p] || p === platz)) { const k = karteBei(feldVon(p), e); if (k) return { p, id: k.id }; } return null;
  }
  const karteVon = z => kartenVon(z.p).find(k => k.id === z.id);
  const fokus = Fokus.neu({
    flaeche: $('flaeche'), unter: unterZeiger, frei: e => marken.rechtsklick(e, null, eigeneStelle(e)), vorschau: () => S.vorschau, gegner: p => nameVon(p), sende: d => netz?.daten(d), tasten: z => z.p === platz ? marken.kurz(z.id) : 'K Kopie als Token · Gedrückt halten zeigt sie beiden',
    karte: z => { const k = karteVon(z); return k && { ...k, bild: k.name ? k.img : (z.p === platz ? meineFotos : fotosVon[z.p]).get(k.id) }; },
    ort: z => { const k = tischsicht() && karteVon(z); return k && sichtbar(z.p) ? ortAufTisch(z) : null; },
  });
  // Stelle auf dem eigenen Feld (0 bis 1) unter dem Zeiger, null außerhalb
  function eigeneStelle(e) {
    const f = S.sicht === 'eigen' || solo ? FELD.gegner : FELD.mein, b = f.brett.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (S.sicht !== 'eigen' && !solo && !sichtbar(platz) || x < 0 || y < 0 || x > b.width || y > b.height) return null;
    if (S.sicht === 'eigen') { const d = feldlage; return d && x >= d[0] && y >= d[1] && x <= d[0] + d[2] && y <= d[1] + d[3] ? [(x - d[0]) / d[2], (y - d[1]) / d[3]] : null; }
    return stelleIn(f, x, y);
  }
  // Stelle eines Felds (0 bis 1) aus Bildpunkten
  function stelleIn(f, x, y) {
    let a = null, weit = 40; for (const t of f.teile()) { const w = Math.hypot(Math.max(t.d[0] - x, 0, x - t.d[0] - t.d[2]), Math.max(t.d[1] - y, 0, y - t.d[1] - t.d[3])); if (w < weit) { weit = w; a = t; } } if (!a) return null; // knapp neben einer Zone zählt zu ihr
    let u = zahl((x - a.d[0]) / a.d[2], 0, 1, 0.5), v = zahl((y - a.d[1]) / a.d[3], 0, 1, 0.5); if (f.dreh()) { u = 1 - u; v = 1 - v; } return [a.r[0] + u * a.r[2], a.r[1] + v * a.r[3]];
  }
  $('flaeche').addEventListener('contextmenu', e => { // langes Drücken mit dem Finger kommt hier ebenfalls an
    const u = unterZeiger(e); if (u === false) return; e.preventDefault(); if (e.pointerType === 'touch' && u) return; // auf einer Karte zeigt langes Drücken sie groß
    marken.rechtsklick(e, u && { id: u.id, p: u.p, fremd: u.p !== platz }, u ? null : eigeneStelle(e));
  });
  function endeBei(e) {
    for (const p of [platz, ...andere()]) { if (rund() && !sichtbar(p)) continue; const b = schildVon(p).getBoundingClientRect(); if (e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) return { p, id: null }; }
    for (const p of [platz, ...andere()]) { if (!sichtbar(p) || p !== platz && !mit[p]) continue; const k = karteBei(feldVon(p), e); if (k) return { p, id: k.id }; }
    return null;
  }
  $('flaeche').addEventListener('pointerdown', e => {
    geradeGezogen = false; if (!tischsicht() || !Object.keys(mit).length || e.button || e.target.closest('.schild button') || e.target.closest('.treffer') || e.pointerType === 'touch' && S.geste !== 'pfeil') return;
    const von = endeBei(e), F = $('flaeche'); if (!von) return;
    const bewege = a => { if (fokus.haelt() || !vorschau && Math.hypot(a.clientX - e.clientX, a.clientY - e.clientY) < 10) return; if (!vorschau) try { F.setPointerCapture(e.pointerId); } catch { } geradeGezogen = true; const b = F.getBoundingClientRect(); vorschau = { von, nach: { x: a.clientX - b.left, y: a.clientY - b.top, b: 0, h: 0 } }; };
    const ende = a => {
      F.removeEventListener('pointermove', bewege); F.removeEventListener('pointerup', ende); F.removeEventListener('pointercancel', ende);
      const nach = vorschau && a.type === 'pointerup' && endeBei(a); vorschau = null; if (!nach || nach.p === von.p && nach.id === von.id) return;
      const gleich = pfeile[platz].find(x => x.von.p === von.p && x.von.id === von.id && x.nach.p === nach.p && x.nach.id === nach.id);
      if (gleich) pfeile[platz].splice(pfeile[platz].indexOf(gleich), 1); else { pfeile[platz].push({ nr: ++pfeilNr, von, nach }); if (pfeile[platz].length > Pfeile.HOECHSTENS) pfeile[platz].shift(); }
      sendePfeile();
    };
    F.addEventListener('pointermove', bewege); F.addEventListener('pointerup', ende); F.addEventListener('pointercancel', ende);
  });
  meinFeld.addEventListener('click', e => { // eigenes Feld: Karte antippen öffnet ihr Menü mit Countern
    if (geradeGezogen || S.geste === 'pfeil') return; const k = karteBei(FELD.mein, e);
    if (k && (marken.sammelt || e.ctrlKey || e.shiftKey || e.metaKey)) return marken.klick(k.id, e);
    if (imFriedhof(FELD.mein, e)) return oeffneFriedhof(platz);
    const l = fremdeAuf(platz).filter(w => !k || zeiger[w].id === k.id); if (l.length) return nimmWeg(l);
    if (k) marken.klick(k.id, e);
  });
  brett.addEventListener('click', e => {
    if (geradeGezogen || S.sicht === 'gegner' && S.geste === 'pfeil') return;
    if (S.sicht === 'eigen') { if (S.eigen === 'marken' && !e.target.closest('button')) nimmWeg(fremdeAuf(platz)); return; }
    const b = brett.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
    for (const t of teile) {
      let u = (px - t.d[0]) / t.d[2], v = (py - t.d[1]) / t.d[3]; if (u < 0 || v < 0 || u > 1 || v > 1) continue;
      if (S.dreh) { u = 1 - u; v = 1 - v; }
      const x = t.r[0] + u * t.r[2], y = t.r[1] + v * t.r[3];
      if (S.geste === 'zeigen' && (t.z ? Friedhof.istZone(t.z) : du.zonen.some(z => !z.aus && Friedhof.istZone(z) && x >= z.x && y >= z.y && x <= z.x + z.w && y <= z.y + z.h))) return oeffneFriedhof(blick);
      const treffer = (du.karten || []).filter(k => { const dx = Math.abs(x - k.x) * du.mass.b, dy = Math.abs(y - k.y) * du.mass.h; return dx < (k.getappt ? 44 : 32) && dy < (k.getappt ? 32 : 44); }), k = treffer.reduce((a, q) => !a || q.lage <= a.lage ? q : a, null); // die oberste
      if (S.geste === 'zeigen') { // dieselbe Karte oder eine freie Fläche antippen nimmt die Markierung weg
        zeigeAuf(blick, k, x, y);
      } else lupeAuf(k, x, y, S.dreh);
      return;
    }
  });
  // Dieselbe Karte oder, wo schon markiert ist, eine freie Fläche antippen nimmt die Markierung weg
  function zeigeAuf(p, k, x, y) { const z = zeiger[platz]; markiere(platz, z && z.p === p && (k ? k.id === z.id : true) ? null : { p, x, y, id: k ? k.id : null }); sendeZeiger(); }
  function lupeAuf(k, x, y, dreh) {
    S.lupe = { sicht: 'gegner', x, y, dreh }; $('lupe').hidden = false; $('kartenbild').hidden = true; $('suchinfo').textContent = '';
        if (S.art === 'digital' && k?.img) { $('kartenbild').src = k.img; $('kartenbild').alt = k.name; $('kartenbild').hidden = false; $('suchinfo').textContent = k.name + (probe ? '' : '. Quelle: Scryfall'); } if (S.art === 'digital' && k?.m?.length) $('suchinfo').textContent += `${k.img ? '. ' : `${k.name || 'Karte'}. `}Counter: ${Marken.text(k.m)}`; $('lupe').scrollIntoView({ block: 'nearest' });
  }
  const imFriedhof = (f, e) => { const b = f.brett.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return f.kacheln.some(t => Friedhof.istZone(t.z) && x >= t.d[0] && y >= t.d[1] && x <= t.d[0] + t.d[2] && y <= t.d[1] + t.d[3]); };
  function kleinKlick(p, e) { // kleines Feld eines Mitspielers
    if (geradeGezogen || S.geste === 'pfeil' || !mit[p]) return; const f = sitz(p).f, b = f.brett.getBoundingClientRect(), k = karteBei(f, e), o = k ? [k.x, k.y] : stelleIn(f, e.clientX - b.left, e.clientY - b.top); if (!o) return;
    if (S.geste === 'zeigen' && imFriedhof(f, e)) return oeffneFriedhof(p);
    if (S.geste === 'zeigen') return k || zeiger[platz]?.p === p ? zeigeAuf(p, k, ...o) : undefined; // eine freie Stelle markiert hier nichts, dort klickt man auch zum Vergrößern
    blickAuf(p); lupeAuf(k, ...o, false);
  }

  /* Werkzeugleiste */
  const knopf = (t, an, f) => { const k = el('button', { type: 'button', textContent: t, onclick: f }); if (an !== null) k.setAttribute('aria-pressed', an); return k; };
  const zonenEigen = () => { erledigt[zk('eigen')] = true; merke('erledigt', erledigt); }; // ab jetzt ordnet die App nichts mehr um
  const VERGROESSERN = 'Zeigt die Karte unter der Maus groß, nur für dich. Gedrückt halten zeigt sie allen, das geht immer.';
  const vorschauknopf = () => Object.assign(knopf('Vergrößern', S.vorschau, () => { S.vorschau = !S.vorschau; merke('vorschau', S.vorschau); werkzeug(); }), { title: VERGROESSERN });
  addEventListener('pointerdown', e => { const m = $('werkzeug').querySelector('.mehr[open]'); if (m && !m.contains(e.target)) m.open = false; });
  function werkzeug() {
    let hinweis;
    const W = $('werkzeug'), neu = f => () => { f(); planStand = ''; werkzeug(); }, live = () => { if (rund() && !S.gross) vergroessere(blick); }; // Livebilder gibt es nur im großen Feld
    brett.className = S.sicht === 'gegner' ? S.geste : ''; $('flaeche').classList.toggle('zieht', tischsicht() && S.geste === 'pfeil');
    if (S.sicht === 'gegner') {
      const r = el('input', { type: 'range', min: 0.7, max: 2, step: 0.05, value: S.hell, oninput: e => S.hell = +e.target.value });
      const verbund = (name, ...k) => { const e = el('div', { className: 'verbund', ariaLabel: name }, ...k); e.setAttribute('role', 'group'); return e; };
      const schalter = (t, an, f, title = '') => el('label', { title }, t, el('input', { type: 'checkbox', checked: an, onchange: neu(f) }));
      const mehr = el('details', { className: 'mehr', open: S.mehr, ontoggle: e => { S.mehr = e.target.open; } }, el('summary', { textContent: 'Anzeige' }), el('div', {},
        ...(solo ? [] : [schalter('Eigenes Feld zeigen', S.meins, () => { S.meins = !S.meins; merke('meinsicht', S.meins); })]),
        schalter('Karte unter der Maus vergrößern', S.vorschau, () => { S.vorschau = !S.vorschau; merke('vorschau', S.vorschau); }, VERGROESSERN),
        ...(rund() || gemeinsam() && !S.dreh ? [] : [schalter('Feld drehen', S.dreh, () => S.dreh = !S.dreh)]),
        ...(S.art === 'digital' ? [] : [schalter('Livebild schärfen', S.scharf, () => S.scharf = !S.scharf), el('label', {}, 'Helligkeit', r)]))); // wirkt nur auf das Livebild
      W.replaceChildren(verbund('Ansicht', knopf('Digital', S.art === 'digital', neu(() => { S.art = 'digital'; })), knopf('Live nach Zonen', S.art === 'zonen', neu(() => { S.art = 'zonen'; live(); })), knopf('Live ganzes Feld', S.art === 'matte', neu(() => { S.art = 'matte'; live(); }))), el('span', { className: 'abstand' }),
        verbund('Karte antippen heißt', Object.assign(knopf('Zeigen', S.geste === 'zeigen', neu(() => { S.geste = 'zeigen'; S.lupe = null; $('lupe').hidden = true; })), { title: 'Karte antippen markiert sie für alle. Noch einmal oder auf eine freie Fläche tippen nimmt die Markierung weg.' }),
          ...(solo ? [] : [Object.assign(knopf('Pfeil ziehen', S.geste === 'pfeil', neu(() => { S.geste = 'pfeil'; })), { title: 'Von einer Karte zu einer anderen oder zu einem Namen ziehen. Mit der Maus geht das jederzeit, auch ohne diesen Knopf. Einen Pfeil antippen entfernt ihn.' })]), knopf('Lupe', S.geste === 'lupe', neu(() => S.geste = 'lupe'))),
        ...(solo || !pfeile[platz].length ? [] : [Object.assign(knopf('Pfeile löschen', null, () => { pfeile[platz] = []; sendePfeile(); }), { title: 'Nimmt alle deine Pfeile weg' })]), el('span', { className: 'abstand' }), mehr);
      return;
    }
    if (S.eigen === 'marken') {
      let sicher = false; const weg = knopf('Alles abräumen', null, () => { if (!sicher) { sicher = true; weg.textContent = 'Wirklich alles abräumen?'; return; } marken.raeumeAb(); wuerfel.neu(); werkzeug(); });
      return W.replaceChildren(Object.assign(knopf('Token auflegen', null, () => marken.token()), { className: 'haupt' }), knopf('Counter auf mich', null, marken.menueSpieler), knopf('Tokens enttappen', null, marken.enttappe), knopf('Rückgängig', null, marken.zurueck), weg, vorschauknopf(), knopf('Tastenkürzel', null, marken.hilfe), el('span', { className: 'hinweis', textContent: 'Tippe eine Karte oder ein Token an, um Counter aufzulegen. Schneller geht es mit der Maus darüber und einer Taste: T tappen, + Counter, K Kopie.' }));
    }
    const teil = [knopf('1. Feld', S.eigen === 'ecken', neu(() => S.eigen = 'ecken')), knopf('2. Zonen', S.eigen === 'zonen', neu(() => S.eigen = 'zonen')), knopf('3. Karten', S.eigen === 'karten', neu(() => S.eigen = 'karten')), el('span', { className: 'abstand' })];
    if (S.eigen === 'ecken') {
      const c = el('input', { type: 'checkbox', checked: S.auto, onchange: e => { S.auto = e.target.checked; merke('auto', S.auto); werkzeug(); } });
      teil.push(knopf('Ohne Matte', !ich.matte, neu(() => { S.auto = false; merke('auto', false); feldart(false); })), knopf('Mit Matte', ich.matte, neu(() => { S.auto = true; merke('auto', true); feldart(true); })));
      teil.push(knopf('⟲ Bild drehen', null, () => dreheBild(-1)), knopf('Bild drehen ⟳', null, () => dreheBild(1)));
      if (!ich.matte) teil.push(knopf('Feld −1°', null, () => winkel(-1)), knopf('Feld +1°', null, () => winkel(1)), knopf('Ganzes Bild', null, () => { ich.ecken = gedreht(GANZES_BILD, ich.dreh); neuerMassstab(); melde(); werkzeug(); }),
        el('span', { className: 'hinweis', textContent: 'Dreh das Bild, bis es so liegt, wie du am Tisch sitzt. Zieh dann Ecken und Kanten auf dein Spielfeld. Der Punkt in der Mitte verschiebt das ganze Feld.' }));
      else teil.push(el('label', {}, c, 'Eckmarker suchen'), el('span', { id: 'markerinfo', textContent: S.auto ? `${S.gefunden} von 4 gefunden` : 'Ziehe die gelben Punkte auf die Ecken der Matte.' }));
    } else if (S.eigen === 'karten') {
      teil.push(el('span', { id: 'karteninfo' }), knopf('Kamera verrutscht', null, neuAusrichten), knopf('Leeres Feld merken', null, leerMerken), ...(ich.matte ? [] : [knopf('Karte neu messen', null, () => { ich.gemessen = false; karteninfo(); })]), ...(probe || EINGEBETTET ? [] : [knopf(deck ? `Deck: ${deck.name}` : 'Deck wählen', null, () => zeigeDeck())]));
    } else {
      const z = ich.zonen[S.wahl], v = el('select', { ariaLabel: 'Vorlage', onchange: neu.call(null, () => { }) });
      v.append(el('option', { textContent: 'Vorlage laden …', value: '' }), el('option', { textContent: 'Commander', value: 'commander' }), el('option', { textContent: 'Standard', value: 'standard' }));
      v.onchange = () => { if (v.value) { S.anpassen = null; delete erledigt[zk('weg')]; merke('erledigt', erledigt); ich.zonen = ich.matte ? kopie(VORLAGEN[v.value]) : passendeZonen(v.value, ich.mass); S.wahl = -1; planStand = ''; melde(); werkzeug(); } };
      teil.push(Object.assign(knopf('An Karten anpassen', !!S.anpassen, neu(() => { if (S.anpassen) S.anpassen = null; else anpassenAn(); })), { title: 'Legt die Zonen um die Karten, die auf deinem Tisch liegen' }));
      if (S.vorZonen) teil.push(knopf('Vorherige Zonen', null, neu(() => { [ich.zonen, S.vorZonen] = [S.vorZonen, null]; S.wahl = -1; zonenHand(); melde(); })));
      if (z) {
        const alt = z.name, n = el('input', { value: z.name, maxLength: 40, ariaLabel: 'Name der Zone', oninput: e => { z.name = e.target.value; zoneWeg(alt); melde(); } });
        const t = el('select', { ariaLabel: 'Platz tauschen', onchange: neu(() => { const a = ich.zonen[+t.value]; if (a) { tausche(z, a); zonenHand(); melde(); } }) }, el('option', { textContent: 'Platz tauschen mit …', value: '' }), ...ich.zonen.map((a, i) => a !== z && el('option', { textContent: a.name, value: i })).filter(Boolean));
        const a = el('select', { ariaLabel: 'Darstellung', onchange: e => { z.art = e.target.value; melde(); } }, el('option', { value: 'feld', textContent: 'Großes Feld', selected: z.art === 'feld' }), el('option', { value: 'stapel', textContent: 'Kleiner Stapel', selected: z.art !== 'feld' }));
        const s = el('input', { type: 'checkbox', checked: !z.aus, onchange: e => { z.aus = !e.target.checked; melde(); } });
        teil.push(n, t, a, el('label', {}, s, 'Gegner sieht sie'), knopf('Löschen', null, neu(() => { zoneWeg(z.name); ich.zonen.splice(S.wahl, 1); S.wahl = -1; melde(); })));
      }
      const klein = ich.gemessen && ich.zonen.some(z => z.w * ich.mass.b < 62 || z.h * ich.mass.h < 86);
      hinweis = S.anpassen ? el('span', { id: 'anpassinfo', className: 'hinweis', textContent: anpassinfo() }) : el('span', { className: 'hinweis', textContent: `${klein ? 'Einige Zonen sind kleiner als eine Karte. ' : ''}Zieh eine Zone an ihrer Fläche, um sie zu verschieben. An den Punkten an Ecken und Kanten änderst du ihre Größe.` });
      teil.push(knopf('Neue Zone', null, neu(() => { zonenHand(); const w = Math.min(0.5, 72 / ich.mass.b), h = Math.min(0.9, 97 / ich.mass.h); ich.zonen.push({ name: 'Neue Zone', art: 'stapel', x: 0.5 - w / 2, y: 0.5 - h / 2, w, h }); S.wahl = ich.zonen.length - 1; melde(); })), v, hinweis);
    }
    W.replaceChildren(...teil); karteninfo();
  }
  const reiter = () => {
    for (const b of $('reiter').children) b.setAttribute('aria-current', S.decks ? b.dataset.sicht === 'decks' : b.dataset.sicht === S.sicht && !!b.dataset.eigen === (S.sicht === 'eigen' && S.eigen === 'marken'));
    if (!S.decks && !$('decksicht').hidden) Decks.verlasse(); $('decksicht').hidden = !S.decks; $('mitte').classList.toggle('decks', S.decks); planStand = ''; werkzeug();
  };
  $('reiter').onclick = e => {
    const d = e.target.closest('button')?.dataset; if (!d) return; if (d.sicht === 'decks') return zeigeDeck();
    S.decks = false; S.sicht = d.sicht; if (d.eigen) S.eigen = d.eigen; else if (S.sicht === 'eigen' && S.eigen === 'marken') S.eigen = 'karten'; reiter();
  };

  /* Zonen an die liegenden Karten anpassen, siehe zonenlage.js */
  // Solange der Modus an ist, folgen die Zonen den Karten. Er endet, sobald man selbst eine Zone zieht oder die Einrichtung verlässt.
  Object.assign(S, { anpassen: null, vorZonen: null, viele: false }); // viele: Es lagen schon Karten, als der Tisch gelernt wurde
  const zonenHand = () => { S.anpassen = null; zonenEigen(); }; // von Hand geändert: der Modus endet
  const zoneWeg = n => { if (VORLAGEN[ich.modus].some(z => z.name === n)) erledigt[zk('weg')] = [...new Set([...(erledigt[zk('weg')] || []), n])]; zonenHand(); }; // gelöscht oder umbenannt: kommt beim Anpassen nicht zurück
  function anpassenAn() {
    const v = video.eigen; S.wahl = -1; if (v.readyState < 2) return notiz('Erst die Kamera verbinden');
    if (!er.bereit) { S.viele = true; er.lerneUmKarten(v, ich.ecken, ich.mass); leerSichern(); } // Karten dürfen schon liegen, der Tisch wird um sie herum gelernt
    S.vorZonen = kopie(ich.zonen); S.anpassen = { basis: kopie(ich.zonen), zuletzt: null, gelegt: null, ohnePlatz: [] };
  }
  function anpassinfo() {
    const a = S.anpassen; if (video.eigen.readyState < 2) return 'Erst die Kamera verbinden.';
    if (!ich.matte && !ich.gemessen) return 'Die Kartengröße wird gemessen. Dauert das länger, leg eine Karte frei hin, sodass sie keine andere berührt.';
    if (!a.gelegt) return 'Leg deine Karten so hin, wie du spielst. Die Zonen richten sich danach.';
    return `Die Zonen folgen deinen Karten. Ziehst du selbst an einer Zone, bleiben alle so liegen.${a.ohnePlatz.length ? ` Kein Platz mehr für: ${a.ohnePlatz.join(', ')}.` : ''}`;
  }
  function passeAn() {
    const a = S.anpassen; if (!a) return; if (S.sicht === 'eigen' && S.eigen !== 'marken') a.weg = 0; else { a.weg ||= Date.now(); if (!deck || a.benannt || Date.now() - a.weg > 20000) { S.anpassen = null; return; } } // direkt nach der Deckwahl fehlen die Kartennamen noch: kurz weiter anpassen
    if ($('anpassinfo')) $('anpassinfo').textContent = anpassinfo(); if (!er.bereit || !ich.matte && !ich.gemessen) return;
    const typ = n => er.vorlagen.find(v => v.typ && v.name === n)?.typ || (LAND.test(n || '') ? 'Basic Land' : '');
    const karten = er.spuren.filter(s => !s.fehlt).map(s => { const q = s.umriss || s.q, xs = q.map(p => p[0]), ys = q.map(p => p[1]); return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), typ: typ(s.name), verdeckt: !!s.verdeckt }; })
      .concat(er.rest.filter(r => r[2] > 50 && r[3] > 50).map(([x, y, w, h]) => ({ x0: x, y0: y, x1: x + w, y1: y + h, typ: '', verdeckt: false })));
    // Erst anpassen, wenn zwei Durchgänge dasselbe zeigen, und nur, wenn sich seither wirklich etwas bewegt hat
    const gleich = (p, q) => p && p.length === q.length && q.every(k => p.some(b => b.typ === k.typ && b.verdeckt === k.verdeckt && ['x0', 'y0', 'x1', 'y1'].every(e => Math.abs(b[e] - k[e]) < 7)));
    const ruhig = gleich(a.zuletzt, karten); a.zuletzt = karten; a.benannt = ruhig && gleich(a.gelegt, karten) && karten.every(k => k.typ || k.verdeckt); if (!ruhig || gleich(a.gelegt, karten)) return;
    const da = a.basis.map(z => z.name), r = Zonenlage.anpassen({ karten, zonen: a.basis, mass: ich.mass, vorlage: VORLAGEN[ich.modus], ohne: (erledigt[zk('weg')] || []).filter(n => !da.includes(n)) }); if (!r) return;
    zonenEigen(); a.gelegt = karten; a.ohnePlatz = r.ohnePlatz; ich.zonen = r.zonen; S.wahl = -1; planStand = ''; melde(); if (S.eigen === 'zonen') werkzeug();
  }
  const tausche = (z, a) => { for (const k of ['x', 'y', 'w', 'h']) [z[k], a[k]] = [a[k], z[k]]; };

  // Nach jeder Änderung am Feld stimmen Leerbild und Kartengröße nicht mehr.
  // Ist beides schon bekannt, bleibt es beim Nachziehen der Ecken erhalten: Maße aus dem alten Feld übertragen, Tisch um die Karten herum neu lernen.
  function feldGezogen() {
    const v = video.eigen; if (ich.matte || !ich.gemessen || !er.bereit || !er.ecken || v.readyState < 2) return neuerMassstab();
    const T = homographie(er.ecken, [[0, 0], [ich.mass.b, 0], [ich.mass.b, ich.mass.h], [0, ich.mass.h]]), q = ich.ecken.map(p => abbilden(T, ...p)), l = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]);
    ich.mass = { b: zahl(Math.round((l(0, 1) + l(2, 3)) / 2), 150, 3000, ich.mass.b), h: zahl(Math.round((l(1, 2) + l(3, 0)) / 2), 100, 3000, ich.mass.h) };
    er.lerneUmKarten(v, ich.ecken, ich.mass); if (!erledigt[zk('eigen')]) ich.zonen = passendeZonen(ich.modus, ich.mass); leerSichern(); planStand = '';
  }
  // Nach einem Stoß gegen die Kamera: Feld nachziehen, Karten bleiben liegen.
  function feldNachziehen(ecken) { ich.ecken = ecken; er.vorher = null; er.gestoert = 0; er.merkbild = null; leerSichern(); planStand = ''; notiz('Kamera verrutscht, Feld nachgezogen'); melde(); }
  function neuAusrichten() {
    const v = video.eigen; if (v.readyState < 2) return; if (!er.bereit) return notiz('Merke zuerst das leere Feld');
    const e = er.versatz(er.klein(er.hole(v, ich.ecken, ich.mass)), false); if (e) return feldNachziehen(e);
    if (er.letzterVersatz && er.letzterVersatz.treffer >= 16 && er.letzterVersatz.bewegt < 4 && !er.gestoert) return notiz('Das Feld sitzt noch richtig');
    er.lerneUmKarten(v, ich.ecken, ich.mass); leerSichern(); planStand = ''; karteninfo(); notiz('Tisch neu gelernt. Sitzt der Rahmen nicht, zieh unter „1. Feld“ die Ecken nach');
  }
  function neuerMassstab() { er.leer = null; er.spuren = []; er.rest = []; if (!ich.matte) ich.gemessen = false; formatSchaetzen(); planStand = ''; }
  function formatSchaetzen() { // Seitenverhältnis des Felds aus dem Kamerabild
    const v = video.eigen; if (ich.matte || ich.gemessen || !v.videoWidth) return false;
    const q = ich.ecken.map(([x, y]) => [x * v.videoWidth, y * v.videoHeight]), l = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]);
    const h = zahl(Math.round(TISCH.b * (l(1, 2) + l(3, 0)) / (l(0, 1) + l(2, 3))), 150, 2000, TISCH.h); if (Math.abs(h - ich.mass.h) <= 1 && ich.mass.b === TISCH.b) return false;
    ich.mass = { b: TISCH.b, h }; er.leer = null; return true;
  }
  function dreheBild(r) {
    ich.dreh = (ich.dreh + r + 4) % 4; if (!ich.matte || !S.auto) ich.ecken = gedreht(ich.ecken, (r + 4) % 4);
    neuerMassstab(); melde(); werkzeug();
  }
  function bildlage(v) { // Hochkant ankommendes Bild quer legen; dreht sich das Handy, von vorn anfangen
    const hoch = v.videoHeight > v.videoWidth; if (ich.hoch === hoch) return;
    if (ich.hoch !== null || hoch) { ich.dreh = hoch ? 1 : 0; if (!ich.matte) ich.ecken = gedreht(GANZES_BILD, ich.dreh); neuerMassstab(); }
    ich.hoch = hoch; melde(); werkzeug();
  }

  /* Eckmarker suchen */
  function feldart(matte) {
    if (ich.matte === matte) return; merke(zk(ich.matte ? 'zonen-matte' : 'zonen-tisch'), ich.zonen);
    ich.matte = matte; ich.zonen = lies(zk(matte ? 'zonen-matte' : 'zonen-tisch'), kopie(VORLAGEN[ich.modus])); S.wahl = -1; er.leer = null; er.spuren = [];
    if (matte) ich.mass = { b: MATTE.b, h: MATTE.h }; else { ich.mass = { ...TISCH }; ich.gemessen = false; ich.ecken = gedreht(GANZES_BILD, ich.dreh); formatSchaetzen(); }
    planStand = ''; melde(); werkzeug();
  }
  const detektor = new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12', maxHammingDistance: 4 }), suchbild = document.createElement('canvas'), sc = suchbild.getContext('2d', { willReadFrequently: true });
  let suchNr = 0;
  setInterval(() => {
    const v = video.eigen; if (!S.auto || ziehen || v.readyState < 2 || !ich.matte && ich.gemessen && suchNr++ % 8) return; // ohne Matte nur ab und zu nach Markern sehen
    suchbild.width = Math.min(1440, v.videoWidth); suchbild.height = Math.round(suchbild.width * v.videoHeight / v.videoWidth);
    sc.drawImage(v, 0, 0, suchbild.width, suchbild.height);
    let m = []; try { m = detektor.detect(sc.getImageData(0, 0, suchbild.width, suchbild.height)); } catch { }
    // Mitte über den Diagonalenschnitt, damit sie auch bei schräger Kamera stimmt
    const mitte = ([a, b, c, d]) => { const n = (a.x - c.x) * (b.y - d.y) - (a.y - c.y) * (b.x - d.x), p = a.x * c.y - a.y * c.x, q = b.x * d.y - b.y * d.x; return [(p * (b.x - d.x) - (a.x - c.x) * q) / n / suchbild.width, (p * (b.y - d.y) - (a.y - c.y) * q) / n / suchbild.height]; };
    const f = MARKER_IDS.map(id => m.find(k => k.id === id)); S.gefunden = f.filter(Boolean).length;
    if ($('markerinfo')) $('markerinfo').textContent = `${S.gefunden} von 4 gefunden`;
    if (S.gefunden < 4) return;
    const n = markerZuEcken(f.map(k => mitte(k.corners))); if (!n || !istKonvex(n)) return;
    if (!ich.matte) { feldart(true); notiz('Gedruckte Matte erkannt'); }
    if (Math.max(...n.flatMap((q, i) => [Math.abs(q[0] - ich.ecken[i][0]), Math.abs(q[1] - ich.ecken[i][1])])) > 0.002) { ich.ecken = n; melde(); }
  }, 1200);

  /* Karten erkennen */
  const er = new Erkenner(), erGegner = probe && new Erkenner(), probebild = probe && document.createElement('video'); let funde = '', letzteKarten = '', meinLetztes = '', deckNr = 0, gefragt = null;
  const gelernte = []; // von Hand benannte Karten; d nennt das Deck, zu dem sie gehören
  for (const g of lies('gelernt2', [])) if (!probe && (g.img === null || BILD_OK.test(g.img))) gelernte.push({ name: g.name, img: g.img, m: Uint8Array.from(atob(g.m), c => c.charCodeAt(0)), gelernt: true, d: g.d });
  const passendGelernt = () => gelernte.filter(v => !v.d || v.d === deck?.id);
  er.vorlagen = passendGelernt();
  function karteninfo() {
    const i = $('karteninfo'); if (!i) return;
    i.textContent = video.eigen.readyState < 2 ? 'Erst die Kamera verbinden.' : er.gestoert > 8 ? 'Das Bild passt nicht mehr zum leeren Feld. Vermutlich hat sich die Kamera bewegt. Lass die Karten liegen und tippe auf „Kamera verrutscht“.' : !er.bereit ? 'Räum das Feld leer und tippe auf „Leeres Feld merken“.' : !ich.matte && !ich.gemessen ? 'Leg jetzt eine einzelne Karte aufs leere Feld.' : !er.vorlagen.length ? (EINGEBETTET ? 'Leg Karten hin, tippe sie an und benenne sie. Danach werden sie erkannt.' : deck ? $('deckinfo').textContent : 'Wähle dein Deck, damit Karten erkannt werden.') : `${er.spuren.filter(s => s.name).length} von ${er.spuren.length} Karten erkannt${er.rest.length ? `, ${er.rest.length === 1 ? 'eine Stelle ist' : er.rest.length + ' Stellen sind'} noch unklar` : ''}. Falsch oder offen? Karte antippen.`;
  }
  // Das leere Feld übersteht ein Neuladen der Seite, damit der Tisch mitten im Spiel nicht geräumt werden muss.
  const leerSichern = () => { if (!probe && er.leer) { let t = ''; for (let i = 0; i < er.leer.length; i += 8192) t += String.fromCharCode(...er.leer.subarray(i, i + 8192)); merke('leer', { code, ecken: ich.ecken, mass: er.leerMass, d: btoa(t) }); } };
  function leerLaden() { const a = lies('leer', null); if (a?.code === code && ich.gemessen && JSON.stringify(a.ecken) === JSON.stringify(ich.ecken)) try { er.leer = Uint8Array.from(atob(a.d), c => c.charCodeAt(0)); er.leerMass = a.mass; } catch { er.leer = null; } }
  leerLaden();
  function leerMerken() { if (video.eigen.readyState < 2) return; S.viele = false; er.merkeLeer(video.eigen, ich.ecken, ich.mass); leerSichern(); planStand = ''; karteninfo(); anleitung(); }
  // Ausgeblendete Zonen verlassen das Gerät nicht als Kartendaten.
  const beruehrt = (z, k, m) => { const [u, v] = halbe(k, m); return k.x + u > z.x && k.x - u < z.x + z.w && k.y + v > z.y && k.y - v < z.y + z.h; };
  const packe = (e, p) => {
    const m = p.mass, zu = (x, y) => p.zonen.some(z => z.aus && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h), r3 = n => Math.round(n * 1000) / 1000;
    const k = e.spuren.map(s => ({ id: s.id, name: s.name || '', img: s.img, getappt: !!s.getappt, x: r3(s.x / m.b), y: r3(s.y / m.h), w: Math.round(s.w * 50) / 50, lage: s.lage, ...(p === ich && { m: marken.counter(s.id) }) })).concat(p === ich ? marken.tokens() : []).filter(s => { const i = zoneVon(p.zonen, s, m, e.zonenMerker ||= new Map()); return !zu(s.x, s.y) && !(p.zonen[i]?.aus && beruehrt(p.zonen[i], s, m)); });
    const r = e.rest.map(q => [r3(q[0] / m.b), r3(q[1] / m.h), r3(q[2] / m.b), r3(q[3] / m.h)]).filter(q => !zu(q[0] + q[2] / 2, q[1] + q[3] / 2));
    return { t: 'karten', k, r, m: p === ich ? marken.spieler() : [] };
  };
  function verschicke() { // Karten, Tokens und Counter ans Gegenüber, sobald sich etwas geändert hat
    const d = packe(er, ich), s = JSON.stringify(d); schickeFotos(er, d, (id, u) => { netz?.daten({ t: 'foto', id, u }); meineFotos.set(id, u); meinStand++; if (solo) nimmFoto(2, id, u); });
    if (s !== meinLetztes) { meinLetztes = s; meineKarten = pruefeKarten(d).karten; if (probe) for (const k of meineKarten) k.img ||= d.k.find(q => q.id === k.id)?.img; /* erfundene Karten sind keine Scryfall-Bilder */ meinStand++; }
    if (s !== letzteKarten) { letzteKarten = s; netz?.daten(d); if (solo) nimm(2, { karten: d.k, rest: d.r, marken: d.m }); }
  }
  /* Friedhof: jeder Tisch führt die Liste für seinen eigenen und schickt sie allen Mitspielern, siehe friedhof.js */
  let bereitF = false, fremdeFriedhoefe = {}, zaehltext = null, zaehle = null, friedhofAlt = '';
  const kopien = n => { if (!deck?.text) return Infinity; if (zaehltext !== deck.text) { zaehltext = deck.text; zaehle = Friedhof.zaehler(zaehltext); } return zaehle(n); };
  const friedhofZeigen = () => ich.zonen.some(z => Friedhof.istZone(z) && !z.aus), friedhofDaten = () => friedhofZeigen() ? ablage.daten() : { liste: [], raus: [] }; // eine ausgeblendete Zone bleibt privat
  const sendeFriedhof = () => { const d = friedhofDaten(), s = JSON.stringify(d); if (s === friedhofAlt) return; friedhofAlt = s; netz?.daten({ t: 'friedhof', d }); };
  const ablage = new Friedhof.Ablage({ kopien, foto: k => er.foto(k.spur), meldung: notiz, geaendert: () => { if (!bereitF) return; merke(`friedhof-${code}-${platz}`, ablage.daten()); sendeFriedhof(); friedhofFenster.neu(); } });
  const ablageGegner = probe && new Friedhof.Ablage({ foto: k => erGegner.foto(k.spur), geaendert: () => { if (bereitF) friedhofFenster.neu(); } });
  const friedhofFenster = Friedhof.fenster({ ablage, namen: () => [...new Set(er.vorlagen.map(v => v.name))].sort(), suche: async n => { const v = er.vorlagen.find(v => v.name.toLowerCase() === n.toLowerCase()); if (v || EINGEBETTET || probe) return v || null; const k = await sucheKarte(n); return k && seiten(k)[0]; } });
  const friedhofVon = p => p === platz || solo ? { eigen: true, titel: () => 'Dein Friedhof', daten: () => ablage.daten() } : { eigen: false, titel: () => `Friedhof von ${nameVon(p)}`, daten: () => ablageGegner && p === 2 ? ablageGegner.daten() : fremdeFriedhoefe[p] || { liste: [], raus: [] } };
  const oeffneFriedhof = p => friedhofFenster.oeffne(friedhofVon(p));
  const friedhofSchild = (wo, p, x, y) => { const q = friedhofVon(p), n = q.daten().liste.length; if (!n) return; const e = Friedhof.schild(n, q.titel(), () => oeffneFriedhof(p)); e.style.left = x + 'px'; e.style.top = y + 'px'; wo.append(e); };
  function pruefeFriedhof(a, e, p) {
    const m = p.mass, hier = (x, y, s) => { const i = s ? zoneVon(p.zonen, s, m, e.zonenMerker ||= new Map()) : p.zonen.findIndex(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h); return i >= 0 && Friedhof.istZone(p.zonen[i]); };
    if (!p.zonen.some(Friedhof.istZone)) return;
    a.pruefe(e.spuren.map(s => ({ id: s.id, ebene: s.ebene, name: s.name || '', img: s.img, x: s.x, y: s.y, da: !s.fehlt, fest: !!s.fest, verdeckt: !!s.verdeckt || s.name === 'Verdeckte Karte', spur: s, hier: hier(0, 0, { id: s.id, x: s.x / m.b, y: s.y / m.h, w: s.w }) })),
      e.rest.some(q => hier((q[0] + q[2] / 2) / m.b, (q[1] + q[3] / 2) / m.h)));
  }
  bereitF = true; { const alt = lies(`friedhof-${code}-${platz}`, null); if (alt) ablage.lade(alt); }
  const wuerfel = new Wuerfel.Suche; let wuerfelzeit = 0; // echte Würfel auf Karten, siehe wuerfel.js
  marken = Marken.neu({ er, ich, online: !EINGEBETTET, notiz, lies: () => lies(`marken-${code}-${platz}`, null), merke: m => merke(`marken-${code}-${platz}`, m), geaendert: () => verschicke(), korrigiere: s => frageKarte(s),
    zeigeGegner: n => { netz?.daten({ t: 'karte', name: n }); notiz(`${viele() ? 'Allen' : 'Dem Gegner'} gezeigt: ${n}`); }, spielerNeu: () => anzeigen(), keinWuerfel: id => wuerfel.vergiss(er, id), wahlNeu: () => { meinStand++; }, unter: () => { const u = unterZeiger(fokus.maus()); return u && { id: u.id, p: u.p, fremd: u.p !== platz }; }, fremde: z => karteVon(z) });
  const nimm = (p, d) => { const q = mit[p], neu = JSON.stringify(d.marken) !== JSON.stringify(q.marken); q.marken = d.marken; q.karten = d.karten; q.rest = d.rest; q.stand = (q.stand || 0) + 1; if (neu) anzeigen(); };
  const FOTO_OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,40000}$/, gesendet = new Set(); // je Karte und Lage ein Foto
  const nimmFoto = (p, id, u) => { const fotos = fotosVon[p]; if (Number.isInteger(id) && FOTO_OK.test(u) && (fotos.has(id) || fotos.size < 60)) { fotos.set(id, u); if (mit[p]) mit[p].stand = (mit[p].stand || 0) + 1; } };
  function schickeFotos(e, d, an) { for (const k of d.k) if (!k.name) { const s = e.spuren.find(q => q.id === k.id), nr = `${s.id}:${s.ebene}`; if (gesendet.has(nr) || s.fehlt) continue; gesendet.add(nr); an(s.id, e.foto(s)); } }
  function pruefen() {
    if (ziehen) return;
    const v = video.eigen;
    if (v.readyState >= 2) {
      bildlage(v);
      if (!ich.matte && !ich.gemessen) { if (formatSchaetzen()) { planStand = ''; melde(); } if (er.bereit) { const m = er.messe(v, ich.ecken, ich.mass, S.viele); if (m) { S.viele = false; ich.mass = m; ich.gemessen = true; leerSichern(); if (!erledigt[zk('eigen')]) ich.zonen = passendeZonen(ich.modus, m); notiz('Kartengröße gemessen'); melde(); planStand = ''; } } }
      else if (er.bereit && er.suche(v, ich.ecken, ich.mass)) { const t = performance.now(); for (const [id, l] of wuerfel.pruefe(er, v)) marken.wuerfel(id, l); wuerfelzeit = performance.now() - t; marken.abgleich(); verschicke(); if (S.anpassen) ablage.neustart(); else pruefeFriedhof(ablage, er, ich); funde = JSON.stringify([er.spuren.map(q => [q.id, q.name, q.versuche > 5, (q.umriss || q.q).map(a => a.map(n => Math.round(n / 2)))]), er.rest.map(r => r.map(n => Math.round(n / 8)))]); }
      if (er.stoss && !(ich.matte && S.auto)) { const e = er.stoss; er.stoss = null; feldNachziehen(e); }
      passeAn(); karteninfo();
    }
    anleitung();
    const einr = !er.bereit ? 0 : er.vorlagen.length ? 2 : 1; if (ich.einr !== einr) { ich.einr = einr; melde(); }
    if (probe && mit[2] && probebild.readyState >= 2 && erGegner.bereit && erGegner.suche(probebild, mit[2].ecken, mit[2].mass)) { const d = packe(erGegner, mit[2]); schickeFotos(erGegner, d, (id, u) => nimmFoto(2, id, u)); pruefeFriedhof(ablageGegner, erGegner, mit[2]); nimm(2, { karten: d.k, rest: d.r }); }
  }
  // Nächster Durchgang erst nach einer Pause: schnelle Rechner folgen einer getappten Karte sofort, langsame bleiben bedienbar.
  setTimeout(function weiter() { const t = performance.now(); try { pruefen(); } finally { rechenzeit = performance.now() - t; setTimeout(weiter, Math.min(1500, Math.max(300, (performance.now() - t) * 1.5))); } }, 500);
  const ausschnitt = new Bild($('kartenausschnitt'));
  const deckDa = () => er.vorlagen.some(v => !v.gelernt);
  // Ohne Deckliste zuerst die Liste anbieten, damit niemand sein Deck Karte für Karte zuordnet.
  function frageKarte(s) {
    gefragt = s; if (!probe && !EINGEBETTET && !deckDa()) return zeigeDeck(true);
    benenne();
  }
  function zeigeDeck(einzeln) {
    S.decks = true; $('decksicht').hidden = false;
    Decks.oeffne($('decksicht'), { quellen: { video: () => video.eigen.readyState >= 2 ? video.eigen.srcObject : null, kamera: scankamera }, modus: () => ich.modus, aktiv: () => deck?.id, ...(probe ? {} : { gewaehlt: 'Im Spiel', waehle: d => { deckFest = true; nimmDeck(d); if (hilfeAn && SCHRITTE.some(s => !s.fertig())) zeige('karten'); } }), geaendert: d => { if (d && d.id === deck?.id) nimmDeck(d); } }, einzeln); reiter();
  }
  // Deck wechseln: Karten des vorigen Decks vergessen. Nur umbenannt oder dasselbe Deck: alles bleibt, wie es ist.
  function nimmDeck(d) {
    const erstes = !deck, anderes = d.id !== deck?.id, laden = anderes || d.text !== deck.text || !deckDa(); deck = d; Decks.benutzt(d); sichern();
    if (anderes) { ablage.leere(); if (erstes) ablage.warteLeer = false; /* der Friedhof liegt vielleicht schon da */ er.spuren = []; er.fort = []; er.rest = []; planStand = ''; notiz(`Deck: ${d.name}`); }
    if (laden) deckLaden(d.text); werkzeug(); anleitung();
  }
  function benenne() {
    const s = gefragt; $('welche').value = s.name || ''; $('welcheinfo').textContent = ''; $('decknamen').replaceChildren(...[...new Set(er.vorlagen.map(v => v.name))].sort().map(value => el('option', { value })));
    zeigeAusschnitt(); if (!$('kartendialog').open) $('kartendialog').showModal();
  }
  function zeigeAusschnitt() {
    const q = gefragt.q.map(([x, y]) => abbilden(eckenZuH(ich.ecken), x / ich.mass.b, y / ich.mass.h));
    ausschnitt.zeichne(video.eigen, eckenZuH(q), [{ r: [0, 0, 1, 1], d: [0, 0, 252, 352] }], { scharf: 0.7 });
  }
  $('kartedrehen').onclick = () => { er.setze(gefragt, kopfueber(gefragt.q)); er.aussehen(gefragt); zeigeAusschnitt(); };
  $('nureine').onclick = () => { S.decks = false; reiter(); benenne(); };
  function lerne(name, img, vorlage) {
    const m = er.lerne(gefragt, name, img, vorlage), d = img ? deck?.id : undefined; gelernte.push(Object.assign(er.vorlagen.at(-1), { d })); merke('gelernt2', [...lies('gelernt2', []), ...(probe || (img && !BILD_OK.test(img)) ? [] : [{ name, img, d, m: btoa(String.fromCharCode(...m)) }])].slice(-300)); planStand = ''; funde += '.'; $('kartendialog').close();
  }
  $('kartenform').onsubmit = async e => {
    e.preventDefault(); const n = $('welche').value.trim(); if (!n) return; const v = er.vorlagen.find(v => !v.gelernt && v.name.toLowerCase() === n.toLowerCase()) || er.vorlagen.find(v => v.name.toLowerCase() === n.toLowerCase()); if (v) return lerne(v.name, v.img, v.gelernt ? null : v.m);
    if (EINGEBETTET) return lerne(n, $('kartenausschnitt').toDataURL('image/jpeg', 0.85)); // ohne Scryfall: eigener Ausschnitt als Bild
    $('welcheinfo').textContent = 'Suche …'; let k = null; try { k = await sucheKarte(n); } catch { } if (!k) return $('welcheinfo').textContent = 'Diese Karte habe ich nicht gefunden.'; const s = seiten(k)[0]; let m = null; try { m = (await ladeVorlage(s)).m; } catch { } lerne(s.name, s.img, m);
  };
  $('verdeckt').onclick = () => lerne('Verdeckte Karte', null); $('kartenzu').onclick = () => $('kartendialog').close();
  async function deckLaden(text) {
    const nr = ++deckNr; er.vorlagen = passendGelernt(); $('deckinfo').textContent = 'Karten werden geladen …';
    try { await ladeDeck(text, { neu: v => { if (nr === deckNr) er.vorlagen.push(v); }, symbole: (s, l) => { er.symbole = s; er.laender = l || {}; }, fehlend: n => { if (nr === deckNr) notiz(`Nicht gefunden: ${n.join(', ')}`); }, stand: s => { if (nr === deckNr) $('deckinfo').textContent = s; }, abbruch: () => nr !== deckNr }); } catch { $('deckinfo').textContent = 'Scryfall ist gerade nicht erreichbar. Bitte später noch einmal laden.'; }
  }
  if (probe || EINGEBETTET) deck = null; else if (deck) { Decks.benutzt(deck); deckLaden(deck.text); }
  if (solo && EINGEBETTET) fetch('testdeck.json').then(a => a.ok ? a.json() : []).then(async l => { // mitgeliefertes Testdeck
    for (const k of l) try { er.vorlagen.push(await ladeVorlage({ name: k.name, img: k.img, klein: k.img })); } catch { }
    karteninfo();
  }).catch(() => { });

  /* Spielstand */
  // Lebenspunkte: Änderungen kurz sammeln, sichtbar machen und zusammengefasst in den Verlauf schreiben
  const gezeigt = { [platz]: ich.leben }, wandel = {}, spieler = p => p === platz ? ich : mit[p];
  function fuehle(wer, p) {
    if (!p) return; const alt = gezeigt[wer]; gezeigt[wer] = p.leben; if (alt === undefined || alt === p.leben) return;
    const w = wandel[wer] ||= { von: alt }; clearTimeout(w.uhr);
    w.uhr = setTimeout(() => { delete wandel[wer]; const q = spieler(wer); if (q && q.leben !== w.von) notiz(`${q.name}: ${w.von} → ${q.leben} Leben`); anzeigen(); }, 2200);
  }
  const vergiss = wer => { clearTimeout(wandel[wer]?.uhr); delete wandel[wer]; delete gezeigt[wer]; }; // Neustart ist keine Änderung
  const lebenTeile = (wer, p) => { const w = wandel[wer], d = w ? p.leben - w.von : 0; return [el('output', { className: d < 0 ? 'runter' : d > 0 ? 'hoch' : '', textContent: p ? p.leben : '–' }), ...(d ? [el('i', { className: `wandel ${d < 0 ? 'runter' : 'hoch'}`, textContent: `${d < 0 ? '−' : '+'}${Math.abs(d)}` })] : [])]; };
  const amZug = () => zug.platz === platz, dranname = () => nameVon(zug.platz), gegnername = () => nameVon(blick);
  function anzeigen() {
    if (platz === 1 || runde.nr) namen[platz] = ich.name; fuehle(platz, ich); if (!solo) for (const p of andere()) fuehle(p, mit[p]);
    $('pgegner').hidden = solo || viele(); $('mitspieler').hidden = solo || !viele(); if (rund()) zeigeSchilder(); if (viele()) zeigeMitspieler();
    const bau = (wo, p, eigen) => {
      const wer = eigen ? platz : blick;
      wo.className = `spieler ${eigen ? '' : 'gegner'} ${amZug() === eigen ? 'dran' : ''}`;
      const aendere = (k, d, von) => () => { if (von) ich.kommandeur[von - 1] = Math.max(0, ich.kommandeur[von - 1] + d); else ich[k] = k === 'leben' ? ich[k] + d : Math.max(0, ich[k] + d); melde(); anzeigen(); };
      const kn = (k, d, n, von) => { const b = knopf((d > 0 ? '+' : '−') + (Math.abs(d) > 1 ? Math.abs(d) : ''), null, aendere(k, d, von)); b.ariaLabel = `${n} ${Math.abs(d) > 1 ? `um ${Math.abs(d)} ` : ''}${d > 0 ? 'erhöhen' : 'senken'}`; return b; };
      const o = el('div', { className: 'lebenszahl' }, ...lebenTeile(wer, p)), stumm = !solo && !probe && lage.tisch && (eigen ? !ton : hoert[blick] === false);
      // Kommandeurschaden zählt je Gegner einzeln
      const zeilen = [['gift', 'Gift'], ...(ich.modus !== 'commander' ? [] : andere().filter(q => eigen || q === blick).map(q => ['kommandeur', viele() ? nameVon(q) : 'Kommandeur', eigen ? q : platz]))], wert = (k, von) => von ? p.kommandeur[von - 1] : p[k];
      wo.replaceChildren(el('h3', { textContent: p ? p.name : 'Wartet auf Gegner' }), ...(stumm ? [el('p', { className: 'stumm', textContent: eigen ? 'Dein Mikrofon ist aus' : 'Mikrofon ist aus' })] : []), el('div', { className: 'leben' }, ...(eigen ? [kn('leben', -5, 'Leben'), kn('leben', -1, 'Leben'), o, kn('leben', 1, 'Leben'), kn('leben', 5, 'Leben')] : [o])),
        el('div', { className: 'neben' }, ...(p ? zeilen : []).filter(([k, , von]) => eigen || wert(k, von)).flatMap(([k, n, von], i, l) => [...(viele() && von && l[i - 1]?.[0] !== k ? [el('p', { className: 'klein', textContent: 'Kommandeurschaden von' })] : []), el('div', {}, el('span', { className: `zaehler-${k}`, textContent: n, title: n }), ...(eigen ? [kn(k, -1, n, von)] : []), el('strong', { textContent: wert(k, von) }), ...(eigen ? [kn(k, 1, n, von)] : []))])));
    };
    bau($('pgegner'), du, false); bau($('pich'), ich, true);
    for (const [wo, m] of [[$('pgegner'), du?.marken], [$('pich'), marken.spieler()]]) if (m?.length) wo.append(el('div', { className: 'spielermarken' }, ...Marken.chips(m)));
    // Mittellinie zwischen beiden Feldern: Namen und Lebenspunkte immer im Blick
    for (const [id, wer, p, dran] of [['schildgegner', blick, du, !amZug()], ['schildmein', platz, ich, amZug()]]) { $(id).replaceChildren(el('span', { textContent: p?.name || 'Gegner' }), ...lebenTeile(wer, p)); $(id).classList.toggle('dran', dran); }
    $('werdran').textContent = !du ? '' : zugtext();
    $('flaeche').classList.toggle('ichdran', amZug());
    const weg = !amZug() && viele() && !probe && lage.tisch && !da[zug.platz]; // wer gerade nicht verbunden ist, hält die Runde nicht auf
    $('zug').textContent = amZug() ? 'Zug beenden' : weg ? `Zug von ${dranname()} überspringen` : `${dranname()} ist am Zug`; $('zug').disabled = !amZug() && !weg;
    zurueckKnopf(); $('beginnt').hidden = solo || !lage.tisch && !probe || !zug.start || istRaus(platz); $('beginnt').textContent = amZug() ? `Lieber ${nameVon(naechster(platz))} beginnen lassen` : 'Lieber selbst beginnen';
    $('raus').hidden = !viele(); $('raus').textContent = istRaus(platz) ? 'Wieder mitspielen' : 'Ich bin ausgeschieden'; $('wuerfel').parentNode.after($('raus'));
    if (!probe) document.title = lage.tisch && amZug() ? '● Du bist am Zug' : 'Tafelrunde';
  }
  const zugtext = () => zug.start ? (amZug() ? 'Du beginnst' : `${dranname()} beginnt`) : amZug() ? 'Du bist am Zug' : `${dranname()} ist am Zug`;
  const lageVon = p => p !== platz && !probe && !da[p] ? mit[p] || namen[p] ? 'nicht verbunden' : 'frei' : istRaus(p) ? 'ausgeschieden' : '';
  // Namensschilder am runden Tisch: Name, Lebenspunkte und wer dran ist stehen direkt über jedem Feld
  function zeigeSchilder() {
    for (const p of [platz, ...andere()]) {
      const s = sitz(p), q = spieler(p), dran = zug.platz === p, grund = lageVon(p), gross = S.gross && p === blick, schaden = ich.modus === 'commander' && q ? Math.max(...q.kommandeur) : 0;
      s.schild.className = `schild sitz${p}${dran ? ' dran' : ''}`; s.e.classList.toggle('raus', !!grund);
      s.schild.replaceChildren(el('b', { textContent: p === platz ? ich.name === 'Du' ? 'Du' : `${ich.name} (du)` : q || namen[p] ? nameVon(p) : 'Freier Platz' }), ...(q ? [el('span', { className: 'schildleben' }, ...lebenTeile(p, q))] : []), ...(q?.gift ? [el('small', { className: 'zaehler-gift', textContent: q.gift, title: 'Gift' })] : []), ...(schaden ? [el('small', { textContent: `Kdr. ${schaden}`, title: `Höchster Kommandeurschaden von einem Gegner: ${schaden}` })] : []),
        el('span', { className: 'schildtext', textContent: grund || (dran ? zug.start ? 'beginnt' : 'am Zug' : '') }), ...(p !== platz && q ? [Object.assign(knopf(gross ? 'Alle Felder' : 'Groß', null, e => { e.stopPropagation(); vergroessere(gross ? 0 : p); }), { ariaLabel: gross ? 'Alle Felder gleich groß zeigen' : `Feld von ${q.name} groß zeigen` })] : []));
    }
  }
  // Seitenleiste ab drei Spielern: eine kurze Zeile je Mitspieler statt einer großen Karte
  function zeigeMitspieler() {
    $('mitspieler').replaceChildren(...andere().map(p => {
      const q = mit[p], grund = lageVon(p), schaden = q && ich.modus === 'commander' ? PLAETZE.filter(v => q.kommandeur[v - 1]).map(v => `${v === platz ? 'dir' : nameVon(v)} ${q.kommandeur[v - 1]}`) : [];
      return el('section', { className: `spieler kurz sitz${p}${zug.platz === p ? ' dran' : ''}` }, el('div', { className: 'kurzkopf' }, el('h3', { textContent: q || namen[p] ? nameVon(p) : 'Freier Platz' }), ...(q ? [el('div', { className: 'lebenszahl' }, ...lebenTeile(p, q))] : [])),
        ...(grund && grund !== 'frei' ? [el('p', { className: 'stumm', textContent: grund === 'ausgeschieden' ? 'Ausgeschieden' : 'Gerade nicht verbunden' })] : []), ...(umwege[p] && da[p] ? [el('p', { className: 'stumm', textContent: 'Kein direkter Weg: Das Spielfeld kommt an, Ton und Livebild nicht.' })] : []), ...(!probe && da[p] && !umwege[p] && hoert[p] === false ? [el('p', { className: 'stumm', textContent: 'Mikrofon ist aus' })] : []),
        ...(q?.gift ? [el('p', { className: 'zaehler-gift', textContent: `Gift ${q.gift}` })] : []), ...(schaden.length ? [el('p', { textContent: `Kommandeurschaden von ${schaden.join(', ')}` })] : []), ...(q?.marken?.length ? [el('div', { className: 'spielermarken' }, ...Marken.chips(q.marken))] : []),
        ...(grund === 'nicht verbunden' && !istRaus(p) ? [knopf(`Ohne ${nameVon(p)} weiterspielen`, null, () => scheide(p, true))] : []));
    }));
  }
  // Ausgeschiedene werden beim Zugwechsel übersprungen. Das entscheidet nie die App, sondern immer ein Klick.
  function scheide(p, raus) {
    aendereRunde({ raus: raus ? [...runde.raus, p] : runde.raus.filter(q => q !== p) }); notiz(`${nameVon(p)} ${raus ? 'ist ausgeschieden' : 'spielt wieder mit'}`);
    if (raus && zug.platz === p) reicheZug({ platz: naechster(p), start: zug.start, erster: zug.erster });
  }
  $('raus').onclick = () => { if (istRaus(platz)) return scheide(platz, false); if ($('raus').dataset.sicher) { delete $('raus').dataset.sicher; return scheide(platz, true); } $('raus').dataset.sicher = 1; $('raus').textContent = 'Wirklich ausscheiden?'; setTimeout(() => { delete $('raus').dataset.sicher; anzeigen(); }, 4000); };
  function aendereRunde(d) { nimmRunde({ ...runde, ...d, nr: runde.nr + 1 }); melde(); }
  function nimmRunde(neu) {
    const n = runde.n; runde = neu; if (runde.modus !== ich.modus) setzeModus(runde.modus);
    if (n !== runde.n) {
      for (const p of PLAETZE) if (p > runde.n) { delete mit[p]; delete namen[p]; delete fremdeFriedhoefe[p]; pfeile[p] = []; zeiger[p] = null; }
      if (blick > runde.n || blick === platz) blickAuf(andere()[0]); if (!viele() && S.gross) S.gross = false; blickAuf(blick); if (zug.platz > runde.n) reicheZug({ platz: 1, start: zug.start, erster: 1 }); einladetext();
    }
    planStand = ''; werkzeug(); anzeigen(); sichern();
  }
  // Kurze Ansage quer über dem Tisch
  let ansageUhr; function sage(t, eigen) { const a = $('ansage'); clearTimeout(ansageUhr); a.className = ''; void a.offsetWidth; a.textContent = t; a.className = `da${eigen ? ' eigen' : ''}`; ansageUhr = setTimeout(() => { a.className = ''; }, 2000); }
  // Zug: platz ist dran, nr zählt jede Änderung, start gilt bis zum ersten Zugende, erster hat die Partie begonnen
  const pruefeZug = z => z && PLAETZE.includes(z.platz) && Number.isInteger(z.nr) ? { platz: z.platz, nr: z.nr, start: !!z.start, erster: PLAETZE.includes(z.erster) ? z.erster : 1, zurueck: z.zurueck === true } : null;
  zug = { ...zug, start: zug.start ?? zug.nr === 1, erster: zug.erster || 1 };
  let weggelegt = []; // eigene Pfeile vom Zug davor, falls das Zugende zurückgenommen wird
  function setzeZug(neu) {
    const anders = neu.platz !== zug.platz || neu.start !== zug.start; zug = neu; if (!anders) return;
    const vorher = weggelegt; weggelegt = pfeile[platz]; for (const p of PLAETZE) pfeile[p] = []; if (neu.zurueck) { pfeile[platz] = vorher; setTimeout(sendePfeile); } if (S.sicht === 'gegner') werkzeug(); // die Pfeile galten für den letzten Zug
    const t = neu.zurueck ? (amZug() ? 'Zugende zurückgenommen, du bist am Zug' : `${dranname()} nimmt das Zugende zurück`) : zugtext(); sage(t, amZug()); notiz(t);
  }
  const reicheZug = neu => { setzeZug({ ...neu, nr: zug.nr + 1 }); melde(); anzeigen(); };
  // Das eigene Zugende lässt sich kurz zurücknehmen, solange sich am Zug nichts weiter geändert hat
  let davor = null, davorUhr;
  const zurueckKnopf = () => { $('zugzurueck').hidden = !davor || davor.nr !== zug.nr; };
  const weiter = () => reicheZug({ platz: naechster(zug.platz), start: false, erster: zug.erster });
  function beendeZug() {
    if (!amZug()) return; const alt = zug; weiter();
    if (probe) return setTimeout(function reihum() { if (amZug()) return; weiter(); if (!amZug()) setTimeout(reihum, 3000); }, 3000);
    davor = { platz: alt.platz, start: alt.start, erster: alt.erster, nr: zug.nr }; clearTimeout(davorUhr); davorUhr = setTimeout(() => { davor = null; zurueckKnopf(); }, 15000); zurueckKnopf();
  }
  $('zug').onclick = () => { if (amZug()) beendeZug(); else weiter(); }; // sonst steht dort „Zug überspringen“, siehe anzeigen()
  $('zugzurueck').onclick = () => { if (davor?.nr === zug.nr) { const { nr, ...z } = davor; gesten?.sperre(); reicheZug({ ...z, zurueck: true }); } davor = null; zurueckKnopf(); };
  $('beginnt').onclick = () => { const p = amZug() ? naechster(platz) : platz; reicheZug({ platz: p, start: true, erster: p }); };

  /* Nächste Partie: einer fragt, alle Verbundenen stimmen zu, dann setzen alle zurück */
  let gefragtSeit = 0, partieUhr, offen = new Set(); // offen: wessen Zustimmung noch fehlt
  function neuePartie(start) { // start: Zug, mit dem der Fragende alle beginnen lässt
    clearTimeout(partieUhr); gefragtSeit = 0; partieknopf(); for (const p of PLAETZE) vergiss(p);
    for (const p of [ich, ...Object.values(mit)]) Object.assign(p, { leben: MODI[ich.modus].leben, gift: 0, kommandeur: [0, 0, 0, 0] });
    if (runde.raus.length && start.nr > zug.nr) runde = { ...runde, raus: start.raus || [], nr: runde.nr + 1 };
    ablage.leere(); ablageGegner?.leere(); marken.waehleAb(); marken.raeumeAb(); wuerfel.neu(); marken.vergissSchritte(); for (const p of PLAETZE) markiere(p, null);
    notiz('Nächste Partie'); setzeZug({ platz: start.erster, nr: start.nr, start: true, erster: start.erster });
    melde(); anzeigen(); werkzeug();
  }
  // Es beginnt, wer nach dem vorigen Startspieler sitzt. Wer nicht verbunden ist, setzt aus.
  function starteRunde() {
    const raus = runde.raus.filter(p => p !== platz && !da[p] && !probe), vorher = runde.raus; runde = { ...runde, raus }; const start = { erster: naechster(zug.erster), nr: zug.nr + 1, raus }; runde = { ...runde, raus: vorher };
    netz?.daten({ t: 'partie', was: 'los', ...start }); neuePartie(start);
  }
  const partieknopf = () => { $('partie').textContent = gefragtSeit ? `Warte auf ${[...offen].map(nameVon).join(' und ')} …` : 'Nächste Partie'; $('partie').disabled = !!gefragtSeit; };
  function fragePartie(text, ja, tun) { $('partietext').textContent = text; $('partieja').textContent = ja; $('partieja').onclick = () => { $('partiedialog').close(); tun(); }; if (!$('partiedialog').open) $('partiedialog').showModal(); }
  $('partie').onclick = () => {
    const allein = probe || !lage.tisch; $('partienein').onclick = () => $('partiedialog').close();
    fragePartie(allein ? 'Neue Partie beginnen?' : viele() ? 'Alle anderen müssen zustimmen, dann beginnt ihr zusammen neu.' : `${gegnername()} muss zustimmen, dann beginnt ihr beide neu.`, allein ? 'Neu beginnen' : viele() ? 'Alle fragen' : `${gegnername()} fragen`, () => {
      if (probe || !lage.tisch) return starteRunde();
      gefragtSeit = Date.now(); offen = new Set(andere().filter(p => da[p])); partieknopf(); netz.daten({ t: 'partie', was: 'frage' }); partieUhr = setTimeout(() => { gefragtSeit = 0; partieknopf(); notiz(`Keine Antwort von ${[...offen].map(nameVon).join(' und ')} zur nächsten Partie`); }, 60000);
    });
  };
  const stimmeZu = p => { offen.delete(p); if (gefragtSeit && !offen.size) starteRunde(); else partieknopf(); };
  function partieNachricht(p, d) {
    const zu = () => { if ($('partiedialog').open) $('partiedialog').close(); };
    if (d.was === 'los') { const z = pruefeZug({ platz: d.erster, nr: d.nr, start: true, erster: d.erster }); if (z && z.nr > zug.nr) { zu(); neuePartie({ erster: z.platz, nr: z.nr, raus: PLAETZE.filter(q => Array.isArray(d.raus) && d.raus.includes(q)) }); } }
    else if (d.was === 'abbruch') zu();
    else if (d.was === 'frage') {
      if (gefragtSeit) return stimmeZu(p); // beide haben gleichzeitig gefragt
      $('partienein').onclick = () => { $('partiedialog').close(); netz.an(p, 'tisch', { t: 'partie', was: 'nein' }); };
      fragePartie(`${nameVon(p)} möchte die nächste Partie beginnen.`, 'Einverstanden', () => { netz.an(p, 'tisch', { t: 'partie', was: 'ja' }); if (viele()) notiz('Nächste Partie: warte auf die anderen'); });
    } else if (gefragtSeit && d.was === 'ja') stimmeZu(p);
    else if (gefragtSeit && d.was === 'nein') { clearTimeout(partieUhr); gefragtSeit = 0; partieknopf(); netz.daten({ t: 'partie', was: 'abbruch' }); notiz(`${nameVon(p)} möchte noch nicht neu beginnen`); sage(`${nameVon(p)}: Noch nicht`); }
  }
  const zufall = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const zeigeWurf = (wer, art, wert, eigen, p = platz) => { const text = `${wer}: ${art === 'w20' ? `W20 zeigt ${wert}` : wert ? 'Kopf' : 'Zahl'}`; const s = rund() && sichtbar(p) && relativ(sitz(p).e), F = $('flaeche'); // am runden Tisch landet der Wurf auf dem Feld des Werfenden
    Wurf.zeige(rund() ? F : brett, { wer: p, ort: s && [s.x / F.clientWidth * 100, s.y / F.clientHeight * 100], art, wert, eigen, text, gelandet: () => notiz(text) }); }; // Verlauf erst nach der Landung, sonst verrät er das Ergebnis
  const wurf = (art, wert) => { netz?.daten({ t: 'wurf', art, wert }); $('flaeche').scrollIntoView({ block: 'nearest' }); zeigeWurf(ich.name || 'Du', art, wert, true); };
  $('wuerfel').onclick = () => wurf('w20', zufall(20) + 1); $('muenze').onclick = () => wurf('muenze', zufall(2));

  /* Karte nachschlagen (Bilder und Daten: Scryfall) */
  let letzte = 0;
  async function zeigeKarte(n) {
    n = gekuerzt(n, 80).trim(); if (!n || Date.now() - letzte < 600) return; letzte = Date.now();
    $('lupe').hidden = false; $('suchinfo').textContent = 'Suche …';
    try {
      const a = await fetch('https://api.scryfall.com/cards/named?fuzzy=' + encodeURIComponent(n)), k = await a.json();
      const u = k.image_uris?.normal || k.card_faces?.[0]?.image_uris?.normal;
      if (!a.ok || !/^https:\/\/[a-z.]*scryfall\.io\//.test(u || '')) { $('suchinfo').textContent = 'Keine eindeutige Karte gefunden.'; return; }
      const b = $('kartenbild'); b.onload = () => { b.onload = null; b.scrollIntoView({ block: 'end' }); }; // sonst landet eine gezeigte Karte unbemerkt unter dem Bildrand
      b.src = u; b.alt = k.name; b.hidden = false; $('suchinfo').textContent = `${k.name}. Quelle: Scryfall`; return k.name;
    } catch { $('suchinfo').textContent = 'Die Kartensuche ist hier gerade nicht erreichbar.'; }
  }
  $('suche').onsubmit = async e => { e.preventDefault(); const n = await zeigeKarte($('kartenname').value); if (n) netz?.daten({ t: 'karte', name: n }); };

  /* Schritt für Schritt durch die Einrichtung */
  // Mikrofon und Webcam merkt sich die App nur für dieses Spiel, damit nach dem Neuladen beides wieder angeht.
  const hk = `hoeren-${code}-${platz}`, hoer = lies(hk, {}), hoerMerken = d => { Object.assign(hoer, d); merke(hk, hoer); };
  let ton = null, tonFehler = false, tonStartet = false;
  const mikro = probe || solo ? null : new Geraet({ art: 'audio', schluessel: 'mikrofon', wahl: $('tonwahl'), info: $('toninfo'), lies, merke, wunsch: { echoCancellation: true, noiseSuppression: true }, gewechselt: async () => { if (ton) { tonAus(); await tonAn(); } } });
  function tonStand() { $('ton').textContent = ton ? 'Mikrofon ausschalten' : 'Mikrofon einschalten'; $('ton').setAttribute('aria-pressed', !!ton); netz?.daten({ t: 'ton', an: !!ton }); anzeigen(); anleitung(); }
  async function tonAn() {
    if (ton || tonStartet) return; tonStartet = true;
    try { ton = await mikro.hole(); tonFehler = false; }
    catch (e) { const f = e.name; tonFehler = f === 'NotAllowedError'; const t = tonFehler ? 'Mikrofon ist nicht freigegeben' : f === 'NotReadableError' ? 'Das Mikrofon wird gerade von einer anderen App benutzt' : 'Mikrofon nicht gefunden'; if (f !== 'GeraetFehlt') mikro.melde(t); notiz(t); return anleitung(); }
    finally { tonStartet = false; }
    ton.getTracks()[0].onended = () => { tonAus(); notiz('Das Mikrofon wurde getrennt'); };
    netz.sende('ton', ton, w => w.rolle === 'tisch'); hoerMerken({ ton: true }); tonStand();
  }
  function tonAus() { ton?.getTracks().forEach(t => { t.onended = null; t.stop(); }); ton = null; netz.stoppe('ton'); hoerMerken({ ton: false, weg: true }); tonStand(); }
  const gesichtAn = () => $('gesicht').getAttribute('aria-pressed') === 'true';
  const umwege = {}; // Mitspieler, die nur über einen dritten Tisch erreichbar sind
  const lage = { peer: 'verbinde', fehler: '', tisch: false, kam: false, handy: false };
  const erledigt = lies('erledigt', {}); let hilfeAn = !probe, hilfeStand = '';
  const zeige = eigen => { S.decks = false; S.sicht = 'eigen'; S.eigen = eigen; reiter(); };
  const haken = k => () => { erledigt[k] = true; merke('erledigt', erledigt); anleitung(true); };
  function setzeModus(m) {
    if (m === ich.modus) return; const anfang = ich.leben === MODI[ich.modus].leben; ich.modus = runde.modus = m; if (anfang || solo) { ich.leben = MODI[m].leben; vergiss(platz); }
    ich.zonen = !ich.matte && ich.gemessen && !erledigt[zk('eigen')] ? passendeZonen(m, ich.mass) : lies(zk('zonen'), kopie(VORLAGEN[m]));
    S.anpassen = S.vorZonen = null; S.wahl = -1; planStand = ''; notiz(`Modus: ${MODI[m].name}`);
    // Der Gastgeber gibt den Modus vor: ein nur vorgeschlagenes Deck durch das passende ersetzen
    if (!probe && !EINGEBETTET && !deckFest && deck?.modus !== m) { const d = Decks.vorschlag(m); if (d) nimmDeck(d); }
  }
  if (solo) setzeModus(modus); // „Allein testen“ behält seinen Code, der Modus kommt vom Start
  if (ich.gemessen && !ich.matte && !erledigt[zk('eigen')]) ich.zonen = passendeZonen(ich.modus, ich.mass); // Zonen aus älteren Versionen waren oft kleiner als die Karten
  const SCHRITTE = [
    { name: 'Kamera verbinden', fertig: () => lage.kam, text: () => lage.handy ? 'Dein Handy ist verbunden. Tippe dort auf „Kamera starten“.' : 'Dein Handy filmt den Tisch, hier siehst du das Bild.', tun: ['Kamera verbinden', () => $('dialog').showModal()] },
    { name: 'Leeren Tisch zeigen', ort: 'ecken', fertig: () => er.bereit, text: () => 'Räum den Tisch leer, auch Hände und Würfel. Liegt mehr im Bild als dein Spielfeld, zieh den gelben Rahmen passend.', tun: ['Tisch ist leer, merken', leerMerken], auch: ['Karten liegen schon', () => { if (video.eigen.readyState < 2) return; anpassenAn(); zeige('zonen'); anleitung(); }] },
    { name: 'Feld neu ausrichten', zwischendurch: true, ort: 'karten', fertig: () => er.gestoert < 9, text: () => 'Das Bild passt nicht mehr, vermutlich hat sich die Kamera bewegt. Lass die Karten liegen.', tun: ['Kamera verrutscht', neuAusrichten] },
    { name: 'Erste Karte hinlegen', ort: 'karten', fertig: () => ich.matte || ich.gemessen, text: () => S.viele ? 'Die Kartengröße wird an den liegenden Karten gemessen. Dauert das länger, leg eine Karte frei hin, sodass sie keine andere berührt.' : 'Leg eine einzelne Karte hin und nimm die Hand weg. Kartengröße und Zonen stellen sich danach von selbst ein.' },
    ...(EINGEBETTET ? [] : [{ name: 'Deck wählen', ort: 'karten', fertig: () => deckDa() || erledigt.deck, text: () => 'Danach erkennt die App deine Karten von selbst. Du musst sie nicht einzeln auflegen oder zuordnen.', tun: ['Deck wählen', () => zeigeDeck()], ohne: haken('deck') }]),
    ...(solo ? [] : [{ name: 'Mikrofon und Webcam', fertig: () => !!ton || !!hoer.weg, text: () => tonFehler ? 'Der Browser hat das Mikrofon nicht freigegeben. Erlaube es über das Symbol links neben der Adresse und versuch es noch einmal.' : 'Damit ihr euch hört und seht wie am selben Tisch.', tun: ['Beides einschalten', async () => { await tonAn(); if (ton && !gesichtAn()) $('gesicht').click(); }], auch: ['Nur Mikrofon', tonAn], ohne: () => { hoerMerken({ weg: true }); anleitung(true); } }]),
    ...(solo || platz === 2 ? [] : [{ name: 'Mitspieler einladen', fertig: () => viele() ? andere().every(p => mit[p]) : lage.tisch, text: () => !viele() ? 'Dein Tisch ist bereit. Schick deinem Mitspieler den Link.' : `${1 + Object.keys(mit).length} von ${runde.n} sind da. Schick allen denselben Link.`, tun: ['Mitspieler einladen', () => $('einladedialog').showModal()],
      get auch() { const k = Math.max(platz, ...Object.keys(mit)); return viele() && k > 1 && k < runde.n ? [`${ANZAHL[k][0].toUpperCase()}${ANZAHL[k].slice(1)} beginnen`, () => aendereRunde({ n: k })] : null; } }])];
  let warFertig = null;
  function anleitung(springe) {
    const nr = SCHRITTE.findIndex(s => !s.fertig()), s = SCHRITTE[nr], A = $('anleitung'), stand = JSON.stringify([hilfeAn, nr, s?.text(), s?.auch?.[0], runde.n]);
    if (springe && s?.ort) zeige(s.ort);
    if (!s && warFertig === false && !S.decks && !document.querySelector('dialog[open]') && !ziehen) { S.sicht = 'gegner'; reiter(); } if (s || !S.decks && !document.querySelector('dialog[open]')) warFertig = !s; // Einrichtung geschafft: an den Tisch
    if (stand === hilfeStand) return; hilfeStand = stand; A.hidden = !hilfeAn; $('hilfe').setAttribute('aria-pressed', hilfeAn); planStand = '';
    const zu = knopf('Ausblenden', null, () => { hilfeAn = false; anleitung(); }); zu.className = 'still';
    if (!s) return A.replaceChildren(el('div', {}, el('b', { textContent: 'Alles bereit' }), el('span', { textContent: solo ? 'Leg deine Karten hin. Unter „Gegnersicht“ siehst du dein Feld so, wie dein Mitspieler es sehen würde.' : viele() ? 'Unten links liegt dein Feld, im Uhrzeigersinn folgen die anderen. Ein Klick auf ein Namensschild zeigt das Feld groß.' : 'Oben liegt das Feld deines Mitspielers, unten deins. Zieh mit der Maus von Karte zu Karte, um einen Pfeil zu zeigen.' })), Object.assign(knopf('Los geht’s', null, () => { hilfeAn = false; S.decks = false; S.sicht = 'gegner'; reiter(); anleitung(); }), { className: 'haupt' }));
    const k = [];
    if (s.tun) k.push(Object.assign(knopf(s.tun[0], null, () => { if (s.ort && (S.sicht !== 'eigen' || S.eigen !== s.ort)) zeige(s.ort); s.tun[1](); }), { className: 'haupt' })); // erst zeigen, dann ausführen
    else k.push(knopf('Zeigen', null, () => zeige(s.ort)));
    if (s.auch) k.push(knopf(s.auch[0], null, s.auch[1]));
    if (s.ohne) k.push(knopf('Überspringen', null, s.ohne));
    A.replaceChildren(el('div', {}, el('b', { textContent: s.zwischendurch ? s.name : `Schritt ${SCHRITTE.slice(0, nr + 1).filter(x => !x.zwischendurch).length} von ${SCHRITTE.filter(x => !x.zwischendurch).length}: ${s.name}` }), el('span', { textContent: s.text() })), ...k, zu);
  }
  $('hilfe').onclick = () => { hilfeAn = !hilfeAn; anleitung(hilfeAn); };

  /* Geräte verbinden */
  // Verzögerung laufend messen. Kommt das Bild zu spät oder steht es, baut das Handy die Übertragung neu auf.
  let messung = '', spaet = 0, rechenzeit = 0; const sekunden = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
  if (!probe && !EINGEBETTET) setInterval(async () => {
    const v = video.eigen, w = lage.kam && lage.handy ? await netz?.messwerte(platz).catch(() => null) : null; if (!w) { if (messung) { messung = ''; status(); } spaet = 0; return; }
    const steht = v.zuletzt && !document.hidden ? performance.now() - v.zuletzt : 0, alter = Math.max(v.alter ?? (w.puffer + w.rtt / 2) * 1000, steht > 2000 ? steht : 0);
    spaet = alter > 1500 ? spaet + 1 : 0; if (spaet >= 4) { spaet = 0; netz.an(platz, 'kamera', { t: 'frisch' }); }
    messung = `Kamerabild ${sekunden(alter)} alt, ${Math.round(w.fps)} pro Sekunde · Erkennung ${sekunden(rechenzeit)} · ${w.weg === 'Umweg' ? 'Umweg über Server' : 'direkt verbunden'}`; status();
  }, 1000);
  const gesicht = probe || solo ? null : Gesicht.baue({ lies, merke, notiz, fehler: kameraFehler, name: p => nameVon(p), melde: d => { if (d.an) hoerMerken({ gesicht: true }); netz?.daten(d); },
    sende: s => netz?.sende('gesicht', s, w => w.rolle === 'tisch'), stoppe: () => netz?.stoppe('gesicht'), pause: (ja, p) => netz?.pause('gesicht', ja, p) });
  const gesten = gesicht && Gesten.baue({ lies, merke, notiz, video: () => gesicht.video, bereit: gesicht.laeuft, dran: amZug, beende: beendeZug });
  if (gesten) new MutationObserver(gesten.stand).observe($('gesicht'), { attributes: true, attributeFilter: ['aria-pressed'] });
  $('gesicht').addEventListener('click', () => { if (gesichtAn()) hoerMerken({ gesicht: false }); }, true); // vor dem Ausschalten
  const status = () => {
    gesicht?.male();
    $('netzstatus').textContent = (probe ? 'Probetisch mit simulierter Kamera und erfundenen Karten' : solo ? `Allein testen · Kamera ${lage.kam ? 'läuft' : 'fehlt'}` : lage.fehler || (lage.peer !== 'bereit' ? 'Verbinde …' : viele() ? `${andere().filter(p => da[p]).length} von ${runde.n - 1} verbunden · Deine Kamera ${lage.kam ? 'läuft' : 'fehlt'}` : `Gegner ${lage.tisch ? 'verbunden' : 'fehlt'} · Deine Kamera ${lage.kam ? 'läuft' : 'fehlt'}`));
    $('messung').textContent = messung; $('messung').hidden = !messung;
    if (probe) return;
    $('dialoginfo').textContent = lage.kam ? '✓ Das Kamerabild kommt an.' : lage.fehler || (lage.handy ? '✓ Handy verbunden. Tippe dort jetzt auf „Kamera starten“.' : EINGEBETTET ? 'In der Vorschau geht nur die Kamera dieses Geräts.' : 'Warte auf dein Handy …');
    $('zu').textContent = lage.kam ? 'Weiter' : 'Später verbinden'; $('zu').className = lage.kam ? 'haupt' : ''; $('koppeln').textContent = lage.kam ? 'Kamera ✓' : 'Kamera verbinden';
    $('einladinfo').textContent = !lage.tisch ? '' : viele() ? `✓ Verbunden: ${andere().filter(p => da[p]).map(nameVon).join(', ')}` : `✓ ${du?.name || 'Dein Mitspieler'} ist verbunden.`; anleitung();
    if (!!ich.kam !== lage.kam) { ich.kam = lage.kam; melde(); }
  };
  /* Livebild nur bei Bedarf: Ohne Zuschauer verlässt nur der Spielstand das Gerät */
  const zuschauer = new Set(); let bestellt = 0, abbestellen = 0;
  const meldeZuschauer = () => { netz.setzeZuschauer([...zuschauer]); netz.an(platz, 'kamera', { t: 'zuschauer', l: [...zuschauer] }); };
  function bestelle() { // in jedem Bild: wessen Livebild brauche ich gerade?
    if (!netz || solo) return; const will = tischsicht() && da[blick] && !umwege[blick] && (S.art !== 'digital' && (!rund() || S.gross) || S.lupe?.sicht === 'gegner') ? blick : 0;
    if (will === bestellt) { abbestellen = 0; return; }
    if (!will && da[bestellt]) { abbestellen ||= Date.now(); if (Date.now() - abbestellen < 15000 && blick === bestellt) return; } // kurzes Umschalten soll das Bild nicht neu aufbauen
    if (bestellt) netz.an(bestellt, 'tisch', { t: 'bild', an: false }); bestellt = will; abbestellen = 0; video.gegner.srcObject = null; planStand = ''; if (will) netz.an(will, 'tisch', { t: 'bild', an: true });
  }
  function einladetext() {
    const v = viele(); $('anzahlwahl').value = runde.n; $('einladen').hidden = probe ? false : solo || platz !== 1 && !v;
    $('einladtext').textContent = v ? 'Schick allen denselben Link für Laptop oder Tablet. Jeder bekommt den nächsten freien Platz und koppelt dort sein eigenes Handy.' : 'Schick deinem Mitspieler diesen Link für Laptop oder Tablet. Das eigene Handy wird dort danach genauso gekoppelt wie bei dir.'; $('kopieren').textContent = 'Einladungslink kopieren';
  }
  $('anzahlwahl').onchange = e => { const k = Math.max(platz, ...PLAETZE.filter(p => da[p])), neu = Math.max(k, +e.target.value); if (neu !== +e.target.value) $('einladinfo').textContent = `Es sind schon ${k} Plätze besetzt.`; if (neu !== runde.n) aendereRunde({ n: neu }); $('anzahlwahl').value = runde.n; status(); };
  const reserviert = {}, sitzliste = () => { // Auskunft für neue Mitspieler. Der vergebene Platz bleibt kurz für sie frei.
    const belegt = PLAETZE.filter(p => p <= runde.n && (p === platz || mit[p] || namen[p] || reserviert[p] > Date.now())).map(p => ({ platz: p, name: p === platz ? ich.name : mit[p]?.name || namen[p] || '', da: p === platz || !!da[p] || reserviert[p] > Date.now() })), frei = PLAETZE.find(p => p <= runde.n && !belegt.some(b => b.platz === p));
    if (frei) reserviert[frei] = Date.now() + 15000; return { n: runde.n, belegt };
  };
  // Neu verbunden: alles schicken, was die anderen über mich wissen müssen
  function begruesse(p) {
    const an = d => netz.an(p, 'tisch', d); an({ t: 'stand', s: ich, zug, runde });
    if (!letzteKarten) verschicke(); an(JSON.parse(letzteKarten)); for (const [id, u] of meineFotos) an({ t: 'foto', id, u }); an({ t: 'friedhof', d: friedhofDaten() }); if (zeiger[platz]) sendeZeiger(); an({ t: 'pfeile', l: pfeile[platz] }); an({ t: 'ton', an: !!ton });
    if (bestellt === p) an({ t: 'bild', an: true });
  }
  function tischLink(p, an, umweg) {
    const neu = !da[p]; da[p] = an; umwege[p] = an && umweg; if (!an && zuschauer.delete(p)) meldeZuschauer(); lage.tisch = PLAETZE.some(q => da[q]); gesicht?.verbunden(p, an && !umweg);
    if (an) begruesse(p); else { delete hoert[p]; pfeile[p] = []; zeiger[p] = null; stimmen[p]?.remove(); delete stimmen[p]; if (gefragtSeit) { if (lage.tisch) stimmeZu(p); else { clearTimeout(partieUhr); gefragtSeit = 0; partieknopf(); } } }
    anzeigen(); if (neu === an) notiz(an ? `${viele() ? nameVon(p) : 'Gegner'} verbunden` : `Verbindung zu ${viele() ? nameVon(p) : 'deinem Gegner'} unterbrochen`);
  }
  const stimmen = {}, sprich = (p, s) => { const a = stimmen[p] ||= document.body.appendChild(el('audio', { autoplay: true })); a.srcObject = s; a.play().catch(() => { }); };
  async function eigeneKamera(s) { setzeEigen(s); lage.kam = true; netz?.sende('matte', s, w => w.rolle === 'tisch' && w.platz !== platz); status(); }
  if (solo && EINGEBETTET) $('dialog').showModal();
  else if (!probe) {
    netz = new Netz({ code, platz, rolle: 'tisch', on: {
      status: (s, f) => { lage.peer = s; lage.fehler = s === 'bereit' ? '' : s === 'belegt' ? 'Dieser Platz ist schon besetzt. Neuer Versuch läuft …' : `Keine Verbindung (${f}). Neuer Versuch läuft …`; status(); },
      sitze: solo ? null : sitzliste,
      link: (w, an) => { if (w.rolle === 'tisch') { if (!solo && w.platz !== platz) tischLink(w.platz, an, !!w.umweg); } else if (w.platz === platz) { lage.handy = an; if (an) { netz.an(platz, 'kamera', { t: 'hallo', name: ich.name }); meldeZuschauer(); } else lage.kam = false; } status(); },
      stream: (w, art, s) => { if (art === 'gesicht') { if (w.rolle === 'tisch') gesicht?.stream(w.platz, s); } else if (art === 'ton') sprich(w.platz, s); else if (w.platz === platz) { setzeEigen(s); const neuDa = !lage.kam && $('dialog').open; if (neuDa) $('dialog').close(); lage.kam = true; status(); if (neuDa) anleitung(true); } else if (!solo && w.platz === bestellt) setze(video.gegner, s); },
      daten: (w, d) => {
        const p = w.platz; if (w.rolle !== 'tisch' || solo || p === platz) return;
        if (d.t === 'stand') {
          const r = pruefeRunde(d.runde), q = pruefeSpieler(d.s); if (r && (r.nr > runde.nr || r.nr === runde.nr && p < platz && JSON.stringify(r) !== JSON.stringify(runde))) { nimmRunde(r); melde(); } if (p > runde.n) return;
          if (q) { const vor = mit[p]; if (q.modus !== vor?.modus) vergiss(p); mit[p] = { ...q, karten: vor?.karten, rest: vor?.rest, marken: vor?.marken, stand: vor?.stand }; namen[p] = q.name; if (p === blick) du = mit[p]; }
          const z = pruefeZug(d.zug); if (z && z.platz <= runde.n && (z.nr > zug.nr || z.nr === zug.nr && p < platz)) { setzeZug(z); sichern(); } anzeigen(); status(); return;
        }
        if (p > runde.n) return;
        if (d.t === 'bild') { if (d.an) zuschauer.add(p); else zuschauer.delete(p); return meldeZuschauer(); }
        if (d.t === 'gesicht') gesicht?.daten(p, d);
        if (d.t === 'ton') { hoert[p] = d.an === true; anzeigen(); }
        if (d.t === 'pfeile') pfeile[p] = Pfeile.pruefe(d.l);
        if (d.t === 'fokus') fokus.nimm(d, p);
        if (d.t === 'pfeilweg') { pfeile[platz] = pfeile[platz].filter(a => a.nr !== d.nr); sendePfeile(); }
        if (d.t === 'partie') partieNachricht(p, d);
        if (d.t === 'karten' && mit[p]) nimm(p, pruefeKarten(d));
        if (d.t === 'foto') nimmFoto(p, d.id, d.u);
        if (d.t === 'friedhof') { fremdeFriedhoefe[p] = Friedhof.pruefe(d.d); friedhofFenster.neu(); }
        if (d.t === 'ping' && d.weg) { if (d.weg === p || zeiger[d.weg]?.p === p) markiere(d.weg, null); } // die eigene, oder eine auf dem eigenen Feld
        else if (d.t === 'ping' && PLAETZE.includes(d.p) && d.p !== p && Number.isFinite(d.x) && Number.isFinite(d.y)) markiere(p, { p: d.p, x: zahl(d.x, 0, 1, 0), y: zahl(d.y, 0, 1, 0), id: Number.isInteger(d.id) ? d.id : null });
        if (d.t === 'wurf') { const w = d.art === 'w20'; zeigeWurf(nameVon(p), w ? 'w20' : 'muenze', w ? Math.round(zahl(d.wert, 1, 20, 1)) : d.wert ? 1 : 0, false, p); }
        if (d.t === 'karte' && typeof d.name === 'string') { notiz(`${nameVon(p)} zeigt eine Karte`); zeigeKarte(d.name); }
      } } });
    const q = qrcode(0, 'M'); q.addData(link(code, platz, 'kamera')); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    $('grosscode').textContent = code; $('kameracode').textContent = `${code.slice(0, 4)} ${code.slice(4)} ${platz}`; $('dialog').showModal();
  } else {
    probetische = [new Probetisch(0), new Probetisch(1)];
    setze(video.eigen, await probetische[0].start()); { const s = await probetische[1].start(); Object.assign(probebild, { muted: true, playsInline: true }); setze(probebild, s); setze(video.gegner, s); }
    du = mit[2] = { name: 'Mira', kam: true, einr: 2, leben: MODI[ich.modus].leben - 3, gift: 0, kommandeur: [4, 0, 0, 0], mass: { b: MATTE.b, h: MATTE.h }, ecken: [[0.09, 0.13], [0.93, 0.07], [0.96, 0.92], [0.06, 0.95]], zonen: kopie(VORLAGEN[ich.modus]) };
    er.vorlagen = probetische[0].vorlagen(); erGegner.vorlagen = probetische[1].vorlagen(); feldart(true); S.auto = true;
    ich.ecken = [[0.12, 0.1], [0.9, 0.12], [0.96, 0.93], [0.05, 0.9]];
    const warte = async v => { while (v.readyState < 2) await new Promise(r => setTimeout(r, 50)); };
    await warte(video.eigen); await warte(probebild); er.merkeLeer(video.eigen, ich.ecken, ich.mass); erGegner.merkeLeer(probebild, du.ecken, du.mass); probetische.forEach(p => p.male());
    // Am Probetisch mit mehr Spielern liegen auf den übrigen Feldern feste Karten, sie haben kein Livebild
    for (const p of andere().slice(1)) {
      const v = probetische[p % 2].vorlagen(), karte = (i, x, y, quer) => ({ id: i + 1, name: v[i % v.length].name, img: v[i % v.length].img, getappt: !!quer, x: x / MATTE.b, y: y / MATTE.h, w: quer ? Math.PI / 2 : 0, lage: 0, m: [], n: 1 });
      const k = [karte(0, 150, 62), karte(1, 240, 62, p === 3), karte(2, 330, 62), karte(3, 150, 178), karte(4, 240, 178), karte(5, 150, 293, true), karte(5, 250, 293), karte(5, 340, 293), karte(6, 43, 83)].map((q, id) => ({ ...q, id: id + 1 })).filter((q, i) => p === 3 || i % 4);
      mit[p] = { ...mit[2], name: ['Jonas', 'Lena'][p - 3], kam: false, leben: MODI[ich.modus].leben - p, kommandeur: [0, p, 0, 0], karten: k, rest: [], marken: [], stand: 1 };
    }
    $('einladen').textContent = 'Beenden'; $('sprechen').hidden = $('ton').hidden = $('gesicht').hidden = $('gesten').hidden = $('geraete').hidden = $('koppeln').hidden = $('hilfe').hidden = true;
  }
  $('einladen').onclick = () => { if (!probe) return $('einladedialog').showModal(); probetische.forEach(p => p.stopp()); location.reload(); };
  $('koppeln').onclick = () => $('dialog').showModal(); $('einladzu').onclick = () => $('einladedialog').close();
  if (!probe) einladetext(); else if (viele()) { $('partie').hidden = false; anzeigen(); } $('anzahlfeld').hidden = solo;
  $('zu').onclick = () => { $('dialog').close(); if (lage.kam) anleitung(true); };
  $('kopieren').onclick = async () => { const u = link(code, viele() ? 0 : 3 - platz); try { await navigator.clipboard.writeText(u); $('kopieren').textContent = 'Link kopiert'; } catch { $('einladtext').textContent = u; } };
  $('webcam').onclick = async () => { try { await eigeneKamera(await holeKamera({ facingMode: { ideal: 'environment' } })); $('dialog').close(); anleitung(true); } catch (e) { $('dialoginfo').textContent = kameraFehler(e); } };
  $('ton').onclick = () => ton ? tonAus() : tonAn();
  $('reiter').querySelector('[data-sicht=decks]').hidden = EINGEBETTET; reiter(); anzeigen(); status(); rahmenbild();
  if (netz && !solo) { if (hoer.ton) tonAn(); if (hoer.gesicht) $('gesicht').click(); } // nach dem Neuladen im selben Spiel
}

/* ---------- Start ---------- */
$('name').value = gespeichert('name', '');
const spielerzahl = () => zahl(+document.querySelector('[name=anzahl]:checked')?.value, 2, 4, 2), schlageAnzahl = () => { document.querySelector(`[name=anzahl][value="${MODI[gewaehlt()].n}"]`).checked = true; };
const gewaehlt = () => pruefeModus(document.querySelector('[name=modus]:checked')?.value) || 'commander';
document.querySelector(`[name=modus][value=${pruefeModus(gespeichert('modus', '')) || 'commander'}]`).checked = true;
// Deck schon vor dem Spiel wählen: vorgeschlagen wird das zuletzt gespielte im gewählten Modus, bei einer Rückkehr das aus diesem Spiel.
const alterSitz = code => PLAETZE.filter(p => gespeichert(`spiel-${code}-${p}`, null)); // Plätze, an denen dieses Gerät schon saß
const eingeladen = einladung.code.length === 8 && einladung.rolle === 'tisch', altesSpiel = eingeladen ? gespeichert(`spiel-${einladung.code}-${einladung.platz || alterSitz(einladung.code)[0]}`, null) : null;
const startModus = () => eingeladen ? pruefeModus(altesSpiel?.modus) : gewaehlt(); // Gäste erfahren den Modus erst vom Gastgeber
let deckFest = false;
function zeigeDeckwahl(id) {
  const l = Decks.liste(), m = startModus(), gruppe = (label, d) => d.length ? [el('optgroup', { label }, ...d.map(d => el('option', { value: d.id, textContent: d.name })))] : [];
  $('deckfeld').hidden = !l.length; $('meinedecks').textContent = l.length ? 'Meine Decks' : 'Deck speichern';
  $('deckauswahl').replaceChildren(...Object.keys(MODI).sort((a, b) => (b === m) - (a === m)).flatMap(k => gruppe(MODI[k].name, l.filter(d => d.modus === k))), el('option', { value: '', textContent: 'Ohne Deck' }));
  $('deckauswahl').value = l.some(d => d.id === id) ? id : '';
}
const schlageVor = () => { deckFest = false; zeigeDeckwahl(Decks.vorschlag(startModus())?.id); };
if (typeof altesSpiel?.deck === 'string') { deckFest = true; zeigeDeckwahl(altesSpiel.deck); } else schlageVor();
$('deckteil').hidden = $('startreiter').hidden = EINGEBETTET; addEventListener('decksneu', () => { if ($('start').hidden) return; if (deckFest) zeigeDeckwahl($('deckauswahl').value); else schlageVor(); });
$('deckauswahl').onchange = () => { deckFest = true; };
schlageAnzahl();
$('neuteil').addEventListener('change', e => { if (e.target.name !== 'modus') return; schlageAnzahl(); if (!(deckFest && Decks.hole($('deckauswahl').value)?.modus === gewaehlt())) schlageVor(); });
function startSeite(decks) { // Reiter der Startseite
  for (const b of $('startreiter').children) b.setAttribute('aria-current', (b.dataset.zu === 'decks') === decks);
  if (!decks && !$('startdecks').hidden) Decks.verlasse(); $('spielen').hidden = decks; $('startdecks').hidden = !decks;
  if (decks) Decks.oeffne($('startdecks'), { quellen: { kamera: scankamera, koppeln: scankopplung }, gewaehlt: 'Ausgewählt', modus: () => startModus() || gewaehlt(), aktiv: () => $('deckauswahl').value, waehle: d => { deckFest = true; zeigeDeckwahl(d.id); }, geaendert: () => zeigeDeckwahl($('deckauswahl').value) });
}
$('startreiter').onclick = e => { const b = e.target.closest('button'); if (b) startSeite(b.dataset.zu === 'decks'); };
$('meinedecks').onclick = () => startSeite(true);
const los = o => { speichere('modus', gewaehlt()); const name = $('name').value.trim(); speichere('name', name); return spieltisch({ name: name || (o.probe ? 'Du' : `Spieler ${o.platz}`), modus: gewaehlt(), n: spielerzahl(), deck: Decks.hole($('deckauswahl').value), deckFest, ...o }); };
const betrete = (code, platz) => { history.replaceState(null, '', link(code, platz)); return los({ code, platz }); };
// Beitreten ohne festen Platz: die Tische fragen, was frei ist. Wer schon hier saß, bekommt seinen Platz zurück.
let sucht = 0;
async function sucheSitz(code) {
  const nr = ++sucht, info = $('startinfo'), nochmal = (t, ...k) => { info.textContent = t; $('sitzwahl').replaceChildren(...k); setTimeout(() => { if (nr === sucht && $('tisch').hidden) sucheSitz(code); }, 5000); };
  if (!info.textContent) info.textContent = 'Suche den Tisch …'; let s; try { s = await frageSitze(code); } catch { return nr === sucht && nochmal('Keine Verbindung. Neuer Versuch läuft …'); } if (nr !== sucht) return;
  if (!s) return nochmal('An diesem Tisch ist gerade niemand. Bitte deine Mitspieler, die Seite zu öffnen. Neuer Versuch läuft …');
  const mein = alterSitz(code).find(p => p <= s.n && !s.belegt.some(b => b.platz === p && b.da)), platz = mein || s.frei; if (platz) { sucht++; info.textContent = ''; return betrete(code, platz); }
  const weg = s.belegt.filter(b => !b.da);
  nochmal(weg.length ? 'Alle Plätze sind vergeben. Hast du das Gerät gewechselt? Dann übernimm deinen Platz.' : 'Der Tisch ist schon voll. Sobald jemand geht, erscheint hier der Platz.', ...weg.map(b => el('button', { type: 'button', textContent: `Platz von ${b.name || `Spieler ${b.platz}`} übernehmen`, onclick: () => { sucht++; betrete(code, b.platz); } })));
}
$('solo').onclick = () => { const code = gespeichert('solocode', null) || neuerCode(); speichere('solocode', code); return los({ solo: true, platz: 1, code }); }; // gleicher Code nach dem Neuladen, damit das Handy verbunden bleibt
$('probe').onclick = () => los({ probe: true, platz: 1, code: 'PROBE' });
// Wer mit dem Handy die Adresse seines eigenen Spieltischs öffnet, koppelt es ohne Code. Bei einer Einladung ist offen, wessen Tisch gemeint ist: dann mit Code.
$('alskamera').onclick = () => einladung.code.length === 8 && einladung.platz === 1 ? location.assign(link(einladung.code, 1, 'kamera')) : kameraSeite();
if (einladung.code.length === 8 && einladung.rolle === 'kamera') kameraSeite(einladung);
else if (einladung.code.length === 8) {
  $('neu').textContent = 'Mitspielen'; for (const id of ['codeteil', 'testteil', 'neuteil']) $(id).hidden = true; $('start').classList.add('eingeladen');
  $('starttitel').textContent = einladung.platz !== 1 && !altesSpiel ? 'Du bist zum Spiel eingeladen' : 'Zurück an deinen Tisch';
  $('startform').onsubmit = e => { e.preventDefault(); if (einladung.platz) betrete(einladung.code, einladung.platz); else sucheSitz(einladung.code); };
} else {
  $('startform').onsubmit = e => { e.preventDefault(); betrete(neuerCode(), 1); };
  $('beitreten').onclick = () => { const k = leseKameracode($('code').value), c = saubererCode($('code').value); if (k?.platz) location.assign(link(k.code, k.platz, 'kamera')); else if (c.length === 8) sucheSitz(c); else $('startinfo').textContent = 'Der Spielcode hat 8 Zeichen.'; };
}
if (!window.isSecureContext) $('startinfo').textContent = 'Diese Adresse ist nicht verschlüsselt (https). Die Kamera funktioniert so nicht.';
if (EINGEBETTET) { $('neu').disabled = $('beitreten').disabled = true; $('alskamera').hidden = true; $('startinfo').textContent = 'In dieser Vorschau kannst du allein testen. Das Spiel mit anderen braucht die App unter einer eigenen Adresse.'; }
}
