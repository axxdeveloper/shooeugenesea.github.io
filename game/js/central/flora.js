import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp } from '../track.js';

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(w * 7 + h)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const shade = (R, h, s, l) => `hsl(${h + (R() - .5) * 18},${s + (R() - .5) * 16}%,${l + (R() - .5) * 18}%)`;

const needleSprig = () => canvas(256, 128, (x, w, h, R) => {
  x.lineCap = 'round'; x.strokeStyle = '#3b2e22'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w * .92, h / 2); x.stroke();
  const tuft = (px, py, a, len) => { for (let i = 0; i < 11; i++) { const b = a + (R() - .5) * 1.5, l = len * (.5 + R() * .6); x.strokeStyle = shade(R, 135, 34, 24); x.lineWidth = 2.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); x.stroke(); } };
  for (let u = .04; u < .95; u += .035) for (const k of [-1, 1]) { const span = h * .46 * (1 - u * u * .8) * (.55 + R() * .6), px = u * w, a = k * (1.05 - u * .35); for (let v = 0; v <= 1; v += .25) tuft(px + Math.cos(a) * span * v, h / 2 + Math.sin(a) * span * v, a * .5, 13); }
  tuft(w * .92, h / 2, 0, 18);
});
const leafClump = () => canvas(256, 256, (x, w, h, R) => {
  for (let i = 0; i < 520; i++) { const a = R() * 6.283, r = Math.pow(R(), .62) * w * .47, px = w / 2 + Math.cos(a) * r, py = h / 2 + Math.sin(a) * r * .86; x.fillStyle = shade(R, 98, 40, 22 + (h - py) / h * 16); x.beginPath(); x.ellipse(px, py, 7 + R() * 7, 3 + R() * 3.5, R() * 3.14, 0, 6.283); x.fill(); }
});
const silhouette = kind => canvas(128, 256, (x, w, h, R) => {
  x.fillStyle = '#3a2c20'; x.fillRect(w / 2 - 3, h * .12, 6, h * .88);
  const base = [.9, .66, .42, .92][kind];
  for (let y = .04; y < base; y += .017) { const t = (y - .04) / (base - .04), span = w * .48 * (kind === 2 ? (t < .5 ? .5 + t : 1.2 - t) : .12 + t * .88) * (.45 + R() * .7); if (kind === 1 && R() < .2) continue; for (const k of [-1, 1]) for (let v = 0; v < 1; v += .12) { x.fillStyle = shade(R, 138, 32, 17 + R() * 8); x.beginPath(); x.ellipse(w / 2 + k * span * v * (.7 + R() * .5), y * h + v * v * 9, 6 + R() * 6, 2.5 + R() * 3, k * .35, 0, 6.283); x.fill(); } }
});

const quad = (pos, uv, col, nor, pts, tex, c, n) => { for (const i of [0, 1, 2, 0, 2, 3]) pos.push(...pts[i]), uv.push(...tex[i]), col.push(c, c, c), nor.push(...n); };
const make = (pos, uv, col, nor) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g; };
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const FULL = [[0, 0], [1, 0], [1, 1], [0, 1]];

const boughs = (R, { from, to, len, per, step, droop, roll, skip = 0, profile }) => {
  const pos = [], uv = [], col = [], nor = [];
  for (let y = from; y < to; y += step * (.75 + R() * .5)) {
    const t = (y - from) / (to - from), L0 = len * profile(t), turn = R() * 6.3;
    for (let i = 0; i < per; i++) {
      if (R() < skip) continue;
      const a = turn + i / per * 6.283 + (R() - .5) * .7, L = L0 * (.6 + R() * .65), ux = Math.cos(a), uz = Math.sin(a), w = L * .34, r = (R() - .5) * roll + (R() < .5 ? -.45 : .45), sx = -uz * Math.cos(r) * w, sz = ux * Math.cos(r) * w, sy = Math.sin(r) * w, y0 = y + (R() - .5) * step * .6, y1 = y0 - L * droop * (.4 + R()), c = .95 + t * .45 + R() * .18;
      quad(pos, uv, col, nor, [[-sx * .5, y0 - sy * .5, -sz * .5], [ux * L - sx, y1 - sy, uz * L - sz], [ux * L + sx, y1 + sy, uz * L + sz], [sx * .5, y0 + sy * .5, sz * .5]], FULL, c, unit(ux * .55, .85, uz * .55));
      if (i % 2) quad(pos, uv, col, nor, [[0, y0 + w * .25, 0], [ux * L, y1 + w * .3, uz * L], [ux * L, y1 - w * .9, uz * L], [0, y0 - w * .5, 0]], FULL, c * .9, unit(ux, .6, uz));
    }
  }
  return make(pos, uv, col, nor);
};
const wood = (parts, hex) => { const g = mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p)), c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const trunk = (h, r0, r1) => new THREE.CylinderGeometry(r1, r0, h, 6, 1, true).translate(0, h / 2, 0);
const limb = (a, b, r) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r * .5, r, d.length(), 4, 1, true).translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate(a.x, a.y, a.z); };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const clump = (R, pos, uv, col, nor, cx, cy, cz, r, n, flat, lift) => {
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, v = R() * 2 - 1, q = Math.sqrt(1 - v * v), d = [Math.cos(a) * q, v * flat, Math.sin(a) * q], k = .35 + R() * .65, p = [cx + d[0] * r * k, cy + d[1] * r * k, cz + d[2] * r * k], s = r * (.42 + R() * .3), t = R() * 6.283, tilt = (R() - .5) * 1.5, ex = [Math.cos(t) * s, 0, Math.sin(t) * s], ey = [-Math.sin(t) * Math.sin(tilt) * s, Math.cos(tilt) * s, Math.cos(t) * Math.sin(tilt) * s];
    const at = (i_, j) => [p[0] + ex[0] * i_ + ey[0] * j, p[1] + ex[1] * i_ + ey[1] * j, p[2] + ex[2] * i_ + ey[2] * j];
    quad(pos, uv, col, nor, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], FULL, .72 + (d[1] + 1) * .2 + R() * .12, unit(d[0], Math.abs(d[1]) + lift, d[2]));
  }
};

export function flora() {
  const lambert = (map, extra) => new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide, ...extra });
  const sprig = needleSprig(), clumpT = leafClump(), needles = lambert(sprig, { emissive: '#34482c', emissiveMap: sprig }), leaves = lambert(clumpT, { emissive: '#3c5430', emissiveMap: clumpT }), bark = new THREE.MeshLambertMaterial({ vertexColors: true });
  const R = rng(91);
  const spec = [
    { h: 15, r: .34, boughs: { from: 2.2, to: 15, len: 3.6, per: 5, step: .82, droop: .26, roll: 1.1, skip: .08, profile: t => 1 - t * .9 } },
    { h: 14, r: .42, boughs: { from: 4.6, to: 13.8, len: 4.4, per: 4, step: .95, droop: .14, roll: .9, skip: .22, profile: t => Math.sin(Math.min(1, t * .8 + .18) * 3.14159) * .9 + .15 } },
    { h: 17, r: .4, boughs: { from: 10, to: 17.4, len: 3.8, per: 4, step: .9, droop: .05, roll: 1.5, skip: .18, profile: t => .5 + Math.sin(t * 3) * .5 } },
    { h: 7, r: .16, boughs: { from: .8, to: 7.3, len: 1.9, per: 5, step: .52, droop: .2, roll: 1.1, skip: .05, profile: t => 1 - t * .88 } },
  ];
  const conifers = spec.map((s, i) => {
    const parts = [trunk(s.h, s.r, .05)]; if (i === 2) for (let k = 0; k < 5; k++) { const y = 4 + k * 1.3, a = k * 2.2; parts.push(limb(V3(0, y, 0), V3(Math.cos(a) * 1.7, y - .2, Math.sin(a) * 1.7), .09)); }
    return { trunk: wood(parts, i === 2 ? '#6a5442' : '#4a3b2e'), needles: boughs(R, s.boughs), far: (() => { const pos = [], uv = [], col = [], nor = [], w = s.boughs.len * 1.05, h = s.h * 1.02; for (const [dx, dz] of [[1, 0], [0, 1]]) quad(pos, uv, col, nor, [[-w * dx, 0, -w * dz], [w * dx, 0, w * dz], [w * dx, h, w * dz], [-w * dx, h, -w * dz]], FULL, 1, unit(dz * .3, 1, dx * .3)); return make(pos, uv, col, nor); })(), farMat: lambert(silhouette(i)), height: s.h };
  });
  const bush = (n, r, lift) => { const pos = [], uv = [], col = [], nor = []; clump(R, pos, uv, col, nor, 0, r * .35, 0, r, n, .72, lift); return make(pos, uv, col, nor); };
  const shrub = bush(16, 1, .5);
  const orchard = (() => {
    const pos = [], uv = [], col = [], nor = [], parts = [trunk(.75, .15, .12)];
    for (let k = 0; k < 4; k++) { const a = k * 1.571 + .4, tip = V3(Math.cos(a) * 1.35, 1.5 + (k % 2) * .15, Math.sin(a) * 1.35); parts.push(limb(V3(0, .65, 0), tip, .085), limb(tip, V3(tip.x * 1.3, tip.y + .55, tip.z * 1.3), .05)); clump(R, pos, uv, col, nor, tip.x * 1.05, tip.y + .25, tip.z * 1.05, .85, 7, .45, 1); }
    const fruit = []; for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = .5 + R() * 1.4; fruit.push(new THREE.OctahedronGeometry(.085).translate(Math.cos(a) * r, 1.45 + R() * .65, Math.sin(a) * r)); }
    return { trunk: mergeGeometries([wood(parts, '#5b4432'), wood(fruit, '#c4271d')]), leaves: make(pos, uv, col, nor) };
  })();
  const fern = (() => { const pos = [], uv = [], col = [], nor = []; for (let i = 0; i < 9; i++) { const a = i * .698 + R() * .4, L = .8 + R() * .7, ux = Math.cos(a), uz = Math.sin(a), sx = -uz * L * .26, sz = ux * L * .26, top = .45 + R() * .5, mid = [ux * L * .6, top, uz * L * .6], tip = [ux * L * 1.15, top * .25 - R() * .3, uz * L * 1.15], n = unit(ux * .4, 1, uz * .4);
    quad(pos, uv, col, nor, [[-sx * .2, 0, -sz * .2], [mid[0] - sx, mid[1], mid[2] - sz], [mid[0] + sx, mid[1], mid[2] + sz], [sx * .2, 0, sz * .2]], [[0, 0], [.55, 0], [.55, 1], [0, 1]], .9, n);
    quad(pos, uv, col, nor, [[mid[0] - sx, mid[1], mid[2] - sz], [tip[0] - sx * .3, tip[1], tip[2] - sz * .3], [tip[0] + sx * .3, tip[1], tip[2] + sz * .3], [mid[0] + sx, mid[1], mid[2] + sz]], [[.55, 0], [1, 0], [1, 1], [.55, 1]], 1.1, n); } return make(pos, uv, col, nor); })();
  const snag = (() => { const parts = [trunk(13, .3, .06)]; for (let k = 0; k < 9; k++) { const y = 4.5 + k * .95, a = k * 2.4, L = 1.9 - k * .14; parts.push(limb(V3(0, y, 0), V3(Math.cos(a) * L, y + .5 + (k % 3) * .25, Math.sin(a) * L), .08)); } return wood(parts, '#a8a49a'); })();
  return { conifers, shrub, fern, snag, orchard, needles, leaves, bark };
}

let shared = null;
export const getFlora = () => shared ??= flora();
