/// <reference lib="webworker" />
// Paint simulation. Runs off the main thread so scrolling and input stay smooth.
//
// Pour: three continuous streams (red, yellow, blue) fall from above the frame.
// Each stream is traced as a ballistic curve whose points left the source at
// different times, so it bends when the source drifts and narrows as it speeds
// up (same flow, faster fluid, thinner rope). Where it hits the statue it
// deposits paint continuously and throws splash droplets.
//
// Surface: the mesh is a graph of vertices, each holding a paint thickness and a
// colour stored as log reflectance. Paint above a thin film flows to lower
// neighbours (steepest paths win, so it forms rivulets). Overhangs let heavy
// paint fall as drops. Mixing is a volume-weighted average in log space, which
// behaves like pigment: blue and yellow make green, not grey.

import {
  DROP_STRIDE,
  GRAVITY,
  MAX_DROPS,
  PAINT_STRIDE,
  PIGMENTS,
  STREAM_COUNT,
  STREAM_POINTS,
  STREAM_STRIDE,
  type FromWorker,
  type ToWorker,
} from './protocol';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

const FILM = 0.006; // paint that sticks to the surface
const DRIP = 0.032; // thickness at which an overhang lets go
const FLOW = 0.45; // share of the excess that moves per step
const DRY = 0.99993; // slow loss so coverage reaches a steady state
const MAXT = 0.05;
const DISPLACE = 0.9; // must match the vertex shader
const STEP = 1 / 30;
const CELL = 0.02;
const SOURCE_Y = 2.7; // above the frame: paint arrives from nowhere
const V0 = 1.2; // initial fall speed
const POUR = 2.6; // paint volume per second per stream
const RADIUS_K = 0.15; // stream radius at unit speed
const HISTORY = 240;

const LOG_PIGMENTS = PIGMENTS.map(
  ([r, g, b]) => [Math.log(r), Math.log(g), Math.log(b)] as [number, number, number]
);

let N = 0;
let pos: Float32Array;
let nrm: Float32Array;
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

// Top-down height map of the statue, for finding where a stream lands.
const HM = 220;
const HM_MIN = -0.75;
const HM_SIZE = 1.5;
const heights = new Float32Array(HM * HM).fill(-1);

type Drop = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  l: [number, number, number];
  amt: number;
  from: number;
  age: number;
};
const drops: Drop[] = [];

let running = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let t = 0;
let tick = 0;
const histX = new Float32Array(STREAM_COUNT * HISTORY);
const histZ = new Float32Array(STREAM_COUNT * HISTORY);
const histQ = new Float32Array(STREAM_COUNT * HISTORY);
const streamBuf = new Float32Array(STREAM_COUNT * STREAM_POINTS * STREAM_STRIDE);
const freePaint: Float32Array[] = [];
const freeDrops: Float32Array[] = [];
const freeStreams: Float32Array[] = [];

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
  // Vertex normals, for keeping paint slopes tangent to the surface.
  nrm = new Float32Array(N * 3);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3;
    const ux = pos[b] - pos[a],
      uy = pos[b + 1] - pos[a + 1],
      uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a],
      vy = pos[c + 1] - pos[a + 1],
      vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      nrm[v] += nx;
      nrm[v + 1] += ny;
      nrm[v + 2] += nz;
    }
  }
  for (let i = 0; i < N; i++) {
    const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1;
    nrm[i * 3] /= l;
    nrm[i * 3 + 1] /= l;
    nrm[i * 3 + 2] /= l;
  }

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
    const x = pos[i * 3],
      y = pos[i * 3 + 1],
      z = pos[i * 3 + 2];
    const key = hash(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL));
    const list = grid.get(key);
    if (list) list.push(i);
    else grid.set(key, [i]);
    const hx = Math.floor(((x - HM_MIN) / HM_SIZE) * HM),
      hz = Math.floor(((z - HM_MIN) / HM_SIZE) * HM);
    if (hx >= 0 && hx < HM && hz >= 0 && hz < HM && y > heights[hz * HM + hx])
      heights[hz * HM + hx] = y;
  }
  // Fill pinholes in the height map.
  const copy = heights.slice();
  for (let z = 1; z < HM - 1; z++)
    for (let x = 1; x < HM - 1; x++) {
      let m = copy[z * HM + x];
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) m = Math.max(m, copy[(z + dz) * HM + x + dx] - 0.004);
      heights[z * HM + x] = m;
    }
  A = new Float32Array(N);
  LC = new Float32Array(N * 3);
  outA = new Float32Array(N);
  inA = new Float32Array(N);
  inL = new Float32Array(N * 3);
}

function surfaceY(x: number, z: number) {
  const hx = Math.floor(((x - HM_MIN) / HM_SIZE) * HM),
    hz = Math.floor(((z - HM_MIN) / HM_SIZE) * HM);
  if (hx < 0 || hx >= HM || hz < 0 || hz >= HM) return -1;
  return heights[hz * HM + hx];
}

function nearest(x: number, y: number, z: number, r: number) {
  let best = -1;
  let bd = r * r;
  const cx = Math.floor(x / CELL),
    cy = Math.floor(y / CELL),
    cz = Math.floor(z / CELL);
  const reach = Math.ceil(r / CELL);
  for (let a = -reach; a <= reach; a++)
    for (let b = -reach; b <= reach; b++)
      for (let c = -reach; c <= reach; c++) {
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

function addPaint(i: number, amt: number, l: readonly [number, number, number]) {
  const a = A[i],
    na = a + amt;
  for (let c = 0; c < 3; c++) LC[i * 3 + c] = a > 0 ? (LC[i * 3 + c] * a + l[c] * amt) / na : l[c];
  A[i] = na;
}

// Spread over the vertex and two rings of neighbours, heavier in the middle.
const ring2 = new Set<number>();
function splat(i: number, amt: number, l: readonly [number, number, number], wide = false) {
  if (!wide) {
    const share = amt * 0.4;
    addPaint(i, share, l);
    const n = off[i + 1] - off[i];
    for (let k = off[i]; k < off[i + 1]; k++) addPaint(nbr[k], (amt - share) / n, l);
    return;
  }
  ring2.clear();
  for (let k = off[i]; k < off[i + 1]; k++) {
    const j = nbr[k];
    for (let q = off[j]; q < off[j + 1]; q++) ring2.add(nbr[q]);
  }
  ring2.delete(i);
  for (let k = off[i]; k < off[i + 1]; k++) ring2.delete(nbr[k]);
  const n1 = off[i + 1] - off[i];
  addPaint(i, amt * 0.25, l);
  for (let k = off[i]; k < off[i + 1]; k++) addPaint(nbr[k], (amt * 0.45) / n1, l);
  const n2 = ring2.size || 1;
  ring2.forEach((j) => addPaint(j, (amt * 0.3) / n2, l));
}

// Pour lands across the full width of the stream, heavier in the middle.
const disc: number[] = [];
const discW: number[] = [];
function splatDisc(
  x: number,
  y: number,
  z: number,
  radius: number,
  amt: number,
  l: readonly [number, number, number]
) {
  disc.length = 0;
  discW.length = 0;
  let total = 0;
  const cx = Math.floor(x / CELL),
    cy = Math.floor(y / CELL),
    cz = Math.floor(z / CELL);
  const reach = Math.ceil(radius / CELL);
  for (let a = -reach; a <= reach; a++)
    for (let b = -reach; b <= reach; b++)
      for (let c = -reach; c <= reach; c++) {
        const list = grid.get(hash(cx + a, cy + b, cz + c));
        if (!list) continue;
        for (const i of list) {
          if (nrm[i * 3 + 1] < -0.3) continue; // only surfaces the pour can reach
          const dx = pos[i * 3] - x,
            dz = pos[i * 3 + 2] - z,
            dy = pos[i * 3 + 1] - y;
          if (dy < -radius * 0.8) continue;
          const d2 = (dx * dx + dz * dz) / (radius * radius);
          if (d2 >= 1) continue;
          const w = 1 - d2;
          disc.push(i);
          discW.push(w);
          total += w;
        }
      }
  if (!total) return false;
  for (let n = 0; n < disc.length; n++) addPaint(disc[n], (amt * discW[n]) / total, l);
  return true;
}

// Each source wanders on its own slow path and pulses, so the pour never repeats.
function source(k: number, time: number) {
  const x = Math.sin(time * (0.21 + k * 0.06) + k * 2.1) * 0.19 + (k - 1) * 0.07;
  const z = 0.04 + Math.sin(time * (0.15 + k * 0.05) + k) * 0.12;
  const q = 1 + 0.35 * Math.sin(time * (0.7 + k * 0.23) + k * 1.7);
  return { x, z, q };
}

function recordSources() {
  const h = tick % HISTORY;
  for (let k = 0; k < STREAM_COUNT; k++) {
    const s = source(k, t);
    histX[k * HISTORY + h] = s.x;
    histZ[k * HISTORY + h] = s.z;
    histQ[k * HISTORY + h] = s.q;
  }
}

function pastSource(k: number, tau: number) {
  const back = Math.min(Math.round(tau / STEP), Math.min(tick, HISTORY - 1));
  const h = (((tick - back) % HISTORY) + HISTORY) % HISTORY;
  return { x: histX[k * HISTORY + h], z: histZ[k * HISTORY + h], q: histQ[k * HISTORY + h] };
}

const fallY = (tau: number) => SOURCE_Y - V0 * tau + 0.5 * GRAVITY * tau * tau;

function pour() {
  for (let k = 0; k < STREAM_COUNT; k++) {
    // March down the stream to find where it lands.
    let tauHit = 0;
    let hit = false;
    for (let tau = 0; tau < 1.6; tau += 0.004) {
      const p = pastSource(k, tau);
      const y = fallY(tau);
      if (y <= surfaceY(p.x, p.z) || y < -0.05) {
        tauHit = tau;
        hit = y > -0.05;
        break;
      }
      tauHit = tau;
    }
    for (let i = 0; i < STREAM_POINTS; i++) {
      const tau = (tauHit * i) / (STREAM_POINTS - 1);
      const p = pastSource(k, tau);
      const v = V0 - GRAVITY * tau;
      const b = (k * STREAM_POINTS + i) * STREAM_STRIDE;
      streamBuf[b] = p.x;
      streamBuf[b + 1] = fallY(tau);
      streamBuf[b + 2] = p.z;
      // Continuity: constant flow, faster fluid, thinner stream.
      streamBuf[b + 3] = (RADIUS_K * Math.sqrt(p.q)) / Math.sqrt(v);
    }
    if (!hit) continue;
    const end = pastSource(k, tauHit);
    const y = fallY(tauHit);
    const j = nearest(end.x, y, end.z, 0.08);
    if (j < 0) continue;
    const l = LOG_PIGMENTS[k];
    const lastR = streamBuf[(k * STREAM_POINTS + STREAM_POINTS - 1) * STREAM_STRIDE + 3];
    if (!splatDisc(end.x, y, end.z, lastR * 1.6, POUR * end.q * STEP, l))
      splat(j, POUR * end.q * STEP, l, true);
    // Splash: droplets thrown outward and up from the impact.
    const speed = V0 - GRAVITY * tauHit;
    const count = 5 + Math.floor(Math.random() * 6); // mostly fine spray
    for (let s = 0; s < count && drops.length < MAX_DROPS; s++) {
      const ang = Math.random() * Math.PI * 2;
      const out = (0.15 + Math.random() * 0.85) * speed * 0.12;
      drops.push({
        x: end.x + Math.cos(ang) * lastR * 1.1,
        y: y + 0.02,
        z: end.z + Math.sin(ang) * lastR * 1.1,
        vx: Math.cos(ang) * out + nrm[j * 3] * 0.15,
        vy: 0.05 + Math.random() * speed * 0.14,
        vz: Math.sin(ang) * out + nrm[j * 3 + 2] * 0.15,
        l: [l[0], l[1], l[2]],
        amt: 0.00004 + 0.0012 * Math.pow(Math.random(), 4),
        from: j,
        age: 0,
      });
    }
  }
}

function moveDrops(dt: number) {
  for (let d = drops.length - 1; d >= 0; d--) {
    const o = drops[d];
    o.age += dt;
    const speed = Math.hypot(o.vx, o.vy, o.vz);
    const steps = Math.max(1, Math.ceil((speed * dt) / (CELL * 0.5)));
    const h = dt / steps;
    let hit = -1;
    for (let s = 0; s < steps && hit < 0; s++) {
      o.vy += GRAVITY * h;
      o.x += o.vx * h;
      o.y += o.vy * h;
      o.z += o.vz * h;
      if (o.age > 0.06 && o.y < 1.08) {
        const j = nearest(o.x, o.y, o.z, 0.016);
        if (j >= 0 && (j !== o.from || o.age > 0.3)) hit = j;
      }
    }
    if (hit >= 0) {
      splat(hit, o.amt, o.l);
      drops.splice(d, 1);
    } else if (o.y < -0.05 || Math.abs(o.x) > 1.5 || Math.abs(o.z) > 1.5) drops.splice(d, 1);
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
        y: pos[i * 3 + 1] - 0.006,
        z: pos[i * 3 + 2],
        vx: 0,
        vy: 0,
        vz: 0,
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
  tick++;
  recordSources();
  pour();
  moveDrops(STEP);
  flow();
}

function post() {
  const paint = freePaint.pop();
  const dropBuf = freeDrops.pop();
  const streams = freeStreams.pop();
  if (!paint || !dropBuf || !streams) {
    if (paint) freePaint.push(paint);
    if (dropBuf) freeDrops.push(dropBuf);
    if (streams) freeStreams.push(streams);
    return; // main thread is still busy with the last frame
  }
  for (let i = 0; i < N; i++) {
    const b = i * PAINT_STRIDE;
    const ti = Math.min(A[i], MAXT);
    paint[b] = LC[i * 3];
    paint[b + 1] = LC[i * 3 + 1];
    paint[b + 2] = LC[i * 3 + 2];
    paint[b + 3] = ti;
    // Slope of the paint layer, so bulges catch highlights like real wet paint.
    let gx = 0,
      gy = 0,
      gz = 0;
    for (let k = off[i]; k < off[i + 1]; k++) {
      const j = nbr[k];
      const dx = pos[j * 3] - pos[i * 3],
        dy = pos[j * 3 + 1] - pos[i * 3 + 1],
        dz = pos[j * 3 + 2] - pos[i * 3 + 2];
      const d2 = dx * dx + dy * dy + dz * dz || 1e-9;
      const dt = (Math.min(A[j], MAXT) - ti) * DISPLACE;
      gx += (dt * dx) / d2;
      gy += (dt * dy) / d2;
      gz += (dt * dz) / d2;
    }
    const n = off[i + 1] - off[i] || 1;
    gx /= n;
    gy /= n;
    gz /= n;
    const dot = gx * nrm[i * 3] + gy * nrm[i * 3 + 1] + gz * nrm[i * 3 + 2];
    paint[b + 4] = gx - dot * nrm[i * 3];
    paint[b + 5] = gy - dot * nrm[i * 3 + 1];
    paint[b + 6] = gz - dot * nrm[i * 3 + 2];
    paint[b + 7] = 0;
  }
  const count = Math.min(drops.length, MAX_DROPS);
  for (let d = 0; d < count; d++) {
    const o = drops[d],
      b = d * DROP_STRIDE;
    dropBuf[b] = o.x;
    dropBuf[b + 1] = o.y;
    dropBuf[b + 2] = o.z;
    dropBuf[b + 3] = o.vx;
    dropBuf[b + 4] = o.vy;
    dropBuf[b + 5] = o.vz;
    dropBuf[b + 6] = o.l[0];
    dropBuf[b + 7] = o.l[1];
    dropBuf[b + 8] = o.l[2];
    dropBuf[b + 9] = o.amt;
  }
  streams.set(streamBuf);
  const msg: FromWorker = { type: 'frame', paint, drops: dropBuf, dropCount: count, streams };
  ctx.postMessage(msg, [paint.buffer, dropBuf.buffer, streams.buffer]);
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
      freePaint.push(new Float32Array(N * PAINT_STRIDE));
      freeDrops.push(new Float32Array(MAX_DROPS * DROP_STRIDE));
      freeStreams.push(new Float32Array(streamBuf.length));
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
    if (msg.streams) freeStreams.push(msg.streams);
  }
};
