// minigames/comum/listas.js — onde cada minigame guarda as suas palavras (minigames/<id>/palavras.js).
// As partidas salvas guardam a própria palavra, então dá para acrescentar, tirar e reordenar à vontade.
const PALAVRAS = {};
// texto com uma palavra por linha vira lista; linhas vazias são ignoradas
const emLista = (txt) =>
  txt
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);
