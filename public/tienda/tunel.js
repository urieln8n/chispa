// Túnel de luz de la tienda Lumbrera: «lumbrera a mi camino» (Salmo 119:105).
// Vive en la misma escena 3D que la sudadera (motor-3d) y reacciona al scroll:
// anillos de luz, haces de velocidad que se alargan al bajar rápido, llamas flotando, un pulso que recorre el camino
// y versículos que salen del fondo.
import * as THREE from 'three';

const AMBAR = new THREE.Color(0xF2C46B), LILA = new THREE.Color(0x9A90E8), BLANCO = new THREE.Color(0xFFF3D6), NOCHE = 0x1B1640;
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

function textura(dibujar, n = 128) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  dibujar(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const brilloRedondo = textura((x, n) => {
  const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(255,245,220,1)'); g.addColorStop(0.2, 'rgba(242,196,107,.7)'); g.addColorStop(1, 'rgba(242,196,107,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
}, 256);
const llama = textura((x, n) => {
  const g = x.createRadialGradient(n / 2, n * 0.62, 0, n / 2, n * 0.62, n * 0.45);
  g.addColorStop(0, 'rgba(242,196,107,.55)'); g.addColorStop(1, 'rgba(242,196,107,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  const f = new Path2D(); const s = n / 32;
  f.moveTo(16 * s, 5 * s); f.bezierCurveTo(21 * s, 11 * s, 23 * s, 15 * s, 23 * s, 19 * s); f.bezierCurveTo(23 * s, 23 * s, 20 * s, 26 * s, 16 * s, 26 * s);
  f.bezierCurveTo(12 * s, 26 * s, 9 * s, 23 * s, 9 * s, 19 * s); f.bezierCurveTo(9 * s, 15 * s, 11 * s, 11 * s, 16 * s, 5 * s);
  const gf = x.createLinearGradient(0, 5 * s, 0, 26 * s); gf.addColorStop(0, '#FFF6DD'); gf.addColorStop(0.5, '#F2C46B'); gf.addColorStop(1, '#E08A2E');
  x.fillStyle = gf; x.fill(f);
});

// Versículos que salen del fondo del túnel (Reina-Valera 1909, dominio público)
const VERSICULOS = [
  ['Lámpara es a mis pies tu palabra, y lumbrera a mi camino.', 'Salmos 119:105'],
  ['Vosotros sois la luz del mundo.', 'Mateo 5:14'],
  ['Yo soy la luz del mundo.', 'Juan 8:12'],
  ['Andad como hijos de luz.', 'Efesios 5:8'],
  ['Y la luz en las tinieblas resplandece.', 'Juan 1:5'],
];
function crearVersiculo() {
  // Lienzo cuadrado: el versículo va escrito en arco por la parte de arriba de un círculo y la cita debajo, en un arco interior
  const N = 2048, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const RADIO = N * 0.42;   // radio del texto en el lienzo
  const enArco = (texto, radio, tam, fuente, espacio = 0) => {
    x.font = `${fuente.replace('{t}', tam)}`;
    const anchos = [...texto].map((ch) => x.measureText(ch).width + espacio);
    const total = anchos.reduce((a, b) => a + b, 0);
    let ang = -Math.PI / 2 - total / radio / 2;
    for (let i = 0; i < anchos.length; i++) {
      const a = ang + anchos[i] / 2 / radio;
      x.save(); x.translate(N / 2 + Math.cos(a) * radio, N / 2 + Math.sin(a) * radio); x.rotate(a + Math.PI / 2);
      x.fillText(texto[i], 0, 0); x.restore();
      ang += anchos[i] / radio;
    }
    return total / radio;   // ángulo ocupado
  };
  const pintar = ([texto, ref]) => {
    x.clearRect(0, 0, N, N);
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const frase = `«${texto}»`, fuente = 'italic 500 {t}px Fraunces, Georgia, serif';
    // tamaño para que el arco no pase de ~200°
    let tam = 150; x.font = fuente.replace('{t}', tam);
    const ancho = x.measureText(frase).width, max = RADIO * Math.PI * 1.1;
    if (ancho > max) tam = Math.floor(tam * max / ancho);
    const g = x.createLinearGradient(0, N / 2 - RADIO - tam, 0, N / 2); g.addColorStop(0, '#FFF6DD'); g.addColorStop(1, '#F2C46B');
    x.shadowColor = 'rgba(242,196,107,.9)'; x.shadowBlur = 34; x.fillStyle = g;
    enArco(frase, RADIO, tam, fuente);
    x.shadowBlur = 16; x.shadowColor = 'rgba(185,178,217,.8)'; x.fillStyle = '#D9D3F2';
    enArco(`${ref.toUpperCase()} · REINA-VALERA 1909`, RADIO - tam * 0.95, 56, '{t}px Anton, Impact, sans-serif', 9);
    tex.needsUpdate = true;
  };
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  malla.renderOrder = 20; malla.frustumCulled = false; malla.name = 'versiculo';
  return { malla, pintar, radioRel: RADIO / N };   // radio del texto en fracción del lado del plano
}

function montar(api) {
  const { escena } = api;
  const movil = innerWidth < 760;
  const R = 5, Z0 = -90, Z1 = 3, LARGO = Z1 - Z0;
  const N_ANILLOS = movil ? 16 : 24, N_HACES = movil ? 160 : 320, N_LLAMAS = movil ? 14 : 26;

  escena.fog = new THREE.Fog(NOCHE, 12, 78);
  const grupo = new THREE.Group(); grupo.name = 'tunel'; escena.add(grupo);
  const aditivo = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true };

  // 1 · Anillos de luz: núcleo fino y brillante + halo ancho y suave
  const geoNucleo = new THREE.TorusGeometry(R, 0.022, 6, 128), geoHalo = new THREE.TorusGeometry(R, 0.16, 6, 96);
  const anillos = Array.from({ length: N_ANILLOS }, (_, i) => {
    const color = i % 3 === 0 ? AMBAR : LILA;
    const nucleo = new THREE.Mesh(geoNucleo, new THREE.MeshBasicMaterial({ color, opacity: 0.9, ...aditivo }));
    const halo = new THREE.Mesh(geoHalo, new THREE.MeshBasicMaterial({ color, opacity: 0.12, ...aditivo }));
    const g = new THREE.Group(); g.add(nucleo, halo);
    g.userData = { base: Z0 + i * LARGO / N_ANILLOS, nucleo, halo, ambar: i % 3 === 0 };
    grupo.add(g); return g;
  });

  // 2 · Haces de velocidad (warp): segmentos que vuelan hacia la cámara; se alargan con la velocidad del scroll
  const posH = new Float32Array(N_HACES * 6), colH = new Float32Array(N_HACES * 6);
  const haces = Array.from({ length: N_HACES }, (_, i) => {
    const a = Math.random() * Math.PI * 2, r = 1.9 + Math.random() * (R - 2.2);
    const c = Math.random() < 0.35 ? AMBAR : (Math.random() < 0.5 ? LILA : BLANCO);
    colH.set([c.r, c.g, c.b, c.r * 0.1, c.g * 0.1, c.b * 0.1], i * 6);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, z: Z0 + Math.random() * LARGO, v: 0.6 + Math.random() * 0.8 };
  });
  const geoH = new THREE.BufferGeometry();
  geoH.setAttribute('position', new THREE.BufferAttribute(posH, 3).setUsage(THREE.DynamicDrawUsage));
  geoH.setAttribute('color', new THREE.BufferAttribute(colH, 3));
  const lineasH = new THREE.LineSegments(geoH, new THREE.LineBasicMaterial({ vertexColors: true, opacity: 0.75, ...aditivo }));
  lineasH.frustumCulled = false; grupo.add(lineasH);

  // 3 · Llamas flotando junto a las paredes (la lámpara de Lumbrera)
  const llamas = Array.from({ length: N_LLAMAS }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: llama, ...aditivo, opacity: 0.9 }));
    const a = (i / N_LLAMAS) * Math.PI * 2 * 3.3, r = R * (0.72 + 0.18 * Math.random());
    s.userData = { a, r, base: Z0 + Math.random() * LARGO, fase: Math.random() * 6, tam: 0.35 + Math.random() * 0.35 };
    grupo.add(s); return s;
  });

  // 4 · La luz al final del camino
  const luz = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilloRedondo, ...aditivo, fog: false, opacity: 0.6 }));
  luz.position.set(0, 0, -70); luz.scale.set(30, 30, 1); grupo.add(luz);

  // 5 · Versículo que sale del fondo, se queda un momento y pasa de largo
  const vers = crearVersiculo(); escena.add(vers.malla);
  let versActual = -1;
  const CICLO = 10;
  Promise.all([document.fonts.load('italic 500 64px Fraunces'), document.fonts.load('64px Anton')]).catch(() => {}).then(() => { versActual = -1; });

  // Ratón: el túnel se inclina un poco hacia donde miras
  const raton = { x: 0, y: 0, ox: 0, oy: 0 };
  addEventListener('pointermove', (e) => { raton.x = e.clientX / innerWidth - 0.5; raton.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  const envolver = (z) => ((z - Z0) % LARGO + LARGO) % LARGO + Z0;
  let progAnt = 0, vel = 0, recorrido = 0, pulso = -10;

  api.antesDeDibujar = ({ t, dt, progreso, camara }) => {
    dt = Math.min(dt || 0.016, 0.05);
    const tt = reducido ? 0 : t;
    // Velocidad del scroll suavizada (0 = quieto; ~1 = bajando rápido)
    const dp = progreso - progAnt; progAnt = progreso;
    vel += (Math.min(Math.abs(dp) / Math.max(dt, 0.001) * 6, 3) - vel) * 0.08;
    if (reducido) vel = 0;
    recorrido += dt * (1.2 + vel * 26);
    const avance = progreso * 60 + recorrido;
    const limite = camara.position.z - 1.2;

    // Brillo general: fuerte al entrar y al final, discreto en medio (para no tapar la ropa) y sube al hacer scroll
    const brillo = Math.min(0.55 + 1.0 * Math.exp(-progreso * 9) + 0.9 * Math.exp(-(1 - progreso) * 9) + vel * 0.5, 1.6);

    // Pulso: una onda de luz recorre el túnel cada pocos segundos (y al empezar a bajar)
    if (!reducido && (tt - pulso > 4.5 || (vel > 0.8 && tt - pulso > 1.5))) pulso = tt;
    const frente = Z0 + ((tt - pulso) / 1.6) * LARGO;

    for (const g of anillos) {
      let z = envolver(g.userData.base + avance * 0.6);
      if (z > limite) z -= LARGO;
      g.position.z = z;
      const onda = Math.exp(-((z - frente) ** 2) / 18);
      g.userData.nucleo.material.opacity = Math.min((g.userData.ambar ? 0.75 : 0.45) * brillo + onda * 0.9, 1);
      g.userData.halo.material.opacity = Math.min(0.08 * brillo + onda * 0.35, 0.6);
      const k = 1 + onda * 0.06; g.scale.set(k, k, 1);
    }

    const largoH = 0.25 + vel * 5;
    for (let i = 0; i < haces.length; i++) {
      const h = haces[i];
      h.z += dt * h.v * (6 + vel * 70) * (reducido ? 0 : 1);
      if (h.z > limite) h.z -= LARGO;
      posH.set([h.x, h.y, h.z, h.x, h.y, h.z - largoH * h.v], i * 6);
    }
    geoH.attributes.position.needsUpdate = true;
    lineasH.material.opacity = Math.min(0.25 + vel * 0.5 + 0.35 * (brillo - 0.55), 0.95);

    for (const s of llamas) {
      const u = s.userData;
      let z = envolver(u.base + avance * 0.45);
      if (z > limite) z -= LARGO;
      const a = u.a + tt * 0.08;
      s.position.set(Math.cos(a) * u.r, Math.sin(a) * u.r + Math.sin(tt * 1.3 + u.fase) * 0.12, z);
      const parpadeo = 0.85 + 0.15 * Math.sin(tt * 9 + u.fase * 3);
      s.scale.set(u.tam * parpadeo, u.tam * 1.25 * parpadeo, 1);
      s.material.opacity = Math.min(0.9 * brillo, 1);
    }

    // Versículo en arco alrededor de la sudadera: emerge del fondo, la rodea un momento y pasa hacia la cámara
    {
      const reloj = reducido ? CICLO * 0.5 : tt + 2.5;
      const n = Math.floor(reloj / CICLO) % VERSICULOS.length, u = (reloj % CICLO) / CICLO;
      if (n !== versActual) { versActual = n; vers.pintar(VERSICULOS[n]); }
      // Centro: la sudadera si se ve; si no, el centro de la pantalla
      const est = api.objetos && api.objetos.estrella;
      let visible = !!est; if (est) est.traverseAncestors((a) => { if (!a.visible) visible = false; });
      camara.updateMatrixWorld();
      const cam = camara.position, dirC = new THREE.Vector3(0, 0, -1).applyQuaternion(camara.quaternion);
      let haciaCentro = dirC.clone(), radioPant = 0.36;   // radio del arco en fracción de la media altura de pantalla
      if (visible) {
        const p = est.getWorldPosition(new THREE.Vector3());
        haciaCentro = p.clone().sub(cam).normalize();
        const s3 = est.getWorldScale(new THREE.Vector3()), dist = Math.max(p.distanceTo(cam), 0.5);
        if (!est.userData.radioLocal) { const b = new THREE.Box3().setFromObject(est); const r = b.getSize(new THREE.Vector3()); est.userData.radioLocal = Math.max(r.x, r.y) / 2 / Math.max(s3.x, 1e-3); }
        const tanM0 = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
        radioPant = Math.min(est.userData.radioLocal * s3.x / (dist * tanM0) * 1.33, movil ? 0.72 : 0.66);
      }
      const dH = 16;
      let d, op;
      if (u < 0.3) { const e = 1 - (1 - u / 0.3) ** 3; d = 90 + (dH + 2 - 90) * e; op = Math.min(u / 0.1, 1); }
      else if (u < 0.74) { d = dH + 2 - 2 * ((u - 0.3) / 0.44); op = 1; }
      else if (u < 0.88) { const e = ((u - 0.74) / 0.14) ** 2; d = dH - (dH - 3) * e; op = 1 - e; }
      else { d = 90; op = 0; }
      const tanM = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
      const radioMundo = radioPant * dH * tanM;          // fijo en el mundo: se ve pequeño al fondo y crece al acercarse
      const lado = radioMundo / vers.radioRel;
      vers.malla.position.copy(cam).addScaledVector(haciaCentro, d / Math.max(haciaCentro.dot(dirC), 0.3));
      vers.malla.quaternion.copy(camara.quaternion);
      vers.malla.scale.set(lado, lado, 1);
      // Sin sudadera en pantalla (secciones de fotos o texto) el versículo se apaga suavemente
      vers.visible3d = (vers.visible3d ?? 1) + ((visible ? 1 : 0) - (vers.visible3d ?? 1)) * 0.08;
      vers.malla.material.opacity = op * vers.visible3d * Math.min(0.6 + 0.4 * brillo, 1);
    }

    raton.ox += (raton.x - raton.ox) * 0.04; raton.oy += (raton.y - raton.oy) * 0.04;
    grupo.rotation.set(raton.oy * 0.12, -raton.ox * 0.16, progreso * Math.PI * 0.8 + tt * 0.03);
    luz.material.opacity = Math.min((0.45 + 0.12 * Math.sin(tt * 0.8)) * brillo, 1);
    const kl = 30 + 8 * Math.exp(-(1 - progreso) * 7); luz.scale.set(kl, kl, 1);
  };
}

const esperar = setInterval(() => {
  const api = window.motor3d;
  if (api && api.escena) { clearInterval(esperar); montar(api); }
  else if (api && api.modo && api.modo !== '3d') clearInterval(esperar); // sin 3D, sin túnel
}, 100);
setTimeout(() => clearInterval(esperar), 20000);
