// Sucht Hände im Webcam-Bild (MediaPipe Hand Landmarker, läuft nur in diesem Browser). Eigener Worker, damit Tischbild und Kartenerkennung nicht warten.
const ORDNER = 'vendor/hand/', SPEICHER = 'papiertisch-hand-1'; // bei neuem Modell oder neuer Bibliothek die Zahl erhöhen
const TEILE = { wasm: [ORDNER + 'vision_wasm_internal.wasm', 'application/wasm'], modell: [ORDNER + 'hand_landmarker.task', 'application/octet-stream'] };
let finder = null, zeit = 0;

// Die Seite selbst wird nie zwischengespeichert (netlify.toml). Diese 19 MB schon, sonst kämen sie bei jedem Laden neu.
async function hole([pfad, art]) {
  const speicher = await caches.open(SPEICHER).catch(() => null); let a = await speicher?.match(pfad);
  if (!a) { a = await fetch(pfad); if (!a.ok) throw new Error(`${pfad}: ${a.status}`); await speicher?.put(pfad, a.clone()).catch(() => { }); }
  return new Blob([await a.arrayBuffer()], { type: art });
}
async function starte() {
  for (const n of await caches.keys().catch(() => [])) if (n.startsWith('papiertisch-hand-') && n !== SPEICHER) await caches.delete(n);
  const [{ HandLandmarker }, wasm, modell] = await Promise.all([import('./' + ORDNER + 'vision_bundle.mjs'), hole(TEILE.wasm), hole(TEILE.modell)]);
  const binaer = URL.createObjectURL(wasm);
  finder = await HandLandmarker.createFromOptions({ wasmLoaderPath: new URL(ORDNER + 'vision_wasm_internal.js', location.href).href, wasmBinaryPath: binaer },
    { baseOptions: { modelAssetBuffer: new Uint8Array(await modell.arrayBuffer()), delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2 });
  URL.revokeObjectURL(binaer);
}
onmessage = async ({ data }) => {
  if (data.start) { try { await starte(); postMessage({ bereit: true }); } catch (e) { postMessage({ fehler: String(e?.message || e) }); } return; }
  const { bild } = data, t0 = performance.now();
  try {
    zeit = Math.max(zeit + 1, Math.round(t0)); const r = finder.detectForVideo(bild, zeit), b = bild.width, h = bild.height;
    postMessage({ haende: r.landmarks.map(l => l.map(p => [p.x * b, p.y * h])), breite: b, dauer: performance.now() - t0 });
  } catch (e) { postMessage({ haende: [], breite: bild.width, dauer: performance.now() - t0, fehlbild: String(e?.message || e) }); } finally { bild.close(); }
};
