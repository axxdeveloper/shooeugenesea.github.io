import * as THREE from 'three';
import { noise, rng } from '../track.js';
import { night as dark } from '../relief.js';
import { clamp, lerp, smooth } from '../track.js';
import freeway, { peaks, canvasTex, banks, riverbed } from '../freeway/scenery.js';
import { ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL } from './config.js';

const CUTS = [[15200, 15950], [22300, 23400], [29400, 30200], [37100, 38000]];
const LEFT = [[6900, 7600], [11000, 11700], [45200, 45900], [48300, 49100]];
const ramp = list => s => { const c = list.find(([a, b]) => s >= a && s <= b); return c ? Math.min(1, (s - c[0]) / 60, (c[1] - s) / 60) : -1; };
const cutH = ramp(CUTS), leftH = ramp(LEFT);
const SEA = [2600, 13800], PORT = [45000, 54600], CLIFF = [32500, 35800];
const within = (s, [a, b], m = 0) => s > a - m && s < b + m;
const WALLS = [[1450, 2500, 0], [12200, 13000, -1], [20600, 21700, 0], [35900, 36250, 0], [46900, 47700, -1], [52900, 53700, -1]];
const HALLS = [6700, 44100];

const CROPS = [
  [5, ['paddy', 'paddy', 'pond', 'paddy', 'pond', 0]], [10, ['soil', 0, 'pond', 'paddy', 0, 'paddy']], [16, ['paddy', 'soil', 'paddy', 'pine', 0, 'paddy']], [22, [0, 'bamboo', 'mango', 0, 0, 'mango']],
  [30, ['paddy', 'paddy', 'paddy', 'paddy', 'soil', 'paddy']], [36, ['soil', 'soil', 'soil', 'paddy', 'soil', 0]], [40, ['banana', 'paddy', 'banana', 'banana', 'paddy', 'banana']], [45, ['guava', 'paddy', 'guava', 'soil', 0, 'paddy']],
  [56, ['red', 0, 'red', 'soil', 'paddy', 'bamboo']],
];

function frame(T, [a, b]) {
  const list = [], p = {}, q = {};
  for (let s = a - 600; s <= b + 600; s += 100) { T.pos(s, 0, p); T.pos(s, 20, q); list.push([s, p.x, p.z, (q.x - p.x) / 20, (q.z - p.z) / 20]); }
  const xs = list.map(e => e[1]), zs = list.map(e => e[2]), box = [Math.min(...xs) - 7000, Math.max(...xs) + 7000, Math.min(...zs) - 7000, Math.max(...zs) + 7000];
  return (x, z) => {
    if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) return null;
    let best = 1e18, at = null;
    for (const e of list) { const d = (x - e[1]) ** 2 + (z - e[2]) ** 2; if (d < best) best = d, at = e; }
    const dx = x - at[1], dz = z - at[2], along = dx * at[4] - dz * at[3];
    if (Math.abs(along) > 160) return null;
    return { s: at[0] + along, d: dx * at[3] + dz * at[4] };
  };
}

function shape(world) {
  const T = world.T, sea = frame(T, SEA), port = frame(T, PORT), cliff = frame(T, [30600, 35800]);
  world.shapers.push((x, z, h) => {
    let m = sea(x, z);
    if (m && m.d > 16) {
      const w = smooth(SEA[0] - 500, SEA[0] + 200, m.s) * (1 - smooth(SEA[1] - 200, SEA[1] + 500, m.s));
      if (w > 0) {
        const d = m.d, plain = d < 250 ? Math.min(h, lerp(T.roadY(m.s) - 5, 5, smooth(16, 190, d))) : d < 400 ? lerp(Math.min(h, 5), 1.3, (d - 250) / 150) : d < 480 ? lerp(1.3, -.9, (d - 400) / 80) : -7;
        return lerp(h, plain, d < 250 ? w : smooth(0, .35, w));
      }
    }
    m = port(x, z);
    if (m && m.d > 16) {
      const w = smooth(PORT[0] - 400, PORT[0] + 300, m.s) * (1 - smooth(PORT[1], PORT[1] + 500, m.s));
      if (w > 0) return lerp(h, m.d > 1150 ? -7 : m.d > 620 ? Math.min(h, 4) : Math.min(h, lerp(T.roadY(m.s) - 7, 4, smooth(16, 620, m.d))), m.d > 1150 ? smooth(0, .35, w) : w);
    }
    m = cliff(x, z);
    if (m && m.d < -18 && m.d > -900 && within(m.s, [30900, 35600])) return Math.min(h, lerp(h, T.roadY(m.s) - 9, smooth(30900, 31500, m.s) * (1 - smooth(35200, 35600, m.s))));
    return h;
  });
}

function wall(T, base) {
  const cols = 660, rows = 18, p = [], c = [], ix = [], P = {}, col = new THREE.Color(), R = rng(91);
  const lit = new THREE.Color('#d27c48'), mid = new THREE.Color('#a84e2a'), deep = new THREE.Color('#5e2816'), sand = new THREE.Color('#dba676'), leaf = new THREE.Color('#33522a');
  for (let i = 0; i <= cols; i++) {
    const s = CLIFF[0] - 300 + (CLIFF[1] - CLIFF[0] + 600) * i / cols, env = smooth(CLIFF[0] - 300, CLIFF[0] + 250, s) * (1 - smooth(CLIFF[1] - 250, CLIFF[1] + 300, s));
    const warp = s + noise(s / 90, 2.2) * 70, tri = v => Math.abs((v % 1) - .5) * 2, rib = tri(warp / 105), fine = tri(warp / 31 + noise(s / 50, 5) * .8), peak = tri(warp / 210 + noise(s / 300, 4));
    const top = env * (135 + 75 * noise(s / 420, 8) + 80 * peak ** 3 + 38 * (1 - rib) + 22 * fine ** 2), floor = T.roadY(clamp(s, 0, T.length - 1)) - 14;
    for (let j = 0; j <= rows + 2; j++) {
      const k = Math.min(1, j / rows), gully = rib ** 1.4 * 74 + fine * 24;
      let d = -(290 + 190 * k ** 1.5) - gully * Math.sin(Math.PI * Math.min(.95, k * .85 + .1)) - (R() - .5) * 7, y = floor + top * k ** .78 + (j && j < rows ? (R() - .5) * 6 : 0);
      if (j > rows) d -= (j - rows) * 130, y = j === rows + 1 ? floor + top * .72 : floor - 30;
      T.pos(clamp(s + (R() - .5) * 4, 0, T.length - 1), 0, P);
      const Q = {}; T.pos(clamp(s, 0, T.length - 1), 20, Q);
      p.push(P.x + (Q.x - P.x) / 20 * d - base.x, y, P.z + (Q.z - P.z) / 20 * d - base.z);
      col.copy(mid).lerp(rib < .45 ? lit : deep, Math.min(1, Math.abs(rib - .45) * 2.4));
      if (noise(y / 9, s / 260) > .66) col.lerp(sand, .55);
      if (k < .2 && noise(s / 23, j * 1.3) > .5 - (.2 - k) * 2 || j >= rows - 1 && noise(s / 31, 3.1) > .52 || j > rows) col.copy(leaf);
      col.multiplyScalar((.86 + .22 * R()) * (1.08 - .42 * rib ** 2 - .16 * fine ** 2)); c.push(col.r, col.g, col.b);
      if (i && j) { const a = i * (rows + 3) + j; ix.push(a - rows - 4, a - 1, a - rows - 3, a - rows - 3, a - 1, a); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); g.dispose();
  return new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#140804' }));
}

function parts() {
  const p = [], c = [], col = new THREE.Color();
  const add = (g, x, y, z, color, ry = 0) => {
    const n = g.index ? g.toNonIndexed() : g; n.rotateY(ry); n.translate(x, y, z); col.set(color);
    const a = n.attributes.position.array; for (let i = 0; i < a.length; i += 3) p.push(a[i], a[i + 1], a[i + 2]), c.push(col.r, col.g, col.b);
  };
  const box = (w, h, d, x, y, z, color, ry) => add(new THREE.BoxGeometry(w, h, d), x, y, z, color, ry);
  const mesh = extra => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, ...extra })); };
  return { add, box, mesh };
}

function harbour() {
  const { add, box, mesh } = parts(), R = rng(17);
  box(440, 5, 2400, 960, 2, 0, '#b9b4a8');
  for (let k = 0; k < 4; k++) {
    const z = (k - 1.5) * 250, x = 900;
    for (let b = 0; b < 12; b++) add(new THREE.CylinderGeometry(32 - (b + 1) * 1.1, 32 - b * 1.1, 38, 16, 1, true), x, 23 + b * 38, z, b > 4 && b % 2 ? '#b02a1c' : '#d9d2c4');
    box(170, 110, 180, x - 150, 60, z, '#8e969b'); box(176, 12, 186, x - 150, 121, z, '#5d6a74'); box(90, 46, 130, x - 20, 28, z + 60, '#cfc8ba');
  }
  for (let k = 0; k < 7; k++) {
    const z = -1150 + k * 330 + (k % 2) * 80, x = 1150;
    for (const [ox, oz] of [[-48, -40], [-48, 40], [48, -40], [48, 40]]) box(12, 170, 12, x + ox, 88, z + oz, '#d5482c');
    box(118, 15, 96, x, 176, z, '#d5482c'); box(270, 16, 20, x + 80, 195, z, '#e3e0d8'); box(18, 80, 18, x - 8, 238, z, '#d5482c'); box(32, 24, 32, x + 140, 172, z, '#e8e6e0');
  }
  for (let k = 0; k < 170; k++) box(18, 7 * (1 + (R() * 4 | 0)), 40, 1030 + R() * 80, 12, -1150 + R() * 2300, ['#a8462f', '#2f6690', '#c9a13a', '#3d7a57', '#d8d5cc'][k % 5]);
  for (let k = 0; k < 14; k++) add(new THREE.CylinderGeometry(38, 38, 40, 18), 790 + (k % 2) * 90, 24, 560 + (k >> 1) * 96, '#e2e0d8');
  for (const [x, z, turn] of [[1290, -760, 0], [1330, 100, 0], [1750, -250, .5], [2150, 700, -.4], [1900, -1500, .2], [2900, 200, 1.1]]) {
    const at = (w, h, d, u, y, v, color) => box(w * 1.8, h * 2.2, d * 1.5, x + u * 1.8 * Math.cos(turn) + v * 1.5 * Math.sin(turn), y * 2.2, z - u * 1.8 * Math.sin(turn) + v * 1.5 * Math.cos(turn), color, turn);
    at(38, 9, 230, 0, 4, 0, '#8c2f26'); at(38, 9, 230, 0, 13, 0, '#27364a'); at(30, 34, 30, 0, 34, 88, '#eeebe2'); at(10, 16, 10, 0, 58, 92, '#c4392a');
    for (let k = 0; k < 4; k++) at(30, 9, 34, 0, 22, -78 + k * 40, ['#a8462f', '#2f6690', '#c9a13a', '#3d7a57'][k]);
  }
  for (let k = 0; k < 220; k++) { const x = 420 + R() * 300, z = -1700 + R() * 3400, h = 8 + R() ** 3 * 34; box(16 + R() * 26, h, 16 + R() * 30, x, 4 + h / 2, z, ['#d9d4c8', '#b7b2a8', '#c98f76', '#9fb0b8', '#e8e5dc'][R() * 5 | 0]); }
  return mesh({ emissive: '#140f0a', fog: false });
}

function turbineRow(world, T) {
  const root = new THREE.Group(), P = {}, Q = {}, o = new THREE.Object3D(), spots = [];
  for (let k = 0, s = 3300; s <= 12600; s += 310, k++) {
    const d = [165, 240, 190, 290][k % 4]; T.pos(s, 0, P); T.pos(s, 20, Q);
    const hx = (Q.x - P.x) / 20, hz = (Q.z - P.z) / 20;
    spots.push({ x: P.x + hx * d, z: P.z + hz * d, face: Math.atan2(-hz, hx) - .35, a: k * 1.7, w: .85 + (k % 5) * .08 });
  }
  const base = spots[0], white = new THREE.MeshLambertMaterial({ color: '#e4e9ec', emissive: '#1a2126' }), side = white.clone(); side.side = THREE.DoubleSide;
  const tower = new THREE.CylinderGeometry(3, 5.6, 82, 10).translate(0, 41, 0), head = new THREE.BoxGeometry(6, 6, 14).translate(0, 83, 1.2);
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute([-2.4, 2, 0, 6, 10, 0, 1.4, 42, 0, -2.4, 2, 0, 1.4, 42, 0, -1.2, 40, 0], 3)); blade.computeVertexNormals();
  const n = spots.length, towers = new THREE.InstancedMesh(tower, white, n), heads = new THREE.InstancedMesh(head, white, n), rotors = new THREE.InstancedMesh(blade, side, n * 3), lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(1.2, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff3b30' }), n);
  for (const m of [towers, heads, rotors, lamps]) m.frustumCulled = false, root.add(m);
  spots.forEach((t, i) => {
    t.y = Math.max(0, world.land.raw(t.x, t.z)); o.position.set(t.x - base.x, t.y, t.z - base.z); o.rotation.set(0, t.face, 0); o.scale.setScalar(1); o.updateMatrix(); towers.setMatrixAt(i, o.matrix); heads.setMatrixAt(i, o.matrix);
    o.position.y = t.y + 87; o.updateMatrix(); lamps.setMatrixAt(i, o.matrix);
  });
  return {
    root, base,
    spin(dt, night) {
      lamps.visible = night > .5;
      spots.forEach((t, i) => {
        t.a += t.w * dt;
        for (let k = 0; k < 3; k++) { o.position.set(t.x - base.x + Math.sin(t.face) * 9.5, t.y + 83, t.z - base.z + Math.cos(t.face) * 9.5); o.rotation.set(0, t.face, 0); o.rotateZ(t.a + k * Math.PI * 2 / 3); o.updateMatrix(); rotors.setMatrixAt(i * 3 + k, o.matrix); }
      });
      rotors.instanceMatrix.needsUpdate = true;
    },
  };
}

function shoreline(T, base) {
  const p = [], c = [], P = {}, Q = {};
  const bands = [[372, 402, 2.6, 1.3, '#8f9a62'], [400, 456, 1.5, -.45, '#e3d2a4'], [446, 466, -.2, -.45, '#f4f6f4'], [486, 494, -.42, -.42, '#cfe0e2']];
  for (const [d0, d1, y0, y1, color] of bands) {
    const col = new THREE.Color(color); let last = null;
    for (let s = SEA[0]; s <= SEA[1]; s += 25) {
      T.pos(s, 0, P); T.pos(s, 20, Q); const hx = (Q.x - P.x) / 20, hz = (Q.z - P.z) / 20, wob = noise(s / 140, d0 > 440 ? 3 : 1) * 14;
      const row = [[P.x + hx * (d0 + wob) - base.x, y0, P.z + hz * (d0 + wob) - base.z], [P.x + hx * (d1 + wob) - base.x, y1, P.z + hz * (d1 + wob) - base.z]];
      if (last) for (const v of [last[0], last[1], row[0], last[1], row[1], row[0]]) p.push(...v), c.push(col.r, col.g, col.b);
      last = row;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#1c1c18' }));
}

const route = world => ({
  ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL,
  view: (s, side) => side > 0 && (within(s, SEA) || within(s, PORT)) || side < 0 && within(s, [30600, 35600]) || RIVERS.some(([r, , w]) => Math.abs(s - r) < w / 2 + 250),
  bare: (s, side) => side > 0 && (within(s, SEA, -100) || within(s, PORT) && noise(s / 90, 7.7) < .8) || side < 0 && (within(s, [31000, 35600]) || leftH(s) >= 0) || cutH(s) >= 0,
  paint: (w, x, z, h, slope) => {
    if (w[3] >= 1.5 || h < -.4) return;
    if (slope < .16 && h < 260) { w[0] = .7; w[1] = 0; w[2] = .35; w[3] = 0; } else w[1] *= .15;
  },
  titles: [[500, '福爾摩沙高速公路', 'Formosa Freeway'], [28900, '臺中市', 'Taichung City']],
  vms: [[2600, '海線路段 注意強風'], [17500, '保持安全距離'], [30800, '長橋路段 注意橫風'], [44800, '下坡路段 注意車速']],
  COUNTRY: s => CROPS.find(([km]) => s < km * 1000)?.[1] ?? CROPS.at(-1)[1],
  houses: s => within(s, SEA) ? 3 : s > 26000 && s < 30000 ? 9 : 4,
  works: s => s > 40500 && s < 41800,
  works_from: 1000,
  noPylon: s => s < 16000 || within(s, [30000, 36000]) || within(s, PORT),
  pieces(q, { spot, temple, K }) {
    for (const [s, side, e, w] of [[2900, -1, 90, 22], [27700, 1, 100, 24], [50200, -1, 90, 22]]) if (spot(s, side, e)) temple(K, w * .7);
  },
  make: env => {
    const edge = s => -(env.offAt(s) || 0);
    return {
      chunks: [banks(env, cutH, { crop: false }), banks(env, cutH, { crop: false, side: -1, edge }), banks(env, leftH, { crop: false, side: -1, edge }), flyovers(env), arches(env), walls(env), halls(env)],
      ground: [riverbed(env, [[31350, 32850, 32241], [39250, 40450, 39859]])], update: landmarks(world),
    };
  },
});

function arches(env) {
  const { W, Y, lam } = env, red = lam('#c8341f', { emissive: '#2a0a05' }), pale = lam('#e8e4da'), beam = new THREE.BoxGeometry(1, 1, 1);
  return q => {
    const reds = [], pales = [];
    for (const [a, b] of ARCHES) {
      for (const d of [s => -2.6, s => W(s) + 3.6]) {
        const rise = s => Y(s) + 1 + 26 * Math.sin(Math.PI * ((s - a) % 300) / 300);
        const rod = (from, to, wide, mat) => {
          const m = new THREE.Object3D(), u = new THREE.Vector3(from.x, from.y, from.z), v = new THREE.Vector3(to.x, to.y, to.z);
          m.position.copy(u).add(v).multiplyScalar(.5); m.scale.set(wide, wide, u.distanceTo(v) + .2); m.lookAt(v); m.updateMatrix(); (mat === red ? reds : pales).push(m.matrix);
        };
        for (let s = Math.max(a, Math.ceil(q.s0 / 10) * 10); s < Math.min(b, q.s1); s += 10) {
          const t = s + 10, e = (s - a) % 300 === 290 ? Y(t) + 1 : rise(t);
          rod(q.at(s, d(s), rise(s)), q.at(t, d(t), e), 1.3, red);
          if ((s - a) % 20 === 0 && (s - a) % 300) rod(q.at(s, d(s), Y(s) + .5), q.at(s, d(s), rise(s)), .28, pale);
        }
      }
    }
    for (const [list, mat] of [[reds, red], [pales, pale]]) if (list.length) { const m = new THREE.InstancedMesh(beam, mat, list.length); list.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere(); m.userData.shared = true; q.group.add(m); }
  };
}

function walls(env) {
  const { T, W, Y, lam, offAt, canvasTex: tex } = env;
  const skin = tex(256, 256, (x, w, h) => {
    x.fillStyle = '#c9c7bd'; x.fillRect(0, 0, w, h); x.fillStyle = '#5f9c86'; x.fillRect(0, 20, w, 120); x.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(i * 46, 140); x.lineTo(i * 46 + 40, 20); x.lineTo(i * 46 + 52, 20); x.lineTo(i * 46 + 12, 140); x.fill(); }
    x.fillStyle = '#56606a'; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 9, h); x.fillRect(0, 12, w, 10); x.fillRect(0, 138, w, 10); x.fillStyle = '#b4b1a6'; for (let y = 164; y < h; y += 24) x.fillRect(0, y, w, 5);
  });
  skin.wrapS = skin.wrapT = THREE.RepeatWrapping;
  const mat = lam('#ffffff', { map: skin, side: THREE.DoubleSide, emissive: '#1a1a18' });
  return q => {
    for (const [a, b, only] of WALLS) {
      const lo = Math.max(a, q.s0), hi = Math.min(b, q.s1); if (hi <= lo) continue;
      for (const side of only ? [only] : [-1, 1]) q.strip(s => { const d = side > 0 ? W(s) + 2.9 : -1.9, y = Y(s); return [[d, y - .4], [d, y + 4.6], [d + side * .7, y + 5.2]]; }, mat, { a: lo, b: hi, uv: (s, d, y) => [s / 8, (y - Y(s) + .4) / 5.6] });
    }
  };
}

function halls(env) {
  const { T, W, Y, lam, canvasTex: tex } = env;
  const front = tex(512, 128, (x, w, h) => { x.fillStyle = '#e9e4d8'; x.fillRect(0, 0, w, h); x.fillStyle = '#3f6f8f'; x.fillRect(0, 28, w, 64); x.fillStyle = '#e9e4d8'; for (let i = 0; i < w; i += 32) x.fillRect(i, 28, 5, 64); x.fillStyle = '#b5492f'; x.fillRect(0, 100, w, 14); });
  const side = lam('#ffffff', { map: front, side: THREE.DoubleSide, emissive: '#1c1a16' }), roof = lam('#c8552f', { side: THREE.DoubleSide, emissive: '#1e0c06' }), leg = lam('#d8d4c8');
  return q => {
    for (const at of HALLS) {
      if (at < q.s0 || at >= q.s1) continue;
      const lo = -20, hi = W(at) + 16, mid = (lo + hi) / 2, p = q.at(at, mid, Y(at)), g = new THREE.Group(), wide = hi - lo;
      const add = (geo, m, x, y, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); g.add(mesh); return mesh; };
      add(new THREE.BoxGeometry(wide, 4, 12), side, 0, 8.8, 0);
      const arc = new THREE.CylinderGeometry(9, 9, wide + 3, 20, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2); arc.scale(1, .42, 1); add(arc, roof, 0, 10.8, 0);
      for (const d of [lo + 1, -2, W(at) + 3.4, hi - 1]) add(new THREE.BoxGeometry(1.1, 8.4, 3), leg, d - mid, 2.4, 0);
      for (const x of [lo - mid - 6, hi - mid + 6]) add(new THREE.BoxGeometry(14, 14, 16), side, x, 5, 0);
      g.position.set(p.x, p.y, p.z); g.rotation.y = -p.h; q.group.add(g);
    }
  };
}

const FLYOVERS = [[40800, 1]];
const ARCHES = [[8400, 9300], [52200, 53100]];

function flyovers(env) {
  const { W, Y, lam, offAt } = env, concrete = lam('#b9b7ae', { side: THREE.DoubleSide }), rim = lam('#8f8d86', { side: THREE.DoubleSide }), unit = new THREE.BoxGeometry(1, 1, 1);
  return q => {
    for (const [at, way] of FLYOVERS) {
      if (at < q.s0 || at >= q.s1) continue;
      const n = 44, lo = (offAt(at) || -W(at)) - 80, hi = W(at) + 90, p = [], ix = [], mid = -lo / (hi - lo);
      let last = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n, s = at + way * (t - .5) * 300, d = lo + (hi - lo) * t, y = Y(at) + 9.5 + 4 * Math.sin(Math.PI * t) - 3 * Math.abs(t - mid);
        const o = q.at(s, d, y), here = new THREE.Vector3(o.x, o.y, o.z);
        if (last) {
          const dir = here.clone().sub(last).normalize(), across = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(5.5), base = p.length / 3;
          for (const v of [last, here]) for (const [u, h] of [[-1, -1.6], [1, -1.6], [1, 0], [-1, 0], [-1, 1], [1, 1]]) p.push(v.x + across.x * u, v.y + h, v.z + across.z * u);
          for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [2, 5]]) ix.push(base + a, base + b, base + 6 + a, base + b, base + 6 + b, base + 6 + a);
        }
        last = here;
        if (i % 5 === 2 && (d < (offAt(s) || 0) - 14 || d > W(s) + 5)) {
          const top = y - 1.5, foot = Math.min(top - 4, q.ground(s, d)), c = q.at(s, d, (top + foot) / 2), pier = new THREE.Mesh(unit, rim); pier.position.set(c.x, c.y, c.z); pier.scale.set(2.4, top - foot, 2.4); pier.rotation.y = -c.h; q.group.add(pier);
        }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const flat = g.toNonIndexed(); flat.computeVertexNormals(); q.group.add(new THREE.Mesh(flat, concrete));
    }
  };
}

function landmarks(world) {
  const T = world.T, tmp = new THREE.Color();
  shape(world);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4d8298', emissive: '#16303c' })); sea.scale.set(30000, 1, 30000); sea.frustumCulled = false;
  const hills = peaks(world, 23, 8700, 80, 420), P = {}, Q = {};
  let built = null;
  const build = () => {
    const row = turbineRow(world, T);
    T.pos(34000, 0, P); const cb = { x: P.x, z: P.z }, cliff = wall(T, cb);
    T.pos(SEA[0], 0, Q); const sb = { x: Q.x, z: Q.z }, beach = shoreline(T, sb);
    T.pos(50200, 0, P); T.pos(50200, 20, Q);
    const port = harbour(), pb = { x: P.x, z: P.z }; port.rotation.y = Math.atan2(-(Q.z - P.z), Q.x - P.x);
    return { row, list: [[row.root, row.base, 0, 14500], [beach, sb, 0, 16000], [cliff, cb, 27500, 37500], [port, pb, 43500, 56000]] };
  };
  return (dt, st) => {
    const night = dark.value, fog = st.scene.fog?.color;
    if (!built) { built = build(); st.scene.add(sea, hills, ...built.list.map(e => e[0])); }
    sea.position.set(st.cam.position.x, -.55 - st.o.y, st.cam.position.z);
    hills.position.set(st.cam.position.x, -st.o.y, st.cam.position.z);
    if (fog) hills.material.color.copy(fog).lerp(tmp.set('#54708a'), .42 * (1 - .7 * night));
    for (const [mesh, base, from, to] of built.list) { mesh.visible = st.s > from && st.s < to; mesh.position.set(base.x - st.o.x, -st.o.y, base.z - st.o.z); }
    if (built.row.root.visible) built.row.spin(Math.min(dt || 0, .05), night);
  };
}

export default world => freeway(world, route(world));
