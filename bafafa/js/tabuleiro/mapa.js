// js/tabuleiro/mapa.js — o desenho do tabuleiro: casas, desvios e atalhos. Para mudar o mapa, mexa só aqui.
//
// anel   a volta principal, uma casa por palavra. A casa 0 é o início e o sentido é sempre crescente.
// rotas  caminhos que saem do anel (ou de outra rota) e voltam:
//   de, para     número da casa do anel, ou 'rota:n' para a n-ésima casa de uma rota já listada acima
//   tipos        casas do caminho (vazio = liga direto as duas pontas)
//   pontos       [x,z] por onde a trilha passa. O centro da ilha é [0,0], o vulcão [0,-2] e a lagoa [0,6.6]
//   fica         texto da outra opção na bifurcação (não entrar na rota)
//   encosta      cava a trilha na montanha
//   tirolesa     o time desliza por um cabo; custo = nome da regra em REGRAS com o preço
// Tipos de casa: js/tabuleiro/casas.js (efeito e descrição) e js/tabuleiro/mundo.js (cor e ícone).
// Rota nova entra no FIM da lista: a posição das casas é guardada nas partidas salvas.
const lista = (s) => s.split(' ').filter(Boolean);
const MAPA = {
  anel: lista(
    'inicio azul azul ruim azul bau loja roubo azul azul tunel ruim bau azul azul maldicao azul bau loja onda azul tunel azul troca roubo azul azul areia',
  ),
  rotas: [
    {
      id: 'ponte',
      nome: 'Ponte da lagoa',
      desc: 'Atalho com armadilhas',
      icone: 'ponte',
      cor: '#ff4f6d',
      de: 14,
      para: 25,
      tipos: lista('ruim roubo azul maldicao ruim bau'),
      pontos: [
        [8, 3.7],
        [4.4, 5.9],
        [0, 7],
        [-4, 6.6],
        [-7.4, 5.8],
      ],
      fica: { nome: 'Beira da praia', desc: 'Mais longo, com loja e baú', icone: 'mar' },
    },
    {
      id: 'vulcao',
      nome: 'Trilha do vulcão',
      desc: 'Atalho com baús e lava. Leva à tirolesa',
      icone: 'vulcao',
      cor: '#ff7a22',
      de: 2,
      para: 13,
      encosta: true,
      tipos: lista('lava bau roubo azul lava bau azul'),
      pontos: [
        [-5.6, -4.9],
        [-3.7, -2],
        [-2.1, 0.6],
        [0, 1.3],
        [2.2, 0.6],
        [3.8, -1.6],
        [6.8, -1.2],
      ],
      fica: { nome: 'Volta pelo norte', desc: 'Loja, píer e túnel', icone: 'mar' },
    },
    {
      id: 'pier',
      nome: 'Píer dos piratas',
      desc: 'Desvio mais longo, com baús e um canhão',
      icone: 'ancora',
      cor: '#8a4be8',
      de: 4,
      para: 8,
      tipos: lista('azul bau canhao bau azul'),
      pontos: [
        [-5, -14],
        [-2.4, -16.4],
        [1.4, -17],
        [5, -15.8],
        [6.6, -12.8],
      ],
      fica: { nome: 'Beira da praia', desc: 'Mais curto, com baú e loja', icone: 'mar' },
    },
    {
      id: 'passarela',
      nome: 'Passarela',
      desc: 'Sai da lagoa direto na praia do sul',
      icone: 'ponte',
      cor: '#12a874',
      de: 'ponte:3',
      para: 20,
      tipos: [],
      pontos: [],
      fica: { nome: 'Seguir na ponte', desc: 'Mais armadilhas, com baú no fim', icone: 'ponte' },
    },
    {
      id: 'tirolesa',
      nome: 'Tirolesa',
      desc: 'Desce voando até a praia do sul',
      icone: 'tirolesa',
      cor: '#12a874',
      de: 'vulcao:4',
      para: 22,
      tipos: [],
      pontos: [],
      tirolesa: true,
      custo: 'tirolesa',
      fica: { nome: 'Descer a pé', desc: 'Lava e baú, sai no leste', icone: 'vulcao' },
    },
  ],
  // onde o troféu pode aparecer
  trofeus: [5, 9, 12, 16, 23, 26, 'ponte:5', 'vulcao:6', 'pier:2'],
};
