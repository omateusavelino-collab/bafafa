// minigames/tabu/jogo.js — Língua presa
MINIGAMES.registra({
  id: 'tabu',
  nome: 'Língua presa',
  cor: '#7a4be0',
  icone: 'boca',
  resumo: 'Faça o time falar a palavra sem usar as proibidas.',
  regras: ['O líder dá as dicas.', 'Um rival olha a tela e aperta a buzina se ouvir palavra proibida.', 'Com vários celulares, o líder lê a carta no dele e um rival fica com o host.'],
  passe: 'Passem o celular para o líder, que vai dar as dicas.',
  desafios: ['Dê as dicas sussurrando', 'Dê as dicas cantando'],
  opcoes: [
    {
      id: 'proibidas',
      nome: 'Proibidas',
      valores: [
        [3, '3'],
        [4, '4'],
        [5, '5'],
      ],
      padrao: 5,
    },
    PULAR,
  ],
  cartas: PALAVRAS.tabu,
  texto: (c) => c.p,
  vivo: true,
  host: 'Um rival fica com o host, que mostra a palavra e a buzina.',
  monta(area, carta, j) {
    const opc = j.opc;
    // ao vivo o líder vê a palavra e as proibidas no celular dele; aqui o rival confere e aperta a buzina
    if (j.modo == 'vivo') LIDER.carta(`1~t~${[carta.p, ...carta.x.slice(0, opc.proibidas)].map(encodeURIComponent).join('~')}`);
    area.innerHTML = `<div class="carta nova"><div class="pal">${esc(carta.p)}</div><div class="proib" aria-label="Palavras proibidas">${carta.x
      .slice(0, opc.proibidas)
      .map((x) => `<span>${esc(x)}</span>`)
      .join(
        '',
      )}</div></div><button class="bt" data-a="multa">Buzina! Falou proibida (−1)</button><div class="linha">${botaoPular(opc)}<button class="bt ok" data-a="ok">Acertou</button></div>`;
  },
});
