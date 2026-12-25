import { COAST } from './data.js';
export const DATA = { json: 'nanhui/nanhui.json', bin: 'nanhui/nanhui.bin', relief: 'nanhui/relief_nanhui.bin' };
export const META = { key: 'nanhui.', title: '南迴公路', sub: '枋山沿台1、台9線到臺東太麻里約 79 公里；山段走台9戊壽卡舊路，不走草埔森永隧道；遊戲路線，不是行車導航', fullName: '全程 枋山 → 太麻里', fullKm: '79 km', endName: '太麻里', counties: [[0, '屏東縣'], [27490, '臺東縣']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const coast = s => { const f = Math.max(0, Math.min(COAST.length - 1.001, s / 100)), i = f | 0, a = COAST[i][0], b = COAST[Math.min(COAST.length - 1, i + 1)][0]; return { side: 'R', sign: 1, dist: a + (b - a) * (f - i) }; };
export const SHORE = [
  [0, .45, .25, .1, 32, .3, .08, .1, 0, 0, .4],
  [9.5, .4, .7, .1, 12, 1.5, .4, .4, .1, 0, 0],
  [37.5, .53, 1, .15, 60, .3, .06, .15, 0, 0, 0],
  [62.5, .36, .7, .05, 14, 2, .45, .5, .1, 0, 0],
  [70.5, .53, .9, .15, 40, .3, .07, .1, 0, 0, 0],
  [75.5, .4, .5, .2, 55, .3, .07, .05, 0, 0, 0],
];
export const SLOPE = () => false;
export const WARM = [200, 8800, 21040, 27140, 36540, 58640, 64640, 73040];
export const BLURB = ['枋山海邊出發，轉進楓港溪谷往雙流', '台9戊壽卡舊路，一彎接一彎翻過中央山脈尾端，下到太平洋', '達仁、大武、大鳥，沿著太平洋往北', '大溪、多良、金崙，藍色海岸一路到太麻里'];
export const REGIONS = [[0, 'c-s-fangshan', '枋山'], [8.5, 'c-s-fenggang', '楓港'], [9.5, 'c-s-danlu', '丹路'], [18.5, 'c-s-shuangliu', '雙流'], [24.5, 'c-s-shouka', '壽卡'], [31.5, 'c-s-senyong', '森永'], [38.5, 'c-s-daren', '達仁'], [43.5, 'c-s-dawu', '大武'], [49.5, 'c-s-daniao', '大鳥'], [56.5, 'c-s-daxi', '大溪'], [62.5, 'c-s-duoliang', '多良'], [66.5, 'c-s-jinlun', '金崙'], [73.5, 'c-s-taimali', '太麻里']];
export const DAY = [[0, .14], [27.5, .24], [58.5, .3], [78.5, .36]];
export const FOG = [[0, 500, 30000], [27.5, 600, 34000], [42.5, 600, 38000], [78.5, 600, 40000]];
export const ZONES = [[350, 900, 'low'], [6300, 7100, 'village'], [14440, 14940, 'low'], [22040, 22940, 'village'], [43940, 44740, 'village'], [46040, 47240, 'village'], [49540, 50040, 'low'], [67840, 68540, 'village'], [74440, 75040, 'low'], [76840, 78240, 'village']];
export const VILLAGES = ZONES.map(z => [z[0], z[1]]);
export const BALD = [];
export const OWNWALL = true;
export const PACE = 13.5;
export const QUIET = [];
export const NAMES = ['壽卡鐵馬驛站', '多良車站', '壽卡', '枋山', '楓港', '丹路', '雙流', '草埔', '壽卡', '森永', '安朔', '達仁', '尚武', '大武', '大鳥', '大溪', '多良', '金崙', '香蘭', '太麻里', '臺東', '屏東', '恆春', '洛神花', '小米酒', '釋迦', '芒果', '鮮魚湯', '飛魚乾', '烤小鳥', '冰品', '麵店', '早餐', '雜貨', '機車修理', '民宿', '原住民風味餐'];
export const SHIELDS = ['9', '1'];
export const CLOSED = [];
export const SIGHTS = [
  { name: '枋山海岸', s: 5600, side: '右', note: '台灣海峽就在右手邊' },
  { name: '壽卡鐵馬驛站', s: 27140, side: '右', note: '舊南迴公路的最高點' },
  { name: '太平洋', s: 38540, side: '右', note: '下山第一次看到太平洋' },
  { name: '多良車站', s: 64640, side: '左', note: '山腰上的小車站，火車沿著太平洋開' },
  { name: '太麻里海灘', s: 73040, side: '右', note: '日出方向的長海灘，左後方是金針山' },
];
export const DENSE = { 'c-s-fangshan': .4, 'c-s-fenggang': .7, 'c-s-danlu': 1, 'c-s-shuangliu': 1, 'c-s-shouka': 1, 'c-s-senyong': 1, 'c-s-daren': .6, 'c-s-dawu': .55, 'c-s-daniao': .6, 'c-s-daxi': .65, 'c-s-duoliang': .7, 'c-s-jinlun': .6, 'c-s-taimali': .7 };
export const OVER = { 'c-s-shouka': .25, 'c-s-shuangliu': .2, 'c-s-senyong': .15 };
const low = { front: ['shrub', 'shrub', 'tree'], back: ['tree', 'mound'], low: ['grass', 'shrub', 'low'] }, lush = { front: ['tree', 'tree', 'shrub', 'bamboo', 'treefern'], back: ['tree', 'mound', 'mound', 'tree'], low: ['low', 'grass', 'fern', 'shrub'] };
export const MIX = { 'c-s-fangshan': low, 'c-s-fenggang': lush, 'c-s-danlu': lush, 'c-s-shuangliu': lush, 'c-s-shouka': lush, 'c-s-senyong': lush, 'c-s-daren': low, 'c-s-dawu': low, 'c-s-daniao': lush, 'c-s-daxi': lush, 'c-s-duoliang': lush, 'c-s-jinlun': lush, 'c-s-taimali': lush };
export const VSHOPS = ['小米酒', '原住民風味餐', '釋迦', '洛神花', '民宿', '鮮魚湯', '冰品', '雜貨', '芒果', '飛魚乾'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const LABEL = (s, T) => `${s < 7000 ? '台1線 南下' : s < 23200 ? '台9線 往臺東' : s < 39020 ? '台9戊線 往臺東' : '台9線 往臺東'} ${T.realKm(s).toFixed(1)}K`;
const fall = new Map();
export const rail = (world, s, side) => {
  const T = world.T;
  if (side > 0 && coast(s).dist < 160) return 'rail';
  const k = Math.round(s / 6) * 2 + (side > 0 ? 1 : 0);
  let v = fall.get(k);
  if (v === undefined) { const q = Math.round(s / 6) * 6, a = T.pos(q, side > 0 ? T.width(q) + 7 : -7, {}); fall.set(k, v = T.roadY(q) - world.land.surface(a.x, a.z).h > 3.5 ? 'rail' : null); }
  return v;
};
export const deck = () => null;
export const HALT = { s0: 64470, s1: 64800, at: 64640, up: 4, ramp: 280 };
export const NOTIDY = true;
