/** Which half of an outfit a cutout is. A mii wears one garment of either kind. */
export type GarmentKind = "top" | "bottom";

/**
 * Where the user moved a worn garment and how big they made it. Same units as
 * an accessory's relative_x / relative_y / scale: percentage points of the
 * 220 px customize preview (±40) and a size multiplier (0.5–2).
 */
export interface GarmentFit {
  relativeX: number;
  relativeY: number;
  scale: number;
}

export const DEFAULT_GARMENT_FIT: GarmentFit = { relativeX: 0, relativeY: 0, scale: 1 };

/** A garment hanging on the community clothesline. */
export interface Garment {
  id: string;
  orgId: string;
  /** Null until someone claims it with the QR. */
  ownerId: string | null;
  kind: GarmentKind;
  /** Storage path (Supabase) or the garment id (local store). */
  imagePath: string;
  width: number;
  height: number;
  createdAt: string;
}

export interface GarmentWithUrl extends Garment {
  /** Signed URL or object URL for the transparent PNG. */
  url: string;
}

/** The garment a mii is wearing, with the user's placement. */
export interface WornGarment extends GarmentWithUrl {
  fit: GarmentFit;
}

/** A cutout fresh from the photo booth, not yet saved anywhere. */
export interface CapturedGarment {
  kind: GarmentKind;
  blob: Blob;
  width: number;
  height: number;
  /** Object URL for the review screen; the booth revokes it. */
  previewUrl: string;
}
