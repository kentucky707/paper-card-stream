"""Erzeugt daten/tokens.json: Fingerabdrücke aller Token-, Emblem- und Dungeonkarten auf Scryfall, für Papier-Tokens auf dem Tisch (papiertokens.js).
Nach neuen Sets erneut ausführen (etwa eine Minute, rund 30 MB Download): python3 werkzeug/tokens.py"""
import base64, json, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from verzeichnis import fingerabdruecke, hole, raster

SUCHE = '(is:token or t:token or t:emblem or t:dungeon or layout:token or layout:double_faced_token) game:paper -set_type:minigame -set_type:memorabilia'


def alle_tokens():
    """Je Bildseite ein Eintrag (id, Rückseite?, Name, Typ, Bildadresse)."""
    seite, aus = 1, {}
    while True:
        beginn = time.time()
        d = json.loads(hole('https://api.scryfall.com/cards/search?' + urllib.parse.urlencode({'q': SUCHE, 'unique': 'art', 'include_extras': 'true', 'order': 'name', 'page': seite})))
        for c in d['data']:
            if c['image_status'] in ('missing', 'placeholder'):
                continue
            for i, f in enumerate([c] if 'image_uris' in c else c.get('card_faces', [])):
                if 'image_uris' in f:
                    aus.setdefault(f.get('illustration_id') or (c['id'], i), (c['id'], i, f['name'], f.get('type_line') or c.get('type_line', ''), f['image_uris']['small']))
        if not d['has_more']:
            return list(aus.values())
        seite += 1
        time.sleep(max(0, 0.6 - (time.time() - beginn)))


if __name__ == '__main__':
    tokens = alle_tokens()
    with ThreadPoolExecutor(16) as e:
        f = fingerabdruecke(np.stack(list(e.map(lambda t: raster(t[4]), tokens))))
    namen, typen = sorted({t[2] for t in tokens}), sorted({t[3] for t in tokens})
    ziel = Path(__file__).parent.parent / 'daten' / 'tokens.json'
    ziel.write_text(json.dumps({'stand': int(time.strftime('%Y%m%d')), 'worte': f.shape[1] // 4, 'namen': namen, 'typen': typen,
                                'tokens': [[i, s, namen.index(n), typen.index(t)] for i, s, n, t, _ in tokens], 'tafel': base64.b64encode(f.tobytes()).decode()}, ensure_ascii=False, separators=(',', ':')))
    print(f'{ziel}: {len(tokens)} Bilder, {len(namen)} Namen, {ziel.stat().st_size / 1e3:.0f} kB')
