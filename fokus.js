// Karte groß sehen. Darüberfahren zeigt sie nur dir, gedrückt halten zeigt sie beiden, bis du loslässt.
// Übertragen wird nur die Kennung der Karte. Jede Seite schlägt sie in den Karten nach, die sie ohnehin schon sieht.
const Fokus = (() => {
  const el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
  const HALTEN = 350, WARTEN = 300, ABLAUF = 2600;
  // gesehen(karte, z, beide): Karte wurde gezeigt oder länger angesehen
  // frei(e): langes Drücken mit dem Finger auf eine freie Stelle
  // flaeche: Spielfläche, unter(e): Karte unter dem Zeiger als { p, id }, karte(z): Bild und Angaben dazu, ort(z): Kasten in der Fläche oder null
  function neu({ flaeche, unter, karte, ort, sende, vorschau, gegner, tasten, frei, gesehen }) {
    document.getElementById('fokus')?.remove();
    const gross = el('div', { id: 'fokus', hidden: true }), rahmen = el('div', { className: 'fokusrahmen', hidden: true }); gross.setAttribute('role', 'status'); document.body.append(gross); flaeche.append(rahmen);
    let maus = null, seit = 0, ueber = null, zuletzt = 0, halte = null, uhr, senden, sein = null, schlucke = false, druck = null, gemalt = '', blick = {};
    const gleich = (a, b) => a && b && a.p === b.p && a.id === b.id;
    const stopp = () => { clearTimeout(uhr); druck = null; if (!halte) return; clearInterval(senden); halte = null; schlucke = true; sende({ t: 'fokus', weg: true }); };
    addEventListener('pointerdown', () => { schlucke = false; }, true);
    flaeche.addEventListener('pointerdown', e => {
      stopp(); if (e.button || !e.isPrimary || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
      const z = unter(e); if (z === null && e.pointerType === 'touch') { druck = { x: e.clientX, y: e.clientY }; uhr = setTimeout(() => { druck = null; schlucke = true; frei(e); }, 600); return; } // nicht jeder Browser meldet das als Rechtsklick
      if (!z || !karte(z)) return; druck = { x: e.clientX, y: e.clientY }; maus = { x: e.clientX, y: e.clientY, art: e.pointerType };
      uhr = setTimeout(() => { halte = z; const s = () => sende({ t: 'fokus', p: z.p, id: z.id }); s(); senden = setInterval(s, 800); }, HALTEN);
    }, true);
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'touch') maus = { x: e.clientX, y: e.clientY, art: e.pointerType, knopf: e.buttons };
      if (druck && !halte && Math.hypot(e.clientX - druck.x, e.clientY - druck.y) > 9) { clearTimeout(uhr); druck = null; } // wird ein Pfeil oder ein verschobenes Token
    }, true);
    addEventListener('pointerup', e => { if (maus) maus.knopf = 0; stopp(); }, true); addEventListener('pointercancel', stopp, true); addEventListener('blur', () => { stopp(); maus = null; });
    document.documentElement.addEventListener('pointerleave', () => { if (!halte) maus = null; });
    addEventListener('click', e => { if (schlucke && e.detail) { schlucke = false; e.stopPropagation(); e.preventDefault(); } }, true); // Loslassen nach dem Zeigen ist kein Antippen
    function male() { // in jedem Bild
      const jetzt = Date.now(), dialog = document.querySelector('dialog[open]'); if (sein && jetzt > sein.bis) sein = null;
      const frei = maus && maus.art !== 'touch' && !maus.knopf && !dialog && vorschau(), u = frei ? unter({ clientX: maus.x, clientY: maus.y }) : null;
      if (!gleich(u, ueber)) { ueber = u; seit = jetzt - zuletzt < 250 ? 0 : jetzt; }
      const nur = ueber && jetzt - seit > WARTEN ? ueber : null; if (nur) zuletzt = jetzt;
      const z = halte || (sein && karte(sein) ? sein : null) || nur, k = z && karte(z), beide = z && z !== nur;
      const o = beide ? ort(z) : null; rahmen.hidden = !o; if (o) Object.assign(rahmen.style, { left: o.x - o.b / 2 - 6 + 'px', top: o.y - o.h / 2 - 6 + 'px', width: o.b + 12 + 'px', height: o.h + 12 + 'px' });
      if (!k || dialog && !beide) { gross.hidden = true; gemalt = ''; return; }
      const schluessel = `${z.p}:${z.id}:${beide}`; if (blick.s !== schluessel) blick = { s: schluessel, seit: jetzt }; // wer nur darüberwischt, hat die Karte nicht angesehen
      if (!blick.da && k.name && (beide || jetzt - blick.seit > 1000)) { blick.da = true; gesehen(k, z, beide); }
      const wer = z === halte ? 'Du zeigst' : beide ? `${gegner()} zeigt` : '', hinweis = beide ? '' : tasten(z), stand = JSON.stringify([k.id, k.name, k.bild, k.m, k.n, k.wert, wer, hinweis]);
      if (stand !== gemalt) {
        gemalt = stand; gross.className = beide ? 'beide' : '';
        gross.replaceChildren(...(wer ? [el('strong', { textContent: wer })] : []), k.bild ? el('img', { src: k.bild, alt: k.name || 'Noch nicht erkannte Karte' }) : el('div', { className: 'ohnebild' }, el('b', { textContent: k.name || 'Noch nicht erkannt' }), k.wert || ''),
          ...(k.n > 1 || k.m?.length ? [el('div', { className: 'marken' }, ...(k.n > 1 ? [el('b', { textContent: `${k.n} Stück` })] : []), ...Marken.chips(k.m || []))] : []), ...(hinweis ? [el('small', { textContent: hinweis })] : []));
      }
      // Auf der Seite, auf der die Karte nicht liegt
      const f = flaeche.getBoundingClientRect(), x = z === sein ? o ? f.left + o.x : f.left : maus ? maus.x : f.left; gross.hidden = false;
      const rechts = x < f.left + f.width / 2, oben = Math.max(8, Math.min(innerHeight - gross.offsetHeight - 8, f.top + 8)); Object.assign(gross.style, { left: rechts ? 'auto' : Math.max(8, f.left + 8) + 'px', right: rechts ? Math.max(8, innerWidth - f.right + 8) + 'px' : 'auto', top: oben + 'px' });
    }
    return {
      loslassen: stopp,
      male, haelt: () => !!halte, maus: () => maus && maus.art !== 'touch' ? { clientX: maus.x, clientY: maus.y } : null,
      nimm: d => { if (d.weg) sein = null; else if ([1, 2].includes(d.p) && Number.isInteger(d.id)) sein = { p: d.p, id: d.id, bis: Date.now() + ABLAUF }; }, // läuft ab, falls das Ende verloren geht
    };
  }
  return { neu };
})();
