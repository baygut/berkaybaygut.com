/// <reference lib="webworker" />
// Paint simulation. Runs off the main thread so scrolling and input stay smooth.
//
// Model: the statue mesh is a graph of vertices. Each vertex holds a paint
// thickness and a colour stored as log reflectance. Paint above a thin film
// flows to lower neighbours (steepest paths win, so it forms rivulets). Where a
// vertex has no lower neighbour (an overhang like the cap brim, or the base),
// heavy paint falls off as a drop and lands wherever it hits next. Mixing is a
// volume-weighted average in log space, which behaves like pigment: blue and
// yellow make green, not grey.

import { DROP_STRIDE, GRAVITY, MAX_DROPS, type FromWorker, type ToWorker } from './protocol';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

const FILM = 0.0055; // paint that sticks to the surface
const DRIP = 0.012; // thickness at which an overhang lets go
const FLOW = 0.5; // share of the excess that moves per step
const DRY = 0.999925; // slow loss so coverage reaches a steady state
const MAXT = 0.045;
const STEP = 1 / 30;
const CELL = 0.02;
const SOURCE_Y = 2.6; // above the frame: paint arrives from nowhere

const PIGMENTS: [number, number, number][] = [
  [0.86, 0.07, 0.05], // red
  [0.97, 0.74, 0.04], // yellow
  [0.03, 0.2, 0.78], // blue
].map(([r, g, b]) => [Math.log(r), Math.log(g), Math.log(b)]);

let N = 0;
let pos: Float32Array;
let off: Uint32Array;
let nbr: Uint32Array;
let wDown: Float32Array;
let hasDown: Uint8Array;
let A: Float32Array;
let LC: Float32Array;
let outA: Float32Array;
let inA: Float32Array;
let inL: Float32Array;
const grid = new Map<number, number[]>();

type Drop = {
  x: number;
  y: number;
  z: number;
  vy: number;
  l: [number, number, number];
  amt: number;
  from: number;
  age: number;
};
const drops: Drop[] = [];

let running = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let t = 0;
const emitAcc = [0, 0, 0];
const freePaint: Float32Array[] = [];
const freeDrops: Float32Array[] = [];

const hash = (cx: number, cy: number, cz: number) =>
  (cx * 73856093) ^ (cy * 19349663) ^ (cz * 83492791);

function subdivide(p: Float32Array, ix: Uint32Array) {
  const nv = p.length / 3;
  const out: number[] = Array.from(p);
  const mid = new Map<number, number>();
  const m = (a: number, b: number) => {
    const k = a < b ? a * nv + b : b * nv + a;
    let v = mid.get(k);
    if (v === undefined) {
      v = out.length / 3;
      out.push(
        (p[a * 3] + p[b * 3]) / 2,
        (p[a * 3 + 1] + p[b * 3 + 1]) / 2,
        (p[a * 3 + 2] + p[b * 3 + 2]) / 2
      );
      mid.set(k, v);
    }
    return v;
  };
  const ni = new Uint32Array(ix.length * 4);
  let w = 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i],
      b = ix[i + 1],
      c = ix[i + 2];
    const ab = m(a, b),
      bc = m(b, c),
      ca = m(c, a);
    ni.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], w);
    w += 12;
  }
  return { positions: new Float32Array(out), index: ni };
}

function build(index: Uint32Array) {
  const deg = new Uint32Array(N);
  const seen = new Set<number>();
  const edges: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    for (let e = 0; e < 3; e++) {
      const a = index[i + e],
        b = index[i + ((e + 1) % 3)];
      const k = a < b ? a * N + b : b * N + a;
      if (seen.has(k)) continue;
      seen.add(k);
      edges.push(a, b);
      deg[a]++;
      deg[b]++;
    }
  }
  off = new Uint32Array(N + 1);
  for (let i = 0; i < N; i++) off[i + 1] = off[i] + deg[i];
  nbr = new Uint32Array(off[N]);
  const fill = off.slice(0, N);
  for (let e = 0; e < edges.length; e += 2) {
    nbr[fill[edges[e]]++] = edges[e + 1];
    nbr[fill[edges[e + 1]]++] = edges[e];
  }
  wDown = new Float32Array(off[N]);
  hasDown = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    let sum = 0;
    for (let k = off[i]; k < off[i + 1]; k++) {
      const j = nbr[k];
      const dy = pos[i * 3 + 1] - pos[j * 3 + 1];
      if (dy <= 0) continue;
      const d = Math.hypot(pos[i * 3] - pos[j * 3], dy, pos[i * 3 + 2] - pos[j * 3 + 2]);
      const w = Math.pow(dy / d, 5);
      wDown[k] = w;
      sum += w;
    }
    if (sum > 0) {
      hasDown[i] = 1;
      for (let k = off[i]; k < off[i + 1]; k++) wDown[k] /= sum;
    }
  }
  for (let i = 0; i < N; i++) {
    const key = hash(
      Math.floor(pos[i * 3] / CELL),
      Math.floor(pos[i * 3 + 1] / CELL),
      Math.floor(pos[i * 3 + 2] / CELL)
    );
    const list = grid.get(key);
    if (list) list.push(i);
    else grid.set(key, [i]);
  }
  A = new Float32Array(N);
  LC = new Float32Array(N * 3);
  outA = new Float32Array(N);
  inA = new Float32Array(N);
  inL = new Float32Array(N * 3);
}

function nearest(x: number, y: number, z: number, r: number) {
  let best = -1;
  let bd = r * r;
  const cx = Math.floor(x / CELL),
    cy = Math.floor(y / CELL),
    cz = Math.floor(z / CELL);
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++)
      for (let c = -1; c <= 1; c++) {
        const list = grid.get(hash(cx + a, cy + b, cz + c));
        if (!list) continue;
        for (const i of list) {
          const dx = pos[i * 3] - x,
            dy = pos[i * 3 + 1] - y,
            dz = pos[i * 3 + 2] - z;
          const d = dx * dx + dy * dy + dz * dz;
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
      }
  return best;
}

function addPaint(i: number, amt: number, l: [number, number, number]) {
  const a = A[i],
    na = a + amt;
  for (let c = 0; c < 3; c++) LC[i * 3 + c] = a > 0 ? (LC[i * 3 + c] * a + l[c] * amt) / na : l[c];
  A[i] = na;
}

function splat(i: number, amt: number, l: [number, number, number]) {
  const share = amt * 0.4;
  addPaint(i, share, l);
  const n = off[i + 1] - off[i];
  for (let k = off[i]; k < off[i + 1]; k++) addPaint(nbr[k], (amt - share) / n, l);
}

function emit(dt: number) {
  for (let k = 0; k < 3; k++) {
    // Each stream wanders on its own slow path, so the pattern never repeats.
    const x = Math.sin(t * (0.23 + k * 0.07) + k * 2.1) * 0.2 + (k - 1) * 0.08;
    const z = 0.05 + Math.sin(t * (0.17 + k * 0.05) + k) * 0.13;
    const rate = 210 + 50 * Math.sin(t * (0.9 + k * 0.3) + k * 1.7);
    emitAcc[k] += rate * dt;
    while (emitAcc[k] >= 1 && drops.length < MAX_DROPS) {
      emitAcc[k] -= 1;
      const lag = Math.random() * dt;
      const l = PIGMENTS[k];
      drops.push({
        x: x + (Math.random() - 0.5) * 0.012,
        y: SOURCE_Y - 2.5 * lag,
        z: z + (Math.random() - 0.5) * 0.012,
        vy: -2.5,
        l: [l[0], l[1], l[2]],
        amt: 0.0055,
        from: -1,
        age: 0.1,
      });
    }
    if (emitAcc[k] > 1) emitAcc[k] = 0;
  }
}

function moveDrops(dt: number) {
  for (let d = drops.length - 1; d >= 0; d--) {
    const o = drops[d];
    o.age += dt;
    const steps = Math.max(1, Math.ceil(Math.abs(o.vy * dt) / (CELL * 0.5)));
    const h = dt / steps;
    let hit = -1;
    for (let s = 0; s < steps && hit < 0; s++) {
      o.vy += GRAVITY * h;
      o.y += o.vy * h;
      if (o.age > 0.05 && o.y < 1.05) {
        const j = nearest(o.x, o.y, o.z, 0.016);
        if (j >= 0 && j !== o.from) hit = j;
      }
    }
    if (hit >= 0) {
      splat(hit, o.amt, o.l);
      drops.splice(d, 1);
    } else if (o.y < -0.05) drops.splice(d, 1);
  }
}

function flow() {
  outA.fill(0);
  inA.fill(0);
  inL.fill(0);
  for (let i = 0; i < N; i++) {
    const ex = A[i] - FILM;
    if (ex <= 0) continue;
    if (hasDown[i]) {
      const f = ex * FLOW;
      outA[i] = f;
      for (let k = off[i]; k < off[i + 1]; k++) {
        const w = wDown[k];
        if (w === 0) continue;
        const j = nbr[k],
          q = f * w;
        inA[j] += q;
        inL[j * 3] += q * LC[i * 3];
        inL[j * 3 + 1] += q * LC[i * 3 + 1];
        inL[j * 3 + 2] += q * LC[i * 3 + 2];
      }
    } else if (A[i] > DRIP && drops.length < MAX_DROPS) {
      outA[i] = ex;
      drops.push({
        x: pos[i * 3],
        y: pos[i * 3 + 1] - 0.004,
        z: pos[i * 3 + 2],
        vy: 0,
        l: [LC[i * 3], LC[i * 3 + 1], LC[i * 3 + 2]],
        amt: ex,
        from: i,
        age: 0,
      });
    }
  }
  for (let i = 0; i < N; i++) {
    const keep = A[i] - outA[i];
    const na = keep + inA[i];
    if (inA[i] > 0)
      for (let c = 0; c < 3; c++) LC[i * 3 + c] = (LC[i * 3 + c] * keep + inL[i * 3 + c]) / na;
    A[i] = na * DRY;
  }
}

function step() {
  t += STEP;
  emit(STEP);
  moveDrops(STEP);
  flow();
}

function post() {
  const paint = freePaint.pop();
  const dropBuf = freeDrops.pop();
  if (!paint || !dropBuf) {
    if (paint) freePaint.push(paint);
    if (dropBuf) freeDrops.push(dropBuf);
    return; // main thread is still busy with the last frame
  }
  for (let i = 0; i < N; i++) {
    paint[i * 4] = LC[i * 3];
    paint[i * 4 + 1] = LC[i * 3 + 1];
    paint[i * 4 + 2] = LC[i * 3 + 2];
    paint[i * 4 + 3] = Math.min(A[i], MAXT);
  }
  const count = Math.min(drops.length, MAX_DROPS);
  for (let d = 0; d < count; d++) {
    const o = drops[d],
      b = d * DROP_STRIDE;
    dropBuf[b] = o.x;
    dropBuf[b + 1] = o.y;
    dropBuf[b + 2] = o.z;
    dropBuf[b + 3] = o.vy;
    dropBuf[b + 4] = o.l[0];
    dropBuf[b + 5] = o.l[1];
    dropBuf[b + 6] = o.l[2];
    dropBuf[b + 7] = o.amt;
  }
  const msg: FromWorker = { type: 'frame', paint, drops: dropBuf, dropCount: count };
  ctx.postMessage(msg, [paint.buffer, dropBuf.buffer]);
}

function loop() {
  if (!running) return;
  const start = performance.now();
  step();
  post();
  timer = setTimeout(loop, Math.max(0, STEP * 1000 - (performance.now() - start)));
}

ctx.onmessage = (e: MessageEvent<ToWorker>) => {
  const msg = e.data;
  if (msg.type === 'init') {
    const sub = subdivide(msg.positions, msg.index);
    pos = sub.positions;
    N = pos.length / 3;
    build(sub.index);
    for (let i = 0; i < 2; i++) {
      freePaint.push(new Float32Array(N * 4));
      freeDrops.push(new Float32Array(MAX_DROPS * DROP_STRIDE));
    }
    // Warm start so the statue is already painted on first view.
    for (let s = 0; s < msg.warmSeconds / STEP; s++) step();
    const geometry: FromWorker = { type: 'geometry', positions: pos.slice(), index: sub.index };
    ctx.postMessage(geometry);
    post();
  } else if (msg.type === 'run') {
    running = msg.running;
    clearTimeout(timer);
    if (running) loop();
  } else if (msg.type === 'return') {
    if (msg.paint) freePaint.push(msg.paint);
    if (msg.drops) freeDrops.push(msg.drops);
  }
};
