import { grime } from '../look.js';
import * as THREE from 'three';
import { clamp, lerp, smooth, rng } from '../track.js';
import { box as gb, cyl as gc, merge, paint } from '../cars.js';
import { parked } from '../vehicles.js';
import { C } from './cfg.js';
import { still, soul, CROWD } from '../crowd.js';

const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
export const SHOPS = ['阿發雜貨', '茗香茶行', '老街茶鋪', '溪畔茶莊', '春田麵店', '海味小吃', '順風機車', '金順五金', '大吉藥局', '永豐米行', '福來早餐', '浪花咖啡', '南灣衝浪', '暖泉會館', '湯悅飯店', '現撈海產', '烤小鳥', '旗魚丸湯', '冷氣水電', '輪胎行', '阿珠便當', '手工剉冰', '米苔目', '牛肉麵', '釋迦專賣', '金針山產', '海風商行', '滿家百貨', '阿嬤豆花', '包種茶', '洋蔥特產', '港邊餐廳'];
export const VSHOPS = C?.VSHOPS ?? ['茶葉批發', '溫泉旅館', '海景民宿', '檳榔冷飲', '活海產店', '牙醫診所', '中西藥局', '汽車旅館', '機車修理', '手沖咖啡', '衝浪教學', '百貨商場', '自助便當', '柴燒麵食', '水電行', '烤鳥老店'];
export const WARN = ['連續彎道', '注意落石', '減速慢行', '隧道開燈', '禁止超車', '注意行人', '易肇事路段', '陡坡慢行'];
const NAMES = C?.NAMES ?? ['新店', '坪林', '礁溪', '宜蘭', '羅東', '蘇澳', '南方澳', '東澳', '南澳', '和平', '太魯閣', '新城', '花蓮', '鹽寮', '水璉', '磯崎', '豐濱', '石梯坪', '靜浦', '長濱', '成功', '三仙台', '東河', '都蘭', '台東', '知本', '太麻里', '金崙', '大武', '楓港', '清水斷崖', '屏東', '多良車站', '頭城', '冬山', '崇德', '和仁', '八仙洞', '多良', '北回歸線', '南迴高架橋', '水往上流', '車城', '安朔', '草埔', '加路蘭', '芭崎', '小野柳'];

const SHIELDS = C?.SHIELDS ?? ['9', '11', '26'], TW = 2048, hcell = i => [i % 5 * 384, 512 + (i / 5 | 0) * 80, 384, 80], vcell = i => [i * 80, 1088, 80, 384], ncell = i => [i % 8 * 256, 1472 + (i / 8 | 0) * 80, 256, 80];
export const R2 = ([x, y, w, h], m = 2) => [(x + m) / TW, 1 - (y + h - m) / TW, (x + w - m) / TW, 1 - (y + m) / TW];
export const TILE = i => R2([i % 8 * 256, (i / 8 | 0) * 256, 256, 256], 1);
export const WHITE = R2([2000, 2000, 40, 40], 8);
export const HSIGN = t => R2(hcell(Math.max(0, SHOPS.indexOf(t)))), VSIGN = i => R2(vcell(i % 16)), WSIGN = t => R2(vcell(16 + WARN.indexOf(t))), NAME = t => { const i = NAMES.indexOf(t); return i < 0 ? null : R2(ncell(i), 1); };
export const DIGIT = c => R2([c === 'K' ? 640 : +c * 64, 1952, 64, 96], 2), SHIELD = r => R2([768 + SHIELDS.indexOf(r) * 96, 1952, 96, 96], 1);

const atlas = night => {
  const c = document.createElement('canvas'); c.width = c.height = night ? 1024 : TW; const x = c.getContext('2d'), R = rng(311); if (night) x.scale(.5, .5);
  const box = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
  const text = (t, X, Y, max, size, col, wt = 900) => { x.font = `${wt} ${size}px ${FONT}`; const w = x.measureText(t).width; if (w > max) x.font = `${wt} ${size * max / w}px ${FONT}`; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X, Y); };
  box(0, 0, TW, TW, night ? '#000' : '#fff');
  const WALL = '#e6e3dc', grime = (X, Y) => { for (let i = 0; i < 260; i++) box(X + R() * 254, Y + R() * 254, 2, 2, `rgba(70,62,50,${R() * .12})`); for (let i = 0; i < 9; i++) box(X + R() * 240, Y, 2 + R() * 9, 30 + R() * 190, `rgba(74,62,46,${.05 + R() * .16})`); for (let i = 0; i < 4; i++) box(X + R() * 236, Y + 150 + R() * 70, 3 + R() * 14, 40, `rgba(60,58,48,${R() * .14})`); };
  const grad = (X, Y, w, h, ...stops) => { const g = x.createLinearGradient(0, Y, 0, Y + h); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); box(X, Y, w, h, g); };
  const glass = (X, Y, w, h) => {
    const n = Math.max(2, Math.round(w / 62));
    if (night) { grad(X, Y, w, h, '#ffe2ae', '#f0b870'); for (let i = 1; i < n; i++) box(X + w * i / n - 2, Y, 4, h, '#3a3020'); return box(X, Y + h * .34, w, 3, '#3a3020'); }
    grad(X, Y, w, h, '#9db4c2', '#50656f', '#1d272d', '#333d40');
    if (R() < .6) { const cw = w * (.18 + R() * .3), cx = R() < .5 ? X : X + w - cw; box(cx, Y, cw, h, ['rgba(222,214,192,.8)', 'rgba(140,166,178,.75)', 'rgba(190,120,104,.7)', 'rgba(236,236,228,.7)'][R() * 4 | 0]); for (let e = 5; e < cw; e += 11) box(cx + e, Y, 3, h, 'rgba(0,0,0,.18)'); }
    else box(X + w * .2, Y + h * .12, w * .34, 6, 'rgba(246,244,224,.5)');
    x.fillStyle = 'rgba(214,232,240,.2)'; x.beginPath(); x.moveTo(X + w * .08, Y + h); x.lineTo(X + w * .5, Y); x.lineTo(X + w * .68, Y); x.lineTo(X + w * .26, Y + h); x.fill();
    for (let i = 1; i < n; i++) { box(X + w * i / n - 3, Y, 6, h, '#c4c7c3'); box(X + w * i / n + 3, Y, 3, h, 'rgba(0,0,0,.4)'); }
    box(X, Y + h * .34, w, 4, '#b9bcb8'); box(X, Y, w, 11, 'rgba(0,0,0,.45)'); box(X, Y, 7, h, 'rgba(0,0,0,.35)'); box(X, Y + h - 4, w, 4, '#d8dad5');
  };
  const win = (X, Y, w, h) => {
    if (!night) { box(X - 9, Y - 9, w + 18, h + 18, '#8f8e88'); box(X - 5, Y - 5, w + 10, h + 10, '#d6d5ce'); }
    glass(X, Y, w, h);
    if (!night) { box(X - 14, Y + h + 6, w + 28, 7, '#dcd9d0'); box(X - 12, Y + h + 13, w + 24, 7, 'rgba(0,0,0,.34)'); for (let i = 0; i < 5; i++) box(X - 10 + R() * (w + 16), Y + h + 18, 2 + R() * 5, 14 + R() * 50, `rgba(70,62,48,${.1 + R() * .2})`); }
  };
  const tiles = (X, Y) => { for (let j = 0; j < 256; j += 11) { box(X, Y + j, 256, 1.5, 'rgba(60,54,46,.2)'); for (let e = (j / 11 % 2) * 14; e < 256; e += 28) box(X + e, Y + j, 1.5, 11, 'rgba(60,54,46,.16)'); } for (let k = 0; k < 40; k++) box(X + (R() * 9 | 0) * 28, Y + (R() * 23 | 0) * 11, 27, 10, R() < .5 ? 'rgba(255,255,255,.16)' : 'rgba(80,66,48,.14)'); };
  for (let i = 0; i < 16; i++) {
    const X = i % 8 * 256, Y = (i / 8 | 0) * 256;
    if (!night) { box(X, Y, 256, 256, i === 8 ? '#e2d5cc' : WALL); if (i === 0 || i === 1 || i === 2 || i === 11 || i === 12) tiles(X, Y); }
    if (i === 0) { win(X + 56, Y + 60, 144, 108); }
    if (i === 1) { win(X + 34, Y + 56, 188, 124); if (!night) { x.strokeStyle = '#8d8f8a'; x.lineWidth = 4; for (let e = 28; e <= 228; e += 18) { x.beginPath(); x.moveTo(X + e, Y + 46); x.lineTo(X + e, Y + 196); x.stroke(); } box(X + 24, Y + 44, 208, 10, '#77786f'); box(X + 24, Y + 118, 208, 5, '#77786f'); box(X + 24, Y + 192, 208, 10, '#77786f'); box(X + 176, Y + 150, 50, 36, '#cfcdc4'); } }
    if (i === 2) { glass(X + 30, Y + 30, 100, 190); win(X + 156, Y + 62, 72, 90); if (!night) { box(X, Y + 146, 256, 12, '#9a978e'); for (let e = 8; e < 256; e += 20) box(X + e, Y + 156, 5, 74, '#8b8880'); box(X, Y + 228, 256, 28, '#bdb9ae'); box(X + 168, Y + 190, 44, 36, '#7b8f5e'); box(X + 40, Y + 120, 34, 24, '#b65b4a'); box(X + 82, Y + 126, 26, 20, '#5b78a0'); } }
    if (i === 3) { if (!night) { for (let e = 0; e < 256; e += 12) box(X + e, Y, 2, 256, 'rgba(0,0,0,.13)'); for (let e = 0; e < 256; e += 24) box(X, Y + e, 256, 2, 'rgba(0,0,0,.1)'); box(X, Y + 236, 256, 20, '#b7b2a6'); } win(X + 28, Y + 58, 86, 112); win(X + 142, Y + 58, 86, 112); }
    if (i === 4) {
      if (night) box(X + 8, Y + 40, 240, 216, '#c89a58');
      else {
        grad(X + 8, Y + 40, 240, 216, '#14120f', '#2e2a24', '#6b645a');
        x.fillStyle = 'rgba(0,0,0,.45)'; for (const [a, b] of [[8, 52], [248, 204]]) { x.beginPath(); x.moveTo(X + a, Y + 40); x.lineTo(X + b, Y + 74); x.lineTo(X + b, Y + 206); x.lineTo(X + a, Y + 256); x.fill(); }
        for (const e of [70, 150]) { box(X + e, Y + 62, 54, 5, '#f4f8e6'); box(X + e - 6, Y + 67, 66, 4, 'rgba(230,240,210,.25)'); }
        for (let j = 0; j < 4; j++) { const y = Y + 92 + j * 28; box(X + 52, y + 18, 152, 3, '#8a8478'); for (let e = 56; e < 198; e += 7 + R() * 5) box(X + e, y + 4 + R() * 7, 5 + R() * 3, 14 - R() * 5, ['#8c3f34', '#c9b98f', '#3d5f7a', '#d8d4c8', '#5f7448', '#b8883c'][R() * 6 | 0]); }
        box(X + 112, Y + 188, 130, 52, '#6e5a42'); box(X + 110, Y + 182, 134, 7, '#cdbd9c'); for (let e = 118; e < 236; e += 30) { box(X + e, Y + 194, 22, 40, 'rgba(0,0,0,.22)'); box(X + e + 2, Y + 196, 18, 3, 'rgba(255,255,255,.18)'); }
        box(X + 24, Y + 150, 40, 90, '#b9c2c4'); box(X + 28, Y + 156, 32, 62, '#35505a'); for (let e = 0; e < 3; e++) { box(X + 28, Y + 174 + e * 16, 32, 2, '#aab4b6'); for (let q = 30; q < 56; q += 7) box(X + q, Y + 160 + e * 16, 5, 13, ['#b4342a', '#d8942a', '#3f7f5a', '#e4e0d6'][R() * 4 | 0]); }
        box(X + 8, Y + 40, 240, 16, '#77756d'); for (let e = 42; e < 56; e += 4) box(X + 8, Y + e, 240, 1.5, '#4c4a44'); box(X + 8, Y + 40, 9, 216, '#a5a095'); box(X + 247, Y + 40, 9, 216, '#8a857b'); box(X + 8, Y + 244, 240, 12, '#8d887e');
      }
    }
    if (i === 5 && !night) { box(X + 14, Y + 46, 228, 210, '#aaa9a2'); for (let e = 50; e < 252; e += 11) { box(X + 14, Y + e, 228, 4, '#8a8982'); box(X + 14, Y + e + 4, 228, 2, '#c9c8c0'); } box(X + 110, Y + 232, 36, 8, '#555'); }
    if (i === 6) { box(X + 14, Y + 52, 228, 204, night ? '#e8d4a8' : '#35444a'); if (!night) { box(X + 20, Y + 58, 90, 120, 'rgba(200,215,220,.2)'); for (const e of [14, 88, 162, 238]) box(X + e, Y + 52, 5, 204, '#c6c8c4'); box(X + 14, Y + 52, 228, 6, '#c6c8c4'); box(X + 34, Y + 84, 40, 56, '#e9e4d2'); box(X + 186, Y + 200, 34, 56, '#8b5a40'); } }
    if (i === 7) { if (!night) { box(X + 26, Y + 56, 104, 200, '#6f4436'); box(X + 34, Y + 66, 40, 180, '#86584a'); box(X + 82, Y + 66, 40, 180, '#86584a'); box(X + 16, Y + 60, 8, 180, '#b8322a'); box(X + 132, Y + 60, 8, 180, '#b8322a'); box(X + 30, Y + 40, 96, 16, '#b8322a'); } win(X + 160, Y + 90, 72, 92); }
    if (i === 8) { if (!night) for (let r = 0; r < 256; r += 16) { box(X, Y + r, 256, 2, 'rgba(255,255,255,.55)'); for (let e = (r / 16 % 2) * 20; e < 256; e += 40) box(X + e, Y + r, 2, 16, 'rgba(255,255,255,.55)'); } if (!night) { box(X + 60, Y + 70, 136, 112, '#6b5a48'); } glass(X + 70, Y + 80, 116, 92); if (!night) for (let e = 82; e < 180; e += 16) box(X + e, Y + 80, 4, 92, '#6b5a48'); }
    if (i === 9) { glass(X + 6, Y + 22, 118, 160); glass(X + 132, Y + 22, 118, 160); if (!night) { box(X, Y + 160, 256, 8, '#d9dcd9'); for (let e = 4; e < 256; e += 16) box(X + e, Y + 168, 3, 56, '#c3c7c4'); box(X, Y + 222, 256, 34, '#cfcbc0'); box(X + 126, Y + 16, 5, 170, '#c3c7c4'); } }
    if (i === 10) { if (!night) { for (let e = 0; e < 256; e += 16) { box(X + e, Y, 7, 256, 'rgba(0,0,0,.16)'); box(X + e + 8, Y, 3, 256, 'rgba(255,255,255,.5)'); } for (let e = 0; e < 9; e++) box(X + R() * 240, Y + R() * 100, 4 + R() * 8, 30 + R() * 130, 'rgba(130,72,38,.3)'); } if (!night) box(X + 40, Y + 80, 80, 66, '#5d6260'); }
    if (i === 11) { win(X + 176, Y + 76, 44, 56); if (!night) { box(X + 60, Y, 7, 256, '#9b9992'); box(X + 90, Y + 150, 46, 34, '#cfcdc6'); box(X + 98, Y + 156, 30, 22, '#77787a'); } }
    if (i === 13 && !night) { box(X, Y, 256, 256, '#d8cfc8'); for (let e = 0; e < 256; e += 22) { box(X + e, Y, 8, 256, 'rgba(0,0,0,.28)'); box(X + e + 9, Y, 5, 256, 'rgba(255,255,255,.35)'); } for (let e = 0; e < 256; e += 36) box(X, Y + e, 256, 4, 'rgba(0,0,0,.22)'); }
    if (i === 14 && !night) { for (let e = 0; e < 256; e += 13) { box(X + e, Y, 5, 256, 'rgba(0,0,0,.2)'); box(X + e + 6, Y, 3, 256, 'rgba(255,255,255,.6)'); } }
    if (i === 15) {
      if (night) box(X + 8, Y + 40, 240, 216, '#d8b070');
      else {
        grad(X + 8, Y + 40, 240, 216, '#1b1612', '#3a2f26', '#6a5e50');
        box(X + 24, Y + 66, 208, 46, '#e6dcc2'); box(X + 24, Y + 66, 208, 5, '#a03328'); for (let e = 36; e < 222; e += 15) for (let j = 76; j < 106; j += 6 + R() * 3) box(X + e, Y + j, 3 + R() * 6, 3, '#3c2a20');
        for (const e of [40, 128, 216]) { box(X + e - 1, Y + 40, 2, 24, '#222'); box(X + e - 14, Y + 118, 28, 24, '#b02a1e'); box(X + e - 10, Y + 115, 20, 4, '#d8a53a'); box(X + e - 10, Y + 141, 20, 4, '#d8a53a'); box(X + e - 9, Y + 122, 5, 16, 'rgba(255,190,140,.45)'); }
        grad(X + 22, Y + 176, 150, 70, '#d5d9da', '#8d9396', '#b9bec0'); box(X + 18, Y + 170, 158, 8, '#eef0ee'); for (const e of [40, 84]) { box(X + e, Y + 148, 30, 22, '#9aa0a3'); box(X + e - 3, Y + 144, 36, 6, '#c9ced0'); box(X + e + 4, Y + 130, 5, 12, 'rgba(255,255,255,.18)'); }
        box(X + 22, Y + 208, 150, 3, 'rgba(0,0,0,.3)');
        for (const e of [188, 222]) { box(X + e, Y + 206, 24, 7, '#b4342a'); for (const q of [3, 17]) box(X + e + q, Y + 213, 4, 34, '#7a241c'); }
        box(X + 8, Y + 40, 240, 12, '#77756d'); box(X + 8, Y + 40, 9, 216, '#a5a095'); box(X + 247, Y + 40, 9, 216, '#8a857b'); box(X + 8, Y + 246, 240, 10, '#8d887e');
      }
    }
    if (!night && i < 13) { grime(X, Y); box(X, Y, 256, 7, 'rgba(0,0,0,.2)'); }
  }
  const BG = ['#b4342a', '#2a5796', '#1f6b4a', '#d8942a', '#eeeae0', '#8a2e3c', '#2f6f86', '#e8d9a8', '#c2521f', '#3b4a3a'];
  SHOPS.forEach((t, i) => { const [X, Y, w, h] = hcell(i), k = /茶/.test(t) ? 8 : i * 7 % BG.length, bg = BG[k], pale = k === 4 || k === 7; box(X, Y, w, h, night ? (pale ? '#8a867a' : bg) : bg); if (!night) box(X + 6, Y + 6, w - 12, h - 12, 'rgba(255,255,255,.04)'); text(t, X + w / 2, Y + h / 2 + 3, w - 34, 60, pale ? (night ? '#1a0a05' : '#a02a20') : '#fbf6e8'); });
  VSHOPS.forEach((t, i) => { const [X, Y, w, h] = vcell(i), k = i * 3 % BG.length, bg = BG[k], pale = k === 4 || k === 7; box(X, Y, w, h, night ? (pale ? '#8a867a' : bg) : bg); [...t].forEach((q, e) => text(q, X + w / 2, Y + h / t.length * (e + .5), w - 12, 66, pale ? (night ? '#1a0a05' : '#1f3f80') : '#fbf6e8')); });
  WARN.forEach((t, i) => { const [X, Y, w, h] = vcell(16 + i); box(X, Y, w, h, night ? '#7a5a00' : '#f0b21c'); if (!night) { x.strokeStyle = '#1a1a14'; x.lineWidth = 4; x.strokeRect(X + 6, Y + 6, w - 12, h - 12); } [...t].forEach((q, e) => text(q, X + w / 2, Y + 14 + (h - 28) / t.length * (e + .5), w - 18, Math.min(62, (h - 30) / t.length * .9), '#141410')); });
  NAMES.forEach((t, i) => { const [X, Y, w, h] = ncell(i); box(X, Y, w, h, night ? '#063a20' : '#0b6b41'); text(t, X + w / 2, Y + h / 2 + 3, w - 16, 62, night ? '#aaa' : '#f4f6f0', 700); });
  for (let i = 0; i < 11; i++) { const X = i * 64, Y = 1952; box(X, Y, 64, 96, night ? '#063a20' : '#0b6b41'); text(i === 10 ? 'K' : String(i), X + 32, Y + 51, 58, 84, night ? '#aaa' : '#f4f6f0', 700); }
  SHIELDS.forEach((t, i) => { const X = 768 + i * 96, Y = 1952; if (t.length > 2 && /^2/.test(t)) { box(X, Y, 96, 96, night ? '#3a3a38' : '#f6f6f0'); x.strokeStyle = '#16181a'; x.lineWidth = 6; x.strokeRect(X + 5, Y + 12, 86, 72); x.fillStyle = '#16181a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 40px sans-serif`; x.fillText(t, X + 48, Y + 49); return; } if (!night) box(X, Y, 96, 96, '#dfe2e0'); x.fillStyle = night ? '#0a2050' : '#1b47a0'; x.beginPath(); x.moveTo(X + 6, Y + 14); x.quadraticCurveTo(X + 48, Y - 2, X + 90, Y + 14); x.quadraticCurveTo(X + 92, Y + 68, X + 48, Y + 94); x.quadraticCurveTo(X + 4, Y + 68, X + 6, Y + 14); x.fill(); text(t, X + 48, Y + 48, 62, 62, '#fff'); });
  box(1996, 1996, 48, 48, night ? '#ffd9a0' : '#fff');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

export const uNight = { value: 0 };
const spot_ = (x, z, i, j) => { const v = Math.sin(x * 12.9898 + z * 78.233 + i * 37.719 + j * 4.581) * 43758.5453; return v - Math.floor(v); };
const shopGlow = (glow, K, i) => glow && (spot_(K.x, K.z, i, 0) < .4 ? -.8 : 1);
const roomGlow = (glow, K, i, j) => glow && (spot_(K.x, K.z, i, j) < .35 ? -glow : glow);
export const litPane = (K, x0, x1, y0, y1, z) => { const v = spot_(K.x, K.z, x0, y0); if (v < .35) K.face(x0, x1, y0, y1, z, '#31414c', undefined, v < .12 ? -.65 : .8); };
const lampGlsl = s => s.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float lampOn = smoothstep(.06, .55, uNight), power = abs(vGlow);
  if (vGlow < -.01) totalEmissiveRadiance = vec3(dot(totalEmissiveRadiance, vec3(.3, .6, .1))) * vec3(.8, .95, 1.15);
  totalEmissiveRadiance *= power * (power > 1.7 ? .12 + lampOn : lampOn);`);
let mat = null;
export const material = () => {
  if (mat) return mat;
  return mat = litMaterial(atlas(false), atlas(true), uNight);
};
export const litMaterial = (map, emissiveMap, night) => {
  const mat = new THREE.MeshStandardMaterial({ map, emissive: '#fff', emissiveMap, vertexColors: true, roughness: .82 });
  mat.onBeforeCompile = s => {
    s.uniforms.uNight = night;
    s.vertexShader = 'attribute float glow; varying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = glow;');
    s.fragmentShader = 'uniform float uNight; varying float vGlow;\n' + lampGlsl(s.fragmentShader);
  };
  mat.customProgramCacheKey = () => 'easttown';
  grime(mat, .17);
  return mat;
};

const colors = new Map(), rgb = h => { let c = colors.get(h); if (!c) colors.set(h, c = new THREE.Color(h)); return c; };
export class Kit {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.g = []; this.i = []; this.at(0, 0, 0, 0); }
  at(x, y, z, a) { this.x = x; this.y = y; this.z = z; this.cos = Math.cos(a); this.sin = Math.sin(a); this.a = a; return this; }
  add(geo, x, y, z, yaw = 0, tint) {
    const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color, cs = this.cos, sn = this.sin, c = Math.cos(yaw), n = Math.sin(yaw), t = tint ? rgb(tint) : null, u = (WHITE[0] + WHITE[2]) / 2, v = (WHITE[1] + WHITE[3]) / 2, k0 = this.p.length / 3;
    for (let k = 0; k < P.count; k++) {
      const px = x + P.getX(k) * c + P.getZ(k) * n, pz = z - P.getX(k) * n + P.getZ(k) * c, nx = N.getX(k) * c + N.getZ(k) * n, nz = -N.getX(k) * n + N.getZ(k) * c;
      this.p.push(this.x + px * cs + pz * sn, this.y + y + P.getY(k), this.z - px * sn + pz * cs); this.n.push(nx * cs + nz * sn, N.getY(k), -nx * sn + nz * cs);
      this.c.push(C.getX(k) * (t?.r ?? 1), C.getY(k) * (t?.g ?? 1), C.getZ(k) * (t?.b ?? 1)); this.g.push(0); this.u.push(u, v); this.i.push(k0 + k);
    }
  }
  quad(a, b, c, d, color, uv = WHITE, glow = 0) {
    const k = this.p.length / 3, col = typeof color === 'string' ? rgb(color) : color, cs = this.cos, sn = this.sin;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const q of [a, b, c, d]) { this.p.push(this.x + q[0] * cs + q[2] * sn, this.y + q[1], this.z - q[0] * sn + q[2] * cs); this.n.push(nx * cs + nz * sn, ny, -nx * sn + nz * cs); this.c.push(col.r, col.g, col.b); this.g.push(glow); }
    this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  face(x0, x1, y0, y1, z, color, uv, glow) { this.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], color, uv, glow); }
  box(x0, x1, y0, y1, z0, z1, color, skip = '') {
    if (!skip.includes('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color);
    if (!skip.includes('k')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color);
    if (!skip.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color);
  }
  side(z0, z1, y0, y1, x, dir, color, uv, glow) { if (dir > 0) this.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], color, uv, glow); else this.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], color, uv, glow); }
  cyl(x, z, y0, y1, r0, r1, color, n = 8, cap = true) {
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.quad([x + cb * r0, y0, z + sb * r0], [x + ca * r0, y0, z + sa * r0], [x + ca * r1, y1, z + sa * r1], [x + cb * r1, y1, z + sb * r1], color);
      if (cap && r1 > .05) this.quad([x, y1, z], [x + cb * r1, y1, z + sb * r1], [x + ca * r1, y1, z + sa * r1], [x, y1, z], color);
    }
  }
  bar(a, b, t, color) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], h = Math.hypot(dx, dz), px = h > 1e-3 ? -dz / h * t : t, pz = h > 1e-3 ? dx / h * t : 0;
    const l = Math.hypot(dx, dy, dz) || 1, qx = h > 1e-3 ? -dx * dy / (h * l) * t : 0, qy = h > 1e-3 ? h / l * t : 0, qz = h > 1e-3 ? -dz * dy / (h * l) * t : t;
    const ring = p => [[p[0] + px, p[1], p[2] + pz], [p[0] + qx, p[1] + qy, p[2] + qz], [p[0] - px, p[1], p[2] - pz], [p[0] - qx, p[1] - qy, p[2] - qz]];
    const A = ring(a), B = ring(b); for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; this.quad(A[m], A[k], B[k], B[m], color); this.quad(A[k], A[m], B[m], B[k], color); }
  }
  mesh(shadow = false, skin) {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry();
    for (const [k, a, z] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3], ['glow', this.g, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z));
    g.setIndex(this.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, skin ?? material()); m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}

const Y = new THREE.Vector3(0, 1, 0);
const limb = (a, b, r0, r1, c, n = 5) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A); return paint(new THREE.CylinderGeometry(r1, r0, d.length(), n, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize())).translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2), c); };
const WEAR = [['#c25a44', '#2e3445', '#1b1714', 0], ['#e3e1da', '#3f4146', '#2a1f18', 1], ['#3d6a8a', '#6e604b', '#141414', 2], ['#48705a', '#26282d', '#8a8680', 1], ['#d9a62c', '#3b4352', '#161210', 0], ['#bd8293', '#bcb6a8', '#241a14', 2]];
const human = ([shirt, pants, hair, pose], i, far) => still(shirt, pants, hair, pose, i, undefined, !far);
const side = (pts, w, c) => paint(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: w, bevelEnabled: true, bevelSize: .025, bevelThickness: .03, bevelSegments: 1 }).translate(0, 0, -w / 2).rotateY(-Math.PI / 2), c);
const tyre = z => [gc(.25, .25, .1, 0, .25, z, '#141517', 11, 0, Math.PI / 2), gc(.12, .12, .115, 0, .25, z, '#9aa0a4', 8, 0, Math.PI / 2)];
const vespa = () => merge([...tyre(-.62), ...tyre(.66),
  side([[-.86, .46], [-.2, .34], [-.12, .5], [-.14, .74], [-.66, .8], [-.9, .68]], .3, '#ffffff'),
  side([[-.68, .8], [-.14, .76], [-.02, .84], [-.16, .89], [-.64, .9]], .22, '#1d1d1f'),
  side([[.34, .34], [.5, .34], [.62, .7], [.52, 1.02], [.42, 1.0], [.46, .7]], .34, '#ffffff'),
  gb(.3, .06, .56, 0, .34, .12, '#3a3b3e'), gb(.16, .07, .36, 0, .53, .68, '#ffffff', .12),
  gc(.035, .035, .6, 0, .55, .62, '#8d9296', 6, -.28), gb(.24, .17, .17, 0, 1.06, .48, '#ffffff'), gb(.13, .08, .03, 0, 1.07, .575, '#f4f1dc'),
  gc(.022, .022, .66, 0, 1.08, .44, '#2a2b2d', 5, 0, Math.PI / 2), ...[-1, 1].flatMap(k => [gc(.033, .033, .12, k * .3, 1.08, .44, '#111214', 6, 0, Math.PI / 2), gc(.008, .008, .2, k * .26, 1.19, .43, '#77797c', 4, 0, -k * .45), gb(.1, .07, .025, k * .32, 1.29, .43, '#3c444a')]),
  gb(.2, .06, .08, 0, .7, -.92, '#8e1410'), gb(.26, .03, .2, 0, .86, -.82, '#2a2b2d'), gc(.04, .04, .4, .18, .3, -.7, '#77797c', 6, Math.PI / 2)]);
const vespaFar = () => merge([gb(.12, .48, .48, 0, .24, -.62, '#141517'), gb(.12, .48, .48, 0, .24, .66, '#141517'), gb(.3, .4, .78, 0, .58, -.5, '#ffffff'), gb(.24, .08, .56, 0, .84, -.4, '#1d1d1f'), gb(.34, .7, .1, 0, .7, .5, '#ffffff', -.2), gb(.62, .07, .07, 0, 1.08, .45, '#2a2b2d')]);
const CARS = [['sedan', 0], ['sedan', 3], ['hatch', 1], ['suv', 1], ['mpv', 0], ['pickup', 0]], CARTINT = ['#ffffff', '#3a3f45', '#c4554c', '#4a4f55', '#ffffff', '#4d78bd'];
const CARPAINT = ['#e9ebea', '#8d1f22', '#27466b', '#7d858b', '#aeb4b8', '#3d5a4a'];
const geos = new Map(), geo = (kind, v, far) => {
  const k = kind + v + (far ? 'f' : ''); let g = geos.get(k);
  if (!g) geos.set(k, g = kind === 'car' ? parked(CARS[v][0], CARPAINT[v]).clone().rotateY(Math.PI) : kind === 'person' ? human(WEAR[v], v, far) : far ? vespaFar() : vespa());
  return g;
};
const nearest = (list, c) => { const h = new THREE.Color(c), d = list.map(q => { const o = new THREE.Color(q); return (o.r - h.r) ** 2 + (o.g - h.g) ** 2 + (o.b - h.b) ** 2; }); return d.indexOf(Math.min(...d)); };
export const car = (K, x, y, z, color, far = false) => K.add(geo('car', nearest(CARTINT, color), far), x, y, z);
export const scooter = (K, x, y, z, color, far = false) => K.add(geo('scooter', 0, far), x, y, z, 0, color);
export const person = (K, x, y, z, shirt, R) => K.add(geo('person', R() * WEAR.length | 0, false), x, y, z, R() * 6.28);

const NEAR = 40 * 40, FAR = 420 * 420, folk = () => {
  const root = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .15 }), pools = new Map(), X = new THREE.Object3D(), col = new THREE.Color(), lists = new Set(), at = new THREE.Vector3(1e9, 0, 0);
  let dirty = true;
  const pool = (kind, v, far) => {
    const key = kind === 'car' && far ? 'carf' : kind === 'scooter' ? 'scooter' + (far ? 'f' : '') : kind + v + (kind === 'person' && far ? 'f' : ''); let m = pools.get(key);
    if (!m) { m = new THREE.InstancedMesh(geo(kind, kind === 'car' && far ? 0 : v, far), mat, far ? 700 : 200); m.userData.tint = kind === 'scooter' || kind === 'car' && far; m.castShadow = !far; m.receiveShadow = true; m.frustumCulled = false; if (m.userData.tint) m.setColorAt(0, col.set('#fff')); m.count = 0; pools.set(key, m); root.add(m); }
    return m;
  };
  for (let v = 0; v < 6; v++) pool('car', v, false);
  for (const far of [false, true]) pool('scooter', 0, far);
  pool('car', 0, true);
  return {
    root,
    add(list) { CROWD.add(list, list.filter(q => q.kind === 'person')); for (const q of list) if (q.kind !== 'person') q.near ??= pool(q.kind, q.v, false), q.far ??= pool(q.kind, q.v, true); lists.add(list); dirty = true; },
    drop(list) { CROWD.drop(list); if (lists.delete(list)) dirty = true; },
    update(state) {
      const cam = state.cam.position, x = cam.x + state.o.x, y = cam.y + state.o.y, z = cam.z + state.o.z;
      if (dirty || (x - at.x) ** 2 + (z - at.z) ** 2 > 16) {
        dirty = false; at.set(x, y, z);
        for (const m of pools.values()) m.count = 0;
        for (const list of lists) for (const q of list) {
          if (q.kind === 'person') continue;
          const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d > FAR) continue;
          const m = d > NEAR ? q.far : q.near, n = m.count; if (n >= m.instanceMatrix.count) continue;
          X.position.set(q.x - x, q.y - y, q.z - z); X.rotation.set(0, q.yaw, 0); X.updateMatrix(); m.setMatrixAt(n, X.matrix); if (m.userData.tint) m.setColorAt(n, col.set(q.color)); m.count = n + 1;
        }
        for (const m of pools.values()) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      }
      root.position.set(at.x - state.o.x, at.y - state.o.y, at.z - state.o.z);
    },
  };
};

const pick = (R, a) => a[R() * a.length | 0];
const DULL = ['#e8e4da', '#d9c9a4', '#c8c4bb', '#b59a86', '#d6b79a', '#a9c0b4', '#e3d3ae', '#9fb0ba'], BRICK = ['#b97d66', '#a96e5a', '#c48e74'], TILEC = ['#cfa590', '#b58a76', '#9fb2ab', '#d9d5cc', '#c9b597'], ROOF = ['#a9513c', '#8f4636', '#b6603f'], TIN = ['#8fa8b4', '#a8554a', '#7c8d80', '#b7babc', '#5f7f9a'];
export const STYLES = {
  xindian: { fl: [3, 5], wid: [4.2, 7.5], set: [3.2, 4.2], gap: .06, wall: ['#d6d2c8', '#bdbab0', '#a9a59c', '#cdbba4', '#8d7268'], up: [1, 1, 3, 2, 0], low: [4, 5, 6, 7], sign: .75, vsign: .55, shops: ['順風機車', '輪胎行', '阿珠便當', '金順五金', '冷氣水電', '大吉藥局', '福來早餐', '牛肉麵'], L: 'row', R: 'river', walk: 1 },
  pinglin: { yard: 1, fl: [1, 3], wid: [5, 9], set: [3.6, 8], gap: .34, wall: ['#c9c4b8', '#a98a7a', '#b9c2bd', '#8f8377', '#d5cfc0', '#9c4a3c'], up: [1, 0, 8, 1, 11], low: [4, 4, 7, 5], sign: .85, vsign: .5, warm: 1, shops: ['茗香茶行', '老街茶鋪', '溪畔茶莊', '包種茶', '春田麵店', '手工剉冰', '阿嬤豆花'], vshops: [0, 0, 0, 13, 2], L: 'row', R: 'row', walk: 1, tiled: .25 },
  jiaoxi: { fl: [5, 10], wid: [10, 18], set: [7, 14], gap: .35, wall: ['#f0e6cc', '#c99f72', '#a8bcc4', '#e0b9a4', '#8c6a5a'], up: [9, 9, 9, 3], low: [6, 6, 4], sign: .6, vsign: .7, shops: ['暖泉會館', '湯悅飯店', '海味小吃', '滿家百貨'], vshops: [1, 1, 1, 7, 2], L: 'row', R: 'row', walk: 1, back: .5 },
  farm: { fl: [2, 3], wid: [6, 11], set: [16, 70], gap: .82, wall: ['#e2ddd0', '#cbb8a4', '#d8d4cb', '#b98570', '#c6cdc8'], up: [0, 2, 3, 1], low: [7, 7, 5], sign: .04, vsign: 0, L: 'spread', R: 'spread', tiled: .55, shops: ['阿發雜貨'] },
  yilan: { fl: [3, 7], wid: [7, 13], set: [7, 26], gap: .5, wall: DULL, up: [3, 2, 0, 9, 1], low: [6, 4, 5], sign: .5, vsign: .3, L: 'row', R: 'row', walk: 1, back: .4 },
  suao: { fl: [3, 5], wid: [4.5, 8], set: [3.4, 4.8], gap: .08, wall: ['#e4dcc4', '#8fb4c4', '#d29478', '#94b098', '#e8d9a8', '#8496ac'], up: [1, 3, 2, 0], low: [4, 5, 6], sign: .75, vsign: .5, shops: ['現撈海產', '港邊餐廳', '旗魚丸湯', '海味小吃', '冷氣水電', '阿發雜貨'], vshops: [4, 4, 6, 12], L: 'row', R: 'row', walk: 1, back: .5 },
  low: { fl: [1, 2], wid: [5, 10], set: [4, 11], gap: .3, wall: [...BRICK, ...BRICK, '#ddd3bc', '#aebfb0'], up: [8, 0, 1], low: [7, 8, 5, 4], sign: .3, vsign: .12, L: 'row', R: 'row', tiled: .65, back: .25 },
  village: { fl: [1, 2], wid: [5, 10], set: [4, 14], gap: .42, wall: ['#e8e3d4', '#b9cbb8', '#dcc096', '#b4664e', '#d39a82', '#8fb0ba', '#c9c2b4'], up: [0, 1, 2], low: [7, 5, 4, 7], sign: .25, vsign: .1, L: 'row', R: 'row', tiled: .5 },
  heping: { fl: [1, 3], wid: [6, 12], set: [5, 14], gap: .45, wall: ['#c9c6bc', '#b4b4ae', '#a89a8a', '#d3cfc4'], up: [0, 10, 1], low: [5, 7, 4, 10], sign: .3, vsign: .2, L: 'row', R: 'row', tiled: .4 },
  chongde: { fl: [1, 2], wid: [6, 10], set: [7, 16], gap: .5, wall: DULL, up: [0, 1], low: [7, 5], sign: .12, vsign: 0, L: 'row', R: 'row', tiled: .4, fence: 1 },
  hualien: { fl: [2, 6], wid: [5, 11], set: [4, 8], gap: .2, wall: ['#e6e3da', '#d6ccba', '#bfc6c8', '#c9a898', '#a9aca6', '#d8d8d2'], up: [3, 2, 0, 9, 1], low: [6, 4, 5, 6], sign: .65, vsign: .4, L: 'row', R: 'row', walk: 1, back: .5, fence: 1 },
  chenggong: { fl: [2, 4], wid: [5, 9], set: [3.6, 6], gap: .12, wall: ['#ece6d2', '#a4c8cc', '#e0b490', '#c4c0b0', '#c98a74'], up: [1, 0, 2, 3], low: [4, 5, 6, 7], sign: .6, vsign: .35, shops: ['現撈海產', '旗魚丸湯', '港邊餐廳', '阿發雜貨', '大吉藥局', '福來早餐'], vshops: [4, 4, 6, 8], L: 'row', R: 'row', walk: 1, back: .3 },
  dulan: { fl: [1, 2], wid: [5, 9], set: [4.5, 10], gap: .25, wall: ['#e8e2cf', '#5f8f96', '#c98a4a', '#8a6a4c', '#d9d9d2', '#5d7f63'], up: [0, 2, 10], low: [6, 4, 6], sign: .7, vsign: .25, shops: ['浪花咖啡', '南灣衝浪', '手工剉冰', '釋迦專賣', '阿發雜貨'], vshops: [9, 10, 2], L: 'row', R: 'row', tiled: .3, surf: 1 },
  taitung: { fl: [1, 4], wid: [5, 10], set: [5, 14], gap: .25, wall: DULL, up: [0, 1, 3, 2], low: [4, 5, 6, 7], sign: .5, vsign: .3, shops: ['釋迦專賣', '米苔目', '阿珠便當', '大吉藥局', '輪胎行', '順風機車'], L: 'row', R: 'row', back: .45 },
  taimali: { fl: [2, 4], wid: [4.5, 8], set: [2.9, 3.6], gap: .04, wall: ['#ded9cc', '#bdb8ab', '#c9a593', '#d8d8d2', '#aebdb6'], up: [1, 3, 0, 2], low: [4, 6, 5, 4], sign: .9, vsign: .5, shops: ['海風商行', '滿家百貨', '旗魚丸湯', '阿珠便當', '金針山產', '釋迦專賣', '大吉藥局'], L: 'spread', R: 'row', walk: 1, back: .25, green: 1 },
  jinlun: { fl: [1, 3], wid: [6, 11], set: [5, 12], gap: .35, wall: ['#e8e2cf', '#d9b59a', '#a9c4bc', '#cdd3d4', '#c97f5f'], up: [0, 2, 9], low: [6, 7, 4], sign: .5, vsign: .5, shops: ['暖泉會館', '金針山產', '阿發雜貨', '米苔目'], vshops: [1, 1, 2], L: 'row', R: 'row', tiled: .35 },
  fenggang: { fl: [1, 3], wid: [4.5, 8], set: [3.6, 5.5], gap: .1, wall: ['#d8d3c6', '#c9a593', '#b9b6ae', '#a96e5a'], up: [1, 0, 8], low: [4, 4, 5, 4], sign: .95, vsign: .6, warm: 1, shops: ['烤小鳥', '烤小鳥', '洋蔥特產', '旗魚丸湯', '阿珠便當'], vshops: [15, 15, 3, 4], L: 'row', R: 'row', walk: 1, stall: 1 },
};
export const ZONES = C?.ZONES ?? [[120, 2150, 'xindian'], [26100, 28100, 'pinglin'], [60300, 62900, 'jiaoxi'], [62900, 78000, 'farm'], [78000, 81500, 'yilan'], [81500, 91600, 'farm'], [91600, 94100, 'suao'], [107900, 109100, 'low'], [117700, 119900, 'low'], [145400, 146700, 'heping'], [167300, 169000, 'chongde'], [183400, 186400, 'chongde'], [189800, 194700, 'hualien'], [207450, 207850, 'village'], [218000, 218900, 'village'], [230800, 231600, 'village'], [244200, 245100, 'village'], [262900, 263500, 'village'], [267900, 268500, 'village'], [279900, 281200, 'chenggong'], [289300, 289900, 'village'], [294100, 294600, 'village'], [306200, 308300, 'chenggong'], [311900, 312400, 'village'], [317500, 318000, 'village'], [324700, 325500, 'village'], [338300, 339800, 'dulan'], [354800, 358600, 'taitung'], [363200, 364000, 'village'], [380300, 382000, 'taimali'], [390300, 391100, 'jinlun'], [414300, 415500, 'dawu'], [418300, 418800, 'village'], [422000, 422500, 'village'], [446300, 447100, 'fenggang']];
Object.assign(STYLES, C?.STYLES);
STYLES.puli = { ...STYLES.pinglin, fl: [1, 3], set: [3.4, 8], gap: .34, sign: .6, vsign: .3 };
STYLES.dawu = { ...STYLES.village, fl: [1, 3], set: [4, 8], gap: .2, sign: .5, shops: ['米苔目', '阿珠便當', '現撈海產', '阿發雜貨'] };
export const zoneAt = s => { let lo = 0, hi = ZONES.length - 1; while (lo < hi) { const m = lo + hi + 1 >> 1; if (ZONES[m][0] <= s) lo = m; else hi = m - 1; } const z = ZONES[lo]; return s >= z[0] && s < z[1] ? z : null; };

export const flats = world => {
  if (world.flats) return world.flats;
  const T = world.T, grid = new Map(), C = 48, list = [];
  const add = f => {
    const pts = []; for (let s = f.s0 - f.ramp; s <= f.s1 + f.ramp; s += 6) { if (s < 0 || s > T.length - 1 || T.inTunnel(s) || T.onBridge(s)) continue; const p = T.pos(s, T.axis(s), {}); pts.push({ f, s, x: p.x, z: p.z, y: p.y, c: Math.cos(p.h), n: Math.sin(p.h), half: T.width(s) / 2 }); }
    for (const q of pts) { const r = f.reach + 30; for (let a = Math.floor((q.x - r) / C); a <= Math.floor((q.x + r) / C); a++) for (let b = Math.floor((q.z - r) / C); b <= Math.floor((q.z + r) / C); b++) { const k = a * 65536 + b; (grid.get(k) ?? grid.set(k, []).get(k)).push(q); } }
  };
  const find = (x, z) => { const l = grid.get(Math.floor(x / C) * 65536 + Math.floor(z / C)); if (!l) return null; let best = 1e9, at = null; for (const q of l) { const d = (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z); if (d < best) best = d, at = q; } return at; };
  const look = (x, z) => {
    const q = find(x, z); if (!q) return null;
    const dx = x - q.x, dz = z - q.z, e = dx * q.c + dz * q.n, along = dx * q.n - dz * q.c, f = q.f, side = e > 0 ? 1 : -1, out = Math.abs(e) - q.half;
    if (f.side && side !== f.side || Math.abs(along) > 30) return null;
    const t = smooth(f.s0 - f.ramp, f.s0, q.s + along) * (1 - smooth(f.s1, f.s1 + f.ramp, q.s + along));
    return { q, f, side, out, t };
  };
  world.shapers.push((x, z, h) => {
    const m = look(x, z); if (!m || h < -1.2) return h;
    const { q, f, side, out, t } = m, st = f.st;
    if (st && st[side > 0 ? 'R' : 'L'] === 'river') { const w = t * (1 - smooth(34, 55, out)); return lerp(h, lerp(q.y - .7, q.y - 9, smooth(6.5, 12, out)), w); }
    const w = t * (1 - smooth(f.reach, f.reach + 24, out)); return w > 0 ? lerp(h, q.y - .65, w) : h;
  });
  world.paint.push((w, x, z) => {
    const m = look(x, z); if (!m || !m.f.st || m.t < .5 || w[3] >= 1) return; const k = m.f.kind, st = m.f.st;
    if (k === 'farm') { if (m.out < 60) w[0] = 1, w[1] = 0, w[2] = 0, w[3] = 0; return; }
    if (st[m.side > 0 ? 'R' : 'L'] === 'river') { if (m.out > 6 && m.out < 34) w[0] = 0, w[1] = 0, w[2] = .7, w[3] = m.out > 14 && m.out < 28 ? 1 : 0; return; }
    if (m.out < m.f.reach - 10) w[0] = 0, w[1] = .85, w[2] = .15, w[3] = 0;
  });
  for (const [s0, s1, kind] of ZONES) { const st = STYLES[kind]; add({ s0, s1, kind, st, ramp: 90, reach: kind === 'farm' ? 80 : st.back ? 48 : 30, side: C?.coast ? -C.coast((s0 + s1) / 2).sign : 0 }); }
  world.townAt = townAt;
  return world.flats = { add, look, list };
};

const roofGable = (K, w, y, d, color) => {
  const h = Math.min(1.7, d * .22), m = -d / 2, a = w / 2 + .25, uv = TILE(13);
  K.quad([-a, y, .45], [a, y, .45], [a, y + h, m], [-a, y + h, m], color, uv); K.quad([a, y, -d - .3], [-a, y, -d - .3], [-a, y + h, m], [a, y + h, m], color, uv);
  for (const x of [-w / 2, w / 2]) { const q = x > 0 ? [[x, y, 0], [x, y, -d], [x, y + h, m], [x, y + h, m]] : [[x, y, -d], [x, y, 0], [x, y + h, m], [x, y + h, m]]; K.quad(...q, '#b9b2a4'); }
  K.box(-a, a, y + h - .06, y + h + .14, m - .1, m + .1, '#6e3b30');
};

const TINTS = ['#e4e0d6', '#f4dcae', '#c6dbe2', '#e8c4b4'];
const PANES = { 0: [[56, 200, 60, 168]], 1: [[34, 222, 56, 180]], 3: [[28, 114, 58, 170], [142, 228, 58, 170]], 8: [[70, 186, 80, 172]], 11: [[176, 220, 76, 132]] };
export function building(K, D, st, R, w, d, floors, opts = {}) {
  const wall = opts.wall ?? pick(R, st.wall), H1 = 3.25 + R() * .6, H = 2.85 + R() * .45, top = H1 + (floors - 1) * H, bays = Math.max(1, Math.round(w / 3.6)), bw = w / bays, up = pick(R, st.up), low = pick(R, st.low), x0 = -w / 2;
  K.box(x0 + .02, -x0 - .02, -2.5, 0, -d, -.02, '#6d6a62', 't');
  const signs = opts.sign ?? R() < st.sign, recent = opts.recent ?? [];
  let name = opts.name, front = low, tint = '#e4e0d6';
  if (signs) {
    const free = q => !recent.some(e => e.name === q), list = (st.shops ?? SHOPS).filter(free); name ??= pick(R, list.length ? list : SHOPS.filter(free));
    const looks = [4, 6, 15, 5].flatMap(t => TINTS.map(c => [t, c])).filter(([t, c]) => !recent.some(e => e.front === t && e.tint === c) && t !== recent.at(-1)?.front); [front, tint] = pick(R, looks);
    recent.push({ name, front, tint }); if (recent.length > 5) recent.shift();
  }
  const arcade = st.walk && floors > 1 && R() < .6, gz = arcade ? -1.4 : 0;
  if (arcade) { K.quad([x0, H1 - .02, gz], [-x0, H1 - .02, gz], [-x0, H1 - .02, 0], [x0, H1 - .02, 0], '#8f8c83'); for (let i = 0; i <= bays; i++) { const x = clamp(x0 + i * bw, x0 + .16, -x0 - .16); K.box(x - .16, x + .16, 0, H1, -.32, 0, wall, 't'); } }
  for (let i = 0; i < bays; i++) {
    K.face(x0 + i * bw, x0 + (i + 1) * bw, 0, H1, gz, i && R() < .5 ? wall : tint, TILE(i && R() < .4 ? (front === 7 ? 5 : pick(R, [7, 5, 6])) : front), shopGlow(R() < .7 ? .6 : 0, K, i));
    for (let j = 1; j < floors; j++) K.face(x0 + i * bw, x0 + (i + 1) * bw, H1 + (j - 1) * H, H1 + j * H, 0, wall, TILE(up), roomGlow(R() < .38 ? (R() < .5 ? 1 : .65) : 0, K, i, j));
  }
  const Q = rng(Math.round(Math.abs(K.x * 71 + K.z * 13 + w * 997))), hood = pick(Q, TIN), jut = .24 + Q() * .2;
  if (!arcade) {
    for (let i = 0; i <= bays; i++) { const x = clamp(x0 + i * bw, x0 + .13, -x0 - .13); D.box(x - .13, x + .13, 0, H1 - .5, 0, .2, wall, 'kt'); }
    D.box(x0, -x0, H1 - .5, H1 - .3, 0, .24, '#b9b5aa', 'k');
    D.box(x0, -x0, 0, .12, 0, .3, '#8a877e', 'k');
    if ((!st.walk || floors === 1) && Q() < .7) { const col = pick(Q, TIN), y = H1 - .5, z = .7 + Q() * .3;
      D.quad([x0 + .05, y - .34, z], [-x0 - .05, y - .34, z], [-x0 - .05, y, .2], [x0 + .05, y, .2], col, TILE(14));
      D.quad([-x0 - .05, y - .37, z], [x0 + .05, y - .37, z], [x0 + .05, y - .04, .2], [-x0 - .05, y - .04, .2], '#4a4944');
      D.face(x0 + .05, -x0 - .05, y - .52, y - .34, z, col);
    }
  }
  for (let j = 1; j < floors && up !== 2 && up !== 9; j++) for (let i = 0; i < bays; i++) for (const [a, b, c, e] of PANES[up] ?? []) {
    const xa = x0 + (i + a / 256) * bw, xb = x0 + (i + b / 256) * bw, y1 = H1 + (j - 1) * H + (1 - c / 256) * H, y0 = H1 + (j - 1) * H + (1 - e / 256) * H;
    D.box(xa - .07, xb + .07, y0 - .1, y0 - .02, 0, .13, '#c9c6bc', 'k');
    D.quad([xa - .12, y1, jut], [xb + .12, y1, jut], [xb + .12, y1 + .17, .02], [xa - .12, y1 + .17, .02], hood, TILE(14));
    D.quad([xb + .12, y1, jut], [xa - .12, y1, jut], [xa - .12, y1 + .17, .02], [xb + .12, y1 + .17, .02], '#4a4944');
    for (const x of [xa - .05, xb - .01]) D.box(x, x + .06, y0 - .02, y1, 0, .07, '#a9aaa4', 'ktb');
  }
  const depthBays = Math.max(1, Math.round(d / 4.5)), dw = d / depthBays;
  for (const dir of [-1, 1]) for (let i = 0; i < depthBays; i++) for (let j = 0; j < floors; j++) K.side(-d + i * dw, -d + (i + 1) * dw, j ? H1 + (j - 1) * H : 0, H1 + j * H, dir * w / 2, dir, wall, TILE(R() < .4 ? (up === 2 || up === 9 ? 0 : up) : R() < .88 ? 11 : 12), roomGlow(R() < .33 ? .75 : 0, K, i + 17, j));
  K.quad([-x0, 0, -d], [x0, 0, -d], [x0, top, -d], [-x0, top, -d], wall, TILE(12));
  const tiled = R() < (st.tiled ?? 0) && floors < 4;
  if (tiled) roofGable(K, w, top, d, pick(R, ROOF));
  else {
    K.quad([x0, top, 0], [-x0, top, 0], [-x0, top, -d], [x0, top, -d], '#8a877e');
    K.box(x0, -x0, top, top + .6, -.18, .02, wall); K.box(x0, -x0, top, top + .6, -d, -d + .18, wall);
    if (R() < .5) { const tx = (R() - .5) * (w - 2), tz = -d * (.3 + R() * .4); K.cyl(tx, tz, top + .5, top + 1.9, .62, .62, '#b9c0c4'); K.cyl(tx, tz, top + 1.9, top + 2.15, .62, .2, '#a7aeb2'); for (const e of [-.4, .4]) K.box(tx + e - .05, tx + e + .05, top, top + .5, tz - .3, tz + .3, '#77736a'); }
    if (R() < .4) { const col = pick(R, TIN), y = top + 2.3; K.quad([x0 + .1, y - .5, .1], [-x0 - .1, y - .5, .1], [-x0 - .1, y, -d * .75], [x0 + .1, y, -d * .75], col, TILE(14)); K.face(x0 + .2, -x0 - .2, top + .6, y - .55, -d * .7, col, TILE(14)); for (const e of [x0 + .2, -x0 - .2]) K.box(e - .05, e + .05, top, y - .45, -.3, -.2, '#6b6d6a', 't'); }
  }
  if (floors > 1 && st.walk && R() < .8) {
    K.quad([x0 + .05, H1 - .25, 1.35], [-x0 - .05, H1 - .25, 1.35], [-x0 - .05, H1 + .2, 0], [x0 + .05, H1 + .2, 0], pick(R, TIN), TILE(14));
    K.quad([-x0 - .05, H1 - .3, 1.35], [x0 + .05, H1 - .3, 1.35], [x0 + .05, H1 + .14, 0], [-x0 - .05, H1 + .14, 0], '#5d5b55');
    K.face(x0 + .05, -x0 - .05, H1 - .42, H1 - .25, 1.35, pick(R, TIN));
  }
  for (let j = 1; j < floors; j++) {
    const y = H1 + (j - 1) * H;
    if (up !== 2 && up !== 9) K.box(x0, -x0, y - .08, y + .1, 0, .16, '#a7a399', 'k');
    else { K.box(x0, -x0, y - .06, y + .12, 0, .85, wall, 'k'); K.face(x0, -x0, y + .12, y + 1.05, .84, '#c4c2ba', TILE(5)); }
    for (let i = 0; i < bays; i++) if (up !== 9 && R() < (up === 1 ? .55 : .14)) { const cw = Math.min(2.4, bw - .4), x = x0 + (i + .5) * bw - cw / 2, y0 = y + .55, y1 = y + 2.05; for (let e = 0; e <= cw; e += cw / 7) D.face(x + e - .018, x + e + .018, y0, y1, .42, '#75776f'); for (const h of [y0, y0 + .75, y1]) D.box(x, x + cw, h, h + .05, .38, .44, '#66685f', 'k'); D.quad([x, y1 + .02, .5], [x + cw, y1 + .02, .5], [x + cw, y1 + .3, .02], [x, y1 + .3, .02], '#8a5a4a', TILE(14)); for (const e of [x, x + cw]) D.box(e - .02, e + .02, y0, y0 + .05, 0, .42, '#66685f', 'k'); }
    else if (R() < .35 && j > 1) { const x = x0 + (i + .5) * bw + (R() - .5); D.box(x - .42, x + .42, y + .2, y + .75, .02, .38, '#d4d3cc', 'k'); D.face(x - .3, x + .12, y + .28, y + .67, .385, '#6b6e70'); }
  }
  if (signs) {
    const sw = Math.min(w - .3, 3.8 + R() * 1.8), tint = opts.tint ?? '#ffffff';
    K.box(-sw / 2 - .06, sw / 2 + .06, H1 - .06, H1 + .98, .02, .17, '#4a4a46', 'fk');
    K.face(-sw / 2, sw / 2, H1, H1 + .92, .175, tint, HSIGN(name), 1);
  }
  if (floors > 1 && R() < st.vsign) {
    const x = (R() < .5 ? x0 + .25 : -x0 - .25), h = Math.min(2.2 + R() * 1.4, top - H1 + .4), y = H1 + .15 + R() * Math.max(0, top - H1 - h), uv = VSIGN(pick(R, st.vshops ?? [...VSHOPS.keys()]));
    K.side(.25, 1.05, y, y + h, x + .08, 1, '#ffffff', uv, 1); K.side(.25, 1.05, y, y + h, x - .08, -1, '#ffffff', uv, 1); K.box(x - .07, x + .07, y - .06, y, .2, 1.1, '#3c3c3a'); K.box(x - .075, x + .075, y + h, y + h + .06, 0, 1.1, '#3c3c3a'); K.face(x - .08, x + .08, y, y + h, 1.05, '#55544e');
  }
  return top;
}

export function temple(K, w) {
  const d = w * .7, h = 3.6, x = w / 2;
  K.box(-x - 1, x + 1, -2.5, .5, -d - .5, 1.6, '#a7a294'); K.box(-x, x, .5, h, -d, -1.2, '#a8362a');
  for (const e of [-x + .35, -x / 3, x / 3, x - .35]) K.cyl(e, -.2, .5, h, .17, .15, '#b8412c', 6, false);
  for (const [e, s] of [[-w * .3, .5], [0, .75], [w * .3, .5]]) { K.face(e - s, e + s, .5, 2.8, -1.18, '#3a1d14'); K.face(e - s - .15, e + s + .15, 2.8, 3.15, -1.17, '#d9a62c'); }
  const roof = (y, a, f, b, rise, col) => {
    const m = (f + b) / 2;
    K.quad([-a, y, f], [a, y, f], [a * .8, y + rise, m], [-a * .8, y + rise, m], col, TILE(13)); K.quad([a, y, b], [-a, y, b], [-a * .8, y + rise, m], [a * .8, y + rise, m], col, TILE(13));
    for (const e of [-1, 1]) { const p = [[e * a, y, e > 0 ? f : b], [e * a, y, e > 0 ? b : f], [e * a * .8, y + rise, m], [e * a * .8, y + rise, m]]; K.quad(...p, '#8a3b28'); }
    K.box(-a * .62, a * .62, y + rise - .05, y + rise + .28, m - .14, m + .14, '#c9822c');
    for (const e of [-1, 1]) { K.bar([e * a * .6, y + rise + .15, m], [e * a * .85, y + rise + .55, m], .13, '#c9822c'); K.bar([e * a * .85, y + rise + .55, m], [e * a * 1.05, y + rise + 1.15, m], .08, '#2f7a5c'); K.bar([e * a * .86, y + .1, f], [e * (a + .55), y + .65, f + .25], .09, '#c9822c'); }
  };
  roof(h, x + .7, 1.1, -d - .4, 1.35, '#d4762c'); K.box(-x * .55, x * .55, h + 1, h + 2.1, -d / 2 - 1, -d / 2 + 1, '#a8362a'); roof(h + 2.1, x * .7, -d / 2 + 1.7, -d / 2 - 1.7, 1, '#d4762c');
  K.cyl(0, .9, .5, 1.5, .35, .5, '#5c5348');
  for (const e of [-x - .6, x + .6]) { K.cyl(e, 1, .5, 6, .07, .05, '#8a857a', 5); K.box(e - .02, e + .62, 4.4, 5.9, .98, 1.02, e < 0 ? '#c23b2a' : '#e2b42c'); }
}

export function church(K, color, trim) {
  K.box(-4, 4, -2.5, .2, -13, .4, '#9c988c');
  K.box(-3.6, 3.6, .2, 4.4, -12, 0, color);
  K.quad([-4, 4.3, .2], [-4, 4.3, -12.2], [0, 7, -12.2], [0, 7, .2], '#8c4a3a', TILE(13)); K.quad([4, 4.3, -12.2], [4, 4.3, .2], [0, 7, .2], [0, 7, -12.2], '#8c4a3a', TILE(13));
  K.quad([-3.6, 4.4, .0], [3.6, 4.4, 0], [0, 6.9, 0], [0, 6.9, 0], color);
  K.box(-1.3, 1.3, .2, 8.2, -.6, .7, color); K.quad([-1.45, 8.2, .85], [1.45, 8.2, .85], [0, 10, .05], [0, 10, .05], trim); K.quad([1.45, 8.2, -.75], [-1.45, 8.2, -.75], [0, 10, .05], [0, 10, .05], trim);
  for (const e of [-1, 1]) K.quad(...(e > 0 ? [[1.45, 8.2, .85], [1.45, 8.2, -.75], [0, 10, .05], [0, 10, .05]] : [[-1.45, 8.2, -.75], [-1.45, 8.2, .85], [0, 10, .05], [0, 10, .05]]), trim);
  K.box(-.09, .09, 10, 11.5, -.04, .14, '#f4f1e8'); K.box(-.5, .5, 10.8, 10.98, -.04, .14, '#f4f1e8');
  K.face(-.75, .75, .2, 2.6, .71, '#5a3a28'); K.face(-.45, .45, 5.6, 7.2, .71, '#2f4a6a');
  for (const e of [-2.6, 2.6]) K.face(e - .45, e + .45, 1.4, 3.2, .01, trim);
  for (const dir of [-1, 1]) for (let z = -10; z < -1; z += 3) K.side(z, z + 1.2, 1.4, 3.2, dir * 3.61, dir, '#3a5570', WHITE);
}

export const townAt = s => zoneAt(s)?.[2] ?? null;

export default function (world) {
  const F = flats(world), T = world.T, chunks = new Map(), crowd = folk();
  const busy = []; world.plot = (s0, s1, side) => busy.push([s0, s1, side]);
  const taken = (s0, s1, side) => busy.some(([a, b, q]) => q === side && s1 > a && s0 < b);
  world.layers.push({
    *build(q) {
      const { i, s0, s1, group, at } = q, z = zoneAt(s0 + 1) ?? zoneAt(s1 - 1); if (!z) return;
      const R = rng(i * 131 + 7), K = new Kit(), D = new Kit(), st = STYLES[z[2]], a = Math.max(s0, z[0]), b = Math.min(s1, z[1]);
      const free = (s, d, r) => !T.onBridge(s) && !T.inTunnel(s) && world.clear(s, d, r);
      const list = [], tail = { '-1': [], 1: [] };
      const stand = (kind, v, x, y, z, yaw, color) => list.push({ kind, v, color, x: q.origin.x + D.x + x * D.cos + z * D.sin, y: q.origin.y + D.y + y, z: q.origin.z + D.z - x * D.sin + z * D.cos, yaw: D.a + yaw });
      const bike = (x, y, z, color, yaw = 0) => stand('scooter', 0, x, y, z, yaw, color), auto = (x, y, z, color) => stand('car', nearest(CARTINT, color), x, y, z, R() < .25 ? Math.PI : 0, color), man = (x, y, z) => { for (const [u0, u1, v0, v1] of [[-.75, .75, .92, .98], [-.75, .75, .5, .54], [-.75, -.71, 0, .98], [.71, .75, 0, .98]]) D.box(x + u0, x + u1, y + v0, y + v1, z + .55, z + .6, '#a9afb3'); stand('person', R() * WEAR.length | 0, x, y, z, Math.PI + R() * 1.2 - .6); const q = list.at(-1); soul(R, q, (r => r < .5 ? 0 : r < .64 ? 6 : r < .74 ? 1 : r < .82 ? 2 : r < .9 ? 3 : r < .96 ? 5 : 0)(R())); };
      const place = (kit, s, d, side, lift = 0) => { const p = at(s, d); const ang = -p.h - side * Math.PI / 2; kit.at(p.x, p.y - .12 + lift, p.z, ang); return p; };
      const edge = (s, side, e) => side > 0 ? T.width(s) + e : -e;
      let n = 0;
      for (const side of [-1, 1]) {
        tail[side] = [...chunks.get(i - 1)?.tail[side] ?? []];
        if (C?.coast && side === C.coast((a + b) / 2).sign && C.coast((a + b) / 2).dist < 260) continue;
        const mode = st[side > 0 ? 'R' : 'L'];
        if (st.walk && mode !== 'spread') for (let s = a; s < b - .1; s += 5) {
          const e = Math.min(b, s + 5), m = (s + e) / 2; if (!free(m, edge(m, side, 2), .3)) continue;
          const reach = mode === 'river' ? 3.2 : st.set[0] + .4;
          const P = (v, f, y = -.055) => { const p = at(v, edge(v, side, f)); return [p.x, p.y + y, p.z]; };
          K.at(0, 0, 0, 0); const c = (s / 5 | 0) % 2 ? '#98958c' : '#a29e94'; if (side > 0) K.quad(P(s, 1.45), P(s, reach), P(e, reach), P(e, 1.45), c); else K.quad(P(s, reach), P(s, 1.45), P(e, 1.45), P(e, reach), c);
        }
        if (mode === 'river') {
          for (let s = a; s < b; s += 4) {
            const e = Math.min(b, s + 4); if (!free(s, edge(s, side, 2), .2)) continue; K.at(0, 0, 0, 0);
            const P = (v, f, y) => { const p = at(v, edge(v, side, f)); return [p.x, p.y + y, p.z]; };
            for (const y of [.5, .9]) K.bar(P(s, 3, y), P(e, 3, y), .06, '#d8d8d2'); K.bar(P(s, 3, -.3), P(s, 3, .95), .07, '#c4c4bd');
            K.quad(P(s, 36, -8.4), P(s, 13, -8.4), P(e, 13, -8.4), P(e, 36, -8.4), '#3f5a52'); K.quad(P(s, 13, -8.4), P(s, 36, -8.4), P(e, 36, -8.4), P(e, 13, -8.4), '#3f5a52');
          }
          for (let s = Math.ceil(a / 1.1) * 1.1, run = 0; s < b; s += 1.1) { if (run <= 0 && R() < .04) run = 4 + R() * 10 | 0; if (run-- <= 0) continue; const d = edge(s, side, 2.15); if (taken(s - 4, s + 4, side) || !free(s, d, .4)) continue; const p = at(s, d); D.at(p.x, p.y - .06, p.z, -p.h + side * (1.25 + R() * .15)); bike(0, 0, 0, pick(R, ['#3a3d44', '#b4392f', '#e3e1da', '#8a9096', '#3565a0', '#d9d4c8'])); if (++n % 14 === 0) yield; }
          continue;
        }
        if (mode === 'spread') {
          for (let s = a + R() * 40; s < b - 14; s += 34 + R() * 60) {
            const set = lerp(st.set[0], Math.max(st.set[1], 40), R()), w = st.wid[0] + R() * (st.wid[1] - st.wid[0]);
            if (z[2] === 'farm' && R() < .3 || taken(s - w, s + w, side)) continue;
            const count = R() < .3 ? 2 + (R() * 3 | 0) : 1, fl = st.fl[0] + (R() * (st.fl[1] - st.fl[0] + 1) | 0), wall = pick(R, st.wall);
            for (let k = 0; k < count; k++) {
              const v = s + k * (w + .05), d = edge(v, side, set); if (v > b || !free(v, d, 1) || !free(v, edge(v, side, set + 9), 3)) continue;
              place(K, v, d, side); D.at(K.x, K.y, K.z, -at(v, d).h - side * Math.PI / 2);
              building(K, D, st, R, w, 9 + R() * 3, fl, { wall: count > 1 ? wall : undefined });
              K.box(-w / 2 - 1.5, w / 2 + 1.5, -1.5, .04, .05, 4.5, '#99968d');
              if (set > 6 && R() < .5) auto(R() * 3 - 1.5, .05, Math.min(2.6, set - 3), pick(R, ['#d8d8d4', '#5a6068', '#2d4a74', '#8a2f2a']));
              yield;
            }
          }
          continue;
        }
        let s = a + R() * 4;
        while (s < b - 4) {
          const w = st.wid[0] + R() * (st.wid[1] - st.wid[0]), set = st.set[0] + (R() < .65 ? 0 : R() * (st.set[1] - st.set[0])), k = T.curve(s) * side, span = w / clamp(1 - k * (set + T.width(s) / 2), .55, 1);
          const m = s + span / 2, d = edge(m, side, set), depth = 8 + R() * 5; s += span + .08;
          if (R() < st.gap) {
            if (st.yard && R() < .7 && free(m, edge(m, side, set + 1), 1.5) && free(m, edge(m, side, set + 7), 2) && !taken(m - span / 2, m + span / 2, side)) {
              place(K, m, edge(m, side, set), side); const h = w / 2;
              if (R() < .5) {
                K.box(-h, h, -1.2, .04, -7, 0, '#6f5b43'); for (let x = -h + .5; x < h - .5; x += .9) K.box(x, x + .42, .04, .24 + R() * .3, -6.6, -.6, R() < .5 ? '#4c7334' : '#628c3b');
                for (let x = -h; x < h; x += 1.5) K.box(x, x + .07, 0, .85, -.04, .03, '#8d877a'); K.box(-h, h, .72, .78, -.03, .02, '#8d877a');
              } else {
                const tin = pick(R, ['#8d9aa0', '#5d8a72', '#9c5a48', '#b9bcb6']);
                K.box(-h, h, -1.2, .03, -6, 0, '#8f8b80'); K.box(-h, h, 0, 2.5, -6, -5.85, tin); for (const x of [-h + .1, h - .1]) { K.box(x - .07, x + .07, 0, 2.6, -.4, -.26, '#6f7376'); K.box(x - .07, x + .07, 0, 2.6, -5.9, -.4, tin); }
                K.quad([-h - .3, 2.55, .3], [h + .3, 2.55, .3], [h + .3, 3.1, -6.2], [-h - .3, 3.1, -6.2], tin, TILE(14)); K.quad([h + .3, 2.5, .3], [-h - .3, 2.5, .3], [-h - .3, 3.05, -6.2], [h + .3, 3.05, -6.2], '#77797a');
                for (let n = 0; n < 4; n++) { const x = -h + .5 + R() * (w - 1.8); K.box(x, x + .5 + R() * .7, 0, .4 + R() * .8, -4.6 + R(), -3.6, pick(R, ['#b06a2c', '#3f6d8c', '#7b6a4c', '#c9c5b8'])); }
              }
              continue;
            }
            if (R() < .55 && free(m, edge(m, side, set + 1), 1.5)) { place(K, m, edge(m, side, set + 1), side); K.box(-w / 2, w / 2, -1.2, -.02, -5.2, 1, '#99968d'); place(D, m, edge(m, side, set + 1), side); if (R() < .6) { for (let e = -w / 2 + 1.2; e < w / 2 - 1; e += 2.3) auto(e, 0, -2.2, pick(R, ['#d8d8d4', '#5a6068', '#2d4a74', '#8a2f2a', '#23252a', '#b9bcc0'])); } else if (st.fence) { place(K, m, edge(m, side, set), side); K.box(-w / 2, w / 2, -.4, 1.7, -.2, 0, '#bdb9ac'); K.box(-w / 2, w / 2, 1.7, 1.85, -.25, .05, '#8e5a46'); } }
            continue;
          }
          if (taken(m - span / 2, m + span / 2, side) || !free(m, d, .9) || !free(m - span * .45, d, .7) || !free(m + span * .45, d, .7) || !free(m, edge(m, side, set + depth), 2)) continue;
          const fl = st.fl[0] + (R() * R() * .5 + R() * .5) * (st.fl[1] - st.fl[0] + 1) | 0, green = st.green && side > 0 && m > 380996 && m < 381012;
          const p = place(K, m, d, side); D.at(K.x, K.y, K.z, -p.h - side * Math.PI / 2);
          building(K, D, st, R, w, depth, fl, green ? { wall: '#4f8a6c', sign: true, name: '海風商行', tint: '#cfe6d0' } : { recent: tail[side] });
          if (green) { K.box(-w / 2 + .1, w / 2 - .1, 3.4, 5.3, .1, .3, '#1f6b4a', 'k'); K.face(-w / 2 + .3, w / 2 - .3, 3.55, 5.15, .31, '#ffffff', HSIGN('海風商行'), 1); }
          if (!st.walk) K.box(-w / 2, w / 2, -1.2, -.02, 0, Math.min(set - 1.5, 4), '#99968d');
          if (R() < .45) for (let e = -w / 2 + .6, c = 1 + R() * 4 | 0; c-- > 0 && e < w / 2 - .4; e += .75) bike(e, .02, 1.2, pick(R, ['#1e1f22', '#8a2f2a', '#e3e1da', '#54585e', '#2d4a74']));
          if (set > 5.5 && R() < .4) auto((R() - .5) * w * .5, .02, Math.min(set - 2.4, 2.6), pick(R, ['#d8d8d4', '#5a6068', '#2d4a74', '#8a2f2a']));
          if (R() < .3 && set > 2.8) man((R() - .5) * w, 0, .6 + R());
          const Q = rng(Math.round(m * 10) * 3 + side + 5); if (R() < .2) R();
          if (Q() < .5) for (let e = -w / 2 + .4 + Q(), c = 1 + Q() * 4 | 0; c-- > 0 && e < w / 2 - .4; e += .5 + Q() * .4) {
            const r = .13 + Q() * .1, z = .28 + Q() * .25, tall = .25 + Q() * .5, pot = pick(Q, ['#8a5a42', '#a9684a', '#3d5a70', '#d5d2c8']);
            D.cyl(e, z, 0, r * 1.9, r * .75, r, pot, 6); for (const [u, v, k] of [[0, 0, 1], [r * .8, -.04, .7], [-r * .7, .05, .8]]) D.cyl(e + u, z + v, r * 1.7, r * 1.7 + tall * k, r * 1.25 * k, .02, pick(Q, ['#3f5c36', '#557a3a', '#35502c', '#6d8c46']), 5, false);
          }
          if (st.stall && R() < .6) { K.box(-1.6, 1.6, 0, 1, 1.7, 2.5, '#8a8d8e'); K.box(-1.4, 1.4, 1, 1.12, 1.8, 2.4, '#2a221c'); for (let e = -1.2; e < 1.3; e += .25) D.box(e, e + .12, 1.12, 1.2, 1.9, 2.3, '#8a4a24'); for (const e of [-1.7, 1.7]) K.box(e - .04, e + .04, 0, 2.5, 2.6, 2.68, '#77746a'); K.quad([-1.9, 2.3, 2.95], [1.9, 2.3, 2.95], [1.9, 2.75, 1.2], [-1.9, 2.75, 1.2], '#b4342a', TILE(14)); K.quad([1.9, 2.26, 2.95], [-1.9, 2.26, 2.95], [-1.9, 2.71, 1.2], [1.9, 2.71, 1.2], '#7a2a22'); K.face(-1.8, 1.8, 1.95, 2.3, 2.96, '#ffffff', HSIGN('烤小鳥'), 1); man(.4, 0, 1.3); }
          if (st.surf && R() < .5) { for (let e = 0; e < 3; e++) { const x = -w / 2 + .6 + e * .5; D.box(x, x + .42, 0, 2, .5, .62, ['#e8e2cf', '#d9762c', '#3d8a9a'][e]); D.cyl(x + .21, .56, 2, 2.2, .21, .04, ['#e8e2cf', '#d9762c', '#3d8a9a'][e], 6, false); } K.box(-w / 2, w / 2, 0, .25, .05, 2.4, '#8a6a48'); }
          if (st.back && R() < st.back) { const v = edge(m, side, set + depth + 4 + R() * 8); if (free(m, v, 3) && free(m, edge(m, side, set + depth + 18), 3)) { place(K, m, v, side, -.02); building(K, D, st, R, w * (.8 + R() * .5), 9, Math.min(st.fl[1] + 1, fl + (R() * 3 | 0) - 1) || 1, { sign: false }); } }
          if (++n % 2 === 0) yield;
        }
      }
      for (const side of [-1, 1]) for (let s = Math.ceil(a / 9) * 9; s < b - 1; s += 9) {
        const r = rng(Math.round(s) * 31 + side + 7); if (r() < .62) continue;
        for (let k = 0, m = 1 + r() * 4 | 0, v = s + r() * 3; k < m; k++, v += .95 + r() * .9) { if (v >= b || T.kindOf(v, side) !== 'town') break;
          const d = edge(v, side, T.barrier(v, side).e + .68); if (taken(v - 2, v + 2, side) || !free(v, d, .2)) continue;
          const p = at(v, d); D.at(p.x, p.y + .08, p.z, -p.h + side * (.3 + r() * .65) + (r() < .12 ? Math.PI : 0)); bike(0, 0, 0, pick(r, ['#1e1f22', '#8a2f2a', '#e3e1da', '#54585e', '#2d4a74', '#c9a23a', '#5f8f96', '#d5cfc0', '#3f5a3c']));
        }
      }
      yield;
      const pole = (s, d, h, arm) => { if (!free(s, d, .25)) return null; const p = at(s, d); K.at(p.x, p.y - .2, p.z, -p.h); K.cyl(0, 0, -1, h, .17, .12, '#8b877c', 6); arm?.(); return p; };
      if (z[2] !== 'farm') for (const side of z[2] === 'xindian' ? [-1] : [side0(z)]) {
        let last = null;
        for (let s = Math.ceil(a / 32) * 32; s < b; s += 32) {
          const p = pole(s, edge(s, side, 2.35), 10.5, () => { K.box(-.7, .7, 9.9, 10.05, -.06, .06, '#6b675e'); K.box(-.55, .55, 9.1, 9.22, -.06, .06, '#6b675e'); if (R() < .3) K.cyl(0, .3, 7.6, 8.6, .3, .3, '#9a9c98', 7); });
          if (p && last) for (const [e, y] of [[-.6, 10.1], [.6, 10.1], [0, 9.25], [.1, 7.2]]) { D.at(0, 0, 0, 0); const o = q => [q.x + Math.cos(q.h) * e, q.y + y - .2, q.z + Math.sin(q.h) * e], A = o(last), B = o(p), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - .35, (A[2] + B[2]) / 2]; D.bar(A, M, .018, '#22221f'); D.bar(M, B, .018, '#22221f'); }
          if (p && s % 64 === 0) { const q = pole(s + 9, edge(s + 9, -side, 2.35), 7.4); if (q) { D.at(0, 0, 0, 0); for (const [u, v] of [[9.6, 7], [8.7, 6.4]]) { const A = [p.x, p.y + u - .2, p.z], B = [q.x, q.y + v - .2, q.z], M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - .4, (A[2] + B[2]) / 2]; D.bar(A, M, .02, '#22221f'); D.bar(M, B, .02, '#22221f'); } } }
          last = p;
        }
      }
      yield;
      const g = new THREE.Group(), main = K.mesh(true), det = D.mesh(false);
      if (main) g.add(main); if (det) g.add(det); group.add(g); chunks.set(i, { det, s0, s1, list, tail }); crowd.add(list);
    },
    update(dt, state) {
      uNight.value = state.night;
      if (!crowd.root.parent) state.scene.add(crowd.root);
      crowd.update(state);
      for (const c of chunks.values()) if (c.det) c.det.visible = c.s0 - state.s < 420 && state.s - c.s1 < 80;
    },
    drop(q) { const c = chunks.get(q.i); if (c) crowd.drop(c.list), chunks.delete(q.i); },
    dispose() { crowd.root.removeFromParent(); },
  });
}
const side0 = z => z[0] % 2000 < 1000 ? -1 : 1;
