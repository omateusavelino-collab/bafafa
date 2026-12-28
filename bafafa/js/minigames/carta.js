// js/minigames/carta.js — peças dos minigames que usam o baralho comum: carta secreta, desenho na tela e mímica.
const MODOS = {
  desenho: {
    nome: 'Desenho',
    icone: 'lapis',
    nao: 'Falar, fazer gestos ou escrever letras e números.',
    sim: 'Desenhar partes, sílabas e coisas com som parecido.',
    vai: 'Desenhar',
    dica: ['Desenhe no papel', 'O time chuta em voz alta.'],
  },
  mimica: {
    nome: 'Mímica',
    icone: 'mimica',
    nao: 'Falar, fazer sons, soletrar ou apontar objetos ao redor.',
    sim: 'Gestos, expressões e mostrar nos dedos o número de palavras e sílabas.',
    vai: 'Fazer a mímica',
    dica: ['Faça a mímica', 'Sem falar e sem sons. O time chuta em voz alta.'],
  },
};

// ---------- ajustes ----------
const LIVRE = 99;
const OPC_BARALHO = [
  {
    id: 'baralho',
    nome: 'Baralho',
    valores: [
      ['adulto', 'Adulto'],
      ['infantil', 'Infantil'],
      ['misto', 'Misto'],
    ],
    padrao: 'adulto',
  },
  {
    // o baralho infantil não tem difíceis, então ignora este ajuste
    id: 'nivel',
    nome: 'Palavras',
    valores: [
      ['todas', 'Todas'],
      ['faceis', 'Fáceis'],
      ['dificeis', 'Difíceis'],
    ],
    padrao: 'todas',
  },
  {
    id: 'trocas',
    nome: 'Trocas por vez',
    valores: [
      [0, '0'],
      [1, '1'],
      [3, '3'],
      [LIVRE, 'Livre'],
    ],
    padrao: 3,
  },
];
const OPC_ONDE = {
  id: 'onde',
  nome: 'Desenhar',
  valores: [
    ['tela', 'Na tela'],
    ['papel', 'No papel'],
  ],
  padrao: 'tela',
};
const OPC_MODO = {
  id: 'modo',
  nome: 'Como jogar',
  valores: [
    ['sorteio', 'Sorteio'],
    ['desenho', 'Desenho'],
    ['mimica', 'Mímica'],
  ],
  padrao: 'sorteio',
};
const sorteiaModo = (opc) => (opc.modo == 'sorteio' ? sorte(['desenho', 'mimica']) : opc.modo);

// completa um minigame do baralho comum; "modo" fixa o jeito de jogar, sem ele vale o ajuste "Como jogar"
const doBaralho = ({ modo, opcoes = [], ...m }) => ({
  baralho: true,
  secreta: true,
  cartas: [...CARTAS.values()],
  texto: (c) => c.p,
  vale(c, opc) {
    const dificil = DIFICEIS.includes(c.cat);
    if (opc.baralho == 'infantil') return !!(c.d & 2);
    if (opc.baralho == 'adulto' && !(c.d & 1)) return false;
    return opc.nivel == 'todas' || dificil == (opc.nivel == 'dificeis');
  },
  arruma: (c, opc) => ({ ...c, modo: modo || sorteiaModo(opc) }),
  // a primeira carta já foi vista antes do relógio; as seguintes passam pela carta secreta
  monta(area, carta, j) {
    if (j.vista) return joga(area, carta, j);
    area.innerHTML = `<div class="aviso">${I[MODOS[carta.modo].icone]} ${MODOS[carta.modo].nome}: só o líder olha</div>${segredoHTML(carta)}<div class="linha">${botaoTroca(j)}<button class="bt sol" data-vai>${MODOS[carta.modo].vai}</button></div>`;
    segura(area, carta);
    area.querySelector('[data-vai]').onclick = () => {
      som.toque();
      joga(area, carta, j);
      j.numeros();
    };
  },
  ...m,
  opcoes: [...opcoes, ...OPC_BARALHO],
});

// ---------- trocas ----------
const rotuloTroca = (j) => (j.trocas > LIVRE / 2 ? 'Trocar' : `Trocar (${j.trocas})`);
const botaoTroca = (j) => (j.trocas > 0 ? `<button class="bt clar" data-a="pula">${rotuloTroca(j)}</button>` : '');

// ---------- carta secreta: segurar para ver, soltar para esconder ----------
const faixaDaCategoria = (cat) => {
  const c = CATEGORIAS[cat];
  return `<div class="cat" style="--c:${c.cor};--t:${c.texto}">${I[c.icone]}<span>${c.nome}</span></div>`;
};
const tamanho = (p) => (p.length > 28 ? ' menor' : p.length > 14 ? ' media' : '');
const palavraHTML = (p) => `<div class="pal${tamanho(p)}">${esc(p)}</div>`;
function segredoHTML(carta) {
  const varias = Array.isArray(carta),
    c = varias ? { cor: '#17324a', texto: '#fff' } : CATEGORIAS[carta.cat];
  return `<div class="segredo" data-segura role="button" tabindex="0" aria-label="Segure para ver. Solte para esconder." style="--c:${c.cor};--t:${c.texto}">${varias ? `<div class="cat" style="--c:${c.cor};--t:${c.texto}">${I.cartas}<span>Cartinha de ${carta.length} palavras</span></div>` : faixaDaCategoria(carta.cat)}<div class="palco"><div class="dentro" aria-live="polite"></div><div class="capa">${I.olho}<span>Segure para ver</span></div></div></div>`;
}
function segura(raiz, carta) {
  const el = raiz.querySelector('[data-segura]'),
    dentro = el.querySelector('.dentro');
  let some = 0;
  const abreCarta = (e) => {
      e.preventDefault();
      if (el.classList.contains('aberto')) return;
      clearTimeout(some);
      dentro.innerHTML = Array.isArray(carta) ? listaHTML(carta) : palavraHTML(carta.p);
      el.classList.add('aberto');
      vibra(15);
    },
    fechaCarta = () => {
      if (!el.classList.contains('aberto')) return;
      el.classList.remove('aberto');
      // a palavra só sai depois que a capa desce
      some = setTimeout(() => (dentro.innerHTML = ''), 280);
    },
    tecla = (e) => e.key == ' ' || e.key == 'Enter';
  el.onpointerdown = (e) => {
    el.setPointerCapture?.(e.pointerId);
    abreCarta(e);
  };
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = el.onblur = fechaCarta;
  el.onkeydown = (e) => tecla(e) && abreCarta(e);
  el.onkeyup = (e) => tecla(e) && fechaCarta();
  el.oncontextmenu = (e) => e.preventDefault();
}
const listaHTML = (l) =>
  `<ul class="lista5">${l.map((c) => `<li style="--c:${CATEGORIAS[c.cat].cor}">${I[CATEGORIAS[c.cat].icone]}<span>${esc(c.p)}</span></li>`).join('')}</ul>`;
// rever a palavra durante o jogo: some sozinha em 5 segundos ou com um toque
function espia(area, carta) {
  area.querySelector('.espiada')?.remove();
  const o = document.createElement('div');
  o.className = 'espiada';
  o.innerHTML = `<div class="segredo">${faixaDaCategoria(carta.cat)}<div class="palco"><div class="dentro">${palavraHTML(carta.p)}</div></div></div><p>Toque para esconder</p>`;
  o.onclick = () => o.remove();
  area.append(o);
  setTimeout(() => o.remove(), 5000);
}

// ---------- jogando ----------
function joga(area, carta, j) {
  if (carta.modo == 'desenho' && j.opc.onde != 'papel') lousa(area, j);
  else {
    const [t, d] = MODOS[carta.modo].dica;
    area.innerHTML = `<div class="relogio"><div class="placa"><b data-seg></b><span>segundos</span></div><div class="dica"><b>${t}</b>${d}</div></div>`;
  }
  area.insertAdjacentHTML(
    'beforeend',
    `<div class="linha"><button class="bt clar" data-ver>Ver palavra</button>${botaoTroca(j)}</div><button class="bt ok" data-a="ok">Acertaram${j.valor > 1 ? ` (+${j.valor})` : ''}</button>`,
  );
  area.querySelector('[data-ver]').onclick = () => {
    som.toque();
    espia(area, carta);
  };
}
function lousa(area, j) {
  const cores = ['#17324a', '#ff4f6d', '#ff9a2b', '#12a874', '#1f7bff', '#8a5735'],
    grossuras = [3, 6, 12, 24],
    tracos = [];
  let cor = cores[0],
    g = 1,
    atual = null;
  area.innerHTML = `<div class="ferr">${cores.map((c, k) => `<button data-c="${c}" style="--p:${c}" aria-label="Cor ${k + 1}" aria-pressed="${!k}"></button>`).join('')}<button data-c="" aria-label="Borracha" aria-pressed="false">${I.borracha}</button><button data-f="grossura" aria-label="Espessura do traço"><i class="ponta"></i></button><button data-f="volta" aria-label="Desfazer">${I.volta}</button><button data-f="lixo" aria-label="Limpar">${I.lixo}</button></div><div class="quadro"><canvas aria-label="Área de desenho"></canvas></div>`;
  const c = area.querySelector('canvas'),
    x = c.getContext('2d'),
    ponta = area.querySelector('.ponta');
  const estilo = (s) => {
      x.strokeStyle = x.fillStyle = s.cor || '#fff';
      x.lineWidth = s.cor ? s.g : s.g * 3;
      x.lineCap = x.lineJoin = 'round';
      x.beginPath();
    },
    meio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    risca = (s) => {
      const p = s.p;
      estilo(s);
      if (p.length == 1) {
        x.arc(...p[0], x.lineWidth / 2, 0, 7);
        return x.fill();
      }
      x.moveTo(...p[0]);
      for (let k = 1; k < p.length - 1; k++) x.quadraticCurveTo(...p[k], ...meio(p[k], p[k + 1]));
      x.lineTo(...p.at(-1));
      x.stroke();
    },
    tudo = () => {
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      tracos.forEach(risca);
    },
    ajusta = () => {
      const r = c.getBoundingClientRect(),
        d = Math.min(2, devicePixelRatio || 1);
      if (!r.width) return;
      c.width = r.width * d;
      c.height = r.height * d;
      x.setTransform(d, 0, 0, d, 0, 0);
      tudo();
    },
    mostraPonta = () => (ponta.style.width = ponta.style.height = 5 + g * 5 + 'px'),
    xy = (e) => [e.offsetX, e.offsetY];
  new ResizeObserver(ajusta).observe(c);
  mostraPonta();
  c.onpointerdown = (e) => {
    e.preventDefault();
    c.setPointerCapture?.(e.pointerId);
    atual = { cor, g: grossuras[g], p: [xy(e)] };
    tracos.push(atual);
    risca(atual);
  };
  c.onpointermove = (e) => {
    if (!atual) return;
    const p = atual.p;
    p.push(xy(e));
    const n = p.length;
    estilo(atual);
    x.moveTo(...(n > 2 ? meio(p[n - 3], p[n - 2]) : p[0]));
    x.quadraticCurveTo(...p[n - 2], ...meio(p[n - 2], p[n - 1]));
    x.stroke();
  };
  c.onpointerup = c.onpointercancel = () => (atual = null);
  area.querySelector('.ferr').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('c' in b.dataset) {
      cor = b.dataset.c;
      area.querySelectorAll('[data-c]').forEach((y) => y.setAttribute('aria-pressed', y == b));
      return;
    }
    if (b.dataset.f == 'grossura') {
      g = (g + 1) % grossuras.length;
      return mostraPonta();
    }
    b.dataset.f == 'volta' ? tracos.pop() : (tracos.length = 0);
    tudo();
  };
  // miniatura do desenho para a conferência no fim da vez
  j.foto = () => {
    if (!tracos.length || !c.width) return;
    const m = document.createElement('canvas');
    m.width = 260;
    m.height = Math.round((c.height / c.width) * 260);
    m.getContext('2d').drawImage(c, 0, 0, m.width, m.height);
    return m.toDataURL('image/jpeg', 0.7);
  };
}
