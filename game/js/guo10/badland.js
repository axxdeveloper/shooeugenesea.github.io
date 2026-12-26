import * as THREE from 'three';
import { rng, noise, smooth } from '../track.js';
import { canvasTex } from '../freeway/scenery.js';

const ridged = (x, y) => 1 - Math.abs(noise(x, y) * 2 - 1);
const VOLCANO = [[16420, 30, 8.5, 21], [16505, 52, 5.5, 15]];

function rillMap() {
  const N = 1024, R = rng(907), paths = [];
  const walk = (x, y, dir, len, w) => {
    const pts = [[x, y]];
    for (let t = 0; t < len; t += 18) { dir += (R() - .5) * .7 - dir * .12; x += Math.sin(dir) * 18; y -= Math.cos(dir) * 18; pts.push([x, y]); if (w > 6 && R() < .34) walk(x, y, dir + (R() < .5 ? -1 : 1) * (.6 + R() * .5), (len - t) * (.25 + R() * .4), w * .55); }
    paths.push([pts, w]);
  };
  for (let i = 0; i < 17; i++) walk((i + R() * .7) * N / 17, N * R(), (R() - .5) * .3, N * (.55 + R() * .5), 13 + R() * 14);
  const t = canvasTex(N, N, x => {
    x.fillStyle = '#d6d6d6'; x.fillRect(0, 0, N, N); x.lineCap = 'round'; x.lineJoin = 'round';
    for (const [k, style] of [[2.4, 'rgba(255,255,255,.45)'], [1.35, 'rgba(120,120,120,.5)'], [.75, 'rgba(60,60,60,.7)'], [.3, 'rgba(10,10,10,.8)']]) for (const [pts, w] of paths) for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      x.strokeStyle = style; x.lineWidth = w * k; x.beginPath(); pts.forEach(([px, py], i) => i ? x.lineTo(px + ox, py + oy) : x.moveTo(px + ox, py + oy)); x.stroke();
    }
    for (let i = 0; i < 9000; i++) { const v = 90 + R() * 165 | 0; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(R() * N, R() * N, 2 + R() * 5, 2 + R() * 7); }
  });
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

function mud() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }), map = rillMap();
  m.onBeforeCompile = sh => {
    sh.uniforms.rillT = { value: map };
    sh.vertexShader = 'attribute vec3 gp; varying vec3 vGp; varying vec3 vOn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGp = gp; vOn = normal;');
    sh.fragmentShader = `varying vec3 vGp; varying vec3 vOn; uniform sampler2D rillT;
float rh(vec2 p) { return texture2D(rillT, p / 13.).r * .7 + texture2D(rillT, p / 4.3 + .37).r * .3; }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
 vec3 an = abs(normalize(vOn)); float kx = step(an.z, an.x), steep = smoothstep(.015, .16, 1. - an.y);
 vec2 side_ = vec2(mix(vGp.x, vGp.z, kx), vGp.y), flat_ = vGp.xz * .7;
 float h0 = mix(.62 + .45 * (rh(flat_) - .62), rh(side_), steep), h1 = mix(.62 + .45 * (rh(flat_ + vec2(.12, 0.)) - .62), rh(side_ + vec2(.12, 0.)), steep);
 diffuseColor.rgb *= mix(vec3(.5, .5, .47), vec3(1.16), smoothstep(.2, .85, h0));`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 vec3 across = (viewMatrix * vec4(mix(vec3(1, 0, 0), vec3(0, 0, 1), kx * steep), 0.)).xyz;
 normal = normalize(normal + across * clamp((h0 - h1) * 4.5, -1., 1.) + (viewMatrix * vec4(0., .38, 0., 0.)).xyz);`);
  };
  m.customProgramCacheKey = () => 'g10mud2';
  return m;
}

function bamboo() {
  const R = rng(41), p = [], col = [], c = new THREE.Color();
  const tri = (a, b, d, tone) => { p.push(...a, ...b, ...d); c.set(tone); for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b); };
  for (let k = 0; k < 16; k++) {
    const a = R() * 6.283, lean = 1 + R() * 2.6, high = 3 + R() * 2.6, ox = (R() - .5) * 1.2, oz = (R() - .5) * 1.2;
    const at = t => [ox + Math.cos(a) * lean * t * t, high * (t - .22 * t * t * t), oz + Math.sin(a) * lean * t * t];
    for (let i = 0; i < 6; i++) { const u = at(i / 6), v = at((i + 1) / 6), w = .07 * (1 - i / 8); tri([u[0] - w, u[1], u[2]], [u[0] + w, u[1], u[2]], v, '#8a8446'); tri([u[0], u[1], u[2] - w], [u[0], u[1], u[2] + w], v, '#77713c'); }
    for (let i = 0; i < 26; i++) { const b = at(.35 + R() * .65), x = b[0] + (R() - .5) * .9, y = b[1] + (R() - .5) * .7, z = b[2] + (R() - .5) * .9; tri([x, y, z], [x + (R() - .5) * .9, y - .1 - R() * .3, z + (R() - .5) * .9], [x + .12, y + .08, z + .12], ['#728a3c', '#8c9a4a', '#a3a25c'][R() * 3 | 0]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return [g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#1d2410' })];
}

export function badlands(env, badland, P) {
  const { T, world, W, Y, offAt, tint } = env, lite = matchMedia('(pointer: coarse)').matches, mat = mud(), cane = bamboo();
  const hues = ['#a7aca8', '#8b908b', '#bdc1bb', '#8d9089', '#68713f'].map(c => new THREE.Color(c));
  const spot = (q, s, e, side) => { const off = side < 0 && offAt(s) ? -offAt(s) : 0; return side > 0 ? W(s) + e : -e - off; };
  const made = (q, pos, gp, col, ix) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('gp', new THREE.Float32BufferAttribute(gp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); q.group.add(new THREE.Mesh(g, mat));
  };

  function ground(q, side) {
    const { s0, s1 } = q; if (s1 < 14400 || s0 > 20200) return;
    const step = lite ? 4.4 : 2.8, J = lite ? 40 : 58, n = Math.max(1, Math.ceil((s1 - s0) / step)), R = rng(q.i * 331 + 11 + side), tufts = [], canes = [], col = new THREE.Color();
    const pos = [], gp = [], colr = [], ix = [], live = [];
    for (let i = 0; i <= n; i++) {
      const s = s0 + (s1 - s0) * i / n, k = T.inTunnel(s) ? 0 : badland(s), off = side < 0 && offAt(s) ? -offAt(s) : 0, bend = T.curve(s) * side, max = bend > 0 ? Math.min(200, .8 / bend - off) : 200;
      for (let j = 0; j <= J; j++) {
        const e = Math.min(max, 8 + 192 * (j / J) ** 1.35), d = spot(q, s, e, side), l = q.at(s, d, 0), gx = l.x + q.origin.x, gz = l.z + q.origin.z;
        const base = world.land.meshY(gx, gz), y0 = base ?? Y(s) - 2;
        let h = 0, r1 = 0, r2 = 0, keep = 0;
        if (k > 0 && base !== null) {
          keep = k * smooth(9, 26, e) * (1 - smooth(160, 198, e)) * smooth(8, 24, world.roadDist(gx, gz));
          if (side < 0) for (const [at, far] of VOLCANO) keep *= smooth(22, 40, Math.hypot(s - at, e - far));
          if (keep > 0) {
            const wx = gx + 30 * (noise(gx / 55, gz / 55) - .5), wz = gz + 30 * (noise(gx / 49 + 5, gz / 49) - .5), mass = smooth(.2, .66, noise(wx / 105, wz / 105));
            r1 = ridged(wx / 36, wz / 36) ** 2; r2 = ridged(wx / 14 + 9, wz / 14) ** 2; const r3 = ridged(wx / 6, wz / 6 + 4) ** 2;
            h = keep * mass * (1.5 + (side < 0 ? 15 : 11) * r1 * Math.sqrt(r1) + 10 * r1 * r2 + 4.5 * (.3 + r1) * r2 + 2 * r3 * (.3 + r2)) * (.65 + .5 * smooth(20, 80, e)) * (.66 + .34 * Math.sqrt(Math.abs(noise(wx / 8, wz / 8) * 2 - 1))) * (.7 + .3 * Math.sqrt(Math.abs(noise((s + 7 * noise(e / 11, s / 23)) / 4.6, e / 26 + side * 3) * 2 - 1)));
          }
        }
        const y = keep > 0 ? y0 + h + .18 - (keep < .12 ? (.12 - keep) * 20 : 0) : y0 - 2.2;
        pos.push(l.x, y - q.origin.y, l.z); gp.push(gx % 1040, y, gz % 1040);
        col.copy(hues[h < 1.6 ? 3 : r2 > .55 ? 2 : r1 < .25 ? 1 : 0]);
        if (h >= 1.6 && h < 5) col.lerp(hues[3], (5 - h) / 5);
        if (h > 8 && r1 > .55 && noise(gx / 8, gz / 8) > .6) col.lerp(hues[4], .7);
        col.multiplyScalar((.92 + .16 * noise(gx / 9, gz / 9)) * (h >= 5 ? .85 + .22 * Math.min(1, r2 + r1 * .5) : 1)); colr.push(col.r, col.g, col.b);
        live.push(keep > .1);
        if (keep > .25 && e < 70 && canes.length < 44 && (h < 2.5 ? R() < .035 : h > 8 && r1 > .6 && R() < .03)) { const z = .8 + R() * .7; canes.push([s, d, y - .2, z, z * (.8 + R() * .4), z, R() * 6, tint('#c9cbb0', R())]); }
        if (keep > .2 && h < 1.5 && e < 60 && R() < .025) tufts.push([s + (R() - .5) * 2, d, y, .4 + R() * .6, .3 + R() * .4, .4 + R() * .6, R() * 6, tint('#9aa25a', R())]);
        if (h > 7 && r1 > .5 && e < 120 && R() < (lite ? .05 : .11)) tufts.push([s + (R() - .5) * 2, d + (R() - .5) * 2, y, .5 + R() * .6, .35 + R() * .4, .5 + R() * .6, R() * 6, tint(R() < .5 ? '#8c9a4a' : '#a8aa62', R())]);
      }
      if (i) for (let j = 0; j < J; j++) {
        const b = i * (J + 1) + j, a = b - J - 1; if (!(live[a] || live[b] || live[a + 1] || live[b + 1])) continue;
        if (side > 0) ix.push(a, a + 1, b, a + 1, b + 1, b); else ix.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    if (ix.length) made(q, pos, gp, colr, ix);
    if (tufts.length) q.inst(...P.bush, tufts);
    if (canes.length) q.inst(...cane, canes);
  }

  function volcanoes(q) {
    for (const [at, e, high, wide] of VOLCANO) {
      if (at < q.s0 || at >= q.s1) continue;
      const off = offAt(at) ? -offAt(at) : 0, c = q.at(at, -e - off, 0), cx = c.x + q.origin.x, cz = c.z + q.origin.z, y0 = (world.land.meshY(cx, cz) ?? Y(at) - 3) - .4;
      const N = 56, rings = [[wide * 1.7, .15], [wide * 1.15, high * .12], [wide * .72, high * .36], [wide * .42, high * .68], [wide * .22, high * .93], [wide * .17, high], [wide * .12, high * .86], [0, high * .86]];
      const pos = [], gp = [], colr = [], ix = [], col = new THREE.Color();
      rings.forEach(([r, h], j) => {
        for (let i = 0; i <= N; i++) {
          const a = (i % N) / N * Math.PI * 2, k = r * (.88 + .24 * noise(Math.cos(a) * 3 + j * .4, Math.sin(a) * 3)), y = y0 + h + (j && j < 6 ? (noise(i % N * .8, j) - .5) * .7 : 0);
          pos.push(c.x + Math.cos(a) * k, y - q.origin.y, c.z + Math.sin(a) * k); gp.push((cx + Math.cos(a) * k) % 1040, y, (cz + Math.sin(a) * k) % 1040);
          const wet = noise(Math.cos(a) * 7 + 3, Math.sin(a) * 7) > .62 && j > 0;
          col.copy(j >= 6 ? hues[1] : wet ? hues[1] : hues[j < 2 ? 3 : 0]).multiplyScalar(j >= 6 ? .72 : .95 + .1 * noise(i * .7, j * 3)); colr.push(col.r, col.g, col.b);
          if (i && j) { const t = j * (N + 1) + i; ix.push(t - N - 2, t - 1, t - N - 1, t - N - 1, t - 1, t); }
        }
      });
      made(q, pos, gp, colr, ix);
    }
  }
  return [q => ground(q, -1), q => ground(q, 1), volcanoes];
}
