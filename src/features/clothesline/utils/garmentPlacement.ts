import { MII_BODY_SCALE } from "@/shared/utils/accessoryLayout";
import { GARMENT_FIT_LIMITS, MII_GARMENT_FIT } from "../config/clotheslineConfig";
import { DEFAULT_GARMENT_FIT, type GarmentFit, type GarmentKind } from "../types";

/** Size of the mii body image (src/assets/mii_body.png). */
const BODY_FRAME = { width: 325, height: 250 } as const;

/** Side of the square customize preview the fit offsets are measured against. */
export const GARMENT_PREVIEW_SIZE_PX = 220;

export interface GarmentPlacement {
  width: number;
  height: number;
  /** Distance from the body sprite's feet (bottom edge) up to the top of the garment. */
  topAboveFeet: number;
  /** Sideways shift from the body's centre line (positive = right). */
  offsetX: number;
}

/**
 * Size and position of a worn garment on the mii body sprite. Before the user
 * moves it, it's the largest size that fits its box (torso for a top, hips to
 * feet for a bottom), hung from the shoulder or waist line and centred.
 * The fit's scale grows it from that hang point; its offsets move it.
 *
 * Offsets are in body-relative units, so a drag on the 220 px phone preview
 * moves the garment the same distance on the hub mii (same body scale) and
 * the same share of the body anywhere else.
 *
 * @param bodyWidth   Displayed width of the body sprite.
 * @param bodyHeight  Displayed height of the body sprite.
 * @param aspect      Garment image width / height.
 */
export function getGarmentPlacement(
  kind: GarmentKind,
  bodyWidth: number,
  bodyHeight: number,
  aspect: number,
  fit: GarmentFit = DEFAULT_GARMENT_FIT,
): GarmentPlacement {
  const box = MII_GARMENT_FIT[kind];
  const { relativeX, relativeY, scale } = clampGarmentFit(fit);
  const safeAspect = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  const width =
    Math.min(bodyWidth * box.maxWidthFactor, bodyHeight * box.maxHeightFactor * safeAspect) * scale;

  // Preview pixels per body pixel, so 1 offset point = 1% of the preview at the preview's body size.
  const spanX = GARMENT_PREVIEW_SIZE_PX / (BODY_FRAME.width * MII_BODY_SCALE);
  const spanY = GARMENT_PREVIEW_SIZE_PX / (BODY_FRAME.height * MII_BODY_SCALE);

  return {
    width,
    height: width / safeAspect,
    topAboveFeet: bodyHeight * (1 - box.hangYFactor) - (relativeY / 100) * spanY * bodyHeight,
    offsetX: (relativeX / 100) * spanX * bodyWidth,
  };
}

/** Keep a fit inside the limits the database enforces; bad numbers fall back to the default. */
export function clampGarmentFit(fit: GarmentFit): GarmentFit {
  const clamp = (value: number, min: number, max: number, fallback: number) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const { offset, minScale, maxScale } = GARMENT_FIT_LIMITS;
  return {
    relativeX: clamp(fit.relativeX, -offset, offset, 0),
    relativeY: clamp(fit.relativeY, -offset, offset, 0),
    scale: clamp(fit.scale, minScale, maxScale, 1),
  };
}

/** Load a garment image as an element; works for signed URLs and local object URLs. */
export function loadGarmentImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the garment image"));
    image.src = url;
  });
}
