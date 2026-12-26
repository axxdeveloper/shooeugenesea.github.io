import * as THREE from 'three';
import { clamp, lerp, smooth, noise, rng, geo } from '../track.js';
import { M, tools } from '../world.js';
import { Kit, STYLES, building, temple } from '../east/towns.js';
import { night as dark } from '../relief.js';
import { bushes } from '../flora-tex.js';

export { peaks, canvasTex, text, board, GREEN, TARMAC };
const FONT = '"PingFang TC", "Noto Sans TC", sans-serif';
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const GREEN = '#0b6b41', TARMAC = [1, 1, 1];
const board = (w, h, bg, draw) => { const m = tools.panel(w, h, bg, draw); m.material.side = THREE.DoubleSide; return m; };
const text = (x, t, cx, cy, max, size, col = '#fff', wt = 900) => { x.fillStyle = col; tools.fit(x, t, cx, cy, max, size, wt); };
const peaks = (world, seed, dist, base, high) => { const p = [], ix = [], n = 90; for (let i = 0; i <= n; i++) { const a = (i / n - .5) * 2.3, x = Math.cos(a) * dist, z = Math.sin(a) * dist, k = 1 - .65 * Math.abs(i / n - .5) * 2, h = (base + high * (noise(i / 9, seed) * .65 + noise(i / 3.1, seed + 4) * .25 + noise(i * .9, seed + 8) * .1)) * k; p.push(x, -40, z, x, h, z); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; return m; };

export function riverbed(env, spans) {
  const { T, L, lam, surf, offAt, W } = env;
  const bedT = canvasTex(2048, 1024, (x, w, h) => {
    const R = rng(57);
    x.fillStyle = '#5f7f3a'; x.fillRect(0, 0, w, h);
    const plots = (x0, y0, x1, y1) => { for (let px = x0; px < x1; px += 46) for (let py = y0; py < y1; py += 34) { const k = R() * 4 | 0; x.fillStyle = ['#6f9a3c', '#8a6a48', '#9abb5e', '#4f7a30'][k]; x.fillRect(px + 2, py + 2, 42, 30); x.fillStyle = k === 1 ? '#e2e6dd' : 'rgba(30,60,20,.45)'; for (let l = 5; l < 30; l += 7) x.fillRect(px + 2, py + l, 42, 2.5); } };
    plots(0, 8, w, 76); plots(0, 948, w, 1016);
    const wavy = (y, a, amp) => px => y + (noise(px / 90, a) - .5) * amp;
    x.fillStyle = '#c0bbac'; x.beginPath(); for (let px = 0; px <= w; px += 16) x.lineTo(px, wavy(100, 3, 44)(px)); for (let px = w; px >= 0; px -= 16) x.lineTo(px, wavy(924, 4, 44)(px)); x.fill();
    for (let i = 0; i < 42000; i++) { x.fillStyle = ['#dcd8cc', '#8f8b80', '#a59f90', '#cbc5b4'][R() * 4 | 0]; x.fillRect(R() * w, 104 + R() * 816, 2 + R() * 7, 1 + R() * 3); }
    for (const [cx, cy, rx] of [[260, 420, 190], [1040, 600, 260], [620, 800, 150], [1600, 330, 220]]) { x.save(); x.beginPath(); x.ellipse(cx, cy, rx, 52, .05, 0, 7); x.clip(); plots(cx - rx, cy - 54, cx + rx, cy + 54); x.restore(); }
    x.lineCap = 'round';
    const arm = (mid, amp, len, phase, wide, col) => { x.strokeStyle = col; const f = p => mid + Math.sin(p / len + phase) * amp + (noise(p / 70, phase) - .5) * 46; for (let px = 0; px < w; px += 12) { x.lineWidth = wide * (.55 + noise(px / 130, phase + 9)); x.beginPath(); x.moveTo(px, f(px)); x.lineTo(px + 12, f(px + 12)); x.stroke(); } };
    for (const [mid, amp, len, ph, wd] of [[210, 60, 190, 0, 58], [295, 72, 140, 2.4, 24], [505, 66, 170, 4.6, 40], [430, 40, 90, 1.3, 14], [710, 70, 210, 3.1, 30], [860, 36, 120, 5.5, 14]]) { arm(mid, amp, len, ph, wd + 13, '#ded7bf'); arm(mid, amp, len, ph, wd, '#43798a'); arm(mid, amp, len, ph, wd * .45, '#6a9fab'); }
  });
  bedT.wrapS = bedT.wrapT = THREE.ClampToEdgeWrapping;
  const bedM = lam('#ffffff', { map: bedT, side: THREE.DoubleSide, emissive: '#111111', emissiveMap: bedT });
  function bed(q, [lo, hi, ref]) {
    const { s0, s1, at } = q, a = Math.max(s0, lo), b = Math.min(s1, hi); if (b - a < 2) return;
    const E = [20, 45, 80, 130, 200, 290, 400, 540, 720, 940, 1220, 1580, 2040, 2620, 3300], n = Math.ceil((b - a) / 40);
    for (const side of [-1, 1]) {
      const p = [], uv = [], ix = [], high = [], w0 = T.pos(ref, side > 0 ? W(ref) + 300 : -300, {}), level = surf(w0.x, w0.z);
      for (let i = 0; i <= n; i++) {
        const s = a + (b - a) * i / n;
        E.forEach((e, j) => {
          const off = side < 0 && offAt(s) ? -offAt(s) : 0, d = side > 0 ? W(s) + e - 16 : -(off + e - 16), slide = side * Math.min(e, 1600) * .12, ss = clamp(s + slide, 0, L - 1), o = at(ss, d, 0), hh = surf(o.x + q.origin.x, o.z + q.origin.z), v = at(ss, d, Math.max(hh, .2) + 1 + e * .0015);
          high.push(hh > level + 9); p.push(v.x, v.y, v.z); uv.push((side > 0 ? e : 3300 - e) / 3300, (s - lo) / (hi - lo));
          const k = i * E.length + j; if (i && j && !(high[k] && high[k - 1] && high[k - E.length] && high[k - E.length - 1])) { if (side > 0) ix.push(k - E.length - 1, k - E.length, k - 1, k - E.length, k, k - 1); else ix.push(k - E.length - 1, k - 1, k - E.length, k - E.length, k - 1, k); }
        });
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const nm = g.attributes.normal; for (let i = 0; i < nm.count; i++) nm.setXYZ(i, 0, 1, 0);
      q.group.add(new THREE.Mesh(g, bedM));
    }
  }
  return q => { for (const span of spans) bed(q, span); };
}

export function banks(env, cutH, { crop = true, side = 1, edge = () => 0 } = {}) {
  const { T, W, Y, lam, canvasTex: tex } = env;
  const soilT = tex(256, 256, (x, w, h) => { const R = rng(13); x.fillStyle = '#9a6248'; x.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${['96,60,44', '184,132,100', '134,88,66'][R() * 3 | 0]},${.25 + R() * .4})`; x.fillRect(R() * w, R() * h * .8, 2 + R() * 9, 20 + R() * 90); } for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${R() < .5 ? '70,34,22' : '226,170,128'},${R() * .35})`; x.fillRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 3); } for (let i = 0; i < 260; i++) { x.fillStyle = ['#56702f', '#6d8439', '#41592a'][R() * 3 | 0]; const px = R() * w, near = R() < .7; x.beginPath(); x.ellipse(px, near ? R() * 16 : h - R() * 14, 3 + R() * 10, 2 + R() * 7, 0, 0, 7); x.fill(); } });
  const teaT = tex(256, 256, (x, w, h) => { const R = rng(19); x.fillStyle = '#a4603e'; x.fillRect(0, 0, w, h); for (let py = 4; py < h; py += 32) { x.fillStyle = '#2f5f2a'; x.fillRect(0, py, w, 22); for (let i = 0; i < 260; i++) { x.fillStyle = ['#4a8a38', '#3b742f', '#5f9c42', '#274d22'][R() * 4 | 0]; x.beginPath(); x.arc(R() * w, py + R() * 22, 2 + R() * 5, 0, 7); x.fill(); } } });
  const soilM = lam('#ffffff', { map: soilT, side: THREE.DoubleSide }), teaM = lam('#ffffff', { map: teaT, side: THREE.DoubleSide }), teaBush = lam('#3f7a30'), grassM = lam('#7a8a46', { side: THREE.DoubleSide }), ball = new THREE.IcosahedronGeometry(.5, 1);
  const turfT = crop ? null : tex(256, 256, (x, w, h) => { const R = rng(23); x.fillStyle = '#5c7236'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2400; i++) { x.fillStyle = ['#41592a', '#748a44', '#8c9455', '#2f4a24', '#9a8a60'][R() * R() * 5 | 0]; x.beginPath(); x.ellipse(R() * w, R() * h, 2 + R() * 8, 2 + R() * 6, R() * 3, 0, 7); x.fill(); } });
  if (turfT) turfT.wrapS = turfT.wrapT = THREE.RepeatWrapping;
  const turfM = turfT && lam('#ffffff', { map: turfT, side: THREE.DoubleSide });
  function band(q, rows, mat, ru, rv) {
    const p = [], uv = [], ix = [];
    rows.forEach(([s, a, b, v0, v1], i) => {
      for (const [d, y, v] of [[a[0], a[1], v0], [b[0], b[1], v1]]) { const o = q.at(s, d, y); p.push(o.x, o.y, o.z); uv.push(s / ru, v / rv); }
      if (i && s - rows[i - 1][0] < 9) ix.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    });
    if (!ix.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); q.group.add(new THREE.Mesh(g, mat));
  }
  function cuts(q) {
    const { s0, s1, at } = q, R = rng(q.i * 131 + 7), face = [], top = [], back = [], bushes = [], tufts = [];
    for (let s = Math.ceil(s0 / 4) * 4; s <= s1 + 3.9; s += 4) {
      let k = 0; for (let o = -150; o <= 150; o += 30) k += Math.max(0, cutH(s + o)) / 11;
      if (k < .02 || T.inTunnel(s) || T.onBridge(s)) continue;
      const w = side > 0 ? W(s) : edge(s), y = Y(s), h = .2 + (1.3 + 1.5 * noise(s / 45, 9)) * k, a = [side * (w + 3.6), y - .4], b = [side * (w + 5 + h * .5), y + h], c = [b[0] + side * 11, y + h + 7.5 * k];
      face.push([s, a, b, 0, 1]); top.push([s, b, c, 0, 13]); back.push([s, c, [c[0] + side * 24, y - 4], 0, 9]);
      for (let j = 0; j < 4; j++) { const t = .12 + j * .25, p = at(s + R(), b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t + .2); bushes.push([new THREE.Vector3(p.x, p.y, p.z), -p.h, 1.5 + R() * .3, 1 + R() * .3, 4.3]); }
      for (let j = 0; j < 3; j++) if (R() < .7) { const p = at(s + R() * 4, b[0] + (R() - .5) * .8, b[1] - R() * .35); tufts.push([new THREE.Vector3(p.x, p.y, p.z), R() * 6, .5 + R() * 1.1, .35 + R() * .6, .6 + R() * 1.2]); }
    }
    const cover = crop ? teaM : turfM; band(q, face, soilM, 9, 1); band(q, top, cover, 9, 13); band(q, back, cover, 9, 13);
    for (const [list, mat] of [[crop ? bushes : [], teaBush], [tufts, grassM]]) if (list.length) { const m = new THREE.InstancedMesh(ball, mat, list.length), o = new THREE.Object3D(); list.forEach(([p, yaw, sx, sy, sz], i) => { o.position.copy(p); o.rotation.y = yaw; o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); q.group.add(m); }
  }
  return cuts;
}

export default function freeway(world, R) {
  const R_ = R, T = world.T, L = T.length, P = {};
  const W = s => T.width(s), Y = s => T.roadY(s);
  const { ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL } = R, onSpan = R.onSpan ?? (() => false), wideOpp = R.wideOpp ?? (() => null), noSign = R.noSign ?? (() => false), oppLow = R.oppLow ?? (() => false);

  const opp = T.data.opp;
  const offAt = s => {
    if (s < 700 || s > L - 700 || T.inTunnel(s) || T.inTunnel(s + 40) || T.inTunnel(s - 40)) return 0;
    const wide = wideOpp(s, W(s)); if (wide !== null) return wide;
    const f = clamp(s / 10, 0, opp.length - 1.001), i = f | 0, a = opp[i], b = opp[i + 1];
    if (!a || !b) return 0;
    const v = Math.abs(lerp(a, b, f - i)); return v > 60 ? 0 : -Math.max(W(s) + 2.2, v);
  };
  const oppGrid = new Map(), cell = (x, z) => Math.floor(x / 40) * 65536 + Math.floor(z / 40);
  for (let s = 700; s < L - 700; s += 6) {
    const o = offAt(s); if (!o) continue; const p = T.pos(s, T.axis(s) + o, {}), q = { x: p.x, z: p.z, y: Y(s), bridge: T.onBridge(s), half: W(s) / 2 };
    const k = cell(p.x, p.z); (oppGrid.get(k) ?? oppGrid.set(k, []).get(k)).push(q);
  }
  const oppNear = (x, z) => {
    let best = null, d = 1e9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of oppGrid.get(cell(x + a * 40, z + b * 40)) ?? []) { const e = (q.x - x) ** 2 + (q.z - z) ** 2; if (e < d) d = e, best = q; }
    return best && { q: best, d: Math.sqrt(d) };
  };
  world.shapers.push((x, z, h) => {
    const m = oppNear(x, z); if (!m || m.d > 32) return h;
    const t = 1 - smooth(13, 32, m.d), { q } = m;
    if (q.bridge) return h > q.y - 3.5 ? lerp(h, q.y - 3.5, t) : h;
    return lerp(h, q.y - 1.1, t);
  });
  const roadDist = world.roadDist.bind(world);
  world.roadDist = (x, z, skip) => { const m = oppNear(x, z), v = roadDist(x, z, skip); return m ? Math.min(v, m.d - m.q.half) : v; };
  const view = T.view; T.view = (s, side) => view?.(s, side) || R.view(s, side);
  const bare = T.bare; T.bare = (s, side) => bare?.(s, side) || side < 0 && offAt(s) !== 0 || R.bare(s, side);
  world.ownWall = (s, side) => side < 0 ? .05 : 0;

  world.paint.push(R.paint);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
  const made = new Map(), once = (key, f) => { let m = made.get(key); if (!m) { const p = f(); made.set(key, m = [p.geometry, p.material]); } return new THREE.Mesh(m[0], m[1]); };
  const face = (q, m, s, d, y, turn = 0) => { const p = q.at(s, d, y); m.position.set(p.x, p.y, p.z); m.rotation.set(0, -p.h + turn, 0); q.group.add(m); return m; };
  const tag = (key, w, h, bg, draw) => once(key, () => board(w, h, bg, draw));
  const every = (from, step, a, b, f) => { for (let s = from + Math.max(0, Math.ceil((a - from) / step)) * step; s < b; s += step) f(s); };

  const lining = canvasTex(1024, 512, (x, w, h) => {
    const R = rng(23); x.fillStyle = '#9da0a3'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${R() < .5 ? '60,62,66' : '210,212,216'},${R() * .12})`; x.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 4); }
    for (const flip of [0, 1]) {
      x.save(); if (flip) { x.translate(0, h); x.scale(1, -1); }
      const Yv = v => h - v * h; x.fillStyle = '#dcd9cc'; x.fillRect(0, Yv(.2), w, .2 * h); x.fillStyle = 'rgba(70,66,56,.5)'; x.fillRect(0, Yv(.035), w, .035 * h); x.fillStyle = '#2f7a52'; x.fillRect(0, Yv(.21), w, .016 * h);
      x.fillStyle = 'rgba(0,0,0,.2)'; for (let px = 0; px < w; px += 128) x.fillRect(px, Yv(.2), 2, .2 * h);
      for (let px = 128; px < w + 1; px += 256) { const g = x.createRadialGradient(px, Yv(.3), 0, px, Yv(.3), 90); g.addColorStop(0, 'rgba(255,240,205,.45)'); g.addColorStop(1, 'rgba(255,240,205,0)'); x.fillStyle = g; x.fillRect(px - 95, Yv(.3) - 95, 190, 190); }
      x.restore();
    }
    x.fillStyle = 'rgba(0,0,0,.14)'; for (let px = 0; px < w; px += 256) x.fillRect(px, h * .26, 3, h * .48);
  });
  const basic = c => new THREE.MeshBasicMaterial({ map: lining, side: THREE.DoubleSide, fog: false, color: new THREE.Color(c, c, c) });
  const brightM = basic(1.12), innerM = basic(.86), coolM = basic(1), warmM = basic(1); coolM.color.setRGB(.5, .72, 1.1); warmM.color.setRGB(1.08, .82, .48);
  const flat = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  const limeM = flat('#00d455', 1.05), blueM = flat('#1270ff', 1.25), ledM = flat('#ffe2b0', 2), greenM = flat('#2cff7a', 1.3), tailM = flat('#ff5a40', 1.2);
  const lampGeo = new THREE.BoxGeometry(.16, .1, 1);

  function tube(q) {
    const { s0, s1, strip, inst } = q;
    for (const tn of T.tunnels) {
      const a = Math.max(s0, tn.s0), b = Math.min(s1, tn.s1); if (b - a < 1) continue;
      const wall = s => { const w = W(s), y = Y(s), c = w / 2, r = w / 2 + 1.13; return [[-1.13, y - .2], [-1.13, y + 1], [-1.13, y + 2.6], [-1.13, y + 3.4], ...[1, 2, 3, 4, 5, 6, 7].map(k => { const g = Math.PI * (1 - k / 8); return [c + Math.cos(g) * r, y + 3.4 + Math.sin(g) * 3.4]; }), [w + 1.13, y + 3.4], [w + 1.13, y + 2.6], [w + 1.13, y + 1], [w + 1.13, y - .2]]; };
      const V = [0, .07, .2, .26, .32, .38, .44, .5, .56, .62, .68, .74, .8, .93, 1];
      const uv = (s, d, y) => { const pr = wall(s); let k = 0, e = 1e9; pr.forEach((p, i) => { const g = Math.abs(p[0] - d) + Math.abs(p[1] - y); if (g < e) e = g, k = i; }); return [(s - tn.s0) / 24, V[k]]; };
      const mouth = Math.max(tn.s0 + 120, tn.s1 - 300);
      for (const [u, v, m] of [[tn.s0, tn.s0 + 220, brightM], [tn.s0 + 220, tn.s0 + 520, innerM], [tn.s0 + 520, tn.s0 + 820, coolM], [tn.s0 + 820, tn.s0 + 1060, innerM], [tn.s0 + 1060, tn.s0 + 1360, warmM], [tn.s0 + 1360, tn.s1 - 300, innerM], [mouth, tn.s1, brightM]].map(([u, v, m], i, l) => i < l.length - 1 ? [u, Math.min(v, mouth), m] : [u, v, m])) if (Math.min(v, tn.s1) > a && u < b && u < v) strip(wall, m, { a: Math.max(a, u), b: Math.min(b, v), uv });
      const leds = [], glow = [];
      every(tn.s0, 4.8, a, b, s => { const w = W(s), r = w / 2 + 1.02; for (const g of [.78, .22]) { const k = Math.PI * g; leds.push([s, w / 2 + Math.cos(k) * r, Y(s) + 3.4 + Math.sin(k) * 3.3, 1, 1, 2]); } });
      every(tn.s0 + 200, 350, a, b, s => { glow.push([s, -1.08, Y(s) + 1.2, .05, 2.3, 1.4]); face(q, tag('exit', 2, .6, '#12a453', (x, w, h) => text(x, '緊急出口 ◀', w / 2, h * .54, w - 20, h * .66)), s, -1.0, Y(s) + 2.9, .95); });
      const lime = [], blue = []; every(tn.s0 + 250, 5, a, b, s => { const u = (s - tn.s0 - 250) % 800; if (u >= 190) return; for (const d of [-1.08, W(s) + 1.08]) (Math.floor((s - tn.s0 - 250) / 800) % 2 ? lime : blue).push([s, d, Y(s) + 2.95, .06, .26, 3.6]); });
      inst(box, limeM, lime); inst(box, blueM, blue);
      inst(lampGeo, ledM, leds); inst(box, greenM, glow);
      const toGo = Math.ceil((tn.s1 - tn.s0) / 500) * 500;
      for (let m = 500; m < toGo; m += 500) { const s = tn.s1 - m; if (s >= a && s < b && s > tn.s0 + 100) face(q, tag('left' + m, 3, .8, GREEN, (x, w, h) => text(x, `出口 ${m} m`, w / 2, h * .54, w - 20, h * .6)), s, W(s) / 2, Y(s) + 5.6); }
    }
  }

  const gantry = (q, s, key, wide, tall, draw, dark_) => {
    const w = W(s), y = Y(s), steel = [], deep = T.onBridge(s) ? y - 2 : Math.min(y, q.ground(s, -1.6));
    for (const d of [-1.55, w + 1.7]) for (const ds of [0, .9]) steel.push([s + ds, d, (y + 8.3 + deep) / 2, .2, y + 8.3 - deep, .2]);
    for (const h of [6, 7.1, 8.3]) for (const ds of [0, .9]) steel.push([s + ds, w / 2, y + h, w + 3.45, .12, .12]);
    for (let d = -1.55; d <= w + 1.7; d += 1.25) steel.push([s + .9, d, y + 7.15, .08, 2.3, .08], [s + .45, d, y + 8.3, .08, .08, .9]);
    q.inst(box, M.steel, steel, true);
    face(q, tag(key, wide, tall, dark_ ? '#0b0c0e' : GREEN, draw), s - .1, w / 2, y + 6.1 + tall / 2);
  };
  const frame = (x, w, h) => { x.strokeStyle = '#fff'; x.lineWidth = 7; x.strokeRect(7, 7, w - 14, h - 14); };
  const shieldNo = R.shield ?? '3';
  const shield = (x, cx, cy, r) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = '#0a5c36'; x.lineWidth = r * .14; x.beginPath(); x.arc(cx, cy, r * .8, 0, 7); x.stroke(); x.fillStyle = '#0a5c36'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${r * (shieldNo.length > 1 ? .9 : 1.15)}px ${FONT}`; x.fillText(shieldNo, cx, cy + r * .06); };
  const exitSign = (zh, en, gap) => (x, w, h) => { frame(x, w, h); shield(x, h * .3, h * .36, h * .2); text(x, zh, w * .55, h * .27, w * .66, h * .34); text(x, en, w * .55, h * .55, w * .66, h * .18, '#fff', 700); text(x, gap, w / 2, h * .8, w - 60, h * .22); };
  const list = rows => (x, w, h) => { frame(x, w, h); rows.forEach(([zh, n], i) => { const y = h * (rows.length > 2 ? .2 + i * .3 : .28 + i * .44); text(x, zh, w * .34, y, w * .45, h * (rows.length > 2 ? .2 : .28)); text(x, n + ' km', w * .76, y, w * .34, h * .22); }); };
  const title = (a, b) => (x, w, h) => { frame(x, w, h); text(x, a, w / 2, h * .36, w - 40, h * .38); text(x, b, w / 2, h * .74, w - 40, h * .2, '#fff', 700); };
  const vms = words => (x, w, h) => text(x, words, w / 2, h * .53, w - 30, h * .5, '#ffb21c');
  const SIGNS = [], open = s => s > 60 && s < L - 60 && !T.inTunnel(s) && !T.inTunnel(s + 40) && !noSign(s);
  const sign = (s, w, h, draw, key = 's' + s, lit) => open(s) && SIGNS.push([s, key, w, h, draw, lit]);
  for (const [s, zh, en, no] of ICS) { sign(s - 1000, 7, 2.6, exitSign(zh, en, no ? `出口 ${no} · 1 公里` : '出口 EXIT 1 公里')); sign(s - 300, 7, 2.6, exitSign(zh, en, no ? `出口 ${no} ↗ 300 m` : '出口 ↗ 300 m')); }
  for (let i = 0; i < ICS.length - 2; i++) { const s = ICS[i][0] + 700; sign(s, 6.4, 3, list(ICS.slice(i + 1, i + 4).map(([v, zh]) => [zh, Math.max(1, Math.round((v - s) / 1000))]))); }
  for (const [s, a, b] of R.titles) sign(s, 8, 2.5, title(a, b));
  for (const [s, words] of R.vms) sign(s, 8.4, 1.4, vms(words), 'v' + s, true);

  const deckM = M.conc;
  function other(q) {
    const { s0, s1, strip, inst } = q;
    let any = false; for (let s = s0; s <= s1; s += 10) any ||= offAt(s) !== 0; if (!any) return;
    const c = s => T.axis(s) + offAt(s), lay = prof => s => offAt(s) ? prof(s, c(s), Y(s), W(s) / 2) : null;
    strip(lay((s, c, y, h) => [[c - h, y, TARMAC], [c, y, TARMAC], [c + h, y, TARMAC]]), M.road);
    for (const e of [-1, 1]) strip(lay((s, c, y, h) => [[c + e * (h - 1) - .07, y + .025], [c + e * (h - 1) + .07, y + .025]]), M.white);
    for (let s = Math.ceil(s0 / 10) * 10; s < s1 - 4; s += 10) { const n = T.laneCount(s); for (let l = 1; l < n; l++) strip(lay((s, c, y, h) => { const e = (l / n - .5) * (2 * h - 2); return [[c + e - .06, y + .025], [c + e + .06, y + .025]]; }), M.white, { a: s, b: s + 4 }); }
    for (const e of [1, -1]) strip(lay((s, c, y, h) => { const d = c + e * (h + .1), tall = e < 0 && oppLow(s) ? .25 : .6; return [[d - .22, y - .05], [d - .12, y + tall], [d + .12, y + tall], [d + .22, y - .05]]; }), M.conc, { uv: (s, d, y) => [s / 4, (d + y) / 3] });
    strip(lay((s, c, y, h) => onSpan(s) ? null : T.onBridge(s) ? [[c - h - .3, y], [c - h - .3, y - .6], [c - h + 1, y - 1.7], [c + h - 1, y - 1.7], [c + h + .3, y - .6], [c + h + .3, y]] : [[c - h - 1.4, y - 1.8], [c - h - .2, y - .05], [c + h + .2, y - .05], [c + h + 1.4, y - 1.8]]), M.conc, { uv: (s, d, y) => [s / 6, (d + y) / 6], shadow: true });
    const piers = [];
    every(15, 35, s0, s1, s => { if (!offAt(s) || !T.onBridge(s) || onSpan(s)) return; const d = c(s), g = Math.max(q.ground(s, d), -3) - 1.5, top = Y(s) - 1.6; if (top - g > 1.5) piers.push([s, d, (top + g) / 2, 4, top - g, 1.8]); });
    inst(box, M.conc, piers, true);
  }

  const water = new THREE.MeshStandardMaterial({ color: '#4a7d8e', roughness: .08, metalness: .45, envMapIntensity: 1.5, side: THREE.DoubleSide });
  const rowTex = (seed, base, row, dot) => canvasTex(256, 256, (x, w, h) => { const R = rng(seed); x.fillStyle = base; x.fillRect(0, 0, w, h); for (let px = 0; px < w; px += 16) { x.fillStyle = row; x.fillRect(px, 0, 5, h); for (let i = 0; i < 80; i++) { x.fillStyle = dot[R() * dot.length | 0]; x.fillRect(px + 5 + R() * 9, R() * h, 3, 4); } } });
  const ground_ = {
    paddy: lam('#ffffff', { map: rowTex(5, '#5c9628', '#41651f', ['#8cb04a', '#709a3a']), side: THREE.DoubleSide }),
    pine: lam('#ffffff', { map: rowTex(7, '#a2623c', '#7d4a2e', ['#77896a', '#8c9b72', '#5d7458']), side: THREE.DoubleSide }),
    soil: lam('#ffffff', { map: rowTex(9, '#9a7a55', '#7e6244', ['#6f8a3c', '#5b7a34', '#b0936b']), side: THREE.DoubleSide }),
    grass: lam('#ffffff', { map: rowTex(11, '#6d8f36', '#5f8030', ['#86a84a', '#547528']), side: THREE.DoubleSide }),
    pond: water, bank: lam('#b9b5a4', { side: THREE.DoubleSide }),
    red: lam('#ffffff', { map: rowTex(13, '#a45a37', '#874628', ['#b86c45', '#6f7f3c']), side: THREE.DoubleSide }),
  };
  ground_.tea = ground_.red;
  const trunkG = new THREE.CylinderGeometry(.11, .17, 1, 5).translate(0, .5, 0);
  const fronds = (n, len, lift, drop, wide) => { const p = [], ix = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, c = Math.cos(a), s = Math.sin(a), k = p.length / 3, m = len * .5; p.push(0, 0, 0, c * m - s * wide, lift, s * m + c * wide, c * len, drop, s * len, c * m + s * wide, lift, s * m - c * wide); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const areca = (() => {
    const p = [], ix = [];
    for (let f = 0; f < 8; f++) {
      const a = f / 8 * 6.283 + (f % 2) * .2, c = Math.cos(a), s = Math.sin(a), lift = f % 2 ? 1.25 : .75, len = 2.5, N = 5;
      const at = t => [c * len * t, lift * Math.sin(t * 2.1) - .9 * t * t * t, s * len * t];
      for (let i = 0; i < N; i++) {
        const u = at(i / N), v = at((i + 1) / N), w = .62 * Math.sin(Math.PI * (i + .8) / (N + .9));
        for (const e of [-1, 1]) { const k = p.length / 3, m = at((i + 1.5) / N); p.push(...u, ...v, m[0] - s * w * e, m[1] - .28 * w, m[2] + c * w * e); ix.push(k, k + 1, k + 2); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  })();
  const ringG = (() => { const g = new THREE.CylinderGeometry(.105, .15, 1, 5, 16, true).translate(0, .5, 0).toNonIndexed(), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, k = Math.floor(y * 16) % 2 ? 1 : .74; for (let j = 0; j < 3; j++) c.push(k, k, k); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; })();
  const ringM = lam('#a9a18c', { vertexColors: true });
  const palmG = fronds(8, 2.6, .55, -.5, .42), bananaG = fronds(6, 2.1, 1.1, .5, .62), rosetteG = fronds(7, .75, .42, .5, .09);
  const bushG = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, c = [], col = new THREE.Color(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .82 + .4 * noise(x * 4 + z * 3, y * 4); p.setXYZ(i, x * k, y * k, z * k); col.setScalar(.6 + .45 * clamp(y * .5 + .5 + noise(x * 7, z * 7) * .5 - .25, 0, 1)); c.push(col.r, col.g, col.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; })();
  const dotG = new THREE.OctahedronGeometry(.13);
  const trunkM = lam('#8a806c'), bushLeafM = lam('#ffffff', { emissive: '#1c2e10' }), leafM = lam('#ffffff', { side: THREE.DoubleSide, emissive: '#243f16' }), bushM = lam('#ffffff', { vertexColors: true, flatShading: true }), bagM = lam('#f2f0e6', { emissive: '#555248' }), redM = lam('#8e1f2c', { emissive: '#3a0a10' });
  const tint = (c, j) => new THREE.Color(c).multiplyScalar(.82 + j * .36);

  const { COUNTRY } = R, noCrop = R.noCrop ?? ((a, w, r) => Math.abs(a + 22 - r) < w / 2 + 30), keepOut = R.keepOut ?? (() => false), noTown = R.noTown ?? (() => false), noField = R.noField ?? (() => false);

  function fields(q) {
    const { s0, s1 } = q, R = rng(q.i * 977 + 3), lite = matchMedia('(pointer: coarse)').matches;
    const bags = new Map(), trunks = [], rings = [], shafts = [], crowns = [], palms = [], bananas = [], bushesL = [], fruit = [], red = [], pines = [], wheels = [];
    const quad = (kind, pts) => { let b = bags.get(kind); if (!b) bags.set(kind, b = { p: [], u: [], i: [] }); if ((pts[1].z - pts[0].z) * (pts[2].x - pts[0].x) - (pts[1].x - pts[0].x) * (pts[2].z - pts[0].z) < 0) pts = [...pts].reverse(); const n = b.p.length / 3; for (const p of pts) b.p.push(p.x, p.y, p.z); b.u.push(0, 0, 9, 0, 9, 4, 0, 4); b.i.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    const ground = (s, d) => { const p = q.at(s, d, 0); return world.land.meshY(p.x + q.origin.x, p.z + q.origin.z); };
    const clearOf = (s, d, m) => { const p = T.pos(clamp(s, 0, L - 1), d, {}); return world.roadDist(p.x, p.z) > m; };
    const rows = lite ? 6 : 8;
    for (let a = Math.ceil(Math.max(s0, 250) / 44) * 44; a < s1; a += 44) for (const side of [-1, 1]) for (let row = 0; row < rows; row++) {
      if (T.inTunnel(a) || T.inTunnel(a + 44) || noField(a)) continue;
      const e0 = 7 + row * 23, e1 = e0 + 21, off = side < 0 && offAt(a) ? -offAt(a) + 4 : 0, d = e => side > 0 ? W(a) + e : -e - off;
      const b = Math.min(a + 41, L - 2), c = [[a, e0], [b, e0], [b, e1], [a, e1]];
      if (RIVERS.some(([r, , w]) => noCrop(a, w, r)) || T.curve(a) * side > 1 / (e1 + off + 40) || c.some(([s, e]) => !clearOf(s, d(e), 3))) continue;
      const h = c.map(([s, e]) => ground(s, d(e))); if (h.some(v => v === null || v < .3 || v > 400)) continue;
      const slope = Math.max(...h) - Math.min(...h), list = COUNTRY(a), kind = list[Math.floor(noise(a / 330 + side * 7, row / 2.3) * 2.99 * list.length + side + 12) % list.length];
      if (!kind || slope > (kind === 'mango' || kind === 'bamboo' || kind === 'guava' ? 9 : kind === 'tea' ? 6 : 1.6)) continue;
      const top = Math.max(...h) + .1, flatKind = kind === 'paddy' || kind === 'pine' || kind === 'soil' || kind === 'pond' || kind === 'red' || kind === 'tea';
      if (slope <= 1.6) {
        const gk = flatKind ? kind : kind === 'wax' || kind === 'guava' ? 'soil' : 'grass';
        quad(gk, c.map(([s, e]) => q.at(s, d(e), kind === 'pond' ? top - .15 : top)));
        const pts = c.map(([s, e]) => q.at(s, d(e), top));
        for (let j = 0; j < 4; j++) { const u = pts[j], v = pts[(j + 1) % 4], nx = v.z - u.z, nz = u.x - v.x, n = Math.hypot(nx, nz) || 1, wide = kind === 'pond' ? 1.1 : .45, ox = nx / n * wide, oz = nz / n * wide; quad('bank', [{ x: u.x - ox, y: u.y + .07, z: u.z - oz }, { x: v.x - ox, y: v.y + .07, z: v.z - oz }, { x: v.x + ox, y: v.y + .07, z: v.z + oz }, { x: u.x + ox, y: u.y + .07, z: u.z + oz }]); }
      }
      const at_ = (i, j, ni, nj) => { const s = a + 4 + i / Math.max(1, ni - 1) * 33 + R() * 2, e = e0 + 3 + j / Math.max(1, nj - 1) * 15 + R() * 2; return [s, d(e), lerp(lerp(h[0], h[1], (s - a) / 41), lerp(h[3], h[2], (s - a) / 41), clamp((e - e0) / 21, 0, 1))]; };
      const grid = (ni, nj, f) => { if (row > 3) ni = Math.ceil(ni * .6), nj = Math.ceil(nj * .6); for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) f(...at_(i, j, ni, nj), R()); };
      if (kind === 'betel') { const ni = row > 3 ? 6 : 11, nj = row > 3 ? 3 : 6; for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const s = a + 3 + i * 35 / (ni - 1), e = e0 + 2 + j * 17 / (nj - 1), u = (s - a) / 41, v = (e - e0) / 21, y = lerp(lerp(h[0], h[1], u), lerp(h[3], h[2], u), v), r = R(), t = 9.5 + r * 2.5; rings.push([s, d(e), y, 1, t, 1]); shafts.push([s, d(e), y + t, .95, 1.1, .95, 0, tint('#5f8c3a', r)]); if (row < 3) crowns.push([s, d(e), y + t + 1.1, .8, .9, .8, r * 6, tint('#2f6a24', r)]); else palms.push([s, d(e), y + t + 1.2, .6, 1.1, .6, r * 6, tint('#356e28', r)]); } }
      else if (kind === 'coco') grid(4, 3, (s, d, y, r) => { const t = 5.5 + r * 3; trunks.push([s, d, y, 1.7, t, 1.7]); palms.push([s, d, y + t, 1.25, 1.2, 1.25, r * 6, tint('#5d8a2c', R())]); });
      else if (kind === 'banana') grid(6, 4, (s, d, y, r) => { trunks.push([s, d, y, 1.3, 1.8 + r, 1.3]); bananas.push([s, d, y + 1.7 + r, 1, 1, 1, r * 6, tint('#6da534', R())]); });
      else if (kind === 'guava') grid(6, 4, (s, d, y, r) => { bushesL.push([s, d, y + 1.2, 1.8, 1.3, 1.8, r * 6, tint('#3f6b2a', R())]); if (row < 4) for (let k = 0; k < 5; k++) fruit.push([s + (R() - .5) * 3.2, d + (R() - .5) * 3.2, y + 1.1 + R() * 1.4]); });
      else if (kind === 'wax') grid(4, 3, (s, d, y, r) => { bushesL.push([s, d, y + 2.1, 2.9, 2.3, 2.9, r * 6, tint('#2c5a2a', R())]); if (row < 4) for (let k = 0; k < 9; k++) red.push([s + (R() - .5) * 5, d + (R() - .5) * 5, y + 1.4 + R() * 2]); });
      else if (kind === 'tea') { if (row < 6) for (let j = 0; j < 6; j++) for (let i = 0; i < 16; i++) { const s = a + 3 + i * 2.35, e = e0 + 2 + j * 3.3, u = (s - a) / 41, v = (e - e0) / 21; bushesL.push([s, d(e), lerp(lerp(h[0], h[1], u), lerp(h[3], h[2], u), v) + .35, 1.35, .6, .8, 0, tint('#3d7a34', (j % 2) * .5)]); } }
      else if (kind === 'mango') grid(4, 3, (s, d, y, r) => { bushesL.push([s, d, y + 1.9, 2.6, 2.2, 2.6, r * 6, tint('#35602a', R())]); });
      else if (kind === 'bamboo') grid(4, 3, (s, d, y, r) => { trunks.push([s, d, y, .7, 5.5 + r * 2, .7]); for (let k = 0; k < 3; k++) palms.push([s + (R() - .5) * 2.5, d + (R() - .5) * 2.5, y + 3 + R() * 3.5, .75, 1.7, .75, r * 6 + k, tint('#7f9c3e', R())]); });
      else if (kind === 'pine' && row < 3) grid(9, 6, (s, d, y, r) => pines.push([s, d, y, 1, 1, 1, r * 6, tint('#7d9168', R())]));
      else if (kind === 'pond' && row < 4 && R() < .55) { const [s, dd] = at_(1, 1, 3, 3); for (let k = 0; k < 3; k++) wheels.push([s + k * 3, dd, top + .12, 1.5, .25, 1.5]); }
    }
    for (const [kind, b] of bags) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); const mesh = new THREE.Mesh(g, ground_[kind]); mesh.receiveShadow = true; q.group.add(mesh); }
    for (const [geom, mat, items] of [[trunkG, trunkM, trunks], [palmG, leafM, palms], [...(R_.banana ?? [bananaG, leafM]), bananas], [...(R_.bush ?? [bushG, bushM]), bushesL], [dotG, bagM, fruit], [dotG, redM, red], [rosetteG, leafM, pines], [box, M.steel, wheels], [ringG, ringM, rings], [trunkG, bushLeafM, shafts], [areca, leafM, crowns]]) q.inst(geom, mat, items);
  }

  const HOUSE = { ...STYLES.village, walk: 0, sign: 0, vsign: 0, tiled: .4 }, CITY = { ...STYLES.village, walk: 0, sign: 0, vsign: 0, tiled: 0, wall: ['#e2ddd2', '#cfc3ae', '#b9c2c6', '#c7a48e', '#e8e6df'] };
  const WALL = ['#ece8de', '#e7d9c3', '#c9b3a2', '#dfe3e2', '#cdbb9d', '#b59a8c'], ROOF = ['#9a4438', '#3f6d8c', '#7b8084', '#8a3f34', '#2f6e5c'];
  function towns(q) {
    const { s0, s1 } = q, rand = rng(q.i * 577 + 19), K = new Kit();
    const count = R.houses;
    for (let n = 0; n < count((s0 + s1) / 2); n++) {
      const side = rand() < .5 ? -1 : 1, s = s0 + rand() * (s1 - s0), off = side < 0 && offAt(s) ? -offAt(s) : 0, e = (n < 8 ? 22 + rand() * 90 : 120 + rand() * rand() * 420) + off;
      if (s < 150 || s > L - 150 || T.inTunnel(s) || noTown(s) || T.curve(s) * side > 1 / (e + 30) || RIVERS.some(([r, , w]) => Math.abs(s - r) < w / 2 + 40)) continue;
      const d = side > 0 ? W(s) + e : -e, p0 = T.pos(s, d, {}); if (world.roadDist(p0.x, p0.z) < 14) continue;
      const l = q.at(s, d, 0), y = surf(l.x + q.origin.x, l.z + q.origin.z); if (y === null || y < .4 || keepOut(s)) continue;
      const p = q.at(s, d, y), yaw = -p.h + (rand() < .5 ? 0 : Math.PI / 2) + (rand() - .5) * .2; K.at(p.x, p.y, p.z, yaw);
      const works = R.works?.(s) && rand() < .6;
      if (works) {
        const w = 24 + rand() * 22, dp = 14 + rand() * 10, hh = 6 + rand() * 3, roof = ['#8fa6b8', '#b7c2bd', '#a5564a'][rand() * 3 | 0];
        K.box(-w / 2, w / 2, -.5, hh, -dp / 2, dp / 2, '#cfd3d0'); K.quad([-w / 2 - .5, hh, dp / 2 + .5], [w / 2 + .5, hh, dp / 2 + .5], [w / 2 + .5, hh + 2.4, 0], [-w / 2 - .5, hh + 2.4, 0], roof); K.quad([w / 2 + .5, hh, -dp / 2 - .5], [-w / 2 - .5, hh, -dp / 2 - .5], [-w / 2 - .5, hh + 2.4, 0], [w / 2 + .5, hh + 2.4, 0], roof);
        continue;
      }
      const w = 7 + rand() * 8, dp = 8 + rand() * 4, fl = 2 + (rand() * 3 | 0);
      K.at(p.x, p.y, p.z, -p.h - side * Math.PI / 2 + (rand() - .5) * .15);
      building(K, K, HOUSE, rand, w, dp, fl, { sign: false });
    }
    const spot = (s, side, e, face_ = true) => {
      if (s < s0 || s >= s1 || T.inTunnel(s)) return null;
      const off = side < 0 && offAt(s) ? -offAt(s) : 0, d = side > 0 ? W(s) + e : -e - off, p0 = T.pos(s, d, {}); if (world.roadDist(p0.x, p0.z) < 16) return null;
      const l = q.at(s, d, 0), y = surf(l.x + q.origin.x, l.z + q.origin.z); if (y === null) return null;
      const p = q.at(s, d, Math.max(y, .2)); K.at(p.x, p.y, p.z, -p.h - (face_ ? side * Math.PI / 2 : 0)); return { p, d, y };
    };
    const hall = (w, dp, hh, roof, wall = '#cfd3d0') => { K.box(-w / 2, w / 2, -.5, hh, -dp / 2, dp / 2, wall); for (let u = -w / 2 + 3; u < w / 2 - 3; u += 7) K.box(u, u + 3.6, .1, hh * .55, dp / 2, dp / 2 + .08, '#56626a'); K.quad([-w / 2 - .6, hh, dp / 2 + .6], [w / 2 + .6, hh, dp / 2 + .6], [w / 2 + .6, hh + 3, 0], [-w / 2 - .6, hh + 3, 0], roof); K.quad([w / 2 + .6, hh, -dp / 2 - .6], [-w / 2 - .6, hh, -dp / 2 - .6], [-w / 2 - .6, hh + 3, 0], [w / 2 + .6, hh + 3, 0], roof); for (const e of [-w / 2, w / 2]) K.quad([e, hh, dp / 2], [e, hh, -dp / 2], [e, hh + 3, 0], [e, hh + 3, 0], wall); };
    R.pieces?.(q, { K, spot, hall, building, temple, rng, HOUSE, CITY, L, W, T, every });
    every(1200, 1500, s0, s1, s => {
      const k = Math.round((s - 1200) / 1500), side = k % 3 ? 1 : -1, e = 90 + (k * 53 % 7) * 30;
      if (s < 3000 || T.inTunnel(s) || T.inTunnel(s + 300) || T.inTunnel(s - 300) || R.noPylon?.(s)) return;
      const off = side < 0 && offAt(s) ? -offAt(s) : 0, d = side > 0 ? W(s) + e : -e - off, p0 = T.pos(s, d, {}); if (world.roadDist(p0.x, p0.z) < 40) return;
      const l = q.at(s, d, 0), y = surf(l.x + q.origin.x, l.z + q.origin.z); if (y === null || y < .4) return;
      const p = q.at(s, d, y); K.at(p.x, p.y, p.z, -p.h);
      for (const u of [-1, 1]) for (const v of [-1, 1]) K.bar([u * 5, -1, v * 5], [u * 1.1, 46, v * 1.1], .28, '#8b9196');
      for (let h = 6; h < 44; h += 9.5) { const a = 5 - h / 46 * 3.9, b = 5 - (h + 9.5) / 46 * 3.9; for (const v of [-1, 1]) { K.bar([-a, h, v * a], [b, h + 9.5, v * b], .14, '#8b9196'); K.bar([v * a, h, -a], [v * b, h + 9.5, b], .14, '#8b9196'); } }
      for (const h of [34, 40, 46]) K.box(-9, 9, h, h + .35, -.25, .25, '#8b9196');
    });
    every(2600, 3100, s0, s1, s => {
      if (s < (R.works_from ?? 0)) return;
      const k = Math.round((s - 2600) / 3100), side = k % 4 === 1 ? -1 : 1, e = 45 + (k * 29 % 5) * 16, off = side < 0 && offAt(s) ? -offAt(s) : 0, d = side > 0 ? W(s) + e : -e - off, p0 = T.pos(s, d, {}); if (world.roadDist(p0.x, p0.z) < 24) return;
      const l = q.at(s, d, 0), y = surf(l.x + q.origin.x, l.z + q.origin.z); if (y === null || y < .4) return;
      const p = q.at(s, d, y); K.at(p.x, p.y, p.z, -p.h - side * Math.PI / 2);
      if (k % 2) {
        K.box(-13, 13, -1, .8, -9, 11, '#b7afa0'); K.box(-10, 10, .8, 8, -6, 5, '#a8483a'); for (let u = -9; u < 10; u += 3.6) K.cyl(u, 7.5, .8, 8, .4, .4, '#c9452f');
        for (const [h, w, col] of [[8, 13, '#e0861c'], [12, 8.5, '#ec9b24']]) { K.quad([-w, h, 9], [w, h, 9], [w * .72, h + 3.4, 0], [-w * .72, h + 3.4, 0], col); K.quad([w, h, -9], [-w, h, -9], [-w * .72, h + 3.4, 0], [w * .72, h + 3.4, 0], col); K.box(-w * .8, w * .8, h + 3.2, h + 3.8, -.4, .4, '#2f7a52'); for (const u of [-1, 1]) K.box(u * w * .8 - .35, u * w * .8 + .35, h + 3.4, h + 5.2, -.25, .25, '#f0c64a'); }
      } else {
        for (const u of [-6, 6]) for (const v of [-5, 5]) K.box(u - .3, u + .3, -1, 17, v - .3, v + .3, '#9aa0a2'); K.cyl(0, 0, 17, 26, 8, 8, '#d9ddd8', 14); K.cyl(0, 0, 26, 29, 8, .6, '#b9523f', 14);
      }
    });
    if (SERVICE > s0 && SERVICE <= s1) {
      const s = SERVICE, d = W(s) + 62, l = q.at(s, d, 0), y = Math.max(surf(l.x + q.origin.x, l.z + q.origin.z) ?? Y(s), Y(s) - 1.5), p = q.at(s, d, y);
      K.at(p.x, p.y, p.z, -p.h + Math.PI / 2);
      K.box(-60, 60, -6, .2, -30, 34, '#6e7072'); K.box(-24, 24, .2, 7, -16, 0, '#e4ddcc'); K.box(-27, 27, 7, 7.8, -18, 4, '#a2553f'); K.box(-12, 12, 7.8, 10.5, -14, -4, '#d8d0bd'); K.box(-14, 14, 10.5, 11.2, -15, -3, '#a2553f');
      for (let u = -22; u < 22; u += 4) K.box(u, u + 3, 1, 4.6, 0, .08, '#3f5560');
      for (let u = -52; u < 52; u += 3.4) for (const z of [12, 22]) if (rand() < .7) { const col = ['#eef0ec', '#c4c9ce', '#33383d', '#b8362c', '#2f5f9a'][rand() * 5 | 0]; K.box(u, u + 1.8, .55, 1.25, z, z + 4.2, col); K.box(u + .1, u + 1.7, 1.25, 1.8, z + 1.1, z + 3.2, '#4d606c'); }
    }
    const m = K.mesh(false); if (m) q.group.add(m);
  }

  function river(q) {
    const { s0, s1, at } = q;
    for (const [c, , w] of RIVERS) {
      if (R.ownRiver?.(c)) continue;
      const a = Math.max(s0, c - w / 2), b = Math.min(s1, c + w / 2); if (b - a < 2) continue;
      for (const side of [-1, 1]) for (const [mat, lift, inner] of [[R.gravel ?? gravelM, .35, 0], [water, .55, 1]]) {
        const p = [], uv = [], ix = [], n = Math.ceil((b - a) / 10), E = [24, 70, 140, 240, 360, 500];
        for (let i = 0; i <= n; i++) {
          const s = a + (b - a) * i / n, u = (s - c) / (w / 2);
          E.forEach((e, j) => {
            const ss = clamp(inner ? c + (u * .5 + .3 * Math.sin(e / 110 + side * 2)) * w / 2 : s + noise(e / 60, i) * 8, 0, L - 1), off = side < 0 && offAt(ss) ? offAt(ss) : 0, d = side > 0 ? W(ss) + e - 22 : off + 22 - e - (e > 22 ? 6 : 0), o = at(ss, d, 0), h = world.land.meshY(o.x + q.origin.x, o.z + q.origin.z), v = at(ss, d, Math.max(h ?? 0, .2) + lift);
            p.push(v.x, v.y, v.z); uv.push((v.x + q.origin.x) / 90, (v.z + q.origin.z) / 90);
            if (i && j) { const k = i * E.length + j; ix.push(k - E.length - 1, k - E.length, k - 1, k - E.length, k, k - 1); }
          });
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const nm = g.attributes.normal; for (let i = 0; i < nm.count; i++) nm.setXYZ(i, 0, 1, 0);
        q.group.add(new THREE.Mesh(g, mat));
      }
    }
  }
  const surf = (x, z) => world.land.meshY(x, z) ?? world.land.raw(x, z);
  const gravelM = lam('#b3ab99', { side: THREE.DoubleSide });

  const wallM = lam('#7fb3a8', { transparent: true, opacity: .8 }), postM = lam('#7e8488'), screenM = lam('#46b86c', { emissive: '#1b5a34' });
  function extras(q) {
    const { s0, s1, inst } = q, walls = [], posts = [], screens = [];
    for (const [a, b] of NOISEWALL) every(a, 4, Math.max(s0, a), Math.min(s1, b), s => { walls.push([s, W(s) + 1.45, Y(s) + 1.8, .1, 2.6, 3.8]); posts.push([s + 2, W(s) + 1.45, Y(s) + 1.7, .18, 3.4, .18]); });
    every(0, 4, Math.max(s0, 800), Math.min(s1, L - 750), s => { if (offAt(s) && !T.inTunnel(s) && !onSpan(s) && offAt(s) > -(W(s) + 12) && noise(s / 1400, 5.5) > .52) screens.push([s, -1.3, Y(s) + 1.2, .3, 1.1, .06]); });
    inst(box, wallM, walls); inst(box, postM, posts, true); inst(box, screenM, screens);
    for (const [s, deg] of OVERPASS) {
      if (s < s0 || s >= s1 || T.inTunnel(s) || T.onBridge(s)) continue;
      const w = W(s), off = offAt(s), lo = (off || 0) - 9, hi = w + 9, y = Y(s), skew = clamp(Math.tan((deg - 90) * Math.PI / 180), -.6, .6), mid = (lo + hi) / 2;
      const beam = [], rail_ = [], piers = [];
      for (let d = lo; d < hi; d += 2) { const ds = (d + 1 - mid) * skew; beam.push([s + ds, d + 1, y + 6.4, 2.05, 1, 6]); for (const e of [-2.9, 2.9]) rail_.push([s + ds + e, d + 1, y + 7.4, 2.05, 1, .22]); }
      for (const d of [-1.9, w + 2.2, lo, hi]) { const ds = (d - mid) * skew, g = Math.min(y, q.ground(s + ds, d)); piers.push([s + ds, d, (y + 5.9 + g) / 2, .9, y + 5.9 - g, 2.4]); }
      inst(box, M.conc, beam, true); inst(box, M.conc, rail_); inst(box, M.conc, piers, true);
    }
  }

  function* build(q) {
    const { s0, s1 } = q;
    tube(q); yield;
    other(q); yield;
    for (const [s, key, w, h, draw, lit] of SIGNS) if (s >= s0 && s < s1) gantry(q, s, key, w, h, draw, lit);
    extras(q); yield;
    fields(q); yield;
    for (const f of extra) { f(q); yield; }
    towns(q); yield;
    for (const f of last) f(q);
    river(q);
  }

  const CARS = 10, carM = new THREE.MeshStandardMaterial({ roughness: .35, metalness: .3 }), glassM = new THREE.MeshStandardMaterial({ color: '#56707f', roughness: .15, metalness: .5 }), tyreM = lam('#141416');
  const fleet = [[box, carM, [0, .68, 0, 1.86, .66, 4.5]], [box, glassM, [0, 1.24, .25, 1.7, .5, 2.3]], [box, carM, [0, 1.53, .3, 1.66, .1, 1.7]], [box, tyreM, [0, .34, -1.45, 1.94, .66, .7]], [box, tyreM, [0, .34, 1.45, 1.94, .66, .7]], [box, tailM, [0, .72, -2.27, 1.5, .14, .04]]]
    .map(([g, m, t]) => { const mesh = new THREE.InstancedMesh(g, m, CARS); mesh.frustumCulled = false; mesh.count = 0; return { mesh, t }; });
  const tints = ['#eef0ec', '#c4c9ce', '#a8adb2', '#b8362c', '#3f7ab5'].map(c => new THREE.Color(c));
  const cars = Array.from({ length: CARS }, (_, i) => ({ s: -1e9, lane: i % 2 ? 1.85 : -1.85, v: 26 + i % 4, tint: tints[i % 5] }));
  const dummy = new THREE.Object3D(), tmp = new THREE.Object3D(), baseM = new THREE.Matrix4(), out = new THREE.Matrix4();

  const env = { THREE, world, T, L, W, Y, offAt, lam, flat, box, every, inst: null, canvasTex, rng, noise, smooth, lerp, clamp, surf, bushG, bushM, tint, palmG, leafM };
  const own = R.make?.(env) ?? {}, extra = own.chunks ?? [], last = own.ground ?? [];
  let added = false;
  world.layers.push({
    build,
    update(dt, st) {
      if (!st.scene) return;
      if (!added) {
        added = true; st.scene.add(...fleet.map(f => f.mesh));
        const primer = new THREE.Group(), steel = new THREE.InstancedMesh(box, M.steel, 1);
        steel.setColorAt(0, new THREE.Color(1, 1, 1)); steel.castShadow = steel.receiveShadow = true;
        primer.add(steel, ...SIGNS.map(([, key, w, h, draw, lit]) => tag(key, w, h, lit ? '#0b0c0e' : GREEN, draw)));
        primer.position.y = -4000; primer.visible = false; st.scene.add(primer);
      }
      for (const m of [screenM, leafM]) m.emissive.set(m === screenM ? '#1b5a34' : '#243f16').multiplyScalar(1 - .85 * dark.value);
      bagM.emissive.set('#555248').multiplyScalar(1 - .85 * dark.value);
      own.update?.(dt, st);
      let n = 0;
      for (const c of cars) {
        const rel = c.s - st.s;
        if (rel < -120 || rel > 1500) c.s = st.s + (rel < -1e8 ? 40 + Math.random() * 1200 : 900 + Math.random() * 500);
        c.s -= c.v * Math.min(dt || 0, .05);
        if (c.s < 0 || c.s > L - 1 || !offAt(c.s)) continue;
        const d = T.axis(c.s) + offAt(c.s) + c.lane; T.pos(c.s, d, P);
        dummy.position.set(P.x - st.o.x, P.y - st.o.y, P.z - st.o.z); dummy.rotation.set(0, -P.h + Math.PI, 0); dummy.updateMatrix(); baseM.copy(dummy.matrix);
        for (const { mesh, t } of fleet) { tmp.position.set(t[0], t[1], t[2]); tmp.scale.set(t[3], t[4], t[5]); tmp.updateMatrix(); mesh.setMatrixAt(n, out.multiplyMatrices(baseM, tmp.matrix)); if (mesh.material === carM) mesh.setColorAt(n, c.tint); }
        n++;
      }
      for (const { mesh } of fleet) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    },
  });
}
