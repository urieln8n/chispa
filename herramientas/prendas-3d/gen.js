// Genera sudadera.glb y camiseta.glb (prendas "infladas" con la frase impresa) + póster y vistas de control
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Delaunay } from 'd3-delaunay';

let INK = '#2B2A2E', AMBAR = '#E2B04A', PAPEL = '#F3EDE2', VERSO = '#7A5C45', CIRCULO = '#2B2A2E', LLAMA = '#E2B04A';
const U = (px, py) => [(px - 100) / 100, (110 - py) / 100]; // px de una caja de 200 -> unidades

// ---------- contorno ----------
function contorno(mitadIzq, n = 520) {
  // mitadIzq: de cuello-centro a bajo-centro por la izquierda; se refleja
  const der = mitadIzq.slice(1, -1).reverse().map(([x, y]) => [200 - x, y]);
  const todos = [...mitadIzq, ...der].map(([x, y]) => new THREE.Vector3(...U(x, y), 0));
  const curva = new THREE.CatmullRomCurve3(todos, true, 'centripetal', 0.5);
  return curva.getSpacedPoints(n).slice(0, -1).map((v) => [v.x, v.y]);
}
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay; const l = dx * dx + dy * dy || 1e-9;
  let t = ((px - ax) * dx + (py - ay) * dy) / l; t = Math.max(0, Math.min(1, t));
  const x = ax + t * dx - px, y = ay + t * dy - py; return Math.sqrt(x * x + y * y);
}
function dist(p, poly) { let m = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const d = distSeg(p[0], p[1], poly[j][0], poly[j][1], poly[i][0], poly[i][1]); if (d < m) m = d; } return m; }
function dentro(p, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; }
function remuestrear(poly, s) {
  const out = []; let acum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (acum <= l) { const t = acum / l; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); acum += s; }
    acum -= l;
  }
  return out;
}

// ---------- superficie inflada ----------
// zf(x,y,d) -> altura (>=0) ; colf(x,y,lado) -> [r,g,b]
function inflar(poly, { s = 0.024, zf, colf, dosCaras = true, base = null }) {
  const borde = remuestrear(poly, s);
  const pts = [...borde];
  const nb = borde.length;
  const caja = poly.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e9, 1e9, -1e9, -1e9]);
  const h = s * Math.sqrt(3) / 2;
  for (let fy = 0, y = caja[1]; y <= caja[3]; y += h, fy++) {
    for (let x = caja[0] + (fy % 2 ? s / 2 : 0); x <= caja[2]; x += s) {
      const p = [x, y]; if (!dentro(p, poly)) continue;
      const d = dist(p, poly); if (d < s * 0.55) continue; p.d = d; pts.push(p);
    }
  }
  borde.forEach((p) => (p.d = 0));
  const del = Delaunay.from(pts);
  const tri = [];
  for (let i = 0; i < del.triangles.length; i += 3) {
    let a = del.triangles[i], b = del.triangles[i + 1], c = del.triangles[i + 2];
    const cx = (pts[a][0] + pts[b][0] + pts[c][0]) / 3, cy = (pts[a][1] + pts[b][1] + pts[c][1]) / 3;
    if (!dentro([cx, cy], poly)) continue;
    const ar = (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[c][0] - pts[a][0]) * (pts[b][1] - pts[a][1]);
    if (ar < 0) [b, c] = [c, b];
    tri.push(a, b, c);
  }
  const pos = [], col = [], uv = [], idx = [];
  const ni = pts.length - nb;
  const push = (p, lado) => {
    const z0 = base ? base(p[0], p[1]) : 0;
    const z = (p.d === 0 ? 0 : zf(p[0], p[1], p.d)) * lado + z0;
    pos.push(p[0], p[1], z); col.push(...(colf ? colf(p[0], p[1], lado) : [1, 1, 1])); uv.push(p[0] * 5, p[1] * 5);
  };
  pts.forEach((p, i) => push(p, 1));                       // 0..n-1: borde (z=0) + delante
  if (dosCaras) for (let i = nb; i < pts.length; i++) push(pts[i], -1); // detrás
  const atras = (i) => (i < nb ? i : pts.length + (i - nb));
  for (let i = 0; i < tri.length; i += 3) {
    idx.push(tri[i], tri[i + 1], tri[i + 2]);
    if (dosCaras) idx.push(atras(tri[i]), atras(tri[i + 2]), atras(tri[i + 1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function perfil(d, D, H) { const t = Math.min(d / D, 1); return H * Math.sqrt(1 - (1 - t) * (1 - t)); }
function ruido(x, y) { return Math.sin(9.1 * x + 2.3 * y) * Math.sin(6.7 * y - 1.1 * x) + 0.5 * Math.sin(17 * x - 13 * y + 1.7); }

// ---------- texturas ----------
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function textura(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = true; return t; }

function punto() {  // mapa de normales de punto de jersey (repetible)
  const N = 256, c = lienzo(N, N), x = c.getContext('2d'), img = x.createImageData(N, N);
  const azar = new Float32Array(N * N).map((_, i) => Math.sin(i * 12.9898 + 78.233) * 43758.5453 % 1);
  const alt = (u, v) => { const k = 24; const col = Math.abs(Math.sin(Math.PI * u * k)); const fila = 0.55 + 0.45 * Math.sin(2 * Math.PI * (v * k * 1.4 + (Math.floor(u * k) % 2) * 0.5)); const ii = ((Math.floor(v * N) % N + N) % N) * N + ((Math.floor(u * N) % N + N) % N); return col * fila + 0.18 * azar[ii]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, e = 1 / N;
    const dx = (alt(u + e, v) - alt(u - e, v)) * 2, dy = (alt(u, v + e) - alt(u, v - e)) * 2;
    const n = new THREE.Vector3(-dx, -dy, 1).normalize();
    const k = (j * N + i) * 4; img.data[k] = (n.x * 0.5 + 0.5) * 255; img.data[k + 1] = (n.y * 0.5 + 0.5) * 255; img.data[k + 2] = (n.z * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function logoPecho() {
  const c = lienzo(256, 256), x = c.getContext('2d');
  x.scale(8, 8);
  x.fillStyle = CIRCULO; x.beginPath(); x.arc(16, 16, 15, 0, Math.PI * 2); x.fill();
  x.fillStyle = LLAMA; x.fill(new Path2D('M16 6c3 4 5 6.5 5 9.5a5 5 0 0 1-10 0C11 12.5 13 10 16 6z')); x.fill(new Path2D('M9 22h14l-1.5 4h-11z'));
  return c;
}

function ajustar(x, txt, px, fam, max) { let t = px; x.font = fam.replace('$', t); while (x.measureText(txt).width > max && t > 20) { t -= 4; x.font = fam.replace('$', t); } }
function espaldaLampara() {
  const W = 1024, H = 1100, c = lienzo(W, H), x = c.getContext('2d');
  x.lineCap = 'round'; x.lineJoin = 'round';
  // ramitas con flores a los lados
  const ramita = (d, flores, hojas) => {
    x.strokeStyle = INK; x.lineWidth = 9; x.stroke(new Path2D(d));
    x.fillStyle = INK; for (const [hx, hy, a] of hojas) { x.save(); x.translate(hx, hy); x.rotate(a); x.beginPath(); x.ellipse(0, 0, 30, 12, 0, 0, Math.PI * 2); x.fill(); x.restore(); }
    for (const [fx, fy, r] of flores) { x.lineWidth = 6; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 - Math.PI / 2; x.beginPath(); x.ellipse(fx + Math.cos(a) * r, fy + Math.sin(a) * r, r * 0.72, r * 0.46, a, 0, Math.PI * 2); x.fillStyle = PAPEL; x.fill(); x.stroke(); } x.beginPath(); x.arc(fx, fy, r * 0.42, 0, Math.PI * 2); x.fillStyle = AMBAR; x.fill(); x.stroke(); }
  };
  ramita('M300 440 C250 380 210 330 170 250 M240 360 C200 350 160 360 120 330', [[170, 240, 34], [118, 322, 26]], [[205, 300, -1.0], [255, 395, -0.5], [165, 345, 0.3]]);
  ramita('M760 445 C820 420 870 400 920 340', [[925, 330, 30]], [[830, 412, -0.5], [880, 380, -0.9]]);
  // lámpara de aceite
  x.fillStyle = INK;
  x.beginPath(); x.ellipse(480, 440, 120, 20, 0, 0, Math.PI * 2); x.fill();
  x.fill(new Path2D('M290 380 C290 300 450 268 555 288 C615 298 655 318 698 306 L795 280 C818 276 824 298 806 310 L722 364 C682 404 600 424 495 424 C372 424 290 412 290 380 Z'));
  x.strokeStyle = INK; x.lineWidth = 26; x.stroke(new Path2D('M305 345 C215 330 205 420 300 404'));
  x.fillStyle = PAPEL; x.beginPath(); x.ellipse(468, 300, 74, 15, -0.05, 0, Math.PI * 2); x.fill();
  x.strokeStyle = PAPEL; x.lineWidth = 6; x.stroke(new Path2D('M360 372 C430 392 560 392 650 360'));
  // llama y luz
  x.fillStyle = AMBAR; x.fill(new Path2D('M802 282 C835 225 858 196 836 120 C805 170 768 215 802 282 Z'));
  x.fillStyle = PAPEL; x.fill(new Path2D('M806 270 C822 238 830 218 822 186 C808 212 794 236 806 270 Z'));
  x.strokeStyle = AMBAR; x.lineWidth = 9;
  for (const [a, r0, r1] of [[-2.3, 110, 150], [-1.9, 115, 160], [-1.45, 118, 165], [-1.0, 115, 160], [-0.6, 110, 150]]) { x.beginPath(); x.moveTo(818 + Math.cos(a) * r0, 210 + Math.sin(a) * r0); x.lineTo(818 + Math.cos(a) * r1, 210 + Math.sin(a) * r1); x.stroke(); }
  x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  ajustar(x, 'LÁMPARA A', 230, '$px Anton', W * 0.97); x.fillText('LÁMPARA A', W / 2, 720);
  x.fillText('MIS PIES', W / 2, 950);
  x.fillStyle = VERSO; ajustar(x, 'tu palabra · Salmo 119:105', 62, 'italic 500 $px Fraunces', W * 0.9); x.fillText('tu palabra · Salmo 119:105', W / 2, 1060);
  return c;
}

function espaldaHijos() {
  const W = 1024, H = 900, c = lienzo(W, H), x = c.getContext('2d');
  x.fillStyle = AMBAR; x.beginPath(); x.arc(W / 2, 330, 190, Math.PI, 0); x.closePath(); x.fill();
  x.strokeStyle = INK; x.lineWidth = 22; x.lineCap = 'round';
  for (let k = 0; k <= 8; k++) { const a = Math.PI + k * Math.PI / 8; x.beginPath(); x.moveTo(W / 2 + Math.cos(a) * 230, 330 + Math.sin(a) * 230); x.lineTo(W / 2 + Math.cos(a) * 300, 330 + Math.sin(a) * 300); x.stroke(); }
  x.lineWidth = 18; x.beginPath(); x.moveTo(170, 330); x.lineTo(W - 170, 330); x.stroke();
  x.fillStyle = INK; x.textAlign = 'center'; ajustar(x, 'HIJOS DE LUZ', 250, '$px Anton', W * 0.96); x.fillText('HIJOS DE LUZ', W / 2, 640);
  ajustar(x, 'andad como hijos de luz · Efesios 5:8', 60, 'italic 500 $px Fraunces', W * 0.92); x.fillText('andad como hijos de luz · Efesios 5:8', W / 2, 760);
  return c;
}

// ---------- calcas que siguen la superficie ----------
function calca(c, [x0, y0, x1, y1], zsup, lado, n = 48) {
  const g = new THREE.PlaneGeometry(1, 1, n, n);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
    const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v;
    p.setXYZ(i, x, y, lado * (zsup(x, y) + 0.006));
    uv.setXY(i, lado > 0 ? u : 1 - u, v);
  }
  if (lado < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ map: textura(c), transparent: true, alphaTest: 0.35, roughness: 0.75, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
  return new THREE.Mesh(g, m);
}

function telaMat(color) {
  const oscuro = new THREE.Color(color).getHSL({}).l < 0.3;
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.93, metalness: 0, vertexColors: true, sheen: oscuro ? 0.5 : 1, sheenRoughness: 0.75, sheenColor: oscuro ? new THREE.Color('#2c2858') : (new THREE.Color(color).getHSL({}).s > 0.25 ? new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.25) : new THREE.Color('#ffffff')), envMapIntensity: oscuro ? 0.6 : 1 });
  m.normalMap = punto(); m.normalScale = new THREE.Vector2(0.65, 0.65); m.roughness = 0.97; m.sheenRoughness = 0.6;
  return m;
}

// ---------- SUDADERA ----------
function sudadera(colorTela = '#E6D8BF', colorCordon = '#F6F0E4') {
  const polyBody = contorno([[100, 40], [90, 38], [82, 34], [70, 36], [56, 41], [47, 50], [40, 72], [33, 104], [27, 136], [23, 166], [21, 186], [32, 191], [44, 188], [46, 160], [50, 132], [55, 110], [60, 101], [61, 128], [61, 172], [60, 199], [80, 202], [100, 203]]);
  const [, yHem] = U(0, 190), [, yCuff] = U(0, 177);
  const zBody = (x, y, d) => {
    d = d ?? dist([x, y], polyBody);
    let z = perfil(d, 0.34, 0.2) + 0.05 * Math.min(d / 0.42, 1) ** 2;
    z += 0.006 * ruido(x * 1.4, y * 1.4) * Math.min(d / 0.1, 1);
    // pliegues en mangas cerca del puño y en la cintura
    const manga = Math.abs(x) > 0.42;
    if (manga && y < -0.3) z += 0.007 * Math.sin(y * 38 + x * 6) * Math.min(d / 0.05, 1);
    if (!manga && y < yHem + 0.02 && y > yHem - 0.01) z *= 0.97;
    return z;
  };
  const colBody = (x, y) => {
    const manga = Math.abs(x) > 0.43;
    let k = 1;
    if (!manga && y < yHem) k = 0.9 + 0.03 * Math.sin(x * 260);
    if (manga && y < yCuff) k = 0.9 + 0.03 * Math.sin(y * 0 + x * 260);
    return [k, k, k];
  };
  const cuerpo = inflar(polyBody, { zf: zBody, colf: colBody });

  // capucha caída detrás del cuello
  const polyHood = contorno([[100, 20], [84, 21], [70, 27], [64, 40], [68, 56], [82, 68], [100, 72]], 260);
  const capucha = inflar(polyHood, {
    s: 0.022,
    zf: (x, y, d) => perfil(d, 0.16, 0.11) + 0.004 * ruido(x * 2, y * 2),
    colf: (x, y, lado) => { const k = lado > 0 && y > U(0, 40)[1] - 0.02 ? 0.72 : 1; return [k, k, k]; },
  });
  capucha.translate(0, 0, -0.17);

  // bolsillo canguro (una cara, apoyada en el cuerpo)
  const polyBolsillo = contorno([[100, 138], [80, 138], [72, 146], [68, 176], [74, 182], [100, 182]], 220);
  const bolsillo = inflar(polyBolsillo, {
    s: 0.02, dosCaras: false,
    base: (x, y) => zBody(x, y) + 0.003,
    zf: (x, y, d) => perfil(d, 0.05, 0.022),
    colf: (x, y) => { const d = dist([x, y], polyBolsillo); const k = d < 0.012 ? 0.86 : 1; return [k, k, k]; },
  });

  const tela = new THREE.Mesh(mergeGeometries([cuerpo, capucha, bolsillo]), telaMat(colorTela));
  tela.name = 'tela';
  const g = new THREE.Group(); g.name = 'sudadera'; g.add(tela);

  // cordones
  const cordon = new THREE.MeshStandardMaterial({ color: colorCordon, roughness: 0.7 });
  for (const lado of [-1, 1]) {
    const pts = [[100 + lado * 4, 43], [100 + lado * 5, 58], [100 + lado * 6.5, 74], [100 + lado * 5.5, 92]].map(([px, py]) => { const [x, y] = U(px, py); return new THREE.Vector3(x, y, zBody(x, y) + 0.012); });
    const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0075, 8), cordon); tubo.name = 'cordon';
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.035, 10), new THREE.MeshStandardMaterial({ color: '#C9A15A', metalness: 0.6, roughness: 0.35 }));
    fin.position.copy(pts[3]).add(new THREE.Vector3(0, -0.015, 0)); fin.name = 'puntera';
    g.add(tubo, fin);
  }
  // estampados
  const zs = (x, y) => zBody(x, y);
  const pecho = calca(logoPecho(), [U(113, 0)[0], U(0, 76)[1], U(129, 0)[0], U(0, 60)[1]], zs, 1, 16); pecho.name = 'logo-pecho';
  const esp = calca(espaldaLampara(), [U(65, 0)[0], U(0, 172)[1], U(135, 0)[0], U(0, 97)[1]], zs, -1); esp.name = 'estampado-espalda';
  g.add(pecho, esp);
  return g;
}


// ---------- SUDADERA v2: torso + mangas en tubo + canalé en relieve + cuello + capucha ----------
function tubo(puntos, radio, { anillo = 40, pasos = 90, rz = 0.86, colf = null, arrugas = null } = {}) {
  const curva = new THREE.CatmullRomCurve3(puntos.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const fr = curva.computeFrenetFrames(pasos, false);
  const pos = [], col = [], uv = [], idx = [];
  for (let i = 0; i <= pasos; i++) {
    const t = i / pasos, c = curva.getPointAt(t), n = fr.normals[i], b = fr.binormals[i];
    for (let j = 0; j < anillo; j++) {
      const a = j / anillo * Math.PI * 2;
      let r = radio(t, a); if (arrugas) r *= 1 + arrugas(t, a);
      const v = c.clone().addScaledVector(n, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r * rz);
      pos.push(v.x, v.y, v.z); const k = colf ? colf(t, a) : 1; col.push(k, k, k); uv.push(j / anillo * 3, t * 8);
    }
  }
  for (let i = 0; i < pasos; i++) for (let j = 0; j < anillo; j++) {
    const a = i * anillo + j, b2 = i * anillo + (j + 1) % anillo, c2 = (i + 1) * anillo + j, d = (i + 1) * anillo + (j + 1) % anillo;
    idx.push(a, c2, b2, b2, c2, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // si las normales salen hacia dentro, se invierte el orden
  return { g, curva, fr };
}
function invertirSiHaceFalta(g, centro) {
  const p = g.attributes.position, n = g.attributes.normal; let dentro = 0;
  for (let i = 0; i < p.count; i += 7) { const dx = p.getX(i) - centro.x, dy = p.getY(i) - centro.y, dz = p.getZ(i) - centro.z; if (dx * n.getX(i) + dy * n.getY(i) + dz * n.getZ(i) < 0) dentro++; }
  if (dentro > p.count / 14) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  return g;
}
function sudadera2(colorTela = '#E6D8BF', colorCordon = '#F6F0E4') {
  // Torso caja oversize (hombro caído); las mangas son tubos aparte
  const polyT = contorno([[100, 40], [90, 38], [82, 33], [70, 35], [57, 40], [50, 46], [49, 60], [52, 84], [55, 120], [56, 170], [56, 196], [78, 199], [100, 200]]);
  const yHem = U(0, 184)[1];
  const hombros = [[-0.44, 0.58], [0.44, 0.58]];
  const zT = (x, y, d) => {
    d = d ?? dist([x, y], polyT);
    let z = perfil(d, 0.32, 0.19) + 0.055 * Math.min(d / 0.4, 1) ** 2;
    z += 0.006 * ruido(x * 1.3, y * 1.3) * Math.min(d / 0.1, 1);
    z += 0.008 * Math.sin(x * 9 + 1) * Math.exp(-((y - (yHem + 0.05)) ** 2) / 0.006); // ondulación sobre el canalé
    return z;
  };
  const colT = (x, y) => {
    let k = 1;
    for (const [hx, hy] of hombros) { const d2 = (x - hx) ** 2 + (y - (hy - 0.22)) ** 2; k -= 0.18 * Math.exp(-d2 / 0.012); } // sombra en las axilas
    k -= 0.08 * Math.exp(-((y - 0.6) ** 2) / 0.004) * (Math.abs(x) < 0.3 ? 1 : 0); // sombra bajo el cuello/capucha
    return [k, k, k];
  };
  const torso = inflar(polyT, { s: 0.021, zf: zT, colf: colT });

  // Canalé del bajo: banda que rodea el torso, con costillas en relieve
  const bandaBajo = (() => {
    const filas = 10, M = 220, y0 = U(0, 199)[1] + 0.005, y1 = yHem;
    const xl = U(57, 0)[0] - 0.012, xr = -xl;
    const pos = [], col = [], uv = [], idx = [];
    for (let fi = 0; fi <= filas; fi++) {
      const y = y0 + (y1 - y0) * fi / filas, cierre = Math.sin(Math.PI * fi / filas) * 0.004;
      for (let j = 0; j < M; j++) {
        const f = j < M / 2 ? j / (M / 2) : (M - j) / (M / 2), lado = j < M / 2 ? 1 : -1;
        const x = xl + (xr - xl) * f;
        const costilla = 0.0045 * (0.5 + 0.5 * Math.cos(x * 210));
        const zz = lado * (zT(x, y1 + 0.02) * 0.97 + 0.008 + costilla + cierre);
        pos.push(x * 1.012, y, zz); const k = 0.9 + 0.08 * (0.5 + 0.5 * Math.cos(x * 210)); col.push(k, k, k); uv.push(x * 5, y * 5);
      }
    }
    for (let i = 0; i < filas; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = (i + 1) * M + j, d = (i + 1) * M + (j + 1) % M; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return invertirSiHaceFalta(g, new THREE.Vector3(0, (y0 + y1) / 2, 0));
  })();

  // Mangas: del hombro al puño, con codo y arrugas; puño con canalé
  const mangas = [-1, 1].map(lado => {
    const P = [[0.40, 0.60, 0], [0.55, 0.42, 0.015], [0.63, 0.12, 0.05], [0.665, -0.18, 0.07], [0.665, -0.46, 0.06], [0.655, -0.62, 0.05]].map(([x, y, z]) => [x * lado, y, z]);
    const radio = (t) => {
      if (t > 0.86) return 0.071 + 0.004 * Math.sin((t - 0.86) / 0.14 * Math.PI);           // puño
      if (t > 0.80) return 0.071 + (0.086 - 0.071) * (0.86 - t) / 0.06;                    // fruncido sobre el puño
      return 0.135 - 0.05 * t + 0.01 * Math.sin(t * 9);                                     // de hombro a muñeca
    };
    const arrugas = (t, a) => {
      if (t > 0.86) return 0.035 * Math.cos(a * 26);                                        // costillas del puño
      const codo = Math.exp(-((t - 0.45) ** 2) / 0.004), muneca = Math.exp(-((t - 0.76) ** 2) / 0.003);
      return 0.05 * codo * Math.sin(a * 3 + t * 40) + 0.07 * muneca * Math.sin(a * 2 + t * 70) + 0.012 * Math.sin(a * 5 + t * 23);
    };
    const colf = (t, a) => t > 0.86 ? 0.9 + 0.08 * (0.5 + 0.5 * Math.cos(a * 26)) : 1 - 0.12 * Math.exp(-((t - 0.02) ** 2) / 0.003) - 0.06 * Math.exp(-((t - 0.83) ** 2) / 0.0008);
    const { g, curva } = tubo(P, radio, { arrugas, colf });
    invertirSiHaceFalta(g, curva.getPointAt(0.5));
    // abertura del puño (oscura)
    const fin = curva.getPointAt(1), tg = curva.getTangentAt(1);
    const tapa = new THREE.CircleGeometry(0.06, 24); tapa.lookAt(tg); tapa.translate(fin.x - tg.x * 0.004, fin.y - tg.y * 0.004, fin.z - tg.z * 0.004);
    const cc = []; for (let i = 0; i < tapa.attributes.position.count; i++) cc.push(0.25, 0.25, 0.25);
    tapa.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
    return [g, tapa];
  }).flat();

  // Cuello: un ribete redondo alrededor del escote
  const cuello = (() => {
    const pts = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; pts.push([Math.cos(a) * 0.17, 0.705 - 0.035 * Math.max(0, Math.sin(a)), Math.sin(a) * 0.095]); }
    const curva = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), true);
    const g = new THREE.TubeGeometry(curva, 96, 0.024, 12, true);
    const cc = []; for (let i = 0; i < g.attributes.position.count; i++) cc.push(0.94, 0.94, 0.94);
    g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
    return g;
  })();

  // Capucha caída sobre la espalda, con el interior más oscuro
  const polyHood = contorno([[100, 18], [84, 19], [72, 26], [66, 40], [70, 56], [84, 68], [100, 72]], 260);
  const capucha = inflar(polyHood, {
    s: 0.02,
    zf: (x, y, d) => perfil(d, 0.2, 0.085) + 0.006 * ruido(x * 2.5, y * 2.5) + 0.01 * Math.sin(x * 14) * Math.min(d / 0.08, 1),
    colf: (x, y, lado) => { const k = lado > 0 && y > 0.66 ? 0.62 : (lado < 0 ? 1 - 0.1 * Math.exp(-((y - 0.42) ** 2) / 0.004) : 1); return [k, k, k]; },
  });
  capucha.translate(0, 0, -0.175);

  // Bolsillo canguro con borde marcado
  const polyBolsillo = contorno([[100, 132], [80, 132], [71, 140], [67, 170], [73, 177], [100, 177]], 220);
  const bolsillo = inflar(polyBolsillo, {
    s: 0.018, dosCaras: false,
    base: (x, y) => zT(x, y) + 0.003,
    zf: (x, y, d) => perfil(d, 0.05, 0.024),
    colf: (x, y) => { const d = dist([x, y], polyBolsillo); const k = d < 0.012 ? 0.82 : (d < 0.02 ? 0.95 : 1); return [k, k, k]; },
  });

  const geos = [torso, bandaBajo, ...mangas, cuello, capucha, bolsillo].map(g => { if (!g.attributes.uv) { const n = g.attributes.position.count; g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(n * 2).fill(0), 2)); } return g.index ? g : g; });
  const tela = new THREE.Mesh(mergeGeometries(geos.map(g => g.index ? g : g.toNonIndexed ? g : g)), telaMat(colorTela)); tela.name = 'tela';
  const grupo = new THREE.Group(); grupo.name = 'sudadera'; grupo.add(tela);

  // Cordones con ojales metálicos
  const cordon = new THREE.MeshStandardMaterial({ color: colorCordon, roughness: 0.7 });
  const metal = new THREE.MeshStandardMaterial({ color: '#C9A15A', metalness: 0.7, roughness: 0.3 });
  for (const lado of [-1, 1]) {
    const pts = [[100 + lado * 4.5, 42], [100 + lado * 5.5, 56], [100 + lado * 7, 72], [100 + lado * 6, 90]].map(([px, py]) => { const [x, y] = U(px, py); return new THREE.Vector3(x, y, zT(x, y) + 0.012); });
    const tuboC = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0075, 8), cordon); tuboC.name = 'cordon';
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.035, 10), metal); fin.position.copy(pts[3]).add(new THREE.Vector3(0, -0.015, 0)); fin.name = 'puntera';
    const ojal = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0035, 8, 20), metal); ojal.position.copy(pts[0]).add(new THREE.Vector3(0, -0.005, 0.002)); ojal.name = 'ojal';
    grupo.add(tuboC, fin, ojal);
  }
  // Pespuntes: costura visible alrededor del bolsillo y sobre el canalé del bajo
  const colorHilo = new THREE.Color(colorTela).multiplyScalar(new THREE.Color(colorTela).getHSL({}).l < 0.3 ? 1.6 : 0.78);
  const puntadas = [];
  const coser = (pts) => {
    const curva = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false);
    const L = curva.getLength(), n = Math.floor(L / 0.013);
    for (let i = 0; i < n; i++) {
      const a = curva.getPointAt(i / n), b = curva.getPointAt(Math.min((i + 0.55) / n, 1));
      const d = b.clone().sub(a), lg = d.length(); if (lg < 1e-5) continue;
      const g = new THREE.CylinderGeometry(0.0017, 0.0017, lg, 5, 1);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      puntadas.push(g);
    }
  };
  {
    const P = polyBolsillo, cx = P.reduce((s, p) => s + p[0], 0) / P.length, cy = P.reduce((s, p) => s + p[1], 0) / P.length;
    const dentro = (x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const zb = zT(cx, cy); const pts = [];
    for (let i = 0; i < P.length; i += 3) {
      const a = P[(i - 2 + P.length) % P.length], b = P[(i + 2) % P.length];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      let x = P[i][0] + nx * 0.016, y = P[i][1] + ny * 0.016;
      if (!dentro(x, y)) { x = P[i][0] - nx * 0.016; y = P[i][1] - ny * 0.016; }
      pts.push([x, y, zT(x, y) + 0.003 + perfil(0.016, 0.05, 0.024) + 0.0012]);
    }
    pts.push(pts[0]); coser(pts);
  }
  for (const lado of [1, -1]) {
    const y = yHem + 0.014, pts = [];
    const xl = U(57, 0)[0] + 0.03;
    for (let i = 0; i <= 60; i++) { const x = xl + (-2 * xl) * i / 60; pts.push([x, y, lado * (zT(x, y) + 0.0022)]); }
    coser(pts);
  }
  if (puntadas.length) { const hilo = new THREE.Mesh(mergeGeometries(puntadas), new THREE.MeshStandardMaterial({ color: colorHilo, roughness: 0.85 })); hilo.name = 'pespuntes'; grupo.add(hilo); }

  const zs = (x, y) => zT(x, y);
  const pecho = calca(logoPecho(), [U(113, 0)[0], U(0, 76)[1], U(129, 0)[0], U(0, 60)[1]], zs, 1, 16); pecho.name = 'logo-pecho';
  const esp = calca(espaldaLampara(), [U(66, 0)[0], U(0, 170)[1], U(134, 0)[0], U(0, 96)[1]], zs, -1); esp.name = 'estampado-espalda';
  grupo.add(pecho, esp);
  return grupo;
}

// ---------- CAMISETA ----------
function camiseta() {
  const poly = contorno([[100, 38], [90, 36], [82, 31], [70, 33], [54, 39], [42, 46], [27, 76], [38, 84], [48, 87], [56, 80], [58, 110], [58, 160], [57, 199], [80, 202], [100, 203]]);
  const zf = (x, y, d) => perfil(d, 0.26, 0.12) + 0.03 * Math.min(d / 0.4, 1) ** 2 + 0.005 * ruido(x * 1.6, y * 1.6) * Math.min(d / 0.1, 1);
  const cuello = (x, y) => { const k = (Math.abs(x) < 0.2 && y > U(0, 46)[1]) ? 0.88 : 1; return [k, k, k]; };
  const tela = new THREE.Mesh(inflar(poly, { zf, colf: cuello }), telaMat('#9FB096')); tela.name = 'tela';
  const g = new THREE.Group(); g.name = 'camiseta'; g.add(tela);
  const zs = (x, y) => zf(x, y, dist([x, y], poly));
  const pecho = calca(logoPecho(), [U(112, 0)[0], U(0, 72)[1], U(126, 0)[0], U(0, 58)[1]], zs, 1, 16); pecho.name = 'logo-pecho';
  const esp = calca(espaldaHijos(), [U(64, 0)[0], U(0, 150)[1], U(136, 0)[0], U(0, 87)[1]], zs, -1); esp.name = 'estampado-espalda';
  g.add(pecho, esp);
  return g;
}

// ---------- exportar y fotografiar ----------
async function glb(obj) {
  const ab = await new GLTFExporter().parseAsync(obj, { binary: true });
  let s = ''; const b = new Uint8Array(ab); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
function foto(obj, rotY, { w = 900, h = 1000, alfa = true, fondo = '#F3EDE2', cam = [0, 0.05, 3.2] } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: alfa, preserveDrawingBuffer: true });
  r.setSize(w, h); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  const esc = new THREE.Scene(); if (!alfa) esc.background = new THREE.Color(fondo);
  const pm = new THREE.PMREMGenerator(r); esc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; esc.environmentIntensity = 0.7;
  const luz = new THREE.DirectionalLight('#fff4e0', 2.2); luz.position.set(2, 3, 4); esc.add(luz);
  const luz2 = new THREE.DirectionalLight('#dfe8ff', 1.0); luz2.position.set(-3, 1, -4); esc.add(luz2);
  const c = obj.clone(true); c.rotation.y = rotY; esc.add(c);
  const camara = new THREE.PerspectiveCamera(35, w / h, 0.1, 50); camara.position.set(...cam); camara.lookAt(0, 0, 0);
  r.render(esc, camara); const url = r.domElement.toDataURL('image/png'); r.dispose(); return url;
}

await document.fonts.load('240px Anton'); await document.fonts.load('italic 500 64px Fraunces');
const MODO = new URLSearchParams(location.search).get('modo');
if (MODO === 'colores') {
  INK = '#1B1640'; AMBAR = '#FFFFFF'; VERSO = '#2A2163'; CIRCULO = '#1B1640'; LLAMA = '#F2C46B';
  const am = sudadera2('#EDB134', '#1B1640');
  INK = '#F4F1EA'; AMBAR = '#F2C46B'; VERSO = '#D9D3F2'; CIRCULO = '#F2C46B'; LLAMA = '#2A2163';
  const mo = sudadera2('#2A2163', '#F2C46B');
  window.__out = { 'sudadera-amarilla': await glb(am), 'sudadera-morada': await glb(mo), c_am: foto(am, -0.35, { alfa: false, fondo: '#1B1640' }), c_mo: foto(mo, -0.35, { alfa: false, fondo: '#1B1640' }), c_am_e: foto(am, Math.PI, { alfa: false, fondo: '#1B1640' }), c_mo_e: foto(mo, Math.PI, { alfa: false, fondo: '#1B1640' }) };
} else if (MODO === 'noche') {
  INK = '#F4F1EA'; AMBAR = '#F2C46B'; PAPEL = '#2A2163'; VERSO = '#B9B2D9'; CIRCULO = '#F2C46B'; LLAMA = '#1B1640';
  const s = sudadera2('#17133A', '#F2C46B');
  window.__out = { 'sudadera-noche': await glb(s), 'poster-noche': foto(s, -0.35), n_frente: foto(s, 0, { alfa: false }), n_espalda: foto(s, Math.PI, { alfa: false }) };
} else {
  const s = sudadera2('#F1EEE7', '#F6F0E4'), t = camiseta();
  window.__out = { sudadera: await glb(s), camiseta: await glb(t), poster: foto(s, -0.35), v_frente: foto(s, 0, { alfa: false }), v_espalda: foto(s, Math.PI, { alfa: false }), v_tres: foto(s, -0.6, { alfa: false }), v_det: foto(s, -0.3, { alfa: false, cam: [0.3, -0.2, 1.7] }) };
}
window.__listo = true;
