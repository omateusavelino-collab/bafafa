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
// cartinha: o líder vê várias palavras antes de começar e marca cada acerto (como a Cartinha 5 do Imagem & Ação+)
const OPC_CARTINHA = {
  id: 'cartinha',
  nome: 'Cartinha',
  valores: [
    [1, '1 palavra'],
    [3, '3 palavras'],
    [5, '5 palavras'],
  ],
  padrao: 1,
};
const OPC_ONDE = {
  id: 'onde',
  nome: 'Desenhar',
  valores: [
    ['tela', 'Na tela'],
    ['papel', 'No papel'],
  ],
  padrao: 'tela',
};
// completa um minigame do baralho comum; "modo" é desenho ou mimica
const doBaralho = ({ modo, opcoes = [], ...m }) => ({
  baralho: true,
  secreta: true,
  texto: (c) => (Array.isArray(c) ? '' : c.p),
  vale(c, opc) {
    const dificil = DIFICEIS.includes(c.cat);
    if (opc.baralho == 'infantil') return !!(c.d & 2);
    if (opc.baralho == 'adulto' && !(c.d & 1)) return false;
    return opc.nivel == 'todas' || dificil == (opc.nivel == 'dificeis');
  },
  // uma carta ou uma cartinha (lista de cartas)
  arruma: (c) => (Array.isArray(c) ? c.map((x) => ({ ...x, modo })) : { ...c, modo }),
  // a primeira carta já foi vista antes do relógio; as seguintes passam pela carta secreta
  monta(area, carta, j) {
    const varias = Array.isArray(carta),
      md = MODOS[[].concat(carta)[0].modo],
      vai = varias ? jogaVarias : joga;
    if (j.vista) return vai(area, carta, j);
    // celular do líder: ao vivo a palavra nova chega sozinha e o jogo segue; por QR, o líder lê o QR da palavra nova
    if (this.cartao && j.modo == 'vivo') {
      CRUZADO.html('vivo', this.cartao(carta, j.opc));
      vai(area, carta, j);
      return j.numeros();
    }
    if (this.cartao && j.modo == 'qr') {
      area.innerHTML = `<div class="aviso">${I[md.icone]} ${md.nome}: só o líder olha</div><p class="txt">Líder: leia o QR com a câmera do seu celular. Os outros não olham.</p>${CRUZADO.html('qr', this.cartao(carta, j.opc))}<div class="linha">${botaoTroca(j, carta)}<button class="bt sol" data-vai>${md.vai}</button></div>`;
      CRUZADO.liga(area);
      area.querySelector('[data-vai]').onclick = () => {
        som.toque();
        vai(area, carta, j);
        j.numeros();
      };
      return;
    }
    area.innerHTML = `<div class="aviso">${I[md.icone]} ${md.nome}: só o líder olha</div>${segredoHTML(carta)}<div class="linha">${botaoTroca(j)}<button class="bt sol" data-vai>${md.vai}</button></div>`;
    segura(area, carta);
    area.querySelector('[data-vai]').onclick = () => {
      som.toque();
      vai(area, carta, j);
      j.numeros();
    };
  },
  ...m,
  opcoes: [...opcoes, ...OPC_BARALHO],
});

// ---------- trocas ----------
const rotuloTroca = (j) => {
  const nome = j.opc.cartinha > 1 ? 'Trocar cartinha' : j.opc.grade ? 'Trocar quadro' : 'Trocar';
  return j.trocas > LIVRE / 2 ? nome : `${nome} (${j.trocas})`;
};
// numa cartinha com o celular do líder a troca no meio da vez não existe: ele já leu as palavras
const botaoTroca = (j, carta) => (j.trocas > 0 && !(j.modo && Array.isArray(carta)) ? `<button class="bt clar" data-a="pula">${rotuloTroca(j)}</button>` : '');

// ---------- carta secreta: segurar para ver, soltar para esconder ----------
const faixaDaCategoria = (cat) => {
  const c = CATEGORIAS[cat];
  return `<div class="cat" style="--c:${c.cor};--t:${c.texto}">${I[c.icone]}<span>${c.nome}</span></div>`;
};
const tamanho = (p) => (p.length > 28 ? ' menor' : p.length > 14 ? ' media' : '');
const palavraHTML = (p) => `<div class="pal${tamanho(p)}">${esc(p)}</div>`;
// uma cartinha: cada palavra na cor da sua categoria
const cartinhaHTML = (cartas) =>
  `<ul class="cinco">${cartas.map((c, i) => `<li style="--c:${CATEGORIAS[c.cat].cor};--t:${CATEGORIAS[c.cat].texto}"><b>${i + 1}</b>${I[CATEGORIAS[c.cat].icone]}<span>${esc(c.p)}</span></li>`).join('')}</ul>`;
function segredoHTML(carta) {
  if (Array.isArray(carta))
    return `<div class="segredo" data-segura role="button" tabindex="0" aria-label="Segure para ver. Solte para esconder." style="--c:#17324a;--t:#fff"><div class="cat" style="--c:#17324a;--t:#fff">${I.cartas}<span>Cartinha de ${carta.length} palavras</span></div><div class="palco"><div class="dentro" aria-live="polite"></div><div class="capa">${I.olho}<span>Segure para ver</span></div></div></div>`;
  const c = CATEGORIAS[carta.cat];
  return `<div class="segredo" data-segura role="button" tabindex="0" aria-label="Segure para ver. Solte para esconder." style="--c:${c.cor};--t:${c.texto}">${faixaDaCategoria(carta.cat)}<div class="palco"><div class="dentro" aria-live="polite"></div><div class="capa">${I.olho}<span>Segure para ver</span></div></div></div>`;
}
function segura(raiz, carta) {
  const el = raiz.querySelector('[data-segura]'),
    dentro = el.querySelector('.dentro');
  let some = 0;
  const abreCarta = (e) => {
      e.preventDefault();
      if (el.classList.contains('aberto')) return;
      clearTimeout(some);
      dentro.innerHTML = typeof carta == 'function' ? carta() : Array.isArray(carta) ? cartinhaHTML(carta) : palavraHTML(carta.p);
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
// rever a palavra no modo cruzado: o QR de novo, para o líder ler outra vez (fecha sozinho em 12 s)
function espiaQR(area, carta, j) {
  area.querySelector('.espiada')?.remove();
  const o = document.createElement('div');
  o.className = 'espiada';
  o.innerHTML = `<p>Líder: leia o QR de novo.</p>${CRUZADO.caixa(CRUZADO.cartinha(carta.modo, [carta]))}<button type="button" class="bt clar" data-fecha>Fechar</button>`;
  o.querySelector('[data-fecha]').onclick = () => o.remove();
  area.append(o);
  CRUZADO.liga(o);
  setTimeout(() => o.remove(), (CRUZADO.seg + 3) * 1000);
}
function joga(area, carta, j) {
  const modo = j.modo;
  if (carta.modo == 'desenho' && j.opc.onde != 'papel') lousa(area, j);
  else {
    const [t, d] = MODOS[carta.modo].dica;
    area.innerHTML = `<div class="relogio"><div class="placa"><b data-seg></b><span>segundos</span></div><div class="dica"><b>${t}</b>${d}</div></div>`;
  }
  area.insertAdjacentHTML(
    'beforeend',
    `<div class="linha"><button class="bt clar" data-ver>${modo == 'qr' ? 'QR do líder' : modo == 'vivo' ? 'Reenviar ao líder' : 'Ver palavra'}</button>${botaoTroca(j, carta)}</div><button class="bt ok" data-a="ok">Acertaram</button>`,
  );
  area.querySelector('[data-ver]').onclick = () => {
    som.toque();
    if (modo == 'qr') return espiaQR(area, carta, j);
    // ao vivo: manda de novo; se a conexão caiu, a palavra aparece aqui mesmo por 5 segundos
    if (modo == 'vivo' && LIDER.reenvia()) return vibra(20);
    espia(area, carta);
  };
}
// jogando com uma cartinha: o líder já viu as palavras; o time chuta e cada acerto é marcado.
// Com todas acertadas a vez termina. No modo cruzado as palavras estão só no celular do líder: aqui só se conta
// os acertos, e a conferência do fim da vez pede para marcar quais foram.
function jogaVarias(area, cartas, j) {
  const cruz = !!j.modo,
    md = MODOS[cartas[0].modo],
    n = cartas.length,
    feitas = new Set();
  const marca = (k) => {
    if (k == null || feitas.has(k)) return;
    feitas.add(k);
    som.certo();
    j.entrada(cartas[k], true);
    if (j.modo == 'vivo') LIDER.estado({ feitas: [...feitas] });
    if (feitas.size == n) return j.termina();
    lista();
  };
  const lista = () => {
    const el = area.querySelector('[data-lista]');
    if (cruz) {
      el.innerHTML = `<p class="conta5" aria-live="polite">${feitas.size} de ${n}</p><div class="pontinhos">${cartas.map((_, k) => `<i class="${k < feitas.size ? 'on' : ''}"></i>`).join('')}</div>`;
      return;
    }
    el.innerHTML = `<ul class="cartinha">${cartas
      .map((c, k) =>
        feitas.has(k)
          ? `<li class="feita"><span class="n">${k + 1}</span><span class="t">${esc(c.p)}</span>${I.certo}</li>`
          : `<li><span class="n">${k + 1}</span><span class="t">Palavra ${k + 1}</span><button type="button" class="bt clar" data-ver="${k}" aria-label="Ver a palavra ${k + 1}">${I.olho}</button><button type="button" class="bt ok" data-a="c${k}" aria-label="Acertaram a palavra ${k + 1}">${I.certo}</button></li>`,
      )
      .join('')}</ul>`;
    el.querySelectorAll('[data-ver]').forEach((b) => {
      b.onclick = () => {
        som.toque();
        espia(area, cartas[+b.dataset.ver]);
      };
    });
  };
  area.innerHTML = `<div class="dica"><b>${cruz ? `Líder: ${md.dica[0].toLowerCase()} das palavras do seu celular` : md.dica[0]}</b>${md.dica[1]}</div><div data-lista style="display:flex;flex-direction:column;gap:12px;flex:1;min-height:0"></div>${cruz ? '<button class="bt ok" data-a="mais">Acertaram uma palavra</button>' : botaoTroca(j)}`;
  lista();
  // acerto por palavra (botões c0, c1...; ao vivo, o próprio líder toca em cada uma) ou, por QR, só a contagem
  j.outra = (a) => (a == 'mais' ? marca(cartas.findIndex((_, k) => !feitas.has(k))) : a[0] == 'c' ? marca(+a.slice(1)) : null);
  // no fim, o que sobrou entra na conferência como não acertado
  j.aoFim = () => cartas.forEach((c, k) => !feitas.has(k) && j.entrada(c, false));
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
