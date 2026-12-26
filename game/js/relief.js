import { cloud } from './daylight.js';
import { hides, lid } from './landmarks.js';
import { GROUNDTEX } from './flora-tex.js';
import * as THREE from 'three';
// The other routes bring their own relief and never ask this one for a height, so they skip the download.
const flat = /[?&]route=(east|nine|suhua|central|south|ali|wuling|guo5|guo3|guo3n|guo3c|guo6|guo10|yangjin|neicoast|nanhui|penghu|mazu|lanyu|kinmen|kenting|sunmoon)\b/.test(location.search);
const buf = flat ? null : await new Response((await (await fetch('relief.bin')).blob()).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
const len = flat ? 0 : new DataView(buf).getUint32(0, true), head = flat ? { c: [-165000, -24000, 450, 446, 725], f: [72, 32], t: [] } : JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
const [CX, CZ, CC, CNX, CNZ] = head.c, [FC, N] = head.f, TS = FC * N;
const undelta = (off, count, row) => { const a = new Int16Array(buf.slice(off, off + count * 2)); for (let i = 0; i < count; i += row) for (let j = 1; j < row; j++) a[i + j] += a[i + j - 1]; return a; };
const coarse = flat ? new Int16Array(CNX * CNZ) : undelta(4 + len, CNX * CNZ, CNX), fine = flat ? new Int16Array(0) : undelta(4 + len + CNX * CNZ * 2, head.t.length * N * N, N);
export const tiles = new Map(head.t.map(([i, j], k) => [i * 4096 + j, k * N * N]));
export const TILE = TS, CELL = FC;
const cAt = (i, j) => coarse[Math.max(0, Math.min(CNZ - 1, j)) * CNX + Math.max(0, Math.min(CNX - 1, i))];
export const coarseH = (x, z) => { const u = (x - CX) / CC, v = (z - CZ) / CC, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (cAt(i, j) * (1 - a) + cAt(i + 1, j) * a) * (1 - b) + (cAt(i, j + 1) * (1 - a) + cAt(i + 1, j + 1) * a) * b; };
const fAt = (i, j) => { const ti = Math.floor(i / N), tj = Math.floor(j / N), k = tiles.get(ti * 4096 + tj); return k === undefined ? coarseH(i * FC, j * FC) : fine[k + (j - tj * N) * N + i - ti * N]; };
export const height = (x, z) => { const u = x / FC, v = z / FC, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (fAt(i, j) * (1 - a) + fAt(i + 1, j) * a) * (1 - b) + (fAt(i, j + 1) * (1 - a) + fAt(i + 1, j + 1) * a) * b; };
export const night = { value: 0 };
const LAND = `
varying vec4 vLw; varying vec2 vWp; uniform float night;
uniform vec3 cloudy;
uniform sampler2D uGrass, uLitter, uRock, uCanopy;
#define GRASS_AVG vec3(.058, .107, .021)
#define ROCK_AVG vec3(.078, .074, .068)
float lh(vec2 p){ p = mod(p, 911.); vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ln2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(lh(i), lh(i + vec2(1, 0)), f.x), mix(lh(i + vec2(0, 1)), lh(i + 1.), f.x), f.y); }
vec3 rgb(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
float fine(float size, float px){ return clamp(1.6 - px / size * 2., 0., 1.); }
float line(float d, float w, float px){ return clamp((w - d) / px + .5, 0., 1.) * min(1., 2. * w / px); }
vec3 land(vec2 p, vec4 w, float px){
  float a = ln2(p / 41.), b = mix(.5, ln2(p / 6.3), fine(6., px)), c = ln2(p / 137. + 7.);
  float tuft = mix(.5, ln2(p / 1.3), fine(1.3, px)), blade = .5;
  vec3 near = texture2D(uGrass, p / 3.7).rgb / GRASS_AVG;
  vec3 col = mix(rgb(46., 68., 30.), rgb(90., 104., 48.), smoothstep(.2, .8, a * .6 + c * .4)) * mix(vec3(1.), near, .75) * (.7 + .6 * c);
  col = mix(col, texture2D(uLitter, p / 4.6).rgb * .9, smoothstep(.58, .8, ln2(p / 19. + 41.) * .7 + ln2(p / 4.7) * .3) * .7);
  vec3 bush = texture2D(uCanopy, p / 14.).rgb;
  col = mix(col, bush * 1.25, smoothstep(.52, .66, ln2(p / 29. + 3.)) * .85);
  col = mix(col, rgb(146., 126., 88.) * (.7 + .3 * b + .3 * tuft), smoothstep(.66, .86, c) * .5);
  float mosaic = ln2(p / 290. + 31.), town = smoothstep(mosaic - .08, mosaic + .08, w.y * 1.25 - .17);
  if (w.x > .01) {
    float cx = floor(p.x / 104.), oz = p.y + lh(vec2(cx, 3.)) * 47., cz = floor(oz / 47.), r = lh(vec2(cx, cz)), r2 = lh(vec2(cz, cx + 17.));
    vec3 f = r < .34 ? rgb(112., 142., 54.) : r < .56 ? rgb(70., 108., 46.) : r < .63 ? rgb(146., 156., 74.) : r < .85 ? rgb(118., 148., 138.) : r < .87 ? rgb(116., 106., 76.) : rgb(92., 126., 62.);
    f *= .98 + .34 * r2 + .16 * (a - .5);
    float rows = abs(fract((r2 > .5 ? p.x : p.y) / 2.4) - .5) * 2.; f *= 1. + (rows - .5) * .34 * fine(2.4, px);
    f *= .86 + .28 * b;
    if (r >= .63 && r < .85) f = mix(f, rgb(76., 112., 54.), step(.72, abs(fract(p.y / 1.1) - .5) * 1.4 + .3 * ln2(p / 2.)) * fine(1.1, px));
    float dx = min(mod(p.x, 104.), 104. - mod(p.x, 104.)), dz = min(mod(oz, 47.), 47. - mod(oz, 47.));
    f = mix(f, rgb(156., 150., 118.), line(min(dx, dz), .8, px));
    float canal = abs(mod(p.x + 6., 416.) - 6.); f = mix(f, rgb(170., 168., 156.), line(canal, 3., px)); f = mix(f, rgb(78., 104., 98.), line(canal, 1.7, px));
    float road = abs(mod(p.y + lh(vec2(floor(p.x / 700.), 9.)) * 300., 330.) - 6.); f = mix(f, rgb(132., 130., 124.), line(road, 2.6, px));
    float hedge = lh(vec2(cx + 5., cz)) > .86 ? abs(dz - 3.) : 99.; f = mix(f, rgb(44., 68., 34.) * (.6 + .8 * b), line(hedge, 2.6, px));
    col = mix(col, f, w.x);
  }
  if (w.z > .01) {
    float n = mix(.5, ln2(p / 9.), fine(9., px)) * .55 + mix(.5, ln2(p / 31.), fine(31., px)) * .3 + ln2(p / 180.) * .45 - .15;
    vec3 t = mix(rgb(28., 48., 24.), rgb(88., 114., 48.), clamp(n * 1.5 - .25, 0., 1.));
    t = mix(t, rgb(106., 122., 60.), smoothstep(.66, .8, ln2(p / 260. + 3.)) * .6);
    t = bush * (.7 + 1.1 * n);
    col = mix(col, t, smoothstep(.2, .8, w.z + (a - .5) * .5));
  }
  if (town > .01) {
    vec2 wp = p + vec2(ln2(p / 61.), ln2(p / 53. + 4.)) * 22., g = wp / vec2(17., 13.); g.x += lh(vec2(floor(g.y), 2.)); vec2 i = floor(g), q = fract(g); float r = lh(i + 71.);
    vec3 roof = r < .2 ? rgb(164., 160., 150.) : r < .28 ? rgb(136., 90., 78.) : r < .36 ? rgb(96., 116., 132.) : r < .42 ? rgb(98., 126., 112.) : r < .58 ? rgb(180., 178., 172.) : r < .74 ? rgb(114., 112., 106.) : rgb(70., 96., 48.);
    float gap = line(min(min(q.x, 1. - q.x) * 17., min(q.y, 1. - q.y) * 13.), 1.2 + 2.6 * lh(i), px);
    vec3 u = mix(roof * (.85 + .3 * b), rgb(96., 96., 92.), gap);
    u = mix(rgb(128., 126., 114.) * (.8 + .4 * a), mix(u, rgb(124., 122., 112.), .45), fine(17., px * .6));
    col = mix(col, u, town);
  }
  if (w.w > .01) {
    vec2 q = vec2(p.x / 330., p.y / 62.) + vec2(ln2(p / 210.), ln2(p / 170. + 9.)) * 2.4;
    float n = ln2(q) * .7 + ln2(q * 2.3) * .3, wet = 1. - smoothstep(.04 - px / 400., .048 + px / 200., abs(n - .5));
    vec3 bed = mix(rgb(84., 80., 70.), rgb(142., 134., 116.), ln2(p / 23.)) * (.6 + .4 * b + .4 * tuft);
    bed = mix(bed, rgb(170., 163., 146.), smoothstep(.55, .8, ln2(q * vec2(1.6, 2.4) + 11.)) * .6);
    bed *= .75 + .5 * mix(.5, ln2(p / 2.7), fine(2.7, px * 1.6));
    bed = mix(bed, rgb(96., 118., 62.) * (.7 + .6 * b), smoothstep(.58, .74, ln2(p / 95. + 5.)));
    float peb = mix(.5, ln2(p / .7), fine(.7, px)), bar = smoothstep(.45, .7, ln2(q * vec2(3.2, 5.) + 3.));
    bed *= .7 + .6 * peb; bed = mix(bed, rgb(188., 182., 168.) * (.7 + .6 * mix(.5, ln2(p / 1.9), fine(1.9, px))), bar * .5);
    bed = mix(bed, rgb(92., 112., 108.) * (.85 + .3 * mix(.5, ln2(p * vec2(.9, .25)), fine(1.1, px))), wet);
    bed = w.w > 1.5 ? rgb(92., 122., 136.) * (.9 + .2 * ln2(p / 400.)) : bed;
    col = mix(col, bed, clamp(w.w, 0., 1.));
  }
  return col * .7;
}
float lights(vec2 p, vec4 w, float px){ vec2 g = floor(p / 26.), q = p - (g + .25 + .5 * vec2(lh(g + 9.), lh(g + 17.))) * 26.; float r = max(1.1, px * .8); return night * step(.55, lh(g + 5.)) * w.y * (1. - smoothstep(r * .5, r, length(q))) * min(1., 2.6 / r) * 2.2; }
`;
const clouded = s => { s.uniforms.cloudy = cloud; s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', 'vec2 cq = vWp + cloudy.xy; diffuseColor.rgb *= 1. - cloudy.z * smoothstep(.5, .64, ln2(cq / 540.) * .68 + ln2(cq / 190.) * .32);\n#include <lights_fragment_begin>'); };
const patch = (s, far) => {
  s.uniforms.night = night; Object.assign(s.uniforms, GROUNDTEX);
  s.vertexShader = 'attribute vec4 lw; varying vec4 vLw; varying vec2 vWp;\n' + (far ? 'varying vec2 vFar;\n' : '') + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vLw = lw; vWp = uv;' + (far ? `
    vec4 w4 = modelMatrix * vec4(transformed, 1.); float rr = length(w4.xz - cameraPosition.xz); vFar = vec2(rr, w4.y); w4.y += .35 * max(0., w4.y) * smoothstep(9000., 30000., rr); w4.y -= rr * rr / 14640000. + 22. * (1. - smoothstep(2600., 4800., rr)); gl_Position = projectionMatrix * viewMatrix * w4; gl_Position.z = (clamp(rr / 200000., 0., 1.) * 2. - 1.) * gl_Position.w;` : ''));
  s.fragmentShader = LAND + (far ? 'varying vec2 vFar;\n' : '') + s.fragmentShader
    .replace('#include <color_fragment>', `${far ? 'if (vFar.x < 1400.) discard;\n' : ''}float px = max(sqrt(length(dFdx(vWp)) * length(dFdy(vWp))), .05); vec3 grain = diffuseColor.rgb; diffuseColor.rgb = land(vWp, vLw, px)${far ? '' : ' * mix(vec3(1.), grain * 1.5, fine(1.2, px))'};`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1., .72, .4) * lights(vWp, vLw, px);')
    .replace('#include <fog_fragment>', far ? `
    float peak = smoothstep(5000., 22000., vFar.x) * smoothstep(120., 800., vFar.y), hz = (1. - exp(-vFar.x / 105000.)) * (1. - .45 * clamp(vFar.y / 3200., 0., 1.));
    float far_ = smoothstep(14000., 80000., vFar.x), shade = dot(gl_FragColor.rgb, vec3(.33)) / max(dot(fogColor, vec3(.33)), .05);
    vec3 ridge = fogColor * mix(vec3(.13, .23, .36), vec3(.46, .62, .86), far_) * (.82 + .5 * clamp(shade, 0., .7));
    ridge = mix(ridge, fogColor * vec3(.8, .88, .98), (1. - smoothstep(100., 1500., vFar.y)) * smoothstep(24000., 60000., vFar.x) * .7);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, ridge, peak * .92);
    hz *= 1. - .65 * peak;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * mix(vec3(1.), vec3(.8, .88, 1.), smoothstep(5000., 30000., vFar.x)), hz);` : '#include <fog_fragment>');
  clouded(s);
};
export const landMaterial = () => { const m = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .8 }); m.onBeforeCompile = s => patch(s, false); m.customProgramCacheKey = () => 'land'; return m; };
const farMat = new THREE.MeshLambertMaterial(); farMat.onBeforeCompile = s => patch(s, true); farMat.customProgramCacheKey = () => 'farland';
const tinted = (g, f) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...f(p.getY(i))); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
const HOUSE = tinted(new THREE.BoxGeometry(1, 1.16, 1).toNonIndexed().translate(0, .42, 0), y => y > .99 ? [.45, .45, .45] : [1, 1, 1]), CROWN = tinted(new THREE.IcosahedronGeometry(1.1, 0).translate(0, .6, 0), y => y > .6 ? [1.25, 1.3, 1] : [.7, .75, .7]);
const scatterMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
const WALLS = ['#bdb8ac', '#a89f8f', '#c9c6be', '#9d7566', '#7d8c99', '#8f9a8c', '#d6d2c6'].map(h => new THREE.Color(h)), LEAVES = ['#2c4420', '#39522a', '#46602c', '#243a1e', '#56682f'].map(h => new THREE.Color(h));
const geometry = (v, n, u, w, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('lw', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix); return g; };
const normal = (h, x, z, e, out) => { const a = h(x + e, z) - h(x - e, z), b = h(x, z + e) - h(x, z - e), l = Math.hypot(a, 2 * e, b); out.push(-a / l, 2 * e / l, -b / l); };
function farGeometry(T) {
  const B = 4, bx = (CNX - 1) / B | 0, bz = (CNZ - 1) / B | 0, step = new Uint8Array(bx * bz), H = (i, j) => { const x = CX + i * CC, z = CZ + j * CC, h = cAt(i, j), q = T.near(x, z); return q.dist < 750 ? Math.min(h, T.at(T.gy, q.s)) - 30 : h; };
  for (let J = 0; J < bz; J++) for (let I = 0; I < bx; I++) { let lo = 1e9, hi = -1e9; for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) { const h = cAt(I * B + i, J * B + j); lo = Math.min(lo, h); hi = Math.max(hi, h); } step[J * bx + I] = hi - lo < 7 ? 4 : T.sideDist(CX + (I + .5) * B * CC, CZ + (J + .5) * B * CC) > 14000 ? 2 : 1; }
  const v = [], n = [], u = [], w = [], ix = []; let m = 0;
  for (let J = 0; J < bz; J++) for (let I = 0; I < bx; I++) {
    const s = step[J * bx + I], k = B / s;
    for (let j = 0; j <= k; j++) for (let i = 0; i <= k; i++) {
      const gi = I * B + i * s, gj = J * B + j * s, x = CX + gi * CC, z = CZ + gj * CC; let h = H(gi, gj);
      const edge = i === 0 ? [I - 1, J, gj, 1] : i === k ? [I + 1, J, gj, 1] : j === 0 ? [I, J - 1, gi, 0] : j === k ? [I, J + 1, gi, 0] : null;
      if (edge && edge[0] >= 0 && edge[1] >= 0 && edge[0] < bx && edge[1] < bz) { const [ei, ej, g, vert] = edge, os = step[ej * bx + ei], r = g % os; if (r) h = vert ? H(gi, gj - r) * (1 - r / os) + H(gi, gj - r + os) * (r / os) : H(gi - r, gj) * (1 - r / os) + H(gi - r + os, gj) * (r / os); }
      v.push(x, h, z); u.push(x, z); normal(coarseH, x, z, CC * Math.max(1, s / 2), n); w.push(...T.land(x, z, cAt(gi, gj), coarseH, CC));
    }
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const a = m + j * (k + 1) + i, b = a + 1, c = a + k + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
    m += (k + 1) * (k + 1);
  }
  return geometry(v, n, u, w, ix);
}
export class Terrain {
  constructor(scene, T, mat) {
    this.scene = scene; this.T = T; this.mat = mat; this.made = new Map(); this.o = { x: 0, y: 0, z: 0 };
    const g = farGeometry(T); this.far = new THREE.Mesh(g, farMat); this.far.frustumCulled = false; this.far.renderOrder = -1; this.far.onAfterRender = r => r.clearDepth(); scene.add(this.far);
  }
  tile(i, j) {
    const T = this.T, v = [], n = [], u = [], w = [], ix = [], x0 = i * TS, z0 = j * TS, hs = new Float32Array((N + 3) * (N + 3)), at = (a, b) => hs[(b + 1) * (N + 3) + a + 1];
    for (let b = -1; b <= N + 1; b++) for (let a = -1; a <= N + 1; a++) hs[(b + 1) * (N + 3) + a + 1] = Math.min(T.surface(x0 + a * FC, z0 + b * FC), lid(T, x0 + a * FC, z0 + b * FC) - .5, T.floor?.(x0 + a * FC, z0 + b * FC) ?? Infinity);
    for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) {
      const x = x0 + a * FC, z = z0 + b * FC, p = at(a + 1, b) - at(a - 1, b), q = at(a, b + 1) - at(a, b - 1), l = Math.hypot(p, 2 * FC, q);
      v.push(a * FC, at(a, b), b * FC); n.push(-p / l, 2 * FC / l, -q / l); u.push(x, z); w.push(...T.land(x, z, height(x, z), height, FC));
    }
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const k = b * (N + 1) + a; ix.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); }
    const m = new THREE.Mesh(geometry(v, n, u, w, ix), this.mat); m.geometry.computeBoundingSphere(); m.renderOrder = 2;
    let seed = (i * 73856093 ^ j * 19349663) >>> 0; const R = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296, houses = [], crowns = [], D = new THREE.Object3D();
    for (let k = 0; k < 900; k++) {
      const a = R() * N, b = R() * N, c = (Math.floor(b) * (N + 1) + Math.floor(a)) * 4, field = w[c], town = w[c + 1], wood = w[c + 2], x = x0 + a * FC, z = z0 + b * FC;
      if (w[c + 3] > .1) continue; const q = T.near(x, z); if (q.dist < 480 || T.town?.(x, z) || hides(T, x, z, height(x, z) + 9)) continue;
      const fa = Math.floor(a), fb = Math.floor(b), ta = a - fa, tb = b - fb, y = (at(fa, fb) * (1 - ta) + at(fa + 1, fb) * ta) * (1 - tb) + (at(fa, fb + 1) * (1 - ta) + at(fa + 1, fb + 1) * ta) * tb;
      if (R() < town) for (let e = 0; e < 3; e++) houses.push([x + (R() - .5) * 46, y - .8, z + (R() - .5) * 46, 8 + R() * 14, field < .25 && R() < .04 * town ? 26 + R() * 30 : 4 + R() * (field > .45 ? 4 : 9), 7 + R() * 9, R() < .7 ? 0 : R() * 3, WALLS[R() * WALLS.length | 0]]);
      else if (R() < wood * .45 + .3) { const n = wood > .4 ? 1 : 3, ang = R() < .5 ? 0 : 1.571; for (let e = 0; e < n; e++) { const s = (wood > .4 ? 5.5 : 3) + R() * 3.5; crowns.push([x + (field > .4 ? Math.cos(ang) * e * 8 : (R() - .5) * 40), y - 1.5, z + (field > .4 ? Math.sin(ang) * e * 8 : (R() - .5) * 40), s, s * (wood > .4 ? .55 + R() * .35 : .8 + R() * .6), s, R() * 6, LEAVES[R() * LEAVES.length | 0]]); } }
    }
    for (const [geo, list] of [[HOUSE, houses], [CROWN, crowns]]) { if (!list.length) continue; const im = new THREE.InstancedMesh(geo, scatterMat, list.length); list.forEach(([x, y, z, sx, sy, sz, ry, c], k) => { D.position.set(x - x0, y, z - z0); D.rotation.y = ry; D.scale.set(sx, sy, sz); D.updateMatrix(); im.setMatrixAt(k, D.matrix); im.setColorAt(k, c); }); im.computeBoundingSphere(); m.add(im); }
    this.scene.add(m); return { m, x0, z0 };
  }
  update(s, o) {
    this.far.position.set(-o.x, -o.y, -o.z);
    const p = this.T.pos(s + 1500, 0, this.o), R = 4600, want = [];
    for (let i = Math.floor((p.x - R) / TS); i <= Math.floor((p.x + R) / TS); i++) for (let j = Math.floor((p.z - R) / TS); j <= Math.floor((p.z + R) / TS); j++) { const d = Math.hypot((i + .5) * TS - p.x, (j + .5) * TS - p.z), k = i * 4096 + j; if (d < R && tiles.has(k) && !this.made.has(k)) want.push([d, i, j, k]); }
    want.sort((a, b) => a[0] - b[0]);
    const jump = this.last === undefined || Math.abs(s - this.last) > 800; this.last = s;
    for (const [, i, j, k] of jump ? want : want.slice(0, 1)) this.made.set(k, this.tile(i, j));
    for (const [k, c] of this.made) { if (Math.hypot(c.x0 + TS / 2 - p.x, c.z0 + TS / 2 - p.z) > R + 900) { this.scene.remove(c.m); c.m.geometry.dispose(); for (const q of c.m.children) q.dispose(); this.made.delete(k); continue; } c.m.position.set(c.x0 - o.x, -o.y, c.z0 - o.z); }
  }
}
