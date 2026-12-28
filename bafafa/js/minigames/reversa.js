// js/minigames/reversa.js — Vice-versa (descrição reversa: o time descreve e o líder adivinha)
MINIGAMES.registra({
  id: 'reversa',
  nome: 'Vice-versa',
  cor: '#c2368f',
  icone: 'troca',
  resumo: 'O time inteiro descreve e só o líder tenta adivinhar.',
  regras: [
    'O líder fica de costas para a tela.',
    'Não vale falar a palavra, parte dela ou em outra língua.',
    'Um rival aperta a buzina se alguém falar.',
  ],
  passe: 'O líder fica de costas e o time segura o celular.',
  desafios: ['Descrevam sussurrando', 'Descrevam com voz de robô'],
  opcoes: [
    {
      id: 'dicas',
      nome: 'Dicas',
      valores: [
        ['uma', 'Uma palavra'],
        ['livre', 'Livres'],
      ],
      padrao: 'uma',
    },
    PULAR,
  ],
  cartas: PALAVRAS.reversa,
  monta(area, carta, { opc }) {
    area.innerHTML = `<div class="carta nova"><p>${opc.dicas == 'uma' ? 'Cada um fala uma palavra, em rodízio' : 'Todo mundo pode descrever'}</p><div class="pal">${esc(carta)}</div></div><button class="bt" data-a="multa">Buzina! Falou a palavra (−1)</button><div class="linha">${botaoPular(opc)}<button class="bt ok" data-a="ok">Acertou</button></div>`;
  },
});
