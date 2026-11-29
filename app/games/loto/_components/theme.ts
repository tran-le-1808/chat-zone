/** Bảng màu Lô Tô: nền xanh đêm hội chợ, đèn vàng, tờ dò giấy màu (đỏ, xanh lá, xanh dương, vàng, tím) */
import { Baloo_2 } from "next/font/google";

export const font = Baloo_2({ weight: ["600", "700", "800"], subsets: ["latin", "vietnamese"], display: "swap" });

export const LT = {
  bg: "#0d1230",
  panel: "#18204d",
  ink: "#2a1a0a",
  cream: "#fff8e6",
  gold: "#ffcf3f",
  gold2: "#c9962a",
  red: "#e23b3b",
  dark: "#091031",
  inkSoft: "#6b5a44",
  pink: "#ff5fa2",
};

/** Màu giấy tờ dò */
export const PAPER = [
  { paper: "#ffe3e3", line: "#d93838", ink: "#8a1414", name: "Đỏ" },
  { paper: "#dff6e4", line: "#2f9e57", ink: "#145c2f", name: "Xanh lá" },
  { paper: "#dfeeff", line: "#2f6fd6", ink: "#123a7a", name: "Xanh dương" },
  { paper: "#fff3c4", line: "#d59b12", ink: "#6e4d00", name: "Vàng" },
  { paper: "#efe2ff", line: "#8a4fd6", ink: "#4a1f85", name: "Tím" },
];

export const PAGE_BG = { background: `radial-gradient(circle at 50% -10%, #3b2a8a, ${LT.bg} 62%)` } as const;
export const TABLE_BG = {
  backgroundColor: LT.bg,
  backgroundImage: `radial-gradient(circle at 20% 0%, rgba(255,207,63,.18), transparent 40%), radial-gradient(circle at 80% 0%, rgba(255,95,162,.16), transparent 40%), radial-gradient(ellipse at 50% 120%, #2b1e6b, ${LT.bg} 70%)`,
} as const;
export const CARD_BG = {
  backgroundColor: LT.cream,
  backgroundImage: "radial-gradient(rgba(226,59,59,.07) 1.2px, transparent 1.4px)",
  backgroundSize: "16px 16px",
  border: `2px solid #2b1e6b`,
  boxShadow: `inset 0 0 0 3px ${LT.cream}, inset 0 0 0 4.5px ${LT.gold}, 0 12px 32px rgba(0,0,0,.45)`,
} as const;
