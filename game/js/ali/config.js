export const DATA = { json: 'ali/ali.json', bin: 'ali/ali.bin', relief: 'ali/relief_ali.bin' };
export const META = { key: 'ali.', title: '阿里山公路', sub: '番路到塔塔加 76 公里；遊戲路線，不是行車導航', fullName: '全程 番路 → 塔塔加', fullKm: '76 km', endName: '塔塔加', counties: [[0, '嘉義縣'], [63200, '南投縣']] };
export const FILL = true;
export const SLOPE = s => s > 71900;
export const GORGE = [-2,-1];
export const WARM = [2700, 22800, 30300, 31200, 38790, 44420, 49500, 55800, 74900];
export const BLURB = ["過觸口橋，髮夾彎一路爬進霧裡","隙頂雲海與石棹茶園","深谷紅橋與山村","柳杉霧林急升兩千公尺","高山森林間的緩坡快速段","鐵杉松林直上玉山腳下"];
export const REGIONS = [[0,"c-a-chukou","番路-觸口"],[3.5,"c-a-bamboo","五彎仔-龍美"],[18,"c-a-tea","隙頂-石棹茶區"],[33,"c-a-valley","樂野-十字路"],[45,"c-a-cedar","柳杉霧林"],[55.5,"c-a-alishan","阿里山"],[63.5,"c-a-lulin","自忠-鹿林"],[72,"c-a-tataka","塔塔加"]];
export const DAY = [[0,0.08],[30,0.16],[55,0.24],[76,0.34]];
export const FOG = [[0,300,26000],[15,120,12000],[24,200,24000],[45,70,8000],[56,150,14000],[70,300,34000]];
export const ZONES = [[2300,2900,"puli"],[22820,23040,"pinglin"],[30900,31900,"pinglin"],[44440,44760,"village"],[55900,56200,"pinglin"]];
export const NAMES = ["二延平步道","觸口橋","芙谷峩橋","信義鄉","鹿林神木","龍隱寺","阿里山國家森林遊樂區","國家森林遊樂區","石山服務站","塔塔加遊客中心","↑ 阿里山","← 奮起湖","達邦 →","番路","觸口","公田","龍美","隙頂","石棹","奮起湖","樂野","十字路","二萬平","阿里山","自忠","鹿林","塔塔加","玉山","嘉義","中埔","達邦"];
export const SHIELDS = ["18"];
export const CLOSED = [];
export const SIGHTS = [
  {"name": "觸口橋與牛稠溪谷","s": 2705,"side": "右","note": "公路橋接白色護欄、旁有深色鋼索吊橋，綠底白字「觸口橋」牌，前方山壁常罩白霧"},
  {"name": "龍隱寺","s": 3335,"side": "左","note": "多層金黃琉璃瓦翹脊、紅柱廟宇，背後灰綠陡坡"},
  {"name": "地久橋","s": 3340,"side": "左","note": "細長吊橋跨霧中河谷，下方橘黃屋頂廟群"},
  {"name": "龍美路牌彎道","s": 17595,"side": "左","note": "綠底白字「龍美 Longmei」牌、路燈、雙黃線，兩側濃綠闊葉林起霧"},
  {"name": "隙頂雲海","s": 22840,"side": "左","note": "白色雲海填滿山谷，深綠山稜露在上方"},
  {"name": "隙頂茶園","s": 23020,"side": "左","note": "階梯狀深綠茶樹行、灰黑砌石駁坎，上方柳杉林，藍天下層層遠山"},
  {"name": "石棹茶區","s": 30165,"side": "右","note": "緩坡茶園（低矮圓弧綠籬狀行列），外觀未逐點查證"},
  {"name": "石棹街屋","s": 31080,"side": "左","note": "二至三層白灰街屋、紅黃招牌、綠底白字指向牌（阿里山、奮起湖、達邦），後方山坡茶園與民宅"},
  {"name": "芙谷峩橋","s": 38790,"side": "左","note": "鮮紅色鋼拱橋（紅吊桿、紅欄杆）跨深谷，遠處藍色山層"},
  {"name": "十字村","s": 44585,"side": "右","note": "山村房舍與學校；森林鐵路十字路站在路旁約 94 m，從路上是否看得到未查證"},
  {"name": "阿里山公路指標與森林陡坡","s": 55700,"side": "右","note": "棕底白字「阿里山 Alishan」牌，高聳針葉林陡壁，多面綠色指向牌、路燈"},
  {"name": "阿里山遊樂區大門","s": 55810,"side": "左","note": "原木色三門洞牌樓、石砌柱基、灰色屋頂，金字「阿里山國家森林遊樂區」（在路旁支線上，約 140 m）"},
  {"name": "南投縣界・信義鄉","s": 63225,"side": "左","note": "綠底白字「信義鄉」牌、霧中高大針葉樹與白色房舍、紅字告示牌"},
  {"name": "自忠","s": 63665,"side": "右","note": "綠底白字「自忠」牌，兩側筆直深綠針葉林夾成隧道狀，雙黃線"},
  {"name": "石山服務站","s": 65350,"side": "右","note": "橫紋木板外牆、紅磚拱門的小屋，玉山國家公園解說牌"},
  {"name": "鹿林神木","s": 69120,"side": "左","note": "紅檜巨木，樹高約 43 m、胸圍約 20 m，根在路面下方崖坡，路上主要看到上半部與步道入口（樹形顏色未以照片查證）"},
  {"name": "塔塔加鞍部停車場","s": 75015,"side": "左","note": "紅棕底「塔塔加 Tataka」牌、深灰矮護牆、雙黃線、停車車列，四周松林與矮草坡"},
  {"name": "玉山群峰遠景","s": 75850,"side": "右","note": "東方天際的灰藍色高山群（玉山主峰 3952 m），冬季可能有雪；只做遠景，能見方向與遮擋未查證"},
];
export const DENSE = {"c-a-chukou": 0.6,"c-a-bamboo": 1,"c-a-tea": 0.5,"c-a-valley": 0.85,"c-a-cedar": 0.45,"c-a-alishan": 0.5,"c-a-lulin": 0.55,"c-a-tataka": 0.25};
export const OVER = {"c-a-bamboo": 0.45,"c-a-valley": 0.25,"c-a-cedar": 0,"c-a-alishan": 0};
export const MIX = {"c-a-chukou": {"front": ["tree","bamboo","betel","banana","shrub"],"back": ["tree","bamboo","mound"],"low": ["low","grass","shrub"]},"c-a-bamboo": {"front": ["tree","canopy","bamboo","treefern","shrub"],"back": ["tree","bamboo","mound"],"low": ["fern","grass","low"]},"c-a-tea": {"front": ["shrub","shrub","bamboo","tree"],"back": ["mound","tree","bamboo"],"low": ["low","shrub","grass"]},"c-a-valley": {"front": ["tree","bamboo","shrub","treefern"],"back": ["tree","tree","mound"],"low": ["fern","grass","low"]},"c-a-cedar": {"front": ["shrub","shrub","mound"],"back": ["mound"],"low": ["fern","low","grass"]},"c-a-alishan": {"front": ["tree","tree","shrub"],"back": ["tree","tree","mound"],"low": ["fern","low","grass"]},"c-a-lulin": {"front": ["tree","shrub","dead"],"back": ["tree","mound"],"low": ["grass","low","shrub"]},"c-a-tataka": {"front": ["grass","grass","shrub","dead"],"back": ["mound"],"low": ["grass","grass","shrub"]}};
export const VSHOPS = ["高山茶行","阿里山茶","愛玉凍","山葵專賣","高山蔬菜","土雞城","民宿","便當","檳榔","機車修理","雜貨店","咖啡"];
export const RESORT = [-2,-1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [[39400,39700,0],[40200,40500,0]];
export const ORCHARDS = [];
export const SPLITS = [];
export const VILLAGES = [[2300,2900],[23300,23750],[30900,31900],[44200,44700],[55500,56100]];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };

export const inGorge = () => false;
