import * as THREE from 'three';
import { clamp, lerp, noise, rng } from '../track.js';
import { night as dark } from '../relief.js';
import freeway, { canvasTex, peaks, banks } from '../freeway/scenery.js';
import { BRIDGE, ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL } from './config.js';

const onSpan = s => s > BRIDGE.from && s < BRIDGE.to;
const URBAN = [[8600, 12600], [21900, 23000], [25450, 27400], [28550, 29450], [30550, 40400], [41150, 47000]];
const WALLS = [[9000, 11000], [28600, 29350], [30600, 33400], [34200, 36800], [37600, 40200], [41400, 44200], [45200, 46600]];
const urban = s => URBAN.some(([a, b]) => s > a && s < b);
const walled = s => WALLS.some(([a, b]) => s > a && s < b);
const TEA = s => s > 56500 && s < 82000;
const CUTS = [[55650, 55700], [58500, 59100], [61700, 62500], [65350, 66200], [69200, 70200], [71050, 71600], [75900, 76750], [79600, 80500], [82600, 83300]];
const cutH = s => { const c = CUTS.find(([a, b]) => s >= a && s <= b); return c ? Math.min(1, (s - c[0]) / 60, (c[1] - s) / 60) : -1; };

const PIECES = [[52600, 'street', 30], [57500, 'tower', 34], [64800, 'tea', 44], [68400, 'court', 36], [78600, 'tea', 42], [84600, 'cement', 48], [89000, 'fab', 46], [93500, 'fab', 52], [98400, 'wind', 60]];
const opened = (s, side) => side > 0 && s > 47000 && (PIECES.some(([p]) => s > p - 380 && s < p + 90) || noise(s / 420, 7.3) > .66);

const piece = (K, kind, v) => {
  if (kind === 'street') for (let i = -5; i < 5; i++) {
    const x = i * 7.2, h = 7.4 + (i * i % 3) * .5, brick = ['#a9533c', '#c9b79a', '#8f4a38', '#d3c6ae'][(i + 8) % 4];
    K.box(x, x + 7, -2, h, -9, 0, brick); K.box(x - .1, x + 7.1, 3.4, 3.8, 0, .5, '#e6ddc8'); K.box(x - .1, x + 7.1, h, h + .5, -.4, .4, '#e6ddc8');
    K.box(x + 1.5, x + 5.5, h + .5, h + 1.5, -.2, .2, brick); K.box(x + 2.6, x + 4.4, h + 1.5, h + 2.2, -.2, .2, '#e6ddc8');
    for (const u of [.4, 3.3, 6.2]) K.box(x + u, x + u + .4, 0, 3.4, .2, .55, '#e6ddc8');
    for (const u of [1.1, 4.1]) { K.box(x + u, x + u + 1.8, 4.4, 6.4, 0, .1, '#33424a'); K.box(x + u - .15, x + u + 1.95, 6.4, 6.7, 0, .25, '#e6ddc8'); K.box(x + u + .85, x + u + .95, 4.4, 6.4, .1, .16, '#e6ddc8'); }
    K.box(x + .9, x + 6.1, .1, 2.8, 0, .06, i % 2 ? '#3a332c' : '#5d6468');
  }
  else if (kind === 'tower') {
    for (const [x, h] of [[-16, 24], [18, 19]]) { for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) K.bar([x + a, -2, b], [x + a * .55, h, b * .55], .35, '#d5d8d4'); for (let y = 5; y < h; y += 6) K.box(x - 2.6, x + 2.6, y, y + .25, -2.6, 2.6, '#b9bdb8'); K.cyl(x, 0, h, h + 5.5, 6, 6, '#e8e6dc', 14); K.cyl(x, 0, h + 5.5, h + 7.6, 6, .5, '#4f7f9c', 14); K.cyl(x, 0, h + 2.2, h + 3.2, 6.12, 6.12, '#4f7f9c', 14); }
    K.box(-6, 8, -2, 4.5, -6, 3, '#c9c2b2'); K.box(-6.4, 8.4, 4.5, 5.1, -6.4, 3.4, '#7b8084');
  }
  else if (kind === 'tea') {
    for (let r = 0; r < 9; r++) {
      const half = 70 - r * 5.5, front = 14 - r * 4.2, top = 1 + r * 1.7;
      K.box(-half, half, -3, top, front - 4.6, front, r % 2 ? '#7d6a44' : '#8a7a4e');
      for (let z = front - 1.1; z > front - 4.4; z -= 1.7) { K.box(-half + 1, half - 1, top, top + .75, z - .55, z + .55, r % 2 ? '#3f7330' : '#4c8538'); K.box(-half + 1.4, half - 1.4, top + .75, top + 1, z - .32, z + .32, '#79a94a'); }
    }
    for (const x of [-52, -8, 34]) { K.cyl(x, -12, 6, 13, .12, .12, '#8b9196'); K.box(x - 1.6, x + 1.6, 13, 13.15, -12.25, -11.75, '#e8e6dc'); }
    K.box(46, 66, -2, 5, 8, 18, '#a65440'); K.quad([45, 5, 19], [67, 5, 19], [67, 8, 13], [45, 8, 13], '#6b7c86'); K.quad([67, 5, 7], [45, 5, 7], [45, 8, 13], [67, 8, 13], '#6b7c86');
  }
  else if (kind === 'court') {
    const wing = (x0, x1, z0, z1, along) => { K.box(x0, x1, -2, 4.2, z0, z1, '#ab4a34'); K.box(x0 - .15, x1 + .15, -2, .9, z0 - .15, z1 + .15, '#8d8a80'); const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; if (along) { for (const x of [x0, x1]) K.quad([x, 4.2, z0], [x, 4.2, z1], [x, 6.8, mz], [x, 6.8, mz], '#ab4a34'); K.quad([x0 - .8, 4.2, z1 + .8], [x1 + .8, 4.2, z1 + .8], [x1 + .8, 6.8, mz], [x0 - .8, 6.8, mz], '#3f4448'); K.quad([x1 + .8, 4.2, z0 - .8], [x0 - .8, 4.2, z0 - .8], [x0 - .8, 6.8, mz], [x1 + .8, 6.8, mz], '#3f4448'); K.box(x0 - .8, x1 + .8, 6.7, 7.1, mz - .25, mz + .25, '#c96a3c'); } else { K.quad([x1 + .8, 4.2, z1 + .8], [x1 + .8, 4.2, z0 - .8], [mx, 6.8, z0 - .8], [mx, 6.8, z1 + .8], '#3f4448'); K.quad([x0 - .8, 4.2, z0 - .8], [x0 - .8, 4.2, z1 + .8], [mx, 6.8, z1 + .8], [mx, 6.8, z0 - .8], '#3f4448'); K.box(mx - .25, mx + .25, 6.7, 7.1, z0 - .8, z1 + .8, '#c96a3c'); } };
    for (const o of [-22, 26]) { wing(o - 15, o + 15, -14, -6, true); for (const e of [-15, 9]) wing(o + e, o + e + 6, -6, 8, false); K.box(o - 2, o + 2, 0, 3.2, -6, -5.9, '#4a2a20'); K.box(o - 3, o + 3, 3.3, 4, -6, -5.85, '#c9452f'); for (const u of [-7, 6]) K.box(o + u, o + u + 1.6, 1.4, 2.8, -6, -5.9, '#2c3336'); K.box(o - 9, o + 9, -2, .15, -6, 9, '#c2b9a4'); }
  }
  else if (kind === 'cement') {
    for (let i = 0; i < 4; i++) { const x = -34 + i * 11; K.cyl(x, -4, -2, 24, 5, 5, i % 2 ? '#c9c6bc' : '#b9b6ac', 16); K.cyl(x, -4, 24, 26, 5, 1.4, '#8f8d86', 16); K.box(x - .2, x + .2, 0, 24, 1, 1.4, '#6d6f70'); }
    K.box(-36, 1, 26, 27, -5.5, -2.5, '#8f8d86'); K.cyl(30, -10, -2, 52, 3.2, 2.2, '#d9d6cc', 14); for (const h of [34, 42, 49]) K.cyl(30, -10, h, h + 3.4, 2.75, 2.6, '#b4402f', 14);
    K.box(8, 22, -2, 17, -14, 0, '#a9a498'); for (let y = 3; y < 15; y += 3.6) K.box(9, 21, y, y + 1.3, 0, .1, '#4c5458'); K.bar([-1, 25, -4], [14, 17, -4], 1.1, '#77736a'); K.bar([22, 4, -2], [44, -1, 6], .9, '#77736a'); K.cyl(46, 4, -2, 4, 8, .3, '#b0a892', 10);
  }
  else if (kind === 'fab') {
    const tall = v % 2 ? 19 : 15;
    K.box(-60, 30, -2, tall, -18, 0, '#e4e6e3'); for (let y = 4; y < tall - 2; y += 5) K.box(-59, 29, y, y + 1.6, 0, .12, v % 2 ? '#3d6f96' : '#4a7f7a'); K.box(-60, 30, tall, tall + .6, -18.2, .2, '#9aa3a6');
    for (let x = -55; x < 25; x += 12) { K.cyl(x, -9, tall + .6, tall + 4, 2.4, 2.4, '#c3c8c6', 10); K.cyl(x, -9, tall + 4, tall + 4.4, 2.7, 2.7, '#7d8689', 10); }
    for (const [x, h] of [[38, 26], [44, 30], [50, 22]]) K.cyl(x, -8, -2, h, 1.1, 1.1, '#d2d6d4', 10); K.bar([30, 11, -4], [56, 11, -4], .5, '#8d969a'); K.bar([30, 13, -6], [56, 13, -6], .35, '#c9a23a'); for (let x = 33; x < 57; x += 6) K.box(x - .2, x + .2, -2, 13, -5.2, -4.8, '#80878a');
  }
  else if (kind === 'wind') for (const [x, z, h, a] of [[-70, -30, 62, .3], [-8, -55, 70, 1.5], [52, -20, 58, 2.6], [110, -45, 66, .9]]) {
    K.cyl(x, z, -3, h, 2, 1, '#eef0ee', 12); K.box(x - 1.2, x + 1.2, h - .9, h + .9, z - 2.2, z + 2.4, '#e4e7e5');
    for (let k = 0; k < 3; k++) { const t = a + k * 2.094; K.bar([x, h, z + 2.6], [x + Math.cos(t) * 13, h + Math.sin(t) * 13, z + 2.6], 1, '#f4f5f3'); K.bar([x + Math.cos(t) * 13, h + Math.sin(t) * 13, z + 2.6], [x + Math.cos(t) * 25, h + Math.sin(t) * 25, z + 2.6], .5, '#f4f5f3'); }
  }
};

const route = world => {
  const T = world.T, W = s => T.width(s);
  return {
    ICS, SERVICE, OVERPASS, RIVERS, NOISEWALL, onSpan,
    noSign: s => s > BRIDGE.from - 80 && s < BRIDGE.to + 40,
    view: (s, side) => s > BRIDGE.from - 900 && s < BRIDGE.to || walled(s) || opened(s, side),
    bare: (s, side) => side > 0 && cutH(s) >= 0 || opened(s, side) && noise(s / 23, 3.1) < .9 || walled(s) || urban(s) && noise(s / 60, side * 2.3) < .65 || s > BRIDGE.from - 300 && s < BRIDGE.to + 100,
    paint: (w, x, z, h, slope, s) => {
      if (w[3] >= 1.5 || h < -.4) return;
      if (urban(s) && slope < .2) { const m = T.near(x, z), r = m.dist > 300 && noise(x / 260, z / 260) > .5; w[0] = r ? .2 : 1; w[1] = r ? .9 : 0; w[2] = 0; w[3] = 0; }
      else if (s > 47000 && slope < .16) { w[0] = .7; w[1] = 0; w[2] = .35; w[3] = 0; }
      else w[1] *= .15;
    },
    titles: [[500, '福爾摩沙高速公路', 'Formosa Freeway'], [16950, '木柵隧道 1.8 公里', '開頭燈 · 保持車距'], [24050, '碧潭橋', 'Bitan Bridge'], [50300, '桃園市', 'Taoyuan City'], [69900, '新竹縣', 'Hsinchu County']],
    vms: [[4700, '隧道內保持車距'], [12400, '前方長隧道 開頭燈'], [30900, '市區路段 車多慢行'], [44800, '勿任意變換車道'], [66000, '注意橫風'], [84000, '切勿疲勞駕駛']],
    COUNTRY: s => s < 21900 ? [0, 'bamboo', 0, 0, 0, 0] : s < 47000 ? [0, 'soil', 0, 'paddy', 0, 0] : s < 56500 ? ['paddy', 'soil', 'paddy', 'bamboo', 'pine', 0] : TEA(s) ? ['tea', 'red', 'tea', 'paddy', 'tea', 'bamboo'] : ['paddy', 'bamboo', 'tea', 'paddy', 'soil', 0],
    noField: a => urban(a) || a > BRIDGE.from - 150 && a < BRIDGE.to + 150,
    noTown: s => s > BRIDGE.from - 250 && s < BRIDGE.to + 150,
    houses: s => urban(s) ? 34 : s < 8600 ? 9 : s < 21900 ? 4 : s < 50000 ? 14 : s > 95000 ? 14 : 5,
    works: s => s > 39000 && s < 41000 || s > 49500 && s < 51000,
    works_from: 36000,
    noPylon: s => urban(s) || s > BRIDGE.from - 600 && s < BRIDGE.to + 300,
    pieces(q, { K, spot, temple }) {
      for (const [s, side, e, w] of [[33900, 1, 120, 24], [48800, -1, 70, 20], [74000, 1, 110, 22]]) if (spot(s, side, e)) temple(K, w * .7);
      for (const [i, [s, kind, e]] of PIECES.entries()) if (spot(s, 1, e)) piece(K, kind, i);
    },
    make: env => city(env),
  };
};

function city(env) {
  const { T, L, world, W, Y, offAt, lam, flat, every, surf, canvasTex: tex } = env, P = {}, tmpC = new THREE.Color();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const towerM = new THREE.MeshLambertMaterial({ color: '#ffffff' }), uNight = { value: 0 };
  towerM.onBeforeCompile = sh => {
    sh.uniforms.uNight = uNight;
    sh.vertexShader = 'varying vec3 vT; varying float vSeed; varying float vTop;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vT = vec3(abs(normal.x) > .5 ? position.z * sc.z : position.x * sc.x, (position.y + .5) * sc.y, 0.);
      vSeed = fract(instanceMatrix[3].x * .137 + instanceMatrix[3].z * .291) + (abs(normal.x) > .5 ? 3.1 : 0.); vTop = abs(normal.y);`);
    sh.fragmentShader = 'uniform float uNight; varying vec3 vT; varying float vSeed; varying float vTop;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 cell = vec2(floor((vT.x + 40.) / 3.3), floor(vT.y / 3.1)); vec2 f = vec2(fract((vT.x + 40.) / 3.3), fract(vT.y / 3.1));
      float win = step(.18, f.x) * step(f.x, .82) * step(.28, f.y) * step(f.y, .82) * step(vTop, .5);
      float h = fract(sin(dot(cell, vec2(12.99, 78.23)) + vSeed * 91.7) * 43758.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .2, .25) + .12 * h, win);
      diffuseColor.rgb *= 1. - .18 * step(f.y, .07) * step(vTop, .5);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float lit = win * step(.58, h);
      vec3 warm = mix(vec3(1., .72, .38), vec3(.72, .86, 1.), step(.86, h));
      totalEmissiveRadiance += warm * lit * uNight * (.55 + .7 * fract(h * 17.));
      totalEmissiveRadiance += vec3(1., .66, .34) * uNight * step(vT.y, 4.2) * step(vTop, .5) * .5 * step(.25, fract(vT.x / 6.));`);
  };
  towerM.customProgramCacheKey = () => 'g3tower';
  const roofM = lam('#7c7a74'), WALL = ['#d9d3c6', '#c4a68e', '#b7c0c4', '#e4ded0', '#a98d7c', '#cbb89a', '#9fadb3'].map(c => new THREE.Color(c));

  const signT = (words, bg, fg) => tex(512, 128, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = fg; x.font = '900 78px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(words, w / 2, h / 2 + 4, w - 40); });
  const signs = [['汽車旅館', '#7a1f4d', '#ffd6ec'], ['家具大賣場', '#0f5a3c', '#eafff2'], ['牙醫診所', '#e9f4ff', '#12508a'], ['海產餐廳', '#a5231b', '#fff2c4'], ['房屋仲介', '#f4c531', '#2a2416'], ['健身中心', '#1c2340', '#7fe8ff']].map(([t, b, f]) => new THREE.MeshBasicMaterial({ map: signT(t, b, f), fog: true }));
  const plane = new THREE.PlaneGeometry(1, 1), glowC = ['#ff5aa0', '#43e08a', '#8fd0ff', '#ff6a50', '#ffd24a', '#6fe6ff'].map(c => new THREE.Color(c));

  const streakT = tex(32, 256, (x, w, h) => { const img = x.createImageData(w, h), R = rng(5), band = Array.from({ length: h }, () => .35 + R() * .65); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = Math.max(0, 1 - Math.abs(i / (w - 1) - .5) * 2) ** 2 * Math.sin(Math.PI * j / (h - 1)) * band[j], k = (j * w + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = a * 255; } x.putImageData(img, 0, 0); });
  const wetM = new THREE.MeshBasicMaterial({ map: streakT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

  const panelT = tex(256, 256, (x, w, h) => { const R = rng(31); x.fillStyle = '#b9bcb4'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2200; i++) { x.fillStyle = `rgba(${R() < .5 ? '80,84,78' : '225,228,220'},${R() * .2})`; x.fillRect(R() * w, R() * h, 2 + R() * 7, 2 + R() * 4); } x.fillStyle = 'rgba(60,64,58,.55)'; for (let py = 0; py < h; py += 64) x.fillRect(0, py, w, 3); x.fillStyle = '#5d665f'; x.fillRect(0, 0, 10, h); x.fillStyle = '#2f7a52'; x.fillRect(0, 70, w, 9); for (let i = 0; i < 30; i++) { const px = R() * w, g = x.createLinearGradient(0, 80, 0, 80 + R() * 170); g.addColorStop(0, 'rgba(70,66,54,.3)'); g.addColorStop(1, 'rgba(70,66,54,0)'); x.fillStyle = g; x.fillRect(px, 80, 2 + R() * 9, 180); } });
  const panelM = lam('#ffffff', { map: panelT, side: THREE.DoubleSide }), glassM = new THREE.MeshLambertMaterial({ color: '#9fd0c4', transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false });
  const postM = lam('#5d665f'), lipM = flat('#8fa99a');

  function sheet(q, pts, mat, repeat) {
    const p = [], uv = [], ix = [];
    pts.forEach(([s, d, y0, y1], i) => {
      for (const [y, v] of [[y0, 0], [y1, 1]]) { const o = q.at(s, d, y); p.push(o.x, o.y, o.z); uv.push(s / repeat, v); }
      if (i && s - pts[i - 1][0] < 9) ix.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    });
    if (!ix.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); q.group.add(new THREE.Mesh(g, mat));
  }

  const edge = (s, side) => side > 0 ? W(s) + 1.5 : (offAt(s) || 0) - W(s) * .5 - 6;
  function walls(q) {
    const { s0, s1, inst } = q, posts = [];
    for (const [a, b] of WALLS) {
      const from = Math.max(a, s0), to = Math.min(b, s1 + 4); if (to - from < 4) continue;
      for (const side of [1, -1]) {
        const low = [], high = [];
        for (let s = Math.ceil(from / 4) * 4; s <= to; s += 4) {
          if (T.inTunnel(s)) continue;
          const d = edge(s, side), y = Y(s);
          low.push([s, d, y + .2, y + 3.1]); high.push([s, d, y + 3.1, y + 5]);
          if (s % 8 === 0) posts.push([s, d, y + 2.6, .22, 5.2, .22]);
        }
        sheet(q, low, panelM, 8); sheet(q, high, glassM, 8);
        sheet(q, high.map(([s, d, , y1]) => [s, d, y1, y1 + .22]), lipM, 8);
      }
    }
    inst(unit, postM, posts);
  }

  function place(q, list, mat, colors) {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(mat.userData.plane ? plane : unit, mat, list.length), o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    list.forEach(([p, yaw, sx, sy, sz, c, tilt = 0], i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(tilt, yaw, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (colors) m.setColorAt(i, c); });
    m.computeBoundingSphere(); q.group.add(m);
  }
  for (const m of [...signs, wetM]) m.userData.plane = true;

  function towers(q) {
    const { s0, s1, at, i } = q, R = rng(i * 911 + 5), lite = matchMedia('(pointer: coarse)').matches;
    const blocks = [], roofs = [], boards = signs.map(() => []), streaks = [];
    const clear = (s, d, r) => { const p = T.pos(s, d, P); return world.roadDist(p.x, p.z) >= r; };
    const stand = (s, side, e) => {
      if (s < 200 || s > L - 200 || T.inTunnel(s) || T.inTunnel(s + 60) || T.inTunnel(s - 60)) return null;
      const d = side > 0 ? W(s) + e : edge(s, -1) - e, o = at(s, d, 0), y = surf(o.x + q.origin.x, o.z + q.origin.z);
      return y === null || y < -.2 ? null : { s, d, y, h: o.h };
    };
    for (let s = Math.ceil(s0 / 21) * 21; s < s1; s += 21) {
      if (!urban(s)) continue;
      for (const side of [-1, 1]) for (const [e0, spread, chance, tall] of [[13, 16, walled(s) ? .82 : .5, 1], [52, 60, .5, 1.15], [150, 190, lite ? .25 : .45, 1.3]]) {
        if (R() > chance) continue;
        const w = 9 + R() * 11, dp = 9 + R() * 8, e = e0 + R() * spread + dp / 2, at_ = stand(s + R() * 12, side, e);
        if (!at_ || !clear(at_.s, at_.d, dp / 2 + 7) || T.curve(at_.s) * side > 1 / (e + 30) || RIVERS.some(([r, , rw]) => Math.abs(at_.s - r) < rw / 2 + 30)) continue;
        const floors = Math.round((R() < .3 ? 5 + R() * 4 : 10 + R() * R() * 16) * tall), hh = floors * 3.1, up = Y(at_.s) - at_.y, height = Math.max(hh, up > 4 ? up + 9 + R() * 18 : hh);
        const yaw = -at_.h - side * Math.PI / 2 + (R() - .5) * .16, pos = new THREE.Vector3().copy(at(at_.s, at_.d, at_.y + height / 2 - 1));
        blocks.push([pos, yaw, w, height + 2, dp, WALL[R() * WALL.length | 0]]);
        roofs.push([new THREE.Vector3().copy(at(at_.s, at_.d, at_.y + height + 1.4)), yaw, w * .42, 2.8, dp * .5]);
        if (e < 60 && R() < .34) {
          const k = R() * signs.length | 0, sw = Math.min(w * .92, 13), top = R() < .5, face = side > 0 ? at_.d - dp / 2 - .25 : at_.d + dp / 2 + .25;
          const sy = top ? at_.y + height + 2.4 : Math.max(at_.y + 6, Y(at_.s) + 6 + R() * 6);
          boards[k].push([new THREE.Vector3().copy(at(at_.s, top ? at_.d : face, sy)), top ? -at_.h : yaw + Math.PI * 0, sw, sw / 4, 1]);
          if (e < 45) streaks.push([at_.s - 16, side, glowC[k]]);
        } else if (e < 32 && R() < .5) streaks.push([at_.s - 14, side, glowC[4]]);
      }
    }
    for (let s = Math.ceil(s0 / 45) * 45; s < s1; s += 45) if (urban(s)) streaks.push([s, 0, glowC[4]]);
    place(q, blocks, towerM, true); place(q, roofs, roofM);
    boards.forEach((list, k) => place(q, list, signs[k]));
    const wet = [];
    for (const [s, side, c] of streaks) {
      if (s < 2 || T.inTunnel(s) || T.inTunnel(s + 30)) continue;
      const w = W(s), d = side > 0 ? w - 1.2 - R() * 4 : side < 0 ? 1 + R() * 4 : 1.5 + R() * (w - 3), len = 16 + R() * 18;
      const a = new THREE.Vector3().copy(at(s - len / 2, d, Y(s - len / 2) + .035)), b = new THREE.Vector3().copy(at(s + len / 2, d, Y(s + len / 2) + .035));
      const flatLen = Math.hypot(b.x - a.x, b.z - a.z);
      wet.push([a.clone().add(b).multiplyScalar(.5), Math.atan2(a.x - b.x, a.z - b.z), .5 + R() * .9, Math.hypot(flatLen, b.y - a.y), 1, c, -Math.PI / 2 + Math.atan2(a.y - b.y, flatLen)]);
    }
    place(q, wet, wetM, true);
  }

  const arch = () => {
    const g = new THREE.Group(), mid = (BRIDGE.from + BRIDGE.to) / 2, o = T.pos(mid, 0, {}), base = { x: o.x, z: o.z };
    const V = (s, d, y) => { const p = T.pos(s, d, {}); return new THREE.Vector3(p.x - base.x, y, p.z - base.z); };
    const concM = lam('#c9c7bf', { side: THREE.DoubleSide, emissive: '#22211e' }), glow = flat('#63d8ff'), glow2 = flat('#ffb45a');
    const piers = [-180, -80, 80, 180].map(k => mid + k);
    const depth = s => { const near = Math.min(...piers.map(p => Math.abs(s - p))); return s > piers[0] - 50 && s < piers[3] + 50 ? 3.4 + 15 * Math.max(0, 1 - near / 70) ** 2 : 3.4; };
    const lo = s => (offAt(s) || -W(s)) - W(s) * .5 - 5.6, hi = s => W(s) + 1.2;
    for (const side of [-1, 1]) {
      const p = [], ix = [], n = Math.ceil((BRIDGE.to - BRIDGE.from) / 8);
      for (let i = 0; i <= n; i++) {
        const s = lerp(BRIDGE.from, BRIDGE.to, i / n), d = side > 0 ? hi(s) : lo(s);
        for (const y of [Y(s) - .3, Y(s) - depth(s)]) { const v = V(s, d, y); p.push(v.x, v.y, v.z); }
        if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(ix); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, concM));
      for (let s = BRIDGE.from; s < BRIDGE.to - 6; s += 12) {
        const d = side > 0 ? hi(s) - .15 : lo(s) + .15, a = V(s, d, Y(s) + 1.25), b = V(s + 6, side > 0 ? hi(s + 6) - .15 : lo(s + 6) + .15, Y(s + 6) + 1.25);
        const m = new THREE.Mesh(unit, (s / 120 | 0) % 2 ? glow : glow2); m.position.addVectors(a, b).multiplyScalar(.5); m.scale.set(.12, .12, a.distanceTo(b) * .55); m.lookAt(b.x, b.y, b.z); g.add(m);
      }
    }
    for (const s of piers) {
      const w = lo(s), v = hi(s), ground = Math.min(world.land.raw(T.pos(s, 0, {}).x, T.pos(s, 0, {}).z), Y(s) - 22), top = Y(s) - depth(s) + .5;
      for (const d of [w + 4, v - 4]) { const m = new THREE.Mesh(unit, concM); m.position.copy(V(s, d, (top + ground) / 2)); m.scale.set(7, Math.max(2, top - ground), 5); m.rotation.y = -T.pos(s, 0, {}).h; g.add(m); }
    }
    const R = rng(77), cp = [], cc = [], ci = [], rock = ['#8f8874', '#6d685a', '#aaa28a', '#4f6134', '#3f5530'].map(c => new THREE.Color(c)), n = 60, rows = 9;
    for (let i = 0; i <= n; i++) {
      const s = lerp(24520, 25750, i / n), rise = Math.sin(Math.PI * i / n) ** .6;
      for (let j = 0; j <= rows; j++) {
        const k = j / rows, d = lo(s) - 30 - k * k * 80 - R() * 5 - 16 * noise(i / 3, j / 3), y = -2 + rise * (Y(s) + 34) * Math.min(1, k * 1.35) * (.8 + .4 * noise(i / 4, 3)) + (R() - .5) * 3;
        const v = V(s, d, k === 0 ? -6 : y); cp.push(v.x, v.y, v.z);
        const col = tmpC.copy(rock[k > .72 || noise(i / 2, j / 1.5) > .74 ? 3 + (R() * 2 | 0) : noise(i * 1.3, 4) * 2.99 | 0]); cc.push(col.r, col.g, col.b);
        if (i && j) { const a = i * (rows + 1) + j; ci.push(a - rows - 2, a - 1, a - rows - 1, a - rows - 1, a - 1, a); }
      }
    }
    const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), 520), one = new THREE.Object3D(), green = ['#3b5a2c', '#4d6b33', '#2f4a28', '#5d7a3a'].map(c => new THREE.Color(c));
    for (let t = 0; t < 520; t++) {
      const i = R() * (n - 2) + 1 | 0, j = R() < .16 ? 1 : 7 + (R() * (rows - 6) | 0), k = (i * (rows + 1) + j) * 3, r = 2.2 + R() * 3.4;
      one.position.set(cp[k] + (R() - .5) * 8, cp[k + 1] + r * .4, cp[k + 2] + (R() - .5) * 8); one.scale.set(r, r * (.7 + R() * .5), r); one.rotation.y = R() * 6; one.updateMatrix(); crowns.setMatrixAt(t, one.matrix); crowns.setColorAt(t, green[R() * 4 | 0]);
    }
    crowns.computeBoundingSphere(); g.add(crowns);
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); cg.setIndex(ci);
    const flatG = cg.toNonIndexed(); flatG.computeVertexNormals(); g.add(new THREE.Mesh(flatG, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })));
    const white = lam('#eef0ea', { emissive: '#3a3c38' }), teal = lam('#2f8f78', { emissive: '#0e3028' }), bar = (a, b, r, m) => { const x = new THREE.Mesh(unit, m); x.position.addVectors(a, b).multiplyScalar(.5); x.scale.set(r, r, a.distanceTo(b)); x.lookAt(b); g.add(x); };
    const side = s => lo(s) - 17, deck = s => Y(s) - 5, ends = [24640, 24930], high = s => Y(s) + 24;
    for (const s of ends) {
      for (const u of [-4, 4]) bar(V(s, side(s) + u, -4), V(s, side(s) + u * .7, high(s)), 2.2, white);
      for (const y of [Y(s) + 8, Y(s) + 16, high(s) - .5]) bar(V(s, side(s) - 4, y), V(s, side(s) + 4, y), 1.3, teal);
    }
    for (const u of [-3, 3]) {
      let last = null;
      for (let i = 0; i <= 24; i++) {
        const k = i / 24, s = lerp(ends[0], ends[1], k), y = lerp(deck(s) + 9, high(s), (2 * k - 1) ** 2), v = V(s, side(s) + u, y);
        if (last) { bar(last, v, .7, white); bar(last.clone().setY(deck(s) + 1), v.clone().setY(deck(s) + 1), 1.2, teal); }
        bar(v, V(s, side(s) + u, deck(s) + 1), .22, white); last = v;
      }
      for (const [s, out] of [[ends[0], -60], [ends[1], 60]]) bar(V(s, side(s) + u, high(s)), V(s + out, side(s) + u, deck(s) - 3), .7, white);
    }
    return { g, base, concM, glow, glow2 };
  };

  const hills = [[peaks(world, 5, 8600, 120, 720), '#4f6684', .5], [peaks(world, 17, 8300, 30, 360), '#3d5a58', .6]];
  let span = null;
  return {
    chunks: [walls, towers, banks(env, cutH)],
    update(dt, st) {
      const night = dark.value;
      uNight.value = night; wetM.opacity = .5 * night;
      for (const [k, m] of signs.entries()) m.color.setScalar(.72 + .55 * night);
      lipM.color.set('#8fa99a').lerp(tmpC.set('#7dffd0'), night);
      if (!hills[0][0].parent) st.scene.add(...hills.map(h => h[0]));
      for (const [m, col, k] of hills) { m.visible = !urban(st.s) || st.s > 41000; m.position.set(st.cam.position.x, -st.o.y, st.cam.position.z); if (st.scene.fog) m.material.color.copy(st.scene.fog.color).lerp(tmpC.set(col), k * (1 - .7 * night)); }
      const near = st.s > BRIDGE.from - 4000 && st.s < BRIDGE.to + 600;
      if (near && !span) { span = arch(); st.scene.add(span.g); }
      if (span) {
        span.g.visible = near; span.g.position.set(span.base.x - st.o.x, -st.o.y, span.base.z - st.o.z);
        span.glow.color.set('#9a9c98').lerp(tmpC.set('#5fe0ff'), night); span.glow2.color.set('#9a9c98').lerp(tmpC.set('#ffae4a'), night);
      }
    },
  };
}

export default world => freeway(world, route(world));
