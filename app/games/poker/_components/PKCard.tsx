"use client";

/** Lá bài tây (mặt / lưng) vẽ bằng CSS — kích thước theo `w` (px) */
import { isRed, rankOf, RANK_LABEL, suitOf, SUIT_LABEL } from "../_lib/game";
import { PK } from "./theme";

export function CardFace({ card, w = 56, glow, dim, style }: { card: number; w?: number; glow?: boolean; dim?: boolean; style?: React.CSSProperties }) {
  const color = isRed(card) ? "#c8102e" : "#161616";
  const rank = RANK_LABEL[rankOf(card)];
  const suit = SUIT_LABEL[suitOf(card)];
  return (
    <span
      role="img"
      aria-label={`${rank}${suit}`}
      className="relative inline-block shrink-0 select-none rounded-[9%]"
      style={{
        width: w,
        height: Math.round(w * 1.42),
        background: "linear-gradient(160deg,#ffffff,#f3eee2)",
        border: "1px solid rgba(0,0,0,.25)",
        boxShadow: glow ? `0 0 0 2.5px ${PK.gold}, 0 0 16px ${PK.gold}` : "0 2px 6px rgba(0,0,0,.4)",
        filter: dim ? "brightness(.55) saturate(.6)" : undefined,
        color,
        ...style,
      }}
    >
      <span className="absolute left-[9%] top-[4%] flex flex-col items-center font-black leading-none" style={{ fontSize: w * 0.32 }}>
        {rank}
        <span style={{ fontSize: w * 0.28 }}>{suit}</span>
      </span>
      <span className="absolute bottom-[6%] right-[9%] font-black leading-none" style={{ fontSize: w * 0.5 }}>
        {suit}
      </span>
    </span>
  );
}

export function CardBack({ w = 36, style }: { w?: number; style?: React.CSSProperties }) {
  return (
    <span
      className="inline-block shrink-0 rounded-[9%]"
      style={{
        width: w,
        height: Math.round(w * 1.42),
        background: `repeating-linear-gradient(45deg, #8c1b24 0 4px, #6a1119 4px 8px)`,
        border: `2px solid ${PK.cream}`,
        boxShadow: `inset 0 0 0 2px ${PK.gold}, 0 2px 5px rgba(0,0,0,.45)`,
        ...style,
      }}
      aria-hidden
    />
  );
}

/** Chồng chip nhỏ kèm số */
export function ChipStack({ amount, label }: { amount: number; label?: string }) {
  const n = Math.min(5, Math.max(1, Math.round(Math.log10(Math.max(10, amount)))));
  const colors = ["#e8e8e8", "#d33", "#2a6fd6", "#1a1a1a", "#7a3fd6"];
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-black/55 py-0.5 pl-1 pr-2 text-[11px] font-extrabold text-white">
      <span className="relative inline-block h-4 w-4">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className="absolute left-0 h-4 w-4 rounded-full" style={{ top: -i * 2.5, background: colors[i % colors.length], border: "2px dashed rgba(255,255,255,.75)", boxShadow: "0 1px 2px rgba(0,0,0,.5)" }} />
        ))}
      </span>
      {label ?? amount.toLocaleString("vi-VN")}
    </span>
  );
}
