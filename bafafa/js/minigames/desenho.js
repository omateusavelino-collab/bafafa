// js/minigames/desenho.js — Rabisco
MINIGAMES.registra({
  id: 'desenho',
  nome: 'Rabisco',
  cor: '#ff5d73',
  icone: 'lapis',
  resumo: 'O líder desenha na tela e o time grita o que é.',
  regras: ['Só quem desenha vê a palavra.', 'Nada de letras, números ou fala.'],
  passe: 'Passem o celular para o líder, que vai desenhar.',
  desafios: ['Desenhe com a mão trocada', 'Desenhe de olhos fechados'],
  opcoes: [PULAR],
  cartas: PALAVRAS.desenho,
  monta(area, carta, { opc }) {
    area.innerHTML = `<div class="carta nova"><p>Só quem desenha pode olhar</p><div class="pal">${esc(carta)}</div></div><div class="linha">${botaoPular(opc)}<button class="bt sol" data-des>Desenhar</button></div>`;
    area.querySelector('[data-des]').onclick = () => {
      som.toque();
      lousa(area, carta);
    };
  },
});
function lousa(area, carta) {
  const cs = ['#17324a', '#ff4f6d', '#ff9a2b', '#12a874', '#1f7bff', '#8a5735'];
  let cor = cs[0];
  const tr = [];
  let at = null;
  area.innerHTML = `<div class="quadro"><canvas aria-label="Área de desenho"></canvas></div><div class="ferr">${cs.map((c, k) => `<button data-c="${c}" style="--p:${c}" aria-label="Cor ${k + 1}" aria-pressed="${!k}"></button>`).join('')}<button data-f="volta" aria-label="Desfazer">${I.volta}</button><button data-f="lixo" aria-label="Limpar">${I.lixo}</button></div><div class="linha"><button class="bt clar" data-ver>Ver palavra</button><button class="bt ok" data-a="ok">Acertaram</button></div>`;
  const c = area.querySelector('canvas'),
    r = c.getBoundingClientRect(),
    d = Math.min(2, devicePixelRatio || 1);
  c.width = r.width * d;
  c.height = r.height * d;
  const g = c.getContext('2d');
  g.scale(d, d);
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = 6;
  const risca = (s) => {
      g.strokeStyle = g.fillStyle = s.cor;
      g.beginPath();
      const p = s.p;
      if (p.length == 1) {
        g.arc(...p[0], 3.5, 0, 7);
        g.fill();
        return;
      }
      g.moveTo(...p[0]);
      for (let k = 1; k < p.length - 1; k++)
        g.quadraticCurveTo(...p[k], (p[k][0] + p[k + 1][0]) / 2, (p[k][1] + p[k + 1][1]) / 2);
      g.lineTo(...p.at(-1));
      g.stroke();
    },
    tudo = () => {
      g.clearRect(0, 0, r.width, r.height);
      tr.forEach(risca);
    };
  const xy = (e) => [e.offsetX, e.offsetY];
  c.onpointerdown = (e) => {
    e.preventDefault();
    c.setPointerCapture?.(e.pointerId);
    at = { cor, p: [xy(e)] };
    tr.push(at);
    risca(at);
  };
  c.onpointermove = (e) => {
    if (!at) return;
    at.p.push(xy(e));
    const p = at.p,
      n = p.length;
    g.strokeStyle = at.cor;
    g.beginPath();
    g.moveTo(...(n > 2 ? [(p[n - 3][0] + p[n - 2][0]) / 2, (p[n - 3][1] + p[n - 2][1]) / 2] : p[0]));
    g.quadraticCurveTo(...p[n - 2], (p[n - 2][0] + p[n - 1][0]) / 2, (p[n - 2][1] + p[n - 1][1]) / 2);
    g.stroke();
  };
  c.onpointerup = c.onpointercancel = () => {
    at = null;
  };
  area.querySelector('.ferr').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.c) {
      cor = b.dataset.c;
      area.querySelectorAll('[data-c]').forEach((x) => x.setAttribute('aria-pressed', x == b));
    } else {
      b.dataset.f == 'volta' ? tr.pop() : (tr.length = 0);
      tudo();
    }
  };
  const v = area.querySelector('[data-ver]'),
    m = (on) => {
      v.textContent = on ? carta : 'Ver palavra';
    };
  v.onpointerdown = () => m(1);
  v.onpointerup = v.onpointerleave = v.onpointercancel = () => m(0);
}
