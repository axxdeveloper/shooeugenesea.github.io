import { COAST } from './data.js';
export const DATA = { json: 'mazu/mazu.json', bin: 'mazu/mazu.bin', relief: 'mazu/relief_mazu.bin' };
export const META = { key: 'mazu.', title: '白沙屯媽祖', sub: '白沙屯拱天宮到清水，再從西螺大橋到北港朝天宮；中間彰化路段略過；遊戲路線，不是行車導航', fullName: '白沙屯 → 北港', fullKm: '80 km', endName: '北港朝天宮', counties: [[0, '苗栗縣'], [23, '臺中市'], [106, '雲林縣']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const ENDS = [41080, 142730];
export const coast = s => { const f = Math.max(0, Math.min(COAST.length - 1.001, s / 100)), i = f | 0, a = COAST[i], b = COAST[Math.min(COAST.length - 1, i + 1)], sign = (f - i < .5 ? a : b)[1]; return { side: sign > 0 ? 'R' : 'L', sign, dist: a[0] + (b[0] - a[0]) * (f - i) }; };
export const SHORE = [
  [0, .35, .4, .6, 30, .5, .05, .1, .1, .2, .3],
  [16, .35, .4, .6, 30, .5, .05, .1, .1, .2, .3],
];
export const SKY = { top: '#0c4fa8', hor: '#8fc2e8', sun: 1.18, hemi: .9, cover: .45, haze: .5 };
export const SLOPE = () => false;
export const WARM = [400, 10000, 30000, 40800, 104000, 108000, 128000, 141800];
export const BLURB = ['白沙屯拱天宮出發，沿海線過通霄、苑裡、大甲到清水', '西螺大橋紅色鋼梁起跑，穿菜田稻田到北港朝天宮（彰化路段略過）'];
export const REGIONS = [[0, 'c-m-baishatun', '白沙屯'], [8, 'c-m-tongxiao', '通霄'], [15, 'c-m-yuanli', '苑裡'], [27, 'c-m-dajia', '大甲'], [35, 'c-m-qingshui', '清水'], [50, 'c-m-changhua', '彰化'], [103, 'c-m-xiluo', '西螺'], [115, 'c-m-huwei', '虎尾'], [126, 'c-m-tuku', '土庫'], [137, 'c-m-beigang', '北港']];
export const DAY = [[0, .25], [41, .45], [103, .7], [126, .76], [137, .83], [143, .89]];
export const FOG = [[0, 900, 30000], [41, 900, 30000], [104, 700, 20000], [143, 600, 16000]];
export const SETTLE = [[0, 450], [2750, 3500], [4000, 4750], [8000, 8250], [9700, 10500], [10750, 11000], [15500, 15750], [16100, 17000], [21250, 21500], [22000, 22250], [24250, 24500], [29000, 31500], [31750, 32000], [35500, 36000], [37750, 38000], [39500, 41050], [105900, 108600], [109000, 109250], [110750, 111000], [113750, 114250], [119000, 119250], [119500, 120000], [120200, 121750], [122000, 122250], [123500, 126750], [127000, 128700], [140000, 142500], [142750, 143000]];
export const ZONES = [[-2, -1, 'farm']];
export const VILLAGES = SETTLE;
export const BUILT = SETTLE;
export const NOLOTS = true;
export const NOPOTS = true;
export const BALD = [[0, 1e9]];
export const OWNWALL = true;
export const PACE = 13.5;
export const CARS = 6;
export const AGAINST = 2;
export const TRAFFIC = [['sedan', .52], ['suv', .28], ['van', .2]];
export const QUIET = [];
export const NAMES = ['白沙屯', '通霄', '苑裡', '大甲', '清水', '西螺大橋', '西螺', '虎尾', '土庫', '北港', '拱天宮', '鎮瀾宮', '朝天宮', '米粉', '碗粿', '麻糬', '大餅', '醬油', '花生糖', '麵線', '冰品', '早餐', '機車行', '阿明麵店', '順發五金', '大豐米行', '合成機車', '美味早餐', '新興藥局', '金記餅舖', '永昌鐵工廠', '大順加油站', '好鄰超商', '檳榔', '水果'];
export const SHIELDS = ['1', '145', '19'];
export const CLOSED = [];
export const SIGHTS = [
  { name: '白沙屯拱天宮', s: 300, side: '右', note: '起點旁的廟埕和牌樓' },
  { name: '海邊風機', s: 1500, side: '右', note: '海線的一排大風車' },
  { name: '大甲鎮瀾宮', s: 30200, side: '左', note: '大甲街上的牌樓和燈籠' },
  { name: '西螺大橋', s: 104400, side: '左', note: '將近兩公里的紅色鋼桁架橋' },
  { name: '北港朝天宮', s: 142600, side: '右', note: '終點前滿街的燈籠' },
];
export const DENSE = { 'c-m-baishatun': 0, 'c-m-tongxiao': 0, 'c-m-yuanli': 0, 'c-m-dajia': 0, 'c-m-qingshui': 0, 'c-m-changhua': 0, 'c-m-xiluo': 0, 'c-m-huwei': 0, 'c-m-tuku': 0, 'c-m-beigang': 0 };
export const OVER = {};
const dry = { front: ['grass', 'grass', 'low', 'betel', 'banana'], back: ['grass', 'low', 'tree', 'betel'], low: ['grass', 'grass', 'low'] };
export const MIX = { 'c-m-baishatun': dry, 'c-m-tongxiao': dry, 'c-m-yuanli': dry, 'c-m-dajia': dry, 'c-m-qingshui': dry, 'c-m-changhua': dry, 'c-m-xiluo': dry, 'c-m-huwei': dry, 'c-m-tuku': dry, 'c-m-beigang': dry };
export const VSHOPS = ['米粉', '碗粿', '麻糬', '大餅', '醬油', '花生糖', '麵線', '冰品', '早餐', '機車行'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const LABEL = (s, T) => `${s < 60000 ? '台1線' : '縣道145'} 往${s < 60000 ? '清水' : '北港'} ${T.realKm(s).toFixed(1)}K`;
export const rail = () => null;
export const deck = () => null;
export const NOTIDY = true;
export const LOWRAIL = true;
export const THIN = .94;
export const FRINGE = .12;
