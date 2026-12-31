// js/aovivo/vivo.js — jogar com vários celulares: quem é quem (HOST), o que vai para o líder (LIDER), as telas de entrada
// (VIVO) e a tela do celular de cada jogador (CONVIDADO). A conexão em si está em sala.js.
//   host       o APARELHO que roda o jogo. Fica à vista de todos e não é de nenhum time.
//   convidado  o celular de um jogador. Ao entrar, a pessoa diz o time e o nome.
//   líder      a PESSOA da rodada, que muda. O segredo vai só para o celular dela.
const vivoEl = $('#vivo');

// ---------- quem está em cada celular ----------
const HOST = {
  times: () => [], // [{bicho, nomes}] da partida atual
  // o minigame em que todos os celulares participam diz o que cada um deve ver: (cid) => mensagem
  tela: null,
  mandaTelas() {
    if (this.tela) for (const c of SALA.vivos()) SALA.envia(this.tela(c.cid), [c.cid]);
  },
  novo: false, // na sala de espera, quem entra pode acrescentar o próprio nome
  de: (b) => SALA.vivos().filter((c) => c.perfil?.b == b),
  // conta a cada celular os times, os nomes já ocupados e quem ele é
  difunde(so) {
    const ts = this.times();
    for (const c of SALA.cons.values()) {
      const t = c.perfil && ts.find((x) => x.bicho == c.perfil.b);
      if (c.perfil && (!t || (c.perfil.n && !t.nomes.includes(c.perfil.n)))) c.perfil = null;
    }
    const times = ts.map((t) => ({ b: t.bicho, nomes: t.nomes, ocupados: this.de(t.bicho).map((c) => c.perfil.n) }));
    for (const c of SALA.vivos()) if (!so || so == c.cid) SALA.envia({ k: 'sala', novo: this.novo, times, eu: c.perfil }, [c.cid]);
  },
  // o convidado disse quem é. Nada aqui é de confiança: o time tem de existir, e o nome é limpo e limitado.
  identifica(m, cid) {
    const c = SALA.cons.get(cid),
      t = this.times().find((x) => x.bicho == m.b);
    if (!c) return;
    if (!t) c.perfil = null;
    else {
      let n = String(m.n || '').replace(/[,;\s]+/g, ' ').trim().slice(0, 16);
      const ja = t.nomes.find((x) => x.toLowerCase() == n.toLowerCase());
      if (ja) n = ja;
      else if (n) {
        if (!this.novo || t.nomes.length >= JOGADORES.max) return this.difunde(cid);
        JOGADORES.poe(t.bicho, [...t.nomes, n].join(','));
      }
      const outro = n && [...SALA.cons.values()].find((x) => x != c && x.perfil?.b == t.bicho && x.perfil.n == n);
      if (outro?.vivo) return this.difunde(cid);
      // a mesma pessoa voltou por outro celular ou outra aba: ela assume o lugar do registro que caiu
      if (outro) {
        SALA.cons.delete(outro.cid);
        LIDER.alvos = LIDER.alvos.map((x) => (x == outro.cid ? cid : x));
      }
      c.perfil = { b: t.bicho, n };
    }
    this.difunde();
    LIDER.atualiza(cid);
    SALA._avisa('mudou', c);
  },
};

// ---------- o que o host manda ao líder da rodada ----------
const LIDER = {
  alvos: [], // cids que recebem o segredo: um, ou um por time nos duelos
  mesa: '', // o que os outros celulares mostram enquanto esperam
  ultima: null,
  ultimoEstado: null,
  emJogo: false,
  ultimoTempo: null,
  get ativo() {
    return SALA.host && SALA.vivos().some((c) => this.alvos.includes(c.cid));
  },
  envia(m) {
    return SALA.envia(m, this.alvos);
  },
  // palavra, mapa ou cartinha; "estado" opcional acompanha (palavras já abertas, acertos, negações)
  carta(payload, estado = {}) {
    this.ultima = { k: 'cartao', d: payload, e: estado };
    this.ultimoEstado = { ...estado };
    return this.envia(this.ultima);
  },
  reenvia() {
    if (!this.ultima) return false;
    return this.envia({ ...this.ultima, e: this.ultimoEstado || this.ultima.e || {} });
  },
  estado(e) {
    this.ultimoEstado = { ...(this.ultimoEstado || {}), ...(e || {}) };
    return this.envia({ k: 'est', e });
  },
  tempo(s) {
    this.ultimoTempo = s;
    return this.envia({ k: 's', s });
  },
  inicio() {
    this.emJogo = true;
    return this.envia({ k: 'ini' });
  },
  // acabou a vez: ninguém é mais o destino do segredo, e todos os celulares voltam a esperar
  espera(msg = '') {
    HOST.tela = null;
    this.alvos = [];
    this.mesa = msg;
    this.ultima = null;
    this.ultimoEstado = null;
    this.emJogo = false;
    this.ultimoTempo = null;
    if (SALA.host) SALA.envia({ k: 'espera', msg });
  },
  testa(m) {
    return this.envia({ k: 'testa', ...m });
  },
  // um celular entrou ou voltou: recebe de novo o que deveria estar vendo
  atualiza(cid) {
    if (HOST.tela) return SALA.envia(HOST.tela(cid), [cid]);
    if (!this.alvos.includes(cid)) return SALA.envia({ k: 'espera', msg: this.mesa }, [cid]);
    if (!this.ultima) return;
    SALA.envia({ ...this.ultima, e: this.ultimoEstado || {} }, [cid]);
    if (this.emJogo) SALA.envia({ k: 'ini' }, [cid]);
    if (this.ultimoTempo != null) SALA.envia({ k: 's', s: this.ultimoTempo }, [cid]);
  },
  // espera uma mensagem do líder que satisfaça "ok"; devolve-a, ou null se passar o prazo
  aguarda(ok, ms = 20000) {
    return new Promise((res) => {
      const fim = (v) => {
        clearTimeout(t);
        off();
        res(v);
      };
      const off = SALA.ouve((m, cid) => this.alvos.includes(cid) && ok(m) && fim(m)),
        t = setTimeout(() => fim(null), ms);
    });
  },
  // toques do líder viram os mesmos data-a dos botões do jogo; só passam os que o líder pode dar
  PERMITIDOS: /^(c\d{1,2}|T[+-])$/,

  // o celular do líder da rodada, se ele entrou com o próprio nome
  acha(t) {
    const n = liderDe(t);
    return n ? HOST.de(t.bicho).find((c) => c.perfil.n == n)?.cid : undefined;
  },
  // Decide para quais celulares vai o segredo desta vez. Devolve false se for para jogar só com o host.
  async escolhe(m, times) {
    this.espera(`${m.nome}. ${times.some(liderDe) ? (times.length > 1 ? 'Líderes: ' : 'Líder: ') : 'Vez de '}${times.map((t) => (liderDe(t) ? `${liderDe(t)} (${t.nome})` : t.nome)).join(', ')}`);
    const alvos = [];
    for (const t of times) {
      const cid = this.acha(t) || (await this.pede(m, t, times.length > 1));
      if (cid && !alvos.includes(cid)) alvos.push(cid);
    }
    this.alvos = alvos;
    return alvos.length > 0;
  },
  // o líder não tem celular conhecido (time sem nomes, ou ele não entrou): alguém do time se apresenta
  async pede(m, t, varios) {
    const n = liderDe(t);
    let pronto;
    const achou = new Promise((ok) => (pronto = ok));
    const chama = () => SALA.envia({ k: 'quem', n }, HOST.de(t.bicho).map((c) => c.cid));
    const offs = [
      SALA.ouve((x, cid) => x.k == 'lider' && HOST.de(t.bicho).some((c) => c.cid == cid) && pronto(cid)),
      SALA.aoEstado((e) => {
        if (e != 'mudou' && e != 'entrou') return;
        const cid = this.acha(t);
        cid ? pronto(cid) : setTimeout(chama, 50);
      }),
    ];
    const limpa = () => {
      offs.forEach((f) => f());
      aoSair.delete(limpa);
    };
    aoSair.add(limpa);
    chama();
    for (;;) {
      const tem = HOST.de(t.bicho).length;
      mostra(
        t.cor,
        `<div class="mg c">${foto(t, 'g')}<h2>${n ? `${esc(n)} é líder` : 'Quem é o líder?'}</h2><p class="txt">${
          !tem
            ? 'Nenhum celular deste time entrou na partida.'
            : n
              ? `O celular de <b>${esc(n)}</b> não está na partida. Alguém do time pode emprestar o seu: toque em <b>Usar o meu celular</b>.`
              : `<b>${t.nome}</b>: quem for o líder desta vez toca em <b>Sou o líder</b> no próprio celular.`
        }</p><button class="bt clar" data-v="ligar">Entrar com mais um celular</button><button class="bt clar" data-v="sem">${varios ? 'Olhar com o outro líder' : 'Usar o host desta vez'}</button></div>`,
      );
      const v = await Promise.race([clica(), achou.then((cid) => ({ cid }))]);
      if (v == 'ligar') {
        await VIVO.sala({ jogo: true });
        continue;
      }
      limpa();
      tela.onclick = null;
      SALA.envia({ k: 'espera', msg: this.mesa }, HOST.de(t.bicho).map((c) => c.cid));
      return v.cid;
    }
  },
};

SALA.ouve((m, cid) => {
  if (!SALA.host) return;
  if (m.k == 'eu') HOST.identifica(m, cid);
  if (m.k == 'ola') {
    HOST.difunde(cid);
    LIDER.atualiza(cid);
  }
});
SALA.aoEstado((e, c) => {
  if (!SALA.host || (e != 'entrou' && e != 'saiu')) return;
  HOST.difunde();
  if (e == 'entrou') LIDER.atualiza(c.cid);
});

// ---------- telas cheias do pareamento ----------
const VIVO = {
  mostra(html) {
    vivoEl.hidden = false;
    vivoEl.innerHTML = html;
  },
  esconde() {
    vivoEl.hidden = true;
    vivoEl.innerHTML = '';
    vivoEl.onclick = null;
  },
  clica() {
    return new Promise(
      (ok) =>
        (vivoEl.onclick = (e) => {
          const b = e.target.closest('[data-v]');
          if (!b || b.disabled) return;
          som.toque();
          vivoEl.onclick = null;
          ok(b.dataset.v);
        }),
    );
  },
  // o botão voltar do Android: cancela o que estiver aberto aqui
  voltar() {
    vivoEl.querySelector('[data-v="cancela"],[data-v="sair"]')?.click();
  },
  erro(e) {
    const n = (e?.name != 'Error' && e?.name) || e?.message || '';
    if (n == 'NotAllowedError' || n == 'SecurityError') return 'A câmera foi negada. Libere a câmera para o Bafafá nas configurações do aparelho e tente de novo.';
    if (n == 'NotFoundError' || n == 'OverconstrainedError') return 'Este aparelho não tem câmera disponível.';
    if (n == 'semcamera') return 'Aqui a câmera não está disponível. Use o app Bafafá atualizado ou abra o jogo por um endereço https.';
    if (n == 'semwebrtc') return 'Este aparelho não consegue criar a conexão direta (WebRTC).';
    if (n == 'semrede') return 'O aparelho não achou nenhum endereço de rede. Conecte-se ao Wi-Fi.';
    if (n == 'semservidor') return 'Sem acesso aos servidores de conexão pela internet. Confira a internet deste aparelho.';
    if (n == 'recusado') return 'O host não aceitou a entrada: a partida acabou ou a sala está cheia. Confira o código na tela do host.';
    if (n == 'semresposta') return 'Nenhuma sala respondeu. Confira o código, se a sala está aberta no host e se os dois aparelhos têm internet.';
    if (n.startsWith('seminternet:')) return `Este celular não alcançou nenhum servidor de conexão (${n.split(':')[1]} falharam). Confira a internet do celular.`;
    if (n == 'expirado') return 'Esta tentativa expirou. Gere um novo QR no host.';
    if (n == 'outro') return 'Este código é de outra tentativa. Gere um novo QR e leia de novo.';
    if (n == 'codigo') return 'Esse QR não serve para isso.';
    return 'Algo falhou: ' + (n || 'erro desconhecido') + '.';
  },
  aviso: (titulo, texto, botoes) => `<div class="mg c"><h2>${titulo}</h2><p class="txt">${texto}</p>${botoes}</div>`,
  urlRapida(token) {
    const base = /^https?:$/.test(location.protocol) && location.hostname != 'appassets.androidplatform.net' ? location.origin + location.pathname : '';
    return `${base}#p=${token}`;
  },
  // abrir a câmera cedo faz o navegador mostrar os endereços reais da rede em vez de nomes .local (só no modo manual)
  async quente() {
    if (!SALA.disponivel()) throw new Error('semwebrtc');
    if (!LEITOR.disponivel()) throw new Error('semcamera');
    return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  },
  // câmera + leitor de QR em modo texto (usa BarcodeDetector nativo quando disponível).
  // "valida(txt)" devolve {valor} se aceitou, ou {erroMsg} para continuar procurando sem fechar a câmera.
  async le(titulo, dica, valida) {
    this.mostra(
      `<div class="leitor"><video muted playsinline></video><div class="mira"><i></i></div><div class="faixaleitor"><b>${titulo}</b><span>${dica}</span><p class="erroleitor" role="status"></p><button class="bt clar" data-v="cancela">Cancelar</button></div></div>`,
    );
    const video = vivoEl.querySelector('video'),
      msg = vivoEl.querySelector('.erroleitor');
    let cam = null,
      saiu = false;
    const lido = new Promise(async (ok) => {
      try {
        cam = await LEITOR.camera(video, async (txt) => {
          try {
            const res = await valida(txt);
            if (res && res.erroMsg) {
              msg.textContent = res.erroMsg;
              return false;
            }
            ok({ valor: res && 'valor' in res ? res.valor : txt });
            return true;
          } catch (e) {
            ok({ erro: e });
            return true;
          }
        });
        if (saiu) cam.para();
      } catch (e) {
        ok({ erro: e });
      }
    });
    const v = await Promise.race([lido, this.clica()]);
    saiu = true;
    cam?.para();
    vivoEl.onclick = null;
    if (v?.erro) throw v.erro;
    return v?.valor ?? null;
  },
  qr(dados) {
    return `<div class="qrgrande">${QR.svg(dados, { borda: 3 })}</div>`;
  },

  // Sala de espera do host: um QR para todos, com a lista de quem já entrou. Devolve true para começar, false para voltar.
  // o = {times, novo, botao}, ou {jogo:true} para rever a sala no meio da partida.
  async sala(o) {
    SALA.abre();
    if (!o.jogo) {
      HOST.times = o.times;
      HOST.novo = !!o.novo;
    }
    HOST.difunde();
    const antes3d = M.pausa; // a sala cobre a tela toda
    M.pausa = true;
    let qr = '',
      aviso = '',
      visivel = true;
    const web = this.urlRapida('') != '#p=';
    const gera = async () => {
      aviso = 'Preparando o QR…';
      pinta();
      try {
        if (!SALA.rapidaDisponivel()) throw new Error('semservidor');
        qr = this.qr(this.urlRapida(await SALA.codigo()));
        aviso = '';
      } catch {
        aviso = 'Sem internet para o QR. Dá para ligar cada celular pelo Wi-Fi, no botão abaixo.';
      }
      pinta();
    };
    const falta = () => {
      if (o.jogo) return '';
      if (!SALA.vivos().length) return 'Esperando o primeiro celular';
      if (SALA.vivos().some((c) => !c.perfil)) return 'Falta alguém dizer quem é';
      return o.novo ? JOGADORES.falta(HOST.times().map((t) => t.bicho), 1) : '';
    };
    const lista = () =>
      HOST.times()
        .map((t) => {
          const [, nome, cor] = BICHOS.find((b) => b[0] == t.bicho),
            aqui = HOST.de(t.bicho),
            sem = t.nomes.filter((n) => !aqui.some((c) => c.perfil.n == n)),
            anon = aqui.filter((c) => !c.perfil.n).length;
          return `<li style="--c:${cor}">${foto(t)}<div><b>${nome}</b><p>${[
            ...aqui.filter((c) => c.perfil.n).map((c) => `<span class="on">${esc(c.perfil.n)}</span>`),
            ...(anon ? [`<span class="on">${anon} sem nome</span>`] : []),
            ...sem.map((n) => `<span>${esc(n)}</span>`),
          ].join('') || '<span>Ninguém entrou ainda</span>'}</p></div></li>`;
        })
        .join('');
    const pinta = () => {
      if (!visivel) return;
      const y = vivoEl.scrollTop,
        f = falta(),
        n = SALA.vivos().length;
      this.mostra(
        `<div class="mg sala"><h2>${o.jogo ? 'Celulares na sala' : 'Entrem na sala'}</h2><p class="txt">Este aparelho é o <b>host</b>: fica na mesa, à vista de todos. ${web ? 'Cada jogador aponta a câmera do próprio celular para o QR, ou toca em <b>Entrar</b> no Bafafá e digita o código.' : 'Em cada celular, abra o Bafafá, toque em <b>Entrar</b> e digite o código ou leia o QR.'}</p>${aviso ? `<div class="aviso">${aviso}</div>` : ''}${qr ? `<p class="codigo"><span>Código da sala</span><b>${SALA.codigoSala}</b></p>${qr}` : ''}<ul class="entrou">${lista()}</ul><p class="txt">${n == 1 ? '1 celular ligado' : `${n} celulares ligados`}. Nomes apagados ainda não entraram; quem não tem celular pode jogar assim mesmo.</p><button class="bt sol" data-v="ir" ${f ? 'disabled' : ''}>${f || o.botao || 'Voltar ao jogo'}</button><button class="bt clar" data-v="manual">Ligar um celular sem internet</button>${o.jogo ? '' : '<button class="bt clar" data-v="cancela">Voltar</button>'}</div>`,
      );
      vivoEl.scrollTop = y;
    };
    const off = SALA.aoEstado(pinta);
    gera();
    for (;;) {
      visivel = true;
      pinta();
      const v = await this.clica();
      if (v == 'manual') {
        visivel = false;
        await this.manual();
        continue;
      }
      visivel = false;
      off();
      this.esconde();
      M.pausa = antes3d;
      if (v == 'ir') {
        HOST.novo = false; // com a partida andando, a lista de nomes não muda mais
        HOST.difunde();
      }
      return v == 'ir';
    }
  },

  // sem internet: 2 QRs por celular, WebRTC direto na mesma rede Wi-Fi
  async manual() {
    for (;;) {
      this.mostra('<div class="mg c"><h2>Preparando…</h2><p class="txt">Se o aparelho pedir a câmera, permita: ela serve para ler o QR de resposta.</p></div>');
      let cod;
      try {
        const q = await this.quente();
        try {
          cod = await SALA.criar();
        } finally {
          q.getTracks().forEach((t) => t.stop());
        }
      } catch (e) {
        this.mostra(this.aviso('Não deu', this.erro(e), '<button class="bt" data-v="de novo">Tentar de novo</button><button class="bt clar" data-v="cancela">Voltar</button>'));
        if ((await this.clica()) == 'cancela') return;
        continue;
      }
      for (;;) {
        this.mostra(
          `<div class="mg c"><h2>1. Mostre este QR</h2><p class="txt">No celular que vai entrar, abra o Bafafá, toque em <b>Entrar</b> e aponte para cá. Os dois precisam estar no mesmo Wi-Fi.</p>${this.qr(cod)}<button class="bt sol" data-v="ler">2. Ler a resposta</button><button class="bt clar" data-v="cancela">Voltar</button></div>`,
        );
        if ((await this.clica()) == 'cancela') return SALA._desistePc();
        let ligou = false;
        try {
          const entrou = SALA.esperaEntrar(120000);
          const r = await this.le('Aponte para o QR do celular que vai entrar', 'Ele aparece depois que esse celular lê o QR do host.', async (txt) => {
            if (SALA.leRapido(txt)) return { erroMsg: 'Esse é o QR do host. Leia o QR de resposta do outro celular.' };
            let s;
            try {
              s = SINAL.decodifica(txt);
            } catch {
              return { erroMsg: 'Esse QR não é do Bafafá.' };
            }
            if (s.tipo != 1) return { erroMsg: 'Esse é o QR do host. Leia o QR de resposta do outro celular.' };
            await SALA.conclui(txt);
            return { valor: true };
          });
          if (!r) continue;
          this.mostra('<div class="mg c"><h2>Conectando…</h2></div>');
          ligou = await Promise.race([entrou, new Promise((ok) => setTimeout(() => ok(false), 15000))]);
        } catch (e) {
          this.mostra(this.aviso('Não deu', this.erro(e), '<button class="bt" data-v="ok">Tentar de novo</button>'));
          await this.clica();
          break; // gera um convite novo para não travar com uma tentativa expirada
        }
        if (ligou) return;
        this.mostra(
          this.aviso(
            'Não conectou',
            `Confira se os dois celulares estão no mesmo Wi-Fi (ou um no ponto de acesso do outro) e se a rede não bloqueia a comunicação entre aparelhos.<br><small>Endereços vistos aqui: ${esc(SALA.info || '—')}</small>`,
            '<button class="bt" data-v="de novo">Gerar QR novo</button><button class="bt clar" data-v="cancela">Voltar</button>',
          ),
        );
        if ((await this.clica()) == 'cancela') return SALA._desistePc();
        break;
      }
    }
  },

  // celular de um jogador: digita o código da sala ou lê o QR
  async entrar() {
    let aviso = '',
      txt = '';
    for (;;) {
      this.mostra(
        `<div class="mg c"><h2>Entrar numa sala</h2>${aviso ? `<div class="aviso">${aviso}</div>` : ''}<label class="meunome"><span>Digite o código que está na tela do host</span><input id="cod-sala" type="text" maxlength="9" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" value="${esc(txt)}"></label><button class="bt sol" data-v="codigo">Entrar</button><button class="bt clar" data-v="qr">${I.qr} Ler o QR</button><button class="bt clar" data-v="cancela">Voltar</button></div>`,
      );
      const campo = vivoEl.querySelector('#cod-sala');
      campo.onkeydown = (e) => e.key == 'Enter' && vivoEl.querySelector('[data-v="codigo"]').click();
      const v = await this.clica();
      if (v == 'cancela') return this.esconde();
      if (v == 'qr') return this.entrarSala();
      txt = campo.value;
      const alvo = SALA.doCodigo(txt);
      if (alvo) return this.entrarSala(alvo);
      aviso = 'O código tem 5 letras, sem vogais.';
    }
  },

  // celular de um jogador: lê o QR do host (pela internet, ou o manual de 2 QRs) e abre a tela de convidado
  async entrarSala(textoInicial = null) {
    let pendente = textoInicial;
    for (;;) {
      let lido = pendente;
      pendente = null;
      if (!lido) {
        try {
          lido = await this.le('Aponte para o QR do host', 'No host: Novo jogo › Criar sala.', (txt) => {
            if (SALA.leRapido(txt)) return { valor: { tipo: 'rapido', txt } };
            let s;
            try {
              s = SINAL.decodifica(txt);
            } catch {
              return { erroMsg: 'Esse QR não é do Bafafá.' };
            }
            if (s.tipo != 0) return { erroMsg: 'Esse é o QR de resposta. Leia o primeiro QR do host.' };
            return { valor: { tipo: 'manual', txt } };
          });
        } catch (e) {
          SALA.fecha();
          this.mostra(this.aviso('Não deu', this.erro(e), '<button class="bt" data-v="de novo">Tentar de novo</button><button class="bt clar" data-v="cancela">Cancelar</button>'));
          if ((await this.clica()) == 'cancela') return this.esconde(), false;
          continue;
        }
        if (!lido) return SALA.fecha(), this.esconde(), false;
      } else {
        lido = { tipo: 'rapido', txt: lido };
      }

      if (lido.tipo == 'rapido') {
        const passo = (msg) => this.mostra(`<div class="mg c"><h2>Conectando…</h2><p class="txt">${esc(msg)}</p><button class="bt clar" data-v="cancela">Cancelar</button></div>`);
        passo('Procurando o host…');
        let cancelado = false;
        const clicaCanc = this.clica().then((v) => {
          if (v == 'cancela') {
            cancelado = true;
            SALA.fecha();
          }
          return 'cancela';
        });
        let erro = null;
        for (let tent = 1; tent <= 2 && !cancelado; tent++) {
          try {
            const res = await Promise.race([
              SALA.entraRapido(lido.txt, tent > 1, (m) => {
                if (!cancelado) passo(m);
              }),
              clicaCanc,
            ]);
            if (res == 'cancela' || cancelado) {
              SALA.fecha();
              return this.esconde(), false;
            }
            erro = null;
            break;
          } catch (e) {
            erro = e;
            if (e.message == 'recusado' || e.message == 'semresposta' || cancelado) break;
            if (tent < 2) passo('Tentando de novo…');
          }
        }
        vivoEl.onclick = null;
        if (cancelado) return SALA.fecha(), this.esconde(), false;
        if (!erro) {
          await CONVIDADO.abre();
          return true;
        }
        SALA.fecha();
        this.mostra(
          this.aviso(
            'Não conectou',
            `${this.erro(erro)}`,
            '<button class="bt sol" data-v="de novo">Tentar de novo</button><button class="bt clar" data-v="cancela">Cancelar</button>',
          ),
        );
        if ((await this.clica()) == 'cancela') return this.esconde(), false;
        return this.entrar();
      }

      // caminho manual (2 QRs)
      let resp;
      try {
        resp = await SALA.aceita(lido.txt);
      } catch (e) {
        SALA.fecha();
        this.mostra(this.aviso('Não deu', this.erro(e), '<button class="bt" data-v="de novo">Tentar de novo</button><button class="bt clar" data-v="cancela">Cancelar</button>'));
        if ((await this.clica()) == 'cancela') return this.esconde(), false;
        continue;
      }
      this.mostra(
        `<div class="mg c"><h2>Agora mostre este QR</h2><p class="txt">No host, toque em <b>2. Ler a resposta</b> e aponte para cá.</p>${this.qr(resp)}<p class="txt">Aguardando a conexão…</p><button class="bt clar" data-v="cancela">Cancelar</button></div>`,
      );
      const r = await Promise.race([SALA.espera(120000).then((ok) => (ok ? 'ok' : 'falhou')), this.clica()]);
      if (r == 'ok') {
        await CONVIDADO.abre();
        return true;
      }
      SALA.fecha();
      if (r == 'cancela') return this.esconde(), false;
      this.mostra(
        this.aviso('Não conectou', `Confira se os dois celulares estão no mesmo Wi-Fi.<br><small>Endereços vistos aqui: ${esc(SALA.info || '—')}</small>`, '<button class="bt" data-v="de novo">Tentar de novo</button><button class="bt clar" data-v="cancela">Cancelar</button>'),
      );
      if ((await this.clica()) == 'cancela') return this.esconde(), false;
    }
  },

};

// ---------- tela do celular de cada jogador ----------
const CONVIDADO = {
  d: null,
  fase: 'espera', // espera | pre (antes do relógio) | jogo
  sala: null, // times e nomes que o host mandou
  eu: null, // {b, n}: quem usa este celular
  time: '', // time tocado na tela "Quem é você?"
  rascunho: '',
  msgMesa: '',
  soMsg: false,
  s: null,
  e: { feitas: new Set(), abertas: new Set() },
  escritos: [], // o que está sendo digitado na Dica única
  testa: null,
  saindo: 0,
  fim: null,
  jaLigou: false,
  religando: false,
  religaT: 0,
  religaMsg: '',
  analisa(p) {
    const t = p.split('~');
    if (t[0] != '1') return null;
    const dec = (x) => {
      try {
        return decodeURIComponent(x);
      } catch {
        return x;
      }
    };
    if (t[1] == 'm' || t[1] == 'd') {
      const modo = t[1] == 'm' ? 'mimica' : 'desenho';
      return { t: t[1], cartas: t.slice(2).map((x) => ({ cat: CATEGORIAS[x[0]] ? x[0] : 'P', p: dec(x.slice(1)), modo })) };
    }
    if (t[1] == 'e') {
      const d = { t: 'e', chave: t[2] || '', times: CRUZADO.timesDe(t[3] || ''), palavras: t.slice(4).map(dec) };
      return d.times.length == 2 && d.times.every((x) => x.length) && d.palavras.length == d.chave.length ? d : null;
    }
    if (t[1] == 't') return { t: 't', p: dec(t[2]), x: t.slice(3).map(dec) };
    if (t[1] == 'g') return { t: 'g', a: dec(t[2]), b: dec(t[3]), alvo: +t[4] || 0 };
    if (t[1] == 's') return { t: 's', p: dec(t[2]) };
    return null;
  },
  paraReliga() {
    this.religando = false;
    clearTimeout(this.religaT);
    this.religaT = 0;
  },
  tentaReligar(n) {
    if (!this.fim || !this.religando) return;
    this.religaMsg = `A conexão caiu. Tentando voltar sozinho (tentativa ${n})…`;
    this.desenha();
    SALA.reconecta((m) => {
      if (this.religando) {
        this.religaMsg = `${m} (tentativa ${n})`;
        const p = vivoEl.querySelector('[data-religa-msg]');
        if (p) p.textContent = this.religaMsg;
      }
    }).then(
      () => {
        this.paraReliga();
        this.religaMsg = '';
      },
      (e) => {
        if (!this.religando) return;
        if (e.message == 'recusado' || n >= 30) {
          this.paraReliga();
          this.religaMsg = VIVO.erro(e);
          this.desenha();
          return;
        }
        this.religaT = setTimeout(() => this.tentaReligar(n + 1), 2000);
      },
    );
  },
  abre() {
    return new Promise((ok) => {
      this.fim = ok;
      this.d = this.sala = this.eu = null;
      this.time = this.rascunho = this.msgMesa = '';
      this.fase = 'espera';
      this.s = null;
      acorda(true);
      M.pausa = true; // a ilha 3D fica atrás desta tela: não gasta bateria à toa
      this.jaLigou = SALA.ligada;
      this.paraReliga();
      this.religaMsg = '';
      const off = [
        SALA.ouve((m) => this.msg(m)),
        SALA.aoEstado((e) => {
          if (e == 'ligada') {
            this.jaLigou = true;
            this.paraReliga();
            this.religaMsg = '';
          } else if (e == 'caiu' && this.jaLigou && !this.religando && !SALA.motivoX && SALA._ultimoQR) {
            this.religando = true;
            this.tentaReligar(1);
            return;
          }
          this.desenha();
        }),
      ];
      this.limpa = () => {
        this.paraReliga();
        off.forEach((f) => f());
        SENSOR.para();
        acorda(false);
        M.pausa = false;
        vivoEl.oninput = vivoEl.onkeydown = null;
        VIVO.esconde();
        this.fim = null;
        ok();
      };
      vivoEl.onclick = (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (a) return this.toca(a);
        const v = e.target.closest('[data-v]')?.dataset.v;
        if (v == 'sair') {
          // dois toques seguidos, para não sair sem querer
          if (Date.now() - this.saindo < 3000) {
            SALA.fecha();
            return this.limpa();
          }
          this.saindo = Date.now();
          e.target.closest('[data-v]').textContent = 'Toque de novo';
        }
        if (v?.startsWith('time:')) {
          this.time = v.slice(5);
          this.desenha();
        }
        if (v == 'outro-time') {
          this.time = '';
          this.desenha();
        }
        if (v?.startsWith('nome:')) this.sou(this.sala.times.find((t) => t.b == this.time)?.nomes[+v.slice(5)]);
        if (v == 'com-nome') this.sou(this.rascunho);
        if (v == 'sem-nome') this.sou('');
        if (v == 'trocar') {
          this.time = this.rascunho = '';
          SALA.envia({ k: 'eu', b: '' });
        }
        if (v == 'mandar') {
          document.activeElement?.blur();
          SALA.envia({ k: 'texto', x: [...this.escritos] });
        }
        if (v == 'soulider') SALA.envia({ k: 'lider' });
        if (v == 'religar') {
          this.limpa();
          VIVO.entrar();
        }
      };
      vivoEl.onkeydown = (e) => {
        if (e.key != 'Enter' || !e.target.dataset?.dica) return;
        const prox = vivoEl.querySelector(`[data-dica="${+e.target.dataset.dica + 1}"]`);
        prox ? prox.focus() : vivoEl.querySelector('[data-v="mandar"]').click();
      };
      vivoEl.oninput = (e) => {
        if (e.target.dataset.dica) this.escritos[+e.target.dataset.dica] = e.target.value;
        if (e.target.id != 'meu-nome') return;
        this.rascunho = e.target.value;
        vivoEl.querySelector('[data-v="com-nome"]').disabled = !this.rascunho.trim();
      };
      this.desenha();
      SALA.envia({ k: 'ola' }); // pede os times, caso a primeira mensagem tenha chegado antes desta tela
    });
  },
  msg(m) {
    if (m.k == 'sala') {
      this.sala = m;
      this.eu = m.eu || null;
      if (!m.times.some((t) => t.b == this.time)) this.time = '';
      // não apaga o que a pessoa está digitando
      if (!this.eu && this.time && document.activeElement?.id == 'meu-nome') return;
      if (this.eu && document.activeElement?.dataset.dica) return;
    } else if (m.k == 'escreve') {
      const igual = this.d?.t == 'escreve' && this.d.p == m.p && this.d.papel == m.papel;
      if (!igual) this.escritos = [];
      // o host repete a mensagem quando alguém entra ou sai: não atrapalha quem está digitando
      else if (!m.erro && document.activeElement?.dataset.dica) return;
      this.d = { ...m, t: 'escreve' };
      this.fase = 'pre';
    } else if (m.k == 'quem') {
      this.d = { t: 'quem', n: m.n };
      this.fase = 'pre';
    } else if (m.k == 'cartao') {
      this.d = this.analisa(m.d);
      this.e = { feitas: new Set(m.e?.feitas || []), abertas: new Set(m.e?.abertas || []) };
      if (this.fase == 'espera') this.fase = 'pre';
      if (this.d?.t == 's') this.palavraTesta();
    } else if (m.k == 'est') {
      if (m.e?.feitas) this.e.feitas = new Set(m.e.feitas);
      if (m.e?.abertas) this.e.abertas = new Set(m.e.abertas);
    } else if (m.k == 'ini') this.fase = 'jogo';
    else if (m.k == 's') {
      this.s = m.s;
      const el = vivoEl.querySelector('.seg-num');
      if (el) {
        el.textContent = m.s;
        return;
      }
    } else if (m.k == 'espera') {
      this.d = null;
      this.fase = 'espera';
      this.s = null;
      this.testa = null;
      this.msgMesa = m.msg || '';
      this.soMsg = !!m.so; // a mensagem basta, sem a explicação geral
      SENSOR.para();
    } else if (m.k == 'testa') return this.msgTesta(m);
    this.desenha();
  },
  sou(n) {
    som.toque();
    document.activeElement?.blur();
    this.rascunho = '';
    SALA.envia({ k: 'eu', b: this.time, n });
  },
  // "Quem é você?": primeiro o time, depois o nome
  quemHTML() {
    const { times, novo } = this.sala,
      t = times.find((x) => x.b == this.time);
    if (!t)
      return `<h2>Qual é o seu time?</h2><div class="itens">${times
        .map(({ b, ocupados }) => {
          const [, nome] = BICHOS.find((x) => x[0] == b) || [b, b];
          return `<button class="item" data-v="time:${b}">${foto({ bicho: b })}<span><b>${esc(nome)}</b><small>${ocupados.length ? `${ocupados.length} já ${ocupados.length == 1 ? 'entrou' : 'entraram'}` : 'Ninguém entrou ainda'}</small></span></button>`;
        })
        .join('')}</div>`;
    return `<h2>Quem é você?</h2>${t.nomes.length ? `<div class="nomes">${t.nomes.map((n, i) => `<button class="bt clar" data-v="nome:${i}" ${t.ocupados.includes(n) ? 'disabled' : ''}>${esc(n)}</button>`).join('')}</div>` : ''}${novo ? `<label class="meunome"><span>${t.nomes.length ? 'Seu nome não está aqui?' : 'Escreva o seu nome'}</span><input id="meu-nome" type="text" maxlength="16" autocomplete="off" spellcheck="false" enterkeyhint="done" value="${esc(this.rascunho)}"></label><button class="bt sol" data-v="com-nome" ${this.rascunho.trim() ? '' : 'disabled'}>Entrar com este nome</button>` : ''}${t.nomes.length ? '' : '<button class="bt clar" data-v="sem-nome">Entrar sem nome</button>'}<button class="bt clar" data-v="outro-time">Outro time</button>`;
  },
  toca(a) {
    if (!LIDER.PERMITIDOS.test(a)) return;
    som.toque();
    if (a[0] == 'c') this.e.feitas.add(+a.slice(1));
    SALA.envia({ k: 'acao', a });
    this.desenha();
  },
  // ---- Na testa: o sensor está neste celular ----
  async msgTesta(m) {
    if (m.fase == 'prep') {
      this.testa = { frente: m.gesto != 'teto', pula: m.pula !== false, giro: 0, sensor: false };
      this.fase = 'pre';
      this.d = { t: 'prep' };
      this.desenha();
      const sensor = await SENSOR.liga();
      this.testa.sensor = sensor;
      if (sensor) {
        for (let em = 0; em < 6 && SALA.ligada; ) {
          await pausa(100);
          em = Math.abs(SENSOR.ultimo.face) < 0.4 ? em + 1 : 0;
        }
        this.testa.giro = testa_giro();
      }
      SALA.envia({ k: 'testa', fase: 'pronto', sensor, giro: this.testa.giro });
    } else if (m.fase == 'cont') {
      this.d = { t: 'cont', n: m.n };
      this.desenha();
    }
  },
  palavraTesta() {
    const T = this.testa;
    if (!T?.sensor || SENSOR.aoMudar) return;
    let pronto = true;
    SENSOR.aoMudar = ({ face }) => {
      if (Math.abs(face) < 0.4) pronto = true;
      if (!pronto || Math.abs(face) < 0.68) return;
      pronto = false;
      const acertou = (face < 0) == T.frente;
      if (!acertou && !T.pula) return;
      SALA.envia({ k: 'acao', a: acertou ? 'T+' : 'T-' });
      vibra(acertou ? 120 : 40);
    };
  },
  // ---- desenho da tela ----
  topo(titulo) {
    return `<div class="vvtopo"><i class="ponto ${SALA.ligada ? 'on' : ''}"></i><b>${esc(titulo)}</b><span class="livre"></span>${this.s != null ? `<b class="seg-num">${this.s}</b>` : ''}<button class="mini" data-v="sair">Sair</button></div>`;
  },
  desenha() {
    if (!this.fim) return;
    const d = this.d;
    if (this.religando) {
      return VIVO.mostra(
        `<div class="mg c"><h2>Reconectando…</h2><p class="txt" data-religa-msg>${esc(this.religaMsg || 'Tentando voltar para a sala…')}</p><button class="bt sol" data-v="religar">Digitar o código ou ler o QR</button><button class="bt clar" data-v="sair">Sair</button></div>`,
      );
    }
    if (SALA.estado == 'caiu' || SALA.estado == 'fora') {
      const msg = SALA.motivoX
        ? 'O host encerrou a partida. Para entrar em outra, use o código dela.'
        : this.religaMsg || 'A conexão com o host caiu. Para voltar, entre com o código de novo.';
      return VIVO.mostra(
        `<div class="mg c"><h2>Conexão perdida</h2><p class="txt">${esc(msg)}</p><button class="bt sol" data-v="religar">Entrar de novo</button><button class="bt clar" data-v="sair">Sair</button></div>`,
      );
    }
    let corpo = '',
      titulo = this.eu ? this.eu.n || 'Bafafá' : 'Bafafá';
    const time = this.eu && BICHOS.find((b) => b[0] == this.eu.b);
    if (this.sala && !this.eu) corpo = this.quemHTML();
    else if (d?.t == 'quem') {
      titulo = 'Vez do seu time';
      corpo = `<div class="vvcentro"><h2>${d.n ? `${esc(d.n)} é líder` : 'Quem é o líder?'}</h2><p class="txt">${d.n ? 'O celular dessa pessoa não está na partida. Empreste o seu: o segredo aparece aqui, e só ela olha.' : 'O líder desta vez toca no botão. O segredo aparece só no celular dele.'}</p><button class="bt sol" data-v="soulider">${d.n ? 'Usar o meu celular' : 'Sou o líder'}</button></div>`;
    } else if (!d || this.fase == 'espera') {
      corpo = `<div class="vvcentro">${time ? foto({ bicho: time[0] }, 'g') : `<div class="vvicone">${I.sinal}</div>`}<h2>${time ? `Seu time: ${time[1]}` : 'Entrando…'}</h2>${this.msgMesa ? `<div class="aviso">${esc(this.msgMesa)}</div>` : ''}${this.soMsg ? '' : '<p class="txt">Olhe para o host. Quando você for o líder da rodada, o segredo aparece aqui.</p>'}<button class="bt clar" data-v="trocar">Trocar de time ou nome</button></div>`;
    } else if (d.t == 'prep') {
      const T = this.testa;
      titulo = 'Na testa';
      corpo = `<div class="vvcentro"><h2>Celular na testa</h2><p class="txt">Deitado, com a tela virada para o time.${T?.sensor ? `<br><b>Acertou:</b> incline para ${T.frente ? 'frente' : 'trás'}.${T.pula ? `<br><b>Pular:</b> incline para ${T.frente ? 'trás' : 'frente'}.` : ''}` : '<br>Sem sensor de inclinação: o time toca nos botões do host.'}</p></div>`;
    } else if (d.t == 'cont') {
      titulo = 'Na testa';
      corpo = `<div class="vvcentro"><div class="conta321">${d.n}</div></div>`;
    } else if (d.t == 's') {
      titulo = 'Na testa';
      const ps = d.p.split(' '),
        maior = Math.max(...ps.map((p) => p.length), 4),
        giro = this.testa?.giro || 0;
      corpo = `<div class="testa"><div class="gira${giro ? ' deitado' : ''}" style="--g:${giro}deg"><div class="pal" style="--n:${maior};--l:${ps.length}">${esc(d.p)}</div></div></div>`;
    } else if (d.t == 'm' || d.t == 'd') {
      const modo = MODOS[d.cartas[0].modo];
      titulo = modo.nome;
      if (d.cartas.length == 1 || this.fase == 'pre') {
        const carta = d.cartas.length == 1 ? d.cartas[0] : d.cartas;
        corpo = `${segredoHTML(carta)}<div class="vale"><p>${I.xis}<span>${modo.nao}</span></p><p>${I.certo}<span>${modo.sim}</span></p></div>`;
      } else {
        corpo = `<p class="txt">Toque em ✓ a cada palavra que o time acertar.</p><ul class="cartinha">${d.cartas
          .map((c, k) => {
            const feita = this.e.feitas.has(k),
              cat = CATEGORIAS[c.cat];
            return `<li class="${feita ? 'feita' : ''}" style="--c:${cat.cor}"><span class="n">${k + 1}</span><span class="t">${esc(c.p)}</span>${feita ? I.certo : `<button type="button" class="bt ok" data-a="c${k}" aria-label="Acertaram ${esc(c.p)}">${I.certo}</button>`}</li>`;
          })
          .join('')}</ul>`;
      }
    } else if (d.t == 'e') {
      titulo = 'Agente secreto';
      corpo = `<p class="txt">${d.times.map((ts, v) => `${CRUZADO.SIMBOLO[v]} ${ts.map((t) => t.nome).join(' e ')}`).join(' contra ')}. Só os líderes olham.</p>${CRUZADO.gradeAgente(d, this.e.abertas, { mapa: true })}`;
    } else if (d.t == 't') {
      titulo = 'Língua presa';
      corpo = `<div class="carta nova"><div class="pal">${esc(d.p)}</div><div class="proib" aria-label="Palavras proibidas">${d.x.map((x) => `<span>${esc(x)}</span>`).join('')}</div></div><p class="txt">Dê as dicas sem usar a palavra nem as proibidas.</p>`;
    } else if (d.t == 'g') {
      titulo = 'Sintonia';
      corpo = `<div class="vvcentro"><h2>O alvo está aqui</h2>${SINTONIA.disco(d)}<p class="txt">Diga em voz alta uma dica que leve o time até o centro do alvo. Sem números, sem gestos e sem as palavras da escala.</p></div>`;
    } else if (d.t == 'escreve') {
      const rival = d.papel == 'bloqueio';
      titulo = rival ? 'Bloqueie uma dica' : 'Escreva em segredo';
      corpo = `<div class="escreve vvcentro"><p class="txt">A palavra é</p><div class="pal">${esc(d.p)}</div><p class="txt">${rival ? 'Que dica o outro time vai escrever? Se acertar, ela é anulada. Vale uma por time.' : d.n > 1 ? 'Escreva duas dicas de uma palavra cada. Se alguém escrever igual, elas caem.' : 'Escreva uma dica de uma palavra. Se alguém escrever igual, as duas caem.'}</p>${d.desafio ? `<div class="aviso">Desafio! ${esc(d.desafio)}.</div>` : ''}${d.erro ? `<div class="aviso" role="alert">${esc(d.erro)}</div>` : ''}</div>${Array.from({ length: d.n }, (_, k) => `<label class="meunome"><input data-dica="${k}" type="text" maxlength="${DICA.max}" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="${k < d.n - 1 ? 'next' : 'send'}" aria-label="${rival ? 'Bloqueio' : `Dica ${k + 1}`}" value="${esc(this.escritos[k] || '')}"></label>`).join('')}<button class="bt sol" data-v="mandar">Enviar</button>`;
    }
    VIVO.mostra(`<div class="mg">${this.topo(titulo)}${corpo}</div>`);
    const seg = vivoEl.querySelector('[data-segura]');
    if (seg && d) segura(vivoEl, d.cartas.length == 1 ? d.cartas[0] : d.cartas);
  },
};
// de que lado o celular está deitado, para a palavra aparecer de pé para o time (igual ao Na testa)
function testa_giro() {
  const { lado, pe } = SENSOR.ultimo;
  if (innerWidth > innerHeight || Math.abs(pe) > Math.abs(lado)) return 0;
  return lado > 0 ? -90 : 90;
}
