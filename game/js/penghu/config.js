import { COAST } from './data.js';
export const DATA = { json: 'penghu/penghu.json', bin: 'penghu/penghu.bin', relief: 'penghu/relief_penghu.bin' };
export const META = { key: 'penghu.', title: '澎湖縣道203', sub: '馬公沿縣道203過中屯、白沙、跨海大橋到西嶼外垵，終點漁翁島燈塔，約 36 公里；遊戲路線，不是行車導航', fullName: '全程 馬公 → 漁翁島燈塔', fullKm: '36 km', endName: '漁翁島燈塔', counties: [[0, '澎湖縣']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const coast = s => { const f = Math.max(0, Math.min(COAST.length - 1.001, s / 100)), i = f | 0, a = COAST[i], b = COAST[Math.min(COAST.length - 1, i + 1)], sign = (f - i < .5 ? a : b)[1]; return { side: sign > 0 ? 'R' : 'L', sign, dist: a[0] + (b[0] - a[0]) * (f - i) }; };
export const SHORE = [
  [0, .55, .3, .5, 14, .3, .08, .15, .1, 0, .6],
  [6.9, .72, .3, 1, 26, .25, .06, .2, .3, 0, .5],
  [10.3, .65, .35, .9, 22, .3, .07, .25, .4, 0, .4],
  [19.4, .7, .35, 1, 20, .4, .08, .3, .5, 0, .2],
  [23, .5, .8, .7, 14, 1.2, .35, .5, .4, .3, .1],
  [30, .62, .45, .8, 24, .8, .25, .3, .3, 0, .2],
];
export const SEA = [['lin(30., 148., 156.)', 'lin(20., 180., 178.)'], ['lin(64., 190., 178.)', 'lin(100., 222., 200.)'], ['lin(4., 88., 146.)', 'lin(2., 84., 158.)'], ['lin(3., 50., 112.)', 'lin(2., 34., 100.)'], ['float depth = max(0., -D);', 'float depth = max(0., -D) * .62;']];
export const SKY = { top: '#043a9e', hor: '#62a9e6', sun: 1.3, hemi: .82, cover: .3, haze: .35 };
export const SLOPE = () => false;
export const WARM = [200, 8000, 9000, 9800, 19800, 21200, 29400, 35600];
export const BLURB = ['馬公市區出發，過中屯風車與兩座跨海堤橋，穿白沙到通梁', '通梁起跑，過澎湖跨海大橋進西嶼，咾咕石菜宅一路到燈塔'];
export const REGIONS = [[0, 'c-p-magong', '馬公'], [2.6, 'c-p-huxi', '東衛'], [7.2, 'c-p-zhongtun', '中屯'], [10.1, 'c-p-baisha', '講美'], [14, 'c-p-chikan', '赤崁'], [19.2, 'c-p-tongliang', '通梁'], [20.2, 'c-p-bridge', '跨海大橋'], [22, 'c-p-xiyu', '西嶼'], [29, 'c-p-chidong', '池東'], [32.3, 'c-p-neian', '內垵'], [34.7, 'c-p-waian', '外垵']];
export const DAY = [[0, .28], [20, .4], [36, .62]];
export const FOG = [[0, 900, 40000], [36, 900, 40000]];
export const SETTLE = [[60, 2000], [2250, 2550], [4150, 4420], [5050, 5620], [6750, 7150], [10900, 11250], [12350, 13100], [14700, 15250], [17650, 17950], [19050, 20080], [22850, 23800], [26050, 26750], [28900, 29450], [29700, 29950], [30600, 30900], [31300, 31550], [32350, 32850], [35000, 35700]];
export const ZONES = [[-2, -1, 'farm']];
export const VILLAGES = SETTLE;
export const BUILT = SETTLE;
export const NOLOTS = true;
export const NOPOTS = true;
export const BALD = [];
export const OWNWALL = true;
export const PACE = 13.5;
export const CARS = 6;
export const AGAINST = 2;
export const TRAFFIC = [['sedan', .52], ['suv', .28], ['van', .2]];
export const QUIET = [];
export const NAMES = ['馬公', '中屯', '白沙', '通梁', '西嶼', '外垵', '內垵', '漁翁島燈塔', '澎湖跨海大橋', '中屯風車', '二崁', '大菓葉', '西嶼玄武岩', '通梁大榕樹', '合界漁港', '內垵漁港', '黑糖糕', '仙人掌冰', '海產', '花生酥', '民宿', '雜貨', '冰品', '麵線', '早餐', '小管麵線', '機車出租'];
export const SHIELDS = ['203'];
export const CLOSED = [];
export const SIGHTS = [
  { name: '中屯風車', s: 7900, side: '右', note: '海風裡的一排大風車' },
  { name: '西嶼玄武岩', s: 29600, side: '左', note: '路邊一整排直立的玄武岩柱' },
  { name: '通梁大榕樹', s: 19700, side: '左', note: '通梁的老榕樹，樹蔭蓋住整個廟埕' },
  { name: '外垵漁港', s: 35150, side: '左', note: '依山的漁村和漁船' },
  { name: '漁翁島燈塔', s: 35750, side: '右', note: '西嶼最西南端的白色燈塔' },
];
export const DENSE = { 'c-p-magong': 0, 'c-p-huxi': 0, 'c-p-zhongtun': 0, 'c-p-baisha': 0, 'c-p-chikan': 0, 'c-p-tongliang': 0, 'c-p-bridge': 0, 'c-p-xiyu': 0, 'c-p-chidong': 0, 'c-p-neian': 0, 'c-p-waian': 0 };
export const OVER = {};
const dry = { front: ['grass', 'grass', 'low'], back: ['grass', 'low'], low: ['grass', 'grass', 'low'] };
export const MIX = { 'c-p-magong': dry, 'c-p-huxi': dry, 'c-p-zhongtun': dry, 'c-p-baisha': dry, 'c-p-chikan': dry, 'c-p-tongliang': dry, 'c-p-bridge': dry, 'c-p-xiyu': dry, 'c-p-chidong': dry, 'c-p-neian': dry, 'c-p-waian': dry };
export const VSHOPS = ['黑糖糕', '仙人掌冰', '海產', '花生酥', '民宿', '小管麵線', '冰品', '雜貨', '早餐', '機車出租'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const LABEL = (s, T) => `縣道203 往${s < 19700 ? '通梁' : '外垵'} ${T.realKm(s).toFixed(1)}K`;
export const rail = () => null;
export const deck = () => null;
export const NOTIDY = true;
