// Regeln zum Nachschlagen. Reiner Lesetext in einem Fenster neben dem Spielfeld, ohne Einfluss auf das Spiel.
// Quelle: Magic Comprehensive Rules, gültig ab 6. November 2026. Die Nummern in Klammern verweisen darauf.
{
const REGELN = [
  ['Standard oder Commander', [
    ['Lebenspunkte', 'Standard: 20. Commander: 40.', '103.4, 103.4c'],
    ['Deckgröße', 'Standard: mindestens 60 Karten, dazu bis zu 15 im Sideboard. Commander: genau 100 Karten mit Kommandeur, kein Sideboard.', '100.2a, 100.4a, 903.5a, 903.5f'],
    ['Gleiche Karten', 'Standard: höchstens vier gleiche. Commander: jede Karte nur einmal. Standardländer sind in beiden beliebig oft erlaubt.', '100.2a, 903.5b'],
    ['Farbidentität', 'Nur Commander: Karten dürfen nur Farben haben, die auch beim Kommandeur vorkommen, im Text oder in den Kosten.', '903.4, 903.5c'],
    ['Kommandozone', 'Nur Commander: Der Kommandeur liegt zu Beginn offen in der Kommandozone. Kommt er in Friedhof oder Exil, darf sein Besitzer ihn dorthin zurücklegen.', '903.6, 903.9a'],
    ['Kommandeursteuer', 'Nur Commander: Jedes frühere Wirken aus der Kommandozone macht den Kommandeur um zwei Mana teurer.', '903.8'],
    ['Kommandeurschaden', 'Nur Commander: Wer insgesamt 21 Kampfschaden von demselben Kommandeur bekommen hat, verliert. Zwei Partner zählen getrennt.', '903.10a, 702.124d'],
  ]],
  ['Spielbeginn', [
    ['Starthand und Mulligan', 'Jeder zieht sieben Karten. Beim Mulligan mischt man die Hand ein und zieht wieder sieben. Danach legt man für jeden genommenen Mulligan eine Karte unter die Bibliothek.', '103.5'],
    ['Erster Zug', 'Zu zweit zieht der erste Spieler in seinem ersten Zug keine Karte.', '103.8a'],
  ]],
  ['Zugablauf', [
    ['1. Beginnphase', 'Alle eigenen Karten enttappen, dann Versorgung, dann eine Karte ziehen.', '501.1, 502.3, 504.1'],
    ['2. Erste Hauptphase', 'Ein Land pro Zug spielen. Kreaturen, Artefakte, Verzauberungen, Planeswalker und Hexereien nur hier und in der zweiten Hauptphase wirken.', '505.6a, 305.2'],
    ['3. Kampfphase', 'Kampfbeginn, Angreifer, Blocker, Kampfschaden, Kampfende.', '506.1'],
    ['4. Zweite Hauptphase', 'Wie die erste. Ein Land nur, wenn in diesem Zug noch keins gespielt wurde.', '505.6b'],
    ['5. Endphase', 'Auf sieben Handkarten abwerfen. Schaden auf Kreaturen verschwindet, Effekte „bis zum Ende des Zuges“ enden.', '514.1, 514.2'],
  ]],
  ['Kampf', [
    ['Wer darf angreifen?', 'Ungetappte Kreaturen, die seit Beginn deines Zuges unter deiner Kontrolle sind oder Eile haben. Angreifer werden getappt.', '508.1a, 508.1f'],
    ['Wer darf blocken?', 'Ungetappte Kreaturen, auch gerade erst gespielte. Blocken tappt nicht. Mehrere Kreaturen dürfen denselben Angreifer blocken.', '509.1a'],
    ['Geblockt bleibt geblockt', 'Verschwindet der Blocker, trifft der Angreifer trotzdem nicht den Spieler, außer er verursacht Trampelschaden.', '509.1h, 510.1c, 702.19'],
    ['Kampfschaden', 'Alle fügen gleichzeitig Schaden in Höhe ihrer Stärke zu. Bei Erstschlag oder Doppelschlag gibt es zwei Durchgänge.', '510.2, 510.4'],
  ]],
  ['Wirken und Stapel', [
    ['Wann darf ich was?', 'Spontanzauber und aktivierte Fähigkeiten jederzeit, wenn du Priorität hast. Alles andere nur in deiner Hauptphase bei leerem Stapel.', '117.1a, 117.1b'],
    ['Stapel (Stack)', 'Zaubersprüche und Fähigkeiten werden in umgekehrter Reihenfolge verrechnet: was zuletzt dazukam, zuerst.', '405.2, 405.5'],
    ['Priorität', 'Erst wenn beide nacheinander passen, wird das Oberste verrechnet. Danach hat wieder der Spieler Priorität, der am Zug ist.', '117.3b, 117.4'],
    ['Länder', 'Ein Land zu spielen benutzt den Stapel nicht. Darauf kann niemand antworten.', '305.1'],
    ['Ungültiges Ziel', 'Sind beim Verrechnen alle Ziele ungültig, passiert gar nichts.', '608.2b'],
  ]],
  ['Zonen', [
    ['Offen oder verdeckt', 'Hand und Bibliothek sind verdeckt. Spielfeld, Friedhof, Stapel, Exil und Kommandozone sind offen.', '400.2'],
    ['Friedhof', 'Jeder darf jeden Friedhof jederzeit ansehen. Die Reihenfolge bleibt.', '404.2'],
    ['Anzahl der Karten', 'Wie viele Karten auf der Hand und in der Bibliothek sind, darf jeder wissen.', '401.3, 402.3'],
    ['Zonenwechsel', 'Eine Karte, die die Zone wechselt, gilt als neues Objekt. Marken und Schaden sind weg.', '400.7'],
  ]],
  ['Karten auf dem Tisch', [
    ['Tappen', 'Karte zur Seite drehen. Enttappen heißt, sie wieder aufrecht zu legen.', '701.26'],
    ['Neue Kreaturen', 'Können in dem Zug, in dem sie kommen, nicht angreifen und keine Fähigkeit mit Tappsymbol in den Kosten nutzen, außer mit Eile.', '302.6'],
    ['Auren und Ausrüstungen', 'Verlässt die Kreatur das Spiel, geht die Aura auf den Friedhof. Die Ausrüstung bleibt liegen.', '704.5m, 704.5n'],
    ['Spielsteine (Token)', 'Verlassen sie das Spielfeld, hören sie auf zu existieren.', '111.7'],
    ['Verdeckte Karten', 'Ansehen darf sie nur, wer sie kontrolliert. Ohne andere Angabe sind sie 2/2-Kreaturen ohne Namen.', '708.2a, 708.5'],
    ['Doppelseitige Karten', 'Beim Umwandeln bleibt es dieselbe Karte, Marken bleiben darauf.', '712.15'],
    ['Legendenregel', 'Kontrollierst du zwei legendäre Karten mit gleichem Namen, behältst du eine. Die andere geht auf den Friedhof.', '704.5j'],
    ['Marken', '+1/+1- und −1/−1-Marken auf derselben Karte heben sich paarweise auf.', '122.3'],
  ]],
  ['Wann hat jemand verloren?', [
    ['Lebenspunkte', 'Bei 0 oder weniger.', '704.5a'], ['Gift', 'Bei zehn oder mehr Giftmarken.', '704.5c'],
    ['Leere Bibliothek', 'Wer eine Karte ziehen muss und keine mehr hat.', '704.5b'], ['Kommandeurschaden', 'Nur Commander: 21 Kampfschaden von demselben Kommandeur.', '704.6c'],
  ]],
  ['Häufige Fähigkeiten', [
    ['Abwehr (Ward)', 'Wird die Karte Ziel eines Gegners, muss der die Kosten zahlen, sonst wird sein Zauber oder seine Fähigkeit neutralisiert.', '702.21'],
    ['Aufblitzen (Flash)', 'Kann jederzeit gewirkt werden wie ein Spontanzauber.', '702.8'],
    ['Ausrüsten (Equip)', 'Ausrüstung an eine eigene Kreatur anlegen, nur wenn man auch eine Hexerei wirken könnte.', '702.6'],
    ['Bedrohlich (Menace)', 'Kann nur von zwei oder mehr Kreaturen geblockt werden.', '702.111'],
    ['Doppelschlag (Double strike)', 'Fügt in beiden Durchgängen Kampfschaden zu.', '702.4'],
    ['Eile (Haste)', 'Darf sofort angreifen und Tapp-Fähigkeiten nutzen.', '702.10'],
    ['Erstschlag (First strike)', 'Fügt Kampfschaden vor Kreaturen ohne Erstschlag zu.', '702.7'],
    ['Fluchsicher (Hexproof)', 'Kann nicht Ziel gegnerischer Zauber und Fähigkeiten sein.', '702.11'],
    ['Flugfähigkeit (Flying)', 'Kann nur von Kreaturen mit Flugfähigkeit oder Reichweite geblockt werden.', '702.9'],
    ['Hellsicht (Scry)', 'Die obersten Karten der Bibliothek ansehen und beliebig viele davon nach unten legen.', '701.22'],
    ['Lebensverknüpfung (Lifelink)', 'Wer die Quelle kontrolliert, erhält so viele Lebenspunkte, wie sie Schaden zufügt.', '702.15'],
    ['Millen (Mill)', 'Karten von der Bibliothek in den Friedhof legen.', '701.17'],
    ['Reichweite (Reach)', 'Kann Kreaturen mit Flugfähigkeit blocken.', '702.17'],
    ['Todesberührung (Deathtouch)', 'Jeder Schaden an einer Kreatur zerstört sie.', '702.2'],
    ['Trampelschaden (Trample)', 'Schaden, der über den tödlichen Schaden an den Blockern hinausgeht, trifft den Verteidiger.', '702.19'],
    ['Unzerstörbar (Indestructible)', 'Wird nicht zerstört, auch nicht durch tödlichen Schaden.', '702.12'],
    ['Verteidiger (Defender)', 'Kann nicht angreifen.', '702.3'],
    ['Wachsamkeit (Vigilance)', 'Wird beim Angreifen nicht getappt.', '702.20'],
  ]],
];
const neu = (t, a = {}, ...k) => { const e = Object.assign(document.createElement(t), a); e.append(...k); return e; };
const suche = neu('input', { type: 'search', placeholder: 'z. B. Blocken, Trample', ariaLabel: 'Regeln durchsuchen' }), leer = neu('p', { textContent: 'Dazu steht hier nichts.', hidden: true });
const gruppen = REGELN.map(([titel, regeln]) => {
  const e = neu('details', {}, neu('summary', { textContent: titel }));
  return { e, titel, zeilen: regeln.map(([name, text, nr]) => { const z = neu('div', {}, neu('b', { textContent: name }), neu('p', { textContent: text }), neu('small', { textContent: `Regel ${nr}` })); e.append(z); return { z, wort: `${titel} ${name} ${text} ${nr}`.toLowerCase() }; }) };
});
const zu = neu('button', { type: 'button', textContent: 'Schließen' }), knopf = neu('button', { type: 'button', id: 'regeln', textContent: 'Regeln' });
knopf.setAttribute('aria-expanded', false); knopf.setAttribute('aria-controls', 'nachschlag');
const fenster = neu('section', { id: 'nachschlag', hidden: true, ariaLabel: 'Regeln zum Nachschlagen' }, neu('header', {}, neu('h2', { textContent: 'Regeln' }), zu), suche, leer, ...gruppen.map(g => g.e), neu('p', { className: 'klein', textContent: 'Kurzfassung der offiziellen Magic-Regeln vom 6. November 2026. Was auf der Karte steht, geht vor.' }));
const zeige = an => { fenster.hidden = !an; knopf.setAttribute('aria-expanded', an); (an ? suche : knopf).focus(); };
suche.oninput = () => {
  const w = suche.value.trim().toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
  for (const g of gruppen) { let da = 0; for (const { z, wort } of g.zeilen) { z.hidden = !w.every(t => wort.includes(t)); if (!z.hidden) da++; } g.e.hidden = !da; g.e.open = w.length > 0 && da > 0; n += da; }
  leer.hidden = n > 0;
};
knopf.onclick = () => zeige(fenster.hidden); zu.onclick = () => zeige(false);
fenster.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); zeige(false); } });
document.getElementById('hilfe').after(knopf); document.getElementById('tisch').append(fenster);
}
