// js/nucleo/principal.js — liga tudo e abre o menu.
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
// botão voltar do Android (o APK chama window.__back): fecha a página aberta, pausa o jogo ou sai do app
window.__back = () => {
  if (!$('#vivo').hidden) return VIVO.voltar(), true;
  const sair = painel.classList.contains('on') && painel.querySelector('[data-v="sair"]');
  if (pausado) modal.querySelector('[data-v="nao"],[data-v="segue"]')?.click();
  else if (sair) sair.click();
  else if (!$('#logo').hidden) window.Android?.exit?.();
  else MENU.pausar();
  return true;
};
M.liga();
MENU.abre();
if (SALA.leRapido(location.hash)) {
  const h = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  VIVO.entrarSala(h);
}
