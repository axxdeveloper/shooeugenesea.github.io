const LIST = {
  f1: { id: 'f1', name: '方程式', mass: 800, power: 750, drive: 'RWD', mu: 1.7, k: .0016, brake: 45, top: 340, wheelbase: 3.6, track: 1.61, size: { L: 5.5, W: 2, H: .95 }, gears: [0, 26, 38, 50, 62, 73, 84, 95, 120], eye: { x: 0, y: 1.2, z: .5 }, sound: 'f1', prefix: '' },
  coupe: { id: 'coupe', name: '山路跑車', mass: 1050, power: 190, drive: 'RWD', mu: 1.15, k: .0004, brake: 11.5, top: 235, wheelbase: 2.52, track: 1.49, size: { L: 4.3, W: 1.72, H: 1.28 }, gears: [0, 17, 29, 42, 54, 68], eye: { x: -.33, y: 1.1, z: .32 }, sound: 'i4', prefix: 'coupe.' },
};
export const CARS = LIST;
export const CAR = (() => { try { return LIST[JSON.parse(localStorage.getItem('n2.car'))] ?? LIST.f1; } catch { return LIST.f1; } })();
