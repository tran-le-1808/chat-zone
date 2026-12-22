/**
 * MÔ PHỎNG ĐUA XE ĐỒ CHƠI (thuần TypeScript, bước cố định DT = 1/60 giây):
 * dựng đường đua từ điểm mốc, vật lý xe kiểu arcade (ga, phanh, lái, drift tích tăng tốc),
 * drift 3 cấp (xanh → cam → tím), đề-pa tăng tốc, hút gió sau xe khác, xuất phát turbo,
 * vật phẩm (turbo, turbo x3, vũng dầu, bóng nước, con quay đuổi, khiên) có vòng quay rút thăm,
 * đếm vòng, xếp hạng và máy lái (biết drift, có "cao su" để bám đuổi người chơi).
 * Dùng chung cho chơi với máy và chơi online (mỗi máy tự mô phỏng xe của mình).
 */
import { TRACKS, type TrackDef, type TrackId } from "./tracks";

export const DT = 1 / 60;

// ---------------------------------------------------------------- hằng số xe
export const KART = {
  maxSpeed: 24,
  boostSpeed: 34,
  accel: 20,
  brake: 30,
  reverseMax: 8,
  coast: 7,
  turnRate: 2.3,
  radius: 1.1,
  /** đoạn đường gồ ghề hai bên (chạy chậm) rồi tới tường */
  rough: 1.6,
  driftMin: 9,
  spinTime: 1.1,
  shieldTime: 6,
  boostTime: 1.4,
  /** drift: ngưỡng tích (giây) và thời gian tăng tốc từng cấp */
  driftTiers: [
    { charge: 0.8, boost: 0.55 },
    { charge: 1.6, boost: 1.0 },
    { charge: 2.6, boost: 1.6 },
  ],
  /** đề-pa tăng tốc trên mặt đường */
  padBoost: 0.9,
  padLen: 5,
  padWidth: 3.2,
  /** hút gió: chạy sát sau xe khác đủ lâu thì được tăng tốc */
  draftNeed: 1.2,
  draftBoost: 0.8,
  /** vòng quay rút vật phẩm (không dùng được tới khi quay xong) */
  rollTime: 1.0,
  /** con quay đuổi */
  homingSpeed: 42,
  homingLife: 9,
  /** xuất phát turbo / chết máy */
  startBoost: 1.3,
  stallTime: 0.9,
};

/** Cấp drift hiện tại (0 = chưa đủ, 1..3) */
export function driftTier(charge: number) {
  let tier = 0;
  KART.driftTiers.forEach((t, i) => {
    if (charge >= t.charge) tier = i + 1;
  });
  return tier;
}
export const DRIFT_COLORS = ["#4cc9f0", "#4cc9f0", "#ff9f1c", "#c77dff"];

export type ItemKind = "boost" | "triple" | "oil" | "balloon" | "homing" | "shield";
export const ITEM_KINDS: ItemKind[] = ["boost", "triple", "oil", "balloon", "homing", "shield"];
export const ITEM_LABEL: Record<ItemKind, string> = {
  boost: "Bình turbo",
  triple: "Turbo x3",
  oil: "Vũng dầu",
  balloon: "Bóng nước",
  homing: "Con quay đuổi",
  shield: "Khiên bong bóng",
};
export const ITEM_ICON: Record<ItemKind, string> = { boost: "🚀", triple: "⚡", oil: "🛢️", balloon: "🎈", homing: "🌀", shield: "🫧" };

// ---------------------------------------------------------------- đường đua
export interface Track {
  def: TrackDef;
  /** điểm lấy mẫu dọc tim đường */
  px: Float32Array;
  pz: Float32Array;
  /** tiếp tuyến (đơn vị) */
  tx: Float32Array;
  tz: Float32Array;
  /** quãng đường tích luỹ tới điểm i */
  s: Float32Array;
  n: number;
  length: number;
  half: number;
  /** độ cong (độ đổi hướng / mét) quanh mỗi điểm, cho máy lái giảm tốc */
  curv: Float32Array;
  boxes: { x: number; z: number; row: number; i: number }[];
  /** đề-pa tăng tốc: chỉ số mẫu đầu đề-pa + độ lệch ngang tâm */
  pads: { i: number; lat: number }[];
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

const trackCache = new Map<TrackId, Track>();

/** Dựng đường đua (lấy mẫu mỗi ~1 m) — có cache */
export function buildTrack(id: TrackId): Track {
  const hit = trackCache.get(id);
  if (hit) return hit;
  const def = TRACKS[id];
  const P = def.points;
  const raw: [number, number][] = [];
  const SUB = 24;
  for (let i = 0; i < P.length; i++) {
    const a = P[(i - 1 + P.length) % P.length];
    const b = P[i];
    const c = P[(i + 1) % P.length];
    const d = P[(i + 2) % P.length];
    for (let k = 0; k < SUB; k++) {
      const t = k / SUB;
      raw.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t)]);
    }
  }
  // lấy mẫu lại đều ~1 m
  let total = 0;
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const [x0, z0] = raw[i - 1];
    const [x1, z1] = raw[i % raw.length];
    total += Math.hypot(x1 - x0, z1 - z0);
    cum.push(total);
  }
  const n = Math.round(total);
  const px = new Float32Array(n);
  const pz = new Float32Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const target = (i / n) * total;
    while (cum[j + 1] < target) j++;
    const f = (target - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    const [x0, z0] = raw[j];
    const [x1, z1] = raw[(j + 1) % raw.length];
    px[i] = x0 + (x1 - x0) * f;
    pz[i] = z0 + (z1 - z0) * f;
  }
  const tx = new Float32Array(n);
  const tz = new Float32Array(n);
  const s = new Float32Array(n);
  const step = total / n;
  for (let i = 0; i < n; i++) {
    const a = (i - 1 + n) % n;
    const b = (i + 1) % n;
    const dx = px[b] - px[a];
    const dz = pz[b] - pz[a];
    const l = Math.hypot(dx, dz) || 1;
    tx[i] = dx / l;
    tz[i] = dz / l;
    s[i] = i * step;
  }
  const curv = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i - 3 + n) % n;
    const b = (i + 3) % n;
    const h1 = Math.atan2(tz[a], tx[a]);
    const h2 = Math.atan2(tz[b], tx[b]);
    curv[i] = Math.abs(wrapAngle(h2 - h1)) / (6 * step);
  }
  const half = def.width / 2;
  const boxes: Track["boxes"] = [];
  def.boxRows.forEach((frac, row) => {
    const i = Math.floor(frac * n) % n;
    const nx = -tz[i];
    const nz = tx[i];
    for (let k = 0; k < 4; k++) {
      const off = (k - 1.5) * (def.width / 4.6);
      boxes.push({ x: px[i] + nx * off, z: pz[i] + nz * off, row, i: k });
    }
  });
  const track: Track = { def, px, pz, tx, tz, s, n, length: total, half, curv, boxes, pads: placePads(def, n, step, curv, boxes) };
  trackCache.set(id, track);
  return track;
}

/**
 * Đặt đề-pa tự động ở các đoạn thẳng nhất (độ cong nhỏ trong ~30 m phía trước),
 * cách xa vạch đích và hộp quà, xen kẽ trái / giữa / phải.
 */
function placePads(def: TrackDef, n: number, step: number, curv: Float32Array, boxes: Track["boxes"]) {
  const want = def.pads ?? 3;
  const win = Math.round(30 / step);
  const score: { i: number; c: number }[] = [];
  for (let i = 0; i < n; i++) {
    let c = 0;
    for (let k = 0; k < win; k++) c = Math.max(c, curv[(i + k) % n]);
    score.push({ i, c });
  }
  score.sort((a, b) => a.c - b.c);
  const boxIdx = def.boxRows.map((f) => Math.floor(f * n) % n);
  const ringDist = (a: number, b: number) => Math.min(Math.abs(a - b), n - Math.abs(a - b)) * step;
  const picked: number[] = [];
  for (const { i } of score) {
    if (picked.length >= want) break;
    if (ringDist(i, 0) < 25) continue; // không đặt sát vạch xuất phát
    if (boxIdx.some((b) => ringDist(i, b) < 14)) continue;
    if (picked.some((p) => ringDist(i, p) < n * step * 0.18)) continue;
    picked.push(i);
  }
  void boxes;
  const lanes = [0, 0.5, -0.5];
  return picked.sort((a, b) => a - b).map((i, k) => ({ i, lat: lanes[k % lanes.length] * def.width * 0.5 }));
}

export function wrapAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Chiếu điểm lên tim đường: chỉ số mẫu gần nhất (tìm quanh `hint`), độ lệch ngang (dương = bên trái) */
export function project(t: Track, x: number, z: number, hint = -1): { idx: number; lat: number } {
  let best = 0;
  let bd = Infinity;
  if (hint >= 0) {
    for (let k = -40; k <= 40; k++) {
      const i = (hint + k + t.n) % t.n;
      const d = (t.px[i] - x) ** 2 + (t.pz[i] - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
  }
  if (hint < 0 || bd > 30 * 30) {
    for (let i = 0; i < t.n; i++) {
      const d = (t.px[i] - x) ** 2 + (t.pz[i] - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
  }
  const nx = -t.tz[best];
  const nz = t.tx[best];
  return { idx: best, lat: (x - t.px[best]) * nx + (z - t.pz[best]) * nz };
}

// ---------------------------------------------------------------- xe
export interface KartInput {
  throttle: number; // -1..1
  steer: number; // -1 (trái) .. 1 (phải)
  drift: boolean;
  item: boolean;
}
export const NO_INPUT: KartInput = { throttle: 0, steer: 0, drift: false, item: false };

export interface Kart {
  id: string;
  name: string;
  color: number;
  bot: boolean;
  x: number;
  z: number;
  heading: number;
  speed: number;
  /** chỉ số mẫu gần nhất & độ lệch ngang */
  idx: number;
  lat: number;
  /** số vòng đã hoàn thành (bắt đầu -1: đứng sau vạch xuất phát) */
  lap: number;
  /** quãng đường trong vòng hiện tại */
  s: number;
  /** đã về đích (thời gian đua, giây) */
  finish: number | null;
  item: ItemKind | null;
  /** số lần còn lại (turbo x3) */
  itemCount: number;
  /** vòng quay rút vật phẩm còn bao lâu */
  rollT: number;
  boostT: number;
  /** chết máy lúc xuất phát (không ga được) */
  stallT: number;
  /** thời gian đã chạy sát sau xe khác */
  draftT: number;
  spinT: number;
  shieldT: number;
  drift: 0 | -1 | 1;
  driftCharge: number;
  /** góc trượt hiển thị khi drift */
  slip: number;
  itemHeld: boolean;
  /** máy lái: làn riêng, độ khó */
  lane: number;
  skill: number;
  aiItemT: number;
}

export interface Hazard {
  id: string;
  kind: "oil" | "balloon" | "homing";
  /** con quay đuổi: xe bị nhắm, quãng đường dọc tim đường, độ lệch ngang hiện tại */
  target?: string;
  dist?: number;
  lat?: number;
  owner: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** thời điểm sinh (giây đua) */
  born: number;
  life: number;
  idx: number;
  dead: boolean;
}

export interface RaceEvent {
  type: "spawn" | "kill" | "box" | "hit" | "lap" | "finish" | "item" | "boost" | "pad" | "draft" | "start" | "stall";
  kart?: string;
  hazard?: Hazard;
  id?: string;
  box?: number;
  item?: ItemKind;
}

export interface RaceState {
  track: Track;
  laps: number;
  karts: Kart[];
  hazards: Hazard[];
  /** thời điểm (giây đua) hộp quà sẵn sàng lại */
  boxReady: number[];
  time: number;
  items: boolean;
  events: RaceEvent[];
  seq: number;
  rng: () => number;
}

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Vị trí xuất phát thứ `slot` (2 cột, lùi dần sau vạch) */
export function gridSlot(t: Track, slot: number) {
  const back = 4 + Math.floor(slot / 2) * 4.5;
  const i = (t.n - Math.round(back / (t.length / t.n)) + t.n) % t.n;
  const nx = -t.tz[i];
  const nz = t.tx[i];
  const off = (slot % 2 === 0 ? 1 : -1) * t.half * 0.42;
  return { x: t.px[i] + nx * off, z: t.pz[i] + nz * off, heading: Math.atan2(t.tz[i], t.tx[i]), idx: i };
}

export function newKart(t: Track, slot: number, p: { id: string; name: string; color: number; bot: boolean; skill?: number }): Kart {
  const g = gridSlot(t, slot);
  const pr = project(t, g.x, g.z, g.idx);
  return {
    ...p,
    x: g.x,
    z: g.z,
    heading: g.heading,
    speed: 0,
    idx: pr.idx,
    lat: pr.lat,
    lap: -1,
    s: t.s[pr.idx],
    finish: null,
    item: null,
    itemCount: 0,
    rollT: 0,
    boostT: 0,
    stallT: 0,
    draftT: 0,
    spinT: 0,
    shieldT: 0,
    drift: 0,
    driftCharge: 0,
    slip: 0,
    itemHeld: false,
    lane: ((slot * 37) % 5) / 2 - 1,
    skill: p.skill ?? 1,
    aiItemT: 0,
  };
}

export function newRace(opts: { track: TrackId; laps: number; items: boolean; seed: number; karts: { id: string; name: string; color: number; bot: boolean; skill?: number }[] }): RaceState {
  const track = buildTrack(opts.track);
  return {
    track,
    laps: opts.laps,
    karts: opts.karts.map((k, i) => newKart(track, i, k)),
    hazards: [],
    boxReady: track.boxes.map(() => 0),
    time: 0,
    items: opts.items,
    events: [],
    seq: 0,
    rng: mulberry(opts.seed),
  };
}

/** Tổng quãng đường đã đi (để xếp hạng) */
export function progress(k: Kart, t: Track) {
  if (k.finish !== null) return 1e9 - k.finish;
  return k.lap * t.length + k.s;
}

export function standings(r: RaceState): Kart[] {
  return r.karts.slice().sort((a, b) => progress(b, r.track) - progress(a, r.track));
}

/** Rút vật phẩm: xe càng tụt hạng càng dễ được tăng tốc */
export function rollItem(rank: number, total: number, rng: () => number): ItemKind {
  const back = total > 1 ? rank / (total - 1) : 0; // 0 = dẫn đầu, 1 = bét
  const w: [ItemKind, number][] = [
    ["boost", 1 + back * 2],
    ["triple", back > 0.4 ? back * 2.6 : 0],
    ["balloon", 1.5 + back * 0.5],
    ["homing", rank > 0 ? 0.3 + back * 1.4 : 0], // xe dẫn đầu không có ai để đuổi
    ["oil", 2 - back * 1.2],
    ["shield", 1.2 - back * 0.4],
  ];
  const sum = w.reduce((a, [, x]) => a + x, 0);
  let r = rng() * sum;
  for (const [k, x] of w) {
    r -= x;
    if (r <= 0) return k;
  }
  return "boost";
}

function emit(r: RaceState, e: RaceEvent) {
  r.events.push(e);
}

/** Một bước vật lý cho một xe (xe do máy này điều khiển) */
export function stepKart(r: RaceState, k: Kart, inp: KartInput, others: { x: number; z: number }[]) {
  const t = r.track;
  if (k.finish !== null) {
    // về đích: tự chạy chậm dần theo đường
    inp = { throttle: 0.3, steer: autoSteer(t, k, 0), drift: false, item: false };
  }
  k.boostT = Math.max(0, k.boostT - DT);
  k.shieldT = Math.max(0, k.shieldT - DT);
  k.rollT = Math.max(0, k.rollT - DT);
  const spinning = k.spinT > 0;
  if (spinning) {
    k.spinT = Math.max(0, k.spinT - DT);
    inp = NO_INPUT;
  }
  if (k.stallT > 0) {
    // chết máy lúc xuất phát: lái được nhưng không ga
    k.stallT = Math.max(0, k.stallT - DT);
    inp = { ...inp, throttle: Math.min(0, inp.throttle), drift: false };
  }
  const off = Math.abs(k.lat) > t.half;
  const boosted = k.boostT > 0;
  const max = (boosted ? KART.boostSpeed : KART.maxSpeed) * (off && !boosted ? 0.55 : 1) * (k.bot ? k.skill * rubberBand(r, k) : 1);

  // ga / phanh
  if (inp.throttle > 0) k.speed += KART.accel * inp.throttle * DT * (boosted ? 1.6 : 1);
  else if (inp.throttle < 0) k.speed += (k.speed > 0 ? KART.brake : KART.accel * 0.6) * inp.throttle * DT;
  else k.speed -= Math.sign(k.speed) * Math.min(Math.abs(k.speed), KART.coast * DT);
  if (boosted) k.speed = Math.max(k.speed, KART.maxSpeed);
  if (k.speed > max) k.speed = Math.max(max, k.speed - 40 * DT);
  if (k.speed < -KART.reverseMax) k.speed = -KART.reverseMax;

  // drift: giữ nút + đang lái + đủ nhanh
  if (!spinning && inp.drift && Math.abs(inp.steer) > 0.25 && k.speed > KART.driftMin) {
    if (k.drift === 0) k.drift = inp.steer > 0 ? 1 : -1;
  }
  if (k.drift !== 0 && (!inp.drift || k.speed < KART.driftMin * 0.7 || spinning)) {
    // nhả drift: tích tới cấp nào thì tăng tốc theo cấp đó (xanh / cam / tím)
    const tier = spinning ? 0 : driftTier(k.driftCharge);
    if (tier > 0) {
      k.boostT = Math.max(k.boostT, KART.driftTiers[tier - 1].boost);
      emit(r, { type: "boost", kart: k.id });
    }
    k.drift = 0;
    k.driftCharge = 0;
  }
  let yaw = 0;
  const speedF = Math.min(1, Math.abs(k.speed) / 7) * Math.sign(k.speed || 1);
  if (k.drift !== 0) {
    // drift: luôn ôm về một phía, lái chỉnh độ gắt
    // lái cùng chiều drift: cua gắt hơn; lái ngược: nới góc cua
    const amt = 0.55 + 0.6 * (inp.steer * k.drift);
    yaw = k.drift * KART.turnRate * amt * speedF;
    k.driftCharge += DT * (0.6 + Math.abs(inp.steer));
    k.slip += (k.drift * 0.45 - k.slip) * Math.min(1, DT * 8);
  } else {
    yaw = inp.steer * KART.turnRate * speedF * (boosted ? 0.85 : 1);
    k.slip += (0 - k.slip) * Math.min(1, DT * 8);
  }
  if (spinning) yaw = 9;
  k.heading = wrapAngle(k.heading + yaw * DT);

  // di chuyển
  const mv = spinning ? k.speed * 0.4 : k.speed;
  k.x += Math.cos(k.heading) * mv * DT;
  k.z += Math.sin(k.heading) * mv * DT;

  // hút gió: có xe ngay phía trước (trong hình nón hẹp, 3..14 m) đủ lâu thì được đẩy
  if (!spinning && k.finish === null && k.speed > KART.maxSpeed * 0.6) {
    const fx = Math.cos(k.heading);
    const fz = Math.sin(k.heading);
    let behind = false;
    for (const o of others) {
      const dx = o.x - k.x;
      const dz = o.z - k.z;
      const ahead = dx * fx + dz * fz;
      if (ahead < 3 || ahead > 14) continue;
      const side = Math.abs(-dx * fz + dz * fx);
      if (side < 1.6) {
        behind = true;
        break;
      }
    }
    if (behind) {
      k.draftT += DT;
      if (k.draftT >= KART.draftNeed) {
        k.draftT = 0;
        k.boostT = Math.max(k.boostT, KART.draftBoost);
        emit(r, { type: "draft", kart: k.id });
      }
    } else k.draftT = Math.max(0, k.draftT - DT * 2);
  } else k.draftT = 0;

  // va chạm xe khác (đẩy nhau ra)
  for (const o of others) {
    const dx = k.x - o.x;
    const dz = k.z - o.z;
    const d = Math.hypot(dx, dz);
    const min = KART.radius * 2;
    if (d > 0.001 && d < min) {
      const push = (min - d) * 0.6;
      k.x += (dx / d) * push;
      k.z += (dz / d) * push;
      k.speed *= 0.985;
    }
  }

  // chiếu lên đường, tường hai bên
  const prevIdx = k.idx;
  const pr = project(t, k.x, k.z, k.idx);
  k.idx = pr.idx;
  k.lat = pr.lat;
  const wall = t.half + KART.rough;
  if (Math.abs(k.lat) > wall) {
    const nx = -t.tz[k.idx];
    const nz = t.tx[k.idx];
    const over = Math.abs(k.lat) - wall;
    const sgn = Math.sign(k.lat);
    k.x -= nx * over * sgn;
    k.z -= nz * over * sgn;
    k.lat = wall * sgn;
    // húc tường: giảm tốc, bẻ hướng theo thành đường
    const along = Math.atan2(t.tz[k.idx], t.tx[k.idx]);
    const diff = wrapAngle(k.heading - along);
    k.heading = wrapAngle(along + diff * 0.5);
    k.speed *= 0.82;
    if (k.drift !== 0) {
      k.drift = 0;
      k.driftCharge = 0;
    }
  }

  // đếm vòng: đi qua vạch (chỉ số quay vòng)
  const half = t.n / 2;
  if (prevIdx > t.n - half / 2 && k.idx < half / 2) {
    k.lap += 1;
    if (k.finish === null) {
      if (k.lap >= r.laps) {
        k.finish = r.time;
        emit(r, { type: "finish", kart: k.id });
      } else if (k.lap >= 1) emit(r, { type: "lap", kart: k.id });
    }
  } else if (prevIdx < half / 2 && k.idx > t.n - half / 2) k.lap -= 1;
  k.s = t.s[k.idx];

  // đề-pa tăng tốc
  for (const pad of t.pads) {
    const d = (k.idx - pad.i + t.n) % t.n;
    if (d * (t.length / t.n) > KART.padLen) continue;
    if (Math.abs(k.lat - pad.lat) > KART.padWidth / 2 + KART.radius * 0.5) continue;
    if (k.boostT < KART.padBoost - 0.1) emit(r, { type: "pad", kart: k.id });
    k.boostT = Math.max(k.boostT, KART.padBoost);
  }

  // nhặt hộp quà
  if (r.items) {
    for (let b = 0; b < t.boxes.length; b++) {
      if (r.boxReady[b] > r.time) continue;
      const bx = t.boxes[b];
      if ((bx.x - k.x) ** 2 + (bx.z - k.z) ** 2 < 2.0 ** 2) {
        r.boxReady[b] = r.time + 3;
        emit(r, { type: "box", box: b, kart: k.id });
        if (!k.item) {
          const ranks = standings(r);
          k.item = rollItem(ranks.indexOf(k), ranks.length, r.rng);
          k.itemCount = k.item === "triple" ? 3 : 1;
          k.rollT = KART.rollTime;
          emit(r, { type: "item", kart: k.id, item: k.item });
        }
      }
    }
  }

  // dùng vật phẩm (nhấn — không giữ)
  if (inp.item && !k.itemHeld && k.item && !spinning && k.rollT <= 0) fireItem(r, k);
  k.itemHeld = inp.item;
}

/**
 * "Cao su" cho máy: tụt xa sau người chơi dẫn đầu thì nhanh hơn chút, vượt xa thì chậm lại,
 * để cuộc đua luôn sát nút. Chỉ tính theo xe người (không phải máy).
 */
export function rubberBand(r: RaceState, k: Kart) {
  let best = -Infinity;
  for (const o of r.karts) if (!o.bot && o.finish === null) best = Math.max(best, progress(o, r.track));
  if (best === -Infinity) return 1;
  const gap = (best - progress(k, r.track)) / r.track.length; // dương = máy đang tụt sau
  return Math.max(0.93, Math.min(1.09, 1 + gap * 0.18));
}

/**
 * Xuất phát: gọi một lần đúng lúc đèn xanh.
 * `gasSince` = giây (âm) lúc bắt đầu giữ ga trong đếm ngược, null = không giữ.
 * Giữ ga trong ~0.75 s cuối → turbo; giữ quá sớm → chết máy.
 */
export function applyStart(r: RaceState, k: Kart, gasSince: number | null) {
  if (gasSince === null) return;
  if (gasSince >= -0.75) {
    k.boostT = Math.max(k.boostT, KART.startBoost);
    k.speed = Math.max(k.speed, KART.maxSpeed * 0.6);
    emit(r, { type: "start", kart: k.id });
  } else if (gasSince < -1.8) {
    k.stallT = KART.stallTime;
    emit(r, { type: "stall", kart: k.id });
  }
}

/** Lái tự động bám tim đường (dùng cho máy lái & sau khi về đích) */
function autoSteer(t: Track, k: Kart, laneOff: number) {
  const look = Math.round(6 + Math.abs(k.speed) * 0.45);
  const i = (k.idx + look) % t.n;
  const nx = -t.tz[i];
  const nz = t.tx[i];
  const tx = t.px[i] + nx * laneOff;
  const tz = t.pz[i] + nz * laneOff;
  const want = Math.atan2(tz - k.z, tx - k.x);
  const diff = wrapAngle(want - k.heading);
  return Math.max(-1, Math.min(1, diff * 2.4));
}

export function fireItem(r: RaceState, k: Kart) {
  const it = k.item;
  if (!it) return;
  if (it === "triple") {
    // turbo x3: mỗi lần nhấn dùng một bình
    k.itemCount = Math.max(0, k.itemCount - 1);
    if (k.itemCount === 0) k.item = null;
    k.boostT = Math.max(k.boostT, 1.0);
    emit(r, { type: "boost", kart: k.id });
    return;
  }
  k.item = null;
  k.itemCount = 0;
  if (it === "homing") {
    // nhắm xe ngay phía trên trong bảng xếp hạng
    const ranks = standings(r);
    const me = ranks.indexOf(k);
    const target = me > 0 ? ranks[me - 1].id : undefined;
    r.seq += 1;
    const h: Hazard = {
      id: `${k.id}:${r.seq}`,
      kind: "homing",
      owner: k.id,
      target,
      dist: k.lap * r.track.length + k.s + 2.5,
      lat: k.lat,
      x: k.x,
      z: k.z,
      vx: 0,
      vz: 0,
      born: r.time,
      life: KART.homingLife,
      idx: k.idx,
      dead: false,
    };
    r.hazards.push(h);
    emit(r, { type: "spawn", hazard: { ...h } });
    return;
  }
  if (it === "boost") {
    k.boostT = Math.max(k.boostT, KART.boostTime);
    emit(r, { type: "boost", kart: k.id });
  } else if (it === "shield") {
    k.shieldT = KART.shieldTime;
  } else {
    const fx = Math.cos(k.heading);
    const fz = Math.sin(k.heading);
    r.seq += 1;
    const h: Hazard =
      it === "oil"
        ? { id: `${k.id}:${r.seq}`, kind: "oil", owner: k.id, x: k.x - fx * 2.6, z: k.z - fz * 2.6, vx: 0, vz: 0, born: r.time, life: 18, idx: k.idx, dead: false }
        : { id: `${k.id}:${r.seq}`, kind: "balloon", owner: k.id, x: k.x + fx * 2.4, z: k.z + fz * 2.4, vx: fx * (Math.max(0, k.speed) + 30), vz: fz * (Math.max(0, k.speed) + 30), born: r.time, life: 2.6, idx: k.idx, dead: false };
    r.hazards.push(h);
    emit(r, { type: "spawn", hazard: { ...h } });
  }
}

/** Trúng đòn: khiên đỡ được một lần */
export function hitKart(r: RaceState, k: Kart) {
  if (k.shieldT > 0) {
    k.shieldT = 0;
    return false;
  }
  k.spinT = KART.spinTime;
  k.speed *= 0.35;
  k.drift = 0;
  k.driftCharge = 0;
  return true;
}

/** Cập nhật vật cản; kiểm tra va chạm với các xe `mine` (xe do máy này điều khiển) */
export function stepHazards(r: RaceState, mine: Set<string>) {
  const t = r.track;
  for (const h of r.hazards) {
    if (h.dead) continue;
    if (r.time - h.born > h.life) {
      h.dead = true;
      continue;
    }
    if (h.kind === "homing") {
      if (!stepHoming(r, h)) {
        h.dead = true;
        continue;
      }
    } else if (h.kind === "balloon") {
      h.x += h.vx * DT;
      h.z += h.vz * DT;
      const pr = project(t, h.x, h.z, h.idx);
      h.idx = pr.idx;
      if (Math.abs(pr.lat) > t.half + KART.rough) {
        h.dead = true;
        continue;
      }
    }
    const rad = h.kind === "oil" ? 1.7 : h.kind === "homing" ? 1.4 : 1.3;
    for (const k of r.karts) {
      if (!mine.has(k.id) || k.finish !== null) continue;
      // không tự trúng bóng của mình ngay khi vừa ném; con quay không bao giờ quay lại người ném
      if (h.owner === k.id && (h.kind === "homing" || r.time - h.born < 0.6)) continue;
      if ((h.x - k.x) ** 2 + (h.z - k.z) ** 2 < (rad + KART.radius * 0.6) ** 2) {
        h.dead = true;
        const spun = hitKart(r, k);
        emit(r, { type: "kill", id: h.id });
        if (spun) emit(r, { type: "hit", kart: k.id, id: h.id });
        break;
      }
    }
  }
  if (r.hazards.length > 60) r.hazards = r.hazards.filter((h) => !h.dead);
}

/**
 * Con quay đuổi chạy dọc tim đường (giống nhau trên mọi máy vì chỉ phụ thuộc thời gian),
 * khi tới gần xe bị nhắm thì lao thẳng vào xe đó. Trả về false nếu hết đường đuổi.
 */
function stepHoming(r: RaceState, h: Hazard) {
  const t = r.track;
  const target = h.target ? r.karts.find((k) => k.id === h.target) : undefined;
  if (target && target.finish !== null) return false;
  h.dist = (h.dist ?? 0) + KART.homingSpeed * DT;
  const tp = target ? target.lap * t.length + target.s : Infinity;
  const gap = tp - h.dist;
  if (target && gap < 14 && gap > -6) {
    // gần rồi: lao thẳng vào xe
    const dx = target.x - h.x;
    const dz = target.z - h.z;
    const d = Math.hypot(dx, dz) || 1;
    const step = Math.min(d, KART.homingSpeed * 1.1 * DT);
    h.x += (dx / d) * step;
    h.z += (dz / d) * step;
    const pr = project(t, h.x, h.z, h.idx);
    h.idx = pr.idx;
    h.lat = pr.lat;
    return true;
  }
  if (target && gap <= -6) return false; // vượt quá mục tiêu (mục tiêu bị đẩy lùi / dịch chuyển)
  // bám tim đường, độ lệch ngang dần về làn của mục tiêu
  const s = ((h.dist % t.length) + t.length) % t.length;
  const i = Math.min(t.n - 1, Math.floor(s / (t.length / t.n)));
  const wantLat = target ? target.lat : 0;
  h.lat = (h.lat ?? 0) + (wantLat - (h.lat ?? 0)) * Math.min(1, DT * 2);
  h.idx = i;
  h.x = t.px[i] - t.tz[i] * h.lat;
  h.z = t.pz[i] + t.tx[i] * h.lat;
  return true;
}

/** Máy lái: bám làn riêng, giảm tốc trước cua, drift ở cua dài, dùng vật phẩm khi hợp lý */
export function botInput(r: RaceState, k: Kart): KartInput {
  const t = r.track;
  const lane = k.lane * t.half * 0.45;
  const steer = autoSteer(t, k, lane);
  // nhìn trước độ cong để giảm tốc
  let curv = 0;
  for (let a = 4; a <= 22; a += 3) curv = Math.max(curv, t.curv[(k.idx + a + Math.round(Math.abs(k.speed) * 0.3)) % t.n]);
  const corner = 0.06 / Math.max(0.004, curv);
  const want = Math.min(KART.maxSpeed, 8 + corner * 4.2);
  const throttle = k.speed > want + 2 ? -0.6 : k.speed > want ? 0.1 : 1;

  // drift ở cua dài (máy giỏi mới biết): bắt đầu khi đang lái gắt, giữ tới khi cua hết
  let drift = false;
  if (k.skill >= 0.95) {
    if (k.drift !== 0) drift = curv > 0.012 && Math.sign(steer) !== -k.drift;
    else drift = curv > 0.03 && Math.abs(steer) > 0.45 && k.speed > KART.driftMin + 3;
  }

  let item = false;
  k.aiItemT -= DT;
  if (k.item && k.aiItemT <= 0) {
    k.aiItemT = 0.5 + r.rng() * 1.5;
    const ranks = standings(r);
    const me = ranks.indexOf(k);
    if ((k.item === "boost" || k.item === "triple") && curv < 0.02) item = true;
    else if (k.item === "homing" && me > 0) item = true;
    else if (k.item === "shield") item = true;
    else if (k.item === "oil" && me < ranks.length - 1) item = true;
    else if (k.item === "balloon" && me > 0) {
      const ahead = ranks[me - 1];
      const ang = wrapAngle(Math.atan2(ahead.z - k.z, ahead.x - k.x) - k.heading);
      if (Math.abs(ang) < 0.25 && Math.hypot(ahead.x - k.x, ahead.z - k.z) < 30) item = true;
    }
    if (r.rng() < 0.15) item = true;
  }
  return { throttle, steer, drift, item };
}

/** Một bước cho cả cuộc đua (chơi với máy): mọi xe trên máy này */
export function stepRace(r: RaceState, inputs: Record<string, KartInput>) {
  r.time += DT;
  const mine = new Set(r.karts.map((k) => k.id));
  for (const k of r.karts) {
    const inp = k.bot ? botInput(r, k) : (inputs[k.id] ?? NO_INPUT);
    const others = r.karts.filter((o) => o !== k);
    stepKart(r, k, inp, others);
  }
  stepHazards(r, mine);
}

/** Lấy & xoá sự kiện (âm thanh, hiệu ứng, gửi mạng) */
export function drainEvents(r: RaceState): RaceEvent[] {
  return r.events.splice(0, r.events.length);
}
