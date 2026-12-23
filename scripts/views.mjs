// Fixed views of the Glass Meridian for profiling and before/after frame comparison.

/** Craft placement and a camera pinned 13 m behind and 4.5 m above it, looking at what the view is about. */
const behind = (x, y, z, yaw, look) => ({
  craft: { x, y, z, yaw, vx: 0, vy: 0, vz: 0 },
  view: { position: { x: x + Math.sin(yaw) * 13, y: y + 4.5, z: z + Math.cos(yaw) * 13 }, look, fov: 58, roll: 0 },
});

export const VIEWS = {
  title: {
    craft: { x: 0, y: 0.4, z: 930, yaw: 0, vx: 0, vy: 0, vz: 0 },
    view: {
      position: { x: Math.sin(0.27) * 15.5, y: 2.6, z: 930 + Math.cos(0.27) * 15.5 },
      look: { x: -Math.sin(0.27) * 30, y: 13.5, z: 930 - Math.cos(0.27) * 30 },
      fov: 58,
      roll: 0,
    },
  },
  arch: behind(60, 30, 760, 0, { x: 20, y: 52, z: 560 }),
  astrolabe: behind(-60, 0.4, 170, Math.atan2(-60, 170), { x: 0, y: 14, z: 0 }),
  bridge: behind(330, 0.4, 60, Math.atan2(-140, 180), { x: 470, y: 18, z: -120 }),
};

/** Seeds the save the game reads at start, so it opens at the title with the chosen quality. */
export const seed = (page, quality) =>
  page.addInitScript((quality) => {
    localStorage.setItem(
      'cyberworlds.save',
      JSON.stringify({ version: 1, realm: 'glass-meridian', progress: { relays: [], crossed: false }, craft: { x: 0, y: 0, z: 930, yaw: 0 }, settings: { quality, volume: 0 } }),
    );
  }, quality);
