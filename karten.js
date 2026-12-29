// Deckliste einlesen und Kartenbilder von Scryfall laden. Höchstens zwei Suchanfragen je Sekunde.
const API = 'https://api.scryfall.com';
const BILD_OK = /^https:\/\/cards\.scryfall\.io\/[\w/.-]+(\?\d+)?$/;
let apiFrei = 0;
async function frage(pfad, daten) {
  const t = Math.max(Date.now(), apiFrei); apiFrei = t + 550; await new Promise(r => setTimeout(r, t - Date.now()));
  const a = await fetch(API + pfad, daten ? { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(daten) } : { headers: { Accept: 'application/json' } });
  if (a.status === 429) apiFrei = Date.now() + 31000;
  return a.ok ? a.json() : null;
}
function* deckzeilen(text) {
  for (const [i, roh] of text.split('\n').entries()) {
    let z = roh;
    z = z.trim(); if (!z || /^(\/\/|#)/.test(z) || /^(deck|commander|kommandeur|sideboard|maybeboard|companion|about|name .*)\s*:?$/i.test(z)) continue;
    const m = z.replace(/\s*(\*[A-Z]+\*|\[[^\]]*\]|\^[^^]*\^|#.*)/g, '').match(/^(?:(\d+)\s*x?\s+)?(.+?)(?:\s+\((\w{2,6})\)(?:\s+([\w★†-]+))?)?$/); if (!m) continue;
    yield { i, anzahl: +(m[1] || 1), name: m[2], set: m[3]?.toLowerCase(), nr: m[4] };
  }
}
const zaehleKarten = text => { let n = 0; for (const k of deckzeilen(text)) n += k.anzahl; return n; };
function liesDeckliste(text) {
  const aus = new Map(); for (const { name, set, nr } of deckzeilen(text)) aus.set([name.toLowerCase(), set, nr].join('|'), { name, set, nr }); // mehrere Ausgaben derselben Karte bleiben getrennt
  return [...aus.values()].slice(0, 250);
}
const seiten = k => (/^(placeholder|missing)$/.test(k.image_status) ? [] : k.image_uris ? [k] : k.card_faces || []).filter(s => BILD_OK.test(s.image_uris?.normal || '')).map(s => ({ name: k.layout === 'double_faced_token' ? s.name : k.name, img: s.image_uris.normal, klein: s.image_uris.small, typ: k.layout === 'double_faced_token' ? s.type_line : k.type_line }));
async function sucheKarte(name) {
  let k = await frage('/cards/named?fuzzy=' + encodeURIComponent(name));
  if (!k) k = (await frage('/cards/search?q=' + encodeURIComponent(`lang:any "${name.replace(/"/g, '')}"`)))?.data?.[0]; // auch deutsche Namen
  // Bei übersetzten Karten fehlt oft ein gutes Bild: dann die englische Fassung nehmen, die Illustration ist dieselbe
  if (k && k.lang !== 'en') k = await frage('/cards/named?exact=' + encodeURIComponent(k.name)) || k;
  return k && seiten(k).length ? k : null;
}
// Bilder der fünf Standardländer, falls eines auf dem Tisch liegt, das in der Liste fehlt
async function ladeLaender() {
  const a = await frage('/cards/collection', { identifiers: ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].map(name => ({ name, set: 'm21' })) });
  return Object.fromEntries((a?.data || []).map(k => [k.name, { name: k.name, img: seiten(k)[0].img }]));
}
// Mittleres Aussehen der fünf Standardländer. Einmal laden, danach aus dem Speicher.
async function ladeSymbole() {
  let alt = null; try { alt = JSON.parse(localStorage.getItem('pt-symbole')); } catch { }
  const text = m => btoa(String.fromCharCode(...m)), zahlen = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  if (alt) return Object.fromEntries(Object.entries(alt).map(([n, t]) => [n, zahlen(t)]));
  const aus = {};
  for (const n of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) {
    const a = await frage('/cards/search?order=released&unique=art&q=' + encodeURIComponent(`!${n} frame:2015 -is:fullart`)), t = (await Promise.all((a?.data || []).slice(0, 12).flatMap(seiten).map(s => ladeVorlage(s).catch(() => null)))).filter(Boolean);
    if (t.length < 5) return {}; aus[n] = Uint8Array.from({ length: ZELLEN * 3 }, (_, i) => t.map(x => x.m[i]).sort((a, b) => a - b)[t.length >> 1]);
  }
  try { localStorage.setItem('pt-symbole', JSON.stringify(Object.fromEntries(Object.entries(aus).map(([n, m]) => [n, text(m)])))); } catch { } // ohne Speicher beim nächsten Mal neu laden
  return aus;
}
async function ladeVorlage(s) {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = s.klein; await img.decode();
  return { name: s.name, img: s.img, typ: s.typ, m: merkmalAusBild(img) };
}
const kennung = k => k.set && k.nr ? { set: k.set, collector_number: k.nr } : /^(Plains|Island|Swamp|Mountain|Forest)$/i.test(k.name) ? { name: k.name, set: 'm21' } : { name: k.name };
// Lädt erst eine Fassung je Karte, danach im Hintergrund weitere Illustrationen.
async function ladeDeck(text, { neu, stand, abbruch, symbole, fehlend }) {
  const liste = liesDeckliste(text), karten = [], fehlt = [];
  for (let i = 0; i < liste.length; i += 75) {
    const teil = liste.slice(i, i + 75), a = await frage('/cards/collection', { identifiers: teil.map(kennung) });
    karten.push(...(a?.data || [])); for (const f of a?.not_found || []) fehlt.push(f.name || teil.find(k => k.set === f.set && k.nr === f.collector_number)?.name || `${f.set} ${f.collector_number}`);
  }
  const offen = []; for (const n of fehlt) { const k = await sucheKarte(n); if (k) karten.push(k); else offen.push(n); }
  if (offen.length && !abbruch()) fehlend?.(offen);
  let n = 0; const alle = karten.flatMap(seiten), da = new Set(alle.map(s => s.klein));
  const lade = async s => { try { neu(await ladeVorlage(s)); n++; } catch { } };
  for (let i = 0; i < alle.length && !abbruch(); i += 8) { await Promise.all(alle.slice(i, i + 8).map(lade)); stand(`${Math.min(i + 8, alle.length)} von ${alle.length} Kartenbildern geladen`); }
  const grund = `${karten.length} Karten bereit${offen.length ? `. Nicht gefunden: ${offen.join(', ')}` : ''}`; stand(grund);
  if (symbole) symbole(await ladeSymbole().catch(() => ({})), await ladeLaender().catch(() => ({})));
  // Passende Spielsteine stehen selten in der Deckliste, Scryfall nennt sie bei den Karten
  const steine = [...new Map(karten.flatMap(k => k.all_parts || []).filter(t => t.component === 'token').map(t => [t.name + t.type_line, t.id])).values()].slice(0, 75);
  document.dispatchEvent(new CustomEvent('decktokens', { detail: steine })); // Vorschläge für virtuelle Tokens, siehe marken.js
  if (steine.length) { const a = await frage('/cards/collection', { identifiers: steine.map(id => ({ id })) }).catch(() => null); await Promise.all((a?.data || []).flatMap(seiten).filter(s => !da.has(s.klein)).map(s => { da.add(s.klein); return lade(s); })); }
  const gesucht = new Set();
  for (const [i, k] of karten.entries()) {
    if (abbruch()) return karten; if (!k.oracle_id || gesucht.has(k.oracle_id) || /Basic Land/.test(k.type_line || '')) continue;
    gesucht.add(k.oracle_id); const a = await frage(`/cards/search?unique=art&q=${encodeURIComponent('oracleid:' + k.oracle_id)}`).catch(() => null);
    const mehr = (a?.data || []).slice(0, 12).flatMap(seiten).filter(s => !da.has(s.klein)); mehr.forEach(s => da.add(s.klein)); await Promise.all(mehr.map(lade));
    stand(`${grund}. Weitere Illustrationen: ${i + 1} von ${karten.length}`);
  }
  stand(`${grund}. ${n} Bilder zum Vergleichen.`);
  return karten;
}
