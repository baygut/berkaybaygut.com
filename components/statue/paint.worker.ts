/// <reference lib="webworker" />
// Paint simulation. Runs off the main thread so scrolling and input stay smooth.
//
// Globs of red, yellow and blue paint are thrown at the statue from random
// directions on real ballistic arcs. Where a glob lands it leaves a thick splat
// shaped by the impact, and throws splash droplets along the surface.
//
// Surface: the mesh is a graph of vertices, each holding a paint thickness and a
// colour stored as log reflectance. Wet paint above a thin film flows to lower
// neighbours (steepest paths win, so it forms rivulets) and slowly soaks in; the
// film itself stays, so the statue keeps colouring in the longer you watch.
// Overhangs let heavy paint fall as drips. Mixing is a volume-weighted average in
// log space, which behaves like pigment: blue and yellow make green, not grey.

import {
  DROP_STRIDE,
  GRAVITY,
  KIND_DROP,
  KIND_GLOB,
  MAX_DROPS,
  PAINT_STRIDE,
  PIGMENTS,
  type FromWorker,
  type ToWorker,
} from './protocol';

const ctx = self as unknown as DedicatedWorkerGlobalScope;

const FILM = 0.006; // paint that stays on the surface for good
const DRIP = 0.03; // wet thickness at which an overhang lets go
const FLOW = 0.4; // share of the wet excess that moves per step
const SOAK = 0.992; // wet excess soaks in, so runs end and leave colour behind
const MAXT = 0.05;
const DISPLACE = 0.9; // must match the vertex shader
const STEP = 1 / 30;
const CELL = 0.02;
const THROW_EVERY = 0.38; // mean seconds between globs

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
let targets: Uint32Array;
const grid = new Map<number, number[]>();

type Drop = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  l: [number, number, number];
  amt: number;
  kind: number;
  seed: number;
  from: number;
  age: number;
  radius: number;
};
const drops: Drop[] = [];

let running = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextThrow = 0;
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
  const t: number[] = [];
  for (let i = 0; i < N; i++) {
    const key = hash(
      Math.floor(pos[i * 3] / CELL),
      Math.floor(pos[i * 3 + 1] / CELL),
      Math.floor(pos[i * 3 + 2] / CELL)
    );
    const list = grid.get(key);
    if (list) list.push(i);
    else grid.set(key, [i]);
    // Anything above the base, facing outwards or up, can be a target.
    if (pos[i * 3 + 1] > 0.22 && nrm[i * 3 + 1] > -0.4) t.push(i);
  }
  targets = new Uint32Array(t);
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

/** A small speck: the vertex and its ring of neighbours. */
function speck(i: number, thickness: number, l: readonly [number, number, number]) {
  addPaint(i, thickness, l);
  for (let k = off[i]; k < off[i + 1]; k++) addPaint(nbr[k], thickness * 0.5, l);
}

/** A glob's splat: thick in the middle, thinning out, only on faces the glob hit. */
function splatImpact(
  hx: number,
  hy: number,
  hz: number,
  dir: [number, number, number],
  radius: number,
  peak: number,
  l: readonly [number, number, number]
) {
  const cx = Math.floor(hx / CELL),
    cy = Math.floor(hy / CELL),
    cz = Math.floor(hz / CELL);
  const reach = Math.ceil(radius / CELL);
  const r2 = radius * radius;
  for (let a = -reach; a <= reach; a++)
    for (let b = -reach; b <= reach; b++)
      for (let c = -reach; c <= reach; c++) {
        const list = grid.get(hash(cx + a, cy + b, cz + c));
        if (!list) continue;
        for (const i of list) {
          const facing = nrm[i * 3] * dir[0] + nrm[i * 3 + 1] * dir[1] + nrm[i * 3 + 2] * dir[2];
          if (facing > 0.2) continue; // the back side of a cap brim or an ear
          const dx = pos[i * 3] - hx,
            dy = pos[i * 3 + 1] - hy,
            dz = pos[i * 3 + 2] - hz;
          const d2 = (dx * dx + dy * dy + dz * dz) / r2;
          if (d2 >= 1) continue;
          // Ragged edge, so splats are not perfect circles.
          const ragged = 0.75 + 0.5 * Math.random();
          addPaint(i, peak * Math.pow(1 - d2, 1.6) * ragged, l);
        }
      }
}

function spawn(d: Omit<Drop, 'age' | 'seed'>) {
  if (drops.length >= MAX_DROPS) return;
  drops.push({ ...d, age: 0, seed: Math.random() });
}

function throwGlob() {
  // Pick a target the glob can actually see from where it comes from.
  for (let attempt = 0; attempt < 24; attempt++) {
    const t = targets[Math.floor(Math.random() * targets.length)];
    // From the sides, the front and above. Never from below or straight behind.
    const theta = -0.15 * Math.PI + Math.random() * 1.3 * Math.PI; // z > 0 is the camera side
    const up = 0.05 + Math.random() * 0.85;
    const s = Math.sqrt(1 - up * up);
    const d = [Math.cos(theta) * s, up, Math.sin(theta) * s] as const;
    const facing = nrm[t * 3] * d[0] + nrm[t * 3 + 1] * d[1] + nrm[t * 3 + 2] * d[2];
    if (facing < 0.25) continue;
    const dist = 2.6;
    const ox = pos[t * 3] + d[0] * dist,
      oy = pos[t * 3 + 1] + d[1] * dist,
      oz = pos[t * 3 + 2] + d[2] * dist;
    const T = 0.55 + Math.random() * 0.35;
    const l = LOG_PIGMENTS[Math.floor(Math.random() * LOG_PIGMENTS.length)];
    spawn({
      x: ox,
      y: oy,
      z: oz,
      vx: (pos[t * 3] - ox) / T,
      vy: (pos[t * 3 + 1] - oy - 0.5 * GRAVITY * T * T) / T,
      vz: (pos[t * 3 + 2] - oz) / T,
      l: [l[0], l[1], l[2]],
      amt: 0.012 + Math.random() * 0.016,
      kind: KIND_GLOB,
      from: -1,
      radius: 0.07 + Math.random() * 0.07,
    });
    return;
  }
}

function hitGlob(o: Drop, j: number) {
  const speed = Math.hypot(o.vx, o.vy, o.vz) || 1;
  const dir: [number, number, number] = [o.vx / speed, o.vy / speed, o.vz / speed];
  splatImpact(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2], dir, o.radius, o.amt, o.l);
  // Splash: droplets skid along the surface and lift off it.
  const nx = nrm[j * 3],
    ny = nrm[j * 3 + 1],
    nz = nrm[j * 3 + 2];
  // Tangent basis at the hit.
  let tx = -nz,
    ty = 0,
    tz = nx;
  if (Math.hypot(tx, tz) < 0.1) {
    tx = 1;
    tz = 0;
  }
  const tl = Math.hypot(tx, ty, tz);
  tx /= tl;
  ty /= tl;
  tz /= tl;
  const bx = ny * tz - nz * ty,
    by = nz * tx - nx * tz,
    bz = nx * ty - ny * tx;
  // Keep some of the glob's sideways momentum.
  const vn = o.vx * nx + o.vy * ny + o.vz * nz;
  const sx = (o.vx - vn * nx) * 0.35,
    sy = (o.vy - vn * ny) * 0.35,
    sz = (o.vz - vn * nz) * 0.35;
  const count = 10 + Math.floor(Math.random() * 10);
  for (let s = 0; s < count; s++) {
    const ang = Math.random() * Math.PI * 2;
    const out = speed * (0.12 + Math.random() * 0.3);
    const lift = speed * (0.04 + Math.random() * 0.14);
    const c = Math.cos(ang),
      si = Math.sin(ang);
    spawn({
      x: pos[j * 3] + nx * 0.02 + (c * tx + si * bx) * o.radius * 0.5,
      y: pos[j * 3 + 1] + ny * 0.02 + (c * ty + si * by) * o.radius * 0.5,
      z: pos[j * 3 + 2] + nz * 0.02 + (c * tz + si * bz) * o.radius * 0.5,
      vx: (c * tx + si * bx) * out + nx * lift + sx,
      vy: (c * ty + si * by) * out + ny * lift + sy,
      vz: (c * tz + si * bz) * out + nz * lift + sz,
      l: o.l,
      amt: 0.0008 + 0.009 * Math.pow(Math.random(), 3),
      kind: KIND_DROP,
      from: j,
      radius: 0,
    });
  }
}

function moveDrops(dt: number) {
  for (let d = drops.length - 1; d >= 0; d--) {
    const o = drops[d];
    o.age += dt;
    const glob = o.kind === KIND_GLOB;
    const speed = Math.hypot(o.vx, o.vy, o.vz);
    const steps = Math.max(1, Math.ceil((speed * dt) / (CELL * 0.5)));
    const h = dt / steps;
    let hit = -1;
    for (let s = 0; s < steps && hit < 0; s++) {
      o.vy += GRAVITY * h;
      o.x += o.vx * h;
      o.y += o.vy * h;
      o.z += o.vz * h;
      // Only look for the surface near the statue.
      if (Math.abs(o.x) > 0.75 || Math.abs(o.z) > 0.75 || o.y > 1.12) continue;
      if (o.age < 0.05) continue;
      const j = nearest(o.x, o.y, o.z, glob ? 0.03 : 0.016);
      if (j >= 0 && (j !== o.from || o.age > 0.3)) hit = j;
    }
    if (glob && hit < 0 && Math.random() < 0.25) {
      // A glob sheds a few droplets as it flies.
      spawn({
        x: o.x,
        y: o.y,
        z: o.z,
        vx: o.vx * 0.85 + (Math.random() - 0.5) * 0.3,
        vy: o.vy * 0.85 + (Math.random() - 0.5) * 0.3,
        vz: o.vz * 0.85 + (Math.random() - 0.5) * 0.3,
        l: o.l,
        amt: 0.0008 + Math.random() * 0.002,
        kind: KIND_DROP,
        from: -1,
        radius: 0,
      });
    }
    if (hit >= 0) {
      if (glob) hitGlob(o, hit);
      else speck(hit, o.amt, o.l);
      drops.splice(d, 1);
    } else if (o.y < -0.05 || Math.abs(o.x) > 4 || Math.abs(o.z) > 4) drops.splice(d, 1);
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
    } else if (ex > DRIP) {
      outA[i] = ex;
      spawn({
        x: pos[i * 3],
        y: pos[i * 3 + 1] - 0.006,
        z: pos[i * 3 + 2],
        vx: 0,
        vy: 0,
        vz: 0,
        l: [LC[i * 3], LC[i * 3 + 1], LC[i * 3 + 2]],
        amt: ex,
        kind: KIND_DROP,
        from: i,
        radius: 0,
      });
    }
  }
  for (let i = 0; i < N; i++) {
    const keep = A[i] - outA[i];
    const na = keep + inA[i];
    if (inA[i] > 0)
      for (let c = 0; c < 3; c++) LC[i * 3 + c] = (LC[i * 3 + c] * keep + inL[i * 3 + c]) / na;
    // Only wet paint soaks in. The film stays.
    A[i] = na > FILM ? FILM + (na - FILM) * SOAK : na;
  }
}

function step() {
  nextThrow -= STEP;
  while (nextThrow <= 0) {
    throwGlob();
    nextThrow += -Math.log(1 - Math.random()) * THROW_EVERY; // random, like a crowd throwing
  }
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
    dropBuf[b + 9] = o.kind === KIND_GLOB ? o.radius : o.amt;
    dropBuf[b + 10] = o.kind;
    dropBuf[b + 11] = o.seed;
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
      freePaint.push(new Float32Array(N * PAINT_STRIDE));
      freeDrops.push(new Float32Array(MAX_DROPS * DROP_STRIDE));
    }
    // Warm start so the statue already has some colour on first view.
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
