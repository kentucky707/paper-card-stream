// „Meine Decks“: benannte Decklisten im Speicher dieses Browsers, dazu Auswahl, Bearbeiten, Export und Import.
const DECKMODI = { standard: 'Standard', commander: 'Commander' };
const Decks = (() => {
  const $ = id => document.getElementById(id), el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
  const lies = (k, d) => { try { return JSON.parse(localStorage.getItem('pt-' + k)) ?? d; } catch { return d; } };
  const schreibe = (k, v) => { try { const t = JSON.stringify(v); localStorage.setItem('pt-' + k, t); return localStorage.getItem('pt-' + k) === t; } catch { return false; } };
  const VOLL = 'Speichern hat NICHT geklappt. Der Speicher dieses Browsers ist voll oder gesperrt. Schließ dieses Fenster nicht und kopiere deine Liste zur Sicherheit heraus.', MAX = 200, KORBTAGE = 30;
  // Auch für Dateien von anderen: nur bekannte Felder in erwarteter Form übernehmen
  const pruefe = d => d && typeof d.name === 'string' && typeof d.text === 'string' && d.name.trim() && d.text.trim() && d.text.length <= 50000
    ? { id: typeof d.id === 'string' && /^[\w-]{1,40}$/.test(d.id) ? d.id : neueId(), name: d.name.trim().slice(0, 60), modus: Object.hasOwn(DECKMODI, d.modus) ? d.modus : 'commander', text: d.text, zeit: Number.isFinite(d.zeit) ? d.zeit : 0, ahnen: (Array.isArray(d.ahnen) ? d.ahnen : []).filter(Number.isFinite).slice(-30) } : null;
  const neueId = () => [...crypto.getRandomValues(new Uint32Array(2))].map(n => n.toString(36)).join('');

  function liste() {
    let l = lies('decks', null);
    if (!Array.isArray(l) && localStorage.getItem('pt-decks')) { try { localStorage.setItem('pt-decks-kaputt', localStorage.getItem('pt-decks')); localStorage.removeItem('pt-decks'); } catch { } } // unlesbaren Bestand aufheben, die Zweitkopie springt ein
    if (!Array.isArray(l)) { // Deckliste aus älteren Versionen übernehmen
      l = []; const text = lies('deck', '');
      if (typeof text === 'string' && text.trim()) l.push(pruefe({ id: neueId(), name: 'Mein Deck', modus: zaehleKarten(text) >= 90 ? 'commander' : lies('modus', 'commander'), text, zeit: Date.now() }));
      l = l.filter(Boolean); if (l.length) schreibe('decks', l);
    }
    return l.map(pruefe).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
  }
  const hole = id => liste().find(d => d.id === id) || null;
  function sichere(deck) {
    const alt = hole(deck.id) || deck, d = { ...deck, zeit: Math.max(Date.now(), (alt.zeit || 0) + 1), ahnen: [...(alt.ahnen || []), ...(alt.zeit ? [alt.zeit] : [])].slice(-30) }; // ahnen: Zeiten der Vorgänger, damit der Abgleich Widersprüche erkennt
    return schreibe('decks', [...liste().filter(x => x.id !== d.id), d]) ? d : null;
  }
  // Gelöschte Decks bleiben 30 Tage im Papierkorb. Danach bleibt nur ein Vermerk ohne Karten, damit ein anderes Gerät sie nicht zurückbringt.
  const pruefeWeg = d => { if (!d || !Number.isFinite(d.weg) || !Number.isFinite(d.zeit)) return null; if (d.text === '') return typeof d.id === 'string' && /^[\w-]{1,40}$/.test(d.id) ? { id: d.id, name: '', modus: 'commander', text: '', zeit: d.zeit, weg: d.weg } : null; const p = pruefe(d); return p && (d.weg > Date.now() - KORBTAGE * 864e5 ? { ...p, weg: d.weg } : pruefeWeg({ ...p, text: '', weg: d.weg })); };
  const korb = () => { const l = lies('decks-weg', []); return (Array.isArray(l) ? l : []).map(pruefeWeg).filter(Boolean).sort((a, b) => b.weg - a.weg).slice(0, 500); };
  const papierkorb = () => korb().filter(d => d.text && !hole(d.id));
  function loesche(id) {
    const d = hole(id); if (!d) return true;
    return schreibe('decks-weg', [{ ...d, weg: Date.now() }, ...korb().filter(x => x.id !== id)]) && schreibe('decks', liste().filter(x => x.id !== id));
  }
  function holeZurueck(d) { const { weg, ...deck } = d; if (!sichere(deck)) return false; schreibe('decks-weg', korb().filter(x => x.id !== d.id)); return true; }
  function raeumeAuf() { // mit dem endgültigen Löschen auch die von Hand benannten Karten dieses Decks vergessen
    const alt = lies('decks-weg', []), neu = korb(); if (!Array.isArray(alt) || !alt.some(d => d?.text && !neu.some(n => n.id === d.id && n.text))) return;
    const fort = new Set(neu.filter(d => !d.text && !hole(d.id)).map(d => d.id)); schreibe('decks-weg', neu); schreibe('gelernt2', lies('gelernt2', []).filter(g => !g.d || !fort.has(g.d)));
  }
  const alsText = b => JSON.stringify({ papiertisch: 'decks', version: 1, decks: b.decks, geloescht: b.korb }, null, 1);
  // streng: lieber ablehnen als beim Zurückschreiben etwas verlieren, das diese Version nicht versteht
  function ausText(t, streng) {
    try {
      const j = JSON.parse(t); if (!Array.isArray(j?.decks) || (streng && j.version !== 1)) return null; const decks = j.decks.map(pruefe).filter(Boolean);
      return streng && decks.length !== j.decks.length ? null : { decks, korb: (Array.isArray(j.geloescht) ? j.geloescht : []).map(pruefeWeg).filter(Boolean) };
    } catch { return null; }
  }
  // Ergebnis eines Abgleichs einsetzen. Ein laufendes Spiel behält sein Deck.
  function uebernimm(b) {
    if (!schreibe('decks', b.decks) || !schreibe('decks-weg', b.korb)) return false;
    dispatchEvent(new Event('decksneu')); if (offen()) { maleListe(); if (inArbeit && formOffen() && !ungesichert()) { const d = hole(inArbeit.id); if (!d) zeigeListe(); else if (d.zeit !== inArbeit.zeit) bearbeite(d); } } return true;
  }
  // Decks von außen aufnehmen. Bei gleicher Kennung bleibt die zuletzt geänderte Fassung. Ergebnis: Anzahl oder -1 bei Speicherfehler
  function nimmAuf(neu) {
    const da = new Map(liste().map(d => [d.id, d])), vorher = da.get(W.aktiv?.()); let n = 0;
    const geloescht = new Set(korb().map(d => d.id));
    for (let d of neu) { if (geloescht.has(d.id)) d = { ...d, zeit: Math.max(Date.now(), d.zeit + 1) }; const alt = da.get(d.id); if (alt ? d.zeit > alt.zeit : da.size < MAX) { da.set(d.id, d); n++; } }
    if (n && !schreibe('decks', [...da.values()])) return -1;
    if (n) schreibe('decks-weg', korb().filter(d => !da.has(d.id)));
    const a = da.get(W.aktiv?.()); W.geaendert?.(a && a !== vorher ? a : null); return n;
  }
  const benutzt = d => schreibe('decks-zuletzt', { ...lies('decks-zuletzt', {}), [d.modus]: d.id, alle: d.id });
  // Zuletzt gespieltes Deck, sonst das neueste. Ohne Modus (Einladung) zählen alle Decks.
  function vorschlag(modus) {
    const l = liste().filter(d => !modus || d.modus === modus), z = lies('decks-zuletzt', {});
    return l.find(d => d.id === z[modus || 'alle']) || l.sort((a, b) => b.zeit - a.zeit)[0] || null;
  }

  /* Reiter „Meine Decks“, auf der Startseite und am Tisch: links die Liste, daneben das geöffnete Deck. Schmal steht nur eins von beiden da. */
  let W = {}, inArbeit = null, anfang = '';
  const melde = t => { $('deckmeldung').textContent = t; };
  const stand = () => JSON.stringify([$('deckname').value, $('deck').value, $('deckmodus').value]);
  const beschreibe = d => `${DECKMODI[d.modus]} · ${zaehleKarten(d.text)} Karten`;
  const inhalt = $('deckinhalt'), offen = () => !!inhalt.parentElement && !inhalt.parentElement.hidden, breit = () => inhalt.clientWidth >= 760;
  const formOffen = () => !$('deckform').hidden, ungesichert = () => !!inhalt.dataset.detail && stand() !== anfang;
  const frei = () => { if (!ungesichert()) return true; melde('Deine Änderungen sind noch nicht gespeichert. Tippe auf „Speichern“ oder „Abbrechen“.'); return false; };
  const detail = an => { if (an) inhalt.dataset.detail = 1; else delete inhalt.dataset.detail; };
  function zeigeListe() { inArbeit = null; detail(false); $('deckform').hidden = $('druckwahl').hidden = $('scan').hidden = true; maleListe(); }
  // Nach dem Speichern oder Abbrechen: breit bleibt ein Deck offen, schmal geht es zurück zur Liste
  function weiter(id) { const d = breit() && (hole(id) || hole(W.aktiv?.()) || liste()[0]); if (d) bearbeite(d); else zeigeListe(); }
  function nimm(d) { W.waehle(d); maleListe(); melde(`„${d.name}“ ist ausgewählt.`); }
  function maleListe() {
    const l = liste(), aktiv = W.aktiv?.(); $('deckexport').hidden = !l.length; $('deckleer').hidden = !!l.length; zeigeSchutz();
    $('deckliste').replaceChildren(...l.map(d => {
      const an = d.id === aktiv, auf = el('button', { type: 'button', className: 'deckwahl', title: 'Deck ansehen und bearbeiten', onclick: () => { if (d.id !== inArbeit?.id && frei()) bearbeite(d); } }, el('b', { textContent: d.name }), el('span', { textContent: beschreibe(d) }));
      auf.setAttribute('aria-current', d.id === inArbeit?.id);
      return el('li', { className: an ? 'aktiv' : '' }, auf, ...(!W.waehle ? [] : an ? [el('span', { className: 'imspiel', textContent: `✓ ${W.gewaehlt}` })] : [el('button', { type: 'button', textContent: 'Auswählen', ariaLabel: `${d.name} auswählen`, onclick: () => nimm(d) })]));
    }));
  }
  function bearbeite(d) {
    inArbeit = d; melde(''); detail(true); $('druckwahl').hidden = $('scan').hidden = true; $('deckform').hidden = false; $('deckformtitel').textContent = d ? d.name : 'Neues Deck';
    $('deckname').value = d?.name || ''; $('deck').value = d?.text || ''; $('deckmodus').value = d?.modus || W.modus(); anfang = stand();
    maleListe(); $('deckweg').hidden = !d; $('deckweg').textContent = 'Löschen'; delete $('deckweg').dataset.sicher; zeigeTeil(d ? 'karten' : 'text');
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
  // wo: Bereich, in dem die Decks erscheinen. W: { modus(), aktiv(), geaendert(deck) } und zum Auswählen { waehle(deck), gewaehlt: Beschriftung }; einzeln: nur eine Karte benennen anbieten
  function oeffne(wo, w, einzeln) {
    W = w; if (inhalt.parentElement !== wo) wo.append(inhalt); $('nureine').hidden = !einzeln;
    if (ungesichert()) return maleListe(); // angefangene Änderungen überstehen den Wechsel des Reiters
    if (liste().length) weiter(inArbeit?.id); else if (papierkorb().length || Sicherung.stand().datei) zeigeListe(); else bearbeite(null);
  }
  function verlasse() { if (!$('scan').hidden) scanEnde(); else Einlesen.beende(); }
  $('deckneu').onclick = () => { if (frei()) bearbeite(null); };
  $('deckabbruch').onclick = () => { melde(''); weiter(inArbeit?.id); };
  inhalt.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('druckwahl').hidden) zurueck(); else if (!$('scan').hidden) scanEnde(); });
  $('deckform').onsubmit = e => {
    e.preventDefault(); const text = $('deck').value, neu = !inArbeit;
    if (!zaehleKarten(text)) return melde('Füge zuerst deine Karten ein, eine Karte je Zeile.');
    if (text.length > 50000) return melde('Diese Liste ist zu lang.');
    const l = liste(); if (neu && l.length >= MAX) return melde(`Mehr als ${MAX} Decks passen nicht. Lösch zuerst ein altes.`);
    let name = $('deckname').value.trim() || text.match(/^name\s+(.+)$/im)?.[1].trim().slice(0, 60); // Arena-Export nennt den Decknamen
    if (!name) { let n = 1; while (l.some(d => d.name === `Deck ${n}`)) n++; name = `Deck ${n}`; }
    const jetzt = inArbeit && hole(inArbeit.id); // inzwischen in einem anderen Tab oder über die Sicherung geändert? Dann beide Fassungen behalten
    if (jetzt && jetzt.zeit > inArbeit.zeit && jetzt.text !== text && !sichere({ ...jetzt, id: neueId(), name: `${jetzt.name.slice(0, 44)} (andere Fassung)` })) return melde(VOLL);
    const d = sichere({ id: inArbeit?.id || neueId(), name, modus: $('deckmodus').value, text });
    if (!d) return melde(VOLL);
    const nimmt = neu && W.waehle && !W.aktiv?.(); if (nimmt) W.waehle(d); else W.geaendert(d); // ein laufendes Spiel behält sein Deck
    Sicherung.geaendert(true); weiter(d.id); melde(`„${d.name}“ ist gespeichert${nimmt ? ' und ausgewählt' : ''}.`);
  };
  $('deckweg').onclick = () => {
    if (!$('deckweg').dataset.sicher) { $('deckweg').dataset.sicher = 1; $('deckweg').textContent = 'Wirklich löschen?'; return; }
    const d = inArbeit; if (!loesche(d.id)) return melde(VOLL);
    W.geaendert(null); Sicherung.geaendert(true); weiter(); melde(`„${d.name}“ liegt noch ${KORBTAGE} Tage unter „Gelöschte Decks“.`);
  };
  $('deckexport').onclick = () => {
    const l = liste(), u = URL.createObjectURL(new Blob([alsText({ decks: l, korb: [] })], { type: 'application/json' }));
    el('a', { href: u, download: 'papiertisch-decks.json' }).click(); setTimeout(() => URL.revokeObjectURL(u), 10000); schreibe('decks-export', Date.now()); zeigeSchutz();
    melde(`${l.length === 1 ? 'Ein Deck' : `${l.length} Decks`} als Datei gesichert. Am anderen Gerät öffnest du sie hier mit „Importieren“.`);
  };
  $('deckimport').onclick = () => $('deckdatei').click();
  $('deckdatei').onchange = async () => {
    const f = $('deckdatei').files[0]; $('deckdatei').value = ''; if (!f) return;
    let neu = []; try { if (f.size < 2e7) neu = ausText(await f.text())?.decks || []; } catch { }
    if (!neu.length) return melde('In dieser Datei habe ich keine Decks gefunden. Es muss eine Datei aus „Exportieren“ sein.');
    const n = nimmAuf(neu); if (n < 0) return melde(VOLL); Sicherung.geaendert(true);
    if (ungesichert()) maleListe(); else weiter(inArbeit?.id); melde(`${n} von ${neu.length} Decks übernommen.${n < neu.length ? ' Die übrigen sind hier schon gleich oder neuer vorhanden.' : ''}`);
  };

  /* Schutz vor Verlust: Zustand anzeigen, Sicherungsdatei, Papierkorb */
  const knopf = (t, f, art = '') => el('button', { type: 'button', textContent: t, className: art, onclick: f });
  async function ausDatei() { if (Sicherung.KANN) { if (await Sicherung.vorhandeneDatei() && Sicherung.stand().zustand === 'ok') { if (ungesichert()) maleListe(); else weiter(inArbeit?.id); melde(liste().length ? 'Die Sicherung ist eingelesen.' : 'In dieser Datei sind noch keine Decks.'); } else zeigeSchutz(); } else $('deckdatei').click(); }
  // Chrome gibt die Datei nach einem Neustart manchmal erst nach einem Klick wieder frei: genau ein Knopf, auf der Startseite und hier
  function zeigeErlaubnis() { const s = Sicherung.stand(), k = $('sicherungerlauben'); k.hidden = s.zustand !== 'erlaubnis'; k.textContent = `Decks mit „${s.datei}“ abgleichen`; }
  const erlaube = () => Sicherung.abgleich(true);
  $('sicherungerlauben').onclick = erlaube;
  function zeigeSchutz() {
    const s = Sicherung.stand(), l = liste(), K = $('decksicher'), teile = [], satz = t => el('p', { textContent: t });
    if (s.zustand === 'ok') teile.push(satz(`✓ Verbunden mit „${s.datei}“, abgeglichen um ${new Date(s.wann).toLocaleTimeString('de', { hour: '2-digit', minute: '2-digit' })} Uhr. Beim Start wird die Datei eingelesen, jede Änderung hineingeschrieben.`));
    else if (s.zustand === 'erlaubnis') teile.push(satz(`Der Browser möchte noch einmal deine Erlaubnis für „${s.datei}“. Wählst du „Bei jedem Besuch zulassen“, geht es beim nächsten Start von selbst.`), knopf('Erlauben und abgleichen', erlaube, 'haupt'));
    else if (s.zustand === 'fehler') teile.push(satz(`⚠ ${s.fehler}`), ...(s.datei ? [knopf('Noch einmal versuchen', erlaube)] : []));
    if (s.zustand === 'keine' || s.zustand === 'fehler') {
      const offen = l.some(d => d.zeit > lies('decks-export', 0));
      if (l.length) teile.push(satz(Sicherung.KANN ? 'Wenn du magst, wähle eine Sicherungsdatei, auf diesem Gerät oder in einem Ordner wie OneDrive. Die App hält sie dann von selbst aktuell und liest sie beim Start ein.' : offen ? 'Deine letzten Änderungen sind noch nicht als Datei gesichert. Dafür gibt es „Exportieren“.' : '✓ Alle Decks sind als Datei exportiert.'));
      const b = []; if (Sicherung.KANN && l.length) b.push(knopf('Neue Sicherungsdatei', () => Sicherung.neueDatei()));
      if (Sicherung.KANN || !l.length) b.push(knopf(l.length ? 'Vorhandene Sicherung verbinden' : 'Decks aus Sicherungsdatei wiederherstellen', ausDatei)); if (b.length) teile.push(el('div', { className: 'reihe' }, ...b));
    }
    if (s.datei) teile.push(knopf('Sicherungsdatei trennen', () => Sicherung.trenne(), 'still'));
    teile.push(el('p', { className: 'klein', textContent: `Deine Decks liegen in diesem Browser auf diesem Gerät. ${s.dauerhaft ? 'Er hat zugesagt, sie nicht von selbst zu löschen.' : 'Er hat noch nicht zugesagt, sie bei Platzmangel zu behalten. Ein Lesezeichen für diese Seite kann helfen.'} Löschst du selbst die Browserdaten, sind sie hier weg${s.datei ? ' und nur noch in der Sicherungsdatei' : ''}.` }));
    K.replaceChildren(...teile);
    const weg = papierkorb(); $('deckkorb').hidden = !weg.length; $('deckkorbtitel').textContent = `Gelöschte Decks (${weg.length})`;
    $('deckkorbliste').replaceChildren(...weg.map(d => el('li', {}, el('span', { textContent: `${d.name} · noch ${Math.max(1, Math.ceil((d.weg + KORBTAGE * 864e5 - Date.now()) / 864e5))} Tage` }), el('button', { type: 'button', textContent: 'Wiederherstellen', ariaLabel: `${d.name} wiederherstellen`, onclick: () => { if (!holeZurueck(d)) return melde(VOLL); W.geaendert(null); Sicherung.geaendert(true); if (ungesichert()) maleListe(); else weiter(d.id); melde(`„${d.name}“ ist wieder da.`); } }))));
    $('deckrettung').hidden = !!l.length;
  }
  $('deckrettung').onclick = ausDatei;
  // Fehlt der Bestand im Browser ganz (nicht nur leer gelöscht), die Zweitkopie einsetzen
  function retten(k) {
    liste(); if (localStorage.getItem('pt-decks') !== null) return; const b = ausText(alsText(k)); if (!b?.decks.length) return;
    if (schreibe('decks', b.decks)) { if (!korb().length) schreibe('decks-weg', b.korb); dispatchEvent(new Event('decksneu')); }
  }
  raeumeAuf(); Sicherung.starte({ bestand: () => ({ decks: liste(), korb: korb() }), alsText, ausText, uebernimm, retten }, () => { zeigeErlaubnis(); if (offen()) zeigeSchutz(); });
  return { liste, hole, vorschlag, benutzt, oeffne, verlasse };
})();
