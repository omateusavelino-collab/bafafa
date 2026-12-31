// js/aovivo/qr.js — gerador de QR Code local (modo bytes, correção L ou M, versões 1 a 20). Sem rede e sem biblioteca.
// QR.svg(texto ou bytes, {nivel: 'L' | 'M', borda: 4}) devolve o <svg> pronto; QR.matriz(texto ou bytes) devolve as linhas de booleanos.
const QR = (() => {
  // [código de correção por bloco, blocos], por versão (1 a 20)
  const ECC = {
    L: { f: 1, cw: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28], bl: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8] },
    M: { f: 0, cw: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26], bl: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16] },
  };
  const MAX = 20;
  const bit = (x, i) => ((x >>> i) & 1) != 0;

  const brutos = (v) => {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) {
      const n = Math.floor(v / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (v >= 7) r -= 36;
    }
    return r;
  };
  const dados = (v, e) => Math.floor(brutos(v) / 8) - e.cw[v - 1] * e.bl[v - 1];

  // Reed-Solomon em GF(256)
  const mul = (x, y) => {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  };
  const divisor = (g) => {
    const r = new Array(g).fill(0);
    r[g - 1] = 1;
    let raiz = 1;
    for (let i = 0; i < g; i++) {
      for (let j = 0; j < g; j++) {
        r[j] = mul(r[j], raiz);
        if (j + 1 < g) r[j] ^= r[j + 1];
      }
      raiz = mul(raiz, 2);
    }
    return r;
  };
  const resto = (d, div) => {
    const r = div.map(() => 0);
    for (const b of d) {
      const f = b ^ r.shift();
      r.push(0);
      div.forEach((c, i) => (r[i] ^= mul(c, f)));
    }
    return r;
  };

  const utf8 = (s) => {
    if (typeof TextEncoder != 'undefined') return [...new TextEncoder().encode(s)];
    return [...unescape(encodeURIComponent(s))].map((c) => c.charCodeAt(0));
  };

  // fluxo de bits: modo bytes, tamanho, dados, terminador e preenchimento
  const codifica = (bytes, v, e) => {
    const bits = [];
    const poe = (x, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1);
    };
    poe(4, 4);
    poe(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach((b) => poe(b, 8));
    const cap = dados(v, e) * 8;
    poe(0, Math.min(4, cap - bits.length));
    poe(0, (8 - (bits.length % 8)) % 8);
    for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) poe(p, 8);
    const cw = [];
    for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    return cw;
  };

  // divide em blocos, calcula a correção e intercala
  const intercala = (cw, v, e) => {
    const n = e.bl[v - 1],
      g = e.cw[v - 1],
      total = Math.floor(brutos(v) / 8),
      curtos = n - (total % n),
      lenCurto = Math.floor(total / n),
      div = divisor(g),
      blocos = [];
    for (let i = 0, k = 0; i < n; i++) {
      const d = cw.slice(k, k + lenCurto - g + (i < curtos ? 0 : 1));
      k += d.length;
      // os blocos curtos levam um byte de enchimento no lugar do dado que lhes falta; ele é pulado ao intercalar
      blocos.push(d.concat(i < curtos ? [0] : [], resto(d, div)));
    }
    const r = [];
    for (let i = 0; i < blocos[0].length; i++)
      blocos.forEach((b, j) => {
        if (i != lenCurto - g || j >= curtos) r.push(b[i]);
      });
    return r;
  };

  const alinhamentos = (v) => {
    if (v == 1) return [];
    const n = Math.floor(v / 7) + 2,
      tam = v * 4 + 17,
      passo = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2,
      r = [6];
    for (let p = tam - 7; r.length < n; p -= passo) r.splice(1, 0, p);
    return r;
  };

  const MASCARAS = [
    (x, y) => (x + y) % 2 == 0,
    (x, y) => y % 2 == 0,
    (x, y) => x % 3 == 0,
    (x, y) => (x + y) % 3 == 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 == 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) == 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 == 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 == 0,
  ];

  const penalidade = (m) => {
    const n = m.length;
    let p = 0;
    const linha = (get) => {
      for (let a = 0; a < n; a++) {
        let cor = get(a, 0),
          corrida = 1,
          s = '';
        for (let b = 0; b < n; b++) {
          const c = get(a, b);
          s += c ? '1' : '0';
          if (b && c == cor) {
            corrida++;
            if (corrida == 5) p += 3;
            else if (corrida > 5) p++;
          } else if (b) {
            cor = c;
            corrida = 1;
          }
        }
        for (const ref of ['10111010000', '00001011101']) for (let i = s.indexOf(ref); i >= 0; i = s.indexOf(ref, i + 1)) p += 40;
      }
    };
    linha((a, b) => m[a][b]);
    linha((a, b) => m[b][a]);
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (m[y][x] == m[y][x + 1] && m[y][x] == m[y + 1][x] && m[y][x] == m[y + 1][x + 1]) p += 3;
    let escuros = 0;
    m.forEach((l) => l.forEach((c) => c && escuros++));
    p += (Math.ceil(Math.abs(escuros * 20 - n * n * 10) / (n * n)) - 1) * 10;
    return p;
  };

  // modelo vazio: só os padrões fixos (localizadores, tempo, alinhamento, formato e versão); fn marca onde eles estão
  function esqueleto(v, e) {
    const tam = v * 4 + 17,
      m = Array.from({ length: tam }, () => new Array(tam).fill(false)),
      fn = Array.from({ length: tam }, () => new Array(tam).fill(false)),
      poe = (x, y, c) => {
        if (x >= 0 && y >= 0 && x < tam && y < tam) {
          m[y][x] = c;
          fn[y][x] = true;
        }
      };
    for (let i = 0; i < tam; i++) {
      poe(6, i, i % 2 == 0);
      poe(i, 6, i % 2 == 0);
    }
    for (const [cx, cy] of [[3, 3], [tam - 4, 3], [3, tam - 4]])
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) poe(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) != 2 && Math.max(Math.abs(dx), Math.abs(dy)) != 4);
    const al = alinhamentos(v);
    al.forEach((cy, i) =>
      al.forEach((cx, j) => {
        if ((i == 0 && j == 0) || (i == 0 && j == al.length - 1) || (i == al.length - 1 && j == 0)) return;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poe(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) != 1);
      }),
    );
    const formato = (mk) => {
      const d = (e.f << 3) | mk;
      let r = d;
      for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412;
      for (let i = 0; i <= 5; i++) poe(8, i, bit(b, i));
      poe(8, 7, bit(b, 6));
      poe(8, 8, bit(b, 7));
      poe(7, 8, bit(b, 8));
      for (let i = 9; i < 15; i++) poe(14 - i, 8, bit(b, i));
      for (let i = 0; i < 8; i++) poe(tam - 1 - i, 8, bit(b, i));
      for (let i = 8; i < 15; i++) poe(8, tam - 15 + i, bit(b, i));
      poe(8, tam - 8, true);
    };
    formato(0);
    if (v >= 7) {
      let r = v;
      for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
      const b = (v << 12) | r;
      for (let i = 0; i < 18; i++) {
        const a = tam - 11 + (i % 3),
          k = Math.floor(i / 3);
        poe(a, k, bit(b, i));
        poe(k, a, bit(b, i));
      }
    }
    return { tam, m, fn, formato };
  }
  const funcoes = (v) => esqueleto(v, ECC.L).fn;

  // mascara = número de 0 a 7 força a máscara (para testes); sem ele, vale a de menor penalidade
  function matriz(texto, nivel = 'L', mascara) {
    const e = ECC[nivel] || ECC.L,
      bytes = typeof texto == 'string' ? utf8(texto) : Array.from(texto); // texto ou bytes puros
    let v = 1;
    while (v <= MAX && bytes.length * 8 + 4 + (v < 10 ? 8 : 16) > dados(v, e) * 8) v++;
    if (v > MAX) throw new Error('Texto grande demais para o QR');
    const { tam, m, fn, formato } = esqueleto(v, e);
    const tudo = intercala(codifica(bytes, v, e), v, e);
    for (let i = 0, dir = tam - 1; dir >= 1; dir -= 2) {
      if (dir == 6) dir = 5;
      for (let vert = 0; vert < tam; vert++)
        for (let j = 0; j < 2; j++) {
          const x = dir - j,
            y = ((dir + 1) & 2) == 0 ? tam - 1 - vert : vert;
          if (!fn[y][x] && i < tudo.length * 8) {
            m[y][x] = bit(tudo[i >>> 3], 7 - (i & 7));
            i++;
          }
        }
    }
    const aplica = (k) => {
      for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) if (!fn[y][x] && MASCARAS[k](x, y)) m[y][x] = !m[y][x];
    };
    let melhor = mascara,
      menor = Infinity;
    if (melhor == null)
      for (let k = 0; k < 8; k++) {
        aplica(k);
        formato(k);
        const p = penalidade(m);
        if (p < menor) {
          menor = p;
          melhor = k;
        }
        aplica(k);
      }
    aplica(melhor);
    formato(melhor);
    m.versao = v;
    return m;
  }

  function svg(texto, { nivel = 'L', borda = 4 } = {}) {
    const m = matriz(texto, nivel),
      n = m.length,
      t = n + borda * 2;
    let d = '';
    m.forEach((l, y) => {
      for (let x = 0; x < n; x++) {
        if (!l[x]) continue;
        let w = 1;
        while (x + w < n && l[x + w]) w++;
        d += `M${x + borda},${y + borda}h${w}v1h-${w}z`;
        x += w;
      }
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="${t}" height="${t}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }
  return { matriz, svg, funcoes, ECC, brutos, dados, MASCARAS };
})();
