/**
 * THẾ GIỚI ĐUA phía trình duyệt: chạy mô phỏng bước cố định theo đồng hồ chung,
 * xe do máy này điều khiển (xe mình + xe máy nếu đang "chạy hộ") thì mô phỏng thật,
 * xe người khác thì nội suy từ gói vị trí nhận qua mạng. Chơi với máy: mọi xe đều ở máy này.
 */
import {
  applyStart,
  botInput,
  KART,
  buildTrack,
  drainEvents,
  DT,
  newRace,
  NO_INPUT,
  progress,
  project,
  standings,
  stepHazards,
  stepKart,
  type Hazard,
  type Kart,
  type KartInput,
  type RaceEvent,
  type RaceState,
} from "./race";
import type { TrackId } from "./tracks";

export interface NetAdapter {
  sendPos: (t: number, list: PosTuple[]) => void;
  sendEv: (ev: NetEvent) => void;
  sendFinish: (id: string) => void;
}

/** [id, x, z, heading, speed, progress, flags] */
export type PosTuple = [string, number, number, number, number, number, number];

export type NetEvent =
  | { type: "spawn"; kart: string; h: Hazard }
  | { type: "kill"; id: string }
  | { type: "box"; box: number };

export interface WorldKart {
  id: string;
  name: string;
  color: number;
  bot: boolean;
  skill?: number;
}

const F_SPIN = 1;
const F_BOOST = 2;
const F_SHIELD = 4;
const F_DRIFT = 8;
const F_DRIFT_NEG = 16;
const SEND_EVERY = 1 / 12;
const INTERP_DELAY = 0.12;

interface Snap {
  t: number;
  x: number;
  z: number;
  h: number;
  spd: number;
  p: number;
  f: number;
}

export class RaceWorld {
  race: RaceState;
  myId: string;
  /** xe do máy này mô phỏng */
  local = new Set<string>();
  input: KartInput = { ...NO_INPUT };
  /** thời điểm xuất phát (ms, theo đồng hồ chung) và độ lệch đồng hồ chung so với máy này */
  startAt: number;
  offset: number;
  net: NetAdapter | null;
  remote = new Map<string, Snap[]>();
  /** sự kiện cho giao diện / âm thanh */
  fx: RaceEvent[] = [];
  private sendAcc = 0;
  private finishedSent = new Set<string>();
  /** giây (âm) lúc bắt đầu giữ ga trong đếm ngược — cho xuất phát turbo */
  private gasSince: number | null = null;
  private started = false;

  constructor(opts: { track: TrackId; laps: number; items: boolean; seed: number; karts: WorldKart[]; myId: string; startAt: number; offset?: number; net?: NetAdapter | null; local: string[] }) {
    this.race = newRace({ track: opts.track, laps: opts.laps, items: opts.items, seed: opts.seed, karts: opts.karts });
    this.myId = opts.myId;
    this.startAt = opts.startAt;
    this.offset = opts.offset ?? 0;
    this.net = opts.net ?? null;
    opts.local.forEach((id) => this.local.add(id));
  }

  get track() {
    return this.race.track;
  }
  me(): Kart | undefined {
    return this.race.karts.find((k) => k.id === this.myId);
  }
  /** giây đua hiện tại theo đồng hồ chung (âm = đang đếm ngược) */
  clock(nowMs = Date.now()) {
    return (nowMs + this.offset - this.startAt) / 1000;
  }

  /** Nhận quyền chạy hộ xe máy (máy chủ đổi người) — lấy trạng thái từ gói vị trí cuối cùng */
  setLocal(ids: string[]) {
    for (const id of ids) {
      if (this.local.has(id)) continue;
      const k = this.race.karts.find((x) => x.id === id);
      const buf = this.remote.get(id);
      const last = buf?.[buf.length - 1];
      if (k && last) this.applySnap(k, last);
      this.local.add(id);
    }
    for (const id of [...this.local]) if (!ids.includes(id)) this.local.delete(id);
  }

  private applySnap(k: Kart, s: Snap) {
    const t = this.race.track;
    k.x = s.x;
    k.z = s.z;
    k.heading = s.h;
    k.speed = s.spd;
    const lap = Math.floor(s.p / t.length);
    k.lap = lap;
    const pr = project(t, k.x, k.z, k.idx);
    k.idx = pr.idx;
    k.lat = pr.lat;
    k.s = t.s[pr.idx];
    k.spinT = s.f & F_SPIN ? 0.2 : 0;
    k.boostT = s.f & F_BOOST ? 0.2 : 0;
    k.shieldT = s.f & F_SHIELD ? 0.5 : 0;
    k.drift = s.f & F_DRIFT ? (s.f & F_DRIFT_NEG ? -1 : 1) : 0;
  }

  /** Gói vị trí từ máy khác */
  onRemotePos(list: PosTuple[]) {
    const t = this.clock();
    for (const e of list) {
      const [id, x, z, h, spd, p, f] = e;
      if (this.local.has(id)) continue;
      const buf = this.remote.get(id) ?? [];
      buf.push({ t, x, z, h, spd, p, f });
      if (buf.length > 20) buf.splice(0, buf.length - 20);
      this.remote.set(id, buf);
    }
  }

  /** Sự kiện vật phẩm từ máy khác */
  onRemoteEv(ev: NetEvent) {
    const r = this.race;
    if (ev.type === "spawn") {
      if (!r.hazards.some((h) => h.id === ev.h.id)) {
        // bù thời gian bay của bóng nước theo độ trễ
        const h = { ...ev.h, dead: false };
        const late = Math.max(0, r.time - h.born);
        h.x += h.vx * late;
        h.z += h.vz * late;
        if (h.kind === "homing") h.dist = (h.dist ?? 0) + KART.homingSpeed * late;
        r.hazards.push(h);
        this.fx.push({ type: "spawn", hazard: h });
      }
    } else if (ev.type === "kill") {
      const h = r.hazards.find((x) => x.id === ev.id);
      if (h) h.dead = true;
    } else if (ev.type === "box") {
      if (ev.box >= 0 && ev.box < r.boxReady.length) r.boxReady[ev.box] = r.time + 3;
    }
  }

  /** Chạy tới thời điểm hiện tại (gọi mỗi khung hình) */
  update(nowMs = Date.now()) {
    const r = this.race;
    const target = this.clock(nowMs);
    if (target <= 0) {
      r.time = Math.min(0, target);
      // theo dõi lúc bắt đầu giữ ga (nhả ra là tính lại)
      if (this.input.throttle > 0) this.gasSince ??= target;
      else this.gasSince = null;
      return;
    }
    if (r.time < 0) r.time = 0;
    if (!this.started) {
      this.started = true;
      this.applyStarts(target);
    }
    let steps = 0;
    while (r.time + DT <= target && steps < 8) {
      this.stepOnce();
      steps++;
    }
    // máy bị treo lâu: bỏ qua phần trễ thay vì chạy dồn
    if (target - r.time > 0.5) r.time = target;
    this.interpolateRemote(target);
  }

  /** Đèn xanh: xe mình theo thời điểm giữ ga; xe máy (chạy trên máy này) thì ngẫu nhiên theo độ giỏi */
  private applyStarts(target: number) {
    const r = this.race;
    // vào trễ (mở trang khi đã đua được một lúc) thì bỏ qua
    if (target > 1) return;
    for (const k of r.karts) {
      if (!this.local.has(k.id)) continue;
      if (k.id === this.myId) applyStart(r, k, this.input.throttle > 0 ? this.gasSince : null);
      else if (k.bot && r.rng() < 0.35 * k.skill) applyStart(r, k, -0.3);
    }
  }

  private stepOnce() {
    const r = this.race;
    r.time += DT;
    for (const k of r.karts) {
      if (!this.local.has(k.id)) continue;
      const inp = k.bot ? botInput(r, k) : k.id === this.myId ? this.input : NO_INPUT;
      const others = r.karts.filter((o) => o !== k);
      stepKart(r, k, inp, others);
    }
    stepHazards(r, this.local);
    for (const e of drainEvents(r)) this.handleEvent(e);
    this.sendAcc += DT;
    if (this.net && this.sendAcc >= SEND_EVERY) {
      this.sendAcc = 0;
      this.net.sendPos(r.time, this.localTuples());
    }
  }

  private handleEvent(e: RaceEvent) {
    this.fx.push(e);
    if (!this.net) return;
    if (e.type === "spawn" && e.hazard) this.net.sendEv({ type: "spawn", kart: e.hazard.owner, h: roundHazard(e.hazard) });
    else if (e.type === "kill" && e.id) this.net.sendEv({ type: "kill", id: e.id });
    else if (e.type === "box" && e.box !== undefined) this.net.sendEv({ type: "box", box: e.box });
    else if (e.type === "finish" && e.kart && !this.finishedSent.has(e.kart)) {
      this.finishedSent.add(e.kart);
      this.net.sendFinish(e.kart);
    }
  }

  localTuples(): PosTuple[] {
    const t = this.race.track;
    return this.race.karts
      .filter((k) => this.local.has(k.id))
      .map((k) => {
        let f = 0;
        if (k.spinT > 0) f |= F_SPIN;
        if (k.boostT > 0) f |= F_BOOST;
        if (k.shieldT > 0) f |= F_SHIELD;
        if (k.drift !== 0) f |= F_DRIFT | (k.drift < 0 ? F_DRIFT_NEG : 0);
        const r2 = (v: number) => Math.round(v * 100) / 100;
        return [k.id, r2(k.x), r2(k.z), r2(k.heading), r2(k.speed), r2(k.lap * t.length + k.s), f] as PosTuple;
      });
  }

  /** Xe người khác: nội suy giữa hai gói vị trí (trễ ~120 ms cho mượt) */
  private interpolateRemote(now: number) {
    const t = this.race.track;
    const at = now - INTERP_DELAY;
    for (const k of this.race.karts) {
      if (this.local.has(k.id)) continue;
      const buf = this.remote.get(k.id);
      if (!buf?.length) continue;
      let a = buf[0];
      let b = buf[buf.length - 1];
      for (let i = 0; i < buf.length - 1; i++)
        if (buf[i].t <= at && buf[i + 1].t >= at) {
          a = buf[i];
          b = buf[i + 1];
          break;
        }
      const span = b.t - a.t;
      const f = span > 0 ? Math.max(0, Math.min(1.2, (at - a.t) / span)) : 1;
      let dh = b.h - a.h;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      const snap: Snap = { t: at, x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, h: a.h + dh * f, spd: b.spd, p: a.p + (b.p - a.p) * f, f: b.f };
      this.applySnap(k, snap);
      k.s = ((snap.p % t.length) + t.length) % t.length;
    }
  }

  standings() {
    return standings(this.race);
  }
  rankOf(id: string) {
    return this.standings().findIndex((k) => k.id === id) + 1;
  }
  progressOf(k: Kart) {
    return progress(k, this.race.track);
  }
  /** chạy ngược chiều? */
  wrongWay(k: Kart) {
    const t = this.race.track;
    const along = Math.atan2(t.tz[k.idx], t.tx[k.idx]);
    let d = k.heading - along;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d) > 2.1 && Math.abs(k.speed) > 3;
  }
  drainFx() {
    return this.fx.splice(0, this.fx.length);
  }
}

/** Làm tròn số trong gói vật cản (gói sự kiện bị giới hạn kích thước ở máy chủ) */
function roundHazard(h: Hazard): Hazard {
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const out: Hazard = { ...h, x: r3(h.x), z: r3(h.z), vx: r3(h.vx), vz: r3(h.vz), born: r3(h.born) };
  if (h.dist !== undefined) out.dist = r3(h.dist);
  if (h.lat !== undefined) out.lat = r3(h.lat);
  return out;
}

export { buildTrack };
