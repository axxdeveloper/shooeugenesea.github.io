import { COAST } from './data.js';
export const DATA = { json: 'kenting/kenting.json', bin: 'kenting/kenting.bin', relief: 'kenting/relief_kenting.bin' };
export const META = { key: 'kenting.', title: '墾丁 台26線', sub: '楓港出發沿台26線南下，經恆春、南灣、墾丁大街到鵝鑾鼻，再上龍磐、風吹砂，約 49 公里；遊戲路線，不是行車導航', fullName: '台26線 楓港 → 風吹砂', fullKm: '49 km', endName: '風吹砂', counties: [[0, '屏東縣']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const coast = s => { const f = Math.max(0, Math.min(COAST.length - 1.001, s / 100)), i = f | 0, a = COAST[i][0], b = COAST[Math.min(COAST.length - 1, i + 1)][0]; return { side: 'R', sign: 1, dist: a + (b - a) * (f - i) }; };
export const SHORE = [
  [0, .34, .8, .1, 12, 1, .25, .8, .6, .3, .1],
  [4, .56, .6, .1, 30, .5, .1, .2, .3, 0, .4],
  [13, .36, .8, .1, 16, .8, .2, .6, .5, .3, .1],
  [27.8, .66, .3, .1, 34, .35, .06, .05, .1, 0, .5],
  [30, .36, .8, .1, 16, .8, .2, .6, .5, .3, .1],
  [34, .32, .9, .1, 14, 1.6, .4, .95, .8, .4, 0],
  [38, .66, .3, .1, 30, .4, .06, .05, .1, 0, .5],
  [40, .3, .9, .1, 16, 1.2, .3, 1, .9, .3, 0],
  [46.4, .66, .3, .1, 34, .35, .06, .05, .1, 0, .5],
  [47.6, .34, .8, .1, 16, .9, .2, .8, .6, .3, 0],
];
export const SEA = [['lin(30., 148., 156.)', 'lin(16., 150., 170.)'], ['lin(64., 190., 178.)', 'lin(60., 205., 196.)'], ['lin(4., 88., 146.)', 'lin(2., 72., 148.)'], ['lin(3., 50., 112.)', 'lin(1., 30., 96.)'], ['float depth = max(0., -D);', 'float depth = max(0., -D) * .8;']];
export const SKY = { top: '#0a48a8', hor: '#74b4ec', sun: 1.3, hemi: .85, cover: .34, haze: .3 };
export const SLOPE = () => false;
export const WARM = [200, 14400, 23400, 28700, 33100, 36100, 41100, 44200];
export const BLURB = ['楓港出發南下，海一路在右手邊，經恆春、南灣、墾丁大街、鵝鑾鼻到風吹砂'];
export const REGIONS = [[0, 'c-k-fonggang', '楓港'], [6, 'c-k-coast', '車城海岸'], [13.5, 'c-k-checheng', '車城'], [22, 'c-k-hengchun', '恆春'], [25.5, 'c-k-nanwan', '南灣'], [31.5, 'c-k-kending', '墾丁大街'], [34, 'c-k-chuanfan', '船帆石'], [38, 'c-k-eluanbi', '鵝鑾鼻'], [42.5, 'c-k-longpan', '龍磐'], [46, 'c-k-fongchuei', '風吹砂']];
export const DAY = [[0, .2], [25, .35], [49, .55]];
export const FOG = [[0, 900, 40000], [49, 900, 40000]];
export const SETTLE = [[60, 700], [12700, 13000], [14100, 14700], [16900, 17200], [20700, 21200], [22000, 23000], [23200, 24400], [24700, 25200], [26300, 27100], [28600, 29100], [32700, 33900], [35900, 36400], [40800, 41300]];
export const ZONES = [[-2, -1, 'farm']];
export const VILLAGES = SETTLE;
export const BUILT = SETTLE;
export const NOLOTS = true;
export const NOPOTS = true;
export const BALD = [[31700, 32700], [32750, 33850], [42600, 48900]];
export const OWNWALL = true;
export const PACE = 13.5;
export const THIN = .82;
export const CARS = 4;
export const AGAINST = 3;
export const TRAFFIC = [['sedan', .4], ['suv', .35], ['van', .25]];
export const QUIET = [];
export const NAMES = ['楓港', '車城', '恆春', '南灣', '墾丁', '船帆石', '鵝鑾鼻', '龍磐', '風吹砂', '大尖山', '恆春古城', '海洋生物', '海產', '民宿', '潛水', '冰品', '鴨肉冬粉', '洋蔥', '皮蛋', '烤鳥', '綠豆蒜', '衝浪'];
export const SHIELDS = ['26'];
export const CLOSED = [];
export const SIGHTS = [
  { name: '楓港', s: 650, side: '右', note: '台26線的起點，海風與烤鳥的小鎮' },
  { name: '恆春南門', s: 23780, side: '左', note: '清代恆春城的南城門' },
  { name: '核三廠與風力發電機', s: 28200, side: '右', note: '南灣旁的圓頂與白色風車' },
  { name: '南灣', s: 28750, side: '右', note: '弧形的沙灘' },
  { name: '墾丁大街', s: 33060, side: '右', note: '熱鬧的商店街' },
  { name: '大尖山', s: 33120, side: '左', note: '草原上的尖山' },
  { name: '船帆石', s: 36140, side: '右', note: '海邊像帆船的巨大珊瑚礁岩' },
  { name: '鵝鑾鼻燈塔', s: 41090, side: '右', note: '臺灣最南端的白色燈塔' },
  { name: '龍磐公園', s: 44235, side: '右', note: '臨海的石灰岩斷崖草原' },
  { name: '風吹砂', s: 46900, side: '右', note: '被季風吹上坡的沙' },
];
export const DENSE = {};
export const OVER = {};
const lush = { front: ['tree', 'shrub', 'tree', 'shrub'], back: ['tree', 'mound'], low: ['fern', 'grass', 'shrub'] }, windy = { front: ['shrub', 'shrub', 'tree'], back: ['mound', 'tree'], low: ['grass', 'shrub', 'low'] };
export const MIX = { 'c-k-fonggang': windy, 'c-k-coast': windy, 'c-k-checheng': lush, 'c-k-hengchun': lush, 'c-k-nanwan': lush, 'c-k-kending': lush, 'c-k-chuanfan': lush, 'c-k-eluanbi': lush, 'c-k-longpan': windy, 'c-k-fongchuei': windy };
export const VSHOPS = ['海產', '潛水', '衝浪板', '冰品', '民宿', '鴨肉冬粉', '洋蔥料理', '雜貨', '泰式料理', '咖啡'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const LABEL = (s, T) => `台26線 ${T.realKm(s).toFixed(1)}K`;
export const GOATS = [];
export const rail = (world, s, side) => side > 0 && coast(s).dist < 160 ? 'rail' : null;
export const deck = () => 'rail';
export const NOTIDY = true;
export const CAP = 1.9;
