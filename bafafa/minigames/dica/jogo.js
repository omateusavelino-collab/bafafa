// minigames/dica/jogo.js — Dica única: o time escreve dicas no celular, as repetidas são anuladas e o líder adivinha.
const DICA = {
  max: 18, // letras por dica
  acerto: 3, // pontos
  norma: (t) =>
    String(t)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ''),
  // compara sem acento, maiúscula nem plural
  raiz(t) {
    const n = this.norma(t);
    if (n.length < 4) return n;
    return n.replace(/(oes|aes)$/, 'ao').replace(/s$/, '');
  },
  // por que a palavra não vale, ou ''
  problema(txt, palavra) {
    const a = this.raiz(txt),
      b = this.raiz(palavra);
    if (!a) return 'Escreva uma palavra.';
    if (/\s/.test(txt)) return 'Uma palavra só, sem espaço.';
    if (a == b || (b.length > 2 && a.includes(b)) || (a.length > 2 && b.includes(a))) return 'Não vale a própria palavra nem um pedaço dela.';
    return '';
  },
  // dicas = [{txt, de}], bloqueios = [{txt, de}]. Marca em cada dica por que foi anulada.
  confere(dicas, bloqueios) {
    return dicas.map((d) => {
      const r = this.raiz(d.txt),
        rival = bloqueios.find((x) => this.raiz(x.txt) == r);
      return { ...d, nula: rival ? `bloqueada por ${rival.de}` : dicas.some((x) => x !== d && this.raiz(x.txt) == r) ? 'repetida' : '' };
    });
  },
};
MINIGAMES.registra({
  id: 'dica',
  nome: 'Dica única',
  cor: '#c2368f',
  icone: 'lampada',
  soSala: true,
  minTimes: 1,
  resumo: 'Cada um escreve uma dica no celular. As repetidas somem, e o líder adivinha.',
  regras: [
    'O líder da rodada adivinha: é o único que não vê a palavra.',
    'O resto do time escreve dicas em segredo, uma palavra cada, sem combinar.',
    'Dicas iguais são anuladas. Cada time rival também escreve uma palavra: se ela for igual a uma dica, a dica cai.',
    `Com as dicas que sobraram, o líder tem uma chance. Cada acerto vale ${DICA.acerto} pontos.`,
  ],
  unidade: ['ponto', 'pontos'],
  desafios: ['Dicas com no máximo 6 letras', 'Nenhuma dica pode ser adjetivo', 'Nenhuma dica pode ser verbo'],
  opcoes: [
    {
      id: 'tempo',
      nome: 'Tempo para escrever',
      valores: [
        [30, '30s'],
        [45, '45s'],
        [60, '60s'],
        [90, '90s'],
      ],
      padrao: 60,
    },
    {
      id: 'meta',
      nome: 'Pontos para vencer',
      valores: [
        [9, '9'],
        [15, '15'],
        [21, '21'],
      ],
      padrao: 9,
      soAvulso: true,
    },
    {
      id: 'palavras',
      nome: 'Palavras por vez',
      valores: [
        [1, '1'],
        [2, '2'],
        [3, '3'],
      ],
      padrao: 2,
    },
    {
      id: 'bloqueio',
      nome: 'Rivais bloqueiam',
      valores: [
        [true, 'Sim'],
        [false, 'Não'],
      ],
      padrao: true,
    },
  ],
  cartas: PALAVRAS.dica,

  async turno(t, opc, usadas, times) {
    const { extra, praga, desafio } = MINIGAMES.gasta(this, t, opc),
      nome = liderDe(t);
    LIDER.espera(`${this.nome}. Vez de ${t.nome}`);
    // sem nomes no time, quem vai adivinhar se apresenta no próprio celular
    const apresentou = nome ? '' : await LIDER.pede(this, t);
    const mesa = {
      t,
      opc,
      desafio,
      praga,
      rivais: times.filter((x) => x != t),
      lider: () => (nome ? LIDER.acha(t) : apresentou),
      quem: nome ? `<b>${esc(nome)}</b>` : 'O líder',
    };
    mostra(
      t.cor,
      `<div class="mg c">${foto(t, 'g')}<h2>${t.nome}</h2>${nome ? `<p class="lid">Quem adivinha<b>${esc(nome)}</b></p>` : ''}<p class="txt">${mesa.quem} adivinha e não olha os celulares dos outros. O resto do time escreve as dicas.</p>${praga}<button class="bt clar" data-v="1">Começar</button></div>`,
    );
    await clica();
    let soma = 0;
    for (let n = 1; n <= opc.palavras; n++) {
      if (!(await this.temQuemEscreva(mesa))) break;
      const palavra = MINIGAMES.tira(this, opc, usadas),
        dicas = await this.escrita(mesa, palavra, opc.tempo + (n == 1 ? extra : 0), n);
      soma += await this.palpite(mesa, palavra, dicas);
    }
    LIDER.espera();
    return soma;
  },
  escritores: (mesa) => HOST.de(mesa.t.bicho).filter((c) => c.cid != mesa.lider()),
  async temQuemEscreva(mesa) {
    while (!this.escritores(mesa).length) {
      mostra(
        mesa.t.cor,
        `<div class="mg c">${foto(mesa.t, 'g')}<h2>Falta um celular</h2><p class="txt">Alguém do time, além de quem adivinha, precisa entrar na sala para escrever as dicas.</p><button class="bt sol" data-v="ligar">Entrar com mais um celular</button><button class="bt clar" data-v="pula">Pular a vez</button></div>`,
      );
      if ((await clica()) == 'pula') return false;
      await VIVO.sala({ jogo: true });
    }
    return true;
  },

  // Todos escrevem ao mesmo tempo. O host mostra só quem já mandou; devolve as dicas conferidas.
  async escrita(mesa, palavra, seg, n) {
    const { t, opc, rivais } = mesa,
      por = this.escritores(mesa).length < 3 ? 2 : 1, // time pequeno escreve duas dicas cada
      feitas = new Map(), // quem -> textos; no bloqueio, quem é o time
      relogio = ampulheta(seg, (s) => SALA.envia({ k: 's', s }));
    let pronto, aberta = true;
    const todos = new Promise((ok) => (pronto = ok));
    // o papel de um celular depende de quem está nele agora, então quem cai e volta continua de onde parou
    const papel = (cid) => {
      const p = SALA.cons.get(cid)?.perfil;
      if (!p) return null;
      if (cid == mesa.lider()) return { tipo: 'adivinha' };
      if (p.b == t.bicho) return { tipo: 'dica', id: 'd' + (p.n || cid), de: p.n || t.nome, por };
      const r = opc.bloqueio && rivais.find((x) => x.bicho == p.b);
      return r ? { tipo: 'bloqueio', id: 'b' + p.b, de: r.nome, por: 1 } : null;
    };
    const telaDe = (cid) => {
      const p = papel(cid);
      if (!aberta) return { k: 'espera', msg: 'Olhe para o host: é hora do palpite.', so: 1 };
      if (p?.tipo == 'adivinha') return { k: 'espera', msg: 'Você adivinha! Não olhe os celulares dos outros.', so: 1 };
      if (!p) return { k: 'espera', msg: `${this.nome}. Vez de ${t.nome}` };
      if (feitas.has(p.id)) return { k: 'espera', msg: p.tipo == 'dica' ? 'Enviado! Espere os outros.' : 'O bloqueio do seu time já foi enviado.', so: 1 };
      return { k: 'escreve', papel: p.tipo, p: palavra, n: p.por, desafio: p.tipo == 'dica' ? mesa.desafio : '' };
    };
    // quem ainda deve: cada escritor do time, e um celular por time rival
    const lista = () => {
      const m = new Map();
      for (const c of SALA.vivos()) {
        const p = papel(c.cid);
        if (p?.id) m.set(p.id, p);
      }
      return [...m.values()];
    };
    const pinta = () => {
      const l = lista();
      mostra(
        t.cor,
        `<div class="mg c"><div class="topo">${foto(t)}<span>${t.nome}</span><span class="livre"></span><b class="seg-num" data-seg role="timer">${relogio.s}</b></div><h2>Escrevam no celular</h2><p class="txt">${opc.palavras > 1 ? `Palavra ${n} de ${opc.palavras}. ` : ''}${mesa.quem} não olha.</p>${mesa.praga}<ul class="quemfoi">${l.map((p) => `<li class="${feitas.has(p.id) ? 'foi' : ''}">${feitas.has(p.id) ? I.certo : I.lapis}<span>${esc(p.de)}<small>${p.tipo == 'dica' ? (p.por > 1 ? `${p.por} dicas` : '1 dica') : 'bloqueio'}</small></span></li>`).join('')}</ul><button class="bt clar" data-v="ja">Encerrar agora</button></div>`,
      );
    };
    const confereFim = () => {
      const l = lista();
      if (l.some((p) => p.tipo == 'dica') && l.every((p) => feitas.has(p.id))) pronto();
    };
    const offs = [
      SALA.ouve((m, cid) => {
        const p = m.k == 'texto' && aberta && papel(cid);
        if (!p?.id || feitas.has(p.id)) return;
        const l = (Array.isArray(m.x) ? m.x : []).slice(0, p.por).map((x) => String(x ?? '').trim().slice(0, DICA.max));
        while (l.length < p.por) l.push('');
        const erro = l.map((x) => DICA.problema(x, palavra)).find(Boolean) || (new Set(l.map((x) => DICA.raiz(x))).size < l.length ? 'Escreva duas dicas diferentes.' : '');
        if (erro) return void SALA.envia({ ...telaDe(cid), erro }, [cid]);
        feitas.set(p.id, { ...p, l });
        som.toque();
        HOST.mandaTelas();
        pinta();
        confereFim();
      }),
      SALA.aoEstado((e) => {
        if (e != 'saiu' && e != 'mudou') return;
        HOST.mandaTelas();
        pinta();
        confereFim();
      }),
    ];
    const limpa = () => {
      offs.forEach((f) => f());
      relogio.para();
      aoSair.delete(limpa);
    };
    aoSair.add(limpa);
    HOST.tela = telaDe;
    HOST.mandaTelas();
    pinta();
    await Promise.race([clica(), relogio.acabou, todos]);
    limpa();
    tela.onclick = null;
    aberta = false;
    HOST.mandaTelas();
    const de = (tipo) => [...feitas.values()].filter((x) => x.tipo == tipo).flatMap((x) => x.l.map((txt) => ({ txt, de: x.de })));
    return DICA.confere(de('dica'), de('bloqueio'));
  },

  async palpite(mesa, palavra, dicas) {
    const { t } = mesa,
      valem = dicas.filter((d) => !d.nula),
      caiu = dicas.length - valem.length;
    mostra(
      t.cor,
      `<div class="mg c"><h2>${valem.length ? 'Qual é a palavra?' : dicas.length ? 'Todas as dicas caíram!' : 'Ninguém escreveu a tempo'}</h2><div class="dicas">${valem.map((d) => `<b>${esc(d.txt)}</b>`).join('')}</div>${caiu ? `<p class="txt">${caiu == 1 ? '1 dica anulada' : `${caiu} dicas anuladas`}.</p>` : ''}<p class="txt">${mesa.quem} tem uma chance só, em voz alta. Os outros não reagem.</p><button class="bt clar" data-v="1">Mostrar a palavra</button></div>`,
    );
    await clica();
    mostra(
      t.cor,
      `<div class="mg c"><p class="txt">A palavra era</p><h2>${esc(palavra)}</h2><div class="dicas">${dicas.map((d) => `<b class="${d.nula ? 'nula' : ''}">${esc(d.txt)}<small>${esc(d.nula || d.de)}</small></b>`).join('')}</div><div class="linha"><button class="bt clar" data-v="errou">Errou</button><button class="bt ok" data-v="ok">Acertou</button></div></div>`,
    );
    const ok = (await clica()) == 'ok';
    ok ? som.certo() : som.errado();
    return ok ? DICA.acerto : 0;
  },
});
