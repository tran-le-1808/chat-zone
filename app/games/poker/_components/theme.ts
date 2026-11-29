/** Bảng màu Poker: phòng tối, bàn nỉ xanh, viền gỗ, chip vàng */
import { Baloo_2 } from "next/font/google";

export const font = Baloo_2({ weight: ["600", "700", "800"], subsets: ["latin", "vietnamese"], display: "swap" });

export const PK = {
  bg: "#0a1210",
  ink: "#1a1410",
  cream: "#fbf6ea",
  gold: "#f2c14e",
  gold2: "#b8862a",
  felt: "#11663f",
  feltDark: "#0a3d26",
  wood: "#5a3620",
  red: "#c8202f",
  inkSoft: "#5f5244",
};

export const PAGE_BG = { background: `radial-gradient(circle at 50% -10%, #1f4a36, ${PK.bg} 62%)` } as const;
export const ROOM_BG = { background: `radial-gradient(ellipse at 50% 30%, #1b2b24, ${PK.bg} 75%)` } as const;
export const CARD_BG = {
  backgroundColor: PK.cream,
  backgroundImage: "radial-gradient(rgba(17,102,63,.07) 1.2px, transparent 1.4px)",
  backgroundSize: "16px 16px",
  border: `2px solid ${PK.feltDark}`,
  boxShadow: `inset 0 0 0 3px ${PK.cream}, inset 0 0 0 4.5px ${PK.gold}, 0 12px 32px rgba(0,0,0,.45)`,
} as const;

/** Định dạng chip: 12500 -> "12.500" */
export const chips = (x: number) => Math.round(x).toLocaleString("vi-VN");
