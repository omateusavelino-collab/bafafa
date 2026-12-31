// js/nucleo/config.js — números do jogo e preferências do aparelho. Ajuste o equilíbrio aqui.
const REGRAS = {
  moedasIniciais: 10,
  precoTrofeu: 15,
  voltaCompleta: 5,
  maxItens: 3,
  casaAzul: 3,
  casaRuim: 3,
  casaLava: 5,
  roubo: 5,
  tirolesa: 3,
  ondaVolta: 3,
  areiaMax: 3,
  bauMoedas: [5, 6, 8],
  bauCheio: 5,
  chanceBauMoedas: 0.45,
  rodadasDobradas: 2,
  erupcaoACada: 3,
  casasDeLava: 3,
  porAcerto: 2,
  bonusVencedor: 5,
  // minigames de dois lados (Agente secreto): prêmio fixo de cada time do lado vencedor
  vitoriaDuelo: 11,
  acertosDuelo: 3,
  // roleta de minigames: proporções, então valem para qualquer quantidade
  roletaDescanso: 1 / 3, // parte dos minigames que fica de fora por ter saído há pouco (0 = ninguém descansa)
  roletaCresce: 1.5, // ritmo da fatia de quem espera: 0 = todas iguais, 1 = constante, acima de 1 = acelera
};
const guarda = {
  le(k, p) {
    try {
      return JSON.parse(localStorage[k]) ?? p;
    } catch {
      return p;
    }
  },
  poe(k, v) {
    try {
      localStorage[k] = JSON.stringify(v);
      return true;
    } catch {
      return false;
    }
  },
  tira(k) {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};

const OPCOES = {
  v: { musica: 2, efeitos: 2, velocidade: 1, graficos: 'alto', vibrar: true, ...guarda.le('bafafaOpcoes', {}) },
  lista: [
    [
      'musica',
      'Música',
      [
        [0, 'Sem'],
        [1, 'Baixa'],
        [2, 'Alta'],
      ],
    ],
    [
      'efeitos',
      'Efeitos',
      [
        [0, 'Sem'],
        [1, 'Baixo'],
        [2, 'Alto'],
      ],
    ],
    [
      'velocidade',
      'Tabuleiro',
      [
        [1, 'Normal'],
        [1.7, 'Rápido'],
      ],
    ],
    [
      'graficos',
      'Gráficos',
      [
        ['leve', 'Leve'],
        ['alto', 'Alto'],
      ],
    ],
    [
      'vibrar',
      'Vibração',
      [
        [false, 'Não'],
        [true, 'Sim'],
      ],
    ],
  ],
  aplica() {
    som.volume(this.v.musica, this.v.efeitos);
    M.vel = this.v.velocidade;
    M.graficos = this.v.graficos;
  },
  troca(k, i) {
    const o = this.lista.find((o) => o[0] == k);
    if (!o) return;
    this.v[k] = o[2][i][0];
    guarda.poe('bafafaOpcoes', this.v);
    this.aplica();
  },
  html() {
    return this.lista.map(([k, n, l]) => seg(n, 'op-' + k, l, this.v[k])).join('');
  },
};
const vibra = (ms) => {
  if (!OPCOES.v.vibrar) return;
  if (window.Android?.vibrate) Android.vibrate(ms); // dentro do APK
  else navigator.vibrate?.(ms);
};
