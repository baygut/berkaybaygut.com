// Messages between the statue scene (main thread) and the paint simulation (worker).

export type ToWorker =
  | { type: 'init'; positions: Float32Array; index: Uint32Array; warmSeconds: number }
  | { type: 'run'; running: boolean }
  | { type: 'return'; paint?: Float32Array; drops?: Float32Array };

export type FromWorker =
  | { type: 'geometry'; positions: Float32Array; index: Uint32Array }
  | {
      type: 'frame';
      /** Per vertex: log reflectance (r, g, b) and paint thickness. */
      paint: Float32Array;
      /** Per drop: x, y, z, vy, log r, log g, log b, volume. */
      drops: Float32Array;
      dropCount: number;
    };

export const DROP_STRIDE = 8;
export const MAX_DROPS = 3500;
export const GRAVITY = -3.2;
