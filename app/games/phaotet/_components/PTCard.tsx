"use client";

/** Lá bài Pháo Tết: mặt (khung theo nhóm, hình minh hoạ, tên, chú thích) và mặt sau */
import type { CSSProperties } from "react";
import { KIND_INFO, kindOf, type Kind } from "../_lib/game";
import { GROUP_COLOR, KIND_EMOJI, PT } from "./theme";

/** Bánh chưng: hình vuông xanh lá dong, buộc lạt */
function BanhChung({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect x="5" y="5" width="30" height="30" rx="3" fill="#3f8f3a" stroke="#1f5a1d" strokeWidth="2" />
      <rect x="9" y="9" width="22" height="22" rx="2" fill="#57a94f" />
      <path d="M15 5v30M25 5v30M5 15h30M5 25h30" stroke="#e9d9a6" strokeWidth="2.2" />
    </svg>
  );
}

export function KindArt({ kind, size }: { kind: Kind; size: number }) {
  if (kind === "banhchung") return <BanhChung size={size * 1.05} />;
  return (
    <span style={{ fontSize: size, lineHeight: 1 }} aria-hidden>
      {KIND_EMOJI[kind]}
    </span>
  );
}

export function PTCardFace({
  card,
  kind: kindProp,
  w = 72,
  selected,
  dim,
  glow,
  onClick,
  style,
  title,
}: {
  card?: number;
  kind?: Kind;
  w?: number;
  selected?: boolean;
  dim?: boolean;
  glow?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
  title?: string;
}) {
  const kind = kindProp ?? kindOf(card!);
  const info = KIND_INFO[kind];
  const c = GROUP_COLOR[info.group];
  const h = Math.round(w * 1.42);
  const small = w < 56;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      title={title ?? `${info.name} — ${info.text}`}
      aria-label={info.name}
      aria-pressed={onClick ? !!selected : undefined}
      className={`relative shrink-0 select-none overflow-hidden text-left transition duration-150 ${onClick ? "cursor-pointer hover:-translate-y-2" : ""} ${dim ? "opacity-45" : ""}`}
      style={{
        width: w,
        height: h,
        borderRadius: Math.max(6, w * 0.11),
        background: `linear-gradient(170deg, ${PT.cream} 0%, ${c.soft} 100%)`,
        border: `${Math.max(1.5, w * 0.035)}px solid ${c.dark}`,
        boxShadow: selected ? `0 0 0 3px ${PT.gold}, 0 10px 22px rgba(0,0,0,.5)` : glow ? `0 0 0 2px ${PT.gold}aa, 0 6px 14px rgba(0,0,0,.4)` : "0 4px 10px rgba(0,0,0,.35)",
        transform: selected ? "translateY(-14px)" : undefined,
        color: PT.ink,
        ...style,
      }}
    >
      <div className="absolute inset-x-0 top-0 flex items-center justify-center font-extrabold text-white" style={{ background: `linear-gradient(180deg, ${c.main}, ${c.dark})`, height: h * 0.2, fontSize: Math.max(8, w * 0.135), letterSpacing: 0.2 }}>
        <span className="truncate px-1">{info.name}</span>
      </div>
      <div className="absolute inset-x-0 flex items-center justify-center" style={{ top: h * 0.22, height: h * 0.46 }}>
        <KindArt kind={kind} size={w * 0.48} />
      </div>
      {!small && (
        <p className="absolute inset-x-1 bottom-1 text-center font-semibold leading-tight" style={{ fontSize: Math.max(7.5, w * 0.092), color: PT.inkSoft, height: h * 0.3, overflow: "hidden" }}>
          {info.text}
        </p>
      )}
      {info.group === "bomb" && <span className="pt-fuse pointer-events-none absolute rounded-full" style={{ left: "58%", top: h * 0.25, width: w * 0.08, height: w * 0.08, background: "#ffd166", boxShadow: "0 0 8px 3px #ff9f1c" }} />}
    </Tag>
  );
}

export function PTCardBack({ w = 72, style, count }: { w?: number; style?: CSSProperties; count?: number }) {
  const h = Math.round(w * 1.42);
  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{
        width: w,
        height: h,
        borderRadius: Math.max(5, w * 0.11),
        background: `repeating-linear-gradient(45deg, ${PT.red} 0 ${w * 0.08}px, #a50d25 ${w * 0.08}px ${w * 0.16}px)`,
        border: `${Math.max(1.5, w * 0.035)}px solid ${PT.gold}`,
        boxShadow: "0 4px 10px rgba(0,0,0,.4)",
        ...style,
      }}
      aria-hidden
    >
      <div className="absolute inset-[14%] flex items-center justify-center rounded-full" style={{ background: `radial-gradient(circle, ${PT.gold}, ${PT.gold2})`, border: `2px solid ${PT.dark}` }}>
        <span className="font-extrabold" style={{ color: PT.dark, fontSize: w * 0.22 }}>
          {count !== undefined ? count : "🧨"}
        </span>
      </div>
    </div>
  );
}
