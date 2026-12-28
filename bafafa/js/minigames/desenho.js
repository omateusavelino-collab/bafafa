// js/minigames/desenho.js — Rabisco
MINIGAMES.registra(
  doBaralho({
    id: 'desenho',
    nome: 'Rabisco',
    cor: '#ff5d73',
    icone: 'lapis',
    resumo: 'O líder desenha na tela e o time grita o que é.',
    regras: [
      'Só o líder vê a palavra: segure a carta para olhar e solte para esconder.',
      'Nada de fala, gestos, letras ou números.',
      'No fim da vez, os desenhos aparecem com as respostas.',
      'Com o celular do líder, ele vê a palavra no próprio celular (por QR ou ao vivo) e desenha neste aqui. Por QR, cada palavra nova pede um QR novo; ao vivo, ela chega sozinha.',
    ],
    passe: 'Passem o celular para o líder, que vai desenhar.',
    desafios: [
      'Desenhe com a mão trocada',
      'Desenhe de olhos fechados',
      'Desenhe olhando para o outro lado',
      'Desenhe só com linhas retas',
    ],
    modo: 'desenho',
    opcoes: [OPC_ONDE, OPC_CRUZADO],
    cartao: (c) => CRUZADO.cartinha('desenho', [].concat(c)),
    cartas: baralhoCom(PALAVRAS.desenho, 'O', { 'ilha deserta': 'P', 'banda de rock': 'P' }),
  }),
);
