export const FILL = true;
export const GORGE = [1e9, 1e9];
export const inGorge = () => false;
export const DATA = { json: 'south/south.json', bin: 'south/south.bin', relief: 'south/relief_south.bin' };
export const META = { key: 'south.', title: 'F1 南橫公路大賽', sub: '玉井到池上 167 公里；遊戲路線，不是行車導航；梅山口到向陽實際有管制時段與封閉日', fullName: '全程 玉井 → 池上', fullKm: '167 km', endName: '池上' };
export const BLURB = ['芒果之鄉出發，丘陵果園', '楠梓仙溪山路，紫色甲仙大橋在前', '翻嶺到荖濃', '荖濃溪寬河床與寶來溫泉', '高橋連發，進入布農族山村', '明隧道與窄路爬升', '穿過中之關到天池', '雲霧針葉林，直上全台最高公路隧道', '灰白崩壁下的急降', '松林髮夾彎長下坡', '利稻台地與霧鹿長隧道', '天龍吊橋與新武呂溪峽谷', '出峽谷，跨初來橋進縱谷'];
export const REGIONS = [[0, 'c-mango', '玉井丘陵'], [5, 'c-badland', '南化惡地'], [12.3, 'c-bamboo', '楠梓仙溪'], [21.2, 'c-jiaxian', '甲仙'], [22.8, 'c-ridge', '甲仙-荖濃'], [36, 'c-laonong', '荖濃溪'], [53, 'c-taoyuan', '桃源-梅山'], [68, 'c-meishan', '梅山口-禮觀'], [86, 'c-conifer', '中之關-天池'], [100, 'c-yakou', '埡口'], [110.6, 'c-shade', '向陽'], [116, 'c-pine', '向陽-摩天'], [129, 'c-wulu', '利稻-霧鹿'], [143, 'c-xinwu', '新武呂溪'], [161, 'c-rift', '池上縱谷']];
export const DAY = [[0, .08], [60, .18], [104, .26], [140, .42], [167.4, .6]];
export const FOG = [[0, 400, 30000], [60, 300, 24000], [88, 140, 13000], [101, 70, 9500], [109, 90, 11000], [122, 200, 19000], [145, 300, 26000], [168, 400, 30000]];
export const ZONES = [[120, 1500, 'hualien'], [1500, 9400, 'farm'], [9400, 9900, 'low'], [9900, 21600, 'farm'], [21620, 23000, 'pinglin'], [35900, 36500, 'village'], [41700, 42280, 's-town'], [52850, 53300, 'village'], [132000, 132200, 'low'], [161900, 166200, 'farm'], [166200, 166700, 'low'], [167000, 167200, 's-town']];
export const NAMES = ['玉井', '南化', '甲仙', '寶來', '荖濃', '桃源', '勤和', '梅山口', '禮觀', '中之關', '天池', '埡口', '向陽', '摩天', '利稻', '霧鹿', '天龍吊橋', '新武', '初來', '池上', '大關山隧道', '埡口 2722m', '甲仙大橋', '梅山遊客中心', '向陽森林遊樂區', '池上飯包文化故事館', '長青祠', '天龍飯店', '拉法阿勒吊橋', '白雲寺', '池上車站', '南橫公路', '勤和橋', '埡口山莊'];
export const SHIELDS = ['20', '27', '9'];
export const CLOSED = [];
export const SIGHTS = [
  { name: '玉井市區', s: 300, side: '左', note: '芒果之鄉街屋與果園' },
  { name: '甲仙大橋', s: 21365, side: '左', note: '紫色多連拱鋼橋與芋頭雕塑' },
  { name: '白雲寺', s: 28945, side: '右', note: '山腰寺廟' },
  { name: '寶來溫泉區', s: 41870, side: '右', note: '河谷溫泉聚落' },
  { name: '勤和橋', s: 54780, side: '右', note: '兩跨梁橋' },
  { name: '拉法阿勒吊橋', s: 60340, side: '左', note: '彩繪白橋塔的木板吊橋' },
  { name: '梅山遊客中心', s: 68690, side: '左', note: '石砌外牆灰瓦山形屋頂' },
  { name: '119K 岩壁', s: 77410, side: '右', note: '貼著岩壁的窄路' },
  { name: '長青祠', s: 93150, side: '右', note: '紅柱黃瓦，常起霧' },
  { name: '大關山隧道・埡口', s: 104145, side: '左', note: '全台最高的公路隧道' },
  { name: '埡口雲海', s: 106200, side: '右', note: '雲海與崩壁' },
  { name: '向陽森林遊樂區', s: 111840, side: '左', note: '松杉夾道的入口' },
  { name: '利稻台地', s: 132925, side: '右', note: '格子菜園與山村' },
  { name: '霧鹿峽谷', s: 141065, side: '左', note: '灰褐岩壁與青綠溪水' },
  { name: '天龍吊橋', s: 142670, side: '左', note: '白橋塔紅鋼索跨峽谷' },
  { name: '新武呂溪', s: 154375, side: '左', note: '寬闊灰白礫石河床' },
  { name: '初來橋', s: 161390, side: '左', note: '出峽谷進花東縱谷' },
  { name: '池上稻田・飯包館', s: 167150, side: '右', note: '稻田、藍色舊車廂、木造車站' },
];
export const SUSPENSION = [{ s: 60340, side: -1, e0: 13, e1: 105, deck: -1, deep: 26, tower: '#f4f2ec', cable: '#e8e6e0', paint: '#c4302a', name: '拉法阿勒吊橋' }, { s: 142670, side: -1, e0: 30, e1: 132, deck: -6, deep: 48, tower: '#f4f2ec', cable: '#c4201c', paint: null, name: '天龍吊橋' }];
export const UNSURE = { templeRoof: '#b8321f', templeWall: '#b83a2a', lodgeWood: '#4a3426', portal: '#8a3f30', lidao: { s: 132925, side: 1, e: 238, r: 170 }, mango: [[300, 5200, .8], [5200, 12000, .35]], stationWood: '#8a5e38' };
export const rail = (world, s, side) => {
  const T = world.T, out = T.valley?.(s) === side, farm = (world.townAt?.(s) ?? 'farm') === 'farm';
  if (!farm) return null;
  if (s > 68000 && s < 101000 && out) return 'marble';
  if (s > 104900 && s < 110500) return out ? 'rail' : null;
  if (s > 128000 && s < 130500 && out) return 'open';
  if (s > 154600 && s < 155000 && out) return 'rail';
  if (s > 161000 && s < 166200) return 'parapet';
  return null;
};
export const OWNWALL = true;
export const PLAIN = s => s > 68400 && s < 103900;
export const DENSE = { 'c-mango': .55, 'c-badland': .8, 'c-bamboo': 1, 'c-jiaxian': .6, 'c-ridge': 1, 'c-laonong': .75, 'c-taoyuan': .95, 'c-meishan': .85, 'c-conifer': .6, 'c-yakou': .35, 'c-shade': 1, 'c-pine': .7, 'c-wulu': .75, 'c-xinwu': .65, 'c-rift': .25 };
export const OVER = { 'c-bamboo': .4, 'c-ridge': .45, 'c-taoyuan': .35, 'c-meishan': .3, 'c-conifer': .1, 'c-shade': .55, 'c-pine': .2, 'c-wulu': .15 };
export const MIX = {
  'c-mango': { front: ['betel', 'banana', 'tree', 'shrub', 'bamboo'], back: ['tree', 'betel', 'mound'], low: ['low', 'grass', 'grass', 'shrub'] },
  'c-badland': { front: ['bamboo', 'bamboo', 'tree', 'shrub', 'dead'], back: ['bamboo', 'tree', 'mound'], low: ['grass', 'grass', 'low'] },
  'c-bamboo': { front: ['bamboo', 'bamboo', 'canopy', 'tree', 'banana', 'betel', 'treefern'], back: ['bamboo', 'tree', 'tree', 'mound'], low: ['low', 'fern', 'grass', 'shrub'] },
  'c-jiaxian': { front: ['betel', 'tree', 'banana', 'bamboo', 'shrub'], back: ['tree', 'bamboo', 'mound'], low: ['low', 'grass', 'shrub'] },
  'c-ridge': { front: ['tree', 'canopy', 'bamboo', 'treefern', 'banana', 'shrub'], back: ['tree', 'tree', 'bamboo', 'mound'], low: ['fern', 'low', 'grass', 'shrub'] },
  'c-laonong': { front: ['tree', 'canopy', 'bamboo', 'shrub', 'banana', 'betel'], back: ['tree', 'mound', 'bamboo'], low: ['grass', 'grass', 'low', 'shrub'] },
  'c-taoyuan': { front: ['tree', 'canopy', 'canopy', 'treefern', 'shrub', 'banana'], back: ['tree', 'tree', 'mound'], low: ['fern', 'low', 'grass', 'shrub'] },
  'c-meishan': { front: ['tree', 'canopy', 'treefern', 'shrub', 'grass'], back: ['tree', 'tree', 'mound'], low: ['grass', 'grass', 'fern', 'shrub'] },
  'c-conifer': { front: ['shrub', 'shrub', 'tree', 'dead'], back: ['mound', 'shrub'], low: ['grass', 'grass', 'fern', 'low'] },
  'c-yakou': { front: ['shrub', 'shrub', 'dead'], back: ['mound', 'shrub'], low: ['grass', 'grass', 'grass', 'low'] },
  'c-shade': { front: ['tree', 'canopy', 'canopy', 'treefern', 'shrub'], back: ['tree', 'tree', 'mound'], low: ['fern', 'fern', 'grass', 'shrub'] },
  'c-pine': { front: ['shrub', 'tree', 'shrub'], back: ['mound', 'tree'], low: ['grass', 'grass', 'fern', 'low'] },
  'c-wulu': { front: ['tree', 'shrub', 'shrub', 'treefern'], back: ['tree', 'mound', 'mound'], low: ['grass', 'low', 'fern', 'shrub'] },
  'c-xinwu': { front: ['tree', 'shrub', 'betel', 'banana'], back: ['tree', 'mound'], low: ['grass', 'grass', 'low', 'shrub'] },
  'c-rift': { front: ['betel', 'tree', 'shrub', 'banana'], back: ['betel', 'mound'], low: ['low', 'grass', 'grass'] },
};
export const VSHOPS = ['芒果冰', '愛文芒果', '芋頭冰', '芋頭餅', '溫泉旅館', '山莊民宿', '高山茶行', '池上便當', '自助便當', '機車修理', '中西藥局', '原味咖啡', '山產小吃', '百貨商場', '水電行', '烤香腸'];
