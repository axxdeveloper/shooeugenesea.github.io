const WEST = [[0, '新北市'], [15000, '桃園市'], [48000, '新竹縣'], [65000, '新竹市'], [77000, '苗栗縣'], [129500, '台中市'], [163800, '彰化縣'], [199500, '雲林縣'], [220000, '嘉義縣'], [251000, '台南市'], [309800, '高雄市']];
const EAST = [[0, '新北市'], [44000, '宜蘭縣'], [143500, '花蓮縣'], [266000, '台東縣'], [428500, '屏東縣']];
const CENTRAL = [[0, '台中市'], [83000, '南投縣'], [108300, '花蓮縣']];
const SOUTH = [[0, '台南市'], [16300, '高雄市'], [104450, '台東縣']];
const clean = s => s.replace(/(系統)?(交流道|轉接道)$|端$|出口匝道$/, '').replace(/ [A-Za-z].*$|[(（].*$/, '').replace(/^(.{2,})[鄉鎮]$/, '$1');
export const placeAt = (T, s, first) => {
  const table = T.counties ?? (T.key === 'central.' ? CENTRAL : T.key === 'south.' ? SOUTH : T.key ? EAST : WEST), k = table.findLastIndex(([v]) => s >= v), [from, county] = table[Math.max(0, k)], to = table[k + 1]?.[0] ?? Infinity;
  const towns = T.ic.filter(([v, n]) => v >= from && v < to && !/服務區|休息站|北回歸線/.test(n)), town = (towns.findLast(([v]) => v <= s + 150) ?? towns[0])?.[1] ?? first;
  return `${county} ${clean(town)}`;
};
