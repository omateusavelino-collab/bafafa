// js/nucleo/ui.js — peças de interface usadas por todo o jogo: painel, telas, avisos, ícones e times.
const $ = (s) => document.querySelector(s),
  painel = $('#painel'),
  tela = $('#tela'),
  hud = $('#hud'),
  faixa = $('#faixa'),
  conta = $('#conta'),
  cortina = $('#cortina'),
  modal = $('#modal');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
  sorte = (l) => l[Math.floor(Math.random() * l.length)];
const sv = (d, v = '0 0 24 24') =>
  `<svg class="i" viewBox="${v}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  moeda: sv('<circle cx="12" cy="12" r="9.5" fill="#ffc321" stroke="#c98600"/><path d="M12 8v8" stroke="#c98600"/>'),
  trofeu: sv(
    '<path d="M6 3h12v5a6 6 0 0 1-12 0z" fill="#ffc321" stroke="#c98600"/><path d="M12 14v4M8 21h8M6 5H3c0 4 1.500 5 4 5M18 5h3c0 4-1.500 5-4 5" stroke="#c98600"/>',
  ),
  dado: sv(
    '<rect x="2" y="7" width="13" height="13" rx="3"/><path d="M9 4.500 11 3h8a2 2 0 0 1 2 2v8l-2 2"/><path d="M6 11h.01M11 16h.01"/>',
  ),
  tempo: sv('<path d="M6 3h12M6 21h12M7 3c0 5 10 13 10 18M17 3C17 8 7 16 7 21"/>'),
  praga: sv('<path d="M12 12a2 2 0 1 1 2 2 5 5 0 1 1 3-6 8 8 0 1 1-13 1"/>'),
  escudo: sv('<path d="M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6z"/>'),
  som: sv('<path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>'),
  mudo: sv('<path d="M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4"/>'),
  olho: sv('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  sinal: sv('<path d="M2 9a15 15 0 0 1 20 0M5.500 12.500a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 19.500h.01"/>'),
  cartas: sv('<rect x="3" y="6" width="12" height="15" rx="2"/><path d="M7 3h11a2 2 0 0 1 2 2v12"/>'),
  qr: sv('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v1M14 20h1M18 18h3v3h-3z"/>'),
  volta: sv('<path d="M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12h-3"/>'),
  lixo: sv('<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>'),
  mar: sv('<path d="M2 9c3-3 5-3 7 0s5 3 7 0 4-2 6-1M2 16c3-3 5-3 7 0s5 3 7 0 4-2 6-1"/>'),
  ponte: sv('<path d="M2 17h20M4 7v13M20 7v13M4 8c4 7 12 7 16 0M9 12v5M15 12v5"/>'),
  pausa: sv('<path d="M8 5v14M16 5v14"/>'),
  seta: sv('<path d="M15 5l-7 7 7 7"/>'),
  jogar: sv('<path d="M7 4l13 8-13 8z" fill="currentColor"/>'),
  salvo: sv('<path d="M5 3h11l3 3v15H5zM8 3v6h7V3M8 21v-7h8v7"/>'),
  opcoes: sv(
    '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
  ),
  testa: sv(
    '<rect x="5" y="2.500" width="14" height="7.500" rx="2"/><path d="M7.500 10v3a4.500 4.500 0 0 0 9 0v-3M4 21.500c1-3 4-4 8-4s7 1 8 4"/>',
  ),
  troca: sv('<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>'),
  agente: sv(
    '<path d="M2.500 10.500h19M6 10.500 8 4h8l2 6.500"/><circle cx="7.500" cy="16" r="3"/><circle cx="16.500" cy="16" r="3"/><path d="M10.500 16h3"/>',
  ),
  bomba: sv(
    '<circle cx="10.500" cy="14" r="7" fill="currentColor"/><path d="M15.500 9l2.500-2.500M18 6.500c0-2 2-2 3-1"/>',
  ),
  engrenagem: sv(
    '<path d="M18.8 10.3L21.9 10.3L21.9 13.7L18.8 13.7L18.0 15.6L20.2 17.8L17.8 20.2L15.6 18.0L13.7 18.8L13.7 21.9L10.3 21.9L10.3 18.8L8.4 18.0L6.2 20.2L3.8 17.8L6.0 15.6L5.2 13.7L2.1 13.7L2.1 10.3L5.2 10.3L6.0 8.4L3.8 6.2L6.2 3.8L8.4 6.0L10.3 5.2L10.3 2.1L13.7 2.1L13.7 5.2L15.6 6.0L17.8 3.8L20.2 6.2L18.0 8.4z" stroke-width="2"/><circle cx="12" cy="12" r="3" stroke-width="2"/>',
  ),
  vulcao: sv(
    '<path d="M3 20 9 8h6l6 12zM9 8l1.500 4 1.500-2 1.500 2L15 8M12 5V3M8.500 5 7.500 3.500M15.500 5l1-1.500"/>',
  ),
  ancora: sv('<circle cx="12" cy="5" r="2.300"/><path d="M12 7.500V21M8 11h8M4 14c0 4 4 7 8 7s8-3 8-7"/>'),
  tirolesa: sv(
    '<path d="M2 4l20 6M12 7v4M9 11h6"/><circle cx="12" cy="14.500" r="2"/><path d="M12 16.500V19l-2 3M12 19l2 3"/>',
  ),
  mais: sv('<path d="M12 5v14M5 12h14"/>'),
  menos: sv('<path d="M5 12h14"/>'),
  girar: sv('<path d="M20 12a8 8 0 1 1-2.500-5.800M20 3v5h-5"/>'),
  sliders: sv(
    '<g stroke-width="2"><path d="M3 5.500h10.500M18.500 5.500H21M3 12h2.500M10.500 12H21M3 18.500h10.500M18.500 18.500H21"/><circle cx="16" cy="5.500" r="2.500"/><circle cx="8" cy="12" r="2.500"/><circle cx="16" cy="18.500" r="2.500"/></g>',
  ),
  ajuda: sv(
    '<circle cx="12" cy="12" r="9.500"/><path d="M9.500 9.500a2.600 2.600 0 1 1 3.500 2.500c-.8.4-1 .8-1 1.700M12 17h.01"/>',
  ),
  lapis: sv('<path d="M4 20l1-5L16 4l4 4L9 19zM13 7l4 4"/>'),
  boca: sv('<path d="M4 5h16v11h-9l-5 4v-4H4zM8 8l8 5M16 8l-8 5"/>'),
  borracha: sv('<path d="M8 20h12M5 15l9-10 6 5.500-8 9.500H9z"/>'),
  certo: sv('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  xis: sv('<path d="M6 6l12 12M18 6L6 18"/>'),
  pino: sv('<path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'),
  caixa: sv('<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>'),
  raio: sv('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  chama: sv('<path d="M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.200 1 2 2 2 0-3-1-5 1-8z"/>'),
  ingresso: sv(
    '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.200a1.800 1.800 0 0 0 0 3.600V16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.200a1.800 1.800 0 0 0 0-3.600z"/><path d="M14 6v12" stroke-dasharray="2 3"/>',
  ),
  medidor: sv('<path d="M3 18a9 9 0 0 1 18 0z"/><path d="M12 18l4-6"/>'),
  lampada: sv('<path d="M9 18h6M10 21h4M8.500 15a6 6 0 1 1 7 0v0H8.500z"/>'),
  aspas: sv('<path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5"/>'),
  mimica: sv('<circle cx="12" cy="4.500" r="2.500"/><path d="M12 8v7M4 6l8 3 8-3M8 21l4-6 4 6"/>'),
};
const BICHOS = [
  ['capivara', 'Capivaras', '#ff6a2b'],
  ['tucano', 'Tucanos', '#1f7bff'],
  ['onca', 'Onças', '#8a4be8'],
  ['sapo', 'Sapos', '#ff3f8e'],
];
const FOTO = {};
for (const [b, , c] of BICHOS) FOTO[b] = M.retrato(b, c);
const foto = (t, c = '') => `<img class="${c}" src="${FOTO[t.bicho]}" alt="">`;
const novosTimes = (ids) =>
  BICHOS.filter((b) => ids.includes(b[0])).map(([bicho, nome, cor]) => ({
    bicho,
    nome,
    cor,
    casa: 0,
    moedas: 10,
    trofeus: 0,
    itens: [],
    mal: false,
    extra: 0,
    acertos: 0,
    jogadores: JOGADORES.de(bicho),
    lider: 0, // quantas vezes a liderança já rodou; quem usa é liderDe
  }));

// Nomes de cada time, lembrados neste aparelho. São opcionais: sem nomes, o time escolhe o líder na hora.
const JOGADORES = {
  chave: 'bafafaJogadores',
  max: 12,
  de(b) {
    const l = guarda.le(this.chave, {})[b];
    return Array.isArray(l) ? l.slice() : [];
  },
  poe(b, texto) {
    const nomes = texto
      .split(/[,;\n]/)
      .map((n) => n.trim().slice(0, 16))
      .filter(Boolean)
      .slice(0, this.max);
    guarda.poe(this.chave, { ...guarda.le(this.chave, {}), [b]: nomes });
  },
  html(ids) {
    const l = BICHOS.filter((b) => ids.includes(b[0]));
    return l.length
      ? `<div class="jogs"><h3>Quem joga?</h3>${l.map(([b, n, c]) => `<label style="--c:${c}"><span>${n}</span><input type="text" data-jog="${b}" maxlength="220" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="Ana, Beto, Caio" value="${esc(this.de(b).join(', '))}"></label>`).join('')}<p class="nota">Separe os nomes com vírgula. O jogo escolhe o líder de cada rodada, em rodízio.</p></div>`
      : '';
  },
  // o que impede de começar, ou '' se está tudo certo
  // umNome: com vários celulares, os outros nomes ainda podem chegar pela sala de espera
  falta(ids, min, umNome) {
    if (ids.length < min) return min == 1 ? 'Escolha um time' : `Escolha ${min} times ou mais`;
    if (umNome) return '';
    const so = BICHOS.find((b) => ids.includes(b[0]) && this.de(b[0]).length == 1);
    return so ? `${so[1]}: falta mais um nome` : '';
  },
  botao(ids, min, rotulo, umNome = false) {
    const f = this.falta(ids, min, umNome);
    return `<button class="bt" data-v="ir" data-min="${min}" data-rotulo="${rotulo}" ${umNome ? 'data-um' : ''} ${f ? 'disabled' : ''}>${f || rotulo}</button>`;
  },
};
document.addEventListener('input', (e) => {
  const b = e.target.dataset?.jog;
  if (!b) return;
  JOGADORES.poe(b, e.target.value);
  const ir = painel.querySelector('[data-v="ir"]');
  if (!ir) return;
  const f = JOGADORES.falta(
    [...painel.querySelectorAll('[data-jog]')].map((x) => x.dataset.jog),
    +ir.dataset.min,
    'um' in ir.dataset,
  );
  ir.disabled = !!f;
  ir.textContent = f || ir.dataset.rotulo;
});
// nome do líder da rodada, ou '' se o time não cadastrou nomes
const liderDe = (t) => (t.jogadores?.length ? t.jogadores[(t.lider || 0) % t.jogadores.length] : '');
// põe o nome no lugar do primeiro "o líder" de um texto; já devolve HTML seguro
const comLider = (txt, t) => (liderDe(t) ? txt.replace(/o líder/i, () => `<b>${esc(liderDe(t))}</b>`) : txt);

// Sair no meio de qualquer coisa: tudo o que estava esperando é abandonado e nunca continua.
let geracao = 0,
  pausado = false;
const aoSair = new Set();
function interrompe() {
  geracao++;
  for (const f of aoSair) f();
  aoSair.clear();
  painel.onclick = tela.onclick = null;
  painel.classList.remove('on');
  tela.hidden = true;
  tela.innerHTML = '';
  faixa.innerHTML = '';
  conta.style.opacity = 0;
  hud.hidden = true;
  M.reinicia();
}
function pausa(ms) {
  const g = geracao;
  return new Promise((ok) => {
    const v = () => {
      if (g != geracao) return;
      pausado ? setTimeout(v, 100) : ok();
    };
    setTimeout(v, ms);
  });
}

async function anuncio(t, s = '', ms = 1500) {
  faixa.innerHTML = `<div>${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</div>`;
  await M.wait(ms / 1000);
  faixa.innerHTML = '';
}
// mostra um painel e espera a escolha; botões têm data-v. Passar o mesmo nome em "pagina" mantém a rolagem ao redesenhar.
let paginaAtual = '';
function pergunta(html, pagina = '') {
  const y = pagina && pagina == paginaAtual ? painel.firstChild?.scrollTop || 0 : 0;
  paginaAtual = pagina;
  painel.innerHTML = `<div class="cx">${html}</div>`;
  painel.firstChild.scrollTop = y;
  painel.classList.add('on');
  M.folga = painel.offsetHeight;
  return new Promise(
    (ok) =>
      (painel.onclick = (e) => {
        const b = e.target.closest('[data-v]');
        if (!b || b.disabled) return;
        som.toque();
        painel.onclick = null;
        painel.classList.remove('on');
        M.folga = 0;
        ok(b.dataset.v);
      }),
  );
}
const quem = (t, h, p) => `<div class="quem">${foto(t)}<div><h2>${esc(h)}</h2><p>${esc(p)}</p></div></div>`;
const cabeca = (t, lado = '') =>
  `<div class="cab"><button data-v="sair" aria-label="Voltar">${I.seta}</button><h2>${esc(t)}</h2>${lado}</div>`;
// linha de opção: valores=[[valor,rótulo],...]; o botão devolve "chave:índice"
const seg = (nome, chave, valores, atual) =>
  `<div class="seg"><span>${nome}</span>${valores.map(([v, r], i) => `<button data-v="${chave}:${i}" aria-pressed="${v === atual}">${r}</button>`).join('')}</div>`;
// o mesmo que seg, para escolhas que precisam de explicação: valores=[[valor,rótulo,explicação],...]
const escolhas = (nome, chave, valores, atual) =>
  `<div class="escolhas" role="group" aria-label="${nome}"><span>${nome}</span>${valores.map(([v, r, x], i) => `<button data-v="${chave}:${i}" aria-pressed="${v === atual}"><b>${r}</b><small>${typeof x == 'function' ? x() : x}</small></button>`).join('')}</div>`;
// como a partida é jogada; escolhido em "Novo jogo" e nos minigames avulsos
const MODOS_DE_JOGO = [
  ['um', 'Um aparelho só', 'Ele passa de mão em mão. O líder olha o segredo escondido e devolve.', 'jogar'],
  ['varios', 'Criar sala', 'Este aparelho vira o host e fica na mesa. Cada um entra com o próprio celular, por código ou QR, e o segredo vai só para o líder da rodada.', 'sinal'],
];
const escolheTimes = (ids) =>
  `<div class="esc">${BICHOS.map(([b, n, c]) => `<button class="bicho" style="--c:${c}" data-v="time:${b}" aria-pressed="${ids.includes(b)}">${foto({ bicho: b })}${n}</button>`).join('')}</div>`;
const alterna = (l, x, ordem) => ordem.filter((k) => (k == x ? !l.includes(k) : l.includes(k)));

// telas cheias (minigames)
async function fecha() {
  cortina.classList.add('on');
  await pausa(460);
}
async function abre() {
  await pausa(60);
  cortina.classList.remove('on');
  await pausa(380);
}
function mostra(cor, html) {
  tela.hidden = false;
  tela.style.setProperty('--k', cor);
  tela.innerHTML = html + `<button class="pausar" data-pausa aria-label="Pausar">${I.pausa}</button>`;
}
const clica = () =>
  new Promise(
    (ok) =>
      (tela.onclick = (e) => {
        const b = e.target.closest('[data-v]');
        if (b) {
          som.toque();
          tela.onclick = null;
          ok(b.dataset.v);
        }
      }),
  );

// mantém a tela acesa enquanto o relógio corre, onde o aparelho permite
let travaTela = null;
async function acorda(sim) {
  const antes = travaTela;
  travaTela = null;
  try {
    const nova = sim ? navigator.wakeLock?.request('screen') : null;
    travaTela = nova;
    await nova;
    (await antes)?.release();
  } catch {}
}
