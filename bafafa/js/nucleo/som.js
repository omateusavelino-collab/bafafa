// js/nucleo/som.js — efeitos e música sintetizados na hora (nenhum arquivo de áudio).
const som = (() => {
  let a,
    m,
    mus,
    volM = 2,
    volE = 2,
    passo = 0,
    rel = null,
    lig = false;
  const NM = [0, 0.05, 0.11],
    NE = [0, 0.2, 0.5];
  const abre = () => {
    if (!a) {
      const K = window.AudioContext || window.webkitAudioContext;
      if (!K) return;
      a = new K();
      m = a.createGain();
      m.gain.value = NE[volE];
      m.connect(a.destination);
      mus = a.createGain();
      mus.gain.value = NM[volM];
      mus.connect(a.destination);
    }
    if (a.state == 'suspended') a.resume();
  };
  addEventListener('pointerdown', abre);
  addEventListener('pointerup', abre);
  const nota = (f, d = 0.15, o = {}) => {
    if (!a || a.state != 'running') return;
    const t = a.currentTime + (o.em || 0),
      s = a.createOscillator(),
      g = a.createGain();
    s.type = o.tipo || 'triangle';
    s.frequency.setValueAtTime(f, t);
    if (o.ate) s.frequency.exponentialRampToValueAtTime(o.ate, t + d);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.v || 0.3, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    s.connect(g).connect(o.p || m);
    s.start(t);
    s.stop(t + d + 0.02);
  };
  const ruido = (d, f, v = 0.4, em = 0) => {
    if (!a || a.state != 'running') return;
    const t = a.currentTime + em,
      b = a.createBuffer(1, a.sampleRate * d, a.sampleRate),
      x = b.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 2;
    const s = a.createBufferSource(),
      q = a.createBiquadFilter(),
      g = a.createGain();
    s.buffer = b;
    q.type = 'lowpass';
    q.frequency.value = f;
    g.gain.value = v;
    s.connect(q).connect(g).connect(m);
    s.start(t);
  };
  const seq = (l, p = 0.09, o = {}) => l.forEach((f, i) => f && nota(f, 0.24, { ...o, em: i * p }));
  const mel = [
      659, 0, 784, 659, 0, 587, 523, 0, 587, 0, 659, 523, 0, 440, 0, 0, 523, 0, 659, 784, 0, 880, 784, 0, 659, 0, 587,
      659, 0, 523, 0, 0,
    ],
    bx = [131, 131, 175, 175, 110, 110, 196, 196];
  const bate = () => {
    if (!lig || !a || a.state != 'running') return;
    const f = mel[passo % 32];
    if (f) nota(f, 0.26, { p: mus, v: 0.38 });
    if (passo % 2 == 0) nota(bx[(passo >> 2) % 8] * (passo % 4 == 2 ? 1.5 : 1), 0.2, { p: mus, v: 0.5, tipo: 'sine' });
    passo++;
  };
  return {
    abre,
    nota,
    musica(v) {
      lig = v;
      if (v && !rel) rel = setInterval(bate, 165);
      if (!v && rel) {
        clearInterval(rel);
        rel = null;
      }
    },
    volume(mu, ef) {
      volM = mu;
      volE = ef;
      if (m) {
        m.gain.value = NE[ef];
        mus.gain.value = NM[mu];
      }
    },
    toque() {
      nota(520, 0.08, { ate: 760, v: 0.2 });
    },
    pulo(k) {
      nota(330 * 1.06 ** Math.min(k, 12), 0.16, { ate: 620 * 1.06 ** Math.min(k, 12), v: 0.25, tipo: 'sine' });
    },
    moeda(k) {
      nota(988, 0.07, { v: 0.16, tipo: 'square' });
      nota(1319 + k * 18, 0.2, { em: 0.06, v: 0.13, tipo: 'square' });
    },
    perde(k) {
      nota(400 - k * 18, 0.12, { ate: 220, v: 0.2, tipo: 'sawtooth' });
    },
    dado() {
      ruido(0.09, 1500, 0.7);
      nota(180, 0.07, { v: 0.25 });
    },
    bom() {
      seq([523, 659, 784, 1047]);
    },
    ruim() {
      seq([392, 370, 349, 262], 0.13, { tipo: 'sawtooth', v: 0.14 });
    },
    fanfarra() {
      seq([523, 523, 523, 659, 784, 0, 659, 784, 1047], 0.12, { v: 0.32 });
      seq([262, 0, 262, 0, 392, 0, 330, 392, 523], 0.12, { v: 0.25 });
    },
    vulcao() {
      ruido(2.6, 190, 1);
      nota(60, 2, { ate: 34, v: 0.6, tipo: 'sine' });
    },
    boom() {
      ruido(0.5, 420, 1);
      nota(110, 0.4, { ate: 38, v: 0.6, tipo: 'sine' });
    },
    fogo() {
      ruido(0.6, 900, 0.35);
      nota(300, 0.3, { ate: 1300, v: 0.05 });
    },
    certo() {
      seq([784, 1175], 0.07, { v: 0.3 });
    },
    errado() {
      nota(140, 0.4, { tipo: 'sawtooth', v: 0.3 });
    },
    tique() {
      nota(1100, 0.04, { v: 0.16, tipo: 'square' });
    },
    fim() {
      seq([880, 880, 880], 0.16, { tipo: 'square', v: 0.18 });
    },
    roda() {
      nota(700, 0.04, { v: 0.14, tipo: 'square' });
    },
  };
})();
