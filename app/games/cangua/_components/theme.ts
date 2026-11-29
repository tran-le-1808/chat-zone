/** Bảng màu Cờ cá ngựa: 4 màu Đỏ / Xanh dương / Vàng / Xanh lá, bàn gỗ, nền trời đêm */
import { Baloo_2 } from "next/font/google";

export const font = Baloo_2({ weight: ["600", "700", "800"], subsets: ["latin", "vietnamese"], display: "swap" });

export const CG = {
  bg: "#0f1424",
  ink: "#2a1a0a",
  cream: "#fff8ea",
  gold: "#ffc94a",
  gold2: "#c9922a",
  wood: "#8a5a32",
  woodDark: "#5a3820",
  inkSoft: "#6b5a44",
  accent: "#e2533b",
};

/** Màu từng phe (index theo màu 0..3) */
export const SIDE = [
  { main: "#e53935", dark: "#9e1b1b", soft: "#ffd4d0" },
  { main: "#2f7fe0", dark: "#1a4f99", soft: "#d2e5ff" },
  { main: "#f2b705", dark: "#a67c00", soft: "#fff1bf" },
  { main: "#2fa95a", dark: "#1b6b38", soft: "#cfeedb" },
];

export const PAGE_BG = { background: `radial-gradient(circle at 50% -10%, #2b3a6e, ${CG.bg} 62%)` } as const;
export const CARD_BG = {
  backgroundColor: CG.cream,
  backgroundImage: "radial-gradient(rgba(229,57,53,.07) 1.2px, transparent 1.4px)",
  backgroundSize: "16px 16px",
  border: `2px solid ${CG.woodDark}`,
  boxShadow: `inset 0 0 0 3px ${CG.cream}, inset 0 0 0 4.5px ${CG.gold}, 0 12px 32px rgba(0,0,0,.45)`,
} as const;
