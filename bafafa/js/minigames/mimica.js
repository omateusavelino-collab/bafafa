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
    cartas: baralhoCom(PALAVRAS.mimica, 'A', { estátua: 'O' }),
  }),
);
