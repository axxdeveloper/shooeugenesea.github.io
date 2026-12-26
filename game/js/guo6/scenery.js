import * as THREE from 'three';
import { noise, rng, clamp, lerp, smooth } from '../track.js';
import { night as dark } from '../relief.js';
import freeway, { peaks, canvasTex } from '../freeway/scenery.js';
import { ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL } from './config.js';

const VALLEY = [7200, 17300], PEAKS = [6300, 16600], BASIN = [28420, 33600];
const ARCHES = [[8600, 9500], [20300, 21200], [32200, 33000]];
const HALLS = [6565, 23700];
const within = (s, [a, b], m = 0) => s > a - m && s < b + m;
const CROPS = [
  [5, ['paddy', 'betel', 'paddy', 'soil', 'paddy', 'banana']], [10, ['banana', 'betel', 'banana', 'paddy', 'betel', 'banana']], [17, ['betel', 'bamboo', 'banana', 'betel', 'paddy', 0]],
  [23, ['betel', 'betel', 'banana', 0, 'bamboo', 'paddy']], [28, ['betel', 0, 'bamboo', 'betel', 0, 'banana']], [34, ['paddy', 'pond', 'paddy', 'pond', 'paddy', 'soil']],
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

const GROVES = [[30200, 31150, 1], [30700, 31500, -1], [33000, 33500, 1]];

function groves(env) {
  const { T, W, Y, lam, palmG, leafM } = env, stem = new THREE.CylinderGeometry(.14, .22, 1, 5).translate(0, .5, 0), bark = lam('#8a8577'), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  return q => {
    const R = rng(q.i * 131 + 7), list = [];
    for (const [a, b, side] of GROVES) for (let s = Math.max(a, q.s0); s < Math.min(b, q.s1); s += 6 + R() * 7) for (let row = 0; row < 3; row++) {
      if (R() < .35) continue;
      const e = 9 + row * 9 + R() * 8, d = side > 0 ? W(s) + e : -e;
      list.push([q.at(s + R() * 2, d, Y(s) - 22), 23 + R() * 9, R() * 6.3]);
    }
    if (!list.length) return;
    const trunks = new THREE.InstancedMesh(stem, bark, list.length), crowns = new THREE.InstancedMesh(palmG, leafM, list.length);
    list.forEach(([p, h, a], i) => {
      Q.setFromAxisAngle(up, a);
      trunks.setMatrixAt(i, M.compose(new THREE.Vector3(p.x, p.y, p.z), Q, new THREE.Vector3(1, h, 1)));
      crowns.setMatrixAt(i, M.compose(new THREE.Vector3(p.x, p.y + h, p.z), Q, new THREE.Vector3(1.05, 1.3, 1.05)));
      crowns.setColorAt(i, C.set('#3f6428').multiplyScalar(.8 + R() * .45));
    });
    for (const m of [trunks, crowns]) { m.computeBoundingSphere(); q.group.add(m); }
  };
}

function shape(world) {
  const T = world.T, west = frame(T, [6300, 17300]), basin = frame(T, [28800, 33300]);
  world.shapers.push((x, z, h) => {
    let m = west(x, z);
    if (m && Math.abs(m.d) > 18 && Math.abs(m.d) < 620 && within(m.s, [6300, 17250])) {
      const d = Math.abs(m.d), w = smooth(6300, 7000, m.s) * (1 - smooth(16700, 17250, m.s)) * (1 - smooth(440, 620, d));
      const floor = T.roadY(m.s) - (m.d > 0 ? 30 : lerp(10, 22, smooth(30, 200, d)));
      return lerp(h, Math.min(h, floor), w * smooth(18, 45, d));
    }
    m = basin(x, z);
    if (m && Math.abs(m.d) > 18 && m.s > BASIN[0]) {
      const d = Math.abs(m.d), w = smooth(BASIN[0], BASIN[0] + 180, m.s) * (1 - smooth(1200, 1900, d)) * smooth(18, 60, d);
      return lerp(h, Math.min(h, T.roadY(Math.min(m.s, T.length - 1)) - 7), w);
    }
    return h;
  });
}

function pinnacle(out, R, cx, cz, floor, top, radius, seed) {
  const segs = 28, rows = 11, at = out.p.length / 3, flutes = 5 + (R() * 3 | 0), turn = R() * 6, lean = (R() - .5) * radius * .5, spin = R();
  for (let j = 0; j <= rows; j++) {
    const k = j / rows;
    for (let i = 0; i <= segs; i++) {
      const a = (i % segs) / segs * Math.PI * 2, rib = Math.abs(Math.sin(a * flutes / 2 + turn + noise(k * 4 + (i % segs) * .3, seed) * .9));
      const r = radius * Math.max(0, 1 - k) ** .9 * (.6 + .55 * rib ** .7 + .2 * noise((i % segs) * 1.3 + k * 5, seed + 4)) + (j === rows ? 0 : 2);
      const y = floor + (top - floor) * k * (j && j < rows ? 1 + (noise((i % segs) * 1.1, j + seed) - .5) * .12 : 1);
      out.p.push(cx + Math.cos(a) * r + lean * k, y, cz + Math.sin(a) * r); out.u.push(i / segs * 2 + spin, k);
      if (i && j) { const q = at + j * (segs + 1) + i; out.i.push(q - segs - 2, q - 1, q - segs - 1, q - segs - 1, q - 1, q); }
    }
  }
}

function rockface() {
  const map = canvasTex(512, 512, (x, w, h) => {
    const R = rng(83); x.fillStyle = '#a98a61'; x.fillRect(0, 0, w, h);
    const streak = (px, y0, y1, wide, col) => { for (const dx of [-w, 0, w]) { x.strokeStyle = col; x.lineWidth = wide; x.beginPath(); for (let y = y0; y <= y1; y += 12) x[y === y0 ? 'moveTo' : 'lineTo'](px + dx + (noise(y / 37, px) - .5) * 22, y); x.stroke(); } };
    for (let i = 0; i < 190; i++) streak(R() * w, R() * h * .4, h * (.5 + R() * .5), 2 + R() * 7, ['#6b5239', '#7d6244', '#d2b98e', '#c2a478', '#55402c'][R() * 5 | 0]);
    for (let i = 0; i < 2600; i++) { const px = R() * w, y = h - R() ** 1.7 * h * .62 - 4; if (noise(px / 26, 3) < .38 && y < h * .8) continue; x.fillStyle = ['#2b4420', '#38562a', '#476632', '#1f3418'][R() * 4 | 0]; x.beginPath(); x.ellipse(px, y, 3 + R() * 8, 4 + R() * 10, 0, 0, 7); x.fill(); }
    for (let i = 0; i < 34; i++) { const px = R() * w, len = 50 + R() * 200; for (let j = 0; j < 46; j++) { x.fillStyle = ['#2f4a23', '#3f5d2d', '#526f37'][R() * 3 | 0]; x.beginPath(); x.ellipse(px + (R() - .5) * 18, h - len * R() - h * .25 * R(), 3 + R() * 6, 3 + R() * 7, 0, 0, 7); x.fill(); } }
    for (let i = 0; i < 900; i++) { x.fillStyle = ['#2f4a23', '#45622f'][R() * 2 | 0]; x.beginPath(); x.ellipse(R() * w, R() ** 2.5 * h * .12, 3 + R() * 7, 3 + R() * 5, 0, 0, 7); x.fill(); }
  });
  map.wrapS = THREE.RepeatWrapping; map.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: '#2c2c2c', emissiveMap: map, fog: false, color: '#d8d4cc' });
}

function nine(world, T, base) {
  const R = rng(99), chunks = Array.from({ length: 5 }, () => ({ p: [], u: [], i: [] })), P = {}, Q = {};
  const spike = (s, x, z, h, seed) => {
    if (T.near(x, z).dist < 380) return;
    const chunk = chunks[clamp((s - PEAKS[0]) / (PEAKS[1] - PEAKS[0]) * 5 | 0, 0, 4)], y = T.roadY(s);
    pinnacle(chunk, R, x - base.x, z - base.z, y - 45, y + h, Math.max(38, h * (.3 + R() * .14)), seed);
    for (let k = 0; k < 2; k++) { const a = R() * 6.283, far = h * (.18 + R() * .2); pinnacle(chunk, R, x + Math.cos(a) * far - base.x, z + Math.sin(a) * far - base.z, y - 45, y + h * (.45 + R() * .3), Math.max(30, h * (.22 + R() * .1)), seed + k + 1); }
  };
  for (let s = PEAKS[0] + 300; s < PEAKS[1] - 500; s += 170 * (.7 + R() * .6)) {
    T.pos(s, 0, P); T.pos(s, 20, Q); const d = -(480 + R() * 320);
    spike(s, P.x + (Q.x - P.x) / 20 * d, P.z + (Q.z - P.z) / 20 * d, 130 + R() * 130, s % 97);
  }
  for (const from of [6700, 7900, 9100, 10300, 11500, 12700, 13600, 14600]) {
    T.pos(from, 6, P); T.pos(from + 800, 6, Q); const heading = Math.atan2(Q.z - P.z, Q.x - P.x);
    for (let k = 0; k < 16; k++) {
      const a = heading - .1 - (k % 8) * .05 - R() * .03, far = 900 + (k > 7 ? 330 : 0) + R() * 200;
      spike(from + 800, P.x + Math.cos(a) * far, P.z + Math.sin(a) * far, (k > 7 ? 330 : 220) + R() * 150, from % 89 + k);
    }
  }
  const root = new THREE.Group(), mat = rockface();
  for (const { p, u, i } of chunks) {
    if (!p.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(i); g.computeVertexNormals(); g.computeBoundingSphere();
    root.add(new THREE.Mesh(g, mat));
  }
  return root;
}

function creek(T, base) {
  const map = canvasTex(256, 1024, (x, w, h) => {
    const R = rng(61); x.fillStyle = '#b9b3a2'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { x.fillStyle = ['#d9d4c6', '#8d887c', '#a49d8c', '#c9c2b0'][R() * 4 | 0]; x.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 5); }
    x.lineCap = 'round';
    for (const [mid, amp, wide, turns, phase] of [[120, 56, 34, 2, 0], [150, 70, 13, 3, 2], [92, 44, 9, 5, 4]]) for (const [extra, col] of [[10, '#d8d1ba'], [0, '#5f8f98']]) {
      x.strokeStyle = col; x.lineWidth = wide + extra; x.beginPath();
      for (let y = 0; y <= h; y += 8) x[y ? 'lineTo' : 'moveTo'](mid + Math.sin(y / h * Math.PI * 2 * turns + phase) * amp, y);
      x.stroke();
    }
    for (let i = 0; i < 260; i++) { const edge = R() < .5 ? R() * 34 : w - R() * 34; x.fillStyle = ['#557a35', '#6d8f3e', '#8aa04e'][R() * 3 | 0]; x.beginPath(); x.ellipse(edge, R() * h, 4 + R() * 12, 6 + R() * 16, 0, 0, 7); x.fill(); }
  });
  map.wrapS = THREE.ClampToEdgeWrapping; map.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: '#1a1a16' }), root = new THREE.Group(), P = {}, Q = {};
  for (let a = VALLEY[0]; a < VALLEY[1]; a += 2000) {
    const p = [], uv = [], ix = [];
    for (let i = 0, s = a; s <= Math.min(a + 2000, VALLEY[1]); s += 40, i++) {
      T.pos(s, 0, P); T.pos(s, 20, Q); const hx = (Q.x - P.x) / 20, hz = (Q.z - P.z) / 20, wob = noise(s / 420, 6) * 90, y = T.roadY(s) - 28.6;
      const wide = smooth(VALLEY[0], VALLEY[0] + 500, s) * (1 - smooth(VALLEY[1] - 500, VALLEY[1], s));
      for (const [d, u] of [[30 + wob * .5, 0], [30 + wob * .5 + 40 + 300 * wide, 1]]) p.push(P.x + hx * d - base.x, y, P.z + hz * d - base.z), uv.push(u, s / 900);
      if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere();
    root.add(new THREE.Mesh(g, mat));
  }
  return root;
}

const route = world => ({
  ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL, shield: '6',
  view: (s, side) => side > 0 && within(s, VALLEY) || side < 0 && within(s, PEAKS) || within(s, BASIN) || RIVERS.some(([r, , w]) => Math.abs(s - r) < w / 2 + 250),
  bare: (s, side) => side > 0 && (within(s, VALLEY, -200) || within(s, [6300, 7300])) || side < 0 && within(s, PEAKS, -200) || within(s, [19750, 20100]),
  paint: (w, x, z, h, slope) => {
    if (w[3] >= 1.5 || h < -.4) return;
    if (slope < .14 && h < 560) { w[0] = .7; w[1] = 0; w[2] = .3; w[3] = 0; } else w[1] *= .12;
  },
  titles: [[2700, '水沙連高速公路', 'Shuishalian Freeway'], [4150, '南投縣', 'Nantou County'], [28450, '埔里鎮', 'Puli']],
  vms: [[5200, '山區路段 注意車速'], [16700, '前方長隧道 請開頭燈'], [20400, '保持安全距離'], [30500, '埔里端 減速慢行']],
  COUNTRY: s => CROPS.find(([km]) => s < km * 1000)?.[1] ?? CROPS.at(-1)[1],
  houses: s => s > 29000 ? 26 : s > 2500 && s < 5200 ? 12 : 3,
  works: s => s > 3000 && s < 4200,
  works_from: 1000,
  noPylon: s => within(s, VALLEY) || within(s, BASIN),
  pieces(q, { spot, temple, K }) {
    for (const [s, side, e, w] of [[5200, 1, 100, 22], [23600, -1, 80, 20], [30200, -1, 110, 26], [31800, 1, 90, 24]]) if (spot(s, side, e)) temple(K, w * .7);
  },
  make: env => ({ chunks: [arches(env), halls(env), groves(env)], ground: [], update: landmarks(world) }),
});

function landmarks(world) {
  const T = world.T, tmp = new THREE.Color();
  shape(world);
  const rings = [[peaks(world, 31, 5600, 300, 1000), '#3f5f7c', .34], [peaks(world, 44, 3900, 140, 560), '#2f5238', .16]];
  const P = {};
  let built = null;
  const build = () => {
    T.pos(11000, 0, P); const base = { x: P.x, z: P.z };
    return { base, list: [[nine(world, T, base), 3000, 17400], [creek(T, base), 5500, 17400]] };
  };
  return (dt, st) => {
    const night = dark.value, fog = st.scene.fog?.color;
    if (!built) { built = build(); st.scene.add(...built.list.map(e => e[0]), ...rings.map(r => r[0])); }
    for (const [mesh, from, to] of built.list) { mesh.visible = st.s > from && st.s < to; mesh.position.set(built.base.x - st.o.x, -st.o.y, built.base.z - st.o.z); }
    for (const [mesh, color, haze] of rings) {
      mesh.visible = st.s > BASIN[0];
      mesh.position.set(st.cam.position.x, T.roadY(29000) - st.o.y - 12, st.cam.position.z);
      if (fog) mesh.material.color.copy(fog).lerp(tmp.set(color), (1 - haze) * (1 - .7 * night));
    }
  };
}

export default world => freeway(world, route(world));
