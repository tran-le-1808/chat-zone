/** Bảng màu Pháo Tết: đỏ son, vàng kim, nền đỏ thẫm như giấy pháo */
import { Baloo_2 } from "next/font/google";
import type { Kind, KindGroup } from "../_lib/game";

export const font = Baloo_2({ weight: ["600", "700", "800"], subsets: ["latin", "vietnamese"], display: "swap" });

export const PT = {
  bg: "#2a0707",
  panel: "#3d0b0b",
  ink: "#3a1308",
  cream: "#fff6e3",
  gold: "#f6c445",
  gold2: "#c9962a",
  red: "#c8102e",
  dark: "#7a0a12",
  inkSoft: "#7a4a35",
};

export const GROUP_COLOR: Record<KindGroup, { main: string; dark: string; soft: string }> = {
  bomb: { main: "#d62828", dark: "#8a1010", soft: "#ffd6d0" },
  defuse: { main: "#1f9d6b", dark: "#0f6545", soft: "#cff3e2" },
  react: { main: "#7b3fd6", dark: "#4f2397", soft: "#e6d8ff" },
  action: { main: "#ef7d14", dark: "#a8510a", soft: "#ffe2c4" },
  set: { main: "#c9962a", dark: "#86601a", soft: "#fff1cc" },
};

/** Hình minh hoạ từng loại lá (emoji; Bánh Chưng vẽ bằng SVG) */
export const KIND_EMOJI: Record<Kind, string> = {
  phao: "🧨",
  ngoi: "✂️",
  can: "✋",
  ne: "🏃",
  dun: "👉",
  lixi: "🧧",
  xao: "🔀",
  boi: "🔮",
  banhchung: "",
  mut: "🍬",
  duahau: "🍉",
  hoamai: "🌼",
  caudoi: "📜",
};

export const PAGE_BG = { background: `radial-gradient(circle at 50% -10%, #8a1a12, ${PT.bg} 62%)` } as const;
export const TABLE_BG = {
  background: `radial-gradient(ellipse at 50% 45%, #6e1210 0%, ${PT.bg} 80%)`,
} as const;
export const CARD_BG = {
  backgroundColor: PT.cream,
  backgroundImage: "radial-gradient(rgba(200,16,46,.07) 1.2px, transparent 1.4px)",
  backgroundSize: "16px 16px",
  border: `2px solid ${PT.dark}`,
  boxShadow: `inset 0 0 0 3px ${PT.cream}, inset 0 0 0 4.5px ${PT.gold}, 0 12px 32px rgba(0,0,0,.45)`,
} as const;
