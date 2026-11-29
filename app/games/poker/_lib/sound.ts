/**
 * ÂM THANH POKER (WebAudio tổng hợp, không cần file): chia bài, lật bài chung, xem (gõ bàn),
 * bỏ bài, đặt chip, tất tay, tới lượt, thắng / thua.
 */
export type PKSfx = "deal" | "flip" | "check" | "fold" | "chips" | "allin" | "turn" | "win" | "lose" | "select";
const KEY = "poker-sound-muted";

class PKSound {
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

  private tone(t: number, f: number, dur: number, gain: number, type: OscillatorType = "sine") {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Tiếng chip sứ chạm nhau: vài tiếng "tách" cao, cộng hưởng ngắn */
  private clink(t: number, n: number) {
    for (let i = 0; i < n; i++) {
      const at = t + i * (0.03 + Math.random() * 0.035);
      this.snap(at, 4200 + Math.random() * 2200, 0.05, 0.3, 6);
      this.tone(at, 2600 + Math.random() * 900, 0.06, 0.05, "triangle");
    }
  }

  play(kind: PKSfx) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + 0.005;
    switch (kind) {
      case "deal":
        for (let i = 0; i < 6; i++) this.snap(t + i * 0.07, 2600 + Math.random() * 700, 0.05, 0.25);
        break;
      case "flip":
        this.snap(t, 1900, 0.08, 0.4);
        break;
      case "select":
        this.snap(t, 3400, 0.03, 0.15);
        break;
      case "check":
        // gõ bàn hai cái
        this.tone(t, 180, 0.08, 0.35, "sine");
        this.snap(t, 600, 0.05, 0.4, 2);
        this.tone(t + 0.12, 170, 0.08, 0.3, "sine");
        this.snap(t + 0.12, 600, 0.05, 0.35, 2);
        break;
      case "fold":
        this.snap(t, 900, 0.18, 0.25, 0.5);
        break;
      case "chips":
        this.clink(t, 4);
        break;
      case "allin":
        this.clink(t, 12);
        this.tone(t + 0.05, 220, 0.5, 0.12, "sawtooth");
        break;
      case "turn":
        this.tone(t, 880, 0.12, 0.15);
        this.tone(t + 0.1, 1175, 0.18, 0.13);
        break;
      case "win":
        this.clink(t, 16);
        [523, 659, 784, 1047].forEach((f, i) => this.tone(t + 0.2 + i * 0.1, f, i === 3 ? 0.6 : 0.2, 0.18, "triangle"));
        break;
      case "lose":
        [392, 349, 294].forEach((f, i) => this.tone(t + i * 0.15, f, i === 2 ? 0.5 : 0.2, 0.14));
        break;
    }
  }
}

export const pkSound = new PKSound();
