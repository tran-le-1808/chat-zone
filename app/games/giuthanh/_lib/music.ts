/**
 * NHẠC NỀN GIỮ THÀNH NGÀN NĂM — tổng hợp trực tiếp bằng WebAudio (không tải tệp), mỗi triều đại
 * một bản riêng (giai điệu tự sáng tác, thang âm & nhạc cụ theo thời đại):
 *
 *  0 Văn Lang  — ngũ cung điệu Bắc: sáo trúc, đàn đá, trống đồng, nền trầm
 *  1 Đại Việt  — ngũ cung có Si giáng: đàn bầu luyến, đàn tranh rải, trống trận
 *  2 Hoả Khí   — ngũ cung thứ, nhịp hành quân: kèn đồng, trống cơm, bè trầm "um-pa"
 *  3 Cơ Khí    — ngũ cung Rê: bè trầm máy, tiếng gõ kim loại, hơi nước xì
 *  4 Tinh Tú   — thang Lydia: nền hợp âm, chuỗi rải có tiếng vọng, giai điệu thưa
 *
 * Bộ xếp lịch "nhìn trước": mỗi 25 ms xếp các nốt trong 0,15 s tới theo lưới 16 nhịp con / ô nhịp.
 * Đổi triều đại: chuyển ở đầu ô nhịp kế tiếp (không bị gãy giữa câu).
 * Căng thẳng (thành mình yếu): thêm lớp trống dồn + nhanh nhịp hơn một chút.
 */

/** [bậc trong thang âm (-1 = nghỉ), độ dài theo nhịp con] — mỗi ô nhịp đủ 16 nhịp con */
type Bar = [number, number][];

interface Song {
  bpm: number;
  /** thang âm (số MIDI) cho giai điệu */
  scale: number[];
  /** 4 ô nhịp giai điệu, lặp theo thứ tự A B A C D ... */
  bars: Bar[];
  /** thứ tự ô nhịp trong một vòng */
  order: number[];
  /** nốt gốc của bè trầm theo từng ô nhịp (MIDI) */
  roots: number[];
}

const SONGS: Song[] = [
  // 0 — Văn Lang: thong thả, mộc mạc
  {
    bpm: 84,
    scale: [60, 62, 65, 67, 69],
    bars: [
      [
        [4, 4],
        [5, 2],
        [4, 2],
        [3, 6],
        [-1, 2],
      ],
      [
        [2, 3],
        [3, 1],
        [4, 4],
        [3, 2],
        [2, 2],
        [1, 4],
      ],
      [
        [5, 4],
        [6, 2],
        [5, 2],
        [4, 4],
        [3, 4],
      ],
      [
        [2, 2],
        [1, 2],
        [0, 8],
        [-1, 4],
      ],
    ],
    order: [0, 1, 0, 3, 2, 1, 2, 3],
    roots: [48, 48, 53, 48, 53, 48, 53, 48],
  },
  // 1 — Đại Việt: trang nghiêm, hào khí
  {
    bpm: 96,
    scale: [60, 62, 65, 67, 70],
    bars: [
      [
        [3, 2],
        [4, 2],
        [5, 4],
        [4, 2],
        [3, 2],
        [2, 4],
      ],
      [
        [2, 2],
        [3, 2],
        [1, 4],
        [0, 4],
        [1, 4],
      ],
      [
        [5, 2],
        [6, 2],
        [7, 4],
        [6, 2],
        [5, 2],
        [4, 4],
      ],
      [
        [3, 4],
        [2, 2],
        [1, 2],
        [0, 6],
        [-1, 2],
      ],
    ],
    order: [0, 1, 0, 3, 2, 1, 2, 3],
    roots: [48, 46, 48, 41, 46, 41, 48, 48],
  },
  // 2 — Hoả Khí: hành quân
  {
    bpm: 112,
    scale: [69, 72, 74, 76, 79],
    bars: [
      [
        [0, 3],
        [0, 1],
        [2, 4],
        [3, 2],
        [4, 2],
        [3, 4],
      ],
      [
        [4, 3],
        [3, 1],
        [2, 2],
        [1, 2],
        [2, 8],
      ],
      [
        [5, 3],
        [5, 1],
        [4, 2],
        [3, 2],
        [4, 4],
        [2, 4],
      ],
      [
        [1, 2],
        [2, 2],
        [3, 2],
        [1, 2],
        [0, 6],
        [-1, 2],
      ],
    ],
    order: [0, 1, 0, 3, 2, 1, 2, 3],
    roots: [45, 43, 45, 40, 48, 43, 48, 45],
  },
  // 3 — Cơ Khí: nhịp máy đều
  {
    bpm: 120,
    scale: [62, 65, 67, 69, 72],
    bars: [
      [
        [0, 2],
        [2, 2],
        [3, 2],
        [4, 2],
        [3, 4],
        [1, 4],
      ],
      [
        [0, 2],
        [2, 2],
        [3, 2],
        [5, 2],
        [4, 8],
      ],
      [
        [3, 2],
        [4, 2],
        [3, 2],
        [2, 2],
        [1, 4],
        [0, 4],
      ],
      [
        [2, 4],
        [1, 4],
        [0, 6],
        [-1, 2],
      ],
    ],
    order: [0, 1, 0, 3, 2, 2, 1, 3],
    roots: [38, 38, 41, 38, 43, 41, 38, 38],
  },
  // 4 — Tinh Tú: bồng bềnh không gian
  {
    bpm: 100,
    scale: [60, 62, 64, 66, 67, 69, 71],
    bars: [
      [
        [4, 6],
        [5, 2],
        [6, 4],
        [4, 4],
      ],
      [
        [2, 8],
        [3, 4],
        [4, 4],
      ],
      [
        [6, 4],
        [7, 4],
        [9, 4],
        [8, 4],
      ],
      [
        [4, 8],
        [-1, 8],
      ],
    ],
    order: [0, 1, 0, 3, 2, 1, 2, 3],
    roots: [48, 50, 48, 50, 45, 50, 48, 48],
  },
];

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const noteOf = (scale: number[], deg: number) =>
  scale[((deg % scale.length) + scale.length) % scale.length] +
  12 * Math.floor(deg / scale.length);

const KEY = "giuthanh-music-muted";
const LOOKAHEAD = 0.15;
const TICK_MS = 25;
/** âm lượng chung của nhạc (nhỏ hơn tiếng trận) */
const MUSIC_VOL = 0.22;

class GTMusic {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private bus: GainNode | null = null;
  private echo: { input: GainNode } | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  /** nhịp con hiện tại trong ô nhịp (0..15) và chỉ số ô nhịp trong vòng */
  private step = 0;
  private bar = 0;
  /** nốt giai điệu đang chờ: vị trí trong ô nhịp */
  private era = 0;
  private pendingEra: number | null = null;
  private tension = 0;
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

  /** Gắn vào AudioContext dùng chung (gọi sau một thao tác của người chơi) */
  attach(shared: { ctx: AudioContext; noise: AudioBuffer } | null) {
    if (!shared || this.ctx) return;
    const { ctx, noise } = shared;
    this.ctx = ctx;
    this.noise = noise;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    this.bus = ctx.createGain();
    this.bus.gain.value = this.muted ? 0 : MUSIC_VOL;
    this.bus.connect(comp).connect(ctx.destination);
    // tiếng vọng (dùng cho sáo và chuỗi rải không gian)
    const input = ctx.createGain();
    input.gain.value = 1;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.36;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2400;
    input.connect(delay);
    delay.connect(lp).connect(fb).connect(delay);
    lp.connect(this.bus);
    this.echo = { input };
  }

  get playing() {
    return this.timer !== null;
  }

  start(era: number) {
    if (!this.ctx) return;
    this.era = Math.max(0, Math.min(SONGS.length - 1, era));
    this.pendingEra = null;
    if (this.timer) return;
    this.step = 0;
    this.bar = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), TICK_MS);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Đổi bản nhạc theo triều đại — áp dụng ở đầu ô nhịp kế tiếp */
  setEra(era: number) {
    const e = Math.max(0, Math.min(SONGS.length - 1, era));
    if (e !== this.era) this.pendingEra = e;
  }

  /** 0..1: thành mình càng yếu càng căng */
  setTension(v: number) {
    this.tension = Math.max(0, Math.min(1, v));
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem(KEY, m ? "1" : "0");
    } catch {
      /* bỏ qua */
    }
    if (this.bus && this.ctx)
      this.bus.gain.setTargetAtTime(
        m ? 0 : MUSIC_VOL,
        this.ctx.currentTime,
        0.15,
      );
  }

  // ---------------------------------------------------------------- xếp lịch

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") {
      // trình duyệt đang tạm dừng âm thanh: dời mốc thời gian để không dồn nốt
      if (ctx) this.nextTime = ctx.currentTime + 0.05;
      return;
    }
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      if (this.step === 0 && this.pendingEra !== null) {
        this.era = this.pendingEra;
        this.pendingEra = null;
        this.bar = 0;
        this.chime(this.nextTime);
      }
      this.playStep(this.nextTime);
      const song = SONGS[this.era];
      const bpm = song.bpm * (1 + this.tension * 0.08);
      this.nextTime += 60 / bpm / 4;
      this.step = (this.step + 1) % 16;
      if (this.step === 0) this.bar = (this.bar + 1) % song.order.length;
    }
  }

  private playStep(t: number) {
    const song = SONGS[this.era];
    const s = this.step;
    const sixteenth = 60 / song.bpm / 4;
    const barIdx = song.order[this.bar];
    const root = song.roots[this.bar];

    // giai điệu: nốt bắt đầu đúng nhịp con này
    let pos = 0;
    for (const [deg, len] of song.bars[barIdx]) {
      if (pos === s && deg >= 0)
        this.lead(t, hz(noteOf(song.scale, deg)), len * sixteenth);
      pos += len;
    }

    switch (this.era) {
      case 0: {
        if (s === 0) this.drone(t, hz(root), 16 * sixteenth);
        if (s === 0 || s === 8) this.bronzeDrum(t, s === 0 ? 0.55 : 0.35);
        if (s === 4 || s === 12) this.thump(t, 0.18);
        if (s % 4 === 2)
          this.pluck(
            t,
            hz(noteOf(song.scale, [0, 2, 3, 2][(s >> 2) & 3]) - 12),
            0.09,
            0.7,
          );
        break;
      }
      case 1: {
        if (s === 0) this.drone(t, hz(root), 16 * sixteenth, 0.08);
        // đàn tranh rải hợp âm 1 – 5 – 8 – 10
        if (s % 2 === 0) {
          const arp = [0, 7, 12, 15, 12, 7, 12, 19][(s >> 1) & 7];
          this.pluck(t, hz(root + 12 + arp), 0.07, 0.9);
        }
        if ([0, 3, 8, 10, 11].includes(s))
          this.thump(t, s === 0 ? 0.45 : 0.25, 95);
        break;
      }
      case 2: {
        // um-pa: gốc ở phách 1, 3; quãng năm ở phách 2, 4
        if (s % 4 === 0)
          this.bass(
            t,
            hz((s % 8 === 0 ? root : root + 7) - 12),
            3 * sixteenth,
            "triangle",
            0.3,
          );
        if (s === 0 || s === 8) this.thump(t, 0.45);
        if (s === 4 || s === 12) this.snare(t, 0.22);
        if (s === 14 || s === 15) this.snare(t, 0.08);
        break;
      }
      case 3: {
        // bè trầm máy móc chạy nốt móc đơn
        if (s % 2 === 0) {
          const off = [0, 0, 7, 12, 0, 10, 7, 12][(s >> 1) & 7];
          this.bass(t, hz(root + off), 1.6 * sixteenth, "square", 0.2);
        }
        if (s % 4 === 0) this.thump(t, 0.3);
        if (s % 4 === 2) this.clank(t, 0.12);
        if (s % 2 === 1) this.tick(t, 0.04);
        if (s === 0 && this.bar % 2 === 0) this.hiss(t, 8 * sixteenth, 0.05);
        break;
      }
      default: {
        if (s === 0) this.pad(t, root, 16 * sixteenth);
        // chuỗi rải nốt móc kép, đi qua tiếng vọng
        const arp = [0, 4, 7, 11, 14, 11, 7, 4][s & 7];
        this.arp(t, hz(root + 24 + arp), 0.05);
        if (s === 0 || s === 8) this.thump(t, 0.22, 70);
        if (s % 2 === 1) this.tick(t, 0.02);
      }
    }

    // lớp căng thẳng: trống dồn
    if (this.tension > 0.35) {
      const k = (this.tension - 0.35) / 0.65;
      if (s % 2 === 0) this.thump(t, 0.12 + 0.25 * k, 85);
      if (s % 4 === 3) this.snare(t, 0.06 + 0.12 * k);
    }
  }

  // ---------------------------------------------------------------- nhạc cụ

  /** Giai điệu theo triều đại */
  private lead(t: number, f: number, dur: number) {
    switch (this.era) {
      case 0:
        return this.flute(t, f, dur);
      case 1:
        return this.danBau(t, f, dur);
      case 2:
        return this.brass(t, f, dur);
      case 3:
        return this.squareLead(t, f, dur);
      default:
        return this.spaceLead(t, f, dur);
    }
  }

  private env(t: number, a: number, peak: number, hold: number, r: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, hold));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, hold) + r);
    return g;
  }

  private osc(type: OscillatorType, f: number, t: number, end: number) {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.start(t);
    o.stop(end);
    return o;
  }

  private vibrato(
    o: OscillatorNode,
    t: number,
    rate: number,
    depth: number,
    delay: number,
    end: number,
  ) {
    const ctx = this.ctx!;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(depth, t + delay);
    lfo.connect(g).connect(o.frequency);
    lfo.start(t);
    lfo.stop(end);
  }

  /** Sáo trúc: sóng sin, rung hơi, chút tiếng gió */
  private flute(t: number, f: number, dur: number) {
    const end = t + dur + 0.3;
    const o = this.osc("sine", f, t, end);
    this.vibrato(o, t, 5.2, f * 0.008, 0.18, end);
    const g = this.env(t, 0.07, 0.32, dur * 0.85, 0.25);
    o.connect(g).connect(this.bus!);
    g.connect(this.echo!.input);
    const b = this.noiseSrc(t, dur);
    const bp = this.ctx!.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = f * 2;
    bp.Q.value = 6;
    const bg = this.env(t, 0.03, 0.05, dur * 0.4, 0.2);
    b.connect(bp).connect(bg).connect(this.bus!);
  }

  /** Đàn bầu: nốt luyến từ dưới lên, rung sâu dần */
  private danBau(t: number, f: number, dur: number) {
    const end = t + dur + 0.4;
    const o = this.osc("sine", f * 0.94, t, end);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
    this.vibrato(o, t, 5.5, f * 0.014, 0.25, end);
    const o2 = this.osc("triangle", f * 2, t, end);
    const g2 = this.env(t, 0.01, 0.05, 0.05, dur * 0.8);
    o2.connect(g2).connect(this.bus!);
    const g = this.env(t, 0.02, 0.3, dur * 0.6, 0.35);
    o.connect(g).connect(this.bus!);
  }

  /** Kèn đồng: răng cưa qua lọc thông thấp mở rồi khép */
  private brass(t: number, f: number, dur: number) {
    const ctx = this.ctx!;
    const end = t + dur + 0.2;
    const o = this.osc("sawtooth", f, t, end);
    const o2 = this.osc("sawtooth", f * 1.004, t, end);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.linearRampToValueAtTime(2400, t + 0.06);
    lp.frequency.exponentialRampToValueAtTime(1300, t + 0.25);
    const g = this.env(t, 0.03, 0.14, dur * 0.8, 0.12);
    o.connect(lp);
    o2.connect(lp);
    lp.connect(g).connect(this.bus!);
  }

  private squareLead(t: number, f: number, dur: number) {
    const ctx = this.ctx!;
    const end = t + dur + 0.2;
    const o = this.osc("square", f, t, end);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1700;
    const g = this.env(t, 0.01, 0.13, dur * 0.7, 0.1);
    o.connect(lp).connect(g).connect(this.bus!);
  }

  private spaceLead(t: number, f: number, dur: number) {
    const end = t + dur + 0.8;
    const o = this.osc("sine", f, t, end);
    this.vibrato(o, t, 4, f * 0.006, 0.4, end);
    const o2 = this.osc("triangle", f * 2, t, end);
    const g = this.env(t, 0.15, 0.22, dur * 0.8, 0.6);
    const g2 = this.env(t, 0.15, 0.04, dur * 0.8, 0.6);
    o.connect(g).connect(this.bus!);
    o2.connect(g2).connect(this.bus!);
    g.connect(this.echo!.input);
  }

  /** Đàn đá / đàn tranh: gảy tắt nhanh */
  private pluck(t: number, f: number, peak: number, decay: number) {
    const ctx = this.ctx!;
    const end = t + decay + 0.05;
    const o = this.osc("triangle", f, t, end);
    const o2 = this.osc("sine", f * 2.01, t, end);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(3200, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + decay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(lp);
    o2.connect(lp);
    lp.connect(g).connect(this.bus!);
  }

  private arp(t: number, f: number, peak: number) {
    const ctx = this.ctx!;
    const o = this.osc("sine", f, t, t + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(this.bus!);
    g.connect(this.echo!.input);
  }

  /** Nền trầm: nốt gốc + quãng năm, rất nhỏ */
  private drone(t: number, f: number, dur: number, peak = 0.1) {
    const end = t + dur + 0.6;
    for (const [m, v] of [
      [1, 1],
      [1.5, 0.6],
    ] as const) {
      const o = this.osc("sine", f * m, t, end);
      const g = this.env(t, 0.4, peak * v, dur * 0.9, 0.5);
      o.connect(g).connect(this.bus!);
    }
  }

  private bass(
    t: number,
    f: number,
    dur: number,
    type: OscillatorType,
    peak: number,
  ) {
    const ctx = this.ctx!;
    const o = this.osc(type, f, t, t + dur + 0.1);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = type === "square" ? 650 : 900;
    const g = this.env(t, 0.008, peak, dur * 0.6, dur * 0.4);
    o.connect(lp).connect(g).connect(this.bus!);
  }

  /** Nền hợp âm Tinh Tú: 3 răng cưa lệch tông qua lọc ấm */
  private pad(t: number, root: number, dur: number) {
    const ctx = this.ctx!;
    const end = t + dur + 1.4;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    const g = this.env(t, 0.9, 0.07, dur * 0.85, 1.2);
    for (const iv of [0, 7, 11, 16]) {
      for (const det of [-6, 6]) {
        const o = this.osc("sawtooth", hz(root + 12 + iv), t, end);
        o.detune.value = det;
        o.connect(lp);
      }
    }
    lp.connect(g).connect(this.bus!);
  }

  private noiseSrc(t: number, dur: number) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
    return src;
  }

  /** Trống đồng: thân trầm rơi tông + bồi âm kim loại ngân dài */
  private bronzeDrum(t: number, peak: number) {
    const o = this.osc("sine", 82, t, t + 1.4);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.5);
    const g = this.env(t, 0.004, peak, 0.02, 0.9);
    o.connect(g).connect(this.bus!);
    for (const [f, v] of [
      [187, 0.12],
      [293, 0.07],
      [431, 0.04],
    ] as const) {
      const p = this.osc("sine", f, t, t + 1.6);
      const pg = this.env(t, 0.003, peak * v, 0.02, 1.4);
      p.connect(pg).connect(this.bus!);
    }
  }

  private thump(t: number, peak: number, f0 = 120) {
    const o = this.osc("sine", f0, t, t + 0.35);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    const g = this.env(t, 0.003, peak, 0.01, 0.25);
    o.connect(g).connect(this.bus!);
  }

  private snare(t: number, peak: number) {
    const ctx = this.ctx!;
    const n = this.noiseSrc(t, 0.2);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1900;
    bp.Q.value = 0.8;
    const g = this.env(t, 0.002, peak, 0.01, 0.16);
    n.connect(bp).connect(g).connect(this.bus!);
    const o = this.osc("triangle", 190, t, t + 0.12);
    const og = this.env(t, 0.002, peak * 0.4, 0.01, 0.08);
    o.connect(og).connect(this.bus!);
  }

  private clank(t: number, peak: number) {
    const ctx = this.ctx!;
    const n = this.noiseSrc(t, 0.1);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3800;
    const g = this.env(t, 0.001, peak, 0.005, 0.06);
    n.connect(hp).connect(g).connect(this.bus!);
    const o = this.osc("square", 1760, t, t + 0.12);
    const og = this.env(t, 0.001, peak * 0.25, 0.005, 0.09);
    o.connect(og).connect(this.bus!);
  }

  private tick(t: number, peak: number) {
    const ctx = this.ctx!;
    const n = this.noiseSrc(t, 0.05);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7000;
    const g = this.env(t, 0.001, peak, 0.003, 0.035);
    n.connect(hp).connect(g).connect(this.bus!);
  }

  private hiss(t: number, dur: number, peak: number) {
    const ctx = this.ctx!;
    const n = this.noiseSrc(t, dur);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 5000;
    const g = this.env(t, dur * 0.4, peak, dur * 0.5, dur * 0.4);
    n.connect(hp).connect(g).connect(this.bus!);
  }

  /** Tiếng chuông báo sang triều đại mới (đầu ô nhịp đầu tiên) */
  private chime(t: number) {
    const song = SONGS[this.era];
    song.scale
      .slice(0, 3)
      .forEach((m, i) => this.pluck(t + i * 0.09, hz(m + 12), 0.12, 1.2));
  }
}

export const gtMusic = new GTMusic();
/** Số bản nhạc (= số triều đại) — để kiểm tra khớp dữ liệu */
export const MUSIC_SONGS = SONGS.length;
/** Kiểm tra mọi ô nhịp đủ 16 nhịp con (dùng trong test) */
export const musicBarLengths = () =>
  SONGS.map((s) => s.bars.map((b) => b.reduce((n, [, len]) => n + len, 0)));
