// js/minigames/reversa.js — Vice-versa (o líder só pode dizer o que a coisa NÃO é)
MINIGAMES.registra({
  id: 'reversa',
  nome: 'Vice-versa',
  cor: '#c2368f',
  icone: 'troca',
  resumo: 'O líder só pode dizer o que a coisa não é.',
  regras: [
    'Só o líder vê a palavra. Se houver limite de negações, a tela conta quantas faltam.',
    'Exemplo, para geladeira: “Não é quente, não é de madeira, não cabe no bolso”.',
    'Não vale dizer o que é, nem com o que se parece. Se disser, um rival aperta a buzina.',
    'Ao vivo, o líder lê a palavra e toca as negações no próprio celular; este fica com o rival.',
  ],
  passe: 'Passem o celular para o líder, que só vai poder negar.',
  desafios: [
    'Só negações de tamanho',
    'Proibido usar adjetivos',
    'Só negações de lugar: onde não fica, onde não se usa',
    'Negue sussurrando',
  ],
  opcoes: [
    {
      id: 'negacoes',
      nome: 'Negações',
      valores: [
        [3, '3'],
        [5, '5'],
        [0, 'Livres'],
      ],
      padrao: 3,
    },
    PULAR,
    OPC_VIVO,
  ],
  cartas: PALAVRAS.reversa,
  vivo: true,
  monta(area, carta, j) {
    const total = j.opc.negacoes;
    let ditas = 0;
    // ao vivo o líder vê a palavra e toca as negações no celular dele; este mostra a contagem ao rival
    if (j.modo == 'vivo') LIDER.carta(`1~r~${encodeURIComponent(carta)}~${total}`);
    const aviso = () =>
      !total
        ? 'Diga só o que não é'
        : ditas < total
          ? 'Toque a cada negação que disser'
          : 'Acabaram as negações. Agora é com o time!';
    const pinta = () => {
      area.querySelector('.aviso').textContent = aviso();
      area.querySelectorAll('.negas button').forEach((b, i) => b.setAttribute('aria-pressed', i < ditas));
    };
    area.innerHTML = `<div class="aviso" role="status">${aviso()}</div><div class="carta nova"><p>Não é, não tem, não serve para…</p><div class="pal">${esc(carta)}</div>${total ? `<div class="negas">${Array.from({ length: total }, (_, i) => `<button data-a="n${i}" aria-label="Negação ${i + 1}" aria-pressed="false">Não</button>`).join('')}</div>` : ''}</div><button class="bt" data-a="multa">Buzina! Disse o que é (−1)</button><div class="linha">${botaoPular(j.opc)}<button class="bt ok" data-a="ok">Acertou</button></div>`;
    // tocar em uma já marcada volta atrás
    j.outra = (a) => {
      const i = +a.slice(1);
      ditas = i < ditas ? i : ditas + 1;
      som.toque();
      pinta();
      if (j.modo == 'vivo') LIDER.estado({ ditas });
    };
  },
});
