/**
 * HÀNH ĐỘNG LÊN Ô ĐẤT (thẻ Cơ hội / Khí vận & ô Bắt đầu) — thuần dữ liệu để test được:
 *  - Phá nhà đối thủ: hạ 1 cấp công trình (khách sạn -> 3 nhà, 3 -> 2 ...); bùa hộ mệnh chặn được.
 *  - Nâng cấp ở ô Bắt đầu: chọn 1 ô đất của mình để xây thêm 1 cấp (trả giá xây như thường).
 */
import type { TileData } from "@/types/game.types";

export type TilePickMode = "destroy" | "upgrade";

/** Đang chọn ô (đồng bộ cho mọi người) */
export interface TilePick {
  id: number;
  playerId: number;
  mode: TilePickMode;
  /** các ô được phép chọn */
  options: number[];
  isDouble: boolean;
}

/** Số bùa hộ mệnh tối đa giữ cùng lúc */
export const MAX_SHIELDS = 2;

const LEVEL_NAMES = ["Đất trống", "1 nhà", "2 nhà", "3 nhà", "Khách sạn"];
/** Cấp công trình: 0..3 nhà, 4 = khách sạn */
export const levelOf = (t: TileData) => (t.hasVilla ? 4 : t.houses);
export const levelName = (level: number) => LEVEL_NAMES[level] ?? "";

/** Công trình của đối thủ có thể phá (có ít nhất 1 nhà) */
export const destroyTargets = (board: TileData[], playerId: number) =>
  board
    .filter(
      (t) =>
        t.type === "PROPERTY" &&
        t.ownerId !== undefined &&
        t.ownerId !== playerId &&
        levelOf(t) > 0,
    )
    .map((t) => t.id);

/** Hạ 1 cấp công trình */
export function downgrade(t: TileData): TileData {
  if (t.hasVilla) return { ...t, hasVilla: false, houses: 3 };
  return { ...t, houses: Math.max(0, t.houses - 1) };
}

/** Ô đất của mình còn nâng được (chưa có khách sạn) */
export const upgradeTargets = (board: TileData[], playerId: number) =>
  board
    .filter(
      (t) => t.type === "PROPERTY" && t.ownerId === playerId && !t.hasVilla,
    )
    .map((t) => t.id);

/** Giá gốc (trả ngân hàng) để lên thêm 1 cấp */
export function upgradeCost(t: TileData): number {
  switch (t.houses) {
    case 0:
      return t.house1Price - t.landPrice;
    case 1:
      return t.house2Price - t.house1Price;
    case 2:
      return t.house3Price - t.house2Price;
    default:
      return t.villaPrice;
  }
}

/** Lên thêm 1 cấp */
export function upgrade(t: TileData): TileData {
  if (t.houses >= 3) return { ...t, hasVilla: true, houses: 0 };
  return { ...t, houses: t.houses + 1 };
}

/** Giá trị đã đầu tư vào ô (để bot chọn mục tiêu đáng phá nhất) */
const invested = (t: TileData) =>
  t.hasVilla
    ? t.house3Price + t.villaPrice
    : ([t.landPrice, t.house1Price, t.house2Price, t.house3Price][t.houses] ??
      t.landPrice);

/** Bot phá: công trình giá trị nhất, ưu tiên chủ không có bùa hộ mệnh */
export function botPickDestroy(
  board: TileData[],
  options: number[],
  shieldOf: (ownerId: number) => number,
): number | null {
  const list = options
    .map((id) => board[id])
    .filter(Boolean)
    .sort(
      (a, b) =>
        (shieldOf(a.ownerId!) > 0 ? 1 : 0) -
          (shieldOf(b.ownerId!) > 0 ? 1 : 0) || invested(b) - invested(a),
    );
  return list[0]?.id ?? null;
}

/** Bot nâng cấp: ô đắt nhất mà vẫn giữ lại tiền dự phòng; không đủ thì bỏ qua */
export function botPickUpgrade(
  board: TileData[],
  options: number[],
  money: number,
  reserve: number,
  priceOf: (t: TileData) => number,
): number | null {
  const ok = options
    .map((id) => board[id])
    .filter((t) => t && money - priceOf(t) >= reserve)
    .sort((a, b) => invested(b) - invested(a));
  return ok[0]?.id ?? null;
}
