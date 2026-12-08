"use client";

import React from "react";
import { useGame } from "../_context/GameContext";
import { useOptionalRoom } from "../_context/RoomContext";
import { useIsCompact } from "./ui/useScreen";
import { hud } from "./ui/hud";
import { TriangleAlert } from "lucide-react";
import { MAX_ROUNDS, currentRound } from "../_lib/rules";

const DICE_FACES = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

export default function TurnStatusBar() {
  const { players, lastRoll, isOnline } = useGame();
  const roomCtx = useOptionalRoom();
  const isCompact = useIsCompact();

  const round = currentRound(players);
  const lastRounds = round > MAX_ROUNDS - 3;
  const roundPill = (
    <div
      className={`whitespace-nowrap rounded-full font-bold tabular-nums ${hud.panel} ${
        isCompact ? "px-2.5 py-0.5 text-[11px]" : "px-3.5 py-1 text-xs"
      } ${lastRounds ? "text-[#a83a2e]" : "text-[#5a4a34]"}`}
      title={`Ván tối đa ${MAX_ROUNDS} vòng, hết vòng ai nhiều tiền nhất thắng`}
    >
      Vòng {round}/{MAX_ROUNDS}
      {lastRounds && " · sắp hết!"}
    </div>
  );

  if (!isOnline)
    return (
      <div className="pointer-events-none flex flex-col items-center">
        {roundPill}
      </div>
    );

  const roller = lastRoll
    ? players.find((p) => p.id === lastRoll.playerId)
    : null;

  const host = roomCtx?.host;
  const hostOffline = !!host && !host.connected;

  return (
    // Kết quả xúc xắc vừa đổ & cảnh báo chủ phòng mất kết nối (lượt hiện tại
    // được làm nổi bật ngay trên thẻ người chơi). GameBoard định vị bên phải.
    <div className="pointer-events-none flex min-w-0 flex-col items-center gap-1 md:gap-2">
      <style>{`
        @keyframes roll-badge {
          0% { transform: translateY(-8px) scale(.9); opacity: 0; }
          10% { transform: translateY(0) scale(1); opacity: 1; }
          85% { opacity: 1; }
          100% { opacity: 0; }
        }
        .roll-badge { animation: roll-badge 3.5s ease-out forwards; }
      `}</style>
      {roundPill}

      {lastRoll && roller && (
        <div
          key={lastRoll.seq}
          className={`roll-badge flex items-center gap-1 whitespace-nowrap rounded-full font-medium ${hud.panel} ${
            isCompact ? "px-2.5 py-1 text-[11px]" : "px-4 py-1.5 text-sm"
          }`}
        >
          <span
            aria-hidden
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: roller.color }}
          />
          <span className="max-w-28 truncate font-bold text-[#2b2118]">
            {roller.name}
          </span>{" "}
          đổ{" "}
          <span className={isCompact ? "text-sm" : "text-lg"}>
            {DICE_FACES[lastRoll.d1]} {DICE_FACES[lastRoll.d2]}
          </span>{" "}
          ={" "}
          <span className="font-black tabular-nums text-[#2b2118]">
            {lastRoll.d1 + lastRoll.d2}
          </span>
          {lastRoll.d1 === lastRoll.d2 && (
            <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-[0.9em] font-bold text-amber-700">
              Đôi!
            </span>
          )}
        </div>
      )}

      {hostOffline && (
        <div className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800 shadow-[0_8px_24px_-10px_rgba(40,28,8,0.45),0_0_0_1px_rgba(180,83,9,0.25)] md:text-xs">
          <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Chủ phòng mất kết nối — đang chuyển quyền điều khiển…
        </div>
      )}
    </div>
  );
}
