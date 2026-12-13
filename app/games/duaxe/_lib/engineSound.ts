/** Tiếng động cơ xe đồ chơi (WebAudio): cao độ theo tốc độ; tắt theo nút âm thanh chung của game nhóm */
import { partySound } from "../../_shared/party/sound";

class EngineHum {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;

  start() {
    if (typeof window === "undefined" || this.ctx) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const g = ctx.createGain();
    g.gain.value = 0;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = 60;
    const o2 = ctx.createOscillator();
    o2.type = "square";
    o2.frequency.value = 30;
    const g2 = ctx.createGain();
    g2.gain.value = 0.35;
    o.connect(f);
    o2.connect(g2).connect(f);
    f.connect(g).connect(ctx.destination);
    o.start();
    o2.start();
    this.ctx = ctx;
    this.osc = o;
    this.osc2 = o2;
    this.gain = g;
    this.filter = f;
  }
  /** tốc độ 0..1+, tăng tốc thì gầm hơn */
  set(speed: number, boost: boolean) {
    const ctx = this.ctx;
    if (!ctx || !this.osc || !this.osc2 || !this.gain || !this.filter) return;
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const t = ctx.currentTime;
    const f = 55 + Math.max(0, speed) * 150 + (boost ? 40 : 0);
    this.osc.frequency.setTargetAtTime(f, t, 0.06);
    this.osc2.frequency.setTargetAtTime(f / 2, t, 0.06);
    this.filter.frequency.setTargetAtTime(600 + speed * 1400, t, 0.1);
    this.gain.gain.setTargetAtTime(partySound.muted ? 0 : 0.035 + Math.min(1, speed) * 0.04, t, 0.08);
  }
  stop() {
    try {
      this.osc?.stop();
      this.osc2?.stop();
      void this.ctx?.close();
    } catch {
      /* bỏ qua */
    }
    this.ctx = null;
    this.osc = this.osc2 = null;
    this.gain = null;
    this.filter = null;
  }
}

export const createEngineHum = () => new EngineHum();
