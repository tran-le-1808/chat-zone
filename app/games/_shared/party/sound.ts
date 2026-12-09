/** ÂM THANH GAME NHÓM (WebAudio tổng hợp, không cần file): tích tắc, nổ, đúng, sai, chuyền, thắng… */
export type PartySfx = "tick" | "boom" | "correct" | "wrong" | "pass" | "turn" | "win" | "pop" | "vote" | "reveal" | "start";
const KEY = "party-sound-muted";

class PartySound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private listeners = new Set<() => void>();
  constructor() {
    try {
      this.muted = typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "1";
    } catch {
      this.muted = false;
    }
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getMuted = () => this.muted;
  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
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
    this.listeners.forEach((f) => f());
  }
  private tone(t: number, f: number, dur: number, gain: number, type: OscillatorType = "sine", to = f) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  /** tiếng nổ: nhiễu trắng lọc thấp, tắt dần */
  private noise(t: number, dur: number, gain: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1800, t);
    lp.frequency.exponentialRampToValueAtTime(120, t + dur);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(lp).connect(g).connect(this.master!);
    src.start(t);
  }
  play(kind: PartySfx) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    switch (kind) {
      case "tick":
        this.tone(t, 1500, 0.04, 0.07, "square");
        break;
      case "boom":
        this.noise(t, 1.1, 0.9);
        this.tone(t, 140, 0.6, 0.35, "sine", 40);
        break;
      case "correct":
        [784, 988, 1319].forEach((f, i) => this.tone(t + i * 0.07, f, 0.22, 0.13, "triangle"));
        break;
      case "wrong":
        this.tone(t, 300, 0.22, 0.12, "sawtooth", 180);
        break;
      case "pass":
        this.tone(t, 520, 0.12, 0.1, "triangle", 880);
        break;
      case "turn":
        [523, 659, 784].forEach((f, i) => this.tone(t + i * 0.09, f, 0.26, 0.12));
        break;
      case "win":
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(t + i * 0.11, f, 0.4, 0.13, "triangle"));
        break;
      case "pop":
        this.tone(t, 900, 0.06, 0.08, "sine", 500);
        break;
      case "vote":
        this.tone(t, 660, 0.08, 0.09, "square", 520);
        break;
      case "reveal":
        this.tone(t, 440, 0.3, 0.12, "triangle", 660);
        break;
      case "start":
        [392, 523, 659, 784].forEach((f, i) => this.tone(t + i * 0.08, f, 0.2, 0.1, "square"));
        break;
    }
  }
}

export const partySound = new PartySound();
