// minigames/agente/jogo.js — Agente secreto: dois lados disputam o mesmo quadro de 25 palavras.
//
// Quem começa (lado A) tem 9 palavras e o outro (lado B) tem 8; há 7 civis e 1 assassino. O líder diz uma palavra e um
// número, e o time dele tem até número + 1 tentativas. Errou, passa a vez. Vence quem descobrir todas as suas palavras,
// mesmo na vez do rival; quem toca no assassino perde na hora.
// Os líderes dos dois lados ficam juntos e dividem o mesmo mapa. Com 3 ou 4 times, eles formam duas alianças, que mudam
// a cada partida; dentro da aliança, os líderes se revezam nas pistas.
const AGENTE = { alvos: [9, 8], civis: 7, assassinos: 1 };
AGENTE.total = AGENTE.alvos[0] + AGENTE.alvos[1] + AGENTE.civis + AGENTE.assassinos;

MINIGAMES.registra({
  id: 'agente',
  nome: 'Agente secreto',
  cor: '#cc5f00',
  icone: 'agente',
  resumo: 'Dois lados, um quadro só. Com uma palavra, o líder leva o time até os agentes dele.',
  regras: [
    'Os líderes sentam juntos e só eles veem o mapa: as palavras de cada lado, os civis e o assassino.',
    'Na sua vez, o líder diz uma palavra e um número. Por exemplo: “mar, 2”.',
    'O time tenta pelo menos uma vez e pode ir até uma tentativa a mais que o número.',
    'Civil ou palavra do rival passa a vez. Quem tocar no assassino perde na hora.',
    'Vence o lado que descobrir primeiro todas as suas palavras.',
  ],
  unidade: ['vitória', 'vitórias'],
  minTimes: 2,
  soSala: true, // passar o mapa de mão em mão num celular só não ficou prático
  sem: ['desafio'],
  opcoes: [
    {
      id: 'tempo',
      nome: 'Ampulheta',
      valores: [
        [0, 'Sem'],
        ['60', '1 min'],
        ['120', '2 min'],
        ['180', '3 min'],
      ],
      padrao: 0,
    },
    {
      id: 'meta',
      nome: 'Vitórias para vencer',
      valores: [
        [1, '1'],
        [2, '2'],
        [3, '3'],
      ],
      padrao: 1,
      soAvulso: true,
    },
  ],
  cartas: PALAVRAS.agente,
  quantas: () => AGENTE.total,
  // sorteia o mapa: uma letra por palavra (A e B são os lados, N civil, X assassino)
  arruma(palavras) {
    const l = [...'A'.repeat(AGENTE.alvos[0]), ...'B'.repeat(AGENTE.alvos[1]), ...'N'.repeat(AGENTE.civis), ...'X'.repeat(AGENTE.assassinos)];
    for (let i = l.length - 1; i > 0; i--) {
      const k = Math.floor(Math.random() * (i + 1));
      [l[i], l[k]] = [l[k], l[i]];
    }
    return { palavras, chave: l.join('') };
  },

  // divide os times em dois lados (índices de "times"); k muda as alianças de uma partida para outra
  lados(n, k) {
    if (n == 2) return [[0], [1]];
    if (n == 3) return [[k % 3], [0, 1, 2].filter((i) => i != k % 3)];
    const par = 1 + (k % 3);
    return [[0, par], [1, 2, 3].filter((i) => i != par)];
  },

  async duelo(times, opc, usadas, inicio) {
    const k = times[0].duelos ?? inicio;
    times.forEach((t) => (t.duelos = k + 1));
    // o lado que começa é sorteado e é sempre o A, que tem uma palavra a mais
    const grupos = this.lados(times.length, k);
    if (Math.random() < 0.5) grupos.reverse();
    const lados = grupos.map((ids) => ({ ids, times: ids.map((i) => times[i]), pistas: k })),
      nomeDe = (v) => lados[v].times.map((t) => t.nome).join(' e '),
      corDe = (v) => lados[v].times[0].cor,
      nomeLider = (t) => liderDe(t) || `líder ${t.nome}`,
      lideres = times.map(nomeLider).join(', ').replace(/, ([^,]*)$/, ' e $1');

    if (opc.cruzado === 'vivo') await LIDER.escolhe(this, times);
    let modo = CRUZADO.modo(opc);
    const semUrl = !modo && opc.cruzado === 'qr';

    mostra(
      this.cor,
      `<div class="mg c"><h2>${times.length > 2 ? 'Alianças' : 'Os lados'}</h2><div class="lados">${lados
        .map(
          (l, v) =>
            `<div style="--c:${corDe(v)}"><div class="caras">${l.times.map((t) => foto(t)).join('')}</div><b>${nomeDe(v)}</b><small>${AGENTE.alvos[v]} palavras${v ? '' : ', começa'}</small>${l.times.map((t) => (liderDe(t) ? `<span>Líder: ${esc(liderDe(t))}</span>` : '')).join('')}</div>`,
        )
        .join(
          '',
        )}</div><p class="txt">Os líderes sentam juntos, de frente para os times.</p>${semUrl ? '<div class="aviso">QR sem endereço do cartão. Informe-o em Opções. Jogando com um celular só.</div>' : ''}<button class="bt clar" data-v="1">Tudo pronto</button></div>`,
    );
    await clica();

    const { palavras, chave } = MINIGAMES.tira(this, opc, usadas),
      mapa = { palavras, chave, times: lados.map((l) => l.times) },
      abertas = new Set(),
      segredo = CRUZADO.agente(mapa),
      faltam = (v) => [...chave].filter((c, i) => c == 'AB'[v] && !abertas.has(i)).length,
      venceu = () => [0, 1].find((v) => !faltam(v)) ?? -1,
      mandaMapa = () => {
        LIDER.carta(CRUZADO.payload(segredo), { abertas: [...abertas] });
        LIDER.inicio();
      };
    let vez = 0,
      penal = false,
      aviso = '',
      relogio = null,
      ganhou = -1,
      motivo = '';

    // ---- ampulheta opcional: avisa, e na hora do time passa a vez de quem já tentou uma palavra ----
    const vira = () => {
      relogio?.para();
      relogio = null;
      if (+opc.tempo) relogio = ampulheta(+opc.tempo);
    };
    const toque = () => (relogio ? Promise.race([clica(), relogio.acabou]) : clica());

    // ---- telas ----
    const topo = () =>
      `<div class="placar2">${[0, 1].map((v) => `<div class="${v == vez ? 'vez' : ''}" style="--c:${corDe(v)}">${CRUZADO.SIMBOLO[v]}${lados[v].times.map((t) => foto(t)).join('')}<b aria-label="Faltam ${faltam(v)} palavras">${faltam(v)}</b></div>`).join('')}${relogio ? `<b class="seg-num" data-seg role="timer">${relogio.s}</b>` : ''}</div>`;
    const quadro = (html) => mostra('#17324a', `<div class="mg ag">${topo()}${html}</div>`);
    // o mapa inteiro só aparece para os líderes; na mesa, só o que já foi aberto
    const grade = (op) => CRUZADO.gradeAgente(mapa, abertas, op);
    const pegaAviso = () => {
      const a = aviso;
      aviso = '';
      return a ? `<div class="aviso">${a}</div>` : '';
    };
    const mostraQR = async () => {
      mostra(
        '#17324a',
        `<div class="mg"><div class="topo"><span>Só os líderes olham</span></div><p class="txt">${esc(lideres)}: abram a câmera do celular e leiam o mesmo QR. Ele vale a partida inteira.</p>${CRUZADO.caixa(segredo)}<button class="bt sol" data-v="1">Os líderes já leram</button></div>`,
      );
      CRUZADO.liga(tela);
      await clica();
    };
    const botaoMapa = () =>
      modo ? `<button class="bt clar" data-v="mapa">${modo == 'vivo' ? 'Reenviar o mapa' : 'QR dos líderes'}</button>` : '';
    const reveMapa = async () => {
      if (modo == 'qr') return mostraQR();
      if (LIDER.reenvia()) return vibra(20);
      modo = '';
      aviso = 'O celular dos líderes caiu. Na próxima pista, passem o host para eles.';
    };
    const abrePalavra = (i) => {
      abertas.add(i);
      if (modo == 'vivo') LIDER.estado({ abertas: [...abertas] });
      return chave[i];
    };

    // ---- pista inválida do rival: o líder da vez pode cobrir uma palavra sua antes da pista ----
    const cobre = async (lider) => {
      for (;;) {
        quadro(
          `<div class="aviso">A pista do rival não valeu. <b>${esc(lider)}</b> pode cobrir uma palavra do próprio lado.</div>${pegaAviso()}${grade({ mapa: !modo, toca: true })}<button class="bt clar" data-v="nao">Não cobrir</button>`,
        );
        const v = await clica();
        if (v == 'nao') return;
        const i = +v.slice(1);
        if (chave[i] != 'AB'[vez]) {
          som.errado();
          aviso = 'Essa palavra não é do seu lado. Escolha outra.';
          continue;
        }
        abrePalavra(i);
        som.certo();
        return;
      }
    };
    // ---- o líder diz a palavra em voz alta e marca aqui o número ----
    const pista = async (lider) => {
      vira();
      for (;;) {
        const n = Array.from({ length: faltam(vez) }, (_, i) => i + 1);
        quadro(
          `${pegaAviso()}<p class="txt"><b>${esc(lider)}</b>, diga uma palavra só e toque em quantas ela liga.</p>${grade({ mapa: !modo })}<div class="nums2">${n.map((x) => `<button class="bt sol" data-v="${x}">${x}</button>`).join('')}<button class="bt clar" data-v="0" aria-label="Zero: nenhuma palavra">0</button><button class="bt clar" data-v="-1" aria-label="Ilimitado">∞</button></div>${botaoMapa()}`,
        );
        const v = await toque();
        if (v == 'tempo') {
          relogio = null;
          aviso = 'O tempo acabou! Dê uma pista para uma palavra só.';
        } else if (v == 'mapa') await reveMapa();
        else return +v;
      }
    };
    // ---- o time escolhe; a escolha só vale depois de confirmada. Devolve true se a pista foi inválida ----
    const palpites = async (n) => {
      const limite = n > 0 ? n + 1 : Infinity; // zero e ilimitado não têm limite
      let feitos = 0,
        sel = -1,
        ultima = false,
        anula = false;
      vira();
      const fim = () => {
        relogio?.para();
        relogio = null;
      };
      for (;;) {
        const resta = limite - feitos,
          conta = resta == Infinity ? 'Tentativas à vontade' : resta == 1 ? 'Resta 1 tentativa' : `Até ${resta} tentativas`;
        quadro(
          `${pegaAviso()}<p class="txt"><b>${nomeDe(vez)}</b>, pista de <b>${n < 0 ? '∞' : n}</b>. ${conta}${feitos ? '.' : ', pelo menos uma.'}</p>${grade({ toca: true, sel })}${sel >= 0 ? `<button class="bt ok" data-v="abre">Confirmar: ${esc(palavras[sel])}</button>` : `<button class="bt sol" data-v="para" ${feitos ? '' : 'disabled'}>${feitos ? 'Parar e passar a vez' : 'Toquem em uma palavra'}</button>`}<div class="linha"><button class="bt clar" data-v="invalida">${anula ? 'Anular mesmo?' : 'Pista inválida'}</button>${botaoMapa()}</div>`,
        );
        const v = await toque();
        if (v != 'invalida') anula = false;
        if (v == 'tempo') {
          relogio = null;
          if (feitos) {
            aviso = 'O tempo acabou e a vez passou.';
            return false;
          }
          ultima = true;
          aviso = 'O tempo acabou! Escolham uma palavra agora.';
        } else if (v == 'mapa') await reveMapa();
        else if (v == 'para') {
          fim();
          return false;
        } else if (v == 'invalida') {
          if (anula) {
            fim();
            return true;
          }
          anula = true;
        } else if (v[0] == 'p') sel = sel == +v.slice(1) ? -1 : +v.slice(1);
        else if (v == 'abre') {
          const p = `“${esc(palavras[sel])}”`,
            tipo = abrePalavra(sel);
          sel = -1;
          feitos++;
          if (tipo == 'X') {
            fim();
            som.boom();
            vibra(400);
            ganhou = 1 - vez;
            motivo = `${nomeDe(vez)} encontraram o assassino.`;
            return false;
          }
          const w = venceu();
          if (tipo == 'AB'[vez]) som.certo();
          else {
            som.errado();
            vibra(120);
          }
          if (w >= 0) {
            fim();
            ganhou = w;
            motivo = w == vez ? 'Todas as palavras descobertas.' : 'O rival descobriu a última palavra que faltava.';
            return false;
          }
          if (tipo != 'AB'[vez]) {
            fim();
            aviso = tipo == 'N' ? `${p} era um civil. A vez passou.` : `${p} era do outro lado. A vez passou.`;
            return false;
          }
          if (ultima || feitos >= limite) {
            fim();
            aviso = `${p} era de vocês! Acabaram as tentativas.`;
            return false;
          }
          aviso = `${p} era de vocês!`;
        }
      }
    };

    // ---- a partida ----
    const solta = () => {
      if (opc.cruzado === 'vivo') LIDER.espera();
      acorda(false);
    };
    aoSair.add(solta);
    acorda(true);
    if (modo == 'vivo') mandaMapa();
    if (modo == 'qr') await mostraQR();
    while (ganhou < 0) {
      const l = lados[vez],
        lider = nomeLider(l.times[l.pistas++ % l.times.length]);
      if (modo == 'vivo' && !LIDER.ativo) {
        if (await LIDER.escolhe(this, times)) mandaMapa();
        else modo = '';
      }
      if (!modo) {
        mostra(
          corDe(vez),
          `<div class="mg c">${pegaAviso()}<div class="caras">${l.times.map((t) => foto(t)).join('')}</div><h2>${nomeDe(vez)}</h2><p class="lid">Dá a pista<b>${esc(lider)}</b></p><p class="txt">Passem o celular para os líderes: ${esc(lideres)}. Os outros não olham.</p><button class="bt clar" data-v="1">Somos os líderes</button></div>`,
        );
        await clica();
      }
      if (penal) {
        penal = false;
        await cobre(lider);
        ganhou = venceu();
        if (ganhou >= 0) {
          motivo = 'A última palavra foi coberta pela pista inválida do rival.';
          break;
        }
      }
      const n = await pista(lider);
      if (!modo) aviso = 'Devolvam o celular aos times.';
      penal = await palpites(n);
      if (penal) aviso = 'Pista inválida. A vez passou.';
      if (ganhou < 0) vez = 1 - vez;
    }
    aoSair.delete(solta);
    solta();

    som.fanfarra();
    vez = ganhou;
    quadro(
      `<div class="fimvez"><div><h2>${nomeDe(ganhou)} venceram!</h2><p>${motivo}</p></div></div>${grade({ mapa: true })}<button class="bt clar" data-v="1">Continuar</button>`,
    );
    await pausa(600); // o último toque da partida não pode já fechar esta tela
    await clica();
    return times.map((_, i) => (lados[ganhou].ids.includes(i) ? 1 : 0));
  },
});
