/**
 * Garment masks
 * Pure pixel logic that turns a selfie_multiclass category mask into "top" and
 * "bottom" clothing masks. No canvas or MediaPipe here, so the privacy rules
 * below are unit tested (garmentMask.test.ts).
 *
 * Privacy rules, applied in this order:
 *  1. Only pixels the model labels as clothes are ever kept. Face, hair, body
 *     skin, held objects and the room are dropped by construction.
 *  2. Everything above the chin line is dropped, so no row of the photo that
 *     contains the visitor's face can contribute a pixel.
 *  3. Clothes pixels touching face, hair or skin are dropped (the model's
 *     class borders are soft, and those fringes are where skin leaks in).
 *  4. Only the main garment survives: the largest piece, plus pieces of it
 *     that an arm, a hand or a lanyard cut off (pieces close to it, or big
 *     pieces in the same columns). Specks and other people standing beside
 *     the visitor are dropped.
 * If no chin line can be established the photo is rejected outright.
 *
 * Grouping pieces never adds a pixel: a cut-off piece is kept as it is, and
 * the gap between pieces stays transparent.
 */

/** selfie_multiclass_256x256 category indices. */
export const CATEGORY = {
  BACKGROUND: 0,
  HAIR: 1,
  BODY_SKIN: 2,
  FACE_SKIN: 3,
  CLOTHES: 4,
  OTHERS: 5,
} as const;

const PERSON_PIXELS: readonly number[] = [
  CATEGORY.HAIR,
  CATEGORY.BODY_SKIN,
  CATEGORY.FACE_SKIN,
];

/** Inclusive pixel bounds. */
export interface MaskBounds {
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
}

export interface GarmentMask {
  /** 1 where the garment is, 0 elsewhere; `width * height` long. */
  mask: Uint8Array;
  bounds: MaskBounds;
  area: number;
}

export type RejectReason = "no-chin-line" | "no-clothes";

export interface ExtractResult {
  top: GarmentMask | null;
  bottom: GarmentMask | null;
  /** Set when nothing usable was found. */
  reason: RejectReason | null;
}

/** Rows (inclusive start, exclusive end) and columns to search for the waist. */
export interface SplitBand {
  yFrom: number;
  yTo: number;
  xFrom: number;
  xTo: number;
}

export interface ExtractInput {
  categories: Uint8Array;
  width: number;
  height: number;
  /**
   * Row just below the face from pose landmarks, used when the segmenter
   * found no face pixels (head turned away or cropped). Null if unknown.
   */
  neckY: number | null;
  /** Row dividing top from bottom (hip line). Null keeps everything as a top. */
  splitY: number | null;
  /**
   * Where the waist can be, from pose landmarks. With `rgba`, the split moves
   * to the row in this band where the clothes' colour changes most (shirt to
   * trousers), so neither garment keeps a strip of the other.
   */
  splitBand?: SplitBand | null;
  /** The photo's pixels (RGBA, `width * height * 4`), used only to place the split. */
  rgba?: Uint8ClampedArray | null;
}

/** Share of the frame a piece must cover to count as a garment. */
export const MIN_AREA_FRACTION = 0.012;
/** Rows kept clear below the lowest face pixel, as a share of frame height. */
export const CHIN_MARGIN_FRACTION = 0.01;
/** How far clothes must stay from face, hair and skin, as a share of frame width. */
export const SKIN_GUARD_FRACTION = 0.008;
/** Pieces of one garment this close (share of frame width) are joined. */
export const JOIN_GAP_FRACTION = 0.025;
/** A cut-off piece in the same columns is kept if it is at least this share of the main one. */
export const SIDE_PIECE_FRACTION = 0.15;
/** Smallest colour change (RGB distance between row averages) that marks a waist. */
export const MIN_WAIST_CONTRAST = 40;

export function boundsOfCategory(
  categories: Uint8Array,
  width: number,
  height: number,
  category: number,
): MaskBounds | null {
  let xMin = width;
  let yMin = height;
  let xMax = -1;
  let yMax = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (categories[row + x] !== category) continue;
      if (x < xMin) xMin = x;
      if (x > xMax) xMax = x;
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
  }
  return xMax < 0 ? null : { xMin, yMin, xMax, yMax };
}

/**
 * Grow a 0/1 map by `radius` pixels (square neighbourhood), rows first, then
 * columns. Returns a new map.
 */
export function dilate(map: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const size = width * height;
  const rows = new Uint8Array(size);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let count = 0;
    for (let x = 0; x < Math.min(radius, width); x++) count += map[row + x] ? 1 : 0;
    for (let x = 0; x < width; x++) {
      const entering = x + radius;
      if (entering < width) count += map[row + entering] ? 1 : 0;
      const leaving = x - radius - 1;
      if (leaving >= 0) count -= map[row + leaving] ? 1 : 0;
      if (count > 0) rows[row + x] = 1;
    }
  }
  const out = new Uint8Array(size);
  for (let x = 0; x < width; x++) {
    let count = 0;
    for (let y = 0; y < Math.min(radius, height); y++) count += rows[y * width + x];
    for (let y = 0; y < height; y++) {
      const entering = y + radius;
      if (entering < height) count += rows[entering * width + x];
      const leaving = y - radius - 1;
      if (leaving >= 0) count -= rows[leaving * width + x];
      if (count > 0) out[y * width + x] = 1;
    }
  }
  return out;
}

/** Zero every mask pixel within `radius` (square neighbourhood) of a blocked category. */
export function clearNear(
  mask: Uint8Array,
  categories: Uint8Array,
  width: number,
  height: number,
  blocked: readonly number[],
  radius: number,
): void {
  const size = width * height;
  const isBlocked = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    if (blocked.includes(categories[i])) isBlocked[i] = 1;
  }
  const near = dilate(isBlocked, width, height, radius);
  for (let i = 0; i < size; i++) {
    if (near[i]) mask[i] = 0;
  }
}

/** Shrink the mask by one pixel so background-coloured edge pixels are dropped. */
export function erode(mask: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = row + x;
      if (mask[i] && mask[i - 1] && mask[i + 1] && mask[i - width] && mask[i + width]) out[i] = 1;
    }
  }
  return out;
}

/**
 * Label the 4-connected pieces of `map` within rows [from, to). Label 0 is
 * empty; pieces are numbered from 1.
 */
function labelComponents(
  map: Uint8Array,
  width: number,
  from: number,
  to: number,
): { labels: Int32Array; count: number } {
  const labels = new Int32Array(map.length);
  const stack = new Int32Array(map.length);
  let label = 0;
  for (let start = from * width; start < to * width; start++) {
    if (!map[start] || labels[start]) continue;
    label++;
    let top = 0;
    stack[top++] = start;
    labels[start] = label;
    while (top > 0) {
      const i = stack[--top];
      const x = i % width;
      const y = (i - x) / width;
      if (x > 0 && map[i - 1] && !labels[i - 1]) {
        labels[i - 1] = label;
        stack[top++] = i - 1;
      }
      if (x < width - 1 && map[i + 1] && !labels[i + 1]) {
        labels[i + 1] = label;
        stack[top++] = i + 1;
      }
      if (y > from && map[i - width] && !labels[i - width]) {
        labels[i - width] = label;
        stack[top++] = i - width;
      }
      if (y < to - 1 && map[i + width] && !labels[i + width]) {
        labels[i + width] = label;
        stack[top++] = i + width;
      }
    }
  }
  return { labels, count: label };
}

interface Piece {
  area: number;
  bounds: MaskBounds;
}

/** Area and bounds of the `mask` pixels under each label (index = label). */
function measurePieces(
  mask: Uint8Array,
  labels: Int32Array,
  count: number,
  width: number,
  from: number,
  to: number,
): Piece[] {
  const pieces: Piece[] = Array.from({ length: count + 1 }, () => ({
    area: 0,
    bounds: { xMin: width, yMin: to, xMax: -1, yMax: -1 },
  }));
  for (let i = from * width; i < to * width; i++) {
    if (!mask[i] || !labels[i]) continue;
    const piece = pieces[labels[i]];
    const x = i % width;
    const y = (i - x) / width;
    piece.area++;
    if (x < piece.bounds.xMin) piece.bounds.xMin = x;
    if (x > piece.bounds.xMax) piece.bounds.xMax = x;
    if (y < piece.bounds.yMin) piece.bounds.yMin = y;
    if (y > piece.bounds.yMax) piece.bounds.yMax = y;
  }
  return pieces;
}

/** Copy the `mask` pixels whose label is in `keep` into a new garment mask. */
function collect(
  mask: Uint8Array,
  labels: Int32Array,
  keep: ReadonlySet<number>,
  pieces: readonly Piece[],
  width: number,
  from: number,
  to: number,
): GarmentMask {
  const out = new Uint8Array(mask.length);
  for (let i = from * width; i < to * width; i++) {
    if (mask[i] && keep.has(labels[i])) out[i] = 1;
  }
  const bounds: MaskBounds = { xMin: width, yMin: to, xMax: -1, yMax: -1 };
  let area = 0;
  for (const label of keep) {
    const piece = pieces[label];
    area += piece.area;
    bounds.xMin = Math.min(bounds.xMin, piece.bounds.xMin);
    bounds.yMin = Math.min(bounds.yMin, piece.bounds.yMin);
    bounds.xMax = Math.max(bounds.xMax, piece.bounds.xMax);
    bounds.yMax = Math.max(bounds.yMax, piece.bounds.yMax);
  }
  return { mask: out, bounds, area };
}

const biggest = (pieces: readonly Piece[]): number => {
  let best = 0;
  for (let label = 1; label < pieces.length; label++) {
    if (pieces[label].area > (best ? pieces[best].area : 0)) best = label;
  }
  return best;
};

/** The biggest 4-connected piece of the mask within rows [yStart, yEnd). */
export function largestComponent(
  mask: Uint8Array,
  width: number,
  height: number,
  yStart = 0,
  yEnd = height,
): GarmentMask | null {
  const from = Math.max(0, yStart);
  const to = Math.min(height, yEnd);
  if (from >= to) return null;
  const { labels, count } = labelComponents(mask, width, from, to);
  const pieces = measurePieces(mask, labels, count, width, from, to);
  const best = biggest(pieces);
  return best ? collect(mask, labels, new Set([best]), pieces, width, from, to) : null;
}

/**
 * The main garment within rows [yStart, yEnd): the largest group of pieces
 * that lie within `gap` pixels of each other, plus any other group of at least
 * SIDE_PIECE_FRACTION of its area that sits mostly within its columns (a hem
 * or sleeve cut off by a forearm). Only mask pixels are returned; the gaps
 * between pieces stay empty.
 */
export function mainGarment(
  mask: Uint8Array,
  width: number,
  height: number,
  yStart: number,
  yEnd: number,
  gap: number,
): GarmentMask | null {
  const from = Math.max(0, yStart);
  const to = Math.min(height, yEnd);
  if (from >= to) return null;
  // Join pieces across narrow gaps by labelling a grown copy of the mask.
  const joined = gap > 0 ? dilate(mask, width, height, gap) : mask;
  const { labels, count } = labelComponents(joined, width, from, to);
  const pieces = measurePieces(mask, labels, count, width, from, to);
  const best = biggest(pieces);
  if (!best) return null;

  const main = pieces[best];
  const keep = new Set([best]);
  for (let label = 1; label <= count; label++) {
    const piece = pieces[label];
    if (label === best || piece.area < main.area * SIDE_PIECE_FRACTION) continue;
    const overlap =
      Math.min(piece.bounds.xMax, main.bounds.xMax) -
      Math.max(piece.bounds.xMin, main.bounds.xMin) +
      1;
    if (overlap * 2 >= piece.bounds.xMax - piece.bounds.xMin + 1) keep.add(label);
  }
  return collect(mask, labels, keep, pieces, width, from, to);
}

/**
 * The row in `band` where the average colour of the clothes changes most from
 * the rows just above to the rows just below, or null if no change reaches
 * MIN_WAIST_CONTRAST (one colour head to toe, or too few clothes pixels).
 */
export function waistRow(
  rgba: Uint8ClampedArray,
  mask: Uint8Array,
  width: number,
  height: number,
  band: SplitBand,
): number | null {
  const yFrom = Math.max(1, Math.round(band.yFrom));
  const yTo = Math.min(height - 1, Math.round(band.yTo));
  const xFrom = Math.max(0, Math.round(band.xFrom));
  const xTo = Math.min(width, Math.round(band.xTo));
  if (yTo - yFrom < 2 || xTo - xFrom < 2) return null;

  // Colour sums per row over the clothes pixels in the band's columns.
  const window = Math.max(2, Math.round(height * 0.03));
  const lo = Math.max(0, yFrom - window);
  const hi = Math.min(height, yTo + window);
  const sums = new Float64Array((hi - lo) * 4);
  for (let y = lo; y < hi; y++) {
    const s = (y - lo) * 4;
    for (let x = xFrom; x < xTo; x++) {
      const i = y * width + x;
      if (!mask[i]) continue;
      sums[s] += rgba[i * 4];
      sums[s + 1] += rgba[i * 4 + 1];
      sums[s + 2] += rgba[i * 4 + 2];
      sums[s + 3]++;
    }
  }
  const minCount = window * (xTo - xFrom) * 0.25;
  const average = (a: number, b: number): [number, number, number] | null => {
    let r = 0;
    let g = 0;
    let bl = 0;
    let n = 0;
    for (let y = Math.max(lo, a); y < Math.min(hi, b); y++) {
      const s = (y - lo) * 4;
      r += sums[s];
      g += sums[s + 1];
      bl += sums[s + 2];
      n += sums[s + 3];
    }
    return n >= minCount ? [r / n, g / n, bl / n] : null;
  };

  let bestRow: number | null = null;
  let bestContrast = MIN_WAIST_CONTRAST;
  for (let y = yFrom; y < yTo; y++) {
    const above = average(y - window, y);
    const below = average(y, y + window);
    if (!above || !below) continue;
    const contrast = Math.hypot(above[0] - below[0], above[1] - below[1], above[2] - below[2]);
    if (contrast > bestContrast) {
      bestContrast = contrast;
      bestRow = y;
    }
  }
  return bestRow;
}

/** Bottom row of the largest face-skin blob; stray face-labelled pixels elsewhere (a hand) don't count. */
function faceBottom(categories: Uint8Array, width: number, height: number): number | null {
  const face = new Uint8Array(width * height);
  for (let i = 0; i < face.length; i++) {
    if (categories[i] === CATEGORY.FACE_SKIN) face[i] = 1;
  }
  return largestComponent(face, width, height)?.bounds.yMax ?? null;
}

/**
 * Build the top and bottom garment masks for one photo. See the privacy rules
 * at the top of this file.
 */
export function extractGarments(input: ExtractInput): ExtractResult {
  const { categories, width, height, neckY, splitY, splitBand, rgba } = input;
  const size = width * height;

  // Rule 2: find the chin line. The segmenter's own face wins; the pose
  // estimate only stands in when there is none.
  const faceY = faceBottom(categories, width, height);
  const chinMargin = Math.ceil(height * CHIN_MARGIN_FRACTION);
  const chinY = faceY !== null ? faceY + 1 + chinMargin : neckY === null ? null : Math.ceil(neckY);
  if (chinY === null) return { top: null, bottom: null, reason: "no-chin-line" };

  // Rule 1 + 2: clothes pixels below the chin line only.
  const clothes = new Uint8Array(size);
  for (let i = Math.max(0, chinY) * width; i < size; i++) {
    if (categories[i] === CATEGORY.CLOTHES) clothes[i] = 1;
  }

  // Rule 3.
  const guard = Math.max(1, Math.round(width * SKIN_GUARD_FRACTION));
  clearNear(clothes, categories, width, height, PERSON_PIXELS, guard);
  const mask = erode(clothes, width, height);

  // The top ends at the colour change near the waist if there is one,
  // otherwise just below the pose's hip line.
  const waist =
    splitY !== null && splitBand && rgba ? waistRow(rgba, mask, width, height, splitBand) : null;
  const split = waist ?? splitY;

  // Rule 4, per half.
  const minArea = size * MIN_AREA_FRACTION;
  const gap = Math.max(1, Math.round(width * JOIN_GAP_FRACTION));
  const divide = split === null ? height : Math.min(height, Math.max(chinY, Math.round(split)));
  const keep = (piece: GarmentMask | null) => (piece && piece.area >= minArea ? piece : null);
  let top = keep(mainGarment(mask, width, height, 0, divide, gap));
  let bottom = keep(mainGarment(mask, width, height, divide, height, gap));

  // A hip line with nothing above it means the split was wrong (e.g. a dress
  // read as all "bottom"): hang the one piece as a top instead.
  if (!top && bottom) {
    top = keep(mainGarment(mask, width, height, 0, height, gap));
    bottom = null;
  }

  return { top, bottom, reason: top ? null : "no-clothes" };
}

/**
 * Per-pixel categories from the segmenter's per-class confidence masks,
 * upsampled bilinearly to the frame size, so garment edges follow the
 * model's soft boundary instead of its coarse 256-pixel grid.
 */
export function categoriesFromConfidences(
  confidences: readonly Float32Array[],
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
): Uint8Array {
  const out = new Uint8Array(width * height);
  const sx = sourceWidth / width;
  const sy = sourceHeight / height;
  for (let y = 0; y < height; y++) {
    const fy = Math.min(sourceHeight - 1, Math.max(0, (y + 0.5) * sy - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(sourceHeight - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < width; x++) {
      const fx = Math.min(sourceWidth - 1, Math.max(0, (x + 0.5) * sx - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(sourceWidth - 1, x0 + 1);
      const tx = fx - x0;
      const a = y0 * sourceWidth + x0;
      const b = y0 * sourceWidth + x1;
      const c = y1 * sourceWidth + x0;
      const d = y1 * sourceWidth + x1;
      let best = 0;
      let bestScore = -Infinity;
      for (let k = 0; k < confidences.length; k++) {
        const m = confidences[k];
        const score = (m[a] * (1 - tx) + m[b] * tx) * (1 - ty) + (m[c] * (1 - tx) + m[d] * tx) * ty;
        if (score > bestScore) {
          bestScore = score;
          best = k;
        }
      }
      out[y * width + x] = best;
    }
  }
  return out;
}

/** A pose landmark in normalized image coordinates. */
export interface PosePoint {
  x: number;
  y: number;
  visibility?: number;
}

const LEFT_SHOULDER = 11;
const RIGHT_SHOULDER = 12;
const LEFT_HIP = 23;
const RIGHT_HIP = 24;
const MIN_VISIBILITY = 0.5;
/** Shirts hang a little below the hip joints. */
const HEM_BELOW_HIPS = 0.1;
/** The neck fallback sits this share of the shoulder width above the shoulders. */
const NECK_ABOVE_SHOULDERS = 0.12;
/** Waist search band around the hip joints, as shares of the torso length. */
const WAIST_ABOVE_HIPS = 0.45;
const WAIST_BELOW_HIPS = 0.35;

const seen = (point: PosePoint | undefined): point is PosePoint =>
  !!point && (point.visibility ?? 1) >= MIN_VISIBILITY && point.y >= 0 && point.y <= 1;

export interface PoseCutLines {
  neckY: number | null;
  splitY: number | null;
  /** Where to look for the shirt-to-trousers colour change. */
  splitBand: SplitBand | null;
}

/**
 * Rows (in pixels) used to cut the photo: `neckY` backs up the chin line,
 * `splitY` divides top from bottom, and `splitBand` is the stretch of torso
 * where the real waist can be. Each is null when the joints aren't visible.
 */
export function poseCutLines(
  landmarks: readonly PosePoint[] | undefined,
  width: number,
  height: number,
): PoseCutLines {
  const ls = landmarks?.[LEFT_SHOULDER];
  const rs = landmarks?.[RIGHT_SHOULDER];
  if (!seen(ls) || !seen(rs)) return { neckY: null, splitY: null, splitBand: null };

  const shoulderY = ((ls.y + rs.y) / 2) * height;
  const shoulderWidth = Math.abs(ls.x - rs.x) * width;
  const neckY = Math.max(0, shoulderY - shoulderWidth * NECK_ABOVE_SHOULDERS);

  const lh = landmarks?.[LEFT_HIP];
  const rh = landmarks?.[RIGHT_HIP];
  if (!seen(lh) || !seen(rh)) return { neckY, splitY: null, splitBand: null };

  const hipY = ((lh.y + rh.y) / 2) * height;
  const torso = hipY - shoulderY;
  if (torso <= 0) return { neckY, splitY: null, splitBand: null };
  return {
    neckY,
    splitY: hipY + torso * HEM_BELOW_HIPS,
    // Columns between the hip joints, so hanging sleeves don't blur the colours.
    splitBand: {
      yFrom: hipY - torso * WAIST_ABOVE_HIPS,
      yTo: hipY + torso * WAIST_BELOW_HIPS,
      xFrom: Math.min(lh.x, rh.x) * width,
      xTo: Math.max(lh.x, rh.x) * width,
    },
  };
}
