// js/minigames/base.js — registro e motor comum dos minigames (vez de cada time, relógio, acertos).
//
// Para criar um minigame: um arquivo novo nesta pasta chamando MINIGAMES.registra({...}) e uma linha em index.html.
//  id, nome, cor, icone, resumo, regras[], passe     textos de apresentação
//  desafios[]     o que a praga obriga o time a fazer
//  opcoes[]       ajustes próprios; o formato está em ajustes.js
//  cartas         lista de cartas; texto(carta) devolve a palavra por extenso
//  monta(area, carta, j)   desenha a carta. Botões com data-a="ok|pula|multa" já funcionam.
//                          j = {opc, acertou(), pula(), multa()} para acionar por código.
//  Se precisar de mais:
//  vale(carta, opc)        filtra as cartas conforme os ajustes
//  quantas(opc)            entrega várias cartas de uma vez para monta
//  prepara(time, opc)      roda antes do relógio; o que devolver chega em j.extra
//  encerra()               roda quando a vez acaba ou é abandonada
//  j.outra = (a) => ...    recebe botões com outros data-a; j.ponto(n) soma sem trocar; j.nova() troca a carta
//  j.foto = () => dataURL  imagem que acompanha a palavra na conferência do fim da vez
//  pontos(carta)           quanto vale o acerto (padrão 1); unidade: ['ponto', 'pontos'] muda o nome no placar
//  Minigames com o baralho comum (js/baralho.js) partem de doBaralho({...}), em carta.js: ele já traz a carta
//  secreta de segurar para ver, as trocas contadas, o desenho e a mímica.
//  sensor: true            usa a inclinação do celular (js/sensor.js)
//  cartao(carta, opc)      celular do líder (js/cruzado.js): devolve o link com o segredo, que vira QR ou segue direto ao líder (ao vivo).
//  vivo: true              o minigame trata o modo ao vivo por conta própria (j.modo == 'vivo'; LIDER.carta() manda o segredo)
//  j.entrada(carta, ok)    registra uma palavra na conferência do fim da vez; j.termina() encerra a vez na hora
//  j.aoFim = () => ...     roda quando o tempo acaba ou a vez termina (para registrar o que sobrou)
const MINIGAMES = {
  lista: [],
  registra(m) {
    this.lista.push({ opcoes: [], desafios: [], texto: (c) => c, pontos: () => 1, unidade: ['acerto', 'acertos'], ...m });
  },
  pega(id) {
    return this.lista.find((m) => m.id == id);
  },

  async apresenta(m, extra = '') {
    mostra(
      m.cor,
      `<div class="mg c"><h2>${m.nome}</h2><p class="txt">${m.resumo}</p><ul>${m.regras.map((r) => `<li>${r}</li>`).join('')}${extra ? `<li>${extra}</li>` : ''}</ul><button class="bt clar" data-v="1">Entendi</button></div>`,
    );
    await clica();
  },
  // todos os times jogam uma vez; devolve os acertos na ordem de "times"
  async rodada(m, times, opc, usadas, inicio = 0) {
    const pts = times.map(() => 0);
    for (let q = 0; q < times.length; q++) {
      const i = (inicio + q) % times.length;
      pts[i] = await this.vez(m, times[i], opc, usadas);
    }
    return pts;
  },
  placar(m, times, pts, lado, botoes) {
    const mx = Math.max(...pts);
    mostra(
      m.cor,
      `<div class="mg c"><h2>${mx ? 'Placar' : 'Ninguém acertou'}</h2><div class="res">${times
        .map((t, i) => ({ t, i }))
        .sort((a, b) => pts[b.i] - pts[a.i])
        .map(
          ({ t, i }) =>
            `<div class="${mx && pts[i] == mx ? 'ven' : ''}">${foto(t)}<span>${t.nome}<small>${this.conta(m, pts[i])}</small></span>${lado(i)}</div>`,
        )
        .join('')}</div>${botoes}</div>`,
    );
    return clica();
  },

  // A vez de um time: passar o celular, (carta secreta e contagem, se m.secreta), relógio e conferência das palavras.
  async vez(m, t, opc, usadas) {
    const seg = opc.tempo + (t.extra || 0),
      mal = (t.mal || opc.desafio) && m.desafios.length ? sorte(m.desafios) : null,
      praga = mal ? `<div class="aviso">Desafio! ${mal}.</div>` : '';
    t.extra = 0;
    t.mal = false;
    // celular do líder: por QR, ou ao vivo (sala ligada). Sem endereço do cartão, ou sem sala, joga do jeito normal.
    const aceita = !!(m.cartao || m.vivo);
    if (aceita && opc.cruzado === 'vivo' && !LIDER.ativo) await VIVO.garante(m);
    const modo = aceita ? CRUZADO.modo(opc) : '',
      cruz = !!m.cartao && modo != '',
      semUrl = !!m.cartao && (opc.cruzado === 'qr' || opc.cruzado === true) && !modo,
      aviso = semUrl ? '<div class="aviso">Modo cruzado sem endereço do cartão. Informe-o em Opções. Jogando do jeito normal.</div>' : '',
      texto = modo == 'qr' ? 'O líder vai ler o segredo no próprio celular, com a câmera. Deixe-o à mão.' : modo == 'vivo' ? 'Este celular fica à vista de todos. O líder usa o celular dele.' : m.passe,
      botao = cruz ? (modo == 'vivo' ? 'Enviar ao líder' : 'Gerar o QR do líder') : m.secreta ? 'Pegar a carta' : `Começar: ${seg} segundos`;
    mostra(
      t.cor,
      `<div class="mg c">${foto(t, 'g')}<h2>${t.nome}</h2><p class="txt">${texto} A cada rodada, um líder diferente.</p>${praga}${aviso}<button class="bt clar" data-v="1">${botao}</button></div>`,
    );
    await clica();
    const j = { opc, modo, extra: null, outra: null, foto: null, vista: false, trocas: opc.trocas ?? Infinity };
    let atual = null;
    if (m.secreta || cruz) {
      // sem pressa: o líder olha a carta (ou lê o QR) antes de o relógio começar
      for (;;) {
        atual = this.tira(m, opc, usadas);
        const md = MODOS[[].concat(atual)[0].modo],
          troca = j.trocas > 0 && opc.pular !== false ? `<button class="bt clar" data-v="troca">${rotuloTroca(j)}</button>` : '';
        if (cruz)
          mostra(
            t.cor,
            `<div class="mg"><div class="topo">${foto(t)}<span>Só o líder olha</span></div>${praga}<p class="txt">${modo == 'vivo' ? 'Líder: o segredo está no seu celular. Segure para ver.' : 'Líder: abra a câmera do seu celular e aponte para o QR. Os outros não olham.'}</p>${CRUZADO.html(modo, m.cartao(atual, opc))}<div class="linha">${troca}<button class="bt sol" data-v="vai">Começar: ${seg} s</button></div></div>`,
          );
        else
          mostra(
            t.cor,
            `<div class="mg"><div class="topo">${foto(t)}<span>Só o líder olha</span></div>${praga}${segredoHTML(atual)}<div class="vale"><p>${I.xis}<span>${md.nao}</span></p><p>${I.certo}<span>${md.sim}</span></p></div><div class="linha">${troca}<button class="bt sol" data-v="vai">${md.vai}</button></div></div>`,
          );
        cruz ? CRUZADO.liga(tela) : segura(tela, atual);
        if ((await clica()) == 'vai') break;
        j.trocas--;
      }
      await this.contagem(t, seg);
      j.vista = true;
    }
    j.extra = await m.prepara?.(t, opc, j);
    const log = await this.relogio(m, t, j, usadas, atual, seg, praga);
    return this.confere(m, t, log, modo == 'qr' && m.quantas?.(opc) > 1);
  },
  // sorteia sem repetir até acabarem. No baralho comum as usadas são guardadas pela palavra; nos outros, pela posição.
  tira(m, opc, u) {
    const l = m.cartas,
      nome = (k) => (m.baralho ? l[k].p : k);
    // saves de antes do baralho comum guardavam posições
    if (m.baralho) u.forEach((x, i) => typeof x == 'number' && l[x] && (u[i] = l[x].p));
    const qtd = m.quantas?.(opc) || 1,
      valem = l.map((_, k) => k).filter((k) => !m.vale || m.vale(l[k], opc)),
      saiu = new Set(u);
    let livres = valem.filter((k) => !saiu.has(nome(k)));
    if (livres.length < qtd) {
      // acabaram: volta a usar as deste tema, sem mexer nas outras
      const tema = new Set(valem.map(nome));
      u.splice(0, u.length, ...u.filter((x) => !tema.has(x)));
      livres = valem;
    }
    const cats = new Set(),
      tiradas = Array.from({ length: qtd }, () => {
        let de = livres;
        if (m.baralho) {
          // primeiro a categoria, depois a palavra; tirando várias de uma vez, as categorias variam
          const todas = [...new Set(livres.map((k) => l[k].cat))],
            novas = todas.filter((c) => !cats.has(c)),
            cat = sorte(novas.length ? novas : todas);
          cats.add(cat);
          de = livres.filter((k) => l[k].cat == cat);
        }
        const k = sorte(de);
        livres.splice(livres.indexOf(k), 1);
        return k;
      });
    u.push(...tiradas.map(nome));
    const c = qtd > 1 ? tiradas.map((k) => l[k]) : l[tiradas[0]];
    return m.arruma ? m.arruma(c, opc) : c;
  },
  async contagem(t, seg) {
    let pulou = false;
    for (const n of [3, 2, 1]) {
      if (pulou) break;
      mostra(
        t.cor,
        `<div class="mg c"><h2>Prepare-se</h2><div class="conta321">${n}</div><p class="txt">${seg} segundos no relógio</p><button class="bt clar" data-pular>Pular contagem</button></div>`,
      );
      tela.onclick = (e) => e.target.closest('[data-pular]') && (pulou = true);
      som.tique();
      for (let k = 0; k < 8 && !pulou; k++) await pausa(100);
    }
    tela.onclick = null;
  },
  // devolve o registro da vez: [{t: palavra, cat, valor, n: pontos feitos, pic}]
  relogio(m, t, j, usadas, atual, seg, praga) {
    return new Promise((ok, falha) => {
      const log = [];
      let primeira = !!atual,
        pt = 0,
        fim = false,
        resta = seg,
        ant = performance.now(),
        ultS = Math.ceil(seg),
        trava = 0;
      // a cor do time esvazia na tela inteira, para dar para ver de longe
      mostra(
        '#17324a',
        `<i class="enche" style="background:${t.cor}"></i><div class="mg"><div class="topo">${foto(t)}<b class="seg-num" data-seg role="timer">${seg}</b><span class="livre"></span><span class="pt" aria-label="${m.unidade[1]}">0</span></div>${praga}<div id="area"></div></div>`,
      );
      const area = $('#area'),
        ptE = tela.querySelector('.pt'),
        enche = tela.querySelector('.enche');
      // ao vivo: o líder recebe o relógio e devolve toques; tudo some quando a vez acaba
      let desligaVivo = null;
      if (j.modo == 'vivo') {
        LIDER.inicio();
        LIDER.tempo(seg);
      }
      const numeros = () => tela.querySelectorAll('[data-seg]').forEach((x) => (x.textContent = ultS));
      const escondeu = () => {
        if (document.hidden && !fim) MENU.pausar();
      };
      const para = () => {
        fim = true;
        clearInterval(rel);
        tela.onclick = null;
        tela.classList.remove('fim');
        aoSair.delete(para);
        document.removeEventListener('visibilitychange', escondeu);
        acorda(false);
        m.encerra?.();
        desligaVivo?.();
        if (j.modo == 'vivo') LIDER.espera();
      };
      const tenta = (f) => {
        try {
          f();
        } catch (e) {
          para();
          falha(e);
        }
      };
      const registra = (n) => {
        const valor = n < 0 ? -1 : m.pontos(atual);
        log.push({ t: m.texto(atual), cat: atual.cat, valor, n: n && valor, pic: j.foto?.() });
      };
      const pinta = () => {
        const n = this.soma(log);
        if (n == pt) return;
        ptE.textContent = pt = n;
        ptE.animate?.([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 250);
      };
      const rel = setInterval(() => {
        const n = performance.now();
        if (!pausado) resta -= (n - ant) / 1000;
        ant = n;
        enche.style.transform = `scaleY(${Math.max(0, resta / seg)})`;
        const s = Math.max(0, Math.ceil(resta));
        if (s != ultS) {
          ultS = s;
          numeros();
          if (j.modo == 'vivo') LIDER.tempo(s);
          if (s <= 10 && s > 0) {
            som.tique();
            tela.classList.add('fim');
            if (s <= 3) vibra(30);
          }
        }
        if (resta > 0) return;
        tenta(() => {
          j.aoFim?.();
          registra(0);
          para();
          som.fim();
          vibra(300);
          ok(log);
        });
      }, 100);
      aoSair.add(para);
      document.addEventListener('visibilitychange', escondeu);
      acorda(true);
      const prox = () =>
        tenta(() => {
          if (!primeira) {
            atual = this.tira(m, j.opc, usadas);
            j.vista = false;
          }
          primeira = false;
          j.foto = null;
          m.monta(area, atual, j);
          pinta();
          numeros();
        });
      const acao = (f) => () => {
        const n = performance.now();
        if (fim || pausado || n < trava) return;
        trava = n + 250;
        if (f() !== false) prox();
      };
      Object.assign(j, {
        pinta,
        numeros,
        ponto: (n) => {
          log.push({ t: '', valor: n, n });
          pinta();
        },
        nova: prox,
        // palavra de uma cartinha: entra na conferência do fim da vez, acertada ou não
        entrada: (c, acertou = true) => {
          const valor = m.pontos(c);
          log.push({ t: m.texto(c), cat: c.cat, valor, n: acertou ? valor : 0 });
          pinta();
        },
        // todas acertadas: a vez acaba na hora
        termina: () => {
          if (fim) return;
          tenta(() => {
            j.aoFim?.();
            para();
            som.fanfarra();
            vibra(200);
            ok(log);
          });
        },
        acertou: acao(() => {
          som.certo();
          registra(1);
        }),
        pula: acao(() => {
          if (j.trocas <= 0) return false;
          j.trocas--;
          som.toque();
          registra(0);
        }),
        multa: acao(() => {
          som.errado();
          vibra(200);
          registra(-1);
        }),
      });
      const age = (a) => {
        if (a == 'ok') j.acertou();
        if (a == 'pula') j.pula();
        if (a == 'multa') j.multa();
        if (a && !['ok', 'pula', 'multa'].includes(a) && !fim && performance.now() >= trava) {
          trava = performance.now() + 200;
          tenta(() => j.outra?.(a));
        }
      };
      tela.onclick = (e) => age(e.target.closest('[data-a]')?.dataset.a);
      // toques que chegam do celular do líder: acertar e pular (inclinação), marcar palavra da cartinha, contar negação
      if (j.modo == 'vivo')
        desligaVivo = SALA.ouve((x) => {
          if (x.k != 'acao' || !LIDER.PERMITIDOS.test(x.a || '')) return;
          if (x.a == 'T+') return j.acertou();
          if (x.a == 'T-') return j.pula();
          age(x.a);
        });
      prox();
    });
  },
  // nunca fica abaixo de zero, nem no meio da vez
  soma: (log) => log.reduce((s, x) => Math.max(0, s + x.n), 0),
  conta: (m, n) => `${n} ${m.unidade[n == 1 ? 0 : 1]}`,
  // fim da vez: mostra as palavras e os desenhos; tocar em uma corrige o que foi marcado errado
  async confere(m, t, log, cruz = false) {
    const linhas = log.filter((x) => x.t);
    let y = 0,
      espera = 600;
    for (;;) {
      const pt = this.soma(log);
      mostra(
        t.cor,
        `<div class="mg${linhas.length ? '' : ' c'}"><div class="fimvez">${foto(t, linhas.length ? '' : 'g')}<div><h2>Tempo!</h2><p>${this.conta(m, pt)}</p></div></div>${linhas.length ? `<p class="txt">${cruz ? 'Só o líder viu as palavras. Toque nas que o time acertou de verdade.' : 'Acertaram no último segundo ou marcaram errado? Toque na palavra para corrigir.'}</p><div class="revisao">${linhas.map((x, i) => `<button data-v="r${i}" class="${x.n > 0 ? 'bom' : x.n < 0 ? 'mau' : ''}" aria-pressed="${!!x.n}">${x.pic ? `<img src="${x.pic}" alt="Desenho">` : ''}<span>${esc(x.t)}<small>${x.valor < 0 ? 'Buzina' : x.cat ? CATEGORIAS[x.cat].nome : x.n ? 'Acertou' : 'Não valeu'}</small></span><b>${x.n > 0 ? '+' + x.n : x.n < 0 ? '−1' : '0'}</b></button>`).join('')}</div>` : ''}<button class="bt clar" data-v="ok">Continuar</button></div>`,
      );
      const lista = tela.querySelector('.revisao');
      if (lista) lista.scrollTop = y;
      // evita que o último toque da vez já aperte alguma coisa aqui
      if (espera) await pausa(espera);
      espera = 0;
      const v = await clica();
      if (v == 'ok') return pt;
      const x = linhas[+v.slice(1)];
      x.n = x.n ? 0 : x.valor;
      y = lista.scrollTop;
    }
  },
};
const PULAR = {
  id: 'pular',
  nome: 'Pular carta',
  valores: [
    [true, 'Pode'],
    [false, 'Não pode'],
  ],
  padrao: true,
};
const botaoPular = (opc) => (opc.pular === false ? '' : '<button class="bt clar" data-a="pula">Pular</button>');
