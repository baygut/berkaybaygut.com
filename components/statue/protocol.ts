// Messages between the statue scene (main thread) and the paint simulation (worker).

export type ToWorker =
  | { type: 'init'; positions: Float32Array; index: Uint32Array; warmSeconds: number }
  | { type: 'run'; running: boolean }
  | { type: 'return'; paint?: Float32Array; drops?: Float32Array; streams?: Float32Array };

export type FromWorker =
  | { type: 'geometry'; positions: Float32Array; index: Uint32Array }
  | {
      type: 'frame';
      /** Per vertex (PAINT_STRIDE): log reflectance r, g, b, thickness, surface slope x, y, z, unused. */
      paint: Float32Array;
      /** Per drop (DROP_STRIDE): x, y, z, vx, vy, vz, log r, log g, log b, volume. */
      drops: Float32Array;
      dropCount: number;
      /** Per stream, STREAM_POINTS samples top to impact (STREAM_STRIDE): x, y, z, radius. */
      streams: Float32Array;
    };

export const PAINT_STRIDE = 8;
export const DROP_STRIDE = 10;
export const MAX_DROPS = 3000;
export const STREAM_COUNT = 3;
export const STREAM_POINTS = 56;
export const STREAM_STRIDE = 4;
export const GRAVITY = -3.2;

/** Red, yellow, blue as linear-ish reflectance. */
export const PIGMENTS: readonly [number, number, number][] = [
  [0.86, 0.07, 0.05],
  [0.97, 0.74, 0.04],
  [0.03, 0.2, 0.78],
];
