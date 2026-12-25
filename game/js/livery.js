import * as THREE from 'three';
// Every car texture is drawn here. Atlas boxes are [x, y, w, h] in a 2048 px sheet.
export const AT = { tub: [0, 0, 2048, 512], cover: [0, 512, 1024, 512], podR: [1024, 512, 1024, 512], podL: [0, 1024, 1024, 512], epR: [1024, 1024, 512, 512], epL: [1536, 1024, 512, 512], rwM: [0, 1536, 1024, 192], rwF: [0, 1728, 1024, 192], fw: [1024, 1536, 1024, 128], feR: [1024, 1664, 256, 192], feL: [1280, 1664, 256, 192], helmet: [1536, 1664, 512, 256], halo: [1024, 1920, 1024, 128], mirror: [1024, 1856, 128, 64] };
export const SW = { base: 0, second: 1, accent: 2, dark: 3, white: 4, black: 5, red: 6, yellow: 7, mirror: 8 };
export const swatch = i => i === 8 ? [1088 / 2048, 1 - 1888 / 2048] : [(64 + 128 * i) / 2048, 1 - 1984 / 2048];
const LIVERIES = {
  '#0a5a3a': { base: '#0f7a50', second: '#f2f4ee', accent: '#c8f53a', dark: '#0b1d17', n: '7', name: 'VOLTARA', sub: ['KESTREL', 'nimbra', 'OSVEN'], style: 0 },
  '#1c3f8f': { base: '#1f5fe0', second: '#0b1640', accent: '#ffd23a', dark: '#0a1030', n: '58', name: 'QUENZA', sub: ['ORBIQ', 'halvard', 'PELOR'], style: 1 },
  '#8f2438': { base: '#d81e3a', second: '#f4f1ec', accent: '#141416', dark: '#2a0a10', n: '39', name: 'ARDENTO', sub: ['VASKA', 'lumio', 'CORVA'], style: 2 },
  '#b8683a': { base: '#ff7d14', second: '#17202c', accent: '#35d0e8', dark: '#1a1410', n: '64', name: 'SOLVIK', sub: ['BRAXA', 'ferrin', 'QUILO'], style: 3 },
  '#c3c9cc': { base: '#e6eaec', second: '#20262e', accent: '#e4312b', dark: '#14171b', n: '28', name: 'NORDAL', sub: ['AXIVE', 'tessen', 'MIRRO'], style: 4 },
  '#5a3d86': { base: '#7a3fd4', second: '#17102a', accent: '#3cf0c0', dark: '#140c24', n: '72', name: 'ZENTRIX', sub: ['OKARI', 'velum', 'DRAXO'], style: 5 },
};
export const liveryFor = (c1, c2, c3) => LIVERIES[c1] || { base: c1, second: c3, accent: c2, dark: '#101214', n: '9', name: 'VOLTARA', sub: ['KESTREL', 'nimbra', 'OSVEN'], style: 0 };
const FONT = '"Barlow Condensed","Arial Narrow",Arial,sans-serif', HEAVY = '"Arial Black","Helvetica Neue",Arial,sans-serif';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// roughness in green, metalness in blue: gloss paint, mirror glass and visor
export const finishSheet = () => { const [c, x] = canvas(512, 512); x.scale(.25, .25); x.fillStyle = 'rgb(0,84,30)'; x.fillRect(0, 0, 2048, 2048); seed = 3; for (let i = 0; i < 26000; i++) { x.fillStyle = `rgb(0,${62 + rnd() * 48 | 0},${rnd() * 150 | 0})`; x.fillRect(rnd() * 2048, rnd() * 2048, 4, 4); } x.fillStyle = 'rgb(0,10,255)'; x.fillRect(...AT.mirror); const [bx, by, bw, bh] = AT.helmet; x.fillStyle = 'rgb(0,14,220)'; x.fillRect(bx + bw * .29, by + bh * .405, bw * .42, bh * .15); return texture(c, false); };
export const livery = (L, size) => {
  const [c, x] = canvas(size, size); x.scale(size / 2048, size / 2048); seed = 7 + +L.n;
  const clip = (b, f) => { x.save(); x.beginPath(); x.rect(...b); x.clip(); f(); x.restore(); };
  // surface: [atlas box, z0, z1, girth in metres]; points are [z, v] with v = 0 at the keel, .5 on the crest
  const S = { tub: [AT.tub, -2.75, 2.35, 1.7], cover: [AT.cover, .42, 2.45, 1.25], podR: [AT.podR, -.45, 2.02, 1.75], podL: [AT.podL, -.45, 2.02, 1.75] };
  const P = (s, z, v) => { const [[bx, by, bw, bh], a, b] = s; return [bx + (z - a) / (b - a) * bw, by + (1 - v) * bh]; };
  const path = (s, pts, side) => { x.beginPath(); pts.forEach(([z, v], i) => x[i ? 'lineTo' : 'moveTo'](...P(s, z, side < 0 ? 1 - v : v))); };
  const poly = (s, pts, col, side = 1) => { path(s, pts, side); x.closePath(); x.fillStyle = col; x.fill(); };
  const line = (s, pts, col, w, side = 1) => { path(s, pts, side); x.strokeStyle = col; x.lineWidth = w; x.stroke(); };
  const type = (h, text, col, font, max, outline) => { x.font = `italic 900 ${h * 1000}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if (outline) { x.strokeStyle = outline; x.lineWidth = h * 130; x.lineJoin = 'round'; x.strokeText(text, 0, 0, max * 1000); } x.fillStyle = col; x.fillText(text, 0, 0, max * 1000); };
  const scales = ([[, , bw, bh], a, b, girth]) => [bw / (b - a) / 1000, bh / girth / 1000];
  // flip: [sx, sy] mirrors the text so that it reads from outside
  const word = (s, z, v, h, text, col, flip, font = HEAVY, max = 9, outline) => { const [ku, kv] = scales(s); x.save(); x.translate(...P(s, z, v)); x.scale(flip[0] * ku, flip[1] * kv); type(h, text, col, font, max, outline); x.restore(); };
  // across the car, read from behind; dir is -1 on the mirrored left pod
  const across = (s, z, v, h, text, col, dir = 1, font = HEAVY, max = 9, outline) => { const [ku, kv] = scales(s); x.save(); x.translate(...P(s, z, v)); x.transform(0, dir * kv, ku, 0, 0, 0); type(h, text, col, font, max, outline); x.restore(); };
  const bolts = (s, pts, side = 1) => { for (const [z, v] of pts) { const [px, py] = P(s, z, side < 0 ? 1 - v : v); x.fillStyle = '#0009'; x.beginPath(); x.arc(px, py, 3.6, 0, 7); x.fill(); x.fillStyle = '#c9ced299'; x.beginPath(); x.arc(px - .8, py - .8, 1.6, 0, 7); x.fill(); } };
  const seam = (s, pts, side = 1) => { line(s, pts.map(([z, v]) => [z + .004, v - .004]), '#ffffff38', 2, side); line(s, pts, '#000000a8', 2.4, side); };
  const vents = (s, z, v, n, len, gap, side = 1) => { for (let i = 0; i < n; i++) { const z0 = z + i * gap; poly(s, [[z0, v - len], [z0 + gap * .5, v - len * .9], [z0 + gap * .72, v + len], [z0 + gap * .22, v + len * .9]], '#050607', side); line(s, [[z0 + gap * .72, v + len], [z0 + gap * .5, v - len * .9]], '#ffffff55', 2, side); } };
  x.fillStyle = L.base; x.fillRect(0, 0, 2048, 2048);
  for (let i = 0; i < 16000; i++) { x.fillStyle = rnd() < .5 ? '#ffffff1c' : '#00000024'; x.fillRect(rnd() * 2048, rnd() * 2048, 3, 3); }
  const k = L.style, right = [-1, 1], left = [1, -1], two = [[1, right], [-1, left]], light = k === 4, topInk = light ? L.second : '#fff';
  // nose and monocoque
  clip(AT.tub, () => {
    const s = S.tub;
    for (const [side, flip] of two) {
      poly(s, [[-2.75, 0], [2.35, 0], [2.35, .12], [-1.2, .11], [-2.75, .06]], L.dark, side);
      poly(s, [[-2.75, .06], [-2.42, .07], [-2.42, .5], [-2.75, .5]], L.second, side);
      const sw = [[[-2.2, .11], [-1.0, .15], [.2, .34], [.9, .34], [.9, .11]], [[-2.3, .18], [1, .18], [1, .25], [-2.0, .25]], [[-1.9, .11], [-1.2, .34], [-.95, .34], [-1.45, .11]], [[-2.4, .12], [-1.4, .2], [-.6, .13], [.3, .26], [1, .26], [1, .11]], [[-1.7, .11], [1.1, .4], [1.1, .11]], [[-2.1, .14], [1, .31], [1, .35], [-2.1, .18]]][k];
      poly(s, sw, L.second, side); line(s, sw.slice(0, -1).map(([z, v]) => [z, v + .022]), L.accent, 5, side);
      if (k === 2) poly(s, [[-1.55, .11], [-.85, .34], [-.72, .34], [-1.38, .11]], L.accent, side);
      if (k === 5) poly(s, [[-2.1, .21], [1, .38], [1, .4], [-2.1, .23]], L.accent, side);
      line(s, [[-2.4, .385], [-1.35, .385], [-.5, .42]], L.accent, 3.5, side);
      word(s, -1.55, side < 0 ? .7 : .3, .085, L.sub[0], '#fff', flip, HEAVY, .62, L.dark);
      word(s, -.62, side < 0 ? .8 : .2, .062, L.sub[1], '#fff', flip, FONT, .42, L.dark);
      word(s, -2.12, side < 0 ? .73 : .27, .05, L.sub[2], '#fff', flip, FONT, .3, L.dark);
      seam(s, [[-2.42, 0], [-2.42, .5]], side); seam(s, [[-1.18, 0], [-1.18, .5]], side); seam(s, [[-1.15, .39], [-.5, .4], [-.46, .5]], side);
      bolts(s, [[-2.37, .1], [-2.37, .22], [-2.37, .34], [-2.37, .46], [-1.23, .14], [-1.23, .27], [-1.23, .4], [-.9, .39], [-.65, .395]], side);
    }
    poly(s, [[-2.42, .47], [-.6, .485], [-.6, .515], [-2.42, .53]], L.second);
    line(s, [[-2.42, .455], [-.6, .47]], L.accent, 4); line(s, [[-2.42, .545], [-.6, .53]], L.accent, 4);
    const [ku, kv] = scales(s); x.save(); x.translate(...P(s, -1.78, .5)); x.transform(0, kv, ku, 0, 0, 0);
    x.fillStyle = light ? L.second : '#fff'; x.beginPath(); x.roundRect(-105, -125, 210, 250, 50); x.fill(); x.fillStyle = light ? '#fff' : L.dark; x.font = `italic 900 210px ${HEAVY}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(L.n, -8, 12, 180); x.restore();
    across(s, -1.02, .5, .115, L.name, '#fff', 1, HEAVY, .34, L.dark);
    across(s, -.75, .5, .05, L.sub[2], '#fff', 1, FONT, .3, L.dark);
    for (const [v, dir] of [[.405, 1], [.595, 1]]) across(s, -.68, v, .045, L.sub[1], topInk, dir, FONT, .18);
    seam(s, [[-.55, .42], [-.55, .58]]); bolts(s, [[-.9, .46], [-.9, .54], [-.6, .45], [-.6, .55]]);
  });
  // engine cover
  clip(AT.cover, () => {
    const s = S.cover;
    for (const [side, flip] of two) {
      const sw = [[[.42, .2], [1.1, .24], [2.45, .42], [2.45, .1], [.42, .1]], [[.42, .24], [2.45, .24], [2.45, .34], [.42, .34]], [[.8, .08], [1.6, .46], [2.0, .46], [1.25, .08]], [[.42, .26], [1.1, .34], [1.7, .22], [2.45, .34], [2.45, .1], [.42, .1]], [[.42, .14], [2.45, .44], [2.45, .1], [.42, .1]], [[.42, .3], [2.45, .39], [2.45, .43], [.42, .34]]][k];
      poly(s, sw, L.second, side); line(s, sw.slice(0, 3).map(([z, v]) => [z, v + .02]), L.accent, 6, side);
      word(s, 1.02, side < 0 ? .69 : .31, .17, L.n, '#fff', flip, HEAVY, .34, L.dark);
      word(s, 1.55, side < 0 ? .83 : .17, .07, L.sub[0], '#fff', flip, HEAVY, .55, L.dark);
      seam(s, [[.6, .1], [.62, .42], [.9, .47], [2.3, .47]], side); seam(s, [[1.32, .08], [1.32, .47]], side);
      vents(s, 1.55, .36, 6, .045, .085, side);
      bolts(s, [[.65, .13], [.65, .25], [.66, .37], [1.28, .12], [1.28, .24], [1.28, .43], [1.36, .12], [1.36, .43]], side);
    }
    poly(s, [[.42, .465], [2.45, .465], [2.45, .535], [.42, .535]], L.dark); line(s, [[.42, .465], [2.45, .465]], L.accent, 4); line(s, [[.42, .535], [2.45, .535]], L.accent, 4);
    poly(s, [[.42, 0], [.5, 0], [.5, 1], [.42, 1]], L.second);
  });
  // sidepods
  for (const [key, flip, dir] of [['podR', right, 1], ['podL', [1, 1], -1]]) clip(AT[key], () => {
    const s = S[key];
    poly(s, [[-.45, 0], [2.02, 0], [2.02, .14], [.9, .1], [-.45, .12]], L.dark);
    const sw = [[[-.45, .12], [.05, .12], [.75, .33], [2.02, .36], [2.02, .14], [.9, .1], [.2, .06], [-.45, .06]], [[-.45, .16], [2.02, .16], [2.02, .23], [-.45, .23]], [[-.45, .13], [-.15, .36], [.02, .36], [-.28, .13]], [[-.45, .13], [.2, .2], [.8, .13], [1.4, .3], [2.02, .3], [2.02, .1], [-.45, .1]], [[-.45, .12], [1.6, .4], [2.02, .4], [2.02, .12]], [[-.45, .15], [2.02, .3], [2.02, .35], [-.45, .2]]][k];
    poly(s, sw, L.second); line(s, sw.slice(0, 4).map(([z, v]) => [z, v + .022]), L.accent, 6);
    if (k === 2) poly(s, [[-.13, .13], [.17, .36], [.27, .36], [-.01, .13]], L.accent);
    if (k === 5) poly(s, [[-.45, .22], [2.02, .37], [2.02, .39], [-.45, .24]], L.accent);
    poly(s, [[-.45, .37], [-.34, .37], [-.34, 1], [-.45, 1]], L.dark); line(s, [[-.34, .13], [-.34, .62]], L.accent, 5);
    word(s, .34, .258, .158, L.name, '#fff', flip, HEAVY, 1.05, L.dark);
    word(s, 1.14, .275, .062, L.sub[2], '#fff', flip, FONT, .4, L.dark);
    word(s, .22, .1, .05, L.sub[1], '#fff', flip, FONT, .5);
    across(s, -.23, .39, .068, L.sub[0], topInk, dir, HEAVY, .23, light ? '' : L.dark);
    across(s, -.05, .39, .036, L.sub[1], topInk, dir, FONT, .2);
    vents(s, .36, .5, 7, .042, .09); vents(s, 1.1, .41, 4, .026, .085);
    seam(s, [[-.3, .1], [-.28, .34], [-.29, .72]]); seam(s, [[.98, .08], [1.02, .48], [1.02, .7]]); seam(s, [[.14, .52], [1.02, .54], [1.7, .5]]);
    bolts(s, [[-.3, .14], [-.3, .24], [-.3, .34], [-.3, .5], [.03, .3], [.93, .1], [.96, .22], [.96, .36], [1.07, .14], [1.07, .46], [.2, .56], [.9, .57]]);
  });
  // the tail is bare carbon
  for (const [s, pts] of [[S.cover, [[1.56, 0], [2.45, 0], [2.45, 1], [1.56, 1], [1.8, .5]]], [S.podR, [[.98, 0], [2.02, 0], [2.02, 1], [1.3, 1]]], [S.podL, [[.98, 0], [2.02, 0], [2.02, 1], [1.3, 1]]], [S.tub, [[1.3, 0], [2.35, 0], [2.35, 1], [1.3, 1]]]]) clip(s[0], () => { poly(s, pts, '#141619'); line(s, pts.slice(-2), L.accent, 4); });
  // shade toward the keel, a soft highlight on the crest
  for (const [s, both] of [[S.tub, true], [S.cover, true], [S.podR, false], [S.podL, false]]) clip(s[0], () => { const [bx, by, bw, bh] = s[0], g = x.createLinearGradient(0, by, 0, by + bh); (both ? [[0, '#00000055'], [.3, '#00000000'], [.5, '#ffffff14'], [.7, '#00000000'], [1, '#00000055']] : [[0, '#00000018'], [.45, '#ffffff14'], [.72, '#00000000'], [1, '#00000060']]).forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(bx, by, bw, bh); });
  // road grime, thrown back along the lower flanks
  for (const [s, sides] of [[S.tub, [1, -1]], [S.podR, [1]], [S.podL, [1]]]) clip(s[0], () => {
    for (const side of sides) { const [, py] = P(s, 0, side < 0 ? .84 : .16), h = s[0][3] * .16 * (side < 0 ? -1 : 1), g = x.createLinearGradient(0, py - h * .4, 0, py + h); g.addColorStop(0, '#6a5a4200'); g.addColorStop(1, '#6a5a4270'); x.fillStyle = g; x.fillRect(s[0][0], Math.min(py - h * .4, py + h), s[0][2], Math.abs(h * 1.4));
      for (let i = 0; i < 520; i++) { const z = s[1] + rnd() * (s[2] - s[1]), v = .04 + rnd() ** 2 * .17; x.fillStyle = `rgba(${rnd() < .5 ? '60,50,38' : '150,136,108'},${.1 + rnd() * .28})`; const [px, qy] = P(s, z, side < 0 ? 1 - v : v); x.fillRect(px, qy, 2 + rnd() * 9, 1 + rnd() * 2); } }
  });
  const text = (b, fx, fy, h, str, col, max, font = HEAVY) => { x.save(); x.translate(b[0] + b[2] * fx, b[1] + b[3] * fy); x.font = `italic 900 ${h}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(str, 0, 0, max); x.restore(); };
  const fill = (b, pts, col) => { x.beginPath(); pts.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](b[0] + u * b[2], b[1] + v * b[3])); x.closePath(); x.fillStyle = col; x.fill(); };
  const all = [[0, 0], [1, 0], [1, 1], [0, 1]], on = col => { const n = parseInt(col.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 150 ? L.dark : '#fff'; };
  clip(AT.rwM, () => { const b = AT.rwM; fill(b, all, L.dark); fill(b, [[0, 0], [1, 0], [1, .1], [0, .1]], L.accent); text(b, .5, .53, 100, L.sub[0], '#fff', 620); for (const u of [.09, .91]) text(b, u, .55, 90, L.n, light ? '#fff' : L.accent, 110); });
  clip(AT.rwF, () => { const b = AT.rwF; fill(b, all, L.dark); fill(b, [[0, 0], [.13, 0], [.07, 1], [0, 1]], L.base); fill(b, [[1, 0], [.87, 0], [.93, 1], [1, 1]], L.base); fill(b, [[0, .9], [1, .9], [1, 1], [0, 1]], L.accent); text(b, .5, .46, 164, L.name, '#f4f6f2', 730); });
  for (const key of ['epR', 'epL']) clip(AT[key], () => { const b = AT[key], m = key === 'epR' ? u => 1 - u : u => u; fill(b, all, L.dark); fill(b, [[m(0), .5], [m(1), .3], [m(1), .86], [m(0), .86]], L.base); fill(b, [[m(0), .47], [m(1), .27], [m(1), .3], [m(0), .5]], L.accent); text(b, .47, .24, 140, L.n, '#f4f6f2', 280); text(b, .5, .63, 80, L.sub[0], on(L.base), 400); text(b, .5, .93, 50, L.sub[2], '#fff', 300, FONT); });
  clip(AT.fw, () => { const b = AT.fw; fill(b, all, L.base); fill(b, [[0, 0], [.2, 0], [.13, 1], [0, 1]], L.second); fill(b, [[1, 0], [.8, 0], [.87, 1], [1, 1]], L.second); fill(b, [[0, 0], [1, 0], [1, .16], [0, .16]], L.accent); text(b, .24, .56, 74, L.sub[2], topInk, 190); text(b, .76, .56, 74, L.sub[2], topInk, 190); });
  for (const key of ['feR', 'feL']) clip(AT[key], () => { const b = AT[key]; fill(b, all, L.second); fill(b, [[0, 0], [1, 0], [1, .42], [0, .72]], L.base); fill(b, [[0, .72], [1, .42], [1, .47], [0, .77]], L.accent); text(b, .55, .24, 54, L.sub[0], topInk, 190); text(b, .7, .76, 50, L.n, on(L.second), 80); });
  // halo: u runs from the left mount over the front to the right mount; the box middle is the top of the tube
  clip(AT.halo, () => { const b = AT.halo; fill(b, all, L.dark); fill(b, [[0, .1], [1, .1], [1, .14], [0, .14]], L.accent); fill(b, [[0, .86], [1, .86], [1, .9], [0, .9]], L.accent);
    const mark = (u, str, max, h = 44, font = HEAVY) => { x.save(); x.translate(b[0] + b[2] * u, b[1] + b[3] * .46); x.scale(.72, 1); x.font = `italic 900 ${h}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f4f6f2'; x.fillText(str, 0, 0, max / .72); x.restore(); };
    mark(.16, L.sub[1], 100, 44, FONT); mark(.335, L.name, 190); mark(.665, L.sub[0], 190); mark(.84, L.sub[2], 110);
    fill(b, [[.462, .2], [.538, .2], [.532, .62], [.5, .76], [.468, .62]], '#f4f6f2'); x.fillStyle = L.dark; x.font = `italic 900 38px ${HEAVY}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(L.n, b[0] + b[2] * .5, b[1] + b[3] * .44, 60); });
  // helmet: u 0..1 is azimuth with .5 facing forward, v runs crown to neck
  clip(AT.helmet, () => { const b = AT.helmet;
    // painted from the 3D direction, so stripes keep their width over the crown
    const [hc, hx] = canvas(512, 256), img = hx.createImageData(512, 256), rgb = col => { const n = parseInt(col.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, shell = rgb(light ? L.accent : '#f2f3ef'), base = rgb(L.base), acc = rgb(L.accent), dk = rgb(L.dark);
    for (let j = 0; j < 256; j++) for (let i = 0; i < 512; i++) { const az = i / 512 * Math.PI * 2, el = j / 255 * Math.PI, y = Math.cos(el), X = Math.abs(Math.sin(el) * Math.sin(az)), Z = Math.sin(el) * Math.cos(az), w = y - .34 * Z - .9 * X * X; let q = shell; if (X < .09 && y > .1) q = base; else if (X < .125 && y > .1) q = acc; else if (X > .34 && w > .12) q = base; else if (X > .3 && w > .07) q = acc; else if (Z > .55 && y > .5 && y < .72) q = dk; img.data.set([...q, 255], (j * 512 + i) * 4); }
    hx.putImageData(img, 0, 0); x.drawImage(hc, ...b);
    fill(b, [[0, .66], [1, .66], [1, .84], [0, .84]], L.base); fill(b, [[0, .64], [1, .64], [1, .66], [0, .66]], L.accent); fill(b, [[0, .84], [1, .84], [1, 1], [0, 1]], '#101113');
    fill(b, [[.25, .38], [.31, .335], [.69, .335], [.75, .38], [.71, .56], [.29, .56]], '#0a0c10'); fill(b, [[.3, .36], [.7, .36], [.69, .405], [.31, .405]], '#e9eceb'); fill(b, [[.29, .405], [.71, .405], [.71, .555], [.29, .555]], '#39465a');
    text(b, .5, .383, 24, L.sub[0], '#111', 150); text(b, .2, .5, 46, L.n, L.dark, 40); text(b, .8, .5, 46, L.n, L.dark, 40); for (const u of [0, 1]) { fill(b, [[u - .13, .39], [u + .13, .39], [u + .11, .52], [u - .11, .52]], L.dark); text(b, u, .458, 40, L.sub[0], '#fff', 120); } });
  x.fillStyle = '#c9d6e0'; x.fillRect(...AT.mirror);
  [L.base, L.second, L.accent, L.dark, '#eef0ea', '#08090a', '#d8261e', '#ffd21f'].forEach((col, i) => { x.fillStyle = col; x.fillRect(128 * i, 1920, 128, 128); });
  return texture(c);
};
// 2x2 twill. Corner texels stay white and flat: parts with uv (0, 0) are plain.
export const weave = () => {
  const n = 128, cell = 16, [c, x] = canvas(n, n), [r, y] = canvas(n, n), [nm, z] = canvas(n, n);
  for (let j = 0; j < n / cell; j++) for (let i = 0; i < n / cell; i++) { const warp = ((i + j) & 3) < 2, X = i * cell, Y = j * cell;
    for (let t = 0; t < cell; t++) { const s = Math.sin((t + .5) / cell * Math.PI), v = Math.round((warp ? 180 : 146) + s * (warp ? 56 : 46)), tilt = Math.round(128 + Math.cos((t + .5) / cell * Math.PI) * 42);
      x.fillStyle = `rgb(${v},${v},${v + 5})`; z.fillStyle = warp ? `rgb(${255 - tilt},128,244)` : `rgb(128,${tilt},244)`; const q = warp ? [X + t, Y, 1, cell] : [X, Y + t, cell, 1]; x.fillRect(...q); z.fillRect(...q); }
    y.fillStyle = warp ? 'rgb(255,180,0)' : 'rgb(255,230,0)'; y.fillRect(X, Y, cell, cell); }
  for (const [ctx, col] of [[x, '#fff'], [y, 'rgb(0,255,0)'], [z, '#8080ff']]) { ctx.fillStyle = col; for (const a of [0, n - 1]) for (const b of [0, n - 1]) ctx.fillRect(a, b, 1, 1); }
  const t = [texture(c), texture(r, false), texture(nm, false)]; for (const m of t) m.wrapS = m.wrapT = THREE.RepeatWrapping; return t;
};
// wheel sheet 2048 x 1024: sidewall 0-256 (tread edge at the top), tread 256-512, cover 512-896 (rim at the top), swatches below
export const wheelSheet = band => {
  const [c, x] = canvas(2048, 1024), [r, y] = canvas(1024, 512); y.scale(.5, .5); seed = 11;
  const row = (ctx, a, b, col) => { ctx.fillStyle = col; ctx.fillRect(0, a, 2048, b - a); };
  row(x, 0, 512, '#161719'); row(y, 0, 1024, '#e0e0e0'); row(x, 512, 896, '#17191d'); row(y, 512, 896, '#6c6c6c');
  for (let i = 0; i < 9000; i++) { const v = 14 + rnd() * 34 | 0; x.fillStyle = `rgb(${v},${v},${v + 1})`; x.fillRect(rnd() * 2048, rnd() * 512, 1 + rnd() * 5, 1 + rnd() * 2); }
  row(x, 256, 512, '#1b1c1e88'); row(y, 256, 512, '#c4c4c4'); for (let i = 0; i < 2600; i++) { x.fillStyle = rnd() < .5 ? '#3a3b3c66' : '#08090966'; x.fillRect(rnd() * 2048, 256 + rnd() * 256, 3 + rnd() * 16, 2); }
  for (const Y of [268, 300, 468, 500]) row(x, Y, Y + 3, '#0b0c0d');
  const at = r_ => (.36 - r_) / .125 * 256, ring = (r_, w, col) => row(x, at(r_) - w / 2, at(r_) + w / 2, col);
  ring(.352, 4, '#2b2d30'); ring(.34, 3, '#08090a'); ring(.258, 4, '#2e3033'); ring(.247, 8, '#0a0b0c');
  for (let i = 0; i < 4; i++) { const X = 40 + i * 512; x.fillStyle = band; x.fillRect(X, at(.3) - 8, 150, 16); x.fillRect(X + 372, at(.3) - 8, 96, 16); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const say = (X, r_, h, str, col, ctx = x) => { ctx.save(); ctx.translate(X, at(r_)); ctx.scale(.62, 1); ctx.font = `italic 900 ${h}px ${HEAVY}`; ctx.fillStyle = col; ctx.fillText(str, 0, 0); ctx.restore(); };
  for (let i = 0; i < 2; i++) { const X = i * 1024; say(X + 340, .307, 92, 'CORSANO', '#e9eae6'); say(X + 340, .307, 92, 'CORSANO', '#999', y); say(X + 852, .312, 60, 'P-TRAK 18', band); say(X + 852, .276, 34, 'RADIAL  305/720', '#8b8e90'); say(X + 340, .262, 28, 'RACE USE ONLY  ◆  7C21', '#77797b'); }
  const rim = r_ => 512 + (.235 - r_) / .235 * 384, disc = (a, b, col) => row(x, rim(a), rim(b), col);
  disc(.235, .222, '#c3c8cd'); disc(.222, .214, '#0b0c0e'); disc(.214, .2, '#2a2e35'); disc(.156, .15, '#8d949c'); disc(.085, .08, band); disc(.062, .052, '#0a0b0c'); disc(.052, 0, '#24272d');
  for (let i = 0; i < 10; i++) { const X = i * 204.8; x.fillStyle = '#060708'; x.beginPath(); x.moveTo(X + 20, rim(.198)); x.lineTo(X + 112, rim(.198)); x.lineTo(X + 90, rim(.162)); x.lineTo(X + 42, rim(.162)); x.fill(); x.fillStyle = '#4b515a'; x.fillRect(X + 150, rim(.145), 7, rim(.095) - rim(.145)); x.beginPath(); x.arc(X + 180, rim(.207), 5, 0, 7); x.fillStyle = '#d5d9dc'; x.fill(); }
  x.font = `900 40px ${HEAVY}`; x.fillStyle = '#b9bec4'; for (let i = 0; i < 2; i++) x.fillText('◢ FORGEX', 300 + i * 1024, rim(.118));
  row(y, rim(.235), rim(.214), '#404040');
  [['#c9a24a', '#505050'], ['#0b0c0e', '#c0c0c0'], ['#b8bdc2', '#484848']].forEach(([col, rough], i) => { x.fillStyle = col; x.fillRect(i * 128, 896, 128, 128); y.fillStyle = rough; y.fillRect(i * 128, 896, 128, 128); });
  const out = [texture(c), texture(r, false)]; for (const m of out) m.wrapS = THREE.RepeatWrapping; return out;
};
export const ledSheet = () => { const [c, x] = canvas(64, 96); x.fillStyle = '#240302'; x.fillRect(0, 0, 64, 96); for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const g = x.createRadialGradient(8 + i * 16, 8 + j * 16, 1, 8 + i * 16, 8 + j * 16, 8); g.addColorStop(0, '#fff0d8'); g.addColorStop(.35, '#ff2a14'); g.addColorStop(1, '#ff200000'); x.fillStyle = g; x.fillRect(i * 16, j * 16, 16, 16); } return texture(c); };
