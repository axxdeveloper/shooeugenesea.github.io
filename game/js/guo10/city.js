import * as THREE from 'three';
import { rng, noise } from '../track.js';
import { canvasTex } from '../freeway/scenery.js';

const FONT = '"PingFang TC", "Noto Sans TC", sans-serif';
const cell = (i, j, w = 1, h = 1) => [i / 4 + .002, 1 - (j + h) / 8 + .002, (i + w) / 4 - .002, 1 - j / 8 - .002];
const PLAIN = [.89, .02, .9, .03];

function atlas() {
  return canvasTex(1024, 1024, x => {
    const R = rng(71);
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1024, 1024);
    for (let v = 0; v < 4; v++) {
      const px = v * 256, wall = ['#e9e4d6', '#d8c3a8', '#c7ced0', '#e6d0c4'][v];
      x.fillStyle = wall; x.fillRect(px, 0, 256, 128);
      x.fillStyle = 'rgba(90,70,60,.14)'; for (let y = 0; y < 128; y += 8) x.fillRect(px, y, 256, 1);
      for (const [wx, ww] of [[22, 96], [142, 92]]) {
        x.fillStyle = '#3d4d58'; x.fillRect(px + wx, 30, ww, 66); x.fillStyle = '#6d8590'; x.fillRect(px + wx, 30, ww * (.3 + R() * .4), 66);
        x.strokeStyle = v % 2 ? '#8d9398' : '#f1f1ee'; x.lineWidth = 3; x.strokeRect(px + wx - 5, 26, ww + 10, 76);
        for (let gx = wx + 8; gx < wx + ww; gx += 14) x.strokeRect(px + gx, 26, .5, 76);
        x.fillStyle = 'rgba(60,44,30,.25)'; x.fillRect(px + wx - 5, 102, ww + 10, 8);
      }
      x.fillStyle = '#dfe2e2'; x.fillRect(px + 160, 98, 44, 22); x.fillStyle = '#9aa0a2'; x.fillRect(px + 166, 103, 32, 12);
      x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(px, 120, 256, 8);
      x.fillStyle = wall; x.fillRect(px, 128, 256, 128);
      x.fillStyle = ['#b4372c', '#2f6a4c', '#2b5a8c', '#c9861e'][v]; x.fillRect(px + 8, 132, 240, 40);
      x.fillStyle = '#fff'; x.font = `900 30px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(['阿福冰店', '好順五金', '晴天洗衣', '巷口麵店'][v], px + 128, 153);
      x.fillStyle = '#7d8286'; x.fillRect(px + 16, 180, 224, 76); x.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 186; y < 256; y += 8) x.fillRect(px + 16, y, 224, 2);
      x.fillStyle = '#2e3a40'; x.fillRect(px + 16 + v * 40, 180, 70, 76);
    }
    x.fillStyle = '#d9dcdb'; x.fillRect(0, 256, 256, 256); x.fillStyle = 'rgba(0,0,0,.2)'; for (let px = 0; px < 256; px += 12) x.fillRect(px, 256, 3, 256);
    x.fillStyle = '#cfd2cd'; x.fillRect(256, 256, 256, 128); x.fillStyle = 'rgba(0,0,0,.16)'; for (let px = 256; px < 512; px += 16) x.fillRect(px, 256, 4, 128);
    x.fillStyle = '#4d626c'; for (let px = 268; px < 500; px += 44) x.fillRect(px, 280, 30, 22); x.fillStyle = '#6a7276'; x.fillRect(352, 322, 64, 62);
    for (const [i, big, small, bg, fg] of [[0, '安心眠床', '一覺到天亮', '#f6f2e8', '#a8261c'], [1, '福來茶行', '高山好茶', '#17553a', '#f8e9b0'], [2, '晴天汽車百貨', '下個路口右轉', '#1d4f91', '#ffffff'], [3, '日日鮮超市', '天天開門', '#f4b41a', '#1c1c1c']]) {
      const px = (i % 2) * 512, py = 512 + (i >> 1) * 224;
      x.fillStyle = bg; x.fillRect(px, py, 512, 224); x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(px + 10, py + 10, 492, 204);
      x.fillStyle = fg; x.font = `900 ${big.length > 4 ? 72 : 100}px ${FONT}`; x.fillText(big, px + 256, py + 92); x.font = `700 40px ${FONT}`; x.fillText(small, px + 256, py + 170);
    }
  });
}

const builder = () => {
  const p = [], uv = [], col = [], c = new THREE.Color();
  const quad = (a, b, d, e, rect, tone = '#ffffff') => {
    const [u0, v0, u1, v1] = rect, T = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], P = [a, b, d, e];
    c.set(tone); for (const i of [0, 1, 2, 0, 2, 3]) p.push(...P[i]), uv.push(...T[i]), col.push(c.r, c.g, c.b);
  };
  const box = (x0, x1, y0, y1, z0, z1, tone, front = PLAIN, side = PLAIN, top = tone) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], front, tone); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], front, tone);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], side, tone); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], side, tone);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], PLAIN, top);
  };
  const geometry = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
  return { quad, box, geometry };
};

function houses(seed, near) {
  const R = rng(seed), M = builder();
  for (let u = 0; u < 4; u++) {
    const x0 = -12 + u * 6, x1 = x0 + 5.9, floors = 3 + (R() * 3 | 0), v = R() * 4 | 0, top = floors * 3.1 + .3, side = ['#b9b4aa', '#a89c90', '#c4c0b6'][R() * 3 | 0];
    if (!near) { M.box(x0, x1, -1.5, top, -5.5, 5.5, side, cell(v, 0), PLAIN, '#8f8c86'); continue; }
    for (const e of [1, -1]) {
      M.quad([x0 * 1, -1.5, 5.5 * e], [x1, -1.5, 5.5 * e], [x1, 0, 5.5 * e], [x0, 0, 5.5 * e], PLAIN, '#8a867e');
      const span = e > 0 ? [x0, x1] : [x1, x0];
      for (let f = 0; f < floors; f++) M.quad([span[0], f * 3.1, 5.5 * e], [span[1], f * 3.1, 5.5 * e], [span[1], (f + 1) * 3.1, 5.5 * e], [span[0], (f + 1) * 3.1, 5.5 * e], cell(f ? v : (v + u) % 4, f ? 0 : 1));
    }
    M.quad([x1, -1.5, 5.5], [x1, -1.5, -5.5], [x1, top, -5.5], [x1, top, 5.5], PLAIN, side); M.quad([x0, -1.5, -5.5], [x0, -1.5, 5.5], [x0, top, 5.5], [x0, top, -5.5], PLAIN, side);
    M.quad([x0, floors * 3.1, 5.5], [x1, floors * 3.1, 5.5], [x1, floors * 3.1, -5.5], [x0, floors * 3.1, -5.5], PLAIN, '#9b978e');
    for (const e of [1, -1]) M.box(x0, x1, floors * 3.1, top + .5, e * 5.5 - .15, e * 5.5 + .15, side);
    const cx = x0 + 1.5 + R() * 2.5, cz = R() * 4 - 2, y = floors * 3.1;
    for (const d of [-.6, .6]) M.box(cx + d - .08, cx + d + .08, y, y + 1.1, cz - .6, cz + .6, '#6d7075');
    M.box(cx - .9, cx + .9, y + 1.1, y + 2.9, cz - .9, cz + .9, '#d5d9dc', PLAIN, PLAIN, '#b9bec2');
    if (R() < .45) M.box(x0 + .2, x1 - .2, y + 1.9, y + 2.3, -5.3, -1, ['#a8463a', '#3f7a5c', '#4a6f94'][R() * 3 | 0]);
    M.box(x0 + .2, x1 - .2, 2.9, 3.05, 5.5, 6.5, ['#b0372d', '#2f7d5c', '#31628f', '#c9c2b0'][R() * 4 | 0]);
  }
  return M.geometry();
}

function factory(roof) {
  const M = builder(), wall = cell(1, 2, 1, 1);
  M.box(-20, 20, -1.5, 7.5, -11, 11, '#e6e4de', wall, cell(1, 2));
  for (const e of [1, -1]) M.quad([-20.6, 7.4, e * 11.6], [20.6, 7.4, e * 11.6], [20.6, 10.6, 0], [-20.6, 10.6, 0], [0, .51, .24, .74], roof);
  for (const x of [-20, 20]) M.quad([x, 7.5, 11], [x, 7.5, -11], [x, 10.5, 0], [x, 10.5, 0], PLAIN, '#cfccc4');
  for (const x of [-12, 0, 12]) M.box(x - 1, x + 1, 10.4, 11.3, -1, 1, '#aab0b4');
  return M.geometry();
}

function billboard(i) {
  const M = builder(), px = (i % 2) * 512, py = 512 + (i >> 1) * 224, rect = [px / 1024 + .002, 1 - (py + 224) / 1024 + .002, (px + 512) / 1024 - .002, 1 - py / 1024 - .002];
  for (const x of [-4, 4]) M.box(x - .25, x + .25, -1.5, 9, -.25, .25, '#6c7176');
  M.box(-7, 7, 9, 15.2, -.2, .2, '#54585c');
  M.quad([-6.8, 9.2, .22], [6.8, 9.2, .22], [6.8, 15, .22], [-6.8, 15, .22], rect); M.quad([6.8, 9.2, -.22], [-6.8, 9.2, -.22], [-6.8, 15, -.22], [6.8, 15, -.22], rect);
  return M.geometry();
}

export function city(env, ground, skip) {
  const { T, world } = env, skin = new THREE.MeshLambertMaterial({ map: atlas(), vertexColors: true, side: THREE.DoubleSide });
  const lite = matchMedia('(pointer: coarse)').matches;
  const protos = [houses(3, true), houses(17, true), houses(29, false), houses(31, false), factory('#7f9cb5'), factory('#b06a55'), billboard(0), billboard(1), billboard(2), billboard(3)];
  const R = rng(1234), O = new THREE.Object3D(), SEG = 1100, END = 5400, root = new THREE.Group(), parts = [];
  const base = T.pos(0, 0, {});
  for (let a = 0; a < END; a += SEG) {
    const lists = protos.map(() => []);
    const at = (s, side, e) => { const p = T.pos(s, side > 0 ? T.width(s) + e : -e - 18, {}); return [p.x, p.z, p.h]; };
    const clear = (x, z, m) => world.roadDist(x, z) > m && !skip(x, z);
    for (let s = a + 14; s < Math.min(a + SEG, END); s += 26) for (const side of [-1, 1]) for (const [row, e] of [16, 40, 66, 92, 122, 156, 196, 240, 290].entries()) {
      if (lite && row > 5 && R() < .45) continue;
      const open = side < 0 && s < 2300, works = !open && noise(s / 420 + side * 9, row / 3) > .66;
      if (works && (row % 2 || Math.round(s / 26) % 2)) continue;
      const [x, z, h] = at(s + (R() - .5) * 3, side, e + (R() - .5) * 3);
      if (!clear(x, z, works ? 24 : 13) || Math.abs(s - 1900) < (e < 200 ? 90 : 60)) continue;
      const kind = works && !open ? 4 + (R() < .5 ? 0 : 1) : R() < .05 && row < 3 && !open ? 6 + (R() * 4 | 0) : row < 2 ? R() * 2 | 0 : 2 + (R() * 2 | 0);
      lists[kind].push([x, ground(x, z), z, -h - side * Math.PI / 2 + (kind > 5 ? side * .9 : 0), .86 + R() * .2, Math.min(1.6, Math.max(.6, (T.roadY(s) + (open ? 5 : 9) + R() * 2 - ground(x, z)) / (kind > 3 ? 10 : 13)))]);
    }
    for (let s = a + 190; s < Math.min(a + SEG, END); s += 330) { const side = R() < .5 ? -1 : 1, [x, z, h] = at(s, side, 11); if (clear(x, z, 9) && !(side < 0 && s < 2300)) lists[6 + (R() * 4 | 0)].push([x, ground(x, z), z, -h - side * .5, 1, 1]); }
    const group = new THREE.Group();
    lists.forEach((list, k) => {
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(protos[k], skin, list.length);
      list.forEach(([x, y, z, yaw, tone, tall], i) => { O.position.set(x - base.x, y, z - base.z); O.rotation.set(0, yaw, 0); O.scale.set(1, tall, 1); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix); mesh.setColorAt(i, new THREE.Color(tone, tone, tone * .97)); });
      mesh.computeBoundingSphere(); group.add(mesh);
    });
    root.add(group); parts.push([group, a - 1100, a + SEG + 100]);
  }
  return { root, parts, base };
}

function paving() {
  const t = canvasTex(1024, 256, x => {
    const R = rng(83), px = m => m * 1024 / 130;
    x.fillStyle = '#8d8b84'; x.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 9000; i++) { x.fillStyle = ['rgba(60,58,52,.18)', 'rgba(200,196,184,.16)', 'rgba(90,100,60,.14)'][R() * 3 | 0]; x.beginPath(); x.arc(R() * 1024, R() * 256, 1 + R() * R() * 8, 0, 7); x.fill(); }
    x.fillStyle = '#66703f'; x.fillRect(0, 0, px(5.5), 256);
    for (let i = 0; i < 700; i++) { x.fillStyle = ['#7d8a48', '#525c30', '#8b8660'][R() * 3 | 0]; x.fillRect(R() * px(5.3), R() * 256, 2 + R() * 3, 2 + R() * 4); }
    for (const [a, b] of [[6, 11], [23, 34], [49, 57], [75, 83], [103, 110]]) {
      x.fillStyle = '#bab7ae'; x.fillRect(px(a - 1.2), 0, px(b - a + 2.4), 256); x.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < 256; y += 10) x.fillRect(px(a - 1.2), y, px(b - a + 2.4), 1);
      x.fillStyle = '#4a4c4e'; x.fillRect(px(a), 0, px(b - a), 256);
      for (let i = 0; i < 500; i++) { x.fillStyle = R() < .5 ? '#424446' : '#54565a'; x.fillRect(px(a) + R() * px(b - a), R() * 256, 2, 3); }
      x.fillStyle = '#e8e8e2'; x.fillRect(px(a + .3), 0, 2, 256); x.fillRect(px(b - .3) - 2, 0, 2, 256);
      x.fillStyle = b - a > 9 ? '#e3b53a' : '#e8e8e2'; if (b - a > 9) x.fillRect(px((a + b) / 2) - 3, 0, 2, 256), x.fillRect(px((a + b) / 2) + 2, 0, 2, 256); else for (let y = 0; y < 256; y += 64) x.fillRect(px((a + b) / 2) - 1, y, 3, 32);
      x.fillStyle = '#e8e8e2'; for (let m = a + .6; m < b - .6; m += 1) x.fillRect(px(m), 8, px(.5), 26);
    }
  });
  t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export function streets(env, skip, P) {
  const { T, world, W, offAt, tint } = env;
  const ground = new THREE.MeshLambertMaterial({ map: paving(), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const piece = make => { const M = builder(); make(M); return M.geometry(); };
  const car = piece(M => { M.box(-2.2, 2.2, .35, .95, -.9, .9, '#ffffff'); M.box(-1.35, .85, .95, 1.5, -.82, .82, '#33424c', PLAIN, PLAIN, '#e8e8e8'); for (const x of [-1.45, 1.45]) for (const z of [-.86, .86]) M.box(x - .34, x + .34, 0, .66, z - .12, z + .12, '#17181a'); });
  const wall = piece(M => { M.box(-3, 3, -.6, 1, -.11, .11, '#b7b0a2'); M.box(-3, 3, 1, 1.12, -.17, .17, '#8c877c'); for (const x of [-3, 0]) M.box(x - .18, x + .18, -.6, 1.3, -.2, .2, '#a39d90'); });
  const trunk = piece(M => M.box(-.12, .12, -.4, 2.6, -.12, .12, '#6a5846'));
  const paint = ['#f2f2ee', '#b9bec4', '#2c2f34', '#a33a30', '#2f5788', '#d8d3c4'].map(c => new THREE.Color(c)), white = new THREE.Color(1, 1, 1);
  const E = [3, 8.5, 15, 22, 28.5, 35, 48, 57.5, 66, 75, 83, 92, 102, 111, 130];
  return q => {
    const { s0, s1 } = q; if (s0 > 5400) return;
    const R = rng(q.i * 271 + 5), pos = [], uv = [], ix = [], cars = [], walls = [], trunks = [], crowns = [];
    const spot = (s, side, e) => { const off = side < 0 && offAt(s) ? -offAt(s) : 0; return side > 0 ? W(s) + e : -e - off; };
    const height = (s, d) => { const p = q.at(s, d, 0), x = p.x + q.origin.x, z = p.z + q.origin.z; return world.roadDist(x, z) < 7 || skip(x, z) ? null : world.land.meshY(x, z); };
    const clear = s => Math.abs(s - 1900) > 70 && s < 5400 && s < T.length - 2;
    for (const side of [-1, 1]) {
      const n = Math.max(1, Math.ceil((s1 - s0) / 5)); let prev = null;
      for (let i = 0; i <= n; i++) {
        const s = Math.min(s0 + (s1 - s0) * i / n, T.length - 1), bend = T.curve(s) * side, row = clear(s) ? E.map(e => { if (bend > 0 && e > .8 / bend) return null; const d = spot(s, side, e), y = height(s, d); if (y === null) return null; const at = pos.length / 3, p = q.at(s, d, y + .22); pos.push(p.x, p.y, p.z); uv.push(e / 130, s / 32); return at; }) : null;
        if (row && prev) for (let j = 1; j < E.length; j++) { const a = prev[j - 1], b = prev[j], c = row[j - 1], d = row[j]; if (a === null || b === null || c === null || d === null) continue; if (side > 0) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d); }
        prev = row;
      }
      const along = (gap, e, chance, list, make) => { for (let s = Math.ceil(s0 / gap) * gap; s < s1; s += gap) { if (!clear(s) || R() > chance) continue; const d = spot(s, side, e), y = height(s, d); if (y !== null) list.push(make(s, d, y + .22)); } };
      along(6.1, 5.4, .96, walls, (s, d, y) => [s, d, y, 1, 1, 1, Math.PI / 2, white]);
      for (const [e, chance] of [[9.7, .5], [25, .6], [32, .5], [50.5, .3]]) along(6.4, e, chance, cars, (s, d, y) => [s + R(), d, y, 1, 1, 1, Math.PI / 2 + (R() < .5 ? Math.PI : 0), paint[R() * paint.length | 0]]);
      for (const [e, gap] of [[4.2, 9], [22.4, 11], [35.4, 13]]) along(gap, e, .7, trunks, (s, d, y) => { const k = .75 + R() * .5; crowns.push([s, d, y + 2.2 * k, 2 * k, 1.9 * k, 2 * k, R() * 6, tint(R() < .5 ? '#4f7030' : '#678238', R())]); return [s, d, y, 1, k, 1, 0, white]; });
    }
    if (ix.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); q.group.add(new THREE.Mesh(g, ground)); }
    q.inst(car, solid, cars); q.inst(wall, solid, walls); q.inst(trunk, solid, trunks); if (crowns.length) q.inst(...P.bush, crowns);
  };
}
