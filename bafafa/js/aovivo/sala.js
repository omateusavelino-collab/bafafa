// js/aovivo/sala.js — a conexão entre o host (o aparelho que roda o jogo) e os celulares dos jogadores (convidados).
// O host aceita vários convidados ao mesmo tempo, por dois caminhos que podem conviver na mesma sala:
//   1) Caminho principal (o mesmo QR para todos): relé MQTT sobre WebSocket seguro (wss), funciona em qualquer rede com internet
//      (Wi-Fi com isolamento de clientes, 4G, roteadores que bloqueiam WebRTC). 4 servidores em paralelo.
//   2) Caminho manual (sem internet, 2 QRs por celular): WebRTC direto na mesma rede Wi-Fi (iceServers vazio).
// Os códigos WebRTC são curtos (veja SINAL) e codificados em base64url (ou bytes crus).
const SINAL = {
  b64u(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  unb64u(t) {
    t = String(t).replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    const s = atob(t),
      u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  },
  limpa(texto) {
    let t = String(texto || '').trim();
    const m = /[#&?]j=([A-Za-z0-9_-]+)/.exec(t);
    if (m) t = m[1];
    return t.replace(/\s+/g, '');
  },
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
  codificaTexto(sdp, tipo) {
    return this.b64u(this.codifica(sdp, tipo));
  },
  // devolve {tipo, sdp} aceitando Uint8Array ou texto base64url (ou URL com #j=...)
  decodifica(entrada) {
    let bytes = entrada;
    if (typeof entrada == 'string') {
      const c = this.limpa(entrada);
      if (!/^[A-Za-z0-9_-]{40,}$/.test(c)) throw new Error('codigo');
      try {
        bytes = this.unb64u(c);
      } catch {
        throw new Error('codigo');
      }
    }
    if (!bytes || bytes.length < 40 || bytes[0] >> 4 != 1) throw new Error('codigo');
    let i = 1;
    const tipo = bytes[0] & 15,
      txt = () => {
        if (i >= bytes.length) throw new Error('codigo');
        const n = bytes[i++];
        if (i + n > bytes.length) throw new Error('codigo');
        const s = new TextDecoder().decode(bytes.slice(i, i + n));
        i += n;
        return s;
      };
    const ufrag = txt(),
      pwd = txt();
    if (i + 33 > bytes.length) throw new Error('codigo');
    const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join(''),
      fp = [...bytes.slice(i, i + 32)].map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(':');
    i += 32;
    const n = bytes[i++],
      cands = [];
    for (let c = 0; c < n; c++) {
      if (i >= bytes.length) throw new Error('codigo');
      const k = bytes[i++];
      let host;
      if (k == 0) {
        if (i + 6 > bytes.length) throw new Error('codigo');
        host = [...bytes.slice(i, i + 4)].join('.');
        i += 4;
      } else if (k == 1) {
        if (i + 18 > bytes.length) throw new Error('codigo');
        const h = hex(bytes.slice(i, i + 16));
        host = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}.local`;
        i += 16;
      } else if (k == 2) {
        const l = bytes[i++];
        if (i + l + 2 > bytes.length) throw new Error('codigo');
        host = new TextDecoder().decode(bytes.slice(i, i + l));
        i += l;
      } else throw new Error('codigo');
      cands.push({ host, porta: (bytes[i] << 8) | bytes[i + 1] });
      i += 2;
    }
    if (i > bytes.length || !cands.length) throw new Error('codigo');
    const linhas = [
      'v=0',
      `o=- ${Math.floor(Math.random() * 9e15 + 1e15)} 2 IN IP4 127.0.0.1`,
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

// ---------- relé MQTT 3.1.1 mínimo sobre WebSocket seguro (wss) ----------
const MQTT_ENC = new TextEncoder(),
  MQTT_DEC = new TextDecoder();
const RAIZ_MQTT = 'bafafa/v1/';
const PONTES_MQTT = () =>
  window.BAFAFA_PONTES || [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://mqtt.eclipseprojects.io:443/mqtt',
    'wss://test.mosquitto.org:8081/mqtt',
  ];

function bafafaAleatorio(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return SINAL.b64u(a).replace(/[-_]/g, 'x');
}
function mqttStrB(t) {
  const u = MQTT_ENC.encode(t);
  return [u.length >> 8, u.length & 255, ...u];
}
function mqttPacote(cab, corpo) {
  let n = corpo.length;
  const v = [];
  do {
    let d = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) d |= 128;
    v.push(d);
  } while (n > 0);
  const o = new Uint8Array(1 + v.length + corpo.length);
  o[0] = cab;
  o.set(v, 1);
  o.set(corpo, 1 + v.length);
  return o;
}
function mqttPrimeiro(lista) {
  return new Promise((ok, falha) => {
    const n = lista.length,
      erros = [];
    if (!n) return falha(new Error('semservidores'));
    lista.forEach((p) =>
      p.then(ok, (e) => {
        erros.push(e);
        if (erros.length === n) falha(erros[0]);
      }),
    );
  });
}

class MqttCli {
  constructor(url) {
    this.url = url;
    this.ws = null;
    this.buf = new Uint8Array(0);
    this.pid = 0;
    this.subs = {};
    this.aoMsg = null;
    this.aoFim = null;
    this.vivo = false;
    this.ping = 0;
    this.visto = 0;
    this._conack = null;
  }
  conecta(ms = 9000) {
    return new Promise((ok, falha) => {
      let feito = false;
      const fim = (e) => {
        if (feito) return;
        feito = true;
        clearTimeout(t);
        if (e) {
          this.fecha();
          falha(e);
        } else ok(this);
      };
      const t = setTimeout(() => fim(new Error('tempo')), ms);
      try {
        this.ws = new WebSocket(this.url, ['mqtt']);
      } catch (e) {
        return fim(e);
      }
      this.ws.binaryType = 'arraybuffer';
      this.ws.onopen = () => {
        const id = 'baf' + bafafaAleatorio(12).slice(0, 16);
        this._manda(mqttPacote(0x10, mqttStrB('MQTT').concat([4, 2, 0, 60], mqttStrB(id))));
      };
      this._conack = (rc) => {
        if (rc === 0) {
          this.vivo = true;
          this._batida();
          fim();
        } else fim(new Error('recusado'));
      };
      this.ws.onmessage = (e) => this._chega(new Uint8Array(e.data));
      this.ws.onerror = () => fim(new Error('rede'));
      this.ws.onclose = () => {
        const era = this.vivo;
        this.vivo = false;
        clearInterval(this.ping);
        fim(new Error('fechou'));
        if (era && this.aoFim) this.aoFim();
      };
    });
  }
  _batida() {
    this.visto = Date.now();
    clearInterval(this.ping);
    this.ping = setInterval(() => {
      if (!this.vivo) return;
      if (Date.now() - this.visto > 50000) return this.fecha();
      this._manda(new Uint8Array([0xc0, 0]));
    }, 20000);
  }
  _manda(u8) {
    try {
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(u8);
        return true;
      }
    } catch {}
    return false;
  }
  _chega(u8) {
    this.visto = Date.now();
    const b = new Uint8Array(this.buf.length + u8.length);
    b.set(this.buf);
    b.set(u8, this.buf.length);
    this.buf = b;
    while (this.buf.length >= 2) {
      let mult = 1,
        n = 0,
        i = 1,
        d;
      do {
        if (i >= this.buf.length) return;
        d = this.buf[i++];
        n += (d & 127) * mult;
        mult *= 128;
      } while ((d & 128) && i < 5);
      if (this.buf.length < i + n) return;
      const cab = this.buf[0],
        c = this.buf.subarray(i, i + n);
      this.buf = this.buf.slice(i + n);
      const tipo = cab >> 4;
      if (tipo === 2 && this._conack) this._conack(c[1]);
      else if (tipo === 9) {
        const s = this.subs[(c[0] << 8) | c[1]];
        if (s) {
          delete this.subs[(c[0] << 8) | c[1]];
          s(c[2] !== 0x80);
        }
      } else if (tipo === 3) {
        const tl = (c[0] << 8) | c[1],
          top = MQTT_DEC.decode(c.subarray(2, 2 + tl)),
          q = (cab >> 1) & 3,
          ini = 2 + tl + (q ? 2 : 0);
        if (q === 1) this._manda(new Uint8Array([0x40, 2, c[2 + tl], c[3 + tl]]));
        if (this.aoMsg) {
          try {
            this.aoMsg(top, MQTT_DEC.decode(c.subarray(ini)));
          } catch {}
        }
      }
    }
  }
  assina(topico) {
    const id = (this.pid = (this.pid % 65000) + 1);
    return new Promise((ok, falha) => {
      const t = setTimeout(() => {
        delete this.subs[id];
        falha(new Error('semresposta'));
      }, 8000);
      this.subs[id] = (bom) => {
        clearTimeout(t);
        if (bom) ok();
        else falha(new Error('recusado'));
      };
      if (!this._manda(mqttPacote(0x82, [id >> 8, id & 255].concat(mqttStrB(topico), [0])))) {
        clearTimeout(t);
        falha(new Error('fechado'));
      }
    });
  }
  publica(topico, obj) {
    const corpo = mqttStrB(topico).concat([...MQTT_ENC.encode(JSON.stringify(obj))]);
    return this._manda(mqttPacote(0x30, corpo));
  }
  fecha() {
    this.aoFim = null;
    this.vivo = false;
    clearInterval(this.ping);
    this._manda(new Uint8Array([0xe0, 0]));
    try {
      this.ws?.close();
    } catch {}
  }
}

const SALA = {
  max: 16, // celulares por sala
  estado: 'fora', // host: fora | aberta. Convidado: fora | pareando | ligada | caiu
  papel: '', // 'host' ou 'convidado'
  // host: um registro por celular, {cid, vivo, ultimo, perfil:{b,n}|null, manda(txt), corta()}. Quem cai fica aqui para voltar.
  cons: new Map(),
  // convidado: um canal só, com o host
  modo: '', // 'rapido' | 'manual'
  pc: null,
  canal: null,
  resposta: null,
  ultimo: 0,
  batida: 0,
  motivo: '',
  motivoX: false,
  info: '',
  _msg: new Set(),
  _est: new Set(),
  // estado do relé MQTT
  _id: null,
  _segredo: null,
  _pontes: [],
  _tentando: {},
  _abrindo: null,
  _ponte: null,
  _ultimoQR: null,
  _fechando: false,
  _convites: new Set(), // cids que acertaram o segredo e ainda não confirmaram

  get ligada() {
    return this.estado == 'ligada';
  },
  get host() {
    return this.papel == 'host';
  },
  vivos() {
    return [...this.cons.values()].filter((c) => c.vivo);
  },
  disponivel: () => typeof RTCPeerConnection != 'undefined',
  rapidaDisponivel: () => typeof WebSocket === 'function' && navigator.onLine !== false,
  // Código da sala: 5 letras fáceis de ditar, sem vogais (não formam palavras). O QR leva o mesmo código, já no formato do link.
  codigoSala: '',
  LETRAS: 'BCDFGHJKLMNPQRSTVWXZ',
  _novoCodigo() {
    // descarta a sobra acima de 240 para todas as letras terem a mesma chance
    let s = '';
    while (s.length < 5) for (const n of crypto.getRandomValues(new Uint8Array(8))) if (n < 240 && s.length < 5) s += this.LETRAS[n % 20];
    return s;
  },
  _credenciais: (cod) => ['sala-' + cod, cod],
  // o que a pessoa digitou vira o texto do QR, ou null se não é um código
  doCodigo(txt) {
    const c = String(txt || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return c.length == 5 && [...c].every((l) => this.LETRAS.includes(l)) ? '#p=' + this._credenciais(c).join('.') : null;
  },
  leRapido(texto) {
    const m = /[#&?]p=([A-Za-z0-9-]{6,80})\.([A-Za-z0-9]{4,40})/.exec(String(texto || ''));
    return m ? { id: m[1], n: m[2] } : null;
  },
  // f(mensagem, cid): no host, cid diz de qual celular veio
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
    [...this._est].forEach((f) => f(e, motivo));
  },
  _avisa(e, con) {
    [...this._est].forEach((f) => f(e, con));
  },
  // no host, "para" é a lista de cids que devem receber (sem ela, todos). Devolve se chegou a sair para alguém.
  envia(obj, para) {
    const txt = JSON.stringify(obj);
    if (this.host) {
      let foi = false;
      for (const c of this.vivos()) {
        if (para && !para.includes(c.cid)) continue;
        try {
          c.manda(txt);
          foi = true;
        } catch {
          this._solta(c);
        }
      }
      return foi;
    }
    try {
      if (this.canal?.readyState != 'open') return false;
      this.canal.send(txt);
      return true;
    } catch {
      return false;
    }
  },

  // ---------- host ----------
  // avisa por aoEstado: 'aberta', e a cada celular 'entrou', 'saiu' ou 'mudou' (o segundo argumento é o registro dele)
  abre() {
    if (this.host) return;
    this.fecha();
    this.papel = 'host';
    this.codigoSala = this._novoCodigo();
    [this._id, this._segredo] = this._credenciais(this.codigoSala);
    this.batida = setInterval(() => {
      for (const c of this.vivos()) if (Date.now() - c.ultimo > 11000) this._solta(c);
      this.envia({ k: 'p' });
    }, 2000);
    this._muda('aberta');
  },
  _conecta(cid, via) {
    let c = this.cons.get(cid);
    if (!c) this.cons.set(cid, (c = { cid, perfil: null }));
    Object.assign(c, via, { vivo: true, ultimo: Date.now() });
    this._avisa('entrou', c);
    return c;
  },
  _recebe(c, txt) {
    if (this.cons.get(c.cid) !== c) return;
    c.ultimo = Date.now();
    let m;
    try {
      m = JSON.parse(txt);
    } catch {
      return;
    }
    if (m && m.k != 'p') [...this._msg].forEach((f) => f(m, c.cid));
  },
  _solta(c, esquece = false) {
    if (esquece) this.cons.delete(c.cid);
    if (!c.vivo) return;
    c.vivo = false;
    this._avisa('saiu', c);
  },

  // ---------- convidado ----------
  _prepara(papel, modo = 'manual') {
    this.fecha(true);
    this.papel = papel;
    this.modo = modo;
    this.motivoX = false;
    this._muda('pareando');
    this.resposta = null;
    this.pc = this._novoPc(() => this._cai('conexao'));
  },
  _novoPc(aoCair) {
    const pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-bundle' });
    pc.onconnectionstatechange = () => {
      if (pc.connectionState == 'failed' || pc.connectionState == 'closed') aoCair();
    };
    return pc;
  },
  _liga(canal) {
    this.canal = canal;
    canal.onopen = () => {
      this.ultimo = Date.now();
      this._muda('ligada');
      clearInterval(this.batida);
      this.batida = setInterval(() => {
        if (this.estado !== 'ligada') return;
        if (Date.now() - this.ultimo > 11000) return this._cai('silencio');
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
      if (m && m.k != 'p') [...this._msg].forEach((f) => f(m));
    };
  },
  _ligaCanal(envia, fechaFn) {
    const fake = { readyState: 'connecting', send: envia, close: fechaFn };
    this._liga(fake);
    fake.readyState = 'open';
    fake.onopen();
    const self = this;
    return {
      entrega(t) {
        if (self.canal === fake && fake.onmessage) fake.onmessage({ data: t });
      },
      fim() {
        if (self.canal !== fake || fake.readyState === 'closed') return;
        fake.readyState = 'closed';
        fake.onclose?.();
      },
    };
  },
  _cai(motivo) {
    if (this.estado == 'fora') return;
    clearInterval(this.batida);
    if (this.estado == 'ligada' || this.estado == 'pareando') this._muda('caiu', motivo);
  },

  // ---------- caminho manual (2 QRs, WebRTC direto) ----------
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
  // host: prepara a entrada de um celular e devolve o código em texto (base64url) para virar QR
  async criar() {
    this.abre();
    this._desistePc();
    let con = null;
    const cid = 'man' + bafafaAleatorio(9),
      pc = (this.pc = this._novoPc(() => con && this._solta(con))),
      canal = pc.createDataChannel('bafafa', { ordered: true });
    this.resposta = null;
    canal.onopen = () => {
      if (this.pc === pc) this.pc = null; // a partir daqui a conexão é do convidado; libera a vaga para o próximo
      con = this._conecta(cid, {
        manda: (t) => {
          if (canal.readyState != 'open') throw new Error('fechado');
          canal.send(t);
        },
        corta: () => pc.close(),
      });
    };
    canal.onmessage = (e) => con && this._recebe(con, e.data);
    canal.onclose = () => con && this._solta(con);
    await pc.setLocalDescription(await pc.createOffer());
    await this._espera();
    this._resume(pc.localDescription.sdp);
    return SINAL.codificaTexto(pc.localDescription.sdp, 0);
  },
  // larga um convite manual que ninguém completou
  _desistePc() {
    const pc = this.pc;
    this.pc = null;
    pc?.close();
  },
  // espera entrar mais um celular (qualquer um) a partir de agora
  esperaEntrar(ms) {
    return new Promise((ok) => {
      const fim = (v) => {
          clearTimeout(t);
          off();
          ok(v);
        },
        off = this.aoEstado((e) => (e == 'entrou' ? fim(true) : e == 'fora' ? fim(false) : 0)),
        t = setTimeout(() => fim(false), ms);
    });
  },
  // convidado: recebe a oferta e devolve código em texto da resposta
  async aceita(entrada) {
    const { tipo, sdp } = SINAL.decodifica(entrada);
    if (tipo != 0) throw new Error('codigo');
    this._prepara('convidado');
    this.pc.ondatachannel = (e) => this._liga(e.channel);
    await this.pc.setRemoteDescription({ type: 'offer', sdp });
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    await this._espera();
    this._resume(this.pc.localDescription.sdp);
    return SINAL.codificaTexto(this.pc.localDescription.sdp, 1);
  },
  // host: recebe a resposta; o canal abre sozinho em seguida
  async conclui(entrada) {
    const { tipo, sdp } = SINAL.decodifica(entrada);
    const cod = typeof entrada == 'string' ? SINAL.limpa(entrada) : SINAL.b64u(entrada);
    if (tipo != 1 || !this.host || !this.pc) throw new Error('codigo');
    // a mesma resposta chegando de novo não pode quebrar a conexão
    if (this.pc.signalingState !== 'have-local-offer') {
      if (this.resposta === cod) return;
      throw new Error('outro');
    }
    this.resposta = cod;
    await this.pc.setRemoteDescription({ type: 'answer', sdp });
  },

  // ---------- caminho rápido (um QR para todos, relé MQTT pela internet) ----------
  _limpaPontes() {
    this._fechando = true;
    this._pontes.forEach((c) => c.fecha());
    this._pontes = [];
    this._tentando = {};
    this._abrindo = null;
    this._ponte = null;
    this._fechando = false;
  },
  _base() {
    return RAIZ_MQTT + this._id;
  },
  _abreUm(url) {
    if (this._fechando) return Promise.reject(new Error('fechado'));
    const ja = this._pontes.find((x) => x.url === url && x.vivo);
    if (ja) return Promise.resolve(ja);
    if (this._tentando[url]) return this._tentando[url];
    const cli = new MqttCli(url),
      topico = this._base() + '/m',
      idSala = this._id;
    cli.aoMsg = (t, txt) => this._chegaJogo(cli, txt);
    const p = (this._tentando[url] = cli
      .conecta(9000)
      .then(() => cli.assina(topico))
      .then(
        () => {
          delete this._tentando[url];
          if (this._fechando || this._id !== idSala || !this.host) {
            cli.fecha();
            throw new Error('fechado');
          }
          this._pontes.push(cli);
          cli.aoFim = () => {
            this._pontes = this._pontes.filter((x) => x !== cli);
            for (const c of this.vivos()) if (c.cli === cli) this._solta(c);
            if (!this._fechando && this._id === idSala && this.host) {
              setTimeout(() => {
                if (!this._fechando && this._id === idSala && this.host) {
                  this._abreUm(url).catch(() => {});
                }
              }, 3000);
            }
          };
          return cli;
        },
        (e) => {
          delete this._tentando[url];
          cli.fecha();
          if (!this._fechando && this._id === idSala && this.host) {
            setTimeout(() => {
              if (!this._fechando && this._id === idSala && this.host && !this._pontes.some((x) => x.url === url)) {
                this._abreUm(url).catch(() => {});
              }
            }, 20000);
          }
          throw e;
        },
      ));
    return p;
  },
  _garanteReles() {
    if (this._pontes.some((c) => c.vivo)) return Promise.resolve();
    if (this._abrindo) return this._abrindo;
    const pontes = PONTES_MQTT();
    this._abrindo = mqttPrimeiro(pontes.map((url) => this._abreUm(url))).then(
      () => {
        this._abrindo = null;
      },
      () => {
        this._abrindo = null;
        throw new Error('semservidor');
      },
    );
    return this._abrindo;
  },
  _chegaJogo(cli, txt) {
    let o;
    try {
      o = JSON.parse(txt);
    } catch {
      return;
    }
    if (!o || typeof o.c !== 'string' || !/^[A-Za-z0-9]{6,40}$/.test(o.c)) return;
    const volta = this._base() + '/c/' + o.c;
    const con = this.cons.get(o.c);
    if (o.t === 'oi') {
      // entra quem tem o segredo do QR ou já esteve na sala (o convidado guarda o próprio cid para voltar)
      const cheia = !con && this.vivos().length >= this.max;
      cli.publica(volta, { t: (con || o.n === this._segredo) && !cheia ? 'ok' : 'nao' });
      if (!con && o.n === this._segredo && !cheia) this._convites.add(o.c);
    } else if (o.t === 'go') {
      if (!con && !this._convites.delete(o.c)) return void cli.publica(volta, { t: 'nao' });
      // o convidado repete o "go" até receber algo: se já está ligado por aqui, só manda o estado de novo
      if (con?.vivo && con.cli === cli) return this._avisa('entrou', con);
      this._conecta(o.c, {
        cli,
        manda: (t) => {
          if (!cli.publica(volta, { t: 'd', d: t })) throw new Error('relé fechado');
        },
        corta: () => cli.publica(volta, { t: 'x' }),
      });
    } else if (o.t === 'd' && typeof o.d === 'string') {
      if (con?.vivo && con.cli === cli) this._recebe(con, o.d);
    } else if (o.t === 'x') {
      if (con) this._solta(con, true); // saiu por vontade própria
    }
  },
  // host: abre os relés e devolve "ID.SEGREDO", o mesmo para todos os celulares
  async codigo() {
    this.abre();
    await this._garanteReles();
    return this._id + '.' + this._segredo;
  },
  // convidado: lê o QR do host e entra pelo relé; "denovo" reaproveita o cid para voltar à mesma sala
  entraRapido(texto, denovo = false, aoPasso = null) {
    const r = this.leRapido(texto);
    if (!r) return Promise.reject(new Error('codigo'));
    const anterior = this._ultimoQR;
    this.fecha(!this.host);
    const cid = denovo && anterior && anterior.id === r.id ? anterior.cid : bafafaAleatorio(10);
    this._ultimoQR = { texto, id: r.id, cid };
    this.papel = 'convidado';
    this.modo = 'rapido';
    this.motivoX = false;
    this._muda('pareando');

    const base = RAIZ_MQTT + r.id,
      minha = base + '/c/' + cid,
      mesaT = base + '/m',
      pontes = PONTES_MQTT();
    let escolhido = null,
      recusas = 0,
      alcancados = 0,
      falhos = 0,
      recebeu = false,
      repete = 0,
      repeteGo = 0,
      encerrado = false;

    if (aoPasso) aoPasso('Procurando o servidor de conexão…');

    return new Promise((ok, falha) => {
      const fimT = setTimeout(() => acaba(false), 20000);
      const acaba = (bom) => {
        if (encerrado) return;
        encerrado = true;
        clearTimeout(fimT);
        clearInterval(repete);
        if (bom) return ok(true);
        if (escolhido) return;
        clearInterval(repeteGo);
        this._limpaPontes();
        this._cai('conexao');
        if (recusas) falha(new Error('recusado'));
        else if (!alcancados) falha(new Error(`seminternet:${falhos}/${pontes.length}`));
        else falha(new Error('semresposta'));
      };

      pontes.forEach((url) => {
        const cli = new MqttCli(url);
        cli.aoMsg = (t, txt) => {
          let o;
          try {
            o = JSON.parse(txt);
          } catch {
            return;
          }
          if (!o) return;
          if (o.t === 'ok' && !escolhido && !encerrado) {
            escolhido = cli;
            this._pontes.filter((x) => x !== cli).forEach((x) => x.fecha());
            this._pontes = [cli];
            const canal = this._ligaCanal(
              (t2) => {
                if (!cli.publica(mesaT, { t: 'd', c: cid, d: t2 })) throw new Error('relé fechado');
              },
              () => {
                cli.publica(mesaT, { t: 'x', c: cid });
              },
            );
            canal.cli = cli;
            this._ponte = canal;
            cli.aoFim = () => canal.fim();
            // confirma repetidamente até a mesa começar a mandar dados
            const vai = () => {
              if (!recebeu && this._ponte === canal && this.estado === 'ligada') cli.publica(mesaT, { t: 'go', c: cid });
            };
            vai();
            repeteGo = setInterval(() => {
              if (recebeu || this._ponte !== canal || this.estado !== 'ligada') {
                clearInterval(repeteGo);
                return;
              }
              vai();
            }, 1500);
            acaba(true);
          } else if (o.t === 'nao' && cli !== escolhido) {
            recusas++;
            if (!escolhido && recusas >= alcancados) acaba(false);
          } else if (o.t === 'd' && typeof o.d === 'string' && this._ponte && this._ponte.cli === cli) {
            recebeu = true;
            this._ponte.entrega(o.d);
          } else if (o.t === 'x' && this._ponte && this._ponte.cli === cli) {
            this.motivoX = true;
            this._ponte.fim();
          }
        };
        this._pontes.push(cli);
        cli
          .conecta(9000)
          .then(() => cli.assina(minha))
          .then(
            () => {
              if (escolhido || encerrado || !this._pontes.includes(cli)) {
                if (cli !== escolhido) cli.fecha();
                return;
              }
              alcancados++;
              // já falamos com um servidor: se a sala existisse, responderia logo
              if (alcancados === 1) setTimeout(() => acaba(false), 8000);
              if (aoPasso && alcancados === 1) aoPasso('Falando com o host…');
              cli.publica(mesaT, { t: 'oi', n: r.n, c: cid });
            },
            () => {
              falhos++;
              if (falhos === pontes.length) acaba(false);
            },
          );
      });

      // repete o "oi" enquanto ninguém responder (mensagens podem se perder)
      repete = setInterval(() => {
        if (escolhido || encerrado) {
          clearInterval(repete);
          return;
        }
        this._pontes.forEach((c) => {
          if (c.vivo) c.publica(mesaT, { t: 'oi', n: r.n, c: cid });
        });
      }, 2000);
    });
  },
  reconecta(aoPasso) {
    if (!this._ultimoQR) return Promise.reject(new Error('codigo'));
    return this.entraRapido(this._ultimoQR.texto, true, aoPasso);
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
  // silencio: só troca de conexão (o convidado religando); sem ele, avisa o outro lado que saiu
  fecha(silencio = false) {
    clearInterval(this.batida);
    if (!silencio) {
      for (const c of this.vivos()) c.corta();
      try {
        if (this.canal?.readyState == 'open') this.canal.close();
      } catch {}
    }
    this.cons.clear();
    this._convites.clear();
    this._limpaPontes();
    try {
      this.canal?.close();
    } catch {}
    this._desistePc();
    this.canal = null;
    this.resposta = null;
    if (!silencio) {
      this._id = null;
      this._segredo = null;
      this.codigoSala = '';
      this._ultimoQR = null;
      this.motivoX = false;
      this.modo = '';
      this.papel = '';
      this._muda('fora');
    } else {
      this.estado = 'fora';
    }
  },
};
