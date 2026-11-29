// Túnel de luz de la tienda Lumbrera: «lumbrera a mi camino» (Salmo 119:105).
// Vive en la misma escena 3D que la sudadera (motor-3d) y avanza con el scroll.
import * as THREE from 'three';

const AMBAR = 0xF2C46B, LILA = 0x8E86D8, LILA_OSC = 0x4F4698, NOCHE = 0x1B1640;
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

function montar(api) {
  const { escena } = api;
  const movil = innerWidth < 760;
  const R = 5, Z0 = -84, Z1 = 2, LARGO = Z1 - Z0;
  const N_ANILLOS = movil ? 22 : 30, N_RAYOS = movil ? 14 : 20, N_HACES = movil ? 5 : 8;

  escena.fog = new THREE.Fog(NOCHE, 13, 72);
  const grupo = new THREE.Group(); grupo.name = 'tunel'; grupo.renderOrder = -1;
  escena.add(grupo);

  const mats = [];
  const mat = (color, opacidad) => { const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: opacidad, fog: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.userData.base = opacidad; mats.push(m); return m; };

  // Anillos (se mueven hacia la cámara y vuelven al fondo)
  const circulo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 129 }, (_, i) => { const a = i / 128 * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0); }));
  const anillos = Array.from({ length: N_ANILLOS }, (_, i) => {
    const l = new THREE.Line(circulo, mat(i % 3 === 0 ? AMBAR : LILA, i % 3 === 0 ? 0.55 : 0.32));
    l.userData.base = Z0 + i * LARGO / N_ANILLOS; grupo.add(l); return l;
  });

  // Rayos a lo largo del túnel
  const pos = [];
  for (let i = 0; i < N_RAYOS; i++) { const a = i / N_RAYOS * Math.PI * 2; pos.push(Math.cos(a) * R, Math.sin(a) * R, Z0, Math.cos(a) * R, Math.sin(a) * R, Z1); }
  const rayos = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), mat(LILA_OSC, 0.45));
  grupo.add(rayos);

  // Haces de luz que viajan por las paredes
  const haces = Array.from({ length: N_HACES }, (_, i) => {
    const a = (i / N_HACES) * Math.PI * 2 + 0.3, r = R * 0.97;
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0), new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -5)]);
    const l = new THREE.Line(g, mat(i % 2 ? AMBAR : 0xffffff, 0.85));
    l.userData.base = Z0 + (i * 37 % N_HACES) / N_HACES * LARGO; l.userData.vel = 1 + (i % 3) * 0.35; grupo.add(l); return l;
  });

  // La luz al final del camino
  const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 256;
  const x = lienzo.getContext('2d'), gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.25, 'rgba(242,196,107,.55)'); gr.addColorStop(1, 'rgba(242,196,107,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const luz = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(lienzo), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.55 }));
  luz.position.set(0, 0, -60); luz.scale.set(26, 26, 1); grupo.add(luz);

  const envolver = z => ((z - Z0) % LARGO + LARGO) % LARGO + Z0;
  api.antesDeDibujar = ({ t, progreso, camara }) => {
    const tt = reducido ? 0 : t;
    const avance = progreso * 70 + tt * 0.9;
    const limite = camara.position.z - 1.5; // nada pasa por delante de la cámara
    for (const a of anillos) {
      let z = envolver(a.userData.base + avance);
      if (z > limite) z -= LARGO;
      a.position.z = z;
    }
    for (const h of haces) h.position.z = envolver(h.userData.base + avance * 1.6 + tt * 5 * h.userData.vel);
    grupo.rotation.z = progreso * Math.PI * 0.7 + tt * 0.025;
    // Más luz al entrar (hero) y al llegar al final del camino (cierre); discreto en medio, para no tapar la ropa
    const brillo = 0.75 + 1.1 * Math.exp(-progreso * 9) + 1.0 * Math.exp(-(1 - progreso) * 9);
    for (const m of mats) m.opacity = Math.min(m.userData.base * brillo, 1);
    luz.material.opacity = Math.min((0.4 + 0.15 * Math.sin(tt * 0.8) * (reducido ? 0 : 1)) * brillo, 1);
  };
}

const esperar = setInterval(() => {
  const api = window.motor3d;
  if (api && api.escena) { clearInterval(esperar); montar(api); }
  else if (api && api.modo && api.modo !== '3d') clearInterval(esperar); // sin 3D, sin túnel
}, 100);
setTimeout(() => clearInterval(esperar), 20000);
