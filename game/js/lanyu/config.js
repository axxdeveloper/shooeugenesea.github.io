import { COAST } from './data.js';
export const DATA = { json: 'lanyu/lanyu.json', bin: 'lanyu/lanyu.bin', relief: 'lanyu/relief_lanyu.bin' };
export const META = { key: 'lanyu.', title: '蘭嶼環島公路', sub: '開元港出發順時針繞蘭嶼一圈約 35 公里，海一路在左手邊；遊戲路線，不是行車導航', fullName: '環島 開元港 → 開元港', fullKm: '35 km', endName: '開元港', counties: [[0, '臺東縣']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const coast = s => { const f = Math.max(0, Math.min(COAST.length - 1.001, s / 100)), i = f | 0, a = COAST[i][0], b = COAST[Math.min(COAST.length - 1, i + 1)][0]; return { side: 'L', sign: -1, dist: a + (b - a) * (f - i) }; };
export const SHORE = [
  [0, .34, .8, .1, 12, 1, .25, .8, .6, .3, .1],
  [2.4, .32, .9, .1, 14, 1.6, .4, .95, .8, .4, 0],
  [6, .56, .6, .1, 30, .5, .1, .2, .3, 0, .4],
  [7.2, .32, .9, .1, 14, 1.6, .4, .9, .8, .3, 0],
  [10, .3, .9, .1, 16, 1.2, .3, 1, .9, .3, 0],
  [13.4, .66, .3, .1, 34, .35, .06, .05, .1, 0, .5],
  [15, .34, .8, .1, 16, .9, .2, .8, .6, .3, 0],
  [19, .32, .9, .1, 12, 1.8, .4, .9, .8, .3, 0],
  [23, .34, .8, .1, 22, .8, .2, .7, .7, .4, 0],
  [27.6, .58, .5, .1, 30, .4, .08, .15, .2, 0, .4],
  [29, .36, .8, .1, 16, .8, .2, .6, .5, .3, .1],
];
export const SEA = [['lin(30., 148., 156.)', 'lin(16., 150., 170.)'], ['lin(64., 190., 178.)', 'lin(60., 205., 196.)'], ['lin(4., 88., 146.)', 'lin(2., 72., 148.)'], ['lin(3., 50., 112.)', 'lin(1., 30., 96.)'], ['float depth = max(0., -D);', 'float depth = max(0., -D) * .8;']];
export const SKY = { top: '#0a48a8', hor: '#74b4ec', sun: 1.3, hemi: .85, cover: .34, haze: .3 };
export const SLOPE = () => false;
export const WARM = [200, 6700, 11000, 14400, 16700, 28200];
export const BLURB = ['開元港出發，繞一圈經朗島、東清、野銀、紅頭、漁人回到原點'];
export const REGIONS = [[0, 'c-l-yayo', '椰油'], [1.2, 'c-l-west', '西北岸'], [6, 'c-l-iraralay', '朗島'], [7.5, 'c-l-north', '北岸'], [13.6, 'c-l-iranmeylek', '東清'], [16.2, 'c-l-ivalino', '野銀'], [17.6, 'c-l-south', '南岸'], [27.6, 'c-l-imorod', '紅頭'], [29, 'c-l-iratay', '漁人'], [30.4, 'c-l-west2', '西岸'], [33, 'c-l-yayo2', '椰油']];
export const DAY = [[0, .2], [18, .35], [35, .55]];
export const FOG = [[0, 900, 40000], [35, 900, 40000]];
export const SETTLE = [[60, 500], [6350, 6950], [14100, 14700], [16400, 17000], [27900, 28500], [29200, 29900], [33400, 34400]];
export const ZONES = [[-2, -1, 'farm']];
export const VILLAGES = SETTLE;
export const BUILT = SETTLE;
export const NOLOTS = true;
export const NOPOTS = true;
export const BALD = [[1050, 1200], [1450, 1950], [2100, 2400], [5250, 5400], [6400, 7400], [9600, 9750], [14750, 15300], [16000, 17000], [24600, 24750], [27300, 28200], [31800, 31950], [32850, 33350]];
export const OWNWALL = true;
export const PACE = 13.5;
export const THIN = .82;
export const CARS = 4;
export const AGAINST = 2;
export const TRAFFIC = [['sedan', .4], ['suv', .35], ['van', .25]];
export const QUIET = [];
export const NAMES = ['椰油', '朗島', '東清', '野銀', '紅頭', '漁人', '開元港', '蘭嶼燈塔', '雙獅岩', '軍艦岩', '情人洞', '饅頭岩', '飛魚料理', '芋頭冰', '海產', '民宿', '潛水', '雜貨', '冰品', '早餐', '機車出租', '咖啡'];
export const SHIELDS = ['80'];
export const CLOSED = [];
export const SIGHTS = [
  { name: '蘭嶼燈塔', s: 2250, side: '右', note: '西北角山坡上的白色燈塔' },
  { name: '玉女岩', s: 5450, side: '左', note: '海邊獨立的細高岩柱' },
  { name: '雙獅岩', s: 11000, side: '左', note: '海上像兩頭獅子對望的火山岩' },
  { name: '軍艦岩', s: 11450, side: '左', note: '外海像一艘船的長形礁岩' },
  { name: '情人洞', s: 14000, side: '左', note: '海蝕出來的拱形洞口' },
  { name: '東清灣拼板舟', s: 14400, side: '左', note: '沙灘上排著達悟族的拼板舟' },
  { name: '野銀地下屋', s: 16700, side: '右', note: '避風的半地下傳統屋，請只遠觀' },
  { name: '龍頭岩', s: 23250, side: '左', note: '東南角的尖聳岩峰' },
  { name: '饅頭岩', s: 33750, side: '左', note: '海上圓圓的火山岩頸' },
];
export const DENSE = {};
export const OVER = {};
const lush = { front: ['tree', 'shrub', 'tree', 'shrub'], back: ['tree', 'mound'], low: ['fern', 'grass', 'shrub'] }, windy = { front: ['shrub', 'shrub', 'tree'], back: ['mound', 'tree'], low: ['grass', 'shrub', 'low'] };
export const MIX = { 'c-l-yayo': windy, 'c-l-west': windy, 'c-l-iraralay': windy, 'c-l-north': lush, 'c-l-iranmeylek': windy, 'c-l-ivalino': windy, 'c-l-south': lush, 'c-l-imorod': windy, 'c-l-iratay': windy, 'c-l-west2': lush, 'c-l-yayo2': windy };
export const VSHOPS = ['飛魚料理', '芋頭冰', '海產', '民宿', '潛水', '冰品', '雜貨', '早餐', '機車出租', '咖啡'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const LABEL = (s, T) => `蘭嶼環島公路 ${T.realKm(s).toFixed(1)}K`;
export const GOATS = [[1050, 1200], [5250, 5400], [9600, 9750], [24600, 24750], [31800, 31950]];
export const rail = (world, s, side) => side > 0 ? GOATS.some(([a, b]) => s >= a - 40 && s < b + 40) ? 'rail' : null : coast(s).dist < 160 ? 'rail' : null;
export const deck = () => 'rail';
export const NOTIDY = true;
