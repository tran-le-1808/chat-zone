/** Bảng màu & cấu hình chung cho bàn cờ "Đảo Tỷ Phú" */

/** Font chữ cục bộ (hỗ trợ tiếng Việt) — không phụ thuộc CDN khi tải */
export const BOARD_FONT = "/fonts/Nunito-ExtraBold.ttf";

export const BOARD_COLORS = {
  sky: "#9bdcff",
  /** Nền phía sau bàn cờ (chỉ còn bàn cờ, không có đảo/biển) */
  backdrop: "#efe4c9",
  sea: "#29b6c6",
  seaDeep: "#1a8fa3",
  sand: "#f6dfa4",
  islandGrass: "#7fd36b",
  /** Đế bàn cờ gỗ óc chó, viền đồng thau, mặt ô giấy da, chữ mực nâu */
  slab: "#4a2c16",
  slabSide: "#2e1a0c",
  trim: "#c9a24a",
  tileBase: "#f1e3c2",
  tileText: "#2b2118",
  tileSubText: "#6b5a42",
  road: "#7a8396",
  roadLine: "#fef3c7",
  cityGround: "#8ad66f",
  sidewalk: "#e8e2d0",
} as const;

/** Màu nền & nhãn của các ô đặc biệt */
export const SPECIAL_TILES: Record<
  string,
  { base: string; label: string; accent: string }
> = {
  // Tông trầm cổ điển: nền giấy da pha nhẹ màu nhấn
  GO: { base: "#f0d98e", label: "BẮT ĐẦU", accent: "#b07d12" },
  JAIL: { base: "#ecc9bd", label: "NHÀ TÙ", accent: "#a83a2e" },
  FESTIVAL: { base: "#ecd0d6", label: "LỄ HỘI", accent: "#a8456b" },
  TRAVEL: { base: "#cddde0", label: "DU LỊCH", accent: "#2f6690" },
  CHANCE: { base: "#f0d6b4", label: "CƠ HỘI", accent: "#c0622a" },
  FATE: { base: "#ddd3e6", label: "KHÍ VẬN", accent: "#6d4f9a" },
  TAX: { base: "#dde3c0", label: "THUẾ", accent: "#4f7f45" },
  STATION: { base: "#dcd8cc", label: "BẾN XE", accent: "#4f5566" },
  MINIGAME: { base: "#efd2d8", label: "OẲN TÙ TÌ", accent: "#b0496d" },
  XOCDIA: { base: "#efd0c6", label: "CHẴN LẺ", accent: "#a83a2e" },
};

/** Chiều rộng dải màu nhóm đất (phía trong bàn cờ) */
export const BAND_DEPTH = 0.85;
/** Khe hở giữa các ô */
export const TILE_GAP = 0.1;
/** Độ dày ô đất */
export const TILE_HEIGHT = 0.18;

/**
 * Hướng "phía trong bàn cờ" của từng cạnh (tính theo toạ độ local của ô)
 * cạnh 0 (Nam) -> -z, cạnh 1 (Tây) -> +x, cạnh 2 (Bắc) -> +z, cạnh 3 (Đông) -> -x
 */
export const TILES_PER_SIDE = 8;

/** Dãy của ô: 0 = Bắt đầu→Nhà tù, 1 = Nhà tù→Lễ hội, 2 = Lễ hội→Du lịch, 3 = Du lịch→Bắt đầu */
export function sideOfTile(tileId: number) {
  return Math.floor(tileId / TILES_PER_SIDE);
}

/**
 * Góc xoay (quanh trục đứng) của khối nhãn theo dãy, với camera nhìn từ góc BẮT ĐẦU (xoay 45°):
 *  - dãy 0 & 2 (cạnh chéo \ trên màn hình): chữ đọc theo cạnh, đi xuống-phải
 *  - dãy 1 & 3 (cạnh chéo /): chữ đọc theo cạnh, đi lên-phải, đáy chữ hướng xuống-phải
 * Mọi nhãn đều đọc từ trái sang phải, đỉnh chữ ở phía trên màn hình.
 */
export const labelYawBySide: Record<number, number> = {
  0: 0,
  1: Math.PI / 2,
  2: 0,
  3: Math.PI / 2,
};
/** Ô góc: chữ nằm ngang trên màn hình */
export const CORNER_LABEL_YAW = Math.PI / 4;

export function innerDirection(tileId: number): [number, number] {
  const side = sideOfTile(tileId);
  switch (side) {
    case 0:
      return [0, -1];
    // Dãy 2 & 3 (từ Nhà tù tới Du lịch): dải màu đặt ở mép SAU (phía trên màn hình),
    // ngay dưới nhà; tên & giá nằm phía dưới, nên nhà cao không che chữ
    case 1:
      return [-1, 0];
    case 2:
      return [0, -1];
    default:
      return [-1, 0];
  }
}
