import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp, smooth } from '../track.js';
import { M } from '../world.js';
import { roadFinder, shaper, paint, CoastMap, paintLand, params, coastal, shoreDist, HARBOUR, viewCap, coastRibbon, despike } from './shore.js';
import { coarseH } from './erelief.js';
import { makeSea, hideFarWater, prepare } from './sea.js';
import { gaps } from './sights.js';

const std = o => new THREE.MeshStandardMaterial({ roughness: .95, ...o });
const lumpy = (g, amt, seed) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amt * (Math.sin(x * 5.1 + seed) * Math.sin(y * 4.3 + seed * 2) + Math.sin(z * 6.7 + x * 3.1 + seed)) / 2; p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
function shapes() {
  const rock = lumpy(new THREE.IcosahedronGeometry(1, 1), .55, 1.7), pebble = lumpy(new THREE.IcosahedronGeometry(1, 0), .5, 3.1);
  const slab = lumpy(new THREE.BoxGeometry(1, 1, 1, 4, 1, 1).toNonIndexed(), .22, 4.2);
  const up = new THREE.Vector3(0, 1, 0), leg = v => { const g = new THREE.CylinderGeometry(.19, .36, 1, 7).translate(0, .5, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, v.normalize())); return g; };
  const tetrapod = mergeGeometries([new THREE.Vector3(0, 1, 0), new THREE.Vector3(.943, -.333, 0), new THREE.Vector3(-.471, -.333, .816), new THREE.Vector3(-.471, -.333, -.816)].map(leg));
  const mushroom = lumpy(new THREE.LatheGeometry([[.62, 0], [.3, .8], [.34, 1.15], [.75, 1.3], [.72, 1.75], [0, 2]].map(([x, y]) => new THREE.Vector2(x, y)), 8), .1, 2.3);
  const colored = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const hull = new THREE.BoxGeometry(4, 1.7, 14, 1, 1, 6), hp = hull.attributes.position; for (let i = 0; i < hp.count; i++) { const z = hp.getZ(i), bow = Math.max(0, (z - 2.5) / 4.5); hp.setX(i, hp.getX(i) * (1 - bow * .9) * (hp.getY(i) < 0 ? .7 : 1)); hp.setY(i, hp.getY(i) + bow * .9); } hull.computeVertexNormals();
  const boat = mergeGeometries([colored(hull, '#ffffff'), colored(new THREE.BoxGeometry(4.1, .25, 11).translate(0, .25, -1.4), '#3d5f86'), colored(new THREE.BoxGeometry(2.6, 2.1, 3.6).translate(0, 1.9, -3.4), '#dcdcd4'), colored(new THREE.BoxGeometry(2.7, .5, 3.7).translate(0, 2.4, -3.4), '#39424a'), colored(new THREE.CylinderGeometry(.07, .07, 5, 5).translate(0, 3.2, 1.5), '#9a9a92')]);
  return { rock, pebble, slab, tetrapod, mushroom, boat, log: new THREE.CylinderGeometry(.6, 1, 1, 6).rotateZ(Math.PI / 2) };
}
const tints = a => a.map(h => new THREE.Color(h));
const CLIFF = tints(['#9a968c', '#87837a', '#aba79c', '#706d66']), ROCKW = tints(['#b9b7ac', '#a9a79c', '#c8c5b8', '#94928a']), REEF = tints(['#4f4b42', '#5d574b', '#433f38', '#6a6353']), GREY = tints(['#85827a', '#6f6c66', '#98948a']), TAN = tints(['#a08a66', '#8c7656', '#b19c78', '#776a52']), CONC = tints(['#a3a199', '#908e87', '#b0ada4']), WOOD = tints(['#9b8d78', '#857662', '#aea28e']), HULL = tints(['#e8e6de', '#2f6e9e', '#c9452f', '#3c7a62', '#e8e6de', '#d8c25a']);

function props(world) {
  const T = world.T, G = shapes();
  const stone = std({ flatShading: true }), smoothStone = std({}), paintMat = std({ vertexColors: true, roughness: .6 }), wallMat = std({ color: '#a5a39b', side: THREE.DoubleSide });
  const X = new THREE.Object3D(), P = {}, p = {};
  const emit = (lists, o, group) => {
    for (const [kind, list] of Object.entries(lists)) {
      if (!list.length) continue;
      const geo = kind === 'breakwater' ? G.box ??= new THREE.BoxGeometry(1, 1, 1) : G[kind], mat = kind === 'boat' ? paintMat : kind === 'rock' || kind === 'pebble' || kind === 'slab' || kind === 'mushroom' ? stone : smoothStone;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, y, z, sx, sy, sz, rx, ry, rz, c], k) => { X.position.set(x - o.x, y - o.y, z - o.z); X.rotation.set(rx, ry, rz, 'YXZ'); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(k, X.matrix); m.setColorAt(k, c); });
      m.receiveShadow = true; m.castShadow = kind === 'tetrapod' || kind === 'mushroom'; m.computeBoundingSphere(); m.userData.shared = true; group.add(m);
    }
  };
  const harbour = () => {
    const R = rng(95900), pick = a => a[R() * a.length | 0], lists = { breakwater: [], tetrapod: [], boat: [] }, group = new THREE.Group();
      const { x, z } = HARBOUR, ax = .674, az = .739, yaw = Math.atan2(ax, az);
      for (const side of [-1, 1]) for (let k = 0; k < 17; k++) {
        const out = k < 11 ? 330 + k * 16 : 506 + (k - 10) * 7, off = side * (88 - Math.max(0, k - 10) * 11), px = x + ax * out - az * off, pz = z + az * out + ax * off;
        lists.breakwater.push([px, .3, pz, 7, 4, 17, 0, k < 11 ? yaw : yaw + side * 1.0, 0, CONC[0]]);
        for (let n = 0; n < 2; n++) lists.tetrapod.push([px - az * side * 6 + (R() - .5) * 4, .4, pz + ax * side * 6 + (R() - .5) * 4, 2.2, 2.2, 2.2, R() * 6, R() * 6, R() * 6, pick(CONC)]);
      }
      for (let row = 0; row < 6; row++) for (let k = 0; k < 22; k++) {
        if (R() < .25) continue; const u = -255 + k * 23 + (row % 2) * 6, v = -165 + row * 66 + R() * 4; if (Math.hypot(u / 300, v / 225) > 1) continue; const k2 = .8 + R() * .55;
        lists.boat.push([x + u, .5 * k2, z + v, k2, k2, k2, 0, Math.PI * (R() < .5 ? 0 : 1) + (R() - .5) * .1, 0, pick(HULL)]);
      }
    emit(lists, { x: HARBOUR.x, y: 0, z: HARBOUR.z }, group);
    return group;
  };
  const warm = () => { const g = new THREE.Group(), white = new THREE.Color(); for (const [geo, mat] of [[G.rock, stone], [G.tetrapod, smoothStone], [G.boat, paintMat]]) { const m = new THREE.InstancedMesh(geo, mat, 1); m.setColorAt(0, white); m.receiveShadow = true; g.add(m); } const w = new THREE.Mesh(G.slab, wallMat); w.receiveShadow = true; g.add(w); return g; };
  return { warm, harbour, build: function* (q) {
    const { s0, s1, origin: o, group } = q; let any = false; for (let s = s0; s <= s1; s += 50) any ||= coastal(T, s);
    if (!any) return;
    const R = rng(q.i * 3571 + 91), lists = { pebble: [], rock: [], slab: [], tetrapod: [], mushroom: [], boat: [], log: [], breakwater: [] };
    const put = (kind, x, y, z, sx, sy, sz, rx, ry, rz, c) => { if (world.roadDist(x, z) < Math.max(sx, sz) * 1.2 + 2.5) return; lists[kind === 'rock' && sx < 1.3 ? 'pebble' : kind].push([x, y, z, sx, sy, sz, rx, ry, rz, c]); };
    const pick = a => a[R() * a.length | 0];
    const shore = [];
    for (let s = s0; s < s1; s += 8) {
      if (!coastal(T, s) || T.inTunnel(s)) continue;
      const c = T.coast(s), W = T.width(s), h = T.heading(s), nx = Math.cos(h) * c.sign, nz = Math.sin(h) * c.sign;
      T.pos(s, c.sign > 0 ? W + 2 : -2, P); const reach = Math.min(c.dist + 160, 1400); params(s, p);
      let a = 0; while (a < reach && shoreDist(P.x + nx * a, P.z + nz * a, p.grain) > 0) a += 9;
      if (a >= reach) continue;
      let lo = Math.max(0, a - 9), hi = a; for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (shoreDist(P.x + nx * m, P.z + nz * m, p.grain) > 0) lo = m; else hi = m; }
      shore.push({ s, x: P.x + nx * lo, z: P.z + nz * lo, nx, nz, a: lo, p: { ...p }, h });
    }
    yield;
    for (const e of shore) {
      const { s, x, z, nx, nz, p } = e, tx = -nz, tz = nx, km = s / 1000;
      const at = (off, slide = 8) => { const t = (R() - .5) * slide * 1.3; return [x + nx * off + tx * t, z + nz * off + tz * t]; };
      const land = (px, pz) => Math.max(0, q.groundAt(px, pz));
      const cliffy = p.rise > 1.6;
      for (let n = R() + p.rocks * 4.5; n >= 1; n--) {
        const off = cliffy ? -9 + R() * 17 : 4 - R() * p.W * .7, [px, pz] = at(off), big = R() ** 3, r = (cliffy ? .8 + big * 3.4 : .35 + big * 1.5) * (.5 + p.grain * .6);
        put('rock', px, land(px, pz) + r * .12, pz, r * (1 + R() * .5), r * (.55 + R() * .4), r * (1 + R() * .5), R(), R() * 6.3, R(), pick(p.tone > .48 ? CLIFF : GREY));
      }
      for (let n = R() + p.reef * 3.2; n >= 1; n--) {
        const off = 6 + R() ** 2 * 60, [px, pz] = at(off, 20), r = 1 + R() ** 2 * 5.5;
        put('rock', px, -.2 - r * .05, pz, r * (1 + R()), .5 + r * .28 * (.6 + R()), r * (.6 + R() * .7), R() * .3, R() * 6.3, R() * .3, pick(REEF));
      }
      if (p.plat > .5) {
        const sand = km > 340, strike = sand ? .55 : .9;
        for (let n = 0; n < (sand ? 4 : 2); n++) {
          const off = 6 - R() * (p.W * .75), [px, pz] = at(off, 10), len = 4 + R() * 11;
          put('slab', px, land(px, pz) - .05, pz, len, .5 + R() * (sand ? 1.3 : .8), .7 + R() * 2.2, -.45 - R() * .25, strike + (R() - .5) * .25, (R() - .5) * .2, pick(sand ? TAN : ROCKW));
        }
      }
      if (km > 350.2 && km < 350.9) for (let n = 0; n < 3; n++) { const off = 3 - R() * 30, [px, pz] = at(off, 10), r = 1.1 + R() * 1.5; put('mushroom', px, land(px, pz) - .25, pz, r, r * (.7 + R() * .5), r, 0, R() * 6.3, 0, pick(TAN)); }
      const pod = km > 177 && km < 182.5 || km > 189 && km < 193.4 || km > 204 && km < 207 || km > 373 && km < 379 || km > 410.5 && km < 414.8 || km > 445.6;
      if (pod) for (let n = 0; n < 7; n++) { const off = -5 + R() * 9, [px, pz] = at(off), r = 1.15 + R() * .35; put('tetrapod', px, land(px, pz) + (n % 3) * .55 + .15, pz, r, r, r, R() * 6.3, R() * 6.3, R() * 6.3, pick(CONC)); }
      if ((km > 355 && km < 373 || km > 396 && km < 420 || km > 165 && km < 175) && R() < .75) {
        const off = -(5 + R() * p.W * .75), [px, pz] = at(off), len = 1.5 + R() ** 2 * 5;
        put('log', px, land(px, pz) + .16, pz, len, .12 + R() * .2, .12 + R() * .2, 0, R() * 6.3, (R() - .5) * .2, pick(WOOD));
      }
    }
    yield;
    emit(lists, o, group);
  } };
}

export default function (world) {
  const T = world.T, road = roadFinder(T), map = new CoastMap(T, road), { build, harbour, warm } = props(world);
  world.seaWall = (s, side) => {
    const km = s / 1000, c = T.coast(s); if (side !== c.sign || s > 159372 && s < 159450 || T.onBridge(s) || T.inTunnel(s) || T.inShed(s)) return false;
    return km > 150 && km < 166 ? c.dist < 700 : (km > 270.8 && km < 283.8 || km > 372 && km < 377 || km > 208 && km < 209.2) && c.dist < 120;
  };
  prepare();
  { const open = viewCap(T), gap = gaps(T); world.viewCap = (x, z) => Math.min(open(x, z), Math.max(2, gap(x, z))); world.sightGap = gap; }
  world.shapers.push(despike(T));
  world.shapers.push((x, z, h) => Math.min(h, world.viewCap(x, z)));
  world.shapers.push(shaper(T, road));
  world.shapers.push((x, z, h) => { const r = Math.hypot(x - 17455, z - 96500) / 260; if (r >= 1) return h; const w = (1 - smooth(.6, 1, r)) * smooth(35, 80, T.near(x, z).dist); return w > 0 ? lerp(h, Math.max(-2, 118 - 130 * r * r + 4 * Math.sin(x / 37) * Math.sin(z / 29)), w) : h; });
  const notch = []; for (let s = 47440; s <= 47720; s += 8) notch.push({ ...T.pos(s, 0, {}), e: smooth(47440, 47500, s) * (1 - smooth(47660, 47720, s)) });
  world.shapers.push((x, z, h) => { if (Math.abs(x - notch[17].x) > 340 || Math.abs(z - notch[17].z) > 340) return h; let best = 1e9, p = null; for (const q of notch) { const d = Math.hypot(q.x - x, q.z - z); if (d < best) best = d, p = q; } if ((x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h) > 0) return h; const cap = p.y - 1.5 - best * .06; return h > cap ? lerp(h, cap, p.e * (1 - smooth(150, 210, best))) : h; });
  world.paint.push(paint(T, road));
  let sea = null, port = null, ribbon = null;
  world.layers.push({
    build,
    update(dt, state) {
      if (!sea) { sea = makeSea(state.scene); paintLand(world.land.mat); hideFarWater(world.land.far.material); world.land.sea.visible = false; state.renderer.compile(state.scene, state.cam); state.renderer.compile(warm(), state.cam, state.scene); const a = world.land.far.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const c = world.viewCap(a.getX(i), a.getZ(i)); if (c < a.getY(i) + 25) a.setY(i, c - 25); } a.needsUpdate = true; world.land.far.geometry.computeVertexNormals(); state.scene.add(ribbon = coastRibbon(world.land.far.material, coarseH)); }
      const p = T.pos(Math.max(0, Math.min(T.length - 1, state.s + 1200)), 0, {});
      map.update(p.x, p.z, state.s, state.o);
      sea.update(state);
      ribbon.visible = state.s > 40000 && state.s < 80000; ribbon.position.set(-state.o.x, -state.o.y, -state.o.z);
      const show = state.s > 93000 && state.s < 99000;
      if (show && !port) state.scene.add(port = harbour());
      if (port) { port.visible = show; port.position.set(HARBOUR.x - state.o.x, -state.o.y, HARBOUR.z - state.o.z); }
    },
    dispose() { sea?.dispose(); },
  });
}
