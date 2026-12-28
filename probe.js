// Probetisch: eine simulierte, schräg stehende Kamera über einer Matte mit erfundenen Karten.
class Probetisch {
  constructor(variante = 0) {
    this.flach = Object.assign(document.createElement('canvas'), { width: 1830, height: 1065 });
    this.kamera = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 });
    this.variante = variante; this.zug = 0;
  }
  async start() {
    this.bild = new Bild(this.kamera);
    this.matte = new Image();
    this.matte.src = 'data:image/svg+xml,' + encodeURIComponent(matteSVG(VORLAGEN.commander));
    await this.matte.decode();
    this.male(true);
    this.takt = setInterval(() => { this.zug++; this.male(); }, 6000);
    this.bildtakt = setInterval(() => this.filme(), 100);
    this.filme();
    this.stream = this.kamera.captureStream(10);
    return this.stream;
  }
  stopp() { clearInterval(this.takt); clearInterval(this.bildtakt); this.stream?.getTracks().forEach(t => t.stop()); }
  // Vergleichsbilder der erfundenen Karten, wie sie sonst von Scryfall kommen
  vorlagen() {
    const S = 4, aus = []; this.probe = true;
    for (const d of this.alle()) {
      const k = Object.assign(document.createElement('canvas'), { width: 63 * S, height: 88 * S }), c = k.getContext('2d'); c.scale(S / 3, S / 3); this.karte(c, 0, 0, d);
      aus.push({ name: d[0], typ: { Kreatur: 'Creature', Artefakt: 'Artifact', Verzauberung: 'Enchantment', Land: 'Land', 'Legendäre Kreatur': 'Legendary Creature', Spontanzauber: 'Instant' }[d[2]], img: k.toDataURL('image/jpeg', 0.9), m: merkmalAusBild(k) });
    }
    return aus;
  }
  alle() { const [K, l, ln] = this.satz(); return [...K, ['Alte Laterne', '#8b8f96', 'Artefakt'], ['Stille Eide', '#c9a13b', 'Verzauberung'], [ln, l, 'Land'], ['Ilva, die Wandernde', '#a33b6b', 'Legendäre Kreatur', '4/4'], ['Kurzer Prozess', '#5b4a78', 'Spontanzauber']]; }
  karte(c, x, y, [name, farbe, typ, wert], getappt) {
    const s = 3; c.save(); c.translate((x + 31.5) * s, (y + 44) * s); if (getappt) c.rotate(Math.PI / 2); c.scale(s, s); c.translate(-31.5, -44);
    const f = (st, ...r) => { c.fillStyle = st; c.beginPath(); c.roundRect(...r); c.fill(); };
    c.shadowColor = '#0006'; c.shadowBlur = 9; f('#17120f', 0, 0, 63, 88, 3); c.shadowBlur = 0;
    f(farbe, 2.5, 2.5, 58, 83, 2); f('#fbf4e4', 4, 4, 55, 7, 1.5); f('#fbf4e4', 4, 50, 55, 6, 1.5); f('#f6ecd6', 4, 58, 55, 25, 1);
    // Abstraktes Bild, aus dem Namen gewürfelt, damit jede Karte anders aussieht
    let z = 7; for (const b of name) z = (z * 31 + b.charCodeAt(0)) % 99991; const wurf = n => (z = (z * 7919 + 13) % 99991) % n;
    c.save(); c.beginPath(); c.rect(4, 13, 55, 35); c.clip(); c.fillStyle = `hsl(${wurf(360)} 45% ${25 + wurf(45)}%)`; c.fillRect(4, 13, 55, 35);
    for (let i = 0; i < 6; i++) { c.fillStyle = `hsl(${wurf(360)} 60% ${20 + wurf(65)}%)`; c.beginPath(); c.arc(4 + wurf(55), 13 + wurf(35), 5 + wurf(11), 0, 7); c.fill(); }
    c.restore();
    c.fillStyle = '#1b1410'; c.font = 'bold 4.6px Georgia'; c.fillText(name, 5.5, 9.2, 52); c.font = '4px Georgia'; c.fillText(typ, 5.5, 54.4);
    c.fillStyle = '#1b141066'; for (let i = 0; i < 4; i++) c.fillRect(7, 62 + i * 4, 46 - i * 7, 1);
    if (wert) { f('#fbf4e4', 46, 77, 13, 7, 2); c.fillStyle = '#1b1410'; c.font = 'bold 5px Georgia'; c.fillText(wert, 48.5, 82.3); }
    c.restore();
  }
  satz() {
    const K = [
      [['Moorwächter', '#5b4a78', 'Kreatur', '3/3'], ['Glutfuchs', '#c4502f', 'Kreatur', '2/1'], ['Turmfalke', '#c9a13b', 'Kreatur', '1/2']],
      [['Quellnixe', '#2f7ea3', 'Kreatur', '1/3'], ['Dornriese', '#4f7d3a', 'Kreatur', '5/4'], ['Pilzhirte', '#4f7d3a', 'Kreatur', '2/2']],
    ][this.variante];
    return [K, this.variante ? '#4f7d3a' : '#c4502f', this.variante ? 'Farnwald' : 'Aschefeld'];
  }
  male(leer) {
    const c = this.flach.getContext('2d'), a = this.zug % 4;
    c.drawImage(this.matte, 0, 0, 1830, 1065); if (leer) return;
    const [K, l, ln] = this.satz();
    this.karte(c, 110, 18, K[0], a === 2); this.karte(c, 210, 18, K[1], a >= 1); if (a !== 0) this.karte(c, 310, 18, K[2]);
    this.karte(c, 120, 134, ['Alte Laterne', '#8b8f96', 'Artefakt']); this.karte(c, 225, 134, ['Stille Eide', '#c9a13b', 'Verzauberung']);
    for (let i = 0; i < 5; i++) this.karte(c, 98 + i * 86 + (i < a ? 6 : 0), 249, [ln, l, 'Land'], i < a);
    this.karte(c, 11.5, 39, ['Ilva, die Wandernde', '#a33b6b', 'Legendäre Kreatur', '4/4']);
    this.karte(c, 535.5, 133.5, ['Kurzer Prozess', '#5b4a78', 'Spontanzauber']);
    c.fillStyle = '#4a1720'; c.beginPath(); c.roundRect(535.5 * 3, 39 * 3, 189, 264, 9); c.fill(); c.strokeStyle = '#d9b25f'; c.lineWidth = 6; c.strokeRect(535.5 * 3 + 16, 39 * 3 + 16, 157, 232);
  }
  filme() {
    const ecken = this.variante ? [[0.09, 0.13], [0.93, 0.07], [0.96, 0.92], [0.06, 0.95]] : [[0.12, 0.1], [0.9, 0.12], [0.96, 0.93], [0.05, 0.9]];
    const H = homographie(ecken, EINHEIT);
    this.bild.zeichne(this.flach, H, [{ r: [0, 0, 1, 1], d: [0, 0, 1920, 1080] }], { hell: 0.85, grund: [0.36, 0.25, 0.17] });
  }
}
