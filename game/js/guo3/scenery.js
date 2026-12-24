import * as THREE from 'three';
import { clamp, lerp, smooth, noise, rng } from '../track.js';
import { night as dark } from '../relief.js';
import freeway, { canvasTex, peaks } from '../freeway/scenery.js';
import { BRIDGE, ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL } from './config.js';

const badland = s => smooth(8800, 10200, s) * (1 - smooth(19200, 20600, s));
const onSpan = s => s > BRIDGE.from && s < BRIDGE.to;

const route = world => {
  const T = world.T, W = s => T.width(s);
  return {
  ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL, onSpan,
  wideOpp: (s, w) => s > BRIDGE.from - 200 && s < BRIDGE.to + 200 ? -(w + 3.4) : null,
  noSign: s => s > BRIDGE.from - 80 && s < BRIDGE.to + 40,
  oppLow: s => s > 29100,
  view: (s, side) => s > 31000 && noise(s / 160, side * 3.1) < .8 || s > BRIDGE.from - 1500 && s < BRIDGE.to,
  bare: (s, side) => s > 31200 || badland(s) > .5 && noise(s / 45, side * 2.3) < .75 || s > BRIDGE.from - 700 && s < BRIDGE.to + 300,
  paint: (w, x, z, h, slope, s) => {
    if (w[3] >= 1.5 || h < -.4) return;
    const b = badland(s);
    if (b > 0 && noise(x / 130, z / 130) * .7 + noise(x / 37, z / 37) * .3 < .34 + .34 * b) { w[0] = 0; w[1] = 0; w[2] = .1; w[3] = -1; return; }
    if (s > 31300 && slope < .16 && h < 75) {
      const city = Math.max(1 - smooth(1800, 3600, Math.abs(s - 41500)), 1 - smooth(600, 1500, Math.abs(s - 33500)));
      const m = T.near(x, z), r = m.dist > 320 && city * noise(x / 260, z / 260) > .3;
      w[0] = r ? .2 : 1; w[1] = r ? .9 : 0; w[2] = 0; w[3] = 0;
    } else if (s > 23400 && slope < .16) { w[0] = .7; w[1] = 0; w[2] = .35; w[3] = 0; }
    else w[1] *= .15;
  },
  titles: [[500, '福爾摩沙高速公路', 'Formosa Freeway'], [20900, '中寮隧道 1.8 公里', '開頭燈 · 保持車距'], [27900, '高屏溪斜張橋', 'Kao-Ping Hsi Bridge'], [31900, '屏東縣', 'Pingtung County']],
  vms: [[6400, '保持安全距離'], [14800, '山區路段 注意天候'], [26200, '前方橋梁 注意橫風'], [36800, '切勿疲勞駕駛'], [53000, '注意橫風'], [62800, '勿任意變換車道'], [70800, '前方大鵬灣端']],
  COUNTRY: s => badland(s) > .3 ? [0] : s > 31500 && s < 33300 ? ['banana', 'banana', 'banana', 'paddy', 'banana', 'banana'] : s < 8800 ? ['mango', 'bamboo', 'soil', 'mango', 'banana', 0] : s < 23400 ? [0, 'bamboo', 0, 0, 'mango', 0] : s < 31300 ? ['guava', 'guava', 'pine', 'banana', 'guava', 'paddy'] : s < 48000 ? ['paddy', 'betel', 'banana', 'pine', 'paddy', 'coco'] : s < 58000 ? ['betel', 'banana', 'betel', 'paddy', 'coco', 'pine'] : ['pond', 'pond', 'wax', 'betel', 'pond', 'banana'],
  noField: a => a > BRIDGE.from - 150 && a < BRIDGE.to + 150,
  noCrop: (a, w, r) => (r === 29200 ? a > 28650 && a < 30900 : Math.abs(a + 22 - r) < w / 2 + 30),
  noTown: s => s > BRIDGE.from - 250 && s < BRIDGE.to + 200 || s > 28700 && s < 30900,
  keepOut: s => badland(s) > .3,
  houses: s => s > 34800 && s < 39200 ? 3 : s > 39000 && s < 45500 ? 30 : s > 32500 && s < 35500 ? 18 : s < 3000 ? 14 : s > 31000 ? 7 : 3,
  works: s => s > 33800 && s < 38800,
  works_from: 31500,
  noPylon: s => s > BRIDGE.from - 600 && s < BRIDGE.to + 300,
  ownRiver: c => c === 29200,
  pieces(q, { K, spot, hall, building, temple, rng, CITY, L, W }) {
    const { s0, s1 } = q;
    for (let k = 0; k < 8; k++) if (spot(31700 + k * 190, k % 3 ? 1 : -1, 34 + (k * 37 % 5) * 14)) hall(14, 9, 3.6, '#8d9aa3', '#b9b7ab');
    for (const [s, side, e, w] of [[33650, 1, 48, 30], [34250, -1, 60, 22]]) if (spot(s, side, e)) { temple(K, w * .7); K.box(-w / 2, w / 2, -.5, 9, -16, -1, '#a8433a'); for (const [h, hw] of [[9, w / 2 + 3], [13.5, w / 2 - 3]]) { K.quad([-hw, h, 2], [hw, h, 2], [hw * .7, h + 4, -8], [-hw * .7, h + 4, -8], '#e07f1a'); K.quad([hw, h, -18], [-hw, h, -18], [-hw * .7, h + 4, -8], [hw * .7, h + 4, -8], '#e07f1a'); K.box(-hw * .75, hw * .75, h + 3.8, h + 4.6, -8.4, -7.6, '#2f7a52'); for (const u of [-1, 1]) K.box(u * hw * .75 - .5, u * hw * .75 + .5, h + 4.4, h + 7, -8.3, -7.7, '#f0c64a'); } }
    for (let k = 0; k < 18; k++) if (spot(35150 + k * 105, k % 4 === 3 ? -1 : 1, 26 + (k * 41 % 6) * 19)) { hall(34 + k * 13 % 20, 18 + k * 7 % 10, 8 + k % 3 * 1.5, ['#3f6f9c', '#a2493c', '#8fa6b8', '#4f8a6e'][k % 4]); if (k % 5 === 2) { K.cyl(-10, -14, 0, 30, 1.4, 1, '#c9c4bc', 10); K.cyl(-10, -14, 26, 30, 1.15, 1.05, '#b8362c', 10); } }
    for (let s = 37200; s <= 39200; s += 330) for (const side of [1, -1]) if (spot(s, side, 52, false)) { for (const u of [-1, 1]) for (const v of [-1, 1]) K.bar([u * 4.5, -1, v * 4.5], [u * 1, 40, v * 1], .3, '#70767c'); for (let h = 5; h < 36; h += 8) for (const v of [-1, 1]) { const a = 4.5 - h / 40 * 3.5, b = 4.5 - (h + 8) / 40 * 3.5; K.bar([-a, h, v * a], [b, h + 8, v * b], .16, '#70767c'); K.bar([v * a, h, -a], [v * b, h + 8, b], .16, '#70767c'); } for (const h of [30, 35, 40]) K.box(-10, 10, h, h + .4, -.3, .3, '#70767c'); if (side > 0 && s + 330 <= 39200) { const n0 = q.at(s, W(s) + 52, 0), n1 = q.at(Math.min(s + 330, L - 1), W(s + 330) + 52, 0), dx = n1.x - n0.x, dz = n1.z - n0.z, h_ = -K.a; for (const h of [30, 35, 40]) for (const u of [-9.5, 9.5]) { const lx = dx * Math.cos(K.a) - dz * Math.sin(K.a), lz = dx * Math.sin(K.a) + dz * Math.cos(K.a); K.bar([u, h, 0], [u + lx / 2, h - 3, lz / 2], .06, '#3c4046'); K.bar([u + lx / 2, h - 3, lz / 2], [u + lx, h, lz], .06, '#3c4046'); } } }
    for (let k = 0; k < 46; k++) { const s = 39250 + k * 52, side = k % 3 ? 1 : -1; if (spot(s, side, 45 + (k * 53 % 9) * 30)) building(K, K, CITY, rng(k * 97 + 5), 13 + k % 4 * 3, 12, 4 + (k * 29 % 9), { sign: false }); }
  },
  make: env => {
  const { T, L, world, Y, offAt, lam, flat, surf, bushG, bushM, tint, every, palmG, leafM } = env, tmpC = new THREE.Color();
  const gullyT = canvasTex(512, 512, (x, w, h) => {
    const R = rng(91); x.fillStyle = 'rgb(132,132,132)'; x.fillRect(0, 0, w, h);
    for (let n = 0; n < 340; n++) {
      let px = R() * w; const y0 = R() * h, len = 60 + R() * 260, wd = 1.5 + R() * R() * 9, dark = R() < .55, pts = [];
      for (let t = 0; t <= len; t += 14) { pts.push([px, y0 + t]); px += (R() - .5) * 7; }
      for (const [ox, st, lw] of [[0, dark ? 'rgba(40,40,40,.55)' : 'rgba(215,215,215,.45)', wd], [wd * .8, dark ? 'rgba(220,220,220,.3)' : 'rgba(55,55,55,.3)', wd * .5]]) for (const [dx, dy] of [[0, 0], [-w, 0], [0, -h], [w, 0]]) { x.strokeStyle = st; x.lineWidth = lw; x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a + ox + dx, b + dy) : x.moveTo(a + ox + dx, b + dy)); x.stroke(); }
    }
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${R() < .5 ? '45,45,45' : '210,210,210'},${.1 + R() * .25})`; x.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); }
  });
  gullyT.colorSpace = THREE.NoColorSpace;
  const mudM = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  mudM.onBeforeCompile = sh => {
    sh.uniforms.gmap = { value: gullyT };
    sh.vertexShader = 'attribute vec3 gp; varying vec3 vGp; varying vec3 vOn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGp = gp; vOn = normal;');
    sh.fragmentShader = 'uniform sampler2D gmap; varying vec3 vGp; varying vec3 vOn;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n vec3 an = abs(normalize(vOn)); float kx = an.x / (an.x + an.z + 1e-4); float tg = mix(texture2D(gmap, vec2(vGp.x, vGp.y) / 19.).r, texture2D(gmap, vec2(vGp.z, vGp.y) / 19.).r, kx); float fine = texture2D(gmap, vec2(vGp.x + vGp.z, vGp.y) / 7.3).r; diffuseColor.rgb *= clamp(1. + 2.3 * (tg - .52) + 1.1 * (fine - .52), .5, 1.35);');
  };
  mudM.customProgramCacheKey = () => 'g3mud';
  const ridged = (x, y) => 1 - Math.abs(noise(x, y) * 2 - 1);
  const mudC = ['#aaa293', '#8a8272', '#c0b8a6', '#978a73', '#66713c'].map(c => new THREE.Color(c));

  function moon(q) {
    const { s0, s1 } = q; if (s1 < 8800 || s0 > 20600) return;
    const lite = matchMedia('(pointer: coarse)').matches, step = lite ? 5.5 : 4, J = lite ? 26 : 34, n = Math.max(1, Math.ceil((s1 - s0) / step)), R = rng(q.i * 331 + 11), tufts = [], col = new THREE.Color();
    for (const side of [-1, 1]) {
      const pos = [], gp = [], colr = [], ix = [], live = [];
      for (let i = 0; i <= n; i++) {
        const s = s0 + (s1 - s0) * i / n, k = T.inTunnel(s) || T.inTunnel(s + 30) ? 0 : badland(s), off = side < 0 && offAt(s) ? -offAt(s) : 0, bend = T.curve(s) * side, max = bend > 0 ? Math.min(230, .8 / bend - off) : 230;
        for (let j = 0; j <= J; j++) {
          const e = Math.min(max, 8 + 222 * (j / J) ** 1.45), d = side > 0 ? W(s) + e : -e - off, l = q.at(s, d, 0), gx = l.x + q.origin.x, gz = l.z + q.origin.z;
          const base = world.land.meshY(gx, gz), y0 = base ?? Y(s) - 2;
          let h = 0, deep = 0, keep = 0;
          if (k > 0 && base !== null) {
            keep = k * smooth(9, 27, e) * (1 - smooth(185, 228, e)) * smooth(8, 26, world.roadDist(gx, gz));
            if (keep > 0) {
              const wx = gx + 22 * noise(gx / 41, gz / 41), wz = gz + 22 * noise(gx / 37 + 5, gz / 37), mass = smooth(.28, .72, noise(wx / 120, wz / 120));
              const a = ridged(wx / 46, wz / 46), b = ridged(wx / 19 + 9, wz / 19), c = ridged(wx / 8.5, wz / 8.5);
              deep = 1 - b;
              h = keep * mass * (4 + 19 * a ** 3 + 9 * b ** 2.4 * (.4 + a) + 3 * c ** 2) * (.7 + .5 * smooth(20, 90, e));
            }
          }
          const y = y0 + h - (h < 1.2 ? 2.2 - h : 0);
          pos.push(l.x, y - q.origin.y, l.z); gp.push(gx % 1040, y, gz % 1040);
          const green = h > .3 && (h < 3.5 && noise(gx / 9, gz / 9) > .45 || deep > .62 && h < 15 && noise(gx / 14, gz / 14) > .42);
          col.copy(mudC[h < 2.5 ? 3 : deep > .5 ? 1 : h > 17 ? 2 : 0]).multiplyScalar(.9 + .2 * noise(gx / 6, y / 1.7)); if (green) col.lerp(mudC[4], .8); colr.push(col.r, col.g, col.b);
          live.push(h > .4);
          if (green && h < 9 && R() < (lite ? .2 : .36) && e < 140) for (let t = 0; t < 3; t++) tufts.push([s + (R() - .5) * 3, d + (R() - .5) * 3, y - .15, .5 + R() * .8, .5 + R() * .8, .5 + R() * .8, R() * 6, tint(R() < .5 ? '#8c9a4a' : '#a8aa62', R())]);
        }
        if (i) for (let j = 0; j < J; j++) {
          const b = i * (J + 1) + j, a = b - J - 1; if (!(live[a] || live[b] || live[a + 1] || live[b + 1])) continue;
          if (side > 0) ix.push(a, a + 1, b, a + 1, b + 1, b); else ix.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
      if (!ix.length) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('gp', new THREE.Float32BufferAttribute(gp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere();
      q.group.add(new THREE.Mesh(g, mudM));
    }
    const clumps = [], canes = [];
    every(8800, 23, s0, s1, s => {
      for (const side of [-1, 1]) {
        if (T.inTunnel(s) || R() > badland(s) * .55) continue;
        const off = side < 0 && offAt(s) ? -offAt(s) : 0, e = 11 + R() * R() * 75, s2 = s + (R() - .5) * 30, d = side > 0 ? W(s2) + e : -e - off, p = T.pos(s2, d, {}); if (world.roadDist(p.x, p.z) < 8) continue;
        const l = q.at(s2, d, 0), y = world.land.meshY(l.x + q.origin.x, l.z + q.origin.z); if (y === null) continue;
        for (let k = 3 + R() * 8 | 0; k > 0; k--) { const u = s2 + (R() - .5) * 6, v = d + (R() - .5) * 6, big = R(); canes.push([u, v, y + .5 + big * 2.4, .45 + big * .5, .9 + big * 1.1, .45 + big * .5, R() * 6, tint(['#8d9a48', '#a3a65c', '#76893c'][R() * 3 | 0], R())]); clumps.push([u + R() - .5, v + R() - .5, y - .1, .5 + R() * 1.1, .4 + R() * .9, .5 + R() * 1.1, R() * 6, tint(['#8c9a4a', '#a8aa62', '#b7a96a'][R() * 3 | 0], R())]); }
      }
    });
    q.inst(bushG, bushM, clumps); q.inst(palmG, leafM, canes);
    q.inst(bushG, bushM, tufts);
  }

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
  function braid(q) {
    const { s0, s1, at } = q, lo = 28760, hi = 30900, a = Math.max(s0, lo), b = Math.min(s1, hi); if (b - a < 2) return;
    const E = [20, 45, 80, 130, 200, 290, 400, 540, 720, 940, 1220, 1580, 2040, 2620, 3300], n = Math.ceil((b - a) / 40);
    for (const side of [-1, 1]) {
      const p = [], uv = [], ix = [], high = [], w0 = T.pos(29200, side > 0 ? W(29200) + 300 : -300, {}), level = surf(w0.x, w0.z);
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
  const mid = () => -1.7;
  const bridge = () => {
    const g = new THREE.Group(), o = T.pos(BRIDGE.pylon, 0, {}), base = { x: o.x, z: o.z, y: Y(BRIDGE.pylon) };
    const V = (s, d, y) => { const p = T.pos(s, d, {}); return new THREE.Vector3(p.x - base.x, y, p.z - base.z); };
    const formT = canvasTex(256, 512, (x, w, h) => { const R = rng(7); x.fillStyle = '#d8d4c8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${R() < .5 ? '90,88,80' : '245,242,232'},${R() * .18})`; x.fillRect(R() * w, R() * h, 2 + R() * 10, 2 + R() * 6); } for (let i = 0; i < 46; i++) { const px = R() * w, py = R() * h, g = x.createLinearGradient(0, py, 0, py + 60 + R() * 200); g.addColorStop(0, 'rgba(74,70,58,.34)'); g.addColorStop(1, 'rgba(74,70,58,0)'); x.fillStyle = g; x.fillRect(px, py, 3 + R() * 14, 260); } for (let py = 0; py < h; py += 128) { x.fillStyle = 'rgba(52,50,44,.6)'; x.fillRect(0, py, w, 4); x.fillStyle = 'rgba(255,252,240,.55)'; x.fillRect(0, py + 4, w, 2); for (let px = 32; px < w; px += 64) for (const q of [34, 96]) { x.fillStyle = 'rgba(60,58,50,.55)'; x.beginPath(); x.arc(px, py + q, 3.2, 0, 7); x.fill(); } } x.fillStyle = 'rgba(60,58,50,.3)'; for (let px = 0; px < w; px += 128) x.fillRect(px, 0, 2, h); });
    const legM = lam('#ffffff', { map: formT, emissive: '#3c3a34' }), concM = lam('#d8d4c8', { emissive: '#3c3a34' }), cableM = lam('#c0331f', { emissive: '#4a120a' }), girderM = lam('#b9b7ae', { emissive: '#22211e' }), lampM = flat('#ffd28a', 1.6);
    const unit = new THREE.CylinderGeometry(1, 1, 1, 6), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    const rod = (a, b, r, mat) => { const m = new THREE.Mesh(unit, mat); dir.subVectors(b, a); m.position.addVectors(a, b).multiplyScalar(.5); m.scale.set(r, dir.length(), r); m.quaternion.setFromUnitVectors(up, dir.normalize()); g.add(m); return m; };
    const taper = (a, b, wa, wb, mat) => { const geom = new THREE.CylinderGeometry(wb, wa, 1, 4, 1); geom.rotateY(Math.PI / 4); const m = new THREE.Mesh(geom, mat); dir.subVectors(b, a); const uv = geom.attributes.uv, rows = dir.length() / 12; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * rows); m.position.addVectors(a, b).multiplyScalar(.5); const len = dir.length(); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(up, dir.normalize()); g.add(m); return m; };
    const ps = BRIDGE.pylon, dy = Y(ps), c = mid();
    const ground = Math.max(0, Math.min(world.land.raw(T.pos(ps, c, {}).x, T.pos(ps, c, {}).z), dy - 22));
    const join = dy + 62, top = dy + 133, half = (W(ps) * 2 + 3.4) / 2 + 2.5, foot = half * (join - ground) / (join - dy) + 1;
    for (const e of [-1, 1]) { taper(V(ps, c + e * foot, ground - 3), V(ps, c + e * 2.2, join + 3), 5.2, 3.4, legM); const at = k => V(ps, c + e * (foot + (2.2 - foot) * (k - ground + 3) / (join + 3 - ground + 3)), k); taper(at(dy - 3.5), at(dy + 1.6), 7, 6.6, concM); taper(V(ps, c + e * foot, ground - 4), V(ps, c + e * foot, ground + 5), 10, 9, concM); }
    taper(V(ps, c, join - 4), V(ps, c, top), 4.8, 2.7, legM);
    const cross = V(ps, c - half + 1, dy - 5), cross2 = V(ps, c + half - 1, dy - 5); rod(cross, cross2, 2.2, concM);
    rod(V(ps, c, top), V(ps, c, top + 3.5), 1.1, lampM);
    const cable = (s, h, e) => rod(V(ps, c + e * 1.1, dy + h), V(s, mid() + e * 1.1, Y(s) + .5), .17, cableM);
    for (let k = 0; k < 14; k++) for (const e of [-1, 1]) { cable(ps + 40 + k * 21, 68 + k * 4.6, e); cable(ps - 26 - k * 11.5, 68 + k * 4.6, e); }
    const P_ = [], I = [];
    const n = Math.ceil((BRIDGE.to - BRIDGE.from) / 8), lo = s => -(W(s) * 1 + 3.4) - .6, hi = s => W(s) + .6;
    for (let i = 0; i <= n; i++) {
      const s = lerp(BRIDGE.from, BRIDGE.to, i / n), y = Y(s), a = lo(s), b = hi(s);
      for (const [d, v] of [[a, y - .1], [a + 4, y - 3.4], [b - 4, y - 3.4], [b, y - .1]]) { const p = V(s, d, v); P_.push(p.x, p.y, p.z); }
      if (i) { const k = i * 4; for (let j = 0; j < 3; j++) I.push(k - 4 + j, k + j, k - 3 + j, k - 3 + j, k + j, k + j + 1); }
    }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)); dg.setIndex(I); const fg = dg.toNonIndexed(); fg.computeVertexNormals(); g.add(new THREE.Mesh(fg, girderM)); girderM.side = THREE.DoubleSide;
    for (let s = BRIDGE.from; s < BRIDGE.to; s += 8) { rod(V(s, -1.7, Y(s) + .02), V(s + 8, -1.7, Y(s + 8) + .02), .35, concM); }
    const piers = []; for (let s = BRIDGE.to; s < BRIDGE.to + 2000; s += 120) { if (!T.onBridge(s + 20)) break; const d = mid(), h = Math.max(0, world.land.raw(T.pos(s, d, {}).x, T.pos(s, d, {}).z)); rod(V(s, d, h - 2), V(s, d, Y(s) - 3.2), 3.2, concM); }
    g.traverse(m => { if (m.isMesh) m.frustumCulled = true; });
    return { g, base, cableM, concM, legM };
  };

  const hills = [[peaks(world, 3, 8600, 150, 760), '#4f6684', .5], [peaks(world, 11, 8300, 40, 420), '#3d5570', .62]];
  let span = null;
  return {
    chunks: [moon],
    ground: [braid],
    update(dt, st) {
      if (!hills[0][0].parent) st.scene.add(...hills.map(h => h[0]));
      for (const [m, col, k] of hills) { m.visible = st.s > 23600; m.position.set(st.cam.position.x, -st.o.y, st.cam.position.z); if (st.scene.fog) m.material.color.copy(st.scene.fog.color).lerp(tmpC.set(col), k * (1 - .7 * dark.value)); }
      const near = st.s > BRIDGE.from - 5200 && st.s < BRIDGE.to + 700;
      if (near && !span) { span = bridge(); st.scene.add(span.g); }
      if (span) { span.g.visible = near; span.g.position.set(span.base.x - st.o.x, -st.o.y, span.base.z - st.o.z); span.cableM.emissive.set('#4a120a').multiplyScalar(1 + 1.6 * dark.value); for (const m of [span.concM, span.legM]) m.emissive.set('#3c3a34').multiplyScalar(1 + .8 * dark.value); }
    },
  };
  },
  };
};

export default world => freeway(world, route(world));
