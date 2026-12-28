// js/minigames/agente.js — Agente secreto (associação de palavras, com um líder que conhece o mapa)
const ALVOS = { 12: 5, 15: 6, 18: 7 }; // palavras do time em cada tamanho de quadro
MINIGAMES.registra({
  id: 'agente',
  nome: 'Agente secreto',
  cor: '#cc5f00',
  icone: 'agente',
  resumo: 'Com uma palavra só, o líder leva o time até as palavras secretas.',
  regras: [
    'Só o líder vê quais são as palavras do time, em verde.',
    'Ele diz uma palavra e quantas ela liga. Por exemplo: “mar, 2”.',
    'O time toca nas palavras. Errou, volta para o líder. Na bomba, perde 1 ponto e o quadro.',
    'Com o celular do líder (QR ou ao vivo), o líder vê o mapa no próprio celular e o time joga neste aqui, sem passá-lo adiante.',
  ],
  passe: 'Passem o celular para o líder, sem ninguém espiar.',
  desafios: ['Dicas de até 5 letras', 'O time não pode conversar entre si'],
  opcoes: [
    {
      id: 'tempo',
      nome: 'Tempo',
      valores: [
        [90, '90s'],
        [120, '120s'],
        [180, '180s'],
      ],
      padrao: 120,
    },
    {
      id: 'grade',
      nome: 'Palavras',
      valores: [
        [12, '12'],
        [15, '15'],
        [18, '18'],
      ],
      padrao: 12,
    },
    PULAR,
    OPC_CRUZADO,
  ],
  cartas: PALAVRAS.agente,
  quantas: (opc) => opc.grade,
  texto: () => '',
  // sorteia o mapa antes de a tela ser montada, para o QR do líder já sair com ele: A do time, B bomba, N nada
  arruma(palavras) {
    const ordem = palavras.map((_, i) => i).sort(() => Math.random() - 0.5),
      alvos = ALVOS[palavras.length];
    palavras.chave = ordem.map((o) => (o < alvos ? 'A' : o == alvos ? 'B' : 'N')).join('');
    return palavras;
  },
  cartao: (palavras) => CRUZADO.agente(palavras.chave, palavras),
  monta(area, palavras, j) {
    const modo = j.modo,
      cruz = modo != '',
      itens = palavras.map((p, i) => ({ p, aberta: false, tipo: { A: 'alvo', B: 'bomba', N: 'nada' }[palavras.chave[i]] }));
    let toques = 0,
      aviso = '';
    const faltam = () => itens.filter((x) => x.tipo == 'alvo' && !x.aberta).length;
    const grade = (lider) =>
      `<div class="grade">${itens
        .map(
          (x, i) =>
            `<button class="${lider || x.aberta ? x.tipo : ''}${x.aberta ? ' aberta' : ''}" ${lider || x.aberta ? 'disabled' : `data-a="p${i}"`}>${lider && x.tipo == 'bomba' ? I.bomba : ''}<span${x.p.length > 8 ? ' class="longa"' : ''}>${esc(x.p)}</span></button>`,
        )
        .join('')}</div>`;
    const lider = () => {
      area.innerHTML = `<div class="aviso">Só o líder olha. Diga uma palavra e toque em quantas ela liga.</div>${grade(true)}<div class="linha nums">${Array.from({ length: Math.min(4, faltam()) }, (_, k) => `<button class="bt sol" data-a="n${k + 1}">${k + 1}</button>`).join('')}</div>${j.opc.pular === false ? '' : '<button class="bt clar" data-a="pula">Trocar o quadro</button>'}`;
    };
    const time = () => {
      area.innerHTML = `<div class="aviso">Vez do time: ${toques == 1 ? 'falta 1 toque' : `faltam ${toques} toques`}</div>${grade(false)}<button class="bt clar" data-a="parar">Parar por aqui</button>`;
    };
    const devolve = (msg) => {
      area.innerHTML = `<div class="carta nova"><h2>${msg}</h2><p>Devolvam o celular ao líder. ${faltam() == 1 ? 'Falta 1 palavra' : `Faltam ${faltam()} palavras`}.</p></div><button class="bt sol" data-a="lider">Sou o líder</button>`;
    };
    // modo cruzado: o mapa está no celular do líder; aqui fica só o quadro do time, sem passar o celular
    const mesa = () => {
      area.innerHTML = `<div class="aviso">${aviso || 'O líder dá a dica em voz alta. O time toca nas palavras.'}</div>${grade(false)}<div class="linha"><button class="bt clar" data-a="qr">${modo == 'vivo' ? I.certo + 'Reenviar ao líder' : I.qr + 'QR do líder'}</button>${j.opc.pular === false ? '' : '<button class="bt clar" data-a="pula">Trocar quadro</button>'}</div>`;
    };
    const qr = () => {
      area.innerHTML = `<div class="aviso">${j.vista ? 'QR do líder' : 'Quadro novo! Líder, leia o QR de novo.'}</div>${CRUZADO.caixa(CRUZADO.agente(palavras.chave, palavras))}<button class="bt sol" data-a="pronto">O líder já leu</button>`;
      CRUZADO.liga(area);
    };
    // recebe os toques que o motor não conhece
    j.outra = (a) => {
      if (cruz && a == 'pronto') return (som.toque(), (j.vista = true), (aviso = ''), mesa());
      if (cruz && a == 'qr') return (som.toque(), modo == 'vivo' ? (LIDER.reenvia(), vibra(20)) : qr());
      if (a == 'lider') return (som.toque(), lider());
      if (a == 'parar') return (som.toque(), devolve('Boa!'));
      if (a[0] == 'n') return (som.toque(), (toques = +a.slice(1)), time());
      const x = itens[+a.slice(1)];
      if (!x || x.aberta) return;
      x.aberta = true;
      if (modo == 'vivo') LIDER.estado({ abertas: itens.flatMap((y, i) => (y.aberta ? [i] : [])) });
      if (x.tipo == 'bomba') {
        som.boom();
        vibra(400);
        j.ponto(-1);
        return j.nova();
      }
      if (x.tipo == 'nada') {
        som.errado();
        vibra(120);
        if (cruz) return ((aviso = `“${esc(x.p)}” não era. Líder, dê outra dica.`), mesa());
        return devolve(`“${esc(x.p)}” não era`);
      }
      som.certo();
      j.ponto(1);
      if (!faltam()) return (som.fanfarra(), j.nova());
      if (cruz) return ((aviso = ''), mesa());
      --toques ? time() : devolve('Boa!');
    };
    if (modo == 'vivo') {
      // ao vivo o mapa novo chega sozinho ao líder; o primeiro já foi enviado antes do relógio
      if (!j.vista) CRUZADO.html('vivo', CRUZADO.agente(palavras.chave, palavras));
      mesa();
    } else if (cruz) j.vista ? mesa() : qr();
    else lider();
  },
});
