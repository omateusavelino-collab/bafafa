// js/sala.js — sala ao vivo: dois celulares na mesma rede Wi-Fi conversam direto (WebRTC), sem servidor.
// O pareamento é feito por dois QR Codes (um em cada sentido), então nada sai da rede local:
//   1. o celular do jogo (papel 'jogo') chama criar() e mostra o código da oferta;
//   2. o celular do líder (papel 'lider') lê esse código, chama aceita() e mostra o código da resposta;
//   3. o celular do jogo lê a resposta e chama conclui(). O canal abre e a sala fica ligada.
// Os códigos são bytes (veja SINAL) pequenos o bastante para um QR de versão 5 ou 6.
const SINAL = {
  // tira do SDP só o que importa para um canal de dados: credenciais, impressão digital e endereços
  codifica(sdp, tipo) {
    const pega = (re) => (sdp.match(re) || [])[1];
    const ufrag = pega(/^a=ice-ufrag:(\S+)/m),
      pwd = pega(/^a=ice-pwd:(\S+)/m),
      fp = pega(/^a=fingerprint:sha-256 ([0-9A-Fa-f:]+)/m);
    if (!ufrag || !pwd || !fp) throw new Error('sdp');
    const cands = [];
    for (const m of sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gm)) {
      const [, host, porta] = m;
      if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) cands.push({ k: 0, b: host.split('.').map(Number), porta: +porta });
      else if (/^[0-9a-f-]{36}\.local$/i.test(host)) cands.push({ k: 1, b: host.slice(0, 36).replace(/-/g, '').match(/../g).map((h) => parseInt(h, 16)), porta: +porta });
      else if (host.length < 200 && !host.includes(':')) cands.push({ k: 2, b: [...new TextEncoder().encode(host)], porta: +porta });
    }
    if (!cands.length) throw new Error('semrede');
    const a = [0x10 | tipo],
      txt = (s) => {
        const b = [...new TextEncoder().encode(s)];
        a.push(b.length, ...b);
      };
    txt(ufrag);
    txt(pwd);
    a.push(...fp.split(':').map((h) => parseInt(h, 16)));
    const usados = cands.slice(0, 6);
    a.push(usados.length);
    for (const c of usados) {
      a.push(c.k);
      if (c.k == 2) a.push(c.b.length);
      a.push(...c.b, c.porta >> 8, c.porta & 255);
    }
    return Uint8Array.from(a);
  },
  // devolve {tipo, sdp} no formato que o Chrome entende, ou lança erro se não for um código nosso
  decodifica(bytes) {
    if (!bytes || bytes.length < 40 || bytes[0] >> 4 != 1) throw new Error('codigo');
    let i = 1;
    const tipo = bytes[0] & 15,
      txt = () => {
        const n = bytes[i++],
          s = new TextDecoder().decode(bytes.slice(i, i + n));
        i += n;
        return s;
      };
    const ufrag = txt(),
      pwd = txt(),
      hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join(''),
      fp = [...bytes.slice(i, i + 32)].map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(':');
    i += 32;
    const n = bytes[i++],
      cands = [];
    for (let c = 0; c < n; c++) {
      const k = bytes[i++];
      let host;
      if (k == 0) host = [...bytes.slice(i, i + 4)].join('.'), (i += 4);
      else if (k == 1) {
        const h = hex(bytes.slice(i, i + 16));
        host = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}.local`;
        i += 16;
      } else {
        const l = bytes[i++];
        host = new TextDecoder().decode(bytes.slice(i, i + l));
        i += l;
      }
      cands.push({ host, porta: (bytes[i] << 8) | bytes[i + 1] });
      i += 2;
    }
    if (i > bytes.length || !cands.length) throw new Error('codigo');
    const linhas = [
      'v=0',
      `o=- ${Math.floor(Math.random() * 1e15)} 2 IN IP4 127.0.0.1`,
      's=-',
      't=0 0',
      'a=group:BUNDLE 0',
      'a=extmap-allow-mixed',
      'a=msid-semantic: WMS',
      'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
      'c=IN IP4 0.0.0.0',
      `a=ice-ufrag:${ufrag}`,
      `a=ice-pwd:${pwd}`,
      'a=ice-options:trickle',
      `a=fingerprint:sha-256 ${fp}`,
      `a=setup:${tipo == 0 ? 'actpass' : 'active'}`,
      'a=mid:0',
      'a=sctp-port:5000',
      'a=max-message-size:262144',
      ...cands.map((c, k) => `a=candidate:${k + 1} 1 udp ${2122260223 - k * 256} ${c.host} ${c.porta} typ host generation 0`),
      'a=end-of-candidates',
    ];
    return { tipo, sdp: linhas.join('\r\n') + '\r\n' };
  },
};

const SALA = {
  estado: 'fora', // fora | pareando | ligada | caiu
  papel: '', // 'jogo' (anfitrião) ou 'lider' (convidado)
  pc: null,
  canal: null,
  ultimo: 0,
  batida: 0,
  motivo: '',
  info: '', // o que o pareamento achou: ajuda a entender por que não conectou
  _msg: new Set(),
  _est: new Set(),
  get ligada() {
    return this.estado == 'ligada';
  },
  disponivel: () => typeof RTCPeerConnection != 'undefined',
  ouve(f) {
    this._msg.add(f);
    return () => this._msg.delete(f);
  },
  aoEstado(f) {
    this._est.add(f);
    return () => this._est.delete(f);
  },
  _muda(e, motivo = '') {
    if (this.estado == e) return;
    this.estado = e;
    this.motivo = motivo;
    this._est.forEach((f) => f(e));
  },
  envia(obj) {
    try {
      if (this.canal?.readyState != 'open') return false;
      this.canal.send(JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  },
  _prepara(papel) {
    this.fecha(true);
    this.papel = papel;
    this._muda('pareando');
    this.pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-bundle' });
    this.pc.onconnectionstatechange = () => {
      const s = this.pc?.connectionState;
      if (s == 'failed' || s == 'closed') this._cai('conexao');
    };
  },
  _liga(canal) {
    this.canal = canal;
    canal.onopen = () => {
      this.ultimo = Date.now();
      this._muda('ligada');
      this.batida = setInterval(() => {
        if (Date.now() - this.ultimo > 9000) return this._cai('silencio');
        this.envia({ k: 'p' });
      }, 2000);
    };
    canal.onclose = () => this._cai('canal');
    canal.onmessage = (e) => {
      this.ultimo = Date.now();
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.k != 'p') this._msg.forEach((f) => f(m));
    };
  },
  _cai(motivo) {
    if (this.estado == 'fora') return;
    clearInterval(this.batida);
    if (this.estado == 'ligada' || this.estado == 'pareando') this._muda('caiu', motivo);
  },
  // espera o Chrome juntar os endereços da rede: termina quando acaba, ou 0,7 s depois do primeiro endereço, ou em 8 s
  _espera() {
    return new Promise((ok) => {
      const pc = this.pc;
      let t2 = 0;
      const fim = () => {
        clearTimeout(t1);
        clearTimeout(t2);
        pc.removeEventListener('icegatheringstatechange', ver);
        pc.removeEventListener('icecandidate', cand);
        ok();
      };
      const ver = () => pc.iceGatheringState == 'complete' && fim(),
        cand = (e) => e.candidate && !t2 && (t2 = setTimeout(fim, 700)),
        t1 = setTimeout(fim, 8000);
      if (pc.iceGatheringState == 'complete') return fim();
      pc.addEventListener('icegatheringstatechange', ver);
      pc.addEventListener('icecandidate', cand);
    });
  },
  _resume(sdp) {
    const c = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) \d+ typ host/gm)].map((m) => m[1]);
    this.info = c.length ? c.map((h) => (h.endsWith('.local') ? 'nome .local' : h)).join(', ') : 'nenhum endereço';
  },
  // celular do jogo: devolve os bytes da oferta, para virarem QR
  async criar() {
    this._prepara('jogo');
    this._liga(this.pc.createDataChannel('bafafa'));
    await this.pc.setLocalDescription(await this.pc.createOffer());
    await this._espera();
    this._resume(this.pc.localDescription.sdp);
    return SINAL.codifica(this.pc.localDescription.sdp, 0);
  },
  // celular do líder: recebe a oferta e devolve os bytes da resposta
  async aceita(bytes) {
    const { tipo, sdp } = SINAL.decodifica(bytes);
    if (tipo != 0) throw new Error('codigo');
    this._prepara('lider');
    this.pc.ondatachannel = (e) => this._liga(e.channel);
    await this.pc.setRemoteDescription({ type: 'offer', sdp });
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    await this._espera();
    this._resume(this.pc.localDescription.sdp);
    return SINAL.codifica(this.pc.localDescription.sdp, 1);
  },
  // celular do jogo: recebe a resposta; o canal abre sozinho em seguida
  async conclui(bytes) {
    const { tipo, sdp } = SINAL.decodifica(bytes);
    if (tipo != 1 || this.papel != 'jogo' || !this.pc) throw new Error('codigo');
    await this.pc.setRemoteDescription({ type: 'answer', sdp });
  },
  // espera a sala ligar (ou desistir)
  espera(ms = 15000) {
    return new Promise((ok) => {
      if (this.ligada) return ok(true);
      let t;
      const sai = (v) => {
        clearTimeout(t);
        off();
        ok(v);
      };
      const off = this.aoEstado((e) => (e == 'ligada' ? sai(true) : e == 'caiu' || e == 'fora' ? sai(false) : 0));
      t = setTimeout(() => sai(false), ms);
    });
  },
  fecha(silencio = false) {
    clearInterval(this.batida);
    try {
      this.canal?.close();
      this.pc?.close();
    } catch {}
    this.canal = this.pc = null;
    if (!silencio) this._muda('fora');
    else this.estado = 'fora';
  },
};
