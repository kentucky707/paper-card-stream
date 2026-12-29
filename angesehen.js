// Zuletzt angesehene Karten in der Seitenleiste. Antippen zeigt eine wieder groß, nur für dich.
const Angesehen = {
  HOECHSTENS: 12,
  // ort: Abschnitt in der Seitenleiste, zeige(karte): Karte groß zeigen
  baue(ort, zeige) {
    let liste = []; const reihe = document.createElement('div'); ort.append(reihe);
    const male = () => {
      ort.hidden = !liste.length;
      reihe.replaceChildren(...liste.map(k => { const b = Object.assign(document.createElement('button'), { type: 'button', title: k.name, onclick: () => zeige(k) }); b.append(Object.assign(document.createElement('img'), { src: k.img, alt: k.name })); return b; }));
    };
    return {
      merke({ name, img }) { if (!name || !img || liste[0]?.name === name) return; liste = [{ name, img }, ...liste.filter(k => k.name !== name)].slice(0, Angesehen.HOECHSTENS); male(); },
    };
  },
};
