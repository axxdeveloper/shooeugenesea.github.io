import * as THREE from 'three';
import { rng } from './track.js';

const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const SIGNS = ['檳榔', '五金行', '機車行', '牙醫', '便當', '汽車旅館', '鐵工廠', '茶行', '藥局', '輪胎', '冷氣行', '水電'];
const atlas = night => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'), R = rng(61);
  const box = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
  const pane = (X, Y, w, h, day = '#3f4d57') => { if (!night) { box(X, Y, w, h, day); box(X + 3, Y + 3, w * .4, h - 6, 'rgba(255,255,255,.1)'); } else if (R() < .36) box(X, Y, w, h, R() < .25 ? '#cfe4ff' : '#ffcf87'); };
  box(0, 0, 2048, 1024, night ? '#000' : '#d8d5ce');
  for (let k = 0; k < 8; k++) {
    const ox = k % 4 * 512, oy = Math.floor(k / 4) * 512;
    if (!night) box(ox, oy, 512, 512, ['#ddd8cc', '#b9b5ac', '#8fa6b4', '#cfcabc', '#c4c9ca', '#d6ccb8', '#8a867c', '#c49a86'][k]);
    if (!night && (k === 0 || k === 7)) { x.fillStyle = 'rgba(0,0,0,.1)'; for (let i = 0; i < 512; i += 7) { x.fillRect(ox, oy + i, 512, 1.5); x.fillRect(ox + i * 1.3 % 512, oy + i, 1.5, 7); } }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const X = ox + i * 128, Y = oy + j * 128, r = R();
      if (k === 0 || k === 7) { if (!night) box(X + 16, Y + 26, 92, 68, '#eceae4'); pane(X + 20, Y + 30, 84, 60); if (!night) { box(X + 60, Y + 30, 4, 60, '#c9c9c4'); box(X + 12, Y + 94, 100, 6, 'rgba(0,0,0,.28)'); if (r < .45) { box(X + 70, Y + 100, 40, 22, '#c4c3bd'); box(X + 78, Y + 103, 20, 16, '#6d6e6c'); box(X + 84, Y + 122, 3, 6, 'rgba(60,50,30,.5)'); } } }
      else if (k === 1) { pane(X + 14, Y + 28, 100, 66, '#37424a'); if (!night) { x.strokeStyle = r < .5 ? '#d8d6cf' : '#6c6a66'; x.lineWidth = 3; for (let e = 18; e < 112; e += 13) { x.beginPath(); x.moveTo(X + e, Y + 24); x.lineTo(X + e, Y + 98); x.stroke(); } box(X + 10, Y + 22, 108, 6, '#8a8780'); box(X, Y + 118, 128, 10, '#a29e95'); box(X + R() * 90, Y + 96, 10 + R() * 18, 24, 'rgba(70,60,45,.25)'); } }
      else if (k === 2) { pane(X + 3, Y + 6, 122, 92, ['#4a6a80', '#5d7f93', '#3c596c'][r * 3 | 0]); if (!night) { box(X, Y + 100, 128, 28, '#aebdc6'); box(X, Y, 3, 128, '#dbe2e4'); box(X + 63, Y, 2, 100, '#c6d0d4'); } }
      else if (k === 3) { pane(X + 12, Y + 10, 104, 82, '#2f3a42'); if (!night) { box(X, Y + 88, 128, 34, '#d9d4c6'); box(X, Y + 122, 128, 6, '#8b867a'); x.strokeStyle = 'rgba(70,70,70,.8)'; x.lineWidth = 2.5; for (let e = 6; e < 128; e += 10) { x.beginPath(); x.moveTo(X + e, Y + 62); x.lineTo(X + e, Y + 88); x.stroke(); } box(X, Y + 60, 128, 4, '#666'); if (r < .5) box(X + 16 + R() * 60, Y + 66, 26, 18, ['#7a9b62', '#b0605a', '#5f7fa6', '#e4e0d6'][R() * 4 | 0]); if (r > .72) box(X + 8, Y + 8, 112, 16, ['#3f7f63', '#8a8f94', '#a4533f'][R() * 3 | 0]); } }
      else if (k === 4) { if (!night) for (let e = 0; e < 128; e += 9) box(X + e, Y, 3, 128, 'rgba(0,0,0,.13)'); if (j % 2) pane(X, Y + 34, 126, 30, '#55666e'); if (!night) { if (j === 3 && r < .5) box(X + 24, Y + 40, 80, 88, '#5c6468'); box(X, Y + 124, 128, 4, 'rgba(0,0,0,.25)'); if (r < .3) box(X + R() * 100, Y, 6 + R() * 10, 60 + R() * 60, 'rgba(120,70,40,.28)'); } }
      else if (k === 5) { pane(X + 10, Y + 24, 82, 70); if (!night) { box(X + 6, Y + 96, 92, 7, 'rgba(0,0,0,.3)'); x.strokeStyle = '#e2e0d8'; x.lineWidth = 3; for (let e = 14; e < 92; e += 12) { x.beginPath(); x.moveTo(X + e, Y + 56); x.lineTo(X + e, Y + 96); x.stroke(); } box(X, Y + 116, 128, 12, '#a8a294'); } if (r < .4) { const t = SIGNS[R() * SIGNS.length | 0].slice(0, 3); box(X + 98, Y + 6, 28, 108, night ? '#c9c2ae' : ['#c7362c', '#1f57a8', '#e5b020', '#197a4c', '#f2efe6'][R() * 5 | 0]); x.fillStyle = night ? '#000' : r < .08 ? '#222' : '#fff'; x.font = `700 24px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; [...t].forEach((q, e) => x.fillText(q, X + 112, Y + 26 + e * 32)); } }
      else if (i === 0) {
        const bg = ['#c7362c', '#1f57a8', '#e5b020', '#197a4c'][j], t = SIGNS[R() * SIGNS.length | 0];
        for (let e = 0; e < 4; e += 2) { const Z = ox + e * 128; if (!night) { box(Z, Y, 256, 128, '#77726a'); box(Z + 16, Y + 56, 224, 72, '#2c3236'); box(Z + 6, Y + 46, 244, 16, ['#8a3b34', '#355a7c', '#6f7a44', '#7d7d7a'][(j + e) % 4]); for (let q = 30; q < 230; q += 34) box(Z + q, Y + 80 + R() * 24, 22, 30, ['#c9c2b0', '#8e4a3c', '#4d6b86'][R() * 3 | 0]); } else box(Z + 16, Y + 62, 224, 60, '#c99a5a'); box(Z + 6, Y + 2, 244, 42, night ? '#9a9486' : e ? '#f2efe6' : bg); x.fillStyle = night ? '#000' : e ? bg : j === 2 ? '#222' : '#fff'; x.font = `900 34px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e ? SIGNS[R() * SIGNS.length | 0] : t, Z + 128, Y + 24); }
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

export function facadeMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: atlas(false), emissive: '#fff', emissiveMap: atlas(true), emissiveIntensity: 0, roughness: .75 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vCell; varying vec2 vShift;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
    vec3 sc = vec3(12.);
    #ifdef USE_INSTANCING
    sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    #endif
    float h = fract(sc.x * 7.31 + sc.z * 3.17);
    vShift = floor(fract(vec2(h * 13.7, h * 29.3) + sc.y * .173) * 4.) / 4.;
    float kind = sc.y > 34. ? (h < .55 ? 2. : h < .8 ? 0. : 3.) : h < .22 ? 0. : h < .42 ? 1. : h < .6 ? 3. : h < .88 ? 5. : 7.;
    vCell = vec3(uv * vec2(max(1., floor((abs(normal.x) > .5 ? sc.z : sc.x) / 3.4)), max(1., floor(sc.y / 3.25))), normal.y > .5 ? -1. : kind);`);
    s.fragmentShader = 'varying vec3 vCell; varying vec2 vShift;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `float kind = floor(vCell.z + .5);
      bool shop = vCell.y < 1. && kind >= 0. && kind != 2.;
      float tile = shop ? 6. : max(kind, 0.);
      vec2 cell = fract(vCell.xy / 4.);
      if (shop) cell.y = (mod(kind, 4.) + clamp(vCell.y, .02, .98)) / 4.;
      vec2 at = (vec2(mod(tile, 4.), 1. - floor(tile / 4.)) + cell) / vec2(4., 2.), gx = dFdx(vCell.xy) / vec2(16., 8.), gy = dFdy(vCell.xy) / vec2(16., 8.);
      diffuseColor *= vCell.z < -.5 ? vec4(.2, .2, .19, 1.) : textureGrad(map, at, gx, gy);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vCell.z < -.5 ? vec3(0.) : textureGrad(emissiveMap, (vec2(mod(tile, 4.), 1. - floor(tile / 4.)) + fract(cell + vec2(vShift.x, shop ? 0. : vShift.y))) / vec2(4., 2.), gx, gy).rgb;');
  };
  m.customProgramCacheKey = () => 'facades';
  return m;
}
