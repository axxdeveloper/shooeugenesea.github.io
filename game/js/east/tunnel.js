import * as THREE from 'three';
import { C } from './cfg.js';
import { clamp, smooth, rng } from '../track.js';

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

const liningTex = () => canvas(512, 1024, (x, w, h) => {
  const R = rng(41);
  const g = x.createLinearGradient(0, 0, 0, h); for (const [f, c] of [[0, '#6b675c'], [.04, '#8d8a7e'], [.17, '#c9c4b2'], [.21, '#57544b'], [.3, '#46443e'], [.5, '#34332f'], [.7, '#46443e'], [.79, '#57544b'], [.83, '#c9c4b2'], [.96, '#8d8a7e'], [1, '#6b675c']]) g.addColorStop(f, c); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${R() < .55 ? '10,9,7' : '220,214,196'},${R() * .1})`; x.fillRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 5); }
  for (let i = 0; i < 130; i++) { const px = R() * w, py = h * (.05 + R() * .9), rx = 8 + R() * 40, gr = x.createRadialGradient(px, py, 0, px, py, rx); gr.addColorStop(0, `rgba(12,10,8,${.1 + R() * .22})`); gr.addColorStop(1, 'rgba(12,10,8,0)'); x.fillStyle = gr; x.fillRect(px - rx, py - rx, rx * 2, rx * 2); }
  x.globalCompositeOperation = 'lighter';
  for (const v of [.28, .72]) for (const px of [0, w]) { x.save(); x.translate(px, h * v); x.scale(1, 1.5); const gr = x.createRadialGradient(0, 0, 0, 0, 0, 180); gr.addColorStop(0, 'rgba(150,118,66,.75)'); gr.addColorStop(.35, 'rgba(100,76,40,.35)'); gr.addColorStop(1, 'rgba(60,44,22,0)'); x.fillStyle = gr; x.fillRect(-190, -190, 380, 380); x.restore(); }
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = 'rgba(0,0,0,.34)'; for (let px = 0; px < w; px += 128) x.fillRect(px, 0, 3, h); for (const v of [.04, .2, .34, .66, .8, .96]) x.fillRect(0, h * v, w, 3);
  x.fillStyle = 'rgba(255,255,240,.12)'; for (let px = 3; px < w; px += 128) x.fillRect(px, 0, 2, h);
  x.fillStyle = 'rgba(20,17,12,.4)'; for (const [a, b] of [[0, .05], [.95, 1]]) x.fillRect(0, h * a, w, h * (b - a));
});
const floorTex = () => canvas(512, 256, (x, w, h) => {
  x.fillStyle = 'rgba(0,0,6,.58)'; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-out';
  for (const px of [w * .18, w * .82]) for (const py of [0, h]) { x.save(); x.translate(px, py); x.scale(1.5, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, 108); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-120, -120, 240, 240); x.restore(); }
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(70,46,12,.25)'; x.fillRect(0, 0, w, h);
});
const faceTex = () => canvas(1024, 1024, x => {
  const R = rng(58);
  x.fillStyle = '#a4a298'; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 12000; i++) { x.fillStyle = `rgba(${R() < .5 ? '40,38,32' : '214,210,198'},${R() * .2})`; x.fillRect(R() * 1024, R() * 512, 2 + R() * 4, 2 + R() * 4); }
  for (let i = 0; i < 160; i++) { const px = R() * 1024, py = R() * 200, l = 60 + R() * 260, g = x.createLinearGradient(0, py, 0, py + l); g.addColorStop(0, `rgba(34,32,24,${.08 + R() * .18})`); g.addColorStop(1, 'rgba(34,32,24,0)'); x.fillStyle = g; x.fillRect(px, py, 4 + R() * 16, l); }
  for (let i = 0; i < 800; i++) { x.fillStyle = `rgba(${55 + R() * 30 | 0},${72 + R() * 34 | 0},34,${R() * .4})`; x.beginPath(); x.arc(R() * 1024, 512 - R() * R() * 140, 2 + R() * 9, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(0,0,0,.3)'; for (let px = 0; px < 1024; px += 170) x.fillRect(px, 0, 3, 512); for (let py = 0; py < 512; py += 128) x.fillRect(0, py, 1024, 3);
  x.fillStyle = '#e2a312'; x.fillRect(0, 512, 256, 512); x.fillStyle = '#17171a'; for (let k = -2; k < 8; k++) { x.save(); x.beginPath(); x.rect(0, 512, 256, 512); x.clip(); x.beginPath(); x.moveTo(0, 512 + k * 128); x.lineTo(256, 512 + k * 128 + 256); x.lineTo(256, 512 + k * 128 + 320); x.lineTo(0, 512 + k * 128 + 64); x.fill(); x.restore(); }
  x.fillStyle = '#0d8a48'; x.fillRect(256, 512, 384, 192); x.strokeStyle = x.fillStyle = '#f2fff6'; x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.arc(370, 545, 17, 0, 7); x.fill(); x.beginPath(); x.moveTo(362, 572); x.lineTo(338, 622); x.lineTo(372, 645); x.lineTo(362, 686); x.moveTo(338, 622); x.lineTo(312, 668); x.lineTo(286, 668); x.moveTo(357, 582); x.lineTo(392, 612); x.lineTo(422, 606); x.moveTo(357, 582); x.lineTo(318, 588); x.lineTo(306, 614); x.stroke(); x.beginPath(); x.moveTo(470, 590); x.lineTo(550, 590); x.lineTo(550, 566); x.lineTo(610, 608); x.lineTo(550, 650); x.lineTo(550, 626); x.lineTo(470, 626); x.fill();
  x.fillStyle = '#5a5c5e'; x.fillRect(640, 512, 128, 128); x.fillStyle = '#17181a'; x.fillRect(768, 512, 128, 128); x.fillStyle = '#4c4a43'; x.fillRect(896, 512, 128, 128);
});
const rect = (px, py, w, h) => [(px + 3) / 1024, 1 - (py + h - 3) / 1024, (px + w - 3) / 1024, 1 - (py + 3) / 1024];
const CONC = [.01, .52, .99, .99], HAZ = rect(0, 512, 256, 512), EXIT = rect(256, 512, 384, 192), STEEL = rect(640, 512, 128, 128), DARK = rect(768, 512, 128, 128), RING = rect(896, 512, 128, 128);

class Bag {
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, uv, k = 1) { const n = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); for (let j = 0; j < 4; j++) this.c.push(k, k, k); this.i.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  mesh(mat) { if (!this.i.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); return new THREE.Mesh(g, mat); }
}

export default function (world) {
  const T = Object.assign(Object.create(world.T), { inTunnel: s => !world.T.gorge(s) && world.T.inTunnel(s), inShed: s => !world.T.gorge(s) && world.T.inShed(s) }), face = faceTex(), lin = liningTex(), flo = floorTex(); for (const t of [lin, flo]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const linM = new THREE.MeshBasicMaterial({ map: lin, side: THREE.DoubleSide, fog: false });
  const floM = new THREE.MeshBasicMaterial({ map: flo, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const conM = new THREE.MeshStandardMaterial({ map: face, vertexColors: true, roughness: .9, side: THREE.DoubleSide });
  const glowM = new THREE.MeshBasicMaterial({ map: face, vertexColors: true, side: THREE.DoubleSide, fog: false });
  const dotGeo = new THREE.BoxGeometry(.05, .09, .16), dotM = new THREE.MeshBasicMaterial(), amber = new THREE.Color('#ffb02a').multiplyScalar(1.5), pale = new THREE.Color('#e8f0e6'), chunks = new Map();
  const Y = s => T.roadY(s), W = s => T.width(s);

  function* build(q) {
    const { s0, s1, at, group, strip, inst, origin } = q;
    let any = false; for (let s = s0 - 16; s <= s1 + 16; s += 5) any ||= T.inTunnel(clamp(s, 0, T.length - 1)) || T.inShed(clamp(s, 0, T.length - 1));
    if (!any) return;
    const con = new Bag(), glow = new Bag();
    const V = (s, d, y) => { const p = at(s, d, y); return [p.x, p.y, p.z]; };
    const along = (a, b, d, y0, y1, uv, bag, k) => bag.quad(V(a, d, y0), V(b, d, y0), V(b, d, y1), V(a, d, y1), uv, k);
    const across = (s, d0, d1, y0, y1, uv, bag, k) => bag.quad(V(s, d0, y0), V(s, d1, y0), V(s, d1, y1), V(s, d0, y1), uv, k);
    const arch = (s, inset) => { const w = W(s), y = Y(s), c = w / 2, r = w / 2 + 1.25 - inset; return [[-1.25 + inset, y - .2], [-1.25 + inset, y + 1.6], [-1.25 + inset, y + 3.4], ...[1, 2, 3, 4, 5, 6, 7].map(k => { const a = Math.PI * (1 - k / 8); return [c + Math.cos(a) * r, y + 3.4 + Math.sin(a) * (2.9 - inset)]; }), [w + 1.25 - inset, y + 3.4], [w + 1.25 - inset, y + 1.6], [w + 1.25 - inset, y - .2]]; };
    const VS = [0, .11, .22, .28, .35, .42, .5, .58, .65, .72, .78, .89, 1];
    const base = Math.floor(s0 / 800) * 800;
    strip(s => T.inTunnel(s) && !T.gorge(s) ? arch(s, .06) : null, linM, { uv: (s, d, y) => { const a = arch(s, .06); let k = 0, best = 1e9; a.forEach((p, i) => { const e = Math.abs(p[0] - d) + Math.abs(p[1] - y); if (e < best) best = e, k = i; }); return [(s - base) / 8, VS[k]]; } });
    const fl = !C?.LIT && strip(s => T.inTunnel(s) ? [[-.75, Y(s) + .036], [W(s) / 2, Y(s) + .036], [W(s) + .75, Y(s) + .036]] : null, floM, { uv: (s, d) => [(d + .75) / (W(s) + 1.5), (s - base) / 8] });
    if (fl) { fl.renderOrder = 2; fl.receiveShadow = false; }
    const dl = [], dr = [];
    for (let s = Math.ceil(s0 / 4) * 4; s < s1; s += 4) if (T.inTunnel(s)) { dl.push([s, -1.06, Y(s) + .17, 1, 1, 1, 0, amber]); dr.push([s, W(s) + 1.06, Y(s) + .17, 1, 1, 1, 0, pale]); }
    const dots = inst(dotGeo, dotM, dl.concat(dr)); chunks.set(q.i, { s0, s1, list: [fl, dots].filter(Boolean) });
    for (let s = Math.ceil(s0 / 60) * 60; s < s1 - 1; s += 60) if (T.inTunnel(s) && T.inTunnel(s + 2)) for (const [d, f] of [[-1.1, 0], [W(s) + 1.1, 1]]) along(f ? s + .7 : s - .7, f ? s - .7 : s + .7, d, Y(s) + 1.45, Y(s) + 2.15, EXIT, glow);
    for (const tn of q.tunnels) {
      if (tn.shed || tn.len < 600) continue;
      for (let s = Math.ceil((tn.s0 + 90) / 160) * 160; s < Math.min(tn.s1 - 60, s1); s += 160) {
        if (s < s0 || !T.inTunnel(s)) continue;
        for (const off of [-1.9, 1.9]) {
          const d = W(s) / 2 + off, y = Y(s) + 5.45, r = .48, ring = a => [d + Math.cos(a) * r, y + Math.sin(a) * r];
          for (let i = 0; i < 10; i++) { const [a, b] = ring(i / 10 * 6.283), [c, e] = ring((i + 1) / 10 * 6.283); con.quad(V(s, a, b), V(s + 2.2, a, b), V(s + 2.2, c, e), V(s, c, e), STEEL, .5 + .35 * Math.sin(i / 10 * 6.283 + 3.9)); }
          across(s + .05, d - r * .72, d + r * .72, y - r * .72, y + r * .72, DARK, glow, .8);
          along(s + .5, s + 1.7, d, y + r, y + r + .4, STEEL, con, .4);
        }
      }
    }
    yield;
    for (const tn of T.tunnels) {
      if (tn.shed) continue;
      for (const [m, f] of [[tn.s0, 1], [tn.s1, -1]]) {
        if (m < s0 || m >= s1 + .01 || !T.inTunnel(m + f * 3)) continue;
        const w = W(m), y = Y(m), out = m - f * .1, hole = arch(m, -.02), top = x => y + 9.9;
        const U = (d, h) => { const u = (d + 8) / (w + 16), v = .52 + .47 * clamp((h - y + 1.5) / 12, 0, 1); return [clamp(u, .01, .99), v]; };
        const face4 = (d0, h0, d1, h1, d2, h2, d3, h3, s = out, k = 1) => { const n = con.p.length / 3; for (const [d, h] of [[d0, h0], [d1, h1], [d2, h2], [d3, h3]]) { con.p.push(...V(s, d, h)); con.u.push(...U(d, h)); con.c.push(k, k, k); } con.i.push(n, n + 1, n + 2, n, n + 2, n + 3); };
        const lx = -6.2, rx = w + 6.2;
        for (let i = 2; i < hole.length - 3; i++) { const [a, ha] = hole[i], [b, hb] = hole[i + 1]; face4(a, ha, b, hb, b, top(b), a, top(a)); }
        face4(lx, y - 1.5, hole[0][0], y - 1.5, hole[2][0], top(), lx, top()); face4(hole.at(-1)[0], y - 1.5, rx, y - 1.5, rx, top(), hole.at(-3)[0], top());
        face4(hole[0][0], y - 1.5, hole[0][0], y + 3.4, hole[2][0], y + 3.4, hole[2][0], y - 1.5);
        const ringS = m - f * .2;
        for (let i = 0; i < hole.length - 1; i++) { const [a, ha] = hole[i], [b, hb] = hole[i + 1], g = (d, h) => { const dx = d - w / 2, dy = h - (y + 2.6), l = Math.hypot(dx, dy) || 1; return [d + dx / l * .6, h + dy / l * .6]; }, A = g(a, ha), B = g(b, hb); con.quad(V(ringS, a, ha), V(ringS, b, hb), V(ringS, ...B), V(ringS, ...A), RING, i % 2 ? 1.25 : 1.05); con.quad(V(ringS, a, ha), V(ringS, b, hb), V(m + f * .4, b, hb), V(m + f * .4, a, ha), RING, .8); }
        con.quad(V(m - f * .5, lx, top()), V(m - f * .5, rx, top()), V(m - f * .5, rx, top() + .45), V(m - f * .5, lx, top() + .45), CONC, 1.15);
        con.quad(V(m - f * .5, lx, top() + .45), V(m - f * .5, rx, top() + .45), V(m + f * 1.2, rx, top() + .45), V(m + f * 1.2, lx, top() + .45), CONC, 1.2);
        for (const d of [-1.62, w + 1.62]) con.quad(V(m - f * .22, d - .28, y), V(m - f * .22, d + .28, y), V(m - f * .22, d + .28, y + 3.6), V(m - f * .22, d - .28, y + 3.6), [HAZ[0], HAZ[1], HAZ[2], HAZ[3]], 1);
        for (const side of [-1, 1]) {
          const e = (s, k) => side > 0 ? W(s) + k : -k, n = 6, len = 14;
          for (let i = 0; i < n; i++) {
            const a = i / n, b = (i + 1) / n, sa = clamp(m - f * len * a, 0, T.length - 1), sb = clamp(m - f * len * b, 0, T.length - 1), da = e(sa, 2.1 + 2.6 * a), db = e(sb, 2.1 + 2.6 * b), P = T.pos(sb, db, {}); if (world.roadDist(P.x, P.z, sb) < 1.2) break;
            const ha = Y(sa) + 7.6 - 6.2 * a, hb = Y(sb) + 7.6 - 6.2 * b, uv = [.01 + a * .5, .52, .01 + b * .5, .52 + .47 * (1 - a * .7)];
            con.quad(V(sa, da, Y(sa) - 1.2), V(sb, db, Y(sb) - 1.2), V(sb, db, hb), V(sa, da, ha), uv, .95);
            con.quad(V(sa, da, ha), V(sb, db, hb), V(sb, e(sb, 3.3 + 2.6 * b), hb - .1), V(sa, e(sa, 3.3 + 2.6 * a), ha - .1), CONC, 1.15);
            con.quad(V(sa, e(sa, 3.3 + 2.6 * a), ha - .1), V(sb, e(sb, 3.3 + 2.6 * b), hb - .1), V(sb, e(sb, 7 + 2.6 * b), Math.min(hb, q.ground(sb, e(sb, 7 + 2.6 * b))) - .6), V(sa, e(sa, 7 + 2.6 * a), Math.min(ha, q.ground(sa, e(sa, 7 + 2.6 * a))) - .6), CONC, .55);
          }
        }
      }
    }
    for (let a = Math.floor(s0 / 5) * 5; a < s1 - .5; a += 5) {
      const m = a + 2.5; if (a < s0 || !T.inShed(m)) continue; const b = Math.min(s1, a + 5), open = T.coast(a).sign, d = s => open < 0 ? W(s) + 1.14 : -1.14, inner = open < 0 ? W(a) : 0;
      con.quad(V(a, d(a), Y(a) - .2), V(b, d(b), Y(b) - .2), V(b, d(b), Y(b) + 2.2), V(a, d(a), Y(a) + 2.2), [.01, .52, .3, .76], .9);
      con.quad(V(a, d(a), Y(a) + 2.2), V(b, d(b), Y(b) + 2.2), V(b, d(b), Y(b) + 5.4), V(a, d(a), Y(a) + 5.4), [.3, .6, .55, .99], .62);
      along(a, a + .35, d(a) + (open < 0 ? -.07 : .07), Y(a) - .2, Y(a) + 5.4, CONC, con, .85);
      const col = open > 0 ? W(a) + 1.3 : -1.3, c2 = col - open * .9;
      con.quad(V(m, col, Y(m) + 4.3), V(m, c2, Y(m) + 5.4), V(m, col, Y(m) + 5.4), V(m, col, Y(m) + 4.3), CONC, .8);
      const l0 = inner - open * .2;
      con.quad(V(a + .2, l0 - open, Y(a) + 5.37), V(b - .2, l0 - open, Y(b) + 5.37), V(b - .2, l0 - open * 1.3, Y(b) + 5.37), V(a + .2, l0 - open * 1.3, Y(a) + 5.37), DARK, 1);
      along(a + 1.6, a + 3.4, d(a) + (open < 0 ? -.03 : .03), Y(a) + 4.3, Y(a) + 4.55, rect(896, 896, 64, 64), glow, 1);
    }
    for (const [bag, mat, rec] of [[con, conM, true], [glow, glowM, false]]) { const m = bag.mesh(mat); if (m) { m.receiveShadow = rec; group.add(m); } }
  }

  const lamp = new THREE.PointLight('#ffd9a0', 0, 18, 1.6);
  let hooked = false, k = 0;
  const base = { sun: 0, hemi: 0, env: .45 }, last = { sun: -1, hemi: -1, env: -1 };
  const dim = (obj, key, name, f) => { if (obj[key] !== last[name]) base[name] = obj[key]; obj[key] = last[name] = base[name] * f; };
  let expo = 1.02, baseExpo = null;
  world.layers.push({
    build,
    update(dt, st) {
      const s = st.s, inside = T.inTunnel(s), depth = v => T.inTunnel(clamp(v, 0, T.length - 1)) ? 1 : 0;
      let f = 0; for (let e = -18; e <= 18; e += 6) f += depth(s + e); k = f / 7;
      if (!hooked) {
        hooked = true; st.scene.add(lamp); baseExpo = st.renderer.toneMappingExposure;
        const prev = st.scene.onBeforeRender;
        st.scene.onBeforeRender = (...a) => { prev?.(...a); const sky = st.sky; dim(sky.sun, 'intensity', 'sun', 1 - .93 * k); dim(sky.hemi, 'intensity', 'hemi', 1 + (C?.LIT ? .7 : -.55) * k); dim(st.scene, 'environmentIntensity', 'env', 1 - (C?.LIT ? .15 : .7) * k); };
        expo = baseExpo;
      }
      const target = baseExpo * (inside ? 1.32 : 1); expo += (target - expo) * (1 - Math.exp(-(dt || .016) * 1.3)); if (Math.abs(expo - baseExpo) < .004 && !inside) expo = baseExpo; st.renderer.toneMappingExposure = expo;
      lamp.intensity = 34 * k;
      if (k > 0) { const v = clamp(Math.round((s + 3) / 8) * 8, 0, T.length - 1), p = T.pos(v, st.G.d, {}); lamp.position.set(p.x - st.o.x, p.y + 4.3 - st.o.y, p.z - st.o.z); }
      for (const c of chunks.values()) { const close = c.s0 - s < 400 && s - c.s1 < 120; for (const m of c.list) m.visible = close; }
      const night = st.night; linM.color.setScalar(1 + night * .1);
    },
    drop(q) { chunks.delete(q.i); },
  });
}
