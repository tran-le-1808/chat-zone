/**
 * KỸ NĂNG NHÂN VẬT (tự thiết kế): ở lượt thứ 0, 10, 20 của mỗi người chơi, chọn 1 trong 3
 * kỹ năng ngẫu nhiên (không trùng kỹ năng đã có). Kỹ năng là hiệu ứng bị động, cộng dồn.
 * Thuần dữ liệu + hàm tính (không phụ thuộc React) để test được và dùng chung host / giao diện.
 */
import type { Player, TileData } from "@/types/game.types";

export type SkillId =
  | "landlord"
  | "shield"
  | "salary"
  | "architect"
  | "takeover"
  | "escape"
  | "taxfree"
  | "fortune"
  | "festival";

export interface SkillDef {
  id: SkillId;
  name: string;
  icon: string;
  /** mô tả ngắn hiện trên thẻ chọn */
  desc: string;
}

export const SKILLS: Record<SkillId, SkillDef> = {
  landlord: {
    id: "landlord",
    name: "Chủ Đất Khó Tính",
    icon: "💰",
    desc: "Thu tiền thuê nhiều hơn 25%.",
  },
  shield: {
    id: "shield",
    name: "Áo Giáp Tài Chính",
    icon: "🛡️",
    desc: "Trả tiền thuê ít hơn 30%.",
  },
  salary: {
    id: "salary",
    name: "Thưởng Nóng",
    icon: "💵",
    desc: "Qua ô Xuất Phát nhận lương nhiều hơn 50%.",
  },
  architect: {
    id: "architect",
    name: "Kiến Trúc Sư",
    icon: "🏗️",
    desc: "Mua đất & xây nhà rẻ hơn 15%.",
  },
  takeover: {
    id: "takeover",
    name: "Thâu Tóm",
    icon: "🤝",
    desc: "Mua lại đất của đối thủ rẻ hơn 25%.",
  },
  escape: {
    id: "escape",
    name: "Bậc Thầy Vượt Ngục",
    icon: "🗝️",
    desc: "Chỉ ngồi tù 1 lượt, tiền bảo lãnh giảm một nửa.",
  },
  taxfree: {
    id: "taxfree",
    name: "Miễn Thuế",
    icon: "🧾",
    desc: "Không phải nộp thuế khi vào ô Thuế.",
  },
  fortune: {
    id: "fortune",
    name: "Thần Tài Gõ Cửa",
    icon: "🍀",
    desc: "Đầu mỗi lượt được thêm một khoản tiền nhỏ.",
  },
  festival: {
    id: "festival",
    name: "Đại Lễ Hội",
    icon: "🎉",
    desc: "Ô đang lễ hội của bạn thu tiền thuê ×3 (thay vì ×2).",
  },
};

export const ALL_SKILLS = Object.keys(SKILLS) as SkillId[];
export const isSkillId = (v: unknown): v is SkillId =>
  typeof v === "string" && v in SKILLS;

/** Các lượt (của riêng người chơi, đếm từ 0) được chọn kỹ năng */
export const SKILL_TURNS = [0, 10, 20] as const;
export const SKILL_CHOICES = 3;
/** Thời gian chọn (sau đó máy chọn thay) */
export const SKILL_PICK_MS = 20_000;

/** Ván đang chọn kỹ năng (đồng bộ cho mọi người) */
export interface SkillPick {
  id: number;
  playerId: number;
  options: SkillId[];
  deadline: number;
  /** lần chọn thứ mấy (1..3) */
  round: number;
}

const has = (p: Pick<Player, "skills"> | undefined, id: SkillId) =>
  !!p?.skills?.includes(id);

/** Người chơi tới mốc chọn kỹ năng mà chưa chọn */
export function skillDue(p: Pick<Player, "skills" | "turns">): boolean {
  const done = p.skills?.length ?? 0;
  const reached = SKILL_TURNS.filter((t) => (p.turns ?? 0) >= t).length;
  return done < reached && done < SKILL_TURNS.length;
}

/** 3 kỹ năng ngẫu nhiên chưa có */
export function rollSkillOptions(
  owned: SkillId[] = [],
  rng: () => number = Math.random,
): SkillId[] {
  const pool = ALL_SKILLS.filter((s) => !owned.includes(s));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, SKILL_CHOICES);
}

/** Bot chọn theo thứ tự ưu tiên (dễ: ngẫu nhiên) */
const BOT_PRIORITY: SkillId[] = [
  "landlord",
  "architect",
  "takeover",
  "fortune",
  "salary",
  "shield",
  "festival",
  "escape",
  "taxfree",
];
export function botPickSkill(
  options: SkillId[],
  level: "easy" | "normal" | "hard" = "normal",
  rng: () => number = Math.random,
): SkillId {
  if (level === "easy") return options[Math.floor(rng() * options.length)];
  return [...options].sort(
    (a, b) => BOT_PRIORITY.indexOf(a) - BOT_PRIORITY.indexOf(b),
  )[0];
}

// ------------------------------------------------------------ hiệu ứng

const round10 = (n: number) => Math.round(n / 10) * 10;

/** Hệ số tiền thuê phía CHỦ ĐẤT (hiện trên ô + tính khi thu) */
export function ownerRentMul(owner: Player | undefined, tile: TileData) {
  let k = 1;
  if (has(owner, "landlord")) k *= 1.25;
  // lễ hội ×2 sẵn trong tiền thuê -> ×1.5 nữa thành ×3
  if (tile.isFestival && has(owner, "festival")) k *= 1.5;
  return k;
}
/** Hệ số tiền thuê phía NGƯỜI TRẢ */
export const payerRentMul = (payer: Player | undefined) =>
  has(payer, "shield") ? 0.7 : 1;

/** Tiền thuê thực trả (đã tính kỹ năng hai bên) */
export const rentToPay = (baseWithOwner: number, payer: Player | undefined) =>
  round10(baseWithOwner * payerRentMul(payer));

export const salaryFor = (p: Player | undefined, base: number) =>
  has(p, "salary") ? round10(base * 1.5) : base;

/** Giá trả NGÂN HÀNG (mua đất trống, xây nhà, khách sạn, bến xe) */
export const bankPrice = (p: Player | undefined, amount: number) =>
  has(p, "architect") ? round10(amount * 0.85) : amount;

/** Giá trả ĐỐI THỦ khi mua lại đất */
export const buyoutPrice = (p: Player | undefined, amount: number) =>
  has(p, "takeover") ? round10(amount * 0.75) : amount;

export const jailTurnsFor = (p: Player | undefined) =>
  has(p, "escape") ? 1 : 2;
export const bailFor = (p: Player | undefined, base: number) =>
  has(p, "escape") ? round10(base / 2) : base;

export const taxExempt = (p: Player | undefined) => has(p, "taxfree");

/** Thu nhập đầu lượt (Thần Tài) theo tỉ lệ tiền ván */
export const turnIncome = (p: Player | undefined, scale: number) =>
  has(p, "fortune") ? round10(150 * scale) : 0;
