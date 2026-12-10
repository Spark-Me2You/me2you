/**
 * Clothes segmenter
 * Runs the selfie_multiclass segmenter and the pose landmarker on one captured
 * frame and returns clothing cutouts. The frame lives in an in-memory canvas
 * for the length of this call and is never stored, uploaded or returned.
 */

import type { ImageSegmenter, ImageSegmenterResult, PoseLandmarker } from "@mediapipe/tasks-vision";
import {
  createImageSegmenter,
  createPoseLandmarker,
  imageSegmenterConfig,
  poseLandmarkerConfig,
} from "@/core/cv";
import { CLOTHESLINE_CONFIG } from "../config/clotheslineConfig";
import type { CapturedGarment, GarmentKind } from "../types";
import { cutOutGarment } from "./garmentCutout";
import {
  categoriesFromConfidences,
  extractGarments,
  poseCutLines,
  type GarmentMask,
  type RejectReason,
} from "./garmentMask";

export interface SegmentResult {
  garments: CapturedGarment[];
  /** Why nothing came back, when `garments` is empty. */
  reason: RejectReason | null;
}

let segmenterPromise: Promise<ImageSegmenter> | null = null;
let posePromise: Promise<PoseLandmarker> | null = null;

const getSegmenter = () => {
  // Confidence masks give smooth garment edges (see categoriesFromConfidences);
  // the category mask is only a fallback, so it isn't requested.
  segmenterPromise ??= createImageSegmenter({
    ...imageSegmenterConfig,
    outputCategoryMask: false,
    outputConfidenceMasks: true,
  }).catch((error) => {
    segmenterPromise = null;
    throw error;
  });
  return segmenterPromise;
};

const getPose = () => {
  posePromise ??= createPoseLandmarker({
    ...poseLandmarkerConfig,
    runningMode: "IMAGE",
  }).catch((error) => {
    posePromise = null;
    throw error;
  });
  return posePromise;
};

/** Start loading both models so the first photo isn't slow. */
export function warmUpClothesSegmenter(): void {
  void getSegmenter().catch(() => {});
  void getPose().catch(() => {});
}

/** Free both models (call when leaving the clothesline). */
export function disposeClothesSegmenter(): void {
  const segmenter = segmenterPromise;
  const pose = posePromise;
  segmenterPromise = null;
  posePromise = null;
  void segmenter?.then((s) => s.close()).catch(() => {});
  void pose?.then((p) => p.close()).catch(() => {});
}

/**
 * The centre square of a frame: the model's input is square, so a centre crop
 * keeps the visitor unsquashed and bigger in it (and drops bystanders at the
 * sides). The booth's framing guide sits inside this square.
 */
export function centreSquare(videoWidth: number, videoHeight: number) {
  const side = Math.min(videoWidth, videoHeight);
  return {
    sx: Math.round((videoWidth - side) / 2),
    sy: Math.round((videoHeight - side) / 2),
    side,
  };
}

/** Draw the centre square of the current video frame, un-mirrored, onto a work-sized canvas. */
export function captureFrame(video: HTMLVideoElement): HTMLCanvasElement {
  const { videoWidth, videoHeight } = video;
  if (!videoWidth || !videoHeight) throw new Error("The camera isn't ready yet");
  const { sx, sy, side } = centreSquare(videoWidth, videoHeight);
  const size = Math.round(Math.min(side, CLOTHESLINE_CONFIG.workSize));
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Could not read the camera frame");
  ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);
  return canvas;
}

/** Stretch a category mask to the frame size (nearest neighbour). */
export function resizeCategories(
  source: Uint8Array,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
): Uint8Array {
  if (sourceWidth === width && sourceHeight === height) return source.slice();
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(sourceHeight - 1, Math.floor((y * sourceHeight) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(sourceWidth - 1, Math.floor((x * sourceWidth) / width));
      out[y * width + x] = source[sy * sourceWidth + sx];
    }
  }
  return out;
}

/**
 * Let the browser paint before the next heavy step, so the booth's spinner
 * and frozen frame show up instead of the page hanging mid-countdown.
 */
export const nextPaint = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });

/** Per-pixel categories at frame size from a segmentation result. */
function readCategories(
  segmentation: ImageSegmenterResult,
  width: number,
  height: number,
): Uint8Array {
  const confidences = segmentation.confidenceMasks;
  if (confidences?.length) {
    const { width: mw, height: mh } = confidences[0];
    return categoriesFromConfidences(
      confidences.map((mask) => mask.getAsFloat32Array()),
      mw,
      mh,
      width,
      height,
    );
  }
  const categoryMask = segmentation.categoryMask;
  if (!categoryMask) throw new Error("The clothes model returned no mask");
  return resizeCategories(
    categoryMask.getAsUint8Array(),
    categoryMask.width,
    categoryMask.height,
    width,
    height,
  );
}

/**
 * Find the clothes in a captured frame. The frame canvas is wiped before this
 * returns, whatever happens.
 */
export async function segmentClothes(frame: HTMLCanvasElement): Promise<SegmentResult> {
  try {
    const [segmenter, pose] = await Promise.all([getSegmenter(), getPose()]);
    const { width, height } = frame;

    // Each model call blocks the main thread, so give the page a frame in
    // between to keep the booth's spinner moving.
    await nextPaint();
    const segmentation = segmenter.segment(frame);
    let categories: Uint8Array;
    try {
      categories = readCategories(segmentation, width, height);
    } finally {
      segmentation.close();
    }

    await nextPaint();
    const poseResult = pose.detect(frame);
    const { neckY, splitY, splitBand } = poseCutLines(poseResult.landmarks[0], width, height);
    poseResult.close();

    await nextPaint();
    const frameCtx = frame.getContext("2d", { willReadFrequently: true });
    if (!frameCtx) throw new Error("Could not read the photo");
    const rgba = frameCtx.getImageData(0, 0, width, height).data;
    const { top, bottom, reason } = extractGarments({
      categories,
      width,
      height,
      neckY,
      splitY,
      splitBand,
      rgba,
    });
    rgba.fill(0);

    const garments: CapturedGarment[] = [];
    const pieces: [GarmentKind, GarmentMask | null][] = [
      ["top", top],
      ["bottom", bottom],
    ];
    for (const [kind, piece] of pieces) {
      if (!piece) continue;
      await nextPaint();
      const cutout = await cutOutGarment(frame, piece);
      garments.push({ kind, ...cutout, previewUrl: URL.createObjectURL(cutout.blob) });
    }
    return { garments, reason: garments.length ? null : (reason ?? "no-clothes") };
  } finally {
    // Drop the photo: shrinking a canvas clears its pixels.
    frame.width = 0;
    frame.height = 0;
  }
}
