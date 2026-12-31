// minigames/comum/ajustes.js — ajustes dos minigames. Fonte única para "Minigames" e para a engrenagem de "Novo jogo".
//
// Cada opção é declarada uma vez, em COMUNS (vale para todos) ou em "opcoes" no arquivo do minigame:
//   {id, nome, valores:[[valor,rótulo],...], padrao}
// Com uma explicação em cada valor, [valor,rótulo,explicação], os valores viram uma lista com o texto embaixo do nome.
// Ela aparece sozinha nos dois lugares e o valor escolhido é o mesmo nos dois.
//   soAvulso:true   só aparece jogando o minigame separado (ex.: acertos para vencer).
//                   No tabuleiro vale sempre o padrão.
// Uma opção do minigame com o mesmo id de uma comum substitui a comum; sem: ['id'] tira uma comum que não faz sentido nele.
const NAO_SIM = [
  [false, 'Não'],
  [true, 'Sim'],
];
const AJUSTES = {
  comuns: [
    {
      id: 'tempo',
      nome: 'Tempo',
      valores: [
        [30, '30s'],
        [45, '45s'],
        [60, '60s'],
        [90, '90s'],
      ],
      padrao: 45,
    },
    {
      id: 'meta',
      nome: 'Acertos para vencer',
      valores: [
        [5, '5'],
        [10, '10'],
        [15, '15'],
        [20, '20'],
      ],
      padrao: 10,
      soAvulso: true,
    },
    // no tabuleiro quem traz os desafios é a praga
    { id: 'desafio', nome: 'Desafios', valores: NAO_SIM, padrao: false, soAvulso: true },
  ],
  todas(m) {
    const propria = (o) => m.opcoes.find((p) => p.id == o.id);
    return [
      ...this.comuns.filter((o) => !m.sem?.includes(o.id)).map((o) => propria(o) || o),
      ...m.opcoes.filter((o) => !this.comuns.some((c) => c.id == o.id)),
    ];
  },
  visiveis(m, tabuleiro) {
    return this.todas(m).filter((o) => !(tabuleiro && o.soAvulso));
  },
  // valores em uso; o que não existe mais na lista de valores volta ao padrão
  valores(m, tabuleiro, guardados = guarda.le('bafafaAvulso', {})[m.id] || {}) {
    return Object.fromEntries(
      this.todas(m).map((o) => {
        const v = guardados[o.id],
          vale = !(tabuleiro && o.soAvulso) && o.valores.some((x) => x[0] === v);
        return [o.id, vale ? v : o.padrao];
      }),
    );
  },
  muda(m, id, i) {
    const o = this.todas(m).find((o) => o.id == id);
    if (!o?.valores[i]) return;
    const tudo = guarda.le('bafafaAvulso', {});
    tudo[m.id] = { ...tudo[m.id], [id]: o.valores[i][0] };
    guarda.poe('bafafaAvulso', tudo);
  },
  html(m, tabuleiro) {
    const v = this.valores(m, tabuleiro);
    return this.visiveis(m, tabuleiro)
      .map((o) => (o.valores[0][2] ? escolhas : seg)(o.nome, 'o-' + o.id, o.valores, v[o.id]))
      .join('');
  },
};
