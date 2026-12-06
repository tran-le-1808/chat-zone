"use client";

import React from "react";
import localFont from "next/font/local";
import { useIsPhoneLandscape } from "./useScreen";

/**
 * Bộ giao diện "đồ chơi" dùng chung cho mọi modal trong game Cờ Tỷ Phú:
 * nền kem ấm, viền dày màu nhấn, góc bo lớn, nút bấm 3D kiểu kẹo, font Nunito tròn trịa.
 * Đồng bộ với phong cách bàn cờ "Đảo Tỷ Phú".
 */

export const toyFont = localFont({
  src: "../../../../../public/fonts/Nunito-ExtraBold.ttf",
  weight: "800",
  display: "swap",
});

/** Bảng màu nhấn cho từng loại modal / nút */
export const TOY_COLORS = {
  orange: {
    main: "#ff8a3d",
    dark: "#d4621a",
    soft: "#ffe1c2",
    text: "#7a3300",
  },
  purple: {
    main: "#8b6cf0",
    dark: "#5f43c4",
    soft: "#e4dcff",
    text: "#3b2580",
  },
  pink: { main: "#ff5c9a", dark: "#d23a74", soft: "#ffd6e8", text: "#7d1640" },
  green: { main: "#4fbf6b", dark: "#2f9148", soft: "#dff5c4", text: "#1f5a2d" },
  blue: { main: "#3fa9f5", dark: "#1f7fc4", soft: "#d3edff", text: "#0d4470" },
  gold: { main: "#ffc23d", dark: "#d99500", soft: "#fff1c2", text: "#6b4500" },
  red: { main: "#ff5a4e", dark: "#cc362c", soft: "#ffd9d5", text: "#7a1610" },
  gray: { main: "#c9cfdc", dark: "#9aa3b5", soft: "#eef1f6", text: "#3b4258" },
} as const;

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
      style={{ zIndex: z, background: "rgba(10, 12, 30, 0.58)" }}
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

  // Thẻ trắng phẳng, dải màu nhấn nhạt ở đầu thẻ, bóng mềm (không còn viền dày + đế 3D)
  const panelStyle: React.CSSProperties = {
    background: `linear-gradient(180deg, ${c.soft} 0px, #ffffff 132px)`,
    border: "1px solid rgba(15,23,42,0.08)",
    boxShadow: `0 28px 64px -18px rgba(8,10,30,0.6), 0 0 0 1px rgba(255,255,255,0.6) inset`,
    color: "#1e2235",
  };
  const badgeStyle: React.CSSProperties = {
    background: `linear-gradient(145deg, ${c.main} 0%, ${c.dark} 100%)`,
    border: "4px solid #ffffff",
    boxShadow: `0 10px 24px -8px ${c.main}, 0 2px 6px rgba(15,23,42,0.18)`,
  };

  if (isLandscape) {
    return (
      <div
        className={`toy-pop relative flex w-full items-stretch gap-4 rounded-[24px] p-4 text-center ${className}`}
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
                className="text-lg leading-tight tracking-wide"
                style={{ color: c.text }}
              >
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-1 text-xs" style={{ color: "#64748b" }}>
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
      className={`toy-pop relative w-full rounded-[28px] px-5 pb-5 text-center ${icon ? "pt-12" : "pt-6"} ${className}`}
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
          className="text-2xl leading-tight tracking-wide"
          style={{ color: c.text }}
        >
          {title}
        </h2>
      )}
      {subtitle && (
        <p className="mt-1 text-sm" style={{ color: "#64748b" }}>
          {subtitle}
        </p>
      )}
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
  // Nút phẳng hiện đại: nền chuyển màu nhẹ, bóng màu mềm, bấm thì thu nhỏ một chút
  return (
    <button
      type="button"
      disabled={disabled}
      className={`relative overflow-hidden rounded-2xl transition-[transform,filter] duration-100 enabled:hover:brightness-105 enabled:active:scale-[0.97] disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 ${block ? "w-full" : ""} ${pad} ${className}`}
      style={{
        background: disabled
          ? "#eef0f4"
          : `linear-gradient(180deg, ${c.main} 0%, ${c.dark} 140%)`,
        color: disabled ? "#9aa1b2" : "#ffffff",
        boxShadow: disabled
          ? "inset 0 0 0 1px rgba(15,23,42,0.06)"
          : `0 8px 18px -8px ${c.dark}, inset 0 1px 0 rgba(255,255,255,0.3)`,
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
      className="rounded-full px-2.5 py-0.5 text-sm"
      style={{
        background: c.soft,
        color: c.text,
        boxShadow: `inset 0 0 0 1px ${c.main}40`,
      }}
    >
      {prefix}
      {typeof amount === "number" ? amount.toLocaleString("vi-VN") : amount}
    </span>
  );
}
