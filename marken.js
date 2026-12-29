// Virtuelle Tokens und Counter. Alles wird von Hand gelegt, die App rechnet und prüft nichts.
// Counter hängen an der Kennung einer verfolgten Karte (erkennung.js) und wandern so mit ihr mit.
{
const el = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };

/* ---------- Counter: Name, deutsch, Bedeutung (Magic Comprehensive Rules 122, Stand 6. November 2026), Grundfarbe, eigenes Zeichen ---------- */
const L = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`, F = d => `<path d="${d}" fill="currentColor"/>`;
const SCHILD = 'M16 5l9 3v7c0 6-4 10-9 12c-5-2-9-6-9-12V8z';
const COUNTER = {
  '+1/+1': ['', 'Stärke und Widerstand steigen um 1.', '#8fdc4a'],
  '-1/-1': ['', 'Stärke und Widerstand sinken um 1.', '#d98cff'],
  Shield: ['Schild', 'Würde die Karte durch einen Effekt zerstört oder bekäme sie Schaden, entferne stattdessen einen Shield Counter.', '#ffd76a', F(SCHILD)],
  Stun: ['Betäubung', 'Würde die Karte enttappt, entferne stattdessen einen Stun Counter.', '#7fd0ff', L('M16 16c0-2 3-2 3 .5c0 4-7 4-7-1c0-6 11-6 11 1.500c0 8-15 8-15-2c0-5 4-8 8-8')],
  Finality: ['Endgültigkeit', 'Käme die Karte vom Spielfeld auf den Friedhof, geht sie stattdessen ins Exil.', '#c9c3d6', F('M9 26V14a7 7 0 0 1 14 0v12z') + '<path d="M13 14l6 7M19 14l-6 7" stroke="var(--grundton)" stroke-width="2.400" stroke-linecap="round"/>'],
  Loyalty: ['Loyalität', 'Loyalität eines Planeswalkers.', '#ffb37a', F('M6 9l6 2l4-5l4 5l6-2v11l-10 7l-10-7z')],
  Lore: ['Sagen', 'Zählt die Kapitel einer Saga.', '#e8c79a', F('M5 8c4-1.500 8-1 10 1v16c-2-2-6-2.500-10-1zM27 8c-4-1.500-8-1-10 1v16c2-2 6-2.500 10-1z')],
  Defense: ['Verteidigung', 'Verteidigung einer Schlacht.', '#f0a08a', F('M6 7h4v3h4V7h4v3h4V7h4v7l-3 2v9H9v-9l-3-2z')],
  Flying: ['Fliegend', 'Kann nur von Kreaturen mit Flugfähigkeit oder Reichweite geblockt werden.', '#a9dcff', F('M5 21C6 12 14 6 27 7c-1 3-3 4-5 4.500c1 0 2 0 3-.5c-1 3-4 4.500-6 5c1 0 2 0 3-.4c-2 3.500-5 4.900-8 5.400c-3 .5-6 1-9 4z')],
  'First strike': ['Erstschlag', 'Fügt Kampfschaden vor Kreaturen ohne Erstschlag zu.', '#ffe9b0', L('M23 6L12 19M9 16l7 6M11 20l-4 5') ],
  'Double strike': ['Doppelschlag', 'Fügt im ersten und im normalen Durchgang Kampfschaden zu.', '#ffc0a0', L('M24 7L12 21M8 7l12 14M8 18l5 6M24 18l-5 6')],
  Deathtouch: ['Todesberührung', 'Schon ein Schadenspunkt reicht, um eine Kreatur zu zerstören.', '#b7a4e0', F('M16 5c-6 0-10 4-10 9c0 3.500 2 6 4 7v5h12v-5c2-1 4-3.500 4-7c0-5-4-9-10-9z') + '<g fill="var(--grundton)"><circle cx="12" cy="15" r="2.600"/><circle cx="20" cy="15" r="2.600"/><path d="M16 18l1.500 3h-3z"/></g>'],
  Haste: ['Eile', 'Kann sofort angreifen und getappt werden.', '#ff9a7a', L('M7 8l8 8l-8 8M16 8l8 8l-8 8')],
  Hexproof: ['Fluchsicher', 'Kann nicht das Ziel gegnerischer Zaubersprüche oder Fähigkeiten sein.', '#8ee0c0', L('M16 5l9.500 5.500v11L16 27l-9.500-5.500v-11z') + F('M16 11l4.500 2.600v5L16 21l-4.500-2.400v-5z')],
  Indestructible: ['Unzerstörbar', 'Schaden und „zerstöre“ vernichten die Karte nicht.', '#d8d2c0', F('M10 7h12l5 6l-11 13L5 13z') + '<path d="M5 13h22M12 13l4 13l4-13" fill="none" stroke="var(--grundton)" stroke-width="1.500"/>'],
  Lifelink: ['Lebensverknüpfung', 'Schaden dieser Karte bringt dir ebenso viele Lebenspunkte.', '#ffb3c4', F('M16 26C8 20 5 16 5 12a5.500 5.500 0 0 1 11-1.500A5.500 5.500 0 0 1 27 12c0 4-3 8-11 14z')],
  Menace: ['Bedrohlich', 'Kann nur von zwei oder mehr Kreaturen geblockt werden.', '#ff8f8f', F('M5 9c7 3 15 3 22 0l-4.500 15l-4-9.500h-5L9.500 24z')],
  Reach: ['Reichweite', 'Kann Kreaturen mit Flugfähigkeit blocken.', '#b5dd86', L('M10 5c10 4 10 18 0 22M10 5v22M5 16h21M22 12l4 4l-4 4')],
  Trample: ['Trampelschaden', 'Überschüssiger Kampfschaden trifft den Spieler.', '#c8b070', F('M9 26c-3-7-3-14 1-20l5 3v17zM23 26c3-7 3-14-1-20l-5 3v17z')],
  Vigilance: ['Wachsamkeit', 'Angreifen tappt diese Kreatur nicht.', '#fff0c8', F('M4 16c6-9 18-9 24 0c-6 9-18 9-24 0z') + '<circle cx="16" cy="16" r="4.600" fill="var(--grundton)"/><circle cx="16" cy="16" r="2.200" fill="currentColor"/>'],
  Decayed: ['Verwesend', 'Kann nicht blocken und wird nach einem Angriff geopfert.', '#a8b886', L('M10 22L22 10') + F('M7 19a3 3 0 0 1 4 1a3 3 0 0 1 2 4a3 3 0 0 1-5 0a3 3 0 0 1-1-5zM25 13a3 3 0 0 1-4-1a3 3 0 0 1-2-4a3 3 0 0 1 5 0a3 3 0 0 1 1 5z')],
  Exalted: ['Erhaben', 'Greift eine deiner Kreaturen allein an, bekommt sie +1/+1.', '#fff2a0', '<circle cx="16" cy="16" r="4.800" fill="currentColor"/>' + L('M16 5v3M16 24v3M5 16h3M24 16h3M8.200 8.200l2 2M21.800 21.800l2 2M8.200 23.800l2-2M21.800 10.200l2-2')],
  Shadow: ['Schatten', 'Kann nur Kreaturen mit Schatten blocken und nur von ihnen geblockt werden.', '#a9a6c8', F('M20 5a11.500 11.500 0 1 0 6 16A10 10 0 0 1 20 5z')],
  Charge: ['Ladung', 'Wird von vielen Artefakten benutzt.', '#8fe3ff', F('M12 5h8v3h-8zM10 9h12v18H10z') + '<path d="M17 12l-4 6h3l-1 5l4-6h-3z" fill="var(--grundton)"/>'],
  Oil: ['Öl', 'Bedeutung steht auf der Karte.', '#c7cbb0', F('M16 5c5 7 8 10 8 14.500a8 8 0 0 1-16 0C8 15 11 12 16 5z')],
  Time: ['Zeit', 'Für Aussetzen (Suspend), Vanishing und Impending.', '#d6e4f0', F('M8 5h16v3c0 4-3 6-6 8c3 2 6 4 6 8v3H8v-3c0-4 3-6 6-8c-3-2-6-4-6-8z')],
  Quest: ['Quest', 'Bedeutung steht auf der Karte.', '#ffcb80', F('M9 5h3v22H9zM13 6h13l-4 5l4 5H13z')],
  Age: ['Alter', 'Für kumulative Versorgungskosten.', '#cbb79c', '<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="2.600"/>' + L('M16 10v6l4 3')],
  Level: ['Level', 'Für Kreaturen mit Levelaufstieg.', '#9fe0a8', L('M8 15l8-8l8 8M8 24l8-8l8 8')],
  Hone: ['', 'Auf einer Ausrüstung: Die ausgerüstete Kreatur bekommt +1/+0.', '#d9dfe6', F('M7 25L20 6l5 4L11 26z')],
  Energy: ['Energie', 'Wird vom Spieler für Fähigkeiten bezahlt.', '#ffe066', F('M18 4L7 18h7l-2 10l12-15h-7z')],
  Experience: ['Erfahrung', 'Bleibt beim Spieler, Karten fragen die Anzahl ab.', '#b9d0ff', F('M16 4l3.600 7.800l8.400 1l-6.200 5.800l1.600 8.400L16 22.800L8.600 27l1.600-8.400L4 12.800l8.400-1z')],
  Rad: ['Strahlung', 'Zu Beginn der ersten Hauptphase: so viele Karten millen, je Nichtland-Karte 1 Leben verlieren und einen Rad Counter entfernen.', '#c8f060', '<circle cx="16" cy="16" r="2.800" fill="currentColor"/>' + F('M13.500 11.700L10 5.600a12 12 0 0 1 12 0l-3.500 6.100a5 5 0 0 0-5 0zM11 16H4a12 12 0 0 0 6 10.400l3.500-6.100A5 5 0 0 1 11 16zM21 16h7a12 12 0 0 1-6 10.400l-3.500-6.100A5 5 0 0 0 21 16z')],
  Ticket: ['', 'Für Attraktionen und Sticker.', '#ffc4e1', F('M5 10h22v4a2.500 2.500 0 0 0 0 5v4H5v-4a2.500 2.500 0 0 0 0-5z')],
};
const FUER_KARTEN = ['+1/+1', '-1/-1', 'Shield', 'Stun', 'Finality', 'Loyalty', 'Lore', 'Charge', 'Oil', 'Time'];
const SCHLUESSELWORT = ['Flying', 'First strike', 'Double strike', 'Deathtouch', 'Haste', 'Hexproof', 'Indestructible', 'Lifelink', 'Menace', 'Reach', 'Trample', 'Vigilance', 'Decayed', 'Exalted', 'Shadow'];
const FUER_SPIELER = ['Energy', 'Experience', 'Rad', 'Ticket'];
// Alle übrigen Counter-Namen (Quelle: mtg.wiki, Counter/Full List). Was hier fehlt, lässt sich frei eintippen.
const WEITERE = '+0/+1,+0/+2,+1/+0,+1/+2,+2/+0,+2/+2,-0/-1,-0/-2,-1/-0,-2/-1,-2/-2,Acorn,Aegis,Aim,Arrow,Arrowhead,Awakening,Blaze,Blessing,Blight,Blood,Bloodline,Bloodstain,Book,Bounty,Brain,Bribery,Brick,Burden,Cage,Carrion,Coin,Collection,Component,Contested,Corpse,Corruption,CRANK!,Credit,Croak,Crystal,Cube,Currency,Death,Delay,Depletion,Descent,Despair,Devotion,Discovery,Divinity,Doom,Dream,Duty,Echo,Egg,Elixir,Ember,Enlightened,Eon,Eruption,Everything,Eyeball,Eyestalk,Fade,Fate,Feather,Fetch,Filibuster,Flame,Flood,Foreshadow,Fungus,Fury,Fuse,Gem,Ghostform,Glyph,Gold,Growth,Hack,Harmony,Hatching,Hatchling,Healing,Hit,Hope,Hoofprint,Hour,Hourglass,Hunger,Ice,Impostor,Incarnation,Incubation,Infection,Influence,Ingenuity,Intel,Intervention,Invitation,Isolation,Javelin,Judgment,Ki,Kick,Knickknack,Knowledge,Landmark,Loot,Luck,Magnet,Manabond,Manifestation,Mannequin,Mask,Matrix,Memory,Midway,Mine,Mining,Mire,Music,Muster,Necrodermis,Nest,Net,Night,Omen,Ore,Page,Pain,Palliation,Paralyzation,Pause,Petal,Petrification,Phyresis,Phylactery,Pin,Plague,Plot,Point,Polyp,Pressure,Prey,Pupa,Rejection,Reprieve,Rev,Revival,Ribbon,Ritual,Rope,Rust,Scream,Scroll,Shell,Shred,Silver,Sleep,Sleight,Slime,Slumber,Soot,Soul,Spark,Spite,Spore,Stash,Storage,Story,Strife,Study,Supply,Suspect,Takeover,Task,Theft,Tide,Tower,Training,Trap,Treasure,Unity,Unlock,Valor,Velocity,Verse,Vitality,Void,Volatile,Vortex,Vow,Voyage,Wage,Winch,Wind,Wish'.split(',');
const ALLE = [...Object.keys(COUNTER), ...WEITERE];

/* ---------- Anzeige ---------- */
const WERT = /^([+-])(\d+)\/([+-])(\d+)$/;
const titel = (n, z = 1) => { const c = Object.hasOwn(COUNTER, n) ? COUNTER[n] : null; return `${z} × ${n}${c?.[0] ? ` (${c[0]})` : ''}${c ? `. ${c[1]}` : ''}`; };
function chip(n, z = 1) {
  const c = Object.hasOwn(COUNTER, n) ? COUNTER[n] : null, w = WERT.exec(n), e = el('span', { className: 'marke', title: titel(n, z) });
  e.setAttribute('role', 'img'); e.setAttribute('aria-label', `${z} ${n} Counter`); e.style.setProperty('--grundton', c?.[2] || (w ? n[0] === '-' ? '#d98cff' : '#8fdc4a' : '#e6d6c3'));
  if (c?.[3]) { const i = el('i'); i.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${c[3]}</svg>`; e.append(i); if (z > 1) e.append(el('b', { textContent: z })); } // nur feste Zeichen von oben
  else e.append(el('b', { textContent: w ? `${w[1]}${w[2] * z}/${w[3]}${w[4] * z}` : z > 1 ? `${n} ${z}` : n })); // drei +1/+1 stehen als +3/+3
  return e;
}
const chips = (m, max = 99) => [...m.slice(0, max).map(q => chip(...q)), ...(m.length > max ? [el('span', { className: 'marke', textContent: `+${m.length - max}`, title: m.slice(max).map(([n, z]) => titel(n, z)).join('\n') })] : [])];
const text = m => (m || []).map(([n, z]) => `${z} × ${n}`).join(', ');
// Beschriftung über einer Karte: Counter, Anzahl und bei eigenen Tokens der Name. Bleibt auch bei getappten Karten lesbar.
function auflage(k, b) {
  const e = el('div', { className: 'auflage' }); e.style.setProperty('--marke', `${Math.round(Math.min(30, Math.max(15, b * 0.3)))}px`);
  if (k.token && !k.img) e.append(el('strong', { textContent: k.name }), ...(k.wert ? [el('em', { textContent: k.wert })] : []));
  if (k.n > 1) e.append(el('span', { className: 'anzahl', textContent: `×${k.n}` }));
  if (k.m?.length) e.append(el('div', { className: `marken${b < 60 ? ' eng' : ''}` }, ...chips(k.m, 6)));
  return e;
}

/* ---------- Prüfen: Daten vom Gegenüber und aus dem Speicher ---------- */
const kurz = (s, n) => typeof s === 'string' ? s.trim().slice(0, n) : '', ganz = (v, a, b, d) => Number.isInteger(v) ? Math.min(b, Math.max(a, v)) : d;
const pruefeListe = m => (Array.isArray(m) ? m : []).slice(0, 30).filter(q => Array.isArray(q) && kurz(q[0], 24) && Number.isInteger(q[1]) && q[1] > 0 && q.length === 2).map(q => [kurz(q[0], 24), Math.min(999, q[1])]);
const zusatz = k => ({ m: pruefeListe(k?.m), n: ganz(k?.n, 1, 999, 1), token: !!k?.token, wert: kurz(k?.wert, 9), tokenplatz: k?.token && ['k', 'l'].includes(k.tokenplatz) ? k.tokenplatz : null });
const pruefeToken = t => t && Number.isFinite(t.x) && Number.isFinite(t.y) && kurz(t.name, 100) ? { name: kurz(t.name, 100), img: BILD_OK.test(t.img || '') ? t.img : null, x: Math.min(1, Math.max(0, t.x)), y: Math.min(1, Math.max(0, t.y)), getappt: !!t.getappt, kreatur: !!t.kreatur, fest: !!t.fest, ...zusatz(t), token: true } : null;

/* ---------- Tokens bei Scryfall ---------- */
const DEUTSCH = { schatz: 'treasure', speise: 'food', essen: 'food', hinweis: 'clue', blut: 'blood', karte: 'map', kraftstein: 'powerstone', soldat: 'soldier', geist: 'spirit', drache: 'dragon', engel: 'angel', elf: 'elf', elfe: 'elf', bestie: 'beast', pflanze: 'plant', krieger: 'warrior', ritter: 'knight', katze: 'cat', hund: 'dog', vampir: 'vampire', mensch: 'human', vogel: 'bird', ratte: 'rat', insekt: 'insect', spinne: 'spider', schlange: 'snake', bär: 'bear', riese: 'giant', dämon: 'demon', teufel: 'devil', zauberer: 'wizard', schleim: 'ooze', elementarwesen: 'elemental', hase: 'rabbit', kaninchen: 'rabbit', fisch: 'fish', pirat: 'pirate', dinosaurier: 'dinosaur', oktopus: 'octopus', krake: 'kraken', monarch: 'monarch', emblem: 'emblem', tag: 'day', nacht: 'night' };
const SCHNELL = [['Treasure', 'Schatz'], ['Food', 'Speise'], ['Clue', 'Hinweis'], ['Blood', 'Blut'], ['Map', 'Karte'], ['Soldier', 'Soldat'], ['Zombie'], ['Goblin'], ['Spirit', 'Geist'], ['Saproling'], ['Monarch'], ['Initiative'], ['Day Night', 'Tag und Nacht']];
const seitenAls = k => (k.image_uris ? [k] : k.card_faces || []).filter(s => BILD_OK.test(s.image_uris?.normal || '')).map(s => ({ name: s.name || k.name, img: s.image_uris.normal, klein: BILD_OK.test(s.image_uris.small || '') ? s.image_uris.small : s.image_uris.normal, wert: s.power !== undefined ? `${s.power}/${s.toughness}` : '', kreatur: /Creature/.test(s.type_line || k.type_line || ''), typ: s.type_line || k.type_line || '', regel: s.oracle_text || '', farbe: (s.colors || k.colors || []).join('') }));
const einmalig = l => [...new Map(l.map(t => [[t.name, t.wert, t.farbe, t.regel].join('|'), t])).values()];
async function sucheTokens(q) {
  const w = q.toLowerCase().replace(/["\\()]/g, ' ').trim().split(/\s+/).filter(Boolean).map(x => DEUTSCH[x] || x); if (!w.length) return [];
  const a = await frage('/cards/search?include_extras=true&order=name&q=' + encodeURIComponent(`(t:token or t:emblem or t:dungeon or layout:token or layout:double_faced_token) -set_type:memorabilia -set_type:minigame ${w.map(x => `(name:"${x}" or t:"${x}")`).join(' ')}`));
  const passt = t => w.every(x => `${t.name} ${t.typ}`.toLowerCase().includes(x)), rang = t => t.name.toLowerCase() === w.join(' ') ? 0 : t.name.toLowerCase().startsWith(w[0]) ? 1 : 2;
  const alle = einmalig((a?.data || []).flatMap(seitenAls)), gut = alle.filter(passt);
  return (gut.length ? gut : alle).sort((a, b) => rang(a) - rang(b)).slice(0, 40);
}
let deckIds = [], deckTokens = null, deckGeladen = false; // die Liste kommt aus karten.js, die Bilder erst beim ersten Öffnen
document.addEventListener('decktokens', e => { deckIds = e.detail; deckTokens = null; deckGeladen = true; });

/* ---------- Dialoge ---------- */
const dialog = (id, name, ...k) => { const d = el('dialog', { id }, ...k); d.setAttribute('aria-label', name); d.addEventListener('click', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }); document.body.append(d); return d; };
const kn = (t, f, className = '') => el('button', { type: 'button', textContent: t, className, onclick: f });

/* ---------- Steuerung für das eigene Feld ---------- */
let taste = null; document.addEventListener('keydown', e => taste?.(e)); // immer nur das laufende Spiel
function neu({ er, ich, lies, merke, geaendert, notiz, online, korrigiere, zeigeGegner, spielerNeu, wahlNeu, unter, fremde }) {
  const alt = lies(null) || {};
  const M = { tokens: (Array.isArray(alt.tokens) ? alt.tokens : []).slice(0, 60).map(pruefeToken).filter(Boolean), karten: (Array.isArray(alt.karten) ? alt.karten : []).slice(0, 80).filter(k => k && Number.isFinite(k.x) && Number.isFinite(k.y)).map(k => ({ id: null, name: kurz(k.name, 100), x: k.x, y: k.y, m: pruefeListe(k.m) })).filter(k => k.m.length), spieler: pruefeListe(alt.spieler) };
  let nr = 0; for (const t of M.tokens) t.id = --nr; // Tokens tragen negative Kennungen, erkannte Karten positive
  const X = { stand: 0, spieler: () => M.spieler, leer: () => !M.tokens.length && !M.karten.length && !M.spieler.length };
  // Rückgängig: Vor jeder Änderung von Hand wird der Stand davor aufgehoben
  let ziel = null; X.wahl = new Set();
  let letzter = JSON.stringify(M); const frueher = [];
  // Auf den Token-Plätzen liegen gleiche Tokens immer als ein Stapel, getappte daneben
  const sorte = t => JSON.stringify([t.name, t.img, t.wert]), zustand = t => JSON.stringify([t.getappt, t.m.map(q => q.join()).sort()]);
  function ordne() {
    const da = new Map(), reihe = []; for (const t of M.tokens) if (t.tokenplatz) {
      const k = t.tokenplatz + sorte(t), gleich = da.get(k + zustand(t)); if (!reihe.includes(k)) reihe.push(k);
      if (!gleich) da.set(k + zustand(t), t); else { gleich.n = Math.min(999, gleich.n + t.n); ersetzt(t.id, gleich.id); }
    }
    const wo = t => reihe.indexOf(t.tokenplatz + sorte(t));
    M.tokens = [...[...da.values()].sort((a, b) => wo(a) - wo(b) || a.getappt - b.getappt || a.m.length - b.m.length || (zustand(a) < zustand(b) ? -1 : 1)), ...M.tokens.filter(t => !t.tokenplatz)];
  }
  const ersetzt = (alt, neu) => { if (X.wahl.delete(alt)) X.wahl.add(neu); if (ziel) ziel.ids = [...new Set(ziel.ids.map(i => i === alt ? neu : i))]; };
  const sag = () => { ordne(); const s = JSON.stringify(M); if (s !== letzter) { frueher.push(letzter); if (frueher.length > 50) frueher.shift(); letzter = s; } X.stand++; merke(M); geaendert(); };
  const still = () => { X.stand++; merke(M); letzter = JSON.stringify(M); }; // Änderungen der App selbst, etwa Ausweichen, sind kein eigener Schritt
  const r3 = n => Math.round(n * 1000) / 1000;
  X.tokens = () => M.tokens.map(t => ({ id: t.id, name: t.name, img: t.img, getappt: t.getappt, x: r3(t.x), y: r3(t.y), w: t.getappt ? Math.PI / 2 : 0, lage: 0, m: t.m, n: t.n, wert: t.wert, token: true, ...(t.tokenplatz && { tokenplatz: t.tokenplatz }) }));
  const belegt = k => k.m.length;
  X.counter = id => { const k = M.karten.find(k => k.id === id); return k ? k.m : []; };

  // Freie Stelle suchen: erst in der passenden Zone, dann in den übrigen großen Zonen
  const flaeche = k => { const q = k.getappt; return [(q ? 88 : 63) / 2, (q ? 63 : 88) / 2]; };
  const hindernisse = ohne => [...er.spuren.map(s => ({ x: s.x, y: s.y, f: flaeche(s) })), ...M.tokens.filter(t => t !== ohne && !t.tokenplatz).map(t => ({ x: t.x * ich.mass.b, y: t.y * ich.mass.h, f: flaeche(t) }))];
  function platz(t) {
    const { b, h } = ich.mass, H = hindernisse(t), [u, v] = flaeche(t), felder = ich.zonen.filter(z => !z.aus && z.art === 'feld'), wunsch = t.kreatur ? /kreatur/i : /artefakt|verzauber|andere|bleibend/i;
    const mitte = [Math.min(b - u, Math.max(u, b / 2)), Math.min(h - v, Math.max(v, h / 2))];
    for (const z of [...felder.filter(z => wunsch.test(z.name)), ...felder.filter(z => !wunsch.test(z.name))]) {
      const y0 = z.y * h + v, y1 = Math.max(y0, (z.y + z.h) * h - v);
      const m = (y0 + y1) / 2, zeilen = [m]; for (let d = 10; d <= (y1 - y0) / 2; d += 10) zeilen.push(m - d, m + d); // Mitte der Zone zuerst
      for (const y of zeilen) for (let x = z.x * b + u + 2; x <= (z.x + z.w) * b - u; x += 6) if (y + v <= h + 1 && H.every(k => Math.abs(k.x - x) >= k.f[0] + u + 3 || Math.abs(k.y - y) >= k.f[1] + v - 6)) return [x / b, y / h, true];
    }
    return [(mitte[0] + (nr % 5) * -9) / b, (mitte[1] + (nr % 5) * -7) / h, false];
  }
  // Nach jedem Durchgang der Erkennung: Counter der richtigen Karte zuordnen, Tokens echten Karten ausweichen lassen
  X.abgleich = () => {
    const { b, h } = ich.mass, jetzt = Date.now(); let neu = false;
    const frei = er.spuren.filter(s => !M.karten.some(k => k.id === s.id));
    for (const k of M.karten.slice()) {
      let s = er.spuren.find(s => s.id === k.id);
      if (!s) { // Kennung verloren, etwa nach dem Neuladen: gleicher Name an derselben Stelle, oder nur eine einzige passende Karte
        const d = s => Math.hypot(s.x - k.x * b, s.y - k.y * h), gleich = frei.filter(s => (s.name || '') === k.name).sort((p, q) => d(p) - d(q));
        if (gleich.length && (d(gleich[0]) < 40 || k.name && gleich.length === 1 && M.karten.filter(q => q.name === k.name).length === 1)) { s = gleich[0]; k.id = s.id; frei.splice(frei.indexOf(s), 1); neu = true; }
      }
      if (s) { delete k.weg; k.x = s.x / b; k.y = s.y / h; if (s.name && s.name !== k.name) { k.name = s.name; neu = true; } continue; }
      if (!er.spuren.length && k.id === null) continue; k.weg ||= jetzt;
      if (jetzt - k.weg > (k.id === null ? 600000 : 95000)) { M.karten.splice(M.karten.indexOf(k), 1); neu = true; if (k.m.length) notiz(`Counter entfernt, Karte liegt nicht mehr da: ${k.name || 'unbenannte Karte'} (${text(k.m)})`); }
    }
    for (const t of M.tokens) if (!t.fest && !t.tokenplatz) { const [u, v] = flaeche(t); // selbst übereinandergelegte Tokens bleiben liegen
      if (er.spuren.some(s => { const f = flaeche(s), x = f[0] + u - Math.abs(s.x - t.x * b), y = f[1] + v - Math.abs(s.y - t.y * h); return !s.fehlt && x > 0 && y > 0 && x * y > 63 * 88 * 0.2; })) { const p = platz(t); if (p[2]) { [t.x, t.y] = p; neu = true; } } }
    if (neu) still();
  };

  /* Token auflegen */
  const ueberKarte = t => { const [u, v] = flaeche(t); return er.spuren.some(s => { const f = flaeche(s); return Math.abs(s.x - t.x * ich.mass.b) < f[0] + u && Math.abs(s.y - t.y * ich.mass.h) < f[1] + v; }); };
  const lege = (t, n = 1, ort = null) => { // ort: gewünschte Stelle auf dem Feld oder Token-Platz ('k', 'l'), sonst kommt es auf seinen Token-Platz
    if (M.tokens.length >= 60) return notiz('Mehr als 60 Tokens gehen nicht. Fass gleiche über „Anzahl“ zusammen.');
    const k = { ...pruefeToken({ ...t, x: 0, y: 0, m: t.m || [], fest: false }), n, id: --nr, tokenplatz: Array.isArray(ort) ? null : t.tokenplatz || (t.kreatur ? 'k' : 'l') }; const dort = Array.isArray(ort); if (typeof ort === 'string') k.tokenplatz = ort; [k.x, k.y] = dort ? ort : platz(k); M.tokens.push(k); if (dort) { X.bewege(k.id, ...ort); k.fest = ueberKarte(k); } notiz(`Token: ${n > 1 ? `${n} × ` : ''}${k.name}`); sag(); return k;
  };
  const suche = el('input', { placeholder: 'z. B. Treasure oder Zombie', autocomplete: 'off', maxLength: 60 }), anzahl = el('input', { type: 'number', min: 1, max: 999, value: 1, inputMode: 'numeric' }), treffer = el('div', { className: 'tokenliste' }), info = el('p', { className: 'klein' }); info.setAttribute('role', 'status');
  const eigenName = el('input', { maxLength: 40, placeholder: 'Name', ariaLabel: 'Name des eigenen Tokens' }), eigenWert = el('input', { maxLength: 9, placeholder: 'z. B. 3/3', ariaLabel: 'Stärke und Widerstand' });
  const wieViele = () => ganz(Math.round(+anzahl.value), 1, 999, 1);
  // Zuletzt benutzte Tokens, über Partien hinweg
  const ZULETZT = 'pt-tokens-zuletzt', benutzt = () => { try { return JSON.parse(localStorage.getItem(ZULETZT) || '[]').map(t => { const p = pruefeToken({ ...t, x: 0, y: 0 }); return p && { ...p, klein: BILD_OK.test(t.klein || '') ? t.klein : p.img }; }).filter(Boolean).slice(0, 8); } catch { return []; } };
  const merkeToken = t => { const { name, img = null, klein = null, wert = '', kreatur = false } = t; try { localStorage.setItem(ZULETZT, JSON.stringify([{ name, img, klein, wert, kreatur }, ...benutzt().filter(q => q.name !== name || q.img !== img || q.wert !== wert)].slice(0, 8))); } catch { } };
  const tokenKnopf = (t, nimm) => el('button', { type: 'button', title: [t.typ, t.regel].filter(Boolean).join('\n'), onclick: () => { merkeToken(t); nimm(t); } }, t.klein ? el('img', { src: t.klein, alt: '', loading: 'lazy' }) : el('i'), el('span', { textContent: `${t.name}${t.wert ? ` ${t.wert}` : ''}` }));
  function sucher(treffer, info, nimm, fertig) {
    let lauf = 0; const zeige = l => treffer.replaceChildren(...l.map(t => tokenKnopf(t, nimm)));
    async function lade(f, leer) { const n = ++lauf; info.textContent = 'Suche …'; treffer.replaceChildren(); let l; try { l = await f(); } catch { if (n === lauf) info.textContent = 'Scryfall ist gerade nicht erreichbar. Ein eigenes Token geht trotzdem.'; return; } if (n !== lauf) return; info.textContent = l.length ? fertig : leer; zeige(l); }
    const zeigeDeck = () => lade(async () => { if (!deckTokens) { const ids = deckIds, a = ids.length ? await frage('/cards/collection', { identifiers: ids.map(id => ({ id })) }) : { data: [] }; if (!a) throw 0; const l = einmalig(a.data.flatMap(seitenAls)); if (ids !== deckIds) return l; deckTokens = l; } return deckTokens; }, deckGeladen ? 'Zu deinem Deck sind keine Tokens hinterlegt. Such oben danach.' : 'Mit geladenem Deck stehen hier gleich die passenden Tokens. Bis dahin such oben danach.');
    return { zeigeDeck, suche: q => q.trim() ? lade(() => sucheTokens(q), 'Kein Token gefunden. Versuch den englischen Namen.') : zeigeDeck() };
  }
  let stelle = null; // Stelle auf dem Feld, an der das nächste Token landen soll
  const imDialog = sucher(treffer, info, t => { lege(t, wieViele(), stelle); waehler.close(); }, 'Antippen legt das Token auf dein Feld. Bilder: Scryfall.'), zeigeDeck = imDialog.zeigeDeck, los = q => { suche.value = q; imDialog.suche(q); };
  const suchform = el('form', { className: 'tokensuche', onsubmit: e => { e.preventDefault(); los(suche.value); } }, el('label', {}, 'Token suchen', suche), el('label', {}, 'Anzahl', anzahl), el('button', { textContent: 'Suchen' }));
  document.getElementById('tokendialog')?.remove(); document.getElementById('markendialog')?.remove();
  const waehler = dialog('tokendialog', 'Token auflegen', el('h2', { textContent: 'Token auflegen' }), ...(online ? [suchform, el('div', { className: 'schnell' }, kn('Aus meinem Deck', () => los(''), 'haupt'), ...SCHNELL.map(([q, d]) => Object.assign(kn(d && d !== q ? `${q === 'Day Night' ? 'Day/Night' : q}` : q, () => los(q)), { title: d || q }))), info, treffer] : []),
    el('form', { className: 'tokensuche', onsubmit: e => { e.preventDefault(); const name = eigenName.value.trim(); if (!name) return eigenName.focus(); const t = { name, wert: eigenWert.value, kreatur: !!eigenWert.value.trim() }; merkeToken(t); lege(t, online ? wieViele() : 1, stelle); eigenName.value = eigenWert.value = ''; waehler.close(); } }, el('label', {}, 'Eigenes Token ohne Bild', eigenName), el('label', {}, 'Werte', eigenWert), el('button', { textContent: 'Auflegen' })),
    kn('Schließen', () => waehler.close()));
  X.token = (wo = null) => { stelle = Array.isArray(wo) || typeof wo === 'string' ? wo : null; anzahl.value = 1; suche.value = ''; waehler.showModal(); if (online) zeigeDeck(); };

  /* Menü einer Karte, eines Tokens oder für den Spieler */
  // Gemeint sind immer Kennungen: negativ ein Token, positiv eine erkannte Karte, 'ich' der Spieler selbst
  let zuletzt = '+1/+1'; const karte = dialog('markendialog', 'Counter');
  const tokenVon = id => M.tokens.find(t => t.id === id), spurVon = id => er.spuren.find(s => s.id === id);
  const gibts = id => id === 'ich' || !!(id < 0 ? tokenVon(id) : spurVon(id));
  const listeVon = (id, anlegen) => {
    if (id === 'ich') return M.spieler; if (id < 0) return tokenVon(id)?.m || [];
    let k = M.karten.find(k => k.id === id); const s = spurVon(id); if (!k && anlegen && s) M.karten.push(k = { id, name: s.name || '', x: s.x / ich.mass.b, y: s.y / ich.mass.h, m: [] }); // eine Karte ohne Counter hat noch keinen Eintrag
    return k?.m || [];
  };
  // Von einem Stapel ist immer ein Token gemeint, mit ganz = true alle. In einer Auswahl zählt jeder Stapel als Ganzes.
  function trenne(t) {
    t.n--; const neu = { ...t, m: t.m.map(q => [...q]), n: 1, id: --nr }; M.tokens.splice(M.tokens.indexOf(t) + 1, 0, neu);
    if (!t.tokenplatz) X.bewege(neu.id, t.x + 16 / ich.mass.b, t.y + 12 / ich.mass.h); return neu.id;
  }
  const allein = (ids, ganz) => ganz || ids.length > 1 || X.wahl.has(ids[0]) ? ids : ids.map(id => { const t = tokenVon(id); return t?.n > 1 && M.tokens.length < 60 ? trenne(t) : id; });
  const nimm = (ids, ganz) => { const l = allein(ids, ganz); if (ziel && ids === ziel.ids) ziel.ids = l; return l; }; // ein offenes Menü bleibt bei dem einen Token
  function zaehle(ids, name, d, ganz) {
    if (d < 0 && !ids.some(id => listeVon(id).some(q => q[0] === name))) return;
    for (const id of ids = nimm(ids, ganz)) {
      const m = listeVon(id, d > 0), q = m.find(q => q[0] === name); if (q) q[1] = Math.min(999, q[1] + d); else if (d > 0 && m.length < 30) m.push([name, 1]);
      for (let i = m.length; i--;) if (m[i][1] < 1) m.splice(i, 1);
    }
    if (d > 0) zuletzt = name; M.karten = M.karten.filter(belegt); sag(); if (ids.includes('ich')) spielerNeu();
  }
  // Sind alle getappt, enttappt es alle, sonst tappt es die übrigen
  function tappe(ids, ganz) { if (!ids.some(tokenVon)) return; const l = nimm(ids, ganz).map(tokenVon).filter(Boolean), an = l.some(t => !t.getappt); for (const t of l) t.getappt = an; sag(); }
  // Kopien liegen ungetappt und ohne Counter. Das gilt für Tokens, eigene Karten und Karten des Gegners.
  function kopiere(l, ganz) { for (const k of l) lege({ name: k.name, img: k.img, wert: k.wert, kreatur: k.kreatur ?? k.tokenplatz !== 'l' }, ganz || l.length > 1 ? k.n || 1 : 1); }
  const vorlagen = ids => ids.map(id => id < 0 ? tokenVon(id) : spurVon(id)).filter(k => k?.name && (k.token || k.img));
  function entferne(ids, ganz) { ids = nimm(ids, ganz); const n = M.tokens.length; M.tokens = M.tokens.filter(t => !ids.includes(t.id)); if (n !== M.tokens.length) sag(); }
  // Zwischen Token-Platz und Feld wechseln, ohne zu ziehen
  function lagere(ids, ganz) { for (const t of nimm(ids, ganz).map(tokenVon).filter(Boolean)) if (t.tokenplatz) { t.tokenplatz = null; t.fest = false; [t.x, t.y] = platz(t); } else t.tokenplatz = t.kreatur ? 'k' : 'l'; sag(); }
  X.zurueck = () => {
    if (!frueher.length) return false; const vor = JSON.parse(frueher.pop()), jetzt = M.karten;
    M.tokens = vor.tokens; M.spieler = vor.spieler; M.karten = vor.karten.filter(k => k.id === null || spurVon(k.id) || jetzt.some(q => q.id === k.id)).map(k => { delete k.weg; return k; });
    M.karten = M.karten.filter(belegt);
    still(); geaendert(); spielerNeu(); if (karte.open) { ziel.ids = ziel.ids.filter(gibts); if (ziel.ids.length) male(); else karte.close(); } return true;
  };
  X.vergissSchritte = () => { frueher.length = 0; };
  const aendere = (name, d) => { zaehle(ziel.ids, name, d, ziel.ganz); male(); };

  /* Mehrere auswählen: am Rechner mit Strg oder Umschalt und Klick, sonst über das Menü */
  X.sammelt = false;
  const leiste = el('div', { id: 'wahlleiste', hidden: true }); document.getElementById('wahlleiste')?.remove(); document.body.append(leiste); leiste.setAttribute('role', 'toolbar'); leiste.setAttribute('aria-label', 'Ausgewählte Karten');
  const gewaehlt = () => { for (const id of X.wahl) if (!gibts(id)) X.wahl.delete(id); return [...X.wahl]; };
  function zeigeWahl() {
    const ids = gewaehlt(), tokens = ids.some(id => id < 0); X.stand++; wahlNeu(); leiste.hidden = !ids.length && !X.sammelt; if (leiste.hidden) return;
    const w = innerWidth > 820 && document.getElementById('werkzeug')?.getBoundingClientRect(); Object.assign(leiste.style, w ? { top: Math.max(8, w.top - 8) + 'px', bottom: 'auto' } : { top: '', bottom: '' }); // verdeckt am Rechner nur die Knöpfe, nicht das eigene Feld
    const an = (t, f, title) => Object.assign(kn(t, f), { title, disabled: !ids.length }), jetzt = () => gewaehlt();
    leiste.replaceChildren(el('strong', { textContent: ids.length ? `${ids.length} ausgewählt` : 'Karten und Tokens antippen' }), ...(tokens ? [an('Tappen', () => tappe(jetzt()), 'T')] : []), an('+1/+1', () => zaehle(jetzt(), '+1/+1', 1), '+'), an('Counter …', () => X.menue(jetzt()), 'C'), an('Kopieren', () => kopiere(vorlagen(jetzt())), 'K'),
      ...(tokens ? [an('Entfernen', () => { entferne(jetzt()); zeigeWahl(); }, 'Entf')] : []), Object.assign(kn('Rückgängig', () => X.zurueck()), { title: 'Strg+Z' }), kn('Fertig', () => X.waehleAb(), 'haupt'));
  }
  X.waehle = id => { if (X.wahl.has(id)) X.wahl.delete(id); else X.wahl.add(id); zeigeWahl(); };
  X.waehleAb = () => { X.wahl.clear(); X.sammelt = false; zeigeWahl(); };
  // Klick auf eine Karte oder ein Token: Menü, oder dazuwählen
  X.klick = (id, e) => { if (X.sammelt || e?.ctrlKey || e?.shiftKey || e?.metaKey) X.waehle(id); else X.menue([id]); };
  const frei = el('input', { maxLength: 24, placeholder: 'Anderer Counter', ariaLabel: 'Name eines anderen Counters', autocomplete: 'off' }), liste = el('datalist', { id: 'counternamen' }, ...ALLE.map(value => el('option', { value, label: Object.hasOwn(COUNTER, value) ? COUNTER[value][0] : '' }))); frei.setAttribute('list', 'counternamen');
  const findeName = s => { const k = s.trim().toLowerCase().replace(/[-\s]?(counter|marke)$/, ''); return ALLE.find(n => n.toLowerCase() === k || Object.hasOwn(COUNTER, n) && COUNTER[n][0].toLowerCase() === k && k) || s.trim().slice(0, 24); };
  const freiform = el('form', { className: 'tokensuche', onsubmit: e => { e.preventDefault(); if (frei.value.trim()) { aendere(findeName(frei.value), 1); frei.value = ''; } } }, frei, liste, el('button', { textContent: 'Auflegen' }));
  const raster = l => el('div', { className: 'raster' }, ...l.map(n => { const k = el('button', { type: 'button', title: titel(n).slice(4), onclick: () => aendere(n, 1) }, chip(n), el('span', { textContent: n })); return k; }));
  function male() {
    const ids = ziel.ids, mehrere = ids.length > 1, id = ids[0], t = !mehrere && id < 0 ? tokenVon(id) : null, s = !mehrere && id > 0 ? spurVon(id) || ziel.s : null, spieler = id === 'ich';
    const name = mehrere ? `${ids.length} Karten` : t?.name || s?.name || (s ? 'Noch nicht erkannte Karte' : 'Counter auf dir'), img = t?.img || s?.img, tu = f => () => { f(); sag(); male(); };
    const stufe = (was, zahl, minus, plus, z) => el('div', { className: 'stufe' }, z, el('span', { textContent: was }), Object.assign(kn('−', minus), { ariaLabel: `${was} verringern` }), el('strong', { textContent: zahl }), Object.assign(kn('+', plus), { ariaLabel: `${was} erhöhen` }));
    const kopie = kn(t ? 'Kopieren' : 'Als Token kopieren', () => { kopiere(vorlagen(ids), ziel.ganz); karte.close(); }), sammeln = kn('Weitere auswählen', () => { karte.close(); X.sammelt = true; X.wahl.add(id); zeigeWahl(); }), weg = kn('Entfernen', () => { entferne(ids, ziel.ganz); if (X.wahl.size) zeigeWahl(); karte.close(); });
    const tappen = kn(ids.some(i => tokenVon(i) && !tokenVon(i).getappt) ? 'Tappen' : 'Enttappen', () => { tappe(ziel.ids, ziel.ganz); male(); }, 'haupt');
    const tun = mehrere ? [...(ids.some(i => i < 0) ? [tappen] : []), kopie, ...(ids.some(i => i < 0) ? [weg] : [])]
      : t ? [tappen, kopie, kn(t.tokenplatz ? 'Aufs Feld legen' : 'Zum Token-Platz', () => { lagere(ziel.ids, ziel.ganz); male(); }), weg, sammeln]
      : s ? [...(s.name && s.img ? [kn('Gegner groß zeigen', () => { zeigeGegner(s.name); karte.close(); }), kopie] : []), kn(s.name ? 'Name korrigieren' : 'Karte benennen', () => { karte.close(); korrigiere(s); }), sammeln] : [];
    const summe = new Map(); for (const i of ids) for (const [n, z] of listeVon(i)) summe.set(n, [...(summe.get(n) || []), z]);
    const zahl = l => { const a = l.length < ids.length ? 0 : Math.min(...l), b = Math.max(...l); return a === b ? a : `${a}–${b}`; }, alt = karte.scrollTop;
    karte.replaceChildren(el('div', { className: 'markenkopf' }, ...(img ? [el('img', { src: img, alt: name })] : []), el('div', {}, el('h2', { textContent: name }), ...(t?.wert && !img ? [el('p', { textContent: t.wert })] : []), ...(t?.n > 1 ? [el('div', { className: 'verbund', role: 'group', ariaLabel: 'Wofür die Aktionen gelten' }, ...[['Ein Token', false], [`Ganzer Stapel (${t.n})`, true]].map(([was, g]) => { const k = kn(was, () => { ziel.ganz = g; male(); }); k.setAttribute('aria-pressed', !!ziel.ganz === g); return k; }))] : []), el('div', { className: 'schnell' }, ...tun), ...(t ? [stufe('Anzahl', t.n, tu(() => { t.n = Math.max(1, t.n - 1); }), tu(() => { t.n = Math.min(999, t.n + 1); }), el('i'))] : []),
      ...[...summe].map(([n, l]) => stufe(n, zahl(l), () => aendere(n, -1), () => aendere(n, 1), chip(n))))),
      el('h3', { textContent: 'Counter auflegen' }), ...(spieler ? [raster(FUER_SPIELER), el('p', { className: 'klein', textContent: 'Gift zählst du wie bisher rechts bei deinen Lebenspunkten.' })] : [raster(FUER_KARTEN), el('h3', { textContent: 'Fähigkeiten als Counter' }), raster(SCHLUESSELWORT)]), freiform,
      el('div', { className: 'schnell' }, Object.assign(kn('Rückgängig', () => X.zurueck()), { disabled: !frueher.length, title: 'Strg+Z' }), kn('Fertig', () => karte.close(), 'haupt')));
    karte.scrollTop = alt;
  }
  X.menue = ids => { ids = ids.filter(gibts); if (karte.open || !ids.length) return; ziel = { ids, s: spurVon(ids[0]) }; frei.value = ''; male(); karte.showModal(); }; X.menueSpieler = () => X.menue(['ich']);

  /* Rechtsklick auf dem Spielfeld: auf freier Stelle ein Token genau dort, auf einer Karte ihre Aktionen samt Taste */
  document.getElementById('feldmenue')?.remove(); const feldmenue = dialog('feldmenue', 'Aktionen'); feldmenue.addEventListener('contextmenu', e => { e.preventDefault(); if (e.target === feldmenue) feldmenue.close(); });
  let punkt = { x: 0, y: 0 }; // das Menü bleibt im Fenster, auch wenn Suchtreffer es wachsen lassen
  const rueckeZurecht = () => { if (feldmenue.open) Object.assign(feldmenue.style, { left: Math.max(8, Math.min(punkt.x, innerWidth - feldmenue.offsetWidth - 8)) + 'px', top: Math.max(8, Math.min(punkt.y, innerHeight - feldmenue.offsetHeight - 8)) + 'px' }); };
  new ResizeObserver(rueckeZurecht).observe(feldmenue);
  const oeffneBei = (e, ...inhalt) => { punkt = { x: e.clientX, y: e.clientY }; feldmenue.replaceChildren(...inhalt); feldmenue.showModal(); rueckeZurecht(); };
  // z: Karte unter dem Zeiger wie bei den Tasten oder null, ort: Stelle auf dem eigenen Feld, ein Token-Platz oder null
  X.rechtsklick = (e, z, ort) => {
    if (document.querySelector('dialog[open]')) return;
    if (!z) {
      const nimm = t => { feldmenue.close(); lege(t, ganz(Math.round(+zahl.value), 1, 999, 1), ort); }, liste = el('div', { className: 'tokenliste' }), info = el('p', { className: 'klein' }), zahl = el('input', { type: 'number', min: 1, max: 999, value: 1, inputMode: 'numeric' }), feld = el('input', { placeholder: 'z. B. Treasure', autocomplete: 'off', maxLength: 60 }); info.setAttribute('role', 'status');
      const alte = benutzt(), s = sucher(liste, info, nimm, 'Bilder: Scryfall'), kopf = el('h3', { textContent: 'Aus deinem Deck' });
      oeffneBei(e, ...(online ? [el('form', { className: 'tokensuche', onsubmit: a => { a.preventDefault(); kopf.textContent = feld.value.trim() ? 'Gefunden' : 'Aus deinem Deck'; s.suche(feld.value); } }, el('label', {}, 'Token suchen', feld), el('label', {}, 'Anzahl', zahl), el('button', { textContent: 'Suchen' }))] : []),
        ...(alte.length ? [el('h3', { textContent: 'Zuletzt benutzt' }), el('div', { className: 'tokenliste kurz' }, ...alte.map(t => tokenKnopf(t, nimm)))] : []), ...(online ? [kopf, info, liste] : []),
        el('div', { className: 'schnell' }, kn('Eigenes Token …', () => { feldmenue.close(); X.token(ort); }), kn('Counter auf mich', () => { feldmenue.close(); X.menueSpieler(); }), ...(M.tokens.some(t => t.getappt) ? [kn('Tokens enttappen', () => { feldmenue.close(); X.enttappe(); })] : []), Object.assign(kn('Rückgängig', () => { feldmenue.close(); X.zurueck(); }), { disabled: !frueher.length })));
      if (online) { s.zeigeDeck(); if (e.pointerType !== 'touch') feld.focus(); } return;
    }
    const wahl = gewaehlt(), ids = z.fremd ? [] : wahl.includes(z.id) ? wahl : [z.id], q = z.fremd ? fremde(z.id) : null, tokens = ids.filter(i => i < 0), s = ids.length === 1 && ids[0] > 0 ? spurVon(ids[0]) : null, stapel = ids.length === 1 && tokenVon(ids[0])?.n > 1; if (!q && !ids.some(gibts)) return;
    const p = (t, taste, f, aus) => el('button', { type: 'button', disabled: !!aus, onclick: () => { feldmenue.close(); f(); } }, el('span', { textContent: t }), ...(taste ? [el('kbd', { textContent: taste })] : []));
    const name = q ? q.name || 'Noch nicht erkannte Karte' : ids.length > 1 ? `${ids.length} ausgewählt` : (tokenVon(ids[0]) || s)?.name || 'Noch nicht erkannte Karte', vorl = q ? q.name && (q.img || q.token) ? [q] : [] : vorlagen(ids);
    oeffneBei(e, el('h3', { textContent: name }), ...(q ? [] : [...(tokens.length ? [p(tokens.some(i => !tokenVon(i).getappt) ? 'Tappen' : 'Enttappen', 'T', () => tappe(ids)), ...(stapel ? [p(`Ganzen Stapel ${tokenVon(ids[0]).getappt ? 'enttappen' : 'tappen'}`, 'Umschalt + T', () => tappe(ids, true))] : [])] : []), p('+1/+1-Counter auflegen', '+', () => zaehle(ids, '+1/+1', 1)), p('+1/+1-Counter wegnehmen', '−', () => zaehle(ids, '+1/+1', -1), !ids.some(i => listeVon(i).some(m => m[0] === '+1/+1'))), p('Alle Counter …', 'C', () => X.menue(ids)), ...(zuletzt === '+1/+1' ? [] : [p(`Noch einmal ${zuletzt}`, 'L', () => zaehle(ids, zuletzt, 1))])]),
      p(tokens.length && tokens.length === ids.length ? 'Kopieren' : 'Als Token kopieren', 'K', () => kopiere(vorl), !vorl.length), ...(tokens.length ? [p(tokens.every(i => tokenVon(i).tokenplatz) ? 'Aufs Feld legen' : 'Zum Token-Platz', 'Ziehen', () => lagere(ids)), p('Entfernen', 'Entf', () => { entferne(ids); if (X.wahl.size) zeigeWahl(); })] : []),
      ...(s ? [p(s.name ? 'Name korrigieren' : 'Karte benennen', '', () => korrigiere(s))] : []), ...(q || ids.length > 1 ? [] : [p(X.wahl.has(ids[0]) ? 'Aus der Auswahl nehmen' : 'Auswählen', 'Strg + Klick', () => X.waehle(ids[0]))]), p('Rückgängig', 'Strg + Z', () => X.zurueck(), !frueher.length), p('Alle Tastenkürzel', '?', () => X.hilfe()));
  };

  /* Tastenkürzel: gelten für die Karte unter dem Mauszeiger, ohne Klick. Steht sie in der Auswahl, gelten sie für die ganze Auswahl. */
  const TASTEN = [['T', 'Token tappen oder enttappen'], ['+  −', '+1/+1-Counter auflegen oder wegnehmen'], ['C', 'Alle Counter zur Auswahl öffnen'], ['L', 'Den zuletzt gewählten Counter noch einmal auflegen'], ['K', 'Kopie als Token auf dein Feld legen, auch von Karten des Gegners'], ['Entf', 'Token entfernen'], ['Ziehen', 'Token verschieben, auch vom Token-Platz in jede Zone und zurück. Über dein Feld hinaus gezogen wird es ein Pfeil'], ['Umschalt', 'Zusammen mit Taste oder Ziehen: der ganze Stapel statt nur ein Token'], ['Strg + Z', 'Letzten Schritt zurücknehmen'], ['Strg + Klick', 'Mehrere auswählen und zusammen bearbeiten'], ['Rechtsklick', 'Auf freier Stelle: Token dort anlegen. Auf einer Karte: alle Aktionen'], ['A', 'Alle eigenen Tokens auswählen'], ['Esc', 'Auswahl aufheben'], ['Leertaste', 'Eigenen Zug beenden'], ['↑  ↓', 'Deine Lebenspunkte um 1 ändern, mit Umschalt um 5'], ['?', 'Diese Übersicht']];
  document.getElementById('tastendialog')?.remove();
  const hilfe = dialog('tastendialog', 'Tastenkürzel', el('h2', { textContent: 'Tastenkürzel' }), el('p', { textContent: 'Zeig mit der Maus auf ein Token oder eine Karte und drück die Taste. Klicken musst du nicht.' }), el('dl', {}, ...TASTEN.flatMap(([k, was]) => [el('dt', {}, el('kbd', { textContent: k })), el('dd', { textContent: was })])),
    el('p', { className: 'klein', textContent: 'Echte Karten tappst du am Tisch, die Kamera sieht das. Hältst du die Maustaste auf einer Karte gedrückt, sehen sie beide groß.' }), kn('Schließen', () => hilfe.close(), 'haupt'));
  X.hilfe = () => { if (!document.querySelector('dialog[open]')) hilfe.showModal(); };
  X.kurz = id => id < 0 ? `Ziehen verschiebt · T tappen · + − Counter · C Auswahl · K Kopie · ${tokenVon(id)?.n > 1 ? 'mit Umschalt der ganze Stapel · ' : ''}? alle` : '+ − Counter · C Auswahl · K Kopie als Token · ? alle';
  taste = e => {
    const offen = document.querySelector('dialog[open]'), f = e.target; if (e.defaultPrevented || e.isComposing || offen && offen !== karte || f.closest?.('input:not([type=checkbox]):not([type=range]),textarea,select,[contenteditable]')) return;
    const zurueck = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'z', u = unter(); if (inHand || u === false && !offen) return; // nur wo das Feld zu sehen ist
    if (zurueck) { e.preventDefault(); return void X.zurueck(); } if (e.ctrlKey || e.metaKey || e.altKey) return;
    const alle = e.shiftKey && !['+', '-'].includes(e.key) || !!(offen && ziel.ganz), k = e.key === '*' && e.shiftKey ? '+' : e.key === '−' || e.key === '_' ? '-' : e.key.length === 1 ? e.key.toLowerCase() : e.key, wahl = gewaehlt(), eigen = u && !u.fremd && gibts(u.id) ? u.id : null;
    const ids = offen ? ziel.ids : eigen !== null ? wahl.includes(eigen) ? wahl : [eigen] : u ? [] : wahl;
    if (e.repeat && k !== '+' && k !== '-') return;
    const mach = f => { e.preventDefault(); f(); if (karte.open && ziel) { ziel.ids = ziel.ids.filter(gibts); if (ziel.ids.length) male(); else karte.close(); } };
    if (k === '?') return mach(X.hilfe); if (k === 'Escape') { if (!offen && (wahl.length || X.sammelt)) mach(X.waehleAb); return; }
    if (k === 'a' && !offen) return mach(() => { for (const t of M.tokens) X.wahl.add(t.id); if (M.tokens.length) zeigeWahl(); });
    if (k === 'k' && u?.fremd && !offen) return mach(() => { const q = fremde(u.id); if (q?.name && (q.img || q.token)) kopiere([q]); });
    if (!ids.length) return;
    if (k === 't') mach(() => tappe(ids, alle)); else if (k === '+') mach(() => zaehle(ids, '+1/+1', 1, alle)); else if (k === '-') mach(() => zaehle(ids, '+1/+1', -1, alle)); else if (k === 'l') mach(() => zaehle(ids, zuletzt, 1, alle));
    else if (k === 'c') { e.preventDefault(); if (offen) karte.close(); else X.menue(ids); } else if (k === 'k') mach(() => kopiere(vorlagen(ids), alle)); else if (k === 'Delete') mach(() => { entferne(ids, alle); if (X.wahl.size) zeigeWahl(); });
  };
  X.bewege = (id, x, y) => { const t = M.tokens.find(t => t.id === id); if (!t) return; const [u, v] = flaeche(t), { b, h } = ich.mass; t.x = Math.min(1 - u / b, Math.max(u / b, x)); t.y = Math.min(1 - v / h, Math.max(v / h, y)); return t; };
  // Ziehen: Solange ein Token in der Hand ist, weicht es keiner Karte aus. Aufnehmen und Ablegen sind ein einziger Schritt für Rückgängig.
  let inHand = null;
  X.greife = (ids, ganz) => { const davor = letzter; ids = allein(ids, ganz); for (const id of ids) tokenVon(id).fest = true; inHand = { ids, davor }; X.stand++; return ids; };
  X.ziehe = (id, wo) => { const t = tokenVon(id); if (!t) return; if (typeof wo === 'string') t.tokenplatz = wo; else { t.tokenplatz = null; X.bewege(id, ...wo); } return t; };
  X.abgelegt = gilt => {
    const { ids, davor } = inHand; inHand = null; if (!gilt) { M.tokens = JSON.parse(davor).tokens; still(); return geaendert(); }
    for (const t of ids.map(tokenVon).filter(Boolean)) if (!t.tokenplatz) { // auf ein gleiches Token gelegt wird es ein Stapel
      const auf = M.tokens.find(q => q !== t && !q.tokenplatz && !ids.includes(q.id) && sorte(q) === sorte(t) && zustand(q) === zustand(t) && Math.hypot((q.x - t.x) * ich.mass.b, (q.y - t.y) * ich.mass.h) < 25);
      M.tokens.splice(M.tokens.indexOf(t), 1); if (auf) { auf.n = Math.min(999, auf.n + t.n); ersetzt(t.id, auf.id); } else { t.fest = ueberKarte(t); M.tokens.push(t); }
    }
    letzter = davor; sag();
  };
  X.enttappe = () => { for (const t of M.tokens) t.getappt = false; sag(); };
  X.raeumeAb = () => { M.tokens = []; M.karten = []; M.spieler = []; sag(); spielerNeu(); };
  return X;
}
window.Marken = { neu, auflage, chips, text, zusatz, pruefeListe };
}
