export const GORGE = [163720, 180780];
export const inGorge = s => s > GORGE[0] && s < GORGE[1];
export const DATA = { json: 'central/central.json', bin: 'central/central.bin', relief: 'central/relief_central.bin' };
export const META = { key: 'central.', title: '中橫公路', sub: '181 公里；谷關到德基實際不開放一般車', fullName: '全程 東勢 → 太魯閣', fullKm: '181 km', endName: '太魯閣' };
export const BLURB = ['客庄果園，沿大甲溪入山', '峽谷初現，谷關溫泉', '臨37便道，水壩與崩塌地', '爬升到德基水庫', '水庫上游的高山果園', '梨山果園與松林', '針葉林、雲霧、連續彎', '關原雲海與髮夾彎，碧綠神木', '長下坡穿林', '隧道群，大理石現身', '九曲洞大理石峽谷', '燕子口、長春祠，太魯閣牌樓'];
export const REGIONS = [[0, 'c-hakka', '東勢-白冷'], [22, 'c-valley', '谷關峽谷'], [33.2, 'c-lin37', '臨37便道'], [60.3, 'c-deji', '德基水庫'], [79.5, 'c-lishan', '梨山'], [95.8, 'c-alpine', '合歡高山'], [123.5, 'c-descent', '碧綠-洛韶'], [147.9, 'c-upper', '洛韶-天祥'], [163.3, 'c-gorge', '太魯閣峽谷']];
export const DAY = [[0, .1], [60, .22], [100, .16], [125, .25], [163, .4], [181.3, .55]];
export const FOG = [[0, 400, 30000], [60, 300, 24000], [96, 150, 14000], [106, 60, 9000], [124, 150, 16000], [163, 300, 26000]];
export const ZONES = [[150, 2600, 'xindian'], [2600, 21600, 'farm'], [21900, 22500, 'pinglin'], ];
export const NAMES = ['東勢', '白冷', '谷關', '青山', '德基', '梨山', '碧綠溪', '大禹嶺', '碧綠神木', '洛韶', '天祥', '燕子口', '太魯閣', '關原', '長春祠', '慈母橋', '九曲洞', '合歡山', '靳珩橋', '天峰塔', '東西橫貫公路', '宜蘭', '花蓮', '台中', '梨山賓館', '谷關風景區', '松鶴', '馬鞍壩', '天輪壩', '佳陽', '慈恩', '新白楊', '西寶', '錐麓斷崖', '綠水', '溪畔', '布洛灣', '寧安橋', '砂卡礑', '福壽山', '德基水庫'];
export const SHIELDS = ['8', '11', '26'];
export const CLOSED = [[20340, 20420, 1], [79360, 79450, 1], [112890, 112945, -1], [123440, 123530, -1], [178560, 178660, 1]];
export const SIGHTS = [
  { name: '東勢客庄', s: 300, side: '左', note: '客家小鎮街屋' },
  { name: '馬鞍壩', s: 20380, side: '右', note: '閘門與淡青色水面' },
  { name: '谷關溫泉', s: 33190, side: '左', note: '溫泉旅館、紅吊橋、石拱門' },
  { name: '天輪壩', s: 34780, side: '左', note: '混凝土閘墩與白色洩水' },
  { name: '谷關水壩', s: 44915, side: '左', note: '深谷中的壩體' },
  { name: '德基水庫大壩', s: 60205, side: '左', note: '高拱壩' },
  { name: '佳陽果園', s: 66375, side: '左', note: '梯狀果園' },
  { name: '梨山賓館', s: 79415, side: '右', note: '紅柱黃瓦的宮殿式建築' },
  { name: '福壽山遠眺', s: 83960, side: '右', note: '蘋果園與杉林' },
  { name: '合歡山隧道・大禹嶺', s: 108055, side: '右', note: '高山隧道與開路紀念碑' },
  { name: '關原雲海', s: 113000, side: '右', note: '路下方的雲海' },
  { name: '關原加油站', s: 112915, side: '左', note: '全台最高的加油站' },
  { name: '碧綠神木', s: 123480, side: '左', note: '路旁巨大香杉' },
  { name: '天祥', s: 163420, side: '右', note: '峽谷裡的村落與天峰塔' },
  { name: '慈母橋', s: 166470, side: '右', note: '紅色吊索橋與大理石獅' },
  { name: '九曲洞', s: 168705, side: '左', note: '鑿壁岩廊，大理石流紋' },
  { name: '錐麓大斷崖', s: 169950, side: '右', note: '近垂直大理石壁' },
  { name: '燕子口', s: 171480, side: '右', note: '壺穴峭壁與鑿壁道路' },
  { name: '寧安橋', s: 176740, side: '右', note: '跨溪長橋' },
  { name: '長春祠', s: 178605, side: '右', note: '白牆橘瓦祠堂與瀑布' },
  { name: '太魯閣牌樓', s: 180800, side: '左', note: '紅柱琉璃瓦牌樓，終點' },
];
export const DENSE = { 'c-hakka': .5, 'c-valley': 1, 'c-lin37': .7, 'c-deji': .75, 'c-lishan': .45, 'c-alpine': .7, 'c-descent': 1, 'c-upper': .85, 'c-gorge': 0 };
export const OVER = { 'c-valley': .35, 'c-deji': .25, 'c-alpine': .1, 'c-descent': .5, 'c-upper': .4 };
export const MIX = {
  'c-hakka': { front: ['tree', 'bamboo', 'banana', 'shrub', 'betel'], back: ['tree', 'bamboo', 'mound'], low: ['low', 'grass', 'grass', 'shrub'] },
  'c-valley': { front: ['tree', 'canopy', 'shrub', 'bamboo', 'treefern'], back: ['tree', 'tree', 'mound'], low: ['low', 'grass', 'fern', 'shrub'] },
  'c-lin37': { front: ['tree', 'shrub', 'shrub', 'bamboo'], back: ['mound', 'tree', 'shrub'], low: ['grass', 'grass', 'low', 'shrub'] },
  'c-deji': { front: ['tree', 'shrub', 'shrub', 'dead'], back: ['mound', 'tree', 'tree'], low: ['grass', 'low', 'fern', 'shrub'] },
  'c-lishan': { front: ['shrub', 'tree', 'shrub'], back: ['mound', 'tree'], low: ['grass', 'grass', 'low', 'shrub'] },
  'c-alpine': { front: ['shrub', 'shrub', 'dead'], back: ['mound', 'shrub'], low: ['grass', 'grass', 'grass', 'low'] },
  'c-descent': { front: ['tree', 'canopy', 'treefern', 'shrub', 'dead'], back: ['tree', 'tree', 'mound'], low: ['fern', 'grass', 'low', 'shrub'] },
  'c-upper': { front: ['tree', 'shrub', 'treefern', 'canopy'], back: ['tree', 'mound', 'mound'], low: ['fern', 'low', 'grass', 'shrub'] },
};
export const VSHOPS = ['高山茶行', '溫泉旅館', '山莊民宿', '蜜蘋果', '水蜜桃', '牙醫診所', '中西藥局', '高冷蔬菜', '機車修理', '原味咖啡', '山產小吃', '百貨商場', '自助便當', '柴燒麵食', '水電行', '烤香腸'];
export const RESORT = [32950, 33950];
export const BASINS = [[20380, 16, 7, '馬鞍壩'], [34780, 14, 8, '天輪壩'], [44915, 14, 11, '谷關']];
export const LAKE = { from: 59700, to: 66800, dam: 130, y: T => T.roadY(60205) - 16 };
export const SHEDS = [[37900, 38020], [45560, 45640], [52000, 52090]];
export const SCREES = [[38030, 38200, 0], [42300, 42480, 0], [45650, 45760, 0], [52100, 52260, 0], [55400, 55520, 0], [116850, 116990, 0], [169860, 170080, 0]];
export const ORCHARDS = [[6000, 21000, .3], [63500, 69500, .6], [73500, 79100, .8], [80500, 89000, .75]];
export const WARM = [108600, 178200, 20400, 37800, 165000, 172000, 123500, 160300];
export const SPLITS = [[14400, '和合'], [39600, '馬陵'], [66400, '佳陽'], [88980, '合歡溪'], [112500, '關原'], [128535, '慈恩'], [137410, '新白楊'], [155720, '西寶']];
export const BUILT = [[32800, 33400]];
export const VILLAGES = [[107900, 108090], [66140, 66520], [79040, 79210], [79560, 79880]];
export const WALLS = [[105900, 106120, 'slope'], [106300, 106420, 'slope'], [79180, 79345, 'low'], [79560, 79760, 'stone']];
