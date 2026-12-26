import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smooth, noise, rng } from '../track.js';
import { night as dark } from '../relief.js';
import freeway, { canvasTex } from '../freeway/scenery.js';
import { ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL } from './config.js';
import { plants } from './plants.js';
import { city, streets } from './city.js';
import { badlands } from './badland.js';
import { patchwork } from './fields.js';

const badland = s => smooth(14400, 15600, s) * (1 - smooth(19300, 20200, s));
const XZ = (lat, lon) => [(lon - 121.4979022) * 111320 * Math.cos(23.8 * Math.PI / 180), (25.0766762 - lat) * 110700];
const CROSSINGS = [[1900, 90, 3], [19605, 39, 2]];
const TITLES = [[350, '高雄支線', 'Kaohsiung Branch'], [1000, '國道1號 鼎金系統', 'Freeway No.1'], [18500, '國道3號 燕巢系統', 'Freeway No.3'], [23800, '屏東縣', 'Pingtung County'], [29650, '高雄市旗山區', 'Qishan']];

const hillAt = (T, x, z) => { const o = T.pos(0, 0, {}), e = x - o.x, n = o.z - z; return e > 1500 && e < 3800 && n > 260 && n < 1400; };

function landmarks(env) {
  const { T, world, lam, flat } = env;
  const ground = (x, z) => world.land.meshY(x, z) ?? world.land.raw(x, z);
  const base = T.pos(0, 0, {}), B = { x: base.x, z: base.z };
  const root = new THREE.Group(), items = [], moving = [];
  const add = (obj, from, to) => (items.push([obj, from, to]), root.add(obj), obj);
  const made = (p, uv, col, ix, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); return new THREE.Mesh(g, mat); };

  const wood = canvasTex(512, 512, (x, w, h) => {
    const R = rng(41); x.fillStyle = '#c9c9c9'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const px = R() * w, py = R() * h, r = 2 + R() * 6, v = 90 + R() * 130 | 0; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { x.fillStyle = `rgb(${v - 26},${v - 26},${v - 26})`; x.beginPath(); x.arc(px + ox, py + oy + r * .4, r, 0, 7); x.fill(); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(px + ox, py + oy, r * .8, 0, 7); x.fill(); } }
  });
  const woodM = new THREE.MeshLambertMaterial({ map: wood, vertexColors: true });
  woodM.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', 'vec3 clear = gl_FragColor.rgb;\n#include <fog_fragment>\n gl_FragColor.rgb = mix(clear, gl_FragColor.rgb, .42);'); };
  woodM.customProgramCacheKey = () => 'g10peak';
  const hill = (x, z) => hillAt(T, x, z);
  const C = c => new THREE.Color(c), greens = [C('#23401a'), C('#355424'), C('#172c12')], stone = [C('#d9d3c2'), C('#b9a98a'), C('#efeadb')];

  function mountain({ spine: pts, wide, sharp, scar, seed, lift, mat = woodM }, from, to) {
    const N = 90, M = 34, p = [], uv = [], col = [], ix = [], tmp = new THREE.Color();
    const len = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])), total = len.reduce((a, b) => a + b, 0);
    for (let i = 0; i <= N; i++) {
      let d = i / N * total, k = 0; while (k < len.length - 1 && d > len[k]) d -= len[k++];
      const a = pts[k], b = pts[k + 1], t = d / len[k], cx = a[0] + (b[0] - a[0]) * t, cz = a[1] + (b[1] - a[1]) * t, nx = -(b[1] - a[1]) / len[k], nz = (b[0] - a[0]) / len[k];
      const top = a[2] + (b[2] - a[2]) * t, ends = Math.sin(Math.PI * clamp(.04 + .92 * i / N, 0, 1)) ** .45;
      for (let j = 0; j <= M; j++) {
        const u = j / M * 2 - 1, gully = noise(i * .55 + seed, j * .12) - .5, x = cx + nx * u * wide + (noise(i * .2, j * .2 + seed) - .5) * 70, z = cz + nz * u * wide + (noise(i * .2 + 7, j * .2) - .5) * 70;
        let rise = Math.max(0, 1 - Math.abs(u)) ** sharp; if (scar && u * scar > 0) { const w = Math.abs(u), cut = w < .2 ? 1 - w * .5 : w < .48 ? .9 - (Math.floor((w - .2) / .07) + Math.min(1, (w - .2) / .07 % 1 * 3.5)) * .17 : Math.max(0, .22 * (1 - (w - .48) / .52)); rise = cut; } const h = top * ends * rise * (.86 + .3 * noise(i / 6 + seed, j / 5) + .22 * gully) + lift * rise;
        const y = ground(x, z) - 6 + h;
        p.push(x - B.x, y, z - B.z); uv.push(i / N * total / 130, (j / M) * wide * 2 / 130 + h / 260);
        const bare = scar && u * scar > .16 && u * scar < .52 && i > 8 && i < N - 8 && noise(i / 11, seed + 9) > .24;
        if (bare) tmp.copy(stone[noise(i * 1.7, j * .35) * 3 | 0] ?? stone[0]); else tmp.copy(greens[noise(i / 3.5 + 3, j / 3.5) * 3 | 0] ?? greens[0]);
        tmp.multiplyScalar(bare ? (.82 + .3 * noise(i * 1.3, j * .2) + (Math.floor(j * 1.1) % 3 ? .12 : -.14)) : (.82 + .34 * noise(i * .9, j * .9)) * (1 + gully * .5));
        col.push(tmp.r, tmp.g, tmp.b);
        if (i && j) { const q = i * (M + 1) + j; ix.push(q - M - 2, q - M - 1, q - 1, q - 1, q - M - 1, q); }
      }
    }
    mat.side = THREE.DoubleSide; add(made(p, uv, col, ix, mat), from, to);
  }

  const quarryM = new THREE.MeshLambertMaterial({ map: wood, vertexColors: true, fog: false, emissive: '#1c232c' });
  const O0 = T.pos(0, 0, {}), east = (e, n, h) => [O0.x + e, O0.z - n, h];
  mountain({ spine: [east(1800, 420, 40), east(2200, 620, 235), east(2650, 670, 280), east(3100, 780, 200), east(3500, 980, 40)], wide: 390, sharp: .7, scar: 1, seed: 3, lift: 20, mat: quarryM }, -1, 7500);
  mountain({ spine: [[22.8880, 120.4925, 90], [22.8925, 120.4950, 180], [22.8968, 120.4969, 330], [22.9015, 120.4990, 170], [22.9060, 120.5010, 90]].map(([la, lo, h]) => [...XZ(la, lo), h]), wide: 620, sharp: 1.15, scar: 0, seed: 9, lift: 30 }, 24000, 1e9);
  { const w = T.pos(15200, T.width(15200) + 370, {}); mountain({ spine: [[w.x - 320, w.z - 60, 12], [w.x, w.z, 46], [w.x + 320, w.z + 60, 12]], wide: 250, sharp: 1.3, scar: 0, seed: 21, lift: 0 }, 9000, 21000); }

  const town = city(env, ground, hill);
  root.add(town.root); for (const [g, from, to] of town.parts) items.push([g, from, to]);

  const winT = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#e8e4da'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i * 7 + j * 3) % 5 ? '#46606e' : '#7f98a3'; x.fillRect(i * 32 + 5, j * 32 + 8, 24, 18); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(i * 32 + 3, j * 32 + 27, 28, 3); } });
  const litT = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i * 5 + j * 11) % 7 < 3) { x.fillStyle = '#ffd99a'; x.fillRect(i * 32 + 5, j * 32 + 8, 24, 18); } });
  const towerM = new THREE.MeshLambertMaterial({ map: winT, emissiveMap: litT, emissive: '#ffffff', emissiveIntensity: 0 }), roofM = lam('#b9b4a8');
  const R = rng(515), O = new THREE.Object3D();
  for (const h of [36, 52, 66, 88]) {
    const geo = new THREE.BoxGeometry(1, 1, 1), tuv = geo.attributes.uv;
    for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tuv.getX(i) * 2, tuv.getY(i) * h / 13);
    const list = [];
    for (let k = 0; k < 420 && list.length < 120; k++) {
      const s = 30 + R() * 5200, side = R() < .5 ? -1 : 1, e = 250 + R() * R() * 800, d = side > 0 ? T.width(s) + e : -e - 20, p = T.pos(s, d, {});
      if (side < 0 && s < 3000 || world.roadDist(p.x, p.z) < 45 || hill(p.x, p.z)) continue;
      list.push([p.x, p.z, 14 + R() * 12, 12 + R() * 9, R() * .5 - .25 - p.h, ['#ffffff', '#f0dfc8', '#dfe6ea', '#e8c9b4', '#cdd5cc'][R() * 5 | 0]]);
    }
    const body = new THREE.InstancedMesh(geo, towerM, list.length), cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), roofM, list.length);
    list.forEach(([x, z, w, dp, yaw, tone], i) => {
      const y = ground(x, z) - 1; O.rotation.set(0, yaw, 0); O.position.set(x - B.x, y + h / 2, z - B.z); O.scale.set(w, h, dp); O.updateMatrix(); body.setMatrixAt(i, O.matrix); body.setColorAt(i, new THREE.Color(tone));
      O.position.y = y + h + 2; O.scale.set(w * .45, 4, dp * .5); O.updateMatrix(); cap.setMatrixAt(i, O.matrix);
    });
    for (const m of [body, cap]) { m.computeBoundingSphere(); add(m, -1, 7000); }
  }

  const deckM = lam('#5d5f62', { side: THREE.DoubleSide }), lineM = flat('#e8e8e0'), wallC = lam('#b9b7ae', { side: THREE.DoubleSide }), box = new THREE.BoxGeometry(1, 1, 1);
  for (const [at, turn, lanes] of CROSSINGS) {
    const c = T.pos(at, T.axis(at), {}), a = c.h + turn * Math.PI / 180, ux = Math.sin(a), uz = -Math.cos(a), W = lanes * 3.65 + 2;
    const level = (u, v) => { const x = c.x + ux * u - uz * v, z = c.z + uz * u + ux * v; return Math.min(ground(x, z), T.roadY(at) - 7) + .6; };
    const ribbon = (v0, v1, up, mat) => { const p = [], uv = [], ix = []; for (let i = 0, u = -600; u <= 600; u += 25, i++) { for (const v of [v0, v1]) p.push(c.x + ux * u - uz * v - B.x, level(u, v) + up, c.z + uz * u + ux * v - B.z), uv.push(u / 10, v / 10); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } add(made(p, uv, null, ix, mat), at - 1500, at + 700); };
    for (const e of [-1, 1]) {
      ribbon(e * 2, e * (2 + W), 0, deckM);
      for (const v of [2.6, 1.4 + W]) ribbon(e * v, e * (v + .25), .05, lineM);
      for (let l = 1; l < lanes; l++) ribbon(e * (2.6 + l * 3.65), e * (2.8 + l * 3.65), .05, lineM);
      ribbon(e * (W + 2.6), e * (W + 3.2), .8, wallC);
    }
    ribbon(-.4, .4, .9, wallC);
    const cars = new THREE.InstancedMesh(box, lam('#ffffff'), 28), tones = ['#eef0ec', '#c4c9ce', '#33383d', '#b8362c', '#3f7ab5'];
    cars.frustumCulled = false; for (let i = 0; i < 28; i++) cars.setColorAt(i, new THREE.Color(tones[i % 5]));
    add(cars, at - 1500, at + 700);
    moving.push(time => { for (let i = 0; i < 28; i++) { const e = i % 2 ? 1 : -1, big = i % 7 === 3, u = e * (((i * 97 + time * (22 + i % 4)) % 1200) - 600), v = e * (3.8 + (big ? lanes - 1 : i % lanes) * 3.65); O.position.set(c.x + ux * u - uz * v - B.x, level(u, v) + (big ? 1.9 : 1), c.z + uz * u + ux * v - B.z); O.rotation.set(0, -a, 0); O.scale.set(big ? 2.4 : 1.8, big ? 3 : 1.4, big ? 11 : 4.4); O.updateMatrix(); cars.setMatrixAt(i, O.matrix); } cars.instanceMatrix.needsUpdate = true; });
  }

  {
    const c = T.pos(14600, 0, {}), at_ = T.pos(15200, T.width(15200) + 370, {}), x = at_.x, z = at_.z, y = ground(x, z) + 24, r = 105;
    const g = new THREE.Group(), wheel = new THREE.Group(), white = lam('#f4f4f2', { emissive: '#3a3a3a' }), red = lam('#c8412f', { emissive: '#2a0c08' });
    const rod = (to, parent, a, b, w, m) => { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), mesh = new THREE.Mesh(box, m); mesh.position.copy(u).add(v).multiplyScalar(.5); mesh.scale.set(w, w, u.distanceTo(v)); mesh.lookAt(v.sub(u).add(mesh.position)); parent.add(mesh); return to; };
    const frame = [], spoke = new THREE.Object3D();
    for (const off of [-4, 4]) {
      frame.push(new THREE.TorusGeometry(r, 1.3, 5, 48).translate(0, 0, off));
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; spoke.position.set(Math.cos(a) * r / 2, Math.sin(a) * r / 2, off); spoke.rotation.set(0, 0, a); spoke.scale.set(r, .7, .7); spoke.updateMatrix(); frame.push(box.clone().applyMatrix4(spoke.matrix)); }
    }
    wheel.add(new THREE.Mesh(mergeGeometries(frame), white));
    const cabins = new THREE.InstancedMesh(box, lam('#ffffff', { emissive: '#1c1c1c' }), 20), seat = new THREE.Object3D();
    for (let i = 0; i < 20; i++) cabins.setColorAt(i, new THREE.Color(['#c8412f', '#f4f4f2', '#2f79b5'][i % 3]));
    cabins.frustumCulled = false; wheel.add(cabins);
    wheel.position.y = r + 24; g.add(wheel);
    for (const off of [-11, 11]) for (const e of [-1, 1]) rod(0, g, [e * 34, 0, off], [0, r + 24, off * .5], 3, white);
    for (const [dx, dz, bw, bh, tone] of [[-95, -10, 60, 22, '#e6d3b0'], [-55, 40, 34, 34, '#f1e8d8'], [80, -20, 70, 18, '#d9a58a'], [130, 30, 30, 46, '#efe6d6'], [40, 55, 44, 14, '#b9c9d2']]) { const m = new THREE.Mesh(box, lam(tone, { emissive: '#1c1a16' })); m.scale.set(bw, bh, 24); m.position.set(dx, bh / 2 - 3, dz); const roof = new THREE.Mesh(box, red); roof.scale.set(bw + 2, 3, 26); roof.position.set(dx, bh - 1.5, dz); g.add(m, roof); }
    g.position.set(x - B.x, y, z - B.z); g.rotation.y = Math.atan2(c.x - x, c.z - z); add(g, 9000, 17500);
    moving.push(time => { wheel.rotation.z = time * .05; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; seat.position.set(Math.cos(a) * r, Math.sin(a) * r - 4, 0); seat.rotation.z = -wheel.rotation.z; seat.scale.set(8, 7, 7); seat.updateMatrix(); cabins.setMatrixAt(i, seat.matrix); } cabins.instanceMatrix.needsUpdate = true; });
  }

  let time = 0;
  return (dt, st) => {
    if (!root.parent) st.scene.add(root);
    time += Math.min(dt || 0, .05);
    for (const [o, from, to] of items) o.visible = st.s > from && st.s < to;
    for (const f of moving) f(time);
    root.position.set(B.x - st.o.x, -st.o.y, B.z - st.o.z);
    towerM.emissiveIntensity = dark.value * .9;
  };
}

const weld = q => {
  const sets = new Map();
  for (const m of q.group.children) {
    if (!m.isMesh || m.isInstancedMesh || m.userData.shared || m.userData.own || !m.visible || m.position.lengthSq() || m.rotation.x || m.rotation.y || m.rotation.z) continue;
    const key = [m.material.uuid, m.castShadow, m.receiveShadow, m.renderOrder, !!m.geometry.index, ...Object.keys(m.geometry.attributes).sort()].join();
    (sets.get(key) ?? sets.set(key, []).get(key)).push(m);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const geo = mergeGeometries(list.map(m => m.geometry)); if (!geo) continue;
    geo.computeBoundingSphere();
    const one = new THREE.Mesh(geo, list[0].material); one.castShadow = list[0].castShadow; one.receiveShadow = list[0].receiveShadow; one.renderOrder = list[0].renderOrder;
    for (const m of list) q.group.remove(m), m.geometry.dispose();
    q.group.add(one);
  }
};

const route = (world, P = plants()) => ({
  ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL, bush: P.bush, banana: P.banana, gravel: P.gravel, shield: '10',
  view: (s, side) => s < 7000 || s > 23000 && s < 24800 || s > 29000 || side < 0 && s > 14500 && s < 20000 || noise(s / 200, side * 3.1) < .55,
  bare: (s, side) => s < 5600 && noise(s / 70, side * 2.3) < .7 || badland(s) > .5 && noise(s / 45, side * 2.3) < .75,
  paint: (w, x, z, h, slope, s) => {
    if (w[3] >= 1.5 || h < -.4) return;
    const b = badland(s);
    if (b > 0 && noise(x / 130, z / 130) * .7 + noise(x / 37, z / 37) * .3 < .34 + .34 * b) { w[0] = 0; w[1] = 0; w[2] = .1; w[3] = -1; return; }
    if (s < 5400 && slope < .14) { w[0] = .15; w[1] = .85; w[2] = 0; w[3] = 0; }
    else if (slope < .16 && h < 200) { const k = noise(x / 62, z / 62); w[0] = .35 + .6 * k; w[1] = 0; w[2] = .65 - .6 * k; w[3] = 0; } else w[1] *= .15;
  },
  titles: TITLES,
  vms: [[3600, '保持安全距離'], [9500, '大型車請行駛外側車道'], [17800, '山區路段 注意天候'], [27200, '注意橫風'], [31400, '旗山端 減速慢行']],
  COUNTRY: s => badland(s) > .3 ? [0] : s < 11500 ? ['soil', 'paddy', 'paddy', 'pond', 'mango', 'soil'] : s < 23500 ? ['guava', 'guava', 'paddy', 'soil', 'guava', 'pond'] : ['banana', 'banana', 'paddy', 'banana', 'banana', 'banana'],
  noTown: s => s < 5600 || CROSSINGS.some(([at]) => Math.abs(s - at) < 700),
  noField: s => s < 5400 || CROSSINGS.some(([at]) => Math.abs(s - at) < 500),
  keepOut: s => badland(s) > .3,
  houses: s => s < 5600 ? 0 : s < 11000 ? 16 : s > 31500 ? 20 : 4,
  works: s => s > 6200 && s < 9500,
  works_from: 1000,
  noPylon: s => s < 7000,
  make: env => {
    const { T, W } = env;
    let built = null;
    const openLand = s => s < 5600 || badland(s) > .3 || s > 23850 && s < 24450 || CROSSINGS.some(([at]) => Math.abs(s - at) < 420);
    return { chunks: [...badlands(env, badland, P), patchwork(env, openLand, P), streets(env, (x, z) => hillAt(T, x, z), P)], ground: [weld], update(dt, st) { built ??= landmarks(env); built(dt, st); } };
  },
});

export default world => freeway(world, route(world));
