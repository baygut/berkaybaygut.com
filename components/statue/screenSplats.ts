// Paint that hits the "glass" in front of the scene: a wet splat with satellite
// droplets and drips that run down, then it fades. Drawn on a 2D canvas overlay.

type Dot = { dx: number; dy: number; rx: number; ry: number; rot: number };
type Drip = { dx: number; width: number; len: number; max: number; speed: number };
type Splat = {
  x: number;
  y: number;
  r: number;
  fill: string;
  shade: string;
  age: number;
  body: Dot[];
  spray: Dot[];
  drips: Drip[];
};

const HOLD = 4.5; // seconds fully visible
const FADE = 2; // seconds to fade out
const MAX = 4;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class ScreenSplats {
  private ctx: CanvasRenderingContext2D | null;
  private splats: Splat[] = [];
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio, 2);
    this.canvas.width = Math.round(this.canvas.clientWidth * this.dpr);
    this.canvas.height = Math.round(this.canvas.clientHeight * this.dpr);
  }

  add(x: number, y: number, [r, g, b]: readonly [number, number, number]) {
    const base = Math.min(this.canvas.clientWidth, this.canvas.clientHeight);
    const radius = base * rand(0.11, 0.17);
    const c = (v: number, k = 1) => Math.round(Math.min(255, v * 255 * k));
    const body: Dot[] = [
      { dx: 0, dy: 0, rx: radius, ry: radius * rand(0.85, 1.05), rot: rand(0, Math.PI) },
    ];
    const lobes = 7 + Math.floor(Math.random() * 5);
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * Math.PI * 2 + rand(-0.3, 0.3);
      const d = radius * rand(0.55, 0.95);
      const lr = radius * rand(0.25, 0.5);
      body.push({
        dx: Math.cos(a) * d,
        dy: Math.sin(a) * d,
        rx: lr,
        ry: lr * rand(0.7, 1),
        rot: a,
      });
    }
    const spray: Dot[] = [];
    const sprayCount = 26 + Math.floor(Math.random() * 20);
    for (let i = 0; i < sprayCount; i++) {
      const a = rand(0, Math.PI * 2);
      const d = radius * rand(1.1, 2.4);
      const sr = radius * rand(0.025, 0.12) * (1.4 - d / (radius * 2.4));
      // Droplets flung outward are stretched along their path.
      spray.push({
        dx: Math.cos(a) * d,
        dy: Math.sin(a) * d,
        rx: sr * rand(1, 2.2),
        ry: sr,
        rot: a,
      });
    }
    const drips: Drip[] = [];
    const dripCount = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < dripCount; i++) {
      drips.push({
        dx: radius * rand(-0.7, 0.7),
        width: radius * rand(0.1, 0.2),
        len: 0,
        max: radius * rand(1.2, 3.2),
        speed: radius * rand(0.6, 1.4),
      });
    }
    this.splats.push({
      x,
      y,
      r: radius,
      fill: `rgb(${c(r)}, ${c(g)}, ${c(b)})`,
      shade: `rgb(${c(r, 0.55)}, ${c(g, 0.55)}, ${c(b, 0.55)})`,
      age: 0,
      body,
      spray,
      drips,
    });
    if (this.splats.length > MAX) this.splats.shift();
  }

  update(dt: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.splats.length === 0) return;
    for (const s of this.splats) {
      s.age += dt;
      for (const d of s.drips) {
        // Drips slow down as they run out of paint.
        d.len = Math.min(d.max, d.len + d.speed * dt * (1 - d.len / d.max + 0.05));
      }
    }
    this.splats = this.splats.filter((s) => s.age < HOLD + FADE);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    for (const s of this.splats) this.draw(ctx, s);
  }

  private draw(ctx: CanvasRenderingContext2D, s: Splat) {
    const fade = s.age < HOLD ? 1 : 1 - (s.age - HOLD) / FADE;
    // A quick "impact" pop in the first 120 ms.
    const pop = Math.min(1, s.age / 0.12);
    const k = 0.6 + 0.4 * pop;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade) * 0.92;
    ctx.translate(s.x, s.y);
    ctx.scale(k, k);

    const shape = (path: Path2D) => {
      for (const d of s.body) path.ellipse(d.dx, d.dy, d.rx, d.ry, d.rot, 0, Math.PI * 2);
      for (const d of s.drips) {
        path.rect(d.dx - d.width / 2, 0, d.width, s.r * 0.6 + d.len);
        path.ellipse(d.dx, s.r * 0.6 + d.len, d.width * 0.75, d.width * 0.85, 0, 0, Math.PI * 2);
      }
    };

    // Body, drips and spray share one fill so overlaps never double up.
    const body = new Path2D();
    shape(body);
    for (const d of s.spray) {
      body.moveTo(d.dx + d.rx, d.dy);
      body.ellipse(d.dx, d.dy, d.rx, d.ry, d.rot, 0, Math.PI * 2);
    }
    ctx.fillStyle = s.fill;
    ctx.fill(body, 'nonzero');

    // Wet look: darker rim at the bottom, bright highlight at the top left.
    const rim = ctx.createLinearGradient(0, -s.r, 0, s.r * 1.2);
    rim.addColorStop(0, 'rgba(0,0,0,0)');
    rim.addColorStop(1, s.shade);
    ctx.globalAlpha *= 0.35;
    ctx.fillStyle = rim;
    ctx.fill(body, 'nonzero');
    ctx.globalAlpha = Math.max(0, fade) * 0.55;
    const hl = ctx.createRadialGradient(
      -s.r * 0.35,
      -s.r * 0.4,
      0,
      -s.r * 0.35,
      -s.r * 0.4,
      s.r * 0.55
    );
    hl.addColorStop(0, 'rgba(255,255,255,0.9)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl;
    ctx.beginPath();
    ctx.ellipse(-s.r * 0.35, -s.r * 0.4, s.r * 0.5, s.r * 0.32, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  clear() {
    this.splats = [];
    this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
