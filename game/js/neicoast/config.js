import { COAST } from './data.js';
export const DATA = { json: 'neicoast/neicoast.json', bin: 'neicoast/neicoast.bin', relief: 'neicoast/relief_neicoast.bin' };
export const META = { key: 'neicoast.', title: '東北角海岸公路', sub: '瑞濱沿台2線到頭城約 60 公里，海一路在左手邊；遊戲路線，不是行車導航', fullName: '全程 瑞濱 → 頭城', fullKm: '60 km', endName: '頭城', counties: [[0, '新北市'], [38850, '宜蘭縣']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const coast = s => { const f = Math.max(0, Math.min(COAST.length - 1.001, s / 100)), i = f | 0, a = COAST[i][0], b = COAST[Math.min(COAST.length - 1, i + 1)][0]; return { side: 'L', sign: -1, dist: a + (b - a) * (f - i) }; };
export const SHORE = [
  [0, .36, .8, .15, 14, .9, .2, .6, .5, .3, 0],
  [2.4, .36, .8, .15, 14, .9, .2, .25, .2, .3, .4],
  [4, .36, .8, .15, 14, .9, .2, .6, .5, .3, 0],
  [5.6, .56, .7, .2, 24, .6, .15, .5, .4, .7, 0],
  [9, .5, .7, .2, 36, .5, .12, .3, .3, 1, 0],
  [12, .52, .9, .1, 14, 2.4, .5, .9, .5, .2, 0],
  [15.6, .42, .7, .2, 20, .8, .15, .45, .4, .6, 0],
  [21, .7, .05, .1, 48, .35, .1, .05, 0, 0, .3],
  [23.5, .42, .6, .2, 22, .6, .12, .35, .3, .3, 0],
  [25, .8, 0, .15, 90, .25, .06, 0, 0, 0, .5],
  [27.4, .46, .6, .2, 30, .7, .15, .35, .35, .7, 0],
  [32, .48, .5, .2, 55, .45, .1, .25, .35, 1, 0],
  [39.5, .4, .7, .2, 28, .8, .18, .45, .35, .7, 0],
  [45, .38, .8, .2, 18, .8, .2, .6, .4, .4, 0],
  [50.5, .44, .6, .2, 34, .6, .15, .5, .4, .8, 0],
  [54.5, .26, .12, .1, 60, .3, .07, .05, 0, 0, .2],
];
export const SLOPE = () => false;
export const WARM = [200, 3300, 9100, 12300, 19300, 25600, 35300, 40400, 50000, 57600];
export const BLURB = ['陰陽海、十三層遺址、鼻頭角到澳底', '福隆、卯澳，繞過臺灣最東端的三貂角', '石城、大里、北關，龜山島在前，一路到頭城'];
export const REGIONS = [[0, 'c-n-shuinan', '水湳洞'], [5.6, 'c-n-nanya', '南雅'], [8.4, 'c-n-bitou', '鼻頭角'], [10.6, 'c-n-longdong', '龍洞'], [15, 'c-n-hemei', '和美'], [18.5, 'c-n-aodi', '澳底'], [21.5, 'c-n-yanliao', '鹽寮'], [24.6, 'c-n-fulong', '福隆'], [28, 'c-n-maoao', '卯澳'], [32.2, 'c-n-sandiao', '三貂角'], [35, 'c-n-laili', '萊萊'], [39.5, 'c-n-shicheng', '石城'], [43.5, 'c-n-dali', '大里'], [47, 'c-n-daxi', '大溪'], [50.8, 'c-n-beiguan', '北關'], [54.5, 'c-n-waiao', '外澳'], [58.8, 'c-n-toucheng', '頭城']];
export const DAY = [[0, .1], [30, .18], [50, .24], [61, .3]];
export const FOG = [[0, 500, 30000], [30, 600, 38000], [61, 600, 40000]];
export const ZONES = [[5850, 6300, 'low'], [9000, 9450, 'low'], [11500, 12100, 'low'], [15150, 15950, 'village'], [19150, 20900, 'village'], [25300, 26300, 'village'], [31300, 31950, 'low'], [40050, 40650, 'low'], [44050, 44800, 'village'], [47800, 48900, 'village'], [53950, 54500, 'village'], [56700, 57900, 'low'], [58600, 59909, 'village']];
export const VILLAGES = ZONES.map(z => [z[0], z[1]]);
export const BALD = [];
export const OWNWALL = true;
export const PACE = 13.5;
export const AGAINST = 3;
export const QUIET = [[2850, 3350], [3650, 5850], [33900, 39800], [50900, 53800]];
export const NAMES = ['瑞芳', '水湳洞', '南雅', '鼻頭', '龍洞', '和美', '澳底', '貢寮', '福隆', '卯澳', '馬崗', '萊萊', '石城', '大里', '大溪', '北關', '梗枋', '外澳', '頭城', '宜蘭', '基隆', '九份', '金瓜石', '雙溪', '礁溪', '海鮮', '活海產', '九孔', '石花凍', '漁港', '麵店', '早餐', '雜貨', '便利商店', '機車修理', '冰品', '釣具', '民宿', '咖啡', '鮮魚湯', '飛魚卵香腸', '花枝丸'];
export const SHIELDS = ['2'];
export const CLOSED = [];
export const SIGHTS = [
  { name: '陰陽海', s: 3060, side: '左', note: '濂洞灣的海水一半金黃、一半深藍' },
  { name: '十三層遺址', s: 3150, side: '右', note: '水湳洞山坡上層層疊起的選礦廠遺構' },
  { name: '南雅奇岩', s: 7180, side: '左', note: '褐黃紋理的風化砂岩' },
  { name: '鼻頭角', s: 8950, side: '左', note: '伸進藍色海水的岬角' },
  { name: '北關', s: 52000, side: '左', note: '一片片斜插向海的單面山岩層' },
  { name: '龜山島', s: 49800, side: '左', note: '前方海上像一隻浮著的龜' },
];
export const DENSE = { 'c-n-shuinan': .35, 'c-n-nanya': .4, 'c-n-bitou': .3, 'c-n-longdong': .5, 'c-n-hemei': .6, 'c-n-aodi': .4, 'c-n-yanliao': .7, 'c-n-fulong': .6, 'c-n-maoao': .45, 'c-n-sandiao': .2, 'c-n-laili': .25, 'c-n-shicheng': .45, 'c-n-dali': .55, 'c-n-daxi': .5, 'c-n-beiguan': .45, 'c-n-waiao': .35, 'c-n-toucheng': .4 };
export const OVER = {};
const low = { front: ['shrub', 'shrub', 'tree'], back: ['tree', 'mound'], low: ['grass', 'shrub', 'low'] }, lush = { front: ['tree', 'shrub', 'tree', 'bamboo'], back: ['tree', 'mound'], low: ['fern', 'grass', 'shrub'] }, bare = { front: ['shrub'], back: ['mound'], low: ['grass', 'low'] };
export const MIX = { 'c-n-shuinan': low, 'c-n-nanya': low, 'c-n-bitou': low, 'c-n-longdong': low, 'c-n-hemei': lush, 'c-n-aodi': lush, 'c-n-yanliao': lush, 'c-n-fulong': lush, 'c-n-maoao': low, 'c-n-sandiao': bare, 'c-n-laili': bare, 'c-n-shicheng': low, 'c-n-dali': lush, 'c-n-daxi': lush, 'c-n-beiguan': low, 'c-n-waiao': low, 'c-n-toucheng': low };
export const VSHOPS = ['活海產', '海景咖啡', '石花凍', '漁港小吃', '民宿', '釣具行', '衝浪教學', '鮮魚湯', '冰品', '雜貨'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const HEADING = '南下';
export const rail = (world, s, side) => side > 0 ? null : s > 2450 && s < 3450 ? 'posts' : coast(s).dist < 160 ? 'rail' : null;
export const deck = s => s > 22900 && s < 23200 ? 'rail' : null;
