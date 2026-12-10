import { describe, expect, it } from "vitest";
import { MII_BODY_SCALE } from "@/shared/utils/accessoryLayout";
import { MII_GARMENT_FIT } from "../config/clotheslineConfig";
import { GARMENT_PREVIEW_SIZE_PX, clampGarmentFit, getGarmentPlacement } from "./garmentPlacement";

// The body as the customize preview and the hub draw it.
const bodyW = 325 * MII_BODY_SCALE;
const bodyH = 250 * MII_BODY_SCALE;
const TOP = MII_GARMENT_FIT.top;
const BOTTOM = MII_GARMENT_FIT.bottom;

describe("getGarmentPlacement", () => {
  it("limits a wide top by the torso width", () => {
    const placement = getGarmentPlacement("top", bodyW, bodyH, 3);
    expect(placement.width).toBeCloseTo(bodyW * TOP.maxWidthFactor);
    expect(placement.height).toBeCloseTo(placement.width / 3);
  });

  it("limits a long top by the torso height", () => {
    const placement = getGarmentPlacement("top", bodyW, bodyH, 0.5);
    expect(placement.height).toBeCloseTo(bodyH * TOP.maxHeightFactor);
    expect(placement.width).toBeCloseTo(placement.height * 0.5);
  });

  it("hangs a top from the shoulder line and keeps it above the feet", () => {
    const placement = getGarmentPlacement("top", bodyW, bodyH, 1);
    expect(placement.topAboveFeet).toBeCloseTo(bodyH * (1 - TOP.hangYFactor));
    expect(placement.topAboveFeet - placement.height).toBeGreaterThan(0);
    expect(placement.offsetX).toBe(0);
  });

  it("hangs a bottom from the waist, below where a top starts, and keeps it on the legs", () => {
    const top = getGarmentPlacement("top", bodyW, bodyH, 0.6);
    const bottom = getGarmentPlacement("bottom", bodyW, bodyH, 0.6);
    expect(bottom.topAboveFeet).toBeCloseTo(bodyH * (1 - BOTTOM.hangYFactor));
    expect(bottom.topAboveFeet).toBeLessThan(top.topAboveFeet);
    expect(bottom.topAboveFeet - bottom.height).toBeGreaterThanOrEqual(-1e-9);
  });

  it("grows from the hang point when scaled", () => {
    const plain = getGarmentPlacement("bottom", bodyW, bodyH, 0.6);
    const big = getGarmentPlacement("bottom", bodyW, bodyH, 0.6, { relativeX: 0, relativeY: 0, scale: 1.5 });
    expect(big.width).toBeCloseTo(plain.width * 1.5);
    expect(big.height).toBeCloseTo(plain.height * 1.5);
    expect(big.topAboveFeet).toBeCloseTo(plain.topAboveFeet);
  });

  it("moves 1% of the preview per offset point at the preview's body size", () => {
    const placement = getGarmentPlacement("top", bodyW, bodyH, 1, { relativeX: 10, relativeY: 10, scale: 1 });
    const plain = getGarmentPlacement("top", bodyW, bodyH, 1);
    expect(placement.offsetX).toBeCloseTo(GARMENT_PREVIEW_SIZE_PX * 0.1);
    // Positive y is down the screen, so the garment's top edge gets closer to the feet.
    expect(plain.topAboveFeet - placement.topAboveFeet).toBeCloseTo(GARMENT_PREVIEW_SIZE_PX * 0.1);
  });

  it("moves by the same share of a body drawn at another size", () => {
    const fit = { relativeX: 20, relativeY: 0, scale: 1 };
    const small = getGarmentPlacement("top", bodyW, bodyH, 1, fit);
    const large = getGarmentPlacement("top", bodyW * 2, bodyH * 2, 1, fit);
    expect(large.offsetX).toBeCloseTo(small.offsetX * 2);
  });

  it("falls back to a square for a broken aspect ratio", () => {
    const placement = getGarmentPlacement("top", bodyW, bodyH, Number.NaN);
    expect(placement.width).toBe(placement.height);
  });
});

describe("clampGarmentFit", () => {
  it("keeps a fit inside the database limits", () => {
    expect(clampGarmentFit({ relativeX: 99, relativeY: -99, scale: 5 })).toEqual({
      relativeX: 40,
      relativeY: -40,
      scale: 2,
    });
  });

  it("replaces bad numbers with the default", () => {
    expect(clampGarmentFit({ relativeX: Number.NaN, relativeY: Infinity, scale: Number.NaN })).toEqual({
      relativeX: 0,
      relativeY: 0,
      scale: 1,
    });
  });
});
