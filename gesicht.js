// Videochat: Webcam am Spielgerät. Klein und sparsam, weil das Tischbild Vorrang hat. Das Mikrofon schaltet man getrennt (app.js).
const Gesicht = {
  // tun: melde(daten), sende(stream), stoppe(), pause(ja), name(), notiz(text), fehler(e), lies(k, sonst), merke(k, wert)
  baue(tun) {
    const $ = id => document.getElementById(id), kasten = $('gesichter'), bild = $('gesichtbild'), deins = $('gegnergesicht'), meins = $('meingesicht');
    let strom = null, stromDa = false, wartet = false, duAn = false, zu = false, lauf = 0, platz = tun.lies('gesichtplatz', null);
    if (![platz?.x, platz?.y, platz?.b].every(Number.isFinite)) platz = null;

    /* Lage: angedockt in der Seitenleiste oder frei verschoben, dann immer ganz im Fenster */
    const lege = () => {
      kasten.classList.toggle('frei', !!platz); $('gesichtdock').hidden = $('gesichtgriff').hidden = !platz;
      if (!platz) return kasten.removeAttribute('style');
      platz.b = Math.max(150, Math.min(platz.b, 640, innerWidth - 8, (innerHeight - 50) * 4 / 3)); kasten.style.width = platz.b + 'px';
      const h = platz.b * 3 / 4 + 42;
      platz.x = Math.max(4, Math.min(platz.x, innerWidth - platz.b - 4)); platz.y = Math.max(4, Math.min(platz.y, innerHeight - h - 4));
      kasten.style.left = platz.x + 'px'; kasten.style.top = platz.y + 'px';
    };
    const ziehe = (e0, neu) => {
      if (e0.button) return; e0.preventDefault(); e0.stopPropagation();
      const r = kasten.getBoundingClientRect(), ziel = e0.currentTarget; let los = false; ziel.setPointerCapture(e0.pointerId);
      const zug = e => { const dx = e.clientX - e0.clientX, dy = e.clientY - e0.clientY; if (!los && Math.hypot(dx, dy) < 6) return; los = true; platz = neu(r, dx, dy); lege(); };
      const ende = () => { ziel.removeEventListener('pointermove', zug); if (los) tun.merke('gesichtplatz', platz); };
      ziel.addEventListener('pointermove', zug); ziel.addEventListener('lostpointercapture', ende, { once: true });
    };
    bild.onpointerdown = e => ziehe(e, (r, dx, dy) => ({ x: r.left + dx, y: r.top + dy, b: r.width }));
    $('gesichtgriff').onpointerdown = e => ziehe(e, (r, dx, dy) => { const b = Math.max(150, r.width + Math.max(dx, -dy)); return { x: r.left, y: r.top - (b - r.width) * 3 / 4, b }; });
    $('gesichtdock').onclick = () => { platz = null; tun.merke('gesichtplatz', null); lege(); };
    addEventListener('resize', () => platz && lege());

    const male = () => {
      const da = duAn || !!strom, name = tun.name() || 'Gegner';
      kasten.hidden = !da || zu; $('gesichtzeigen').hidden = !da || !zu;
      deins.hidden = !duAn; meins.hidden = !strom; kasten.classList.toggle('beide', duAn && !!strom);
      $('gesichttext').textContent = !duAn ? `Du, ${name} ohne Webcam` : stromDa ? name : `Bild von ${name} kommt …`;
      $('gesicht').textContent = strom ? 'Webcam ausschalten' : wartet ? 'Nicht mehr warten' : 'Webcam einschalten'; $('gesicht').setAttribute('aria-pressed', !!strom || wartet);
    };
    const stand = () => tun.melde({ t: 'gesicht', an: !!strom, will: !zu });
    const blende = z => { zu = z; stand(); male(); };
    $('gesichtaus').onclick = () => blende(true); $('gesichtzeigen').onclick = () => blende(false);

    /* Eigene Webcam: immer genau die gewählte, siehe geraete.js */
    const kamera = new Geraet({ art: 'video', schluessel: 'gesichtkamera', wahl: $('gesichtwahl'), info: $('gesichtinfo'), lies: tun.lies, merke: tun.merke, wunsch: { width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 30 } },
      gewechselt: () => { if (strom || wartet) { aus(); an(); } }, zurueck: () => { if (wartet) an(); } });
    const aus = () => { lauf++; wartet = false; strom?.getTracks().forEach(t => { t.onended = null; t.stop(); }); strom = meins.srcObject = null; tun.stoppe(); };
    async function an() {
      const nr = ++lauf; $('gesicht').disabled = true;
      try {
        const s = await kamera.hole();
        if (nr !== lauf) return s.getTracks().forEach(t => t.stop());
        const spur = s.getVideoTracks()[0]; spur.contentHint = 'motion';
        spur.onended = () => { if (strom !== s) return; const name = spur.label; aus(); wartet = true; kamera.vermisst(name); stand(); male(); tun.notiz('Die Webcam wurde getrennt'); };
        strom = s; wartet = zu = false; meins.srcObject = s; meins.play().catch(() => { }); tun.sende(s); stand();
      } catch (e) {
        if (nr !== lauf) return;
        wartet = e.name === 'GeraetFehlt'; if (!wartet) kamera.melde(tun.fehler(e)); tun.notiz(wartet ? 'Webcam nicht gefunden' : `Webcam: ${tun.fehler(e)}`); stand();
      } finally { if (nr === lauf) { $('gesicht').disabled = false; male(); } }
    }
    $('gesicht').onclick = () => { if (!strom && !wartet) return an(); if (wartet) kamera.melde(''); aus(); stand(); male(); };

    deins.onplaying = () => { stromDa = true; male(); };
    const leere = () => { stromDa = duAn = false; deins.srcObject = null; };
    male(); lege();
    return {
      male, video: meins, laeuft: () => !!strom,
      verbunden(da) { if (da) stand(); else leere(); male(); },
      stream(s) { stromDa = false; deins.srcObject = s; deins.play().catch(() => { }); male(); },
      daten(d) { // Meldung des Gegenübers: sendet er, und will er mein Bild sehen?
        if (d.an === true && !duAn) tun.notiz(`${tun.name() || 'Gegner'} hat die Webcam eingeschaltet`);
        if (d.an === true) duAn = true; else leere();
        tun.pause(d.will === false); male();
      },
    };
  },
};
