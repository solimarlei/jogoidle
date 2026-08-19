// Sintetizador WebAudio minimalista — sem assets externos.

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensure();
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.32;
  }

  private tone(
    freq: number,
    dur: number,
    opts: { type?: OscillatorType; vol?: number; slide?: number; delay?: number } = {},
  ) {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.muted) return;
    const { type = "sine", vol = 1, slide = 0, delay = 0 } = opts;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  tap(combo: number) {
    const f = 420 + Math.min(combo, 20) * 26;
    this.tone(f, 0.09, { type: "triangle", vol: 0.7, slide: 180 });
    if (combo > 0 && combo % 5 === 0) this.tone(f * 1.5, 0.12, { type: "square", vol: 0.25, slide: 220 });
  }

  buy() {
    this.tone(330, 0.09, { type: "square", vol: 0.5 });
    this.tone(495, 0.1, { type: "square", vol: 0.5, delay: 0.07 });
    this.tone(660, 0.16, { type: "triangle", vol: 0.7, delay: 0.14, slide: 120 });
  }

  upgrade() {
    [523, 659, 784].forEach((f, i) => this.tone(f, 0.16, { type: "triangle", vol: 0.6, delay: i * 0.07 }));
  }

  levelup() {
    [392, 523, 659, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.2, { type: "square", vol: 0.4, delay: i * 0.08 }),
    );
    this.tone(1568, 0.4, { type: "triangle", vol: 0.5, delay: 0.42, slide: -300 });
  }

  achieve() {
    [660, 880, 1320].forEach((f, i) => this.tone(f, 0.14, { type: "sine", vol: 0.6, delay: i * 0.06 }));
  }

  deny() {
    this.tone(140, 0.14, { type: "sawtooth", vol: 0.35, slide: -60 });
  }

  coin() {
    this.tone(988, 0.08, { type: "sine", vol: 0.5 });
    this.tone(1319, 0.14, { type: "sine", vol: 0.5, delay: 0.06 });
  }
}

export const sfx = new Sfx();
