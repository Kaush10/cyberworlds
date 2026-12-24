type RGB = readonly [number, number, number];

/** The light a cloud is flown through in, in the units the film curve takes. */
export interface CloudLight {
  /** What stands low ahead and rims the cloud. */
  sun: RGB;
  /** The sky overhead, and along the horizon. */
  high: RGB;
  low: RGB;
  /** What a cloud's shaded side gives. */
  shade: RGB;
}

export const CLOUD_PARTS = ['sun', 'high', 'low', 'shade'] as const;
