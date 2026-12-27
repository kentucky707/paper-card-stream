// Fingergesten über die Webcam: ein Ring aus Zeigefinger und Daumen, ruhig gehalten, beendet den eigenen Zug.
// Handpunkte nach MediaPipe: 0 Handgelenk, 4 Daumenspitze, 5 bis 8 Zeigefinger, 9 bis 12 Mittelfinger, 13 bis 16 Ringfinger, 17 bis 20 kleiner Finger
const Ring = {
  HALTEN: 1500, LUECKE: 350, // ms: so lange halten, so lange darf die Hand zwischendurch unerkannt bleiben
  groesse: h => Math.max(Ring.weg(h[0], h[9]), 1.3 * Ring.weg(h[5], h[17])),
  weg: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  mitte: h => [(h[4][0] + h[8][0]) / 2, (h[4][1] + h[8][1]) / 2],
  // Spitzen berühren sich, dazwischen ist ein Loch, die übrigen Finger sind gestreckt, die Hand zeigt nach oben. Ein Griff um eine Karte erfüllt das nicht.
  ist(h, breite) {
    const g = Ring.groesse(h), weg = Ring.weg;
    if (g < breite * 0.03 || weg(h[4], h[8]) > g * 0.3) return false;
    const loch = [2, 3, 4, 8, 7, 6, 5].map(i => h[i]); let f = 0;
    loch.forEach((p, i) => { const q = loch[(i + 1) % loch.length]; f += p[0] * q[1] - q[0] * p[1]; });
    if (Math.abs(f) / 2 < g * g * 0.09) return false;
    const gestreckt = [[12, 10], [16, 14], [20, 18]].filter(([spitze, gelenk]) => { const v = weg(h[spitze], h[0]) / weg(h[gelenk], h[0]); return v > 1.2 && v < 1.8; }).length;
    return gestreckt >= 2 && h[0][1] - h[9][1] > 0.5 * weg(h[0], h[9]);
  },
};
// Zählt, wie lange der Ring ruhig gehalten wird. nimm() liefert 0 bis 1, bei 1 ist die Geste fertig und zählt erst nach dem Loslassen wieder.
class RingUhr {
  constructor() { this.gesperrt = false; this.leer(); }
  leer() { this.seit = this.zuletzt = 0; this.treffer = 0; this.ort = null; }
  sperre() { this.gesperrt = true; this.frei = 0; this.leer(); }
  nimm(haende, breite, t) {
    const da = haende.filter(h => Ring.ist(h, breite)), nah = h => this.ort ? Ring.weg(Ring.mitte(h), this.ort) / Ring.groesse(h) : 0;
    const h = da.sort((a, b) => nah(a) - nah(b))[0];
    if (this.gesperrt) { if (h) this.frei = 0; else if (!this.frei) this.frei = t; else if (t - this.frei > 500) this.gesperrt = false; return 0; }
    if (!h) { if (this.seit && t - this.zuletzt > Ring.LUECKE) this.leer(); return this.stand(this.zuletzt); }
    if (this.seit && (nah(h) > 0.6 || t - this.zuletzt > 900)) this.leer(); // bewegt oder zu lange kein Bild
    if (!this.seit) { this.seit = t; this.ort = Ring.mitte(h); }
    this.zuletzt = t; this.treffer++;
    const s = this.stand(t); if (s < 1) return s;
    this.sperre(); return 1;
  }
  stand(t) { return this.seit ? Math.min((t - this.seit) / Ring.HALTEN, this.treffer < 4 ? 0.99 : 1) : 0; }
}

const Gesten = {
  // tun: video(), bereit() (Webcam läuft), dran() (Zug gehört mir), beende(), lies(k, sonst), merke(k, wert), notiz(text)
  baue(tun) {
    const knopf = document.getElementById('gesten'), info = document.getElementById('gesteninfo'), anzeige = document.getElementById('geste');
    let an = !!tun.lies('gesten', false), arbeiter = null, laedt = false, uhr = 0, unterwegs = false, dauern = [], fehler = '', runde = 0; const ring = new RingUhr();
    const zeige = p => { anzeige.classList.toggle('da', p > 0.08); anzeige.style.setProperty('--p', p); };
    const male = () => {
      knopf.textContent = an ? 'Fingergesten ausschalten' : 'Fingergesten einschalten'; knopf.setAttribute('aria-pressed', an);
      info.hidden = !an && !fehler; info.className = `klein${fehler ? ' fehler' : ''}`;
      info.textContent = fehler || (!tun.bereit() ? 'Schalte dazu deine Webcam ein.' : laedt ? 'Handerkennung wird geladen, beim ersten Mal rund 19 MB …' : 'Zug beenden: Zeigefinger und Daumen zum Ring schließen, die anderen Finger strecken und etwa zwei Sekunden in die Webcam halten.');
    };
    const schluss = () => { runde++; clearTimeout(uhr); arbeiter?.terminate(); arbeiter = null; laedt = unterwegs = false; dauern = []; ring.leer(); zeige(0); };
    const aus = text => { schluss(); an = false; fehler = text; tun.merke('gesten', false); if (text) tun.notiz(text); male(); };
    const plane = ms => { clearTimeout(uhr); uhr = setTimeout(schau, ms); };
    // Nur im eigenen Zug wird überhaupt gerechnet
    async function schau() {
      if (!arbeiter || laedt || unterwegs) return;
      const v = tun.video();
      if (!tun.bereit() || !tun.dran() || document.hidden || v.readyState < 2) { ring.leer(); zeige(0); return plane(500); }
      const r = runde; unterwegs = true;
      try { const bild = await createImageBitmap(v); if (r !== runde) return bild.close(); arbeiter.postMessage({ bild }, [bild]); }
      catch { if (r === runde) { unterwegs = false; plane(500); } }
    }
    function ergebnis(d) {
      unterwegs = false; if (!tun.bereit() || !tun.dran()) { ring.leer(); zeige(0); return plane(500); }
      if (dauern.push(d.dauer) > 20) dauern.shift();
      if (dauern.length === 20 && [...dauern].sort((a, b) => a - b)[10] > 300) return aus('Fingergesten sind aus: Dieses Gerät rechnet dafür zu langsam.');
      const p = ring.nimm(d.haende, d.breite, performance.now()); zeige(p >= 1 ? 0 : p);
      if (p >= 1) tun.beende();
      plane(Math.max(p > 0 && p < 1 ? 100 : 250, d.dauer * 2)); // höchstens ein Drittel eines Kerns
    }
    function lade() {
      if (arbeiter) return; laedt = true; arbeiter = new Worker('gesten-worker.js');
      const kaputt = () => aus('Die Handerkennung ließ sich nicht laden. Prüf die Internetverbindung und schalte die Gesten noch einmal ein.');
      arbeiter.onerror = kaputt;
      arbeiter.onmessage = ({ data: d }) => { if (d.fehler) return kaputt(); if (d.bereit) { laedt = false; male(); return schau(); } ergebnis(d); };
      arbeiter.postMessage({ start: true });
    }
    // Geladen wird erst, wenn Gesten und Webcam an sind. Ohne Webcam gibt der Worker seinen Speicher wieder frei.
    const stand = () => { if (an && tun.bereit()) lade(); else if (arbeiter) schluss(); male(); };
    knopf.onclick = () => { fehler = ''; an = !an; tun.merke('gesten', an); if (!an) schluss(); stand(); };
    stand();
    return { stand, sperre: () => { ring.sperre(); zeige(0); } };
  },
};
