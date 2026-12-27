// Friedhof merken und durchsuchen. Die Kamera sieht meist nur die oberste Karte, deshalb führt jeder Tisch für seinen Friedhof eine Liste.
// Zugänge kommen aus der Erkennung. Abgänge ergeben sich aus dem, was danach zu sehen ist: Die Karte darunter liegt frei, oder die Karte
// taucht woanders auf und es gibt laut Deckliste keine weitere. Bleibt es mehrdeutig, fragt die App den Besitzer. Es gibt keine Spielregeln.
const Friedhof = (() => {
  const RUHE = 1200, RUHE_OFFEN = 5000, RUHE_WOANDERS = 2500, LEER = 3000, LEER_FRAGE = 12000, MERKEN = 90000, FRAGEDAUER = 45000, HOECHSTENS = 250, FOTOS = 12;
  const STANDARDLAND = /^(Snow-Covered )?(Plains|Island|Swamp|Mountain|Forest|Wastes)$/, weit = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const istZone = z => /friedhof|graveyard/i.test(z?.name || '');

  class Ablage {
    // kopien(name): so oft steht die Karte in der Deckliste, Infinity wenn unbekannt
    constructor({ kopien = () => Infinity, foto = () => null, geaendert = () => { }, meldung = () => { } } = {}) {
      Object.assign(this, { kopien, foto, geaendert, meldung }); this.nr = 0; this.leere(); this.warteLeer = false;
    }
    leere() { this.warteLeer = true; this.liste = []; this.raus = []; this.fragen = []; this.neustart(); this.geaendert(); }
    // warteLeer: nach dem Aufräumen zählt der alte Stapel nicht mehr, erst wieder, was auf die geräumte Zone kommt
    // Die Erkennung fängt von vorn an: Kennungen gelten nicht mehr, die Liste schon
    neustart() { this.oben = new Set(); this.bekannt = new Map(); this.verschwunden = []; this.ignoriert = new Set(); this.abgleichen = true; this.leerSeit = 0; this.anlauf = 0; }
    lade(d) { const p = pruefe(d); this.liste = p.liste.map(k => ({ ...k, nr: ++this.nr })); this.raus = p.raus.map(k => ({ ...k, nr: ++this.nr })); this.fragen = []; this.warteLeer = false; this.neustart(); this.geaendert(); }
    daten() { const f = new Set(this.liste.filter(k => k.foto).slice(-FOTOS)), d = k => ({ nr: k.nr, name: k.name, img: k.img, ...(k.foto && f.has(k) && { foto: k.foto }) }); return { liste: this.liste.map(d), raus: this.raus.map(({ nr, name, img }) => ({ nr, name, img })) }; }

    anzahl(name) { return this.liste.filter(k => k.name === name).length; }
    rein(s) {
      const k = { nr: ++this.nr, name: s.name || '', img: s.img || null, id: s.id, ebene: s.ebene }; if (!k.name) k.foto = this.foto(s);
      this.liste.push(k); if (this.liste.length > HOECHSTENS) this.liste.shift(); this.oben.add(k.nr); this.neu = true; return k;
    }
    nimm(nr, still) { // eine Karte verlässt den Friedhof
      const i = this.liste.findIndex(k => k.nr === nr); if (i < 0) return null; const [k] = this.liste.splice(i, 1); this.oben.delete(nr); this.neu = true;
      if (!still) { this.raus.unshift(k); this.raus.length = Math.min(this.raus.length, 12); this.meldung(`${k.name || 'Unbekannte Karte'} verlässt den Friedhof`); }
      this.fragen = this.fragen.filter(f => f.nr !== nr && f.dazu !== nr); return k;
    }
    hoch(k, s) { this.liste.splice(this.liste.indexOf(k), 1); this.liste.push(k); k.id = s.id; k.ebene = s.ebene; this.oben.add(k.nr); this.neu = true; }
    fertig() { if (this.neu) { this.neu = false; this.geaendert(); } }

    /* Von Hand */
    entferne(nr) { const k = this.liste.find(k => k.nr === nr); if (!k) return; if (this.oben.has(nr)) this.ignoriert.add(k.ebene); this.nimm(nr); this.fertig(); } // liegt sie noch da, nicht gleich wieder aufnehmen
    einfuegen(k) { // unter die sichtbaren Karten
      const i = this.liste.findIndex(x => this.oben.has(x.nr)); this.liste.splice(i < 0 ? this.liste.length : i, 0, { nr: ++this.nr, name: k.name, img: k.img || null, ...(k.foto && { foto: k.foto }), fest: true }); this.neu = true; this.fertig();
    }
    zurueck(nr) { const i = this.raus.findIndex(k => k.nr === nr); if (i < 0) return; const [k] = this.raus.splice(i, 1); this.einfuegen(k); }
    frage(f, jetzt) { if (this.fragen.some(x => x.art === f.art && x.nr === f.nr)) return; this.fragen.push({ ...f, seit: jetzt }); this.neu = true; }
    antworte(f, ja) {
      this.fragen = this.fragen.filter(x => x !== f); this.neu = true;
      if (ja && f.art === 'raus') { if (f.dazu) this.nimm(f.dazu, true); this.nimm(f.nr); if (f.unten) { const k = this.liste.find(k => k.nr === f.unten); if (k) this.hoch(k, f.sicht); } }
      if (ja && f.art === 'zweite') { const k = this.liste.find(k => k.nr === f.nr); if (k) this.einfuegen({ name: k.name, img: k.img }); }
      if (ja && f.art === 'leer') for (const k of this.liste.slice()) this.nimm(k.nr);
      this.fertig();
    }

    /* Ein Durchgang. karten: { id, ebene, name, img, x, y (Millimeter), hier, da, fest, verdeckt }, rest: im Friedhof liegt etwas Unerkanntes */
    pruefe(karten, rest, jetzt = Date.now()) {
      this.anlauf ||= jetzt; const vorher = this.fragen.length; this.fragen = this.fragen.filter(f => f.art === 'leer' || jetzt - f.seit < FRAGEDAUER); if (vorher !== this.fragen.length) this.neu = true;
      this.verschwunden = this.verschwunden.filter(v => jetzt - v.seit < MERKEN);
      const da = new Set(karten.map(k => k.id));
      for (const [id, b] of this.bekannt) if (!da.has(id)) { this.bekannt.delete(id); this.fort(b, jetzt); }
      for (const k of karten) {
        const b = this.bekannt.get(k.id); if (b && b.name === k.name && b.hier === k.hier) { if (!k.da) b.weg ||= jetzt; else b.weg = 0; continue; }
        if (b && b.name === k.name) this.fort(b, jetzt);
        this.bekannt.set(k.id, { name: k.name, img: k.img, hier: k.hier, seit: jetzt, weg: 0, reif: false });
      }
      this.pruefeHier(karten.filter(k => k.hier), rest, jetzt);
      this.pruefeWoanders(karten.filter(k => !k.hier && k.da && k.name && !k.verdeckt), jetzt);
      this.fertig();
    }
    fort(b, jetzt) { if (!b.hier && b.name && jetzt - b.seit > 800) this.verschwunden.push({ name: b.name, seit: jetzt }); }
    vonDraussen(name) { const i = this.verschwunden.findIndex(v => v.name === name); if (i < 0) return false; this.verschwunden.splice(i, 1); return true; }

    pruefeHier(hier, rest, jetzt) {
      for (const e of this.ignoriert) if (!hier.some(s => s.ebene === e)) this.ignoriert.delete(e);
      const leer = !hier.length && !rest; if (this.warteLeer) { if (!leer) return; this.warteLeer = false; } if (!leer) { this.leerSeit = 0; const n = this.fragen.length; this.fragen = this.fragen.filter(f => f.art !== 'leer'); if (n !== this.fragen.length) this.neu = true; }
      if (leer) {
        this.leerSeit ||= jetzt; if (jetzt - this.leerSeit < LEER) return;
        if (this.liste.length === 1 && this.oben.has(this.liste[0].nr)) this.nimm(this.liste[0].nr);
        this.oben.clear(); this.abgleichen = true; // Stapel in der Hand: beim Zurücklegen nichts doppelt zählen
        if (this.liste.length && jetzt - this.leerSeit > LEER_FRAGE && !this.leerGefragt && jetzt - this.anlauf > LEER_FRAGE) { this.leerGefragt = true; this.frage({ art: 'leer', nr: 0 }, jetzt); }
        return;
      }
      this.leerGefragt = false;
      const reif = s => { const b = this.bekannt.get(s.id); return s.da && jetzt - b.seit >= (s.name ? RUHE : RUHE_OFFEN); };
      if (rest || hier.some(s => !reif(s))) return; // erst entscheiden, wenn Ruhe ist
      const sicht = hier.filter(s => !s.verdeckt && !this.ignoriert.has(s.ebene)).sort((a, b) => a.ebene - b.ebene), alt = this.liste.filter(k => this.oben.has(k.nr)), neu = [];
      for (const s of sicht) {
        const k = alt.find(k => k.ebene === s.ebene) || alt.find(k => k.id === s.id); if (!k) { neu.push(s); continue; }
        const selbst = k.ebene === s.ebene;
        if (!selbst && k.name && k.name === s.name && this.kopien(s.name) > this.anzahl(s.name)) { // gleiche Karte noch einmal hingelegt oder nur verrutscht?
          if (this.vonDraussen(s.name)) { neu.push({ ...s, sicher: true }); continue; }
          if (!STANDARDLAND.test(s.name) && weit(k, s) > 4) this.frage({ art: 'zweite', nr: k.nr, name: k.name }, jetzt);
        }
        alt.splice(alt.indexOf(k), 1);
        if (s.name && (k.name !== s.name || k.img !== s.img)) { Object.assign(k, { name: s.name, img: s.img || null }); delete k.foto; this.neu = true; } // inzwischen erkannt oder berichtigt
        k.ruhig = selbst && weit(k, s) < 8; Object.assign(k, { id: s.id, ebene: s.ebene, x: s.x, y: s.y });
      }
      const lage = (k, s) => { k.x = s.x; k.y = s.y; };
      if (!neu.length) {
        // Alle anderen liegen unverändert, eine fehlt: Sie wurde herausgenommen. Sonst wurde der Stapel zusammengeschoben.
        const rest = this.liste.filter(k => this.oben.has(k.nr) && !alt.includes(k)); if (rest.length && rest.every(k => k.ruhig)) for (const k of alt) this.nimm(k.nr); else for (const k of alt) this.oben.delete(k.nr);
        return;
      }
      const verdeckt = name => this.liste.filter(k => k.name === name && !this.oben.has(k.nr)).pop();
      if (this.abgleichen || neu.length > 1) { // Start, zurückgelegter oder aufgefächerter Stapel: Bekanntes wiederfinden
        for (const k of alt) this.oben.delete(k.nr);
        for (const s of neu) { const k = s.name && (this.voll(s.name) || !s.sicher && !(!this.abgleichen && this.vonDraussen(s.name))) && verdeckt(s.name); if (k) { this.hoch(k, s); lage(k, s); } else lage(this.rein(s), s); }
        this.abgleichen = false; return;
      }
      const [s] = neu, k = s.sicher ? null : s.name ? verdeckt(s.name) : null, unten = alt.length ? this.liste[this.liste.indexOf(alt[0]) - 1] : null, direkt = k && k === unten;
      const gelegt = s.sicher || s.name && k?.ebene !== s.ebene && this.vonDraussen(s.name); // lag eben noch woanders auf dem Tisch
      const aufgedeckt = k && (k.ebene === s.ebene || !gelegt && this.kopien(s.name) - this.anzahl(s.name) - this.woanders(s.name) <= 0);
      if (aufgedeckt) { if (direkt) for (const w of alt) this.nimm(w.nr); for (const w of alt) this.oben.delete(w.nr); this.hoch(k, s); lage(k, s); return; }
      for (const w of alt) this.oben.delete(w.nr);
      if (k && this.voll(s.name)) { this.hoch(k, s); lage(k, s); return; } // stand noch in der Liste, obwohl sie zwischendurch im Spiel war
      const n = this.rein(s); lage(n, s);
      // Neue Karte darauf oder oberste weggenommen? Beides sieht gleich aus, das weiß nur der Spieler.
      if (alt.length === 1 && unten && (direkt || !s.name) && !gelegt) this.frage({ art: 'raus', nr: alt[0].nr, name: alt[0].name, dazu: n.nr, unten: unten.nr, sicht: { id: s.id, ebene: s.ebene } }, jetzt);
    }
    voll(name) { return this.anzahl(name) >= this.kopien(name); }
    woanders(name) { let n = 0; for (const b of this.bekannt.values()) if (!b.hier && b.name === name && !b.weg) n++; return n; }

    pruefeWoanders(dort, jetzt) {
      const reif = [];
      for (const s of dort) {
        const b = this.bekannt.get(s.id); if (!s.fest || jetzt - b.seit < RUHE_WOANDERS) continue; reif.push(s); if (b.reif) continue; b.reif = true;
        if (this.vonDraussen(s.name) || jetzt - this.anlauf < 8000) continue;
        const zweifel = this.fragen.find(f => f.art === 'raus' && f.dazu && f.name === s.name); if (zweifel) { this.antworte(zweifel, true); continue; }
        const k = this.liste.filter(k => k.name === s.name && !this.oben.has(k.nr)).pop();
        if (k && !STANDARDLAND.test(s.name) && this.zuviel(s.name, reif) <= 0) this.frage({ art: 'raus', nr: k.nr, name: k.name }, jetzt);
      }
      for (const name of new Set(reif.map(s => s.name))) for (let n = this.zuviel(name, reif); n > 0; n--) { // mehr Exemplare, als im Deck stehen: eines kam aus dem Friedhof
        const k = this.liste.filter(k => k.name === name && !this.oben.has(k.nr) && !k.fest).pop(); if (!k) break; this.nimm(k.nr);
      }
    }
    zuviel(name, reif) { return this.anzahl(name) + reif.filter(s => s.name === name).length - this.kopien(name); }
  }

  // Daten vom Gegenüber und aus dem Speicher nie ungeprüft übernehmen
  const FOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,40000}$/;
  function pruefe(d) {
    let fotos = 0; const l = (a, n) => (Array.isArray(a) ? a : []).slice(0, n).filter(k => k && typeof k === 'object').map((k, i) => ({ nr: Number.isInteger(k.nr) ? k.nr : -i - 1, name: typeof k.name === 'string' ? k.name.slice(0, 100) : '', img: typeof k.img === 'string' && BILD_OK.test(k.img) ? k.img : null, ...(typeof k.foto === 'string' && FOTO.test(k.foto) && fotos++ < FOTOS && { foto: k.foto }) }));
    return { liste: l(d?.liste, HOECHSTENS), raus: l(d?.raus, 12) };
  }
  // Wie oft steht eine Karte in der Deckliste? Doppelseitige Karten heißen dort oft nur wie ihre Vorderseite.
  function zaehler(text) {
    const m = new Map(); for (const k of deckzeilen(text || '')) { const n = k.name.toLowerCase().split(/\s*\/\/?\s*/)[0]; m.set(n, (m.get(n) || 0) + k.anzahl); }
    return name => m.get(name.toLowerCase().split(' // ')[0]) || Infinity; // fehlt sie, zum Beispiel wegen eines deutschen Namens, lieber fragen als raten
  }

  /* Fenster und Fragen */
  const el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
  const knopf = (t, f, className = '') => el('button', { type: 'button', textContent: t, onclick: f, className });
  const heisst = k => k.name || 'Unbekannte Karte', stueck = n => n === 1 ? '1 Karte' : `${n} Karten`;
  // ablage: die eigene Liste, namen(): Vorschläge zum Nachtragen, suche(name): Karte mit Bild oder null
  function fenster({ ablage, namen, suche }) {
    document.getElementById('friedhofdialog')?.remove(); document.getElementById('friedhoffrage')?.remove();
    const titel = el('h2'), text = el('p', { className: 'klein' }), feld = el('input', { type: 'search', placeholder: 'Karte suchen', ariaLabel: 'Im Friedhof suchen', autocomplete: 'off' }), gross = el('div', { className: 'friedhofgross' }), raster = el('div', { className: 'friedhofkarten' }), raus = el('div', { className: 'friedhofraus' });
    const vorschlag = el('datalist', { id: 'friedhofnamen' }), plus = el('input', { ariaLabel: 'Karte nachtragen', placeholder: 'Kartenname', autocomplete: 'off' }), info = el('p', { className: 'klein' }); plus.setAttribute('list', 'friedhofnamen'); info.setAttribute('role', 'status');
    const form = el('form', {}, el('label', {}, 'Karte nachtragen', plus), el('button', { textContent: 'Hinzufügen' }), vorschlag), hand = el('details', {}, el('summary', { textContent: 'Fehlt eine Karte?' }), el('p', { className: 'klein', textContent: 'Die Kamera sieht nur, was obenauf liegt. Legst du mehrere Karten auf einmal ab, trag die unteren hier nach.' }), form, info);
    const D = el('dialog', { id: 'friedhofdialog' }, el('div', { className: 'friedhofkopf' }, el('div', {}, titel, text), knopf('Schließen', () => D.close())), feld, el('div', { className: 'friedhofmitte' }, raster, gross), raus, hand);
    const F = el('div', { id: 'friedhoffrage', hidden: true }); F.setAttribute('role', 'status'); document.body.append(D, F);
    let Q = null, gewaehlt = null, gemalt = '';
    feld.oninput = () => male();
    form.onsubmit = async e => { e.preventDefault(); const n = plus.value.trim(); if (!n) return; info.textContent = 'Suche …'; const k = await suche(n).catch(() => null); if (!k) { info.textContent = 'Diese Karte habe ich nicht gefunden.'; return; } ablage.einfuegen(k); plus.value = ''; info.textContent = `${k.name} nachgetragen.`; };
    const bild = k => k.img || k.foto ? el('img', { src: k.img || k.foto, alt: heisst(k), loading: 'lazy' }) : el('span', { textContent: heisst(k) });
    function male() {
      if (!D.open || !Q) return; const { liste, raus: r } = Q.daten(), stand = JSON.stringify([liste, r, gewaehlt, feld.value, Q.titel()]); if (stand === gemalt) return; gemalt = stand;
      const wort = feld.value.trim().toLowerCase(), l = liste.slice().reverse(), treffer = l.filter(k => heisst(k).toLowerCase().includes(wort)); // oberste zuerst
      titel.textContent = Q.titel(); text.textContent = !liste.length ? 'Der Friedhof ist leer.' : `${wort ? `${treffer.length} von ${stueck(liste.length)}` : stueck(liste.length)}, die oberste zuerst. Karte antippen zeigt sie groß.`;
      feld.hidden = !liste.length; hand.hidden = !Q.eigen;
      const da = treffer.find(k => k.nr === gewaehlt) || treffer[0]; gross.hidden = !da; D.classList.toggle('leer', !da);
      const oben = raster.scrollTop; raster.replaceChildren(...treffer.map(k => { const b = el('button', { type: 'button', title: heisst(k), onclick: () => { gewaehlt = k.nr; male(); } }, bild(k)); b.setAttribute('aria-pressed', k === da); return b; })); raster.scrollTop = oben;
      if (da) gross.replaceChildren(bild(da), el('b', { textContent: heisst(da) }), ...(Q.eigen ? [knopf('Aus dem Friedhof nehmen', () => ablage.entferne(da.nr))] : []));
      raus.hidden = !r.length; raus.replaceChildren(el('h3', { textContent: 'Zuletzt herausgenommen' }), el('ul', {}, ...r.map(k => el('li', {}, el('span', { textContent: heisst(k) }), ...(Q.eigen ? [knopf('Zurücklegen', () => ablage.zurueck(k.nr), 'still')] : [])))));
    }
    function frage() { // nur dem Besitzer, eine nach der anderen, blockiert nichts
      const f = ablage.fragen[0]; F.hidden = !f; if (!f) return F.replaceChildren(); const n = f.name || 'die oberste Karte';
      F.replaceChildren(el('span', { textContent: f.art === 'leer' ? `Dein Friedhof liegt leer, gemerkt sind ${stueck(ablage.liste.length)}. Liste leeren?` : f.art === 'zweite' ? `Liegt ${n} jetzt zweimal im Friedhof?` : f.dazu ? `Hast du ${n} vom Friedhof genommen?` : `Kommt ${n} aus deinem Friedhof?` }), knopf('Ja', () => ablage.antworte(f, true), 'haupt'), knopf('Nein', () => ablage.antworte(f, false)));
    }
    return {
      // q: { titel(), daten(): { liste, raus }, eigen }
      oeffne(q) { Q = q; gewaehlt = null; gemalt = ''; feld.value = ''; info.textContent = ''; if (q.eigen) vorschlag.replaceChildren(...namen().map(value => el('option', { value }))); if (!D.open) D.showModal(); male(); },
      neu() { male(); frage(); },
    };
  }
  // Schild auf der Zone: zeigt die Zahl der Karten und öffnet das Fenster
  function schild(n, wessen, oeffne) {
    const b = el('button', { type: 'button', className: 'friedhofzahl', textContent: n, title: 'Friedhof durchsuchen', ariaLabel: `${wessen} durchsuchen, ${stueck(n)}`, onclick: e => { e.stopPropagation(); oeffne(); } }); b.addEventListener('pointerdown', e => e.stopPropagation()); return b;
  }
  return { Ablage, istZone, pruefe, zaehler, fenster, schild };
})();
