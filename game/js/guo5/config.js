export const DATA = { json: 'guo5/guo5.json', bin: 'guo5/guo5.bin', relief: 'guo5/relief_guo5.bin' };
export const META = { key: 'guo5.', title: '國道五號', sub: '南港到蘇澳 55 公里，穿過 12.9 公里雪山隧道；遊戲路線，不是行車導航', fullName: '全程 南港 → 蘇澳', fullKm: '55 km', endName: '蘇澳', counties: [[0, '臺北市'], [3300, '新北市'], [26150, '宜蘭縣']] };
export const ROADNAME = '國道5號', HEADING = '南下';
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const SLOPE = () => false;
export const OWNWALL = false;
export const WARM = [60, 1100, 6000, 16150, 29000, 29400, 33000, 39000];
export const BLURB = ['高架與隧道，鑽進石碇坪林的青山', '12.9 公里雪山隧道，衝出洞口就是蘭陽平原', '稻田上的高架直線，一路到蘇澳'];
export const REGIONS = [[0, 'g5-nangang', '南港'], [1.2, 'g5-shiding', '石碇'], [10, 'g5-pinglin', '坪林'], [29.1, 'lanyang', '頭城'], [35, 'lanyang', '礁溪'], [38.6, 'lanyang', '宜蘭'], [45, 'lanyang', '羅東'], [52, 'lanyang', '蘇澳']];
export const DAY = [[0, .3], [30, .36], [56, .42]];
export const FOG = [[0, 500, 26000], [15, 500, 24000], [28.5, 600, 30000], [29.4, 1500, 75000], [56, 1500, 75000]];
export const ZONES = [[-10, -5, 'farm']];
export const NAMES = ['國道五號', '蔣渭水高速公路', '南港', '石碇', '坪林', '頭城', '礁溪', '宜蘭', '羅東', '蘇澳', '雪山隧道', '龜山島'];
export const SHIELDS = ['5'];
export const CLOSED = [];
export const DENSE = { 'g5-nangang': .8, 'g5-shiding': .95, 'g5-pinglin': .95, lanyang: .12 };
export const OVER = {};
const HILL = { front: ['tree', 'canopy', 'bamboo', 'treefern', 'shrub'], back: ['tree', 'canopy', 'mound'], low: ['grass', 'fern', 'low'] };
export const MIX = { 'g5-nangang': HILL, 'g5-shiding': HILL, 'g5-pinglin': HILL, lanyang: { front: ['shrub', 'tree'], back: ['mound', 'tree'], low: ['grass', 'grass', 'low'] } };
export const VSHOPS = ['包種茶', '鴨賞', '牛舌餅', '三星蔥', '溫泉'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const VILLAGES = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const TRAFFIC = [['sedan', .5], ['suv', .28], ['van', .14], ['bus', .08]];
export const CARS = 20, GAP = 75, LIT = true, MOUND = true, PLAN = { from: 16260, to: 28700, every: 1200, ahead: 820, v: 28, group: [[0, 0], [1, 75], [0, 150], [1, 225], [0, 300]] };
export const deck = (s, side) => s > 29200 && side > 0 ? 'deck' : null;
export const PACE = 27;
export const rail = (world, s, side) => side < 0 ? 'parapet' : 'rail';
export const SIGHTS = [
  { name: '南港系統交流道', s: 100, side: '前', note: '國道三號匝道上起跑，匯入國道五號' },
  { name: '石碇隧道', s: 1185, side: '前', note: '3.2 公里隧道' },
  { name: '石碇高架橋', s: 5700, side: '前', note: '高架橋跨過翠綠山谷' },
  { name: '彭山隧道', s: 10440, side: '前', note: '3.8 公里隧道' },
  { name: '坪林交流道', s: 15355, side: '前', note: '北勢溪谷與茶鄉山林' },
  { name: '雪山隧道', s: 16200, side: '前', note: '12.9 公里，內壁有原住民族服飾圖紋，每 350 公尺一座人行聯絡道' },
  { name: '蔣渭水紀念碑', s: 29200, side: '右', note: '雪山隧道頭城端' },
  { name: '蘭陽平原', s: 29600, side: '左', note: '出洞口的稻田、農舍與太平洋' },
  { name: '龜山島', s: 30000, side: '左', note: '左側外海約 16 公里，正東方' },
  { name: '宜蘭平原高架橋', s: 34000, side: '左', note: '稻田與水田上的長直高架' },
  { name: '蘭陽溪橋', s: 44240, side: '前', note: '宜蘭最大的河，寬闊的礫石河床' },
  { name: '宜蘭', s: 39500, side: '右', note: '宜蘭市街在右側' },
  { name: '羅東', s: 47500, side: '右', note: '羅東市街在右側' },
  { name: '蘇澳', s: 55300, side: '前', note: '終點，蘇澳交流道' },
];
export const FREEWAY = { pace: 1.07, quick: [94.5, 101.5, 105], stage: [92.5, 98.5, 102], span: [4, 3, 2], launch: [1.13, 1.11, 1.16] };
