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
//  sensor: true            usa a inclinação do celular (js/sensor.js)
const MINIGAMES = {
  lista: [],
  registra(m) {
    this.lista.push({ opcoes: [], desafios: [], texto: (c) => c, ...m });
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
            `<div class="${mx && pts[i] == mx ? 'ven' : ''}">${foto(t)}<span>${t.nome}<small>${pts[i]} ${pts[i] == 1 ? 'acerto' : 'acertos'}</small></span>${lado(i)}</div>`,
        )
        .join('')}</div>${botoes}</div>`,
    );
    return clica();
  },

  async vez(m, t, opc, usadas) {
    const seg = opc.tempo + (t.extra || 0),
      mal = (t.mal || opc.desafio) && m.desafios.length ? sorte(m.desafios) : null;
    t.extra = 0;
    t.mal = false;
    mostra(
      m.cor,
      `<div class="mg c">${foto(t, 'g')}<h2>${t.nome}</h2><p class="txt">${m.passe} A cada rodada, um líder diferente.</p>${mal ? `<ul><li class="mal">Desafio! ${mal}.</li></ul>` : ''}<button class="bt clar" data-v="1">Começar: ${seg} segundos</button></div>`,
    );
    await clica();
    const extra = await m.prepara?.(t, opc);
    return new Promise((ok, falha) => {
      let pt = 0,
        atual = null,
        fim = false,
        resta = seg,
        ant = performance.now(),
        ultS = 99,
        trava = 0;
      mostra(
        m.cor,
        `<div class="mg"><div class="topo">${foto(t)}<div class="tempo"><i></i></div><span class="pt" aria-label="Acertos">0</span></div>${mal ? `<div class="aviso">${mal}</div>` : ''}<div id="area"></div></div>`,
      );
      const area = $('#area'),
        ptE = tela.querySelector('.pt'),
        bar = tela.querySelector('.tempo');
      const para = () => {
        fim = true;
        clearInterval(rel);
        tela.onclick = null;
        aoSair.delete(para);
        m.encerra?.();
      };
      const tenta = (f) => {
        try {
          f();
        } catch (e) {
          para();
          falha(e);
        }
      };
      const acaba = async () => {
        para();
        som.fim();
        vibra(300);
        mostra(
          m.cor,
          `<div class="mg c">${foto(t, 'g')}<h2>Tempo!</h2><p class="txt">${pt} ${pt == 1 ? 'acerto' : 'acertos'}${atual && m.texto(atual) ? `. A última era “${esc(m.texto(atual))}”.` : ''}</p><button class="bt clar" data-v="1">Continuar</button></div>`,
        );
        await pausa(500);
        await clica();
        ok(pt);
      };
      const rel = setInterval(() => {
        const n = performance.now();
        if (!pausado) resta -= (n - ant) / 1000;
        ant = n;
        bar.firstChild.style.width = Math.max(0, (resta / seg) * 100) + '%';
        const s = Math.ceil(resta);
        if (s <= 5 && s > 0 && s != ultS) {
          ultS = s;
          som.tique();
          bar.classList.add('fim');
        }
        if (resta <= 0) acaba();
      }, 100);
      aoSair.add(para);
      const soma = (n) => {
        pt = Math.max(0, pt + n);
        ptE.textContent = pt;
        ptE.animate?.([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 250);
      };
      const prox = () => {
        const l = m.cartas,
          u = usadas;
        const qtd = m.quantas?.(opc) || 1,
          valem = l.map((_, k) => k).filter((k) => !m.vale || m.vale(l[k], opc));
        let livres = valem.filter((k) => !u.includes(k));
        if (livres.length < qtd) {
          // acabaram: volta a usar as deste tema, sem mexer nas outras
          u.splice(0, u.length, ...u.filter((k) => !valem.includes(k)));
          livres = valem;
        }
        const tiradas = Array.from(
          { length: qtd },
          () => livres.splice(Math.floor(Math.random() * livres.length), 1)[0],
        );
        u.push(...tiradas);
        atual = qtd > 1 ? tiradas.map((k) => l[k]) : l[tiradas[0]];
        tenta(() => m.monta(area, atual, j));
      };
      const acao = (f) => () => {
        const n = performance.now();
        if (fim || pausado || n < trava) return;
        trava = n + 250;
        f();
        prox();
      };
      const j = {
        opc,
        extra,
        outra: null,
        ponto: soma,
        nova: prox,
        acertou: acao(() => {
          som.certo();
          soma(1);
        }),
        pula: acao(() => som.toque()),
        multa: acao(() => {
          som.errado();
          vibra(200);
          soma(-1);
        }),
      };
      tela.onclick = (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (a == 'ok') j.acertou();
        if (a == 'pula') j.pula();
        if (a == 'multa') j.multa();
        if (a && !['ok', 'pula', 'multa'].includes(a) && !fim && performance.now() >= trava) {
          trava = performance.now() + 200;
          tenta(() => j.outra?.(a));
        }
      };
      prox();
    });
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
