import * as THREE from 'three';
import { rng } from '../track.js';
import { clump, covered, leafShade } from '../flora-tex.js';

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, rng(w * 3 + h)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const geometry = (pos, uv, nor) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.computeBoundingSphere(); return g; };
const skin = (map, tone) => { const t = covered(map); return Object.assign(new THREE.MeshLambertMaterial({ map: t, color: new THREE.Color(...tone), alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, emissive: '#2c3a20', emissiveMap: t }), { onBeforeCompile: leafShade, customProgramCacheKey: () => 'flora' }); };

export function plants() {
  const leaves = canvas(256, 256, (x, w, h, R) => { clump(x, R, w / 2, h / 2, w * .4, 30, 11, 17, .3, .95, 1); clump(x, R, w / 2, h / 2, w * .24, 24, 11, 17, .35, .9, 1); });
  const blade = canvas(128, 256, (x, w, h, R) => {
    x.fillStyle = '#b4cc7a'; x.beginPath(); x.moveTo(w / 2, h); x.bezierCurveTo(-6, h * .8, 4, h * .14, w / 2, 0); x.bezierCurveTo(w - 4, h * .14, w + 6, h * .8, w / 2, h); x.fill();
    x.globalCompositeOperation = 'source-atop';
    for (let y = 4; y < h; y += 7) { x.strokeStyle = `rgba(${R() < .5 ? '50,80,24' : '210,232,150'},.4)`; x.lineWidth = 2 + R() * 2; for (const e of [-1, 1]) { x.beginPath(); x.moveTo(w / 2, y + 14); x.lineTo(w / 2 + e * w / 2, y - 6); x.stroke(); } }
    x.strokeStyle = '#e4eeb0'; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke();
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) { const y = 40 + R() * 180, e = R() < .5 ? 0 : w; x.beginPath(); x.moveTo(e, y); x.lineTo(w / 2 + (e ? 9 : -9), y + 16); x.lineTo(e, y + 7); x.fill(); }
  });
  const R = rng(8);
  const cards = matchMedia('(pointer: coarse)').matches ? 16 : 32;
  const crown = (() => {
    const pos = [], uv = [], nor = [];
    for (let i = 0; i < cards; i++) {
      const v = 1 - (i + .5) / cards * 1.6, q = Math.sqrt(Math.max(0, 1 - v * v)), a = i * 2.39996, c = [Math.cos(a) * q * .75, v * .7, Math.sin(a) * q * .75], t = R() * 6.3, tilt = (R() - .5) * 2, z = (.42 + R() * .2) * (cards < 20 ? 1.3 : 1);
      const ex = [Math.cos(t) * z, 0, Math.sin(t) * z], ey = [-Math.sin(t) * Math.sin(tilt) * z, Math.cos(tilt) * z, Math.cos(t) * Math.sin(tilt) * z];
      const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i_, j]) => c.map((v_, k) => v_ + ex[k] * i_ + ey[k] * j)), U = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { const p = P[k], n = Math.hypot(p[0], p[1] + .8, p[2]) || 1; pos.push(...p); uv.push(...U[k]); nor.push(p[0] / n, (p[1] + .8) / n, p[2] / n); }
    }
    return geometry(pos, uv, nor);
  })();
  const banana = (() => {
    const pos = [], uv = [], nor = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996, ux = Math.cos(a), uz = Math.sin(a), len = 1.7 + R() * .9, lift = i < 3 ? 2 + R() * .5 : .7 + R(), w = .36 + R() * .12, N = 5;
      const at = t => [ux * len * t * .9, lift * Math.sin(t * 1.9) - 1.1 * t * t * t, uz * len * t * .9];
      for (let j = 0; j < N; j++) {
        const u = at(j / N), v = at((j + 1) / N), P = [[u[0] + uz * w, u[1], u[2] - ux * w], [u[0] - uz * w, u[1], u[2] + ux * w], [v[0] - uz * w, v[1], v[2] + ux * w], [v[0] + uz * w, v[1], v[2] - ux * w]], U = [[0, j / N], [1, j / N], [1, (j + 1) / N], [0, (j + 1) / N]];
        for (const k of [0, 1, 2, 0, 2, 3]) pos.push(...P[k]), uv.push(...U[k]), nor.push(ux * .3, 1, uz * .3);
      }
    }
    return geometry(pos, uv, nor);
  })();
  banana.scale(1.45, 1.3, 1.45);
  const bed = canvas(512, 512, (x, w, h, R) => {
    x.fillStyle = '#98927f'; x.fillRect(0, 0, w, h);
    const band = (y, amp, wide, colour) => { x.strokeStyle = colour; x.lineWidth = wide; for (const oy of [-h, 0, h]) { x.beginPath(); for (let px = 0; px <= w; px += 16) x.lineTo(px, oy + y + Math.sin(px / w * Math.PI * 2 + y) * amp + Math.sin(px / w * Math.PI * 6 + y * 3) * amp * .3); x.stroke(); } };
    for (let i = 0; i < 26; i++) band(R() * h, 8 + R() * 30, 3 + R() * 26, ['rgba(176,168,148,.55)', 'rgba(112,104,86,.4)', 'rgba(128,140,96,.35)', 'rgba(190,182,160,.45)', 'rgba(96,116,108,.4)'][R() * 5 | 0]);
    for (let i = 0; i < 4200; i++) { x.fillStyle = ['#aaa390', '#756f60', '#bcb5a2', '#6f7a4c'][R() * R() * 4 | 0]; x.fillRect(R() * w, R() * h, 1 + R() * 4, 1 + R() * 2.5); }
  });
  bed.wrapS = bed.wrapT = THREE.RepeatWrapping; bed.repeat.set(.42, .42);
  return { gravel: new THREE.MeshLambertMaterial({ map: bed, color: '#d8d4cc', side: THREE.DoubleSide }), bush: [crown, skin(leaves, [2.5, 2.5, 2.1])], banana: [banana, skin(blade, [1.25, 1.2, 1.1])] };
}
