import * as THREE from 'three';

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const late = new Map();
const load = (name, spare) => new Promise(done => { const i = new Image(), wait = setTimeout(() => done(spare()), 3000); i.onload = () => { clearTimeout(wait); done(i); late.get(name)?.(i); }; i.onerror = () => { clearTimeout(wait); done(spare()); }; i.src = `tex/${name}.webp`; });
const flat = colour => () => { const c = cv(4, 4), x = c.getContext('2d'); x.fillStyle = colour; x.fillRect(0, 0, 4, 4); return c; };
const drawn = () => {
  const c = cv(512, 512), x = c.getContext('2d');
  x.fillStyle = 'rgb(100,128,56)';
  for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(i * 85 + 43, row * 128 + 64, row ? 38 : 24, 60, 0, 0, 6.283); x.fill(); }
  x.strokeStyle = 'rgb(80,110,50)'; x.lineWidth = 5; for (let i = 0; i < 40; i++) { x.beginPath(); x.moveTo(505 - i * 6, 320); x.lineTo(470 - i * 6, i % 2 ? 285 : 355); x.stroke(); }
  return c;
};
const [sheet, grass, litter, rock] = await Promise.all([load('leaves', drawn), load('grass', flat('rgb(68,92,40)')), load('litter', flat('rgb(103,90,75)')), load('rock', flat('rgb(79,77,70)'))]);

const HUES = [['#0e4030', .38], ['#2c5416', .26], ['#587a1c', .3]];
const SHADES = HUES.map(([tint, mix]) => [['#000', .42], ['#000', .34], ['#000', .26], ['#000', .18], ['#000', .1], ['#000', .01], ['#b8d884', .1], ['#c6e294', .18]].map(([col, a]) => {
  const c = cv(256, 256), x = c.getContext('2d');
  x.drawImage(sheet, 0, 0, 256, 256);
  x.globalCompositeOperation = 'source-atop'; x.globalAlpha = mix; x.fillStyle = tint; x.fillRect(0, 0, 256, 256);
  x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, 256, 256);
  return c;
}));
const shadeOf = (t, h = 1) => SHADES[h][Math.max(0, Math.min(7, Math.round(t * 6)))];

export const leaf = (x, px, py, a, len, wid, t, row, i, h) => {
  x.save(); x.translate(px, py); x.rotate(a + Math.PI / 2);
  x.drawImage(shadeOf(t, h), (i % 6) * 42.5 + .5, row * 64 + .5, 41.5, 63, -wid / 2, -len / 2, wid, len);
  x.restore();
};

export const sprig = (x, px, py, a, len, wid, t) => {
  x.save(); x.translate(px, py); x.rotate(a + Math.PI);
  x.drawImage(shadeOf(t), 128.5, 128.5, 127, 63, -len, -wid / 2, len, wid);
  x.restore();
};

export const clump = (x, R, cx, cy, spread, twigs, per, size, lo, hi, row) => {
  const lobes = Array.from({ length: 8 }, (_, k) => { const a = k / 7 * 6.283 + R() * .7, d = k === 7 ? 0 : spread * (.5 + R() * .38); return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * .82, spread * (k === 7 ? .5 : .22 + R() * .24)]; });
  const sprigs = Array.from({ length: twigs }, (_, i) => {
    const [lx, ly, lr] = lobes[i % 8], a = R() * 6.283, r = Math.sqrt(R()) * lr, tx = lx + Math.cos(a) * r, ty = ly + Math.sin(a) * r * .9, deep = i % 8 === 7 || R() < .2;
    const up = Math.max(0, Math.min(1, .5 - (ty - cy) / (2 * spread))), own = .5 - (ty - ly) / (2 * lr);
    const tone = deep ? lo * .8 + .12 : lo + (hi - lo) * Math.max(.05, Math.min(1.1, up * .55 + own * .8 + R() * .18 - .13)) + .06, k = R();
    return [tx, ty, lx, ly, tone, deep ? 0 : k < .2 + up * .24 ? 2 : k > .8 ? 0 : 1, deep];
  }).sort((p, q) => q[6] - p[6] || q[1] - p[1]);
  const long = size * .7;
  for (const [tx, ty, lx, ly, tone, h] of sprigs) {
    const bx = lx + (cx - lx) * .4, by = ly + (cy - ly) * .4 + size * .5;
    x.strokeStyle = 'rgb(70,56,40)'; x.lineWidth = Math.max(.8, size * .07); x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(lx, ly, tx, ty); x.stroke();
    for (let i = 0; i < per; i++) {
      const turn = R() * 6.283, far = Math.sqrt(R()) * size * 1.15, len = long * (.7 + R() * .55), px = tx + Math.cos(turn) * far, py = ty + Math.sin(turn) * far * .8;
      leaf(x, px, py, turn + (R() - .5) * 1.1 + .35, len, len * (row === 0 ? .4 : .52), tone + (i / per - .5) * .16 + (R() < .05 ? .16 : 0), row, R() * 6 | 0, h);
    }
  }
};

export const leafShade = s => {
  s.fragmentShader = '#define LEAFY\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(.062, .115, .032), .6 * smoothstep(16., 110., length(vViewPosition)) * step(diffuseColor.r, diffuseColor.g));');
};

export const covered = (tex, cut = .42) => {
  const base = tex.image, levels = [base], limit = cut * 255;
  const share = d => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > limit) n++; return n / (d.length / 4); };
  const want = share(base.getContext('2d').getImageData(0, 0, base.width, base.height).data);
  let prev = base, w = base.width, h = base.height;
  while (w > 1 || h > 1) {
    w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
    const small = cv(w, h), sx = small.getContext('2d', { willReadFrequently: true }); sx.drawImage(prev, 0, 0, w, h); prev = small;
    const img = sx.getImageData(0, 0, w, h), d = img.data, hist = new Uint32Array(256);
    for (let i = 3; i < d.length; i += 4) hist[d[i]]++;
    let need = want * w * h, a = 255; while (a > 1 && (need -= hist[a]) > 0) a--;
    const k = Math.max(1, Math.min(4, (limit + 1) / a));
    for (let i = 3; i < d.length; i += 4) d[i] = Math.min(255, d[i] * k);
    const out = cv(w, h); out.getContext('2d').putImageData(img, 0, 0); levels.push(out);
  }
  tex.mipmaps = levels; tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
};

const tiled = (img, name) => { const t = new THREE.Texture(img); late.set(name, i => { if (t.image !== i) t.dispose(), t.image = i, t.needsUpdate = true; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

const canopy = () => {
  const S = 512, c = cv(S, S), x = c.getContext('2d');
  let seed = 977; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#1c2915'; x.fillRect(0, 0, S, S);
  const spots = Array.from({ length: 230 }, () => [R() * S, R() * S, 22 + R() * R() * 40, R()]);
  for (const [px, py, r, tone] of spots) for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
    if (px + ox < -r * 2 || px + ox > S + r * 2 || py + oy < -r * 2 || py + oy > S + r * 2) continue;
    let s = (px * 131 + py * 71 | 0) + 5; const Q = () => (s = (s * 16807) % 2147483647) / 2147483647;
    clump(x, Q, px + ox, py + oy, r * .8, 7, 9, r * .46, .08 + tone * .2, .4 + tone * .55, tone > .5 ? 1 : 0);
  }
  return tiled(c);
};

const tuftTex = () => {
  const c = cv(256, 256), x = c.getContext('2d');
  let seed = 41; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { const bx = 128 + (R() - .5) * 130, tx = bx + (R() - .5) * 120, ty = 40 + R() * 150, l = 20 + R() * 26; x.strokeStyle = `rgb(${l * 1.5 + R() * 30 | 0},${l * 2.3 + 20 | 0},${l * .7 | 0})`; x.lineWidth = 1.5 + R() * 2.5; x.beginPath(); x.moveTo(bx, 256); x.quadraticCurveTo(bx + (tx - bx) * .3, ty - 30, tx, ty + R() * 40); x.stroke(); }
  for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + (R() - .5) * 2.6, r = 20 + R() * 70, len = 20 + R() * 16; leaf(x, 128 + Math.cos(a) * r * 1.2, 250 + Math.sin(a) * r, a, len, len * .5, .15 + R() * .6, R() * 2 | 0, R() * 6 | 0); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return covered(t);
};

export const tufts = (() => {
  const pos = [], uv = [], nor = [], ix = [];
  for (let k = 0; k < 3; k++) {
    const a = k * 1.047, ux = Math.cos(a) * .6, uz = Math.sin(a) * .6, n = pos.length / 3;
    pos.push(-ux, -.08, -uz, ux, -.08, uz, ux, .95, uz, -ux, .95, -uz); uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) nor.push(0, 1, 0); ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix);
  const map = tuftTex(), mat = new THREE.MeshLambertMaterial({ map, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
  mat.customProgramCacheKey = () => 'tuft';
  return { g, mat };
})();

export const bushes = (() => {
  const c = cv(256, 256), x = c.getContext('2d');
  let seed = 63; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  clump(x, R, 128, 132, 94, 62, 16, 13, .18, .9, 1);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; covered(map);
  const pos = [], uv = [], nor = [], ix = [];
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + .4, ux = Math.cos(a), uz = Math.sin(a), ox = uz * .3, oz = -ux * .3, n = pos.length / 3;
    pos.push(ox - ux * .8, -.15, oz - uz * .8, ox + ux * .8, -.15, oz + uz * .8, ox * 1.6 + ux * .8, 1.15, oz * 1.6 + uz * .8, ox * 1.6 - ux * .8, 1.15, oz * 1.6 - uz * .8); uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let i = 0; i < 4; i++) nor.push(ox, .9, oz); ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix);
  const mat = new THREE.MeshLambertMaterial({ map, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => { tufts.mat.onBeforeCompile(s); leafShade(s); }; mat.customProgramCacheKey = () => 'bush';
  return { g, mat };
})();

export const GROUNDTEX = { uGrass: { value: tiled(grass, 'grass') }, uLitter: { value: tiled(litter, 'litter') }, uRock: { value: tiled(rock, 'rock') }, uCanopy: { value: canopy() } };
