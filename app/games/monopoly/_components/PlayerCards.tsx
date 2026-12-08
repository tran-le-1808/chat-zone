"use client";

import React from "react";
import { useGame } from "../_context/GameContext";
import { useOptionalRoom } from "../_context/RoomContext";
import PlayerAvatar from "./PlayerAvatar";
import { SKILLS } from "../_lib/skills";
import MoneyDisplay from "./MoneyDisplay";
import MoneyPopups from "./MoneyPopups";
import { VoiceBadge } from "./VoiceControls";
import { useIsCompact } from "./ui/useScreen";
import { hud } from "./ui/hud";
import { Crown, Lock, WifiOff } from "lucide-react";

const DESKTOP_POSITIONS = [
  "top-4 left-4",
  "top-4 right-4",
  "bottom-4 left-4",
  "bottom-4 right-4",
];
// Điện thoại: tránh tai thỏ / thanh home (viewport-fit=cover)
const COMPACT_POSITIONS = [
  "top-[max(0.375rem,env(safe-area-inset-top))] left-[max(0.375rem,env(safe-area-inset-left))]",
  "top-[max(0.375rem,env(safe-area-inset-top))] right-[max(0.375rem,env(safe-area-inset-right))]",
  "bottom-[max(0.375rem,env(safe-area-inset-bottom))] left-[max(0.375rem,env(safe-area-inset-left))]",
  "bottom-[max(0.375rem,env(safe-area-inset-bottom))] right-[max(0.375rem,env(safe-area-inset-right))]",
];

/** Hiệu ứng cho thẻ người đang tới lượt: viền phát sáng nhịp nhàng + nhãn nhún nhảy */
function TurnKeyframes() {
  return (
    <style>{`
      /* Chỉ đổi opacity của lớp sáng (GPU tự ghép) — không vẽ lại box-shadow mỗi khung -> đỡ nóng máy */
      @keyframes turn-glow {
        0%, 100% { opacity: 0.35; }
        50% { opacity: 1; }
      }
      .turn-glow { box-shadow: 0 0 0 2px var(--turn-color); }
      .turn-glow::after {
        content: "";
        position: absolute;
        inset: -1px;
        border-radius: inherit;
        box-shadow: 0 0 0 1px var(--turn-color), 0 0 18px 3px var(--turn-color);
        pointer-events: none;
        animation: turn-glow 1.4s ease-in-out infinite;
        will-change: opacity;
      }
      @media (prefers-reduced-motion: reduce) {
        .turn-glow::after { animation: none; opacity: .7; }
      }
    `}</style>
  );
}

// Bàn 2D: thẻ nằm ở 4 góc vùng giữa bàn cờ
const BOARD_POSITIONS = [
  "top-1.5 left-1.5 md:top-3 md:left-3",
  "top-1.5 right-1.5 md:top-3 md:right-3",
  "bottom-1.5 left-1.5 md:bottom-3 md:left-3",
  "bottom-1.5 right-1.5 md:bottom-3 md:right-3",
];
const BOARD_ANCHORS_COMPACT = [
  "top-[66px] left-1.5 items-start",
  "top-[66px] right-1.5 items-end",
  "bottom-[66px] left-1.5 items-start",
  "bottom-[66px] right-1.5 items-end",
];
const BOARD_ANCHORS = [
  "top-[100px] left-3 items-start",
  "top-[100px] right-3 items-end",
  "bottom-[100px] left-3 items-start",
  "bottom-[100px] right-3 items-end",
];

export default function PlayerCards({
  placement = "screen",
}: {
  /** screen: 4 góc màn hình (bàn 3D) · board: 4 góc vùng giữa bàn cờ 2D */
  placement?: "screen" | "board";
} = {}) {
  const { players, activePlayerIndex, myPlayer, winner } = useGame();
  const roomCtx = useOptionalRoom();
  const isCompact = useIsCompact();
  const onBoard = placement === "board";
  const positions = onBoard
    ? BOARD_POSITIONS
    : isCompact
      ? COMPACT_POSITIONS
      : DESKTOP_POSITIONS;

  return (
    <>
      <TurnKeyframes />
      {/* Popup +$/−$ khi tiền thay đổi */}
      <MoneyPopups
        anchors={
          onBoard
            ? isCompact
              ? BOARD_ANCHORS_COMPACT
              : BOARD_ANCHORS
            : undefined
        }
      />
      {/* Thẻ người chơi ở 4 góc: nền trắng, chữ tối (đọc rõ trên bàn cờ sáng).
          Người đang tới lượt: viền + quầng sáng màu nhân vật và nhãn lượt ngay dưới tên. */}
      {players.map((p, idx) => {
        const isActive = activePlayerIndex === idx && !p.isBankrupt && !winner;
        const isMe = myPlayer?.id === p.id;
        const roomPlayer = roomCtx?.room?.players.find(
          (rp) => rp.userId === p.userId,
        );
        const isHost = !!p.userId && roomCtx?.room?.hostId === p.userId;
        const isOffline = !!roomCtx && !p.isBankrupt && !roomPlayer?.connected;
        const isRight = idx % 2 === 1;
        const avatarSize = isCompact ? 30 : 44;

        const stateClass = p.isBankrupt
          ? "opacity-55 grayscale"
          : isActive
            ? "turn-glow"
            : "";
        const activeStyle: React.CSSProperties | undefined = isActive
          ? ({ "--turn-color": p.color } as React.CSSProperties)
          : undefined;

        const status = p.isBankrupt ? (
          <span className="font-bold text-rose-600">Phá sản</span>
        ) : isActive ? (
          <span
            className="rounded-full px-1.5 py-px font-bold text-white"
            style={{ background: p.color }}
          >
            {isMe ? "Lượt của bạn" : "Đang đi"}
          </span>
        ) : p.inJail ? (
          <span className="inline-flex items-center gap-0.5 font-semibold text-rose-600">
            <Lock className="h-3 w-3" aria-hidden /> Trong tù
          </span>
        ) : isOffline ? (
          <span className="inline-flex items-center gap-0.5 font-semibold text-[#8a7758]">
            <WifiOff className="h-3 w-3" aria-hidden /> Mất kết nối
          </span>
        ) : null;

        return (
          <div
            key={p.id}
            className={`absolute ${positions[idx]} z-20 flex items-center rounded-2xl transition-opacity duration-300 ${hud.panel} ${stateClass} ${
              isRight ? "flex-row-reverse text-right" : ""
            } ${
              isCompact
                ? `${onBoard ? "max-w-[48%]" : "max-w-[44vw]"} gap-2 py-1.5 pl-1.5 pr-2.5 [&.flex-row-reverse]:pl-2.5 [&.flex-row-reverse]:pr-1.5`
                : "min-w-52 gap-3 px-3 py-2.5"
            }`}
            style={activeStyle}
          >
            <div className="relative shrink-0">
              <PlayerAvatar
                name={p.name}
                avatar={p.avatar}
                color={p.color}
                pawnType={p.type}
                size={avatarSize}
              />
              {roomCtx && !p.isBankrupt && (
                <span
                  className={`absolute -left-0.5 -top-0.5 rounded-full ring-2 ring-[#f4e8cc] ${
                    isCompact ? "h-2.5 w-2.5" : "h-3 w-3"
                  } ${isOffline ? "bg-slate-400" : "bg-emerald-500"}`}
                  title={isOffline ? "Mất kết nối" : "Online"}
                />
              )}
            </div>
            <div className="min-w-0 leading-tight">
              <div
                className={`flex items-center gap-1 font-semibold text-[#6b5a42] ${
                  isRight ? "flex-row-reverse" : ""
                } ${isCompact ? "max-w-24 text-[11px]" : "max-w-40 text-xs"}`}
              >
                <span
                  aria-hidden
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: p.color }}
                />
                <span
                  className={`truncate ${p.isBankrupt ? "line-through" : ""}`}
                >
                  {isMe ? "Bạn" : p.name}
                </span>
                {isHost && (
                  <Crown
                    className="h-3 w-3 shrink-0 text-amber-500"
                    aria-label="Chủ phòng"
                  />
                )}
                <VoiceBadge userId={p.userId} size="xs" />
              </div>
              <div
                className={`font-extrabold tabular-nums text-[#2b2118] ${
                  isCompact ? "text-[15px]" : "text-lg"
                } ${p.money < 0 ? "text-rose-600" : ""}`}
              >
                <MoneyDisplay money={p.money} plain />
              </div>
              {/* Kỹ năng đã chọn (lượt 0 / 10 / 20) + bùa hộ mệnh */}
              {(!!p.skills?.length || (p.shield ?? 0) > 0) && (
                <div
                  className={`mt-0.5 flex gap-0.5 ${isRight ? "justify-end" : ""} ${isCompact ? "text-[11px]" : "text-sm"}`}
                  aria-label={`Kỹ năng: ${(p.skills ?? []).map((id) => SKILLS[id].name).join(", ")}${(p.shield ?? 0) > 0 ? ` · Bùa hộ mệnh ×${p.shield}` : ""}`}
                >
                  {(p.shield ?? 0) > 0 && (
                    <span
                      title={`Bùa hộ mệnh ×${p.shield}: chặn ${p.shield} lần bị phá nhà`}
                      className="leading-none"
                    >
                      🔰{(p.shield ?? 0) > 1 ? `×${p.shield}` : ""}
                    </span>
                  )}
                  {(p.skills ?? []).map((id) => (
                    <span
                      key={id}
                      title={`${SKILLS[id].name}: ${SKILLS[id].desc}`}
                      className="leading-none"
                    >
                      {SKILLS[id].icon}
                    </span>
                  ))}
                </div>
              )}
              {status && (
                <div
                  className={`mt-0.5 whitespace-nowrap ${isCompact ? "text-[9px]" : "text-[11px]"}`}
                >
                  {status}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
