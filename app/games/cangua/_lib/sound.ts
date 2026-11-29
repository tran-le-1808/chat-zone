/**
 * ÂM THANH CỜ CÁ NGỰA (WebAudio tổng hợp, không cần file):
 * lắc / lăn xúc xắc, vó ngựa nhảy từng ô, ngựa hí khi đá, lên chuồng, ra quân, lắc 6, tới lượt, thắng / thua.
 */
export type CGSfx = "shake" | "land" | "hop" | "neigh" | "out" | "home" | "six" | "turn" | "win" | "lose" | "select";
const KEY = "cangua-sound-muted";

class CGSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  muted = false;

  constructor() {
    try {
      this.muted = typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "1";
    } catch {
      this.muted = false;
    }
  }

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.6;
      this.master.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  unlock() {
    this.ensure();
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem(KEY, m ? "1" : "0");
    } catch {
      /* bỏ qua */
    }
  }

  private snap(t: number, freq: number, dur: number, gain: number, q = 0.9) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  private tone(t: number, f: number, dur: number, gain: number, type: OscillatorType = "sine", f2?: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Tiếng hí: dao động răng cưa, tần số rung mạnh rồi trượt xuống */
  private neigh(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(900, t);
    o.frequency.linearRampToValueAtTime(1250, t + 0.15);
    o.frequency.exponentialRampToValueAtTime(420, t + 0.9);
    lfo.frequency.setValueAtTime(26, t);
    lfo.frequency.linearRampToValueAtTime(14, t + 0.9);
    lg.gain.value = 70;
    lfo.connect(lg).connect(o.frequency);
    bp.type = "bandpass";
    bp.frequency.value = 1400;
    bp.Q.value = 1.4;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.05);
    g.gain.setValueAtTime(0.2, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    o.connect(bp).connect(g).connect(this.master!);
    for (const x of [o, lfo]) {
      x.start(t);
      x.stop(t + 1);
    }
  }

  play(kind: CGSfx) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    switch (kind) {
      case "shake":
        for (let i = 0; i < 9; i++) this.snap(t + i * 0.06 + Math.random() * 0.02, 1800 + Math.random() * 1600, 0.04, 0.3, 2);
        break;
      case "land":
        this.tone(t, 160, 0.1, 0.3);
        this.snap(t, 900, 0.06, 0.35, 2);
        this.snap(t + 0.09, 1100, 0.04, 0.18, 2);
        break;
      case "hop":
        // vó ngựa: hai tiếng gõ gỗ
        this.snap(t, 1200 + Math.random() * 300, 0.04, 0.32, 3);
        this.snap(t + 0.05, 900 + Math.random() * 200, 0.04, 0.22, 3);
        break;
      case "neigh":
        this.neigh(t);
        this.tone(t, 120, 0.25, 0.3, "sine", 50);
        break;
      case "out":
        this.tone(t, 523, 0.12, 0.15, "triangle");
        this.tone(t + 0.1, 784, 0.2, 0.15, "triangle");
        break;
      case "home":
        [784, 988, 1175, 1568].forEach((f, i) => this.tone(t + i * 0.08, f, 0.25, 0.12, "triangle"));
        break;
      case "six":
        this.tone(t, 660, 0.1, 0.14, "square");
        this.tone(t + 0.1, 990, 0.18, 0.14, "square");
        break;
      case "select":
        this.snap(t, 3400, 0.03, 0.15);
        break;
      case "turn":
        this.tone(t, 880, 0.12, 0.15);
        this.tone(t + 0.1, 1175, 0.18, 0.13);
        break;
      case "win":
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(t + i * 0.11, f, i === 4 ? 0.7 : 0.2, 0.22, "triangle"));
        this.neigh(t + 0.7);
        break;
      case "lose":
        [440, 392, 349, 294].forEach((f, i) => this.tone(t + i * 0.16, f, i === 3 ? 0.6 : 0.22, 0.18));
        break;
    }
  }
}

export const cgSound = new CGSound();
