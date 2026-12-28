// js/cruzado.js — modo cruzado: o líder vê o segredo no próprio celular, lendo um QR com a câmera nativa do aparelho.
// O jogo não usa câmera nem rede: ele só desenha o QR. O link abre a página estática c/index.html, e o segredo vai depois
// do # (o navegador não envia essa parte a nenhum servidor).
const OPC_CRUZADO = { id: 'cruzado', nome: 'Líder no próprio celular', valores: NAO_SIM, padrao: false };
const CRUZADO = {
  chave: 'bafafaCartaoUrl',
  seg: 12, // segundos que o QR fica à mostra
  // na web (https) a pasta c/ fica ao lado do jogo; no APK é preciso informar o endereço nas Opções
  padrao() {
    if (!/^https?:$/.test(location.protocol)) return '';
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
  ativo(opc) {
    return !!opc.cruzado && !!this.url();
  },
  campoHTML() {
    const aqui = this.padrao();
    return `<div class="seg cartao"><span>Endereço do cartão (modo cruzado)</span><input id="cartao-url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${aqui || 'https://usuario.github.io/repositorio/c/'}" value="${esc(String(guarda.le(this.chave, '') || ''))}"></div><p class="nota">${aqui ? 'Deixe em branco para usar a pasta c/ deste jogo.' : 'Informe o endereço da pasta c/ publicada (por exemplo, no GitHub Pages).'}</p>`;
  },

  // ---- o que vai no QR ----
  link(tipo, partes) {
    return `${this.url()}#1~${tipo}~${partes.join('~')}`;
  },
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
