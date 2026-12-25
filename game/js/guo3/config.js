export const DATA = { json: 'guo3/guo3.json', bin: 'guo3/guo3.bin', relief: 'guo3/relief_guo3.bin' };
export const META = { key: 'guo3.', title: '國道三號 南段', sub: '關廟到大鵬灣 74 公里，月世界、高屏溪斜張橋、屏東平原；遊戲路線，不是行車導航', fullName: '全程 關廟 → 大鵬灣', fullKm: '74 km', endName: '大鵬灣', counties: [[0, '臺南市'], [8200, '高雄市'], [30300, '屏東縣']] };
export const ROADNAME = '國道3號', HEADING = '南下';
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const SLOPE = () => false;
export const OWNWALL = false;
export const WARM = [60, 1100, 13000, 21300, 24000, 28400, 31000, 45000, 66000];
export const BLURB = ['穿過淺山與月世界泥岩惡地，再鑽進中寮隧道', '燕巢果園之後，紅色鋼索的高屏溪斜張橋', '檳榔、香蕉、蓮霧和魚塭的屏東平原，直到大鵬灣'];
export const REGIONS = [[0, 'g3-hill', '關廟'], [9, 'g3-moon', '田寮'], [20.5, 'g3-hill', '中寮'], [23.4, 'g3-farm', '燕巢'], [31.6, 'g3-plain', '九如'], [39, 'g3-plain', '屏東'], [48, 'g3-plain', '麟洛'], [57, 'g3-plain', '竹田'], [66, 'g3-plain', '南州'], [71, 'g3-plain', '大鵬灣']];
export const DAY = [[0, .3], [40, .36], [75, .46]];
export const FOG = [[0, 700, 30000], [28, 900, 42000], [75, 900, 42000]];
export const ZONES = [[-10, -5, 'farm']];
export const NAMES = ['國道三號', '福爾摩沙高速公路', '關廟', '田寮', '月世界', '中寮隧道', '燕巢', '九如', '高屏溪斜張橋', '屏東', '長治', '麟洛', '竹田', '南州', '林邊', '大鵬灣'];
export const SHIELDS = ['3'];
export const CLOSED = [];
export const DENSE = { 'g3-hill': .75, 'g3-moon': .12, 'g3-farm': .25, 'g3-plain': .08 };
export const OVER = {};
const HILL = { front: ['tree', 'bamboo', 'canopy', 'shrub'], back: ['tree', 'mound', 'bamboo'], low: ['grass', 'fern', 'low'] };
export const MIX = { 'g3-hill': HILL, 'g3-moon': { front: ['bamboo', 'shrub'], back: ['bamboo', 'mound'], low: ['grass', 'low', 'low'] }, 'g3-farm': { front: ['tree', 'shrub'], back: ['tree', 'mound'], low: ['grass', 'low'] }, 'g3-plain': { front: ['shrub', 'tree'], back: ['tree'], low: ['grass', 'grass', 'low'] } };
export const VSHOPS = ['關廟麵', '燕巢芭樂', '旗山香蕉', '屏東肉圓', '萬巒豬腳', '黑珍珠蓮霧'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const VILLAGES = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const TRAFFIC = [['sedan', .38], ['suv', .22], ['van', .12], ['truck', .19], ['bus', .09]];
export const CARS = 20, GAP = 80, LIT = true, MOUND = true, PACE = 26.5, SPREAD = 4, HEAVY = 25, PLAN = { from: 0, to: 72600, every: 600, ahead: 800, v: 28, groups: [
  [[2, 0, 'truck', 24.5], [2, 90, 'truck', 24.5], [2, 180, 'truck', 24.5], [0, 60, 0, 30]],
  [[0, 0, 0, 27.5], [2, 6, 0, 27.5], [1, 140, 0, 28]],
  [[1, 60, 0, 28.5]],
  [[2, 0, 'truck', 24.5], [2, 130, 'bus', 25], [0, 190, 0, 30]],
  [[0, 0, 0, 29], [1, 95, 0, 28], [2, 190, 'van', 26]],
  [[1, 0, 0, 28], [2, 100, 'bus', 26], [2, 220, 'truck', 26]],
] };
export const deck = (s, side) => s > 28500 && side > 0 ? 'deck' : null;
export const rail = (world, s, side) => side < 0 ? 'parapet' : 'rail';
export const BRIDGE = { from: 28500, pylon: 28720, to: 29060 };
export const ICS = [[12085, '田寮', 'Tianliao'], [25330, '燕巢系統', 'Yanchao JCT'], [33220, '九如', 'Jiuru'], [38330, '屏東', 'Pingtung'], [42590, '長治', 'Changzhi'], [48440, '麟洛', 'Linluo'], [57720, '竹田系統', 'Zhutian JCT'], [63515, '崁頂', 'Kanding'], [67375, '南州', 'Nanzhou'], [72120, '林邊', 'Linbian'], [73670, '大鵬灣', 'Dapeng Bay']];
export const SERVICE = 6690;
export const OVERPASS = [[1082, 93], [6200, 91], [7223, 90], [16494, 111], [25784, 91], [26452, 77], [27973, 65], [35880, 129], [58270, 121]];
export const RIVERS = [[12900, '二仁溪', 70], [29200, '高屏溪', 560], [35900, '武洛溪', 60], [50910, '隘寮溪', 460], [58200, '東港溪', 130], [65380, '溪州溪', 90]];
export const NOISEWALL = [[200, 1000], [39000, 40600], [42100, 43300], [47900, 49100], [70900, 71900]];
export const NOPIER = [28500, 29060];
export const SIGHTS = [
  { name: '關廟', s: 100, side: '前', note: '國道三號南下起跑，淺山果園' },
  { name: '月世界泥岩惡地', s: 10400, side: '前', note: '田寮一帶寸草難生的灰白泥岩山脊' },
  { name: '中寮隧道', s: 21380, side: '前', note: '1.8 公里隧道' },
  { name: '燕巢果園', s: 24800, side: '右', note: '套袋的芭樂園' },
  { name: '高屏溪斜張橋', s: 28600, side: '前', note: '單塔 A 字形橋塔高 183.5 公尺，紅色鋼索，橋長 2,617 公尺' },
  { name: '屏東平原', s: 33400, side: '前', note: '稻田、香蕉與檳榔，遠方是大武山脈' },
  { name: '隘寮溪橋', s: 50700, side: '前', note: '寬闊的礫石河床' },
];
export const FREEWAY = { pace: 1.07, quick: [81.5, 84.5, 82], stage: [83.5, 85.5, 83], span: [4, 3, 2], launch: [0.97, 1, 1.02] };
