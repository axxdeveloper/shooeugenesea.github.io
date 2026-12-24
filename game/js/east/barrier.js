import * as THREE from 'three';
import { townAt } from './towns.js';
import { M } from '../world.js';
import { MATS } from './eworld.js';

const col = h => new THREE.Color(h).toArray();
const STONE = [col('#a5a49a'), col('#8f8e86'), col('#b2afa3')], DARK = col('#66645a'), RAILW = col('#dedfd9'), DIRT = col('#8a8270');
const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
let postM = null;

export function barrierKind(world, s, side, ground) {
  const T = world.T;
  if (T.inTunnel(s)) return 'tunnel';
  if (T.inShed(s)) return 'shed';
  if (T.onBridge(s)) return 'bridge';
  if (world.seaWall?.(s, side)) return s > 150000 && s < 166000 ? 'parapet' : 'seawall';
  if ((townAt(s) ?? 'farm') !== 'farm') return 'town';
  const e = T.barrier(s, side).e, d = side > 0 ? T.width(s) + e + 3.5 : -e - 3.5;
  const rise = (ground ? ground(s, d) : world.groundY(T.pos(s, d, {}))) - T.roadY(s);
  if (rise > 1.3) return 'cut';
  if (rise < -.8 || T.curve(s) * side < -1 / 90 || T.coast(s).sign === side && T.coast(s).dist < 120) return 'rail';
  return 'post';
}

export function barriers(world, q) {
  const { T, s0, s1, strip, inst, group, at } = q, Y = s => T.roadY(s), posts = [];
  postM ??= new THREE.MeshStandardMaterial({ roughness: .55, metalness: .2 });
  for (const side of [-1, 1]) {
    const d = (s, o) => { const e = T.barrier(s, side).e + o; return side > 0 ? T.width(s) + e : -e; };
    const inLane = s => { const p = T.pos(s, d(s, .1), {}); return world.roadDist(p.x, p.z, s) < -1; };
    const runs = [];
    for (let i = Math.round(s0 / 5); i * 5 - 2.5 < s1; i++) {
      const a = Math.max(s0, i * 5 - 2.5), b = Math.min(s1, i * 5 + 2.5); if (b - a < .2) continue;
      const m = Math.min(i * 5, T.length - 1), kind = inLane((a + b) / 2) ? null : barrierKind(world, m, side, q.ground), p = runs.at(-1);
      if (p && p.kind === kind && a - p.b < .01) p.b = b; else runs.push({ kind, a, b });
    }
    for (const { kind, a, b } of runs) {
      if (!kind) continue;
      const line = (rows, mat, color) => strip(s => rows.map(([o, y]) => [d(s, o), Y(s) + y, color]), mat, { a, b, uv: (s, x, y) => [s / 4, (x + y) / 3] });
      const each = (step, o, y, w, h, c) => { for (let s = Math.ceil(a / step) * step; s < b; s += step) posts.push([s, d(s, o), Y(s) + y, w, h, w, 0, c]); };
      const solid = (rows, mat, color) => {
        line(rows, mat, color);
        for (const s of [a, b]) {
          const v = [], u = [], c = [];
          for (const [o, y] of rows) { const p = at(s, d(s, o), Y(s) + y); v.push(p.x, p.y, p.z); u.push(o, y / 3); if (color) c.push(...color); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
          g.setIndex(rows.slice(2).flatMap((_, k) => [0, k + 1, k + 2])); g.computeVertexNormals(); const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; group.add(mesh);
        }
      };
      if (kind === 'tunnel') {
        line([[-.33, -.012], [0, -.012]], MATS.verge, DIRT);
        solid([[0, -.05], [0, .3], [.17, .3], [.17, -.05]], M.conc);
      } else if (kind === 'shed') solid([[0, -.15], [0, .45], [.25, .45], [.25, -.15]], M.conc);
      else if (kind === 'bridge') {
        solid([[0, -.02], [0, .55], [.28, .55], [.28, -.02]], M.conc);
        line([[.14, 1.02], [.14, 1.14]], M.steel);
        each(3, .14, .5, .08, .62, '#a9b0b3');
      } else if (kind === 'seawall') solid([[0, -.15], [0, .75], [.16, .75], [.54, -1.8]], M.conc);
      else if (kind === 'parapet') {
        line([[0, -.15], [0, .26]], MATS.verge, DARK);
        solid([[0, .26], [0, .75], [.18, .75], [.47, -1.2]], M.conc);
        each(5, .025, .4, .06, .16, '#e0a21c');
      } else if (kind === 'town') {
        solid([[0, -.15], [0, .22], [.2, .22], [.2, -.15]], M.conc);
        for (const y of [.31, .57]) line([[.02, y], [.02, y + .09]], MATS.verge, RAILW);
        each(2, .07, .2, .07, .5, '#dedfd9');
      } else if (kind === 'cut') {
        solid([[0, -.2], [0, .5], [.06, .56], [.3, .56], [.34, -.2]], MATS.verge, STONE[Math.floor(a / 190) % 3]);
      } else if (kind === 'rail') {
        line([[.06, .45], [0, .54], [.06, .62], [0, .7], [.06, .8]], M.steel);
        line([[.02, .28], [.02, .36]], M.steel);
        each(4, .1, -.1, .09, .9, '#a9b0b3');
      } else {
        for (const y of [.31, .57]) line([[.015, y], [.015, y + .08]], M.steel);
        each(2, .06, -.15, .1, .9, '#e6e4da');
        each(8, .06, .75, .11, .08, '#e0781c');
      }
    }
  }
  const list = posts.map(p => [p[0], p[1], p[2], p[3], p[4], p[5], p[6], new THREE.Color(p[7])]);
  inst(unit, postM, list);
}
