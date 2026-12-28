// js/minigames/mimica.js — Sem um pio
MINIGAMES.registra({
  id: 'mimica',
  nome: 'Sem um pio',
  cor: '#00a58e',
  icone: 'mimica',
  resumo: 'O líder faz mímica e o time adivinha.',
  regras: ['O líder segura o celular ou deixa ao lado.', 'Nenhum som, nem apontar para objetos.'],
  passe: 'Passem o celular para o líder, que vai fazer a mímica.',
  desafios: ['Faça a mímica sentado', 'Faça a mímica sem usar os braços'],
  opcoes: [PULAR],
  cartas: PALAVRAS.mimica,
  monta(area, carta, { opc }) {
    area.innerHTML = `<div class="carta nova"><div class="pal">${esc(carta)}</div></div><div class="linha">${botaoPular(opc)}<button class="bt ok" data-a="ok">Acertou</button></div>`;
  },
});
