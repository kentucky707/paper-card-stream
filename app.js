{
const $ = id => document.getElementById(id), el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
const gespeichert = (k, d) => { try { return JSON.parse(localStorage.getItem('pt-' + k)) ?? d; } catch { return d; } };
const speichere = (k, v) => { try { localStorage.setItem('pt-' + k, JSON.stringify(v)); } catch { } };
const zahl = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
const kopie = o => JSON.parse(JSON.stringify(o));
const gekuerzt = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';
const neuerCode = () => [...crypto.getRandomValues(new Uint32Array(8))].map(n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
const saubererCode = s => (s || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 8);

// Kameracode = Spielcode + Platz, damit er sich nicht mit dem Spielcode verwechseln lässt.
const leseKameracode = s => { const m = /^([A-Z2-9]{8})([12])$/.exec((s || '').toUpperCase().replace(/[^A-Z1-9]/g, '')); return m && { code: m[1], platz: +m[2] }; };
// Der Code steht vor dem #, weil der Teil dahinter bei vorgeschalteten Anmeldeseiten verloren geht. Alte Links mit # gelten weiter.
const einladung = (() => {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), k = leseKameracode(q.get('kamera')), t = leseKameracode(q.get('spiel'));
  if (k) return { ...k, rolle: 'kamera' }; if (t) return { ...t, rolle: 'tisch' };
  return { code: saubererCode(h.get('raum')), platz: h.get('platz') === '2' ? 2 : 1, rolle: h.get('rolle') === 'kamera' ? 'kamera' : 'tisch' };
})();
const link = (code, platz, rolle) => `${location.origin}${location.pathname}?${rolle || 'spiel'}=${code}${platz}`;

let wach; const bleibWach = async () => { try { wach = await navigator.wakeLock?.request('screen'); } catch { } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('start').checkVisibility?.()) bleibWach(); });

const EINGEBETTET = window.self !== window.top; // Vorschau: keine Verbindung zu anderen Geräten, kein Scryfall
const KAMERA = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 24, max: 30 } };
const kameraFehler = e => EINGEBETTET && e.name === 'NotAllowedError' ? 'Die Kamera ist hier gesperrt. Öffne diese Seite im Browser statt in der Claude-App und erlaube den Kamerazugriff.' : ({ NotAllowedError: 'Der Kamerazugriff ist nicht erlaubt. Bitte im Browser für diese Seite freigeben.', NotFoundError: 'Keine Kamera gefunden.', NotReadableError: 'Die Kamera wird gerade von einer anderen App benutzt.' }[e.name] || 'Die Kamera ist hier nicht verfügbar. Kamerazugriff braucht eine https-Adresse.');
async function holeKamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('keine Kamera');
  const s = await navigator.mediaDevices.getUserMedia({ video: { ...KAMERA, ...video }, audio: false });
  s.getVideoTracks()[0].contentHint = 'detail'; return s;
}

/* ---------- Handy als Kamera ---------- */
function kameraSeite(ziel) {
  $('start').hidden = true; $('kamera').hidden = false; document.title = 'Papiertisch Kamera';
  $('kamfalsch').onclick = () => location.assign(location.pathname);
  if (!ziel) { // ohne Link: Code vom Spieltisch eintippen
    $('kamtext').textContent = 'Am Gerät, an dem du spielst, steht unter „Kamera verbinden“ ein Kameracode.';
    $('kamform').hidden = false; $('kamstart').hidden = true; $('kamcode').focus();
    $('kamform').onsubmit = e => {
      e.preventDefault(); const k = leseKameracode($('kamcode').value);
      if (k) location.assign(link(k.code, k.platz, 'kamera')); else $('kamstatus').textContent = 'Der Kameracode hat 9 Zeichen und endet mit 1 oder 2. Der kürzere Spielcode ist für Mitspieler.';
    };
    return;
  }
  let langsam = false; setTimeout(() => { langsam = true; status(); }, 12000);
  let strom, name = '', lage = 'Verbinde mit deinem Spieltisch …', fehler = ''; const tische = {};
  const status = () => {
    const mein = tische[ziel.platz], gegen = tische[3 - ziel.platz];
    $('kamtitel').textContent = name ? `Kamera von ${name}` : 'Dieses Handy ist die Kamera';
    $('kamtext').textContent = strom ? 'Lass diese Seite offen und häng das Handy über deinen Tisch. Weiter geht es am anderen Gerät.' : 'Es filmt nur deinen Tisch. Gespielt wird am anderen Gerät.';
    $('kamstatus').textContent = fehler || lage || (!mein ? `Suche deinen Spieltisch. Lass die Seite dort offen.${langsam ? ` Klappt es nicht: beide Geräte ins selbe WLAN bringen und VPN ausschalten.${navigator.brave ? ' In Brave außerdem auf das Löwen-Symbol tippen und den Schutz für diese Seite ausschalten.' : ''}` : ''}` : !strom ? '✓ Mit deinem Spieltisch verbunden. Tippe jetzt auf „Kamera starten“.' : `✓ Das Bild läuft zu deinem Tisch${gegen ? ' und zu deinem Mitspieler' : ''}.`);
  };
  const netz = new Netz({ code: ziel.code, platz: ziel.platz, rolle: 'kamera', on: {
    status: (s, f) => { lage = s === 'bereit' ? '' : s === 'belegt' ? 'An diesem Tisch ist schon eine andere Kamera verbunden. Schließ sie dort, ein neuer Versuch läuft …' : `Keine Verbindung (${f}). Neuer Versuch läuft …`; status(); },
    link: (w, an) => { tische[w.platz] = an; status(); },
    daten: (w, d) => { if (w.rolle === 'tisch' && w.platz === ziel.platz && d.t === 'hallo') { name = gekuerzt(d.name, 24); status(); } }, stream() { } } });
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
const ZAEHLER = [['gift', 'Gift'], ['kommandeur', 'Kommandeur']];
const GANZES_BILD = [[0, 0], [1, 0], [1, 1], [0, 1]];
const gedreht = (p, r) => p.map((_, i) => p[(i - r + 8) % 4]); // Eckenfolge nach r Vierteldrehungen im Uhrzeigersinn
const TISCH = { b: 680, h: 382 }; // Annahme ohne Matte, bis eine Karte gemessen wurde
function pruefeSpieler(s) { // Daten vom Gegenüber nie ungeprüft übernehmen
  if (!s || typeof s !== 'object') return null;
  const ecken = Array.isArray(s.ecken) && s.ecken.length === 4 && s.ecken.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) < 4)) ? s.ecken : GANZES_BILD;
  return { name: gekuerzt(s.name, 24) || 'Gegner', leben: zahl(s.leben, -999, 9999, 0), gift: zahl(s.gift, 0, 99, 0), kommandeur: zahl(s.kommandeur, 0, 999, 0), ecken, mass: { b: zahl(s.mass?.b, 200, 2000, MATTE.b), h: zahl(s.mass?.h, 150, 2000, MATTE.h) },
    zonen: (Array.isArray(s.zonen) ? s.zonen : []).slice(0, 24).map(z => ({ name: gekuerzt(z?.name, 40), art: z?.art === 'feld' ? 'feld' : 'stapel', aus: !!z?.aus, x: zahl(z?.x, 0, 1, 0), y: zahl(z?.y, 0, 1, 0), w: zahl(z?.w, 0.02, 1, 0.1), h: zahl(z?.h, 0.02, 1, 0.1) })) };
}

function pruefeKarten(d) {
  const z = v => Number.isFinite(v);
  return { karten: (Array.isArray(d.k) ? d.k : []).slice(0, 120).filter(k => k && z(k.x) && z(k.y) && z(k.w) && Number.isInteger(k.id)).map(k => ({ id: k.id, name: gekuerzt(k.name, 100), img: BILD_OK.test(k.img || '') ? k.img : null, x: k.x, y: k.y, w: k.w, lage: zahl(k.lage, 0, 20, 0) })),
    rest: (Array.isArray(d.r) ? d.r : []).slice(0, 80).filter(r => Array.isArray(r) && r.length === 4 && r.every(z)) };
}

async function spieltisch({ code, platz, name, leben, probe, solo }) {
  const lies = probe ? (k, d) => d : gespeichert, merke = probe ? () => { } : speichere; // der Probetisch hinterlässt nichts
  $('start').hidden = true; $('tisch').hidden = false; bleibWach();
  const alt = lies(`spiel-${code}-${platz}`, null);
  const ich = alt || { name, leben, gift: 0, kommandeur: 0, ecken: lies('ecken', GANZES_BILD), matte: lies('matte', false), mass: lies('mass', TISCH), gemessen: lies('gemessen', false), dreh: lies('dreh', 0), hoch: lies('hoch', null), zonen: lies('zonen', kopie(VORLAGEN.commander)) };
  ich.name = name || ich.name;
  let du = null, zug = alt?.zug || { platz: 1, nr: 1 }, netz = null, probetische = [];
  if (solo) { du = Object.create(ich); du.name = 'Gegnersicht'; for (const id of ['pgegner', 'zug', 'ton', 'einladen']) $(id).hidden = true; $('reiter').children[0].textContent = 'Gegnersicht'; if (EINGEBETTET) $('qrteil').hidden = true; }
  const video = {}; for (const w of ['gegner', 'eigen']) video[w] = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true });
  const S = { sicht: 'gegner', art: 'zonen', erstesMal: true, geste: 'zeigen', dreh: false, hell: 1.15, scharf: true, eigen: 'ecken', wahl: -1, auto: lies('auto', true), gefunden: 0, lupe: null };

  const sichern = () => { merke('zonen', ich.zonen); merke('ecken', ich.ecken); for (const k of ['matte', 'mass', 'gemessen', 'dreh', 'hoch']) merke(k, ich[k]); if (!probe) merke(`spiel-${code}-${platz}`, { ...ich, zug }); };
  const melde = () => { netz?.daten({ t: 'stand', s: ich, zug }); sichern(); };
  const notiz = t => { $('verlauf').prepend(el('li', { textContent: t })); while ($('verlauf').children.length > 12) $('verlauf').lastChild.remove(); };
  const setze = (v, s) => { v.srcObject = s; v.play().catch(() => { }); };
  const setzeEigen = s => { setze(video.eigen, s); if (solo) setze(video.gegner, s); };

  /* Brett zeichnen */
  const brett = $('brett'), bild = new Bild(brett.querySelector('canvas')), lupenbild = new Bild($('lupe').querySelector('canvas'));
  let teile = [], planStand = '';
  const einpassen = (W, H, v) => { const w = Math.min(W, H * v), h = w / v; return [(W - w) / 2, (H - h) / 2, w, h]; };
  const besitzer = () => S.sicht === 'gegner' ? du : ich;
  const roh = () => S.sicht === 'eigen' && S.eigen === 'ecken';
  function plane() {
    const W = brett.clientWidth, H = brett.clientHeight, p = besitzer(), v = video[S.sicht], hat = v.videoWidth > 0;
    const stand = JSON.stringify([W, H, p?.zonen, roh() && [ich.ecken, ich.dreh], S.sicht, S.art, S.eigen, S.wahl, S.dreh, p?.mass, S.art === 'digital' && p?.stand, S.sicht === 'eigen' && S.eigen === 'karten' && funde, hat, v.videoWidth, v.videoHeight]);
    if (stand === planStand || ziehen) return; planStand = stand;
    const dpr = Math.min(2, devicePixelRatio || 1), c = bild.canvas; c.width = W * dpr; c.height = H * dpr;
    $('unten').replaceChildren(); if (S.sicht !== 'gegner' || S.art !== 'digital' || !hat) zeigeDigital([]);
    const R = $('rahmen'); R.querySelectorAll(':scope>:not(.ping)').forEach(e => e.remove());
    $('leer').textContent = hat ? '' : S.sicht === 'eigen' ? 'Noch kein Bild von deiner Matte. Über „Verbinden“ dein Handy als Kamera koppeln.' : du ? `${du.name} ist da. Das Kamerabild fehlt noch.` : 'Noch niemand gegenüber. Über „Verbinden“ den Einladungslink schicken.';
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
      const fertig = () => { S.auto = false; merke('auto', false); neuerMassstab(); werkzeug(); };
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
      teile = kacheln(p.zonen.filter(z => !z.aus), W, H, p.mass).map(k => ({ r: [k.z.x, k.z.y, k.z.w, k.z.h], d: [k.x, k.y, k.w, k.h], z: k.z }));
      for (const t of teile) R.append(lage(el('div', { className: 'zone' }, el('b', { textContent: t.z.name })), ...t.d));
      if (S.art === 'digital') { for (const t of teile) $('unten').append(lage(el('div'), ...t.d)); zeigeDigital(p.karten || []); }
      return;
    }
    const d = einpassen(W, H, p.mass.b / p.mass.h), dreh = S.dreh && S.sicht === 'gegner'; teile = [{ r: [0, 0, 1, 1], d }];
    if (S.sicht === 'eigen' && S.eigen === 'karten') {
      for (const s of er.spuren) {
        const quer = Math.abs(Math.sin(s.w)) > 0.7, bb = (quer ? 88 : 63) / p.mass.b * d[2], hh = (quer ? 63 : 88) / p.mass.h * d[3];
        const f = lage(el('button', { className: `fund${s.name ? ' sicher' : ''}`, title: 'Karte festlegen', onclick: () => { if (!$('kartendialog').open) frageKarte(s); }, onpointerdown: e => { e.preventDefault(); frageKarte(s); } }, el('b', { textContent: s.name || (probe || EINGEBETTET || deckDa() ? 'Antippen' : 'Deckliste fehlt') })), d[0] + s.x / p.mass.b * d[2] - bb / 2, d[1] + s.y / p.mass.h * d[3] - hh / 2, bb, hh); R.append(f);
      }
      return;
    }
    p.zonen.forEach((z, i) => {
      const x = dreh ? 1 - z.x - z.w : z.x, y = dreh ? 1 - z.y - z.h : z.y, bearb = S.sicht === 'eigen';
      if (z.aus && !bearb) return;
      const e = lage(el('div', { className: `zone innen${bearb ? ' bearbeiten' : ''}${bearb && i === S.wahl ? ' gewaehlt' : ''}` }, el('b', { textContent: z.name + (z.aus ? ' (ausgeblendet)' : '') })), d[0] + x * d[2], d[1] + y * d[3], z.w * d[2], z.h * d[3]);
      if (bearb) {
        const zeige = () => lage(e, d[0] + z.x * d[2], d[1] + z.y * d[3], z.w * d[2], z.h * d[3]);
        zieh(e, (dx, dy, s) => { z.x = zahl(s.x + dx / d[2], 0, 1 - z.w, 0); z.y = zahl(s.y + dy / d[3], 0, 1 - z.h, 0); zeige(); }, () => ({ ...z }), () => { S.wahl = i; werkzeug(); });
        const g = el('i'); e.append(g);
        zieh(g, (dx, dy, s) => { z.w = zahl(s.w + dx / d[2], 0.04, 1 - z.x, 0.1); z.h = zahl(s.h + dy / d[3], 0.06, 1 - z.y, 0.1); zeige(); }, () => ({ ...z }), () => { S.wahl = i; werkzeug(); });
      }
      R.append(e);
    });
  }
  // Digitales Feld: erkannte Karten als Bild, alles andere als Ausschnitt aus dem Livebild
  const kartenBilder = new Map();
  const kachelFuer = (x, y) => { let best = null, dm = 1e9; for (const t of teile) { const dx = Math.max(t.r[0] - x, 0, x - t.r[0] - t.r[2]), dy = Math.max(t.r[1] - y, 0, y - t.r[1] - t.r[3]), e = dx * dx + dy * dy; if (e < dm) { dm = e; best = t; } } return best; };
  function zeigeDigital(karten) {
    const da = new Set();
    for (const k of karten) {
      const t = kachelFuer(k.x, k.y); if (!t) continue; da.add(k.id);
      let e = kartenBilder.get(k.id); if (!e) { e = el('img', { className: 'karte' }); kartenBilder.set(k.id, e); $('digital').append(e); }
      e.alt = k.name; if (k.img) { if (e.getAttribute('src') !== k.img) e.src = k.img; } else e.removeAttribute('src');
      const s = t.d[2] / (t.r[2] * du.mass.b), b = 63 * s, h = 88 * s; let u = (k.x - t.r[0]) / t.r[2], v = (k.y - t.r[1]) / t.r[3], w = k.w;
      const viertel = Math.round(w / (Math.PI / 2)) * Math.PI / 2; if (Math.abs(w - viertel) < 0.2) w = viertel;
      if (S.dreh) { u = 1 - u; v = 1 - v; w += Math.PI; }
      Object.assign(e.style, { width: b + 'px', height: h + 'px', left: t.d[0] + u * t.d[2] - b / 2 + 'px', top: t.d[1] + v * t.d[3] - h / 2 + 'px', transform: `rotate(${w}rad)`, zIndex: 20 - k.lage });
    }
    for (const [id, e] of kartenBilder) if (!da.has(id)) { e.remove(); kartenBilder.delete(id); }
  }
  const reste = () => (du.rest || []).flatMap(q => teile.flatMap(t => {
    const x0 = Math.max(q[0], t.r[0]), y0 = Math.max(q[1], t.r[1]), x1 = Math.min(q[0] + q[2], t.r[0] + t.r[2]), y1 = Math.min(q[1] + q[3], t.r[1] + t.r[3]); if (x1 <= x0 || y1 <= y0) return [];
    let u = (x0 - t.r[0]) / t.r[2], v = (y0 - t.r[1]) / t.r[3]; const b = (x1 - x0) / t.r[2], h = (y1 - y0) / t.r[3]; if (S.dreh) { u = 1 - u - b; v = 1 - v - h; }
    return [{ r: [x0, y0, x1 - x0, y1 - y0], d: [t.d[0] + u * t.d[2], t.d[1] + v * t.d[3], b * t.d[2], h * t.d[3]] }];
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
  function rahmenbild() {
    requestAnimationFrame(rahmenbild); plane();
    const v = video[S.sicht], p = besitzer(), dpr = Math.min(2, devicePixelRatio || 1), fein = { hell: S.hell, scharf: S.scharf ? 0.7 : 0 };
    if (!teile.length || v.readyState < 2) { if (!teile.length) bild.zeichne(null); }
    else bild.zeichne(v, roh() ? eckenZuH(gedreht(GANZES_BILD, ich.dreh)) : eckenZuH(p.ecken), (S.sicht === 'gegner' && S.art === 'digital' ? reste() : teile).map(t => ({ r: t.r, d: t.d.map(n => n * dpr) })), { ...fein, hell: S.sicht === 'gegner' ? S.hell : 1, dreh: S.dreh && S.sicht === 'gegner' });
    if (S.lupe) {
      const lv = video[S.lupe.sicht], lp = S.lupe.sicht === 'gegner' ? du : ich;
      if (lv.readyState >= 2 && lp) { const w = 96 / lp.mass.b, h = 96 / lp.mass.h; lupenbild.zeichne(lv, eckenZuH(lp.ecken), [{ r: [S.lupe.x - w / 2, S.lupe.y - h / 2, w, h], d: [0, 0, 640, 640] }], { ...fein, dreh: S.lupe.dreh }); }
    }
  }

  /* Zeigen und Lupe */
  let zurueck; // nach dem Hinweis auf die eigene Matte wieder zum Gegner wechseln
  function ping(sicht, x, y) {
    if (S.sicht !== sicht || roh()) { if (sicht !== 'eigen') return; const v = S.sicht; S.sicht = 'eigen'; S.eigen = 'zonen'; reiter(); plane(); if (v === 'gegner') { clearTimeout(zurueck); zurueck = setTimeout(() => { if (S.sicht === 'eigen' && !ziehen) { S.sicht = 'gegner'; reiter(); } }, 3500); } }
    for (const t of teile) {
      let u = (x - t.r[0]) / t.r[2], v = (y - t.r[1]) / t.r[3]; if (u < 0 || v < 0 || u > 1 || v > 1) continue;
      if (S.dreh && sicht === 'gegner') { u = 1 - u; v = 1 - v; }
      const e = el('div', { className: 'ping' }); e.style.left = t.d[0] + u * t.d[2] + 'px'; e.style.top = t.d[1] + v * t.d[3] + 'px'; $('rahmen').append(e); setTimeout(() => e.remove(), 3000); return;
    }
  }
  brett.addEventListener('click', e => {
    if (S.sicht === 'eigen') return;
    const b = brett.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
    for (const t of teile) {
      let u = (px - t.d[0]) / t.d[2], v = (py - t.d[1]) / t.d[3]; if (u < 0 || v < 0 || u > 1 || v > 1) continue;
      if (S.dreh) { u = 1 - u; v = 1 - v; }
      const x = t.r[0] + u * t.r[2], y = t.r[1] + v * t.r[3];
      if (S.geste === 'zeigen') { ping('gegner', x, y); netz?.daten({ t: 'ping', x, y }); } else { S.lupe = { sicht: 'gegner', x, y, dreh: S.dreh }; $('lupe').hidden = false; $('kartenbild').hidden = true; $('suchinfo').textContent = '';
        const k = S.art === 'digital' && (du.karten || []).find(k => { const dx = (x - k.x) * du.mass.b, dy = (y - k.y) * du.mass.h, c = Math.cos(k.w), s = Math.sin(k.w); return Math.abs(dx * c + dy * s) < 32 && Math.abs(dy * c - dx * s) < 44; });
        if (k?.img) { $('kartenbild').src = k.img; $('kartenbild').alt = k.name; $('kartenbild').hidden = false; $('suchinfo').textContent = k.name + (probe ? '' : '. Quelle: Scryfall'); } $('lupe').scrollIntoView({ block: 'nearest' }); }
      return;
    }
  });

  /* Werkzeugleiste */
  const knopf = (t, an, f) => { const k = el('button', { type: 'button', textContent: t, onclick: f }); if (an !== null) k.setAttribute('aria-pressed', an); return k; };
  function werkzeug() {
    const W = $('werkzeug'), neu = f => () => { f(); planStand = ''; werkzeug(); };
    brett.className = S.sicht === 'gegner' ? S.geste : '';
    if (S.sicht === 'gegner') {
      const r = el('input', { type: 'range', min: 0.7, max: 2, step: 0.05, value: S.hell, oninput: e => S.hell = +e.target.value });
      W.replaceChildren(knopf('Digital', S.art === 'digital', neu(() => { S.art = 'digital'; S.erstesMal = false; })), knopf('Live nach Zonen', S.art === 'zonen', neu(() => { S.art = 'zonen'; S.erstesMal = false; })), knopf('Ganzes Feld', S.art === 'matte', neu(() => S.art = 'matte')), el('span', { className: 'abstand' }),
        knopf('Auf Karte zeigen', S.geste === 'zeigen', neu(() => { S.geste = 'zeigen'; S.lupe = null; $('lupe').hidden = true; })), knopf('Lupe', S.geste === 'lupe', neu(() => S.geste = 'lupe')), el('span', { className: 'abstand' }),
        knopf('Drehen', S.dreh, neu(() => S.dreh = !S.dreh)), knopf('Schärfen', S.scharf, neu(() => S.scharf = !S.scharf)), el('label', {}, 'Helligkeit', r));
      return;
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
      teil.push(el('span', { id: 'karteninfo' }), knopf('Leeres Feld merken', null, leerMerken), ...(ich.matte ? [] : [knopf('Karte neu messen', null, () => { ich.gemessen = false; karteninfo(); })]), ...(probe || EINGEBETTET ? [] : [knopf('Deckliste', null, () => zeigeDeck())]));
    } else {
      const z = ich.zonen[S.wahl], v = el('select', { ariaLabel: 'Vorlage', onchange: neu.call(null, () => { }) });
      v.append(el('option', { textContent: 'Vorlage laden …', value: '' }), el('option', { textContent: 'Commander', value: 'commander' }), el('option', { textContent: 'Standard', value: 'standard' }));
      v.onchange = () => { if (v.value) { ich.zonen = kopie(VORLAGEN[v.value]); S.wahl = -1; planStand = ''; melde(); werkzeug(); } };
      if (z) {
        const n = el('input', { value: z.name, maxLength: 40, ariaLabel: 'Name der Zone', oninput: e => { z.name = e.target.value; melde(); } });
        const a = el('select', { ariaLabel: 'Darstellung', onchange: e => { z.art = e.target.value; melde(); } }, el('option', { value: 'feld', textContent: 'Großes Feld', selected: z.art === 'feld' }), el('option', { value: 'stapel', textContent: 'Kleiner Stapel', selected: z.art !== 'feld' }));
        const s = el('input', { type: 'checkbox', checked: !z.aus, onchange: e => { z.aus = !e.target.checked; melde(); } });
        teil.push(n, a, el('label', {}, s, 'Gegner sieht sie'), knopf('Löschen', null, neu(() => { ich.zonen.splice(S.wahl, 1); S.wahl = -1; melde(); })));
      }
      teil.push(knopf('Neue Zone', null, neu(() => { ich.zonen.push({ name: 'Neue Zone', art: 'stapel', x: 0.42, y: 0.38, w: 0.12, h: 0.26 }); S.wahl = ich.zonen.length - 1; melde(); })), v);
    }
    W.replaceChildren(...teil); karteninfo();
  }
  const reiter = () => { for (const b of $('reiter').children) b.setAttribute('aria-current', b.dataset.sicht === S.sicht); planStand = ''; werkzeug(); };
  $('reiter').onclick = e => { clearTimeout(zurueck); if (e.target.dataset.sicht) { S.sicht = e.target.dataset.sicht; reiter(); } };

  // Nach jeder Änderung am Feld stimmen Leerbild und Kartengröße nicht mehr.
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
    if (ich.matte === matte) return; merke(ich.matte ? 'zonen-matte' : 'zonen-tisch', ich.zonen);
    ich.matte = matte; ich.zonen = lies(matte ? 'zonen-matte' : 'zonen-tisch', kopie(VORLAGEN.commander)); S.wahl = -1; er.leer = null; er.spuren = [];
    if (matte) ich.mass = { b: MATTE.b, h: MATTE.h }; else { ich.mass = { ...TISCH }; ich.gemessen = false; ich.ecken = gedreht(GANZES_BILD, ich.dreh); formatSchaetzen(); }
    planStand = ''; melde(); werkzeug();
  }
  const detektor = new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12', maxHammingDistance: 4 }), suchbild = document.createElement('canvas'), sc = suchbild.getContext('2d', { willReadFrequently: true });
  setInterval(() => {
    const v = video.eigen; if (!S.auto || ziehen || v.readyState < 2) return;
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
  const er = new Erkenner(), erGegner = probe && new Erkenner(); let funde = '', letzteKarten = '', deckNr = 0, gefragt = null;
  for (const g of lies('gelernt2', [])) if (!probe && (g.img === null || BILD_OK.test(g.img))) er.vorlagen.push({ name: g.name, img: g.img, m: Uint8Array.from(atob(g.m), c => c.charCodeAt(0)), gelernt: true });
  function karteninfo() {
    const i = $('karteninfo'); if (!i) return;
    i.textContent = video.eigen.readyState < 2 ? 'Erst die Kamera verbinden.' : !er.bereit ? 'Räum das Feld leer und tippe auf „Leeres Feld merken“.' : !ich.matte && !ich.gemessen ? 'Leg jetzt eine einzelne Karte gerade aufs leere Feld.' : !er.vorlagen.length ? (EINGEBETTET ? 'Leg Karten hin, tippe sie an und benenne sie. Danach werden sie erkannt.' : 'Lade deine Deckliste, damit Karten erkannt werden.') : `${er.spuren.filter(s => s.name).length} von ${er.spuren.length} Karten erkannt. Falsch oder offen? Karte antippen.`;
  }
  function leerMerken() { if (video.eigen.readyState < 2) return; er.merkeLeer(video.eigen, ich.ecken, ich.mass); planStand = ''; karteninfo(); anleitung(); }
  // Ausgeblendete Zonen verlassen das Gerät nicht als Kartendaten.
  const packe = (e, p) => {
    const m = p.mass, zu = (x, y) => p.zonen.some(z => z.aus && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h), r3 = n => Math.round(n * 1000) / 1000;
    const k = e.spuren.map(s => ({ id: s.id, name: s.name, img: s.img, x: r3(s.x / m.b), y: r3(s.y / m.h), w: Math.round(s.w * 50) / 50, lage: s.lage })).filter(s => !zu(s.x, s.y));
    const r = [...e.rest.map(([x, y, w, h]) => [x, y, w, h]), ...e.spuren.filter(s => !s.name).map(s => { const c = Math.abs(Math.cos(s.w)), i = Math.abs(Math.sin(s.w)), b = 66 * c + 92 * i, h = 92 * c + 66 * i; return [s.x - b / 2, s.y - h / 2, b, h]; })].map(q => [r3(q[0] / m.b), r3(q[1] / m.h), r3(q[2] / m.b), r3(q[3] / m.h)]).filter(q => !zu(q[0] + q[2] / 2, q[1] + q[3] / 2));
    return { t: 'karten', k: k.filter(s => s.name), r };
  };
  const nimm = d => { du.karten = d.karten; du.rest = d.rest; du.stand = (du.stand || 0) + 1; if (S.erstesMal && d.karten.length) { S.erstesMal = false; S.art = 'digital'; planStand = ''; werkzeug(); } };
  setInterval(() => {
    if (ziehen) return;
    const v = video.eigen;
    if (v.readyState >= 2) {
      bildlage(v);
      if (!ich.matte && !ich.gemessen) { if (formatSchaetzen()) { planStand = ''; melde(); } if (er.bereit) { const m = er.messe(v, ich.ecken, ich.mass); if (m) { ich.mass = m; ich.gemessen = true; notiz('Kartengröße gemessen'); melde(); planStand = ''; } } }
      else if (er.bereit && er.suche(v, ich.ecken, ich.mass)) { const d = packe(er, ich), s = JSON.stringify(d); funde = JSON.stringify(er.spuren.map(q => [q.id, q.name, Math.round(q.x), Math.round(q.y), Math.round(q.w * 5)])); if (s !== letzteKarten) { letzteKarten = s; netz?.daten(d); if (solo) nimm({ karten: d.k, rest: d.r }); } }
      karteninfo();
    }
    anleitung();
    if (probe && du && video.gegner.readyState >= 2 && erGegner.bereit && erGegner.suche(video.gegner, du.ecken, du.mass)) { const d = packe(erGegner, du); nimm({ karten: d.k, rest: d.r }); }
  }, 1300);
  const ausschnitt = new Bild($('kartenausschnitt'));
  const deckDa = () => er.vorlagen.some(v => !v.gelernt);
  // Ohne Deckliste zuerst die Liste anbieten, damit niemand sein Deck Karte für Karte zuordnet.
  function frageKarte(s) {
    gefragt = s; if (!probe && !EINGEBETTET && !deckDa()) return zeigeDeck(true);
    benenne();
  }
  function zeigeDeck(einzeln) { $('nureine').hidden = !einzeln; if (!$('deckdialog').open) $('deckdialog').showModal(); }
  function benenne() {
    const s = gefragt; $('welche').value = s.name || ''; $('welcheinfo').textContent = ''; $('decknamen').replaceChildren(...[...new Set(er.vorlagen.map(v => v.name))].sort().map(value => el('option', { value })));
    zeigeAusschnitt(); if (!$('kartendialog').open) $('kartendialog').showModal();
  }
  function zeigeAusschnitt() {
    const s = gefragt, c = Math.cos(s.w), i = Math.sin(s.w), q = [[-31.5, -44], [31.5, -44], [31.5, 44], [-31.5, 44]].map(([x, y]) => abbilden(eckenZuH(ich.ecken), (s.x + x * c - y * i) / ich.mass.b, (s.y + x * i + y * c) / ich.mass.h));
    ausschnitt.zeichne(video.eigen, eckenZuH(q), [{ r: [0, 0, 1, 1], d: [0, 0, 252, 352] }], { scharf: 0.7 });
  }
  $('kartedrehen').onclick = () => { gefragt.w += Math.PI; gefragt.gedreht = true; zeigeAusschnitt(); };
  $('nureine').onclick = () => { $('deckdialog').close(); benenne(); };
  function lerne(name, img, vorlage) {
    const m = er.lerne(gefragt, name, img, vorlage); merke('gelernt2', [...lies('gelernt2', []), ...(probe || (img && !BILD_OK.test(img)) ? [] : [{ name, img, m: btoa(String.fromCharCode(...m)) }])].slice(-300)); planStand = ''; funde += '.'; $('kartendialog').close();
  }
  $('kartenform').onsubmit = async e => {
    e.preventDefault(); const n = $('welche').value.trim(); if (!n) return; const v = er.vorlagen.find(v => !v.gelernt && v.name.toLowerCase() === n.toLowerCase()) || er.vorlagen.find(v => v.name.toLowerCase() === n.toLowerCase()); if (v) return lerne(v.name, v.img, v.gelernt ? null : v.m);
    if (EINGEBETTET) return lerne(n, $('kartenausschnitt').toDataURL('image/jpeg', 0.85)); // ohne Scryfall: eigener Ausschnitt als Bild
    $('welcheinfo').textContent = 'Suche …'; let k = null; try { k = await sucheKarte(n); } catch { } if (!k) return $('welcheinfo').textContent = 'Diese Karte habe ich nicht gefunden.'; const s = seiten(k)[0]; let m = null; try { m = (await ladeVorlage(s)).m; } catch { } lerne(s.name, s.img, m);
  };
  $('verdeckt').onclick = () => lerne('Verdeckte Karte', null); $('kartenzu').onclick = () => $('kartendialog').close();
  async function deckLaden(text) {
    const nr = ++deckNr; er.vorlagen = er.vorlagen.filter(v => v.gelernt); $('deckinfo').textContent = 'Karten werden geladen …';
    try { await ladeDeck(text, { neu: v => { if (nr === deckNr) er.vorlagen.push(v); }, stand: s => { if (nr === deckNr) $('deckinfo').textContent = s; }, abbruch: () => nr !== deckNr }); } catch { $('deckinfo').textContent = 'Scryfall ist gerade nicht erreichbar. Bitte später noch einmal laden.'; }
  }
  $('deck').value = lies('deck', ''); $('deckzu').onclick = () => $('deckdialog').close();
  $('deckladen').onclick = () => { merke('deck', $('deck').value); if ($('deck').value.trim()) deckLaden($('deck').value); };
  if (!probe && !EINGEBETTET && $('deck').value.trim()) deckLaden($('deck').value);
  if (solo && EINGEBETTET) fetch('testdeck.json').then(a => a.ok ? a.json() : []).then(async l => { // mitgeliefertes Testdeck
    for (const k of l) try { er.vorlagen.push(await ladeVorlage({ name: k.name, img: k.img, klein: k.img })); } catch { }
    karteninfo();
  }).catch(() => { });

  /* Spielstand */
  function anzeigen() {
    const bau = (wo, p, eigen) => {
      wo.className = `spieler ${eigen ? '' : 'gegner'} ${zug.platz === (eigen ? platz : 3 - platz) ? 'dran' : ''}`;
      const aendere = (k, d) => () => { ich[k] = k === 'leben' ? ich[k] + d : Math.max(0, ich[k] + d); melde(); anzeigen(); };
      const kn = (k, d, n) => { const b = knopf(d > 0 ? '+' : '−', null, aendere(k, d)); b.ariaLabel = `${n} ${d > 0 ? 'erhöhen' : 'senken'}`; return b; };
      const o = el('output', { textContent: p ? p.leben : '–' });
      wo.replaceChildren(el('h3', { textContent: p ? p.name : 'Wartet auf Gegner' }), el('div', { className: 'leben' }, ...(eigen ? [kn('leben', -1, 'Leben'), o, kn('leben', 1, 'Leben')] : [o])),
        el('div', { className: 'neben' }, ...ZAEHLER.filter(([k]) => eigen || p?.[k]).map(([k, n]) => el('div', {}, el('span', { textContent: n }), ...(eigen ? [kn(k, -1, n)] : []), el('strong', { textContent: p[k] }), ...(eigen ? [kn(k, 1, n)] : [])))));
    };
    bau($('pgegner'), du, false); bau($('pich'), ich, true);
    $('zug').textContent = zug.platz === platz ? 'Zug beenden' : `${du?.name || 'Gegner'} ist am Zug`; $('zug').disabled = zug.platz !== platz;
  }
  $('zug').onclick = () => { zug = { platz: 3 - platz, nr: zug.nr + 1 }; melde(); anzeigen(); if (probe) setTimeout(() => { zug = { platz, nr: zug.nr + 1 }; anzeigen(); }, 3000); };
  const zufall = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const wurf = (art, wert) => { notiz(`${ich.name || 'Du'}: ${art === 'w20' ? `W20 zeigt ${wert}` : wert ? 'Kopf' : 'Zahl'}`); netz?.daten({ t: 'wurf', art, wert }); };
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
      $('kartenbild').src = u; $('kartenbild').alt = k.name; $('kartenbild').hidden = false; $('suchinfo').textContent = `${k.name}. Quelle: Scryfall`; return k.name;
    } catch { $('suchinfo').textContent = 'Die Kartensuche ist hier gerade nicht erreichbar.'; }
  }
  $('suche').onsubmit = async e => { e.preventDefault(); const n = await zeigeKarte($('kartenname').value); if (n) netz?.daten({ t: 'karte', name: n }); };

  /* Schritt für Schritt durch die Einrichtung */
  const lage = { peer: 'verbinde', fehler: '', tisch: false, kam: false, handy: false };
  const erledigt = lies('erledigt', {}); let hilfeAn = !probe, hilfeStand = '';
  const zeige = eigen => { clearTimeout(zurueck); S.sicht = 'eigen'; S.eigen = eigen; reiter(); };
  const haken = k => () => { erledigt[k] = true; merke('erledigt', erledigt); anleitung(true); };
  const SCHRITTE = [
    { name: 'Kamera verbinden', fertig: () => lage.kam, text: () => lage.handy ? 'Dein Handy ist verbunden. Tippe dort auf „Kamera starten“.' : 'Dein Handy filmt den Tisch, hier siehst du das Bild.', tun: ['Kamera verbinden', () => $('dialog').showModal()] },
    { name: 'Feld ausrichten', ort: 'ecken', fertig: () => erledigt.feld, text: () => 'Dreh das Bild richtig herum und zieh den gelben Rahmen auf dein Spielfeld.', tun: ['Feld passt, weiter', haken('feld')] },
    { name: 'Zonen festlegen', ort: 'zonen', fertig: () => erledigt.zonen, text: () => 'Zieh die Zonen dorthin, wo du Länder, Kreaturen und Friedhof hinlegst.', tun: ['Zonen passen, weiter', haken('zonen')] },
    { name: 'Leeres Feld merken', ort: 'karten', fertig: () => er.bereit, text: () => 'Räum den Tisch leer, auch Hände und Würfel. Daran erkennt die App später neue Karten.', tun: ['Tisch ist leer, merken', leerMerken] },
    { name: 'Kartengröße messen', ort: 'karten', fertig: () => ich.matte || ich.gemessen, text: () => 'Leg eine einzelne Karte gerade und hochkant hin und nimm die Hand weg. Das Messen läuft von selbst.' },
    ...(EINGEBETTET ? [] : [{ name: 'Deckliste laden', ort: 'karten', fertig: () => deckDa() || erledigt.deck, text: () => 'Danach erkennt die App deine Karten von selbst. Du musst sie nicht einzeln auflegen oder zuordnen.', tun: ['Deckliste eingeben', () => zeigeDeck()], ohne: haken('deck') }]),
    ...(solo || platz === 2 ? [] : [{ name: 'Mitspieler einladen', fertig: () => lage.tisch, text: () => 'Dein Tisch ist bereit. Schick deinem Mitspieler den Link.', tun: ['Mitspieler einladen', () => $('einladedialog').showModal()] }])];
  function anleitung(springe) {
    const nr = SCHRITTE.findIndex(s => !s.fertig()), s = SCHRITTE[nr], A = $('anleitung'), stand = JSON.stringify([hilfeAn, nr, s?.text()]);
    if (springe && s?.ort) zeige(s.ort);
    if (stand === hilfeStand) return; hilfeStand = stand; A.hidden = !hilfeAn; $('hilfe').setAttribute('aria-pressed', hilfeAn); planStand = '';
    const zu = knopf('Ausblenden', null, () => { hilfeAn = false; anleitung(); }); zu.className = 'still';
    if (!s) return A.replaceChildren(el('div', {}, el('b', { textContent: 'Alles bereit' }), el('span', { textContent: `Leg deine Karten hin. Unter „${solo ? 'Gegnersicht' : 'Gegner'}“ siehst du ${solo ? 'dein Feld so, wie dein Mitspieler es sehen würde' : 'das Feld deines Mitspielers'}.` })), zu);
    const k = [];
    if (s.tun) k.push(Object.assign(knopf(s.tun[0], null, () => { if (s.ort && (S.sicht !== 'eigen' || S.eigen !== s.ort)) zeige(s.ort); s.tun[1](); }), { className: 'haupt' })); // erst zeigen, dann ausführen
    else k.push(knopf('Zeigen', null, () => zeige(s.ort)));
    if (s.ohne) k.push(knopf('Überspringen', null, s.ohne));
    A.replaceChildren(el('div', {}, el('b', { textContent: `Schritt ${nr + 1} von ${SCHRITTE.length}: ${s.name}` }), el('span', { textContent: s.text() })), ...k, zu);
  }
  $('hilfe').onclick = () => { hilfeAn = !hilfeAn; anleitung(hilfeAn); };

  /* Geräte verbinden */
  const status = () => {
    $('netzstatus').textContent = probe ? 'Probetisch mit simulierter Kamera und erfundenen Karten' : solo ? `Allein testen · Kamera ${lage.kam ? 'läuft' : 'fehlt'}` : lage.fehler || (lage.peer !== 'bereit' ? 'Verbinde …' : `Gegner ${lage.tisch ? 'verbunden' : 'fehlt'} · Deine Kamera ${lage.kam ? 'läuft' : 'fehlt'}`);
    if (probe) return;
    $('dialoginfo').textContent = lage.kam ? '✓ Das Kamerabild kommt an.' : lage.fehler || (lage.handy ? '✓ Handy verbunden. Tippe dort jetzt auf „Kamera starten“.' : EINGEBETTET ? 'In der Vorschau geht nur die Kamera dieses Geräts.' : 'Warte auf dein Handy …');
    $('zu').textContent = lage.kam ? 'Weiter' : 'Später verbinden'; $('zu').className = lage.kam ? 'haupt' : ''; $('koppeln').textContent = lage.kam ? 'Kamera ✓' : 'Kamera verbinden';
    $('einladinfo').textContent = lage.tisch ? `✓ ${du?.name || 'Dein Mitspieler'} ist verbunden.` : ''; anleitung();
  };
  async function eigeneKamera(s) { setzeEigen(s); lage.kam = true; netz?.sende('matte', s, w => w.rolle === 'tisch'); status(); }
  if (solo && EINGEBETTET) $('dialog').showModal();
  else if (!probe) {
    netz = new Netz({ code, platz, rolle: 'tisch', on: {
      status: (s, f) => { lage.peer = s; lage.fehler = s === 'bereit' ? '' : s === 'belegt' ? 'Dieser Platz ist schon besetzt. Neuer Versuch läuft …' : `Keine Verbindung (${f}). Neuer Versuch läuft …`; status(); },
      link: (w, an) => { if (w.rolle === 'tisch') { lage.tisch = an; if (an) { netz.daten({ t: 'stand', s: ich, zug }); letzteKarten = ''; } notiz(an ? 'Gegner verbunden' : 'Verbindung zum Gegner unterbrochen'); } else if (w.platz === platz) { lage.handy = an; if (an) netz.an(platz, 'kamera', { t: 'hallo', name: ich.name }); else lage.kam = false; } status(); },
      stream: (w, art, s) => { if (art === 'ton') { $('stimme').srcObject = s; $('stimme').play().catch(() => { }); } else if (w.platz === platz) { setzeEigen(s); lage.kam = true; status(); } else if (!solo) setze(video.gegner, s); },
      daten: (w, d) => {
        if (w.rolle !== 'tisch' || solo) return;
        if (d.t === 'stand') { const p = pruefeSpieler(d.s); if (p) du = { ...p, karten: du?.karten, rest: du?.rest, stand: du?.stand }; if (d.zug && [1, 2].includes(d.zug.platz) && Number.isInteger(d.zug.nr) && d.zug.nr > zug.nr) { zug = { platz: d.zug.platz, nr: d.zug.nr }; sichern(); } anzeigen(); status(); }
        if (d.t === 'karten' && du) nimm(pruefeKarten(d));
        if (d.t === 'ping' && Number.isFinite(d.x) && Number.isFinite(d.y)) ping('eigen', d.x, d.y);
        if (d.t === 'wurf') notiz(`${du?.name || 'Gegner'}: ${d.art === 'w20' ? `W20 zeigt ${zahl(d.wert, 1, 20, 1)}` : d.wert ? 'Kopf' : 'Zahl'}`);
        if (d.t === 'karte' && typeof d.name === 'string') { notiz(`${du?.name || 'Gegner'} zeigt eine Karte`); zeigeKarte(d.name); }
      } } });
    const q = qrcode(0, 'M'); q.addData(link(code, platz, 'kamera')); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    $('grosscode').textContent = code; $('kameracode').textContent = `${code.slice(0, 4)} ${code.slice(4)} ${platz}`; $('dialog').showModal();
  } else {
    probetische = [new Probetisch(0), new Probetisch(1)];
    setze(video.eigen, await probetische[0].start()); setze(video.gegner, await probetische[1].start());
    du = { name: 'Mira', leben: 37, gift: 0, kommandeur: 4, mass: { b: MATTE.b, h: MATTE.h }, ecken: [[0.09, 0.13], [0.93, 0.07], [0.96, 0.92], [0.06, 0.95]], zonen: kopie(VORLAGEN.commander) };
    er.vorlagen = probetische[0].vorlagen(); erGegner.vorlagen = probetische[1].vorlagen(); feldart(true); S.auto = true;
    ich.ecken = [[0.12, 0.1], [0.9, 0.12], [0.96, 0.93], [0.05, 0.9]];
    const warte = async v => { while (v.readyState < 2) await new Promise(r => setTimeout(r, 50)); };
    await warte(video.eigen); await warte(video.gegner); er.merkeLeer(video.eigen, ich.ecken, ich.mass); erGegner.merkeLeer(video.gegner, du.ecken, du.mass); probetische.forEach(p => p.male());
    $('einladen').textContent = 'Beenden'; $('ton').hidden = $('koppeln').hidden = $('hilfe').hidden = true;
  }
  $('einladen').onclick = () => { if (!probe) return $('einladedialog').showModal(); probetische.forEach(p => p.stopp()); location.reload(); };
  $('koppeln').onclick = () => $('dialog').showModal(); $('einladzu').onclick = () => $('einladedialog').close();
  if (platz === 2) $('einladen').hidden = true;
  $('zu').onclick = () => { $('dialog').close(); if (lage.kam) anleitung(true); };
  $('kopieren').onclick = async () => { const u = link(code, 3 - platz); try { await navigator.clipboard.writeText(u); $('kopieren').textContent = 'Link kopiert'; } catch { $('einladtext').textContent = u; } };
  $('webcam').onclick = async () => { try { await eigeneKamera(await holeKamera({ facingMode: { ideal: 'environment' } })); $('dialog').close(); anleitung(true); } catch (e) { $('dialoginfo').textContent = kameraFehler(e); } };
  let ton = null; $('ton').onclick = async () => {
    if (ton) { ton.getTracks().forEach(t => t.stop()); ton = null; netz.stoppe('ton'); }
    else try { ton = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); netz.sende('ton', ton, w => w.rolle === 'tisch'); } catch { return notiz('Mikrofon ist nicht freigegeben'); }
    $('ton').textContent = ton ? 'Mikrofon ausschalten' : 'Mikrofon einschalten'; $('ton').setAttribute('aria-pressed', !!ton);
  };
  reiter(); anzeigen(); status(); rahmenbild();
}

/* ---------- Start ---------- */
$('name').value = gespeichert('name', '');
const los = o => { const name = $('name').value.trim(); speichere('name', name); return spieltisch({ name: name || (o.probe ? 'Du' : `Spieler ${o.platz}`), leben: +document.querySelector('[name=leben]:checked').value, ...o }); };
const betrete = (code, platz) => { history.replaceState(null, '', link(code, platz)); return los({ code, platz }); };
$('solo').onclick = () => { const code = gespeichert('solocode', null) || neuerCode(); speichere('solocode', code); return los({ solo: true, platz: 1, code }); }; // gleicher Code nach dem Neuladen, damit das Handy verbunden bleibt
$('probe').onclick = () => los({ probe: true, platz: 1, code: 'PROBE' });
// Wer mit dem Handy die Adresse seines eigenen Spieltischs öffnet, koppelt es ohne Code. Bei einer Einladung ist offen, wessen Tisch gemeint ist: dann mit Code.
$('alskamera').onclick = () => einladung.code.length === 8 && einladung.platz === 1 ? location.assign(link(einladung.code, 1, 'kamera')) : kameraSeite();
if (einladung.code.length === 8 && einladung.rolle === 'kamera') kameraSeite(einladung);
else if (einladung.code.length === 8) {
  $('neu').textContent = 'Mitspielen'; for (const id of ['codeteil', 'solo', 'probe']) $(id).hidden = true;
  $('starttitel').textContent = einladung.platz === 2 ? 'Du bist zum Spiel eingeladen' : 'Zurück an deinen Tisch';
  $('startform').onsubmit = e => { e.preventDefault(); betrete(einladung.code, einladung.platz); };
} else {
  $('startform').onsubmit = e => { e.preventDefault(); betrete(neuerCode(), 1); };
  $('beitreten').onclick = () => { const k = leseKameracode($('code').value), c = saubererCode($('code').value); if (k) location.assign(link(k.code, k.platz, 'kamera')); else if (c.length === 8) betrete(c, 2); else $('startinfo').textContent = 'Der Spielcode hat 8 Zeichen.'; };
}
if (!window.isSecureContext) $('startinfo').textContent = 'Diese Adresse ist nicht verschlüsselt (https). Die Kamera funktioniert so nicht.';
if (EINGEBETTET) { $('neu').disabled = $('beitreten').disabled = true; $('alskamera').hidden = true; $('startinfo').textContent = 'In dieser Vorschau kannst du allein testen. Das Spiel zu zweit braucht die App unter einer eigenen Adresse.'; }
}
