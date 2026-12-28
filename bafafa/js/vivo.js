// js/vivo.js — modo ao vivo: telas de pareamento (QR + câmera), tela do celular do líder e o que o jogo envia a ele.
// Papéis: o celular do JOGO roda a partida e fica à vista de todos; o celular do LÍDER recebe o segredo
// (palavra, mapa, cartinha) e devolve toques e inclinações. Veja sala.js para a conexão em si.
const vivoEl = $('#vivo');

// ---------- o que o jogo manda ao líder ----------
const LIDER = {
  ultima: null,
  get ativo() {
    return SALA.ligada && SALA.papel == 'jogo';
  },
  // palavra, mapa ou cartinha; "estado" opcional acompanha (palavras já abertas, acertos, negações)
  carta(payload, estado = {}) {
    this.ultima = { k: 'cartao', d: payload, e: estado };
    return SALA.envia(this.ultima);
  },
  reenvia() {
    return this.ultima ? SALA.envia(this.ultima) : false;
  },
  estado: (e) => SALA.envia({ k: 'est', e }),
  tempo: (s) => SALA.envia({ k: 's', s }),
  inicio: () => SALA.envia({ k: 'ini' }),
  espera(msg = '') {
    this.ultima = null;
    return SALA.envia({ k: 'espera', msg });
  },
  testa: (m) => SALA.envia({ k: 'testa', ...m }),
  // espera uma mensagem do líder que satisfaça "ok"; devolve-a, ou null se passar o prazo
  aguarda(ok, ms = 20000) {
    return new Promise((res) => {
      const fim = (v) => {
        clearTimeout(t);
        off();
        res(v);
      };
      const off = SALA.ouve((m) => ok(m) && fim(m)),
        t = setTimeout(() => fim(null), ms);
    });
  },
  // toques do líder viram os mesmos data-a dos botões do jogo; só passam os que o líder pode dar
  PERMITIDOS: /^(c\d{1,2}|n\d{1,2}|T[+-])$/,
};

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
    const n = e?.name || e?.message || '';
    if (n == 'NotAllowedError' || n == 'SecurityError') return 'A câmera foi negada. Libere a câmera para o Bafafá nas configurações do aparelho e tente de novo.';
    if (n == 'NotFoundError' || n == 'OverconstrainedError') return 'Este aparelho não tem câmera disponível.';
    if (n == 'semcamera') return 'Aqui a câmera não está disponível. Use o app Bafafá atualizado ou abra o jogo por um endereço https.';
    if (n == 'semwebrtc') return 'Este aparelho não consegue criar a conexão direta (WebRTC).';
    if (n == 'semrede') return 'O aparelho não achou nenhum endereço de rede. Conecte-se ao Wi-Fi.';
    if (n == 'codigo') return 'Esse QR não serve para isso.';
    return 'Algo falhou: ' + (n || 'erro desconhecido') + '.';
  },
  aviso: (titulo, texto, botoes) => `<div class="mg c"><h2>${titulo}</h2><p class="txt">${texto}</p>${botoes}</div>`,
  // abrir a câmera cedo faz o navegador mostrar os endereços reais da rede em vez de nomes .local
  async quente() {
    if (!SALA.disponivel()) throw new Error('semwebrtc');
    if (!LEITOR.disponivel()) throw new Error('semcamera');
    return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  },
  // câmera + leitor de QR. "tipo": 0 lê a oferta da sala, 1 lê a resposta. "processa" roda com a câmera ainda ligada.
  async le(titulo, dica, tipo, processa) {
    this.mostra(
      `<div class="leitor"><video muted playsinline></video><div class="mira"><i></i></div><div class="faixaleitor"><b>${titulo}</b><span>${dica}</span><p class="erroleitor" role="status"></p><button class="bt clar" data-v="cancela">Cancelar</button></div></div>`,
    );
    const video = vivoEl.querySelector('video'),
      msg = vivoEl.querySelector('.erroleitor');
    let cam = null,
      saiu = false;
    const lido = new Promise(async (ok) => {
      try {
        cam = await LEITOR.camera(
          video,
          async (b) => {
            let s;
            try {
              s = SINAL.decodifica(b);
            } catch {
              msg.textContent = 'Esse QR não é do Bafafá.';
              return false;
            }
            if (s.tipo != tipo) {
              msg.textContent = tipo == 0 ? 'Esse é o QR de resposta. Leia o QR da sala.' : 'Esse é o QR da sala. Leia o da resposta.';
              return false;
            }
            try {
              ok({ valor: processa ? await processa(b) : b });
            } catch (e) {
              ok({ erro: e });
            }
            return true;
          },
          { bytes: true },
        );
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
  qr(bytes) {
    return `<div class="qrgrande">${QR.svg(bytes, { borda: 3 })}</div>`;
  },

  // celular do JOGO: mostra o QR da sala, lê a resposta do líder e espera a conexão
  async criarSala() {
    for (;;) {
      this.mostra('<div class="mg c"><h2>Preparando a sala…</h2><p class="txt">Se o aparelho pedir a câmera, permita: ela só serve para ler o QR do outro celular.</p></div>');
      let bytes;
      try {
        const q = await this.quente();
        try {
          bytes = await SALA.criar();
        } finally {
          q.getTracks().forEach((t) => t.stop());
        }
      } catch (e) {
        SALA.fecha();
        this.mostra(this.aviso('Não deu', this.erro(e), '<button class="bt" data-v="de novo">Tentar de novo</button><button class="bt clar" data-v="cancela">Cancelar</button>'));
        if ((await this.clica()) == 'cancela') return this.esconde(), false;
        continue;
      }
      for (;;) {
        this.mostra(
          `<div class="mg c"><h2>1. Mostre este QR</h2><p class="txt">No outro celular, que será o do líder: <b>Ao vivo › Entrar numa sala</b>, e aponte a câmera para cá. Os dois precisam estar no mesmo Wi-Fi.</p>${this.qr(bytes)}<button class="bt sol" data-v="ler">2. Ler a resposta do líder</button><button class="bt clar" data-v="cancela">Cancelar</button></div>`,
        );
        if ((await this.clica()) == 'cancela') return SALA.fecha(), this.esconde(), false;
        let ligou = false;
        try {
          const r = await this.le('Aponte para o QR do celular do líder', 'Ele aparece depois que o líder lê o QR da sala.', 1, async (b) => {
            await SALA.conclui(b);
            return true;
          });
          if (!r) continue;
          this.mostra('<div class="mg c"><h2>Conectando…</h2></div>');
          ligou = await SALA.espera(15000);
        } catch (e) {
          this.mostra(this.aviso('Não deu', this.erro(e), '<button class="bt" data-v="ok">Voltar</button>'));
          await this.clica();
          continue;
        }
        if (ligou) {
          this.mostra('<div class="mg c"><h2>Conectado!</h2><p class="txt">O celular do líder está ligado a este jogo.</p></div>');
          await pausa(1100);
          this.esconde();
          return true;
        }
        this.mostra(
          this.aviso(
            'Não conectou',
            `Confira se os dois celulares estão no mesmo Wi-Fi (ou um no ponto de acesso do outro) e se a rede não bloqueia a comunicação entre aparelhos.<br><small>Endereços vistos aqui: ${esc(SALA.info || '—')}</small>`,
            '<button class="bt" data-v="de novo">Tentar de novo</button><button class="bt clar" data-v="cancela">Cancelar</button>',
          ),
        );
        if ((await this.clica()) == 'cancela') return SALA.fecha(), this.esconde(), false;
        break; // gera uma sala nova
      }
    }
  },

  // celular do LÍDER: lê a sala, mostra a resposta e, ao ligar, vira a tela do líder
  async entrarSala() {
    for (;;) {
      let resp;
      try {
        resp = await this.le('Aponte para o QR da sala', 'No celular do jogo: Ao vivo › Criar sala.', 0, (b) => SALA.aceita(b));
      } catch (e) {
        SALA.fecha();
        this.mostra(this.aviso('Não deu', this.erro(e), '<button class="bt" data-v="de novo">Tentar de novo</button><button class="bt clar" data-v="cancela">Cancelar</button>'));
        if ((await this.clica()) == 'cancela') return this.esconde(), false;
        continue;
      }
      if (!resp) return SALA.fecha(), this.esconde(), false;
      this.mostra(
        `<div class="mg c"><h2>Agora mostre este QR</h2><p class="txt">No celular do jogo, toque em <b>2. Ler a resposta do líder</b> e aponte para cá.</p>${this.qr(resp)}<p class="txt">Aguardando a conexão…</p><button class="bt clar" data-v="cancela">Cancelar</button></div>`,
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

  // página do menu: criar, entrar ou desligar
  async hub() {
    for (;;) {
      const lig = SALA.ligada,
        quem = SALA.papel == 'jogo' ? 'celular do jogo' : 'celular do líder';
      const v = await pergunta(
        `${cabeca('Ao vivo')}<p class="nota">Liga dois celulares na mesma rede Wi-Fi. O celular do jogo fica à vista de todos; o do líder mostra o segredo e não precisa passar de mão em mão.</p>${
          lig
            ? `<div class="aviso ok">Conectado: este é o ${quem}.</div><button class="bt clar" data-v="desliga">Desligar</button>`
            : `<div class="itens"><button class="item" data-v="criar"><span class="ic" style="--k:#1593d2">${I.sinal}</span><span><b>Criar sala</b><small>Este celular é o do jogo</small></span></button><button class="item" data-v="entrar"><span class="ic" style="--k:#cc5f00">${I.olho}</span><span><b>Entrar numa sala</b><small>Este celular é o do líder</small></span></button></div>`
        }<p class="nota">Cada minigame com “Celular do líder: Ao vivo” usa esta conexão. Nada sai da sua rede.</p>`,
        'aovivo',
      );
      if (v == 'sair') return;
      if (v == 'desliga') SALA.fecha();
      if (v == 'criar') await this.criarSala();
      if (v == 'entrar') await this.entrarSala();
    }
  },

  // antes de uma vez ao vivo: se a sala não estiver ligada, oferece ligar ou jogar do jeito normal. Devolve true se ligou.
  async garante(m) {
    if (LIDER.ativo) return true;
    for (;;) {
      mostra(
        m.cor,
        `<div class="mg c"><h2>Celular do líder</h2><p class="txt">${SALA.estado == 'caiu' ? 'A conexão com o celular do líder caiu.' : 'Este minigame está no modo ao vivo, mas nenhum celular de líder está ligado.'}</p><button class="bt sol" data-v="criar">Ligar agora</button><button class="bt clar" data-v="normal">Jogar sem o celular do líder</button></div>`,
      );
      const v = await clica();
      if (v == 'normal') return false;
      tela.hidden = true;
      const ok = await this.criarSala();
      if (ok) return true;
    }
  },
};

// ---------- tela do celular do líder ----------
const CONVIDADO = {
  d: null,
  fase: 'espera', // espera | pre (antes do relógio) | jogo
  s: null,
  e: { feitas: new Set(), abertas: new Set(), ditas: 0 },
  testa: null,
  saindo: 0,
  fim: null,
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
    if (t[1] == 'a') return { t: 'a', chave: t[2], palavras: t.slice(3).map(dec) };
    if (t[1] == 't') return { t: 't', p: dec(t[2]), x: t.slice(3).map(dec) };
    if (t[1] == 'r') return { t: 'r', p: dec(t[2]), n: +t[3] || 0 };
    if (t[1] == 's') return { t: 's', p: dec(t[2]) };
    return null;
  },
  abre() {
    return new Promise((ok) => {
      this.fim = ok;
      this.d = null;
      this.fase = 'espera';
      this.s = null;
      const off = [SALA.ouve((m) => this.msg(m)), SALA.aoEstado(() => this.desenha())];
      this.limpa = () => {
        off.forEach((f) => f());
        SENSOR.para();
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
        if (v == 'religar') {
          this.limpa();
          VIVO.entrarSala();
        }
      };
      this.desenha();
    });
  },
  msg(m) {
    if (m.k == 'cartao') {
      this.d = this.analisa(m.d);
      this.e = { feitas: new Set(m.e?.feitas || []), abertas: new Set(m.e?.abertas || []), ditas: m.e?.ditas | 0 };
      if (this.fase == 'espera') this.fase = 'pre';
      if (this.d?.t == 's') this.palavraTesta();
    } else if (m.k == 'est') {
      if (m.e?.feitas) this.e.feitas = new Set(m.e.feitas);
      if (m.e?.abertas) this.e.abertas = new Set(m.e.abertas);
      if (m.e?.ditas != null) this.e.ditas = m.e.ditas;
    } else if (m.k == 'ini') this.fase = 'jogo';
    else if (m.k == 's') this.s = m.s;
    else if (m.k == 'espera') {
      this.d = null;
      this.fase = 'espera';
      this.s = null;
      this.testa = null;
      SENSOR.para();
    } else if (m.k == 'testa') return this.msgTesta(m);
    this.desenha();
  },
  toca(a) {
    if (!LIDER.PERMITIDOS.test(a)) return;
    som.toque();
    if (a[0] == 'c') this.e.feitas.add(+a.slice(1));
    if (a[0] == 'n') {
      const i = +a.slice(1);
      this.e.ditas = i < this.e.ditas ? i : this.e.ditas + 1;
    }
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
    if (SALA.estado == 'caiu' || SALA.estado == 'fora') {
      return VIVO.mostra(
        `<div class="mg c"><h2>Conexão perdida</h2><p class="txt">O celular do jogo saiu da sala ou o Wi-Fi caiu. Para voltar, leiam o QR de novo.</p><button class="bt sol" data-v="religar">Entrar de novo</button><button class="bt clar" data-v="sair">Sair</button></div>`,
      );
    }
    let corpo = '',
      titulo = 'Celular do líder';
    if (!d || this.fase == 'espera') {
      corpo = `<div class="vvcentro"><div class="vvicone">${I.sinal}</div><h2>Ligado ao jogo</h2><p class="txt">Aguardando a vez do líder. Quando começar, o segredo aparece aqui.</p></div>`;
    } else if (d.t == 'prep') {
      const T = this.testa;
      titulo = 'Na testa';
      corpo = `<div class="vvcentro"><h2>Celular na testa</h2><p class="txt">Deitado, com a tela virada para o time.${T?.sensor ? `<br><b>Acertou:</b> incline para ${T.frente ? 'frente' : 'trás'}.${T.pula ? `<br><b>Pular:</b> incline para ${T.frente ? 'trás' : 'frente'}.` : ''}` : '<br>Sem sensor de inclinação: o time toca nos botões do celular do jogo.'}</p></div>`;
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
    } else if (d.t == 'a') {
      titulo = 'Agente secreto';
      const grade = () =>
        `<div class="grade">${d.palavras.map((p, i) => `<button class="${d.chave[i] == 'A' ? 'alvo' : d.chave[i] == 'B' ? 'bomba' : ''}${this.e.abertas.has(i) ? ' aberta' : ''}" disabled>${d.chave[i] == 'B' ? I.bomba : ''}<span${p.length > 8 ? ' class="longa"' : ''}>${esc(p)}</span></button>`).join('')}</div>`;
      corpo =
        this.fase == 'pre'
          ? `<div class="segredo" data-segura role="button" tabindex="0" aria-label="Segure para ver. Solte para esconder."><div class="cat" style="--c:#cc5f00;--t:#fff">${I.agente}<span>Mapa do quadro</span></div><div class="palco"><div class="dentro" aria-live="polite"></div><div class="capa">${I.olho}<span>Segure para ver</span></div></div></div>`
          : `<p class="txt">Diga uma palavra e quantas ela liga. Verde é do time; a bomba é preta.</p>${grade()}`;
      this.conteudo = grade;
    } else if (d.t == 't') {
      titulo = 'Língua presa';
      corpo = `<div class="carta nova"><div class="pal">${esc(d.p)}</div><div class="proib" aria-label="Palavras proibidas">${d.x.map((x) => `<span>${esc(x)}</span>`).join('')}</div></div><p class="txt">Dê as dicas sem usar a palavra nem as proibidas.</p>`;
    } else if (d.t == 'r') {
      titulo = 'Vice-versa';
      corpo = `<div class="carta nova"><p>Não é, não tem, não serve para…</p><div class="pal">${esc(d.p)}</div>${d.n ? `<div class="negas">${Array.from({ length: d.n }, (_, i) => `<button data-a="n${i}" aria-pressed="${i < this.e.ditas}" aria-label="Negação ${i + 1}">${i + 1}</button>`).join('')}</div>` : ''}</div><p class="txt">${!d.n ? 'Diga só o que não é.' : this.e.ditas < d.n ? 'Toque a cada negação que disser.' : 'Acabaram as negações. Agora é com o time!'}</p>`;
    }
    VIVO.mostra(`<div class="mg">${this.topo(titulo)}${corpo}</div>`);
    const seg = vivoEl.querySelector('[data-segura]');
    if (seg && d) segura(vivoEl, d.t == 'a' ? () => this.conteudo() : d.cartas.length == 1 ? d.cartas[0] : d.cartas);
  },
};
// de que lado o celular está deitado, para a palavra aparecer de pé para o time (igual ao Na testa)
function testa_giro() {
  const { lado, pe } = SENSOR.ultimo;
  if (innerWidth > innerHeight || Math.abs(pe) > Math.abs(lado)) return 0;
  return lado > 0 ? -90 : 90;
}
