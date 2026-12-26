import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../track.js';
import { clump as leafBall, covered, leafShade } from '../flora-tex.js';

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(w * 7 + h)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const needles = () => canvas(256, 256, (x, w, h, R) => {
  x.lineCap = 'round';
  x.strokeStyle = '#4a3f33'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 40); x.quadraticCurveTo(w * .5, 24, w * .92, 62); x.stroke();
  for (let i = 0; i < 620; i++) {
    const u = R() ** .9, px = 8 + u * w * .86 + (R() - .5) * 16, py = 40 - 30 * u * (1 - u) + 24 * u * u + (R() - .5) * 26, len = (40 + R() * 120) * Math.sin(Math.PI * (.12 + u * .8)), lean = (R() - .3) * 30;
    x.strokeStyle = `hsl(${92 + R() * 26},${14 + R() * 16}%,${27 + R() * 26}%)`; x.lineWidth = 1.3 + R() * 1.1;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + lean * .7, py + len * .35, px + lean, py + len); x.stroke();
  }
});
const leaves = () => canvas(256, 256, (x, w, h, R) => { leafBall(x, R, w / 2, h / 2, w * .4, 34, 12, 15, .25, .95, 1); leafBall(x, R, w / 2, h / 2, w * .26, 30, 12, 15, .3, .9, 1); });

const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const maker = () => {
  const pos = [], uv = [], col = [], nor = [], T = [[0, 0], [1, 0], [1, 1], [0, 1]];
  return {
    quad(pts, c, normal) { for (const i of [0, 1, 2, 0, 2, 3]) pos.push(...pts[i]), uv.push(...T[i]), col.push(c, c, c), nor.push(...normal(pts[i])); },
    geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3], ['normal', nor, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.computeBoundingSphere(); return g; },
  };
};
const limb = (a, b, r0, r1) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7, 1, true).translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate(...a); };
const wood = parts => { const g = mergeGeometries(parts), n = g.attributes.position.count, a = new Float32Array(n * 3), R = rng(n); for (let i = 0; i < n; i++) { const k = .75 + R() * .5; a.set([.15 * k, .11 * k, .078 * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

function casuarina(seed, lite) {
  const R = rng(seed), M = maker(), axis = p => unit(p[0], .9 + Math.hypot(p[0], p[2]) * .35, p[2]);
  for (let y = 3.2, turn = 0; y < 12.6; y += lite ? .8 : .56, turn += 2.4) {
    const t = (y - 3.2) / 9.4, reach = 2.7 * (1 - t * .78) * Math.min(1, .55 + t * 2.2);
    for (let i = 0; i < 4; i++) {
      const a = turn + i * 1.571 + (R() - .5) * .8, L = reach * (.7 + R() * .6), ux = Math.cos(a), uz = Math.sin(a), top = y + .55 + R() * .3, drop = 1.5 + R() * .9 - t * .5, c = .82 + t * .35 + R() * .16;
      M.quad([[0, top - drop, 0], [ux * L, top - drop - .45, uz * L], [ux * L, top - .25, uz * L], [0, top, 0]], c, axis);
      const sx = -uz * L * .42, sz = ux * L * .42;
      if (i % 2 === 0) M.quad([[ux * L * .55 - sx, top - drop - .3, uz * L * .55 - sz], [ux * L * .55 + sx, top - drop - .3, uz * L * .55 + sz], [ux * L * .4 + sx, top - .2, uz * L * .4 + sz], [ux * L * .4 - sx, top - .2, uz * L * .4 - sz]], c * .95, axis);
    }
  }
  for (const a of [0, 1.571]) M.quad([[-Math.cos(a) * .8, 11.7, -Math.sin(a) * .8], [Math.cos(a) * .8, 11.7, Math.sin(a) * .8], [Math.cos(a) * .5, 14.1, Math.sin(a) * .5], [-Math.cos(a) * .5, 14.1, -Math.sin(a) * .5]], 1.15, axis);
  return { wood: wood([limb([0, 0, 0], [0, 7, 0], .24, .13), limb([0, 7, 0], [0, 13.2, 0], .13, .03)]), crown: M.geometry() };
}
function camphor(seed, lite) {
  const R = rng(seed), M = maker(), C = [0, 5.8, 0], out = p => unit(p[0] - C[0], (p[1] - C[1]) * 1.2 + 1.1, p[2] - C[2]);
  const card = (cx, cy, cz, s, c) => {
    const t = R() * 6.283, tilt = (R() - .5) * 2.2, ex = [Math.cos(t) * s, 0, Math.sin(t) * s], ey = [-Math.sin(t) * Math.sin(tilt) * s, Math.cos(tilt) * s, Math.cos(t) * Math.sin(tilt) * s];
    const at = (i, j) => [cx + ex[0] * i + ey[0] * j, cy + ex[1] * i + ey[1] * j, cz + ex[2] * i + ey[2] * j];
    M.quad([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], c, out);
  };
  const n = lite ? 80 : 130;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, v = 1 - (i + .5) / n * 1.7, q = Math.sqrt(Math.max(0, 1 - v * v)), k = .72 + R() * .26, y = C[1] + v * 2.7 * k;
    card(Math.cos(a) * q * 3.9 * k, y, Math.sin(a) * q * 3.9 * k, .95 + R() * .45, .66 + (v + .7) * .3 + R() * .14);
  }
  for (let i = 0; i < n / 4; i++) card((R() - .5) * 4, C[1] + (R() - .5) * 2.4, (R() - .5) * 4, 1.6, .6 + R() * .12);
  const parts = [limb([0, 0, 0], [0, 2.1, 0], .48, .34)];
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + R(), mid = [Math.cos(a) * 1.1, 3.5 + R() * .4, Math.sin(a) * 1.1]; parts.push(limb([0, 1.9, 0], mid, .22, .13), limb(mid, [mid[0] * 2.1, 5 + R(), mid[2] * 2.1], .13, .04)); }
  return { wood: wood(parts), crown: M.geometry() };
}

export function trees(lite) {
  const skin = (map, glow) => { const t = covered(map); return Object.assign(new THREE.MeshLambertMaterial({ map: t, vertexColors: true, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, emissive: glow, emissiveMap: t }), { onBeforeCompile: leafShade, customProgramCacheKey: () => 'flora' }); };
  return { casuarina: casuarina(7, lite), camphor: camphor(11, lite), needleM: skin(needles(), '#4a5840'), leafM: skin(leaves(), '#3c5430'), barkM: new THREE.MeshLambertMaterial({ vertexColors: true }) };
}
