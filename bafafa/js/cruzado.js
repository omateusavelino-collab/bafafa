// js/cruzado.js — celular do líder: o segredo (palavra, mapa, cartinha) vai para o aparelho do líder, de dois jeitos.
//  'qr'   o jogo desenha um QR; o líder lê com a câmera nativa do próprio celular e abre a página estática c/index.html.
//         O segredo vai depois do # do link, então o navegador não o envia a nenhum servidor.
//  'vivo' os dois celulares estão ligados na mesma rede (sala.js e vivo.js) e o segredo vai direto, sem QR a cada palavra.
// O formato do segredo é o mesmo nos dois: 1~tipo~dados (m/d palavras, a mapa, t tabu, r vice-versa, s na testa).
const OPC_CRUZADO = {
  id: 'cruzado',
  nome: 'Celular do líder',
  valores: [
    [false, 'Não'],
    ['qr', 'QR'],
    ['vivo', 'Ao vivo'],
  ],
  padrao: false,
};
// minigames em que o QR não faz sentido (dependem de resposta na hora): só o modo ao vivo
const OPC_VIVO = {
  id: 'cruzado',
  nome: 'Celular do líder',
  valores: [
    [false, 'Não'],
    ['vivo', 'Ao vivo'],
  ],
  padrao: false,
};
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
    return `<div class="seg cartao"><span>Endereço do cartão (modo cruzado)</span><input id="cartao-url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${aqui || 'https://usuario.github.io/repositorio/c/'}" value="${esc(String(guarda.le(this.chave, '') || ''))}"></div><p class="nota">${aqui ? 'Deixe em branco para usar a pasta c/ deste jogo.' : 'Informe o endereço da pasta c/ publicada (por exemplo, no GitHub Pages).'}</p>`;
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
  // chave: uma letra por palavra (A do time, B bomba, N nada)
  agente(chave, palavras) {
    return this.link('a', [chave, ...palavras.map(encodeURIComponent)]);
  },

  // O que aparece no lugar da carta secreta: o QR (modo 'qr') ou o aviso de que a palavra foi ao celular do líder ('vivo').
  // Chamar CRUZADO.liga(raiz) depois de pôr o HTML na tela.
  html(modo, link, estado) {
    if (modo != 'vivo') return this.caixa(link);
    const ok = LIDER.carta(this.payload(link), estado);
    return `<div class="enviado${ok ? '' : ' falhou'}"><i>${ok ? I.certo : I.xis}</i><b>${ok ? 'Enviado ao celular do líder' : 'Não chegou ao celular do líder'}</b><span>${ok ? 'Ele vê o segredo lá. Os outros não olham.' : 'Toque em Reenviar.'}</span><button type="button" class="bt clar" data-reenvia>Reenviar</button></div>`;
  },

  // ---- o QR na tela: escondido até tocar, some sozinho ----
  caixa(link) {
    let svg;
    try {
      svg = QR.svg(link);
    } catch {
      return '<div class="aviso">Esta rodada é grande demais para o QR. Jogue sem o modo cruzado.</div>';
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
