/** The locked pictures' own cameras, in the engine's axes: x east, y up, z south. `fov` is horizontal, degrees. */
const UC = Math.asin(0.36) * 1000;
const bay = (u, v, y) => [930 + (1000 - v) * Math.sin(u / 1000), y, -(1150 - (1000 - v) * Math.cos(u / 1000))];
const quay = { eye: bay(UC + 22, 40, 5.4), dir: [-1, 0.3, -0.1], fov: 88 };
/** A point of the governor's house as it was drawn: along the rim, the way the lens looks, and out; with the ring at a lean. */
const inHouse = (x, n, s, lean = 50) => {
  const [c, k] = [Math.cos((lean * Math.PI) / 180), Math.sin((lean * Math.PI) / 180)];
  return [x, (2000 + s) * c + n * k, -(2000 + s) * k + n * c];
};
const to = (a, b) => b.map((v, i) => v - a[i]);
const room = [34, 1276.2, inHouse(34, -21, 5)[2]];
const seat = inHouse(13, -17, 7);
const float = [17, 1275.3, inHouse(17, -15, 0)[2]];
export const VIEWS = {
  'crown-room': { eye: room, dir: to(room, inHouse(-5, -4, 12)), fov: 94, set: { voyager: float, heading: 1.5 } },
  'crown-seat': { eye: seat, dir: to(seat, inHouse(-3, 2, 17)), fov: 88, set: { voyager: float, heading: 1.5 } },
  'deep-along': { eye: [464, -190, 107], dir: [1, 0.03, -0.2], fov: 86, set: { voyager: [487, -194.5, 104.5], heading: -1.36 } },
  'deep-hall': { eye: [565, -14, -205], dir: [0, -0.05, 1], fov: 86, set: { voyager: [564, -17, -192], heading: 3.14 } },
  'deep-first': { eye: [566.6, -41, 14], dir: [0, 0, 1], fov: 86, set: { voyager: [567, -44, 27], heading: 3.14 } },
  'deep-west': { eye: [1290, -190, 150], dir: [-1, 0.04, -0.12], fov: 84, set: { voyager: [1268, -194, 146], heading: 1.4 } },
  'deep-last': { eye: [622, -622, 160], dir: [1, 0.05, -0.5], fov: 84, set: { voyager: [632, -629, 160], heading: -1.2 } },
  'deep-up': { eye: [700, -330, 260], dir: [0.5, 0.75, -0.8], fov: 84, set: { voyager: [712, -318, 240], heading: -0.6 } },
  'deep-odd-in': { eye: [800, -120, 330], dir: [-0.35, -0.1, -1], fov: 60, set: { voyager: [790, -126, 290], heading: 0.3 } },
  'deep-odd-down': { eye: [650, -200, 190], dir: [-0.05, -0.96, -0.12], fov: 70, set: { voyager: [646, -230, 172], heading: 0.3 } },
  'deep-odd-close': { eye: [563, -48, 71], dir: [0.6, -0.05, -0.8], fov: 60, set: { voyager: [566, -49, 62], heading: 2.2 } },
  'crown-odd-pool': { eye: [24, 1277.5, inHouse(24, -18, 0)[2]], dir: to([24, 1277.5, inHouse(24, -18, 0)[2]], inHouse(0, -4, 12)), fov: 64, set: { voyager: float, heading: 1.5 } },
  ...Object.fromEntries([[45, -36, 12, 1, -14, 74], [30, -35, 12, 1, -12, 72], [11, -34, 12, 1, -10, 70]].map(([lean, x, s, n, m, fov]) => [`plumb-${lean}`, { eye: inHouse(x, n, s, lean), dir: to(inHouse(x, n, s, lean), inHouse(-4, m, 13.5, lean)), fov, set: { lean, voyager: inHouse(0, -5, 13, lean), heading: 0, wheel: (50 - lean) * 0.3 } }])),
  'crown-odd-hatch': { eye: inHouse(-11, 14, 12), dir: to(inHouse(-11, 14, 12), inHouse(12, -20, 14)), fov: 74, set: { voyager: float, heading: 1.5 } },
  'rise-40': { ...quay, set: { lean: 40, curtain: 40 } },
  'rise-25': { ...quay, set: { lean: 25, curtain: 50 } },
  'rise-10': { ...quay, set: { lean: 10, curtain: 75 } },
  'curtain-sea': { eye: [1700, 12, -1400], dir: [-0.8, 0.22, 0.5], fov: 80, set: { lean: 38, curtain: 40 } },
  'curtain-in': { eye: [300, 4, -1010], dir: [0.7, 0.35, 0.35], fov: 84, set: { lean: 36, curtain: 40 } },
};
