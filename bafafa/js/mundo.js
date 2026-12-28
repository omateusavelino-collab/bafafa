// js/mundo.js — cenário 3D: ilha, casas, personagens, dado, câmera e efeitos (Three.js).
const M = (() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
    { sin, cos, PI, atan2, hypot, max, min, abs, floor } = Math;
  const mix = (a, b, t) => a + (b - a) * t,
    clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
    ss = (a, b, x) => {
      x = clamp((x - a) / (b - a));
      return x * x * (3 - 2 * x);
    };
  let semente = 7;
  const rnd = () => {
    semente = (semente * 16807) % 2147483647;
    return semente / 2147483647;
  };
  const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const srgb = (h) => {
    const c = new THREE.Color(h).convertLinearToSRGB();
    return V(c.r, c.g, c.b);
  };

  // ---------- animações por promessa ----------
  const tw = new Set();
  const E = {
    lin: (t) => t,
    io: (t) => t * t * (3 - 2 * t),
    out: (t) => 1 - (1 - t) ** 3,
    in: (t) => t * t * t,
    back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
    quica: (t) => {
      const n = 7.5625,
        d = 2.75;
      if (t < 1 / d) return n * t * t;
      if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
      if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
      return n * (t -= 2.625 / d) * t + 0.984375;
    },
  };
  const tween = (s, f, e = E.io) => new Promise((ok) => tw.add({ t: 0, s, f, e, ok }));
  const wait = (s) => tween(s, () => {});

  // ---------- forma da ilha ----------
  const VULC = { x: 0, z: -2, r: 5.6 },
    LAG = { x: 0, z: 6.6 };
  const borda = (a) => 14.8 + 0.6 * sin(3 * a + 0.5) + 0.35 * sin(5 * a + 1) + 0.25 * sin(7 * a);
  const trilha = (a) => 11.2 + 0.6 * sin(3 * a + 0.5) + 0.35 * sin(5 * a + 1);
  function altBase(x, z) {
    const r = hypot(x, z),
      d = borda(atan2(z, x)) - r;
    let h = d < 0 ? max(-2.2, d * 0.5) : ss(0, 2.6, d) + (0.12 + 0.26 * sin(x * 0.6 + 1) * cos(z * 0.5)) * ss(2, 5, d);
    h = mix(-0.95, h, ss(1.6, 3.9, hypot(x - LAG.x, z - LAG.z)));
    const q = hypot(x - VULC.x, z - VULC.z);
    if (q < VULC.r) {
      const t = 1 - q / VULC.r;
      h +=
        q < 1.15
          ? 8 * (1 - 1.15 / VULC.r) ** 1.6 - (1.15 - q) * 1.5
          : 8 * t ** 1.6 + 0.12 * sin(atan2(z - VULC.z, x) * 9) * t * 3;
    }
    return h;
  }

  // trilhas cavadas na encosta: o terreno acompanha a altura do caminho
  const RAMPA = [];
  function alt(x, z) {
    const h = altBase(x, z);
    let d = 9,
      q = 0;
    for (const p of RAMPA) {
      const k = hypot(p.x - x, p.z - z);
      if (k < d) {
        d = k;
        q = p.y;
      }
    }
    return d < 1.8 ? mix(q, h, ss(0.9, 1.8, d)) : h;
  }

  // ---------- casas e rotas (o desenho vem de js/mapa.js) ----------
  const N = MAPA.anel.length,
    A0 = PI + 0.3,
    cont = [];
  for (let i = 0; i < 200; i++) {
    const a = A0 + (i / 200) * 2 * PI,
      r = trilha(a);
    cont.push(V(cos(a) * r, 0, sin(a) * r));
  }
  const anel = new THREE.CatmullRomCurve3(cont, true);
  const casas = MAPA.anel.map((tipo, i) => {
    const p = anel.getPointAt(i / N);
    p.y = altBase(p.x, p.z);
    return { i, pos: p, tipo, saidas: [{ para: (i + 1) % N }] };
  });
  const inicioRota = {};
  const casaDe = (r) => {
    if (typeof r == 'number') return r;
    const [id, k] = r.split(':');
    return inicioRota[id] + +k - 1;
  };
  const rotas = MAPA.rotas.map((r) => {
    const de = casaDe(r.de),
      para = casaDe(r.para),
      n = r.tipos.length,
      ini = (inicioRota[r.id] = casas.length),
      chao = (i) => casas[i].pos.clone().setY(0),
      curva = new THREE.CatmullRomCurve3([chao(de), ...r.pontos.map(([x, z]) => V(x, 0, z)), chao(para)]);
    r.tipos.forEach((tipo, k) => {
      const p = curva.getPointAt((k + 1) / (n + 1));
      p.y = max(altBase(p.x, p.z), 0.95);
      casas.push({ i: ini + k, pos: p, tipo, saidas: [{ para: k < n - 1 ? ini + k + 1 : para }] });
    });
    Object.assign(casas[de].saidas[0], { cor: '#1593d2' }, r.fica);
    const { nome, desc, icone, cor, custo, tirolesa } = r;
    casas[de].saidas.push({ para: n ? ini : para, nome, desc, icone, cor, custo, tirolesa });
    if (r.encosta) {
      const hs = [de, ...r.tipos.map((_, k) => ini + k), para].map((i) => casas[i].pos.y);
      for (let k = 0; k <= 110; k++) {
        const u = k / 110,
          f = u * (n + 1),
          a = min(n, floor(f)),
          p = curva.getPointAt(u);
        RAMPA.push(p.setY(mix(hs[a], hs[a + 1], f - a)));
      }
    }
    return { ...r, de, para, curva, pts: curva.getSpacedPoints(60) };
  });
  const trilhas = rotas.filter((r) => !r.tirolesa),
    ptsAnel = anel.getSpacedPoints(200);
  // distância até a rota mais próxima, sem contar a própria (fora = null ignora só o anel)
  const longe = (x, z, fora) => {
    let d = 99;
    for (const r of trilhas) if (r !== fora) for (const p of r.pts) d = min(d, hypot(p.x - x, p.z - z));
    if (fora) for (const p of ptsAnel) d = min(d, hypot(p.x - x, p.z - z));
    return d;
  };
  const LUGAR_TROFEU = MAPA.trofeus.map(casaDe);

  // ---------- cena ----------
  const tela = document.getElementById('cena');
  const R = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(min(devicePixelRatio || 1, 2));
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene();
  S.fog = new THREE.Fog(0xbfefff, 60, 170);
  const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 400);
  const hemi = new THREE.HemisphereLight(0xdff6ff, 0x8fae5a, 2.1),
    sol = new THREE.DirectionalLight(0xfff0cf, 2.9);
  sol.position.set(16, 26, 14);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.04;
  Object.assign(sol.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 4, far: 70 });
  S.add(hemi, sol);

  const mv = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  // junta várias peças coloridas numa malha só
  const P = (g, cor, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => ({
    g,
    cor,
    m: new THREE.Matrix4().compose(
      V(...p),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
      typeof s == 'number' ? V(s, s, s) : V(...s),
    ),
  });
  function junta(ps) {
    const pos = [],
      nor = [],
      col = [];
    for (const { g, cor, m } of ps) {
      const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m),
        c = new THREE.Color(cor),
        a = q.attributes;
      for (const v of a.position.array) pos.push(v);
      for (const v of a.normal.array) nor.push(v);
      for (let i = 0; i < a.position.count; i++) col.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  const esf = new THREE.SphereGeometry(1, 20, 14),
    esfP = new THREE.SphereGeometry(1, 10, 8),
    ico = new THREE.IcosahedronGeometry(1, 1),
    cil = new THREE.CylinderGeometry(1, 1, 1, 18),
    cone = new THREE.ConeGeometry(1, 1, 18),
    cubo = new THREE.BoxGeometry(1, 1, 1);
  const malha = (g, m = mv, sombra = 1) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = !!sombra;
    o.receiveShadow = true;
    return o;
  };

  // céu e mar
  const uCeu = { topo: { value: V() }, base: { value: V() }, astro: { value: V() }, noite: { value: 0 } };
  S.add(
    Object.assign(
      new THREE.Mesh(
        new THREE.SphereGeometry(200, 32, 20),
        new THREE.ShaderMaterial({
          side: 1,
          depthWrite: false,
          fog: false,
          uniforms: uCeu,
          vertexShader:
            'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `varying vec3 p;uniform vec3 topo,base,astro;uniform float noite;
 float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
 void main(){vec3 n=normalize(p);vec3 c=mix(base,topo,smoothstep(-.02,.55,n.y));float s=dot(n,normalize(vec3(-.45,.32,-.8)));
 c+=astro*(smoothstep(.9945,.9955,s)+.35*pow(max(s,0.),40.));
 vec2 g=vec2(atan(n.x,n.z)*28.,n.y*36.);vec2 f=fract(g)-.5;float k=h(floor(g));c+=noite*step(.86,k)*smoothstep(.12,.0,length(f))*smoothstep(.02,.2,n.y);
 gl_FragColor=vec4(c,1.);}`,
        }),
      ),
      { renderOrder: -1 },
    ),
  );
  const uMar = {
    t: { value: 0 },
    raso: { value: V() },
    fundo: { value: V() },
    horiz: { value: V() },
    espuma: { value: V(1, 1, 1) },
  };
  const mar = new THREE.Mesh(
    new THREE.CircleGeometry(190, 64),
    new THREE.ShaderMaterial({
      uniforms: uMar,
      vertexShader:
        'varying vec2 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader: `varying vec2 w;uniform float t;uniform vec3 raso,fundo,horiz,espuma;
 float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){float r=length(w),a=atan(w.y,w.x);
 float e=14.8+.6*sin(3.*a+.5)+.35*sin(5.*a+1.)+.25*sin(7.*a);float d=r-e;
 float dl=2.75-length(w-vec2(0.,6.6));bool lago=d<0.;if(lago)d=max(dl,0.);
 float q=n(w*.8+t*.25)*.9+n(w*2.1-t*.3)*.35;
 vec3 c=mix(raso,fundo,smoothstep(0.,lago?14.:11.,d+q));
 float on=smoothstep(.80,.93,sin((d+q*.7)*2.1-t*1.1));c=mix(c,espuma,on*.55*smoothstep(lago?.9:5.5,.2,d));
 c=mix(c,espuma,smoothstep(.42,.22,d+q*.25+.12*sin(t*1.4)));
 float br=smoothstep(.80,.86,n(w*vec2(1.1,2.6)+vec2(t*.5,t*.2)))*.13*smoothstep(40.,4.,d);c+=espuma*br;
 c=mix(c,horiz,smoothstep(45.,165.,r));gl_FragColor=vec4(c,1.);}`,
    }),
  );
  mar.rotation.x = -PI / 2;
  S.add(mar);

  // chão pintado em canvas
  function pintaChao() {
    const K = 2048,
      c = document.createElement('canvas');
    c.width = c.height = K;
    const g = c.getContext('2d'),
      w = (v) => ((v + 20) / 40) * K,
      u = K / 40;
    g.fillStyle = '#ffe3a3';
    g.fillRect(0, 0, K, K);
    const contorno = (f) => {
      g.beginPath();
      for (let i = 0; i <= 180; i++) {
        const a = (i / 180) * 2 * PI,
          r = borda(a) - f + 0.16 * sin(a * 23);
        g.lineTo(w(cos(a) * r), w(sin(a) * r));
      }
      g.closePath();
    };
    contorno(0.35);
    g.fillStyle = '#ffedbf';
    g.fill();
    contorno(1.75);
    g.fillStyle = '#5fb43c';
    g.fill();
    contorno(1.95);
    g.fillStyle = '#7fd04c';
    g.fill();
    g.save();
    g.clip();
    for (let i = 0; i < 260; i++) {
      const x = rnd() * 40 - 20,
        z = rnd() * 40 - 20;
      g.fillStyle = rnd() < 0.5 ? 'rgba(150,224,92,.45)' : 'rgba(78,176,66,.28)';
      g.beginPath();
      g.ellipse(w(x), w(z), u * (0.4 + rnd() * 1.3), u * (0.3 + rnd() * 0.8), rnd() * 3, 0, 7);
      g.fill();
    }
    g.strokeStyle = 'rgba(60,150,50,.55)';
    g.lineWidth = 3;
    g.lineCap = 'round';
    for (let i = 0; i < 1500; i++) {
      const x = w(rnd() * 30 - 15),
        z = w(rnd() * 30 - 15);
      g.beginPath();
      g.moveTo(x - 5, z - 7);
      g.lineTo(x, z);
      g.lineTo(x + 5, z - 8);
      g.stroke();
    }
    g.restore();
    const disco = (x, z, r, cor) => {
      g.fillStyle = cor;
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * 2 * PI,
          q = r + 0.12 * sin(a * 7);
        g.lineTo(w(x + cos(a) * q), w(z + sin(a) * q));
      }
      g.fill();
    };
    disco(LAG.x, LAG.z, 3.75, '#5fb43c');
    disco(LAG.x, LAG.z, 3.6, '#ffedbf');
    disco(LAG.x, LAG.z, 2.9, '#f6d58c');
    disco(VULC.x, VULC.z, 5.3, '#5d9e45');
    disco(VULC.x, VULC.z, 4.6, '#a0694c');
    disco(VULC.x, VULC.z, 3.5, '#8a5344');
    disco(VULC.x, VULC.z, 2.3, '#6b3f3c');
    disco(VULC.x, VULC.z, 1.5, '#4c2c33');
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 2 * PI + rnd() * 0.2;
      g.strokeStyle = i % 2 ? 'rgba(60,30,35,.35)' : 'rgba(255,190,140,.22)';
      g.lineWidth = u * (0.1 + rnd() * 0.14);
      g.beginPath();
      g.moveTo(w(VULC.x + cos(a) * 1.4), w(VULC.z + sin(a) * 1.4));
      g.lineTo(w(VULC.x + cos(a + 0.1) * (3 + rnd() * 1.4)), w(VULC.z + sin(a + 0.1) * (3 + rnd() * 1.4)));
      g.stroke();
    }
    for (const a of [0.6, 2.2, 4.1]) {
      g.strokeStyle = '#ff6a2b';
      g.lineWidth = u * 0.3;
      g.beginPath();
      for (let k = 0; k <= 14; k++) {
        const r = 1.1 + k * 0.17;
        g.lineTo(w(VULC.x + cos(a + 0.12 * sin(k * 0.9)) * r), w(VULC.z + sin(a + 0.12 * sin(k * 0.9)) * r));
      }
      g.stroke();
      g.strokeStyle = '#ffd04a';
      g.lineWidth = u * 0.12;
      g.stroke();
    }
    const cam = (curva, larg, cor, des = 0) => {
      g.strokeStyle = cor;
      g.lineWidth = larg * u;
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      for (const p of curva.getPoints(240)) g.lineTo(w(p.x), w(p.z) + des);
      g.stroke();
    };
    for (const [l, c, d] of [
      [1.75, '#55a238', 5],
      [1.6, '#d99a56', 0],
      [1.35, '#f6cd86', 0],
    ]) {
      cam(anel, l, c, d);
      g.save();
      g.beginPath();
      g.rect(0, 0, K, K);
      g.arc(w(LAG.x), w(LAG.z), u * 2.95, 0, 7, true);
      g.clip();
      for (const r of trilhas) cam(r.curva, l * 0.85, c, d);
      g.restore();
    }
    for (let i = 0; i < 420; i++) {
      const p = (i % 2 ? anel : trilhas[i % trilhas.length].curva).getPointAt(rnd());
      if (hypot(p.x - LAG.x, p.z - LAG.z) < 3.2) continue;
      g.fillStyle = rnd() < 0.5 ? 'rgba(200,140,80,.5)' : 'rgba(255,240,200,.8)';
      g.beginPath();
      g.ellipse(
        w(p.x + rnd() * 1.1 - 0.55),
        w(p.z + rnd() * 1.1 - 0.55),
        3 + rnd() * 7,
        2 + rnd() * 4,
        rnd() * 3,
        0,
        7,
      );
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.flipY = false;
    return t;
  }
  {
    const g = new THREE.PlaneGeometry(40, 40, 200, 200).rotateX(-PI / 2),
      p = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      p.setY(i, alt(p.getX(i), p.getZ(i)));
      uv.setXY(i, (p.getX(i) + 20) / 40, (p.getZ(i) + 20) / 40);
    }
    g.computeVertexNormals();
    S.add(malha(g, new THREE.MeshLambertMaterial({ map: pintaChao() })));
  }
  const lava = malha(
    new THREE.CircleGeometry(1.02, 24).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xff7a22 }),
    0,
  );
  lava.position.set(VULC.x, alt(VULC.x + 1.0, VULC.z) - 0.12, VULC.z);
  S.add(lava);

  // ---------- vegetação e enfeites ----------
  const inst = (g, lista, sombra = 1) => {
    const o = new THREE.InstancedMesh(g, mv, lista.length),
      m = new THREE.Matrix4();
    lista.forEach((l, i) => {
      m.compose(
        V(...l.p),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(l.i || 0, l.r || 0, 0)),
        V(l.s, l.s, l.s),
      );
      o.setMatrixAt(i, m);
      if (l.c) o.setColorAt(i, new THREE.Color(l.c));
    });
    o.castShadow = !!sombra;
    o.receiveShadow = true;
    S.add(o);
    return o;
  };
  function folha(L, W, cai) {
    const g = new THREE.PlaneGeometry(1, 1, 2, 7),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + 0.5,
        x = p.getX(i),
        l = W * sin(PI * min(1, t * 0.86 + 0.14));
      p.setXYZ(i, x * l * 2, 0.35 * L * sin(t * 2) - cai * t * t - abs(x) * W * 0.7, t * L);
    }
    g.computeVertexNormals();
    return g;
  }
  const palmeira = (() => {
    const ps = [];
    let x = 0;
    for (let i = 0; i < 7; i++) {
      x = 0.035 * i * i * 0.55;
      ps.push(
        P(
          cil,
          i % 2 ? '#b87a48' : '#a2683c',
          [x, 0.2 + i * 0.4, 0],
          [0, 0, -0.03 * i],
          [0.19 - 0.012 * i, 0.43, 0.19 - 0.012 * i],
        ),
      );
    }
    const y = 2.85;
    x += 0.08;
    for (let i = 0; i < 8; i++)
      ps.push(
        P(folha(1.75, 0.3, 1.25 + (i % 2) * 0.35), i % 2 ? '#3fae4a' : '#63cc4e', [x, y, 0], [0, (i * PI) / 4, 0]),
      );
    for (let i = 0; i < 3; i++)
      ps.push(P(esfP, '#7a4a2b', [x + 0.18 * cos(i * 2.1), y - 0.12, 0.18 * sin(i * 2.1)], [0, 0, 0], 0.14));
    return junta(ps);
  })();
  const arvore = junta([
    P(cil, '#93603b', [0, 0.4, 0], [0, 0, 0], [0.15, 0.9, 0.15]),
    P(ico, '#3fa548', [0, 1.25, 0], [0, 0, 0], [0.8, 0.7, 0.8]),
    P(ico, '#58bf4c', [0.3, 1.62, 0.15], [0, 1, 0], 0.52),
    P(ico, '#7ad455', [-0.28, 1.75, 0.05], [0, 2, 0], 0.42),
  ]);
  const moita = junta([
    P(ico, '#3a9d49', [0, 0.2, 0], [0, 0, 0], [0.5, 0.36, 0.5]),
    P(ico, '#5cc04f', [0.32, 0.17, 0.16], [0, 1, 0], 0.29),
    P(esfP, '#ff6f91', [0.1, 0.5, 0.25], [0, 0, 0], 0.07),
    P(esfP, '#ff6f91', [-0.22, 0.42, 0.25], [0, 0, 0], 0.07),
    P(esfP, '#ffd23f', [0.38, 0.4, 0.3], [0, 0, 0], 0.06),
  ]);
  const pedra = junta([
    P(ico, '#a9a4a0', [0, 0.15, 0], [0.3, 0, 0.2], [0.42, 0.3, 0.36]),
    P(ico, '#c3beb8', [0.3, 0.08, 0.2], [0, 1, 0], 0.18),
  ]);
  const flor = junta([
    P(cil, '#3a9d49', [0, 0.12, 0], [0, 0, 0], [0.018, 0.26, 0.018]),
    ...[0, 1, 2, 3, 4].map((i) =>
      P(esfP, '#ffffff', [0.075 * cos(i * 1.257), 0.27, 0.075 * sin(i * 1.257)], [0, 0, 0], [0.06, 0.03, 0.06]),
    ),
    P(esfP, '#ffd23f', [0, 0.29, 0], [0, 0, 0], 0.045),
  ]);
  const LIVRE = [];
  const perto = (x, z, d) =>
    casas.some((c) => hypot(c.pos.x - x, c.pos.z - z) < d) ||
    ptsAnel.some((p) => hypot(p.x - x, p.z - z) < d - 0.35) ||
    longe(x, z) < d - 0.35;
  const semear = (n, d, sep, ok) => {
    const l = [];
    for (let k = 0; k < n * 40 && l.length < n; k++) {
      const x = rnd() * 32 - 16,
        z = rnd() * 32 - 16,
        b = borda(atan2(z, x)) - hypot(x, z),
        y = alt(x, z);
      if (
        b < 0.5 ||
        y < 0.35 ||
        perto(x, z, d) ||
        hypot(x - LAG.x, z - LAG.z) < 3 ||
        !ok(b, hypot(x - VULC.x, z - VULC.z)) ||
        LIVRE.some((q) => hypot(q[0] - x, q[1] - z) < sep + q[2])
      )
        continue;
      LIVRE.push([x, z, sep * 0.6]);
      l.push({ p: [x, y - 0.05, z], r: rnd() * 6.3, s: 0.8 + rnd() * 0.45 });
    }
    return l;
  };
  // barracas da loja
  const barraca = (() => {
    const ps = [
      P(cubo, '#a86b3e', [0, 0.4, 0.35], [0, 0, 0], [1.7, 0.8, 0.5]),
      P(cubo, '#d99a56', [0, 0.83, 0.35], [0, 0, 0], [1.9, 0.1, 0.7]),
    ];
    for (const x of [-0.85, 0.85])
      for (const z of [-0.5, 0.55]) ps.push(P(cil, '#8a5735', [x, 0.95, z], [0, 0, 0], [0.06, 1.9, 0.06]));
    for (let i = 0; i < 6; i++)
      ps.push(
        P(cubo, i % 2 ? '#ffffff' : '#ff4f6d', [-0.9 + i * 0.36, 2, 0.1], [0.28, 0, 0], [0.36, 0.08, 1.7]),
        P(cil, i % 2 ? '#ffffff' : '#ff4f6d', [-0.9 + i * 0.36, 1.76, 0.9], [PI / 2, 0, 0], [0.18, 0.07, 0.18]),
      );
    ps.push(
      P(esfP, '#ffb020', [-0.5, 1, 0.35], [0, 0, 0], 0.14),
      P(esfP, '#ff5d3a', [-0.2, 1, 0.4], [0, 0, 0], 0.13),
      P(cil, '#38b6ff', [0.2, 1.02, 0.35], [0, 0, 0], [0.1, 0.3, 0.1]),
      P(cubo, '#7a4be0', [0.6, 1.02, 0.35], [0, 0.4, 0], [0.26, 0.26, 0.26]),
    );
    return junta(ps);
  })();
  for (const { i } of casas.filter((c) => c.tipo == 'loja' && c.i < N)) {
    const c = casas[i].pos,
      k = 1 - 2.05 / hypot(c.x, c.z),
      x = c.x * k,
      z = c.z * k,
      o = malha(barraca);
    o.position.set(x, alt(x, z) - 0.05, z);
    o.rotation.y = atan2(c.x, c.z);
    S.add(o);
    LIVRE.push([x, z, 1.5]);
  }
  // nada nasce em cima das bocas do túnel
  for (const { tipo, pos } of casas)
    if (tipo == 'tunel') {
      const k = 1 - 1.8 / hypot(pos.x, pos.z);
      LIVRE.push([pos.x * k, pos.z * k, 1.3]);
    }
  LIVRE.push([casas[0].pos.x * 0.8, casas[0].pos.z * 0.8, 1.2]);
  const lp = semear(22, 1.5, 1.2, (b) => b < 4.2),
    palmas = inst(palmeira, lp);
  lp.forEach((l) => (l.k = 1));
  inst(
    arvore,
    semear(26, 1.5, 0.75, (b, v) => b > 2.4 && v > 4.6),
  );
  inst(
    moita,
    semear(34, 1.25, 0.45, (b, v) => b > 2.2 && v > 4),
  );
  inst(
    pedra,
    semear(22, 1.2, 0.35, () => 1),
  );
  const CF = ['#ffffff', '#ff8fb3', '#ffe066', '#c9a2ff'];
  inst(
    flor,
    semear(120, 1.05, 0.12, (b, v) => b > 2.2 && v > 4.7).map((l, i) => ({ ...l, c: CF[i % 4], s: l.s * 1.25 })),
    0,
  );
  // tábuas, postes e cordas onde a trilha passa sobre a água
  {
    const ps = [];
    for (const rota of trilhas) {
      const n = floor(rota.curva.getLength() / 0.34);
      for (let i = 0; i < n; i++) {
        const p = rota.curva.getPointAt(i / n),
          t = rota.curva.getTangentAt(i / n);
        if (alt(p.x, p.z) > 0.82) continue;
        const r = atan2(t.x, t.z);
        ps.push(P(cubo, i % 2 ? '#c98a52' : '#b87743', [p.x, 0.88, p.z], [0, r, 0], [1.7, 0.12, 0.29]));
        for (const s of [-1, 1]) {
          const x = p.x + s * 0.85 * cos(r),
            z = p.z - s * 0.85 * sin(r);
          if (longe(x, z, rota) < 0.95) continue;
          if (i % 4 == 0)
            ps.push(
              P(cil, '#8a5735', [x, 0.75, z], [0, 0, 0], [0.07, 1.7, 0.07]),
              P(esfP, '#ffd23f', [x, 1.64, z], [0, 0, 0], 0.1),
            );
          ps.push(P(cubo, '#f7e6c4', [x, 1.4, z], [0, r, 0], [0.05, 0.05, 0.38]));
        }
      }
    }
    S.add(malha(junta(ps)));
  }
  // bocas do túnel
  for (const c of casas.filter((c) => c.tipo == 'tunel')) {
    const k = 1 - 1.8 / hypot(c.pos.x, c.pos.z),
      x = c.pos.x * k,
      z = c.pos.z * k,
      ps = [P(cil, '#1b1420', [0, 0.55, 0.12], [PI / 2, 0, 0], [0.72, 0.5, 0.72])];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * PI;
      ps.push(
        P(ico, i % 2 ? '#a9a4a0' : '#8f8a88', [cos(a) * 0.9, 0.35 + sin(a) * 0.95, 0.2], [i, i * 2, 0], 0.33),
        P(ico, '#7d7977', [cos(a) * 0.55, 0.3 + sin(a) * 0.6, -0.45], [i, i, 0], 0.5),
      );
    }
    const o = malha(junta(ps));
    o.position.set(x, alt(x, z) - 0.05, z);
    o.rotation.y = atan2(c.pos.x, c.pos.z);
    S.add(o);
  }
  // canhão do píer
  const canhao = new THREE.Group();
  {
    const c = casas.find((c) => c.tipo == 'canhao');
    if (c) {
      const k = 1 - 1.55 / hypot(c.pos.x, c.pos.z);
      canhao.add(
        malha(
          junta([
            P(cubo, '#b87743', [0, 0, 0], [0, 0, 0], [1.7, 0.14, 1.5]),
            P(cil, '#8a5735', [-0.6, -0.5, 0], [0, 0, 0], [0.09, 1.2, 0.09]),
            P(cil, '#8a5735', [0.6, -0.5, 0], [0, 0, 0], [0.09, 1.2, 0.09]),
            P(cil, '#c0392f', [-0.42, 0.36, 0], [0, 0, PI / 2], [0.32, 0.12, 0.32]),
            P(cil, '#c0392f', [0.42, 0.36, 0], [0, 0, PI / 2], [0.32, 0.12, 0.32]),
            P(cil, '#2b3040', [0, 0.72, -0.1], [-0.75, 0, 0], [0.3, 1.25, 0.3]),
            P(cil, '#454c61', [0, 1.13, -0.48], [-0.75, 0, 0], [0.37, 0.2, 0.37]),
            P(esf, '#2b3040', [0, 0.32, 0.27], [0, 0, 0], 0.32),
          ]),
        ),
      );
      canhao.position.set(c.pos.x * k, 0.95, c.pos.z * k);
      canhao.rotation.y = atan2(c.pos.x, c.pos.z);
      S.add(canhao);
    }
  }
  // tirolesa: postes e cabo
  const cabos = {};
  for (const r of rotas.filter((r) => r.tirolesa)) {
    const a = casas[r.de].pos,
      b = casas[r.para].pos,
      dir = V(b.x - a.x, 0, b.z - a.z).normalize(),
      ini = V(a.x - dir.x * 0.75, a.y + 2.55, a.z - dir.z * 0.75),
      fim = V(b.x + dir.x * 1.15, b.y + 1.95, b.z + dir.z * 1.15),
      meio = ini
        .clone()
        .add(fim)
        .multiplyScalar(0.5)
        .setY((ini.y + fim.y) / 2 - 0.35),
      curva = new THREE.QuadraticBezierCurve3(ini, meio, fim),
      ps = [];
    for (const p of [ini, fim]) {
      const y = alt(p.x, p.z) - 0.2;
      ps.push(
        P(cil, '#8a5735', [p.x, (p.y + 0.15 + y) / 2, p.z], [0, 0, 0], [0.09, p.y + 0.15 - y, 0.09]),
        P(esfP, '#ffd23f', [p.x, p.y + 0.18, p.z], [0, 0, 0], 0.15),
      );
    }
    S.add(
      malha(junta(ps)),
      malha(new THREE.TubeGeometry(curva, 24, 0.035, 6), new THREE.MeshLambertMaterial({ color: 0xfff6dc })),
    );
    cabos[r.de + '>' + r.para] = curva;
  }
  // bandeirinhas e luzes
  const luzes = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
  {
    const ps = [],
      lz = [],
      cb = ['#ff4f6d', '#ffd23f', '#2fb4ff', '#ffffff', '#7a4be0', '#ff8a2b'],
      tri = new THREE.BufferGeometry();
    tri.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          -0.17, 0, 0, 0.17, 0, 0, 0.17, -0.4, 0, -0.17, 0, 0, 0.17, -0.4, 0, 0, -0.26, 0, -0.17, 0, 0, 0, -0.26, 0,
          -0.17, -0.4, 0,
        ],
        3,
      ),
    );
    tri.computeVertexNormals();
    const m = N / 2,
      q = [];
    for (let i = 0; i < m; i++) {
      const p = anel.getPointAt((i + 0.25) / m),
        t = anel.getTangentAt((i + 0.25) / m),
        x = p.x + t.z * 1.15 * -1,
        z = p.z + t.x * 1.15,
        k = hypot(x, z) < hypot(p.x, p.z) ? 1 : -1;
      const X = p.x - k * t.z * 1.15,
        Z = p.z + k * t.x * 1.15;
      q.push(V(X, alt(X, Z), Z));
    }
    q.forEach((a, i) => {
      if (longe(a.x, a.z) < 1.1) return;
      const topo = a.y + 2.15;
      ps.push(
        P(cil, '#f7f1e3', [a.x, a.y + 1.05, a.z], [0, 0, 0], [0.055, 2.2, 0.055]),
        P(esfP, '#ff4f6d', [a.x, topo + 0.05, a.z], [0, 0, 0], 0.12),
      );
      const b = q[(i + 1) % m];
      if (longe((a.x + b.x) / 2, (a.z + b.z) / 2) < 1.9 || longe(a.x, a.z) < 1.1 || longe(b.x, b.z) < 1.1) return;
      const n = 11,
        ry = atan2(-(b.z - a.z), b.x - a.x);
      for (let k = 1; k < n; k++) {
        const t = k / n,
          y = mix(topo, b.y + 2.15, t) - 0.7 * 4 * t * (1 - t) * 0.75,
          x = mix(a.x, b.x, t),
          z = mix(a.z, b.z, t);
        if (k % 3 == 0) lz.push(P(esfP, '#ffffff', [x, y - 0.06, z], [0, 0, 0], 0.085));
        else ps.push(P(tri, cb[(k + i) % 6], [x, y, z], [0, ry, 0], 0.95));
      }
    });
    S.add(malha(junta(ps)), malha(junta(lz), luzes, 0));
  }
  // farol, barco, nuvens, gaivotas
  {
    const a = -0.72,
      x = cos(a) * 17.3,
      z = sin(a) * 17.3,
      ps = [
        P(ico, '#a9a4a0', [0, -0.1, 0], [0, 0, 0], [2, 0.9, 1.7]),
        P(ico, '#c3beb8', [1.1, -0.1, 0.8], [0, 1, 0], 0.8),
      ];
    for (let i = 0; i < 5; i++)
      ps.push(
        P(cil, i % 2 ? '#ffffff' : '#ff4f6d', [0, 1 + i * 0.8, 0], [0, 0, 0], [0.75 - 0.07 * i, 0.8, 0.75 - 0.07 * i]),
      );
    ps.push(
      P(cil, '#33475b', [0, 4.65, 0], [0, 0, 0], [0.62, 0.12, 0.62]),
      P(cone, '#ff4f6d', [0, 5.6, 0], [0, 0, 0], [0.6, 0.6, 0.6]),
    );
    const f = malha(junta(ps));
    f.position.set(x, 0, z);
    const l = malha(cil, luzes, 0);
    l.scale.set(0.33, 0.6, 0.33);
    l.position.y = 5;
    f.add(l);
    S.add(f);
  }
  const barco = malha(
    junta([
      P(esf, '#ff8a2b', [0, 0.1, 0], [0, 0, 0], [0.6, 0.42, 1.35]),
      P(cubo, '#fff3d6', [0, 0.42, 0], [0, 0, 0], [0.75, 0.08, 1.9]),
      P(cil, '#8a5735', [0, 1.4, 0], [0, 0, 0], [0.05, 2.2, 0.05]),
      P(folha(1.9, 0.62, 0.1), '#ffffff', [0, 0.65, 0.05], [-PI / 2, 0, 0]),
    ]),
  );
  S.add(barco);
  const nuvemG = junta([
    P(esf, '#ffffff', [0, 0, 0], [0, 0, 0], [1.6, 0.75, 1]),
    P(esf, '#ffffff', [1.2, -0.1, 0.2], [0, 0, 0], [1.1, 0.55, 0.8]),
    P(esf, '#ffffff', [-1.2, -0.12, 0.1], [0, 0, 0], [1.05, 0.5, 0.8]),
    P(esf, '#ffffff', [0.35, 0.5, 0], [0, 0, 0], [0.9, 0.65, 0.8]),
  ]);
  const mNuv = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x88a0b0, transparent: true, opacity: 0.93 });
  const nuvens = [...Array(11)].map((_, i) => {
    const o = malha(nuvemG, mNuv, 0);
    o.receiveShadow = false;
    o.userData = { a: i * 0.571, r: 27 + rnd() * 22, y: 7 + rnd() * 7, v: 0.006 + rnd() * 0.008 };
    o.scale.setScalar(1.1 + rnd() * 1.4);
    S.add(o);
    return o;
  });
  const asa = folha(0.8, 0.16, 0.1);
  const gaiv = [...Array(5)].map((_, i) => {
    const o = new THREE.Group(),
      c = malha(
        junta([
          P(esfP, '#ffffff', [0, 0, 0], [0, 0, 0], [0.1, 0.09, 0.26]),
          P(cone, '#ffb020', [0, 0, 0.32], [PI / 2, 0, 0], [0.04, 0.13, 0.04]),
        ]),
        mv,
        0,
      );
    o.add(c);
    o.userData = {
      a: i * 1.3,
      r: 9 + i * 2.2,
      y: 8 + i * 0.7,
      asas: [-1, 1].map((s) => {
        const w = new THREE.Group(),
          m = malha(junta([P(asa, '#f4f8fb', [0, 0, 0], [0, (s * PI) / 2, 0])]), mv, 0);
        w.add(m);
        o.add(w);
        return w;
      }),
    };
    S.add(o);
    return o;
  });

  // ---------- casas (discos) ----------
  const COR = {
    azul: '#2f9bff',
    ruim: '#ff4a57',
    bau: '#ffb51f',
    loja: '#19bf8f',
    maldicao: '#8a4be8',
    roubo: '#33475b',
    troca: '#ff6fb5',
    inicio: '#ffffff',
    lava: '#ff6a1a',
    tunel: '#7a5238',
    areia: '#d99a4e',
    onda: '#25b9dc',
    canhao: '#20222e',
  };
  function icone(g, t) {
    g.lineJoin = g.lineCap = 'round';
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineWidth = 16;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const f = (...p) => {
        g.beginPath();
        p.forEach(([x, y]) => g.lineTo(x, y));
        g.closePath();
        g.fill();
      },
      l = (...p) => {
        g.beginPath();
        p.forEach(([x, y]) => g.lineTo(x, y));
        g.stroke();
      };
    const txt = (s, k) => {
      g.font = `900 ${k}px "Lilita One",Nunito,sans-serif`;
      g.fillText(s, 128, 136);
    };
    if (t == 'azul') txt('+3', 112);
    if (t == 'ruim') txt('−3', 112);
    if (t == 'maldicao') {
      g.beginPath();
      for (let i = 0; i < 60; i++) {
        const a = i * 0.24,
          r = 6 + i * 1.05;
        g.lineTo(128 + cos(a) * r, 128 + sin(a) * r);
      }
      g.stroke();
    }
    if (t == 'bau') {
      txt('?', 150);
    }
    if (t == 'loja') {
      f([80, 108], [176, 108], [188, 192], [68, 192]);
      g.lineWidth = 13;
      g.beginPath();
      g.arc(128, 106, 28, PI, 0);
      g.stroke();
    }
    if (t == 'roubo') {
      l([70, 128], [186, 128]);
      f([190, 128], [150, 92], [150, 164]);
      g.fillStyle = '#ffd23f';
      g.beginPath();
      g.arc(84, 128, 26, 0, 7);
      g.fill();
    }
    if (t == 'troca') {
      l([76, 104], [170, 104]);
      f([196, 104], [158, 74], [158, 134]);
      l([180, 156], [86, 156]);
      f([60, 156], [98, 126], [98, 186]);
    }
    if (t == 'tunel') {
      g.beginPath();
      g.moveTo(72, 186);
      g.lineTo(72, 126);
      g.arc(128, 126, 56, PI, 0);
      g.lineTo(184, 186);
      g.closePath();
      g.fill();
      g.fillStyle = '#2c1a12';
      g.beginPath();
      g.moveTo(94, 186);
      g.lineTo(94, 130);
      g.arc(128, 130, 34, PI, 0);
      g.lineTo(162, 186);
      g.closePath();
      g.fill();
    }
    if (t == 'areia') {
      l([128, 60], [128, 128]);
      f([128, 158], [96, 118], [160, 118]);
      g.beginPath();
      g.ellipse(128, 166, 62, 22, 0, 0.12 * PI, 0.88 * PI);
      g.stroke();
      g.beginPath();
      g.ellipse(128, 160, 66, 26, 0, 1.12 * PI, 1.28 * PI);
      g.stroke();
      g.beginPath();
      g.ellipse(128, 160, 66, 26, 0, 1.72 * PI, 1.88 * PI);
      g.stroke();
    }
    if (t == 'onda')
      for (const y of [96, 134, 172]) {
        g.beginPath();
        for (let x = 62; x <= 194; x += 4) g.lineTo(x, y + 13 * sin((x - 62) / 10.5));
        g.stroke();
      }
    if (t == 'canhao') {
      g.beginPath();
      g.arc(118, 146, 50, 0, 7);
      g.fill();
      l([152, 108], [172, 86]);
      g.fillStyle = '#ffb51f';
      g.beginPath();
      g.arc(184, 74, 17, 0, 7);
      g.fill();
    }
    if (t == 'inicio') {
      g.fillStyle = '#ff4f6d';
      f([96, 60], [190, 92], [96, 126]);
      g.strokeStyle = '#33475b';
      l([94, 62], [94, 196]);
    }
    if (t == 'lava') {
      g.fillStyle = '#ffe066';
      g.beginPath();
      g.moveTo(128, 56);
      g.bezierCurveTo(150, 100, 186, 110, 180, 152);
      g.arc(128, 150, 52, 0, PI);
      g.bezierCurveTo(74, 116, 112, 110, 128, 56);
      g.fill();
    }
  }
  const texCache = {},
    texCasa = (t) => {
      if (texCache[t]) return texCache[t];
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = t == 'inicio' ? '#e6f6ff' : COR[t];
      g.beginPath();
      g.arc(128, 128, 106, 0, 7);
      g.fill();
      g.save();
      g.globalAlpha = 0.16;
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(128, 96, 88, 0, 7);
      g.fill();
      g.restore();
      icone(g, t);
      const x = new THREE.CanvasTexture(c);
      x.colorSpace = THREE.SRGBColorSpace;
      x.anisotropy = 8;
      return (texCache[t] = new THREE.MeshLambertMaterial({
        map: x,
        emissive: 0xffffff,
        emissiveMap: x,
        emissiveIntensity: 0.12,
      }));
    };
  const mLado = new THREE.MeshLambertMaterial({ color: 0xffffff }),
    gDisco = new THREE.CylinderGeometry(0.8, 0.88, 0.2, 32),
    gTopo = new THREE.CircleGeometry(0.8, 32).rotateX(-PI / 2);
  for (const c of casas) {
    const o = new THREE.Group();
    c.topo = malha(gTopo, texCasa(c.tipo), 0);
    c.topo.position.y = 0.102;
    o.add(malha(gDisco, mLado), c.topo);
    c.pos.y += 0.1;
    o.position.copy(c.pos);
    o.rotation.y = atan2(c.pos.x, c.pos.z);
    c.obj = o;
    c.base = c.tipo;
    S.add(o);
    c.pos = c.pos.clone().setY(c.pos.y + 0.1);
  }
  const setTipo = (i, t) => {
    casas[i].tipo = t;
    casas[i].topo.material = texCasa(t);
  };
  document.fonts?.ready.then(() => {
    for (const t in texCache) {
      const m = texCache[t];
      delete texCache[t];
      const n = texCasa(t);
      for (const c of casas) if (c.topo.material === m) c.topo.material = n;
    }
  });

  // ---------- personagens ----------
  const olhos = (x, y, z, s = 0.075) =>
    [-1, 1].flatMap((k) => [
      P(esfP, '#1d2230', [k * x, y, z], [0, 0, 0], s),
      P(esfP, '#ffffff', [k * x + 0.025, y + 0.03, z + s * 0.8], [0, 0, 0], s * 0.35),
    ]);
  const pes = (c) => [-1, 1].map((k) => P(esfP, c, [k * 0.19, 0.08, 0.08], [0, 0, 0], [0.14, 0.09, 0.19]));
  const cachecol = (c) => [
    P(new THREE.TorusGeometry(0.3, 0.085, 10, 22), c, [0, 0.66, 0], [PI / 2, 0, 0]),
    P(cubo, c, [0.2, 0.5, 0.3], [0.2, 0, 0.25], [0.15, 0.32, 0.06]),
  ];
  const BICHO = {
    capivara: (c) => [
      ...pes('#6d4326'),
      P(esf, '#a86a3d', [0, 0.42, 0], [0, 0, 0], [0.42, 0.4, 0.4]),
      P(esf, '#c98f5c', [0, 0.4, 0.14], [0, 0, 0], [0.3, 0.3, 0.3]),
      ...cachecol(c),
      P(esf, '#b37443', [0, 0.95, 0.02], [0, 0, 0], [0.36, 0.31, 0.36]),
      P(esf, '#8f5730', [0, 0.89, 0.3], [0, 0, 0], [0.25, 0.2, 0.2]),
      P(esfP, '#4a2b1a', [-0.08, 0.95, 0.48], [0, 0, 0], 0.035),
      P(esfP, '#4a2b1a', [0.08, 0.95, 0.48], [0, 0, 0], 0.035),
      ...olhos(0.22, 1.05, 0.27),
      P(esfP, '#8f5730', [-0.27, 1.2, -0.05], [0, 0, 0], [0.09, 0.1, 0.06]),
      P(esfP, '#8f5730', [0.27, 1.2, -0.05], [0, 0, 0], [0.09, 0.1, 0.06]),
      P(esf, '#ff9a2b', [0, 1.36, 0], [0, 0, 0], 0.14),
      P(esfP, '#3fae4a', [0.07, 1.49, 0], [0, 0, 0.5], [0.1, 0.025, 0.05]),
    ],
    tucano: (c) => [
      ...pes('#ff9a2b'),
      P(esf, '#23283a', [0, 0.5, 0], [0, 0, 0], [0.4, 0.46, 0.38]),
      P(esf, '#ffffff', [0, 0.62, 0.15], [0, 0, 0], [0.28, 0.3, 0.27]),
      ...cachecol(c),
      P(esf, '#23283a', [0, 1.02, 0], [0, 0, 0], [0.33, 0.32, 0.32]),
      P(esf, '#fff6da', [0, 1, 0.13], [0, 0, 0], [0.27, 0.25, 0.22]),
      P(esf, '#ffab1f', [0, 0.98, 0.52], [0.18, 0, 0], [0.135, 0.15, 0.4]),
      P(esf, '#ff6a2b', [0, 0.91, 0.48], [0.18, 0, 0], [0.12, 0.09, 0.34]),
      P(esfP, '#1d2230', [0, 0.9, 0.86], [0, 0, 0], [0.09, 0.1, 0.07]),
      P(esfP, '#38b6ff', [-0.19, 1.1, 0.22], [0, 0, 0], 0.105),
      P(esfP, '#38b6ff', [0.19, 1.1, 0.22], [0, 0, 0], 0.105),
      ...olhos(0.205, 1.11, 0.3, 0.062),
      P(esf, '#1a1e2c', [-0.4, 0.52, -0.02], [0, 0, -0.25], [0.1, 0.32, 0.24]),
      P(esf, '#1a1e2c', [0.4, 0.52, -0.02], [0, 0, 0.25], [0.1, 0.32, 0.24]),
      P(cone, '#23283a', [0, 1.38, -0.05], [-0.5, 0, 0], [0.08, 0.22, 0.08]),
    ],
    onca: (c) => {
      const l = [
        ...pes('#e39a1c'),
        P(esf, '#ffbe33', [0, 0.45, 0], [0, 0, 0], [0.38, 0.42, 0.35]),
        P(esf, '#fff1cf', [0, 0.42, 0.13], [0, 0, 0], [0.25, 0.31, 0.25]),
        ...cachecol(c),
        P(esf, '#ffbe33', [0, 1.02, 0], [0, 0, 0], [0.41, 0.36, 0.35]),
        P(esf, '#fff1cf', [-0.1, 0.92, 0.29], [0, 0, 0], [0.14, 0.11, 0.11]),
        P(esf, '#fff1cf', [0.1, 0.92, 0.29], [0, 0, 0], [0.14, 0.11, 0.11]),
        P(esfP, '#e2557a', [0, 1, 0.4], [0, 0, 0], [0.06, 0.045, 0.04]),
        ...olhos(0.17, 1.1, 0.3),
        P(new THREE.TorusGeometry(0.2, 0.06, 8, 16, 4), '#ffbe33', [0.15, 0.42, -0.42], [0, PI / 2, 0]),
      ];
      for (const s of [-1, 1])
        l.push(
          P(esfP, '#ffbe33', [s * 0.29, 1.33, 0], [0, 0, 0], [0.13, 0.14, 0.08]),
          P(esfP, '#5a3518', [s * 0.29, 1.33, 0.05], [0, 0, 0], [0.07, 0.08, 0.05]),
        );
      for (const [a, y, r] of [
        [1.3, 1.12, 0.4],
        [-1.3, 1.12, 0.4],
        [2.2, 1.2, 0.37],
        [-2.2, 1.2, 0.37],
        [3.1, 1.05, 0.35],
        [1.7, 0.92, 0.38],
        [-1.7, 0.92, 0.38],
        [1.5, 0.5, 0.385],
        [-1.5, 0.5, 0.385],
        [2.4, 0.35, 0.36],
        [-2.4, 0.35, 0.36],
        [3.1, 0.55, 0.345],
      ])
        l.push(P(esfP, '#6b3f1a', [sin(a) * r * 0.97, y, cos(a) * r * 0.9], [0, a, 0], [0.075, 0.06, 0.03]));
      for (const x of [-0.13, 0, 0.13])
        l.push(P(esfP, '#6b3f1a', [x, 1.31 - abs(x) * 0.25, 0.2], [-0.6, 0, 0], [0.035, 0.07, 0.02]));
      return l;
    },
    sapo: (c) => [
      ...pes('#2f9e52'),
      P(esf, '#4cc764', [0, 0.4, 0], [0, 0, 0], [0.43, 0.38, 0.38]),
      P(esf, '#e8ffc9', [0, 0.38, 0.12], [0, 0, 0], [0.32, 0.31, 0.29]),
      ...cachecol(c),
      P(esf, '#4cc764', [0, 0.95, 0.02], [0, 0, 0], [0.44, 0.28, 0.36]),
      ...[-1, 1].flatMap((k) => [
        P(esf, '#4cc764', [k * 0.23, 1.2, 0.08], [0, 0, 0], 0.17),
        P(esf, '#ffffff', [k * 0.23, 1.22, 0.15], [0, 0, 0], 0.13),
        P(esfP, '#1d2230', [k * 0.22, 1.23, 0.24], [0, 0, 0], 0.07),
        P(esfP, '#ff9db0', [k * 0.31, 0.92, 0.27], [0, 0, 0], [0.07, 0.045, 0.04]),
      ]),
      P(new THREE.TorusGeometry(0.16, 0.018, 6, 16, PI), '#20683a', [0, 0.93, 0.365], [0.1, 0, PI]),
    ],
  };
  const gBicho = (b, c) => junta(BICHO[b](c));
  const mPeao = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
  function retrato(b, c) {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.setSize(180, 180);
    const s = new THREE.Scene(),
      k = new THREE.PerspectiveCamera(30, 1, 0.1, 20),
      o = new THREE.Mesh(gBicho(b, c), mPeao);
    o.rotation.y = 0.35;
    s.add(o, new THREE.HemisphereLight(0xffffff, 0xc0d0e0, 2.6));
    const l = new THREE.DirectionalLight(0xffffff, 2.4);
    l.position.set(2, 4, 5);
    s.add(l);
    k.position.set(0, 1.05, 2.75);
    k.lookAt(0, 0.96, 0);
    r.render(s, k);
    const u = r.domElement.toDataURL();
    r.dispose();
    r.forceContextLoss?.();
    return u;
  }
  let peoes = [];
  function criaPeoes(ts) {
    peoes.forEach((p) => S.remove(p.o));
    peoes = ts.map((t, i) => {
      const o = new THREE.Group(),
        c = malha(gBicho(t.bicho, t.cor), mPeao);
      o.add(c);
      S.add(o);
      const p = { o, c, casa: t.casa, fase: i * 1.7, livre: 0 };
      o.position.copy(casas[t.casa].pos);
      return p;
    });
    arruma(0);
  }
  function vaga(i) {
    const p = peoes[i],
      j = peoes.filter((q) => q.casa == p.casa),
      k = j.indexOf(p),
      c = casas[p.casa].pos.clone();
    if (j.length > 1) {
      const a = (k / j.length) * 2 * PI + atan2(c.x, c.z) + PI / 2;
      c.x += sin(a) * 0.5;
      c.z += cos(a) * 0.5;
    }
    return { c, s: j.length > 1 ? 0.78 : 1 };
  }
  function arruma(t = 0.35) {
    return Promise.all(
      peoes.map((p, i) => {
        const { c, s } = vaga(i),
          a = p.o.position.clone(),
          r = p.o.rotation.y,
          s0 = p.o.scale.x,
          alvo = atan2(c.x, c.z) + 0.35;
        const d = atan2(sin(alvo - r), cos(alvo - r));
        if (!t) {
          p.o.position.copy(c);
          p.o.rotation.y = alvo;
          p.o.scale.setScalar(s);
          return;
        }
        return tween(t, (k) => {
          p.o.position.lerpVectors(a, c, k);
          p.o.rotation.y = r + d * k;
          p.o.scale.setScalar(mix(s0, s, k));
        });
      }),
    );
  }
  async function pula(i, destino, passo = 0) {
    const p = peoes[i],
      a = p.o.position.clone(),
      b = casas[destino].pos,
      r = p.o.rotation.y,
      al = atan2(b.x - a.x, b.z - a.z),
      d = atan2(sin(al - r), cos(al - r)),
      s = p.o.scale.x;
    p.livre = 1;
    await tween(0.09, (k) => p.c.scale.set(1 + 0.18 * k, 1 - 0.24 * k, 1 + 0.18 * k));
    som.pulo(passo);
    await tween(
      0.3,
      (k) => {
        p.o.position.lerpVectors(a, b, k);
        p.o.position.y += sin(k * PI) * (1.05 + a.distanceTo(b) * 0.08);
        p.o.rotation.y = r + d * min(1, k * 2);
        p.o.scale.setScalar(mix(s, 1, k));
        const e = sin(k * PI) * 0.16;
        p.c.scale.set(1 - e, 1 + e * 1.4, 1 - e);
      },
      E.lin,
    );
    p.casa = destino;
    const disco = casas[destino].obj,
      y = (disco.userData.y ??= disco.position.y);
    poeira(b, 6);
    tween(0.32, (k) => {
      const q = sin(k * PI) * 0.11;
      disco.position.y = y - q;
      p.o.position.y = b.y - q;
      const e = sin(k * PI) * 0.2 * (1 - k);
      p.c.scale.set(1 + e, 1 - e, 1 + e);
    });
    await wait(0.1);
    p.livre = 0;
  }
  async function teleporta(i, destino) {
    const p = peoes[i];
    p.livre = 1;
    faisca(p.o.position, '#ff9ad0', 24);
    await tween(0.4, (k) => {
      p.o.scale.setScalar(1 - k);
      p.c.rotation.y = k * 9;
    });
    p.casa = destino;
    p.o.position.copy(casas[destino].pos);
    faisca(p.o.position, '#ff9ad0', 24);
    await tween(
      0.45,
      (k) => {
        p.o.scale.setScalar(max(0.01, k));
        p.c.rotation.y = (1 - k) * 9;
      },
      E.back,
    );
    p.c.rotation.y = 0;
    p.livre = 0;
  }
  const festa = (i) => {
    const p = peoes[i];
    p.livre = 1;
    const y = p.o.position.y;
    return tween(
      0.9,
      (k) => {
        p.o.position.y = y + abs(sin(k * PI * 2)) * 0.7;
        p.c.rotation.y = k * PI * 2;
      },
      E.lin,
    ).then(() => {
      p.c.rotation.y = 0;
      p.livre = 0;
    });
  };
  const triste = (i) => {
    const p = peoes[i];
    p.livre = 1;
    return tween(
      0.9,
      (k) => {
        p.c.rotation.z = sin(k * 28) * 0.16 * (1 - k);
        const e = sin(k * PI) * 0.2;
        p.c.scale.set(1 + e, 1 - e, 1 + e);
      },
      E.lin,
    ).then(() => {
      p.c.rotation.z = 0;
      p.livre = 0;
    });
  };

  async function desliza(i, destino) {
    const p = peoes[i],
      de = p.casa,
      curva = cabos[de + '>' + destino],
      a = p.o.position.clone(),
      alvo = casas[destino].pos,
      v = V();
    p.livre = 1;
    const pend = 1.75, // o quanto o personagem fica abaixo do cabo
      t0 = 0.06,
      t1 = 0.9;
    curva.getPoint(t0, v);
    v.y -= pend;
    const ini = v.clone(),
      r = p.o.rotation.y,
      al = atan2(alvo.x - a.x, alvo.z - a.z),
      d = atan2(sin(al - r), cos(al - r));
    som.pulo(3);
    await tween(0.4, (k) => {
      p.o.position.lerpVectors(a, ini, k);
      p.o.position.y += sin(k * PI) * 0.5;
      p.o.rotation.y = r + d * k;
    });
    som.nota(420, 1.5, { ate: 1250, v: 0.09 });
    await tween(
      1.6,
      (k) => {
        curva.getPoint(mix(t0, t1, k), v);
        p.o.position.set(v.x, max(v.y - pend, alvo.y + 0.05), v.z);
        p.c.rotation.x = -0.35 * sin(k * PI);
        p.c.rotation.z = sin(k * 16) * 0.12;
      },
      (t) => t * t * (1.6 - 0.6 * t),
    );
    p.casa = destino;
    const b = p.o.position.clone();
    await tween(0.3, (k) => {
      p.o.position.lerpVectors(b, alvo, k);
      p.o.position.y += sin(k * PI) * 0.4;
      p.c.rotation.x = p.c.rotation.z = 0;
    });
    poeira(alvo, 10);
    p.livre = 0;
  }
  async function atira(i, destino) {
    const p = peoes[i],
      a = p.o.position.clone(),
      boca = canhao.localToWorld(V(0, 1.2, -0.55)),
      b = casas[destino].pos;
    p.livre = 1;
    som.pulo(2);
    await tween(0.55, (k) => {
      p.o.position.lerpVectors(a, boca, k);
      p.o.position.y += sin(k * PI) * 1.3;
      p.o.scale.setScalar(max(0.01, 1 - k * 0.75));
    });
    p.o.visible = false;
    for (let k = 0; k < 3; k++) {
      som.tique();
      await tween(0.28, (t) => canhao.scale.set(1 + 0.08 * sin(t * PI), 1 - 0.1 * sin(t * PI), 1 + 0.08 * sin(t * PI)));
    }
    p.o.visible = true;
    p.o.scale.setScalar(1);
    som.boom();
    treme = 0.4;
    jato(bola, boca, 26, (a, r) => ({
      v: V(cos(a) * r * 3, 2 + r * 4, sin(a) * r * 3),
      g: 1,
      arr: 1.5,
      vida: 1.1,
      s0: 0.35,
      s1: 0,
      cor: r < 0.4 ? '#ffb347' : '#e9e4ea',
    }));
    p.casa = destino;
    await tween(
      1.7,
      (k) => {
        p.o.position.lerpVectors(boca, b, k);
        p.o.position.y += sin(k * PI) * 8;
        p.c.rotation.x = k * PI * 6;
        treme = 0.4 * max(0, 1 - k * 4);
        if (rnd() < 0.5)
          bola.solta({ p: p.o.position.clone(), v: V(), g: 0, vida: 0.6, s0: 0.2, s1: 0, cor: '#f4f0ff' });
      },
      E.lin,
    );
    treme = 0;
    p.c.rotation.x = 0;
    poeira(b, 16);
    som.dado();
    await tween(0.35, (k) => {
      const e = sin(k * PI) * 0.3;
      p.c.scale.set(1 + e, 1 - e, 1 + e);
    });
    p.livre = 0;
  }
  async function afunda(i) {
    const p = peoes[i],
      y = p.o.position.y;
    p.livre = 1;
    jato(bola, p.o.position, 22, (a, r) => ({
      v: V(cos(a) * (1 + r), 1.5 + r * 2, sin(a) * (1 + r)),
      g: 6,
      vida: 0.9,
      s0: 0.17,
      s1: 0.02,
      cor: '#e8bd7c',
    }));
    await tween(
      1.3,
      (k) => {
        const e = min(1, k * 2.2) - max(0, k - 0.75) * 4;
        p.o.position.y = y - 0.62 * e;
        p.c.rotation.z = sin(k * 30) * 0.14 * (1 - k);
      },
      E.lin,
    );
    p.o.position.y = y;
    p.c.rotation.z = 0;
    p.livre = 0;
  }
  const respinga = (i) =>
    jato(bola, peoes[i].o.position, 46, (a, r) => ({
      v: V(cos(a) * (1 + r * 3), 3 + rnd() * 5, sin(a) * (1 + r * 3)),
      g: 9,
      vida: 1.1,
      s0: 0.24,
      s1: 0.03,
      cor: r < 0.5 ? '#ffffff' : '#6fe0f2',
    }));

  // setas que apontam as opções numa bifurcação, com a cor de cada botão
  const setas = new THREE.Group();
  S.add(setas);
  const gSeta = (() => {
    const f = new THREE.Shape(
      [
        [0, 0.62],
        [0.5, 0.02],
        [0.2, 0.02],
        [0.2, -0.5],
        [-0.2, -0.5],
        [-0.2, 0.02],
        [-0.5, 0.02],
      ].map((p) => new THREE.Vector2(...p)),
    );
    return new THREE.ExtrudeGeometry(f, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.04,
      bevelSegments: 2,
    }).rotateX(PI / 2);
  })();
  function apontaSaidas(i) {
    setas.clear();
    if (i < 0) return;
    for (const s of casas[i].saidas) {
      const a = casas[i].pos,
        b = casas[s.para].pos,
        d = V(b.x - a.x, 0, b.z - a.z).normalize(),
        o = malha(
          gSeta,
          new THREE.MeshLambertMaterial({
            color: s.cor || '#1593d2',
            emissive: s.cor || '#1593d2',
            emissiveIntensity: 0.35,
          }),
        );
      o.rotation.y = atan2(d.x, d.z);
      o.userData = { p: a.clone().addScaledVector(d, 1.35), d };
      o.position.copy(o.userData.p);
      setas.add(o);
    }
  }
  // aro que marca a casa tocada no mapa
  const aro = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.09, 10, 36).rotateX(PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  aro.visible = false;
  S.add(aro);
  function marca(i) {
    aro.visible = i >= 0;
    if (i >= 0) aro.position.copy(casas[i].pos);
  }

  // ---------- partículas ----------
  function Pool(g, mat, n) {
    const o = new THREE.InstancedMesh(g, mat, n);
    o.frustumCulled = false;
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) {
      o.setMatrixAt(i, z);
      o.setColorAt(i, new THREE.Color('#fff'));
    }
    S.add(o);
    const l = Array(n).fill(null);
    let k = 0;
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler();
    return {
      solta(a) {
        l[k] = { t: 0, vida: 1, g: 9, s0: 0.1, s1: 0, arr: 0, rot: rnd() * 6, vr: 5, ...a };
        o.setColorAt(k, new THREE.Color(a.cor || '#fff'));
        o.instanceColor.needsUpdate = true;
        k = (k + 1) % n;
      },
      passo(dt) {
        let mudou = 0;
        for (let i = 0; i < n; i++) {
          const a = l[i];
          if (!a) continue;
          mudou = 1;
          a.t += dt;
          if (a.t >= a.vida) {
            l[i] = null;
            o.setMatrixAt(i, z);
            continue;
          }
          a.v.y -= a.g * dt;
          a.v.multiplyScalar(max(0, 1 - a.arr * dt));
          a.p.addScaledVector(a.v, dt);
          const s = mix(a.s0, a.s1, (a.t / a.vida) ** (a.g ? 2 : 1));
          q.setFromEuler(e.set(a.rot + a.t * a.vr, a.rot * 2 + a.t * a.vr * 0.7, 0));
          m.compose(a.p, q, V(s, s, s));
          o.setMatrixAt(i, m);
        }
        if (mudou) o.instanceMatrix.needsUpdate = true;
      },
    };
  }
  const bola = Pool(ico, new THREE.MeshLambertMaterial({ emissive: 0x222222 }), 160),
    papel = Pool(new THREE.BoxGeometry(1, 0.08, 0.6), new THREE.MeshBasicMaterial(), 420),
    brilho = Pool(ico, new THREE.MeshBasicMaterial(), 260);
  const mOuro = new THREE.MeshStandardMaterial({
    color: 0xffc321,
    metalness: 0.35,
    roughness: 0.3,
    emissive: 0x8a5200,
    emissiveIntensity: 0.55,
  });
  const moeda = Pool(new THREE.CylinderGeometry(1, 1, 0.22, 18).rotateX(PI / 2), mOuro, 60);
  const jato = (pool, p, n, f) => {
    for (let i = 0; i < n; i++) pool.solta({ p: p.clone(), ...f(rnd() * 2 * PI, rnd()) });
  };
  const poeira = (p, n) =>
    jato(bola, p, n, (a, r) => ({
      v: V(cos(a) * 1.6, 0.7 + r, sin(a) * 1.6),
      g: 2,
      arr: 2,
      vida: 0.45,
      s0: 0.16,
      s1: 0,
      cor: '#fff3d6',
    }));
  const faisca = (p, cor, n = 18) =>
    jato(brilho, p.clone().setY(p.y + 0.6), n, (a, r) => ({
      v: V(cos(a) * (1 + r * 3), 2 + r * 3, sin(a) * (1 + r * 3)),
      g: 5,
      vida: 0.7 + r * 0.4,
      s0: 0.09,
      s1: 0,
      cor,
    }));
  const CC = ['#ff4f6d', '#ffd23f', '#2fb4ff', '#ffffff', '#7a4be0', '#19bf8f'];
  const confete = (p, n = 70) =>
    jato(papel, p.clone().setY(p.y + 1), n, (a, r) => ({
      v: V(cos(a) * (1 + r * 4), 5 + rnd() * 5, sin(a) * (1 + r * 4)),
      g: 6,
      arr: 1.1,
      vida: 2 + r,
      s0: 0.15,
      s1: 0.08,
      vr: 9,
      cor: CC[floor(rnd() * 6)],
    }));
  const fogos = (p) => {
    const c = CC[floor(rnd() * 6)];
    som.fogo();
    jato(brilho, p, 46, (a, r) => {
      const y = rnd() * 2 - 1,
        h = Math.sqrt(1 - y * y),
        f = 5.5 + r;
      return {
        v: V(cos(a) * h * f, y * f, sin(a) * h * f),
        g: 2.4,
        arr: 1.3,
        vida: 1.3 + r * 0.5,
        s0: 0.17,
        s1: 0,
        cor: r < 0.2 ? '#fff' : c,
      };
    });
  };
  async function moedas(i, n) {
    const p = peoes[i].o.position.clone();
    for (let k = 0; k < min(12, abs(n)); k++) {
      const a = rnd() * 6.3;
      if (n > 0) {
        moeda.solta({
          p: V(p.x + cos(a) * 0.35, p.y + 3.4 + k * 0.12, p.z + sin(a) * 0.35),
          v: V(0, -1, 0),
          g: 7,
          vida: 0.75,
          s0: 0.25,
          s1: 0.2,
          vr: 6,
        });
        som.moeda(k);
      } else {
        moeda.solta({
          p: p.clone().setY(p.y + 1),
          v: V(cos(a) * 2.6, 4.5 + rnd() * 2, sin(a) * 2.6),
          g: 10,
          vida: 1,
          s0: 0.24,
          s1: 0.1,
          vr: 9,
        });
        som.perde(k);
      }
      await wait(0.07);
    }
    await wait(0.35);
  }

  // ---------- troféu ----------
  const trof = new THREE.Group();
  {
    const pf = [
      [0, 0],
      [0.34, 0],
      [0.34, 0.1],
      [0.12, 0.18],
      [0.08, 0.4],
      [0.2, 0.52],
      [0.4, 0.72],
      [0.46, 1.12],
      [0.4, 1.12],
      [0.32, 0.78],
      [0, 0.66],
    ].map((p) => new THREE.Vector2(...p));
    const mo = mOuro.clone();
    mo.side = 2;
    trof.add(malha(new THREE.LatheGeometry(pf, 28), mo));
    for (const s of [-1, 1]) {
      const a = malha(new THREE.TorusGeometry(0.2, 0.05, 8, 18, PI), mo);
      a.position.set(s * 0.42, 0.9, 0);
      a.rotation.z = (-s * PI) / 2;
      trof.add(a);
    }
  }
  const facho = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.75, 9, 28, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: 2,
      blending: 2,
      vertexShader:
        'varying float y;void main(){y=position.y/9.+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(1.,.82,.3,(1.-y)*.3);}',
    }),
  );
  S.add(trof, facho);
  let trofI = -1,
    trofOk = 0;
  const poeTrofeu = (i) => {
    trofI = i;
    trofOk = 1;
    const p = casas[i].pos;
    trof.position.copy(p);
    facho.position.set(p.x, p.y + 4.4, p.z);
    trof.visible = facho.visible = true;
    trof.scale.setScalar(1);
  };
  async function chegaTrofeu(i) {
    poeTrofeu(i);
    trofOk = 0;
    const p = casas[i].pos;
    await tween(
      1.1,
      (k) => {
        trof.position.y = mix(p.y + 13, p.y + 1.6, k);
        trof.scale.setScalar(1);
      },
      E.quica,
    );
    confete(p, 40);
    trofOk = 1;
  }
  async function pegaTrofeu(i) {
    trofOk = 0;
    facho.visible = false;
    const a = trof.position.clone(),
      p = peoes[i].o.position;
    confete(p, 90);
    await tween(1, (k) => {
      trof.position.set(mix(a.x, p.x, k), mix(a.y, p.y + 2, k) + sin(k * PI), mix(a.z, p.z, k));
      trof.rotation.y += 0.3;
    });
    await Promise.all([festa(i), wait(0.9)]);
    await tween(0.35, (k) => trof.scale.setScalar(max(0.001, 1 - k)), E.in);
    trof.visible = false;
  }

  // ---------- dado ----------
  const gDado = (() => {
    const g = new THREE.BoxGeometry(1, 1, 1, 10, 10, 10),
      p = g.attributes.position,
      n = g.attributes.normal,
      r = 0.17;
    for (let i = 0; i < p.count; i++) {
      const v = V().fromBufferAttribute(p, i),
        q = v.clone().clampScalar(-0.5 + r, 0.5 - r),
        d = v.sub(q).normalize();
      q.addScaledVector(d, r);
      p.setXYZ(i, q.x, q.y, q.z);
      n.setXYZ(i, d.x, d.y, d.z);
    }
    return g;
  })();
  const PIP = {
    1: [[1, 1]],
    2: [
      [0, 0],
      [2, 2],
    ],
    3: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    4: [
      [0, 0],
      [0, 2],
      [2, 0],
      [2, 2],
    ],
    5: [
      [0, 0],
      [0, 2],
      [1, 1],
      [2, 0],
      [2, 2],
    ],
    6: [
      [0, 0],
      [0, 1],
      [0, 2],
      [2, 0],
      [2, 1],
      [2, 2],
    ],
  };
  const mDado = [3, 4, 1, 6, 2, 5].map((n) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#fffdf7';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = n == 1 ? '#ff4f6d' : '#24314a';
    for (const [x, y] of PIP[n]) {
      g.beginPath();
      g.arc(32 + x * 32, 32 + y * 32, n == 1 ? 19 : 12.5, 0, 7);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: t,
      roughness: 0.35,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: 0.15,
    });
  });
  const NORM = { 3: [1, 0, 0], 4: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1] };
  const dados = [0, 1].map(() => {
    const o = malha(gDado, mDado);
    o.visible = false;
    S.add(o);
    return o;
  });
  async function rolaDado(i, vals) {
    const p = peoes[i].o.position,
      f = V(p.x, 0, p.z).normalize(),
      l = V(f.z, 0, -f.x);
    await Promise.all(
      vals.map(async (n, k) => {
        const d = dados[k],
          x = vals.length > 1 ? (k - 0.5) * 1.5 : 0;
        const fim = p.clone().addScaledVector(f, 1.7).addScaledVector(l, x);
        fim.y = p.y + 0.5;
        const ini = fim
          .clone()
          .addScaledVector(f, 3.5)
          .addScaledVector(l, x * 1.5 + 2);
        ini.y += 4.5;
        const q = new THREE.Quaternion()
          .setFromAxisAngle(V(0, 1, 0), atan2(f.x, f.z) + 0.25 - k * 0.5)
          .multiply(new THREE.Quaternion().setFromUnitVectors(V(...NORM[n]), V(0, 1, 0)));
        const eixo = V(1, 0.6, -0.4).normalize(),
          g = new THREE.Quaternion();
        d.visible = true;
        d.scale.setScalar(1);
        let bt = 0;
        await tween(
          1.25 + k * 0.12,
          (t) => {
            const h = E.quica(t);
            d.position.lerpVectors(ini, fim, E.out(t));
            d.position.y = mix(ini.y, fim.y, h);
            const v = (1 - E.out(t)) * 16;
            d.quaternion.copy(q).premultiply(g.setFromAxisAngle(eixo, v));
            const b = t > 0.36 ? (t > 0.72 ? (t > 0.9 ? 3 : 2) : 1) : 0;
            if (b > bt) {
              bt = b;
              som.dado();
              poeira(d.position.clone().setY(fim.y - 0.4), 4);
            }
          },
          E.lin,
        );
      }),
    );
    await wait(0.35);
    vals.forEach((_, k) => {
      const d = dados[k],
        q = d.quaternion.clone(),
        y = d.position.y;
      faisca(d.position, '#ffd23f', 14);
      tween(0.45, (t) => {
        d.position.y = y + t * 0.8;
        d.scale.setScalar(1 + 0.25 * sin(t * PI));
      });
    });
    await wait(0.55);
    tween(0.3, (t) => dados.forEach((d) => d.scale.setScalar(max(0.001, 1 - t))), E.in).then(() =>
      dados.forEach((d) => (d.visible = false)),
    );
  }

  // ---------- vulcão ----------
  let treme = 0,
    lavaForca = 0;
  const bolas = [0, 1, 2].map(() => {
    const o = malha(ico, new THREE.MeshBasicMaterial({ color: 0xff7a22 }), 0);
    o.visible = false;
    S.add(o);
    return o;
  });
  async function erupcao(alvos) {
    foco.geral(0.5);
    await wait(1);
    som.vulcao();
    lavaForca = 1;
    treme = 0.35;
    await wait(1.1);
    const o = V(VULC.x, alt(VULC.x + 1.1, VULC.z) + 0.3, VULC.z);
    jato(bola, o, 60, (a, r) => ({
      v: V(cos(a) * r * 4, 6 + rnd() * 7, sin(a) * r * 4),
      g: 9,
      vida: 1.7,
      s0: 0.32,
      s1: 0.05,
      cor: rnd() < 0.5 ? '#ff7a22' : '#ffd04a',
    }));
    await Promise.all(
      alvos.map(async (n, k) => {
        const b = bolas[k],
          d = casas[n].pos;
        b.visible = true;
        b.scale.setScalar(0.45);
        await wait(k * 0.35);
        await tween(
          1.4,
          (t) => {
            b.position.lerpVectors(o, d, t);
            b.position.y = mix(o.y, d.y, t) + sin(t * PI) * 8;
            if (rnd() < 0.5)
              bola.solta({ p: b.position.clone(), v: V(), g: -1, vida: 0.6, s0: 0.25, s1: 0, cor: '#ffb347' });
          },
          E.lin,
        );
        b.visible = false;
        treme = 0.5;
        som.boom();
        setTipo(n, 'lava');
        faisca(d, '#ff8a2b', 30);
        poeira(d, 14);
      }),
    );
    await wait(0.9);
    lavaForca = 0;
    treme = 0;
  }

  // ---------- hora do dia ----------
  const HORA = [
    {
      topo: '#2a9df4',
      base: '#c9f3ff',
      raso: '#4fe3d6',
      fundo: '#1593d2',
      horiz: '#a5e4f7',
      esp: '#ffffff',
      astro: '#fff1b0',
      luz: 0xfff0cf,
      il: 2.9,
      ceu: 0xdff6ff,
      chao: 0x9dbb62,
      ih: 2.1,
      n: 0,
    },
    {
      topo: '#6a5ad0',
      base: '#ffb27a',
      raso: '#5fd3cf',
      fundo: '#4a6fc4',
      horiz: '#ffb691',
      esp: '#fff0dd',
      astro: '#ffcf70',
      luz: 0xffb070,
      il: 2.9,
      ceu: 0xffd9c4,
      chao: 0x9a7a5c,
      ih: 1.75,
      n: 0,
    },
    {
      topo: '#0c1445',
      base: '#3a4fa8',
      raso: '#2f9fbe',
      fundo: '#142a6e',
      horiz: '#3a4fa8',
      esp: '#cfe6ff',
      astro: '#eaf2ff',
      luz: 0xa9c2ff,
      il: 1.5,
      ceu: 0x7f95e8,
      chao: 0x2f4570,
      ih: 1.7,
      n: 1,
    },
  ];
  let hora = 0;
  const lc = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  function setHora(h) {
    hora = h;
    const i = min(1, floor(h)),
      t = h - i,
      a = HORA[i],
      b = HORA[i + 1],
      v = (k) => srgb(a[k]).lerp(srgb(b[k]), t);
    uCeu.topo.value = v('topo');
    uCeu.base.value = v('base');
    uCeu.astro.value = v('astro');
    uCeu.noite.value = mix(a.n, b.n, t);
    uMar.raso.value = v('raso');
    uMar.fundo.value = v('fundo');
    uMar.horiz.value = v('horiz');
    uMar.espuma.value = v('esp');
    sol.color = lc(a.luz, b.luz, t);
    sol.intensity = mix(a.il, b.il, t);
    hemi.color = lc(a.ceu, b.ceu, t);
    hemi.groundColor = lc(a.chao, b.chao, t);
    hemi.intensity = mix(a.ih, b.ih, t);
    S.fog.color = lc(a.horiz, b.horiz, t);
    mNuv.color = lc(a.base, b.base, t).lerp(new THREE.Color('#fff'), 0.55);
    mNuv.emissive = lc(a.base, b.base, t).multiplyScalar(0.3);
  }
  setHora(0);
  const mudaHora = (h) => {
    const a = hora;
    return a == h ? 0 : tween(2.2, (t) => setHora(mix(a, h, t)));
  };

  // ---------- câmera ----------
  const C = { az: 0.5, el: 0.62, d: 44, t: V(0, 0, 0) },
    G = { az: 0.5, el: 0.62, d: 44, t: V(0, 0, 0) };
  let giro = 0,
    segue = -1,
    larg = 1,
    altu = 1,
    livreMapa = 0;
  const asp = () => larg / altu,
    retr = () => asp() < 0.8;
  const azDe = (p) => atan2(p.x, p.z + 2); // de fora para dentro, em torno do vulcão
  const foco = {
    titulo() {
      segue = -1;
      giro = 0.07;
      G.el = 0.5;
      G.d = retr() ? 46 : 40;
      G.t.set(0, retr() ? -4.5 : 0, 0);
    },
    geral(el = 0.85) {
      segue = -1;
      giro = 0.05;
      G.el = el;
      G.d = clamp(15.5 / (Math.tan((cam.fov * PI) / 360) * asp()), 36, 60);
      G.t.set(0, 0.5, 0);
    },
    peao(i, perto = 0) {
      segue = i;
      giro = 0;
      G.el = perto ? 0.42 : 0.56;
      G.d = (perto ? 6.2 : 9.5) * (retr() ? 1.22 : 1);
    },
    casa(i) {
      segue = -1;
      giro = 0;
      const p = casas[i].pos;
      G.t.copy(p).setY(p.y + 1);
      G.az = azDe(p);
      G.el = 0.5;
      G.d = retr() ? 12 : 10;
    },
    // de cima, para ver as opções de uma bifurcação
    bifurca(i) {
      segue = i;
      giro = 0;
      G.el = 0.82;
      G.d = retr() ? 17 : 13;
    },
    // mapa livre: um dedo move, dois aproximam e giram
    livre(v) {
      livreMapa = v;
      if (!v) return marca(-1);
      foco.geral(1.02);
      giro = 0;
    },
    zoom(f) {
      G.d = clamp(G.d * f, 8, 66);
    },
    gira(a) {
      G.az += a;
    },
  };
  const dedos = new Map();
  let toque = null;
  const pinca = () => {
    const [a, b] = [...dedos.values()];
    return {
      d: hypot(a[0] - b[0], a[1] - b[1]) || 1,
      a: atan2(b[1] - a[1], b[0] - a[0]),
      x: (a[0] + b[0]) / 2,
      y: (a[1] + b[1]) / 2,
    };
  };
  function move(dx, dy) {
    const s = (2 * G.d * Math.tan((cam.fov * PI) / 360)) / altu,
      k = (dy * s) / max(0.45, sin(G.el));
    G.t.x -= cos(G.az) * dx * s + sin(G.az) * k;
    G.t.z -= -sin(G.az) * dx * s + cos(G.az) * k;
    const r = hypot(G.t.x, G.t.z);
    if (r > 17) {
      G.t.x *= 17 / r;
      G.t.z *= 17 / r;
    }
  }
  tela.addEventListener('pointerdown', (e) => {
    if (!livreMapa) return;
    tela.setPointerCapture?.(e.pointerId);
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
    toque = dedos.size == 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
  });
  tela.addEventListener('pointermove', (e) => {
    const p = dedos.get(e.pointerId);
    if (!p || !livreMapa) return;
    if (toque && hypot(e.clientX - toque.x, e.clientY - toque.y) > 9) toque = null;
    if (dedos.size == 1) {
      const dx = e.clientX - p[0],
        dy = e.clientY - p[1];
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (e.buttons == 2) {
        G.az -= dx * 0.008;
        G.el = clamp(G.el + dy * 0.005, 0.35, 1.45);
      } else if (!toque) move(dx, dy);
    } else if (dedos.size == 2) {
      const a = pinca();
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      const b = pinca();
      foco.zoom(a.d / b.d);
      G.az += atan2(sin(b.a - a.a), cos(b.a - a.a));
      move(b.x - a.x, b.y - a.y);
    }
  });
  const solta = (e) => {
    if (!dedos.delete(e.pointerId)) return;
    if (e.type == 'pointerup' && toque && livreMapa && performance.now() - toque.t < 500) {
      let m = -1,
        d = 34;
      const v = V();
      for (const c of casas) {
        v.copy(c.pos).project(cam);
        const k = hypot(((v.x + 1) / 2) * larg - toque.x, ((1 - v.y) / 2) * altu - toque.y);
        if (k < d) {
          d = k;
          m = c.i;
        }
      }
      marca(m);
      api.aoTocarCasa?.(m);
    }
    toque = null;
  };
  for (const t of ['pointerup', 'pointercancel']) tela.addEventListener(t, solta);
  tela.addEventListener('contextmenu', (e) => e.preventDefault());
  tela.addEventListener(
    'wheel',
    (e) => {
      if (!livreMapa) return;
      e.preventDefault();
      foco.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0018));
    },
    { passive: false },
  );
  function mede() {
    larg = innerWidth;
    altu = innerHeight;
    R.setSize(larg, altu, false);
    cam.aspect = larg / altu;
    cam.fov = retr() ? 52 : 42;
    cam.updateProjectionMatrix();
  }
  addEventListener('resize', mede);
  mede();

  // ---------- pódio na jangada ----------
  let podio = null;
  function montaPodio(ordem) {
    podio = new THREE.Group();
    const ps = [];
    for (let i = 0; i < 9; i++)
      ps.push(P(cil, i % 2 ? '#b87743' : '#c98a52', [-2.6 + i * 0.65, 0.1, 0], [PI / 2, 0, 0], [0.33, 4, 0.33]));
    const L = [
      [0, 1.5, '#ffc321'],
      [-1.75, 1, '#dfe7ee'],
      [1.75, 0.65, '#e39a5c'],
      [0, 0.05, '#ffffff'],
    ];
    ordem.forEach((_, k) => {
      if (k < 3) ps.push(P(cil, L[k][2], [L[k][0], 0.35 + L[k][1] / 2, -0.3], [0, 0, 0], [0.8, L[k][1], 0.8]));
    });
    podio.add(malha(junta(ps)));
    podio.position.set(0, 0.05, 20.5);
    S.add(podio);
    ordem.forEach((i, k) => {
      const p = peoes[i];
      p.fim = 1;
      podio.add(p.o);
      p.o.position.set(L[k][0], 0.38 + L[k][1], k == 3 ? 1.35 : -0.3);
      p.o.rotation.y = 0;
      p.o.scale.setScalar(1);
      p.pulo = k == 0 ? 1 : 0.25;
    });
    trof.visible = facho.visible = false;
    segue = -1;
    giro = 0;
    G.az = 0;
    G.el = 0.2;
    G.d = retr() ? 12.5 : 9.5;
    G.t.set(0, retr() ? 1.2 : 1.6, 20.5);
  }
  function limpaPodio() {
    if (podio) {
      S.remove(podio);
      podio = null;
    }
  }

  // ---------- laço ----------
  let folga = 0,
    desvio = 0,
    T = 0,
    ult = 0,
    fum = 0,
    pausa = false,
    vel = 1;
  function passo(dt) {
    T += dt;
    uMar.t.value = T;
    for (const w of [...tw]) {
      w.t += dt;
      const k = min(1, w.t / w.s);
      w.f(w.e(k));
      if (k >= 1) {
        tw.delete(w);
        w.ok();
      }
    }
    peoes.forEach((p) => {
      if (p.fim) {
        p.o.position.y += 0;
        p.c.position.y = abs(sin(T * 4 + p.fase)) * p.pulo * 0.8;
        return;
      }
      if (!p.livre) {
        const b = sin(T * 3.2 + p.fase) * 0.025;
        p.c.scale.set(1 - b, 1 + b, 1 - b);
      }
    });
    if (trofOk && trof.visible) {
      trof.position.y = casas[trofI].pos.y + 1.65 + sin(T * 2) * 0.16;
      trof.rotation.y = T * 1.5;
      if (rnd() < dt * 7) {
        const p = trof.position,
          a = rnd() * 6.3;
        brilho.solta({
          p: V(p.x + cos(a) * 0.6, p.y + rnd(), p.z + sin(a) * 0.6),
          v: V(0, 0.6, 0),
          g: 0,
          vida: 0.8,
          s0: 0.05,
          s1: 0,
          cor: '#fff0a8',
        });
      }
    }
    nuvens.forEach((n) => {
      const u = n.userData;
      u.a += u.v * dt;
      n.position.set(cos(u.a) * u.r, u.y, sin(u.a) * u.r);
      n.rotation.y = -u.a;
      // encolhe a nuvem que passaria na frente da câmera
      n.scale.setScalar(max(0.001, (u.s ??= n.scale.x) * ss(13, 24, n.position.distanceTo(cam.position))));
    });
    gaiv.forEach((g) => {
      const u = g.userData;
      u.a += dt * 0.28;
      g.position.set(cos(u.a) * u.r, u.y + sin(T + u.r) * 0.4, sin(u.a) * u.r);
      g.rotation.y = -u.a;
      u.asas.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * sin(T * 7 + u.r) * 0.5));
    });
    const ba = T * 0.045 + 1.2;
    barco.position.set(cos(ba) * 21, 0.05 + sin(T * 1.7) * 0.09, sin(ba) * 21);
    barco.rotation.set(sin(T * 1.3) * 0.05, -ba, sin(T * 1.6) * 0.07);
    lava.material.color.setHSL(0.06 + 0.025 * sin(T * 2.2), 1, 0.55 + 0.06 * sin(T * 3) + lavaForca * 0.12);
    fum += dt * (lavaForca ? 26 : 2.6);
    while (fum > 1) {
      fum--;
      bola.solta({
        p: V(VULC.x + rnd() * 0.8 - 0.4, alt(VULC.x + 1.1, VULC.z) + 0.1, VULC.z + rnd() * 0.8 - 0.4),
        v: V(0.35 + rnd() * 0.3, 1.3 + rnd() * 0.6 + lavaForca * 2, rnd() * 0.3),
        g: -0.05,
        vida: 2.6,
        s0: 0.3 + lavaForca * 0.3,
        s1: 0.75 * (lavaForca ? 1 : 0.0) + 0.02,
        cor: lavaForca ? '#7c6a72' : '#f2e9ee',
      });
    }
    if (hora > 1.2 && rnd() < dt * 14) {
      const a = rnd() * 6.3,
        r = 4 + rnd() * 9,
        x = cos(a) * r,
        z = sin(a) * r;
      brilho.solta({
        p: V(x, max(0.4, alt(x, z)) + 0.4 + rnd(), z),
        v: V(rnd() - 0.5, 0.25, rnd() - 0.5),
        g: 0,
        vida: 2.2,
        s0: 0.055,
        s1: 0,
        cor: '#e9ff8a',
      });
    }
    luzes.color.set(hora > 0.6 ? 0xffe07a : 0xfff6dc);
    bola.passo(dt);
    papel.passo(dt);
    brilho.passo(dt);
    moeda.passo(dt);
    if (podio) podio.position.y = 0.05 + sin(T * 1.5) * 0.07;
    if (segue >= 0 && peoes[segue]) {
      const p = peoes[segue].o.position;
      G.t.set(p.x, mix(G.t.y, casas[peoes[segue].casa].pos.y + (retr() ? 0.25 : 0.6), 0.2), p.z);
      G.az = azDe(p) + 0.12;
    }
    for (const o of setas.children)
      o.position
        .copy(o.userData.p)
        .addScaledVector(o.userData.d, 0.16 * sin(T * 6))
        .setY(o.userData.p.y + 0.55);
    if (aro.visible) aro.scale.setScalar(1 + 0.07 * sin(T * 6));
    G.az += giro * dt * (calmo ? 0.2 : 1);
    const k = 1 - Math.exp(-dt * (livreMapa ? 9 : 3.6));
    C.az += atan2(sin(G.az - C.az), cos(G.az - C.az)) * k;
    C.el = mix(C.el, G.el, k);
    C.d = mix(C.d, G.d, k);
    C.t.lerp(G.t, 1 - Math.exp(-dt * (livreMapa ? 14 : 5)));
    cam.position.set(
      C.t.x + C.d * cos(C.el) * sin(C.az),
      max(0.7, C.t.y + C.d * sin(C.el)),
      C.t.z + C.d * cos(C.el) * cos(C.az),
    );
    cam.lookAt(C.t);
    {
      const o = retr() ? max(0, folga - 230) * 0.62 : 0;
      desvio = mix(desvio, o, k);
      cam.setViewOffset(larg, altu, 0, desvio, larg, altu);
    }
    if (treme && !calmo) {
      cam.position.x += (rnd() - 0.5) * treme;
      cam.position.y += (rnd() - 0.5) * treme;
    }
  }
  // encolhe a palmeira que fica entre a câmera e quem está jogando
  const mp = new THREE.Matrix4(),
    qp = new THREE.Quaternion(),
    yp = V(0, 1, 0),
    ab = V();
  function abrePalmas(dt) {
    let mudou = 0;
    const perto = C.d < 20;
    ab.set(cam.position.x - C.t.x, 0, cam.position.z - C.t.z);
    const L = ab.length();
    ab.normalize();
    lp.forEach((l, i) => {
      let alvo = livreMapa ? 0.4 : 1;
      if (perto) {
        const x = l.p[0] - C.t.x,
          z = l.p[2] - C.t.z,
          u = x * ab.x + z * ab.z,
          w = abs(x * ab.z - z * ab.x);
        if (u > -0.6 && u < L + 2 && w < 3.1 && !livreMapa) alvo = 0;
      }
      if (abs(alvo - l.k) < 0.004) return;
      mudou = 1;
      l.k = mix(l.k, alvo, min(1, dt * 7));
      const e = max(0.001, l.s * l.k);
      mp.compose(V(...l.p), qp.setFromAxisAngle(yp, l.r), V(e, e, e));
      palmas.setMatrixAt(i, mp);
    });
    if (mudou) palmas.instanceMatrix.needsUpdate = true;
  }
  function laco(t) {
    requestAnimationFrame(laco);
    const dt = min(0.05, (t - ult) / 1000 || 0);
    ult = t;
    if (pausa) return;
    const n = Math.ceil(vel);
    for (let i = 0; i < n; i++) passo((dt * vel) / n);
    abrePalmas(dt);
    R.render(S, cam);
    api.quadro?.();
  }
  const tela2 = (i, dy = 1.9) => {
    const v = peoes[i].o.position.clone();
    v.y += dy;
    v.project(cam);
    return [((v.x + 1) / 2) * larg, ((1 - v.y) / 2) * altu];
  };
  const snap = () => {
    C.az = G.az;
    C.el = G.el;
    C.d = G.d;
    C.t.copy(G.t);
  };
  // devolve o cenário ao estado neutro quando a partida é abandonada no meio
  function reinicia() {
    tw.clear();
    treme = 0;
    lavaForca = 0;
    folga = 0;
    livreMapa = 0;
    dedos.clear();
    marca(-1);
    apontaSaidas(-1);
    canhao.scale.setScalar(1);
    for (const o of [...dados, ...bolas]) o.visible = false;
    for (const c of casas) if (c.obj.userData.y !== undefined) c.obj.position.y = c.obj.userData.y;
    limpaPodio();
    escondeTrofeu();
  }
  function escondeTrofeu() {
    trofOk = 0;
    trof.visible = facho.visible = false;
  }
  function graficos(g) {
    const leve = g == 'leve';
    R.setPixelRatio(leve ? 1 : min(devicePixelRatio || 1, 2));
    sol.castShadow = !leve;
    mede();
  }
  const api = {
    reinicia,
    escondeTrofeu,
    set graficos(g) {
      graficos(g);
    },
    get pausado() {
      return pausa;
    },
    casas,
    cam,
    get camera() {
      return { x: G.t.x, z: G.t.z, d: G.d, az: G.az };
    },
    N,
    LUGAR_TROFEU,
    COR,
    tween,
    wait,
    foco,
    criaPeoes,
    arruma,
    pula,
    teleporta,
    desliza,
    atira,
    afunda,
    respinga,
    apontaSaidas,
    festa,
    triste,
    moedas,
    confete,
    faisca,
    fogos,
    poeTrofeu,
    chegaTrofeu,
    pegaTrofeu,
    rolaDado,
    erupcao,
    setTipo,
    mudaHora,
    setHora,
    montaPodio,
    limpaPodio,
    retrato,
    tela2,
    snap,
    V,
    get peoes() {
      return peoes;
    },
    get trofeu() {
      return trofI;
    },
    set pausa(v) {
      pausa = v;
    },
    set vel(v) {
      vel = v;
    },
    set folga(v) {
      folga = v;
    },
    liga() {
      requestAnimationFrame(laco);
    },
  };
  return api;
})();
