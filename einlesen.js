// Karten mit der Kamera ins Deck aufnehmen. Unsicheres wird nur vorgeschlagen, dieselbe Karte nie von selbst doppelt gezählt.
const Einlesen = (() => {
  const $ = id => document.getElementById(id), el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
  const leinwand = document.createElement('canvas'), ctx = leinwand.getContext('2d', { willReadFrequently: true });
  let arbeiter = null, bereit = false, W = null, lauf = 0, strom = null, kopplung = null, wartet = false;
  let folge, da, letzte, zeigt; // folge: { gruppe, sicher, unsicher }, da: Kartengruppe -> Karte in diesem Durchgang
  const status = t => { if ($('scanstatus').textContent !== t) $('scanstatus').textContent = t; };

  function starteArbeiter() {
    if (arbeiter) return; bereit = false; arbeiter = new Worker('kartensuche.js');
    arbeiter.onmessage = ({ data }) => {
      if (data.bereit) { bereit = true; return; }
      if (data.fehler) { arbeiter.terminate(); arbeiter = null; wartet = false; return status('Das Kartenverzeichnis lässt sich nicht laden. Prüf die Verbindung und öffne das Einlesen noch einmal.'); }
      wartet = false; if (W) werte(data.urteil);
    };
    arbeiter.onerror = () => { arbeiter = null; wartet = false; status('Das Einlesen läuft in diesem Browser nicht.'); };
    arbeiter.postMessage({ lade: new URL('daten/karten.bin', location.href).href });
  }
  function takt(nr) {
    if (nr !== lauf) return; const v = $('scanvideo');
    if (v.readyState >= 2 && !$('scan').hidden) {
      if (!bereit) { if (arbeiter) status('Kartenverzeichnis wird geladen (5 MB) …'); }
      else if (!wartet) {
        const b = Math.min(960, v.videoWidth), h = Math.round(b * v.videoHeight / v.videoWidth); if (leinwand.width !== b || leinwand.height !== h) { leinwand.width = b; leinwand.height = h; $('scanrahmen').setAttribute('viewBox', `0 0 ${b} ${h}`); }
        ctx.drawImage(v, 0, 0, b, h); const bild = ctx.getImageData(0, 0, b, h); wartet = true; arbeiter.postMessage({ bild: { width: b, height: h, data: bild.data } }, [bild.data.buffer]);
      }
    }
    setTimeout(() => takt(nr), 120);
  }
  // Zwei sichere Bilder derselben Karte genügen. Bleibt eine Karte unsicher, Vorschläge zeigen.
  function werte(u) {
    const k = u.karten[0]; zeichne(u); if (!k) { folge = null; if (!zeigt) status('Leg eine Karte flach ins Bild oder halte sie in den Rahmen.'); return; }
    if (folge?.gruppe !== k.gruppe) folge = { gruppe: k.gruppe, sicher: 0, unsicher: 0 };
    if (u.sicher) folge.sicher++; else folge.unsicher++;
    if (da.has(k.gruppe)) { if (u.sicher && letzte !== k.gruppe) { letzte = k.gruppe; zeigeKarte(da.get(k.gruppe)); status('Diese Karte ist schon eingelesen. Hast du sie mehrfach, tippe auf „+1“.'); } return; }
    if (folge.sicher === 2) nimm(k); else if (folge.unsicher === 5 && !folge.sicher) schlageVor(u.karten);
  }
  function zeichne(u) {
    const { width: b, height: h } = leinwand, S = 'http://www.w3.org/2000/svg', p = document.createElementNS(S, 'polygon'), rh = h * 0.8, rb = rh * 63 / 88;
    p.setAttribute('points', (u.karten.length ? u.q : [[(b - rb) / 2, (h - rh) / 2], [(b + rb) / 2, (h - rh) / 2], [(b + rb) / 2, (h + rh) / 2], [(b - rb) / 2, (h + rh) / 2]]).map(e => e.join()).join(' ')); p.setAttribute('class', u.sicher ? 'sicher' : u.karten.length ? 'unsicher' : 'leer'); $('scanrahmen').replaceChildren(p);
  }
  async function hole(id) { try { return await frage('/cards/' + id); } catch { return null; } }
  async function nimm({ gruppe, id }) {
    const nr = lauf, k = { gruppe, karte: null }; da.set(gruppe, k); letzte = gruppe; status('Karte erkannt, wird geladen …');
    k.karte = await hole(id); if (nr !== lauf) return;
    if (!k.karte) { da.delete(gruppe); folge = null; return status('Scryfall ist gerade nicht erreichbar.'); }
    W.plus(k.karte); zeigeKarte(k); $('scanzahl').textContent = `${da.size} verschiedene Karten in diesem Durchgang`; status(`${k.karte.name} aufgenommen. Nächste Karte, bitte.`);
  }
  function zeigeKarte(k) {
    if (!k.karte) return; zeigt = k; const s = seiten(k.karte)[0], b = (t, f, a = {}) => el('button', { type: 'button', textContent: t, onclick: f, ...a });
    const zahl = el('output', { textContent: `${W.anzahl(k.karte)} im Deck` }), neu = () => { zahl.textContent = `${W.anzahl(k.karte)} im Deck`; };
    $('scankarte').replaceChildren(...(s ? [el('img', { src: s.klein, alt: '' })] : []), el('div', {}, el('b', { textContent: k.karte.name }), el('span', { textContent: `${k.karte.set_name}, Nr. ${k.karte.collector_number}` }), zahl,
      el('div', { className: 'reihe' }, b('+1', () => { W.plus(k.karte); neu(); }), b('−1', () => { W.minus(k.karte); neu(); }), b('Andere Ausgabe', () => W.ausgabe(k.karte, d => { if (d) k.karte = d; zeigeKarte(k); })), b('Falsche Karte', () => { W.minus(k.karte); da.delete(k.gruppe); folge = { gruppe: k.gruppe, sicher: 9, unsicher: 9 }; zeigt = letzte = null; $('scankarte').replaceChildren(); status('Entfernt. Zeig die Karte noch einmal oder gib den Namen unter „Karte hinzufügen“ ein.'); }))));
  }
  async function schlageVor(l) {
    const nr = lauf, f = folge, karten = []; for (const v of l) { const karte = await hole(v.id); if (nr !== lauf || folge !== f || f.sicher) return; if (karte) karten.push({ ...v, karte }); }
    if (!karten.length) return; zeigt = null; status('Nicht ganz sicher. Welche Karte ist es?');
    $('scankarte').replaceChildren(el('div', { className: 'vorschlaege' }, ...karten.map(k => el('button', { type: 'button', onclick: () => { da.set(k.gruppe, k); letzte = k.gruppe; W.plus(k.karte); zeigeKarte(k); status(`${k.karte.name} aufgenommen.`); } }, ...seiten(k.karte).slice(0, 1).map(s => el('img', { src: s.klein, alt: '' })), el('span', { textContent: k.karte.name }))), el('button', { type: 'button', textContent: 'Keine davon', onclick: () => { $('scankarte').replaceChildren(); status('Dreh die Karte ins Licht oder gib den Namen unter „Karte hinzufügen“ ein.'); } })));
  }

  function zeigeVideo(s) { $('scanvideo').srcObject = s; $('scanvideo').play().catch(() => { }); $('scanquelle').hidden = true; $('scanbild').hidden = false; status('Leg eine Karte flach ins Bild oder halte sie in den Rahmen.'); }
  // w: { video(): MediaStream|null, koppeln(beiBild): { bild, code, ende() }|null, kamera(): Promise<MediaStream>, plus, minus, anzahl, ausgabe }
  function starte(w) {
    W = w; lauf++; wartet = false; folge = null; da = new Map(); letzte = zeigt = null; $('scankarte').replaceChildren(); $('scanzahl').textContent = ''; $('scanrahmen').replaceChildren(); starteArbeiter(); takt(lauf);
    const s = w.video?.(); if (s) return zeigeVideo(s);
    $('scanquelle').hidden = false; $('scanbild').hidden = true; status('');
    kopplung = w.koppeln?.(zeigeVideo) || null; $('scankoppeln').hidden = !kopplung; if (kopplung) { $('scanqr').innerHTML = kopplung.bild; $('scancode').textContent = kopplung.code; }
  }
  function beende() { if (!W) return; W = null; lauf++; strom?.getTracks().forEach(t => t.stop()); strom = null; kopplung?.ende(); kopplung = null; $('scanvideo').srcObject = null; }
  $('scankamera').onclick = async () => { const nr = lauf; try { const s = await W.kamera(); if (nr !== lauf) return s.getTracks().forEach(t => t.stop()); strom = s; zeigeVideo(s); } catch (e) { status(e.message); } };
  return { starte, beende };
})();
