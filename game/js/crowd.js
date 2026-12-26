import * as THREE from 'three';
import { clamp, rng } from './track.js';
import { merge, paint, box } from './cars.js';
import { parked, PARKED, materials } from './vehicles.js';
import { weather } from './weather.js';
import { people, bake, KIND, uT, uCar } from './folk.js';

const MEN = [KIND.manTee, KIND.manShorts, KIND.manTee, KIND.manJacket, KIND.heavy, KIND.manShorts], WOMEN = [KIND.womanSkirt, KIND.womanJacket, KIND.womanHat, KIND.womanSkirt], KIDS = [KIND.boy, KIND.girl];
export const still = (shirt, pants, hair, pose = 0, style = 0, skin = '#c9956f', near = false) => {
  const woman = style % 2 === 1, kind = woman ? WOMEN[style % WOMEN.length] : MEN[style % MEN.length];
  return bake(kind, [0, 6, 2, 12][pose], [skin, shirt, pants, hair, '#2a2927', style % 2 ? '#e6dfcd' : '#4a5560'], near);
};

const lists = new Map();
let dirty = true;
export const CROWD = {
  each(f) { for (const { list } of lists.values()) f(list); },
  touch() { dirty = true; },
  time() { return uT.value; },
  add(key, list, owner = null) { lists.set(key, { list, owner, seen: false }); dirty = true; },
  drop(key) { if (lists.delete(key)) dirty = true; },
  get(key) { return lists.get(key)?.list ?? []; },
  near(x, z, r) { for (const { list } of lists.values()) if (list.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < r * r)) return true; return false; },
};

const SHIRTS = ['#a8584a', '#dcd8ce', '#47657f', '#57796a', '#b9924c', '#33363c', '#a97c88', '#7e93ac', '#8f454c', '#e4e2da', '#5a6684', '#b06c40', '#467079', '#7d6b8c', '#8a9070', '#c8bea8'], JACKETS = ['#2d3a55', '#23252a', '#7a2f2c', '#3f5446', '#5b626c', '#a8612e', '#35627a', '#b9b2a2'], COATS = ['#d9c34a', '#4f86b8', '#c9d3d8', '#d27a8a', '#6fa58a', '#8d76ad'];
const BODY = [[1, 1], [.95, .94], [1.05, .97], [.98, 1.14], [1.02, 1.07], [.92, 1.09], [1.07, 1.03], [.9, .95]], hash = (q, k) => q.ph * k % 1;
const TROUSERS = ['#2c3444', '#3b3d42', '#6e604b', '#26272c', '#4d607f', '#a89f8a', '#1f2430', '#5a4a3c'];
const pick = (R, a) => a[R() * a.length | 0];
export const soul = (R, q, act) => {
  q.act = act ?? (r => r < .4 ? 0 : r < .57 ? 3 : r < .71 ? 8 : r < .81 ? 2 : r < .89 ? 10 : r < .91 ? 1 : r < .93 ? 9 : r < .98 ? 4 : r < .99 ? 18 : 11)(R());
  q.ph = R(); q.shirt ??= pick(R, SHIRTS); q.pants ??= pick(R, TROUSERS); q.acc = q.act === 7 ? '#d8261c' : q.act === 5 ? pick(R, ['#2f6fb0', '#c9323a', '#e8e4da', '#3d8a68', '#40424a', '#e0b23a', '#b06090']) : q.act === 4 ? pick(R, ['#d8332a', '#f0b820', '#2a7ac0', '#2f9a5a', '#e86aa0']) : pick(R, ['#e6dfcd', '#2f4a6b', '#8a5a34', '#b8402f', '#3a3a3c']);
  q.look = (R() < (q.act === 7 ? 1 : .3) ? 1 : 0) + (R() < .34 ? 2 : 0) + (R() < .25 ? 4 : 0) + (q.act !== 7 && R() < .22 ? 8 : 0) + (q.act !== 7 && R() < .26 ? 16 : 0); q.size ??= .93 + R() * .13; q.sex = q.size < .8 ? 2 : q.act === 7 || hash(q, 7.13) < .52 ? 0 : 1;
  if (q.act !== 7) {
    if (q.sex === 1) { if (hash(q, 3.9) < .5) q.look |= 2; else if (hash(q, 5.3) < .5) q.look |= 256; if (hash(q, 11.9) < .3) q.look |= 64 | 8; } else q.look &= ~2;
    if (!(q.look & 1) && hash(q, 13.7) < .24) q.look |= 32;
    if (hash(q, 17.3) < .28) q.look |= 128;
  }
  return q;
};

const SPOTS = {
  east: [['清水斷崖', 45], ['多良車站', 45], ['三仙台遊憩區', 30], ['北回歸線標誌', 35], ['石牌縣界公園', 35], ['九彎十八拐景觀會館', 30], ['南方澳觀景台', 30], ['石雨傘觀景點', 25], ['金崙觀景平台', 22], ['日出觀景台', 22]],
  central: [['太魯閣牌樓', 50], ['梨山觀景台', 28], ['立霧溪觀景台', 22]],
  neicoast: [['石花凍', 18], ['海鮮快炒', 24]],
  yangjin: [['小油坑噴氣孔', 26], ['竹子湖海芋田', 30], ['陽明山櫻花', 34], ['八煙水中央', 16]],
  wuling: [['武嶺停車場與合歡山坡', 60], ['鳶峰觀景台', 30], ['合歡山國際暗空公園', 20]],
  south: [['埡口標示牌', 40], ['向陽國家森林遊樂區入口', 32], ['觀景平台', 20]],
  ali: [['阿里山遊樂區大門', 55], ['隙頂象山觀景台', 26]],
};

const fenceGeo = () => merge([box(.05, 1.0, .05, 0, .5, -.95, '#9aa0a5'), box(.05, 1.0, .05, 0, .5, .95, '#9aa0a5'), box(.05, .06, 1.98, 0, 1.0, 0, '#c9cdd0'), box(.04, .05, 1.98, 0, .45, 0, '#c9cdd0'), ...[-.64, -.32, 0, .32, .64].map(z => box(.025, .55, .025, 0, .72, z, '#b4b9bd'))]);
const scooterGeo = c => merge([...[-.62, .66].map(z => paint(new THREE.CylinderGeometry(.24, .24, .1, 10).rotateZ(Math.PI / 2).translate(0, .24, z), '#17181a')), box(.34, .36, .7, 0, .55, -.48, c), box(.24, .08, .62, 0, .79, -.36, '#1d1d1f'), box(.3, .07, .5, 0, .36, .1, '#3a3b3e'), box(.34, .72, .12, 0, .72, .5, c), box(.6, .05, .06, 0, 1.11, .48, '#26272a'), box(.16, .12, .06, 0, 1.0, .57, '#f0ecd8')]);
const stallGeo = (awn, R) => {
  const v = [box(2.4, .85, .9, 0, .43, 0, '#8f9496'), box(2.5, .08, 1, 0, .9, 0, '#c9c4b4'), ...[-1.2, 1.2].flatMap(x => [-.45, .65].map(z => box(.05, 2.3, .05, x, 1.15, z, '#8a8f93'))), paint(new THREE.BoxGeometry(2.8, .06, 1.7).rotateX(-.16).translate(0, 2.36, .1), awn)];
  for (let i = 0; i < 6; i++) v.push(paint(new THREE.BoxGeometry(.32, .06, .34).translate(-1.05 + i * .42, 2.19, -.72), i % 2 ? '#f0ede2' : awn));
  for (let i = 0; i < 14; i++) v.push(paint(new THREE.SphereGeometry(.09, 6, 4).translate(-1 + i % 7 * .33, 1.01, -.2 + (i / 7 | 0) * .34), pick(R, ['#d8842a', '#7a9a3a', '#c23a30', '#e0c04a'])));
  return merge(v);
};

const lowFigure = (parts, max) => {
  const P = [], N = [], K = [];
  for (const [w, h, d, x, y, z, slot] of parts) {
    const g = (d ? new THREE.BoxGeometry(w, h, d) : new THREE.PlaneGeometry(w, h)).translate(x, y, z).toNonIndexed();
    for (let i = 0; i < g.attributes.position.count; i++) P.push(...[0, 1, 2].map(k => g.attributes.position.array[i * 3 + k])), N.push(...[0, 1, 2].map(k => g.attributes.normal.array[i * 3 + k])), K.push(slot);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, n] of [['position', P, 3], ['normal', N, 3], ['slot', K, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  for (const k of ['iA', 'iShirt', 'iPants']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * (k === 'iA' ? 4 : 3)), k === 'iA' ? 4 : 3));
  const mat = new THREE.MeshLambertMaterial({ side: d0(parts) ? THREE.FrontSide : THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = uT;
    sh.vertexShader = 'uniform float uT; attribute float slot; attribute vec4 iA; attribute vec3 iShirt, iPants; varying vec3 vCloth;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
      vCloth = slot < .5 ? vec3(.5, .28, .18) : slot < 1.5 ? iShirt : slot < 2.5 ? iPants : vec3(.03, .02, .015);
      if (abs(iA.y - 6.) < .5) { float u = fract(uT * .09 + iA.x), dir = u < .5 ? 1. : -1.; transformed = vec3(-transformed.z, transformed.y, transformed.x) * vec3(-dir, 1., -dir); transformed.x += (abs(u * 2. - 1.) - .5) * -6.; }`);
    sh.fragmentShader = 'varying vec3 vCloth;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vCloth;');
  };
  mat.customProgramCacheKey = () => 'folk-low';
  const m = new THREE.InstancedMesh(g, mat, max);
  m.frustumCulled = false; m.count = 0; m.visible = false; m.raycast = () => {};
  return m;
};
const d0 = parts => parts[0][2] > 0;
const LOW = [[.13, .84, .14, -.09, .42, 0, 2], [.13, .84, .14, .09, .42, 0, 2], [.36, .62, .2, 0, 1.15, 0, 1], [.09, .6, .1, -.24, 1.13, 0, 1], [.09, .6, .1, .24, 1.13, 0, 1], [.19, .22, .2, 0, 1.6, 0, 0], [.21, .08, .22, 0, 1.73, .01, 3]];
const CARD = [[.28, .84, 0, 0, .42, 0, 2], [.42, .64, 0, 0, 1.16, 0, 1], [.19, .26, 0, 0, 1.62, 0, 0]];

export default function crowds(scene, T, world, route, G, lite) {
  const root = new THREE.Group(); scene.add(root);
  const east = !!route, ground = world.groundY ? p => world.groundY(p) : null;
  const FAR = 180, NEAR = 30, MID = 80, caps = () => lite() ? [32, 200, 200] : [40, 500, 500], cold = route === 'wuling';
  const X = new THREE.Object3D(), col = new THREE.Color();
  const meshes = [people([300, 1])[0], lowFigure(LOW, 500), lowFigure(CARD, 500)];
  root.add(...meshes);
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; { const x = dot.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const blot = new THREE.InstancedMesh(new THREE.PlaneGeometry(.85, .85).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 330);
  blot.frustumCulled = false; blot.count = 0; root.add(blot);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), fGeo = fenceGeo();

  const from = T.span?.[0] ?? 0, to = T.span?.[1] ?? T.length;
  const named = [...T.data?.landmarks ?? [], ...T.data?.places ?? []];
  const spots = [], add = (s, n, kind, side = 0, name = '') => { if (s < from || s > to - 20) return false; if (spots.some(q => Math.abs(q.s - s) < (kind === 'hairpin' ? 700 : 130))) return false; spots.push({ s, n, kind, side, name, seed: spots.length * 97 + (s | 0) }); return true; };
  add(from + 45, 34, 'start', 1, 'start'); if (east) add(to - 90, 48, 'finish', 1, 'finish');
  if (east) {
    for (const [name, n] of SPOTS[['nine', 'suhua'].includes(route) ? 'east' : route] ?? []) { const q = named.find(l => l.name === name); if (q) add(q.s, n, 'sight', q.side === 'L' ? -1 : 1, name); }
    for (const q of named) if (/寺|宮|廟|茶/.test(q.name) && q.dist < 70) add(q.s, 4 + (q.s / 5 | 0) % 5, 'temple', q.side === 'L' ? -1 : 1, q.name);
    let last = -1e9, count = 0;
    for (let s = from + 400; s < to - 400 && count < 60; s += 10) {
      const k = Math.abs(T.curve(s)); if (k < 1 / 32 || s - last < 900 || k < Math.abs(T.curve(s + 10))) continue;
      const a = T.pos(s - 18, 0, {}), b = T.pos(s + 18, 0, {}), m = T.pos(s, 0, {}), r = T.pos(s, 1, {});
      const toward = ((a.x + b.x) / 2 - m.x) * (r.x - m.x) + ((a.z + b.z) / 2 - m.z) * (r.z - m.z);
      if (add(s, 3 + (s / 7 | 0) % 8, 'hairpin', toward > 0 ? -1 : 1)) last = s, count++;
    }
  }

  const P = {}, safe = (s, side, off, loose) => {
    if (s < 5 || s > T.length - 5 || T.inTunnel?.(s) || T.inShed?.(s) || T.onBridge?.(s)) return null;
    const e = east ? T.barrier(s, side).e + .45 : 5.1, d = side > 0 ? T.width(s) + e + off : -e - off;
    if (!east) { if (side < 0 || T.at(T.up, s) > .3 || T.areas.some(a => s > a.sMin - 50 && s < a.sMax + 50)) return null; T.pos(s, d, P); return { x: P.x, y: T.roadY(s) - .05, z: P.z, h: P.h, d }; }
    if (!loose && world.clear && !world.clear(s, d, .25)) return null;
    T.pos(s, d, P); const x = P.x, y = P.y, z = P.z, h = P.h, g = ground({ x, y, z });
    const cliff = T.shore?.(s).type === 'cliff' && side === T.coast(s).sign;
    if (g < y - (cliff ? 1 : 1.7) || g > y + .5 || T.barrier?.(s, side).kind === 'cut') return null;
    for (const more of cliff ? [3, 8, 12] : [3, 8]) { const q = T.pos(s, d + side * more, {}); if (ground(q) < y - (cliff ? 1.5 : 2.4)) return null; }
    return { x, y: g > y - .2 ? g : y - .1, z, h, d, deck: g > y - .2 ? 0 : y - .1 - g };
  };

  const lineUp = q => {
    const R = rng(q.seed), b = q.ramp, list = [], group = new THREE.Group(), most = Math.round(q.n * (lite() ? .55 : 1)), p = {};
    for (let k = 0; k < 60 && list.length < most; k++) for (const side of [-1, 1]) for (const e of [7.9, 8.8, 9.7]) {
      if (R() < (e > 8 ? .45 : .2) || list.length >= most) continue;
      b.pos(b.fin + 8 - k * .78 + R() * .4, side * e + R() * .4 - .2, p); list.push(soul(R, { x: p.x, y: p.y - .02, z: p.z, yaw: -p.h + side * Math.PI / 2 + R() * .5 - .25 }));
    }
    root.add(group); return { list, group };
  };

  const build = q => {
    if (q.ramp) return lineUp(q);
    const R = rng(q.seed), list = [], fence = new Map(), decks = new Map(), props = [], group = new THREE.Group();
    const n = Math.round(q.n * (['sight', 'start', 'finish'].includes(q.kind) ? 1.5 : 1) * (lite() ? .55 : 1)), rows = q.n > 14 ? [.9, 1.75, 2.6] : [.9, 1.7];
    const tries = q.side ? [q.side, -q.side] : [1, -1];
    let side = tries[0], base = null;
    const low = (s, w) => ['ditch', 'moss'].includes(T.barrier?.(s, w)?.kind);
    for (let k = 0; k < 70 && base === null; k++) { const i = k < 10 ? k : k - 10, s = q.s + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 14; for (const w of tries) if (safe(s, w, 1.2) && safe(s + 5, w, 1.2) && safe(s - 5, w, 1.2) && (k >= 10 || ![-12, 0, 12].some(o => low(s + o, w)))) { base = s; side = w; break; } }
    if (base === null) return { list, group };
    const face = p => -p.h + side * Math.PI / 2;
    const ends = [0, -(.6 + R())];
    for (let k = 0; k < 90 && list.length < n; k++) {
      const way = k % 2 ? -1 : 1, size = Math.min(n - list.length, 2 + (R() ** 1.5 * 7 | 0)); let at = ends[k % 2];
      for (let i = 0; i < size; i++, at += way * (.36 + R() * .3)) {
        const s = base + at, r = R() < .55 ? 0 : 1 + (R() * (rows.length - 1) | 0), off = rows[r] + R() * .5 - .2, p = safe(s, side, off); if (!p) continue;
        const u = R(), turn = clamp((i - (size - 1) / 2) * -.12 * way * side + R() * .5 - .25, -.45, .45), m = u < .1 && i < size - 1 ? safe(s + way * .62, side, off) : null;
        if (m) { list.push(soul(R, { x: p.x, y: p.y, z: p.z, yaw: face(p) - way * side * .55 }, 11), soul(R, { x: m.x, y: m.y, z: m.z, yaw: face(m) + way * side * .55 }, 0)); at += way * .62; i++; }
        else if (!r && u >= .24 && u < .5) { const e = safe(s, side, .68 + R() * .06, true) ?? p; list.push(soul(R, { x: e.x, y: e.y, z: e.z, yaw: face(e) + turn * .5 }, 13)); }
        else {
          const carry = u > .97, hold = u > .87 && !carry;
          const adult = soul(R, { x: p.x, y: p.y, z: p.z, yaw: face(p) + turn }, !r && u >= .1 && u < .24 ? 12 : carry ? 14 : hold ? 16 : undefined);
          list.push(adult);
          if (carry) { adult.size = Math.max(.98, adult.size); adult.sex = 0; const kid = soul(R, { x: p.x, y: p.y, z: p.z, yaw: adult.yaw, size: .6 }, 15); kid.ph = adult.ph; kid.y = p.y + 1.415 * adult.size - .9 * .66 * (.6 / .68) + .03; kid.rides = true; list.push(kid); }
          if (hold) { const c = safe(s + way * .44, side, off, true); if (c) { const kid = soul(R, { x: c.x, y: c.y, z: c.z, yaw: adult.yaw, size: .66 + R() * .08 }, 17); if ((c.x - p.x) * Math.cos(adult.yaw) - (c.z - p.z) * Math.sin(adult.yaw) < 0) { adult.act = 0; kid.act = 0; } list.push(kid); at += way * .4; } }
        }
        const cell = Math.round(s / 2); if (!fence.has(cell)) { const e = safe(cell * 2, side, .3, true); if (e) fence.set(cell, e); }
        if (p.deck && !decks.has(cell)) { const m = safe(cell * 2, side, (rows.at(-1) + .9) / 2, true); if (m) decks.set(cell, m); }
      }
      ends[k % 2] = at + way * (q.kind === 'hairpin' || q.kind === 'temple' ? 1.4 + R() * 2.6 : .5 + R() * 1.6);
    }
    for (let k = 0; k < Math.min(3, list.length / 10); k++) { const p = safe(base + (R() - .5) * n * .5, side, rows.at(-1) + 1.2); if (p) list.push(soul(R, { x: p.x, y: p.y, z: p.z, yaw: face(p) + R() * .6 - .3 }, 0)); }
    const o = list[0] ?? { x: 0, y: 0, z: 0 };
    const place = (g, p, yaw) => { const c = g.clone().rotateY(yaw).translate(p.x - o.x, p.y - o.y, p.z - o.z); props.push(c); };
    if (q.kind !== 'hairpin' || list.length > 6) {
      const end = base + n * .22 + 3, p = safe(end, side, 2.4);
      if (p && q.kind !== 'hairpin') {
        place(stallGeo(pick(R, ['#c23a32', '#2f7a55', '#2a5d9c', '#d8922a']), R), p, face(p));
        const v = safe(end, side, 3.6); if (v) list.push(soul(R, { x: v.x, y: v.y, z: v.z, yaw: face(v), look: 1 }, 0)), list.at(-1).look |= 1;
      }
      for (let k = 0; k < (q.n > 20 ? 5 : 2); k++) { const s = base - n * .2 - 3 - k * .85, p = safe(s, side, 2.2); if (p) place(scooterGeo(pick(R, ['#d8d8d4', '#8a2f2a', '#2d4a74', '#1e1f22', '#c9a23a'])), p, face(p) + .3); }
      if (q.n > 20) { const p = safe(end + 9, side, 3.2); if (p && safe(end + 12, side, 3.2) && safe(end + 6, side, 3.2)) { const car = new THREE.Mesh(parked(pick(R, ['sedan', 'suv', 'mpv', 'hatch']), pick(R, PARKED)), materials().plain); car.position.set(p.x - o.x, p.y - o.y, p.z - o.z); car.rotation.y = -p.h; car.receiveShadow = true; group.add(car); group.userData.o = o; } }
    }
    for (const p of fence.values()) place(fGeo, p, -p.h);
    for (const p of decks.values()) { const w = rows.at(-1) + .5, h = Math.max(.3, p.deck + .3), top = p.deck ? p.y : p.y - .12; place(merge([box(w, h, 2.04, 0, -h / 2 - .01, 0, '#a7a49a'), box(w, .02, .06, 0, 0, 0, '#8d8a81')]), { x: p.x, y: top, z: p.z }, -p.h); }
    if (props.length) {
      const clean = props.map(g => { const c = g.index ? g.toNonIndexed() : g, out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) out.setAttribute(k, c.getAttribute(k) ?? new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 3).fill(.5), 3)); return out; });
      const m = new THREE.Mesh(merge(clean), solid); m.receiveShadow = true; m.geometry.computeBoundingSphere(); group.add(m); group.userData.o = o;
    }
    root.add(group); return { list, group };
  };

  const at = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(0, 0, 1), fw = new THREE.Vector3(), BROLLY = ['#2f6fb0', '#c9323a', '#e8e4da', '#3d8a68', '#40424a', '#e0b23a', '#b06090'];
  let sky = false;
  const api = {
    spots, safe, total: 0, shown: [0, 0],
    update(cam, O, now) {
      uT.value = now % 3600;
      if (!east) {
        const b = G.course?.exit, i = spots.findIndex(q => q.ramp), old = spots[i];
        if (old && old.ramp !== b) { if (old.built) root.remove(old.built.group), CROWD.drop(old); spots.splice(i, 1); dirty = true; }
        if (b && !spots.some(q => q.ramp)) spots.push({ s: b.at(b.s, b.fin), n: 40, kind: 'finish', side: 0, name: 'finish', seed: 4001 + (b.s0 | 0), ramp: b });
      }
      for (const q of spots) {
        const near = G.s > q.s - 700 && G.s < q.s + 450;
        if (q.built && q.built.list.length < q.n * .3 && q.tries < 6 && (Math.abs(G.s - q.tried) > 60 || now - q.time > 1.5 || now < q.time)) root.remove(q.built.group), CROWD.drop(q), q.built = null;
        if (near && !q.built) { q.built = build(q); q.tried = G.s; q.time = now; q.tries = (q.tries ?? 0) + 1; CROWD.add(q, q.built.list); }
        else if (q.built && (G.s < q.s - 1100 || G.s > q.s + 800)) { root.remove(q.built.group); q.built.group.traverse(m => m.geometry?.dispose()); CROWD.drop(q); q.built = null; q.tries = 0; }
        if (q.built) { const o = q.built.group.userData.o; if (o) q.built.group.position.set(o.x - at.x, o.y - at.y, o.z - at.z); q.built.group.visible = Math.abs(G.s - q.s) < 600; }
      }
      const x = cam.position.x + O.x, y = cam.position.y + O.y, z = cam.position.z + O.z; cam.getWorldDirection(fw);
      for (const [k, v] of lists) if (v.owner) { if (v.owner.parent) v.seen = true; else if (v.seen) lists.delete(k), dirty = true; }
      const falls = weather.rainAt?.(G.s) > .15; if (sky !== falls) sky = falls, dirty = true;
      if (dirty || (x - at.x) ** 2 + (z - at.z) ** 2 > 25 || fw.dot(dir) < .93) {
        dirty = false; at.set(x, y, z); dir.copy(fw);
        for (const q of spots) if (q.built) { const o = q.built.group.userData.o; if (o) q.built.group.position.set(o.x - x, o.y - y, o.z - z); }
        const near = [];
        for (const { list } of lists.values()) for (const q of list) { const dx = q.x - x, dz = q.z - z, d = dx * dx + dz * dz; if (d > FAR * FAR || d > 400 && dx * fw.x + dz * fw.z < -.25 * Math.sqrt(d)) continue; q.dd = d; near.push(q); }
        near.sort((a, b) => a.dd - b.dd);
        const max = caps(), used = [0, 0, 0]; let blots = 0;
        for (const q of near) {
          const lv = q.dd < NEAR * NEAR && used[0] < max[0] ? 0 : q.dd < MID * MID && used[1] < max[1] ? 1 : 2; if (used[lv] >= max[lv]) continue;
          const m = meshes[lv], i = used[lv]++, a = m.geometry.attributes;
          const body = BODY[q.ph * 97 % BODY.length | 0], size = q.sex === 2 ? q.size / .68 : q.size, tall = q.act === 14 || q.act === 15 ? 1 : body[0], wide = q.act === 14 || q.act === 15 ? 1 : 1 + (body[1] - 1) * .5;
          X.position.set(q.x - x, q.y - y, q.z - z); X.rotation.set(0, lv < 2 ? q.yaw : Math.atan2(x - q.x, z - q.z), 0); X.scale.set(size * wide, size * tall, size * wide); X.updateMatrix(); m.setMatrixAt(i, X.matrix);
          const wet = sky && q.act !== 7 && q.act !== 6, brolly = wet && q.act !== 12 && q.act < 13 && hash(q, 23.1) < .45, coat = wet && !brolly, warm = cold && q.act !== 7;
          const family = q.sex === 2 ? KIDS : q.sex === 1 ? WOMEN : MEN;
          const kind = coat ? KIND.coat : warm && q.sex !== 2 ? (q.sex === 1 ? KIND.womanJacket : KIND.manJacket) : family[q.ph * 89 % family.length | 0];
          a.iA.setXYZW(i, q.ph, brolly ? 5 : q.act, q.look, kind); for (const [k, c] of [['iShirt', coat ? COATS[q.ph * 59 % COATS.length | 0] : warm ? JACKETS[q.ph * 71 % JACKETS.length | 0] : q.shirt], ['iPants', q.pants], ['iAcc', brolly && q.act !== 5 ? BROLLY[q.ph * 97 % BROLLY.length | 0] : q.acc]]) if (a[k]) { col.set(c); a[k].setXYZ(i, col.r, col.g, col.b); }
          if (q.dd < NEAR * NEAR && q.act !== 6 && !q.rides && blots < 330) { X.scale.setScalar(size); X.position.y += .03; X.updateMatrix(); blot.setMatrixAt(blots++, X.matrix); }
        }
        meshes.forEach((m, i) => { m.count = used[i]; m.visible = used[i] > 0; m.instanceMatrix.needsUpdate = true; for (const k of ['iA', 'iShirt', 'iPants', 'iAcc']) if (m.geometry.attributes[k]) m.geometry.attributes[k].needsUpdate = true; });
        blot.count = blots; blot.visible = blots > 0; blot.instanceMatrix.needsUpdate = true; api.shown = used; api.total = near.length;
      }
      root.position.set(at.x - O.x, at.y - O.y, at.z - O.z);
      const me = { ...T.pos(clamp(G.s, 0, T.length - 1), G.d ?? 0, P) }, cars = uCar.value; cars[0].set(me.x - at.x, me.y - at.y, me.z - at.z);
      let best = 1e18; cars[1].set(1e6, 0, 0);
      for (const r of G.rivals ?? []) if (r.on && Math.abs(r.s - G.s) > 8) { const d = Math.abs(r.s - G.s); if (d < best) { best = d; const p = T.pos(clamp(r.s, 0, T.length - 1), r.d, P); cars[1].set(p.x - at.x, p.y - at.y, p.z - at.z); } }
      const h = T.pos(clamp(G.s, 0, T.length - 1), 0, P).h;
      G.cheer = spots.filter(q => q.built?.list.length && Math.abs(q.s - G.s) < 160).map(q => { const p = q.built.list[0]; return { x: p.x, y: p.y, z: p.z, size: q.built.list.length, distance: Math.abs(q.s - G.s), side: (p.x - me.x) * Math.cos(h) + (p.z - me.z) * Math.sin(h) }; });
    },
  };
  return api;
}
