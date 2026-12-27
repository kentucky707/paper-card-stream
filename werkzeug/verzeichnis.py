"""Erzeugt daten/karten.bin für das Einlesen per Kamera: ein Fingerabdruck je Kartenbild auf Scryfall.
Nach neuen Sets erneut ausführen (rund 15 Minuten, etwa 500 MB Download): python3 werkzeug/verzeichnis.py
Braucht numpy und Pillow. Die Rechnung muss zu fingerabdruck() in kartensuche.js passen."""
import io, json, sys, time, urllib.parse, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image

KOPF = {'User-Agent': 'Papiertisch/1.0', 'Accept': '*/*'}
KEINE_DECKKARTEN = {'token', 'double_faced_token', 'emblem', 'art_series'}


def hole(url):
    for versuch in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=KOPF), timeout=60).read()
        except Exception as e:
            fehler = e
            time.sleep(35 if '429' in str(e) else 2 + versuch)
    raise fehler


def alle_karten():
    """Je Illustration ein Eintrag (id, Kartenkennung, Bildadresse). Höchstens zwei Anfragen je Sekunde."""
    seite, aus = 1, []
    while True:
        beginn = time.time()
        d = json.loads(hole('https://api.scryfall.com/cards/search?' + urllib.parse.urlencode({'q': 'game:paper', 'unique': 'art', 'order': 'name', 'page': seite})))
        for c in d['data']:
            for f in [c] if 'image_uris' in c else c.get('card_faces', []):
                if 'image_uris' in f and c['layout'] not in KEINE_DECKKARTEN and c['image_status'] not in ('missing', 'placeholder'):
                    aus.append((c['id'], c.get('oracle_id') or f.get('oracle_id'), f['image_uris']['small']))
        print(f'Seite {seite}, {len(aus)} Bilder', flush=True)
        if not d['has_more']:
            return aus
        seite += 1
        time.sleep(max(0, 0.6 - (time.time() - beginn)))


def raster(url):
    return np.asarray(Image.open(io.BytesIO(hole(url))).convert('RGB').resize((20, 28), Image.BOX))


def fingerabdruecke(r):
    r = r.astype(np.int32)
    summe = lambda k: (lambda a: a[:, 5:, 5:] - a[:, :-5, 5:] - a[:, 5:, :-5] + a[:, :-5, :-5])(np.pad(k, ((0, 0), (3, 2), (3, 2))).cumsum(1).cumsum(2))
    n = summe(np.ones((1, 28, 20), np.int32))
    bits = [(k * n > summe(k)).reshape(len(r), -1) for k in (r[..., 0] + 2 * r[..., 1] + r[..., 2], r[..., 0] - r[..., 2])]
    punkte = [(0, i) for i in range(560) if 0 < i % 20 < 19 and 20 <= i < 540] + [(1, i) for i in range(560) if 3 <= i // 20 < 15 and 2 <= i % 20 < 18]
    b = np.stack([bits[k][:, i] for k, i in punkte], 1)
    return np.packbits(np.pad(b, ((0, 0), (0, -len(punkte) % 32))), axis=1, bitorder='little')


def schreibe(ziel, karten, r):
    f, nummer = fingerabdruecke(r), {}
    gruppe = np.array([nummer.setdefault(o, len(nummer)) for _, o, _ in karten])
    assert len(nummer) < 65536
    ziel.parent.mkdir(exist_ok=True)
    ziel.write_bytes(np.array([len(karten), f.shape[1] // 4, int(time.strftime('%Y%m%d'))], '<u4').tobytes() + f.tobytes()
                     + b''.join(uuid.UUID(i).bytes for i, _, _ in karten) + gruppe.astype('<u2').tobytes())
    print(f'{ziel}: {len(karten)} Bilder von {len(nummer)} Karten, {ziel.stat().st_size / 1e6:.1f} MB')


if __name__ == '__main__':
    karten = alle_karten()
    with ThreadPoolExecutor(24) as e:
        bilder = np.stack(list(e.map(lambda k: raster(k[2]), karten)))
    schreibe(Path(__file__).parent.parent / 'daten' / 'karten.bin', karten, bilder)
