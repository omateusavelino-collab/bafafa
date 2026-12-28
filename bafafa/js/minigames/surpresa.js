// js/minigames/surpresa.js — Carta surpresa (categoria sorteada, desenho ou mímica, difíceis em dobro)
MINIGAMES.registra(
  doBaralho({
    id: 'surpresa',
    nome: 'Carta surpresa',
    cor: '#2f6fe4',
    icone: 'estrela',
    resumo: 'Cada carta sorteia a categoria e se é desenho ou mímica.',
    regras: [
      'Só o líder vê a palavra: segure a carta para olhar e solte para esconder.',
      'A carta diz se é para desenhar ou fazer mímica.',
      'Difícil e Expressões valem 2 pontos. As outras valem 1.',
    ],
    passe: 'Passem o celular para o líder, que vai desenhar ou fazer mímica.',
    desafios: ['Jogue com uma mão só', 'Jogue de pé numa perna só'],
    unidade: ['ponto', 'pontos'],
    pontos: (c) => (DIFICEIS.includes(c.cat) ? 2 : 1),
    opcoes: [OPC_MODO, OPC_ONDE],
  }),
);
