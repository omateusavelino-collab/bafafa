// minigames/sintonia/jogo.js — Sintonia: só o líder vê onde está o alvo na escala; o time põe o ponteiro a partir de uma dica.
const SINTONIA = {
  // distância máxima até o centro do alvo (a escala vai de 0 a 100) e quanto vale
  zonas: [
    [4, 4],
    [10, 3],
    [16, 2],
  ],
  pontos(alvo, pos) {
    return this.zonas.find(([d]) => Math.abs(alvo - pos) <= d)?.[1] ?? 0;
  },
  xy(v, r) {
    const a = Math.PI * (1 - Math.max(0, Math.min(100, v)) / 100);
    return [100 + r * Math.cos(a), 100 - r * Math.sin(a)].map((n) => n.toFixed(2)).join(' ');
  },
  // o mostrador; "alvo" e "pos" (ponteiro) são opcionais
  disco({ a, b, alvo, pos }) {
    const fatia = (d) => `M100 100L${this.xy(alvo - d, 92)}A92 92 0 0 1 ${this.xy(alvo + d, 92)}Z`,
      cores = ['#ffc321', '#ff8a3c', '#ff5d73'];
    return `<div class="sint"><svg viewBox="0 0 200 106" role="img" aria-label="Escala de ${esc(a)} a ${esc(b)}"><path class="fundo" d="M8 100A92 92 0 0 1 192 100Z"/>${
      alvo == null
        ? ''
        : this.zonas
            .map(([d], i) => [d, i])
            .reverse()
            .map(([d, i]) => `<path d="${fatia(d)}" fill="${cores[i]}"/>`)
            .join('') + `<text x="${this.xy(alvo, 76).split(' ')[0]}" y="${this.xy(alvo, 76).split(' ')[1]}" dy="3">4</text>`
    }${pos == null ? '' : `<path class="agulha" d="M100 100L${this.xy(pos, 86)}"/>`}<circle cx="100" cy="100" r="6"/></svg><div class="lados2"><b>${esc(a)}</b><b>${esc(b)}</b></div></div>`;
  },
  // liga o ponteiro: arrastando no mostrador ou pela barra (que também funciona com o teclado)
  liga(raiz, muda) {
    const svg = raiz.querySelector('.sint svg'),
      barra = raiz.querySelector('input[type=range]');
    const poe = (v) => {
      barra.value = v;
      svg.querySelector('.agulha').setAttribute('d', `M100 100L${this.xy(+barra.value, 86)}`);
      muda(+barra.value);
    };
    const arrasta = (e) => {
      const r = svg.getBoundingClientRect(),
        dx = e.clientX - (r.left + r.width / 2),
        dy = Math.max(0, r.top + (r.height * 100) / 106 - e.clientY);
      poe(Math.round(100 - (Math.atan2(dy, dx) / Math.PI) * 100));
    };
    barra.oninput = () => poe(barra.value);
    svg.onpointerdown = (e) => {
      svg.setPointerCapture(e.pointerId);
      arrasta(e);
    };
    svg.onpointermove = (e) => svg.hasPointerCapture(e.pointerId) && arrasta(e);
  },
};
MINIGAMES.registra({
  id: 'sintonia',
  nome: 'Sintonia',
  cor: '#0f7a55',
  icone: 'medidor',
  resumo: 'O líder dá uma dica e o time acha o ponto certo da escala.',
  regras: [
    'Só o líder vê onde está o alvo entre os dois lados da escala.',
    'Ele diz uma dica só. Entre “frio” e “quente”, com o alvo no meio, pode ser “café esquecido na mesa”.',
    'Não vale dizer números, nem as palavras da escala, nem fazer gestos.',
    'O time discute e põe o ponteiro. No centro vale 4 pontos; mais longe, 3 ou 2.',
  ],
  unidade: ['ponto', 'pontos'],
  desafios: ['A dica tem de ser uma comida', 'A dica tem de ser uma pessoa famosa', 'A dica tem de ser um filme ou uma música', 'A dica tem de ser um bicho'],
  opcoes: [
    {
      id: 'tempo',
      nome: 'Tempo do time',
      valores: [
        [0, 'Sem'],
        [30, '30s'],
        [60, '60s'],
        [90, '90s'],
      ],
      padrao: 60,
    },
    {
      id: 'meta',
      nome: 'Pontos para vencer',
      valores: [
        [10, '10'],
        [15, '15'],
        [25, '25'],
      ],
      padrao: 15,
      soAvulso: true,
    },
    {
      id: 'escalas',
      nome: 'Escalas por vez',
      valores: [
        [1, '1'],
        [2, '2'],
        [3, '3'],
      ],
      padrao: 2,
    },
  ],
  cartas: PALAVRAS.sintonia,
  // o centro fica longe das pontas para o alvo caber inteiro
  arruma: (c) => ({ ...c, alvo: 16 + Math.floor(Math.random() * 69) }),

  async turno(t, opc, usadas) {
    const { extra, praga } = MINIGAMES.gasta(this, t, opc);
    let modo = opc.cruzado === 'vivo' && (await LIDER.escolhe(this, [t])) ? 'vivo' : '',
      soma = 0;
    for (let n = 1; n <= opc.escalas; n++) {
      if (modo && !LIDER.ativo) modo = (await LIDER.escolhe(this, [t])) ? 'vivo' : '';
      const c = await this.dica(t, opc, usadas, { modo, praga, n });
      const pos = await this.ponteiro(t, c, opc.tempo && opc.tempo + (n == 1 ? extra : 0), praga),
        pt = this.resultado(t, c, pos);
      soma += pt;
      await clica();
    }
    LIDER.espera();
    return soma;
  },
  topo: (t, seg) => `<div class="topo">${foto(t)}<span>${t.nome}</span><span class="livre"></span>${seg ? `<b class="seg-num" data-seg role="timer">${seg}</b>` : ''}</div>`,

  // o líder vê o alvo (no celular dele, ou aqui) e pensa na dica; devolve a escala que valeu
  async dica(t, opc, usadas, { modo, praga, n }) {
    let c = MINIGAMES.tira(this, opc, usadas),
      trocou = false;
    const qual = opc.escalas > 1 ? `Escala ${n} de ${opc.escalas}. ` : '';
    const passa = async () => {
      mostra(
        t.cor,
        `<div class="mg c">${foto(t, 'g')}<h2>${t.nome}</h2>${liderDe(t) ? `<p class="lid">Líder da rodada<b>${esc(liderDe(t))}</b></p>` : ''}<p class="txt">${qual}${comLider('Passem o aparelho para o líder. Os outros não olham.', t)}</p>${praga}<button class="bt clar" data-v="1">Ver o alvo</button></div>`,
      );
      await clica();
    };
    if (!modo) await passa();
    for (;;) {
      if (modo) {
        LIDER.carta(`1~g~${encodeURIComponent(c.a)}~${encodeURIComponent(c.b)}~${c.alvo}`);
        LIDER.inicio();
      }
      const outra = trocou ? '' : '<button class="bt clar" data-v="troca">Outra escala</button>';
      mostra(
        t.cor,
        modo
          ? `<div class="mg c">${this.topo(t)}<h2>${comLider('O líder pensa numa dica', t)}</h2><p class="txt">${qual}O alvo está no celular do líder da rodada. Ele diz a dica em voz alta.</p>${praga}${SINTONIA.disco({ a: c.a, b: c.b })}<button class="bt sol" data-v="vai">Ouvimos a dica</button><div class="linha">${outra}<button class="bt clar" data-v="de novo">Reenviar</button></div></div>`
          : `<div class="mg c">${this.topo(t)}<h2>Só o líder olha</h2>${praga}${SINTONIA.disco(c)}<p class="txt">Diga a dica em voz alta, esconda e devolva o aparelho ao time.</p><button class="bt sol" data-v="vai">Já disse: esconder</button>${outra}</div>`,
      );
      const v = await clica();
      if (v == 'vai') return c;
      if (v == 'troca') {
        trocou = true;
        c = MINIGAMES.tira(this, opc, usadas);
      }
      // o celular do líder caiu: esta escala é vista aqui mesmo
      if (v == 'de novo' && !LIDER.reenvia()) {
        modo = '';
        await passa();
      }
    }
  },
  async ponteiro(t, c, seg, praga) {
    let pos = 50;
    const relogio = seg ? ampulheta(seg) : null;
    mostra(
      t.cor,
      `<div class="mg c">${this.topo(t, seg)}<h2>Onde está o alvo?</h2>${praga}${SINTONIA.disco({ a: c.a, b: c.b, pos })}<input type="range" min="0" max="100" value="50" aria-label="Posição do ponteiro"><p class="txt">Arraste o ponteiro. O líder não pode reagir.</p><button class="bt sol" data-v="vai">É aqui!</button></div>`,
    );
    SINTONIA.liga(tela, (v) => (pos = v));
    await (relogio ? Promise.race([clica(), relogio.acabou]) : clica());
    relogio?.para();
    tela.onclick = null;
    return pos;
  },
  resultado(t, c, pos) {
    const pt = SINTONIA.pontos(c.alvo, pos);
    pt ? som.certo() : som.errado();
    vibra(pt == 4 ? 300 : 80);
    mostra(
      t.cor,
      `<div class="mg c">${this.topo(t)}<h2>${pt == 4 ? 'Na mosca!' : pt ? 'Quase lá!' : 'Fora de sintonia'}</h2>${SINTONIA.disco({ ...c, pos })}<p class="txt"><b>${pt ? `+${pt} pontos` : 'Nenhum ponto'}</b></p><button class="bt clar" data-v="1">Continuar</button></div>`,
    );
    return pt;
  },
});
