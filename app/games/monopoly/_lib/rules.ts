/**
 * GIỚI HẠN VÁN: tối đa MAX_ROUNDS vòng (mỗi người đi MAX_ROUNDS lượt). Hết vòng cuối mà còn
 * nhiều người -> ai NHIỀU TIỀN MẶT nhất thắng; bằng tiền thì so tổng giá trị bất động sản.
 * Phá sản hết chỉ còn 1 người thì người đó thắng như cũ.
 */
import type { Player, TileData } from "@/types/game.types";

export const MAX_ROUNDS = 30;

const alive = (players: Player[]) => players.filter((p) => !p.isBankrupt);

/** Vòng đang chơi (1..MAX_ROUNDS): theo người đi ít lượt nhất còn trong trận */
export function currentRound(players: Player[]): number {
  const a = alive(players);
  if (!a.length) return MAX_ROUNDS;
  const done = Math.min(...a.map((p) => p.turns ?? 0));
  return Math.min(MAX_ROUNDS, done + 1);
}

/** Mọi người còn trong trận đều đã đi đủ MAX_ROUNDS lượt */
export const roundsFinished = (players: Player[]) => {
  const a = alive(players);
  return a.length > 1 && a.every((p) => (p.turns ?? 0) >= MAX_ROUNDS);
};

/** Giá trị bất động sản đang sở hữu (theo giá đã đầu tư) */
export function propertyValue(playerId: number, board: TileData[]): number {
  let sum = 0;
  for (const t of board) {
    if (t.ownerId !== playerId) continue;
    if (t.hasVilla) sum += t.house3Price + t.villaPrice;
    else
      sum +=
        [t.landPrice, t.house1Price, t.house2Price, t.house3Price][t.houses] ??
        t.landPrice;
  }
  return sum;
}

/** Xếp hạng người còn trong trận: tiền mặt giảm dần, bằng tiền thì so bất động sản */
export function standings(players: Player[], board: TileData[]): Player[] {
  return alive(players).sort(
    (a, b) =>
      b.money - a.money ||
      propertyValue(b.id, board) - propertyValue(a.id, board) ||
      a.id - b.id,
  );
}
