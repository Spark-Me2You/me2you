/**
 * Clothesline feature: photo-booth clothing cutouts on a community line.
 * See docs/CLOTHESLINE.md.
 */

export { ClotheslineView } from "./ClotheslineView";
export { MyClothes } from "./components/MyClothes";
export { clotheslineStore } from "./services/clotheslineStore";
export { CLOTHESLINE_CONFIG, GARMENT_FIT_LIMITS, MII_GARMENT_FIT } from "./config/clotheslineConfig";
export { DEFAULT_GARMENT_FIT } from "./types";
export type { Garment, GarmentFit, GarmentKind, GarmentWithUrl, WornGarment } from "./types";
