/**
 * BA MÀN CHƠI của Đột Kích Sấm Sét (tự thiết kế).
 * Toạ độ thế giới: x tăng sang phải, y tăng XUỐNG dưới; mặt đất quanh y ≈ 200, khung nhìn cao 240.
 * Kẻ địch xuất hiện khi mép phải khung nhìn chạm mốc `at` (sinh ngay ngoài mép phải màn hình).
 */

export type EnemyKind =
  "soldier" | "grenadier" | "knifer" | "drone" | "turret" | "tank";
export type PickupKind =
  "mg" | "shotgun" | "laser" | "rocket" | "grenades" | "heart" | "coin";
export type BossKind = "crab" | "gunship" | "walker";
export type Theme = "jungle" | "city" | "fortress";

export interface Spawn {
  /** mép phải khung nhìn chạm mốc này thì sinh */
  at: number;
  kind: EnemyKind;
  /** số lượng (cách nhau ~22px) */
  n?: number;
  /** vị trí cố định (ụ súng) — mặc định: ngay ngoài mép phải */
  x?: number;
  /** từ phía sau (bên trái) */
  behind?: boolean;
}

export interface Level {
  id: number;
  name: string;
  subtitle: string;
  theme: Theme;
  length: number;
  /** mặt đất liền mạch: các đoạn [x0, x1, y] */
  ground: [number, number, number][];
  /** bậc đứng một chiều (nhảy lên từ dưới được) */
  platforms: { x: number; y: number; w: number }[];
  spawns: Spawn[];
  hostages: { x: number; y?: number; drop: PickupKind }[];
  pickups: { x: number; y?: number; kind: PickupKind }[];
  tanks: number[];
  boss: BossKind;
  bossName: string;
}

/** Ghép các đoạn đất liền nhau từ danh sách [độ dài, độ cao] */
function terrain(parts: [number, number][]): [number, number, number][] {
  const out: [number, number, number][] = [];
  let x = 0;
  for (const [len, y] of parts) {
    out.push([x, x + len, y]);
    x += len;
  }
  return out;
}

export const LEVELS: Level[] = [
  {
    id: 0,
    name: "Rừng Ven Sông",
    subtitle: "Màn 1 — bờ sông, làng sàn và đồn bốt trong rừng",
    theme: "jungle",
    length: 2700,
    ground: terrain([
      [520, 200],
      [160, 192],
      [240, 200],
      [200, 186],
      [300, 194],
      [260, 200],
      [220, 190],
      [800, 200],
    ]),
    platforms: [
      { x: 360, y: 150, w: 90 },
      { x: 980, y: 140, w: 110 },
      { x: 1480, y: 146, w: 80 },
      { x: 1600, y: 120, w: 90 },
    ],
    spawns: [
      { at: 520, kind: "soldier", n: 2 },
      { at: 700, kind: "soldier" },
      { at: 820, kind: "knifer", n: 2 },
      { at: 980, kind: "grenadier" },
      { at: 1100, kind: "soldier", n: 3 },
      { at: 1260, kind: "turret", x: 1330 },
      { at: 1380, kind: "drone" },
      { at: 1520, kind: "soldier", n: 2 },
      { at: 1620, kind: "knifer", behind: true },
      { at: 1700, kind: "grenadier", n: 2 },
      { at: 1850, kind: "tank" },
      { at: 2000, kind: "soldier", n: 3 },
      { at: 2120, kind: "drone", n: 2 },
    ],
    hostages: [
      { x: 640, drop: "mg" },
      { x: 1200, drop: "grenades" },
      { x: 1760, drop: "heart" },
      { x: 2080, drop: "shotgun" },
    ],
    pickups: [{ x: 1010, y: 130, kind: "coin" }],
    tanks: [880],
    boss: "crab",
    bossName: "Cua Thép",
  },
  {
    id: 1,
    name: "Phố Đổ Nát",
    subtitle: "Màn 2 — khu phố bỏ hoang, cầu vượt gãy và bãi xe",
    theme: "city",
    length: 3000,
    ground: terrain([
      [400, 200],
      [300, 196],
      [200, 182],
      [260, 200],
      [340, 188],
      [280, 200],
      [240, 194],
      [980, 200],
    ]),
    platforms: [
      { x: 300, y: 140, w: 120 },
      { x: 760, y: 130, w: 100 },
      { x: 900, y: 110, w: 90 },
      { x: 1400, y: 142, w: 140 },
      { x: 1860, y: 130, w: 120 },
    ],
    spawns: [
      { at: 460, kind: "soldier", n: 3 },
      { at: 620, kind: "drone" },
      { at: 760, kind: "turret", x: 810 },
      { at: 900, kind: "grenadier", n: 2 },
      { at: 1040, kind: "knifer", n: 3 },
      { at: 1180, kind: "soldier", n: 2, behind: true },
      { at: 1300, kind: "tank" },
      { at: 1480, kind: "drone", n: 2 },
      { at: 1600, kind: "soldier", n: 3 },
      { at: 1760, kind: "turret", x: 1900 },
      { at: 1900, kind: "grenadier", n: 2 },
      { at: 2050, kind: "tank" },
      { at: 2200, kind: "knifer", n: 2 },
      { at: 2300, kind: "drone", n: 2 },
    ],
    hostages: [
      { x: 560, drop: "laser" },
      { x: 1120, drop: "grenades" },
      { x: 1700, drop: "heart" },
      { x: 2150, drop: "rocket" },
    ],
    pickups: [
      { x: 930, y: 96, kind: "coin" },
      { x: 1460, y: 128, kind: "coin" },
    ],
    tanks: [1220],
    boss: "gunship",
    bossName: "Trực thăng Kền Kền",
  },
  {
    id: 2,
    name: "Pháo Đài Núi",
    subtitle: "Màn 3 — đèo núi, đường hầm và cổng pháo đài",
    theme: "fortress",
    length: 3200,
    ground: terrain([
      [380, 200],
      [220, 188],
      [260, 176],
      [240, 190],
      [300, 200],
      [260, 184],
      [300, 196],
      [240, 200],
      [1000, 200],
    ]),
    platforms: [
      { x: 420, y: 130, w: 100 },
      { x: 860, y: 136, w: 120 },
      { x: 1300, y: 126, w: 90 },
      { x: 1440, y: 104, w: 90 },
      { x: 2000, y: 140, w: 140 },
    ],
    spawns: [
      { at: 440, kind: "soldier", n: 3 },
      { at: 560, kind: "turret", x: 620 },
      { at: 700, kind: "drone", n: 2 },
      { at: 860, kind: "grenadier", n: 2 },
      { at: 1000, kind: "knifer", n: 3 },
      { at: 1120, kind: "tank" },
      { at: 1300, kind: "soldier", n: 3 },
      { at: 1400, kind: "turret", x: 1480 },
      { at: 1560, kind: "drone", n: 3 },
      { at: 1700, kind: "grenadier", n: 2, behind: true },
      { at: 1850, kind: "tank" },
      { at: 2000, kind: "soldier", n: 4 },
      { at: 2120, kind: "turret", x: 2180 },
      { at: 2250, kind: "knifer", n: 3 },
      { at: 2380, kind: "drone", n: 2 },
    ],
    hostages: [
      { x: 520, drop: "rocket" },
      { x: 1060, drop: "heart" },
      { x: 1520, y: 104, drop: "laser" },
      { x: 2060, drop: "grenades" },
      { x: 2300, drop: "mg" },
    ],
    pickups: [
      { x: 1340, y: 112, kind: "coin" },
      { x: 2040, y: 126, kind: "coin" },
    ],
    tanks: [760],
    boss: "walker",
    bossName: "Pháo Đài Bò",
  },
];
