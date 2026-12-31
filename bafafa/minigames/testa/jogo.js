// minigames/testa/jogo.js — Na testa (quem sou eu?)
MINIGAMES.registra({
  id: 'testa',
  nome: 'Na testa',
  cor: '#1f7bff',
  icone: 'testa',
  sensor: true,
  resumo: 'O líder põe o celular na testa e descobre quem é fazendo perguntas.',
  regras: [
    'O líder não olha a tela. O time vê a palavra.',
    'O líder pergunta e o time só responde sim, não ou talvez.',
    'Com vários celulares, o do líder vai na testa e mede a inclinação; o host fica com o time.',
  ],
  passe: 'O líder pega o celular e fica de frente para o time.',
  desafios: ['O time só responde com gestos', 'O time só responde cantando'],
  opcoes: [
    {
      id: 'tempo',
      nome: 'Tempo',
      valores: [
        [60, '60s'],
        [90, '90s'],
        [120, '120s'],
      ],
      padrao: 90,
    },
    {
      id: 'tema',
      nome: 'Tema',
      valores: [
        ['tudo', 'Tudo'],
        ['gente', 'Gente'],
        ['bicho', 'Bichos'],
        ['coisa', 'Coisas'],
      ],
      padrao: 'tudo',
    },
    {
      id: 'gesto',
      nome: 'Inclinar para acertar',
      valores: [
        ['chao', 'Frente'],
        ['teto', 'Trás'],
      ],
      padrao: 'chao',
    },
    PULAR,
  ],
  cartas: PALAVRAS.testa,
  vivo: true,
  host: 'O host fica virado para o time, que vê a palavra nele.',
  vale: (c, opc) => opc.tema == 'tudo' || c.tema == opc.tema,
  texto: (c) => c.p,

  // antes do relógio: liga o sensor, espera o celular ficar em pé na testa e conta 3, 2, 1
  async prepara(t, opc, j) {
    if (j?.modo == 'vivo') return this.preparaAoVivo(opc);
    const inclina = await SENSOR.liga(),
      frente = opc.gesto != 'teto',
      pula = opc.pular !== false;
    if (inclina) {
      mostra(
        this.cor,
        `<div class="mg c"><h2>Celular na testa</h2><p class="txt">Deitado e com a tela virada para o time.</p><ul><li><b>Acertou:</b> incline para ${frente ? 'frente, com a tela para o chão' : 'trás, com a tela para o teto'}.</li>${pula ? `<li><b>Pular:</b> incline para ${frente ? 'trás, com a tela para o teto' : 'frente, com a tela para o chão'}.</li>` : ''}<li>Volte à testa para ver a próxima.</li></ul></div>`,
      );
      await pausa(1500);
      for (let em = 0; em < 6;) {
        await pausa(100);
        em = Math.abs(SENSOR.ultimo.face) < 0.4 ? em + 1 : 0;
      }
    }
    for (const n of [3, 2, 1]) {
      mostra(
        this.cor,
        `<div class="mg c"><div class="conta321">${n}</div>${inclina ? '' : '<p class="txt">Celular na testa! Alguém do time toca nos botões.</p>'}</div>`,
      );
      som.tique();
      await pausa(800);
    }
    return { inclina, giro: inclina ? this.giro() : 0 };
  },
  // ao vivo o sensor é o do celular do líder, que vai na testa; este celular fica com o time, com a palavra e a contagem
  async preparaAoVivo(opc) {
    LIDER.testa({ fase: 'prep', gesto: opc.gesto, pula: opc.pular !== false });
    mostra(
      this.cor,
      `<div class="mg c"><h2>Celular do líder na testa</h2><p class="txt">O líder põe o celular dele na testa, deitado e com a tela virada para o time. Quando ele ficar pronto, a contagem começa.</p><div class="aviso">Aguardando o celular do líder…</div></div>`,
    );
    const r = await LIDER.aguarda((m) => m.k == 'testa' && m.fase == 'pronto', 40000);
    for (const n of [3, 2, 1]) {
      mostra(this.cor, `<div class="mg c"><div class="conta321">${n}</div><p class="txt">${r?.sensor ? 'O líder inclina o celular dele para acertar ou pular.' : 'Alguém do time toca nos botões do host.'}</p></div>`);
      LIDER.testa({ fase: 'cont', n });
      som.tique();
      await pausa(800);
    }
    return { inclina: false, giro: 0, remoto: true };
  },
  // de que lado o celular está deitado, para a palavra aparecer de pé para o time
  giro() {
    const { lado, pe } = SENSOR.ultimo;
    if (innerWidth > innerHeight || Math.abs(pe) > Math.abs(lado)) return 0;
    return lado > 0 ? -90 : 90;
  },
  monta(area, carta, j) {
    const { inclina, giro } = j.extra,
      ps = carta.p.split(' '),
      maior = Math.max(...ps.map((p) => p.length), 4);
    if (j.modo == 'vivo') LIDER.carta(`1~s~${encodeURIComponent(carta.p)}`);
    area.innerHTML = `<div class="testa"><div class="gira${giro ? ' deitado' : ''}" style="--g:${giro}deg"><div class="pal" style="--n:${maior};--l:${ps.length}">${esc(carta.p)}</div></div></div>${inclina ? '' : `<div class="linha">${botaoPular(j.opc)}<button class="bt ok" data-a="ok">Acertou</button></div>`}`;
    if (!inclina || SENSOR.aoMudar) return;
    let pronto = true;
    SENSOR.aoMudar = ({ face }) => {
      if (Math.abs(face) < 0.4) pronto = true;
      if (!pronto || pausado || Math.abs(face) < 0.68) return;
      pronto = false;
      const acertou = face < 0 == (j.opc.gesto != 'teto');
      if (!acertou && j.opc.pular === false) return;
      acertou ? j.acertou() : j.pula();
      vibra(acertou ? 120 : 40);
      const aviso = document.createElement('div');
      aviso.className = 'clarao ' + (acertou ? 'bom' : 'passou');
      aviso.innerHTML = `<span style="rotate:${giro}deg">${acertou ? 'Acertou!' : 'Pulou'}</span>`;
      area.append(aviso);
      setTimeout(() => aviso.remove(), 900);
    };
  },
  encerra: () => SENSOR.para(),
});
