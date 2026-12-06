/**
 * MÁY CHƠI GIỮ THÀNH: mỗi nhịp quyết định (~0.4–1s) chọn một lệnh.
 * Ưu tiên: lên thời đại -> đánh trống khi bị áp sát / khi tổng tấn công -> ruộng lúa sớm -> tháp -> luyện quân.
 */
import {
  ERAS,
  FARM_COST,
  FORGE_MAX,
  forgeCost,
  MAX_FIELD,
  MAX_QUEUE,
  W,
} from "./data";
import {
  baseFront,
  dirOf,
  slotCost,
  strength,
  towerCost,
  type GTCommand,
  type GTState,
  type Side,
} from "./game";

export type GTLevel = "easy" | "normal" | "hard" | "expert" | "master";
export const GT_LEVELS: Record<GTLevel, string> = {
  easy: "Dễ",
  normal: "Vừa",
  hard: "Khó",
  expert: "Rất khó",
  master: "Bá Vương",
};
/** bậc của cấp độ (0 = dễ) */
const RANK: Record<GTLevel, number> = {
  easy: 0,
  normal: 1,
  hard: 2,
  expert: 3,
  master: 4,
};
/** thu nhập của máy theo cấp độ (quân lương) */
export const BOT_INCOME: Record<GTLevel, number> = {
  easy: 0.75,
  normal: 1,
  hard: 1.3,
  expert: 1.6,
  master: 2,
};
/** khoảng giữa hai lần ra quyết định (giây) */
export const BOT_THINK: Record<GTLevel, number> = {
  easy: 1.1,
  normal: 0.6,
  hard: 0.35,
  expert: 0.25,
  master: 0.2,
};
/** vàng thưởng lúc vào trận và cấp rèn binh khí sẵn có của máy */
export const BOT_START: Record<GTLevel, { gold: number; forge: number }> = {
  easy: { gold: 0, forge: 0 },
  normal: { gold: 0, forge: 0 },
  hard: { gold: 0, forge: 0 },
  expert: { gold: 100, forge: 1 },
  master: { gold: 250, forge: 3 },
};

/** Áp ưu thế khởi đầu của máy cấp `level` cho phe `side` (gọi ngay sau newGame) */
export function setupBot(s: GTState, side: Side, level: GTLevel) {
  s.sides[side].incomeMul = BOT_INCOME[level];
  s.sides[side].gold += BOT_START[level].gold;
  s.sides[side].forge += BOT_START[level].forge;
}

export function botDecide(
  s: GTState,
  side: Side,
  level: GTLevel,
  rng: () => number,
): GTCommand | null {
  const me = s.sides[side];
  const foe: Side = side === 0 ? 1 : 0;
  const era = ERAS[me.era];
  const dir = dirOf(side);
  const myFront = baseFront(side);
  const mine = s.units.filter((u) => u.side === side);
  const theirs = s.units.filter((u) => u.side === foe);
  // địch đang ở gần thành mình (trong 1/3 chiến tuyến)
  const near = theirs.filter((u) => dir * (u.x - myFront) < W / 3);
  const threat = strength(near);
  const power = strength(mine);
  const rank = RANK[level];
  const pro = rank >= 2; // khó trở lên
  const elite = rank >= 3; // rất khó, bá vương

  // 1. lên thời đại
  if (
    me.era < ERAS.length - 1 &&
    me.xp >= era.xpNext &&
    (level !== "easy" || rng() < 0.5)
  )
    return { kind: "era" };

  // 2. trống trận
  if (me.drumCd <= 0) {
    if (threat > 0 && threat > power * 1.1 && level !== "easy")
      return { kind: "drum" };
    if (pro && mine.length >= 6 && power > strength(theirs) * 1.2)
      return { kind: "drum" };
    // tổng tấn công: quân đi đầu đã áp sát thành địch
    if (elite && mine.length >= 5 && power > strength(theirs)) {
      const foeFront = baseFront(foe);
      if (mine.some((u) => dir * (foeFront - u.x) < W / 4))
        return { kind: "drum" };
    }
    if (level === "easy" && near.length >= 3 && rng() < 0.3)
      return { kind: "drum" };
  }

  // 2b. tuyệt kỹ thời đại: khi địch dồn đông (nhất là gần thành mình)
  if (me.specialCd <= 0 && me.strikes.length === 0) {
    const foeStr = strength(theirs);
    if (
      (near.length >= 3 && threat > power * 0.8) ||
      (pro && theirs.length >= 6 && foeStr > power) ||
      (level === "easy"
        ? rng() < 0.05 && theirs.length >= 4
        : theirs.length >= 8)
    )
      return { kind: "special" };
  }

  // 3. ruộng lúa khi chưa bị ép
  const farmCost = FARM_COST[me.farm];
  if (
    farmCost !== undefined &&
    threat < power + 1 &&
    me.gold >= farmCost + era.units[0].cost &&
    s.t < 150 + me.farm * 60
  ) {
    if (
      pro ||
      (level === "normal" && me.farm < 2) ||
      (level === "easy" && me.farm < 1 && rng() < 0.3)
    )
      return { kind: "farm" };
  }

  // 4. tháp canh: khi dư dả, hoặc khi đang bị áp sát và đủ tiền
  for (let slot = 0; slot < me.slots; slot++) {
    const cur = me.towers[slot];
    // tháp đã đúng thời đại thì giữ; dư dả thì đổi sang tháp hạng nặng
    let type = 0;
    if (cur && cur.era === me.era) {
      if (cur.type === 2 || !pro) continue;
      type = 2;
    } else if (pro && me.gold >= era.towers[2].cost * 1.4) type = 2;
    else if (rank >= 1 && me.gold >= era.towers[1].cost * 1.4 && slot % 2 === 1)
      type = 1;
    const cost = towerCost(me, slot, type);
    if (cost === null) continue;
    if (cur && cur.era === me.era && me.gold < cost + era.units[2].cost * 2)
      continue;
    const rich = me.gold >= cost + era.units[2].cost * 0.6;
    const urgent = threat > power * 1.5 && me.gold >= cost;
    if ((rich && s.t > (elite ? 25 : 50)) || (urgent && level !== "easy")) {
      if (level === "easy" && rng() < 0.6) break;
      return { kind: "tower", slot, type };
    }
    break; // xây lần lượt từng ô
  }
  // 4a. mở thêm ô tháp khi các ô đã kín và vàng dư
  const sc = slotCost(me);
  if (
    sc !== null &&
    level !== "easy" &&
    me.towers.slice(0, me.slots).every((t) => t && t.era === me.era) &&
    me.gold >= sc + era.units[2].cost &&
    s.t > 60 &&
    me.slots < 2 + rank
  )
    return { kind: "slot" };

  // 4b. rèn binh khí khi quân đã kín sân / dư vàng
  if (me.forge < FORGE_MAX && level !== "easy") {
    const cost = forgeCost(me.forge, me.era);
    const crowded = mine.length >= MAX_FIELD - 1 || me.queue.length >= 3;
    if (me.gold >= cost + era.units[2].cost * (crowded ? 0 : 1.5))
      return { kind: "forge" };
  }

  // 5. luyện quân
  if (
    me.queue.length >= (level === "easy" ? 2 : 3) ||
    me.queue.length >= MAX_QUEUE
  )
    return null;
  const [melee, ranged, heavy] = era.units;
  const nMelee =
    mine.filter((u) => u.kind === 0).length +
    me.queue.filter((q) => q.kind === 0).length;
  const nRanged =
    mine.filter((u) => u.kind === 1).length +
    me.queue.filter((q) => q.kind === 1).length;
  // để dành mua quân nặng khi thế trận đang yên
  const saveForHeavy =
    level !== "easy" &&
    threat < power &&
    me.gold < heavy.cost &&
    me.gold > heavy.cost * 0.55 &&
    rng() < 0.55;
  // khắc chế: địch có nhiều quân nặng thì đưa quân nặng ra đỡ
  const foeHeavy = theirs.filter((u) => u.kind === 2).length;
  if (
    me.gold >= heavy.cost &&
    (me.gold >= heavy.cost * 2 ||
      (elite && foeHeavy >= 2) ||
      rng() < (pro ? 0.55 : 0.35))
  )
    return { kind: "train", unit: 2 };
  if (saveForHeavy) return null;
  if (nMelee < 2 || nMelee <= nRanged) {
    if (me.gold >= melee.cost) return { kind: "train", unit: 0 };
    return null;
  }
  if (me.gold >= ranged.cost) return { kind: "train", unit: 1 };
  if (me.gold >= melee.cost) return { kind: "train", unit: 0 };
  return null;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
