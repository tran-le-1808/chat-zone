"use client";

import React from "react";
import { Player } from "@/types/game.types";
import PlayerAvatar from "./PlayerAvatar";

interface WinnerModalProps {
  winner: Player;
  /** Kết thúc vì hết số vòng (còn nhiều người) -> hiện bảng xếp hạng */
  ranking?: Player[];
  rounds?: number;
  /** Bấm nút chơi lại. Không truyền = tải lại trang */
  onRestart?: () => void;
  restartLabel?: string;
  /** false = chỉ hiện thông báo chờ (người chơi không phải chủ phòng) */
  canRestart?: boolean;
  waitingText?: string;
  onLeave?: () => void;
}

export default function WinnerModal({
  winner,
  ranking,
  rounds,
  onRestart,
  restartLabel = "🔄 Chơi Trận Mới",
  canRestart = true,
  waitingText = "Đang chờ chủ phòng bắt đầu ván mới...",
  onLeave,
}: WinnerModalProps) {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-fade-in">
      <div className="relative w-full max-w-md rounded-2xl border border-[#b8925a] bg-[#f4e8cc] p-8 text-center text-[#2b2118] shadow-[inset_0_0_0_4px_#f4e8cc,inset_0_0_0_5px_rgba(138,98,40,0.45),0_30px_60px_-20px_rgba(10,6,2,0.8)] space-y-5 [@media(max-height:500px)]:space-y-3 [@media(max-height:500px)]:p-4">
        <div className="text-7xl animate-bounce [@media(max-height:500px)]:text-4xl">
          🏆
        </div>

        <div className="flex flex-col items-center gap-3">
          <PlayerAvatar
            name={winner.name}
            avatar={winner.avatar}
            color={winner.color}
            pawnType={winner.type}
            size={72}
          />
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-[#c9952e]/20 border border-[#8a6216]/50 text-[#5a3f0a] text-xs font-bold tracking-wider uppercase mb-2">
              Quán Quân Cờ Tỷ Phú
            </span>
            <h2 className="text-3xl font-black text-[#8a6216]">
              {winner.name}
            </h2>
          </div>
        </div>

        {ranking && ranking.length > 1 ? (
          <>
            <p className="text-[#5a4a34] text-sm leading-relaxed">
              Hết {rounds ?? 30} vòng! Người nhiều tiền nhất giành chiến thắng.
            </p>
            <ol className="space-y-1.5 text-left">
              {ranking.map((p, i) => (
                <li
                  key={p.id}
                  className={`flex items-center gap-2 rounded-xl px-3 py-1.5 ${
                    i === 0
                      ? "bg-[#c9952e]/25 font-black"
                      : "bg-[#8a6224]/10 font-semibold"
                  }`}
                >
                  <span className="w-6 text-center">
                    {["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`}
                  </span>
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: p.color }}
                  />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="tabular-nums text-[#2f5428]">
                    ${p.money.toLocaleString("vi-VN")}
                  </span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <p className="text-[#5a4a34] text-sm leading-relaxed">
              Tất cả đối thủ đã phá sản! Nhà tài phiệt duy nhất còn trụ lại bàn
              cờ với tài sản tích lũy:
            </p>

            <div className="text-4xl font-black text-[#2f5428] tracking-tight">
              ${winner.money.toLocaleString()}
            </div>
          </>
        )}

        {canRestart ? (
          <button
            onClick={() => {
              if (onRestart) onRestart();
              else window.location.reload();
            }}
            className="w-full py-3.5 bg-gradient-to-b from-[#c9952e] to-[#8a6216] hover:brightness-110 text-[#fff8e8] font-black rounded-xl border border-[#3a2408]/60 shadow-[0_6px_14px_-6px_rgba(20,10,2,0.7)] transition-transform active:scale-95"
          >
            {restartLabel}
          </button>
        ) : (
          <div className="w-full rounded-xl border border-[#8a6224]/30 bg-[#8a6224]/10 py-3 text-sm text-[#5a4a34] animate-pulse">
            {waitingText}
          </div>
        )}

        {onLeave && (
          <button
            onClick={onLeave}
            className="w-full py-2.5 rounded-xl border border-[#8a6224]/40 bg-[#ead9b0] hover:bg-[#dcc89c] text-[#3b2e20] text-sm font-bold transition"
          >
            🚪 Rời phòng
          </button>
        )}
      </div>
    </div>
  );
}
