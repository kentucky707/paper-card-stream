# Tafelrunde

Oberfläche, um Magic mit echten Karten aus der Ferne zu spielen. Reine Webseite ohne eigenen Server.

**Online stellen:** Netlify veröffentlicht den Hauptordner dieses Repositorys unverändert, ohne Build-Schritt (`netlify.toml`). Jeder andere Webspace mit https geht auch. Ohne https geben Browser die Kamera nicht frei.

**Neue Version veröffentlichen:** Änderung als Pull Request einreichen, die Netlify-Vorschau testen und nach `main` zusammenführen. Netlify veröffentlicht `main` dann automatisch. Danach die Seite am PC und am Handy neu laden.

**Spielen:** Am Laptop Standard oder Commander wählen und „Neues Spiel eröffnen“ antippen. Die Wahl setzt nur Zonenvorlage und Lebenspunkte, der Mitspieler übernimmt sie. Eine Anleitung führt dort Schritt für Schritt durch die Einrichtung.
- **Kamera verbinden:** QR-Code mit dem Handy scannen und dort „Kamera starten“ antippen. Alternativ auf der Startseite am Handy „Dieses Handy als Kamera verwenden“ wählen und den Kameracode (9 Zeichen) eingeben.
- **Mitspieler einladen:** Einladungslink schicken oder den Spielcode (8 Zeichen) durchsagen. Der Mitspieler koppelt sein eigenes Handy genauso.

**Feld einrichten (Reiter „Einrichten“):**
1. Feld: Ohne Matte ist das ganze Kamerabild dein Feld. „Bild drehen“ dreht das Kamerabild in Vierteldrehungen (hochkant ankommende Bilder werden automatisch quer gelegt), Ecken, Kanten, Mittelpunkt und „Feld ±1°“ richten das Feld genau aus. Danach leeres Feld und Kartengröße neu erfassen. Mit gedruckter Matte oder Eckmarkern richtet es sich selbst aus.
2. Zonen: richten sich nach der gemessenen Kartengröße. Verschieben an der Fläche, Größe ändern an allen Ecken und Kanten, dazu umbenennen, ausblenden, neue anlegen. „An Karten anpassen“ legt die Zonen um die Karten, die schon auf dem Tisch liegen, und lässt sie folgen, bis du selbst eine Zone ziehst oder zum Tisch wechselst. Der Kartenrücken am Rand wird zur Bibliothek, daneben liegen Friedhof und Exil, die Kartenarten aus dem Deck benennen die Reihen. Stimmt eine Zuordnung nicht, die Zone antippen und „Platz tauschen mit …“ wählen. „Vorherige Zonen“ nimmt das Anpassen zurück. Der Tisch muss dafür nicht leer sein: In der Anleitung gibt es dazu „Karten liegen schon“.
3. Karten: leeres Feld merken, ohne Matte einmal eine einzelne Karte hinlegen (Maßstab), Deck wählen.

**Meine Decks:** eigener Reiter „Decks“, auf der Startseite und während der Partie. Links steht die Liste, daneben das geöffnete Deck. „Auswählen“ nimmt ein Deck ins Spiel, ein neu gespeichertes Deck ersetzt das laufende nicht. Decklisten mit Namen und Spielart speichern. Karten kommen einzeln über die Suche oder als eingefügte Textliste dazu, je Karte lassen sich Menge und gedruckte Ausgabe (Scryfall) wählen. Auf der Startseite ist das zuletzt gespielte Deck der gewählten Spielart vorausgewählt, im Spiel wechselst du es im Reiter „Decks“. Die Decks liegen nur im Speicher dieses Browsers. „Per Kamera einlesen“ erkennt einzelne Karten über das gekoppelte Handy oder die Kamera des Geräts, ohne Kosten und ohne Bilder zu verschicken. Neue Sets kennt es erst, wenn `werkzeug/verzeichnis.py` neu gelaufen ist. Gelöschte Decks bleiben 30 Tage im Papierkorb. Auf Wunsch hält die App in Chrome und Edge eine selbst gewählte Sicherungsdatei aktuell, zum Beispiel im OneDrive-Ordner, und liest sie beim Start ein. Je Deck gewinnt die neuere Fassung, bei widersprüchlichen Änderungen bleiben beide. „Exportieren“ und „Importieren“ übertragen sie als Datei auf ein anderes Gerät oder sichern sie.

**Erkennung:** läuft im Browser des Spielers, dem die Karten gehören. Verglichen wird nur mit der eigenen Deckliste. Karten müssen nicht einzeln zugeordnet werden. Leserichtung und ein farbiger Hüllenrand werden mitgeprüft. Offene oder falsche Karten antippen und benennen, das Aussehen wird gemerkt. Unerkannte Karten zeigt das digitale Spielbrett als Foto mit gestricheltem Rand, leeren Tisch nie. Lichtwechsel werden laufend herausgerechnet. Eine erkannte Karte wird verfolgt und behält Namen und Kennung, wenn sie getappt, verschoben oder kurz verdeckt wird. Standardländer erkennt die App am Manasymbol, die Illustration auf dem Spielbrett kann abweichen. Von Stapeln wird meist nur die oberste Karte erkannt.

<<<<<<< HEAD
**Tokens aus Papier:** Liegt eine echte Token-Karte auf dem Tisch, erkennt die App sie wie jede andere Karte, auch wenn sie nicht zum Deck gehört. Bleibt eine offen, lässt sie sich antippen und benennen. Unbekannte Karten werden dafür mit einem Verzeichnis aller Token-Bilder von Scryfall verglichen.

**Tokens und Counter:** Unter „Tokens und Counter“ legst du virtuelle Tokens auf dein Feld, vorgeschlagen passend zum geladenen Deck oder über die Suche (Bilder von Scryfall), auch als Kopie einer liegenden Karte. Karte oder Token antippen, um Counter aufzulegen. Counter wandern mit der erkannten Karte mit und verschwinden, wenn sie länger als etwa eineinhalb Minuten nicht mehr daliegt. Tokens weichen echten Karten aus. Schneller geht es am Rechner: Maus auf Token oder Karte, dann T tappen, + und − für +1/+1, C Counter-Auswahl, L letzter Counter noch einmal, K Kopie als Token, Entf entfernen, Strg+Z rückgängig, ? Übersicht. Strg oder Umschalt und Klick wählt mehrere aus. Rechtsklick (am Touchscreen lange drücken) auf eine freie Stelle legt genau dort ein Token an, Rechtsklick auf eine Karte zeigt ihre Aktionen. Am Handy stehen dieselben Aktionen im Menü der Karte. Die App rechnet und prüft nichts. Die Zeichen auf den Countern sind eigene Zeichnungen, weil Wizards die Verwendung seiner Symbole in Fanprojekten nicht erlaubt.
=======
**Tokens und Counter:** Am Tisch legst du über das Menü „Tokens und Counter“ oder per Rechtsklick virtuelle Tokens auf dein Feld, vorgeschlagen passend zum geladenen Deck oder über die Suche (Bilder von Scryfall), auch als Kopie einer liegenden Karte. Karte oder Token antippen, um Counter aufzulegen. Counter wandern mit der erkannten Karte mit und verschwinden, wenn sie länger als etwa eineinhalb Minuten nicht mehr daliegt. Neue Tokens liegen auf rein digitalen Plätzen: Kreatur-Tokens neben den Kreaturen, alle anderen neben den Ländern. Gleiche Tokens liegen dort als Stapel mit Anzahl. Du ziehst sie mit Maus oder Finger in jede Zone und zurück, mehrere ausgewählte zusammen. Tasten und Ziehen gelten für ein Token vom Stapel, mit Umschalt für den ganzen. Zwei gleiche Tokens aufeinander werden auch im Feld ein Stapel. Ziehst du ein Token mit der Maus aus deinem Feld hinaus, wird ein Pfeil daraus; einen Pfeil zwischen eigenen Karten ziehst du von einem Token aus mit „Pfeil ziehen“. Tokens weichen echten Karten aus. Schneller geht es am Rechner: Maus auf Token oder Karte, dann T tappen, + und − für +1/+1, C Counter-Auswahl, L letzter Counter noch einmal, K Kopie als Token, Entf entfernen, Strg+Z rückgängig, ? Übersicht. Strg oder Umschalt und Klick wählt mehrere aus. Rechtsklick (am Touchscreen lange drücken) auf eine freie Stelle legt genau dort ein Token an, Rechtsklick auf eine Karte zeigt ihre Aktionen. Am Handy stehen dieselben Aktionen im Menü der Karte. Die App rechnet und prüft nichts. Die Zeichen auf den Countern sind eigene Zeichnungen, weil Wizards die Verwendung seiner Symbole in Fanprojekten nicht erlaubt.
>>>>>>> origin/claude/project-thread-fqa00q

**Tisch:** Während der Partie spielt sich alles hier ab, die Reiter „Einrichten“ und „Decks“ braucht man nur davor und danach. Verrutscht die Kamera oder fällt ihr Bild aus, steht das mit dem passenden Knopf über dem Tisch. „Mein Kamerabild zeigen“ unter „Anzeige“ blendet den eigenen Tisch klein in der Seitenleiste ein. Das Deck für die nächste Partie wählst du direkt bei „Nächste Partie“. Oben liegt das Feld des Gegenübers, unten das eigene, die Kreaturen beider Seiten treffen sich in der Mitte. Dazwischen stehen Namen, Lebenspunkte und wer am Zug ist. „Eigenes Feld zeigen“ unter „Anzeige“ blendet die untere Hälfte aus, dann wird das Feld des Gegenübers größer. Eine eigene Karte antippen öffnet Counter und Tokens.

**Friedhof durchsuchen:** Friedhof antippen, den eigenen oder den des Gegenübers. Die Kamera sieht nur die oberste Karte, deshalb merkt sich die App jede Karte, die dort zu sehen war. Eine Karte verlässt die Liste, wenn die Karte darunter wieder freiliegt oder wenn sie woanders auf dem Tisch liegt und laut Deckliste kein weiteres Exemplar übrig ist. Ist das nicht eindeutig, fragt die App den Besitzer. Legst du mehrere Karten auf einmal ab, sieht die App nur die oberste: die übrigen unter „Fehlt eine Karte?“ nachtragen. Von Hand entfernen und zurücklegen geht im selben Fenster. „Nächste Partie“ leert die Liste. Die Zone wird am Namen „Friedhof“ erkannt. Code: `friedhof.js`.

**Pfeile:** Mit der Maus von einer Karte zu einer anderen oder zu einem Namen ziehen. Am Touchscreen vorher „Pfeil ziehen“ wählen. Beide sehen die Pfeile. Antippen oder dieselbe Strecke noch einmal ziehen entfernt einen Pfeil, beim Zugwechsel verschwinden alle. Sie zeigen nur, die App wertet sie nicht aus.

**Lebenspunkte, Züge und nächste Partie:** Jede Änderung der Lebenspunkte erscheint bei beiden mit der Differenz und steht danach im Verlauf. Der Zugwechsel wird groß angesagt und steht im Titel des Browser-Tabs. Vor dem ersten Zug lässt sich ändern, wer beginnt. „Nächste Partie“ fragt das Gegenüber und setzt dann bei beiden Lebenspunkte, Zähler, Tokens, Counter und Pfeile zurück. Kamera, Zonen und Deck bleiben, es beginnt der andere.

**Auf Karten zeigen:** Unter „Tisch“ eine Karte des Gegenübers antippen markiert sie auf beiden Seiten. Die Markierung folgt der Karte und verschwindet, wenn du sie erneut oder eine freie Fläche antippst.

**Verbindung:** Bild und Ton laufen per WebRTC, möglichst direkt zwischen den Geräten. Zum Finden dient der kostenlose PeerJS-Vermittlungsserver. Einen eigenen Server oder TURN trägst du in `config.js` ein.

**Videochat:** Der letzte Schritt der Einrichtung schaltet Mikrofon und Webcam ein, in der Seitenleiste lassen sie sich einzeln umschalten. Ohne deinen Klick bleibt beides aus. Lädst du die Seite im selben Spiel neu, gilt deine letzte Wahl weiter. Gefilmt wird mit der Webcam des Spielgeräts, das Handy filmt weiter den Tisch. Das Bild sitzt in der Seitenleiste und verdeckt keine Karten. Du kannst es frei verschieben, an der Ecke vergrößern, wieder an den Rand setzen oder ausblenden. Ausgeblendet wird es auch nicht übertragen. Es ist auf 480 × 360 Bildpunkte, 15 Bilder und 200 kbit pro Sekunde begrenzt, damit das Tischbild Vorrang behält. Unter „Webcam und Mikrofon wählen“ legst du fest, welche Geräte benutzt werden. Die App merkt sich die Wahl und wechselt nie von selbst auf ein anderes Gerät. Fehlt die gewählte Webcam, wartet sie darauf und meldet das.

**Karten groß sehen:** Mit der Maus über einer Karte erscheint sie groß, nur für dich (abschaltbar unter „Anzeige“). Hältst du sie gedrückt, sehen sie beide groß und hervorgehoben, bis du loslässt. Übertragen wird nur die Kennung der Karte, das Gegenüber sieht also nie mehr als auf seinem Spielbrett.

**Fingergesten:** „Fingergesten einschalten“ in der Seitenleiste, dazu muss die Webcam laufen. Zeigefinger und Daumen zum Ring schließen, die anderen Finger strecken und etwa zwei Sekunden in die Webcam halten beendet deinen Zug. Auf dem Tisch füllt sich dabei ein Ring, wer die Hand vorher senkt, bricht ab. Gesucht wird nur im eigenen Zug. Die Bilder werden dafür nur in deinem Browser ausgewertet. Beim ersten Einschalten lädt die App rund 19 MB, danach liegen sie im Speicher des Browsers. Die Tischkamera wird nicht benutzt, weil sich dort Daumen und Zeigefinger bei jedem Griff nach einer Karte berühren.

**Zugende zurücknehmen:** Der Knopf steht nach jedem eigenen Zugende 15 Sekunden in der Seitenleiste, solange das Gegenüber den Zug nicht schon weitergegeben hat. Eigene Pfeile kommen dabei wieder.

**Prüfung vor dem Spiel:** „Vor dem Spiel prüfen“ in der Seitenleiste und am Ende der Einrichtung zeigt laufend, ob Kamera, Schärfe, Mikrofon, Ton vom Mitspieler und Verbindung stimmen, und nennt sonst die Lösung. Die Schärfe misst die App an einer Karte auf dem Feld (`kantenschaerfe` in `spielcheck.js`). Vom Mikrofon wird nur die Lautstärke gemessen, nichts wird aufgenommen. Die Grenzwerte stammen aus simulierten Kamerabildern mit echten Kartenbildern.

**Zuletzt angesehen:** Die Seitenleiste merkt sich die letzten zwölf Karten, die du mit Zeigen oder Lupe angetippt, gesucht oder mindestens eine Sekunde lang mit der Maus angesehen hast (beim Ansehen nur Karten des Gegenübers), und alles, was ihr euch gegenseitig zeigt. Antippen holt eine Karte wieder groß hervor, nur für dich. Nach dem Neuladen ist die Liste leer.

**Tasten im Spiel:** Die Leertaste beendet den eigenen Zug, Pfeil hoch und runter ändern die eigenen Lebenspunkte um 1, mit Umschalt um 5. In Eingabefeldern, offenen Fenstern und im Reiter „Decks“ gelten sie nicht. Wer mit Tab auf einen Knopf geht, löst ihn weiter mit der Leertaste aus.

**Würfeln und Münze werfen:** Das Ergebnis wird beim Werfenden gezogen und übertragen. Beide sehen denselben Wurf etwa drei Sekunden auf dem Spielfeld, danach steht er im Verlauf. Eigene Würfe kommen von unten, die des Gegenübers von oben.

**Ausgeblendete Zonen** werden beim Gegenüber nicht angezeigt und nicht als erkannte Karten übertragen. Im Videobild sind sie technisch enthalten.

| Datei | Aufgabe |
|---|---|
| `geo.js` | Zonenvorlagen, Entzerrung, Anordnung der Kacheln |
| `zonenlage.js` | Legt die Zonen nach den liegenden Karten |
| `bild.js` | Zeichnet das entzerrte Bild (WebGL) |
| `erkennung.js` | Findet Karten und vergleicht sie mit dem Deck |
| `karten.js` | Deckliste und Kartenbilder von Scryfall |
| `marken.js` | Virtuelle Tokens und Counter, Tastenkürzel |
| `tokenplatz.js` | Anordnung der digitalen Token-Plätze |
| `fokus.js` | Karte groß sehen und dem Gegenüber zeigen |
| `decks.js` | „Meine Decks“: speichern, auswählen, Export und Import |
| `sicherung.js` | Schützt die Decks: dauerhafter Speicher, Zweitkopie, Abgleich mit einer Sicherungsdatei |
| `einlesen.js` | Karten per Kamera ins Deck aufnehmen |
| `papiertokens.js` | Erkennt Token-Karten aus Papier, die nicht im Deck stehen |
| `daten/tokens.json` | Fingerabdrücke aller Token-Bilder, erzeugt von `werkzeug/tokens.py` |
| `kartensuche.js` | Sucht eine gefilmte Karte unter allen Karten (läuft als Worker) |
| `daten/karten.bin` | Fingerabdrücke aller Kartenbilder, erzeugt von `werkzeug/verzeichnis.py` |
| `spielcheck.js`, `spielcheck.css` | Prüfung vor dem Spiel |
| `angesehen.js` | Zuletzt angesehene Karten |
| `tasten.js` | Leertaste und Pfeiltasten im Spiel |
| `netz.js` | Räume und Verbindungen |
| `gesicht.js`, `gesicht.css` | Videochat |
| `geraete.js` | Webcam und Mikrofon auswählen und merken |
| `gesten.js`, `gesten.css` | Fingergesten: Ring erkennen, Haltezeit, Anzeige |
| `gesten-worker.js` | Sucht Hände im Webcam-Bild (läuft als Worker) |
| `matte.js` | Matte mit Eckmarkern als SVG |
| `probe.js` | Probetisch mit simulierter Kamera |
| `app.js` | Oberfläche |
| `pfeile.js` | Pfeile auf dem Tisch zeichnen und prüfen |
| `style.css` | Aussehen und Farben: alle Farben stehen oben als Variablen, neue Teile nutzen diese statt fester Werte |
| `decks.css` | Reiter „Decks“ |
| `schrift/` | Titelschrift Almendra (SIL Open Font License) |
| `tisch.css` | Gemeinsamer Tisch, Lebenspunkte, Zugansage |
| `wurf.js`, `wurf.css` | Animation für W20 und Münze auf dem Spielfeld |
| `gift.svg` | Eigenes Zeichen für den Giftzähler, nicht das von Wizards |
| `nachschlag.js` | Magic-Regeln zum Nachschlagen, ohne Einfluss auf das Spiel |

Fremde Bibliotheken in `vendor/`: PeerJS, js-aruco2, qrcode-generator (alle MIT) und in `vendor/hand/` MediaPipe Tasks Vision 0.10.35 mit dem Modell Hand Landmarker (beide Apache 2.0). Nicht ungeprüft aktualisieren: Ab 1.0 schickt die Bibliothek Nutzungsdaten an Google. Kartendaten und -bilder: Scryfall. Inoffizielles Fanprojekt, nicht von Wizards of the Coast.
