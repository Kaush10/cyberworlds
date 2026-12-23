import type { RealmId } from '../realms/types';

/**
 * One engraved emblem per realm, drawn on a 64-unit field centred on the origin, each read from its name and line.
 * `e-accent` strokes take the realm's first hue, `e-soft` strokes are fainter construction lines.
 */
export const EMBLEMS: Record<RealmId, string> = {
  // Where they measured the sky by its reflection: a sun above the horizon, its reflection broken below, the meridian through both.
  'glass-meridian': `
    <path class="e-soft" d="M0 -26 V26"/>
    <path d="M-24 2 H24"/>
    <circle class="e-accent" cy="-10" r="8"/>
    <path class="e-soft" d="M-7 9 H7 M-5 14 H5 M-3 19 H3"/>
    <path class="e-soft" d="M-16 -10 H-11 M11 -10 H16"/>`,
  // A forest that learned to hold a star: a star held in a cradle of branching boughs.
  'verdant-dyson-canopy': `
    <circle class="e-accent" cy="-6" r="5"/>
    <path class="e-soft" d="M0 -6 m-12 0 a12 12 0 0 1 24 0"/>
    <path d="M0 24 V8 M0 14 C-8 10 -14 4 -17 -6 M0 14 C8 10 14 4 17 -6 M-9 9 C-14 8 -19 6 -22 2 M9 9 C14 8 19 6 22 2"/>
    <path class="e-soft" d="M-17 -6 l-3 -4 M-17 -6 l3 -5 M17 -6 l3 -4 M17 -6 l-3 -5"/>`,
  // Cathedrals that forgot the ground: a pointed arch with its zenith star, floating clear of a broken ground line.
  'alabaster-zenith': `
    <path d="M-12 12 V-4 Q-12 -16 0 -24 Q12 -16 12 -4 V12 Z"/>
    <path class="e-soft" d="M-5 12 V0 Q-5 -7 0 -11 Q5 -7 5 0 V12"/>
    <circle class="e-accent" cy="-29" r="1.8"/>
    <path class="e-soft" d="M-24 22 H-9 M9 22 H24"/>
    <path class="e-soft" d="M-12 12 L-14 17 M12 12 L14 17"/>`,
  // Every name they had, behind one wall: a ledger wall of courses, the tide washing its foot.
  'rust-tide-archive': `
    <path d="M-20 -20 H20 V10 H-20 Z"/>
    <path class="e-soft" d="M-20 -12 H20 M-20 -4 H20 M-20 4 H20 M-8 -20 V-12 M6 -12 V-4 M-4 -4 V4 M10 4 V10 M-14 4 V10"/>
    <path class="e-accent" d="M-26 17 Q-19.5 12 -13 17 T0 17 T13 17 T26 17"/>
    <path class="e-soft" d="M-22 23 Q-16 19 -10 23 T2 23 T14 23 T22 22"/>`,
  // Salt so still that light gets lost in it: a hexagonal crystal, a ray entering and turning inward until it is gone.
  'crystalline-conduit': `
    <path d="M0 -24 L20.8 -12 V12 L0 24 L-20.8 12 V-12 Z"/>
    <path class="e-soft" d="M0 -24 V24 M-20.8 -12 L20.8 12 M20.8 -12 L-20.8 12"/>
    <path class="e-accent" d="M-30 -18 L-10 -6 L8 -4 L6 8 L-4 6 L-2 0 L2 1"/>`,
  // The kiln where they fired suns: the kiln's dome, a sun in its mouth, heat rising from the vent.
  'helios-forge': `
    <path d="M-22 18 V2 A22 22 0 0 1 22 2 V18 M-26 18 H26"/>
    <path class="e-soft" d="M-11 18 V8 A11 11 0 0 1 11 8 V18"/>
    <circle class="e-accent" cy="9" r="5"/>
    <path class="e-soft" d="M0 -20 V-26 M-3 -23 Q0 -27 3 -31"/>
    <path class="e-soft" d="M-17 -11 l-4 -3 M17 -11 l4 -3"/>`,
  // Where all of the lamps were pointing: a ring of lamps, every beam converging on one quiet point.
  'quiet-continuum': `
    <circle class="e-soft" r="24"/>
    <path d="M0 -24 L0 -3 M20.8 -12 L2.6 -1.5 M20.8 12 L2.6 1.5 M0 24 L0 3 M-20.8 12 L-2.6 1.5 M-20.8 -12 L-2.6 -1.5"/>
    <circle class="e-accent" r="1.6"/>
    <path class="e-soft" d="M0 -24 m-2 0 h4 M20.8 -12 m-2 0 h4 M20.8 12 m-2 0 h4 M0 24 m-2 0 h4 M-20.8 12 m-2 0 h4 M-20.8 -12 m-2 0 h4"/>`,
};
