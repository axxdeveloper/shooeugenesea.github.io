import * as THREE from 'three';
import { ROUTE } from './cfg.js';

export const GUARD = ['south', 'central', 'wuling', 'ali', 'nanhui', 'neicoast', 'lanyu',
  'kenting', 'sunmoon'].includes(ROUTE);
export const MARK = { low: 10, cut: 10, curb: 10, seawall: 20, parapet: 20 };

const PX = 64, ROW = 128, W = 2048;

const sheet = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; };

function paint(x, row, R, speck, tufts) {
  const bottom = (8 - row) * ROW, at = h => bottom - (h + .05) * ROW;
  const fill = (c, a, h0, w, h) => { x.fillStyle = c; x.fillRect(a, at(h0 + h), w, h * ROW); };
  const dot = (c, a, h, rx, ry) => { x.fillStyle = c; x.beginPath(); x.ellipse(a, at(h), rx, ry, 0, 0, 7); x.fill(); };
  const algae = k => {
    x.fillStyle = `rgba(34,40,26,${.3 * k})`; x.beginPath(); x.moveTo(0, at(-.05)); for (let a = 0, h = .1; a <= W; a += 6) x.lineTo(a, at(h = Math.max(.02, Math.min(.26, h + (R() - .5) * .07)))); x.lineTo(W, at(-.05)); x.fill();
    fill(`rgba(24,28,20,${.4 * k})`, 0, -.05, W, .09);
    x.globalAlpha = Math.min(1, k); for (let i = 0; i < 46; i++) x.drawImage(tufts[i % tufts.length], R() * W - 36, at(R() * R() * .2 + .16)); x.globalAlpha = 1;
  };
  const grain = n => { for (let i = 0; i < n; i++) for (let a = -R() * 200; a < W; a += 512) x.drawImage(speck, a, at(.95), 512, ROW); };
  if (row >= 6) {
    const [p, q] = row === 6 ? ['#d6a61e', '#26251f'] : ['#dbd8cd', '#a5332a'];
    fill('#9d9a90', 0, -.05, W, 1);
    x.save(); x.beginPath(); x.rect(0, at(.95), W, at(.06) - at(.95)); x.clip(); fill(p, 0, .06, W, .9);
    x.fillStyle = q; for (let a = -ROW; a < W + ROW; a += 52) { x.beginPath(); x.moveTo(a, bottom); x.lineTo(a + 26, bottom); x.lineTo(a + 90, bottom - ROW); x.lineTo(a + 64, bottom - ROW); x.fill(); }
    x.restore();
    for (let i = 0; i < 420; i++) { const a = R() * W, h = R() * .9; dot(`rgba(150,146,134,${.5 + R() * .5})`, a, h, .6 + R() * R() * 7, .6 + R() * R() * 6); }
    grain(1); algae(.9);
    return;
  }
  if (row === 5) {
    fill('#57554a', 0, -.05, W, 1);
    for (let h = -.05, c = 0; h < .95; h += .165, c++) for (let a = c % 2 * -14; a < W;) {
      const w = 17 + R() * 22, t = 94 + R() * 58, warm = R() * 16;
      x.fillStyle = `rgb(${t + warm},${t + warm * .4},${t - 12})`; x.beginPath(); x.roundRect(a + 1.5, at(h + .165) + 1.5 + R() * 2, w - 3, .165 * ROW - 3 - R() * 2, 5); x.fill();
      dot(`rgba(255,250,235,${.1 + R() * .12})`, a + w * .45, h + .11, w * .25, 3); dot('rgba(30,28,20,.18)', a + w * .6, h + .04, w * .3, 4);
      if (R() < .16) for (let j = 0; j < 22; j++) dot(`rgba(62,${78 + R() * 30},34,${.25 + R() * .4})`, a + R() * w, h + R() * .05, 1 + R() * 3, 1 + R() * 2);
      a += w;
    }
    grain(1); algae(1);
    return;
  }
  const base = [[170, 167, 155], [156, 155, 146], [178, 173, 160], [163, 158, 144], [150, 152, 145]][row];
  const tone = (k, a = 1) => `rgba(${base[0] + k},${base[1] + k},${base[2] + k},${a})`;
  for (let a = 0; a < W; a += 4 * PX) fill(tone(R() * 22 - 11), a, -.05, 4 * PX, 1);
  for (let i = 0; i < 160; i++) dot(R() < .55 ? `rgba(70,68,56,${R() * .1})` : `rgba(214,210,196,${R() * .12})`, R() * W, R() * .9, 8 + R() * 46, 6 + R() * 30);
  grain(2);
  for (let i = 0; i < 3; i++) { const a = R() * (W - 160), w = 30 + R() * 110, h = R() * .25, k = R() < .5 ? 20 : -30; fill(tone(k, .92), a, h, w, .18 + R() * .25); x.strokeStyle = 'rgba(50,46,38,.45)'; x.lineWidth = 1.5; x.strokeRect(a, at(h + .3), w, .28 * ROW); }
  for (let i = 0; i < 90; i++) { const a = R() * W, h = .35 + R() * .5, len = .1 + R() * .35, g = x.createLinearGradient(0, at(h), 0, at(h - len)); g.addColorStop(0, `rgba(48,44,32,${.16 + R() * .26})`); g.addColorStop(1, 'rgba(48,44,32,0)'); x.fillStyle = g; x.fillRect(a, at(h), 2 + R() * 9, len * ROW); }
  for (let a = 40; a < W - 40; a += PX * (1.6 + R() * 1.4)) {
    if (Math.abs((a + 128) % 256 - 128) < 22) continue;
    const h = .17 + R() * .03, rust = R() < .35, g = x.createLinearGradient(0, at(h), 0, at(-.05)); g.addColorStop(0, rust ? 'rgba(104,66,34,.8)' : 'rgba(38,40,28,.82)'); g.addColorStop(1, rust ? 'rgba(104,74,40,.25)' : 'rgba(38,48,26,.35)');
    x.fillStyle = g; x.beginPath(); x.moveTo(a - 4, at(h)); x.lineTo(a + 4, at(h)); x.lineTo(a + 8 + R() * 14, at(-.05)); x.lineTo(a - 8 - R() * 14, at(-.05)); x.fill();
    dot('rgba(196,192,178,.9)', a, h + .012, 6, 7); dot('#1b1a16', a, h, 4.5, 6);
  }
  for (let i = 0; i < 9; i++) { let a = R() * W, h = .5 + R() * .35; x.strokeStyle = 'rgba(46,42,34,.6)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(a, at(h)); while (h > .08 && R() < .9) x.lineTo(a += (R() - .5) * 14, at(h -= .04 + R() * .09)); x.stroke(); }
  for (let a = 0; a <= W; a += 4 * PX) { fill('rgba(34,32,26,.8)', a - 2, -.05, 4, 1); fill('rgba(222,218,204,.45)', a + 2, -.05, 2, 1); fill('rgba(44,42,30,.22)', a - 9, -.05, 18, .5 + R() * .3); }
  for (let i = 0; i < 260; i++) { const a = R() * W, h = .48 + R() * .42; dot(`rgba(46,48,36,${R() * R() * .55})`, a, h, 1 + R() * 5, 1 + R() * 3); }
  algae(.7 + row % 3 * .15);
}

let mat;
export function guardWall() {
  if (mat) return mat;
  const c = document.createElement('canvas'); c.width = W; c.height = 8 * ROW;
  const x = c.getContext('2d'); let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const speck = sheet(512, ROW, g => { for (let i = 0; i < 1400; i++) { const v = R() < .5 ? 40 + R() * 60 : 180 + R() * 60; g.fillStyle = `rgba(${v},${v},${v - 8},${.55 * R()})`; g.fillRect(R() * 512, R() * ROW, 1 + R() * 2, 1 + R() * 1.5); } });
  const tufts = [0, 1, 2, 3].map(() => sheet(72, 40, g => { for (let j = 0; j < 40; j++) { const u = R(), v = R() * R(); g.fillStyle = `rgba(${50 + R() * 34},${66 + R() * 36},${24 + R() * 18},${.3 + R() * .45})`; g.beginPath(); g.ellipse(36 + (u - .5) * 60, 36 - v * 26, 1 + R() * 3, 1 + R() * 3, 0, 0, 7); g.fill(); } }));
  for (let row = 0; row < 8; row++) { x.save(); x.beginPath(); x.rect(0, (7 - row) * ROW, W, ROW); x.clip(); paint(x, row, R, speck, tufts); x.restore(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
  mat = new THREE.MeshStandardMaterial({ map, roughness: .95, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `{
      float along = vMapUv.x, lift = floor((vMapUv.y + 5.) / 10.), high = vMapUv.y - lift * 10.;
      float seg = floor(along / 16.), h1 = fract(sin(seg * 12.9898) * 437.5453), h2 = fract(h1 * 37.17);
      float stone = step(fract(sin(floor(along / 24.) * 78.233) * 246.3463), .13);
      float row = lift > .5 ? 5. + lift : mix(floor(h1 * 5.), 5., stone);
      vec2 at = vec2(along / 32. + floor(h2 * 8.) / 8., (row + clamp(high + .05, .03, .97)) / 8.), flow = vec2(along / 32., vMapUv.y / 8.);
      diffuseColor *= textureGrad(map, at, dFdx(flow), dFdy(flow));
      diffuseColor.rgb *= .88 + .22 * fract(sin(floor(along / 4.) * 3.17) * 95.13);
    }`);
  };
  mat.customProgramCacheKey = () => 'guardwall';
  return mat;
}
