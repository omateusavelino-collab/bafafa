// minigames/desenho/lousa.js — o quadro de desenhar na tela: cores, espessura, borracha e desfazer.
function lousa(area, j) {
  const cores = ['#17324a', '#ff4f6d', '#ff9a2b', '#12a874', '#1f7bff', '#8a5735'],
    grossuras = [3, 6, 12, 24],
    tracos = [];
  let cor = cores[0],
    g = 1,
    atual = null;
  area.innerHTML = `<div class="ferr">${cores.map((c, k) => `<button data-c="${c}" style="--p:${c}" aria-label="Cor ${k + 1}" aria-pressed="${!k}"></button>`).join('')}<button data-c="" aria-label="Borracha" aria-pressed="false">${I.borracha}</button><button data-f="grossura" aria-label="Espessura do traço"><i class="ponta"></i></button><button data-f="volta" aria-label="Desfazer">${I.volta}</button><button data-f="lixo" aria-label="Limpar">${I.lixo}</button></div><div class="quadro"><canvas aria-label="Área de desenho"></canvas></div>`;
  const c = area.querySelector('canvas'),
    x = c.getContext('2d'),
    ponta = area.querySelector('.ponta');
  const estilo = (s) => {
      x.strokeStyle = x.fillStyle = s.cor || '#fff';
      x.lineWidth = s.cor ? s.g : s.g * 3;
      x.lineCap = x.lineJoin = 'round';
      x.beginPath();
    },
    meio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    risca = (s) => {
      const p = s.p;
      estilo(s);
      if (p.length == 1) {
        x.arc(...p[0], x.lineWidth / 2, 0, 7);
        return x.fill();
      }
      x.moveTo(...p[0]);
      for (let k = 1; k < p.length - 1; k++) x.quadraticCurveTo(...p[k], ...meio(p[k], p[k + 1]));
      x.lineTo(...p.at(-1));
      x.stroke();
    },
    tudo = () => {
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      tracos.forEach(risca);
    },
    ajusta = () => {
      const r = c.getBoundingClientRect(),
        d = Math.min(2, devicePixelRatio || 1);
      if (!r.width) return;
      c.width = r.width * d;
      c.height = r.height * d;
      x.setTransform(d, 0, 0, d, 0, 0);
      tudo();
    },
    mostraPonta = () => (ponta.style.width = ponta.style.height = 5 + g * 5 + 'px'),
    xy = (e) => [e.offsetX, e.offsetY];
  new ResizeObserver(ajusta).observe(c);
  mostraPonta();
  c.onpointerdown = (e) => {
    e.preventDefault();
    c.setPointerCapture?.(e.pointerId);
    atual = { cor, g: grossuras[g], p: [xy(e)] };
    tracos.push(atual);
    risca(atual);
  };
  c.onpointermove = (e) => {
    if (!atual) return;
    const p = atual.p;
    p.push(xy(e));
    const n = p.length;
    estilo(atual);
    x.moveTo(...(n > 2 ? meio(p[n - 3], p[n - 2]) : p[0]));
    x.quadraticCurveTo(...p[n - 2], ...meio(p[n - 2], p[n - 1]));
    x.stroke();
  };
  c.onpointerup = c.onpointercancel = () => (atual = null);
  area.querySelector('.ferr').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('c' in b.dataset) {
      cor = b.dataset.c;
      area.querySelectorAll('[data-c]').forEach((y) => y.setAttribute('aria-pressed', y == b));
      return;
    }
    if (b.dataset.f == 'grossura') {
      g = (g + 1) % grossuras.length;
      return mostraPonta();
    }
    b.dataset.f == 'volta' ? tracos.pop() : (tracos.length = 0);
    tudo();
  };
  // miniatura do desenho para a conferência no fim da vez
  j.foto = () => {
    if (!tracos.length || !c.width) return;
    const m = document.createElement('canvas');
    m.width = 260;
    m.height = Math.round((c.height / c.width) * 260);
    m.getContext('2d').drawImage(c, 0, 0, m.width, m.height);
    return m.toDataURL('image/jpeg', 0.7);
  };
}
