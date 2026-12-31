// js/nucleo/menu.js — menu principal, partidas salvas, nova partida, minigames avulsos, opções e pausa.
const MENU = {
  abre() {
    interrompe();
    G = null;
    M.pausa = false;
    M.casas.forEach((c) => M.setTipo(c.i, c.base));
    M.setHora(0);
    M.criaPeoes(BICHOS.map((b, i) => ({ bicho: b[0], cor: b[2], casa: i * 2 + 16 })));
    M.poeTrofeu(20);
    M.foco.titulo();
    M.snap();
    som.musica(true);
    if (SALA.host) LIDER.espera();
    return this.principal();
  },
  logo(v) {
    $('#logo').hidden = !v;
  },
  async principal() {
    for (;;) {
      this.logo(true);
      const u = SALVOS.ultimo(),
        n = SALVOS.todos().filter(Boolean).length,
        op = (v, ic, t, c = '') => `<button class="op ${c}" data-v="${v}"><i>${I[ic]}</i>${t}</button>`;
      // criar e entrar lado a lado, no mesmo formato dos outros botões
      const v = await pergunta(
        `${u ? `<button class="bt" data-v="continuar">Continuar<small>Rodada ${u.s.G.rodada} de ${u.s.G.total}</small></button>` : ''}<div class="ops">${op('novo', 'dado', 'Novo jogo', 'novo')}${op('entrar', 'qr', 'Entrar', 'entra')}${op('minigames', 'jogar', 'Minigames')}${op('salvos', 'salvo', `Salvos (${n})`)}${op('opcoes', 'opcoes', 'Opções')}${op('ajuda', 'ajuda', 'Como jogar')}</div>`,
      );
      if (v == 'continuar') {
        this.logo(false);
        if (await this.retoma(u.s)) return;
        continue;
      }
      this.logo(false);
      if (await this[v]()) return;
    }
  },

  // partida salva: com vários celulares, eles precisam entrar de novo antes
  async retoma(s) {
    if (s.G.modo == 'varios') {
      const times = () => s.G.times.map((t) => ({ bicho: t.bicho, nomes: t.jogadores || [] }));
      if (!(await VIVO.sala({ times, botao: 'Continuar a partida' }))) return false;
    } else if (SALA.host) SALA.fecha();
    continuaPartida(s);
    return true;
  },
  // prepara o modo escolhido: abre a sala de espera, ou fecha a que sobrou. Devolve false se desistiram.
  async prontos(modo, ids) {
    if (modo == 'varios') return VIVO.sala({ times: () => ids.map((b) => ({ bicho: b, nomes: JOGADORES.de(b) })), novo: true, botao: 'Começar' });
    if (SALA.host) SALA.fecha();
    return true;
  },

  // cada página devolve true quando sai do menu para jogar
  async novo() {
    const modo = await pergunta(
      `${cabeca('Como vão jogar?')}<div class="itens">${MODOS_DE_JOGO.map(([v, nome, desc, ic], i) => `<button class="item" data-v="${v}"><span class="ic" style="--k:${['#ff5d73', '#1593d2'][i]}">${I[ic]}</span><span><b>${nome}</b><small>${desc}</small></span></button>`).join('')}</div>`,
    );
    if (modo == 'sair') {
      if (SALA.host) SALA.fecha();
      return;
    }
    const varios = modo == 'varios';
    const c = { times: ['capivara', 'tucano'], rodadas: 6, ...guarda.le('bafafaNova', {}) },
      todos = MINIGAMES.lista.map((m) => m.id);
    // minigame que ainda não existia na última vez já entra ligado
    const conhecidos = c.conhecidos || ['desenho', 'tabu', 'mimica'];
    c.minigames = todos.filter((k) => !c.minigames || c.minigames.includes(k) || !conhecidos.includes(k));
    c.conhecidos = todos;
    if (!c.minigames.length) c.minigames = todos;
    for (;;) {
      const [k, x] = (
        await pergunta(
          `${cabeca(varios ? 'Criar sala' : 'Novo jogo', `<button data-v="ajustes" aria-label="Ajustes da partida">${I.engrenagem}</button>`)}${escolheTimes(c.times)}${JOGADORES.html(c.times)}${varios ? '<p class="nota">Se preferir, deixe em branco: cada um escreve o próprio nome no celular.</p>' : ''}${JOGADORES.botao(c.times, 2, varios ? 'Criar sala' : 'Começar', varios)}`,
          'novo',
        )
      ).split(':');
      if (k == 'sair') return this.novo();
      if (k == 'time')
        c.times = alterna(
          c.times,
          x,
          BICHOS.map((b) => b[0]),
        );
      if (k == 'ajustes') await this.ajustes(c, todos, modo);
      guarda.poe('bafafaNova', c);
      if (k == 'ir') {
        let e = SALVOS.livre();
        if (e < 0) {
          e = await this.substitui();
          if (e < 0) continue;
        }
        if (!(await this.prontos(modo, c.times))) continue;
        if (!varios) await this.pedeSensor(MINIGAMES.doModo(modo).filter((m) => c.minigames.includes(m.id)));
        comecaPartida({ ...c, modo }, e);
        return true;
      }
    }
  },
  // aberto pela engrenagem de "Novo jogo"; altera "c" e sempre deixa pelo menos um minigame ligado
  async ajustes(c, todos, modo) {
    const R = [
      [4, '4'],
      [6, '6'],
      [10, '10'],
    ];
    const pode = MINIGAMES.doModo(modo);
    for (;;) {
      const ligados = pode.filter((m) => c.minigames.includes(m.id)).length;
      const chaves = MINIGAMES.lista
        .map((m) => {
          // a escolha dos que pedem sala fica guardada para quando houver uma
          if (!pode.includes(m)) return `<div class="item"><span class="ic" style="--k:${m.cor}">${I[m.icone] || I.jogar}</span><span><b>${m.nome}</b><small>Só criando uma sala</small></span></div>`;
          const on = c.minigames.includes(m.id);
          return `<div class="item"><button class="liga" data-v="mini:${m.id}" role="switch" aria-checked="${on}" ${on && ligados == 1 ? 'disabled' : ''}><span class="ic" style="--k:${m.cor}">${I[m.icone] || I.jogar}</span><b>${m.nome}</b><i class="chave"></i></button><button class="eng" data-v="opc:${m.id}" aria-label="Ajustes de ${m.nome}">${I.sliders}</button></div>`;
        })
        .join('');
      const [k, x] = (
        await pergunta(
          `${cabeca('Ajustes')}${seg('Rodadas', 'rodadas', R, c.rodadas)}<h3>Minigames</h3><div class="itens">${chaves}</div>`,
          'ajustes',
        )
      ).split(':');
      if (k == 'sair') return;
      if (k == 'rodadas') c.rodadas = R[x][0];
      if (k == 'mini') c.minigames = alterna(c.minigames, x, todos);
      if (k == 'opc') await this.ajustesDoMinigame(MINIGAMES.pega(x));
      guarda.poe('bafafaNova', c);
    }
  },
  // mesmos ajustes da tela avulsa, sem os que só fazem sentido fora do tabuleiro
  async ajustesDoMinigame(m) {
    for (;;) {
      const [k, x] = (await pergunta(`${cabeca(m.nome)}${AJUSTES.html(m, true)}`, 'opc-' + m.id)).split(':');
      if (k == 'sair') return;
      AJUSTES.muda(m, k.slice(2), x);
    }
  },
  cartaoSalvo(s, i, acoes) {
    if (!s) return `<div class="salvo vazio">Espaço ${i + 1} vazio</div>`;
    const g = s.G,
      d = new Date(s.quando).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    return `<div class="salvo"><div class="info"><div class="caras">${g.times.map((t) => foto(t)).join('')}</div><b>Rodada ${g.rodada} de ${g.total}</b>${d}</div>${acoes}</div>`;
  },
  async substitui() {
    const v = await pergunta(
      `${cabeca('Espaços cheios')}<p class="nota">Qual partida o novo jogo deve substituir? Ela será apagada.</p>${SALVOS.todos()
        .map((s, i) => this.cartaoSalvo(s, i, `<button class="mini mal" data-v="${i}">Substituir</button>`))
        .join('')}`,
    );
    return v == 'sair' ? -1 : +v;
  },
  async salvos() {
    let apagar = -1;
    for (;;) {
      const v = await pergunta(
          `${cabeca('Partidas salvas')}${SALVOS.todos()
            .map((s, i) =>
              this.cartaoSalvo(
                s,
                i,
                apagar == i
                  ? `<button class="mini mal" data-v="sim:${i}">Apagar mesmo</button><button class="mini" data-v="nao">Não</button>`
                  : `<button class="mini mal ic" data-v="apaga:${i}" aria-label="Apagar partida ${i + 1}">${I.lixo}</button><button class="mini vai" data-v="joga:${i}">Jogar</button>`,
              ),
            )
            .join('')}<p class="nota">O jogo salva sozinho no começo de cada turno, só neste navegador.</p>`,
          'salvos',
        ),
        [k, x] = v.split(':');
      if (k == 'sair') return;
      if (k == 'nao') apagar = -1;
      if (k == 'apaga') apagar = +x;
      if (k == 'sim') {
        SALVOS.apaga(+x);
        apagar = -1;
      }
      if (k == 'joga') {
        const s = SALVOS.le(+x);
        if (s && (await this.retoma(s))) return true;
      }
    }
  },
  async opcoes() {
    for (;;) {
      const [k, x] = (
        await pergunta(
          `${cabeca('Opções')}${OPCOES.html()}${SENSOR.estado == 'pedir' ? '<button class="bt clar" data-v="inclinar">Permitir inclinação</button>' : ''}<p class="nota">Se as animações travarem, use os gráficos no Leve.</p>`,
          'opcoes',
        )
      ).split(':');
      if (k == 'sair') return;
      if (k == 'inclinar') await SENSOR.pede();
      OPCOES.troca(k.slice(3), x);
    }
  },
  // este aparelho vira o celular de um jogador (veja vivo.js); a tela dele fica por cima do menu
  async entrar() {
    await VIVO.entrar();
  },
  async ajuda() {
    await pergunta(
      `${cabeca('Como jogar')}<ul class="ajuda"><li>Formem de 2 a 4 times, com 2 ou mais pessoas cada. </li><li>Vocês podem usar <b>um aparelho só</b>, que passa de mão em mão, ou um <b>host</b>, que fica na mesa, com o celular de cada jogador.</li><li>Escreva os nomes de cada time ao começar. A cada rodada o jogo escolhe um líder diferente: é ele quem rola o dado, escolhe o caminho e conduz o minigame.</li><li>Na sua vez, role o dado e ande pela ilha. A casa onde parar dá ou tira alguma coisa.</li><li>Nas bifurcações, escolham o caminho. Atalhos têm mais armadilhas, e o mapa mostra o que cada casa faz.</li><li>Ao passar pelo troféu, dá para comprá-lo por ${REGRAS.precoTrofeu} moedas. Ele muda de lugar em seguida.</li><li>No fim da rodada, todos os times disputam um minigame que vale moedas.</li><li>As ${REGRAS.rodadasDobradas} últimas rodadas valem o dobro.</li><li>Vence quem tiver mais troféus. Moedas desempatam.</li></ul><h3>Sinais da mímica</h3><ul class="ajuda"><li><b>Dedos no ar:</b> número de palavras.</li><li><b>Dedos no antebraço:</b> qual sílaba.</li><li><b>Puxar a orelha:</b> soa como.</li><li><b>Mãos se afastando ou se juntando:</b> palavra mais longa ou mais curta.</li><li><b>Tocar o nariz e apontar:</b> acertou.</li></ul>`,
    );
  },

  // oferece a inclinação uma vez; recusou, os minigames usam botões
  async pedeSensor(ms) {
    if (SENSOR.estado != 'pedir' || guarda.le('bafafaSemInclinar', false) || !ms.some((m) => m.sensor)) return;
    const v = await pergunta(
      '<h2>Usar a inclinação?</h2><p class="nota">No Na testa, o líder pode inclinar o celular para marcar acerto ou pular. Ao permitir, a página recarrega e volta ao menu.</p><button class="bt" data-v="sim">Permitir</button><button class="bt clar" data-v="nao">Jogar com botões</button>',
    );
    if (v == 'sim') await SENSOR.pede();
    else guarda.poe('bafafaSemInclinar', true);
  },

  // ---------- minigames avulsos ----------
  async minigames() {
    for (;;) {
      const v = await pergunta(
        `${cabeca('Minigames')}<div class="itens">${MINIGAMES.lista.map((m) => `<button class="item" data-v="${m.id}"><span class="ic" style="--k:${m.cor}">${I[m.icone] || I.jogar}</span><span><b>${m.nome}</b><small>${m.resumo}${m.soSala ? ' Precisa criar sala.' : ''}</small></span></button>`).join('')}</div>`,
      );
      if (v == 'sair') return;
      if (await this.avulso(MINIGAMES.pega(v))) return true;
    }
  },
  async avulso(m) {
    const c = { times: guarda.le('bafafaAvulsoTimes', ['capivara', 'tucano']), modo: m.soSala ? 'varios' : guarda.le('bafafaAvulsoModo', 'um') };
    for (;;) {
      const varios = c.modo == 'varios';
      const [k, x] = (
        await pergunta(
          `${cabeca(m.nome)}${m.soSala ? '<p class="nota">Este minigame precisa de uma sala: este aparelho vira o host, e os líderes veem o mapa no próprio celular.</p>' : escolhas('Como vão jogar?', 'modo', MODOS_DE_JOGO, c.modo)}${escolheTimes(c.times)}${JOGADORES.html(c.times)}${AJUSTES.html(m)}${JOGADORES.botao(c.times, m.minTimes || 1, varios ? 'Criar sala' : 'Jogar', varios)}`,
          'avulso',
        )
      ).split(':');
      if (k == 'sair') return;
      if (k == 'time')
        c.times = alterna(
          c.times,
          x,
          BICHOS.map((b) => b[0]),
        );
      if (k == 'modo') c.modo = MODOS_DE_JOGO[x][0];
      if (k.startsWith('o-')) AJUSTES.muda(m, k.slice(2), x);
      guarda.poe('bafafaAvulsoTimes', c.times);
      if (!m.soSala) guarda.poe('bafafaAvulsoModo', c.modo);
      if (k == 'ir') {
        if (!(await this.prontos(c.modo, c.times))) continue;
        if (!varios) await this.pedeSensor([m]);
        this.jogaAvulso(m, { ...c, opc: { ...AJUSTES.valores(m), cruzado: varios && 'vivo' } });
        return true;
      }
    }
  },
  async jogaAvulso(m, c) {
    const usadas = [],
      meta = c.opc.meta;
    som.musica(false);
    await fecha();
    M.pausa = true;
    let primeira = true,
      inicio = 0;
    try {
      for (;;) {
        const times = novosTimes(c.times),
          tot = times.map(() => 0);
        if (primeira) {
          const p = MINIGAMES.apresenta(m, m.duelo
              ? meta > 1
                ? `Ganha a disputa quem vencer ${meta} partidas.`
                : ''
              : `Vence quem chegar a ${MINIGAMES.conta(m, meta)}. Todos jogam o mesmo número de vezes, e empate tem rodada extra.`);
          abre();
          await p;
          primeira = false;
        }
        let mx = 0;
        for (;;) {
          times.forEach((t) => (t.lider = inicio)); // um líder diferente a cada rodada
          const p = await MINIGAMES.rodada(m, times, c.opc, usadas, inicio++);
          p.forEach((x, i) => (tot[i] += x));
          mx = Math.max(...tot);
          // no duelo os aliados vencem juntos, então não há desempate
          const empate = mx >= meta && !m.duelo && tot.filter((x) => x == mx).length > 1;
          if (mx >= meta && !empate) break;
          await MINIGAMES.placar(
            m,
            times,
            tot,
            () => '',
            `<p class="txt">${empate ? 'Empate! Mais uma rodada para decidir.' : `Vence quem chegar a ${MINIGAMES.conta(m, meta)}.`}</p><button class="bt clar" data-v="1">Próxima rodada</button>`,
          );
        }
        som.fanfarra();
        const v = await MINIGAMES.placar(
          m,
          times,
          tot,
          () => '',
          `<p class="txt"><b>${times
            .filter((_, i) => tot[i] == mx)
            .map((t) => t.nome)
            .join(' e ')} venceram!</b></p><button class="bt clar" data-v="de novo">Jogar de novo</button><button class="bt sol" data-v="menu">Voltar ao menu</button>`,
        );
        if (v == 'menu') break;
      }
    } catch (e) {
      console.error(e);
      mostra(
        m.cor,
        `<div class="mg c"><h2>${m.nome} travou</h2><button class="bt clar" data-v="1">Voltar ao menu</button></div>`,
      );
      await clica();
    }
    await fecha();
    this.abre();
    await abre();
  },

  // ---------- pausa ----------
  pausar() {
    if (pausado) return;
    pausado = true;
    const antes = M.pausado;
    M.pausa = true;
    let sair = false;
    const naPartida = !!G;
    const pinta = () => {
      modal.hidden = false;
      modal.innerHTML = `<div class="cx" role="dialog" aria-label="Pausa"><h2>${sair ? 'Sair para o menu?' : 'Pausa'}</h2>${sair ? `<p class="nota">${!naPartida ? 'Os pontos deste minigame serão perdidos.' : G.rodada > G.total ? 'Esta partida já terminou.' : G.fase == 'mini' ? 'A partida fica salva. Ao voltar, este minigame recomeça.' : 'A partida fica salva. Ao voltar, o turno atual recomeça.'}</p><button class="bt" data-v="sim">Sair</button><button class="bt clar" data-v="nao">Ficar</button>` : `${OPCOES.html()}<button class="bt" data-v="segue">Continuar</button>${SALA.host ? `<button class="bt clar" data-v="celulares">Celulares na partida (${SALA.vivos().length})</button>` : ''}<button class="bt clar" data-v="sair">Sair para o menu</button>`}</div>`;
    };
    pinta();
    modal.onclick = (e) => {
      const b = e.target.closest('[data-v]');
      if (!b) return;
      som.toque();
      const [k, x] = b.dataset.v.split(':');
      if (k == 'sair' || k == 'nao') {
        sair = k == 'sair';
        return pinta();
      }
      if (k == 'celulares') return void VIVO.sala({ jogo: true }).then(() => pausado && pinta());
      if (k.startsWith('op-')) {
        OPCOES.troca(k.slice(3), x);
        return pinta();
      }
      modal.hidden = true;
      modal.onclick = null;
      pausado = false;
      M.pausa = antes;
      if (k == 'sim') {
        cortina.classList.remove('on');
        this.abre();
      }
    };
  },
};
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-pausa]')) MENU.pausar();
});
document.querySelector('#barra [data-pausa]').innerHTML = I.pausa;
