export const DATA = { json: 'guo10/guo10.json', bin: 'guo10/guo10.bin', relief: 'guo10/relief_guo10.bin' };
export const META = { key: 'guo10.', title: '國道十號', sub: '左營到旗山 34 公里，半屏山、燕巢泥岩惡地、旗尾山；遊戲路線，不是行車導航', fullName: '全程 左營 → 旗山', fullKm: '34 km', endName: '旗山', counties: [[0, '高雄市'], [23950, '屏東縣'], [29800, '高雄市']] };
export const ROADNAME = '國道10號', HEADING = '東向';
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const SLOPE = () => false;
export const OWNWALL = false;
export const WARM = [60, 1900, 6000, 12800, 17000, 19600, 25000, 31000];
export const BLURB = ['左邊半屏山、右邊高樓，從左營上高架往東', '燕巢的灰白泥岩與芭樂園，山丘上一座大摩天輪', '過里港看旗山溪，蕉園盡頭就是旗尾山'];
export const REGIONS = [[0, 'g10-city', '左營'], [2, 'g10-city', '仁武'], [8.1, 'g10-hill', '大社'], [12.2, 'g10-farm', '燕巢'], [20.2, 'g10-hill', '嶺口'], [24, 'g10-farm', '里港'], [29.8, 'g10-farm', '旗山']];
export const DAY = [[0, .3], [34, .42]];
export const FOG = [[0, 900, 40000], [34, 900, 45000]];
export const ZONES = [[-10, -5, 'farm']];
export const NAMES = ['國道十號', '高雄支線', '左營', '鼎金系統', '仁武', '燕巢', '燕巢系統', '嶺口', '里港', '旗山', '旗山端', '半屏山', '月世界', '旗尾山', '旗山溪', '中山高速公路', '福爾摩沙高速公路', '屏東縣', '高雄市'];
export const SHIELDS = ['10'];
export const CLOSED = [];
export const DENSE = { 'g10-city': .08, 'g10-hill': .6, 'g10-farm': .2 };
export const OVER = {};
const HILL = { front: ['tree', 'bamboo', 'canopy', 'shrub'], back: ['tree', 'mound', 'bamboo'], low: ['grass', 'fern', 'low'] };
export const MIX = { 'g10-city': { front: ['shrub', 'tree'], back: ['tree'], low: ['grass', 'low'] }, 'g10-hill': HILL, 'g10-farm': { front: ['shrub', 'tree', 'bamboo'], back: ['tree'], low: ['grass', 'low'] } };
export const VSHOPS = ['燕巢芭樂', '旗山香蕉', '美濃粄條', '里港餛飩'];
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
export const HEAVYOUT = true, KEEPOUT = true, CARS = 20, GAP = 80, LIT = true, MOUND = true, PACE = 26.5, SPREAD = 4, HEAVY = 25, PLAN = { from: 2400, to: 32600, every: 600, ahead: 800, v: 28, groups: [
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
export const ICS = [[1505, "鼎金系統", "Dingjin JCT", "1"], [5720, "仁武", "Renwu", "6"], [12800, "燕巢", "Yanchao", "13"], [19320, "燕巢系統", "Yanchao JCT", "19"], [22520, "嶺口", "Lingkou", "22"], [25005, "里港", "Ligang", "25"], [33560, "旗山端", "Qishan", "33"]];
export const SERVICE = -1000;
export const OVERPASS = [[14838, 128], [21311, 88]];
export const RIVERS = [[1210, '愛河', 40], [12341, '典寶溪', 50], [24129, '旗山溪', 420], [32670, '美濃溪', 90]];
export const NOISEWALL = [[420, 1050], [2300, 3600], [4300, 5400]];
export const NOPIER = [-2, -1];
export const SIGHTS = [
  { name: '半屏山', s: 100, side: '左', note: '被採石削成屏風狀的石灰岩山' },
  { name: '鼎金系統', s: 1700, side: '前', note: '高架跨過國道一號' },
  { name: '義大摩天輪', s: 13800, side: '右', note: '山丘上的大摩天輪' },
  { name: '燕巢泥岩惡地', s: 16500, side: '左', note: '寸草難生的灰白泥岩山脊' },
  { name: '燕巢系統', s: 19300, side: '前', note: '高架跨過國道三號' },
  { name: '旗山溪橋', s: 23800, side: '前', note: '寬闊的礫石河床' },
  { name: '旗尾山', s: 30500, side: '前', note: '旗山鎮北邊的尖山，山下是蕉園' },
];
export const FREEWAY = { pace: 1.07, quick: [83, 86, 81], stage: [86.5, 86.5, 85], span: [4, 3, 2], launch: [0.97, 1, 1.02] };
