"use client";

import React from "react";
import { Lora, Playfair_Display } from "next/font/google";
import { useIsPhoneLandscape } from "./useScreen";

/**
 * Bộ giao diện GIẤY DA CỔ ĐIỂN dùng chung cho mọi modal trong game Cờ Tỷ Phú:
 * nền giấy da có vân, viền kép nâu, huy hiệu đồng thau, nút sơn mài,
 * tiêu đề chữ có chân (Playfair Display), nội dung chữ Lora — đều hỗ trợ tiếng Việt.
 */

/** Chữ nội dung (giữ tên cũ `toyFont` vì nhiều nơi đang dùng) */
export const toyFont = Lora({
  weight: ["500", "600", "700"],
  subsets: ["latin", "vietnamese"],
  display: "swap",
});
/** Chữ tiêu đề kiểu báo cổ */
export const toyTitleFont = Playfair_Display({
  weight: ["700", "800", "900"],
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

/** Màu giấy da + mực dùng chung */
export const PARCHMENT = {
  paper: "#f4e8cc",
  paper2: "#ead9b0",
  edge: "#b8925a",
  ink: "#2b2118",
  inkSoft: "#6b5a42",
  brass: "#c9a24a",
  brassDark: "#8a6a24",
} as const;

/** Nền giấy da: vân chéo rất mảnh + quầng tối ở mép (dùng làm `background`) */
export const PAPER_BG = [
  "radial-gradient(ellipse at 50% 40%, rgba(255,250,235,0.55), transparent 65%)",
  "repeating-linear-gradient(135deg, rgba(120,90,40,0.035) 0 2px, transparent 2px 6px)",
  `linear-gradient(180deg, ${PARCHMENT.paper} 0%, ${PARCHMENT.paper2} 100%)`,
].join(",");

/** Bảng màu nhấn (tông trầm cổ điển) cho từng loại modal / nút */
export const TOY_COLORS = {
  orange: {
    main: "#c8642a",
    dark: "#8f3f14",
    soft: "#f2d7b8",
    text: "#5e2a0c",
  },
  purple: {
    main: "#6d4f9a",
    dark: "#46306b",
    soft: "#e2d6ea",
    text: "#33204f",
  },
  pink: { main: "#b0496d", dark: "#7a2a47", soft: "#f0d3d8", text: "#5a1a31" },
  green: { main: "#4f7f45", dark: "#2f5428", soft: "#dbe4c0", text: "#22401c" },
  blue: { main: "#2f6690", dark: "#1b4262", soft: "#d3dfe2", text: "#14324c" },
  gold: { main: "#c9952e", dark: "#8a6216", soft: "#f3e2b0", text: "#5a3f0a" },
  red: { main: "#a83a2e", dark: "#6e1f17", soft: "#f0cfc4", text: "#561510" },
  gray: { main: "#9a8f7c", dark: "#6b6252", soft: "#e8dfcb", text: "#3d362b" },
} as const;
/** Bảng màu sảnh / phòng chờ (cùng tông giấy da) */
export const LOBBY_COLORS = TOY_COLORS;
/** Màu chữ / nền của modal (tông giấy da) */
export const TONE = PARCHMENT;

export type ToyColor = keyof typeof TOY_COLORS;

/** Keyframes dùng chung (chèn 1 lần trong mỗi modal, trình duyệt tự gộp) */
export function ToyKeyframes() {
  return (
    <style>{`
      @keyframes toy-pop {
        0% { transform: scale(.6) translateY(30px); opacity: 0; }
        60% { transform: scale(1.04) translateY(-4px); opacity: 1; }
        100% { transform: scale(1) translateY(0); }
      }
      @keyframes toy-fade { from { opacity: 0 } to { opacity: 1 } }
      @keyframes toy-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
      @keyframes toy-wiggle { 0%,100% { transform: rotate(-6deg) } 50% { transform: rotate(6deg) } }
      @keyframes toy-shine { from { transform: translateX(-120%) } to { transform: translateX(220%) } }
      @keyframes toy-progress { from { width: 100% } to { width: 0% } }
      @keyframes toy-card-flip {
        0% { transform: perspective(900px) rotateY(90deg) scale(.8); opacity: 0; }
        60% { transform: perspective(900px) rotateY(-8deg) scale(1.03); opacity: 1; }
        100% { transform: perspective(900px) rotateY(0) scale(1); }
      }
      .toy-pop { animation: toy-pop .45s cubic-bezier(.2,1.4,.4,1) both; }
      .toy-fade { animation: toy-fade .25s ease-out both; }
      .toy-bob { animation: toy-bob 2.2s ease-in-out infinite; }
      .toy-wiggle { animation: toy-wiggle 1.6s ease-in-out infinite; }
      .toy-card-flip { animation: toy-card-flip .6s cubic-bezier(.2,1.2,.4,1) both; }
    `}</style>
  );
}

/** Lớp nền tối phía sau modal */
export function ToyOverlay({
  children,
  z = 100,
}: {
  children: React.ReactNode;
  z?: number;
}) {
  return (
    <div
      className={`${toyFont.className} toy-fade fixed inset-0 overflow-y-auto overscroll-contain`}
      style={{
        zIndex: z,
        background:
          "radial-gradient(ellipse at center, rgba(30,18,8,0.45), rgba(12,7,3,0.72))",
      }}
    >
      <ToyKeyframes />
      {/* Modal cao hơn màn hình (điện thoại xoay ngang...) thì cuộn được, vẫn căn giữa khi đủ chỗ */}
      <div className="flex min-h-full items-center justify-center px-3 py-12 sm:px-4 [@media(max-height:500px)]:py-3">
        {children}
      </div>
    </div>
  );
}

interface ToyPanelProps {
  color?: ToyColor;
  /** Biểu tượng lớn trong huy hiệu tròn ở đỉnh panel */
  icon?: React.ReactNode;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  maxWidth?: number;
}

/** Panel kem bo tròn, viền dày màu nhấn, huy hiệu biểu tượng nhô lên ở đỉnh.
 *  Điện thoại xoay ngang: chuyển sang bố cục 2 cột (biểu tượng + tiêu đề | nội dung)
 *  để modal rộng ra thay vì dài xuống. */
export function ToyPanel({
  color = "blue",
  icon,
  title,
  subtitle,
  children,
  className = "",
  maxWidth = 400,
}: ToyPanelProps) {
  const c = TOY_COLORS[color];
  const isLandscape = useIsPhoneLandscape();

  // Tờ giấy da: viền nâu + đường viền trong (viền kép), mép tối nhẹ, bóng đổ ấm
  const panelStyle: React.CSSProperties = {
    background: PAPER_BG,
    border: `1px solid ${PARCHMENT.edge}`,
    boxShadow: [
      `inset 0 0 0 4px ${PARCHMENT.paper}`,
      `inset 0 0 0 5px rgba(138,98,40,0.45)`,
      "inset 0 0 40px rgba(120,80,30,0.18)",
      "0 30px 60px -20px rgba(10,6,2,0.75)",
    ].join(","),
    color: PARCHMENT.ink,
  };
  // Huy hiệu đồng thau, vòng màu nhấn bên trong
  const badgeStyle: React.CSSProperties = {
    background: `radial-gradient(circle at 35% 30%, #f3dc9a 0%, ${PARCHMENT.brass} 45%, ${PARCHMENT.brassDark} 100%)`,
    border: `3px solid ${c.main}`,
    boxShadow: `0 0 0 2px ${PARCHMENT.brassDark}, 0 10px 20px -8px rgba(10,6,2,0.7), inset 0 2px 3px rgba(255,255,255,0.5)`,
  };

  if (isLandscape) {
    return (
      <div
        className={`toy-pop relative flex w-full items-stretch gap-4 rounded-[14px] p-4 text-center ${className}`}
        style={{ ...panelStyle, maxWidth: Math.max(maxWidth + 220, 600) }}
      >
        {(icon || title || subtitle) && (
          <div className="flex w-36 shrink-0 flex-col items-center justify-center">
            {icon && (
              <div
                className="mb-2 flex h-16 w-16 items-center justify-center rounded-full text-3xl"
                style={badgeStyle}
              >
                {icon}
              </div>
            )}
            {title && (
              <h2
                className={`${toyTitleFont.className} text-lg font-extrabold leading-tight`}
                style={{ color: c.text }}
              >
                {title}
              </h2>
            )}
            {subtitle && (
              <p
                className="mt-1 text-xs italic"
                style={{ color: PARCHMENT.inkSoft }}
              >
                {subtitle}
              </p>
            )}
          </div>
        )}
        <div className="min-w-0 flex-1 [&>*:first-child]:mt-0">{children}</div>
      </div>
    );
  }

  return (
    <div
      className={`toy-pop relative w-full rounded-[14px] px-5 pb-5 text-center ${icon ? "pt-12" : "pt-6"} ${className}`}
      style={{ ...panelStyle, maxWidth }}
    >
      {icon && (
        <div
          className="absolute left-1/2 top-0 flex h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-4xl"
          style={badgeStyle}
        >
          {icon}
        </div>
      )}
      {title && (
        <h2
          className={`${toyTitleFont.className} text-2xl font-extrabold leading-tight`}
          style={{ color: c.text }}
        >
          {title}
        </h2>
      )}
      {subtitle && (
        <p className="mt-1 text-sm italic" style={{ color: PARCHMENT.inkSoft }}>
          {subtitle}
        </p>
      )}
      {(title || subtitle) && <ParchmentRule />}
      {children}
    </div>
  );
}

interface ToyButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "color"
> {
  color?: ToyColor;
  size?: "sm" | "md" | "lg";
  block?: boolean;
}

/** Nút bấm 3D kiểu kẹo: có "đế" bóng phía dưới, bấm vào thì lún xuống */
export function ToyButton({
  color = "blue",
  size = "md",
  block = true,
  className = "",
  children,
  disabled,
  style,
  ...rest
}: ToyButtonProps) {
  const c = TOY_COLORS[color];
  const pad =
    size === "lg"
      ? "px-5 py-3.5 text-lg"
      : size === "sm"
        ? "px-3 py-1.5 text-sm"
        : "px-4 py-2.5 text-base";
  // Nút sơn mài: màu nhấn trầm, viền nâu sẫm, ánh sáng trên mép, chữ có chân
  return (
    <button
      type="button"
      disabled={disabled}
      className={`${toyTitleFont.className} relative overflow-hidden rounded-xl font-bold tracking-wide transition-[transform,filter] duration-100 enabled:hover:brightness-110 enabled:active:scale-[0.97] disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 ${block ? "w-full" : ""} ${pad} ${className}`}
      style={{
        background: disabled
          ? "#e2d4b2"
          : `linear-gradient(180deg, ${c.main} 0%, ${c.dark} 120%)`,
        color: disabled ? "#9c8a66" : "#fff8e8",
        border: `1px solid ${disabled ? "rgba(120,90,40,0.3)" : "rgba(40,20,5,0.55)"}`,
        textShadow: disabled ? "none" : "0 1px 0 rgba(0,0,0,0.35)",
        boxShadow: disabled
          ? "inset 0 1px 2px rgba(120,90,40,0.2)"
          : "0 6px 14px -6px rgba(20,10,2,0.7), inset 0 1px 0 rgba(255,240,210,0.45), inset 0 -2px 0 rgba(0,0,0,0.18)",
        outlineColor: c.main,
        ...style,
      }}
      {...rest}
    >
      <span className="relative flex items-center justify-between gap-2">
        {children}
      </span>
    </button>
  );
}

/** Đường kẻ trang trí dưới tiêu đề (gạch mảnh hai đầu nhạt, hình thoi ở giữa) */
export function ParchmentRule() {
  return (
    <div className="mx-auto my-3 flex w-2/3 items-center gap-2" aria-hidden>
      <span
        className="h-px flex-1"
        style={{
          background: `linear-gradient(90deg, transparent, ${PARCHMENT.brassDark})`,
        }}
      />
      <span
        className="h-1.5 w-1.5 rotate-45"
        style={{ background: PARCHMENT.brassDark }}
      />
      <span
        className="h-px flex-1"
        style={{
          background: `linear-gradient(90deg, ${PARCHMENT.brassDark}, transparent)`,
        }}
      />
    </div>
  );
}

/** Nhãn giá tiền hình viên kẹo */
export function ToyPrice({
  amount,
  color = "gold",
  prefix = "$",
}: {
  amount: number | string;
  color?: ToyColor;
  prefix?: string;
}) {
  const c = TOY_COLORS[color];
  return (
    <span
      className="rounded-md px-2 py-0.5 text-sm font-bold tabular-nums"
      style={{
        background: c.soft,
        color: c.text,
        boxShadow: `inset 0 0 0 1px ${c.main}66`,
      }}
    >
      {prefix}
      {typeof amount === "number" ? amount.toLocaleString("vi-VN") : amount}
    </span>
  );
}
