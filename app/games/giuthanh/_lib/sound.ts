/**
 * ÂM THANH GIỮ THÀNH (WebAudio tổng hợp, không cần file): giáo chạm, ná / cung / hoả mai / pháo / tia sét,
 * quân ngã, thành rung, trống đồng, kèn lên thời đại, thắng / thua. Mỗi loại tiếng bị giới hạn tần suất để
 * trận đông quân không bị ồn.
 */
export type GTSfx =
  | "spawn"
  | "melee"
  | "heavy"
  | "stone"
  | "arrow"
  | "bullet"
  | "shell"
  | "bolt"
  | "plasma"
  | "boom"
  | "die"
  | "baseHit"
  | "drum"
  | "era"
  | "coin"
  | "click"
  | "error"
  | "win"
  | "lose";
const KEY = "giuthanh-sound-muted";
/** khoảng tối thiểu (giây) giữa hai lần phát cùng một tiếng */
const GAP: Partial<Record<GTSfx, number>> = {
  melee: 0.07,
  heavy: 0.12,
  stone: 0.08,
  arrow: 0.06,
  bullet: 0.07,
  shell: 0.15,
  bolt: 0.08,
  plasma: 0.07,
  boom: 0.12,
  die: 0.1,
  baseHit: 0.25,
  spawn: 0.15,
  coin: 0.12,
};

class GTSound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last: Partial<Record<GTSfx, number>> = {};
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

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(
        1,
        this.ctx.sampleRate * 2,
        this.ctx.sampleRate,
      );
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  unlock() {
    this.ensure();
  }

  /** Cho nhạc nền dùng chung AudioContext + bộ nhiễu trắng (null nếu trình duyệt không hỗ trợ) */
  shared(): { ctx: AudioContext; noise: AudioBuffer } | null {
    const ctx = this.ensure();
    return ctx && this.noise ? { ctx, noise: this.noise } : null;
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem(KEY, m ? "1" : "0");
    } catch {
      /* bỏ qua */
    }
  }

  private noiseHit(
    t: number,
    type: BiquadFilterType,
    freq: number,
    dur: number,
    gain: number,
    q = 1,
    freq2?: number,
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.02);
  }

  private tone(
    t: number,
    f: number,
    dur: number,
    gain: number,
    type: OscillatorType = "sine",
    f2?: number,
  ) {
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

  /** một tiếng trống đồng: thân trầm + mặt trống */
  private drumHit(t: number, gain: number) {
    this.tone(t, 120, 0.5, gain, "sine", 55);
    this.noiseHit(t, "lowpass", 900, 0.18, gain * 0.5, 0.7, 200);
    this.tone(t, 340, 0.25, gain * 0.18, "triangle", 300);
  }

  play(kind: GTSfx, volume = 1) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const gap = GAP[kind];
    if (gap && now - (this.last[kind] ?? -9) < gap) return;
    this.last[kind] = now;
    const t = now + 0.005;
    const v = Math.max(0.05, Math.min(1, volume));
    switch (kind) {
      case "spawn":
        this.tone(t, 520, 0.08, 0.06 * v, "triangle", 780);
        break;
      case "melee":
        this.noiseHit(
          t,
          "bandpass",
          2800 + Math.random() * 1500,
          0.07,
          0.22 * v,
          4,
        );
        this.tone(t, 1900 + Math.random() * 600, 0.09, 0.03 * v, "square");
        break;
      case "heavy":
        this.tone(t, 90, 0.25, 0.35 * v, "sine", 45);
        this.noiseHit(t, "lowpass", 600, 0.2, 0.3 * v);
        break;
      case "stone":
        this.noiseHit(t, "bandpass", 900, 0.12, 0.18 * v, 1.2, 400);
        break;
      case "arrow":
        this.noiseHit(t, "bandpass", 3000, 0.14, 0.12 * v, 3, 1200);
        this.tone(t, 220, 0.06, 0.06 * v, "triangle", 160);
        break;
      case "bullet":
        this.noiseHit(t, "highpass", 1200, 0.12, 0.35 * v, 0.7, 500);
        this.tone(t, 160, 0.08, 0.15 * v, "sine", 60);
        break;
      case "shell":
        this.tone(t, 110, 0.4, 0.45 * v, "sine", 38);
        this.noiseHit(t, "lowpass", 1600, 0.35, 0.45 * v, 0.7, 150);
        break;
      case "bolt":
        this.tone(t, 1400, 0.16, 0.08 * v, "sawtooth", 180);
        this.noiseHit(t, "highpass", 3500, 0.1, 0.18 * v, 0.7);
        break;
      case "plasma":
        // tiếng xung năng lượng: quét tần cao xuống + rè nhẹ
        this.tone(t, 2200, 0.18, 0.07 * v, "sine", 420);
        this.tone(t, 660, 0.12, 0.05 * v, "square", 330);
        this.noiseHit(t, "bandpass", 5000, 0.08, 0.08 * v, 2);
        break;
      case "boom":
        this.tone(t, 140, 0.55, 0.5 * v, "sine", 30);
        this.noiseHit(t, "lowpass", 2600, 0.6, 0.5 * v, 0.6, 140);
        break;
      case "die":
        this.tone(t, 300 + Math.random() * 80, 0.18, 0.07 * v, "triangle", 120);
        break;
      case "baseHit":
        this.noiseHit(t, "lowpass", 400, 0.3, 0.35 * v, 0.8, 120);
        this.tone(t, 70, 0.3, 0.25 * v, "sine", 40);
        break;
      case "drum":
        // nhịp trống đồng giục quân: tùng tùng — tùng tùng tùng
        [0, 0.22, 0.6, 0.8, 1.0, 1.45].forEach((d, i) =>
          this.drumHit(t + d, i === 5 ? 0.8 : 0.55),
        );
        break;
      case "era":
        [392, 523, 659, 784].forEach((f, i) => {
          this.tone(t + i * 0.14, f, 0.5, 0.14, "sawtooth");
          this.tone(t + i * 0.14, f / 2, 0.5, 0.1, "triangle");
        });
        this.drumHit(t + 0.6, 0.6);
        break;
      case "coin":
        this.tone(t, 1568, 0.06, 0.06, "square");
        this.tone(t + 0.05, 2093, 0.12, 0.06, "square");
        break;
      case "click":
        this.tone(t, 900, 0.05, 0.08, "triangle");
        break;
      case "error":
        this.tone(t, 220, 0.14, 0.12, "square", 180);
        break;
      case "win":
        [523, 659, 784, 1047, 1319].forEach((f, i) =>
          this.tone(t + i * 0.12, f, i === 4 ? 0.8 : 0.25, 0.2, "triangle"),
        );
        [0, 0.3, 0.6].forEach((d) => this.drumHit(t + 0.7 + d, 0.5));
        break;
      case "lose":
        [440, 392, 349, 262].forEach((f, i) =>
          this.tone(t + i * 0.2, f, i === 3 ? 0.8 : 0.25, 0.16, "sawtooth"),
        );
        this.drumHit(t + 0.9, 0.6);
        break;
    }
  }
}

export const gtSound = new GTSound();
