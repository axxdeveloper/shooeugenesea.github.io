import * as THREE from 'three';
import { clamp } from '../track.js';

export const uDay = { value: 1 };

const HEAD = `
varying vec4 vTn; varying vec3 vView, vTan, vOut;
uniform float uDay;
float th(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float tn_(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(th(i), th(i + vec2(1, 0)), f.x), mix(th(i + vec2(0, 1)), th(i + vec2(1, 1)), f.x), f.y); }
float line_(float x, float per, float w, float fw) { float d = abs(fract(x / per + .5) - .5) * per; return (1. - smoothstep(w, w + fw * 1.5, d)) * min(1., per / (fw * 6. + .001)); }
float box_(vec2 p, vec2 c, vec2 r, vec2 fw) { vec2 d = smoothstep(r + fw, r - fw, abs(p - c)); return d.x * d.y; }
`;

const WALL = `
float s = vTn.x, h = vTn.y, out_ = vTn.z;
vec2 fw = vec2(fwidth(s), fwidth(h)) + .002;
float near = 1. - smoothstep(.04, .16, fw.x);
float n1 = tn_(vec2(s * .35, h * .9)), n2 = tn_(vec2(s * 2.3, h * 2.9)), n3 = tn_(vec2(s * 1.7, h * .28));
float tile = 1. - smoothstep(3.02, 3.02 + fw.y, h);
vec3 conc = vec3(.105, .1, .092) * (.72 + .5 * n1 + .22 * (n2 - .5) * near);
conc *= 1. - .3 * line_(h - 3.4, .62, .008, fw.y);
conc *= 1. - .42 * smoothstep(.52, .86, n3) * smoothstep(6.4, 3.6, h);
float soot = smoothstep(3.6, 6.2, h);
conc *= 1. - .62 * soot * (.7 + .6 * n1);
vec2 cell = floor(vec2(s / .6, h / .3));
vec3 pale = vec3(.6, .6, .52) * (1. + (th(cell) - .5) * .13 * near);
pale *= 1. - .3 * max(line_(s, .6, .006, fw.x), line_(h, .3, .006, fw.y));
pale += .1 * near * box_(vec2(fract(s / .6), fract(h / .3)), vec2(.3, .72), vec2(.18, .06), fw / .4);
float grime = smoothstep(1.9, .35, h) * (.35 + .65 * tn_(vec2(s * .8, h * 2.2)));
pale = mix(pale, vec3(.085, .07, .05), grime * .75);
pale *= 1. - .3 * smoothstep(.6, .9, n3) * smoothstep(.6, 2.9, h);
vec3 col = mix(conc, pale, tile);
col = mix(col, vec3(.028, .17, .11) * (.8 + .4 * n1), box_(vec2(0., h), vec2(0., 3.16), vec2(1., .13), vec2(.001, fw.y)));
col = mix(col, vec3(.075, .07, .062) * (.7 + .6 * n2), 1. - smoothstep(.42, .42 + fw.y, h));
col = mix(col, vec3(.4, .38, .32), .45 * box_(vec2(0., h), vec2(0., .46), vec2(1., .025), vec2(.001, fw.y)));
col *= 1. - .6 * line_(s, 10.5, .02, fw.x);
col += .05 * line_(s - .06, 10.5, .012, fw.x);
col *= 1. - .5 * line_(s, 2., .025, fw.x) * box_(vec2(0., h), vec2(0., 3.4), vec2(1., .07), vec2(.001, fw.y));
col = mix(col, vec3(.012), line_(h - 3.74 - .025 * sin(s * 3.14159), 40., .022, fw.y));
col = mix(col, vec3(.02), line_(h - 3.83 - .02 * sin(s * 3.14159 + 1.7), 40., .016, fw.y));

float ph = mod(s - 40., 150.) - .6;
if (vTn.w > .5 && ph > -1.6 && ph < 1.6 && h < 3.1) {
  vec2 p = vec2(ph, (h - 1.3) / .62 + 1.35) / vec2(.62, 1.);
  col = mix(col, vec3(.05), box_(p, vec2(0., 1.35), vec2(.62, .72), fw));
  col = mix(col, vec3(.75, .2, .012), box_(p, vec2(0., 1.35), vec2(.54, .64), fw));
  col = mix(col, vec3(.85), max(box_(p, vec2(0., 1.62), vec2(.3, .07), fw), max(box_(p, vec2(-.25, 1.5), vec2(.09, .1), fw), box_(p, vec2(.25, 1.5), vec2(.09, .1), fw))));
  col = mix(col, vec3(.02), box_(p, vec2(0., 1.08), vec2(.28, .2), fw));
  col = mix(col, vec3(.01, .34, .12) * 1.6, box_(p, vec2(0., 2.55), vec2(.62, .3), fw));
  col = mix(col, vec3(1.), max(box_(p, vec2(0., 2.62), vec2(.28, .05), fw), max(box_(p, vec2(-.23, 2.52), vec2(.07, .08), fw), box_(p, vec2(.23, 2.52), vec2(.07, .08), fw))));
}

float ds = mod(s + 4., 8.) - 4.;
float lower = .52 + .4 * exp(-ds * ds / 7.) * exp(-pow(h - 2.9, 2.) / 5.5);
float halo = exp(-ds * ds / 3.2) * exp(-pow(h - 4.85, 2.) / .75);
float mouth = uDay * exp(-out_ / 22.);
vec3 light = vec3(1.12, .98, .76) * (lower + .62 * halo) + vec3(.95, 1.05, 1.22) * 1.5 * mouth + vec3(1.5, 1.1, .55) * halo * .25;
col *= light;

float u = mod(s, 350.);
if (vTn.w * (mod(floor(s / 350.), 2.) * 2. - 1.) > .5 && u < 17. && h < 3.6) {
  float frame = box_(vec2(u, h), vec2(8.5, 0.), vec2(7.6, 3.05), fw);
  float open_ = box_(vec2(u, h), vec2(8.5, 0.), vec2(7.2, 2.72), fw);
  vec3 haz = mix(vec3(.8, .5, .015), vec3(.018), step(.5, fract((s + h) * 1.4)));
  col = mix(col, mix(haz, vec3(.36, .35, .31) * light, step(1.3, h) * (1. - box_(vec2(u, h), vec2(8.5, 0.), vec2(8., 1.3), fw))), frame);
  if (open_ > 0.) {
    vec3 rd = normalize(vView);
    vec3 r = vec3(dot(rd, vTan), dot(rd, vec3(viewMatrix[1].xyz)), dot(rd, vOut));
    float back = 2.6 / max(r.z, .02);
    float side = r.x > 0. ? (15.7 - u) / max(r.x, 1e-4) : (u - 1.3) / max(-r.x, 1e-4);
    float top = r.y > 0. ? (2.72 - h) / max(r.y, 1e-4) : h / max(-r.y, 1e-4);
    float t = min(back, min(side, top));
    vec3 q = vec3(u + r.x * t, h + r.y * t, r.z * t);
    vec3 in_;
    if (t == back) {
      in_ = vec3(.2, .2, .18) * (1. - .35 * line_(q.x, 1.2, .012, fw.x));
      in_ = mix(in_, vec3(.02, .5, .2), box_(q.xy, vec2(8.5, 1.75), vec2(1.1, .34), fw));
      in_ = mix(in_, vec3(.9), box_(q.xy, vec2(8.5, 1.75), vec2(.7, .07), fw));
      in_ = mix(in_, vec3(.62, .04, .02), box_(q.xy, vec2(12.4, .62), vec2(.42, .55), fw));
    } else if (t == side) in_ = vec3(.11, .108, .098);
    else in_ = r.y > 0. ? vec3(.07) : vec3(.05, .047, .042);
    in_ *= .45 + 1.5 * exp(-(pow(q.x - 8.5, 2.) / 26. + pow(q.y - 2.6, 2.) / 2.5 + pow(q.z - 1.3, 2.) / 2.));
    in_ += vec3(2.2, 1.9, 1.3) * box_(q.xy, vec2(8.5, 2.71), vec2(2.4, .04), fw) * step(q.z, 1.6);
    col = mix(col, in_, open_);
  }
}
diffuseColor.rgb = col;
`;

const FLOOR = `
float s = vTn.x, d = vTn.y, out_ = vTn.z, W = vTn.w;
float ds = mod(s + 4., 8.) - 4.;
float dd = min(abs(d - .9), abs(d - W + .9));
float pool = exp(-ds * ds / 3.2) * exp(-dd * dd / 7.);
float mouth = uDay * exp(-out_ / 15.);
float a = .68 * (1. - pool) + .12 * smoothstep(.9, -.6, min(d, W - d));
a *= 1. - .96 * mouth;
diffuseColor = vec4(mix(vec3(.003, .003, .007), vec3(.11, .095, .06), pool), a);
`;

function material(body, extra) {
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, ...extra });
  m.onBeforeCompile = sh => {
    sh.uniforms.uDay = uDay;
    sh.vertexShader = 'attribute vec4 tn; attribute vec4 frm; varying vec4 vTn; varying vec3 vView, vTan, vOut;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvTn = tn; vView = mvPosition.xyz; vTan = normalize((viewMatrix * vec4(frm.x, 0., frm.y, 0.)).xyz); vOut = normalize((viewMatrix * vec4(frm.z, 0., frm.w, 0.)).xyz);');
    sh.fragmentShader = HEAD + sh.fragmentShader.replace('#include <map_fragment>', body);
  };
  m.customProgramCacheKey = () => 'tunnelskin' + body.length;
  return m;
}

export function tunnelSkin(floorOn) {
  const wallM = material(WALL), floorM = material(FLOOR, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), trayM = new THREE.MeshBasicMaterial({ color: '#2b2a27', side: THREE.DoubleSide, fog: false });

  return function (q, T, arch) {
    const { s0, s1, at, group } = q, Y = s => T.roadY(s), W = s => T.width(s);
    const made = [];
    for (const tn of T.tunnels) {
      if (tn.shed) continue;
      const a = Math.max(s0, tn.s0), b = Math.min(s1, tn.s1); if (b - a < .5) continue;
      const bags = [0, 1, 2].map(() => ({ p: [], t: [], f: [], i: [], prev: null }));
      const base = Math.floor(a / 1050) * 1050, long = tn.len >= 600 ? 1 : 0;
      const row = (B, list) => {
        const n = B.p.length / 3, m = list.length;
        for (const [pos, t, f] of list) { B.p.push(pos.x, pos.y, pos.z); B.t.push(...t); B.f.push(...f); }
        if (B.prev !== null) for (let j = 0; j < m - 1; j++) B.i.push(B.prev + j, n + j, B.prev + j + 1, B.prev + j + 1, n + j, n + j + 1);
        B.prev = n;
      };
      const steps = Math.max(1, Math.ceil((b - a) / 4));
      for (let k = 0; k <= steps; k++) {
        const s = a + (b - a) * k / steps, v = clamp(s, 0, T.length - 1);
        if (!T.inTunnel(clamp(v, tn.s0 + .6, tn.s1 - .6))) { for (const B of bags) B.prev = null; continue; }
        const out = Math.min(70, s - tn.s0, tn.s1 - s), along = s - base, w = W(v), mid = at(s, w / 2, 0), h = mid.h, t = [Math.sin(h), -Math.cos(h)], r = [Math.cos(h), Math.sin(h)];
        row(bags[0], arch(v, .06).map(([d, y]) => { const side = d < w / 2 ? -1 : 1; return [at(s, d, y), [along, y - Y(v), out, long * side], [t[0], t[1], r[0] * side, r[1] * side]]; }));
        if (floorOn) row(bags[1], [-.75, w / 2, w + .75].map(d => [at(s, d, Y(v) + .036), [along, d, out, w], [0, 0, 0, 0]]));
        for (const [j, side] of [[2, -1]]) row(bags[j], [[-1.19, 3.5], [-.94, 3.5], [-.94, 3.62]].map(([d, y]) => [at(s, d, Y(v) + y), [0, 0, 0, side], [0, 0, 0, 0]]));
      }
      const right = { p: [], i: [], prev: null };
      for (let k = 0; k <= steps; k++) {
        const s = a + (b - a) * k / steps, v = clamp(s, 0, T.length - 1);
        if (!T.inTunnel(clamp(v, tn.s0 + .6, tn.s1 - .6))) { right.prev = null; continue; }
        const n = right.p.length / 3, w = W(v);
        for (const [d, y] of [[w + 1.19, 3.5], [w + .94, 3.5], [w + .94, 3.62]]) { const p = at(s, d, Y(v) + y); right.p.push(p.x, p.y, p.z); }
        if (right.prev !== null) for (let j = 0; j < 2; j++) right.i.push(right.prev + j, n + j, right.prev + j + 1, right.prev + j + 1, n + j, n + j + 1);
        right.prev = n;
      }
      const tray = bags[2], off = tray.p.length / 3; tray.p.push(...right.p); tray.i.push(...right.i.map(i => i + off));
      for (const [j, mat] of [[0, wallM], [1, floorM], [2, trayM]]) {
        const B = bags[j]; if (!B.i.length) continue;
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
        if (j < 2) g.setAttribute('tn', new THREE.Float32BufferAttribute(B.t, 4)), g.setAttribute('frm', new THREE.Float32BufferAttribute(B.f, 4));
        g.setIndex(B.i); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, mat); if (j === 1) m.renderOrder = 2; group.add(m); made.push(m);
      }
    }
    return made;
  };
}
