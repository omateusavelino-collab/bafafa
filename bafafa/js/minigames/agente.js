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
  ],
  cartas: PALAVRAS.agente,
  quantas: (opc) => opc.grade,
  texto: () => '',
  monta(area, palavras, j) {
    const ordem = palavras.map((_, i) => i).sort(() => Math.random() - 0.5),
      nAlvos = ALVOS[palavras.length],
      itens = palavras.map((p, i) => ({
        p,
        aberta: false,
        tipo: ordem[i] < nAlvos ? 'alvo' : ordem[i] == nAlvos ? 'bomba' : 'nada',
      }));
    let toques = 0;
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
    // recebe os toques que o motor não conhece
    j.outra = (a) => {
      if (a == 'lider') return (som.toque(), lider());
      if (a == 'parar') return (som.toque(), devolve('Boa!'));
      if (a[0] == 'n') return (som.toque(), (toques = +a.slice(1)), time());
      const x = itens[+a.slice(1)];
      if (!x || x.aberta) return;
      x.aberta = true;
      if (x.tipo == 'bomba') {
        som.boom();
        vibra(400);
        j.ponto(-1);
        return j.nova();
      }
      if (x.tipo == 'nada') {
        som.errado();
        vibra(120);
        return devolve(`“${esc(x.p)}” não era`);
      }
      som.certo();
      j.ponto(1);
      if (!faltam()) return (som.fanfarra(), j.nova());
      --toques ? time() : devolve('Boa!');
    };
    lider();
  },
});
