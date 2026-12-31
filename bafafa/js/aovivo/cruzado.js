// js/aovivo/cruzado.js — celular do líder: o segredo (palavra, mapa, cartinha) vai para o aparelho do líder, de dois jeitos.
//  'qr'   (fora dos menus por enquanto) o jogo desenha um QR; o líder lê com a câmera nativa do próprio celular e abre a página estática c/index.html.
//         O segredo vai depois do # do link, então o navegador não o envia a nenhum servidor.
//  'vivo' partida com host e vários celulares (sala.js e vivo.js): o segredo vai direto, sem QR a cada palavra.
// O formato do segredo é o mesmo nos dois: 1~tipo~dados (m/d palavras, e mapa do Agente secreto, t tabu, g alvo do Sintonia, s na testa).
const CRUZADO = {
  chave: 'bafafaCartaoUrl',
  seg: 12, // segundos que o QR fica à mostra
  // na web (https) a pasta c/ fica ao lado do jogo; no APK é preciso informar o endereço nas Opções
  padrao() {
    // no APK o jogo roda em https://appassets..., que só serve o próprio jogo: não há pasta c/ ali
    if (!/^https?:$/.test(location.protocol) || location.hostname == 'appassets.androidplatform.net') return '';
    const dir = location.pathname.replace(/[^/]*$/, '').replace(/\/bafafa\/$/, '/');
    return location.origin + dir + 'c/';
  },
  url() {
    const u = String(guarda.le(this.chave, '') || '').trim();
    return (u || this.padrao()).split('#')[0];
  },
  guardaUrl(v) {
    v = String(v || '').trim();
    v ? guarda.poe(this.chave, v) : guarda.tira(this.chave);
  },
  // 'vivo' (sala ligada), 'qr' (endereço do cartão conhecido) ou '' (jogo normal)
  modo(opc) {
    if (opc.cruzado === 'vivo') return LIDER.ativo ? 'vivo' : '';
    if (opc.cruzado === 'qr' || opc.cruzado === true) return this.url() ? 'qr' : '';
    return '';
  },
  ativo(opc) {
    return this.modo(opc) != '';
  },
  campoHTML() {
    const aqui = this.padrao();
    return `<div class="seg cartao"><span>Endereço do cartão (para usar QR)</span><input id="cartao-url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${aqui || 'https://usuario.github.io/repositorio/c/'}" value="${esc(String(guarda.le(this.chave, '') || ''))}"></div><p class="nota">${aqui ? 'Deixe em branco para usar a pasta c/ deste jogo.' : 'Informe o endereço da pasta c/ publicada (por exemplo, no GitHub Pages).'}</p>`;
  },

  // ---- o que vai no QR (ou direto, no modo ao vivo) ----
  link(tipo, partes) {
    return `${this.url()}#1~${tipo}~${partes.join('~')}`;
  },
  payload: (link) => link.slice(link.indexOf('#') + 1),
  // palavras do baralho: cada uma começa pela letra da categoria
  cartinha(modo, cartas) {
    return this.link(
      modo[0],
      cartas.map((c) => c.cat + encodeURIComponent(c.p)),
    );
  },
  // Mapa do Agente secreto. chave: uma letra por palavra (A e B são os lados, N civil, X assassino).
  // Os times de cada lado vão como posições em BICHOS: "02-1" é o primeiro e o terceiro contra o segundo.
  agente({ chave, times, palavras }) {
    const l = times.map((ts) => ts.map((t) => BICHOS.findIndex((b) => b[0] == t.bicho)).join('')).join('-');
    return this.link('e', [chave, l, ...palavras.map(encodeURIComponent)]);
  },
  timesDe: (l) => l.split('-').map((x) => [...x].map((i) => BICHOS[i]).filter(Boolean).map(([bicho, nome, cor]) => ({ bicho, nome, cor }))),
  // além da cor, cada lado tem uma forma, para quem não distingue bem as cores
  SIMBOLO: ['<i class="forma" aria-hidden="true">◆</i>', '<i class="forma" aria-hidden="true">●</i>'],
  // O quadro. mapa: true mostra tudo (só para os líderes); toca: true deixa tocar nas fechadas; sel: a escolhida
  gradeAgente({ chave, times, palavras }, abertas, { mapa = false, toca = false, sel = -1 } = {}) {
    return `<div class="grade g25">${palavras
      .map((p, i) => {
        const c = chave[i],
          v = 'AB'.indexOf(c),
          aberta = abertas.has(i),
          ve = mapa || aberta,
          tipo = !ve ? '' : v >= 0 ? 'lado' : c == 'X' ? 'bomba' : 'nada',
          fala = !ve ? '' : v >= 0 ? times[v].map((t) => t.nome).join(' e ') : c == 'X' ? 'assassino' : 'civil';
        return `<button class="${tipo}${aberta ? ' aberta' : ''}${i == sel ? ' sel' : ''}" ${ve && v >= 0 ? `style="--c:${times[v][0].cor}"` : ''} ${toca && !aberta ? `data-v="p${i}"` : 'disabled'} aria-label="${esc(p)}${fala ? ', ' + fala : ''}">${ve && v >= 0 ? this.SIMBOLO[v] : ''}${ve && c == 'X' ? I.bomba : ''}<span class="${p.length > 10 ? 'l4' : p.length > 8 ? 'l3' : p.length > 6 ? 'l2' : ''}">${esc(p)}</span></button>`;
      })
      .join('')}</div>`;
  },

  // O que aparece no lugar da carta secreta: o QR (modo 'qr') ou o aviso de que a palavra foi ao celular do líder ('vivo').
  // Chamar CRUZADO.liga(raiz) depois de pôr o HTML na tela.
  html(modo, link, estado) {
    if (modo != 'vivo') return this.caixa(link);
    const ok = LIDER.carta(this.payload(link), estado);
    return `<div class="enviado${ok ? '' : ' falhou'}"><i>${ok ? I.certo : I.xis}</i><b>${ok ? 'Enviado ao celular do líder' : 'O celular do líder caiu'}</b><span>${ok ? 'Ele vê o segredo lá. Os outros não olham.' : 'Toque em Reenviar.'}</span><button type="button" class="bt clar" data-reenvia>Reenviar</button></div>`;
  },

  // ---- o QR na tela: escondido até tocar, some sozinho ----
  caixa(link) {
    let svg;
    try {
      svg = QR.svg(link);
    } catch {
      return '<div class="aviso">Esta rodada é grande demais para o QR. Jogue com um aparelho só.</div>';
    }
    return `<div class="qrcx" data-qr><div class="qrimg" aria-hidden="true">${svg}</div><button type="button" class="qrcapa">${I.olho}<span>Toque para mostrar o QR</span><small>Fica ${this.seg} segundos na tela. Só o líder olha.</small></button><i class="qrbarra"></i></div>`;
  },
  liga(raiz) {
    const re = raiz.querySelector('[data-reenvia]');
    if (re)
      re.onclick = () => {
        som.toque();
        re.textContent = LIDER.reenvia() ? 'Reenviado' : 'Sem conexão';
      };
    const cx = raiz.querySelector('[data-qr]');
    if (!cx) return;
    let t = 0;
    const esconde = () => {
      clearTimeout(t);
      cx.classList.remove('aberto');
    };
    cx.querySelector('.qrcapa').onclick = () => {
      som.toque();
      cx.classList.add('aberto');
      const b = cx.querySelector('.qrbarra');
      b.style.animation = 'none';
      void b.offsetWidth;
      b.style.animation = `qrbarra ${this.seg}s linear forwards`;
      clearTimeout(t);
      t = setTimeout(esconde, this.seg * 1000);
    };
    cx.querySelector('.qrimg').onclick = esconde;
    // se a tela é trocada, o QR não fica para trás
    const olho = new MutationObserver(() => {
      if (cx.isConnected) return;
      esconde();
      olho.disconnect();
    });
    olho.observe(raiz, { childList: true });
  },
};
// o campo de endereço grava ao digitar
document.addEventListener('input', (e) => e.target?.id == 'cartao-url' && CRUZADO.guardaUrl(e.target.value));
