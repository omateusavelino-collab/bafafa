// js/tabuleiro/casas.js — o que acontece ao parar em cada tipo de casa. O desenho de cada casa fica em js/tabuleiro/mundo.js.
// Cada efeito recebe c={i, time, m}: índice do time, o time e o multiplicador da rodada (1 ou 2).
const INFO_CASAS = {
  inicio: ['Início', () => `Cada volta completa vale ${REGRAS.voltaCompleta} moedas.`],
  azul: ['Moedas', () => `Ganha ${REGRAS.casaAzul} moedas.`],
  ruim: ['Prejuízo', () => `Perde ${REGRAS.casaRuim} moedas.`],
  lava: ['Lava', () => `Perde ${REGRAS.casaLava} moedas.`],
  bau: ['Baú', () => 'Moedas ou um item surpresa.'],
  loja: ['Lojinha', () => 'Compre itens com moedas.'],
  maldicao: ['Praga', () => 'Desafio extra no próximo minigame.'],
  roubo: ['Roubo', () => `Pega até ${REGRAS.roubo} moedas de um rival.`],
  troca: ['Troca-troca', () => 'Muda de lugar com um rival sorteado.'],
  tunel: ['Túnel', () => 'Leva para a outra boca do túnel.'],
  areia: ['Areia movediça', () => `O próximo dado só vai até ${REGRAS.areiaMax}.`],
  onda: ['Onda', () => `Empurra ${REGRAS.ondaVolta} casas para trás.`],
  canhao: ['Canhão', () => 'Dispara para uma casa sorteada da praia.'],
};
const CASAS = {
  async tunel({ i, time }) {
    const s = M.casas.find((c) => c.tipo == 'tunel' && c.i != time.casa);
    if (!s) return;
    som.bom();
    await anuncio('Túnel!', 'Aonde será que sai?', 1200);
    await M.teleporta(i, s.i);
    time.casa = s.i;
    await M.wait(0.6);
  },
  async areia({ i, time }) {
    if (await escudo(i)) return;
    time.preso = true;
    som.ruim();
    await Promise.all([M.afunda(i), anuncio('Areia movediça!', `O próximo dado só vai até ${REGRAS.areiaMax}`, 1900)]);
  },
  async onda({ i, time }) {
    if (await escudo(i)) return;
    som.boom();
    M.respinga(i);
    await anuncio('Lá vem onda!', `${REGRAS.ondaVolta} casas para trás`, 1300);
    for (let k = 0; k < REGRAS.ondaVolta; k++) {
      const antes = M.casas.find((c) => c.saidas.some((s) => s.para == time.casa));
      await M.pula(i, antes.i, REGRAS.ondaVolta - k);
      time.casa = antes.i;
    }
  },
  async canhao({ i, time }) {
    const ocup = G.times.map((t) => t.casa),
      d = sorte(M.casas.filter((c) => c.i && c.i < M.N && c.i != G.trofeu && !ocup.includes(c.i)));
    await anuncio('Canhão!', 'Segura, que lá vai', 1200);
    M.foco.bifurca(i);
    await M.atira(i, d.i);
    time.casa = d.i;
    await M.wait(0.5);
  },
  async azul({ i, m }) {
    som.bom();
    M.festa(i);
    const q = REGRAS.casaAzul * m;
    await Promise.all([ganha(i, q), anuncio(`+${q} moedas`, '', 1100)]);
  },
  async ruim({ i, m }) {
    if (await escudo(i)) return;
    const q = REGRAS.casaRuim * m;
    som.ruim();
    M.triste(i);
    await Promise.all([ganha(i, -q), anuncio('Ih...', `−${q} moedas`, 1300)]);
  },
  async lava({ i, m }) {
    if (await escudo(i)) return;
    const q = REGRAS.casaLava * m;
    som.ruim();
    M.triste(i);
    M.faisca(M.peoes[i].o.position, '#ff8a2b', 30);
    await Promise.all([ganha(i, -q), anuncio('Pisou na lava!', `−${q} moedas`, 1300)]);
  },
  async maldicao({ i }) {
    await amaldicoa(i);
  },
  async roubo({ i, m }) {
    const r = await escolheRival(i, 'Pegar moedas de quem?'),
      v = G.times[r];
    M.foco.peao(r, 1);
    await M.wait(0.6);
    if (await escudo(r)) return;
    const q = Math.min(v.moedas, REGRAS.roubo * m);
    if (!q) {
      await anuncio('Bolso vazio', `${v.nome} não têm moedas`, 1500);
      return;
    }
    M.triste(r);
    await ganha(r, -q);
    M.foco.peao(i, 1);
    await M.wait(0.5);
    M.festa(i);
    await Promise.all([ganha(i, q), anuncio(`+${q} moedas`, `Tiradas dos rivais: ${v.nome}`, 1500)]);
  },
  async troca({ i, time }) {
    const r = sorte(G.times.map((_, k) => k).filter((k) => k != i)),
      v = G.times[r];
    await anuncio('Troca-troca!', `${time.nome} e ${v.nome} mudam de lugar`, 1500);
    M.foco.geral();
    const a = time.casa,
      b = v.casa;
    await M.wait(0.6);
    await Promise.all([M.teleporta(i, b), M.teleporta(r, a)]);
    time.casa = b;
    v.casa = a;
    await M.arruma();
    await M.wait(0.4);
  },
  async bau({ i, time, m }) {
    som.bom();
    M.confete(M.peoes[i].o.position, 50);
    if (Math.random() < REGRAS.chanceBauMoedas) {
      const q = sorte(REGRAS.bauMoedas) * m;
      await anuncio('Baú!', 'Cheio de moedas', 1000);
      M.festa(i);
      await ganha(i, q);
    } else if (time.itens.length < REGRAS.maxItens) {
      const k = sorte(Object.keys(ITENS));
      time.itens.push(k);
      desenhaHud();
      M.festa(i);
      await anuncio(ITENS[k].n, ITENS[k].d, 2200);
    } else {
      await anuncio('Baú!', `Mochila cheia: ${REGRAS.bauCheio} moedas no lugar`, 1200);
      await ganha(i, REGRAS.bauCheio);
    }
  },
  async loja({ i, time }) {
    for (;;) {
      const cheio = time.itens.length >= REGRAS.maxItens,
        v = await pergunta(
          `${quem(time, 'Lojinha', cheio ? `Mochila cheia: o limite é ${REGRAS.maxItens} itens` : `Vocês têm ${time.moedas} moedas`)}<div class="itens">${Object.keys(
            ITENS,
          )
            .map(
              (k) =>
                linhaItem(k, cheio || time.moedas < ITENS[k].p ? 'disabled' : '') +
                `<em>${ITENS[k].p} ${I.moeda}</em></button>`,
            )
            .join('')}</div><button class="bt clar" data-v="sai">Sair da loja</button>`,
          'loja',
        );
      if (v == 'sai') return;
      time.itens.push(v);
      await ganha(i, -ITENS[v].p);
    }
  },
};
