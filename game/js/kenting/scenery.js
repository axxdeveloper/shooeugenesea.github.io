import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, noise, rng, smooth } from '../track.js';
import { night } from '../relief.js';
import { shoreDist, setCarve } from '../east/shore.js';
import { HOUSES } from './houses.js';
import { regreen } from './ground.js';
import { material as townSkin } from '../east/towns.js';
import { SETTLE, coast } from './config.js';
import { boulder, rockMaterial, craggy, rockU } from './rocks.js';
import { soul, CROWD } from '../crowd.js';
import { weather } from '../weather.js';

const WEAR = ['#8f4a40', '#d9d5ca', '#4a6478', '#5f7a66', '#b08a4a', '#34373c', '#9a6f74', '#8092a6', '#c9c0aa', '#565f74', '#48707a', '#7b7f62'];

const KX = 111320 * Math.cos(23.8 * Math.PI / 180), KZ = 110700;
const geo = (lat, lon) => ({ x: (lon - 121.4979022) * KX, z: (25.0766762 - lat) * KZ });
const thin = { value: 1 };
const clearer = (root, air, foot = 0) => root.traverse(o => { const m = o.material; if (!m?.isMeshStandardMaterial) return; m.onBeforeCompile = s => {
  Object.assign(s.uniforms, { uThin: thin, uAir: { value: air }, uFoot: { value: foot } });
  s.vertexShader = 'varying float vRise;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRise = position.y;');
  s.fragmentShader = 'uniform float uThin, uAir, uFoot; varying float vRise;\n' + s.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
    float hazed = smoothstep(fogNear, fogFar, vFogDepth) * uThin, keep = step(uThin, .7);
    if (keep > .5) hazed = max(hazed, uAir + (uFoot > 0. ? .45 * (1. - smoothstep(0., uFoot, vRise)) : 0.));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, hazed);
    gl_FragColor.a = 1. - .6 * keep;
  #endif`);
}; m.customProgramCacheKey = () => 'thin'; });
const std = o => new THREE.MeshStandardMaterial({ roughness: .95, vertexColors: true, ...o });
const COL = new THREE.Color();
const paint = (g, hex, vary = 0, seed = 1) => {
  g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), R = rng((seed * 977 + n) | 0); COL.set(hex);
  let k = 1; for (let i = 0; i < n; i++) { if (i % 3 === 0) k = 1 + (R() - .5) * vary; a[i * 3] = COL.r * k; a[i * 3 + 1] = COL.g * k; a[i * 3 + 2] = COL.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
const box = (w, h, d, x, y, z, hex, vary = 0) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, vary, x * 7 + y * 3 + z);
const quads = () => {
  const p = [], c = [];
  const tri = (a, b, d, hex) => { COL.set(hex); for (const v of [a, b, d]) { p.push(v[0], v[1], v[2]); c.push(COL.r, COL.g, COL.b); } };
  return {
    tri, quad(a, b, d, e, hex) { tri(a, b, d, hex); tri(a, d, e, hex); },
    geometry() { if (!p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; },
  };
};

const at = (g, x, y, z, ry = 0, rz = 0) => g.rotateZ(rz).rotateY(ry).translate(x, y, z);
const solid = (parts, o) => { const m = new THREE.Mesh(mergeGeometries(parts), std(o)); parts.forEach(g => g.dispose()); m.receiveShadow = true; m.userData.shared = true; return m; };
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export default function (world) {
  const T = world.T;
  const ground = (x, z) => world.land.surface(x, z).h;
  const clear = (x, z, r) => world.roadDist(x, z) > r;
  const frame = (s, side, e) => { const W = T.width(s), h = T.heading(s), p = T.pos(s, side > 0 ? W + e : -e, {}); return { x: p.x, z: p.z, h, nx: Math.cos(h) * side, nz: Math.sin(h) * side }; };
  const facing = f => Math.atan2(-f.nx, -f.nz);
  const within = (list, s) => list.some(([a, b]) => s >= a && s < b);
  const SHOPS = [[32750, 33850]], SAND = [[46550, 47350]], LONGPAN = [[43200, 45900]], PASTURE = [[31600, 32750]];

  const things = [];
  {
    const C = 16, cells = new Map(), key = (i, j) => (i + 32768) * 65536 + j + 32768, open = [], P5 = {};
    for (let s = 0; s <= 12800; s += 100) open.push(coast(s).dist < 430 ? clamp((27 - T.pos(s, 0, P5).y) / 9, 0, 1) : 0);
    const openness = s => { const f = clamp(s / 100, 0, open.length - 1.001), i = f | 0, a = (open[Math.max(0, i - 1)] + open[i] + open[i + 1]) / 3, b = (open[i] + open[i + 1] + open[Math.min(open.length - 1, i + 2)]) / 3; return (a + (b - a) * (f - i)) * (1 - smooth(12200, 12700, s)); };
    for (let s = 0; s < 12800; s += 6) {
      const k = openness(s); if (k <= 0) continue;
      const shore = 24 + 16 * noise(s / 190, 5.5), line = shore + (1 - k) * 450;
      for (let e = 0; e < 520; e += 8) {
        const f = frame(s, 1, e), n = key(Math.round(f.x / C), Math.round(f.z / C)), had = cells.get(n);
        if (!had || e < had[0]) cells.set(n, [e, line - e]);
      }
    }
    setCarve((x, z) => {
      const u = x / C, v = z / C, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, own = cells.get(key(Math.round(u), Math.round(v)));
      if (!own) return 1e9;
      const at = (p, q) => cells.get(key(p, q))?.[1] ?? own[1];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b + (noise(x / 37, z / 37) - .5) * 12;
    });
  }
  const edgeAt = s => 24 + 92 * clamp((noise(s / 62, 3.3) - .5) * 4 + .5, 0, 1) + 9 * noise(s / 13, 7.1);
  const along = s => smooth(43250, 43550, s) * (1 - smooth(45550, 45850, s));
  {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const c = {};
    for (let s = 43200; s < 45900; s += 50) { T.pos(s, 0, c); x0 = Math.min(x0, c.x - 320); x1 = Math.max(x1, c.x + 320); z0 = Math.min(z0, c.z - 320); z1 = Math.max(z1, c.z + 320); }
    world.shapers.push((x, z, h) => {
      if (x < x0 || x > x1 || z < z0 || z > z1) return h;
      const q = T.near(x, z); if (q.s < 43250 || q.s > 45850) return h;
      const p = T.pos(q.s, T.axis(q.s), c), e = (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h) - T.width(q.s) / 2;
      if (e < 3 || e > 330) return h;
      const low = Math.min(h, Math.max(7, p.y - 46 + 9 * noise(x / 40, z / 40))), top = Math.max(h, p.y - 1.4 - e * .035), inside = 1 - smooth(edgeAt(q.s) - 5, edgeAt(q.s) + 1, e);
      return h + (low + (top - low) * inside - h) * along(q.s) * smooth(3, 9, e) * (1 - smooth(260, 330, e));
    });
  }
  const thing = (p, far, make) => things.push({ at: p, far, make, obj: null, added: false });
  const aside = (p, need) => { const q = T.near(p.x, p.z), c = T.pos(q.s, T.axis(q.s), {}), dx = p.x - c.x, dz = p.z - c.z, L = Math.hypot(dx, dz) || 1; return L < need ? { x: c.x + dx / L * need, z: c.z + dz / L * need } : p; };
  const toward = (p, s) => { const c = T.pos(clamp(s, 0, T.length - 1), T.width(clamp(s, 0, T.length - 1)) / 2, {}); return Math.atan2(c.x - p.x, c.z - p.z); };
  const floor = p => Math.max(0, ground(p.x, p.z));
  const crags = rockMaterial('#6a6254'), limestone = rockMaterial('#8a8272');
  const rocky = (parts, mat = crags) => { const g = mergeGeometries(parts); parts.forEach(p => p.dispose()); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.shared = true; return m; };
  const tube = (r0, r1, h, x, y, z, hex, n = 16) => paint(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), hex, .06);

  const courses = (w, h, base, mortar) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), R = rng(419); g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 32, row++) for (let x = row % 2 ? -32 : 0; x < w; x += 64) { g.fillStyle = base[R() * base.length | 0]; g.fillRect(x + 2, y + 2, 60, 28); for (let n = 0; n < 40; n++) { g.fillStyle = R() < .5 ? '#00000022' : '#ffffff18'; g.fillRect(x + 3 + R() * 56, y + 3 + R() * 24, 1 + R() * 4, 1 + R() * 3); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  };
  const stoneTex = courses(256, 256, ['#8d8273', '#7b7268', '#9b8f7d', '#6f685f', '#877560'], '#c2bbac'); stoneTex.repeat.set(.45, .45);
  const tileTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#3f4a47'; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) { g.fillStyle = '#69766f'; g.fillRect(x + 3, 0, 8, 64); g.fillStyle = '#242b29'; g.fillRect(x + 13, 0, 3, 64); for (let y = 0; y < 64; y += 16) { g.fillStyle = '#2b3331'; g.fillRect(x + 3, y, 8, 2); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  })();
  const masonry = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 1 }), tiles = new THREE.MeshStandardMaterial({ map: tileTex, roughness: .8, side: THREE.DoubleSide });
  const block = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal; g.translate(x, y, z); for (let i = 0; i < uv.count; i++) { const side = Math.abs(n.getX(i)) > .5; uv.setXY(i, side ? p.getZ(i) : p.getX(i), Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i)); } return g.toNonIndexed(); };
  const roof = (w, d, y, rise, lift) => {
    const P0 = [], U = [], N = 24, M = 6, at3 = (i, j, k) => { const u = i / N * 2 - 1, v = j / M, e = Math.abs(u) ** 3; return [u * (w / 2) * (1 - .2 * (1 - v)) + u * e * lift * .5 * v, y + rise * (1 - v) - rise * .35 * Math.sin(v * Math.PI) * .5 + lift * e * (.55 + .45 * v), k * (d / 2) * v]; };
    for (const k of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]; for (const [a, c] of q) { const v = at3(a, c, k); P0.push(...v); U.push(v[0] * 1.1, c / M * d * .6); } }
    for (const i of [0, N]) for (let j = 0; j < M; j++) { const a = at3(i, j, -1), b = at3(i, j + 1, -1), c = at3(i, j + 1, 1), e = at3(i, j, 1); for (const v of [a, b, c, a, c, e]) { P0.push(...v); U.push(v[2], v[1]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
    const ridge = []; for (let i = 0; i < 20; i++) { const u0 = i / 20 * 2 - 1, u1 = (i + 1) / 20 * 2 - 1, f = u => [u * (w / 2) * .8 + u * Math.abs(u) ** 3 * 0, y + rise + lift * Math.abs(u) ** 3 * .55], a = f(u0), b = f(u1), L = Math.hypot(b[0] - a[0], b[1] - a[1]); ridge.push(paint(new THREE.BoxGeometry(L + .08, .34, .34).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .1, 0), '#b4552f', .1)); }
    for (const k of [-1, 1]) for (const t of [.16, -.16]) ridge.push(paint(new THREE.ConeGeometry(.16, 1.5, 6).rotateZ(-k * (1 - t * 2)).translate(k * (w * .4 + .45), y + rise + lift * .55 + .55 + t, 0), '#b4552f'));
    return { g, ridge };
  };
  const gate = frame(23780, -1, 23);
  thing(gate, 1400, () => {
    const g = new THREE.Group(), stone = [], wood = [], tile = [], RED = '#8e2f22';
    const face = new THREE.Shape(); face.moveTo(-8, -1); face.lineTo(-3, -1); face.lineTo(-3, 2.8); face.absarc(0, 2.8, 3, Math.PI, 0, true); face.lineTo(3, -1); face.lineTo(8, -1); face.lineTo(7.5, 7); face.lineTo(-7.5, 7); face.closePath();
    const wall = new THREE.ExtrudeGeometry(face, { depth: 6, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -3); stone.push(wall.index ? wall.toNonIndexed() : wall);
    for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; for (const k of [-3.06, 3.06]) wood.push(paint(new THREE.BoxGeometry(.62, .85, .14).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 3.4, 2.8 + Math.sin(a) * 3.4, k), i % 2 ? '#b8ae9c' : '#9d9382', .1)); }
    stone.push(block(15.4, .4, 6.4, 0, 7.15, 0));
    const merlons = (x0, x1, y, z) => { for (let x = x0; x <= x1 + .01; x += 1.75) stone.push(block(1.05, 1.15, .55, x, y + .55, z)); };
    for (const z of [-2.9, 2.9]) { stone.push(block(15.2, .7, .55, 0, 7.6, z)); merlons(-7, 7, 7.8, z); }
    for (const [x0, x1] of [[-16.5, -8], [8, 31]]) {
      const w = x1 - x0; stone.push(block(w, 5.6, 4.2, (x0 + x1) / 2, 1.8, 0), block(w, .3, 4.5, (x0 + x1) / 2, 4.75, 0));
      for (const z of [-1.95, 1.95]) merlons(x0 + .8, x1 - .6, 4.9, z);
    }
    for (const x of [-4.8, -1.7, 1.7, 4.8]) for (const z of [-2.4, 2.4]) wood.push(paint(new THREE.CylinderGeometry(.22, .25, 3.4, 8).translate(x, 9.1, z), RED));
    wood.push(box(9.2, 3, 3.8, 0, 8.9, 0, '#d8cbb0', .08), box(10.4, .35, 5.6, 0, 10.75, 0, RED), box(10.6, .2, 5.8, 0, 7.45, 0, '#77706a'));
    for (const x of [-2.9, 0, 2.9]) for (const z of [-1.93, 1.93]) wood.push(box(1.3, x ? 1.3 : 2.3, .1, x, x ? 9.2 : 8.7, z, '#5a1e16'));
    for (let x = -5.2; x <= 5.2; x += .65) for (const z of [-2.85, 2.85]) wood.push(box(.09, .75, .09, x, 7.95, z, RED));
    for (const z of [-2.85, 2.85]) wood.push(box(10.5, .12, .14, 0, 8.35, z, RED));
    const low = roof(13.4, 8.2, 10.8, 1.5, 1.5), high = roof(9.6, 5.6, 13.6, 2, 1.8);
    tile.push(low.g, high.g); wood.push(...low.ridge.slice(20), ...high.ridge, box(6.4, 1.7, 3, 0, 12.9, 0, '#d8cbb0', .08), box(7.2, .3, 3.8, 0, 13.6, 0, RED), box(2.4, .9, .15, 0, 12.9, 1.58, '#1d1a16'), box(2.1, .65, .18, 0, 12.9, 1.6, '#c9a14a'));
    g.add(new THREE.Mesh(mergeGeometries(stone.map(x => { x.deleteAttribute('color'); return x; })), masonry), solid(wood), new THREE.Mesh(mergeGeometries(tile), tiles));
    g.children.forEach(m => { m.receiveShadow = true; m.userData.shared = true; });
    g.rotation.y = facing(gate) + 1.85; g.userData.y = floor(gate) - .1; return g;
  });

  const spotAt = (s, deg, d) => { const c = T.pos(s, T.axis(s), {}), a = T.heading(s) + deg * Math.PI / 180; return { x: c.x + Math.sin(a) * d, z: c.z - Math.cos(a) * d }; };
  const plant = spotAt(27300, 11, 1750);
  thing(plant, 6000, () => {
    const parts = [box(250, 9, 130, 0, -1.5, 0, '#8d8b80', .2), box(150, 26, 34, 6, 15, -46, '#3f5a30', .4)];
    for (const u of [-42, 42]) parts.push(tube(27, 27, 46, u, 3, 0, '#c4b89c', 28), paint(new THREE.SphereGeometry(27, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .72, 1).translate(u, 49, 0), '#8f9290', .05), tube(27.8, 27.8, 2.6, u, 46.4, 0, '#8f8b7e', 28), tube(27.5, 27.5, 4, u, 3, 0, '#8f8b7e', 28));
    parts.push(box(52, 17, 30, -100, 11.5, 14, '#b9c2c4', .05), box(54, 2, 32, -100, 21, 14, '#5e6a74'), box(40, 12, 26, 102, 9, 22, '#e4e1d8', .05), tube(2.6, 1.9, 82, 82, 3, -6, '#d5d2c8', 10), tube(2.3, 2.3, 8, 82, 70, -6, '#a8463a', 10));
    const m = solid(parts); m.scale.setScalar(2.1); m.rotation.y = toward(plant, 27300); m.userData.y = .5; clearer(m, .14); return m;
  });

  const blade = paint(new THREE.BoxGeometry(2.6, 36, .4).translate(0, 19.5, 0), '#f6f7f5');
  [[spotAt(27300, 22, 1560), 1], [spotAt(27300, 29, 1650), 2], [spotAt(27300, 36, 1500), 3]].forEach(([at0, n]) => {
    thing(at0, 4500, () => {
      const g = new THREE.Group(), rotor = new THREE.Group();
      g.add(solid([tube(3.6, 1.9, 76, 0, 0, 0, '#f2f3f0', 12), box(4, 4, 9, 0, 77, -.5, '#eceeeb')]));
      rotor.add(solid([0, 1, 2].map(i => blade.clone().rotateZ(i * 2.0944)).concat(paint(new THREE.SphereGeometry(2.3, 10, 8), '#e9ebe8'))));
      rotor.position.set(0, 77, 4.8); rotor.rotation.z = n * .7; g.add(rotor); g.rotor = rotor; g.rotation.y = toward(at0, 27300); g.userData.y = floor(at0) - .5; clearer(g, .14); return g;
    });
  });

  const peak = { x: -69967, z: 346806 };
  const spire = () => {
    const A = 132, B = 56, P0 = [], C0 = [], at3 = (i, j) => {
      const u = i / B, a = j / A * Math.PI * 2, c = Math.cos(a), n = Math.sin(a);
      const rib = noise(c * 4.2 + 7, n * 4.2) - .5, fine = noise(c * 13 + u * 9, n * 13 - u * 7) - .5;
      const shape = u < .045 ? 1 - u * 1.4 : u < .2 ? .937 - (u - .045) * 2.3 : u < .34 ? .58 - (u - .2) * .55 : u < .55 ? .503 - (u - .34) * 1.55 : .178 - (u - .55) * .4;
      const lobe = 1 + .55 * Math.max(0, Math.cos(a - .4)) ** 3 * smooth(.2, .5, u) + .4 * Math.max(0, Math.cos(a - 3.5)) ** 3 * smooth(.2, .5, u);
      const r = u * 300 * lobe * (1 + rib * .5 * Math.min(1, u * 4) + fine * .24);
      const h = 285 * Math.max(0, shape) * (1 + rib * .14 * (u > .03 ? 1 : 0) + fine * .1) + (noise(c * 27 + u * 40, n * 27) - .5) * 14 * Math.min(1, u * 9) - (u > .97 ? 8 : 0);
      return [c * r, h, n * r];
    };
    const rock = ['#8a866f', '#6c6955', '#a39e87', '#525143'], green = ['#2c421b', '#223617', '#385024', '#435826'];
    for (let i = 0; i < B; i++) for (let j = 0; j < A; j++) {
      const p = at3(i, j), q = at3(i + 1, j), r = at3(i + 1, j + 1), t = at3(i, j + 1);
      for (const [a, b, d] of [[p, r, q], [p, t, r]]) {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const up = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1), mx = (a[0] + b[0] + d[0]) / 3, my = (a[1] + b[1] + d[1]) / 3, mz = (a[2] + b[2] + d[2]) / 3;
        const veg = up + (noise(mx / 31 + my / 23, mz / 31) - .5) * .9 > .56 || my < 38;
        COL.set((veg ? green : rock)[(noise(mx / 9, (mz + my) / 9) * 3.99 + (veg ? 0 : noise((mx + mz) / 5, my / 60) - .5) * 3) | 0] ?? rock[0]);
        const k = .85 + .3 * noise(mx / 4, (my + mz) / 4);
        for (const v of [a, b, d]) { P0.push(v[0], v[1], v[2]); C0.push(COL.r * k, COL.g * k, COL.b * k); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C0, 3)); g.computeVertexNormals(); return g;
  };
  const peakShape = spire();
  thing(peak, 7000, () => { const m = new THREE.Mesh(peakShape, std({ side: THREE.DoubleSide, roughness: 1 })); m.receiveShadow = true; m.userData.shared = true; m.scale.set(1.18, 1.42, 1.18); m.userData.y = floor(peak) - 9; clearer(m, .24, 75); return m; });

  const sailAt = () => { const f = frame(36180, 1, 1); let a = 6; while (a < 240 && shoreDist(f.x + f.nx * a, f.z + f.nz * a, .3) > 0) a += 4; const d = Math.min(a, 200) + 14; return { x: f.x + f.nx * d, z: f.z + f.nz * d }; };
  const sail = sailAt();
  thing(sail, 3000, () => {
    const m = rocky([craggy(11, 6, 9, 211, { detail: 10 }), craggy(8.5, 29, 5.6, 212, { detail: 12, jag: .28, lean: .09 }), craggy(5, 12, 4.4, 213, { detail: 9 }).translate(6, 2, 0)]);
    m.rotation.y = toward(sail, 35900); m.userData.y = -.6; return m;
  });

  const cape = frame(41090, 1, 80);
  const beam = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#fff1c0', sizeAttenuation: false, fog: false })); beam.scale.setScalar(.008); beam.visible = false;
  thing(cape, 3000, () => {
    const WHITE = '#f4f3ee', parts = [tube(5.2, 3.9, 22, 0, 0, 0, WHITE, 24), tube(5, 5, .8, 0, 22, 0, '#e3e1da', 24), tube(2.7, 2.7, 3.6, 0, 22.8, 0, '#33414a', 12), paint(new THREE.SphereGeometry(3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 26.4, 0), WHITE), tube(.25, .1, 3, 0, 29, 0, '#8a8f94', 6)];
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; parts.push(box(.16, 1.3, .16, Math.cos(a) * 4.8, 23.4, Math.sin(a) * 4.8, '#e3e1da'), box(4.3, 2.4, .7, 0, 0, 0, WHITE, .05).rotateY(-a - Math.PI / 2).translate(Math.cos(a) * 16, 1.2, Math.sin(a) * 16)); }
    for (const [a, h] of [[0, 4], [1.6, 9], [3.2, 14], [4.7, 18]]) parts.push(box(.8, 1.3, .3, 0, 0, 0, '#2c3a44').translate(0, h, 5.1 - h * .058).rotateY(a));
    parts.push(box(14, 5, 8, 11, 2.5, -4, '#eceae2', .05), box(14.6, .5, 8.6, 11, 5.2, -4, '#a9452f'));
    const m = solid(parts); m.scale.setScalar(1.45); const y = floor(cape) - .3; beam.userData.y = y + 36; m.userData.y = y; return m;
  });

  const keep = world.hides, P3 = {};
  world.hides = (x, z, r, top) => {
    const q = T.near(x, z), p = T.pos(q.s, T.axis(q.s), P3), e = (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h) - T.width(q.s) / 2;
    if (Math.abs(e) < 30 && within(SHOPS, q.s) || e > 0 && e < 90 && within(SAND, q.s) || e > 0 && e < 220 && within(LONGPAN, q.s) || e < 0 && e > -200 && within(PASTURE, q.s)) return true;
    for (const [c, far] of [[gate, 40], [cape, 30], [plant, 340]]) if (Math.hypot(x - c.x, z - c.z) < far) return true;
    return keep?.(x, z, r, top) ?? false;
  };

  const NAMES = ['海角冰室', '南風潛水', '阿嬤鴨肉冬粉', '浪花衝浪', '月光民宿', '洋蔥小館', '珊瑚雜貨', '星砂咖啡', '島嶼泰味', '綠豆蒜本舖', '椰影燒烤', '落山風茶飲', '船長海產', '貝殼小舖'];
  const signs = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64 * NAMES.length; const g = c.getContext('2d');
    const BACK = ['#b5372b', '#f2e4bf', '#1f5f8b', '#2f7a58', '#e08a1e', '#f4f4f0', '#6d3b7a', '#c94f6d', '#1d1d24', '#d9b21f', '#8a4b2a', '#177c78', '#e9e2cf', '#d2502f'], DARK = [1, 5, 9, 12];
    NAMES.forEach((name, i) => { g.fillStyle = BACK[i]; g.fillRect(0, i * 64, 512, 64); g.fillStyle = DARK.includes(i) ? '#4a2318' : '#ffffff'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 256, i * 64 + 34); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .12, roughness: .8 });
  })();
  const board = (i, w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / NAMES.length); return g; };
  const paving = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), R = rng(233); g.fillStyle = '#6d675e'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { g.fillStyle = ['#a89c8a', '#b2a794', '#9e9382', '#a9806c', '#afa593'][R() * R() * 5 | 0]; g.fillRect(x + 1, y + 1, 30, 30); for (let n = 0; n < 26; n++) { g.fillStyle = R() < .5 ? '#00000020' : '#ffffff20'; g.fillRect(x + 2 + R() * 27, y + 2 + R() * 27, 2, 2); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
  })();
  const scarp = rockMaterial('#e2d9bd', false); scarp.side = THREE.DoubleSide;
  const ripples = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), img = g.createImageData(256, 256), R = rng(347);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const w = Math.sin((x + 11 * Math.sin(y / 256 * Math.PI * 4) + 5 * Math.sin((x + y) / 256 * Math.PI * 10)) / 256 * Math.PI * 24), v = clamp(222 + 34 * Math.sign(w) * Math.abs(w) ** .6 + (R() - .5) * 30, 0, 255);
      img.data.set([v, v * .985, v * .95, 255], (y * 256 + x) * 4);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  })();
  const bulbs = new THREE.MeshBasicMaterial({ vertexColors: true });
  const glass = new THREE.MeshBasicMaterial({ color: '#ffd58a' });
  const bodies = std({ side: THREE.DoubleSide }), stones = rockMaterial('#645e56', false), water = new THREE.MeshStandardMaterial({ color: '#405a50', roughness: .12, metalness: .3 });
  const lamps = new Set(), dunes = std({ side: THREE.DoubleSide, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
  const leaf = (() => {
    const Q = quads(), rim = [[0, 0, -.1], [.34, .1, .08], [.4, .16, .42], [.22, .12, .72], [0, .06, .92], [-.22, .12, .72], [-.4, .16, .42], [-.34, .1, .08]];
    rim.forEach((v, i) => Q.tri([0, .03, .3], rim[(i + 1) % 8], v, i % 2 ? '#3f7a33' : '#4f8c3a'));
    Q.quad([-.018, -.55, 0], [.018, -.55, 0], [.018, 0, .12], [-.018, 0, .12], '#6d8a44');
    return Q.geometry();
  })();
  const leaves = std({ side: THREE.DoubleSide, roughness: .8 });
  const pandan = (() => {
    const R = rng(91), Q = quads(), crown = (cx, cy, cz, k) => {
      for (let i = 0; i < 30; i++) {
        const a = i / 30 * 6.283 + R() * .5, lift = (R() - .25) * 1.3, len = (.75 + R() * .5) * k, c = Math.cos(a), n = Math.sin(a), w = .075 * k, hex = ['#2d5220', '#3b6427', '#24451d', '#4d7430'][R() * 4 | 0];
        const mx = cx + c * len * .6, my = cy + Math.sin(lift) * len * .6 + .18 * k, mz = cz + n * len * .6, ex = cx + c * len * 1.15, ey = my - (.2 + R() * .35) * k, ez = cz + n * len * 1.15;
        Q.quad([cx - n * w, cy, cz + c * w], [cx + n * w, cy, cz - c * w], [mx + n * w, my, mz - c * w], [mx - n * w, my, mz + c * w], hex);
        Q.tri([mx - n * w, my, mz + c * w], [mx + n * w, my, mz - c * w], [ex, ey, ez], hex);
      }
    };
    const limb = (a, b, w) => Q.quad([a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [b[0] + w, b[1], b[2]], [b[0] - w, b[1], b[2]], '#6e6048');
    for (const [x, y, z, k] of [[0, 1.75, 0, 1], [.7, 1.15, .3, .8], [-.6, 1.25, -.35, .75], [-.2, .7, .65, .65], [.35, .6, -.6, .6]]) { limb([0, .5, 0], [x, y, z], .07); crown(x, y, z, k); }
    for (let i = 0; i < 5; i++) { const a = i * 1.26; limb([Math.cos(a) * .45, -.1, Math.sin(a) * .45], [0, .65, 0], .045); }
    return Q.geometry();
  })();
  const stone1 = boulder(1, .7, 7), coral = boulder(2, .9, 23);
  const pale = rockMaterial('#8f8574', false);

  const blades = (() => {
    const R = rng(57), Q = quads();
    for (let i = 0; i < 24; i++) {
      const a = R() * 6.283, r = R() * .42, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .25 + R() * .45, lean = .15 + R() * .4, c = Math.cos(a), n = Math.sin(a), w = .05;
      const hex = ['#3f5f20', '#53702a', '#6f7c32', '#33501c', '#857f40'][R() * 5 | 0], mx = x + c * lean * .45, mz = z + n * lean * .45;
      Q.quad([x - n * w, -.08, z + c * w], [x + n * w, -.08, z - c * w], [mx + n * w * .7, h * .7, mz - c * w * .7], [mx - n * w * .7, h * .7, mz + c * w * .7], hex);
      Q.tri([mx - n * w * .7, h * .7, mz + c * w * .7], [mx + n * w * .7, h * .7, mz - c * w * .7], [x + c * lean, h, z + n * lean], hex);
    }
    return Q.geometry();
  })();
  const bush = (() => {
    const R = rng(73), Q = quads();
    for (let i = 0; i < 140; i++) {
      const a = R() * 6.283, v = R() * 2 - 1, r = Math.sqrt(1 - v * v) * (.55 + R() * .45), x = Math.cos(a) * r, z = Math.sin(a) * r, y = v * .55 - Math.max(0, r - .6) * R() * 1.6, k = .13 + R() * .09, b = R() * 6.283;
      const hex = ['#2c4f1e', '#3f6a28', '#557a2c', '#27421c'][R() * 4 | 0];
      Q.tri([x, y, z], [x + Math.cos(b) * k, y + k * .3, z + Math.sin(b) * k], [x + Math.cos(b + 1.5) * k, y - k * .9, z + Math.sin(b + 1.5) * k], hex);
    }
    return Q.geometry();
  })();

  const skin = townSkin();
  const warm = () => {
    const g = new THREE.Group(), tiny = paint(new THREE.BoxGeometry(.1, .1, .1), '#888888'), dressed = new THREE.BoxGeometry(.1, .1, .1);
    dressed.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dressed.attributes.position.count * 3), 3)); dressed.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(dressed.attributes.position.count), 1));
    const town = new THREE.Mesh(dressed, skin); town.receiveShadow = true; g.add(town);
    const plate = new THREE.Mesh(board(0, .1, .1), signs); plate.receiveShadow = true; g.add(plate);
    for (const m of [paving, ripples]) { const sheet = new THREE.Mesh(paint(new THREE.PlaneGeometry(.1, .1), '#999999'), m); if (m.map) sheet.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(sheet.geometry.attributes.position.count * 2), 2)); sheet.receiveShadow = true; g.add(sheet); }
    for (const m of [scarp, bulbs, masonry, tiles, stones, pale, crags, limestone, dunes, signs, bodies, leaves, water, glass, std({ side: THREE.DoubleSide, roughness: .7 })]) { const a = new THREE.Mesh(tiny, m), b = new THREE.InstancedMesh(tiny, m, 1); a.receiveShadow = b.receiveShadow = true; g.add(a, b); }
    for (const t of things) { t.obj ??= t.make(); g.add(t.obj.clone()); }
    return g;
  };
  let warmed = false, greened = false;

  const P = {};
  const homes = HOUSES.map(([s, x, z]) => ({ s, x, z })).filter(h => !within(SHOPS, h.s) && Math.hypot(h.x - gate.x, h.z - gate.z) > 48 && Math.hypot(h.x - cape.x, h.z - cape.z) > 40);
  {
    const R = rng(808);
    for (const [a, b] of SETTLE) for (let s = a; s < b; s += 17) for (const e of [7, 21]) {
      if (within(SHOPS, s) || R() < (e > 10 ? .6 : .4)) continue;
      const f = frame(s + R() * 5, 1, e + R() * 4), g = R() < .5 ? frame(s + R() * 5, -1, e + R() * 4) : f;
      if (Math.hypot(g.x - gate.x, g.z - gate.z) > 48 && !homes.some(h => Math.hypot(h.x - g.x, h.z - g.z) < 13)) homes.push({ s, x: g.x, z: g.z });
    }
  }
  world.layers.push({
    *build(q) {
      const { s0, s1, origin: o, group } = q, R = rng(q.i * 4421 + 17), X = new THREE.Object3D();
      const add = (parts, mat, shadow = false) => { if (!parts.length) return; const g = mergeGeometries(parts); parts.forEach(p => p.dispose()); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = shadow; m.computeBoundingSphere?.(); group.add(m); return m; };
      const land = (x, z) => q.groundAt(x, z);
      const swarm = (list, geo, mat, shadow) => {
        if (!list.length) return;
        const m = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach(([x, y, z, sx, sy, sz, yaw, tip = 0], i) => { X.position.set(x, y, z); X.rotation.set(tip, yaw, 0, 'YXZ'); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(i, X.matrix); });
        m.receiveShadow = true; m.castShadow = !!shadow; m.computeBoundingSphere(); m.userData.shared = true; group.add(m);
      };
      const walls = [], lit = [];
      const WALL = ['#d9d2bf', '#c9b896', '#a9bcc2', '#d6c19f', '#9fb29c', '#c79a82', '#cfccc2'], ROOF = ['#6e706d', '#585e60', '#7d4c3c', '#465a66'];
      for (const h of homes) {
        if (h.s < s0 || h.s >= s1) continue;
        const near = T.near(h.x, h.z), c = T.pos(near.s, T.axis(near.s), {}), dx = c.x - h.x, dz = c.z - h.z, yaw = Math.atan2(dx, dz), w = 6 + R() * 4, d = 5 + R() * 2.5, tall = R() < .42 ? 6 : 3.3;
        if (!clear(h.x, h.z, Math.hypot(w, d) / 2 + 3.2)) continue;
        yield;
        const y = land(h.x, h.z); if (y < 1.1) continue;
        const col = WALL[R() * WALL.length | 0], roof = ROOF[R() * ROOF.length | 0], put = (g, list = walls) => list.push(g.rotateY(yaw).translate(h.x - o.x, y - o.y, h.z - o.z));
        const dim = k => '#' + COL.set(col).multiplyScalar(k).getHexString();
        put(box(w, tall + 2.4, d, 0, (tall - 2.4) / 2, 0, col, .1));
        put(box(w + .06, 1, d + .06, 0, .2, 0, dim(.55), .25));
        for (const [u, z, ww, dd] of [[0, d / 2, w + .4, .22], [0, -d / 2, w + .4, .22], [w / 2, 0, .22, d], [-w / 2, 0, .22, d]]) put(box(ww, .45, dd, u, tall + .2, z, dim(.8), .1));
        put(box(w, .12, d, 0, tall + .08, 0, roof, .2));
        for (let n = 0; n < 7; n++) { const u = (R() - .5) * (w - .6), len = .5 + R() * 1.6, side = R() < .5 ? 1 : -1; put(box(.08 + R() * .2, len, .02, u, tall - len / 2, side * (d / 2 + .012), dim(.62), .2)); }
        for (const [turn, half, span] of [[0, d / 2, w], [Math.PI, d / 2, w], [Math.PI / 2, w / 2, d], [-Math.PI / 2, w / 2, d]]) {
          const face = (g, list) => put(g.rotateY(turn), list);
          for (let floor = 0; floor < (tall > 4 ? 2 : 1); floor++) for (let k = 0, n = Math.floor(span / 2.4); k < n; k++) {
            const u = (k - (n - 1) / 2) * 2.3, door = !floor && k === 0 && !turn, y0 = floor * 2.9 + (door ? 1.05 : 1.7);
            face(box(1.45, door ? 2.25 : 1.35, .06, u, y0, half + .02, '#e6e4dc'));
            face(box(1.2, door ? 2.1 : 1.12, .08, u, y0 - (door ? .06 : 0), half + .04, door ? '#4a382c' : '#27363f'));
            if (!door) { face(box(.05, 1.12, .02, u, y0, half + .09, '#b9bcb8')); face(box(1.6, .1, .2, u, y0 - .72, half + .08, dim(.7))); }
            if (!door && R() < .3) { const g = new THREE.PlaneGeometry(1.05, .95).translate(u, y0, half + .1); g.deleteAttribute('uv'); face(g, lit); }
          }
        }
        if (R() < .75) { const u = (R() - .5) * w * .5, z = (R() - .5) * d * .5; for (const a of [-.4, .4]) for (const b of [-.4, .4]) put(box(.08, .5, .08, u + a, tall + .35, z + b, '#55595c')); put(paint(new THREE.CylinderGeometry(.6, .6, 1.2, 10).translate(u, tall + 1.2, z), '#aeb6ba', .1)); put(paint(new THREE.ConeGeometry(.62, .3, 10).translate(u, tall + 1.95, z), '#8f979b')); }
        if (R() < .5) put(box(.5, .34, .25, w / 2 + .1, 2.2, (R() - .5) * d * .6, '#cfd2d0'));
        if (tall < 4 && R() < .55) { put(box(w * .85, .12, 2.2, 0, 2.75, d / 2 + 1.1, roof, .25)); for (const u of [-w * .4, w * .4]) put(box(.12, 2.75, .12, u, 1.35, d / 2 + 2.1, '#77736a')); }
      }
      add(walls, bodies, true);
      if (lit.length) { const m = add(lit, glass); m.visible = night.value > .5; lamps.add(m); }
      yield;
      const pand = [], reef = [], G = rng(q.i * 911 + 3);
      const wet = (x, z) => shoreDist(x, z, .3);
      for (let s = Math.ceil(s0 / 6) * 6, n = 0; s < s1 && s < T.length; s += 6) {
        const f = frame(s, -1, 6); let a = 0; while (a < 420 && wet(f.x + f.nx * a, f.z + f.nz * a) > 0) a += 6;
        yield;
        const plant = (d, big, list) => {
          const x = f.x + f.nx * d + (G() - .5) * 5, z = f.z + f.nz * d + (G() - .5) * 5, k = big * (.75 + G() * .6), yaw = G() * 6.3;
          if (!clear(x, z, 8) || within(SHOPS, s)) return;
          const y = land(x, z); if (y < .5 || y > 30 || wet(x, z) < 2) return;
          list.push([x - o.x, y - o.y - .1, z - o.z, k, list === reef ? k * (.16 + G() * .14) : k * (.85 + G() * .3), k, yaw]);
        };
        if (a < 420) {
          if (noise(s / 90, 4.2) > .36) for (let k = 0; k < 3; k++) plant(a - 7 - G() * 9, 1.25, pand);
          for (let k = 0; k < 3; k++) if (noise(s / 55, 8.1 + k) > .45) plant(a - 2 - G() * 22, 2.1, reef);
        }
        for (let k = 0; k < 12; k++) { const d = 3 + G() ** 1.2 * Math.min(200, Math.max(10, a - 12)), x = f.x + f.nx * d, z = f.z + f.nz * d; if (noise(x / 31, z / 31) > .5) plant(d, 1.25, pand); else if (noise(x / 23 + 9, z / 23) > .66) plant(d, 1.3, reef); }
      }
      swarm(pand, pandan, leaves); yield;
      swarm(reef, coral, pale);
      yield;

      const clumps = [], hang = [], crop = [], H = rng(q.i * 733 + 11), Pa = {};
      let count = 0;
      for (let s = Math.ceil(s0 / 2) * 2; s < s1 && s < T.length; s += 2) {
        if (++count % 8 === 0) yield;
        if (within(SHOPS, s) || within(SAND, s)) continue;
        const base = T.pos(s, T.axis(s), Pa).y ?? 0;
        for (const side of [-1, 1]) {
          const f = frame(s, side, 0), spot = d => [f.x + f.nx * d + (H() - .5) * 2, f.z + f.nz * d + (H() - .5) * 2];
          for (let k = 0; k < 4; k++) {
            const [x, z] = spot(1.8 + H() ** 1.7 * 17);
            if (noise(x / 9, z / 9) < .3 || !clear(x, z, 2) || shoreDist(x, z, .3) < 3) continue;
            const y = land(x, z); if (y < .6) continue;
            const n = .55 + H() * .8;
            clumps.push([x - o.x, y - o.y, z - o.z, n, n * (.7 + H() * .7), n, H() * 6.3]);
          }
          for (let d = 1.5; d < 27; d += 2.4) {
            const x0 = f.x + f.nx * d, z0 = f.z + f.nz * d, y0 = land(x0, z0), rise = land(x0 + f.nx * 2.4, z0 + f.nz * 2.4) - y0;
            if (rise < 1.15 || y0 < base - 1.5) continue;
            const [x, z] = spot(d + H() * 2.4);
            if (!clear(x, z, 2)) continue;
            const y = land(x, z), patch = noise(x / 8 + 5, (z + y * 2) / 8), yaw = H() * 6.3;
            if (patch > .53 && H() < (rise > 3.6 ? .9 : .6)) { const r = .7 + H() * 1.3, u = x + f.nx * r * .55, w = z + f.nz * r * .55; if (clear(u, w, 1.4 + r)) crop.push([u - o.x, Math.min(land(u - f.nx * r * .7, w - f.nz * r * .7), land(u, w) - r * .5) - o.y + r * .1, w - o.z, r * 1.2, r * (.45 + H() * .4), r, yaw]); }
            if (H() < .5) { const r = .55 + H() * .85; if (clear(x, z, 1.2 + r)) hang.push([x - o.x, y - o.y + r * .15, z - o.z, r, r * (.8 + H() * .5), r, yaw]); }
            for (let k = 0; k < 1; k++) { const [u, w] = spot(d + H() * 2.4), r = .9 + H(); if (clear(u, w, 2.2)) clumps.push([u - o.x, land(u, w) - o.y - .15, w - o.z, r, r * (.8 + H() * .8), r, H() * 6.3]); }
          }
        }
      }
      swarm(clumps, blades, leaves); yield;
      swarm(hang, bush, leaves); yield;
      swarm(crop, stone1, stones);
      yield;
      const dry = [];
      for (const [a, b] of SAND) for (let s = Math.ceil(Math.max(s0, a) / 3) * 3; s < Math.min(s1, b); s += 3) for (let k = 0; k < 5; k++) { const f = frame(s, 1, 2 + H() ** 1.5 * 70), x = f.x + (H() - .5) * 4, z = f.z + (H() - .5) * 4; if (noise(x / 13, z / 13) < .42 || !clear(x, z, 3)) continue; const y = land(x, z); if (y < 1) continue; const r = .6 + H() * .9; dry.push([x - o.x, y - o.y + .25, z - o.z, r, r * .8, r, H() * 6.3]); }
      swarm(dry, blades, leaves);

      const shell = [], plates = [], pave = [], paveUv = [], glow = [], wire = [], shine = [], folk = [];
      const lamp = (x, y, z, hex) => glow.push(paint(new THREE.OctahedronGeometry(.12).translate(x, y, z), hex));
      const strand = (a, b, sag, n) => {
        let p = a;
        for (let i = 1; i <= n; i++) {
          const t = i / n, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], dx = c[0] - p[0], dy = c[1] - p[1], dz = c[2] - p[2], L = Math.hypot(dx, dy, dz);
          wire.push(paint(new THREE.BoxGeometry(.03, .03, L).rotateX(-Math.asin(dy / L)).rotateY(Math.atan2(dx, dz)).translate((p[0] + c[0]) / 2, (p[1] + c[1]) / 2, (p[2] + c[2]) / 2), '#2a2a2c'));
          if (i < n) lamp(c[0], c[1] - .14, c[2], ['#ffd27a', '#ffe9b0', '#ff9a5c', '#ffd27a', '#9fe0d0'][i % 5]);
          p = c;
        }
      };
      const paveY = (t, side, e) => {
        const road = T.pos(t, T.axis(t), {}).y - .05, h = out => { const f = frame(t, side, out); return Math.max(land(f.x, f.z), road) + .07; }, a = h(.15), b = h(7.4);
        return a + (b - a) * (e - .15) / 7.25;
      };
      const person = (x, z, yaw, act, seed, y) => {
        const R = rng(seed);
        folk.push(soul(R, { x, y, z, yaw, shirt: WEAR[R() * WEAR.length | 0] }, act));
      };
      for (const [a, b] of SHOPS) for (let s = Math.ceil(Math.max(s0, a) / 4) * 4; s < Math.min(s1, b); s += 4) for (const side of [-1, 1]) {
        const P4 = [[s, .15], [s + 4, .15], [s + 4, 7.4], [s, 7.4]].map(([t, e]) => { const f = frame(t, side, e); return [f.x - o.x, Math.max(land(f.x, f.z), T.pos(t, T.axis(t), {}).y - .05) + .07 - o.y, f.z - o.z, e, t]; });
        for (const i of [0, 1, 2, 0, 2, 3]) { const v = P4[i]; pave.push(v[0], v[1], v[2]); paveUv.push(v[3] / 3.2, v[4] / 3.2); }
      }
      for (const [a, b] of SHOPS) for (let n = Math.ceil(Math.max(s0, a) / 7.6); n * 7.6 < Math.min(s1, b); n++) for (const side of [-1, 1]) {
        const s = n * 7.6, G = rng(n * 131 + side + 7), f = frame(s, side, 10.6 + (n * 5 % 3) * .35), yaw = facing(f);
        if (!clear(f.x, f.z, 6)) continue;
        const y = land(f.x, f.z); if (y < 1) continue;
        yield;
        const base = T.pos(s, T.axis(s), {}).y + .05, i = (n * 3 + (side > 0 ? 7 : 0)) % NAMES.length, kind = (n * 7 + side + 8) % 4;
        const floors = [2, 3, 1.5, 2.5][(n * 3 + side + 4) % 4] + (G() < .25 ? .5 : 0), H0 = floors * 3.05, W = 6.5 + G() * .9, col = ['#e8ddc6', '#d9a679', '#a9c8d2', '#e6b3a4', '#c3d6ae', '#eeeae0', '#bfa9d0', '#e4c56a'][(n * 5 + side + 9) % 8];
        const put = (g, list = shell) => list.push(g.rotateY(yaw).translate(f.x - o.x, y - o.y, f.z - o.z));
        const drop = base - y;
        put(box(W, H0 + 1.6, 7, 0, (H0 - 1.6) / 2, 0, col, .08));
        if (kind === 0) for (const k of [-1, 1]) put(paint(new THREE.BoxGeometry(W + .5, .16, 4.3).rotateX(k * .42).translate(0, H0 + .85, k * 1.9), '#9a4d38', .25));
        else if (kind === 1) { put(box(W + .3, .5, 7.3, 0, H0 + .2, 0, '#8d8a82', .1)); put(box(W * .6, 1.5, .25, 0, H0 + 1.15, 3.4, col, .1)); put(box(W * .6 + .2, .16, .4, 0, H0 + 2, 3.4, '#f1ede2')); }
        else if (kind === 2) { put(box(W + .3, .25, 7.3, 0, H0 + .1, 0, '#8d8a82', .1)); for (let u = -W / 2 + .2; u <= W / 2; u += .55) put(box(.08, .9, .08, u, H0 + .65, 3.5, '#f1ede2')); put(box(W, .1, .12, 0, H0 + 1.12, 3.5, '#f1ede2')); put(box(2.6, 1.9, 2.6, W * .2, H0 + 1.1, -1.6, '#d8d2c4', .08)); }
        else { put(box(W + .3, .5, 7.3, 0, H0 + .2, 0, '#6f7a7c', .1)); put(paint(new THREE.CylinderGeometry(.75, .75, 1.5, 12).translate(-W * .22, H0 + 1.5, -1), '#b4bcc0', .08)); put(box(1.2, .7, 1.2, -W * .22, H0 + .6, -1, '#5c6064')); }
        put(box(W - .5, 2.6, .1, 0, 1.3, 3.52, '#2b2622'));
        if (i % 3 === 0) { put(box(W - 1, .95, .7, 0, .5, 3.75, '#7a5638', .3)); for (let k = -3; k <= 3; k++) put(box(.45, .35, .4, k * .72, 1.14, 3.8, ['#e2a23c', '#c2452f', '#6f9a3f', '#e8d9a0'][(k + 8) % 4], .3)); put(box(W - 1.2, 1, .05, 0, 2, 3.58, '#e0ad66', .3)); }
        else for (let k = -1; k <= 1; k++) { put(box((W - .9) / 3 - .12, 2, .06, k * (W - .9) / 3, 1.15, 3.58, k === (n % 3) - 1 ? '#6b4a32' : '#d9a35b', .5)); put(box(.06, 2, .03, k * (W - .9) / 3, 1.15, 3.62, '#4a3a2c')); }
        const awn = ['#a63f33', '#2c6d7a', '#d48a2a', '#4d7a3d', '#8a3f66', '#31548c'][(n * 5 + side + 12) % 6], shape = (n + side + 4) % 3;
        if (shape === 0) for (let k = 0, m = 9; k < m; k++) put(paint(new THREE.BoxGeometry(W / m, .07, 2).rotateX(.3).translate((k - (m - 1) / 2) * W / m, 2.95, 4.35), k % 2 ? '#f0ece0' : awn));
        else if (shape === 1) { put(paint(new THREE.BoxGeometry(W - .2, .12, 1.7).rotateX(.18).translate(0, 2.95, 4.3), awn, .2)); put(box(W - .2, .34, .06, 0, 2.62, 5.12, awn, .1)); }
        else { put(paint(new THREE.CylinderGeometry(1.15, 1.15, W - .4, 10, 1, false, 0, Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 2.35, 3.55), awn, .15)); }
        for (let fl = 1; fl + .5 <= floors; fl++) { const m = 1 + (n + fl + side + 4) % 3; for (let k = 0; k < m; k++) { const u = (k - (m - 1) / 2) * (W - .6) / m, ww = Math.min(2.6, (W - 1) / m - .2); put(box(ww + .22, 1.5, .08, u, fl * 3.05 + 1.7, 3.52, '#e6e4dc')); put(box(ww, 1.3, .1, u, fl * 3.05 + 1.7, 3.56, '#263640')); put(box(ww + .4, .1, .35, u, fl * 3.05 + .9, 3.64, '#8f8a80')); if (G() < .45) { const g = new THREE.PlaneGeometry(ww - .1, 1.2).translate(u, fl * 3.05 + 1.7, 3.62); g.deleteAttribute('uv'); put(g, shine); } } }
        put(box(6.1, .9, .06, 0, 3.55, 3.56, '#33302c')); put(board(i, 5.9, .78).translate(0, 3.55, 3.62), plates);
        if (G() < .45 && H0 > 6) put(board((i + 5) % NAMES.length, 2.6, .55).rotateZ(Math.PI / 2).translate(G() < .5 ? -W / 2 + .35 : W / 2 - .35, Math.min(H0 - 1.4, 5.8), 3.75), plates);
        const c = Math.cos(yaw), sn = Math.sin(yaw), world2 = (u, v, h) => [f.x - o.x + u * c + v * sn, base + h - o.y, f.z - o.z - u * sn + v * c];
        strand(world2(-3.8, 5.3, 3.5), world2(3.8, 5.3, 3.5), .35, 9);
        const near = frame(s, side, 3.4), far2 = frame(s, -side, 3.4);
        if (side > 0 && n % 3 === 0) strand([near.x - o.x, base + 6.2 - o.y, near.z - o.z], [far2.x - o.x, base + 6.2 - o.y, far2.z - o.z], .7, 22);
        if (side > 0 && n % 3 === 0) for (const q of [near, far2]) wire.push(box(.14, 6.3, .14, q.x - o.x, base + 3.1 - o.y, q.z - o.z, '#4c4f52'));
        if (world.roadDist(f.x, f.z) > 6 && (n + side) % 2 === 0) {
          const g = frame(s + 1.5, side, 5.2), gy = paveY(s + 1.5, side, 5.2), face = facing(g) , stall = (p, list = shell) => list.push(p.rotateY(face).translate(g.x - o.x, gy - o.y, g.z - o.z)), hue = ['#c5402f', '#e2a120', '#2f7f9a', '#4f8a3c'][(n + 8) % 4];
          stall(box(2.2, .9, .9, 0, .45, 0, '#8f8a80', .2)); stall(box(2.3, .08, 1, 0, .93, 0, '#d8d5cc'));
          for (let k = -2; k <= 2; k++) stall(box(.3, .18, .5, k * .42, 1.06, 0, ['#e2a23c', '#b8432f', '#7ca447', '#efe2b0'][(k + 6) % 4], .4));
          for (const u of [-1.05, 1.05]) stall(box(.06, 1.6, .06, u, 1.7, -.4, '#55585a'));
          for (let k = -3; k <= 3; k++) stall(paint(new THREE.BoxGeometry(.34, .06, 1.5).rotateX(.14).translate(k * .34, 2.45, 0), k % 2 ? '#f0ece0' : hue));
          for (let k = -2; k <= 2; k++) { const p = new THREE.OctahedronGeometry(.09).translate(k * .5, 2.22, .68).rotateY(face).translate(g.x - o.x, gy - o.y, g.z - o.z); glow.push(paint(p, '#ffd27a')); }
          const cy = Math.cos(face), sy = Math.sin(face);
          person(g.x - .5 * cy - .85 * sy, g.z + .5 * sy - .85 * cy, face + Math.PI, 0, n * 97 + side + 5, gy);
          person(g.x + .55 * cy + 1.05 * sy, g.z - .55 * sy + 1.05 * cy, face + (side > 0 ? .25 : -.25), n % 3 ? 4 : 0, n * 89 + side + 11, gy);
        }
        for (let k = 0; k < 3; k++) if (G() < .3) { const at = s - 3 + G() * 6, e = 3.5 + G() * .55, g = frame(at, side, e), act = [6, 0, 0, 4, 6, 2, 5, 0][G() * 8 | 0]; person(g.x, g.z, facing(g) + (act === 6 || act === 2 ? Math.PI : G() * 6.3), act, n * 113 + side * 7 + k + 9, paveY(at, side, e)); }
      }
      for (const [a, b] of SHOPS) for (let s = Math.ceil(Math.max(s0, a) / 2.4) * 2.4; s < Math.min(s1, b); s += 2.4) for (const side of [-1, 1]) {
        const A = frame(s, side, 2.9), B = frame(s + 2.4, side, 2.9), dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), y = T.pos(s, T.axis(s), {}).y + .08 - o.y, turn = Math.atan2(dx, dz);
        wire.push(box(.09, 1.05, .09, A.x - o.x, y + .5, A.z - o.z, '#d8dad6'));
        for (const h of [.62, .98]) wire.push(paint(new THREE.BoxGeometry(.06, .07, L).rotateY(turn).translate((A.x + B.x) / 2 - o.x, y + h, (A.z + B.z) / 2 - o.z), '#d8dad6'));
      }
      add(shell, bodies, true); yield;
      add(plates, signs); add(wire, bodies); yield;
      CROWD.add(group, folk, group); yield;
      if (glow.length) add(glow, bulbs);
      if (shine.length) { const m = add(shine, glass); m.visible = night.value > .5; lamps.add(m); }
      if (pave.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pave, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(paveUv, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, paving); m.receiveShadow = true; group.add(m); }
      yield;

      const shade = [], herd = [], reefs = [], SG = rng(q.i * 577 + 9);
      for (let s = Math.ceil(Math.max(s0, 28550) / 11) * 11; s < Math.min(s1, 29150); s += 11) {
        const f = frame(s, 1, 1); let a = 6; while (a < 200 && shoreDist(f.x + f.nx * a, f.z + f.nz * a, .3) > 0) a += 4;
        if (a >= 200 || a < 18) continue;
        const d = a - 5 - SG() * 8, x = f.x + f.nx * d, z = f.z + f.nz * d, y = Math.max(.3, land(x, z));
        if (!clear(x, z, 8)) continue;
        const hex = ['#d8483a', '#e9b52e', '#2f8fc0', '#f2efe6', '#3f9e6a'][SG() * 5 | 0];
        shade.push(paint(new THREE.ConeGeometry(1.5, .55, 10).translate(x - o.x, y + 2.1 - o.y, z - o.z), hex, .25), box(.08, 2.1, .08, x - o.x, y + 1 - o.y, z - o.z, '#8a8a86'), box(1.9, .1, .7, x - o.x + 1.2, y + .35 - o.y, z - o.z, '#e8e4da'));
      }
      for (let s = Math.ceil(Math.max(s0, 32000) / 34) * 34; s < Math.min(s1, 32650); s += 34) {
        const e = 16 + SG() * 26, head = SG() * 6.3;
        for (let n = 0; n < 1 + (SG() * 3 | 0); n++) {
          const f = frame(s + SG() * 14, -1, e + SG() * 9); if (!clear(f.x, f.z, 9)) continue;
          const y = land(f.x, f.z); if (y < 1) continue;
          const hex = SG() < .65 ? '#8a5a32' : '#3d3632', yaw = head + SG() * 1.6, part = g => herd.push(g.rotateY(yaw).translate(f.x - o.x, y - o.y, f.z - o.z));
          part(paint(new THREE.SphereGeometry(.6, 10, 8).scale(.8, .85, 1.55).translate(0, 1.08, 0), hex, .1));
          part(paint(new THREE.SphereGeometry(.26, 8, 6).scale(.8, .9, 1.3).translate(0, 1.28, 1.14), hex, .1));
          for (const u of [-.26, .26]) for (const v of [-.6, .6]) part(box(.16, .8, .17, u, .4, v, hex));
          for (const u of [-.18, .18]) part(box(.06, .26, .06, u, 1.6, 1.08, '#d9ceb0'));
        }
      }
      add(shade, bodies); add(herd, bodies, true);
      for (let s = Math.ceil(Math.max(s0, 42800) / 5) * 5; s < Math.min(s1, 46300); s += 5) {
        if (noise(s / 45, 2.7) < .5) continue;
                const f = frame(s, 1, 1); let a = 8; while (a < 260 && shoreDist(f.x + f.nx * a, f.z + f.nz * a, .3) > 0 && land(f.x + f.nx * (a + 8), f.z + f.nz * (a + 8)) > land(f.x + f.nx * a, f.z + f.nz * a) - 5) a += 6;
        for (let k = along(s) > .5 ? 2 : 0; k < 7; k++) { const d = k < 2 ? a + (SG() - .5) * 9 : 6 + SG() * (edgeAt(s) - 9), x = f.x + f.nx * d, z = f.z + f.nz * d; if (!clear(x, z, 7)) continue; const y = land(x, z); if (y < .8) continue; const r = .7 + SG() * (k < 3 ? 2.8 : 1.1); reefs.push([x - o.x, y - o.y - r * .2, z - o.z, r, r * (.45 + SG() * .45), r * .85, SG() * 6.3]); }
      }
      swarm(reefs, stone1, limestone);
      yield;
      const face = [], lip = [], CG = rng(q.i * 379 + 5);
      {
        const col = (t) => {
          const e = edgeAt(t), top = frame(t, 1, e - 5 - 4 * noise(t / 4.3, 2.2)), y1 = land(top.x, top.z) + .15, out = [[top.x, y1, top.z]];
          const foot = frame(t, 1, e + 16), y0 = Math.min(y1 - 3, land(foot.x, foot.z) - 3) * along(t) + (y1 - 3) * (1 - along(t));
          for (let r = 0; r <= 8; r++) {
            const u = r / 8, jut = e + 2 + u * u * 11 + (noise(t / 5 + r * .5, r * 1.7) - .45) * 9 * Math.min(1, .3 + r / 2) + Math.abs(noise(t / 11, 4.4) - .5) * 14 * (.4 + u) + (r % 3 === 1 ? 2.4 : 0), f = frame(t, 1, jut);
            out.push([f.x, y1 - .5 - (y1 - y0) * u + (r && r < 8 ? (noise(t / 7, r * 3.1) - .5) * 5 : 0), f.z]);
          }
          return out;
        };
        let prev = null;
        for (let s = Math.ceil(Math.max(s0, 43350) / 3) * 3; s <= Math.min(s1 + 3, 45750); s += 3) {
          const now = col(s);
          if (prev) for (let r = 0; r < now.length - 1; r++) {
            const A = prev[r], B = now[r], C2 = now[r + 1], D = prev[r + 1];
            for (const V of [A, B, C2, A, C2, D]) face.push(V[0] - o.x, V[1] - o.y, V[2] - o.z);
          }
          if (prev && CG() < .8) { const v = now[CG() < .7 ? 0 : 3], r = .5 + CG() * 1.5; lip.push([v[0] - o.x, v[1] - o.y - r * .35, v[2] - o.z, r * 1.3, r * .6, r, CG() * 6.3]); }
          prev = now;
          if (s % 30 === 0) yield;
        }
      }
      if (face.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(face, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, scarp); m.receiveShadow = true; group.add(m); }
      swarm(lip, stone1, scarp);
      yield;

      const sp = [], sc = [], su = [];
      const grain = (V) => { const k = .84 + .22 * noise(V[3] / 9, V[4] / 9) + .12 * noise(V[3] / 2.3, V[4] / 31) - (noise(V[3] / 31 + 3, V[4] / 6) > .64 ? .16 : 0); sp.push(V[0], V[1], V[2]); su.push((V[3] * .8 + V[4] * .6) / 9, (V[4] * .8 - V[3] * .6) / 9); COL.set('#d3ad72'); sc.push(COL.r * k, COL.g * k, COL.b * k); };
      const at1 = (t, d, up = .22) => { const f = frame(t, 1, d); return [f.x - o.x, land(f.x, f.z) + up - o.y, f.z - o.z, f.x, f.z]; };
      for (const [a, b] of SAND) for (let s = Math.ceil(Math.max(s0, a) / 4) * 4; s < Math.min(s1, b); s += 4) {
        const edge = Math.min(1, (s - a) / 120, (b - s) / 120);
        yield;
        for (let d = .12; d < 108; d += 4) {
          const up = d < 4 ? .07 : .22, A = at1(s, d, up), B = at1(s + 4, d, up), C2 = at1(s + 4, d + 4), D = at1(s, d + 4);
          if (A[1] + o.y < .8 || C2[1] + o.y < .8) break;
          if (noise(A[3] / 17, A[4] / 17) * .5 + noise(d / 30, s / 80) * .5 > (d < 4 ? .3 + .42 * edge : .34 + .42 * edge)) continue;
          for (const V of [A, B, C2, A, C2, D]) grain(V);
        }
        for (let d = .1; d < 2.2; d += 2) { const L = frame(s, -1, d); if (noise(L.x / 7, L.z / 7) > .34 + .2 * edge) continue; const put = (t, e) => { const f = frame(t, -1, e); return [f.x - o.x, land(f.x, f.z) + .08 - o.y, f.z - o.z, f.x, f.z]; }; const A = put(s, d), B = put(s + 4, d), C2 = put(s + 4, d + 1.6), D = put(s, d + 1.6); for (const V of [A, C2, B, A, D, C2]) grain(V); }
      }
      for (let n = 0; n < 7; n++) {
        const s = 46600 + n * 108 + hash(n, 2) * 40; if (s < s0 || s >= s1) continue;
        let prev = null;
        for (let d = 8; d < 330; d += 5) {
          const k = Math.min(1, d / 260), half = (15 - 9 * k) * (.6 + .7 * noise(d / 23, n * 3)), sway = (noise(d / 60, n * 5 + 1) - .5) * 40;
          const row = [-1, -.33, .33, 1].map(u => at1(s + sway + u * half, d, .34));
          if (row[1][1] + o.y < .7) break;
          if (prev) for (let j = 0; j < 3; j++) for (const V of [prev[j], row[j], row[j + 1], prev[j], row[j + 1], prev[j + 1]]) grain(V);
          prev = row;
        }
        yield;
      }
      if (sp.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, ripples); m.receiveShadow = true; group.add(m); }
      yield;

    },
    drop(info) { for (const m of lamps) if (info.group.children.includes(m)) lamps.delete(m); },
    update(dt, st) {
      const o = st.o;
      rockU.uRockO.value.set(o.x, o.y, o.z); rockU.uRockClock.value += dt;
      if (!greened) { greened = true; regreen(world.land.mat); }
      if (!beam.parent) st.scene.add(beam);
      if (!warmed) { warmed = true; world.prepare?.([warm()]); }
      const here = T.pos(clamp(st.s, 0, T.length - 1), 0, P), dark = night.value > .5;
      const fine = weather.pick !== 'fog' && weather.rainAt(st.s) < .02 && !dark ? .35 : 1;
      thin.value += clamp(fine - thin.value, -(dt || .016) * .4, (dt || .016) * .4);
      let made = false;
      for (const t of things) {
        const d = Math.hypot(t.at.x - here.x, t.at.z - here.z);
        if (!t.added && d < t.far && !made) { made = true; t.added = true; t.y0 = t.obj.userData.y ?? 0; st.scene.add(t.obj); }
        if (t.added) { t.obj.visible = d < t.far + 200; t.obj.position.set(t.at.x - o.x, t.y0 - o.y, t.at.z - o.z); if (t.obj.rotor && t.obj.visible) t.obj.rotor.rotation.z += dt * 1.1; }
      }
      for (const m of lamps) m.visible = dark;
      beam.visible = dark && beam.userData.y > 0 && Math.hypot(cape.x - here.x, cape.z - here.z) < 1600; beam.position.set(cape.x - o.x, (beam.userData.y ?? 0) - o.y, cape.z - o.z);
    },
    dispose() {},
  });
}
