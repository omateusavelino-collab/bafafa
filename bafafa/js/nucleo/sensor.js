// js/nucleo/sensor.js — inclinação do celular. Quem usa precisa funcionar também sem ela (botões).
// Só escuta o movimento depois de autorizado. estado: 'ok', 'pedir' (falta autorizar) ou 'sem'.
const SENSOR = {
  estado: 'sem',
  permissoes: null,
  ultimo: null,
  aoMudar: null,
  async inicia() {
    if (!window.claude?.use) {
      // site comum (GitHub Pages): o navegador decide na hora
      this.estado = 'DeviceOrientationEvent' in window ? 'ok' : 'sem';
      return;
    }
    try {
      this.permissoes = await claude.use('permissions');
      await this.atualiza();
    } catch {}
  },
  async atualiza() {
    const s = this.permissoes ? await this.permissoes.state('motion') : 'unavailable';
    this.estado = s == 'granted' ? 'ok' : s == 'prompt' ? 'pedir' : 'sem';
  },
  // ao ser aceito, a página recarrega; por isso só é chamado no menu
  async pede() {
    try {
      await this.permissoes.request(['motion']);
      await this.atualiza();
    } catch {
      this.estado = 'sem';
    }
  },
  ouve: (e) => {
    if (e.beta == null || e.gamma == null) return;
    const b = (e.beta * Math.PI) / 180,
      g = (e.gamma * Math.PI) / 180;
    SENSOR.ultimo = {
      face: Math.cos(b) * Math.cos(g), // 1 = tela para o teto, 0 = em pé, -1 = tela para o chão
      lado: Math.cos(b) * Math.sin(g), // 1 = apoiado no lado direito, -1 = no esquerdo
      pe: Math.sin(b),
    };
    SENSOR.aoMudar?.(SENSOR.ultimo);
  },
  // chamar logo após um toque. Devolve true se o aparelho respondeu.
  async liga() {
    if (this.estado != 'ok') return false;
    try {
      for (const E of [window.DeviceMotionEvent, window.DeviceOrientationEvent])
        if (E?.requestPermission && (await E.requestPermission()) != 'granted') return false;
    } catch {
      return false;
    }
    this.ultimo = null;
    addEventListener('deviceorientation', this.ouve);
    aoSair.add(this.para);
    for (let k = 0; k < 12 && !this.ultimo; k++) await pausa(100);
    if (!this.ultimo) this.para();
    return !!this.ultimo;
  },
  para: () => {
    removeEventListener('deviceorientation', SENSOR.ouve);
    SENSOR.aoMudar = null;
    aoSair.delete(SENSOR.para);
  },
};
