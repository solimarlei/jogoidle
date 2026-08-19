import { BUILDINGS, DISTRICTS, tierIndexFor, type BuildingDef } from "./data";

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
  kind: "coin" | "text" | "confetti" | "spark" | "dust" | "ripple" | "fw" | "rain";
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
  tierIdx: number;
}

const CYCLE = 140; // segundos para um dia completo

// linhas de profundidade: cada distrito ocupa uma fileira
const ROWS = [
  { dy: 0, s: 1 },
  { dy: 9, s: 0.8 },
  { dy: 16, s: 0.63 },
  { dy: 21.5, s: 0.5 },
  { dy: 25.5, s: 0.4 },
  { dy: 28.5, s: 0.32 },
];
const MAX_ROWS = 6;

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

  // eventos temporários (festival, calor, tempestade...)
  private event: string | null = null;
  private eventAcc = 0;
  private districtsN = 1;

  // ── efeitos visuais das melhorias ───────────────────────────────────
  private ups: Set<string> = new Set();
  private upsKey = "";
  private trees: { x: number; s: number; p: number }[] = [];
  private drones: { x: number; y: number; vx: number; ph: number }[] = [];
  private balloons: { x: number; y: number; v: number; ph: number; c1: string; c2: string }[] = [];
  private tramX = -220;
  private ambientAcc = 0;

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
    // árvores da calçada (Plano Diretor)
    this.trees = [];
    let tx = 16 + r() * 34;
    while (tx < this.W - 12) {
      this.trees.push({ x: tx, s: 0.8 + r() * 0.5, p: r() * 6.28 });
      tx += 52 + r() * 48;
    }
    // drones (IA Urbana)
    this.drones = Array.from({ length: 3 }, () => ({
      x: r() * this.W,
      y: this.groundY() * (0.16 + r() * 0.32),
      vx: (r() > 0.5 ? 1 : -1) * (18 + r() * 26),
      ph: r() * 6.28,
    }));
    // balões (Turismo)
    this.balloons = [
      { x: r() * this.W, y: this.H * 0.1, v: 6 + r() * 3, ph: r() * 6.28, c1: "#ff5d5d", c2: "#ffd23f" },
      { x: r() * this.W, y: this.H * 0.21, v: 4 + r() * 3, ph: r() * 6.28, c1: "#59c2ff", c2: "#ffffff" },
    ];
  }

  /** Atualiza o conjunto de melhorias compradas (muda o visual da cidade) */
  setUpgrades(ids: string[]) {
    const key = ids.slice().sort().join(",");
    if (key === this.upsKey) return;
    this.upsKey = key;
    this.ups = new Set(ids);
  }

  groundY() {
    return this.H * 0.57;
  }
  roadH() {
    return Math.max(24, this.H * 0.045);
  }

  /** Redistribui prédios quando counts/níveis/distritos mudam */
  setSnapshot(counts: number[], levels: number[], districts: number, now: number) {
    const key = counts.join(",") + "|" + levels.join(",") + "|" + districts + "|" + this.W;
    if (key === this.lastSnap) return;
    const changedDefs = new Set<number>();
    const oldByKey = new Map<string, Placed>();
    for (const p of this.placed) oldByKey.set(p.def.id + ":" + p.row, p);

    this.lastSnap = key;
    this.districtsN = districts;
    const u = clamp(this.W / 30, 9, 22);
    const gy = this.groundY();
    const rowX: number[] = [];
    const placed: Placed[] = [];

    for (let di = 0; di < BUILDINGS.length; di++) {
      const c = counts[di] || 0;
      if (c <= 0) continue;
      const def = BUILDINGS[di];
      const row = Math.min(def.zone - 1, MAX_ROWS - 1);
      if (def.zone > districts || row >= districts) continue; // distrito bloqueado
      const rr = ROWS[row];
      if (rowX[row] === undefined) rowX[row] = 6 + row * 10;
      const tierIdx = tierIndexFor(levels[di] || 1);
      const tier = def.tiers[tierIdx] ?? def.tiers[0];
      const wReal = tier.wu * u * rr.s;
      if (rowX[row] + wReal > this.W - 6) continue; // sem espaço na fileira
      const grow = (Math.min(c, 30) / 30) * (tier.hMax - tier.hMin);
      const h = (tier.hMin + grow) * rr.s;
      const prev = oldByKey.get(def.id + ":" + row);
      const tierChanged = !prev || prev.tierIdx !== tierIdx;
      placed.push({
        def,
        count: c,
        x: rowX[row],
        w: wReal,
        h,
        row,
        seed: di * 131 + row * 17,
        builtAt: tierChanged ? now : prev && Math.abs(prev.h - h) < 2 ? prev.builtAt : now - 1,
        tierIdx,
      });
      if (!prev || tierChanged) changedDefs.add(placed.length - 1);
      rowX[row] += wReal + 3 + u * 0.25;
    }
    this.placed = placed;
    // poeira nos prédios novos/evoluidos
    for (const idx of changedDefs) {
      const p = this.placed[idx];
      if (p) this.dustBurst(p.x + p.w / 2, gy - ROWS[p.row].dy);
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

    // balões de ar quente (Turismo Internacional)
    if (this.ups.has("turismo")) {
      for (const bl of this.balloons) {
        bl.x += bl.v * dt;
        if (bl.x > W + 60) bl.x = -60;
        const by = bl.y + Math.sin(now * 0.6 + bl.ph) * 8;
        ctx.globalAlpha = 0.95 - night * 0.25;
        ctx.fillStyle = shade(bl.c1, -night * 0.3);
        ctx.beginPath();
        ctx.arc(bl.x, by, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = shade(bl.c2, -night * 0.3);
        ctx.beginPath();
        ctx.ellipse(bl.x - 5, by, 3.6, 12.6, 0, 0, Math.PI * 2);
        ctx.ellipse(bl.x + 5, by, 3.6, 12.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bl.x - 5, by + 11);
        ctx.lineTo(bl.x - 3, by + 17);
        ctx.lineTo(bl.x + 3, by + 17);
        ctx.lineTo(bl.x + 5, by + 11);
        ctx.closePath();
        ctx.fillStyle = shade(bl.c1, -(0.2 + night * 0.3));
        ctx.fill();
        ctx.strokeStyle = "rgba(40,30,20,0.6)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bl.x - 3, by + 17);
        ctx.lineTo(bl.x - 3, by + 20);
        ctx.moveTo(bl.x + 3, by + 17);
        ctx.lineTo(bl.x + 3, by + 20);
        ctx.stroke();
        ctx.fillStyle = shade("#8a5a2b", -night * 0.4);
        ctx.fillRect(bl.x - 4, by + 20, 8, 6);
        ctx.globalAlpha = 1;
      }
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

    // terrenos dos distritos ainda bloqueados
    this.drawLots(this.districtsN, night);

    // prédios (linha de trás primeiro)
    this.drawBuildings(1, night, now);
    // estrada (Asfalto Novo deixa tudo repintado)
    const fresh = this.ups.has("asfalto");
    ctx.fillStyle = mix(fresh ? "#2b3345" : "#3a4356", "#121625", night * 0.7);
    ctx.fillRect(0, gy, W, rh);
    if (fresh) {
      // faixas de bordo brancas
      ctx.fillStyle = mix("#e8ecf5", "#5a637a", night * 0.6);
      ctx.fillRect(0, gy + 2, W, 1.6);
      ctx.fillRect(0, gy + rh - 3.6, W, 1.6);
      // centro amarelo duplo
      ctx.fillStyle = mix("#ffd23f", "#6e5a1c", night * 0.55);
      ctx.fillRect(0, gy + rh / 2 - 2.4, W, 1.6);
      ctx.fillRect(0, gy + rh / 2 + 0.8, W, 1.6);
      // bueiros
      ctx.fillStyle = mix("#1c2230", "#0a0d16", night * 0.5);
      for (let mx = 40; mx < W; mx += Math.max(120, W / 4)) {
        ctx.beginPath();
        ctx.ellipse(mx, gy + rh * 0.78, 6, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = mix("#aab2c8", "#454f68", night * 0.7);
      const dashY = gy + rh / 2;
      for (let x = ((now * 20) % 34) - 34; x < W; x += 34) {
        ctx.fillRect(x, dashY - 1, 16, 2.5);
      }
    }
    // calçada
    ctx.fillStyle = mix("#c9c2b2", "#3a415a", night * 0.75);
    ctx.fillRect(0, gy - 3, W, 3);

    this.drawBuildings(0, night, now);

    // semáforos inteligentes
    if (this.ups.has("semaforo")) {
      const xs = [W * 0.22, W * 0.55, W * 0.86];
      for (let i = 0; i < xs.length; i++) {
        const sx = xs[i];
        const ph = Math.floor(now / 2.4 + i) % 3; // 0 verde, 1 amarelo, 2 vermelho
        ctx.fillStyle = mix("#7d8598", "#2a3040", night * 0.6);
        ctx.fillRect(sx - 1.5, gy - 30, 3, 27);
        ctx.fillStyle = mix("#22283a", "#10131f", night * 0.4);
        ctx.fillRect(sx - 5.5, gy - 50, 11, 21);
        const lights: [string, number][] = [
          ["#ff5d5d", gy - 45.5],
          ["#ffd23f", gy - 39.5],
          ["#4ee38d", gy - 33.5],
        ];
        const active = 2 - ph;
        lights.forEach(([c, ly], li) => {
          const on = li === active;
          if (on && night > 0.15) {
            const gg = ctx.createRadialGradient(sx, ly, 1, sx, ly, 12);
            gg.addColorStop(0, "rgba(255,255,255,0.35)");
            gg.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = gg;
            ctx.fillRect(sx - 12, ly - 12, 24, 24);
          }
          ctx.fillStyle = on ? c : mix(c, "#121625", 0.75);
          ctx.beginPath();
          ctx.arc(sx, ly, 2.6, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }

    // árvores da calçada (Plano Diretor)
    if (this.ups.has("plano")) {
      for (const t of this.trees) {
        const sway = Math.sin(now * 1.4 + t.p) * 1.6;
        const ty = gy - 3;
        ctx.fillStyle = mix("#7a5230", "#241a10", night * 0.5);
        ctx.fillRect(t.x - 1.5, ty - 9, 3, 9);
        ctx.fillStyle = mix("#2fae5f", "#0e3a22", night * 0.55);
        ctx.beginPath();
        ctx.arc(t.x + sway * 0.4, ty - 15, 6.5 * t.s, 0, Math.PI * 2);
        ctx.arc(t.x - 4 + sway * 0.3, ty - 10.5, 5 * t.s, 0, Math.PI * 2);
        ctx.arc(t.x + 4.5 + sway * 0.5, ty - 11, 5 * t.s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = mix("#5fd88c", "#1c5a38", night * 0.55);
        ctx.beginPath();
        ctx.arc(t.x - 1.5 + sway * 0.4, ty - 17, 3.2 * t.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // carros
    const nCars = clamp(3 + Math.round(this.pop / 150), 3, this.cars.length);
    for (let i = 0; i < nCars; i++) {
      const car = this.cars[i];
      const dir = car.lane === 0 ? 1 : -1;
      car.x += car.v * dir * dt;
      if (car.x > W + 30) car.x = -30;
      if (car.x < -30) car.x = W + 30;
      const cy = gy + rh * (car.lane === 0 ? 0.26 : 0.84);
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

    // VLT / Metrô Leve
    if (this.ups.has("metro")) {
      const ry = gy + rh * 0.56;
      ctx.fillStyle = mix("#9aa3b8", "#3a4152", night * 0.6);
      ctx.fillRect(0, ry + 1, W, 1.6);
      ctx.fillRect(0, ry + 8, W, 1.6);
      this.tramX += 62 * dt;
      if (this.tramX > W + 190) this.tramX = -190;
      const tx = this.tramX;
      const tTop = ry - 11;
      // rodas
      for (const wx of [tx - 36, tx - 13, tx + 13, tx + 36]) {
        ctx.fillStyle = "#14161f";
        ctx.beginPath();
        ctx.arc(wx, ry + 4.5, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#c8ceda";
        ctx.beginPath();
        ctx.arc(wx, ry + 4.5, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      // corpo
      ctx.fillStyle = shade("#f4f7ff", -night * 0.4);
      ctx.beginPath();
      ctx.roundRect(tx - 48, tTop, 96, 14, 6);
      ctx.fill();
      ctx.fillStyle = shade("#2fc96f", -night * 0.35);
      ctx.fillRect(tx - 48, tTop + 9, 96, 3);
      // janelas
      ctx.fillStyle = shade("#a8d8ff", -night * 0.55);
      for (let wxi = 0; wxi < 6; wxi++) ctx.fillRect(tx - 41 + wxi * 14, tTop + 2.5, 9, 5);
      // pantógrafo
      ctx.strokeStyle = mix("#5a637a", "#2a3040", night * 0.5);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tx + 8, tTop);
      ctx.lineTo(tx + 14, tTop - 7);
      ctx.lineTo(tx + 20, tTop);
      ctx.stroke();
      // farol à noite
      if (night > 0.4) {
        const hg = ctx.createRadialGradient(tx + 48, tTop + 8, 1, tx + 48, tTop + 8, 20);
        hg.addColorStop(0, "rgba(255,240,170,0.7)");
        hg.addColorStop(1, "rgba(255,240,170,0)");
        ctx.fillStyle = hg;
        ctx.fillRect(tx + 28, tTop - 12, 40, 40);
      }
    }

    // drones de patrulha (IA Urbana)
    if (this.ups.has("ia")) {
      for (const d of this.drones) {
        d.x += d.vx * dt;
        if (d.x > W + 40) d.x = -40;
        if (d.x < -40) d.x = W + 40;
        const dy = d.y + Math.sin(now * 2 + d.ph) * 6;
        if (night > 0.35) {
          ctx.fillStyle = `rgba(120,240,255,${0.05 + night * 0.05})`;
          ctx.beginPath();
          ctx.moveTo(d.x - 3, dy + 3);
          ctx.lineTo(d.x + 3, dy + 3);
          ctx.lineTo(d.x + 11, gy - 4);
          ctx.lineTo(d.x - 11, gy - 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = "#39415a";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(d.x - 9, dy - 1);
        ctx.lineTo(d.x + 9, dy - 1);
        ctx.stroke();
        ctx.fillStyle = "#232a3a";
        ctx.beginPath();
        ctx.roundRect(d.x - 6, dy - 3, 12, 5, 2);
        ctx.fill();
        // rotores girando
        ctx.strokeStyle = "rgba(200,210,230,0.75)";
        ctx.lineWidth = 1.2;
        const ra = now * 26 + d.ph;
        for (const rx of [-9, 9]) {
          ctx.beginPath();
          ctx.moveTo(d.x + rx - Math.cos(ra) * 5, dy - 2.5);
          ctx.lineTo(d.x + rx + Math.cos(ra) * 5, dy - 2.5);
          ctx.stroke();
        }
        // luz piscante
        const red = Math.sin(now * 6 + d.ph) > 0;
        ctx.fillStyle = red ? "#ff5d5d" : "#4ee38d";
        ctx.beginPath();
        ctx.arc(d.x, dy - 4.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // visuais de eventos temporários
    if (this.event) {
      this.eventAcc += dt;
      if (this.event === "festival" && this.eventAcc > 0.3) {
        this.eventAcc = 0;
        for (let i = 0; i < 3; i++)
          this.addP({
            kind: "confetti",
            x: Math.random() * W,
            y: -8,
            vx: (Math.random() - 0.5) * 30,
            vy: 30 + Math.random() * 40,
            life: 0,
            maxLife: 2.4,
            size: 3 + Math.random() * 3,
            color: ["#ff5d5d", "#ffd23f", "#4ee38d", "#59c2ff", "#f76fb1"][i % 5],
            rot: Math.random() * 3,
            vr: (Math.random() - 0.5) * 8,
          });
      } else if (this.event === "calor") {
        ctx.fillStyle = "rgba(255,110,30,0.07)";
        ctx.fillRect(0, 0, W, H);
        if (this.eventAcc > 0.25) {
          this.eventAcc = 0;
          this.addP({
            kind: "spark",
            x: Math.random() * W,
            y: gy,
            vx: (Math.random() - 0.5) * 10,
            vy: -40 - Math.random() * 30,
            life: 0,
            maxLife: 1.2,
            size: 1.5 + Math.random() * 2,
            color: "#ffb27a",
          });
        }
      } else if (this.event === "tempestade") {
        ctx.fillStyle = "rgba(8,16,44,0.2)";
        ctx.fillRect(0, 0, W, H);
        if (this.eventAcc > 0.035) {
          this.eventAcc = 0;
          for (let i = 0; i < 3; i++)
            this.addP({
              kind: "rain",
              x: Math.random() * W,
              y: -10,
              vx: -40,
              vy: 480 + Math.random() * 120,
              life: 0,
              maxLife: 0.8,
              size: 1,
              color: "#9fc8ff",
            });
        }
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

    // emissores ambientes das melhorias (vapor do café, chaminés reformadas)
    this.ambientAcc += dt;
    if (this.ambientAcc > 0.45) {
      this.ambientAcc = 0;
      for (const b of this.placed) {
        const tshape = (b.def.tiers[b.tierIdx] ?? b.def.tiers[0]).shape;
        // fumaça industrial
        if (b.def.cat === "industrial" && Math.random() < 0.5) {
          const chX = b.x + b.w * 0.2;
          this.addP({
            kind: "dust",
            x: chX,
            y: gy - ROWS[b.row].dy - b.h - 12,
            vx: 6 + Math.random() * 9,
            vy: -14 - Math.random() * 12,
            life: 0,
            maxLife: 1.8,
            size: 3 + Math.random() * 3.5,
            color: "#c8ceda",
          });
        }
        if (b.row !== 0) continue;
        if (tshape === "kiosk" && this.ups.has("cafe") && Math.random() < 0.55) {
          this.addP({
            kind: "dust",
            x: b.x + b.w * 0.5,
            y: gy - b.h - 5,
            vx: 6 + Math.random() * 8,
            vy: -16 - Math.random() * 10,
            life: 0,
            maxLife: 1.4,
            size: 2 + Math.random() * 2.5,
            color: "#ffffff",
          });
        }
        if (tshape === "house" && this.ups.has("turismo") && Math.random() < 0.6) {
          this.addP({
            kind: "dust",
            x: b.x + b.w * 0.74,
            y: gy - b.h * 1.24,
            vx: 5 + Math.random() * 7,
            vy: -14 - Math.random() * 10,
            life: 0,
            maxLife: 1.7,
            size: 2.5 + Math.random() * 3,
            color: "#e8e8f0",
          });
        }
      }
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
    // estágio visual atual do prédio (forma + cores do tier)
    const tierNow = b.def.tiers[b.tierIdx] ?? b.def.tiers[0];
    const def = { ...b.def, shape: tierNow.shape, cor: tierNow.cor, cor2: tierNow.cor2 };
    const x = b.x;
    const w = b.w;
    const hRaw = b.h;
    // Plano Diretor: andar extra visível nos prédios médios e altos
    const extra =
      this.ups.has("plano") && (def.shape === "mid" || def.shape === "tower" || def.shape === "mega")
        ? clamp(hRaw * 0.13, 8, 16)
        : 0;
    const h = hRaw + extra;
    const y = baseY - h;
    const body = shade(def.cor, -night * 0.45);
    const bodyDark = shade(def.cor, -(0.18 + night * 0.4));
    const r = mulberry(b.seed);
    const up = (id: string) => this.ups.has(id);

    // sombra lateral
    ctx.fillStyle = bodyDark;
    ctx.fillRect(x + w * 0.82, y, w * 0.18, h);
    ctx.fillStyle = body;
    ctx.fillRect(x, y, w * 0.84, h);

    // laje destacando o andar novo
    if (extra > 0) {
      ctx.fillStyle = bodyDark;
      ctx.fillRect(x, y + extra - 2, w * 0.84, 2.4);
      ctx.fillStyle = shade(def.cor, 0.16 - night * 0.45);
      ctx.fillRect(x, y + extra + 0.6, w * 0.84, 1.4);
    }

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
        if (up("turismo")) {
          // ── estilo reformado: chaminé, paredes creme, telhas e bandeira ──
          ctx.fillStyle = shade("#c9503c", -night * 0.4);
          ctx.fillRect(x + w * 0.66, y - h * 0.3, w * 0.15, h * 0.22);
          ctx.fillStyle = shade("#8f3325", -night * 0.4);
          ctx.fillRect(x + w * 0.64, y - h * 0.32, w * 0.19, h * 0.05);
          ctx.fillStyle = shade("#fff1d6", -night * 0.42);
          ctx.fillRect(x, y, w * 0.84, hRaw);
          ctx.fillStyle = shade("#e8d3ac", -(0.1 + night * 0.4));
          for (let ly = y + 6; ly < baseY - 4; ly += 7) ctx.fillRect(x, ly, w * 0.84, 1.2);
          // janelinhas emolduradas
          for (const jx of [x + w * 0.1, x + w * 0.58]) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(jx - 1, y + 7, 10, 10);
            ctx.fillStyle = night > 0.3 ? `rgba(255,217,138,${0.6 + 0.4 * Math.sin(now * 2 + jx)})` : "#9fd4ff";
            ctx.fillRect(jx, y + 8, 8, 8);
          }
          // porta azul
          ctx.fillStyle = shade("#3f7fd6", -night * 0.4);
          ctx.fillRect(x + w * 0.36, baseY - 13, w * 0.22, 13);
          // telhado de telhas vermelhas
          ctx.fillStyle = shade("#e04343", -night * 0.4);
          ctx.beginPath();
          ctx.moveTo(x - 3, y);
          ctx.lineTo(x + w / 2, y - h * 0.3);
          ctx.lineTo(x + w + 3, y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = shade("#ff8a7a", -night * 0.5);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + w * 0.13, y - h * 0.09);
          ctx.lineTo(x + w * 0.87, y - h * 0.09);
          ctx.moveTo(x + w * 0.28, y - h * 0.18);
          ctx.lineTo(x + w * 0.72, y - h * 0.18);
          ctx.stroke();
          // bandeirinha tremulando
          const fx = x + w / 2;
          const fy = y - h * 0.3;
          ctx.strokeStyle = "#5a4632";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx, fy - 11);
          ctx.stroke();
          const wave = Math.sin(now * 4 + b.seed) * 1.5;
          ctx.fillStyle = "#4ee38d";
          ctx.beginPath();
          ctx.moveTo(fx, fy - 11);
          ctx.lineTo(fx + 9, fy - 8.5 + wave);
          ctx.lineTo(fx, fy - 6);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = shade(def.cor2, -night * 0.4);
          ctx.beginPath();
          ctx.moveTo(x - 3, y);
          ctx.lineTo(x + w / 2, y - h * 0.3);
          ctx.lineTo(x + w + 3, y);
          ctx.closePath();
          ctx.fill();
        }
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

    // ── overlays das melhorias ──────────────────────────────────────────
    // ombrelone + mesinha da banca (Café da Prefeitura)
    if (def.shape === "kiosk" && up("cafe")) {
      const px = x + w + 7;
      ctx.fillStyle = shade("#c9c2b2", -night * 0.4);
      ctx.fillRect(px - 5, baseY - 7, 10, 2.4);
      ctx.fillRect(px - 1, baseY - 5, 2, 5);
      ctx.strokeStyle = "#5a4632";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px + 6, baseY);
      ctx.lineTo(px + 6, baseY - 19);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(px - 3, baseY - 16);
      ctx.lineTo(px + 6, baseY - 24);
      ctx.lineTo(px + 15, baseY - 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e04343";
      ctx.beginPath();
      ctx.moveTo(px + 6, baseY - 24);
      ctx.lineTo(px - 3, baseY - 16);
      ctx.lineTo(px + 3, baseY - 16);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px + 6, baseY - 24);
      ctx.lineTo(px + 9, baseY - 16);
      ctx.lineTo(px + 15, baseY - 16);
      ctx.closePath();
      ctx.fill();
    }

    // toldos listrados (Marketing da Cidade)
    if ((def.shape === "shop" || def.shape === "kiosk") && up("marketing")) {
      const ay = def.shape === "shop" ? y + hRaw * 0.5 - 7 : y + 7;
      const aw = w + 6;
      const n = 6;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i % 2 ? shade("#ffffff", -night * 0.45) : shade(def.cor, -(0.1 + night * 0.45));
        ctx.fillRect(x - 3 + (aw / n) * i, ay, aw / n, 6);
      }
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(x - 3, ay + 6, aw, 1.4);
    }

    // outdoor na lateral (Marketing da Cidade)
    if (def.shape === "mid" && up("marketing")) {
      const bx = x + w * 0.84;
      ctx.fillStyle = bodyDark;
      ctx.fillRect(bx, y + h * 0.16, 3, h * 0.12);
      ctx.fillStyle = shade("#f4f7ff", -night * 0.35);
      ctx.fillRect(bx, y + h * 0.05, w * 0.4, h * 0.15);
      ctx.fillStyle = shade("#59c2ff", -night * 0.3);
      ctx.fillRect(bx + 2, y + h * 0.075, w * 0.4 - 4, h * 0.04);
      ctx.fillStyle = shade("#ffd23f", -night * 0.3);
      ctx.fillRect(bx + 2, y + h * 0.135, w * 0.26, h * 0.035);
    }

    // letreiro neon piscando à noite (Marketing da Cidade)
    if (up("marketing") && night > 0.3 && (def.shape === "shop" || def.shape === "mid" || def.shape === "kiosk")) {
      const pulse = 0.55 + 0.45 * Math.sin(now * 4.5 + b.seed * 2);
      const ny = def.shape === "mid" ? y - 13 : y - 9;
      const nw = w * 0.6;
      ctx.globalAlpha = night * pulse * 0.45;
      ctx.fillStyle = shade(def.cor2, 0.2);
      ctx.fillRect(x + w * 0.2 - 2, ny - 2, nw + 4, 9);
      ctx.globalAlpha = night * pulse;
      ctx.fillRect(x + w * 0.2, ny, nw, 5);
      ctx.globalAlpha = 1;
    }

    // painéis solares nos telhados (Energia Solar)
    if (up("solar")) {
      if (def.shape === "house") {
        const ang = Math.atan2(h * 0.3, w / 2 + 3);
        ctx.save();
        ctx.translate(x + w * 0.26, y - h * 0.155);
        ctx.rotate(-ang);
        ctx.fillStyle = shade("#16324f", -night * 0.3);
        ctx.fillRect(-w * 0.14, -h * 0.055, w * 0.28, h * 0.055);
        ctx.strokeStyle = "rgba(120,190,255,0.7)";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(-w * 0.14, -h * 0.055, w * 0.28, h * 0.055);
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.055);
        ctx.lineTo(0, 0);
        ctx.moveTo(-w * 0.14, -h * 0.028);
        ctx.lineTo(w * 0.14, -h * 0.028);
        ctx.stroke();
        ctx.restore();
      } else if (def.shape === "shop" || def.shape === "mid") {
        const py = (def.shape === "mid" ? y - 8 : y - 4) - 3.4;
        ctx.fillStyle = shade("#16324f", -night * 0.3);
        ctx.fillRect(x + w * 0.42, py, w * 0.4, 3.4);
        ctx.strokeStyle = "rgba(120,190,255,0.75)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let px2 = x + w * 0.42 + 4; px2 < x + w * 0.8; px2 += 5) {
          ctx.moveTo(px2, py);
          ctx.lineTo(px2, py + 3.4);
        }
        ctx.stroke();
      }
    }

    // chaminé com fumaça animada (indústrias)
    if (b.def.cat === "industrial") {
      const chX = x + w * 0.16;
      const chW = Math.max(4, w * 0.1);
      const chH = 9 + (def.shape === "mega" ? 13 : def.shape === "mid" ? 8 : 4);
      ctx.fillStyle = bodyDark;
      ctx.fillRect(chX, y - chH, chW, chH + 1);
      ctx.fillStyle = shade("#8d99ae", -night * 0.4);
      ctx.fillRect(chX - 1, y - chH - 2, chW + 2, 2.4);
      for (let k = 0; k < 3; k++) {
        const st = (now * 0.3 + k / 3 + b.seed * 0.13) % 1;
        ctx.globalAlpha = (1 - st) * 0.38;
        ctx.fillStyle = "#d8dce6";
        ctx.beginPath();
        ctx.arc(
          chX + chW / 2 + st * 9 + Math.sin(now * 1.3 + k * 2) * 2,
          y - chH - 5 - st * 17,
          2.4 + st * 4.6,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // ondas de sinal 5G pulsando (5G Municipal)
    if (up("cincoG") && (def.shape === "tower" || def.shape === "mega")) {
      const axX = x + w / 2;
      const axY = y - 6 - (def.shape === "mega" ? 26 : 16);
      ctx.strokeStyle = "#59f0ff";
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 3; k++) {
        const rr = (now * 0.55 + b.seed * 0.13 + k / 3) % 1;
        ctx.globalAlpha = (1 - rr) * (0.35 + 0.65 * night);
        ctx.beginPath();
        ctx.arc(axX, axY, 4 + rr * 13, Math.PI * 1.08, Math.PI * 1.42);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(axX, axY, 4 + rr * 13, Math.PI * 1.58, Math.PI * 1.92);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // feixe holográfico da megatorre (IA Urbana)
    if (up("ia") && def.shape === "mega") {
      const pulse = 0.5 + 0.5 * Math.sin(now * 2.1 + b.seed);
      const bg = ctx.createLinearGradient(0, y - 8, 0, y - 78);
      bg.addColorStop(0, `rgba(90,240,255,${0.16 + pulse * 0.1})`);
      bg.addColorStop(1, "rgba(90,240,255,0)");
      ctx.fillStyle = bg;
      ctx.fillRect(x + w * 0.18, y - 78, w * 0.64, 70);
      for (let k = 0; k < 3; k++) {
        const hy = y - 18 - k * 18 + Math.sin(now * 1.6 + k * 2 + b.seed) * 3;
        ctx.save();
        ctx.translate(x + w / 2, hy);
        ctx.rotate(now * 1.2 + k);
        ctx.globalAlpha = 0.5 * (0.5 + 0.5 * Math.sin(now * 3 + k * 1.7));
        ctx.fillStyle = "#59f0ff";
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }

  /** Evento temporário ativo (festival | calor | tempestade | null) */
  setEvent(ev: string | null) {
    this.event = ev;
    this.eventAcc = 0;
  }

  /** Terrenos bloqueados dos próximos distritos */
  private drawLots(districts: number, night: number) {
    const { ctx, W } = this;
    const gy = this.groundY();
    for (let d = districts + 1; d <= DISTRICTS.length; d++) {
      const row = ROWS[d - 1];
      if (!row) continue;
      const y = gy - row.dy;
      const x0 = 6 + (d - 1) * 10;
      // terreno baldio
      ctx.fillStyle = mix("#17593a", "#08201a", night * 0.8);
      ctx.fillRect(x0, y - 2, W - x0 - 4, 2.5);
      // cerca
      ctx.strokeStyle = mix("#8a6f4d", "#3a2f20", night * 0.6);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let fx = x0 + 8; fx < W - 14; fx += 24) {
        ctx.moveTo(fx, y - 2);
        ctx.lineTo(fx, y - 10);
      }
      ctx.moveTo(x0 + 4, y - 7.5);
      ctx.lineTo(W - 12, y - 7.5);
      ctx.stroke();
      // placa
      const sx = x0 + 26;
      const sy = y - 30;
      ctx.fillStyle = "rgba(12,20,48,0.88)";
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(sx, sy, 86, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(sx + 40, sy + 20, 3, 8);
      // cadeado
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx + 12, sy + 9, 3, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = "#ffd23f";
      ctx.fillRect(sx + 8, sy + 9, 8, 6.5);
      ctx.fillStyle = "#0c1430";
      ctx.fillRect(sx + 11, sy + 11, 2, 3);
      // texto
      const dd = DISTRICTS[d - 1];
      ctx.textAlign = "left";
      ctx.font = '8px "Lilita One", sans-serif';
      ctx.fillStyle = "#ffffff";
      ctx.fillText(dd.nome, sx + 21, sy + 9);
      ctx.font = '7px "Nunito", sans-serif';
      ctx.fillStyle = "#ffd23f";
      ctx.fillText("Nível " + dd.levelReq + " + §", sx + 21, sy + 17);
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
        case "rain": {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          ctx.globalAlpha = 0.4 * (1 - t);
          ctx.strokeStyle = "#9fc8ff";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 2, p.y - 8);
          ctx.stroke();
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
