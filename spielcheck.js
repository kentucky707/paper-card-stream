// Prüfung vor dem Spiel: Kamera, Schärfe, Mikrofon, Ton und Verbindung, jeweils mit der Lösung, wenn etwas fehlt.
// Alles bleibt im Browser. Das Mikrofon wird nur auf Lautstärke geprüft, nichts wird aufgenommen.

// Wie scharf ist eine Karte? Vergleicht feine mit groben Kanten in zwei aufeinanderfolgenden Bildern (Graustufen, b × h).
// Bildrauschen ist in jedem Bild anders und fällt dadurch heraus. Ab etwa 1,5 Bildpunkten Unschärfe sinkt der Wert unter 0,28.
function kantenschaerfe(g1, g2, b, h) {
  const mittel = (a, r) => {
    const t = new Float32Array(b * h), o = new Float32Array(b * h), n = 2 * r + 1, auf = (v, m) => v < 0 ? 0 : v > m ? m : v;
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * b + auf(x + i, b - 1)]; t[y * b + x] = s / n; }
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[auf(y + i, h - 1) * b + x]; o[y * b + x] = s / n; }
    return o;
  };
  const minus = (a, c) => a.map((v, i) => v - c[i]), m1 = mittel(g1, 1), m2 = mittel(g2, 1), f1 = minus(g1, m1), f2 = minus(g2, m2), c1 = minus(m1, mittel(m1, 3)), c2 = minus(m2, mittel(m2, 3)), rand = Math.round(b * 0.07);
  let fein = 0, grob = 0, summe = 0, n = 0;
  for (let y = rand; y < h - rand; y++) for (let x = rand; x < b - rand; x++) { const i = y * b + x; fein += f1[i] * f2[i]; grob += c1[i] * c2[i]; summe += g1[i]; n++; }
  return { wert: Math.sqrt(Math.max(0, fein) / Math.max(1, grob)), kontrast: Math.sqrt(Math.max(0, grob) / n) / Math.max(1, summe / n) };
}

const Spielcheck = (() => {
  const el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
  const sek = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
  const gut = text => ({ art: 'gut', text }), warte = (text, tipp = '', knopf) => ({ art: 'warte', text, tipp, knopf }), achtung = (text, tipp, knopf) => ({ art: 'achtung', text, tipp, knopf }), fehlt = (text, tipp, knopf) => ({ art: 'fehlt', text, tipp, knopf });

  /* Bewertung. Bekommt nur Messwerte, damit sie sich einzeln prüfen lässt. knopf nennt einen Eintrag aus tun.knoepfe. */
  function kamera(m) {
    if (!m.da) return m.handy ? fehlt('Dein Handy ist verbunden, filmt aber noch nicht.', 'Tippe am Handy auf „Kamera starten“ und erlaube den Zugriff.') : fehlt('Es ist keine Kamera verbunden.', 'Verbinde dein Handy über den QR-Code.', 'kamera');
    if (m.steht > 3000) return fehlt(`Das Bild steht seit ${Math.round(m.steht / 1000)} Sekunden.`, 'Weck das Handy auf und lass die Kameraseite dort im Vordergrund. Hilft das nicht, lade sie am Handy neu.');
    if (m.hell === null) return warte('Warte auf das erste Bild …');
    if (m.hell < 16) return fehlt('Das Bild ist schwarz.', 'Ist die Linse verdeckt oder benutzt eine andere App die Kamera? Schließ andere Kamera-Apps oder wähle am Handy eine andere Kamera.');
    if (m.alter > 1500) return achtung(`Das Bild kommt ${sek(m.alter)} zu spät.`, 'Bring Handy und Computer ins selbe WLAN, näher an den Router, und schalte ein VPN aus.');
    if (Math.max(m.b, m.h) < 1280) return achtung(`Das Bild ist mit ${m.b} × ${m.h} Punkten sehr klein.`, 'Kurz nach dem Start ist das normal. Bleibt es so, ist das WLAN am Handy zu schwach oder eine einfache Kamera gewählt.');
    return gut(`Das Bild kommt an, ${m.b} × ${m.h} Punkte${m.alter === null ? '' : `, ${sek(m.alter)} Verzögerung`}.`);
  }
  function schaerfe(m) {
    if (!m.da) return warte('Wird geprüft, sobald die Kamera läuft.');
    if (!m.bereit) return warte('Wird geprüft, sobald dein Feld eingerichtet ist.', 'Folge dazu den Schritten über dem Tisch.');
    if (!m.karten) return warte('Leg eine Karte offen auf dein Feld.', 'An ihr misst die App, ob das Bild scharf ist. Liegt schon eine da und wird nicht gefunden, mach mehr Licht an.');
    if (!m.probe) return warte('Messe …');
    if (m.probe.breite < 85) return achtung('Die Karten sind im Bild sehr klein.', 'Häng die Kamera tiefer oder zieh den gelben Rahmen enger um dein Spielfeld.', 'feld');
    if (m.probe.hell < 75) return achtung('Die Karten sind sehr dunkel.', 'Mach mehr Licht an, am besten von oben und so, dass sich die Lampe nicht in den Hüllen spiegelt.');
    if (m.probe.wert < 0.25 || m.probe.kontrast < 0.03) return achtung('Die Karten sind unscharf.', 'Wisch die Linse ab und halte kurz die Hand davor, dann stellt das Handy neu scharf. Hilft das nicht, wähle am Handy eine andere Kamera oder häng es etwas höher.');
    return gut('Die Karten sind scharf.');
  }
  function mikrofon(m) {
    if (m.fehler) return fehlt('Der Browser hat das Mikrofon nicht freigegeben.', 'Erlaube es über das Symbol links neben der Adresse und versuch es noch einmal.', 'mikrofonAn');
    if (!m.an) return achtung('Dein Mikrofon ist aus.', 'Sprecht ihr über eine andere App, kann es aus bleiben.', 'mikrofonAn');
    if (m.gehoert) return gut('Dein Mikrofon hört dich.');
    if (m.still > 9000) return achtung('Dein Mikrofon ist an, aber es kommt kein Ton.', 'Ist es am Gerät stummgeschaltet? Sonst wähle ein anderes.', 'geraete');
    return warte('Sag etwas, dann siehst du, ob dein Mikrofon dich hört.');
  }
  function ton(m) {
    if (!m.leute.length) return warte('Wird geprüft, sobald dein Mitspieler da ist.', 'Deine Lautsprecher kannst du schon testen.', 'testton');
    const namen = l => l.map(p => p.name).join(' und '), zu = m.leute.filter(p => p.gesperrt), aus = m.leute.filter(p => p.an === false), offen = m.leute.filter(p => p.an !== false && !p.gehoert);
    if (zu.length) return fehlt('Der Browser hält den Ton zurück.', 'Ein Klick gibt ihn frei.', 'tonFrei');
    if (aus.length) return achtung(`${namen(aus)}: Mikrofon ist aus.`, 'Es lässt sich nur am anderen Gerät einschalten.', 'testton');
    if (offen.length) return warte(`Bitte ${namen(offen)}, etwas zu sagen.`, 'Hörst du nichts, prüf mit dem Testton deine Lautsprecher.', 'testton');
    return gut(`Der Ton von ${namen(m.leute)} kommt an.`);
  }
  function verbindung(m) {
    if (!m.server) return fehlt(m.fehler || 'Keine Verbindung zum Vermittlungsserver.', 'Prüf dein Internet und schalte VPN und Werbeblocker für diese Seite aus. In Brave tippst du dafür auf das Löwen-Symbol.');
    if (!m.leute.length) return warte('Noch niemand gegenüber.', m.gast ? 'Dein Mitspieler muss das Spiel bei sich geöffnet haben.' : 'Schick deinem Mitspieler den Link.', m.gast ? undefined : 'einladen');
    const namen = m.leute.map(p => p.name).join(' und '), lang = Math.max(...m.leute.map(p => p.rtt ?? 0)), umweg = m.leute.some(p => p.weg === 'Umweg');
    if (lang > 0.4) return achtung(`${namen} ist verbunden, aber die Leitung ist langsam (${Math.round(lang * 1000)} ms).`, 'Beendet Downloads und Streams und geht näher an den Router oder ans Kabel.');
    return gut(`${namen} ${m.leute.length > 1 ? 'sind' : 'ist'} verbunden${lang ? `, ${Math.round(lang * 1000)} ms Laufzeit` : ''}${umweg ? ', Umweg über Server' : ''}.`);
  }

  // Merkt sich, ob auf einem Tonkanal schon einmal etwas zu hören war
  class Pegel {
    constructor() { this.kanaele = new Map(); }
    nimm(name, strom) {
      const alt = this.kanaele.get(name); if (alt?.strom === strom) return alt; alt?.quelle?.disconnect(); if (!strom?.getAudioTracks().length) { this.kanaele.delete(name); return null; }
      this.ton ||= new AudioContext(); const quelle = this.ton.createMediaStreamSource(strom), messer = Object.assign(this.ton.createAnalyser(), { fftSize: 1024 }); quelle.connect(messer);
      const k = { strom, quelle, messer, puffer: new Float32Array(1024), wert: 0, laut: 0, gehoert: false, seit: Date.now() }; this.kanaele.set(name, k); return k;
    }
    miss() {
      for (const k of this.kanaele.values()) { k.messer.getFloatTimeDomainData(k.puffer); k.wert = Math.sqrt(k.puffer.reduce((s, v) => s + v * v, 0) / k.puffer.length); k.laut = k.wert > 0.012 ? k.laut + 1 : Math.max(0, k.laut - 1); if (k.laut >= 3) k.gehoert = true; } // kurzes Knacken zählt nicht
    }
    ende() { for (const k of this.kanaele.values()) k.quelle.disconnect(); this.kanaele.clear(); this.ton?.close(); this.ton = null; }
  }
  function testton() {
    const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.connect(g).connect(a.destination); g.gain.setValueAtTime(0, a.currentTime);
    [523, 659, 784].forEach((f, i) => { const t = a.currentTime + i * 0.22; o.frequency.setValueAtTime(f, t); g.gain.linearRampToValueAtTime(0.18, t + 0.03); g.gain.linearRampToValueAtTime(0, t + 0.2); });
    o.start(); o.stop(a.currentTime + 0.75); o.onended = () => a.close();
  }

  // tun: kamera(), schaerfe(), mikrofon(), leute(), verbindung() liefern Messwerte, knoepfe: { name: [Beschriftung, Funktion, schliesst das Fenster] }, allein
  function baue(tun) {
    const pegel = new Pegel(), ZEICHEN = { gut: '✓', warte: '…', achtung: '!', fehlt: '✕' }, WORT = { gut: 'In Ordnung', warte: 'Offen', achtung: 'Hinweis', fehlt: 'Fehlt' };
    const knoepfe = { testton: ['Testton abspielen', testton], ...tun.knoepfe };
    const TEILE = [['kamera', 'Kamera'], ['schaerfe', 'Schärfe'], ...(tun.allein ? [] : [['mikrofon', 'Dein Mikrofon'], ['ton', 'Ton vom Mitspieler'], ['verbindung', 'Verbindung']])];
    const zeilen = Object.fromEntries(TEILE.map(([k, name]) => {
      const z = { zeichen: el('i'), text: el('p'), tipp: el('p', { className: 'klein' }), knopf: el('button', { type: 'button', hidden: true }), stand: '' }; if (k === 'mikrofon') z.pegel = el('meter', { min: 0, max: 1, value: 0, ariaLabel: 'Lautstärke deines Mikrofons' });
      z.knopf.onclick = () => { const [, f, zu] = knoepfe[z.was]; if (zu) d.close(); f(); }; z.e = el('li', {}, z.zeichen, el('div', {}, el('b', { textContent: name }), z.text, z.tipp, ...(z.pegel ? [z.pegel] : [])), z.knopf); return [k, z];
    }));
    const fazit = el('p', { className: 'fazit' }), d = el('dialog', { id: 'spielcheck' }, el('h2', { textContent: 'Prüfung vor dem Spiel' }), fazit, el('ul', {}, ...TEILE.map(([k]) => zeilen[k].e)), el('button', { type: 'button', className: 'haupt', textContent: 'Fertig', onclick: () => d.close() })); fazit.setAttribute('role', 'status'); d.setAttribute('aria-label', 'Prüfung vor dem Spiel'); document.body.append(d);
    let uhr = 0, pegeluhr = 0, lauf = 0, probe = null, probeSeit = 0;
    function setze(k, r) {
      const z = zeilen[k], stand = JSON.stringify(r); if (stand === z.stand) return; z.stand = stand;
      z.e.className = r.art; z.zeichen.textContent = ZEICHEN[r.art]; z.zeichen.setAttribute('role', 'img'); z.zeichen.ariaLabel = WORT[r.art]; z.text.textContent = r.text; z.tipp.textContent = r.tipp || ''; z.tipp.hidden = !r.tipp;
      z.was = r.knopf; z.knopf.hidden = !r.knopf; if (r.knopf) z.knopf.textContent = knoepfe[r.knopf][0];
    }
    async function miss(nr) {
      const k = tun.kamera(), s = tun.schaerfe(); if (!k.da || !s.karten) probe = null; else if (Date.now() - probeSeit > 1500) { probeSeit = Date.now(); const p = await tun.messeSchaerfe().catch(() => null); if (nr !== lauf) return; if (p) probe = p; }
      const erg = { kamera: kamera(k), schaerfe: schaerfe({ ...s, da: k.da, probe }) };
      if (!tun.allein) {
        const mik = tun.mikrofon(), leute = await tun.leute(); if (nr !== lauf) return; const kanal = pegel.nimm('ich', mik.strom);
        erg.mikrofon = mikrofon({ an: !!mik.strom, fehler: mik.fehler, gehoert: !!kanal?.gehoert, still: kanal ? Date.now() - kanal.seit : 0 });
        const l = leute.map(p => ({ ...p, gehoert: !!pegel.nimm(p.name + p.platz, p.strom)?.gehoert })); erg.ton = ton({ leute: l }); erg.verbindung = verbindung({ ...tun.verbindung(), leute: l });
      }
      for (const [t, r] of Object.entries(erg)) setze(t, r);
      const arten = Object.values(erg).map(r => r.art), zahl = a => arten.filter(x => x === a).length, schlecht = zahl('fehlt') + zahl('achtung'), offen = zahl('warte');
      const t = schlecht ? `${schlecht === 1 ? 'Ein Punkt braucht' : `${schlecht} Punkte brauchen`} noch etwas.` : offen ? `Bisher ist alles gut, ${offen === 1 ? 'ein Punkt ist' : `${offen} Punkte sind`} noch offen.` : 'Alles in Ordnung, ihr könnt loslegen.'; if (fazit.textContent !== t) fazit.textContent = t;
    }
    d.addEventListener('close', () => { lauf++; clearTimeout(uhr); clearInterval(pegeluhr); pegel.ende(); });
    return {
      oeffne() {
        if (d.open) return; const nr = ++lauf; probe = null; probeSeit = 0; d.showModal();
        (async function weiter() { try { await miss(nr); } catch (e) { console.warn('Prüfung', e); } if (nr === lauf) uhr = setTimeout(weiter, 500); })();
        pegeluhr = setInterval(() => { pegel.miss(); const k = pegel.kanaele.get('ich'), m = zeilen.mikrofon?.pegel; if (m) { m.hidden = !k; m.value = k ? Math.min(1, Math.sqrt(k.wert) * 1.8) : 0; } }, 100);
      },
    };
  }
  return { baue, bewerte: { kamera, schaerfe, mikrofon, ton, verbindung } };
})();
