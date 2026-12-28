// js/principal.js — liga tudo e abre o menu.
OPCOES.aplica();
SENSOR.inicia();
SALVOS.migra();
window.BAFAFA = {
  M,
  get G() {
    return G;
  },
  dado: 0,
}; // para testes: BAFAFA.dado=6 força o dado
$('#mapa .zoom').onclick = (e) => {
  const z = e.target.closest('[data-z]')?.dataset.z;
  if (z == 'mais') M.foco.zoom(0.75);
  if (z == 'menos') M.foco.zoom(1.33);
  if (z == 'girar') M.foco.gira(Math.PI / 4);
};
for (const b of document.querySelectorAll('#mapa [data-z]')) b.innerHTML = I[b.dataset.z];
M.liga();
MENU.abre();
