// „Meine Decks“: benannte Decklisten im Speicher dieses Browsers, dazu Auswahl, Bearbeiten, Export und Import.
const DECKMODI = { standard: 'Standard', commander: 'Commander' };
const Decks = (() => {
  const $ = id => document.getElementById(id), el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
  const lies = (k, d) => { try { return JSON.parse(localStorage.getItem('pt-' + k)) ?? d; } catch { return d; } };
  const schreibe = (k, v) => { try { localStorage.setItem('pt-' + k, JSON.stringify(v)); return true; } catch { return false; } };
  const VOLL = 'Speichern hat nicht geklappt. Der Speicher dieses Browsers ist voll oder gesperrt.', MAX = 200;
  // Auch für Dateien von anderen: nur bekannte Felder in erwarteter Form übernehmen
  const pruefe = d => d && typeof d.name === 'string' && typeof d.text === 'string' && d.name.trim() && d.text.trim() && d.text.length <= 50000
    ? { id: typeof d.id === 'string' && /^[\w-]{1,40}$/.test(d.id) ? d.id : neueId(), name: d.name.trim().slice(0, 60), modus: Object.hasOwn(DECKMODI, d.modus) ? d.modus : 'commander', text: d.text, zeit: Number.isFinite(d.zeit) ? d.zeit : 0 } : null;
  const neueId = () => [...crypto.getRandomValues(new Uint32Array(2))].map(n => n.toString(36)).join('');

  function liste() {
    let l = lies('decks', null);
    if (!Array.isArray(l)) { // Deckliste aus älteren Versionen übernehmen
      l = []; const text = lies('deck', '');
      if (typeof text === 'string' && text.trim()) l.push(pruefe({ id: neueId(), name: 'Mein Deck', modus: zaehleKarten(text) >= 90 ? 'commander' : lies('modus', 'commander'), text, zeit: Date.now() }));
      l = l.filter(Boolean); if (l.length) schreibe('decks', l);
    }
    return l.map(pruefe).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
  }
  const hole = id => liste().find(d => d.id === id) || null;
  function sichere(deck) { const d = { ...deck, zeit: Date.now() }; return schreibe('decks', [...liste().filter(x => x.id !== d.id), d]) ? d : null; }
  function loesche(id) {
    if (!schreibe('decks', liste().filter(d => d.id !== id))) return false;
    schreibe('gelernt2', lies('gelernt2', []).filter(g => g.d !== id)); return true;
  }
  const benutzt = d => schreibe('decks-zuletzt', { ...lies('decks-zuletzt', {}), [d.modus]: d.id, alle: d.id });
  // Zuletzt gespieltes Deck, sonst das neueste. Ohne Modus (Einladung) zählen alle Decks.
  function vorschlag(modus) {
    const l = liste().filter(d => !modus || d.modus === modus), z = lies('decks-zuletzt', {});
    return l.find(d => d.id === z[modus || 'alle']) || l.sort((a, b) => b.zeit - a.zeit)[0] || null;
  }

  /* Fenster „Meine Decks“ */
  let W = {}, inArbeit = null, anfang = '';
  const melde = t => { $('deckmeldung').textContent = t; };
  const stand = () => JSON.stringify([$('deckname').value, $('deck').value, $('deckmodus').value]);
  const beschreibe = d => `${DECKMODI[d.modus]} · ${zaehleKarten(d.text)} Karten`;
  function zeigeListe() {
    inArbeit = null; $('deckform').hidden = $('druckwahl').hidden = true; $('deckuebersicht').hidden = false;
    const l = liste(), aktiv = W.aktiv?.(); $('deckexport').hidden = !l.length; $('deckleer').hidden = !!l.length;
    $('deckliste').replaceChildren(...l.map(d => {
      const an = d.id === aktiv, wahl = el('button', { type: 'button', className: 'deckwahl', onclick: () => { W.waehle(d); $('deckdialog').close(); } }, el('b', { textContent: d.name }), el('span', { textContent: beschreibe(d) + (an ? ' · ausgewählt' : '') }));
      wahl.setAttribute('aria-pressed', an);
      return el('li', {}, wahl, el('button', { type: 'button', textContent: 'Bearbeiten', ariaLabel: `${d.name} bearbeiten`, onclick: () => bearbeite(d) }));
    }));
  }
  function bearbeite(d) {
    inArbeit = d; melde(''); $('deckuebersicht').hidden = $('druckwahl').hidden = true; $('deckform').hidden = false; $('deckformtitel').textContent = d ? 'Deck bearbeiten' : 'Neues Deck';
    $('deckname').value = d?.name || ''; $('deck').value = d?.text || ''; $('deckmodus').value = d?.modus || W.modus(); anfang = stand();
    $('deckweg').hidden = !d; $('deckweg').textContent = 'Löschen'; delete $('deckweg').dataset.sicher; zeigeTeil(d ? 'karten' : 'text');
  }

  /* Karten im Deck: Der Text bleibt die Quelle, jede Zeile lässt sich einzeln ändern. So bleiben Überschriften wie „Sideboard“ erhalten. */
  const daten = new Map(), schluessel = k => (k.set && k.nr ? `${k.set}/${k.nr}` : k.name).toLowerCase(); // Scryfall-Daten je Zeile, null: nicht gefunden
  let zeilenlauf = 0;
  function zeigeTeil(teil) {
    for (const b of $('deckreiter').children) b.setAttribute('aria-pressed', b.dataset.teil === teil);
    $('deckkarten').hidden = teil !== 'karten'; $('decktext').hidden = teil !== 'text';
    if (teil === 'karten') { zeigeZeilen(); ladeDaten(); } else $('deck').focus();
  }
  const aendereText = f => { const z = $('deck').value.split('\n'); f(z); $('deck').value = z.join('\n'); zeigeZeilen(); };
  const setzeAnzahl = (k, n) => aendereText(z => { if (n < 1) z.splice(k.i, 1); else z[k.i] = `${n} ${z[k.i].trim().replace(/^\d+\s*x?\s+/, '')}`; });
  const alsZeile = (n, k) => `${n} ${k.name} (${k.set.toUpperCase()}) ${k.collector_number}`;
  function zeigeZeilen() {
    const alle = [...deckzeilen($('deck').value)], fokus = document.activeElement?.dataset?.fokus;
    $('deckzahl').textContent = alle.length ? `${zaehleKarten($('deck').value)} Karten. Bilder: Scryfall.` : 'Noch keine Karten. Such eine Karte oder füge eine ganze Liste ein.';
    $('deckzeilen').replaceChildren(...alle.map(k => {
      const d = daten.get(schluessel(k)), s = d && seiten(d)[0], kn = (t, n, titel, art) => { const b = el('button', { type: 'button', textContent: t, ariaLabel: `${k.name}: ${titel}`, title: titel, onclick: () => setzeAnzahl(k, n) }); b.dataset.fokus = `${k.i}${art}`; return b; };
      return el('li', {}, s ? el('img', { src: s.klein, alt: '', loading: 'lazy' }) : el('i'), el('div', {}, el('b', { textContent: k.name }), el('span', { textContent: d === null ? 'Nicht gefunden, Schreibweise prüfen' : k.set && d ? `${d.set_name}, Nr. ${d.collector_number}` : k.set ? `${k.set.toUpperCase()} ${k.nr || ''}` : 'Ausgabe nicht festgelegt' })),
        el('button', { type: 'button', className: 'ausgabe', textContent: 'Ausgabe', ariaLabel: `Ausgabe von ${k.name} wählen`, disabled: !d, onclick: () => zeigeDrucke(k, d) }),
        kn('−', k.anzahl - 1, 'eine weniger', '-'), el('output', { textContent: k.anzahl }), kn('+', k.anzahl + 1, 'eine mehr', '+'), kn('×', 0, 'entfernen', 'x'));
    }));
    if (fokus) $('deckzeilen').querySelector(`[data-fokus="${fokus}"]`)?.focus();
  }
  async function ladeDaten() {
    const lauf = ++zeilenlauf, offen = [...new Map([...deckzeilen($('deck').value)].map(k => [schluessel(k), k])).values()].filter(k => !daten.get(schluessel(k)));
    try {
      const fehlt = [];
      for (let i = 0; i < offen.length; i += 75) {
        const teil = offen.slice(i, i + 75), a = await frage('/cards/collection', { identifiers: teil.map(kennung) }); if (lauf !== zeilenlauf) return; if (!a) throw 0;
        for (const k of teil) { const n = k.name.toLowerCase(), t = a.data.find(d => k.set && k.nr ? d.set === k.set && d.collector_number === k.nr : d.name.toLowerCase() === n || d.name.toLowerCase().split(' // ').includes(n)); if (t) daten.set(schluessel(k), t); else fehlt.push(k); }
        zeigeZeilen();
      }
      for (const k of fehlt) { const t = await sucheKarte(k.name); daten.set(schluessel(k), t); if (lauf !== zeilenlauf) return; zeigeZeilen(); } // andere Schreibweise oder deutscher Name
    } catch { if (lauf === zeilenlauf) melde('Scryfall ist gerade nicht erreichbar. Mengen kannst du trotzdem ändern.'); }
  }
  $('deckreiter').onclick = e => { if (e.target.dataset.teil) zeigeTeil(e.target.dataset.teil); };

  async function fuegeHinzu() {
    const n = $('neuekarte').value.trim(); if (!n) return; $('karteplus').disabled = true; melde('Suche …'); const fuer = inArbeit;
    let k = null, netz = true; try { k = await sucheKarte(n); } catch { netz = false; }
    $('karteplus').disabled = false; if ($('deckform').hidden || fuer !== inArbeit) return;
    if (!k) return melde(netz ? `„${n}“ habe ich nicht gefunden.` : 'Scryfall ist gerade nicht erreichbar.');
    nimmKarte(k); $('neuekarte').value = ''; $('neuekarte').focus(); $('kartenvorschlag').replaceChildren(); zeigeZeilen();
    $('deckzeilen').children[[...deckzeilen($('deck').value)].findIndex(z => z.name.toLowerCase() === k.name.toLowerCase())]?.scrollIntoView({ block: 'nearest' }); melde(`${k.name} hinzugefügt.`);
  }
  // Schon im Deck: Menge erhöhen. Neu: vor dem Sideboard einfügen.
  function nimmKarte(k, genau) {
    const da = [...deckzeilen($('deck').value)].find(z => genau ? z.set === k.set && z.nr === k.collector_number : [k.name, k.name.split(' // ')[0]].some(n => n.toLowerCase() === z.name.toLowerCase()));
    if (da) return setzeAnzahl(da, da.anzahl + 1);
    if (genau) daten.set(`${k.set}/${k.collector_number}`.toLowerCase(), k); else daten.set(k.name.toLowerCase(), k);
    aendereText(z => { while (z.length && !z.at(-1).trim()) z.pop(); let i = z.findIndex(t => /^(sideboard|maybeboard)\s*:?$/i.test(t.trim())); if (i < 0) i = z.length; else while (i && !z[i - 1].trim()) i--; z.splice(i, 0, genau ? alsZeile(1, k) : `1 ${k.name}`); });
  }
  $('karteplus').onclick = fuegeHinzu;
  $('neuekarte').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (!$('karteplus').disabled) fuegeHinzu(); } };
  let tippt; $('neuekarte').oninput = () => {
    clearTimeout(tippt); const n = $('neuekarte').value.trim(); if (n.length < 2) return;
    tippt = setTimeout(async () => { const a = await frage('/cards/autocomplete?q=' + encodeURIComponent(n)).catch(() => null); if (a && $('neuekarte').value.trim() === n) $('kartenvorschlag').replaceChildren(...a.data.map(value => el('option', { value }))); }, 300);
  };

  /* Ausgabe wählen: alle gedruckten Fassungen einer Karte */
  let drucklauf = 0;
  let danach = null; // nach der Wahl zurück zum Einlesen statt zur Kartenliste
  function zeigeDrucke(zeile, k, dann = null) {
    danach = dann; const lauf = ++drucklauf; $('deckform').hidden = $('scan').hidden = true; $('druckwahl').hidden = false; $('drucktitel').textContent = k.name; $('drucke').replaceChildren(); melde('Ausgaben werden geladen …');
    let seite = 0, n = 0;
    const lade = async () => {
      $('druckmehr').hidden = true; let a = null; try { a = await frage(`/cards/search?unique=prints&order=released&page=${++seite}&q=${encodeURIComponent(`oracleid:${k.oracle_id || k.card_faces?.[0]?.oracle_id} game:paper`)}`); } catch { }
      if (lauf !== drucklauf) return; if (!a) { seite--; $('druckmehr').hidden = false; return melde('Die Ausgaben sind gerade nicht erreichbar.'); }
      const mitBild = a.data.filter(d => seiten(d).length); n += mitBild.length; melde(`${n} von ${a.total_cards} Ausgaben mit Bild`); $('druckmehr').hidden = !a.has_more;
      $('drucke').append(...mitBild.map(d => {
        const b = el('button', { type: 'button', onclick: () => { nimmDruck(zeile, d); } }, el('img', { src: seiten(d)[0].klein, alt: '', loading: 'lazy' }), el('b', { textContent: d.set_name }), el('span', { textContent: `Nr. ${d.collector_number} · ${d.released_at.slice(0, 4)}` }));
        b.setAttribute('aria-pressed', d.set === zeile.set && d.collector_number === zeile.nr); return b;
      }));
    };
    $('druckmehr').onclick = lade; lade();
  }
  const zurueck = gewaehlt => { drucklauf++; $('druckwahl').hidden = true; $(danach ? 'scan' : 'deckform').hidden = false; melde(''); danach?.(gewaehlt); };
  function nimmDruck(zeile, d) {
    daten.set(`${d.set}/${d.collector_number}`.toLowerCase(), d);
    aendereText(z => { z[zeile.i] = alsZeile(zeile.anzahl, d); }); zurueck(d); $('deckzeilen').children[[...deckzeilen($('deck').value)].findIndex(k => k.i === zeile.i)]?.scrollIntoView({ block: 'nearest' });
  }
  $('druckzu').onclick = () => zurueck();

  /* Karten per Kamera einlesen */
  const zeileVon = k => [...deckzeilen($('deck').value)].find(z => z.set === k.set && z.nr === k.collector_number);
  $('deckscan').onclick = () => {
    melde(''); $('deckform').hidden = true; $('scan').hidden = false;
    Einlesen.starte({ ...W.quellen, plus: k => nimmKarte(k, true), minus: k => { const z = zeileVon(k); if (z) setzeAnzahl(z, z.anzahl - 1); }, anzahl: k => zeileVon(k)?.anzahl || 0, ausgabe: (k, dann) => { const z = zeileVon(k); if (z) zeigeDrucke(z, k, dann); } });
  };
  function scanEnde() { Einlesen.beende(); $('scan').hidden = true; $('deckform').hidden = false; zeigeTeil('karten'); melde('Prüf die Liste und tippe auf „Speichern“.'); }
  $('scanfertig').onclick = scanEnde;
  // W: { modus(), aktiv(), waehle(deck), geaendert(deck) }; einzeln: nur eine Karte benennen anbieten
  function oeffne(w, einzeln) {
    W = w; melde(''); $('nureine').hidden = !einzeln; if (!$('deckdialog').open) $('deckdialog').showModal();
    if (liste().length) zeigeListe(); else bearbeite(null);
  }
  $('deckneu').onclick = () => bearbeite(null);
  $('deckzu').onclick = () => $('deckdialog').close();
  $('deckdialog').addEventListener('close', () => { Einlesen.beende(); $('scan').hidden = true; });
  $('deckabbruch').onclick = () => { melde(''); if (liste().length) zeigeListe(); else $('deckdialog').close(); };
  $('deckdialog').addEventListener('cancel', e => { if (e.target !== $('deckdialog')) return; if (!$('druckwahl').hidden) { e.preventDefault(); zurueck(); } else if (!$('scan').hidden) { e.preventDefault(); scanEnde(); } else if (!$('deckform').hidden && stand() !== anfang) { e.preventDefault(); melde('Deine Änderungen sind noch nicht gespeichert. Tippe auf „Speichern“ oder „Abbrechen“.'); } });
  $('deckform').onsubmit = e => {
    e.preventDefault(); const text = $('deck').value, neu = !inArbeit;
    if (!zaehleKarten(text)) return melde('Füge zuerst deine Karten ein, eine Karte je Zeile.');
    if (text.length > 50000) return melde('Diese Liste ist zu lang.');
    const l = liste(); if (neu && l.length >= MAX) return melde(`Mehr als ${MAX} Decks passen nicht. Lösch zuerst ein altes.`);
    let name = $('deckname').value.trim() || text.match(/^name\s+(.+)$/im)?.[1].trim().slice(0, 60); // Arena-Export nennt den Decknamen
    if (!name) { let n = 1; while (l.some(d => d.name === `Deck ${n}`)) n++; name = `Deck ${n}`; }
    const d = sichere({ id: inArbeit?.id || neueId(), name, modus: $('deckmodus').value, text });
    if (!d) return melde(VOLL);
    if (neu) W.waehle(d); else W.geaendert(d);
    zeigeListe(); melde(`„${d.name}“ ist gespeichert${neu ? ' und ausgewählt' : ''}.`);
  };
  $('deckweg').onclick = () => {
    if (!$('deckweg').dataset.sicher) { $('deckweg').dataset.sicher = 1; $('deckweg').textContent = 'Wirklich löschen?'; return; }
    const d = inArbeit; if (!loesche(d.id)) return melde(VOLL);
    W.geaendert(null); zeigeListe(); melde(`„${d.name}“ ist gelöscht.`);
  };
  $('deckexport').onclick = () => {
    const l = liste(), u = URL.createObjectURL(new Blob([JSON.stringify({ papiertisch: 'decks', version: 1, decks: l }, null, 1)], { type: 'application/json' }));
    el('a', { href: u, download: 'papiertisch-decks.json' }).click(); setTimeout(() => URL.revokeObjectURL(u), 10000);
    melde(`${l.length === 1 ? 'Ein Deck' : `${l.length} Decks`} als Datei gesichert. Am anderen Gerät öffnest du sie hier mit „Importieren“.`);
  };
  $('deckimport').onclick = () => $('deckdatei').click();
  $('deckdatei').onchange = async () => {
    const f = $('deckdatei').files[0]; $('deckdatei').value = ''; if (!f) return;
    let neu = []; try { if (f.size < 2e7) { const j = JSON.parse(await f.text()); if (Array.isArray(j?.decks)) neu = j.decks.map(pruefe).filter(Boolean); } } catch { }
    if (!neu.length) return melde('In dieser Datei habe ich keine Decks gefunden. Es muss eine Datei aus „Exportieren“ sein.');
    // Dasselbe Deck nicht doppelt anlegen: die zuletzt geänderte Fassung bleibt
    const da = new Map(liste().map(d => [d.id, d])), aktuell = [...da.values()]; let n = 0;
    for (const d of neu) { const alt = da.get(d.id); if (alt ? d.zeit > alt.zeit : da.size < MAX) { da.set(d.id, d); n++; } }
    if (n && !schreibe('decks', [...da.values()])) return melde(VOLL);
    const a = da.get(W.aktiv?.()); W.geaendert(a && !aktuell.includes(a) ? a : null);
    zeigeListe(); melde(`${n} von ${neu.length} Decks übernommen.${n < neu.length ? ' Die übrigen sind hier schon gleich oder neuer vorhanden.' : ''}`);
  };
  return { liste, hole, vorschlag, benutzt, oeffne };
})();
