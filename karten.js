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
function liesDeckliste(text) {
  const aus = new Map();
  for (let z of text.split('\n')) {
    z = z.trim(); if (!z || /^(\/\/|#)/.test(z) || /^(deck|commander|kommandeur|sideboard|maybeboard|companion|about|name .*)\s*:?$/i.test(z)) continue;
    const m = z.replace(/\s*(\*[A-Z]+\*|\[[^\]]*\]|\^[^^]*\^|#.*)/g, '').match(/^(?:(\d+)\s*x?\s+)?(.+?)(?:\s+\((\w{2,6})\)(?:\s+([\w★†-]+))?)?$/); if (!m) continue;
    aus.set(m[2].toLowerCase(), { name: m[2], set: m[3]?.toLowerCase(), nr: m[4] });
  }
  return [...aus.values()].slice(0, 250);
}
const seiten = k => (k.image_uris ? [k] : k.card_faces || []).filter(s => BILD_OK.test(s.image_uris?.normal || '')).map(s => ({ name: k.name, img: s.image_uris.normal, klein: s.image_uris.small }));
async function sucheKarte(name) {
  let k = await frage('/cards/named?fuzzy=' + encodeURIComponent(name));
  if (!k) k = (await frage('/cards/search?q=' + encodeURIComponent(`lang:any "${name.replace(/"/g, '')}"`)))?.data?.[0]; // auch deutsche Namen
  return k && seiten(k).length ? k : null;
}
async function ladeVorlage(s) {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = s.klein; await img.decode();
  return { name: s.name, img: s.img, m: merkmalAusBild(img) };
}
// Lädt erst eine Fassung je Karte, danach im Hintergrund weitere Illustrationen.
async function ladeDeck(text, { neu, stand, abbruch }) {
  const liste = liesDeckliste(text), karten = [], fehlt = [];
  for (let i = 0; i < liste.length; i += 75) {
    const teil = liste.slice(i, i + 75), a = await frage('/cards/collection', { identifiers: teil.map(k => k.set && k.nr ? { set: k.set, collector_number: k.nr } : { name: k.name }) });
    karten.push(...(a?.data || [])); for (const f of a?.not_found || []) fehlt.push(f.name || `${f.set} ${f.collector_number}`);
  }
  const offen = []; for (const n of fehlt) { const k = await sucheKarte(n); if (k) karten.push(k); else offen.push(n); }
  let n = 0; const alle = karten.flatMap(seiten), da = new Set(alle.map(s => s.klein));
  const lade = async s => { try { neu(await ladeVorlage(s)); n++; } catch { } };
  for (let i = 0; i < alle.length && !abbruch(); i += 8) { await Promise.all(alle.slice(i, i + 8).map(lade)); stand(`${Math.min(i + 8, alle.length)} von ${alle.length} Kartenbildern geladen`); }
  const grund = `${karten.length} Karten bereit${offen.length ? `. Nicht gefunden: ${offen.join(', ')}` : ''}`; stand(grund);
  for (const [i, k] of karten.entries()) {
    if (abbruch()) return; if (!k.oracle_id || /Basic Land/.test(k.type_line || '')) continue;
    const a = await frage(`/cards/search?unique=art&q=${encodeURIComponent('oracleid:' + k.oracle_id)}`).catch(() => null);
    const mehr = (a?.data || []).slice(0, 12).flatMap(seiten).filter(s => !da.has(s.klein)); mehr.forEach(s => da.add(s.klein)); await Promise.all(mehr.map(lade));
    stand(`${grund}. Weitere Illustrationen: ${i + 1} von ${karten.length}`);
  }
  stand(`${grund}. ${n} Bilder zum Vergleichen.`);
}
