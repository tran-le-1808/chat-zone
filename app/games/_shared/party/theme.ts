/**
 * GIAO DIỆN CHUNG CHO GAME NHÓM (Nối Chữ Bom, Đấu Trí Siêu Tốc, Ai Là Kẻ Lạc?):
 * nền tối như trang web, thẻ kính mờ viền sáng, mỗi game một màu nhấn riêng.
 */
import { Baloo_2, Be_Vietnam_Pro } from "next/font/google";

export const partyFont = Be_Vietnam_Pro({ weight: ["400", "500", "600", "700", "800", "900"], subsets: ["latin", "vietnamese"], display: "swap" });
export const partyDisplay = Baloo_2({ weight: ["600", "700", "800"], subsets: ["latin", "vietnamese"], display: "swap" });

export interface PartyTheme {
  /** màu nhấn chính / phụ */
  accent: string;
  accent2: string;
  /** chữ trên nền màu nhấn */
  onAccent: string;
  /** nền trang (gradient) */
  bg: string;
}

export const THEMES = {
  noichu: { accent: "#ff7a45", accent2: "#ffc53d", onAccent: "#1a0f08", bg: "radial-gradient(120% 80% at 50% -10%, #5a2312 0%, #2a1020 45%, #0d0b1d 100%)" },
  dautri: { accent: "#4cc9f0", accent2: "#a78bfa", onAccent: "#06121f", bg: "radial-gradient(120% 80% at 50% -10%, #173a6b 0%, #1a1745 45%, #0a0b1e 100%)" },
  duaxe: { accent: "#ff5a36", accent2: "#ffbe0b", onAccent: "#1a0d05", bg: "radial-gradient(120% 80% at 50% -10%, #4a1f6b 0%, #1d1f4a 45%, #0b0c1e 100%)" },
  duoihinh: { accent: "#ff6b9a", accent2: "#ffd166", onAccent: "#1f0a12", bg: "radial-gradient(120% 80% at 50% -10%, #5c1a3d 0%, #2b1640 45%, #0d0a1c 100%)" },
  kelac: { accent: "#34d399", accent2: "#c084fc", onAccent: "#04160f", bg: "radial-gradient(120% 80% at 50% -10%, #123f36 0%, #1d1538 50%, #0a0a18 100%)" },
} satisfies Record<string, PartyTheme>;

/** Thẻ kính mờ */
export const glass = "rounded-3xl border border-white/10 bg-white/[0.06] shadow-[0_10px_40px_-12px_rgba(0,0,0,.6)] backdrop-blur-md";
/** Ô nhỏ bên trong thẻ */
export const tile = "rounded-2xl border border-white/10 bg-white/[0.05]";

/** Màu đại diện cho từng người (theo ghế) */
export const PLAYER_COLORS = ["#ff7a45", "#4cc9f0", "#34d399", "#ffc53d", "#a78bfa", "#ff6b9a", "#22d3ee", "#f97316", "#84cc16", "#e879f9", "#60a5fa", "#fb7185"];
export const colorAt = (i: number) => PLAYER_COLORS[((i % PLAYER_COLORS.length) + PLAYER_COLORS.length) % PLAYER_COLORS.length];
