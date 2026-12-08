/**
 * ENGINE GIỮ THÀNH NGÀN NĂM (TS thuần, chạy theo bước thời gian cố định, tất định).
 * Hai thành ở hai đầu một chiến tuyến. Luyện quân -> quân tự tiến, tự đánh. Hạ quân địch được vàng + uy danh;
 * đủ uy danh thì lên thời đại mới. Thành nào sập trước thì thua.
 * State được sửa tại chỗ (game thời gian thực), step() trả về danh sách sự kiện cho hiệu ứng / âm thanh.
 */
import {
  BASE_HALF,
  BASE_INCOME,
  BASE_X,
  DRUM_CD,
  DRUM_DMG,
  DRUM_SPEED,
  DRUM_TIME,
  ERAS,
  FARM_COST,
  FARM_INCOME,
  MATCH_TIME,
  MOMENTUM,
  FORGE_BONUS,
  FORGE_MAX,
  forgeCost,
  KILL_GOLD,
  KILL_XP,
  LOSS_XP,
  MAX_FIELD,
  MAX_QUEUE,
  SELL_REFUND,
  siegeMul,
  SLOT_COST,
  SPECIAL_CD,
  SPECIAL_FIRST,
  SPECIAL_SPAN,
  START_GOLD,
  START_SLOTS,
  TOWER_SLOTS,
  type TowerDef,
  type ProjKind,
  type UnitDef,
} from "./data";

export type Side = 0 | 1;

export interface Unit {
  id: number;
  side: Side;
  era: number;
  /** 0 cận chiến, 1 tầm xa, 2 hạng nặng */
  kind: number;
  x: number;
  hp: number;
  maxHp: number;
  cd: number;
  /** hệ số rèn binh khí lúc ra quân */
  mul: number;
  /** đang đánh (để vẽ tư thế) */
  attacking: boolean;
  /** thời điểm ra đòn gần nhất (giây trận) */
  lastHit: number;
  /** quãng đã đi (nhịp bước chân) */
  walked: number;
}

export interface Projectile {
  id: number;
  side: Side;
  kind: ProjKind;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  dur: number;
  dmg: number;
  splash: number;
  /** id quân mục tiêu, -1 = thành địch, -2 = đòn tuyệt kỹ (nổ lan đủ sát thương, không đánh thành) */
  target: number;
}

export interface QueueItem {
  era: number;
  kind: number;
  left: number;
  total: number;
}

export interface Tower {
  era: number;
  /** 0 cân bằng, 1 bắn nhanh, 2 hạng nặng */
  type: number;
  cd: number;
}

/** Một đòn tuyệt kỹ đang chờ rơi */
export interface Strike {
  x: number;
  at: number;
  era: number;
}

export interface SideState {
  gold: number;
  xp: number;
  era: number;
  hp: number;
  maxHp: number;
  queue: QueueItem[];
  towers: (Tower | null)[];
  /** số ô tháp đã mở (1..TOWER_SLOTS) */
  slots: number;
  /** hồi chiêu tuyệt kỹ thời đại */
  specialCd: number;
  strikes: Strike[];
  farm: number;
  forge: number;
  drumCd: number;
  drumLeft: number;
  /** hệ số thu nhập (máy khó được cộng quân lương) */
  incomeMul: number;
  kills: number;
  lost: number;
}

export interface GTState {
  t: number;
  sides: [SideState, SideState];
  units: Unit[];
  projs: Projectile[];
  nextId: number;
  /** null khi hoà (hết giờ, ngang nhau) */
  winner: Side | null;
  /** cách trận kết thúc; null = đang đánh */
  ended: "base" | "time" | null;
}

export type GTEvent =
  | { type: "spawn"; side: Side; x: number }
  | { type: "melee"; side: Side; x: number; y: number; heavy: boolean }
  | { type: "shoot"; side: Side; kind: ProjKind; x: number; y: number }
  | {
      type: "impact";
      side: Side;
      kind: ProjKind;
      x: number;
      y: number;
      splash: number;
    }
  | {
      type: "die";
      /** mã quân (đấu online: lọc trùng khi máy khách tự mô phỏng trước) */
      id: number;
      side: Side;
      x: number;
      era: number;
      kind: number;
      gold: number;
    }
  | { type: "baseHit"; side: Side; dmg: number }
  | { type: "era"; side: Side; era: number }
  | { type: "drum"; side: Side }
  | { type: "special"; side: Side; era: number }
  | { type: "over"; winner: Side | null };

export type GTCommand =
  | { kind: "train"; unit: number }
  | { kind: "era" }
  | { kind: "tower"; slot: number; type?: number }
  | { kind: "sell"; slot: number }
  | { kind: "slot" }
  | { kind: "special" }
  | { kind: "drum" }
  | { kind: "farm" }
  | { kind: "forge" };

export type GTError =
  "gold" | "xp" | "queue" | "slot" | "locked" | "cooldown" | "max" | "over";
export const GT_ERROR_VI: Record<GTError, string> = {
  gold: "Không đủ vàng",
  xp: "Chưa đủ uy danh",
  queue: "Hàng chờ đã đầy",
  slot: "Ô tháp không hợp lệ",
  locked: "Ô tháp chưa mở",
  cooldown: "Chưa hồi xong",
  max: "Đã đạt mức tối đa",
  over: "Trận đã kết thúc",
};

export const dirOf = (side: Side) => (side === 0 ? 1 : -1);
export const unitDef = (u: { era: number; kind: number }): UnitDef =>
  ERAS[u.era].units[u.kind];
/** mép trước của thành phe `side` */
export const baseFront = (side: Side) => BASE_X[side] + dirOf(side) * BASE_HALF;
export const spawnX = (side: Side) => baseFront(side) + dirOf(side) * 14;
/** vị trí đặt tháp: 0 tường trước, 1 nóc thành, 2-3 trên giàn tháp phụ phía sau */
const SLOT_POS = [
  { dx: 28, y: 92 },
  { dx: -14, y: 128 },
  { dx: -44, y: 168 },
  { dx: -10, y: 200 },
];
export const towerPos = (side: Side, slot: number) => ({
  x: BASE_X[side] + dirOf(side) * SLOT_POS[slot].dx,
  y: SLOT_POS[slot].y,
});
export const towerDef = (tw: { era: number; type: number }): TowerDef =>
  ERAS[tw.era].towers[tw.type] ?? ERAS[tw.era].towers[0];
/** giá mở ô tháp kế tiếp; null khi đã mở hết */
export const slotCost = (me: Pick<SideState, "slots">): number | null =>
  me.slots >= TOWER_SLOTS ? null : SLOT_COST[me.slots - START_SLOTS];
export const incomeOf = (s: SideState) =>
  (BASE_INCOME + FARM_INCOME * s.farm) * ERAS[s.era].income * s.incomeMul;

function newSide(incomeMul: number): SideState {
  return {
    gold: START_GOLD,
    xp: 0,
    era: 0,
    hp: ERAS[0].baseHp,
    maxHp: ERAS[0].baseHp,
    queue: [],
    towers: new Array<Tower | null>(TOWER_SLOTS).fill(null),
    slots: START_SLOTS,
    specialCd: SPECIAL_FIRST,
    strikes: [],
    farm: 0,
    forge: 0,
    drumCd: 0,
    drumLeft: 0,
    incomeMul,
    kills: 0,
    lost: 0,
  };
}

export function newGame(incomeMul: [number, number] = [1, 1]): GTState {
  return {
    t: 0,
    sides: [newSide(incomeMul[0]), newSide(incomeMul[1])],
    units: [],
    projs: [],
    nextId: 1,
    winner: null,
    ended: null,
  };
}

export type ApplyResult = { ok: true } | { ok: false; error: GTError };

/** Lệnh của người chơi / máy. Sửa state tại chỗ. */
export function apply(
  s: GTState,
  side: Side,
  c: GTCommand,
  events?: GTEvent[],
): ApplyResult {
  if (s.ended) return { ok: false, error: "over" };
  const me = s.sides[side];
  switch (c.kind) {
    case "train": {
      const def = ERAS[me.era].units[c.unit];
      if (!def) return { ok: false, error: "slot" };
      if (me.queue.length >= MAX_QUEUE) return { ok: false, error: "queue" };
      if (me.gold < def.cost) return { ok: false, error: "gold" };
      me.gold -= def.cost;
      me.queue.push({
        era: me.era,
        kind: c.unit,
        left: def.train,
        total: def.train,
      });
      return { ok: true };
    }
    case "era": {
      const era = ERAS[me.era];
      if (me.era >= ERAS.length - 1) return { ok: false, error: "max" };
      if (me.xp < era.xpNext) return { ok: false, error: "xp" };
      me.era++;
      const next = ERAS[me.era];
      me.hp += next.baseHp - me.maxHp;
      me.maxHp = next.baseHp;
      events?.push({ type: "era", side, era: me.era });
      return { ok: true };
    }
    case "tower": {
      if (c.slot < 0 || c.slot >= TOWER_SLOTS)
        return { ok: false, error: "slot" };
      if (c.slot >= me.slots) return { ok: false, error: "locked" };
      const type = c.type ?? 0;
      if (type < 0 || type > 2) return { ok: false, error: "slot" };
      const cost = towerCost(me, c.slot, type);
      if (cost === null) return { ok: false, error: "max" };
      if (me.gold < cost) return { ok: false, error: "gold" };
      me.gold -= cost;
      me.towers[c.slot] = { era: me.era, type, cd: 0.5 };
      return { ok: true };
    }
    case "slot": {
      const cost = slotCost(me);
      if (cost === null) return { ok: false, error: "max" };
      if (me.gold < cost) return { ok: false, error: "gold" };
      me.gold -= cost;
      me.slots++;
      return { ok: true };
    }
    case "special": {
      if (me.specialCd > 0) return { ok: false, error: "cooldown" };
      const sp = ERAS[me.era].special;
      me.specialCd = SPECIAL_CD;
      const dir = dirOf(side);
      const from = baseFront(side) + dir * 40;
      const span = baseFront(side === 0 ? 1 : 0) - dir * 10 - from;
      for (let i = 0; i < sp.strikes; i++) {
        // rải đều từ cửa thành mình tới thành địch, lệch nhẹ cho tự nhiên (tất định)
        const k = (i + 0.5 + Math.sin(i * 12.9898 + s.t) * 0.3) / sp.strikes;
        me.strikes.push({
          x: from + span * k,
          at: s.t + (i / sp.strikes) * SPECIAL_SPAN,
          era: me.era,
        });
      }
      events?.push({ type: "special", side, era: me.era });
      return { ok: true };
    }
    case "sell": {
      const cur = me.towers[c.slot];
      if (!cur) return { ok: false, error: "slot" };
      me.gold += Math.floor(towerDef(cur).cost * SELL_REFUND);
      me.towers[c.slot] = null;
      return { ok: true };
    }
    case "drum": {
      if (me.drumCd > 0) return { ok: false, error: "cooldown" };
      me.drumCd = DRUM_CD;
      me.drumLeft = DRUM_TIME;
      events?.push({ type: "drum", side });
      return { ok: true };
    }
    case "forge": {
      if (me.forge >= FORGE_MAX) return { ok: false, error: "max" };
      const cost = forgeCost(me.forge, me.era);
      if (me.gold < cost) return { ok: false, error: "gold" };
      me.gold -= cost;
      me.forge++;
      return { ok: true };
    }
    case "farm": {
      if (me.farm >= FARM_COST.length) return { ok: false, error: "max" };
      const cost = FARM_COST[me.farm];
      if (me.gold < cost) return { ok: false, error: "gold" };
      me.gold -= cost;
      me.farm++;
      return { ok: true };
    }
  }
}

/** Giá xây / đổi tháp loại `type` ở ô `slot` (đã trừ hoàn lại tháp cũ); null = đã là tháp đó */
export function towerCost(
  me: { era: number; towers: ({ era: number; type: number } | null)[] },
  slot: number,
  type = 0,
): number | null {
  const cur = me.towers[slot];
  if (cur && cur.era === me.era && cur.type === type) return null;
  return Math.max(
    0,
    ERAS[me.era].towers[type].cost -
      (cur ? Math.floor(towerDef(cur).cost * SELL_REFUND) : 0),
  );
}

const PROJ_SPEED: Record<ProjKind, number> = {
  stone: 330,
  arrow: 520,
  bullet: 1100,
  shell: 420,
  bolt: 1400,
  plasma: 900,
};

function fire(
  s: GTState,
  side: Side,
  kind: ProjKind,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  dmg: number,
  splash: number,
  target: number,
  ev: GTEvent[],
) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  s.projs.push({
    id: s.nextId++,
    side,
    kind,
    x0,
    y0,
    x1,
    y1,
    t: 0,
    dur: Math.max(0.08, dist / PROJ_SPEED[kind]),
    dmg,
    splash,
    target,
  });
  ev.push({ type: "shoot", side, kind, x: x0, y: y0 });
}

function damageBase(s: GTState, side: Side, dmg: number, ev: GTEvent[]) {
  const b = s.sides[side];
  if (s.ended) return;
  const d = dmg * siegeMul(s.t);
  b.hp = Math.max(0, b.hp - d);
  ev.push({ type: "baseHit", side, dmg: d });
  if (b.hp <= 0) {
    s.winner = side === 0 ? 1 : 0;
    s.ended = "base";
    ev.push({ type: "over", winner: s.winner });
  }
}

/** Gây sát thương cho quân; chết thì thưởng cho phe kia */
function damageUnit(u: Unit, dmg: number) {
  u.hp -= dmg;
}

function reap(s: GTState, ev: GTEvent[]) {
  if (!s.units.some((u) => u.hp <= 0)) return;
  const alive: Unit[] = [];
  for (const u of s.units) {
    if (u.hp > 0) {
      alive.push(u);
      continue;
    }
    const def = unitDef(u);
    const foe = s.sides[u.side === 0 ? 1 : 0];
    const own = s.sides[u.side];
    const gold = Math.round(def.cost * KILL_GOLD);
    foe.gold += gold;
    foe.xp += Math.round(def.cost * KILL_XP);
    foe.kills++;
    own.xp += Math.round(def.cost * LOSS_XP);
    own.lost++;
    ev.push({
      type: "die",
      id: u.id,
      side: u.side,
      x: u.x,
      era: u.era,
      kind: u.kind,
      gold,
    });
  }
  s.units = alive;
}

/** Quân địch gần nhất phía trước u (khoảng hở giữa hai thân), hoặc null */
function nearestEnemy(
  s: GTState,
  side: Side,
  x: number,
  w: number,
): { u: Unit; gap: number } | null {
  const dir = dirOf(side);
  let best: Unit | null = null;
  let bestGap = Infinity;
  for (const e of s.units) {
    if (e.side === side || e.hp <= 0) continue;
    const gap = dir * (e.x - x) - (w + unitDef(e).w) / 2;
    if (gap < -40) continue; // đã vượt qua hẳn (hiếm)
    if (gap < bestGap) {
      bestGap = gap;
      best = e;
    }
  }
  return best ? { u: best, gap: bestGap } : null;
}

export const DT = 1 / 60;

/** Một bước mô phỏng dt giây. */
export function step(s: GTState, dt = DT): GTEvent[] {
  const ev: GTEvent[] = [];
  if (s.ended) return ev;
  s.t += dt;
  if (s.t >= MATCH_TIME) {
    s.ended = "time";
    s.winner = timeWinner(s);
    ev.push({ type: "over", winner: s.winner });
    return ev;
  }

  // kinh tế, trống trận, hàng chờ luyện quân
  for (const side of [0, 1] as Side[]) {
    const me = s.sides[side];
    me.gold += incomeOf(me) * dt;
    me.drumCd = Math.max(0, me.drumCd - dt);
    me.drumLeft = Math.max(0, me.drumLeft - dt);
    me.specialCd = Math.max(0, me.specialCd - dt);
    if (me.strikes.length) {
      const dir = dirOf(side);
      me.strikes = me.strikes.filter((k) => {
        if (k.at > s.t) return true;
        const sp = ERAS[k.era].special;
        fire(
          s,
          side,
          sp.proj,
          k.x - dir * 90,
          330,
          k.x,
          0,
          sp.dmg,
          sp.splash,
          -2,
          ev,
        );
        return false;
      });
    }
    const head = me.queue[0];
    if (head) {
      const onField = s.units.filter((u) => u.side === side).length;
      if (onField < MAX_FIELD) head.left = Math.max(0, head.left - dt);
      if (head.left <= 0) {
        const def = ERAS[head.era].units[head.kind];
        const sx = spawnX(side);
        // bị chặn khi quân mình còn đứng ở cửa, hoặc quân địch đang vây sát cổng
        const blocked = s.units.some((u) =>
          u.side === side
            ? Math.abs(u.x - sx) < (unitDef(u).w + def.w) / 2 + 2
            : dirOf(side) * (u.x - sx) < (unitDef(u).w + def.w) / 2 + 4,
        );
        if (!blocked) {
          me.queue.shift();
          const mul = 1 + FORGE_BONUS * me.forge;
          s.units.push({
            id: s.nextId++,
            side,
            era: head.era,
            kind: head.kind,
            x: sx,
            hp: def.hp * mul,
            maxHp: def.hp * mul,
            mul,
            cd: 0.3,
            attacking: false,
            lastHit: -9,
            walked: 0,
          });
          ev.push({ type: "spawn", side, x: sx });
        }
      }
    }
  }

  // quân: chọn mục tiêu, đánh hoặc tiến
  for (const side of [0, 1] as Side[]) {
    const dir = dirOf(side);
    const drum = s.sides[side].drumLeft > 0;
    const foeSide: Side = side === 0 ? 1 : 0;
    const mine = s.units
      .filter((u) => u.side === side)
      .sort((a, b) => dir * (b.x - a.x)); // quân đi đầu trước
    let ahead: Unit | null = null;
    for (const u of mine) {
      const def = unitDef(u);
      u.cd = Math.max(0, u.cd - dt);
      const near = nearestEnemy(s, side, u.x, def.w);
      const baseGap = dir * (baseFront(foeSide) - u.x) - def.w / 2;
      let acted = false;
      if (near && near.gap <= def.range) {
        acted = true;
        if (u.cd <= 0) attack(s, u, def, near.u, drum, ev);
      } else if (baseGap <= def.range && (!near || near.gap > baseGap)) {
        acted = true;
        if (u.cd <= 0) attack(s, u, def, null, drum, ev);
      }
      u.attacking = acted;
      if (!acted) {
        // tiến lên, không chồng lên quân mình phía trước, không xuyên qua địch / thành địch
        let limit = dir * baseFront(foeSide) - def.w / 2;
        if (ahead)
          limit = Math.min(
            limit,
            dir * ahead.x - (unitDef(ahead).w + def.w) / 2 - 3,
          );
        if (near) limit = Math.min(limit, dir * u.x + near.gap);
        const cur = dir * u.x;
        const nx = Math.min(
          limit,
          cur + def.speed * (drum ? DRUM_SPEED : 1) * dt,
        );
        if (nx > cur) {
          u.walked += nx - cur;
          u.x = dir * nx;
        }
      }
      ahead = u;
    }
  }

  // tháp canh
  for (const side of [0, 1] as Side[]) {
    const me = s.sides[side];
    const dir = dirOf(side);
    me.towers.forEach((tw, slot) => {
      if (!tw) return;
      tw.cd = Math.max(0, tw.cd - dt);
      if (tw.cd > 0) return;
      const def = towerDef(tw);
      const near = nearestEnemy(s, side, baseFront(side), 0);
      if (!near || near.gap > def.range) return;
      tw.cd = def.cd;
      const p = towerPos(side, slot);
      fire(
        s,
        side,
        def.proj,
        p.x + dir * 8,
        p.y + 8,
        near.u.x,
        unitDef(near.u).h * 0.5,
        def.dmg * (me.drumLeft > 0 ? DRUM_DMG : 1),
        def.splash ?? 0,
        near.u.id,
        ev,
      );
    });
  }

  // đạn bay
  if (s.projs.length) {
    const keep: Projectile[] = [];
    for (const p of s.projs) {
      p.t += dt;
      if (p.t < p.dur) {
        keep.push(p);
        continue;
      }
      const foeSide: Side = p.side === 0 ? 1 : 0;
      let hitX = p.x1;
      if (p.target === -1) damageBase(s, foeSide, p.dmg, ev);
      else if (p.target === -2) {
        for (const u of s.units)
          if (
            u.side === foeSide &&
            u.hp > 0 &&
            Math.abs(u.x - hitX) <= p.splash
          )
            damageUnit(u, p.dmg);
      } else {
        const t = s.units.find((u) => u.id === p.target && u.hp > 0);
        if (t) {
          damageUnit(t, p.dmg);
          hitX = t.x;
        }
      }
      if (p.splash > 0 && p.target !== -2)
        for (const u of s.units)
          if (
            u.side === foeSide &&
            u.id !== p.target &&
            u.hp > 0 &&
            Math.abs(u.x - hitX) <= p.splash
          )
            damageUnit(u, p.dmg * 0.5);
      ev.push({
        type: "impact",
        side: p.side,
        kind: p.kind,
        x: hitX,
        y: p.y1,
        splash: p.splash,
      });
    }
    s.projs = keep;
  }

  reap(s, ev);
  return ev;
}

/** Hệ số khí thế của quân u: 1 ở cửa thành mình -> 1 + MOMENTUM ở cửa thành địch */
export function momentumOf(u: { side: Side; x: number }): number {
  const from = baseFront(u.side);
  const span = Math.abs(baseFront(u.side === 0 ? 1 : 0) - from);
  const k = Math.max(0, Math.min(1, (dirOf(u.side) * (u.x - from)) / span));
  return 1 + MOMENTUM * k;
}

/** Hết giờ: % máu thành cao hơn thắng; bằng nhau thì so số quân đã hạ; vẫn bằng thì hoà */
export function timeWinner(s: GTState): Side | null {
  const [a, b] = s.sides;
  const ra = a.hp / a.maxHp;
  const rb = b.hp / b.maxHp;
  if (Math.abs(ra - rb) > 1e-6) return ra > rb ? 0 : 1;
  if (a.kills !== b.kills) return a.kills > b.kills ? 0 : 1;
  return null;
}

function attack(
  s: GTState,
  u: Unit,
  def: UnitDef,
  target: Unit | null,
  drum: boolean,
  ev: GTEvent[],
) {
  u.cd = def.cd;
  u.lastHit = s.t;
  const dmg = def.dmg * u.mul * momentumOf(u) * (drum ? DRUM_DMG : 1);
  const foeSide: Side = u.side === 0 ? 1 : 0;
  const dir = dirOf(u.side);
  if (def.proj) {
    const tx = target ? target.x : baseFront(foeSide) + dir * 20;
    const ty = target ? unitDef(target).h * 0.55 : 60;
    fire(
      s,
      u.side,
      def.proj,
      u.x + dir * def.w * 0.45,
      def.h * 0.7,
      tx,
      ty,
      dmg,
      def.splash ?? 0,
      target ? target.id : -1,
      ev,
    );
    return;
  }
  ev.push({
    type: "melee",
    side: u.side,
    x: u.x + dir * def.w * 0.5,
    y: def.h * 0.5,
    heavy: def.role === "heavy",
  });
  if (target) damageUnit(target, dmg);
  else damageBase(s, foeSide, dmg, ev);
}

/** Sức mạnh quân (để máy đánh giá thế trận): tổng máu × sát thương/giây, căn bậc hai */
export function strength(units: Unit[]): number {
  let sum = 0;
  for (const u of units) {
    const d = unitDef(u);
    sum += Math.sqrt(u.hp * (d.dmg / d.cd));
  }
  return sum;
}
