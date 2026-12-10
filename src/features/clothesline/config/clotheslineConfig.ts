/**
 * Clothesline configuration. See docs/CLOTHESLINE.md.
 */

export const CLOTHESLINE_CONFIG = {
  /** Garments shown on the clothesline screen. */
  lineLimit: 16,
  /** Garments per rope on the clothesline screen. */
  perRope: 8,
  /** Garments on the decorative line in the hub's main room. */
  hubLimit: 7,
  /** Photo booth countdown, in seconds. */
  countdownSeconds: 3,
  /** Longest side of the frame the models run on. */
  workSize: 720,
  /** Longest side of a saved cutout PNG. */
  cutoutSize: 512,
} as const;

/**
 * How a worn garment sits on the mii body sprite (325×250 frame, feet at the
 * bottom) before the user moves or resizes it. Factors are shares of the body
 * sprite's displayed width / height; `hangYFactor` is the line the garment's
 * top edge hangs from, measured down from the top of the frame.
 */
export const MII_GARMENT_FIT = {
  /** Torso plus a bit of sleeve, shoulders to the top of the legs. */
  top: { maxWidthFactor: 0.72, maxHeightFactor: 0.64, hangYFactor: 0.07 },
  /** Hips to feet. */
  bottom: { maxWidthFactor: 0.56, maxHeightFactor: 0.53, hangYFactor: 0.47 },
} as const;

/** Limits on a worn garment's user placement; same units and limits as accessories (022). */
export const GARMENT_FIT_LIMITS = {
  /** Percentage points of the 220 px customize preview, either way. */
  offset: 40,
  minScale: 0.5,
  maxScale: 2,
} as const;
