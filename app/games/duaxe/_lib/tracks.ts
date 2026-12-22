/**
 * BA ĐƯỜNG ĐUA ĐỒ CHƠI (tự thiết kế): đường đua là đường cong khép kín qua các điểm mốc,
 * chạy trên mặt bàn học, sàn phòng khách và sàn bếp. Đồ vật trang trí đặt ngoài đường đua.
 */
export type TrackId = "ban" | "khach" | "bep";

export interface TrackDef {
  id: TrackId;
  name: string;
  desc: string;
  emoji: string;
  /** điểm mốc (x, z) theo chiều chạy, khép kín */
  points: [number, number][];
  width: number;
  /** vị trí các hàng hộp quà (tỉ lệ quãng đường 0..1) */
  boxRows: number[];
  /** số đề-pa tăng tốc (tự đặt ở các đoạn thẳng nhất), mặc định 3 */
  pads?: number;
  theme: {
    ground: string;
    ground2: string;
    road: string;
    curbA: string;
    curbB: string;
    sky: string;
    fog: string;
    /** nhân màu kết cấu nền */
    tint: string;
    /** loại đồ trang trí */
    props: PropKind[];
  };
}

export type PropKind =
  | "book"
  | "pencil"
  | "mug"
  | "eraser"
  | "ruler"
  | "lamp"
  | "sofa"
  | "cushion"
  | "plant"
  | "blocks"
  | "remote"
  | "pot"
  | "chopsticks"
  | "bottle"
  | "bowl"
  | "cuttingboard";

export const TRACKS: Record<TrackId, TrackDef> = {
  ban: {
    id: "ban",
    name: "Bàn Học",
    desc: "Vòng quanh sách vở, bút chì và cốc trà trên mặt bàn gỗ — dễ, nhiều đoạn thẳng.",
    emoji: "📚",
    points: [
      [0, -40], [30, -40], [48, -30], [52, -10], [40, 2], [20, 6], [12, 18], [20, 32], [42, 36], [52, 48],
      [40, 62], [0, 62], [-30, 60], [-48, 46], [-50, 20], [-40, 0], [-48, -24], [-30, -40],
    ],
    width: 10,
    boxRows: [0.2, 0.52, 0.8],
    theme: {
      ground: "#c48a52",
      ground2: "#a86f3d",
      road: "#ffffff",
      curbA: "#e63946",
      curbB: "#f1faee",
      sky: "#ffe8c7",
      fog: "#f6d7a8",
      tint: "#ffffff",
      props: ["book", "pencil", "mug", "eraser", "ruler", "lamp"],
    },
  },
  khach: {
    id: "khach",
    name: "Phòng Khách",
    desc: "Lượn quanh chân ghế sô-pha, gối ôm và chậu cây trên tấm thảm — có khúc cua tay áo.",
    emoji: "🛋️",
    points: [
      [0, -50], [40, -50], [62, -36], [62, -12], [38, 0], [62, 16], [62, 40], [36, 56], [6, 48],
      [-22, 62], [-54, 52], [-62, 22], [-40, 2], [-62, -22], [-46, -48],
    ],
    width: 10,
    boxRows: [0.15, 0.45, 0.75],
    theme: {
      ground: "#3b6e8f",
      ground2: "#7a1f2b",
      road: "#f2efe8",
      curbA: "#ffb703",
      curbB: "#023047",
      sky: "#cfe8ff",
      fog: "#b6d4ee",
      tint: "#ffffff",
      props: ["sofa", "cushion", "plant", "blocks", "remote", "book"],
    },
  },
  bep: {
    id: "bep",
    name: "Gian Bếp",
    desc: "Chạy giữa nồi, đũa, bát và chai nước mắm trên sàn gạch — nhiều cua gắt, khó nhất.",
    emoji: "🍲",
    points: [
      [0, -46], [36, -46], [52, -26], [32, -6], [52, 14], [46, 40], [20, 52], [4, 32], [-16, 52],
      [-46, 46], [-58, 16], [-36, -4], [-58, -26], [-36, -46],
    ],
    width: 9.5,
    boxRows: [0.18, 0.5, 0.78],
    theme: {
      ground: "#d9d4c7",
      ground2: "#c4bdac",
      road: "#c9ced6",
      curbA: "#2a9d8f",
      curbB: "#f4f1de",
      sky: "#fff4e0",
      fog: "#f0e2c8",
      tint: "#ffffff",
      props: ["pot", "chopsticks", "bottle", "bowl", "cuttingboard", "mug"],
    },
  },
};

export const TRACK_IDS: TrackId[] = ["ban", "khach", "bep"];
