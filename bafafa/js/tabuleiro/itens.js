// js/tabuleiro/itens.js — itens da loja e dos baús.
// usar(c) roda quando o time toca no item no começo do turno; podeUsar diz se ele aparece como opção.
const ITENS = {
  dado: {
    n: 'Dado duplo',
    d: 'Role dois dados neste turno',
    p: 5,
    k: '#ff4f6d',
    podeUsar: (c) => !c.doisDados,
    async usar(c) {
      c.doisDados = true;
    },
  },
  tempo: {
    n: 'Ampulheta',
    d: '+15 segundos no próximo minigame',
    p: 4,
    k: '#1593d2',
    podeUsar: (c) => !c.time.extra,
    async usar(c) {
      c.time.extra = 15;
      anuncio('+15 segundos', 'Valem no próximo minigame', 1300);
    },
  },
  praga: {
    n: 'Praga',
    d: 'Um rival joga o próximo minigame com um desafio',
    p: 5,
    k: '#8a4be8',
    podeUsar: () => true,
    async usar(c) {
      await amaldicoa(await escolheRival(c.i, 'Jogar a praga em quem?'));
      M.foco.peao(c.i);
    },
  },
  escudo: { n: 'Escudo', d: 'Anula sozinho a próxima casa ruim', p: 4, k: '#12a874', podeUsar: () => false },
};
const linhaItem = (k, extra = '') =>
  `<button class="item" data-v="${k}" ${extra}><span class="ic" style="--k:${ITENS[k].k}">${I[k]}</span><span><b>${ITENS[k].n}</b><small>${ITENS[k].d}</small></span>`;
