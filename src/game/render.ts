import { BUILDINGS, type BuildingDef } from "./data";

// ── util ─────────────────────────────────────────────────────────────────
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgbCache = new Map<string, [number, number, number]>();
function hex(c: string): [number, number, number] {
  let v = rgbCache.get(c);
  if (!v) {
    v = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    rgbCache.set(c, v);
  }
  return v;
}
function mix(a: string, b: string, t: number): string {
  const ca = hex(a);
  const cb = hex(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  return `rgb(${r},${g},${bl})`;
}
function shade(c: string, t: number): string {
  return mix(c, t < 0 ? "#050a1e" : "#ffffff", Math.abs(t));
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

// ── partículas ───────────────────────────────────────────────────────────
type Particle = {
  kind: "coin" | "text" | "confetti" | "spark" | "dust" | "ripple" | "fw";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  text?: string;
  rot?: number;
  vr?: number;
};

interface Placed {
  def: BuildingDef;
  count: number;
  x: number;
  w: number;
  h: number;
  row: number;
  seed: number;
  builtAt: number;
}

const CYCLE = 140; // segundos para um dia completo

export class CityRenderer {
  private cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private dpr = 1;

  private placed: Placed[] = [];
  private haze: { x: number; w: number; h: number }[] = [];
  private stars: { x: number; y: number; s: number; p: number }[] = [];
  private clouds: { x: number; y: number; s: number; v: number; p: number }[] = [];
  private cars: { x: number; lane: number; v: number; c: string; len: number }[] = [];
  private particles: Particle[] = [];

  private pop = 0;
  private shake = 0;
  private tickAcc = 0;
  private lastSnap = "";

  constructor(canvas: HTMLCanvasElement) {
    this.cv = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.resize();
    this.initScenery();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.cv.width = Math.round(this.W * this.dpr);
    this.cv.height = Math.round(this.H * this.dpr);
    this.cv.style.width = this.W + "px";
    this.cv.style.height = this.H + "px";
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.initScenery();
    this.lastSnap = ""; // força re-layout no próximo setSnapshot
  }

  private initScenery() {
    const r = mulberry(4242);
    this.stars = Array.from({ length: 90 }, () => ({
      x: r() * this.W,
      y: r() * this.H * 0.5,
      s: 0.6 + r() * 1.5,
      p: r() * Math.PI * 2,
    }));
    this.clouds = Array.from({ length: 6 }, (_, i) => ({
      x: r() * this.W,
      y: this.H * (0.05 + r() * 0.22),
      s: 0.7 + r() * 0.9,
      v: 4 + r() * 7,
      p: i,
    }));
    this.haze = [];
    let hx = -20;
    while (hx < this.W + 40) {
      const w = 22 + r() * 46;
      this.haze.push({ x: hx, w, h: 26 + r() * 78 });
      hx += w + 2 + r() * 10;
    }
    const carColors = ["#ff5d5d", "#ffd23f", "#4ee38d", "#59c2ff", "#f76fb1", "#ffffff"];
    this.cars = Array.from({ length: 12 }, () => ({
      x: r() * this.W,
      lane: r() > 0.5 ? 0 : 1,
      v: 30 + r() * 55,
      c: carColors[Math.floor(r() * carColors.length)],
      len: 16 + r() * 12,
    }));
  }

  groundY() {
    return this.H * 0.57;
  }
  roadH() {
    return Math.max(24, this.H * 0.045);
  }

  /** Redistribui prédios quando counts mudam */
  setSnapshot(counts: number[], now: number) {
    const key = counts.join(",") + "|" + this.W;
    if (key === this.lastSnap) return;
    const changedDefs = new Set<number>();
    const oldByKey = new Map<string, Placed>();
    for (const p of this.placed) oldByKey.set(p.def.id + ":" + p.row, p);

    this.lastSnap = key;
    const u = clamp(this.W / 30, 9, 22);
    const rows = [
      { x: 6, y: this.groundY(), scale: 1 },
      { x: 24, y: this.groundY() - 12, scale: 0.74 },
    ];
    const placed: Placed[] = [];
    let row = 0;

    for (let di = 0; di < BUILDINGS.length; di++) {
      const c = counts[di] || 0;
      if (c <= 0) continue;
      const def = BUILDINGS[di];
      const w = def.wu * u * rows[Math.min(row, 1)].scale;
      if (rows[row].x + w > this.W - 6) {
        row++;
        if (row >= rows.length) break;
      }
      const rr = rows[row];
      const wReal = def.wu * u * rr.scale;
      if (rr.x + wReal > this.W - 6) break;
      const grow = (Math.min(c, 30) / 30) * (def.hMax - def.hMin);
      const h = (def.hMin + grow) * rr.scale;
      const prev = oldByKey.get(def.id + ":" + row);
      placed.push({
        def,
        count: c,
        x: rr.x,
        w: wReal,
        h,
        row,
        seed: di * 131 + row * 17,
        builtAt: prev && Math.abs(prev.h - h) < 2 ? prev.builtAt : now - (prev ? 1 : 0),
      });
      if (!prev) changedDefs.add(placed.length - 1);
      rr.x += wReal + 3 + u * 0.25;
    }
    this.placed = placed;
    // poeira nos prédios novos
    for (const idx of changedDefs) {
      const p = this.placed[idx];
      if (p) this.dustBurst(p.x + p.w / 2, this.groundY());
    }
  }

  private addP(p: Particle) {
    if (this.particles.length > 340) this.particles.shift();
    this.particles.push(p);
  }

  tapFx(x: number, y: number, amountText: string, combo: number) {
    const r = mulberry(Math.floor(Math.random() * 1e9));
    this.addP({ kind: "ripple", x, y, vx: 0, vy: 0, life: 0, maxLife: 0.4, size: 10 + combo, color: "#ffd23f" });
    const n = 6 + Math.min(combo, 8);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 1.8;
      const sp = 90 + r() * 130;
      this.addP({
        kind: "coin",
        x: x + (r() - 0.5) * 18,
        y: y + (r() - 0.5) * 10,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        maxLife: 0.75 + r() * 0.3,
        size: 5 + r() * 4,
        color: r() > 0.25 ? "#ffd23f" : "#ff9f45",
      });
    }
    this.addP({
      kind: "text",
      x: x + (r() - 0.5) * 24,
      y: y - 14,
      vx: 0,
      vy: -46,
      life: 0,
      maxLife: 1.0,
      size: combo > 8 ? 19 : 15,
      color: combo > 8 ? "#ff9f45" : "#ffe08a",
      text: amountText,
    });
  }

  celebrate(kind: "buy" | "upgrade" | "levelup" | "achieve") {
    const r = mulberry(Math.floor(Math.random() * 1e9));
    const gx = this.placed.length ? this.placed[this.placed.length - 1] : null;
    if (kind === "buy") {
      const cx = gx ? gx.x + gx.w / 2 : this.W / 2;
      const cy = this.groundY() - (gx ? gx.h : 60);
      this.confetti(cx, cy, 26, r);
      this.dustBurst(cx, this.groundY());
      this.shake = Math.min(this.shake + 5, 9);
    } else if (kind === "upgrade") {
      for (let i = 0; i < 18; i++) {
        const a = r() * Math.PI * 2;
        const sp = 60 + r() * 160;
        this.addP({
          kind: "spark",
          x: this.W / 2,
          y: this.H * 0.3,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          life: 0,
          maxLife: 0.8,
          size: 2 + r() * 3,
          color: ["#ffd23f", "#4ee38d", "#59c2ff"][i % 3],
        });
      }
    } else if (kind === "levelup") {
      for (let f = 0; f < 3; f++) {
        this.addP({
          kind: "fw",
          x: this.W * (0.25 + f * 0.25),
          y: this.groundY(),
          vx: (r() - 0.5) * 30,
          vy: -(this.H * 0.55 + r() * 80) / 1.1,
          life: 0,
          maxLife: 1.1,
          size: 3,
          color: ["#ff5d5d", "#ffd23f", "#4ee38d", "#59c2ff", "#f76fb1"][f % 5],
        });
      }
      this.shake = Math.min(this.shake + 7, 12);
    } else {
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.4;
        const sp = 70 + r() * 120;
        this.addP({
          kind: "spark",
          x: this.W / 2,
          y: this.H * 0.16,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0,
          maxLife: 0.9,
          size: 2 + r() * 3,
          color: "#ffd23f",
        });
      }
    }
  }

  private confetti(x: number, y: number, n: number, r: () => number) {
    const colors = ["#ff5d5d", "#ffd23f", "#4ee38d", "#59c2ff", "#f76fb1", "#ff9f45"];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.6;
      const sp = 120 + r() * 190;
      this.addP({
        kind: "confetti",
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        maxLife: 1.1 + r() * 0.5,
        size: 3 + r() * 4,
        color: colors[i % colors.length],
        rot: r() * Math.PI,
        vr: (r() - 0.5) * 12,
      });
    }
  }

  private dustBurst(x: number, y: number) {
    const r = mulberry(Math.floor(Math.random() * 1e9));
    for (let i = 0; i < 10; i++) {
      this.addP({
        kind: "dust",
        x: x + (r() - 0.5) * 40,
        y: y - r() * 8,
        vx: (r() - 0.5) * 70,
        vy: -20 - r() * 40,
        life: 0,
        maxLife: 0.6 + r() * 0.3,
        size: 4 + r() * 7,
        color: "#c9b8a0",
      });
    }
  }

  // ── ciclo de dia ─────────────────────────────────────────────────────
  private phase(now: number) {
    const p = (now % CYCLE) / CYCLE; // 0..1 ; 0 = meio-dia
    let night: number;
    if (p < 0.4) night = 0;
    else if (p < 0.55) night = smooth((p - 0.4) / 0.15);
    else if (p < 0.85) night = 1;
    else night = 1 - smooth((p - 0.85) / 0.15);
    return { p, night };
  }

  private skyColors(night: number): [string, string, string] {
    const day: [string, string, string] = ["#1e7df0", "#58b6ff", "#bfeaff"];
    const ng: [string, string, string] = ["#060b22", "#0e1c4a", "#243a72"];
    return [mix(day[0], ng[0], night), mix(day[1], ng[1], night), mix(day[2], ng[2], night)];
  }

  // ── frame ────────────────────────────────────────────────────────────
  frame(dt: number, now: number) {
    const { ctx, W, H } = this;
    const { p, night } = this.phase(now);
    const gy = this.groundY();
    const rh = this.roadH();

    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= Math.pow(0.0025, dt);
    } else this.shake = 0;

    // céu
    const [top, midC, hor] = this.skyColors(night);
    const g = ctx.createLinearGradient(0, 0, 0, gy + rh);
    g.addColorStop(0, top);
    g.addColorStop(0.55, midC);
    g.addColorStop(1, hor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // estrelas
    if (night > 0.05) {
      for (const s of this.stars) {
        const tw = 0.5 + 0.5 * Math.sin(now * 1.7 + s.p);
        ctx.globalAlpha = night * (0.25 + 0.75 * tw);
        ctx.fillStyle = "#fff7d6";
        ctx.fillRect(s.x, s.y, s.s, s.s);
      }
      ctx.globalAlpha = 1;
    }

    // sol / lua
    const sunT = p < 0.5 ? p / 0.5 : -1;
    if (sunT >= 0) {
      const sx = -40 + sunT * (W + 80);
      const sy = gy * 0.85 - Math.sin(sunT * Math.PI) * gy * 0.65;
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
      glow.addColorStop(0, "rgba(255,236,150,0.95)");
      glow.addColorStop(0.35, "rgba(255,200,80,0.4)");
      glow.addColorStop(1, "rgba(255,180,60,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 90, sy - 90, 180, 180);
      ctx.fillStyle = "#ffe08a";
      ctx.beginPath();
      ctx.arc(sx, sy, 17, 0, Math.PI * 2);
      ctx.fill();
    }
    const moonT = p >= 0.5 ? (p - 0.5) / 0.5 : -1;
    if (moonT >= 0) {
      const mx = -30 + moonT * (W + 60);
      const my = gy * 0.8 - Math.sin(moonT * Math.PI) * gy * 0.6;
      ctx.fillStyle = "#e8ecff";
      ctx.beginPath();
      ctx.arc(mx, my, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mix(midC, "#0a1030", 0.35);
      ctx.beginPath();
      ctx.arc(mx + 5, my - 3, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // nuvens
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > W + 80) c.x = -80;
      const cc = mix("#ffffff", "#5a6794", night);
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = cc;
      const cs = 16 * c.s;
      ctx.beginPath();
      ctx.arc(c.x, c.y, cs, 0, Math.PI * 2);
      ctx.arc(c.x + cs * 1.2, c.y - cs * 0.4, cs * 0.85, 0, Math.PI * 2);
      ctx.arc(c.x + cs * 2.2, c.y, cs * 0.95, 0, Math.PI * 2);
      ctx.arc(c.x + cs * 1.1, c.y + cs * 0.35, cs * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // silhuetas distantes
    const hazeC = mix(mix(hor, "#0a1030", 0.45), "#0a1030", night * 0.35);
    ctx.fillStyle = hazeC;
    for (const hz of this.haze) {
      ctx.fillRect(hz.x, gy - 10 - hz.h, hz.w, hz.h + 12);
    }

    // solo
    ctx.fillStyle = mix("#1d7a48", "#0a2417", night * 0.8);
    ctx.fillRect(0, gy, W, H - gy);

    // prédios (linha de trás primeiro)
    this.drawBuildings(1, night, now);
    // estrada
    ctx.fillStyle = mix("#3a4356", "#141a2a", night * 0.7);
    ctx.fillRect(0, gy, W, rh);
    ctx.fillStyle = mix("#aab2c8", "#454f68", night * 0.7);
    const dashY = gy + rh / 2;
    for (let x = ((now * 20) % 34) - 34; x < W; x += 34) {
      ctx.fillRect(x, dashY - 1, 16, 2.5);
    }
    // calçada
    ctx.fillStyle = mix("#c9c2b2", "#3a415a", night * 0.75);
    ctx.fillRect(0, gy - 3, W, 3);

    this.drawBuildings(0, night, now);

    // carros
    const nCars = clamp(3 + Math.round(this.pop / 150), 3, this.cars.length);
    for (let i = 0; i < nCars; i++) {
      const car = this.cars[i];
      const dir = car.lane === 0 ? 1 : -1;
      car.x += car.v * dir * dt;
      if (car.x > W + 30) car.x = -30;
      if (car.x < -30) car.x = W + 30;
      const cy = gy + rh * (car.lane === 0 ? 0.26 : 0.66);
      const cl = car.len;
      // ── pneus girando ──
      const wr = 3.6;
      const wy = cy + 2.4;
      const spin = (car.x / wr) * dir;
      for (const wx of [car.x - cl * 0.3, car.x + cl * 0.3]) {
        ctx.fillStyle = "#14161f";
        ctx.beginPath();
        ctx.arc(wx, wy, wr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#3a3f4e";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(wx, wy, wr - 1, 0, Math.PI * 2);
        ctx.stroke();
        // raios
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(spin);
        ctx.strokeStyle = "#9aa3b5";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-wr * 0.62, 0);
        ctx.lineTo(wr * 0.62, 0);
        ctx.moveTo(0, -wr * 0.62);
        ctx.lineTo(0, wr * 0.62);
        ctx.stroke();
        ctx.restore();
        // calota
        ctx.fillStyle = "#c8ceda";
        ctx.beginPath();
        ctx.arc(wx, wy, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // carroceria
      ctx.fillStyle = shade(car.c, -night * 0.35);
      ctx.beginPath();
      ctx.roundRect(car.x - cl / 2, cy - 5, cl, 8, 3);
      ctx.fill();
      ctx.fillStyle = shade("#cfe3ff", -night * 0.5);
      ctx.fillRect(car.x - cl / 4, cy - 8, cl / 2, 4);
      if (night > 0.4) {
        const hx2 = car.x + (dir > 0 ? cl / 2 : -cl / 2);
        const hg = ctx.createRadialGradient(hx2, cy, 1, hx2, cy, 16);
        hg.addColorStop(0, "rgba(255,240,170,0.8)");
        hg.addColorStop(1, "rgba(255,240,170,0)");
        ctx.fillStyle = hg;
        ctx.fillRect(hx2 - 16, cy - 16, 32, 32);
        ctx.fillStyle = "#ff5d5d";
        ctx.fillRect(car.x - (dir > 0 ? cl / 2 + 1 : -cl / 2 - 1), cy - 3, 2, 3);
      }
    }

    // brilho idle: a cada ~1,2s uma faísca num prédio aleatório
    this.tickAcc += dt;
    if (this.tickAcc > 1.2 && this.placed.length > 0) {
      this.tickAcc = 0;
      const b = this.placed[Math.floor(Math.random() * this.placed.length)];
      this.addP({
        kind: "spark",
        x: b.x + Math.random() * b.w,
        y: gy - Math.random() * b.h,
        vx: (Math.random() - 0.5) * 24,
        vy: -30 - Math.random() * 26,
        life: 0,
        maxLife: 0.7,
        size: 1.6 + Math.random() * 2,
        color: "#ffe08a",
      });
    }

    this.updateParticles(dt);
    ctx.restore();
  }

  private drawBuildings(row: number, night: number, now: number) {
    const { ctx } = this;
    const gy = this.groundY();
    for (const b of this.placed) {
      if (b.row !== row) continue;
      const age = (now - b.builtAt) / 0.55;
      let sc = 1;
      if (age < 1) {
        const t = clamp(age, 0, 1);
        sc = 1 + Math.sin(t * Math.PI * 2.2) * 0.12 * (1 - t);
        sc = Math.max(0.05, t < 0.12 ? t / 0.12 : sc);
      }
      const baseY = gy - (row === 1 ? 12 : 0);
      const cx = b.x + b.w / 2;
      ctx.save();
      ctx.translate(cx, baseY);
      ctx.scale(sc, sc);
      ctx.translate(-cx, -baseY);
      this.drawOne(b, baseY, night, now);
      ctx.restore();
    }
  }

  private drawOne(b: Placed, baseY: number, night: number, now: number) {
    const { ctx } = this;
    const { def } = b;
    const x = b.x;
    const w = b.w;
    const h = b.h;
    const y = baseY - h;
    const body = shade(def.cor, -night * 0.45);
    const bodyDark = shade(def.cor, -(0.18 + night * 0.4));
    const r = mulberry(b.seed);

    // sombra lateral
    ctx.fillStyle = bodyDark;
    ctx.fillRect(x + w * 0.82, y, w * 0.18, h);
    ctx.fillStyle = body;
    ctx.fillRect(x, y, w * 0.84, h);

    // janelas
    const cols = Math.max(1, Math.floor(w / 12));
    const rows = Math.max(1, Math.floor((h - 10) / 14));
    const ww = (w * 0.72) / cols;
    const wh = 6.5;
    const litBase = 0.12 + night * 0.62;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const wx = x + w * 0.1 + i * ww;
        const wy = y + 8 + j * 13.5;
        const on = r() < litBase;
        if (night > 0.25 && on) {
          const fl = 0.75 + 0.25 * Math.sin(now * 2.2 + i * 3.1 + j * 1.7 + b.seed);
          ctx.fillStyle = `rgba(255,217,138,${0.55 + 0.45 * fl})`;
        } else {
          ctx.fillStyle = night > 0.5 ? "rgba(10,16,40,0.65)" : "rgba(20,40,80,0.35)";
        }
        ctx.fillRect(wx, wy, ww * 0.62, wh);
      }
    }

    // topo por formato
    ctx.fillStyle = bodyDark;
    switch (def.shape) {
      case "house": {
        ctx.fillStyle = shade(def.cor2, -night * 0.4);
        ctx.beginPath();
        ctx.moveTo(x - 3, y);
        ctx.lineTo(x + w / 2, y - h * 0.3);
        ctx.lineTo(x + w + 3, y);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case "kiosk": {
        ctx.fillStyle = shade(def.cor2, -night * 0.3);
        ctx.fillRect(x - 3, y, w + 6, 7);
        ctx.fillStyle = body;
        for (let sx = x - 3; sx < x + w + 3; sx += 8) ctx.fillRect(sx, y, 4, 7);
        break;
      }
      case "shop": {
        ctx.fillStyle = shade(def.cor2, -night * 0.35);
        ctx.fillRect(x - 2, y - 4, w + 4, 6);
        ctx.fillStyle = bodyDark;
        ctx.fillRect(x + w * 0.15, y + h * 0.62, w * 0.5, h * 0.38);
        break;
      }
      case "dome": {
        ctx.fillStyle = shade(def.cor2, -night * 0.3);
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y, w * 0.42, h * 0.28, 0, Math.PI, 0);
        ctx.fill();
        break;
      }
      case "mid": {
        ctx.fillStyle = bodyDark;
        ctx.fillRect(x + w * 0.12, y - 8, w * 0.2, 8);
        if (b.seed % 2 === 0) {
          ctx.strokeStyle = bodyDark;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + w * 0.72, y);
          ctx.lineTo(x + w * 0.72, y - 12);
          ctx.stroke();
        }
        break;
      }
      case "tower":
      case "mega": {
        ctx.fillStyle = shade(def.cor2, -night * 0.3);
        ctx.fillRect(x + w * 0.1, y - 6, w * 0.8, 6);
        ctx.strokeStyle = bodyDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y - 6);
        ctx.lineTo(x + w / 2, y - 6 - (def.shape === "mega" ? 26 : 16));
        ctx.stroke();
        const blink = Math.sin(now * 3 + b.seed) > 0.2;
        if (blink) {
          ctx.fillStyle = "#ff5d5d";
          ctx.beginPath();
          ctx.arc(x + w / 2, y - 6 - (def.shape === "mega" ? 26 : 16), 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (def.shape === "mega") {
          const glow = ctx.createRadialGradient(x + w / 2, y + h * 0.3, 2, x + w / 2, y + h * 0.3, w);
          glow.addColorStop(0, `rgba(255,210,63,${0.16 + night * 0.2})`);
          glow.addColorStop(1, "rgba(255,210,63,0)");
          ctx.fillStyle = glow;
          ctx.fillRect(x - w, y - 20, w * 3, h + 40);
        }
        break;
      }
    }
  }

  private updateParticles(dt: number) {
    const { ctx } = this;
    const gy = this.groundY();
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      switch (p.kind) {
        case "ripple": {
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = 1 - t;
          ctx.lineWidth = 3 * (1 - t) + 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + t * 46, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case "coin": {
          p.vy += 340 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          ctx.globalAlpha = 1 - t * t;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t * 0.4), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(122,76,0,0.55)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.5 * (1 - t * 0.4), 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "text": {
          p.y += p.vy * dt;
          p.vy *= 1 - dt * 1.4;
          ctx.globalAlpha = t < 0.15 ? t / 0.15 : 1 - Math.max(0, (t - 0.55) / 0.45);
          ctx.font = `${p.size}px "Lilita One", sans-serif`;
          ctx.textAlign = "center";
          ctx.lineWidth = 4;
          ctx.strokeStyle = "rgba(7,13,36,0.85)";
          ctx.strokeText(p.text || "", p.x, p.y);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text || "", p.x, p.y);
          break;
        }
        case "confetti": {
          p.vy += 260 * dt;
          p.vx *= 1 - dt * 1.2;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot! += p.vr! * dt;
          ctx.globalAlpha = 1 - t * t;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot!);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          ctx.restore();
          break;
        }
        case "spark":
        case "dust": {
          p.vy += (p.kind === "spark" ? 60 : -30) * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          ctx.globalAlpha = (1 - t) * (p.kind === "dust" ? 0.5 : 0.95);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t * 0.6), 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "fw": {
          p.vy += 60 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.life > p.maxLife * 0.55) {
            // explosão
            const r = mulberry(Math.floor(p.x * 7 + p.y));
            for (let k = 0; k < 26; k++) {
              const a = (k / 26) * Math.PI * 2;
              const sp = 60 + r() * 90;
              this.addP({
                kind: "spark",
                x: p.x,
                y: p.y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                life: 0,
                maxLife: 0.7 + r() * 0.4,
                size: 1.6 + r() * 2.4,
                color: p.color,
              });
            }
            p.life = p.maxLife;
          } else {
            ctx.globalAlpha = 1;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - 1.5, p.y - 4, 3, 8);
          }
          break;
        }
      }
      ctx.globalAlpha = 1;
    }
    void gy;
  }

  setPop(pop: number) {
    this.pop = pop;
  }
}
