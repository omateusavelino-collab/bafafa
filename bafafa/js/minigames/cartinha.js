// js/minigames/cartinha.js — Cartinha (5 palavras de uma vez, em qualquer ordem)
MINIGAMES.registra(
  doBaralho({
    id: 'cartinha',
    nome: 'Cartinha',
    cor: '#0f8a5f',
    icone: 'cartas',
    resumo: 'Cinco palavras de uma vez, em qualquer ordem.',
    regras: [
      'Só o líder olha a tela, com as 5 palavras. Comece pelas fáceis.',
      'O time acertou? O líder toca na palavra. Tocou errado, toque de novo.',
      'Fez as 5, vem outra cartinha.',
    ],
    passe: 'Passem o celular para o líder. Só ele pode olhar a tela.',
    desafios: ['Jogue com uma mão só', 'Jogue de pé numa perna só'],
    opcoes: [
      {
        id: 'tempo',
        nome: 'Tempo',
        valores: [
          [60, '60s'],
          [90, '90s'],
          [120, '120s'],
        ],
        padrao: 60,
      },
      // com a lista na tela o tempo todo, o desenho é no papel
      { ...OPC_MODO, padrao: 'mimica', valores: [...OPC_MODO.valores.slice(0, 1), ['desenho', 'Papel'], OPC_MODO.valores[2]] },
    ],
    quantas: () => 5,
    arruma: (l, opc) =>
      Object.assign(
        l.map((c) => ({ ...c, feita: false })),
        { modo: sorteiaModo(opc) },
      ),
    mesa: (l) => l.map((c) => ({ t: c.p, cat: c.cat, valor: 1, n: c.feita ? 1 : 0 })),
    monta(area, l, j) {
      const pinta = () => {
        area.innerHTML = `<div class="aviso">${I[MODOS[l.modo].icone]} ${l.modo == 'desenho' ? 'Desenhe no papel' : 'Faça a mímica'}. Toque na palavra quando acertarem.</div><div class="lista5 toca">${l.map((c, i) => `<button data-a="c${i}" aria-pressed="${c.feita}" style="--c:${CATEGORIAS[c.cat].cor}">${I[CATEGORIAS[c.cat].icone]}<span>${esc(c.p)}</span>${c.feita ? I.certo : ''}</button>`).join('')}</div>${botaoTroca(j)}`;
      };
      j.outra = (a) => {
        const c = l[+a.slice(1)];
        if (!c) return;
        c.feita = !c.feita;
        c.feita ? som.certo() : som.toque();
        if (l.every((x) => x.feita)) {
          som.fanfarra();
          return j.fecha();
        }
        pinta();
        j.pinta();
      };
      pinta();
    },
  }),
);
