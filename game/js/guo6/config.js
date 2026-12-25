export const DATA = { json: 'guo6/guo6.json', bin: 'guo6/guo6.bin', relief: 'guo6/relief_guo6.bin' };
export const META = { key: 'guo6.', title: '國道六號', sub: '霧峰到埔里 31 公里，烏溪高架、九九峰尖峰、三座隧道、埔里盆地；遊戲路線，不是行車導航', fullName: '全程 霧峰 → 埔里', fullKm: '31 km', endName: '埔里', counties: [[0, '臺中市'], [4150, '南投縣']] };
export const ROADNAME = '國道6號', HEADING = '東向';
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const SLOPE = () => false;
export const OWNWALL = false;
export const WARM = [2600, 8000, 12800, 17000, 20500, 23300, 27000, 29000];
export const BLURB = ['左手邊九九峰一整排尖峰，右邊是烏溪河谷', '國姓的山谷高架與三座隧道，衝出洞口是埔里盆地'];
export const REGIONS = [[0, 'g6-farm', '霧峰'], [4.3, 'g6-hill', '草屯'], [16.5, 'g6-hill', '國姓'], [28.4, 'g6-farm', '埔里']];
export const DAY = [[0, .22], [17, .4], [33, .62]];
export const FOG = [[0, 2500, 60000], [33, 2500, 60000]];
export const ZONES = [[-10, -5, 'farm']];
export const NAMES = ['國道六號', '水沙連高速公路', '霧峰', '舊正', '東草屯', '國姓', '北山', '愛蘭', '埔里', '九九峰', '烏溪', '國姓隧道', '埔里隧道'];
export const SHIELDS = ['6'];
export const CLOSED = [];
export const DENSE = { 'g6-hill': .95, 'g6-farm': .3 };
export const OVER = {};
const HILL = { front: ['tree', 'bamboo', 'canopy', 'shrub'], back: ['tree', 'mound', 'bamboo'], low: ['grass', 'fern', 'low'] };
export const MIX = { 'g6-hill': HILL, 'g6-farm': { front: ['shrub', 'tree', 'bamboo'], back: ['tree'], low: ['grass', 'low'] } };
export const VSHOPS = ['埔里米粉', '紹興香腸', '茭白筍', '國姓咖啡'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const VILLAGES = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const TRAFFIC = [['sedan', .38], ['suv', .22], ['van', .12], ['truck', .17], ['bus', .07]];
export const HEAVYOUT = true, CARS = 20, GAP = 80, LIT = true, MOUND = true, PACE = 26.5, SPREAD = 4, HEAVY = 25, PLAN = { from: 2400, to: 33000, every: 600, ahead: 800, v: 28, groups: [
  [[1, 0, 'truck', 25], [1, 130, 'truck', 25], [1, 260, 'truck', 25]],
  [[0, 0, 0, 28], [1, 150, 0, 28], [0, 300, 0, 28]],
  [[1, 60, 0, 28.5]],
  [[1, 0, 'truck', 25], [0, 150, 'van', 28], [1, 300, 0, 28]],
  [[0, 0, 0, 28.5], [1, 140, 0, 28], [0, 280, 'van', 27.5]],
  [[1, 0, 'bus', 26], [0, 160, 0, 28], [1, 300, 'truck', 26]],
] };
export const deck = (s, side) => side > 0 ? 'rail' : null;
export const rail = (world, s, side) => side < 0 ? 'parapet' : 'rail';
export const BRIDGE = { from: -2, to: -1 };
export const ICS = [[4645, "東草屯", "East Caotun"], [16880, "國姓", "Guoxing"], [24805, "北山", "Beishan"], [29200, "愛蘭", "Ailan"], [33250, "埔里", "Puli"]];
export const SERVICE = 6565;
export const OVERPASS = [];
export const RIVERS = [[3456, '烏溪', 300], [23853, '北坑溪', 60], [28834, '南港溪', 90]];
export const NOISEWALL = [[29550, 30150], [31600, 32100]];
export const NOPIER = [-2, -1];
export const SIGHTS = [
  { name: '九九峰', s: 7000, side: '左', note: '一整排尖峰與沖蝕溝' },
  { name: '烏溪河谷', s: 9500, side: '右', note: '高架橋沿著寬闊的礫石河床' },
  { name: '國姓1號隧道', s: 17100, side: '前', note: '2.5 公里隧道' },
  { name: '國姓2號隧道', s: 24000, side: '前', note: '500 公尺隧道' },
  { name: '埔里隧道', s: 26900, side: '前', note: '1.3 公里隧道，出洞就是盆地' },
  { name: '埔里盆地', s: 28600, side: '前', note: '群山圍繞的盆地' },
];
export const FREEWAY = { pace: 1.07, quick: [83, 86, 81], stage: [86.5, 86.5, 85], span: [4, 3, 2], launch: [0.97, 1, 1.02] };
