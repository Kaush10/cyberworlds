/** The locked pictures' own cameras, in the engine's axes: x east, y up, z south. `fov` is horizontal, degrees. */
const UC = Math.asin(0.36) * 1000;
const bay = (u, v, y) => [930 + (1000 - v) * Math.sin(u / 1000), y, -(1150 - (1000 - v) * Math.cos(u / 1000))];
const quay = { eye: bay(UC + 22, 40, 5.4), dir: [-1, 0.3, -0.1], fov: 88 };
export const VIEWS = {
  'rise-40': { ...quay, set: { lean: 40, curtain: 40 } },
  'rise-25': { ...quay, set: { lean: 25, curtain: 50 } },
  'rise-10': { ...quay, set: { lean: 10, curtain: 75 } },
  'curtain-sea': { eye: [1700, 12, -1400], dir: [-0.8, 0.22, 0.5], fov: 80, set: { lean: 38, curtain: 40 } },
  'curtain-in': { eye: [300, 4, -1010], dir: [0.7, 0.35, 0.35], fov: 84, set: { lean: 36, curtain: 40 } },
};
