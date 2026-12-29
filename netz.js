// Verbindung über WebRTC. Ein Raum hat zwei Tische (Platz 1 und 2) und je eine Handykamera.
// Handykamera -> beide Tische (Bild). Tisch 2 -> Tisch 1 (Spielstand). Sprache und Webcam (Videochat) gehen in beide Richtungen.
const PRAEFIX = 'papiertisch-'; // früherer Name der App, bleibt wie bei Speicher und Sicherungsdatei, damit Gespeichertes und Verbindungen weiter passen
class Netz {
  constructor({ code, platz, rolle, on }) {
    Object.assign(this, { code, platz, rolle, on, links: {}, medien: {}, empfang: {}, pausiert: {}, zu: false });
    this.id = this.name(platz, rolle);
    this.ziele = rolle === 'kamera' ? [this.name(1), this.name(2)] : platz === 2 ? [this.name(1)] : [];
    this.verbinde();
    this.takt = setInterval(() => this.pflege(), 2000);
  }
  name(platz, rolle) { return `${PRAEFIX}${this.code}-${platz}${rolle === 'kamera' ? '-kamera' : ''}`.toLowerCase(); }
  verbinde() {
    if (this.zu) return;
    const p = this.peer = new Peer(this.id, window.PEER_OPTIONEN || {});
    p.on('open', () => { this.on.status('bereit'); this.pflege(); });
    p.on('connection', c => { if (this.erlaubt(c.peer)) this.annehmen(c); else c.close(); });
    p.on('call', a => {
      if (!this.erlaubt(a.peer)) return a.close();
      a.answer();
      const art = ['ton', 'gesicht'].includes(a.metadata?.art) ? a.metadata.art : 'matte'; this.empfang[`${a.peer} ${art}`] = a;
      // Aktualität geht vor Gleichmaß: keine Bilder auf Vorrat halten
      a.on('stream', s => { if (art === 'matte') for (const r of a.peerConnection?.getReceivers() || []) { try { r.jitterBufferTarget = 0; } catch { } try { r.playoutDelayHint = 0; } catch { } } this.on.stream(this.wer(a.peer), art, s); });
    });
    p.on('disconnected', () => { if (!this.zu && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch { } }, 1500); });
    p.on('error', e => {
      if (e.type === 'peer-unavailable') { for (const z of this.ziele) if (e.message.includes(z) && !this.links[z]?.open) delete this.links[z]; return; }
      this.on.status(e.type === 'unavailable-id' ? 'belegt' : 'fehler', e.type);
      if (p.destroyed || e.type === 'unavailable-id') { p.destroy(); clearTimeout(this.neu); this.neu = setTimeout(() => this.verbinde(), 3000); }
    });
  }
  erlaubt(id) { return [this.name(1), this.name(2), this.name(1, 'kamera'), this.name(2, 'kamera')].includes(id) && id !== this.id; }
  wer(id) { return { platz: id.includes(`-${this.code.toLowerCase()}-1`) ? 1 : 2, rolle: id.endsWith('-kamera') ? 'kamera' : 'tisch' }; }
  annehmen(c) {
    const alt = this.links[c.peer];
    if (alt && alt !== c) alt.close();
    this.links[c.peer] = c; c.seit = c.gehoert = Date.now();
    c.on('open', () => { c.gehoert = Date.now(); this.on.link(this.wer(c.peer), true); for (const art in this.medien) this.rufe(c.peer, art); });
    c.on('data', d => { c.gehoert = Date.now(); if (d && typeof d === 'object' && d.t !== 'hb') this.on.daten(this.wer(c.peer), d); });
    c.on('close', () => this.trenne(c));
  }
  trenne(c) {
    if (this.links[c.peer] !== c) return;
    delete this.links[c.peer]; this.on.link(this.wer(c.peer), false);
  }
  pflege() {
    if (!this.peer?.open) return;
    const t = Date.now();
    for (const c of Object.values(this.links)) {
      if (c.open) { try { c.send({ t: 'hb' }); } catch { } for (const art in this.medien) if (!c.rufe?.[art]) this.rufe(c.peer, art); }
      if (t - c.gehoert > 12000) { this.trenne(c); c.close(); }
    }
    for (const z of this.ziele) if (!this.links[z]) this.annehmen(this.peer.connect(z, { reliable: true }));
  }
  // Gibt einen Stream für alle bestehenden und künftigen Verbindungen frei.
  sende(art, stream, nur = () => true) {
    this.medien[art] = { stream, nur };
    for (const id in this.links) if (this.links[id].open) this.rufe(id, art);
  }
  stoppe(art) { delete this.medien[art]; for (const c of Object.values(this.links)) if (c.rufe?.[art]) { c.rufe[art].close(); delete c.rufe[art]; } }
  // Blendet das Gegenüber das Bild aus, wird es gar nicht erst gesendet.
  pause(art, ja) { if (!!this.pausiert[art] === ja) return; this.pausiert[art] = ja; for (const c of Object.values(this.links)) c.rufe?.[art]?.stelle?.(); }
  rufe(id, art) {
    const { stream, nur } = this.medien[art], link = this.links[id];
    if (!nur(this.wer(id))) return;
    link.rufe ||= {}; link.rufe[art]?.close();
    const a = link.rufe[art] = this.peer.call(id, stream, { metadata: { art } });
    if (art === 'ton' || !a) return;
    // Der eigene Tisch braucht das scharfe Bild für die Kartenerkennung, dem Gegner genügt weniger. Lieber weniger Bilder als alte.
    // Das Gesicht im Videochat bekommt nur einen Bruchteil davon.
    const eigen = this.wer(id).platz === this.platz, setze = a.stelle = async () => {
      for (const s of a.peerConnection?.getSenders() || []) if (s.track?.kind === 'video') {
        const p = s.getParameters(); p.degradationPreference = art === 'gesicht' ? 'maintain-framerate' : 'maintain-resolution';
        for (const e of p.encodings || []) Object.assign(e, art === 'gesicht' ? { active: !this.pausiert.gesicht, maxBitrate: 2e5, maxFramerate: 15 } : { maxBitrate: eigen ? 4e6 : 2e6, maxFramerate: eigen ? 15 : 12, ...(eigen ? {} : { scaleResolutionDownBy: 1.5 }) });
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
  // Laufzeit und Weg zum Tisch eines Mitspielers
  async strecke(platz) {
    const pc = this.links[this.name(platz)]?.peerConnection; if (!pc || pc.connectionState === 'closed') return null;
    const alle = await pc.getStats(), t = [...alle.values()].find(r => r.type === 'transport' && r.selectedCandidatePairId), paar = t ? alle.get(t.selectedCandidatePairId) : [...alle.values()].find(r => r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded');
    return paar ? { rtt: paar.currentRoundTripTime ?? null, weg: [paar.localCandidateId, paar.remoteCandidateId].some(i => alle.get(i)?.candidateType === 'relay') ? 'Umweg' : 'direkt' } : null;
  }
  daten(d) { for (const id in this.links) if (this.wer(id).rolle === 'tisch' && this.links[id].open) this.links[id].send(d); }
  an(platz, rolle, d) { const c = this.links[this.name(platz, rolle)]; if (c?.open) c.send(d); }
  schliesse() { this.zu = true; clearInterval(this.takt); clearTimeout(this.neu); this.peer?.destroy(); }
}
