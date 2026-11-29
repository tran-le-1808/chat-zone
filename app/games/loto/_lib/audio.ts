/**
 * ÂM THANH LÔ TÔ (WebAudio tổng hợp, không cần file nhạc):
 *  - Nhạc nền: nhịp hội chợ 124 bpm — trống (kick / clap / hi-hat), bass nảy, giai điệu ngũ cung
 *    (La – Đô – Rê – Mi – Son) tiếng luyến kiểu đàn bầu. Giai điệu tự soạn.
 *  - Hiệu ứng: bốc số, dò số, chờ, kinh (kèn + pháo), kinh sai, thắng / thua.
 *  - Giọng rao: đoạn giọng thu sẵn bằng VieNeu-TTS (giọng Kim Thanh, public/loto/voice); thiếu thì dùng
 *    giọng tiếng Việt của trình duyệt (Web Speech API). Nhạc tự nhỏ lại khi đang rao.
 */
export type LTSfx = "start" | "call" | "mark" | "wait" | "kinh" | "false" | "win" | "lose" | "select";
const KEY = "loto-audio";

interface Prefs {
  music: boolean;
  voice: boolean;
  sfx: boolean;
}

/** Thư mục giọng rao thu sẵn (tạo bằng `npm run loto:voice`) */
const VOICE_DIR = "/loto/voice";

const BPM = 124;
const STEP = 60 / BPM / 4;
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** Hợp âm theo ô nhịp (gốc bass, MIDI): Am – G – Dm – Em */
const BASS_ROOTS = [45, 43, 38, 40];
/** Giai điệu 4 ô nhịp, 64 nốt móc kép: [bước, MIDI, độ dài (bước)] — ngũ cung La */
const MELODY: [number, number, number][] = [
  [0, 69, 2], [2, 72, 2], [4, 74, 4], [8, 76, 2], [10, 74, 2], [12, 72, 4],
  [16, 74, 2], [18, 76, 2], [20, 79, 4], [24, 76, 2], [26, 74, 2], [28, 69, 4],
  [32, 72, 2], [34, 74, 2], [36, 76, 2], [38, 79, 2], [40, 81, 4], [44, 79, 2], [46, 76, 2],
  [48, 74, 4], [52, 76, 2], [54, 74, 2], [56, 72, 2], [58, 69, 6],
];
/** Câu đáp (vòng chẵn): thưa hơn, xuống thấp */
const ANSWER: [number, number, number][] = [
  [0, 76, 4], [6, 74, 2], [8, 72, 4], [14, 69, 2],
  [16, 72, 4], [22, 74, 2], [24, 76, 6], [30, 79, 2],
  [32, 81, 4], [36, 79, 4], [40, 76, 4], [44, 74, 4],
  [48, 72, 4], [52, 74, 2], [54, 72, 2], [56, 69, 8],
];

class LTAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private loop = 0;
  private viVoice: SpeechSynthesisVoice | null = null;
  prefs: Prefs = { music: true, voice: true, sfx: true };
  voiceReady = false;

  constructor() {
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
      if (raw) this.prefs = { ...this.prefs, ...(JSON.parse(raw) as Partial<Prefs>) };
    } catch {
      /* bỏ qua */
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const load = () => {
        const vs = window.speechSynthesis.getVoices();
        this.viVoice = vs.find((v) => v.lang.toLowerCase().startsWith("vi")) ?? null;
        this.voiceReady = !!this.viVoice;
      };
      load();
      window.speechSynthesis.addEventListener?.("voiceschanged", load);
    }
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.prefs));
    } catch {
      /* bỏ qua */
    }
  }

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.55;
      this.musicBus.connect(this.master);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Gọi trong một thao tác của người dùng (trình duyệt chặn âm thanh tự phát) */
  unlock() {
    if (this.ensure()) void this.loadClips();
  }

  set(key: keyof Prefs, on: boolean) {
    this.prefs = { ...this.prefs, [key]: on };
    this.save();
    if (key === "music") {
      if (on) this.startMusic();
      else this.stopMusic();
    }
    if (key === "voice" && !on) this.cutVoice();
  }

  // ----------------------------------------------------------------- nhạc cụ

  private noiseHit(t: number, type: BiquadFilterType, freq: number, dur: number, gain: number, out: AudioNode) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.02);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g).connect(this.musicBus!);
    o.start(t);
    o.stop(t + 0.26);
  }

  private bass(t: number, m: number, dur: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(midi(m), t);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(260, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g).connect(this.musicBus!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** Tiếng luyến kiểu đàn bầu: vuốt lên nốt, rung (vibrato) chậm dần vào giữa nốt */
  private lead(t: number, m: number, dur: number, gain = 0.16) {
    const ctx = this.ctx!;
    const f = midi(m);
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const g = ctx.createGain();
    o.type = "triangle";
    o2.type = "sine";
    o.frequency.setValueAtTime(f * 0.94, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    o2.frequency.setValueAtTime(f * 2 * 0.94, t);
    o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.06);
    lfo.frequency.value = 5.2;
    lfoGain.gain.setValueAtTime(0, t);
    lfoGain.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(dur, 0.35));
    lfo.connect(lfoGain);
    lfoGain.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.setValueAtTime(gain, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(this.musicBus!);
    for (const x of [o, o2, lfo]) {
      x.start(t);
      x.stop(t + dur + 0.12);
    }
  }

  private scheduleStep(t: number, step: number) {
    const s = step % 64;
    const bar = Math.floor(s / 16);
    const b = s % 16;
    if (b % 4 === 0) this.kick(t);
    if (b === 4 || b === 12) this.noiseHit(t, "bandpass", 1500, 0.16, 0.5, this.musicBus!);
    if (b % 4 === 2) this.noiseHit(t, "highpass", 7000, 0.05, 0.25, this.musicBus!);
    else if (b % 2 === 1) this.noiseHit(t, "highpass", 9000, 0.025, 0.08, this.musicBus!);
    const root = BASS_ROOTS[bar];
    if (b === 0 || b === 8) this.bass(t, root, STEP * 2.5);
    if (b === 6 || b === 14) this.bass(t, root + 12, STEP * 1.6);
    if (b === 3 || b === 11) this.bass(t, root + 7, STEP * 1.2);
    // vòng 0, 1: giai điệu; vòng 2: câu đáp; vòng 3: chỉ có nhịp (đỡ nhàm)
    const phase = this.loop % 4;
    const notes = phase === 3 ? [] : phase === 2 ? ANSWER : MELODY;
    for (const [at, m, len] of notes) if (at === s) this.lead(t, m, len * STEP, phase === 2 ? 0.13 : 0.16);
    if (s === 63) this.loop += 1;
  }

  startMusic() {
    if (!this.prefs.music || this.timer) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.step = 0;
    this.loop = 0;
    this.nextTime = ctx.currentTime + 0.08;
    this.timer = setInterval(() => {
      const c = this.ctx!;
      while (this.nextTime < c.currentTime + 0.15) {
        this.scheduleStep(this.nextTime, this.step);
        this.nextTime += STEP;
        this.step += 1;
      }
    }, 25);
  }

  stopMusic() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Nhạc nhỏ lại khi đang rao */
  private duck(on: boolean) {
    if (!this.ctx || !this.musicBus) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(t);
    this.musicBus.gain.setTargetAtTime(on ? 0.18 : 0.55, t, 0.12);
  }

  // ----------------------------------------------------------------- giọng rao

  /** Danh sách đoạn giọng thu sẵn (VieNeu-TTS) — null: chưa tải, false: không có */
  private clipIndex: Record<string, string> | false | null = null;
  private clipLoad: Promise<void> | null = null;
  private clips = new Map<string, Promise<AudioBuffer | null>>();
  private playing: AudioBufferSourceNode[] = [];
  private queueEnd = 0;

  /** Tải danh sách giọng thu sẵn, rồi tải trước toàn bộ đoạn giọng (nhỏ, vài MB) */
  private loadClips(): Promise<void> {
    if (this.clipLoad) return this.clipLoad;
    this.clipLoad = fetch(`${VOICE_DIR}/manifest.json`)
      .then((r) => (r.ok ? (r.json() as Promise<{ clips: Record<string, { file: string }> }>) : null))
      .then((m) => {
        this.clipIndex = m ? Object.fromEntries(Object.entries(m.clips).map(([id, c]) => [id, `${VOICE_DIR}/${c.file}`])) : false;
        if (this.clipIndex) {
          const ids = Object.keys(this.clipIndex);
          let k = 0;
          const next = (): Promise<void> => (k < ids.length ? this.clip(ids[k++]).then(next) : Promise.resolve());
          void Promise.all([next(), next(), next()]);
        }
      })
      .catch(() => {
        this.clipIndex = false;
      });
    return this.clipLoad;
  }

  private clip(id: string): Promise<AudioBuffer | null> {
    const hit = this.clips.get(id);
    if (hit) return hit;
    const url = this.clipIndex ? this.clipIndex[id] : undefined;
    const ctx = this.ensure();
    const p =
      url && ctx
        ? fetch(url)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then((buf) => ctx.decodeAudioData(buf))
            .catch(() => null)
        : Promise.resolve(null);
    this.clips.set(id, p);
    return p;
  }

  /** Dừng câu đang rao */
  private cutVoice() {
    for (const src of this.playing) {
      try {
        src.stop();
      } catch {
        /* đã dừng */
      }
    }
    this.playing = [];
    this.queueEnd = 0;
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  }

  /**
   * Rao một câu: ưu tiên giọng thu sẵn (VieNeu-TTS, giọng Kim Thanh); thiếu đoạn nào thì đọc cả câu bằng giọng trình duyệt.
   * interrupt = ngắt câu đang rao (mặc định), không thì đọc nối sau.
   */
  say(line: { text: string; clips: string[] }, interrupt = true) {
    if (!this.prefs.voice) return;
    const ctx = this.ensure();
    if (!ctx) return;
    void this.loadClips().then(async () => {
      const bufs = this.clipIndex ? await Promise.all(line.clips.map((id) => this.clip(id))) : [];
      if (!bufs.length || bufs.some((b) => !b)) {
        this.speak(line.text, interrupt);
        return;
      }
      if (interrupt) this.cutVoice();
      let t = Math.max(ctx.currentTime + 0.02, this.queueEnd);
      const out = ctx.createGain();
      out.gain.value = 1.15;
      out.connect(this.master!);
      for (const b of bufs as AudioBuffer[]) {
        const src = ctx.createBufferSource();
        src.buffer = b;
        src.connect(out);
        src.start(t);
        this.playing.push(src);
        t += b.duration + 0.08;
      }
      this.queueEnd = t;
      this.duck(true);
      const last = this.playing[this.playing.length - 1];
      last.onended = () => {
        if (this.playing[this.playing.length - 1] === last) {
          this.playing = [];
          this.duck(false);
        }
      };
    });
  }

  /** Giọng trình duyệt (dự phòng khi chưa có giọng thu sẵn) */
  speak(text: string, interrupt = true) {
    if (!this.prefs.voice || typeof window === "undefined" || !window.speechSynthesis || !this.viVoice) return;
    const synth = window.speechSynthesis;
    if (interrupt) synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = this.viVoice;
    u.lang = this.viVoice.lang;
    u.rate = 1.08;
    u.pitch = 1.1;
    u.onstart = () => this.duck(true);
    u.onend = () => this.duck(false);
    u.onerror = () => this.duck(false);
    synth.speak(u);
  }

  stopVoice() {
    this.cutVoice();
    this.duck(false);
  }

  // ----------------------------------------------------------------- hiệu ứng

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

  play(kind: LTSfx) {
    if (!this.prefs.sfx) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;
    const out = this.master!;
    switch (kind) {
      case "start":
        // tiếng cồng
        this.tone(t, 196, 1.6, 0.35, "sine");
        this.tone(t, 294, 1.2, 0.12, "sine");
        this.tone(t, 523, 0.6, 0.06, "triangle");
        break;
      case "call":
        // lắc ống tre + "ting"
        for (let i = 0; i < 8; i++) this.noiseHit(t + i * 0.035, "bandpass", 2600 + Math.random() * 1200, 0.03, 0.22, out);
        this.tone(t + 0.32, 1568, 0.5, 0.16, "sine");
        this.tone(t + 0.32, 2349, 0.35, 0.05, "sine");
        break;
      case "mark":
        this.noiseHit(t, "bandpass", 3200, 0.04, 0.35, out);
        this.tone(t, 880, 0.06, 0.06, "triangle");
        break;
      case "select":
        this.noiseHit(t, "bandpass", 3600, 0.03, 0.15, out);
        break;
      case "wait":
        [880, 1109, 1319].forEach((f, i) => this.tone(t + i * 0.08, f, 0.25, 0.09, "triangle"));
        break;
      case "kinh":
        [523, 659, 784, 1047].forEach((f, i) => this.tone(t + i * 0.09, f, 0.3, 0.2, "square"));
        this.tone(t + 0.36, 1047, 0.8, 0.18, "sawtooth");
        for (let i = 0; i < 14; i++) this.noiseHit(t + 0.5 + i * (0.04 + Math.random() * 0.05), "bandpass", 1800 + Math.random() * 3000, 0.05, 0.4, out);
        break;
      case "false":
        this.tone(t, 160, 0.45, 0.25, "sawtooth", 110);
        this.tone(t, 166, 0.45, 0.2, "square", 112);
        break;
      case "win":
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(t + i * 0.11, f, i === 4 ? 0.7 : 0.2, 0.22, "triangle"));
        for (let i = 0; i < 18; i++) this.noiseHit(t + 0.6 + i * 0.06, "bandpass", 1500 + Math.random() * 3500, 0.05, 0.35, out);
        break;
      case "lose":
        [440, 392, 349, 294].forEach((f, i) => this.tone(t + i * 0.16, f, i === 3 ? 0.6 : 0.22, 0.18));
        break;
    }
  }
}

export const ltAudio = new LTAudio();
