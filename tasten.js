// Tasten für das laufende Spiel: Leertaste beendet den Zug, Pfeil hoch und runter ändern die eigenen Lebenspunkte.
// tun: aktiv() sagt, ob gerade gespielt wird, zugende(), leben(schritt)
const Tasten = {
  baue(tun) {
    let zuletzt = 0, schlucke = false, mitMaus = false;
    const felder = 'input,textarea,select,[contenteditable]', knoepfe = 'button,a,summary,[role=button]';
    // Wer mit Tab auf einen Knopf gegangen ist, löst ihn weiter mit der Leertaste aus. Nach einem Mausklick gehört sie dem Zugende.
    const gehoertKnopf = e => !mitMaus && !!e.target.closest?.(knoepfe);
    addEventListener('pointerdown', () => { mitMaus = true; }, true); addEventListener('keydown', e => { if (e.key === 'Tab') mitMaus = false; }, true);
    document.addEventListener('keydown', e => {
      schlucke = false; if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest?.(felder) || !tun.aktiv()) return;
      if (e.key === ' ' && !e.shiftKey) { if (gehoertKnopf(e)) return; e.preventDefault(); schlucke = true; if (!e.repeat) tun.zugende(); return; }
      const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault();
      if (e.repeat && Date.now() - zuletzt < 90) return; zuletzt = Date.now(); tun.leben(d * (e.shiftKey ? 5 : 1));
    });
    document.addEventListener('keyup', e => { if (e.key === ' ' && schlucke) { schlucke = false; e.preventDefault(); } }); // sonst löst der zuletzt angeklickte Knopf mit aus
  },
};
