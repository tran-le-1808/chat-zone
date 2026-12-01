/**
 * DỮ LIỆU GIỮ THÀNH NGÀN NĂM: 4 thời đại, mỗi thời đại 3 loại quân + 1 loại tháp canh.
 * Đơn vị: thế giới rộng W (px logic), thời gian giây, tốc độ px/giây.
 */
export type Role = "melee" | "ranged" | "heavy";
export type ProjKind = "stone" | "arrow" | "bullet" | "shell" | "bolt";

export interface UnitDef {
  name: string;
  role: Role;
  cost: number;
  hp: number;
  dmg: number;
  /** tầm đánh tính từ mép thân */
  range: number;
  speed: number;
  /** giây giữa hai đòn */
  cd: number;
  /** thời gian luyện quân */
  train: number;
  /** bề ngang thân (giãn cách hàng quân) */
  w: number;
  h: number;
  proj?: ProjKind;
  /** bán kính sát thương lan (đạn pháo) */
  splash?: number;
}

export interface TowerDef {
  name: string;
  cost: number;
  dmg: number;
  range: number;
  cd: number;
  proj: ProjKind;
  splash?: number;
}

export interface EraDef {
  name: string;
  /** mô tả ngắn */
  tag: string;
  /** uy danh cần để lên thời đại KẾ TIẾP (Infinity ở thời đại cuối) */
  xpNext: number;
  baseHp: number;
  /** hệ số thu nhập thụ động */
  income: number;
  units: [UnitDef, UnitDef, UnitDef];
  tower: TowerDef;
}

export const ERAS: EraDef[] = [
  {
    name: "Văn Lang",
    tag: "Thời đồ đồng",
    xpNext: 450,
    baseHp: 600,
    income: 1,
    units: [
      {
        name: "Lính giáo đồng",
        role: "melee",
        cost: 15,
        hp: 60,
        dmg: 11,
        range: 6,
        speed: 42,
        cd: 0.9,
        train: 1.1,
        w: 16,
        h: 34,
      },
      {
        name: "Lính ná",
        role: "ranged",
        cost: 25,
        hp: 36,
        dmg: 8,
        range: 150,
        speed: 40,
        cd: 1.3,
        train: 1.4,
        w: 16,
        h: 32,
        proj: "stone",
      },
      {
        name: "Voi chiến",
        role: "heavy",
        cost: 110,
        hp: 300,
        dmg: 32,
        range: 10,
        speed: 26,
        cd: 1.6,
        train: 3.2,
        w: 46,
        h: 52,
      },
    ],
    tower: {
      name: "Chòi ném đá",
      cost: 90,
      dmg: 10,
      range: 260,
      cd: 1.4,
      proj: "stone",
    },
  },
  {
    name: "Đại Việt",
    tag: "Thời phong kiến",
    xpNext: 1700,
    baseHp: 1000,
    income: 1.8,
    units: [
      {
        name: "Đao binh",
        role: "melee",
        cost: 36,
        hp: 140,
        dmg: 25,
        range: 7,
        speed: 44,
        cd: 0.9,
        train: 1.2,
        w: 16,
        h: 36,
      },
      {
        name: "Cung thủ",
        role: "ranged",
        cost: 60,
        hp: 80,
        dmg: 19,
        range: 175,
        speed: 40,
        cd: 1.25,
        train: 1.5,
        w: 16,
        h: 34,
        proj: "arrow",
      },
      {
        name: "Kỵ binh",
        role: "heavy",
        cost: 250,
        hp: 650,
        dmg: 70,
        range: 12,
        speed: 52,
        cd: 1.3,
        train: 3.2,
        w: 44,
        h: 50,
      },
    ],
    tower: {
      name: "Tháp nỏ liên châu",
      cost: 220,
      dmg: 22,
      range: 290,
      cd: 0.9,
      proj: "arrow",
    },
  },
  {
    name: "Hoả Khí",
    tag: "Thời thuốc súng",
    xpNext: 4800,
    baseHp: 1600,
    income: 3,
    units: [
      {
        name: "Lính khiên đồng",
        role: "melee",
        cost: 85,
        hp: 330,
        dmg: 52,
        range: 7,
        speed: 42,
        cd: 0.9,
        train: 1.3,
        w: 18,
        h: 36,
      },
      {
        name: "Lính hoả mai",
        role: "ranged",
        cost: 140,
        hp: 180,
        dmg: 48,
        range: 200,
        speed: 40,
        cd: 1.4,
        train: 1.6,
        w: 16,
        h: 34,
        proj: "bullet",
      },
      {
        name: "Pháo thần công",
        role: "heavy",
        cost: 560,
        hp: 1050,
        dmg: 120,
        range: 240,
        speed: 22,
        cd: 2.6,
        train: 3.6,
        w: 48,
        h: 34,
        proj: "shell",
        splash: 45,
      },
    ],
    tower: {
      name: "Pháo đài hoả hổ",
      cost: 520,
      dmg: 70,
      range: 320,
      cd: 1.8,
      proj: "shell",
      splash: 40,
    },
  },
  {
    name: "Cơ Khí",
    tag: "Thời máy móc",
    xpNext: Infinity,
    baseHp: 2500,
    income: 5,
    units: [
      {
        name: "Người máy đồng",
        role: "melee",
        cost: 190,
        hp: 780,
        dmg: 115,
        range: 8,
        speed: 46,
        cd: 0.9,
        train: 1.4,
        w: 20,
        h: 40,
      },
      {
        name: "Xạ thủ tia sét",
        role: "ranged",
        cost: 300,
        hp: 420,
        dmg: 105,
        range: 220,
        speed: 42,
        cd: 1.3,
        train: 1.7,
        w: 18,
        h: 38,
        proj: "bolt",
      },
      {
        name: "Chiến mã cơ khí",
        role: "heavy",
        cost: 1200,
        hp: 2600,
        dmg: 260,
        range: 14,
        speed: 30,
        cd: 1.5,
        train: 4,
        w: 54,
        h: 64,
      },
    ],
    tower: {
      name: "Tháp phóng điện",
      cost: 1150,
      dmg: 150,
      range: 340,
      cd: 1.2,
      proj: "bolt",
      splash: 30,
    },
  },
];

export const W = 1800;
export const BASE_X: [number, number] = [90, W - 90];
export const BASE_HALF = 55;
export const START_GOLD = 175;
export const BASE_INCOME = 2.2;
export const FARM_INCOME = 1.4;
export const FARM_COST = [70, 160, 320];
export const MAX_QUEUE = 5;
export const MAX_FIELD = 14;
export const TOWER_SLOTS = 2;
export const SELL_REFUND = 0.5;
/** Hồi trống trận */
export const DRUM_CD = 45;
export const DRUM_TIME = 8;
export const DRUM_DMG = 1.3;
export const DRUM_SPEED = 1.25;
/** phần thưởng khi hạ một quân địch (theo giá quân) */
export const KILL_GOLD = 1.2;
export const KILL_XP = 1;
/** uy danh cho phe mất quân (kinh nghiệm trận mạc) */
export const LOSS_XP = 0.3;
/** Rèn binh khí: mỗi cấp +FORGE_BONUS máu & sát thương cho quân luyện SAU đó */
export const FORGE_MAX = 40;
export const FORGE_BONUS = 0.1;
export const forgeCost = (level: number, era: number) =>
  Math.round(110 * (level + 1) * ERAS[era].income);
/** Quyết chiến: sau SIEGE_START giây, sát thương vào thành tăng thêm 100% mỗi SIEGE_RAMP giây */
export const SIEGE_START = 480;
export const SIEGE_RAMP = 120;
export const siegeMul = (t: number) =>
  1 + Math.max(0, t - SIEGE_START) / SIEGE_RAMP;
/** Thời lượng tối đa một trận (giây): hết giờ thì phân thắng bằng % máu thành, rồi số quân hạ */
export const MATCH_TIME = 20 * 60;
/** Khí thế: quân đánh mạnh thêm tối đa MOMENTUM (tỉ lệ) khi tiến sát thành địch, tăng tuyến tính theo quãng đã tiến */
export const MOMENTUM = 1.5;
