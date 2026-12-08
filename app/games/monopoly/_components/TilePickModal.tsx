"use client";

import { useState } from "react";
import { useGame } from "../_context/GameContext";
import { bankPrice } from "../_lib/skills";
import { levelName, levelOf, upgradeCost } from "../_lib/tileActions";
import {
  PARCHMENT,
  TOY_COLORS,
  ToyButton,
  ToyOverlay,
  ToyPanel,
} from "./ui/ToyUI";

/**
 * CHỌN Ô: phá 1 công trình của đối thủ (thẻ "Đòn phá hoại") hoặc nâng 1 ô đất của mình
 * thêm 1 cấp (đứng đúng ô Bắt đầu). Người tới lượt chọn; người khác thấy dải báo nhỏ.
 */
export default function TilePickModal() {
  const { tilePick, board, players, isOnline, myPlayer, handleTilePick } =
    useGame();
  const [sent, setSent] = useState<number | null>(null);
  if (!tilePick) return null;

  const player = players.find((p) => p.id === tilePick.playerId);
  const mine = !isOnline || myPlayer?.id === tilePick.playerId;
  const destroy = tilePick.mode === "destroy";

  if (!mine)
    return (
      <div
        className="pointer-events-none fixed left-1/2 top-14 z-[60] -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-bold shadow-lg"
        style={{
          background: PARCHMENT.paper,
          color: PARCHMENT.ink,
          border: `1px solid ${PARCHMENT.brassDark}`,
        }}
        role="status"
      >
        {destroy ? "💣" : "🏗️"} {player?.name ?? "Người chơi"}{" "}
        {destroy ? "đang chọn công trình để phá…" : "đang chọn ô để nâng cấp…"}
      </div>
    );

  const busy = sent === tilePick.id;
  const pick = (id: number | null) => {
    setSent(tilePick.id);
    handleTilePick(id);
  };
  const money = player?.money ?? 0;

  return (
    <ToyOverlay z={95}>
      <ToyPanel
        color={destroy ? "red" : "green"}
        icon={destroy ? "💣" : "🏗️"}
        title={destroy ? "Đòn phá hoại" : "Nâng cấp từ ô Bắt đầu"}
        subtitle={
          destroy
            ? "Chọn 1 công trình của đối thủ để hạ 1 cấp. Bùa hộ mệnh 🔰 của chủ đất sẽ chặn được."
            : "Chọn 1 ô đất của bạn để xây thêm 1 cấp (trả giá xây như thường)."
        }
        maxWidth={460}
      >
        <ul className="grid max-h-[46vh] gap-2 overflow-y-auto pr-0.5 text-left [@media(max-height:500px)]:max-h-[52vh] sm:grid-cols-2">
          {tilePick.options.map((id) => {
            const t = board[id];
            if (!t) return null;
            const owner = players.find((p) => p.id === t.ownerId);
            const level = levelOf(t);
            const cost = destroy ? 0 : bankPrice(player, upgradeCost(t));
            const poor = !destroy && money < cost;
            const shielded = destroy && (owner?.shield ?? 0) > 0;
            return (
              <li key={id}>
                <button
                  type="button"
                  disabled={busy || poor}
                  onClick={() => pick(id)}
                  className="flex min-h-[52px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition enabled:hover:brightness-95 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    background: "rgba(255,250,235,0.7)",
                    borderColor: "rgba(138,98,40,0.45)",
                    color: PARCHMENT.ink,
                  }}
                >
                  <span
                    aria-hidden
                    className="h-9 w-1.5 shrink-0 rounded-full"
                    style={{ background: t.color }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">
                      {t.name}
                    </span>
                    <span
                      className="flex items-center gap-1 text-xs"
                      style={{ color: PARCHMENT.inkSoft }}
                    >
                      {destroy && owner && (
                        <>
                          <span
                            aria-hidden
                            className="h-2 w-2 rounded-full"
                            style={{ background: owner.color }}
                          />
                          <span className="truncate">{owner.name}</span>
                          <span>·</span>
                        </>
                      )}
                      {levelName(level)} →{" "}
                      {levelName(destroy ? level - 1 : level + 1)}
                    </span>
                  </span>
                  {destroy ? (
                    shielded && (
                      <span
                        className="shrink-0 rounded-md px-1.5 py-0.5 text-xs font-bold"
                        style={{ background: TOY_COLORS.gold.soft }}
                        title="Chủ đất có bùa hộ mệnh"
                      >
                        🔰
                      </span>
                    )
                  ) : (
                    <span
                      className="shrink-0 rounded-md px-2 py-0.5 text-xs font-bold tabular-nums"
                      style={{
                        background: poor
                          ? TOY_COLORS.red.soft
                          : TOY_COLORS.green.soft,
                        color: poor
                          ? TOY_COLORS.red.text
                          : TOY_COLORS.green.text,
                      }}
                    >
                      ${cost.toLocaleString("vi-VN")}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-3">
          <ToyButton color="gray" disabled={busy} onClick={() => pick(null)}>
            <span className="mx-auto">Bỏ qua</span>
          </ToyButton>
        </div>
      </ToyPanel>
    </ToyOverlay>
  );
}
