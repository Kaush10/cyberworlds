/** The locked pictures' own cameras, in the engine's axes: x east, y up, z south. `fov` is horizontal, degrees. */
const UC = Math.asin(0.36) * 1000;
const bay = (u, v, y) => [930 + (1000 - v) * Math.sin(u / 1000), y, -(1150 - (1000 - v) * Math.cos(u / 1000))];
const quay = { eye: bay(UC + 22, 40, 5.4), dir: [-1, 0.3, -0.1], fov: 88 };
/** A point of the governor's house: along it, the way the lens looks, and out; with the ring at a lean. */
const inHouse = (x, n, s, lean = 50) => {
  const [c, k] = [Math.cos((lean * Math.PI) / 180), Math.sin((lean * Math.PI) / 180)];
  return [x - 18, (2000 + s) * c + n * k, -(2000 + s) * k + n * c];
};
const to = (a, b) => b.map((v, i) => v - a[i]);
const inside = (from, at, fov, lean = 50, set = {}) => ({ eye: inHouse(...from, lean), dir: to(inHouse(...from, lean), inHouse(...at, lean)), fov, set: { lean, voyager: float, heading: 1.5, ...set } });
const float = [-9, 1275.5, inHouse(0, -18, 0)[2]];
export const VIEWS = {
  'crown-room': inside([19, -17.5, 16], [-12, -4, 7.5], 80),
  'crown-seat': inside([-2, -25, 16], [-7, 0, 8], 72),
  'crown-near': inside([-10.5, -7, 5.5], [-6, 1, 4], 62),
  'crown-in': inside([-23, -8, 11], [4, -7, 7], 84),
  'crown-glass': inside([-4, -1, 9], [-6.4, -11, 0], 72),
  'crown-odd-back': inside([-14, 14, 9], [-2, -12, 5], 84),
  'crown-odd-wall': inside([8, 20.5, 14], [6, 24.5, 15], 70),
  'crown-odd-floor': inside([-13, -6, 1.6], [-7, -3, 0], 74),
  'deep-along': { eye: [464, -190, 107], dir: [1, 0.03, -0.2], fov: 86, set: { voyager: [487, -194.5, 104.5], heading: -1.36 } },
  'deep-hall': { eye: [565, -14, -205], dir: [0, -0.05, 1], fov: 86, set: { voyager: [564, -17, -192], heading: 3.14 } },
  'deep-first': { eye: [566.6, -41, 14], dir: [0, 0, 1], fov: 86, set: { voyager: [567, -44, 27], heading: 3.14 } },
  'deep-west': { eye: [1290, -190, 150], dir: [-1, 0.04, -0.12], fov: 84, set: { voyager: [1268, -194, 146], heading: 1.4 } },
  'deep-last': { eye: [622, -622, 160], dir: [1, 0.05, -0.5], fov: 84, set: { voyager: [632, -629, 160], heading: -1.2 } },
  'deep-up': { eye: [700, -330, 260], dir: [0.5, 0.75, -0.8], fov: 84, set: { voyager: [712, -318, 240], heading: -0.6 } },
  'deep-odd-in': { eye: [800, -120, 330], dir: [-0.35, -0.1, -1], fov: 60, set: { voyager: [790, -126, 290], heading: 0.3 } },
  'deep-odd-down': { eye: [650, -200, 190], dir: [-0.05, -0.96, -0.12], fov: 70, set: { voyager: [646, -230, 172], heading: 0.3 } },
  'deep-odd-close': { eye: [563, -48, 71], dir: [0.6, -0.05, -0.8], fov: 60, set: { voyager: [566, -49, 62], heading: 2.2 } },
  ...Object.fromEntries([45, 30, 11].map((lean) => [`turn-${lean}`, inside([18.5, -11, 14], [-9, -7, 8], 84, lean, { voyager: inHouse(-6, 0.3, 5.1, lean), heading: 0 })])),
  'rise-40': { ...quay, set: { lean: 40, curtain: 40 } },
  'rise-25': { ...quay, set: { lean: 25, curtain: 50 } },
  'rise-10': { ...quay, set: { lean: 10, curtain: 75 } },
  'curtain-sea': { eye: [1700, 12, -1400], dir: [-0.8, 0.22, 0.5], fov: 80, set: { lean: 38, curtain: 40 } },
  'curtain-in': { eye: [300, 4, -1010], dir: [0.7, 0.35, 0.35], fov: 84, set: { lean: 36, curtain: 40 } },
};
