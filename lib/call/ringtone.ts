/** Nhạc chuông (cuộc gọi đến) & tiếng chờ (đang gọi đi) tổng hợp bằng WebAudio — không cần tệp âm thanh */
export type RingKind = "incoming" | "outgoing";

export class Ringer {
  private ctx: AudioContext | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  kind: RingKind | null = null;

  start(kind: RingKind) {
    if (this.kind === kind) return;
    this.stop();
    if (typeof window === "undefined") return;
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    this.kind = kind;
    const play = () => {
      const ctx = this.ctx;
      if (!ctx) return;
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
      const t = ctx.currentTime + 0.02;
      const notes = kind === "incoming" ? [880, 1175, 880, 1175, 1568] : [440, 480];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = kind === "incoming" ? "triangle" : "sine";
        o.frequency.value = f;
        const at = t + (kind === "incoming" ? i * 0.16 : 0);
        const dur = kind === "incoming" ? 0.15 : 1.4;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(kind === "incoming" ? 0.18 : 0.06, at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        o.connect(g).connect(ctx.destination);
        o.start(at);
        o.stop(at + dur + 0.05);
      });
    };
    play();
    this.timer = setInterval(play, kind === "incoming" ? 2200 : 3500);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.kind = null;
  }

  /** tiếng "tút" khi cuộc gọi kết thúc */
  static hangupBeep() {
    if (typeof window === "undefined") return;
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return;
    const ctx = new C();
    [0, 0.35, 0.7].forEach((d) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 425;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.25);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + d);
      o.stop(ctx.currentTime + d + 0.3);
    });
    setTimeout(() => void ctx.close().catch(() => {}), 1500);
  }
}
