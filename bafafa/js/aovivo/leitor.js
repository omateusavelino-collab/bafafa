// js/aovivo/leitor.js — leitor de QR Code: decodificador próprio (modo bytes, correção L e M, versões 1 a 20) e câmera.
// Tudo roda no aparelho. LEITOR.decodifica(rgba, largura, altura) devolve o texto ou null;
// LEITOR.camera(video, aoLer, {bytes}) liga a câmera traseira, lê um quadro a cada 120 ms e para quando aoLer devolver true.
const LEITOR = (() => {
  // ---------- campo de Galois GF(256), polinômio 0x11d ----------
  const EXP = new Uint8Array(512),
    LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const gmul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  const gdiv = (a, b) => (a ? EXP[LOG[a] + 255 - LOG[b]] : 0);

  // Reed-Solomon: corrige "bloco" (dados + correção, o primeiro byte é o termo de maior grau). Devolve o bloco ou null.
  function corrige(bloco, g) {
    const n = bloco.length,
      S = [];
    let limpo = true;
    for (let i = 0; i < g; i++) {
      let s = 0;
      for (let k = 0; k < n; k++) s = gmul(s, EXP[i]) ^ bloco[k];
      S.push(s);
      if (s) limpo = false;
    }
    if (limpo) return bloco;
    // Berlekamp-Massey: polinômio localizador C
    let C = [1],
      B = [1],
      L = 0,
      m = 1,
      b = 1;
    for (let k = 0; k < g; k++) {
      let d = S[k];
      for (let i = 1; i <= L; i++) d ^= gmul(C[i] || 0, S[k - i]);
      if (!d) {
        m++;
        continue;
      }
      const T = C.slice(),
        f = gdiv(d, b);
      for (let i = 0; i < B.length; i++) C[i + m] = (C[i + m] || 0) ^ gmul(f, B[i]);
      if (2 * L <= k) {
        L = k + 1 - L;
        B = T;
        b = d;
        m = 1;
      } else m++;
    }
    if (!L || L > g / 2) return null;
    // Chien: onde o localizador zera
    const graus = [];
    for (let deg = 0; deg < n; deg++) {
      let v = 0;
      for (let i = 0; i < C.length; i++) v ^= gmul(C[i] || 0, EXP[(255 - ((deg * i) % 255)) % 255]);
      if (!v) graus.push(deg);
    }
    if (graus.length != L) return null;
    // magnitudes: resolve  soma(e_j * X_j^i) = S_i  por eliminação
    const A = graus.map((_, r) => graus.map((deg) => EXP[(deg * r) % 255]).concat(S[r]));
    for (let c = 0; c < L; c++) {
      let p = c;
      while (p < L && !A[p][c]) p++;
      if (p == L) return null;
      [A[c], A[p]] = [A[p], A[c]];
      const inv = gdiv(1, A[c][c]);
      A[c] = A[c].map((x) => gmul(x, inv));
      for (let r = 0; r < L; r++) {
        if (r == c || !A[r][c]) continue;
        const f = A[r][c];
        A[r] = A[r].map((x, i) => x ^ gmul(f, A[c][i]));
      }
    }
    const out = bloco.slice();
    graus.forEach((deg, j) => (out[n - 1 - deg] ^= A[j][L]));
    for (let i = 0; i < g; i++) {
      let s = 0;
      for (let k = 0; k < n; k++) s = gmul(s, EXP[i]) ^ out[k];
      if (s) return null;
    }
    return out;
  }

  // ---------- matriz de módulos -> texto ----------
  const FORMATOS = [];
  for (let d = 0; d < 32; d++) {
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    FORMATOS.push(((d << 10) | r) ^ 0x5412);
  }
  const peso = (x) => {
    let n = 0;
    for (; x; x &= x - 1) n++;
    return n;
  };
  const cacheFn = {};

  function leFormato(M, tam) {
    const b1 = [],
      b2 = [];
    for (let i = 0; i < 15; i++) {
      // mesma ordem em que qr.js escreve
      if (i <= 5) b1.push([8, i]);
      else if (i == 6) b1.push([8, 7]);
      else if (i == 7) b1.push([8, 8]);
      else if (i == 8) b1.push([7, 8]);
      else b1.push([14 - i, 8]);
      b2.push(i < 8 ? [tam - 1 - i, 8] : [8, tam - 15 + i]);
    }
    const lido = (pos) => pos.reduce((a, [x, y], i) => a | ((M[y][x] ? 1 : 0) << i), 0);
    let melhor = null;
    for (const w of [lido(b1), lido(b2)])
      FORMATOS.forEach((f, d) => {
        const dist = peso(f ^ w);
        if (dist <= 3 && (!melhor || dist < melhor.dist)) melhor = { dist, d };
      });
    return melhor && { ecc: melhor.d >> 3, mascara: melhor.d & 7 };
  }

  function decodificaMatriz(M) {
    const tam = M.length,
      v = (tam - 17) / 4;
    if (!Number.isInteger(v) || v < 1 || v > 20) return null;
    const f = leFormato(M, tam);
    if (!f || (f.ecc != 1 && f.ecc != 0)) return null;
    const e = f.ecc == 1 ? QR.ECC.L : QR.ECC.M,
      fn = (cacheFn[v] ||= QR.funcoes(v)),
      maskFn = QR.MASCARAS[f.mascara],
      total = Math.floor(QR.brutos(v) / 8),
      bits = [];
    // lê os módulos de dados em zigue-zague, já sem a máscara
    for (let dir = tam - 1; dir >= 1; dir -= 2) {
      if (dir == 6) dir = 5;
      for (let vert = 0; vert < tam; vert++)
        for (let j = 0; j < 2; j++) {
          const x = dir - j,
            y = ((dir + 1) & 2) == 0 ? tam - 1 - vert : vert;
          if (!fn[y][x] && bits.length < total * 8) bits.push(M[y][x] != maskFn(x, y) ? 1 : 0);
        }
    }
    const cw = [];
    for (let i = 0; i < total; i++) cw.push(parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
    // separa os blocos
    const n = e.bl[v - 1],
      g = e.cw[v - 1],
      curtos = n - (total % n),
      lenCurto = Math.floor(total / n),
      dl = Array.from({ length: n }, (_, j) => lenCurto - g + (j < curtos ? 0 : 1)),
      blocos = dl.map(() => []);
    let k = 0;
    for (let i = 0; i < Math.max(...dl); i++) for (let j = 0; j < n; j++) if (i < dl[j]) blocos[j].push(cw[k++]);
    const ecs = dl.map(() => []);
    for (let i = 0; i < g; i++) for (let j = 0; j < n; j++) ecs[j].push(cw[k++]);
    const dados = [];
    for (let j = 0; j < n; j++) {
      const ok = corrige(blocos[j].concat(ecs[j]), g);
      if (!ok) return null;
      dados.push(...ok.slice(0, dl[j]));
    }
    // modo bytes: 0100, tamanho de 8 ou 16 bits, bytes
    const fluxo = dados.map((b) => b.toString(2).padStart(8, '0')).join('');
    if (fluxo.slice(0, 4) != '0100') return null;
    const nb = v < 10 ? 8 : 16,
      cnt = parseInt(fluxo.slice(4, 4 + nb), 2),
      bytes = [];
    if (4 + nb + cnt * 8 > fluxo.length) return null;
    for (let i = 0; i < cnt; i++) bytes.push(parseInt(fluxo.slice(4 + nb + i * 8, 12 + nb + i * 8), 2));
    return new Uint8Array(bytes);
  }
  // texto UTF-8, ou null se os bytes não forem texto
  const comoTexto = (b) => {
    if (!b) return null;
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(b);
    } catch {
      return null;
    }
  };

  // ---------- imagem -> preto e branco ----------
  function binariza(rgba, w, h) {
    const cinza = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < w * h; i++, p += 4) cinza[i] = (rgba[p] * 299 + rgba[p + 1] * 587 + rgba[p + 2] * 114) / 1000;
    // média local por imagem integral
    const W = w + 1,
      I = new Uint32Array(W * (h + 1));
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let x = 0; x < w; x++) {
        s += cinza[y * w + x];
        I[(y + 1) * W + x + 1] = I[y * W + x + 1] + s;
      }
    }
    const r = Math.max(8, Math.floor(Math.min(w, h) / 10)),
      bin = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r),
        y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r),
          x1 = Math.min(w, x + r + 1),
          soma = I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0],
          media = soma / ((x1 - x0) * (y1 - y0));
        bin[y * w + x] = cinza[y * w + x] < media * 0.9 - 2 ? 1 : 0;
      }
    }
    return { bin, cinza };
  }

  // ---------- localizadores (os três quadrados grandes) ----------
  const razao = (r) => {
    const t = r[0] + r[1] + r[2] + r[3] + r[4];
    if (t < 7 || r.some((x) => !x)) return 0;
    const ms = t / 7,
      tol = ms * 0.6;
    return Math.abs(r[0] - ms) < tol && Math.abs(r[1] - ms) < tol && Math.abs(r[2] - 3 * ms) < 3 * tol && Math.abs(r[3] - ms) < tol && Math.abs(r[4] - ms) < tol ? ms : 0;
  };
  // a partir de um ponto preto, mede preto-branco-preto-branco-preto na direção (dx, dy)
  function mede(bin, w, h, x, y, dx, dy) {
    const px = (i) => {
      const xx = x + dx * i,
        yy = y + dy * i;
      return xx < 0 || yy < 0 || xx >= w || yy >= h ? -1 : bin[yy * w + xx];
    };
    const cont = (ini, passo, cor) => {
      let i = ini,
        n = 0;
      while (px(i) == cor) {
        i += passo;
        n++;
      }
      return [n, i];
    };
    const [a1, i1] = cont(-1, -1, 1),
      [a2, i2] = cont(i1, -1, 0),
      [a3] = cont(i2, -1, 1),
      [b1, j1] = cont(1, 1, 1),
      [b2, j2] = cont(j1, 1, 0),
      [b3] = cont(j2, 1, 1);
    const run = [a3, a2, a1 + 1 + b1, b2, b3];
    return { run, centro: (b1 - a1) / 2 };
  }
  function acha(bin, w, h) {
    const cands = [];
    for (let y = 0; y < h; y++) {
      const runs = [];
      let x = 0;
      while (x < w) {
        const cor = bin[y * w + x];
        let n = 1;
        while (x + n < w && bin[y * w + x + n] == cor) n++;
        runs.push([cor, x, n]);
        x += n;
      }
      for (let i = 0; i + 4 < runs.length; i++) {
        if (!runs[i][0]) continue;
        const r = runs.slice(i, i + 5).map((q) => q[2]);
        const ms = razao(r);
        if (!ms) continue;
        const cx = runs[i + 2][1] + runs[i + 2][2] / 2;
        // confere na vertical e de novo na horizontal, já no centro
        const v = mede(bin, w, h, Math.floor(cx), y, 0, 1);
        const msV = razao(v.run);
        if (!msV || Math.abs(msV - ms) > ms * 0.6) continue;
        const cy = y + v.centro + 0.5,
          hh = mede(bin, w, h, Math.floor(cx), Math.floor(cy), 1, 0),
          msH = razao(hh.run);
        if (!msH) continue;
        const px = Math.floor(cx) + hh.centro + 0.5;
        const alvo = cands.find((c) => Math.hypot(c.x - px, c.y - cy) < Math.max(ms, c.ms) * 2.5);
        if (alvo) {
          alvo.x = (alvo.x * alvo.n + px) / (alvo.n + 1);
          alvo.y = (alvo.y * alvo.n + cy) / (alvo.n + 1);
          alvo.ms = (alvo.ms * alvo.n + (msH + msV) / 2) / (alvo.n + 1);
          alvo.n++;
        } else cands.push({ x: px, y: cy, ms: (msH + msV) / 2, n: 1 });
      }
    }
    return cands.filter((c) => c.n >= 2).sort((a, b) => b.n - a.n).slice(0, 9);
  }
  // escolhe os três que formam um canto reto; devolve [cantoSuperiorEsquerdo, superiorDireito, inferiorEsquerdo]
  function triplas(c) {
    const r = [];
    for (let a = 0; a < c.length; a++)
      for (let b = a + 1; b < c.length; b++)
        for (let d = b + 1; d < c.length; d++) {
          const P = [c[a], c[b], c[d]],
            ms = P.map((p) => p.ms);
          if (Math.max(...ms) > Math.min(...ms) * 1.8) continue;
          const dist = (i, j) => Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y);
          // o canto é o oposto do lado maior
          const lados = [dist(1, 2), dist(0, 2), dist(0, 1)],
            canto = lados.indexOf(Math.max(...lados)),
            o = [0, 1, 2].filter((i) => i != canto),
            q1 = dist(canto, o[0]),
            q2 = dist(canto, o[1]),
            hip = Math.max(...lados);
          const erro = Math.abs(hip * hip - q1 * q1 - q2 * q2) / (hip * hip) + Math.abs(q1 - q2) / Math.max(q1, q2);
          if (erro > 0.55) continue;
          const TL = P[canto];
          let A = P[o[0]],
            B = P[o[1]];
          if ((A.x - TL.x) * (B.y - TL.y) - (A.y - TL.y) * (B.x - TL.x) < 0) [A, B] = [B, A];
          r.push({ erro, p: [TL, A, B] });
        }
    return r.sort((a, b) => a.erro - b.erro).slice(0, 4);
  }

  // ---------- projeção módulo -> pixel ----------
  // resolve a homografia que leva 4 pontos (u,v) para (x,y)
  function homografia(src, dst) {
    const A = [];
    for (let i = 0; i < 4; i++) {
      const [u, v] = src[i],
        [x, y] = dst[i];
      A.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x]);
      A.push([0, 0, 0, u, v, 1, -u * y, -v * y, y]);
    }
    for (let c = 0; c < 8; c++) {
      let p = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-9) return null;
      [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < 8; r++) {
        if (r == c) continue;
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
      }
    }
    const h = A.map((r, i) => r[8] / r[i]);
    return (u, v) => {
      const d = h[6] * u + h[7] * v + 1;
      return [(h[0] * u + h[1] * v + h[2]) / d, (h[3] * u + h[4] * v + h[5]) / d];
    };
  }
  // lê o brilho no centro de cada módulo (média de 5 pontos, com interpolação) e decide preto ou branco
  // comparando com a média dos módulos vizinhos, o que aguenta sombra e brilho desigual
  function amostra(cinza, w, h, proj, tam) {
    const g = new Float32Array(tam * tam);
    const ler = (x, y) => {
      x = Math.min(w - 1.001, Math.max(0, x - 0.5));
      y = Math.min(h - 1.001, Math.max(0, y - 0.5));
      const xi = Math.floor(x),
        yi = Math.floor(y),
        fx = x - xi,
        fy = y - yi,
        p = yi * w + xi;
      return cinza[p] * (1 - fx) * (1 - fy) + cinza[p + 1] * fx * (1 - fy) + cinza[p + w] * (1 - fx) * fy + cinza[p + w + 1] * fx * fy;
    };
    const desl = [[0, 0], [-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]];
    for (let r = 0; r < tam; r++)
      for (let c = 0; c < tam; c++) {
        let s = 0;
        for (const [du, dv] of desl) {
          const [x, y] = proj(c + 0.5 + du, r + 0.5 + dv);
          s += ler(x, y);
        }
        g[r * tam + c] = s / 5;
      }
    const W = tam + 1,
      I = new Float64Array(W * W);
    for (let y = 0; y < tam; y++) {
      let s = 0;
      for (let x = 0; x < tam; x++) {
        s += g[y * tam + x];
        I[(y + 1) * W + x + 1] = I[y * W + x + 1] + s;
      }
    }
    const R = 6,
      M = [];
    for (let y = 0; y < tam; y++) {
      const y0 = Math.max(0, y - R),
        y1 = Math.min(tam, y + R + 1),
        linha = [];
      for (let x = 0; x < tam; x++) {
        const x0 = Math.max(0, x - R),
          x1 = Math.min(tam, x + R + 1),
          media = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0));
        linha.push(g[y * tam + x] < media);
      }
      M.push(linha);
    }
    return M;
  }
  // procura o padrão de alinhamento perto do ponto previsto
  function alinhamento(bin, w, h, prev, ex, ey, ms) {
    const dado = (x, y) => {
      const xi = Math.floor(x),
        yi = Math.floor(y);
      return xi < 0 || yi < 0 || xi >= w || yi >= h ? -1 : bin[yi * w + xi];
    };
    let melhor = null;
    const R = ms * 3.5;
    for (let oy = -R; oy <= R; oy += Math.max(0.5, ms / 6))
      for (let ox = -R; ox <= R; ox += Math.max(0.5, ms / 6)) {
        const cx = prev[0] + ox,
          cy = prev[1] + oy;
        let ok = 0;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const escuro = Math.max(Math.abs(dx), Math.abs(dy)) != 1 ? 1 : 0;
            if (dado(cx + dx * ex[0] + dy * ey[0], cy + dx * ex[1] + dy * ey[1]) == escuro) ok++;
          }
        const dist = Math.hypot(ox, oy);
        if (!melhor || ok > melhor.ok || (ok == melhor.ok && dist < melhor.dist)) melhor = { ok, cx, cy, dist };
      }
    return melhor && melhor.ok >= 23 ? [melhor.cx, melhor.cy] : null;
  }

  function tentaTripla([TL, TR, BL], bin, cinza, w, h) {
    // a largura do módulo foi medida na horizontal e na vertical; com o código girado ela fica maior (até 1,41 vezes)
    const ang = Math.atan2(TR.y - TL.y, TR.x - TL.x),
      k = Math.max(Math.abs(Math.cos(ang)), Math.abs(Math.sin(ang))),
      ms = ((TL.ms + TR.ms + BL.ms) / 3) * k,
      dTR = Math.hypot(TR.x - TL.x, TR.y - TL.y) / (((TL.ms + TR.ms) / 2) * k),
      dBL = Math.hypot(BL.x - TL.x, BL.y - TL.y) / (((TL.ms + BL.ms) / 2) * k),
      v = Math.round((((dTR + dBL) / 2 + 7 - 17) / 4)),
      tentativas = [];
    for (const vv of [v, v - 1, v + 1]) if (vv >= 1 && vv <= 20 && !tentativas.includes(vv)) tentativas.push(vv);
    for (const vv of tentativas) {
      const tam = 17 + 4 * vv,
        ex = [(TR.x - TL.x) / (tam - 7), (TR.y - TL.y) / (tam - 7)],
        ey = [(BL.x - TL.x) / (tam - 7), (BL.y - TL.y) / (tam - 7)],
        prev = [TL.x + ex[0] * (tam - 10) + ey[0] * (tam - 10), TL.y + ex[1] * (tam - 10) + ey[1] * (tam - 10)],
        pontos = [[3.5, 3.5], [tam - 3.5, 3.5], [3.5, tam - 3.5]],
        destino = [[TL.x, TL.y], [TR.x, TR.y], [BL.x, BL.y]];
      // com o alinhamento a projeção ganha perspectiva; sem ele, fica afim
      const al = vv >= 2 ? alinhamento(bin, w, h, prev, ex, ey, ms) : null;
      const opcoes = [];
      if (al) opcoes.push([[...pontos, [tam - 6.5, tam - 6.5]], [...destino, al]]);
      opcoes.push([[...pontos, [tam - 3.5, tam - 3.5]], [...destino, [TR.x + BL.x - TL.x, TR.y + BL.y - TL.y]]]);
      for (const [s, d] of opcoes) {
        const proj = homografia(s, d);
        if (!proj) continue;
        const M = amostra(cinza, w, h, proj, tam);
        const t = decodificaMatriz(M) || decodificaMatriz(M.map((_, r) => M.map((l) => l[r]))); // ou a imagem espelhada
        if (t) return t;
      }
    }
    return null;
  }

  // devolve o texto lido; com {bytes: true}, devolve os bytes puros (Uint8Array)
  function decodifica(rgba, w, h, { bytes = false } = {}) {
    const { bin, cinza } = binariza(rgba, w, h),
      cands = acha(bin, w, h);
    if (cands.length < 3) return null;
    for (const t of triplas(cands)) {
      const b = tentaTripla(t.p, bin, cinza, w, h);
      if (b) {
        if (bytes) return b;
        const txt = comoTexto(b);
        if (txt != null) return txt;
      }
    }
    return null;
  }

  // ---------- câmera ----------
  const disponivel = () => !!(navigator.mediaDevices?.getUserMedia && window.isSecureContext);
  // liga a câmera traseira no <video> e chama aoLer(texto) a cada QR lido, até devolver true. Devolve {para()}.
  async function camera(video, aoLer, { bytes = false } = {}) {
    if (!disponivel()) throw new Error('semcamera');
    const fluxo = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    video.srcObject = fluxo;
    video.setAttribute('playsinline', '');
    video.muted = true;
    await video.play().catch(() => {});
    const cv = document.createElement('canvas'),
      cx = cv.getContext('2d', { willReadFrequently: true });
    let fim = false,
      ocupado = false,
      detector = null;
    try {
      if (!bytes && 'BarcodeDetector' in window) detector = new BarcodeDetector({ formats: ['qr_code'] });
    } catch {}
    const para = () => {
      if (fim) return;
      fim = true;
      clearInterval(tique);
      fluxo.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    };
    const tique = setInterval(async () => {
      if (fim || ocupado || video.readyState < 2 || !video.videoWidth) return;
      ocupado = true;
      try {
        const k = Math.min(1, 800 / video.videoWidth);
        cv.width = Math.round(video.videoWidth * k);
        cv.height = Math.round(video.videoHeight * k);
        cx.drawImage(video, 0, 0, cv.width, cv.height);
        let txt = null;
        if (detector) txt = (await detector.detect(cv).catch(() => []))[0]?.rawValue ?? null;
        if (txt == null) {
          const im = cx.getImageData(0, 0, cv.width, cv.height);
          txt = decodifica(im.data, cv.width, cv.height, { bytes });
        }
        if (txt != null && !fim && (await aoLer(txt))) para();
      } finally {
        ocupado = false;
      }
    }, 120);
    return { para };
  }
  return { decodifica, decodificaMatriz: (M) => comoTexto(decodificaMatriz(M)), camera, disponivel };
})();
