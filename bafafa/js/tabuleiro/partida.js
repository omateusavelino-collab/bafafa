// js/tabuleiro/partida.js — a partida no tabuleiro: rodadas, turnos, troféu e final.
let G = null; // estado da partida; é exatamente o que vai para o save

// ---------- placar do topo ----------
function desenhaHud() {
  hud.hidden = !G;
  if (!G) return;
  $('#times').innerHTML = G.times
    .map(
      (t, i) =>
        `<div class="chip${i == G.vez && G.fase == 'turno' ? ' vez' : ''}" style="--c:${t.cor}">${foto(t)}<span><b data-m="${i}">${I.moeda}<span>${t.moedas}</span></b><br><b data-t="${i}">${I.trofeu}${t.trofeus}</b></span>${t.itens.length ? `<span class="it">${t.itens.map((k) => `<span style="color:${ITENS[k].k}">${I[k]}</span>`).join('')}</span>` : ''}</div>`,
    )
    .join('');
  $('#rodada').textContent =
    G.rodada > G.total ? 'Fim de jogo' : `Rodada ${G.rodada} de ${G.total}${dobro() ? ' · vale o dobro' : ''}`;
}

const dobro = () => G.total > REGRAS.rodadasDobradas && G.rodada > G.total - REGRAS.rodadasDobradas,
  mult = () => (dobro() ? 2 : 1);

async function ganha(i, n) {
  const t = G.times[i];
  n = Math.max(-t.moedas, n);
  if (!n) return 0;
  const p = M.moedas(i, n);
  t.moedas += n;
  desenhaHud();
  $(`[data-m="${i}"]`)?.classList.add('pop');
  await p;
  return n;
}
const escudo = async (i) => {
  const t = G.times[i],
    k = t.itens.indexOf('escudo');
  if (k < 0) return false;
  t.itens.splice(k, 1);
  desenhaHud();
  som.bom();
  M.faisca(M.peoes[i].o.position, '#6dffc4', 34);
  await anuncio('Escudo!', 'O time ficou protegido', 1400);
  return true;
};

// ---------- começar e continuar ----------
async function comecaPartida(cfg, espaco) {
  G = {
    v: 1,
    espaco,
    modo: cfg.modo || 'um', // 'um' aparelho ou 'varios' (host e celulares)
    total: cfg.rodadas,
    ajustes: Object.fromEntries(MINIGAMES.lista.map((m) => [m.id, AJUSTES.valores(m, true)])), // valem até o fim da partida
    minigames: cfg.minigames.slice(),
    rodada: 1,
    vez: 0,
    fase: 'turno',
    aberta: 0,
    trofeu: -1,
    lava: [],
    usadas: {},
    espera: {}, // rodadas que cada minigame está sem sair na roleta
    times: novosTimes(cfg.times),
  };
  G.times.forEach((t) => (t.moedas = REGRAS.moedasIniciais));
  M.casas.forEach((c) => M.setTipo(c.i, c.base));
  M.criaPeoes(G.times);
  M.setHora(0);
  M.escondeTrofeu();
  M.foco.geral();
  desenhaHud();
  await anuncio('Bora!', `Troféu custa ${REGRAS.precoTrofeu} moedas. Quem tiver mais troféus vence.`, 2600);
  await novoTrofeu();
  return partida();
}
function continuaPartida(s) {
  G = s.G;
  G.ajustes ??= Object.fromEntries(MINIGAMES.lista.map((m) => [m.id, { tempo: G.tempo }])); // saves antigos
  G.minigames ??= MINIGAMES.lista.map((m) => m.id);
  G.usadas ??= {};
  G.espera ??= {};
  G.aberta ??= G.vez ? G.rodada : 0;
  M.casas.forEach((c) => M.setTipo(c.i, G.lava.includes(c.i) ? 'lava' : c.base));
  M.criaPeoes(G.times);
  M.poeTrofeu(G.trofeu);
  M.setHora(horaDe());
  desenhaHud();
  return partida();
}
const horaDe = () => (G.total < 2 ? 0 : 2 * Math.min(1, (G.rodada - 1) / (G.total - 1)));
async function novoTrofeu() {
  const ocup = G.times.map((t) => t.casa);
  G.trofeu = sorte(M.LUGAR_TROFEU.filter((i) => i != G.trofeu && !ocup.includes(i) && !G.lava.includes(i)));
  M.foco.casa(G.trofeu);
  await M.wait(0.8);
  som.fanfarra();
  const p = M.chegaTrofeu(G.trofeu);
  await anuncio('O troféu está aqui!', '', 1900);
  await p;
}

async function partida() {
  while (G.rodada <= G.total) {
    G.times.forEach((t) => (t.lider = G.rodada - 1)); // o líder vale a rodada inteira: dado, caminho e minigame
    if (G.fase == 'turno') {
      if (G.aberta < G.rodada) await abreRodada();
      while (G.vez < G.times.length) {
        SALVOS.grava(G);
        await turno(G.vez);
        G.vez++;
      }
      G.fase = 'mini';
      SALVOS.grava(G);
    }
    await minigame();
    G.rodada++;
    G.vez = 0;
    G.fase = 'turno';
  }
  return final();
}
async function abreRodada() {
  M.foco.geral();
  M.mudaHora(horaDe());
  desenhaHud();
  const reta = G.total > REGRAS.rodadasDobradas && G.rodada == G.total - REGRAS.rodadasDobradas + 1;
  await anuncio(reta ? 'Reta final!' : `Rodada ${G.rodada}`, reta ? 'Casas e minigames valem o dobro' : '', 1700);
  const lideres = G.times.map(liderDe).filter(Boolean);
  if (lideres.length) await anuncio('Líderes da rodada', lideres.join(', '), 2200);
  if (G.rodada % REGRAS.erupcaoACada == 0) {
    G.lava.forEach((i) => M.setTipo(i, M.casas[i].base));
    G.lava = [];
    const l = M.casas
      .filter((c) => c.i && c.i < M.N && c.saidas.length == 1 && c.i != G.trofeu && !['loja', 'tunel'].includes(c.base))
      .map((c) => c.i);
    while (G.lava.length < REGRAS.casasDeLava) G.lava.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]);
    anuncio('O vulcão acordou!', `Casas de lava custam ${REGRAS.casaLava * mult()} moedas`, 2600);
    await M.erupcao(G.lava);
  }
  G.aberta = G.rodada;
}

// ---------- turno ----------
async function turno(i) {
  const t = G.times[i],
    L = liderDe(t);
  desenhaHud();
  M.foco.peao(i);
  som.bom();
  await anuncio(t.nome, L ? `Líder da rodada: ${L}` : 'É a vez de vocês', L ? 1500 : 1200);
  const c = { i, time: t, doisDados: false };
  const preso = !!t.preso;
  for (;;) {
    const uso = [...new Set(t.itens)].filter((k) => ITENS[k].podeUsar(c));
    const titulo = preso
      ? `Areia: o dado vai até ${REGRAS.areiaMax}`
      : c.doisDados
        ? 'Dois dados na mão'
        : L
          ? `${L}, role o dado`
          : 'Rolem o dado';
    const v = await pergunta(
      `${quem(t, titulo, `Troféu a ${distancia(t.casa)} casas de distância`)}<button class="bt" data-v="rola">${c.doisDados ? 'Rolar os dois dados' : 'Rolar o dado'}</button>${uso.length ? `<div class="itens">${uso.map((k) => linhaItem(k) + '<em>Usar</em></button>').join('')}</div>` : ''}<button class="bt clar" data-v="mapa">Ver o mapa</button>`,
    );
    if (v == 'rola') break;
    if (v == 'mapa') {
      await verMapa();
      M.foco.peao(i);
      continue;
    }
    t.itens.splice(t.itens.indexOf(v), 1);
    desenhaHud();
    await ITENS[v].usar(c);
    desenhaHud();
  }
  const vals = (c.doisDados ? [0, 0] : [0]).map(
      () => BAFAFA.dado || 1 + Math.floor(Math.random() * (preso ? REGRAS.areiaMax : 6)),
    ),
    n = vals.reduce((a, b) => a + b);
  t.preso = false;
  await M.rolaDado(i, vals);
  let f = n,
    k = 0;
  conta.style.opacity = 1;
  contaDe = i;
  conta.textContent = f;
  while (f > 0) {
    const c = M.casas[t.casa];
    let saida = c.saidas[0];
    if (c.saidas.length > 1) {
      conta.style.opacity = 0;
      saida = await escolheCaminho(i, c, f);
      conta.style.opacity = 1;
    }
    const prox = saida.para;
    if (saida.custo) await ganha(i, -REGRAS[saida.custo]);
    await (saida.tirolesa ? M.desliza(i, prox) : M.pula(i, prox, k++));
    t.casa = prox;
    f--;
    conta.textContent = f || '';
    if (prox == 0) {
      conta.style.opacity = 0;
      await Promise.all([
        ganha(i, REGRAS.voltaCompleta),
        anuncio('Volta completa!', `+${REGRAS.voltaCompleta} moedas`, 1300),
      ]);
      conta.style.opacity = 1;
    }
    if (prox == G.trofeu) {
      conta.style.opacity = 0;
      await trofeu(i);
      conta.style.opacity = 1;
    }
  }
  conta.style.opacity = 0;
  contaDe = -1;
  M.arruma();
  M.foco.peao(i, 1);
  await M.wait(0.35);
  await CASAS[M.casas[t.casa].tipo]?.({ i, time: t, m: mult() });
  await M.arruma();
  await M.wait(0.35);
}
let contaDe = -1;
M.quadro = () => {
  if (contaDe >= 0) {
    const [x, y] = M.tela2(contaDe);
    conta.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
  }
};
// bifurcação: cada opção tem a cor da sua seta no tabuleiro
async function escolheCaminho(i, casa, faltam) {
  const t = G.times[i];
  for (;;) {
    M.foco.bifurca(i);
    M.apontaSaidas(casa.i);
    const op = casa.saidas.map((s, k) => {
      const preco = s.custo ? REGRAS[s.custo] : 0,
        d = s.para == G.trofeu ? 1 : 1 + distancia(s.para);
      return `<button class="item" data-v="${k}" ${preco > t.moedas ? 'disabled' : ''}><span class="ic" style="--k:${s.cor}">${I[s.icone] || I.mar}</span><span><b>${s.nome}</b><small>${s.desc}<br>Troféu a ${d} ${d == 1 ? 'casa' : 'casas'}</small></span>${preco ? `<em>${preco} ${I.moeda}</em>` : ''}</button>`;
    });
    const v = await pergunta(
      `${quem(t, liderDe(t) ? `${liderDe(t)}, qual caminho?` : 'Qual caminho?', faltam == 1 ? 'Falta 1 casa' : `Faltam ${faltam} casas`)}<div class="itens">${op.join('')}</div><button class="bt clar" data-v="mapa">Ver o mapa</button>`,
    );
    if (v == 'mapa') {
      await verMapa();
      continue;
    }
    M.apontaSaidas(-1);
    M.foco.peao(i);
    return casa.saidas[+v];
  }
}
// mapa livre: arrastar, aproximar, girar e tocar nas casas para saber o que fazem
async function verMapa() {
  const ui = $('#mapa'),
    info = $('#mapa .info'),
    dica =
      '<span><b>Explore a ilha</b><small>Arraste para mover. Com dois dedos, aproxime e gire. Toque numa casa para saber o que ela faz.</small></span>';
  const sai = () => {
    ui.hidden = true;
    M.aoTocarCasa = null;
    M.foco.livre(false);
    aoSair.delete(sai);
  };
  aoSair.add(sai);
  M.foco.livre(true);
  ui.hidden = false;
  info.innerHTML = dica;
  M.aoTocarCasa = (n) => {
    if (n < 0) return (info.innerHTML = dica);
    som.toque();
    const c = M.casas[n],
      [nome, desc] = INFO_CASAS[c.tipo];
    info.innerHTML = `<i style="background:${M.COR[c.tipo]}"></i><span><b>${n == G.trofeu ? 'Troféu' : nome}</b><small>${n == G.trofeu ? `Custa ${REGRAS.precoTrofeu} moedas. ` : ''}${desc()}${c.saidas.length > 1 ? ` Daqui sai: ${c.saidas[1].nome}.` : ''}</small></span>`;
  };
  await pergunta('<button class="bt mar" data-v="1">Voltar ao jogo</button>');
  sai();
}
function distancia(de) {
  let f = [de],
    d = 0;
  const v = new Set(f);
  while (d < 60) {
    if (d && f.includes(G.trofeu)) return d;
    d++;
    f = [...new Set(f.flatMap((i) => M.casas[i].saidas.map((s) => s.para)))];
  }
  return d;
}
async function trofeu(i) {
  const t = G.times[i];
  if (t.moedas < REGRAS.precoTrofeu) {
    await anuncio('Quase!', `Faltam ${REGRAS.precoTrofeu - t.moedas} moedas para o troféu`, 1700);
    return;
  }
  const v = await pergunta(
    `${quem(t, 'Comprar o troféu?', `Vocês têm ${t.moedas} moedas`)}<button class="bt sol" data-v="1">Comprar por ${REGRAS.precoTrofeu} moedas</button><button class="bt clar" data-v="0">Agora não</button>`,
  );
  if (v == '0') return;
  await ganha(i, -REGRAS.precoTrofeu);
  som.fanfarra();
  M.foco.peao(i, 1);
  const p = M.pegaTrofeu(i);
  anuncio('Troféu!', t.nome, 2300);
  await p;
  t.trofeus++;
  desenhaHud();
  $(`[data-t="${i}"]`)?.classList.add('pop');
  await novoTrofeu();
  M.foco.peao(i);
  await M.wait(0.8);
}
const escolheRival = async (i, tit) => {
  const l = G.times.map((t, k) => k).filter((k) => k != i);
  if (l.length == 1) return l[0];
  return +(await pergunta(
    `<h2>${tit}</h2><div class="itens">${l.map((k) => `<button class="item" data-v="${k}">${foto(G.times[k])}<span><b>${G.times[k].nome}</b><small>${G.times[k].moedas} moedas, ${G.times[k].trofeus} troféus</small></span></button>`).join('')}</div>`,
  ));
};
async function amaldicoa(i) {
  M.foco.peao(i, 1);
  await M.wait(0.6);
  if (await escudo(i)) return;
  G.times[i].mal = true;
  som.ruim();
  M.faisca(M.peoes[i].o.position, '#b57bff', 34);
  M.triste(i);
  await anuncio('Praga!', `${G.times[i].nome} terão um desafio extra no próximo minigame`, 2100);
}

// ---------- minigame da rodada ----------
async function minigame() {
  M.foco.geral();
  await anuncio('Hora do minigame!', dobro() ? 'Prêmios em dobro' : '', 1600);
  som.musica(false);
  await fecha();
  M.pausa = true;
  hud.hidden = true;
  const pode = MINIGAMES.doModo(G.modo);
  let ms = pode.filter((m) => G.minigames.includes(m.id));
  if (!ms.length) ms = pode; // só tinha minigames que saíram do jogo ou que pedem sala
  let m = ms[0];
  let pts = null,
    pr = null,
    acertos = null; // nos duelos, a vitória vale um número fixo de acertos
  try {
    if (ms.length > 1) {
      const r = await ROLETA.gira(ms, G.espera, G.fatias);
      m = r.m;
      G.fatias = r.pesos;
      ROLETA.registra(ms, G.espera, m);
    } else {
      mostra(m.cor, '');
      await abre();
    }
    await MINIGAMES.apresenta(
      m,
      m.duelo
        ? `Cada time vencedor ganha ${REGRAS.vitoriaDuelo * mult()} moedas e ${REGRAS.acertosDuelo} acertos para o Gogó de Ouro.`
        : `Cada ${m.unidade[0]} vale ${REGRAS.porAcerto * mult()} moedas. O time com mais ${m.unidade[1]} ganha +${REGRAS.bonusVencedor * mult()}.`,
    );
    const p = await MINIGAMES.rodada(
        m,
        G.times,
        { ...AJUSTES.valores(m, true, G.ajustes[m.id] || {}), cruzado: G.modo == 'varios' && 'vivo' },
        (G.usadas[m.id] ??= []),
        (G.rodada - 1) % G.times.length,
      ),
      mx = Math.max(...p);
    pts = p;
    if (m.duelo) {
      pr = p.map((x) => (x ? REGRAS.vitoriaDuelo * mult() : 0));
      acertos = p.map((x) => (x ? REGRAS.acertosDuelo : 0));
    } else pr = p.map((x) => (x * REGRAS.porAcerto + (x == mx && mx > 0 ? REGRAS.bonusVencedor : 0)) * mult());
    som.fanfarra();
    await MINIGAMES.placar(
      m,
      G.times,
      p,
      (i) => `+${pr[i]} ${I.moeda}`,
      '<button class="bt clar" data-v="1">Voltar para a ilha</button>',
    );
  } catch (e) {
    console.error(e);
    pts = pr = null;
    mostra(
      m.cor,
      `<div class="mg c"><h2>${m.nome} travou</h2><p class="txt">Ninguém ganha nem perde nada, e a partida continua.</p><button class="bt clar" data-v="1">Voltar para a ilha</button></div>`,
    );
    await clica();
  }
  await fecha();
  tela.hidden = true;
  tela.innerHTML = '';
  M.pausa = false;
  hud.hidden = false;
  desenhaHud();
  await abre();
  som.musica(true);
  if (!pr) return;
  const mx = Math.max(...pts);
  for (let i = 0; i < pr.length; i++) {
    G.times[i].acertos += (acertos || pts)[i];
    if (pr[i]) {
      M.foco.peao(i, 1);
      await M.wait(0.6);
      if (pts[i] == mx) {
        M.confete(M.peoes[i].o.position, 60);
        M.festa(i);
      }
      await ganha(i, pr[i]);
    }
  }
}

// ---------- final ----------
async function final() {
  SALVOS.apaga(G.espaco);
  G.vez = -1;
  desenhaHud();
  M.foco.geral();
  const mx = Math.max(...G.times.map((t) => t.acertos));
  await anuncio('Acabou!', '', 1800);
  if (mx > 0) {
    const g = G.times.map((t, i) => i).filter((i) => G.times[i].acertos == mx);
    await anuncio('Prêmio Gogó de Ouro', `Mais acertos nos minigames: ${mx}`, 2300);
    for (const i of g) {
      M.foco.peao(i, 1);
      som.fanfarra();
      M.confete(M.peoes[i].o.position, 80);
      M.festa(i);
      G.times[i].trofeus++;
      desenhaHud();
      await anuncio('+1 troféu', G.times[i].nome, 1900);
    }
  }
  const o = G.times
      .map((_, i) => i)
      .sort((a, b) => G.times[b].trofeus - G.times[a].trofeus || G.times[b].moedas - G.times[a].moedas),
    a = G.times[o[0]],
    b = G.times[o[1]],
    emp = a.trofeus == b.trofeus && a.moedas == b.moedas;
  som.musica(false);
  await fecha();
  M.setHora(2);
  M.montaPodio(o);
  M.snap();
  await abre();
  som.fanfarra();
  let fogo = true;
  (async () => {
    while (fogo) {
      M.fogos(M.V((Math.random() - 0.5) * 16, 9 + Math.random() * 7, 8 + Math.random() * 5));
      await M.wait(0.55);
    }
  })();
  const p = M.V(0, 2, 20.5);
  M.confete(p, 120);
  anuncio(emp ? 'Empate!' : `${a.nome}!`, emp ? 'Resolvam no grito' : 'Campeões da ilha', 4200);
  await M.wait(2.4);
  await pergunta(
    `<div class="res">${o.map((i, k) => `<div class="${k == 0 ? 'ven' : ''}">${foto(G.times[i])}<span>${G.times[i].nome}<small>${G.times[i].acertos} acertos</small></span>${G.times[i].trofeus} ${I.trofeu} ${G.times[i].moedas} ${I.moeda}</div>`).join('')}</div><button class="bt" data-v="1">Voltar ao menu</button>`,
  );
  fogo = false;
  await fecha();
  MENU.abre();
  await abre();
}
