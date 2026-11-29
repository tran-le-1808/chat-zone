/**
 * ÂM THANH PHÁO TẾT (WebAudio tổng hợp, không cần file):
 * chia bài, đánh lá, bốc bài, xáo, Can (còi), pháo nổ, cắt ngòi, bị loại, tới lượt, thắng / thua.
 */
export type PTSfx = "deal" | "play" | "draw" | "shuffle" | "can" | "explode" | "defuse" | "out" | "turn" | "select" | "peek" | "attack" | "swap" | "tick" | "win" | "lose";
const KEY = "phaotet-sound-muted";

class PTSound {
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
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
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

  /** Nhiễu lọc dải ngắn: tiếng "phạch" của lá bài */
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
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.master!);
    src.start(t, Math.random() * 1.5);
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
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Tiếng nổ: âm trầm rơi + nhiễu lọc thấp kéo dài + vài tiếng lẹt đẹt */
  private boom(t: number, big: boolean) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(big ? 140 : 220, t);
    o.frequency.exponentialRampToValueAtTime(32, t + (big ? 0.9 : 0.35));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(big ? 1 : 0.6, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 1.1 : 0.4));
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 1.2);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(big ? 3200 : 2400, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + (big ? 1.2 : 0.4));
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(big ? 0.9 : 0.5, t + 0.005);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 1.3 : 0.45));
    src.connect(lp).connect(ng).connect(this.master!);
    src.start(t);
    src.stop(t + 1.4);
  }

  play(kind: PTSfx) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    switch (kind) {
      case "deal":
        for (let i = 0; i < 14; i++) this.snap(t + i * 0.045, 2600 + Math.random() * 900, 0.05, 0.22);
        break;
      case "play":
        this.snap(t, 1800 + Math.random() * 400, 0.08, 0.5);
        break;
      case "draw":
        this.snap(t, 1100 + Math.random() * 300, 0.1, 0.3);
        break;
      case "select":
        this.snap(t, 3400, 0.03, 0.15);
        break;
      case "shuffle":
        for (let i = 0; i < 22; i++) this.snap(t + i * 0.028, 2200 + Math.random() * 1600, 0.035, 0.18);
        break;
      case "swap":
        this.snap(t, 2400, 0.06, 0.3);
        this.tone(t + 0.03, 660, 0.12, 0.08, "triangle", 990);
        break;
      case "peek":
        [784, 988, 1319].forEach((f, i) => this.tone(t + i * 0.09, f, 0.3, 0.1, "sine"));
        break;
      case "attack":
        this.tone(t, 300, 0.18, 0.2, "sawtooth", 520);
        this.tone(t + 0.14, 520, 0.22, 0.18, "sawtooth", 260);
        break;
      case "can":
        // còi hú hai nhịp
        for (let i = 0; i < 2; i++) {
          this.tone(t + i * 0.26, 700, 0.13, 0.17, "square", 1100);
          this.tone(t + i * 0.26 + 0.13, 1100, 0.13, 0.17, "square", 700);
        }
        break;
      case "explode":
        this.boom(t, true);
        for (let i = 0; i < 7; i++) this.snap(t + 0.12 + i * (0.05 + Math.random() * 0.06), 1500 + Math.random() * 2500, 0.05, 0.35, 2);
        break;
      case "defuse":
        this.snap(t, 5200, 0.05, 0.45, 3);
        this.snap(t + 0.06, 4600, 0.05, 0.4, 3);
        [523, 659, 784].forEach((f, i) => this.tone(t + 0.15 + i * 0.08, f, 0.22, 0.14, "triangle"));
        break;
      case "out":
        this.boom(t, false);
        [392, 330, 262].forEach((f, i) => this.tone(t + 0.35 + i * 0.16, f, 0.25, 0.14, "triangle"));
        break;
      case "tick":
        this.tone(t, 1600, 0.04, 0.06, "square");
        break;
      case "turn":
        this.tone(t, 880, 0.12, 0.15);
        this.tone(t + 0.1, 1175, 0.18, 0.13);
        break;
      case "win":
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(t + i * 0.11, f, i === 4 ? 0.7 : 0.2, 0.22, "triangle"));
        for (let i = 0; i < 10; i++) this.snap(t + 0.6 + i * 0.07, 2000 + Math.random() * 2500, 0.05, 0.25, 2);
        break;
      case "lose":
        [440, 392, 349, 294].forEach((f, i) => this.tone(t + i * 0.16, f, i === 3 ? 0.6 : 0.22, 0.18));
        break;
    }
  }
}

export const ptSound = new PTSound();
