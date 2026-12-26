import * as THREE from 'three';
import { rng, clamp } from '../track.js';
import { Kit, litMaterial, car, scooter } from './towns.js';

const TW = 2048, FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const R2 = ([x, y, w, h], m = 2) => [(x + m) / TW, 1 - (y + h - m) / TW, (x + w - m) / TW, 1 - (y + m) / TW];
const cell = i => R2([i % 8 * 256, (i / 8 | 0) * 256, 256, 256], 1);
const HSIGNS = ['晨光早餐', '阿姨蛋餅', '永安藥局', '健生藥房', '大成五金', '海風漁具', '阿宏車行', '金龍機車行', '清涼冰茶', '甘味茶飲', '福德香鋪', '金紙佛具', '美姿理髮', '阿琴美髮', '老街餅鋪', '和興米行', '長春茶行', '順益雜貨', '光明鐘錶', '新美布行'];
const VSIGNS = ['早餐', '豆漿', '藥局', '漢藥', '五金行', '水電', '機車行', '補胎', '冰品', '茶飲', '香鋪', '佛具', '理髮', '燙髮', '餅鋪', '米行', '茶行', '雜貨', '鐘錶', '布行', '牙科', '代書'];
const hcell = i => [i % 4 * 512, 768 + (i / 4 | 0) * 96, 512, 96], vcell = i => [i % 21 * 96, 1280 + (i / 21 | 0) * 384, 96, 384];
const LAMP = R2([1900, 1960, 40, 40], 8);
const EXTRA = ['溫泉民宿', '高山茶行', '山產雜貨', '現撈海產'], xcell = i => [512, 1692 + i * 88, 512, 84];

const atlas = night => {
  const c = document.createElement('canvas'); c.width = c.height = night ? 1024 : TW;
  const x = c.getContext('2d'), R = rng(523); if (night) x.scale(.5, .5);
  const box = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
  const text = (t, X, Y, max, size, col) => { x.font = `900 ${size}px ${FONT}`; const w = x.measureText(t).width; if (w > max) x.font = `900 ${size * max / w}px ${FONT}`; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X, Y); };
  const day = (X, Y, w, h, col) => { if (!night) box(X, Y, w, h, col); };
  const grad = (X, Y, w, h, a, b) => { const g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, a); g.addColorStop(1, b); box(X, Y, w, h, g); };
  const dirt = (X, Y, n = 160, streaks = 7) => {
    if (night) return;
    for (let i = 0; i < n; i++) box(X + R() * 252, Y + R() * 252, 3, 3, `rgba(62,54,42,${R() * .14})`);
    for (let i = 0; i < streaks; i++) { const sx = X + R() * 240, sy = Y + R() * 60, w = 2 + R() * 10, h = 40 + R() * 180; grad(sx, sy, w, Math.min(h, Y + 256 - sy), `rgba(70,58,40,${.14 + R() * .2})`, 'rgba(70,58,40,0)'); }
  };
  const brick = (X, Y, w, h) => {
    if (night) return;
    box(X, Y, w, h, '#c8bba6');
    for (let j = 0, r = 0; j < h; j += 13, r++) for (let e = -(r % 2) * 16; e < w; e += 32) { const a = Math.max(0, e), b = Math.min(w, e + 29); if (b > a) box(X + a, Y + j, b - a, Math.min(10, h - j), ['#a4503a', '#b05a40', '#96462f', '#b7674a'][R() * 4 | 0]); }
  };
  const tile = (X, Y, w, h, base = '#eee9df') => {
    if (night) return;
    box(X, Y, w, h, base);
    for (let j = 0; j < h; j += 12) box(X, Y + j, w, 2, 'rgba(96,88,74,.28)');
    for (let e = 0; e < w; e += 24) box(X + e, Y, 2, h, 'rgba(96,88,74,.24)');
    for (let i = 0; i < 40; i++) box(X + (R() * (w / 24) | 0) * 24 + 2, Y + (R() * (h / 12) | 0) * 12 + 2, 22, 10, `rgba(120,100,76,${R() * .2})`);
  };
  const stock = (X, Y, w, h, cols, bw, bh) => {
    for (let j = 0; j < h; j += bh + 8) {
      for (let e = 3; e < w - bw; e += bw + 3) { const k = .55 + R() * .45; box(X + e, Y + j + bh * (1 - k), bw * (.7 + R() * .3), bh * k, cols[R() * cols.length | 0]); }
      box(X, Y + j + bh, w, 4, night ? '#4a3a22' : '#8d8578');
    }
  };
  const person = (X, Y, col) => { box(X - 13, Y, 26, 56, col); x.fillStyle = night ? '#1c140e' : '#2a2019'; x.beginPath(); x.arc(X, Y - 13, 13, 0, 7); x.fill(); };
  const shop = (i, wall, draw) => {
    const X = i * 256, Y = 0;
    if (night) grad(X, Y, 256, 256, '#d9ac6c', '#8c6238'); else grad(X, Y, 256, 256, '#2a251f', wall);
    draw(X, Y);
    box(X, Y, 256, 14, night ? '#3a2c1a' : '#5a554c');
    for (const e of [0, 246]) box(X + e, Y, 10, 256, night ? '#241a10' : '#8f897c');
    box(X + 40, Y + 22, 176, 6, night ? '#fff6dc' : '#eef0e4');
  };
  box(0, 0, TW, TW, night ? '#000' : '#fff');
  shop(0, '#8a7a62', (X, Y) => {
    for (let k = 0; k < 4; k++) { box(X + 22 + k * 54, Y + 40, 48, 38, night ? '#f6d890' : '#f2e6c4'); for (let j = 0; j < 3; j++) box(X + 28 + k * 54, Y + 48 + j * 9, 24 + R() * 14, 4, '#9a4a28'); }
    person(X + 80, Y + 118, '#d8745a'); box(X + 26, Y + 150, 204, 66, night ? '#8a8270' : '#cfd4d4'); box(X + 26, Y + 150, 204, 8, night ? '#c8bc98' : '#f4f6f4');
    box(X + 120, Y + 126, 90, 26, night ? '#6a5434' : '#3f3a33'); for (let k = 0; k < 9; k++) box(X + 126 + k * 9, Y + 118 + R() * 6, 7, 12, ['#e8b84a', '#c8742a', '#f2e0b0'][k % 3]);
    for (const e of [40, 170]) { box(X + e, Y + 216, 46, 8, '#b4342a'); box(X + e + 4, Y + 224, 5, 32, '#6a2018'); box(X + e + 37, Y + 224, 5, 32, '#6a2018'); }
  });
  shop(1, '#c9d6cf', (X, Y) => {
    stock(X + 14, Y + 40, 228, 130, night ? ['#d8e8d0', '#c0d0e0', '#e0c0a0', '#f0f0e0'] : ['#e8f0ea', '#9fc4d8', '#d8a0a0', '#f4f4ee', '#7fb08a'], 14, 24);
    box(X + 20, Y + 180, 216, 66, night ? '#9ab09a' : '#f2f4f2'); box(X + 110, Y + 192, 16, 42, '#2f8a58'); box(X + 97, Y + 205, 42, 16, '#2f8a58'); person(X + 66, Y + 132, night ? '#c8d8d0' : '#f4f8f6');
  });
  shop(2, '#6e6252', (X, Y) => {
    stock(X + 14, Y + 40, 140, 150, ['#c8942a', '#8a9096', '#b4432e', '#3f6a96', '#d8d0bc'], 12, 30);
    for (let k = 0; k < 9; k++) { const e = X + 164 + k * 9; box(e, Y + 40, 3, 90 + R() * 70, ['#c8b070', '#9aa0a4', '#8a6a44'][k % 3]); box(e - 2, Y + 126 + R() * 50, 8, 18, ['#b4432e', '#2f6a8c', '#3c7a52'][k % 3]); }
    for (let k = 0; k < 5; k++) { x.strokeStyle = ['#e0a020', '#2f6a8c', '#d8d0bc'][k % 3]; x.lineWidth = 6; x.beginPath(); x.arc(X + 40 + k * 44, Y + 212, 17, 0, 7); x.stroke(); }
    box(X + 14, Y + 236, 228, 20, night ? '#4a3a24' : '#5d5648');
  });
  shop(3, '#565250', (X, Y) => {
    for (let k = 0; k < 4; k++) { const e = X + 26 + k * 56; box(e, Y + 34, 4, 62, '#8a8f93'); for (let j = 0; j < 4; j++) { box(e + 8, Y + 40 + j * 14, 40, 11, '#17171a'); box(e + 14, Y + 44 + j * 14, 28, 2, '#4a4a50'); } }
    stock(X + 16, Y + 96, 224, 62, ['#8a9096', '#c8942a', '#b4432e', '#2a2a2c'], 14, 24);
    for (const [e, col] of [[36, '#b4342a'], [150, '#2a5796']]) { box(X + e, Y + 190, 70, 30, col); box(X + e + 46, Y + 166, 14, 30, col); x.fillStyle = '#101010'; for (const q of [8, 62]) { x.beginPath(); x.arc(X + e + q, Y + 226, 17, 0, 7); x.fill(); } }
    person(X + 128, Y + 182, '#3d4a5a'); box(X + 10, Y + 244, 236, 12, night ? '#3a2c1c' : '#44403a');
  });
  shop(4, '#a89064', (X, Y) => {
    box(X + 20, Y + 38, 216, 66, night ? '#f4dc9c' : '#f6ecd0'); for (let k = 0; k < 5; k++) { box(X + 30 + k * 42, Y + 46, 30, 30, ['#c8742a', '#8ab04a', '#d8b86a', '#a8502e', '#e89ab0'][k]); box(X + 30 + k * 42, Y + 82, 30, 5, '#5a3a28'); box(X + 34 + k * 42, Y + 91, 22, 5, '#8a2e22'); }
    for (let k = 0; k < 4; k++) { box(X + 34 + k * 52, Y + 120, 34, 48, night ? '#c8a060' : '#d8dcdc'); box(X + 30 + k * 52, Y + 114, 42, 8, night ? '#8a7048' : '#8a9096'); }
    person(X + 188, Y + 142, '#3c7a52'); box(X + 16, Y + 170, 224, 76, night ? '#9a5a30' : '#c2622a'); box(X + 16, Y + 170, 224, 9, night ? '#e0c890' : '#f2ead8'); text('現泡冰飲', X + 128, Y + 210, 190, 38, night ? '#ffe8b0' : '#fff6d8');
  });
  shop(5, '#8a3a28', (X, Y) => {
    stock(X + 14, Y + 38, 228, 104, ['#e8b030', '#c8302a', '#e8c860', '#a8261e', '#d8a53a'], 16, 30);
    for (const e of [50, 128, 206]) { x.fillStyle = night ? '#e04a2c' : '#c4321f'; x.beginPath(); x.ellipse(X + e, Y + 38, 17, 21, 0, 0, 7); x.fill(); box(X + e - 9, Y + 56, 18, 5, '#d8a53a'); }
    box(X + 26, Y + 164, 204, 82, night ? '#6a2e1c' : '#7a2a1c'); box(X + 26, Y + 164, 204, 8, '#d8a53a');
    for (let k = 0; k < 8; k++) { box(X + 40 + k * 23, Y + 130, 4, 36, '#c89a50'); box(X + 38 + k * 23, Y + 122 + R() * 8, 8, 12, night ? '#ffb050' : '#b06a30'); }
    text('平安', X + 128, Y + 208, 160, 46, '#e8c050');
  });
  shop(6, '#b9a8b4', (X, Y) => {
    for (const e of [28, 102, 176]) { box(X + e, Y + 46, 52, 92, night ? '#e8d8b8' : '#9ab4c2'); box(X + e + 8, Y + 54, 10, 70, 'rgba(255,255,255,.35)'); }
    for (const e of [54, 128, 202]) { box(X + e - 22, Y + 164, 44, 52, night ? '#5a2e2a' : '#8a2e3c'); box(X + e - 5, Y + 216, 10, 30, '#2a2a2c'); box(X + e - 20, Y + 244, 40, 7, '#2a2a2c'); }
    person(X + 128, Y + 126, '#d8c8b0'); person(X + 92, Y + 118, '#2e3445');
  });
  for (const [i, base, rust] of [[7, '#a9b0b2', 1], [8, '#8b9a8c', 2]]) {
    const X = i % 8 * 256, Y = (i / 8 | 0) * 256;
    box(X, Y, 256, 256, night ? '#000' : base);
    if (night) continue;
    for (let e = 26; e < 256; e += 11) { box(X, Y + e, 256, 4, 'rgba(0,0,0,.22)'); box(X, Y + e + 4, 256, 2, 'rgba(255,255,255,.3)'); }
    box(X, Y, 256, 26, '#77756d');
    for (let k = 0; k < 14; k++) grad(X + R() * 236, Y + 26 + R() * 40, 4 + R() * 16, 60 + R() * 130, `rgba(132,72,36,${.12 + R() * .28 * rust / 2})`, 'rgba(132,72,36,0)');
    grad(X, Y + 196, 256, 60, 'rgba(80,62,44,0)', 'rgba(80,62,44,.5)'); box(X + 112, Y + 236, 34, 9, '#4a4a46');
    if (rust > 1) { box(X + 40, Y + 92, 120, 56, '#e8e2d0'); text('店面出租', X + 100, Y + 112, 108, 26, '#b4342a'); box(X + 60, Y + 130, 80, 5, '#333'); }
    for (const e of [0, 248]) box(X + e, Y, 8, 256, '#8f897c');
  }
  {
    let X = 9 * 256 - 2048, Y = 256;
    box(X, Y, 256, 256, night ? '#000' : '#d8d2c4'); dirt(X, Y);
    day(X + 26, Y + 30, 204, 226, '#7a2a20'); day(X + 34, Y + 38, 188, 218, '#8f9ba0');
    for (let e = 40; e < 222; e += 15) day(X + e, Y + 38, 4, 218, '#3c464c');
    day(X + 34, Y + 120, 188, 6, '#3c464c'); day(X + 34, Y + 196, 188, 6, '#3c464c');
    day(X + 8, Y + 50, 16, 180, '#c02a20'); day(X + 232, Y + 50, 16, 180, '#c02a20'); day(X + 70, Y + 6, 116, 22, '#c02a20');
    if (!night) { for (let k = 0; k < 6; k++) { box(X + 13, Y + 58 + k * 28, 6, 14, '#f2c850'); box(X + 237, Y + 58 + k * 28, 6, 14, '#f2c850'); } text('福滿人間', X + 128, Y + 18, 108, 18, '#f8d870'); } else box(X + 70, Y + 60, 116, 54, '#a87c46');
    X = 2 * 256; const arch = (cx, w, top) => { x.fillStyle = night ? '#d8a864' : '#3a4a54'; x.beginPath(); x.moveTo(cx - w, Y + 224); x.lineTo(cx - w, Y + top + w); x.arc(cx, Y + top + w, w, Math.PI, 0); x.lineTo(cx + w, Y + 224); x.fill(); };
    box(X, Y, 256, 256, night ? '#000' : '#cfc3a8'); dirt(X, Y, 260, 4);
    for (const cx of [X + 70, X + 186]) {
      if (!night) { x.strokeStyle = '#ece2c8'; x.lineWidth = 12; x.beginPath(); x.arc(cx, Y + 96, 46, Math.PI, 0); x.stroke(); box(cx - 8, Y + 40, 16, 20, '#ece2c8'); }
      arch(cx, 38, 58);
      day(cx - 3, Y + 58, 6, 166, '#e4dac0'); day(cx - 38, Y + 130, 76, 6, '#e4dac0'); day(cx - 48, Y + 224, 96, 12, '#e8dec4'); day(cx - 46, Y + 236, 92, 8, '#8a806a');
    }
    for (const e of [6, 122, 238]) { day(X + e, Y, 12, 256, '#e6dcc2'); day(X + e + 3, Y, 2, 256, '#a89c80'); day(X + e + 8, Y, 2, 256, '#a89c80'); }
  }
  for (const [i, kind] of [[11, 0], [12, 1]]) {
    const X = (i - 8) * 256, Y = 256;
    box(X, Y, 256, 256, night ? '#000' : '#fff'); dirt(X, Y, 120, 5);
    const win = (a, b, w, h) => {
      day(X + a - 8, Y + b - 8, w + 16, h + 16, '#8f8e86');
      if (night) grad(X + a, Y + b, w, h, '#ffdca0', '#d89a58'); else grad(X + a, Y + b, w, h, '#5a7282', '#26343c');
      box(X + a + w / 2 - 3, Y + b, 6, h, night ? '#3a2a18' : '#c4c7c3'); day(X + a - 12, Y + b + h + 8, w + 24, 8, '#d8d5cc');
      if (!night) grad(X + a + 6, Y + b + h + 16, w - 12, 46, 'rgba(70,58,40,.34)', 'rgba(70,58,40,0)');
    };
    if (!kind) { win(46, 62, 164, 116); if (!night) { for (let e = 40; e <= 216; e += 16) box(X + e, Y + 52, 4, 138, '#e8e8e2'); for (const q of [52, 118, 186]) box(X + 36, Y + q, 188, 5, '#e8e8e2'); } }
    else { win(30, 40, 70, 68); win(30, 160, 60, 52); day(X + 168, Y, 14, 256, '#5f6664'); day(X + 171, Y, 4, 256, '#b8bcb8'); day(X + 196, Y + 60, 8, 196, '#4a4e4c'); day(X + 112, Y + 74, 56, 6, '#5f6664'); day(X + 130, Y + 190, 46, 34, '#c8c6be'); day(X + 138, Y + 197, 30, 20, '#55585a'); grad(X + 138, Y + 224, 14, 32, night ? '#000' : 'rgba(60,70,40,.5)', 'rgba(0,0,0,0)'); }
  }
  {
    let X = 5 * 256; const Y = 256;
    box(X, Y, 256, 256, '#000'); brick(X, Y, 256, 256);
    day(X + 40, Y + 30, 176, 226, '#8a8478'); day(X + 52, Y + 42, 152, 214, '#5a3a24');
    for (const e of [58, 132]) { day(X + e, Y + 52, 66, 196, '#6e4a2e'); day(X + e + 10, Y + 66, 46, 80, '#4a301e'); day(X + e + 10, Y + 162, 46, 70, '#4a301e'); }
    if (night) box(X + 68, Y + 68, 46, 70, '#8a6030'); else { box(X + 24, Y + 44, 14, 190, '#b4342a'); box(X + 218, Y + 44, 14, 190, '#b4342a'); box(X + 86, Y + 8, 84, 18, '#b4342a'); }
    dirt(X, Y, 90, 6);
    X = 6 * 256; brick(X, Y, 256, 256); dirt(X, Y, 120, 8); if (night) box(X, Y, 256, 256, '#000');
    X = 7 * 256; tile(X, Y, 256, 256); dirt(X, Y, 90, 9); if (night) box(X, Y, 256, 256, '#000');
  }
  {
    const Y = 512;
    box(0, Y, 256, 256, night ? '#000' : '#fff'); dirt(0, Y, 420, 16);
    if (!night) { for (let k = 0; k < 5; k++) { x.strokeStyle = 'rgba(60,50,40,.35)'; x.lineWidth = 1.5; x.beginPath(); let a = R() * 256, b = Y + R() * 100; x.moveTo(a, b); for (let j = 0; j < 7; j++) x.lineTo(a += R() * 22 - 11, b += R() * 24); x.stroke(); } grad(0, Y + 190, 256, 66, 'rgba(78,66,46,0)', 'rgba(78,66,46,.42)'); for (let k = 0; k < 7; k++) box(R() * 220, Y + R() * 220, 14 + R() * 26, 8 + R() * 18, 'rgba(160,152,136,.35)'); }
    day(150, Y + 66, 66, 54, '#77756c'); day(155, Y + 71, 56, 44, '#3a4a54'); day(181, Y + 71, 4, 44, '#c4c7c3'); day(146, Y + 122, 74, 8, '#d8d5cc'); if (!night) grad(150, Y + 130, 66, 60, 'rgba(70,58,40,.38)', 'rgba(70,58,40,0)');
    day(62, Y, 12, 256, '#5f6664'); day(65, Y, 3, 256, '#b8bcb8'); day(62, Y + 58, 70, 8, '#5f6664'); day(96, Y + 150, 34, 42, '#c8c6be'); day(102, Y + 158, 22, 22, '#55585a'); day(30, Y + 30, 4, 200, 'rgba(40,36,30,.6)');
    for (let e = 0; e < 256; e += 16) { day(256 + e, Y, 8, 256, '#c8ccca'); day(256 + e + 8, Y, 8, 256, '#989c9c'); day(256 + e + 13, Y, 3, 256, '#6e7272'); }
    for (let k = 0; k < 26; k++) if (!night) grad(256 + R() * 240, Y + R() * 120, 3 + R() * 14, 40 + R() * 110, 'rgba(140,76,36,.5)', 'rgba(140,76,36,0)');
    if (night) box(256, Y, 256, 256, '#000');
    for (let e = 0; e < 256; e += 22) { day(512 + e, Y, 22, 256, '#f2f0ea'); day(512 + e + 14, Y, 8, 256, '#9c9a94'); }
    for (let e = 0; e < 256; e += 34) day(512, Y + e, 256, 4, 'rgba(0,0,0,.28)');
    if (night) box(512, Y, 256, 256, '#000');
    day(768, Y, 256, 256, '#c4bba6'); for (let i = 0; i < 1500 && !night; i++) box(768 + R() * 252, Y + R() * 252, 3, 3, ['#8a8270', '#ded6c2', '#a39a86'][i % 3]); dirt(768, Y, 80, 7);
    for (let e = 0; e < 256; e += 64) day(768, Y + e, 256, 3, 'rgba(70,62,46,.35)');
    day(1024, Y, 256, 256, '#4a4a46'); for (let i = 0; i < 700 && !night; i++) box(1024 + R() * 252, Y + R() * 252, 3, 3, ['#5c5c56', '#3c3c3a', '#6a675e'][i % 3]);
    if (night) box(768, Y, 512, 256, '#000');
  }
  const BG = ['#c8302a', '#f2c230', '#1f5fae', '#f4f1e8', '#1e7a4a', '#e8741c', '#8a2e5c', '#20303c'], INK = ['#fff6d8', '#b01e18', '#ffffff', '#c0241c', '#fff6d8', '#ffffff', '#fff0b0', '#ffd84a'];
  HSIGNS.forEach((t, i) => { const [X, Y, w, h] = hcell(i), k = (i * 3 + (i / 8 | 0)) % 8; box(X, Y, w, h, BG[k]); if (night) box(X, Y, w, h, 'rgba(0,0,0,.18)'); else { x.strokeStyle = INK[k]; x.lineWidth = 3; x.strokeRect(X + 8, Y + 8, w - 16, h - 16); } text(t, X + w / 2, Y + h / 2 + 3, w - 40, 68, INK[k]); });
  VSIGNS.forEach((t, i) => { const [X, Y, w, h] = vcell(i), k = (i * 5 + 2) % 8, n = t.length; box(X, Y, w, h, BG[k]); if (night) box(X, Y, w, h, 'rgba(0,0,0,.18)'); [...t].forEach((q, e) => text(q, X + w / 2, Y + h * (e + .5 + (3 - n) / 2) / 3, w - 14, 78, INK[k])); });
  EXTRA.forEach((t, i) => { const [X, Y, w, h] = xcell(i), k = [4, 4, 5, 0][i]; box(X, Y, w, h, BG[k]); if (night) box(X, Y, w, h, 'rgba(0,0,0,.18)'); text(t, X + w / 2, Y + h / 2 + 3, w - 40, 68, INK[k]); });
  box(1996, 1996, 48, 48, night ? '#000' : '#fff');
  box(1900, 1960, 40, 40, night ? '#ffe4b0' : '#e8e4d4');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

export const uStreet = { value: 0 };
let skin = null;
export const streetSkin = () => skin ??= litMaterial(atlas(false), atlas(true), uStreet);

const SHOPKIND = { breakfast: [0, [0, 1], [0, 1]], pharmacy: [1, [2, 3], [2, 3]], hardware: [2, [4, 5], [4, 5]], scooter: [3, [6, 7], [6, 7]], drinks: [4, [8, 9], [8, 9]], temple: [5, [10, 11], [10, 11]], salon: [6, [12, 13], [12, 13]] };
const OLD = [[14, 14], [15, 15], [16, 16], [17, 17], [18, 18], [19, 19]];
export const TYPES = ['tile', 'brick', 'baroque', 'breakfast', 'pharmacy', 'hardware', 'scooter', 'drinks', 'temple', 'salon', 'shutter', 'lot'];
const WALLS = ['#eee8da', '#e6c9a8', '#b7cdd0', '#d8a48c', '#c9d2b4', '#e8dcb0', '#c4bfb6', '#f4f2ea', '#b8a2a0', '#a9b8c8'];
const AWNING = ['#c2402e', '#2f6a8c', '#3c7a52', '#d89a2a', '#7a4a6a', '#8a8f93'];
const CLOTH = ['#e8e8e4', '#3d6a8a', '#c25a44', '#2e3445', '#d9a62c', '#bd8293', '#6f9a7a'];

const CATALOG = (() => {
  const R = rng(9041), pick = a => a[R() * a.length | 0], list = [];
  for (const type of TYPES) for (let v = 0; v < (type === 'tile' ? 12 : type === 'lot' ? 3 : 6); v++) {
    const floors = type === 'lot' ? 0 : type === 'brick' ? 1 + v % 2 : type === 'tile' ? 3 + v % 2 : type === 'baroque' ? 2 + v % 2 : 1 + v % 3;
    list.push({ id: list.length, type, floors, wall: WALLS[(list.length * 3 + v) % WALLS.length], skin: pick([15, 15, 16, 16, 14, 17]), top: (v + R() * 2 | 0) % 4, w: type === 'lot' ? 5.2 : 4.4 + R() * .8, seed: R() * 1e9 | 0, arcade: type === 'tile' || type === 'baroque' || R() < .3, name: v % 2 });
  }
  return list;
})();
export const streetPlan = seed => {
  const R = rng(seed), sides = new Map();
  return (side, s, high = 9) => {
    const list = sides.get(side) ?? sides.set(side, []).get(side), pick = a => a[R() * a.length | 0];
    const near = list.filter(q => Math.abs(q.s - s) < 150), recent = near.filter(q => Math.abs(q.s - s) < 34);
    let e;
    for (let k = 0; k < 40; k++) {
      const type = pick(['tile', 'tile', 'tile', 'brick', 'brick', 'baroque', 'baroque', 'breakfast', 'pharmacy', 'hardware', 'scooter', 'drinks', 'temple', 'salon', 'shutter', 'shutter', 'lot']);
      const fit = CATALOG.filter(q => q.type === type && q.floors <= high); if (!fit.length) continue;
      e = pick(fit);
      if (!recent.some(q => q.type === type) && !near.some(q => q.id === e.id)) break;
    }
    const spec = { s, id: e.id, type: e.type, set: R() * .9 };
    list.push(spec); if (list.length > 60) list.shift();
    return spec;
  };
};

const prefab = draw => { const K = new Kit(); draw(K); return { p: Float32Array.from(K.p), n: Float32Array.from(K.n), u: Float32Array.from(K.u), c: Float32Array.from(K.c), g: Float32Array.from(K.g), i: Uint32Array.from(K.i) }; };
const cache = new Map(), cached = (key, draw) => { let q = cache.get(key); if (!q) cache.set(key, q = prefab(draw)); return q; };
export class Stamps {
  constructor() { this.list = []; this.verts = 0; this.indices = 0; }
  add(q, x, y, z, a, sx = 1, sy = 1, sz = 1) { this.list.push([q, x, y, z, a, sx, sy, sz]); this.verts += q.g.length; this.indices += q.i.length; }
  mesh(shadow) {
    if (!this.verts) return null;
    const P = new Float32Array(this.verts * 3), N = new Float32Array(this.verts * 3), U = new Float32Array(this.verts * 2), C = new Float32Array(this.verts * 3), G = new Float32Array(this.verts), I = new Uint32Array(this.indices);
    let v = 0, t = 0;
    for (const [q, x, y, z, a, sx, sy, sz] of this.list) {
      const c = Math.cos(a), s = Math.sin(a), p = q.p, n = q.n, count = q.g.length;
      for (let k = 0, o = v * 3; k < count * 3; k += 3, o += 3) {
        const px = p[k] * sx, pz = p[k + 2] * sz;
        P[o] = x + px * c + pz * s; P[o + 1] = y + p[k + 1] * sy; P[o + 2] = z - px * s + pz * c;
        N[o] = n[k] * c + n[k + 2] * s; N[o + 1] = n[k + 1]; N[o + 2] = n[k + 2] * c - n[k] * s;
      }
      U.set(q.u, v * 2); C.set(q.c, v * 3); G.set(q.g, v);
      for (let k = 0; k < q.i.length; k++) I[t + k] = q.i[k] + v;
      v += count; t += q.i.length;
    }
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3], ['glow', G, 1]]) g.setAttribute(name, new THREE.BufferAttribute(data, size));
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, streetSkin()); m.castShadow = shadow; m.receiveShadow = true; return m;
  }
}
export const stampFront = (S, spec, x, y, z, a, lite) => S.add(cached('f' + spec.id + lite, K => front(K, CATALOG[spec.id], lite)), x, y, z, a);
export const stampLamp = (S, x, y, z, a) => S.add(cached('lamp', lamp), x, y, z, a);

function front(K, spec, lite = false) {
  const R = rng(spec.seed), pick = a => a[R() * a.length | 0], { type, floors, wall, w } = spec, x0 = -w / 2, x1 = w / 2, d = 8.5 + R() * 2.5;
  const lit = () => R() < .5 ? 1 : 0;
  if (type === 'lot') {
    K.quad([x0, .04, 0], [x1, .04, 0], [x1, .04, -d], [x0, .04, -d], '#ffffff', cell(20));
    K.face(x0, x1, -2, .04, 0, '#8d8a80');
    for (const e of [x0 + .25, 0, x1 - .25]) K.quad([e - .05, .06, -.6], [e + .05, .06, -.6], [e + .05, .06, -5], [e - .05, .06, -5], '#f0eee4');
    car(K, R() < .5 ? -w / 4 : w / 4, .05, -3, pick(['#ffffff', '#3a3f45', '#c4554c', '#4d78bd']), true);
    K.face(x0, x1, 0, 2.6, -d, wall, cell(16)); K.face(x0, x1, 2.6, 3.3, -d + .02, '#ffffff', cell(17));
    for (const e of [x0 + .1, x1 - .1]) { K.box(e - .06, e + .06, -.3, .9, -.2, -.08, '#d8d8d2'); K.box(e - .065, e + .065, .65, .8, -.205, -.075, '#c8302a'); }
    K.bar([x0 + .1, .8, -.14], [x1 - .1, .55, -.14], .025, '#d8b030');
    return d;
  }
  const H1 = 3.4, H = 3, top = H1 + (floors - 1) * H, brickish = type === 'brick', baroque = type === 'baroque';
  const skinCell = cell(brickish ? 14 : baroque ? 19 : spec.skin), skinTint = brickish ? '#ffffff' : baroque ? pick(['#ffffff', '#e8dccb', '#d9b8a4']) : wall;
  const gz = spec.arcade ? -1.3 : 0;
  K.box(x0 + .02, x1 - .02, -2.5, .02, -d, -.02, '#77746a');
  const shop = SHOPKIND[type];
  const sign = shop ? shop[1][spec.name] : brickish || baroque ? pick(OLD)[0] : type === 'tile' ? pick([14, 15, 16, 17, 18, 19, 1, 3]) : -1;
  const vsign = shop ? shop[2][spec.name] : sign >= 0 ? sign : -1;
  const groundCell = shop ? shop[0] : type === 'shutter' ? 7 + (R() < .5) : brickish ? 13 : type === 'tile' ? pick([7, 9, 9, 6, 2, 0]) : baroque ? pick([13, 9, 5, 4]) : 9;
  const glows = groundCell !== 7 && groundCell !== 8;
  K.face(x0 + .1, x1 - .1, 0, H1 - .35, gz, '#ffffff', cell(groundCell), glows ? 1 : 0);
  K.face(x0, x1, H1 - .35, H1, gz, skinTint, skinCell);
  for (const e of [x0, x1 - .1]) K.face(e, e + .1, 0, H1 - .35, gz, skinTint, skinCell);
  if (gz) {
    K.quad([x0, H1 - .02, gz], [x1, H1 - .02, gz], [x1, H1 - .02, 0], [x0, H1 - .02, 0], '#a7a399');
    K.quad([x0, .05, 0], [x1, .05, 0], [x1, .05, gz], [x0, .05, gz], '#aaa69a');
    for (const e of [x0, x1 - .34]) { K.box(e, e + .34, -.4, H1, -.34, 0, skinTint, 'tb'); K.face(e, e + .34, 0, H1, .006, skinTint, skinCell); if (baroque) K.box(e - .05, e + .39, H1 - .75, H1 - .5, -.36, .06, '#e8dfc8'); }
    if (baroque) for (const [e, s] of [[x0 + .34, 1], [x1 - .34, -1]]) { const a = [e, H1 - .95, -.02], b = [e + s * 1.1, H1 - .02, -.02], c = [e, H1 - .02, -.02]; if (s > 0) K.quad(a, b, c, c, '#cfc3a8'); else K.quad(a, c, b, b, '#cfc3a8'); }
    for (const [e, s] of [[x0 + .01, 1], [x1 - .01, -1]]) K.side(gz, -.34, 0, H1 - .02, e, s, skinTint, skinCell);
  }
  const hood = pick(AWNING);
  if (type !== 'shutter' && !baroque && (shop || R() < .6)) {
    const out = gz ? .9 : 1.25, y = H1 - .2;
    K.quad([x0 + .05, y - .45, out], [x1 - .05, y - .45, out], [x1 - .05, y, .05], [x0 + .05, y, .05], hood, cell(18));
    K.quad([x1 - .05, y - .5, out], [x0 + .05, y - .5, out], [x0 + .05, y - .05, .05], [x1 - .05, y - .05, .05], '#55534d');
    K.face(x0 + .05, x1 - .05, y - .66, y - .45, out, hood);
  }
  for (let j = 1; j < floors; j++) {
    const y = H1 + (j - 1) * H;
    K.face(x0, x1, y, y + H, 0, skinTint, skinCell);
    K.box(x0, x1, y - .06, y + .1, 0, .2, baroque ? '#e8dfc8' : '#a9a59b', 'k');
    if (baroque) {
      K.face(x0 + .25, x1 - .25, y + .25, y + H - .15, .012, skinTint === '#ffffff' ? '#ffffff' : skinTint, cell(10), lit());
      for (const e of [x0 + .02, x1 - .24]) K.box(e, e + .22, y + .1, y + H - .06, 0, .14, '#e6dcc2', 'ktb');
    } else {
      const n = w > 4.9 ? 2 : 1, bw = (w - .3) / n;
      for (let i = 0; i < n; i++) {
        const a = x0 + .15 + i * bw, b = a + bw, m = brickish ? .5 : .12, win = cell(brickish ? 11 : R() < .7 ? 11 : 10);
        K.face(a + m, b - m, y + .42, y + 2.55, .012, brickish || win !== cell(10) ? wall : '#ffffff', win, lit());
        if (R() < .3) { const e = a + bw / 2 - .5 + R() * .5; K.box(e, e + .8, y + .16, y + .66, .02, .42, '#e0dfd8', 'k'); K.face(e + .08, e + .48, y + .22, y + .6, .425, '#6b6e70'); }
        else if (R() < .3 && !lite) { K.box(a + m, b - m, y + .5, y + 1.45, .36, .4, '#8a8d88', 'k'); K.box(a + m, b - m, y + .42, y + .52, 0, .4, '#8a8d88', 'k'); }
      }
      if (R() < .3 && !brickish) {
        K.bar([x0 + .3, y + 2.5, .55], [x1 - .3, y + 2.5, .55], .025, '#9a9c98');
        for (let e = x0 + .45; e < x1 - .8; e += .55 + R() * .2) { const c = pick(CLOTH), h = .5 + R() * .5, q = [[e, y + 2.48 - h, .55], [e + .45, y + 2.48 - h, .55], [e + .45, y + 2.48, .55], [e, y + 2.48, .55]]; K.quad(...q, c); K.quad(q[1], q[0], q[3], q[2], c); }
      }
    }
  }
  if (brickish) {
    const h = 1.5, a = x0 - .2, b = x1 + .2;
    K.quad([a, top, .45], [b, top, .45], [b, top + h, -2.4], [a, top + h, -2.4], '#c06048', cell(18));
    K.quad([b, top, -d], [a, top, -d], [a, top + h, -2.4], [b, top + h, -2.4], '#a9513c', cell(18));
    for (const [e, s] of [[x0, -1], [x1, 1]]) { const q = s > 0 ? [[e, top, 0], [e, top, -d], [e, top + h, -2.4], [e, top + h, -2.4]] : [[e, top, -d], [e, top, 0], [e, top + h, -2.4], [e, top + h, -2.4]]; K.quad(...q, '#ffffff', cell(14)); }
    const g = top + h + .35;
    K.quad([x0, top, .02], [x1, top, .02], [x1 * .3, g, .02], [x0 * .3, g, .02], '#ffffff', cell(14));
    K.quad([x1, top, -.2], [x0, top, -.2], [x0 * .3, g, -.2], [x1 * .3, g, -.2], '#ffffff', cell(14));
    K.bar([x0, top + .06, .06], [x0 * .3, g, .06], .09, '#e8e0cc'); K.bar([x1 * .3, g, .06], [x1, top + .06, .06], .09, '#e8e0cc'); K.bar([x0 * .3, g, .06], [x1 * .3, g, .06], .09, '#e8e0cc');
    K.face(-.35, .35, top + .35, top + 1.05, .04, '#e8e0cc'); K.face(-.22, .22, top + .48, top + .92, .05, '#4a5a48');
  } else if (baroque) {
    K.box(x0 - .1, x1 + .1, top, top + .28, -.3, .28, '#e8dfc8');
    K.face(x0, x1, top + .28, top + 1.15, .06, skinTint, skinCell); K.face(x0, x1, top + .28, top + 1.15, -.18, skinTint, skinCell);
    const n = 7, r = w * .26, crown = spec.top % 2 ? 1 : .65;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1 - i / n), b = Math.PI * (1 - (i + 1) / n), u = Math.cos(a) * r, v = Math.cos(b) * r, hu = top + 1.15 + Math.sin(a) * r * crown, hv = top + 1.15 + Math.sin(b) * r * crown;
      K.quad([u, top + 1.15, .07], [v, top + 1.15, .07], [v, hv, .07], [u, hu, .07], skinTint, skinCell);
      K.quad([v, top + 1.15, -.19], [u, top + 1.15, -.19], [u, hu, -.19], [v, hv, -.19], skinTint, skinCell);
      K.bar([u, hu, .08], [v, hv, .08], .08, '#efe7d2');
    }
    K.face(-.4, .4, top + 1.3, top + 1.3 + r * .4, .09, '#a8735a'); K.face(-.2, .2, top + 1.4, top + 1.2 + r * .4, .1, '#e8dfc8');
    for (const e of [x0 + .14, -r - .15, r + .15, x1 - .14]) { K.box(e - .12, e + .12, top + 1.15, top + 1.5, -.14, .1, '#e6dcc2'); K.cyl(e, -.02, top + 1.5, top + 1.85, .1, .02, '#e6dcc2', 6); }
    K.box(x0, x1, top + 1.1, top + 1.2, -.22, .1, '#efe7d2');
  }
  if (!brickish) {
    K.quad([x0, top, 0], [x1, top, 0], [x1, top, -d], [x0, top, -d], '#8a877e');
    if (!baroque) { K.face(x0, x1, top, top + .7, 0, skinTint, skinCell); K.face(x1, x0, top, top + .7, -.16, '#b9b5ab'); K.box(x0, x1, top + .7, top + .8, -.2, .06, '#c9c5ba'); }
    K.face(x1, x0, top, top + .5, -d, skinTint, skinCell);
    if (spec.top === 0 || spec.top === 3) {
      const tz = -d * (.25 + R() * .4), tx = (R() - .5) * (w - 1.8);
      for (const e of [-.42, .42]) K.box(tx + e - .05, tx + e + .05, top, top + .9, tz - .05, tz + .05, '#6f7274', 'tb');
      K.cyl(tx, tz, top + .9, top + 2.1, .58, .58, '#c4ccd0', lite ? 6 : 9, false); K.cyl(tx, tz, top + 2.1, top + 2.4, .58, .12, '#aab2b6', lite ? 6 : 9, false);
    }
    if (spec.top === 1 || spec.top === 2) {
      const h = 2.1, z0 = -d * .72, z1 = -.5 - R() * .6, col = pick(['#8fb0a0', '#b8583c', '#6f8aa8', '#d8d4c8']);
      K.face(x0 + .15, x1 - .15, top, top + h, z1, col, cell(17)); K.face(x1 - .15, x0 + .15, top, top + h, z0, col, cell(17));
      K.side(z0, z1, top, top + h, x0 + .15, -1, col, cell(17)); K.side(z0, z1, top, top + h, x1 - .15, 1, col, cell(17));
      K.face(x0 + .7, x0 + 1.8, top + .7, top + 1.6, z1 + .01, '#ffffff', cell(11), lit());
      K.quad([x0, top + h - .1, z1 + .5], [x1, top + h - .1, z1 + .5], [x1, top + h + .5, z0 - .2], [x0, top + h + .5, z0 - .2], col, cell(17));
    }
  }
  const bays = lite ? 2 : 3, dw = d / bays;
  for (const [e, s] of [[x0, -1], [x1, 1]]) for (let i = 0; i < bays; i++) for (let j = 0; j < floors; j++) {
    const y0 = j ? H1 + (j - 1) * H : 0, y1 = j ? y0 + H : H1, r = R();
    const uv = cell(r < .52 ? 12 : brickish || r < .66 ? 14 : r < .74 && j ? 17 : r < .9 ? 16 : spec.skin), brick = uv === cell(14);
    const tint = brick ? '#ffffff' : uv === cell(17) ? pick(['#8fb0a0', '#c08a70', '#8a9ab8']) : baroque ? '#e4d8c4' : wall === '#c4bfb6' || wall === '#f4f2ea' ? '#d9c3a2' : wall;
    const z0 = -d + i * dw, z1 = -d + (i + 1) * dw - (i === bays - 1 && !j && gz ? 1.3 : 0);
    K.side(z0, z1, y0, y1, e, s, tint, uv, uv === cell(12) && R() < .4 ? 1 : 0);
    if (!lite || j === floors - 1) K.side(z0, z1, y1 - .12, y1 + .04, e + s * .012, s, j === floors - 1 ? '#6f6a60' : '#a49e90');
    if (!j && !lite) K.side(z0, z1, 0, .55, e + s * .012, s, '#7c766a');
  }
  if (!lite && floors > 1) { const e = R() < .5 ? x0 - .06 : x1 + .06, z = -.5 - R() * 2; K.box(e - .05, e + .05, .2, top, z - .05, z + .05, '#8c9490', 'tb'); K.box(e - .06, e + .06, top * .55, top * .55 + .5, z - 1.1, z - .6, '#d8d6ce'); }
  K.face(x1, x0, 0, top, -d, wall, cell(16));
  if (sign >= 0) {
    const sw = Math.min(w - .5, 3.6 + R() * .8), y = gz ? H1 - .04 : H1 - .02;
    if (brickish || baroque) { K.box(-sw * .36, sw * .36, y - .02, y + .6, .05, .13, '#4a3a2a', 'k'); K.face(-sw * .36, sw * .36, y, y + .58, .14, '#e8d8b8', R2(hcell(sign)), 1); }
    else { K.box(-sw / 2 - .05, sw / 2 + .05, y - .04, y + .84, .05, .24, '#4a4a46', 'k'); K.face(-sw / 2, sw / 2, y, y + .8, .25, '#ffffff', R2(hcell(sign)), 1); }
  }
  if (vsign >= 0 && floors > 1 && R() < .85) {
    const e = R() < .5 ? x0 + .12 : x1 - .12, h = Math.min(2.6, top - H1), y = H1 + .5 + R() * Math.max(0, top - H1 - h - .4), uv = R2(vcell(vsign));
    K.side(.2, .88, y, y + h, e + .07, 1, '#ffffff', uv, 1); K.side(.2, .88, y, y + h, e - .07, -1, '#ffffff', uv, 1);
    K.box(e - .06, e + .06, y - .07, y, 0, .92, '#3c3c3a'); K.box(e - .06, e + .06, y + h, y + h + .07, 0, .92, '#3c3c3a'); K.face(e - .07, e + .07, y, y + h, .885, '#55534e');
  }
  if (type === 'scooter') { scooter(K, -w * .24, .05, .55, '#b4342a', lite); scooter(K, w * .2, .05, .65, '#2a5796', lite); K.cyl(w * .42, .35, 0, .18, .34, .34, '#1a1a1c', 9); K.cyl(w * .42, .35, .18, .36, .32, .32, '#222226', 9); }
  else if (R() < (lite ? .12 : .3)) scooter(K, (R() - .5) * (w - 1.6), .05, gz ? -.55 : .45, pick(['#e8e8e4', '#3a3f45', '#c4554c', '#4d78bd']), true);
  if (!lite && (type === 'drinks' || type === 'breakfast')) { K.box(-w * .34, w * .1, -.2, 1, -.05, .5, type === 'drinks' ? '#d8742a' : '#c9ced0'); K.box(-w * .36, w * .12, 1, 1.08, -.08, .55, '#eeece4'); for (const e of [w * .26, w * .38]) { K.cyl(e, .4, 0, .46, .15, .18, '#c4321f', 8); } }
  if (!lite && type === 'temple') { K.cyl(w * .3, .5, 0, .72, .26, .34, '#6a5438', 10); K.cyl(w * .3, .5, .72, .9, .36, .36, '#c89a40', 10); for (const e of [-w * .34, -w * .2]) K.box(e, e + .5, 0, .55, .05, .5, '#d8a53a'); for (const e of [x0 + .5, x1 - .5]) K.cyl(e, gz ? -.1 : .5, H1 - 1.05, H1 - .65, .2, .2, '#d0261c', 9); }
  if (!lite && type === 'hardware') for (let i = 0; i < 4; i++) K.cyl(x0 + .6 + i * .42, .35, 0, .45 + R() * .3, .17, .2, pick(['#3f6d94', '#c2402e', '#d8b030', '#3c7a52']), 8);
  if (!lite && type === 'salon') { const e = x1 - .25; K.cyl(e, .25, .9, 2, .11, .11, '#f4f2ea', 8); for (let i = 0; i < 4; i++) K.cyl(e, .25, 1 + i * .26, 1.12 + i * .26, .115, .115, i % 2 ? '#2a5796' : '#c4321f', 8, false); K.cyl(e, .25, 0, .9, .035, .035, '#8d9296', 6, false); }
  return d;
}

function lamp(K) {
  K.cyl(0, 0, -.5, 5.6, .085, .06, '#6f7478', 6, false);
  K.bar([0, 5.55, 0], [0, 5.75, 1.3], .05, '#6f7478');
  K.box(-.2, .2, 5.62, 5.82, 1.15, 1.75, '#5a5e62');
  K.quad([-.16, 5.61, 1.2], [.16, 5.61, 1.2], [.16, 5.61, 1.7], [-.16, 5.61, 1.7], '#ffffff', LAMP, 2);
  K.face(-.16, .16, 5.62, 5.74, 1.755, '#ffffff', LAMP, 2);
}

const HOUSE = [[14, '#ffffff'], [15, '#e9e2d2'], [16, '#d9c3a2'], [19, '#e8ddc8'], [15, '#b9cdc8'], [16, '#e6d2a8'], [17, '#b8c4b0'], [15, '#d8a890']];
function house(K, v, upper, shop) {
  const R = rng(577 + v * 13 + upper * 7 + (shop + 2) * 101), [skin, wall] = HOUSE[v], H = upper ? 5.3 : 3, floors = upper ? [[0, 2.7], [2.7, 5.3]] : [[0, 3]], tint = skin === 14 ? '#ffffff' : wall;
  const trim = skin === 14 ? '#d9a48c' : wall, skinUv = cell(skin), lit = p => R() < p ? 1 : 0;
  K.face(-3.5, 3.5, 0, H, -.05, tint, skinUv); K.face(3.5, -3.5, 0, H, -5.5, tint, cell(16));
  for (const [e, dir] of [[-3.5, -1], [3.5, 1]]) for (let i = 0; i < 2; i++) for (const [j, [y0, y1]] of floors.entries()) {
    const q = R() < .6 ? 12 : skin;
    K.side(-5.5 + i * 2.75, -2.8 + i * 2.75, y0, y1, e, dir, q === 12 ? tint === '#ffffff' ? '#e4c8b4' : wall : tint, cell(q), q === 12 ? lit(.35) : 0);
    if (j) K.side(-5.5 + i * 2.75, -2.8 + i * 2.75, y0 - .08, y0 + .06, e + dir * .012, dir, '#8c867a');
  }
  const door = shop >= 0 ? [-1.2, 1.9] : [-.95, .85], cellDoor = shop >= 0 ? (shop < 2 ? 4 : 2) : v % 3 ? 9 : 13;
  K.face(door[0], door[1], 0, 2.45, -.02, shop >= 0 ? '#ffffff' : trim, cell(cellDoor), 1);
  for (const [a, b] of shop >= 0 ? [[-3.2, -1.55], [2.2, 3.3]] : [[-3.2, -1.25], [1.2, 3.2]]) { K.face(a, b, .5, 2.35, -.02, trim, cell(11), lit(.55)); K.box(a + .05, b - .05, .62, .7, -.05, .14, '#cfcac0', 'k'); }
  if (upper) { for (const [a, b] of [[-3.2, -1.3], [-.95, .95], [1.3, 3.2]]) K.face(a, b, 3.05, 4.95, -.02, trim, cell(R() < .6 ? 11 : 12), lit(.45)); K.box(-3.5, 3.5, 2.62, 2.8, -.1, .22, '#a9a59b', 'k'); K.box(1.6, 2.4, 2.85, 3.3, -.02, .36, '#e0dfd8', 'k'); }
  const hood = AWNING[(v + shop + 1) % AWNING.length];
  if (shop >= 0 || v % 2) { K.quad([-3.4, 2.4, .9], [3.4, 2.4, .9], [3.4, 2.72, -.04], [-3.4, 2.72, -.04], shop >= 0 ? hood : '#8fa0a8', cell(18)); K.quad([3.4, 2.36, .9], [-3.4, 2.36, .9], [-3.4, 2.68, -.04], [3.4, 2.68, -.04], '#55534d'); }
  if (shop >= 0) {
    K.face(-2, 2, 2.76, 3.42, .08, '#ffffff', R2(xcell(shop)), 1); K.box(-2.05, 2.05, 2.72, 3.46, -.02, .06, '#4a4a46', 'k');
    for (let i = 0; i < 4; i++) K.box(-3.2 + i * .42, -2.86 + i * .42, 0, .34 + (i % 2) * .34, .05, .42, shop === 2 ? '#6e8a4a' : '#a8825a');
    for (const e of [2.5, 2.95]) K.cyl(e, .25, 0, .45, .15, .18, '#c4321f', 7);
  } else {
    for (let i = 0; i < 3; i++) { const e = -3.2 + R() * 1.8 + i * .1, r = .12 + R() * .08; K.cyl(e, .25, 0, r * 2, r * .7, r, '#8a5a42', 6); K.cyl(e, .25, r * 2, r * 2 + .25 + R() * .35, r * 1.2, .02, '#4f7a38', 6, false); }
    if (v % 3 === 1) { K.box(2, 3.2, .4, .48, .1, .5, '#6e4a2e'); for (const e of [2.08, 3.08]) K.box(e, e + .06, 0, .4, .14, .46, '#4a301e'); }
    else K.box(1.05, 1.5, 1.3, 1.9, -.03, .12, '#8c9490', 'k');
  }
}
function fence(K, v) {
  const R = rng(911 + v), skin = [14, 19, 16, 17][v], tint = ['#ffffff', '#d8cfbc', '#e2d4b8', '#a8b8a8'][v], uv = cell(skin), h = [1.35, 1.2, 1.45, 1.6][v];
  for (let i = 0; i < 4; i++) { const a = -5.6 + i * 2.8; K.face(a, a + 2.8, 0, h, 0, tint, uv); K.face(a + 2.8, a, 0, h, -.22, tint, uv); K.box(a - .14, a + .14, -.2, h + .18, -.26, .05, '#b9b2a2'); }
  K.box(5.46, 5.74, -.2, h + .18, -.26, .05, '#b9b2a2'); K.box(-5.6, 5.6, h, h + .09, -.26, .04, v === 1 ? '#a9472f' : '#6f6c64');
  for (let i = 0; i < 9; i++) { const x = -5.3 + R() * 10.4, r = .18 + R() * .26; K.cyl(x, .2, -.1, r * 1.2 + R() * .5, r, .03, ['#4f7a38', '#3f5c36', '#6d8c46'][R() * 3 | 0], 6, false); }
  if (v % 2 === 0) { const x = -1 + R() * 2; K.face(x - .8, x + .8, 0, h - .05, .012, '#7a2a20'); for (let e = -.7; e < .75; e += .2) K.face(x + e, x + e + .06, .1, h - .15, .02, '#3c2420'); }
  else for (let i = 0; i < 5; i++) K.cyl(-4 + R() * 8, -.11, h - .05, h + .12 + R() * .2, .2, .04, '#557a3a', 6);
}
const footing = K => { for (const [a, b] of [[-3.5, -1.17], [-1.17, 1.17], [1.17, 3.5]]) K.face(a, b, -1, 0, 0, '#b9ad98', cell(19)); K.face(3.5, -3.5, -1, 0, -5.5, '#8f8878', cell(19)); for (const [e, dir] of [[-3.5, -1], [3.5, 1]]) K.side(-5.5, 0, -1, 0, e, dir, '#a89c86', cell(19)); };
export const stampHouse = (S, v, upper, shop, x, y, z, a, w, d, foot) => {
  S.add(cached('h' + v + upper + shop, K => house(K, v, upper, shop)), x, y, z, a, w / 7, 1, d / 5.5);
  S.add(cached('foot', footing), x, y + .05, z, a, w / 7, .05 - foot, d / 5.5);
};
export const stampFence = (S, v, x, y, z, a) => S.add(cached('w' + v, K => fence(K, v)), x, y, z, a);
export const HOUSES = HOUSE.length;
