export const DATA = { json: 'guo3c/guo3c.json', bin: 'guo3c/guo3c.bin', relief: 'guo3c/relief_guo3c.bin' };
export const META = { key: 'guo3c.', title: '國道三號 中段', sub: '後龍到龍井 54 公里，海邊風機、火炎山、大甲溪、遠望台中港；遊戲路線，不是行車導航', fullName: '全程 後龍 → 龍井', fullKm: '54 km', endName: '龍井', counties: [[0, '苗栗縣'], [29000, '臺中市']] };
export const ROADNAME = '國道3號', HEADING = '南下';
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const SLOPE = () => false;
export const OWNWALL = false;
export const WARM = [60, 1400, 9000, 17000, 24000, 31500, 36300, 44000, 49000];
export const BLURB = ['海邊的風機列，右手邊是台灣海峽', '大安溪長橋，左手邊是火炎山的礫石崖壁', '大甲溪與台地下坡，遠望台中港的紅白煙囪'];
export const REGIONS = [[0, 'g3c-farm', '後龍'], [10, 'g3c-hill', '通霄'], [22, 'g3c-farm', '苑裡'], [34, 'g3c-farm', '大甲'], [44, 'g3c-hill', '清水'], [49, 'g3c-farm', '龍井']];
export const DAY = [[0, .3], [36, .55], [45, .84], [55, .9]];
export const FOG = [[0, 900, 30000], [55, 900, 30000]];
export const ZONES = [[-10, -5, 'farm']];
export const NAMES = ['國道三號', '福爾摩沙高速公路', '後龍', '通霄', '苑裡', '大甲', '清水', '沙鹿', '龍井', '火炎山', '台中港'];
export const SHIELDS = ['3'];
export const CLOSED = [];
export const DENSE = { 'g3c-hill': .8, 'g3c-farm': .3 };
export const OVER = {};
const HILL = { front: ['tree', 'bamboo', 'canopy', 'shrub'], back: ['tree', 'mound', 'bamboo'], low: ['grass', 'fern', 'low'] };
export const MIX = { 'g3c-hill': HILL, 'g3c-farm': { front: ['shrub', 'tree', 'bamboo'], back: ['tree'], low: ['grass', 'low'] } };
export const VSHOPS = ['大甲芋頭酥', '清水米糕', '通霄麵線', '苑裡藺草帽', '彰化肉圓', '草屯碗粿'];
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
export const CARS = 20, GAP = 80, LIT = true, MOUND = true, PACE = 26.5, SPREAD = 4, HEAVY = 25, PLAN = { from: 0, to: 55000, every: 600, ahead: 800, v: 28, groups: [
  [[2, 0, 'truck', 24.5], [2, 90, 'truck', 24.5], [2, 180, 'truck', 24.5], [0, 60, 0, 30]],
  [[0, 0, 0, 27.5], [2, 6, 0, 27.5], [1, 140, 0, 28]],
  [[1, 60, 0, 28.5]],
  [[2, 0, 'truck', 24], [1, 120, 'van', 26.5], [0, 170, 0, 30]],
  [[0, 0, 0, 29], [1, 95, 0, 28], [2, 190, 'van', 26]],
  [[2, 0, 0, 27], [1, 130, 'bus', 27.5], [2, 220, 'truck', 25]],
] };
export const deck = (s, side) => side > 0 && (s > 31230 && s < 34960 || s > 38790 && s < 41845) ? 'rail' : null;
export const rail = (world, s, side) => side < 0 ? 'parapet' : 'rail';
export const BRIDGE = { from: -2, to: -1 };
export const ICS = [[1350, "後龍", "Houlong"], [15470, "通霄", "Tongxiao"], [28600, "苑裡", "Yuanli"], [36100, "大甲", "Dajia"], [40800, "中港系統", "Zhonggang JCT"], [47900, "沙鹿", "Shalu"], [54600, "龍井", "Longjing"]];
export const SERVICE = 44100;
export const OVERPASS = [[14674, 90], [17800, 90], [20064, 91], [20855, 92], [23112, 90], [28900, 80], [37918, 70], [45859, 74], [46461, 107], [49740, 78], [54200, 80]];
export const RIVERS = [[805, '後龍溪', 420], [7601, '西湖溪', 120], [25136, '苑裡溪', 50], [32241, '大安溪', 650], [39859, '大甲溪', 700]];
export const NOISEWALL = [];
export const NOPIER = [-2, -1];
export const SIGHTS = [
  { name: '海邊風機', s: 4000, side: '右', note: '海邊一整排風力發電機' },
  { name: '大安溪', s: 31300, side: '前', note: '寬闊的礫石河床' },
  { name: '火炎山', s: 32000, side: '左', note: '大安溪南岸的紅褐色礫石崖壁' },
  { name: '大甲溪', s: 39100, side: '前', note: '寬闊的礫石河床' },
  { name: '台中港', s: 46500, side: '右', note: '台地下方的港口與紅白大煙囪' },
];
export const FREEWAY = { pace: 1.07, quick: [83, 86, 81], stage: [86.5, 86.5, 85], span: [4, 3, 2], launch: [0.97, 1, 1.02] };
