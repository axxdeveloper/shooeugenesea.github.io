import * as THREE from 'three';
import { townAt } from './towns.js';
import { noise, clamp } from '../track.js';
import { C, CENTRAL } from './cfg.js';
import { M } from '../world.js';
import { MATS } from './eworld.js';
import { verge } from './real.js';
import { GUARD, MARK, guardWall } from './guardwall.js';

const col = h => new THREE.Color(h).toArray();
const STONE = [col('#a5a49a'), col('#8f8e86'), col('#b2afa3')], DARK = col('#66645a'), PAVE = col('#9d9a92'), KERB = col('#b4463a'), DIRT = col('#8a8270');
const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
let postM = null, boardM = null;
export const CLOSED = C?.CLOSED ?? [[159370, 159450, -1], [169470, 169560, 1], [226240, 226310, -1], [258000, 258080, -1], [258062, 258110, 1], [263960, 264110, 1], [270100, 270740, 1], [339180, 339320, 1], [339870, 339950, 1], [394270, 394500, 1], [445225, 445290, 1]];
const cone = new THREE.CylinderGeometry(.045, .18, .72, 8).translate(0, .36, 0), band = new THREE.CylinderGeometry(.088, .118, .16, 8, 1, true).translate(0, .4, 0), board = new THREE.PlaneGeometry(1, .56);
const boardMat = (label = '封閉', bg = '#c4231c', w = 256) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: 144 }), x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, 144); x.strokeStyle = '#fff'; x.lineWidth = 10; x.strokeRect(9, 9, w - 18, 126);
  x.fillStyle = '#fff'; x.font = '900 84px "PingFang TC", "Noto Sans TC", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, w / 2, 76, w - 40);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
};

let stripeM;
export const stripes = () => { if (stripeM) return stripeM; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#e2b31c'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#1b1b19'; for (let i = -64; i < 128; i += 32) { x.beginPath(); x.moveTo(i, 64); x.lineTo(i + 16, 64); x.lineTo(i + 80, 0); x.lineTo(i + 64, 0); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3.2, 1.6); return stripeM = new THREE.MeshStandardMaterial({ map: t, roughness: .8, side: THREE.DoubleSide }); };

let mossM;
const mossy = () => { if (mossM) return mossM; const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#8b8a7e'; x.fillRect(0, 0, 256, 64); for (let i = 0; i < 1500; i++) { const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, k = Math.abs(Math.sin(i * 78.233) * 24634.6345) % 1; x.fillStyle = i % 5 < 2 ? `rgba(72,${78 + h * 30},50,${.12 + k * .28})` : i % 5 < 4 ? `rgba(48,46,38,${k * .35})` : `rgba(190,188,172,${k * .4})`; x.beginPath(); x.ellipse(h * 256, k < .5 ? k * 26 : k * 64, 1 + k * 7, 1 + h * 4, 0, 0, 7); x.fill(); } for (let i = 0; i < 256; i += 64) { x.fillStyle = 'rgba(30,28,22,.5)'; x.fillRect(i, 0, 2, 64); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return mossM = new THREE.MeshStandardMaterial({ map: t, roughness: .95, side: THREE.DoubleSide }); };

export function barrierKind(world, s, side, ground) {
  const T = world.T;
  if (T.inTunnel(s)) return 'tunnel';
  if (T.inShed(s)) return 'shed';
  if (T.onBridge(s)) return C?.deck?.(s, side) ?? 'bridge';
  if (CLOSED.some(q => q[2] === side && s >= q[0] && s <= q[1])) return 'closed';
  const own = C?.rail?.(world, s, side); if (own) return own;
  if (C?.inGorge(s)) return T.valley?.(s) !== side ? 'shoulder' : s > 171300 && s < 172900 ? 'open' : 'rail';
  const lift = o => { const e = T.barrier(s, side).e, at = v => { const d = side > 0 ? T.width(v) + e + o : -e - o; return (ground ? ground(v, d) : world.groundY(T.pos(v, d, {}))) - T.roadY(v); }; return [at(clamp(s - 12, 0, T.length - 1)), at(s), at(clamp(s + 12, 0, T.length - 1))].sort((a, b) => a - b)[1]; };
  if (((townAt(s) ?? 'farm') !== 'farm' || C?.BUILT?.some(([a, b]) => s >= a && s < b)) && !world.seaWall?.(s, side)) { const fall = lift(3.5); return fall < -1.5 && !C?.BUILT?.some(([a, b]) => s >= a && s < b) ? 'rail' : fall > 1.3 ? 'ditch' : 'town'; }
  const need = C && (townAt(s) ?? 'farm') === 'farm' && !world.seaWall?.(s, side) ? verge(T, s, side, lift(3.5), lift(8), noise) : null;
  if (need === 'none' || need === 'ditch') return need;
  if (CENTRAL && s > 45000 && s < 95800 && T.valley?.(s) === side && (townAt(s) ?? 'farm') === 'farm') return 'moss';
  if (CENTRAL && s > 95800 && s < 123500 && T.valley?.(s) === side && noise(s / 220, 3.3) > .56) return 'jersey';
  const zone = CENTRAL && T.region(s).id;
  if (zone === 'c-alpine' && T.valley?.(s) === side && (townAt(s) ?? 'farm') === 'farm') return 'rust';
  if (zone === 'c-lin37' && T.coast(s).sign === side) return 'curb';
  if (CENTRAL && T.valley?.(s) === side && [20380, 34780, 44915].some(b => s > b - 240 && s < b + 90)) return 'rail';
  if (world.seaWall?.(s, side)) return s > 150000 && s < 166000 ? 'parapet' : 'seawall';
  const e = T.barrier(s, side).e, d = side > 0 ? T.width(s) + e + 3.5 : -e - 3.5;
  const rise = (ground ? ground(s, d) : world.groundY(T.pos(s, d, {}))) - T.roadY(s);
  if (need) return need;
  if (rise > 2.6) return 'cut';
  if (rise < -.8 || T.curve(s) * side < -1 / 90 || T.coast(s).sign === side && T.coast(s).dist < 120) return 'rail';
  return rise > .3 ? 'ditch' : 'posts';
}

export function barriers(world, q) {
  const { T, s0, s1, strip, inst, group, at } = q, Y = s => T.roadY(s), posts = [], cones = [], bands = [], boards = [];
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
      if (!kind || kind === 'none') continue;
      const dress = GUARD && kind !== 'town' && kind !== 'closed' && kind !== 'tunnel' ? guardWall() : null, base = Math.floor(s0 / 16000) * 16000, high = (s, x, y) => y - Y(s) + Math.abs(x - d(s, 0));
      const line = (rows, mat, color, p = a, z = b, lift = 0) => strip(s => rows.map(([o, y]) => [d(s, o), Y(s) + y, color]), mat, { a: p, b: z, uv: mat === dress ? (s, x, y) => [s - base, high(s, x, y) + lift] : (s, x, y) => [s / 4, (x + y) / 3] });
      const each = (step, o, y, w, h, c) => { for (let s = Math.ceil(a / step) * step; s < b; s += step) posts.push([s, d(s, o), Y(s) + y, w, h, w, 0, c]); };
      const ends = dress && MARK[kind] ? [a, b].map((v, k) => !MARK[barrierKind(world, clamp(Math.round((v + (k ? 2.5 : -2.5)) / 5) * 5, 0, T.length - 1), side, q.ground)]) : [false, false];
      const solid = (rows, mat, color) => {
        if (dress && (mat === M.conc || kind === 'cut' || kind === 'moss')) mat = dress, color = undefined;
        const tip = mat === dress ? Math.min(1.6, (b - a) / 2) : 0, p = ends[0] ? a + tip : a, z = ends[1] ? b - tip : b;
        line(rows, mat, color, p, z);
        if (ends[0]) line(rows, mat, color, a, p, MARK[kind]);
        if (ends[1]) line(rows, mat, color, z, b, MARK[kind]);
        for (const [e, s] of [a, b].entries()) {
          const v = [], u = [], c = [];
          for (const [o, y] of rows) { const p = at(s, d(s, o), Y(s) + y); v.push(p.x, p.y, p.z); u.push(...mat === dress ? [s - base + o, y + o + (ends[e] ? MARK[kind] : 0)] : [o, y / 3]); if (color) c.push(...color); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
          g.setIndex(rows.slice(2).flatMap((_, k) => [0, k + 1, k + 2])); g.computeVertexNormals(); const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; group.add(mesh);
        }
      };
      if (kind === 'closed') {
        solid([[.2, -.15], [.2, .42], [.3, .42], [.3, -.15]], M.conc);
        for (let s = Math.ceil(a / 2) * 2; s < b; s += 2) {
          const red = s % 4 === 0 ? '#c9261d' : '#e8e7e2';
          posts.push([s, d(s, .14), Y(s), .24, .62, 1.45, 0, red], [s, d(s, .14), Y(s) + .62, .14, .16, 1.3, 0, red]);
          cones.push([s + 1, d(s + 1, .2), Y(s + 1), 1, 1, 1, 0, new THREE.Color('#f26a10')]); bands.push([s + 1, d(s + 1, .2), Y(s + 1)]);
        }
        for (let s = Math.ceil(a / 24) * 24 + 1; s < b; s += 24) { posts.push([s, d(s, .55), Y(s), .08, .95, .08, 0, '#8d9092']); boards.push([s - .08, d(s, .55), Y(s) + 1.2]); }
      } else if (kind === 'marble') {
        solid([[0, -.15], [0, .2], [.3, .2], [.3, -2.4]], M.conc);
        line([[0, .82], [0, .96], [.24, .96], [.24, .82]], MATS.verge, col('#cfccc2'));
        each(2.4, .12, .2, .2, .64, '#d9d5ca');
        each(.8, .12, .2, .09, .62, '#b9b6ae');
      } else if (kind === 'open') {
        solid([[0, -.3], [0, .16], [.26, .16], [.34, -.3]], M.conc);
        for (const y of [.52, .93]) line([[.08, y], [.04, y + .05], [.12, y + .05], [.12, y]], MATS.verge, col('#b9bcb8'));
        each(2.4, .07, .06, .07, .98, '#8f9490');
      } else if (kind === 'shoulder') {
        solid([[0, -.3], [0, .17], [.3, .17], [.42, -.3]], M.conc);
      } else if (kind === 'moss') {
        solid([[0, -.3], [0, .68], [.08, .78], [.36, .78], [.44, -.3]], mossy(), col('#ffffff'));
      } else if (kind === 'jersey') {
        line([[-.04, 0], [.06, .26], [.14, .86], [.34, .86], [.44, 0]], stripes(), col('#ffffff'));
        each(6, .1, .86, .09, .12, '#c8261c');
      } else if (kind === 'rust') {
        line([[.06, .42], [0, .52], [.06, .6], [0, .69], [.06, .78]], MATS.verge, col('#c9861f'));
        each(4, .1, -.1, .11, .95, '#8a2f22');
      } else if (kind === 'curb') {
        solid([[0, -.3], [0, .55], [.14, .66], [.34, .66], [.42, -.3]], M.conc);
        each(6, .2, .66, .16, .14, '#d9a019');
      } else if (kind === 'ditch') {
        solid([[0, -.2], [0, .17], [.22, .17], [.28, -.2]], M.conc);
      } else if (kind === 'posts') {
        solid([[0, -.3], [0, .15], [.22, .15], [.28, -.3]], M.conc);
        each(6, .11, .1, .09, .62, '#e6e4da');
        each(6, .11, .6, .11, .11, '#e0781c');
      } else if (kind === 'low') {
        solid([[0, -.3], [0, .48], [.05, .55], [.3, .55], [.36, -.3]], M.conc);
        each(6, .02, .28, .05, .14, '#e0a21c');
      } else if (kind === 'tunnel') {
        line([[-.33, -.012], [0, -.012]], MATS.verge, DIRT);
        solid([[0, -.05], [0, .3], [.17, .3], [.17, -.05]], M.conc);
      } else if (kind === 'shed') solid([[0, -.15], [0, .45], [.25, .45], [.25, -.15]], M.conc);
      else if (kind === 'bridge') {
        solid([[0, -.02], [0, .55], [.28, .55], [.28, -.02]], M.conc);
        line([[.14, 1.02], [.14, 1.14]], M.steel);
        each(3, .14, .5, .08, .62, '#a9b0b3');
      } else if (kind === 'deck') {
        solid([[0, -.02], [0, .14], [.3, .14], [.3, -.02]], M.conc);
        line([[.14, .5], [.14, .57]], M.steel);
        each(3, .12, .14, .06, .52, '#a9b0b3');
      } else if (kind === 'seawall') solid([[0, -.15], [0, .75], [.16, .75], [.54, -1.8]], M.conc);
      else if (kind === 'parapet') {
        line([[0, -.15], [0, .26]], MATS.verge, DARK);
        solid([[0, .26], [0, .75], [.18, .75], [.47, -1.2]], M.conc);
        each(5, .025, .4, .06, .16, '#e0a21c');
      } else if (kind === 'town') {
        solid([[0, -.15], [0, .2], [.24, .2], [.24, -.15]], M.conc);
        line([[.24, .17], [1.15, .17]], MATS.verge, PAVE);
        line([[-.004, .03], [-.004, .15]], MATS.verge, KERB);
        for (let s = Math.ceil(a / 2.2) * 2.2; s < b; s += 2.2) {
          const r = Math.abs(Math.sin(Math.round(s / 2.2) * 12.9898) * 43758.5453) % 1;
          if (r < .2 && !C?.NOPOTS) posts.push([s, d(s, .55), Y(s) + .16, .62, .42, .62, 0, '#8a5a42'], [s, d(s, .55), Y(s) + .56, .48, .4, .48, .6, '#3f5c36']);
          else if (r < .32) posts.push([s, d(s, .12), Y(s) + .2, .11, .55, .11, 0, '#8d9092']);
        }
      } else if (kind === 'cut') {
        solid([[0, -.2], [0, .5], [.06, .56], [.3, .56], [.34, -.2]], MATS.verge, STONE[Math.floor(a / 190) % 3]);
      } else if (kind === 'rail') {
        line([[.06, .45], [0, .54], [.06, .62], [0, .7], [.06, .8]], M.steel);
        line([[.02, .28], [.02, .36]], M.steel);
        each(4, .1, -.1, .09, .9, '#a9b0b3');
      }
    }
  }
  for (const [s, label] of C ? [] : [[45380, '宜蘭縣界']]) if (s >= s0 && s < s1) {
    const W = T.width(s), h = W / 2 + 2.9, face = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), boardMat(label, '#0b6b41', 576)), p = at(s, W / 2, Y(s) + 6.3);
    face.position.set(p.x, p.y, p.z); face.rotation.y = -p.h; group.add(face);
    for (const e of [-1, 1]) posts.push([s + .15, W / 2 + e * h, Y(s) - .5, .3, 7.6, .3, 0, '#8d9092']);
    posts.push([s + .15, W / 2, Y(s) + 5.45, h * 2, .16, .16, 0, '#8d9092'], [s + .15, W / 2, Y(s) + 7.05, h * 2, .16, .16, 0, '#8d9092']);
  }
  const list = posts.map(p => [p[0], p[1], p[2], p[3], p[4], p[5], p[6], new THREE.Color(p[7])]);
  inst(unit, postM, list);
  inst(cone, postM, cones); inst(band, postM, bands); if (boards.length) inst(board, boardM ??= boardMat(), boards);
}
