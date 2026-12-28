// js/minigames/mimica.js — Sem um pio
MINIGAMES.registra(
  doBaralho({
    id: 'mimica',
    nome: 'Sem um pio',
    cor: '#00a58e',
    icone: 'mimica',
    resumo: 'O líder faz mímica e o time adivinha.',
    regras: [
      'Só o líder vê a palavra: segure a carta para olhar e solte para esconder.',
      'Nenhum som, nem apontar para objetos.',
      'Na cartinha de 3 ou 5 palavras, o líder vê todas antes de começar e o time acerta na ordem que quiser.',
      'Deixe o celular à vista: a cor do time esvazia junto com o tempo.',
    ],
    passe: 'Passem o celular para o líder, que vai fazer a mímica.',
    desafios: [
      'Faça a mímica sentado',
      'Faça a mímica sem usar os braços',
      'Faça a mímica só com o rosto',
      'Faça a mímica de costas para o time',
      'Faça a mímica em câmera lenta',
    ],
    modo: 'mimica',
    opcoes: [OPC_CARTINHA, OPC_CRUZADO],
    // no modo cruzado o líder recebe tudo de uma vez no QR, então a vez é sempre uma cartinha
    quantas: (opc) => (opc.cartinha > 1 ? opc.cartinha : CRUZADO.ativo(opc) ? 5 : 1),
    cartao: (c) => CRUZADO.cartinha('mimica', [].concat(c)),
    cartas: baralhoCom(PALAVRAS.mimica, 'A', { estátua: 'O' }),
  }),
);
