import * as THREE from 'three';
import { clamp, rng, noise } from '../track.js';
import { C } from '../east/cfg.js';

export const FARM = [25900, 32600];
export const farmed = s => s > FARM[0] && s < FARM[1];
const WIND = [-.71, .71], CW = 13;

function leaves(n, size, lift, seed, dark, light) {
  const R = rng(seed), p = [], c = [], a = new THREE.Color(dark), b = new THREE.Color(light), t = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const h = R(), ang = R() * 6.3, r = Math.sqrt(R()) * (1 - h * .55) * .5, x = Math.cos(ang) * r, z = Math.sin(ang) * r, y = h * lift, q = ang + (R() - .5), l = size * (.7 + R() * .6), dx = Math.cos(q) * l, dz = Math.sin(q) * l;
    p.push(x - dz * .45, y, z + dx * .45, x + dx, y + l * .55, z + dz, x + dz * .45, y + l * .1, z - dx * .45);
    t.copy(a).lerp(b, clamp(h + (R() - .5) * .5, 0, 1)); for (let k = 0; k < 3; k++) c.push(t.r, t.g, t.b);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.flatMap((v, k) => k % 3 === 1 ? [1] : [0]), 3));
  return g;
}

export default function (world) {
  const T = world.T, P = {}, lite = matchMedia('(pointer: coarse)').matches;
  const soilM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const leafM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#222c10' });
  const crop = leaves(16, .24, .28, 11, '#2f4a14', '#86a83a'), shrub = leaves(150, .2, 1, 23, '#47632c', '#a3bf66');
  { const p = shrub.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * 2.1 + y * 1.1, y * .95, p.getZ(i) * 1.3); } shrub.computeBoundingSphere(); }
  const settled = s => C.SETTLE.some(([a, b]) => s >= a - 8 && s < b + 8);
  const open = s => !T.onBridge(s) && !T.onBridge(s + 25) && !T.onBridge(s - 25) && !settled(s) && !settled(s + CW);
  const tone = ['#ffffff', '#dfe6c8', '#c9d6a8', '#eef0d0'].map(h => new THREE.Color(h));

  world.layers.push({
    *build(q) {
      const { s0, s1, origin: o, group } = q; if (s1 < FARM[0] || s0 > FARM[1]) return;
      const R = rng(q.i * 577 + 9), pos = [], col = [], idx = [], crops = [], shrubs = [];
      const at = (s, side, e) => { const p = T.pos(clamp(s, 0, T.length - 1), side > 0 ? T.width(s) + e : -e, P); return [p.x, p.z]; };
      const clear = (x, z, r) => world.roadDist(x, z) > r && q.groundAt(x, z) > .9;
      let n = 0;
      for (let s = Math.ceil(s0 / CW) * CW; s < s1; s += CW) {
        if (!farmed(s) || !open(s) || Math.abs(T.curve(s)) > 1 / 90) continue;
        for (const side of [-1, 1]) for (let r = 0; r < (lite ? 2 : 3); r++) {
          const e = 5.5 + r * 8.5, roll = R();
          if (roll < .2) continue;
          const green = roll < .8, soil = new THREE.Color(green ? '#8a6c48' : R() < .5 ? '#9a7750' : '#a39466'), base = pos.length / 3, NU = 5, NV = 4; let ok = true; const verts = [];
          for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const [x, z] = at(s + .5 + (CW - 1) * i / NU, side, e + .5 + 7.5 * j / NV); if (!clear(x, z, 3)) ok = false; verts.push([x, z]); }
          if (!ok) continue;
          verts.forEach(([x, z], k) => { pos.push(x - o.x, q.groundAt(x, z) + .07 - o.y, z - o.z); const furrow = 1 - (k % 2) * .14 - R() * .08; col.push(soil.r * furrow, soil.g * furrow, soil.b * furrow); });
          for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = base + j * (NU + 1) + i, b = a + NU + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
          if (!green) continue;
          const tint = tone[R() * 4 | 0], size = .8 + R() * .6, step = lite ? 1.6 : 1.1;
          for (let w = 1.2; w < 7.6; w += 1.25) for (let u = .8; u < CW - .6; u += step) {
            const [x, z] = at(s + u + (R() - .5) * .3, side, e + w + (R() - .5) * .2), k = size * (.75 + R() * .5);
            crops.push([x, q.groundAt(x, z) + .02, z, k, R() * 6.3, tint]);
          }
        }
        if (++n % 4 === 0) yield;
      }
      for (let s = Math.ceil(s0 / 9) * 9; s < s1; s += 9) {
        if (!farmed(s) || !open(s)) continue;
        for (const side of [-1, 1]) {
          if (noise(s / 75, side * 4.7 + 3) < .45 || R() > .7) continue;
          const lead = R() < .6 ? 2.4 + R() * 2 : 30 + R() * 14, group_ = 1 + (R() * 3 | 0), k = .8 + R() * .8;
          for (let j = 0; j < group_; j++) { const [x, z] = at(s + R() * 6, side, lead + R() * 1.2); if (clear(x, z, 1.8)) shrubs.push([x, q.groundAt(x, z) - .08, z, k * (.8 + R() * .4), Math.atan2(-WIND[1], WIND[0]) + (R() - .5) * .3, tone[R() * 2 | 0]]); }
        }
      }
      yield;
      if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, soilM); m.receiveShadow = true; group.add(m); }
      const X = new THREE.Object3D();
      for (const [geo, list] of [[crop, crops], [shrub, shrubs]]) {
        if (!list.length) continue;
        const m = new THREE.InstancedMesh(geo, leafM, list.length);
        list.forEach(([x, y, z, k, yaw, c], i) => { X.position.set(x - o.x, y - o.y, z - o.z); X.rotation.set(0, yaw, 0); X.scale.setScalar(k); X.updateMatrix(); m.setMatrixAt(i, X.matrix); m.setColorAt(i, c); });
        m.receiveShadow = true; m.computeBoundingSphere(); m.userData.shared = true; group.add(m);
      }
    },
    update() {},
    drop() {},
  });
}
