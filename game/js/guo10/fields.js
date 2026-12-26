import * as THREE from 'three';
import { rng, noise } from '../track.js';
import { canvasTex } from '../freeway/scenery.js';

const TILES = 4;
function atlas() {
  return canvasTex(1024, 512, x => {
    const R = rng(19);
    const fill = (i, base, draw) => { const px = i % 4 * 256, py = (i >> 2) * 256; x.save(); x.beginPath(); x.rect(px, py, 256, 256); x.clip(); x.translate(px, py); x.fillStyle = base; x.fillRect(0, 0, 256, 256); draw(); x.restore(); };
    const mottle = (n, colours, r0, r1) => { for (let k = 0; k < n; k++) { x.fillStyle = colours[R() * colours.length | 0]; x.beginPath(); x.ellipse(R() * 256, R() * 256, r0 + R() * (r1 - r0), (r0 + R() * (r1 - r0)) * .6, R() * 3, 0, 7); x.fill(); } };
    const rows = (gap, wide, colour, dots, size) => { for (let px = 4; px < 256; px += gap) { x.fillStyle = colour; x.fillRect(px, 0, wide, 256); for (let k = 0; k < 90; k++) { x.fillStyle = dots[R() * dots.length | 0]; x.beginPath(); x.arc(px + wide / 2 + (R() - .5) * wide, R() * 256, 1 + R() * size, 0, 7); x.fill(); } } };
    fill(0, '#5d8a34', () => { mottle(40, ['rgba(120,160,60,.35)', 'rgba(60,100,30,.3)'], 12, 46); rows(11, 4, '#4a7428', ['#7fa648', '#699436'], 2); });
    fill(1, '#7d8a72', () => { mottle(30, ['rgba(150,170,180,.5)', 'rgba(90,100,80,.35)'], 16, 60); rows(13, 2, 'rgba(70,110,40,.6)', ['#6f9a3e', '#88ac50'], 2.4); });
    fill(2, '#b7a24e', () => { mottle(60, ['rgba(206,186,96,.5)', 'rgba(140,130,50,.35)', 'rgba(110,140,50,.25)'], 10, 40); rows(9, 2, 'rgba(120,100,40,.3)', ['#d2bc68', '#a8903e'], 1.6); });
    fill(3, '#94704e', () => { mottle(50, ['rgba(170,134,96,.45)', 'rgba(100,72,50,.4)'], 10, 44); rows(17, 6, 'rgba(84,60,42,.55)', ['#a98662', '#6f5038'], 2); });
    fill(4, '#8b6a4a', () => { mottle(30, ['rgba(110,82,56,.5)'], 12, 40); rows(27, 13, 'rgba(70,100,44,.5)', ['#5f8c36', '#4c7a2c', '#83a84a'], 5); });
    fill(5, '#4f7370', () => { mottle(26, ['rgba(130,166,170,.35)', 'rgba(40,66,56,.35)'], 20, 70); });
    fill(6, '#86834f', () => { mottle(220, ['rgba(150,140,86,.55)', 'rgba(96,108,54,.5)', 'rgba(168,150,108,.45)', 'rgba(74,92,44,.4)'], 4, 22); });
    fill(7, '#557334', () => { mottle(130, ['#41622a', '#678a3a', '#365224', '#7c9c46'], 7, 15); });
  });
}

export function patchwork(env, skip, P) {
  const { T, world, W, offAt, tint } = env, lite = matchMedia('(pointer: coarse)').matches;
  const mat = new THREE.MeshLambertMaterial({ map: atlas(), vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const rect = i => { const u = i % 4 / 4, v = 1 - ((i >> 2) + 1) / 2; return [u + .004, v + .006, u + .246, v + .494]; };
  return q => {
    const { s0, s1 } = q, R = rng(q.i * 409 + 23), pos = [], uv = [], col = [], ix = [], hedge = [], c = new THREE.Color();
    const height = (s, d) => { const p = q.at(s, d, 0); return world.land.meshY(p.x + q.origin.x, p.z + q.origin.z); };
    const sheet = (s, t, d0, d1, lift, tile, shade, ns, nd) => {
      const h = [];
      for (let i = 0; i <= ns; i++) for (let j = 0; j <= nd; j++) { const y = height(s + (t - s) * i / ns, d0 + (d1 - d0) * j / nd); if (y === null || y < .4) return false; h.push(y); }
      if (Math.max(...h) - Math.min(...h) > 9) return false;
      const [u0, v0, u1, v1] = rect(tile), at = pos.length / 3; c.setScalar(shade);
      for (let i = 0; i <= ns; i++) for (let j = 0; j <= nd; j++) {
        const p = q.at(s + (t - s) * i / ns, d0 + (d1 - d0) * j / nd, h[i * (nd + 1) + j] + lift); pos.push(p.x, p.y, p.z); uv.push(u0 + (u1 - u0) * j / nd, v0 + (v1 - v0) * i / ns); col.push(c.r, c.g, c.b);
        if (i && j) { const a = at + i * (nd + 1) + j; if (d1 > d0) ix.push(a - nd - 2, a - 1, a - nd - 1, a - nd - 1, a - 1, a); else ix.push(a - nd - 2, a - nd - 1, a - 1, a - nd - 1, a, a - 1); }
      }
      return true;
    };
    for (let s = Math.ceil(s0 / 56) * 56; s < s1; s += 56) {
      if (skip(s) || s > T.length - 80) continue;
      for (const side of [-1, 1]) {
        const off = side < 0 && offAt(s) ? -offAt(s) : 0, d = e => side > 0 ? W(s) + e : -e - off;
        for (let row = 0; row < (lite ? 6 : 8); row++) {
          const e0 = 150 + row * 52, p = T.pos(Math.min(s + 28, T.length - 1), d(e0 + 26), {}); if (world.roadDist(p.x, p.z) < 60 || T.curve(s) * side > 1 / (e0 + off + 90)) continue;
          const block = noise(s / 170 + side * 5, row / 1.6), tile = R() < .06 ? 5 : block > .7 ? 7 : block > .55 ? 4 : block > .42 ? (R() < .7 ? 0 : 1) : block > .3 ? (R() < .6 ? 2 : 3) : R() < .5 ? 6 : 3;
          if (!sheet(s + 1.5, s + 54.5, d(e0), d(e0 + 49), tile === 5 ? .12 : .25, tile, .86 + R() * .3, 3, 3)) continue;
          sheet(s, s + 56, d(e0 + 49), d(e0 + 52), .34, R() < .5 ? 3 : 5, R() < .5 ? 1.35 : .95, 3, 1);
          if (R() < .28) for (let k = 0, m = 5 + R() * 6 | 0; k < m; k++) { const hs = s + 2 + k * 52 / m, y = height(hs, d(e0 - .5)); if (y !== null) hedge.push([hs, d(e0 - .5), y + .9, 1.6 + R() * 1.4, 1.3 + R(), 1.6 + R() * 1.4, R() * 6, tint('#48692c', R())]); }
        }
      }
    }
    if (ix.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); q.group.add(new THREE.Mesh(g, mat)); }
    if (hedge.length) q.inst(...P.bush, hedge);
  };
}
