// Layout of the hero's infinite photo grid. Everything is in "world" pixels;
// on phones the whole world is drawn at MOBILE_SCALE.

export const CELL = 280;
// How far a tile may sit outside the view before it wraps to the other side.
export const MARGIN = 420;
export const MOBILE_SCALE = 0.7;
const MOBILE_WIDTH = 768;

// Caption line (10px) plus its 8px gap above the photo.
const CAPTION_H = 18;
const MIN_TILE_W = 120;
const MAX_TILE_W = 160;
const SQUARE_SHARE = 0.15; // the rest are 4:5 portraits
const JITTER = 24;

// Small seeded generator, so a cell keeps the same size and offset every render.
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/**
 * One tile per cell, over a block of cells big enough that tiles can wrap
 * around the view (plus MARGIN on each side) without leaving gaps.
 */
export function buildGrid(images, viewW, viewH) {
  const scale = viewW < MOBILE_WIDTH ? MOBILE_SCALE : 1;
  const worldW = viewW / scale;
  const worldH = viewH / scale;
  const cols = Math.ceil((worldW + 2 * MARGIN) / CELL) + 1;
  const rows = Math.ceil((worldH + 2 * MARGIN) / CELL) + 1;

  const tiles = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const random = seeded(row * 1009 + col * 31 + 7);
      const width = Math.round(
        MIN_TILE_W + random() * (MAX_TILE_W - MIN_TILE_W),
      );
      const mediaHeight = Math.round(
        width * (random() < SQUARE_SHARE ? 1 : 1.25),
      );
      const imageIndex = images.length ? (row * cols + col) % images.length : 0;

      tiles.push({
        key: `${col}-${row}`,
        x: col * CELL + (CELL - width) / 2 + (random() - 0.5) * JITTER,
        y:
          row * CELL +
          (CELL - mediaHeight - CAPTION_H) / 2 +
          (random() - 0.5) * JITTER,
        width,
        mediaHeight,
        imageIndex,
      });
    }
  }

  return {
    scale,
    worldW,
    worldH,
    periodX: cols * CELL,
    periodY: rows * CELL,
    tiles,
  };
}

/** "+0012.40" / "−0003.00", as the camera readout shows it. */
export const formatCoordinate = (value) =>
  `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(2).padStart(7, "0")}`;
