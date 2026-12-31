// js/tabuleiro/roleta.js — roleta que sorteia o minigame da rodada.
// A regra vale para qualquer quantidade de minigames (ajuste em REGRAS, js/nucleo/config.js):
//   1. quem saiu há pouco descansa e fica fora da roleta: um terço dos minigames, arredondado para baixo;
//   2. depois volta com a menor fatia, que cresce cada vez mais rápido a cada rodada sem sair;
//   3. quem ainda não saiu na partida começa com a fatia mínima, igual para todos.
const ROLETA = {
  descanso(ms) {
    return Math.min(ms.length - 1, Math.floor(ms.length * REGRAS.roletaDescanso));
  },
  // espera = {id: rodadas sem sair}
  pesos(ms, espera) {
    const d = this.descanso(ms),
      p = ms.map((m) => {
        const e = espera[m.id] ?? d;
        return e < d ? 0 : (e - d + 1) ** REGRAS.roletaCresce;
      });
    return p.some((x) => x > 0) ? p : p.map(() => 1);
  },
  sorteia(pesos) {
    let x = Math.random() * pesos.reduce((a, b) => a + b);
    const i = pesos.findIndex((p) => (x -= p) < 0);
    return i < 0 ? pesos.findIndex((p) => p > 0) : i;
  },
  registra(ms, espera, sorteado) {
    const d = this.descanso(ms);
    for (const m of ms) espera[m.id] = m.id == sorteado.id ? 0 : (espera[m.id] ?? d) + 1;
  },
  // [início, fim] de cada fatia em graus, no sentido horário a partir do topo
  fatias(pesos) {
    const total = pesos.reduce((a, b) => a + b);
    let a = 0;
    return pesos.map((p) => [a, (a += (p / total) * 360)]);
  },
  // maior letra que cabe na fatia, ao longo do raio; 0 = fatia fina demais para ter nome
  fonte(nome, graus) {
    for (let f = 12; f >= 6; f -= 0.5) {
      const dentro = 94 - nome.length * f * 0.56;
      if (dentro > 17 && 2 * dentro * Math.tan((graus * Math.PI) / 360) > f * 0.8) return f;
    }
    return 0;
  },
  desenho(ms, pesos) {
    const xy = (g, r) => {
        const a = (g * Math.PI) / 180;
        return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
      },
      pinos = Array.from({ length: 24 }, (_, k) => {
        const [x, y] = xy(k * 15, 104).split(' ');
        return `<circle cx="${x}" cy="${y}" r="2" fill="#fff"/>`;
      });
    return (
      this.fatias(pesos)
        .map(([a, b], i) => {
          if (b - a < 0.3) return `<g class="fatia" data-i="${i}"></g>`;
          const m = ms[i],
            fonte = this.fonte(m.nome, b - a),
            icone = (I[m.icone] || I.jogar).replace('class="i"', 'x="-14" y="-62" width="28" height="28"'),
            rotulo =
              b - a > 58
                ? `<text y="-76" text-anchor="middle" font-size="13.5">${esc(m.nome)}</text>${icone}`
                : fonte
                  ? `<text transform="rotate(90)" x="-94" y="${(fonte * 0.35).toFixed(1)}" font-size="${fonte}">${esc(m.nome)}</text>`
                  : '';
          return `<g class="fatia" data-i="${i}"><path d="M0 0L${xy(a, 100)}A100 100 0 ${b - a > 180 ? 1 : 0} 1 ${xy(b, 100)}Z" fill="${m.cor}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><g transform="rotate(${((a + b) / 2).toFixed(2)})" fill="#fff" color="#fff">${rotulo}</g></g>`;
        })
        .join('') + pinos.join('')
    );
  },
  // quadro a quadro, parando na pausa e abandonando se a partida for encerrada
  anima(seg, f) {
    const g = geracao;
    return new Promise((ok) => {
      let t = 0,
        ant = performance.now();
      const q = (agora) => {
        if (g != geracao) return;
        if (!pausado) t += Math.min(0.05, Math.max(0, agora - ant) / 1000);
        ant = agora;
        f(Math.min(1, t / seg));
        t < seg ? requestAnimationFrame(q) : ok();
      };
      requestAnimationFrame(q);
    });
  },
  // mostra a roleta, espera o toque e devolve o minigame sorteado.
  // "antes" são os pesos da última roleta: as fatias crescem de lá até os pesos de agora.
  async gira(ms, espera, antes) {
    const pesos = this.pesos(ms, espera),
      de = antes?.length == ms.length ? antes : pesos,
      mudou = de.some((p, i) => p != pesos[i]);
    mostra(
      '#17324a',
      `<div class="mg c"><h2>Qual vai ser?</h2><div class="roda"><svg viewBox="-110 -110 220 220" aria-hidden="true"><circle r="109" fill="#0d2234"/><g class="disco">${this.desenho(ms, de)}</g><circle r="15" fill="#fff"/><circle r="7" fill="#ffc321"/></svg><i class="seta"></i></div><p class="txt">Quem acabou de sair descansa. Quem demora ganha uma fatia maior.</p><button class="bt sol" data-v="1">Girar</button></div>`,
    );
    const disco = tela.querySelector('.disco'),
      seta = tela.querySelector('.seta'),
      txt = tela.querySelector('.txt'),
      bt = tela.querySelector('.bt');
    bt.disabled = mudou;
    await abre();
    if (mudou) {
      await pausa(350);
      som.nota(300, 0.8, { ate: 620, v: 0.12 });
      await this.anima(0.9, (k) => {
        const e = 1 - (1 - k) ** 3;
        disco.innerHTML = this.desenho(
          ms,
          pesos.map((p, i) => de[i] + (p - de[i]) * e),
        );
      });
      bt.disabled = false;
    }
    await clica();
    bt.style.visibility = 'hidden';
    const n = this.sorteia(pesos),
      [a, b] = this.fatias(pesos)[n],
      folga = Math.min(4, (b - a) * 0.15), // não para em cima da divisa
      alvo = 360 * 6 - (a + folga + Math.random() * (b - a - 2 * folga));
    let pino = 0;
    await this.anima(5, (k) => {
      const g = alvo * (1 - (1 - k) ** 3.4),
        p = Math.floor(g / 15);
      disco.setAttribute('transform', `rotate(${g.toFixed(2)})`);
      if (p != pino) {
        pino = p;
        som.roda();
        seta.animate?.([{ transform: 'rotate(-16deg)' }, { transform: 'none' }], 120);
      }
    });
    som.bom();
    vibra(80);
    disco.querySelectorAll('.fatia').forEach((f, i) => f.classList.toggle('fora', i != n));
    txt.className = 'txt saiu';
    txt.textContent = ms[n].nome + '!';
    await pausa(1500);
    return { m: ms[n], pesos };
  },
};
