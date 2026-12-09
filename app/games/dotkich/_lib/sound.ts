/**
 * ÂM THANH ĐỘT KÍCH SẤM SÉT (WebAudio tổng hợp, không cần file).
 * Mỗi loại tiếng có khoảng nghỉ tối thiểu để loạt súng máy / nổ dày không bị ồn.
 */
export type DKSfx =
  | "pistol"
  | "mg"
  | "shotgun"
  | "laser"
  | "rocket"
  | "eShot"
  | "boom"
  | "hit"
  | "melee"
  | "jump"
  | "throw"
  | "hurt"
  | "die"
  | "pickup"
  | "rescue"
  | "tank"
  | "alarm"
  | "clear"
  | "over";

const KEY = "dotkich-sound-muted";
const GAP: Partial<Record<DKSfx, number>> = {
  mg: 0.06,
  laser: 0.08,
  eShot: 0.08,
  boom: 0.08,
  hit: 0.05,
};

class DKSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last: Partial<Record<DKSfx, number>> = {};
  muted = false;

  constructor() {
    try {
      this.muted =
        typeof localStorage !== "undefined" &&
        localStorage.getItem(KEY) === "1";
    } catch {
      this.muted = false;
    }
  }

  /** Gọi trong thao tác người dùng (chạm / phím) để trình duyệt cho phát tiếng */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem(KEY, m ? "1" : "0");
    } catch {
      /* bỏ qua */
    }
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  private tone(
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    vol: number,
    delay = 0,
  ) {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(dur: number, vol: number, freq: number, q = 0.8, delay = 0) {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  play(s: DKSfx, vol = 1) {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const gap = GAP[s] ?? 0;
    if (gap && now - (this.last[s] ?? -9) < gap) return;
    this.last[s] = now;
    const v = vol;
    switch (s) {
      case "pistol":
        this.hiss(0.08, 0.5 * v, 2200, 1.2);
        this.tone("square", 420, 120, 0.07, 0.12 * v);
        break;
      case "mg":
        this.hiss(0.06, 0.4 * v, 1800, 1);
        this.tone("square", 300, 90, 0.05, 0.08 * v);
        break;
      case "shotgun":
        this.hiss(0.22, 0.7 * v, 900, 0.6);
        this.tone("sawtooth", 160, 50, 0.18, 0.2 * v);
        break;
      case "laser":
        this.tone("sawtooth", 1400, 300, 0.12, 0.12 * v);
        this.tone("sine", 2200, 900, 0.1, 0.08 * v);
        break;
      case "rocket":
        this.hiss(0.35, 0.35 * v, 600, 0.5);
        this.tone("sawtooth", 220, 80, 0.3, 0.12 * v);
        break;
      case "eShot":
        this.hiss(0.07, 0.25 * v, 1500, 1);
        break;
      case "boom":
        this.hiss(0.6, 0.9 * v, 180, 0.5);
        this.tone("sine", 110, 35, 0.5, 0.5 * v);
        break;
      case "hit":
        this.tone("square", 900, 400, 0.04, 0.06 * v);
        break;
      case "melee":
        this.hiss(0.12, 0.4 * v, 3000, 2);
        this.tone("triangle", 600, 200, 0.1, 0.15 * v);
        break;
      case "jump":
        this.tone("square", 260, 520, 0.12, 0.08 * v);
        break;
      case "throw":
        this.tone("triangle", 500, 260, 0.14, 0.1 * v);
        break;
      case "hurt":
        this.tone("sawtooth", 300, 90, 0.25, 0.22 * v);
        break;
      case "die":
        this.tone("square", 520, 60, 0.7, 0.2 * v);
        break;
      case "pickup":
        this.tone("square", 660, 660, 0.06, 0.12 * v);
        this.tone("square", 990, 990, 0.08, 0.12 * v, 0.07);
        break;
      case "rescue":
        [523, 659, 784].forEach((f, i) =>
          this.tone("triangle", f, f, 0.12, 0.16 * v, i * 0.09),
        );
        break;
      case "tank":
        this.tone("sawtooth", 80, 140, 0.4, 0.2 * v);
        break;
      case "alarm":
        for (let i = 0; i < 4; i++)
          this.tone("square", 880, 440, 0.25, 0.12 * v, i * 0.3);
        break;
      case "clear":
        [523, 659, 784, 1047].forEach((f, i) =>
          this.tone("triangle", f, f, 0.22, 0.2 * v, i * 0.14),
        );
        break;
      case "over":
        [392, 330, 262, 196].forEach((f, i) =>
          this.tone("triangle", f, f * 0.98, 0.3, 0.2 * v, i * 0.22),
        );
        break;
    }
  }
}

export const dkSound = new DKSound();
