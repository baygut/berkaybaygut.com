// Messages between the statue scene (main thread) and the paint simulation (worker).

export type ToWorker =
  | { type: 'init'; positions: Float32Array; index: Uint32Array; warmSeconds: number }
  | { type: 'run'; running: boolean }
  | { type: 'return'; paint?: Float32Array; drops?: Float32Array };

export type FromWorker =
  | { type: 'geometry'; positions: Float32Array; index: Uint32Array }
  | {
      type: 'frame';
      /** Per vertex (PAINT_STRIDE): log reflectance r, g, b, thickness, surface slope x, y, z, unused. */
      paint: Float32Array;
      /** Per drop (DROP_STRIDE): x, y, z, vx, vy, vz, log r, log g, log b, volume, kind, seed. */
      drops: Float32Array;
      dropCount: number;
    };

export const PAINT_STRIDE = 8;
export const DROP_STRIDE = 12;
export const MAX_DROPS = 3000;
export const GRAVITY = -3.2;

/** Drop kinds. */
export const KIND_DROP = 0; // splash spray and drips
export const KIND_GLOB = 1; // a thrown glob of paint

/** Red, yellow, blue as reflectance. */
export const PIGMENTS: readonly [number, number, number][] = [
  [0.86, 0.07, 0.05],
  [0.97, 0.74, 0.04],
  [0.03, 0.2, 0.78],
];
