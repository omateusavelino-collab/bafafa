// js/nucleo/salvos.js — três espaços de partida salva neste navegador.
const SALVOS = {
  total: 3,
  chave: (i) => 'bafafaSalvo' + i,
  le(i) {
    const s = guarda.le(this.chave(i), null);
    return s?.G?.v == 1 && Array.isArray(s.G.times) ? s : null;
  },
  todos() {
    return Array.from({ length: this.total }, (_, i) => this.le(i));
  },
  grava(G) {
    if (G.espaco >= 0) guarda.poe(this.chave(G.espaco), { G, quando: Date.now() });
  },
  apaga(i) {
    guarda.tira(this.chave(i));
  },
  livre() {
    return this.todos().findIndex((s) => !s);
  },
  ultimo() {
    return (
      this.todos()
        .map((s, i) => ({ s, i }))
        .filter((x) => x.s)
        .sort((a, b) => b.s.quando - a.s.quando)[0] || null
    );
  },
  // traz a partida salva pela primeira versão do jogo
  migra() {
    const g = guarda.le('bafafa', null);
    if (!g) return;
    const i = this.livre();
    if (g.v == 1 && i >= 0) {
      g.espaco = i;
      this.grava(g);
    }
    guarda.tira('bafafa');
  },
};
