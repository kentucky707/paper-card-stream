// Verbindung über WebRTC. Ein Raum hat bis zu vier Tische (Platz 1 bis 4) und je eine Handykamera.
// Die Tische sind jeder mit jedem verbunden, der höhere Platz baut die Verbindung auf. Fällt einer aus, läuft der Rest weiter.
// Die Handykamera sendet an den eigenen Tisch und nur an die Mitspieler, die das Livebild gerade ansehen.
// Finden zwei Tische keinen direkten Weg, reicht ein dritter den Spielstand weiter. Bild und Ton gehen nur direkt.
const PRAEFIX = 'papiertisch-'; // früherer Name der App, bleibt wie bei Speicher und Sicherungsdatei, damit Gespeichertes und Verbindungen weiter passen
const PLAETZE = [1, 2, 3, 4];
class Netz {
  constructor({ code, platz, rolle, on }) {
    Object.assign(this, { code, platz, rolle, on, links: {}, medien: {}, empfang: {}, pausiert: {}, umweg: {}, warten: {}, zu: false });
    this.id = this.name(platz, rolle);
    this.ziele = rolle === 'kamera' ? [this.name(platz)] : PLAETZE.filter(p => p < platz).map(p => this.name(p));
    this.verbinde();
    this.takt = setInterval(() => this.pflege(), 2000);
  }
  name(platz, rolle) { return `${PRAEFIX}${this.code}-${platz}${rolle === 'kamera' ? '-kamera' : ''}`.toLowerCase(); }
  verbinde() {
    if (this.zu) return;
    const p = this.peer = new Peer(this.id, window.PEER_OPTIONEN || {});
    p.on('open', () => { this.on.status('bereit'); this.pflege(); });
    p.on('connection', c => { if (this.erlaubt(c.peer)) this.annehmen(c); else if (this.rolle === 'tisch' && this.on.sitze && c.peer.startsWith(`${PRAEFIX}${this.code}-gast-`.toLowerCase())) c.on('data', d => { if (d?.t === 'frage') c.send({ t: 'sitze', ...this.on.sitze() }); }); else c.close(); });
    p.on('call', a => {
      if (!this.erlaubt(a.peer)) return a.close();
      a.answer();
      const art = ['ton', 'gesicht'].includes(a.metadata?.art) ? a.metadata.art : 'matte'; this.empfang[`${a.peer} ${art}`] = a;
      // Aktualität geht vor Gleichmaß: keine Bilder auf Vorrat halten
      a.on('stream', s => { if (art === 'matte') for (const r of a.peerConnection?.getReceivers() || []) { try { r.jitterBufferTarget = 0; } catch { } try { r.playoutDelayHint = 0; } catch { } } this.on.stream(this.wer(a.peer), art, s); });
    });
    p.on('disconnected', () => { if (!this.zu && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch { } }, 1500); });
    p.on('error', e => {
      if (e.type === 'peer-unavailable') { for (const z of this.ziele) if (e.message.endsWith(z) && !this.links[z]?.open) { delete this.links[z]; const w = this.warten[z] ||= { n: 0 }; w.bis = Date.now() + Math.min(8000, 2000 * ++w.n); } return; } // leere Plätze immer seltener versuchen
      this.on.status(e.type === 'unavailable-id' ? 'belegt' : 'fehler', e.type);
      if (p.destroyed || e.type === 'unavailable-id') { p.destroy(); clearTimeout(this.neu); this.neu = setTimeout(() => this.verbinde(), 3000); }
    });
  }
  erlaubt(id) { return id !== this.id && PLAETZE.some(p => id === this.name(p) || id === this.name(p, 'kamera')); }
  wer(id) { return { platz: +id.slice(PRAEFIX.length + this.code.length + 1)[0], rolle: id.endsWith('-kamera') ? 'kamera' : 'tisch' }; }
  annehmen(c) {
    const alt = this.links[c.peer];
    if (alt && alt !== c) alt.close();
    this.links[c.peer] = c; c.seit = c.gehoert = Date.now();
    c.on('open', () => { c.offen = true; c.gehoert = Date.now(); delete this.warten[c.peer]; delete this.umweg[this.wer(c.peer).platz]; this.on.link(this.wer(c.peer), true); for (const art in this.medien) this.rufe(c.peer, art); });
    c.on('data', d => { c.gehoert = Date.now(); if (!d || typeof d !== 'object') return; if (d.t === 'hb') { c.nachbarn = Array.isArray(d.l) ? d.l : []; return; } if (d.t === 'weiter') return this.weiter(this.wer(c.peer), d); this.on.daten(this.wer(c.peer), d); });
    c.on('close', () => this.trenne(c));
  }
  trenne(c) {
    if (this.links[c.peer] !== c) return;
    delete this.links[c.peer]; if (c.offen) this.on.link(this.wer(c.peer), false);
  }
  /* Umweg über einen dritten Tisch: nur Spielstand, kein Bild und kein Ton */
  nachbar(p) { return Object.values(this.links).find(c => c.open && this.wer(c.peer).rolle === 'tisch' && c.nachbarn?.includes(p)); }
  weiter(wer, d) {
    if (wer.rolle !== 'tisch' || !PLAETZE.includes(d.zu) || !PLAETZE.includes(d.von) || !d.d || typeof d.d !== 'object') return;
    if (d.zu !== this.platz) { const c = d.von === wer.platz && this.links[this.name(d.zu)]; if (c?.open) c.send(d); return; } // höchstens eine Station
    if (d.von === this.platz || this.links[this.name(d.von)]?.open || ['weiter', 'hb'].includes(d.d.t)) return;
    this.on.daten({ platz: d.von, rolle: 'tisch', umweg: true }, d.d);
  }
  pruefeUmwege() {
    if (this.rolle !== 'tisch') return;
    for (const p of PLAETZE) if (p !== this.platz) {
      const direkt = this.links[this.name(p)]?.open, da = !direkt && !!this.nachbar(p);
      if (direkt) { delete this.umweg[p]; continue; }
      if (da && !this.umweg[p]) this.umweg[p] = { seit: Date.now() }; // erst eine Weile auf den direkten Weg warten
      if (da && !this.umweg[p].an && Date.now() - this.umweg[p].seit > 14000) { this.umweg[p].an = true; this.on.link({ platz: p, rolle: 'tisch', umweg: true }, true); }
      if (!da && this.umweg[p]) { const an = this.umweg[p].an; delete this.umweg[p]; if (an) this.on.link({ platz: p, rolle: 'tisch', umweg: true }, false); }
    }
  }
  pflege() {
    if (!this.peer?.open) return;
    const t = Date.now(), nah = Object.values(this.links).filter(c => c.open && this.wer(c.peer).rolle === 'tisch').map(c => this.wer(c.peer).platz);
    for (const c of Object.values(this.links)) {
      if (c.open) { try { c.send({ t: 'hb', l: nah }); } catch { } for (const art in this.medien) if (!c.rufe?.[art]) this.rufe(c.peer, art); }
      if (t - c.gehoert > 12000) { this.trenne(c); c.close(); }
    }
    for (const z of this.ziele) if (!this.links[z] && !(this.warten[z]?.bis > t)) this.annehmen(this.peer.connect(z, { reliable: true }));
    this.pruefeUmwege();
  }
  // Gibt einen Stream für alle bestehenden und künftigen Verbindungen frei.
  sende(art, stream, nur = () => true) {
    this.medien[art] = { stream, nur };
    for (const id in this.links) if (this.links[id].open) this.rufe(id, art);
  }
  stoppe(art) { delete this.medien[art]; for (const c of Object.values(this.links)) if (c.rufe?.[art]) { c.rufe[art].close(); delete c.rufe[art]; } }
  // Blendet jemand das Bild aus, wird es ihm gar nicht erst gesendet.
  pause(art, ja, platz) { const k = `${art}${platz}`; if (!!this.pausiert[k] === ja) return; this.pausiert[k] = ja; this.stelle(art); }
  stelle(art) { for (const c of Object.values(this.links)) c.rufe?.[art]?.stelle?.(); }
  // Mitspieler, die das Livebild dieses Tischs gerade ansehen. Alle anderen bekommen es nicht, das spart Upload und Rechenzeit.
  setzeZuschauer(l) {
    const neu = PLAETZE.filter(p => p !== this.platz && l.includes(p)); this.zuschauer = neu;
    if (this.rolle === 'kamera') {
      this.ziele = [this.name(this.platz), ...neu.map(p => this.name(p))];
      for (const id in this.links) if (!this.ziele.includes(id)) { const c = this.links[id]; c.rufe?.matte?.close(); this.trenne(c); c.close(); }
    } else for (const id in this.links) { const c = this.links[id]; if (c.rufe?.matte && !this.darf(id)) { c.rufe.matte.close(); delete c.rufe.matte; } }
    for (const id in this.links) if (this.medien.matte && this.links[id].open && !this.links[id].rufe?.matte) this.rufe(id, 'matte');
    this.stelle('matte'); this.pflege();
  }
  darf(id) { const w = this.wer(id); return w.rolle === 'tisch' && (w.platz === this.platz || (this.zuschauer || []).includes(w.platz)); }
  rufe(id, art) {
    const { stream, nur } = this.medien[art], link = this.links[id];
    if (!nur(this.wer(id)) || art === 'matte' && !this.darf(id)) return;
    link.rufe ||= {}; link.rufe[art]?.close();
    const a = link.rufe[art] = this.peer.call(id, stream, { metadata: { art } });
    if (art === 'ton' || !a) return;
    // Der eigene Tisch braucht das scharfe Bild für die Kartenerkennung, dem Gegner genügt weniger. Lieber weniger Bilder als alte.
    // Das Gesicht im Videochat bekommt nur einen Bruchteil davon.
    const wer = this.wer(id).platz, eigen = wer === this.platz, setze = a.stelle = async () => {
      // Der Upload bleibt begrenzt, egal wie viele zusehen: höchstens 2,4 Mbit/s für alle Zuschauer und 360 kbit/s für das Gesicht
      const viele = Math.max(1, this.zuschauer?.length || 1), runde = Math.max(1, Object.keys(this.links).filter(i => this.wer(i).rolle === 'tisch').length);
      for (const s of a.peerConnection?.getSenders() || []) if (s.track?.kind === 'video') {
        const p = s.getParameters(); p.degradationPreference = art === 'gesicht' ? 'maintain-framerate' : 'maintain-resolution';
        for (const e of p.encodings || []) Object.assign(e, art === 'gesicht' ? { active: !this.pausiert[`gesicht${wer}`], maxBitrate: Math.min(2e5, 3.6e5 / runde), maxFramerate: runde > 1 ? 12 : 15, scaleResolutionDownBy: runde > 1 ? 1.5 : 1 } : { maxBitrate: eigen ? 4e6 : Math.min(2e6, 2.4e6 / viele), maxFramerate: eigen ? 15 : 12, ...(eigen ? {} : { scaleResolutionDownBy: viele > 1 ? 2 : 1.5 }) });
        try { await s.setParameters(p); } catch { }
      }
    };
    const pc = a.peerConnection; pc?.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'connected') setze(); }); setTimeout(setze, 1500);
  }
  // Der Tisch meldet ein veraltetes Bild: neu aufbauen, dabei verfällt alles, was sich unterwegs aufgestaut hat.
  frisch(id) { const c = this.links[id]; if (!c?.open || !this.medien.matte || Date.now() - (c.neuSeit || 0) < 10000) return; c.neuSeit = Date.now(); this.rufe(id, 'matte'); }
  // Weg und Zustand des ankommenden Kamerabilds
  async messwerte(platz) {
    const pc = this.empfang[`${this.name(platz, 'kamera')} matte`]?.peerConnection; if (!pc || pc.connectionState === 'closed') return null;
    const alle = await pc.getStats(), aus = {}; let paar = null;
    for (const r of alle.values()) { if (r.type === 'transport' && r.selectedCandidatePairId) paar = alle.get(r.selectedCandidatePairId); if (r.type === 'inbound-rtp' && r.kind === 'video') Object.assign(aus, { bilder: r.framesDecoded || 0, fps: r.framesPerSecond || 0, puffer: r.jitterBufferEmittedCount ? r.jitterBufferDelay / r.jitterBufferEmittedCount : 0 }); }
    paar ||= [...alle.values()].find(r => r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded');
    if (paar) { aus.weg = [paar.localCandidateId, paar.remoteCandidateId].some(i => alle.get(i)?.candidateType === 'relay') ? 'Umweg' : 'direkt'; aus.rtt = paar.currentRoundTripTime || 0; }
    return aus;
  }
  daten(d) { for (const p of PLAETZE) if (p !== this.platz) this.an(p, 'tisch', d); }
  an(platz, rolle, d) {
    const c = this.links[this.name(platz, rolle)]; if (c?.open) return c.send(d);
    if (rolle === 'tisch' && this.umweg[platz]?.an) this.nachbar(platz)?.send({ t: 'weiter', zu: platz, von: this.platz, d });
  }
  schliesse() { this.zu = true; clearInterval(this.takt); clearTimeout(this.neu); this.peer?.destroy(); }
}

// Fragt die Tische eines Raums, welche Plätze frei sind. Antwortet der Tisch mit dem kleinsten Platz, gilt seine Auskunft.
// Ergebnis: { n, belegt: [{ platz, name, da }], frei } oder null, wenn niemand da ist
function frageSitze(code) {
  return new Promise((fertig, fehler) => {
    const p = new Peer(`${PRAEFIX}${code}-gast-${[...crypto.getRandomValues(new Uint32Array(2))].map(n => n.toString(36)).join('')}`.toLowerCase(), window.PEER_OPTIONEN || {}), antworten = {}; let uhr, zu = false;
    const ende = f => { if (zu) return; zu = true; clearTimeout(uhr); clearTimeout(schluss); f(); setTimeout(() => p.destroy(), 300); };
    const nimm = () => ende(() => { const erste = Math.min(...Object.keys(antworten)); fertig(Number.isFinite(erste) ? antworten[erste] : null); }), schluss = setTimeout(nimm, 9000);
    p.on('open', () => { for (const platz of PLAETZE) {
      const c = p.connect(`${PRAEFIX}${code}-${platz}`.toLowerCase(), { reliable: true });
      c.on('open', () => c.send({ t: 'frage' }));
      c.on('data', d => {
        if (d?.t !== 'sitze') return; const n = PLAETZE.includes(d.n) ? d.n : 2, belegt = (Array.isArray(d.belegt) ? d.belegt : []).filter(b => PLAETZE.includes(b?.platz)).slice(0, 4).map(b => ({ platz: b.platz, name: String(b.name || '').slice(0, 24), da: !!b.da }));
        antworten[platz] = { n, belegt, frei: PLAETZE.find(q => q <= n && !belegt.some(b => b.platz === q)) || null };
        if (platz === 1) nimm(); else if (!uhr) uhr = setTimeout(nimm, 1500);
      });
    } });
    p.on('error', e => { if (e.type !== 'peer-unavailable') ende(() => fehler(e)); });
  });
}
