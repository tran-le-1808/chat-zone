"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useGame } from "../_context/GameContext";
import {
  PAPER_BG,
  PARCHMENT,
  ParchmentRule,
  TOY_COLORS,
  ToyButton,
  ToyOverlay,
  toyFont,
  toyTitleFont,
} from "./ui/ToyUI";
import { useIsPhoneLandscape } from "./ui/useScreen";

/** Biểu tượng riêng cho thẻ hành động */
const EFFECT_ICON: Partial<Record<string, string>> = {
  DESTROY_HOUSE: "💣",
  PROTECT: "🔰",
  HOST_FESTIVAL: "🎉",
  TELEPORT: "✨",
};

/** Thời lượng hoạt cảnh rút thẻ (xáo → nhấc → lật) */
const DRAW_MS = 1150;

const reduceQuery = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(reduceQuery);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(reduceQuery).matches,
    () => false,
  );
}

/** Mặt lưng lá bài: nền màu bộ bài, viền đồng thau, biểu tượng giữa */
function CardBack({ chance }: { chance: boolean }) {
  const c = TOY_COLORS[chance ? "orange" : "purple"];
  return (
    <div
      className="absolute inset-0 flex items-center justify-center rounded-xl"
      style={{
        background: `repeating-linear-gradient(45deg, ${c.main} 0 6px, ${c.dark} 6px 12px)`,
        boxShadow: `inset 0 0 0 4px ${PARCHMENT.brass}, inset 0 0 0 6px ${PARCHMENT.brassDark}, 0 10px 24px -10px rgba(10,6,2,0.8)`,
      }}
    >
      <span
        className={`${toyTitleFont.className} flex h-14 w-14 items-center justify-center rounded-full text-3xl font-black`}
        style={{
          background: `radial-gradient(circle at 35% 30%, #f3dc9a, ${PARCHMENT.brass} 50%, ${PARCHMENT.brassDark})`,
          color: c.dark,
          boxShadow: `0 0 0 2px ${PARCHMENT.brassDark}`,
        }}
      >
        {chance ? "?" : "✦"}
      </span>
    </div>
  );
}

/**
 * Thẻ Cơ hội / Khí vận: hoạt cảnh ≈1,1 s — bộ bài xáo, lá trên cùng nhấc lên rồi lật ra mặt
 * giấy da. Máy bật "giảm chuyển động" thì hiện ngay mặt thẻ.
 */
export default function CardModal() {
  const { drawnCard, setDrawnCard } = useGame();
  const isLandscape = useIsPhoneLandscape();
  const reduce = useReducedMotion();
  // Lá bài nào đã lật xong (so theo object thẻ vừa rút)
  const [revealed, setRevealed] = useState<typeof drawnCard>(null);
  useEffect(() => {
    if (!drawnCard || reduce) return;
    const t = setTimeout(() => setRevealed(drawnCard), DRAW_MS);
    return () => clearTimeout(t);
  }, [drawnCard, reduce]);

  if (!drawnCard) return null;

  const isChance = drawnCard.deck === "CHANCE";
  const color = isChance ? "orange" : "purple";
  const c = TOY_COLORS[color];
  const isGain = drawnCard.effect === "ADD_MONEY";
  const showFace = reduce || revealed === drawnCard;

  if (!showFace)
    return (
      <ToyOverlay z={120}>
        <style>{`
          @keyframes card-shuffle-a { 0%,100% { transform: translateX(0) rotate(-4deg) } 25% { transform: translateX(-46px) rotate(-12deg) } 50% { transform: translateX(0) rotate(-4deg) } }
          @keyframes card-shuffle-b { 0%,100% { transform: translateX(0) rotate(3deg) } 25% { transform: translateX(46px) rotate(11deg) } 50% { transform: translateX(0) rotate(3deg) } }
          @keyframes card-lift {
            0%, 45% { transform: translateY(0) rotateY(0) scale(1) }
            70% { transform: translateY(-36px) rotateY(0) scale(1.08) }
            100% { transform: translateY(-36px) rotateY(90deg) scale(1.15) }
          }
        `}</style>
        <div
          className="relative h-56 w-40"
          aria-label="Đang rút thẻ"
          role="status"
        >
          <div
            className="absolute inset-0"
            style={{ animation: "card-shuffle-a .55s ease-in-out 2" }}
          >
            <CardBack chance={isChance} />
          </div>
          <div
            className="absolute inset-0"
            style={{ animation: "card-shuffle-b .55s ease-in-out 2" }}
          >
            <CardBack chance={isChance} />
          </div>
          <div
            className="absolute inset-0"
            style={{
              animation: `card-lift ${DRAW_MS}ms cubic-bezier(.3,.7,.3,1) both`,
              perspective: 800,
            }}
          >
            <CardBack chance={isChance} />
          </div>
        </div>
      </ToyOverlay>
    );

  return (
    <ToyOverlay z={120}>
      <div
        className={`${toyFont.className} toy-card-flip relative w-full rounded-xl ${
          isLandscape ? "max-w-[600px] p-2" : "max-w-[340px] p-2.5"
        }`}
        style={{
          background: `linear-gradient(160deg, ${c.main} 0%, ${c.dark} 100%)`,
          boxShadow: `inset 0 0 0 3px ${PARCHMENT.brass}, 0 26px 50px -12px rgba(10,6,2,0.8)`,
        }}
      >
        <div
          className={`relative rounded-lg text-center ${
            // Điện thoại ngang: 2 cột (nhãn + biểu tượng | nội dung) cho modal rộng, thấp
            isLandscape ? "flex items-center gap-4 px-4 py-4" : "px-5 pb-5 pt-5"
          }`}
          style={{
            background: PAPER_BG,
            color: PARCHMENT.ink,
            boxShadow: `inset 0 0 0 1px ${PARCHMENT.edge}, inset 0 0 0 5px ${PARCHMENT.paper}, inset 0 0 0 6px rgba(138,98,40,0.45)`,
          }}
        >
          {/* Hoa văn góc */}
          {(
            [
              "left-2 top-2",
              "right-2 top-2 rotate-90",
              "right-2 bottom-2 rotate-180",
              "left-2 bottom-2 -rotate-90",
            ] as const
          ).map((pos) => (
            <span
              key={pos}
              aria-hidden
              className={`pointer-events-none absolute ${pos} h-4 w-4`}
              style={{
                borderTop: `2px solid ${PARCHMENT.brassDark}`,
                borderLeft: `2px solid ${PARCHMENT.brassDark}`,
              }}
            />
          ))}
          <div
            className={
              isLandscape ? "flex w-40 shrink-0 flex-col items-center" : ""
            }
          >
            <div
              className={`${toyTitleFont.className} mx-auto inline-block text-xs font-bold uppercase tracking-[0.3em]`}
              style={{ color: c.dark }}
            >
              {isChance ? "Thẻ Cơ hội" : "Thẻ Khí vận"}
            </div>
            <div
              className="mx-auto mt-3 flex h-20 w-20 items-center justify-center rounded-full text-4xl"
              style={{
                background: `radial-gradient(circle at 35% 30%, #f3dc9a 0%, ${PARCHMENT.brass} 50%, ${PARCHMENT.brassDark} 100%)`,
                boxShadow: `0 0 0 3px ${c.main}, 0 0 0 5px ${PARCHMENT.brassDark}, 0 8px 18px -8px rgba(10,6,2,0.7)`,
              }}
            >
              {EFFECT_ICON[drawnCard.effect] ?? (isChance ? "🎁" : "🔮")}
            </div>
          </div>

          <div className={isLandscape ? "min-w-0 flex-1" : ""}>
            <h2
              className={`${toyTitleFont.className} font-extrabold leading-tight ${isLandscape ? "text-xl" : "mt-3 text-2xl"}`}
              style={{ color: c.text }}
            >
              {drawnCard.title}
            </h2>
            {!isLandscape && <ParchmentRule />}
            <p
              className={`text-[15px] leading-6 ${isLandscape ? "mt-2" : ""}`}
              style={{ color: PARCHMENT.inkSoft }}
            >
              {drawnCard.description}
            </p>

            {drawnCard.value !== undefined && (
              <div
                className={`${toyTitleFont.className} mx-auto inline-flex -rotate-3 items-center gap-2 rounded-md px-4 font-black ${
                  isLandscape ? "mt-3 py-1 text-2xl" : "mt-4 py-1.5 text-3xl"
                }`}
                style={{
                  color: isGain ? TOY_COLORS.green.dark : TOY_COLORS.red.dark,
                  border: `3px double ${isGain ? TOY_COLORS.green.main : TOY_COLORS.red.main}`,
                  background: isGain
                    ? "rgba(79,127,69,0.08)"
                    : "rgba(168,58,46,0.08)",
                }}
              >
                {isGain ? "+" : "−"}${drawnCard.value.toLocaleString("vi-VN")}
              </div>
            )}

            <div className={isLandscape ? "mt-3" : "mt-5"}>
              <ToyButton
                color={color}
                size={isLandscape ? "md" : "lg"}
                onClick={() => setDrawnCard(null)}
              >
                <span className="mx-auto">Đóng thẻ</span>
              </ToyButton>
            </div>
          </div>
        </div>
      </div>
    </ToyOverlay>
  );
}
