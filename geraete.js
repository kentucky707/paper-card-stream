// Webcam und Mikrofon auswählen und merken. Benutzt wird immer genau das gewählte Gerät: fehlt es, kommt eine Meldung statt eines anderen Geräts.
// tun: art 'video' | 'audio', schluessel, wahl (select), info (Meldezeile), wunsch (Vorgaben), lies, merke, gewechselt()
class Geraet {
  constructor(tun) {
    Object.assign(this, tun); this.fehlt = false; this.liste = []; this.nr = 0;
    const g = this.lies(this.schluessel, null); this.gemerkt = typeof g === 'string' && g ? { id: g, name: '' } : g && typeof g.id === 'string' ? { id: g.id, name: String(g.name || '') } : null;
    this.wahl.onchange = () => { const d = this.liste.find(d => d.deviceId === this.wahl.value); if (!d) return; this.merkeGeraet(d); this.fehlt = false; this.melde(''); this.male(); this.gewechselt(); };
    navigator.mediaDevices?.addEventListener?.('devicechange', async () => { await this.lade(); if (this.fehlt && this.gemerktes()) this.zurueck?.(); });
    this.lade();
  }
  merkeGeraet(d) { this.gemerkt = { id: d.deviceId, name: d.label }; this.merke(this.schluessel, this.gemerkt); }
  gemerktes() { // Kennungen können sich ändern, der Name bleibt
    const g = this.gemerkt; if (!g) return null; const gleich = this.liste.filter(d => g.name && d.label === g.name);
    return this.liste.find(d => d.deviceId === g.id) || (gleich.length === 1 ? gleich[0] : null);
  }
  melde(t) { this.info.textContent = t; this.info.hidden = !t; if (t) this.wahl.closest('details').open = true; }
  // Namen gibt der Browser erst nach der ersten Freigabe heraus
  async lade() {
    const nr = ++this.nr, alle = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []) || [];
    if (nr === this.nr) { this.liste = alle.filter(d => d.kind === this.art + 'input' && d.deviceId && d.label && d.deviceId !== 'communications'); this.male(); }
    return this.liste;
  }
  male() {
    const da = this.gemerktes() || (!this.gemerkt && this.art === 'audio' ? this.liste[0] : null), o = this.liste.map(d => new Option(d.label, d.deviceId));
    if (!da) { const name = this.gemerkt?.name; o.unshift(new Option(!this.liste.length ? 'Erscheint nach dem ersten Einschalten' : name ? `${name} (nicht gefunden)` : 'Bitte wählen', '')); o[0].disabled = true; }
    this.wahl.replaceChildren(...o); this.wahl.value = da?.deviceId || ''; this.wahl.disabled = !this.liste.length;
  }
  // Erster Vorschlag: eingebaute Frontkamera vor allem anderen, ein als Webcam angebotenes Handy zuletzt
  static istHandy = n => /windows virtual camera|phone|handy|android|galaxy|pixel|xiaomi|redmi|oneplus|huawei|honor|oppo|\bsm-|droidcam|iriun/i.test(n);
  static note = n => Geraet.istHandy(n) ? 9 : (/surface|integrated|built-?in|integriert|facetime|internal/i.test(n) ? 0 : /virtual|\bobs\b/i.test(n) ? 6 : 3) + (/rear|back|rück|\bir\b|infra/i.test(n) ? 2 : 0);
  async hole() {
    const m = navigator.mediaDevices; if (!m?.getUserMedia) throw new Error('kein Zugriff');
    this.fehlt = false; this.melde('');
    if (!(await this.lade()).length) {
      let s, fehler; try { s = await m.getUserMedia({ [this.art]: true }); } catch (e) { fehler = e; }
      await this.lade(); s?.getTracks().forEach(t => t.stop());
      if (!this.liste.length) throw fehler || Object.assign(new Error('kein Gerät'), { name: 'NotFoundError' });
    }
    let d = this.gemerktes();
    if (this.gemerkt && !d) throw this.vermisst();
    if (!d) d = this.art === 'video' ? [...this.liste].sort((a, b) => Geraet.note(a.label) - Geraet.note(b.label))[0] : this.liste[0];
    if (!this.gemerkt && Geraet.istHandy(d.label)) throw this.vermisst(null, 'Wähle hier, welche Kamera dein Gesicht filmen soll.'); // nie ungefragt das Handy
    let s; try { s = await m.getUserMedia({ [this.art]: { ...this.wunsch, deviceId: { exact: d.deviceId } } }); } catch (e) { throw e.name === 'OverconstrainedError' || e.name === 'NotFoundError' ? this.vermisst(d.label) : e; }
    if (this.gemerkt || this.art === 'video') this.merkeGeraet(d); // ohne Wahl folgt das Mikrofon dem Standard des Systems
    this.male(); return s;
  }
  vermisst(name = this.gemerkt?.name, text = '') {
    this.fehlt = true; const was = name ? `„${name}“` : this.art === 'video' ? 'Deine gewählte Webcam' : 'Dein gewähltes Mikrofon';
    this.melde(text || `${was} ist gerade nicht da. Schließ das Gerät wieder an oder wähle hier ein anderes.`); this.male();
    return Object.assign(new Error('Gerät fehlt'), { name: 'GeraetFehlt' });
  }
}
