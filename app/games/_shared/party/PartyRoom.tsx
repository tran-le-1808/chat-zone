"use client";

/** PHÒNG GAME NHÓM dùng chung: kết nối / lỗi / phòng chờ (ghế, cài đặt, sẵn sàng) / bàn chơi (do từng game vẽ) */
import Link from "next/link";
import { useState, type ComponentType } from "react";
import { ArrowLeft, Check, Copy, Crown, MessageCircle, UserX } from "lucide-react";
import GameChat from "../../monopoly/_components/GameChat";
import VoiceControls, { VoiceBadge } from "../../monopoly/_components/VoiceControls";
import { useRoom } from "../../monopoly/_context/RoomContext";
import { VoiceProvider } from "../../monopoly/_context/VoiceContext";
import type { PartyGameConfig } from "./config";
import { partySound } from "./sound";
import { glass, partyFont, tile } from "./theme";
import type { PartyPublicRoom } from "./types";
import { Avatar, Display, Toggle } from "./ui";

function Shell({ cfg, children }: { cfg: PartyGameConfig; children: React.ReactNode }) {
  return (
    <div className={`${partyFont.className} flex min-h-dvh items-center justify-center p-4 text-white`} style={{ background: cfg.theme.bg }}>
      {children}
    </div>
  );
}

export default function PartyRoom({ cfg, Board }: { cfg: PartyGameConfig; Board: ComponentType<{ cfg: PartyGameConfig }> }) {
  const { room, uiStatus, error, gameSession } = useRoom();
  if (uiStatus === "connecting" || (!room && uiStatus !== "error"))
    return (
      <Shell cfg={cfg}>
        <div className="flex flex-col items-center gap-3" role="status">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/80 border-t-transparent" />
          <p className="text-sm font-semibold text-white/70">Đang vào phòng…</p>
        </div>
      </Shell>
    );
  if (uiStatus === "error" || !room)
    return (
      <Shell cfg={cfg}>
        <div className={`${glass} w-full max-w-sm space-y-4 p-6 text-center`}>
          <span className="text-5xl" aria-hidden>
            {cfg.emoji}
          </span>
          <h2 className="text-xl font-extrabold">Không thể vào phòng</h2>
          <p className="text-sm text-white/70">{error}</p>
          <Link href={cfg.path} className="flex min-h-11 items-center justify-center rounded-xl font-extrabold" style={{ background: cfg.theme.accent, color: cfg.theme.onAccent }}>
            Về sảnh {cfg.title}
          </Link>
        </div>
      </Shell>
    );
  return <VoiceProvider>{room.status === "lobby" ? <WaitingRoom cfg={cfg} /> : <Board key={gameSession} cfg={cfg} />}</VoiceProvider>;
}

const chatTrigger = ({ onClick, unread }: { onClick: () => void; unread: number }) => (
  <button type="button" onClick={onClick} aria-label="Mở chat" className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20">
    <MessageCircle className="h-4 w-4" />
    {unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ff4d4f] px-1 text-[9px] font-black text-white">{unread > 9 ? "9+" : unread}</span>}
  </button>
);

function WaitingRoom({ cfg }: { cfg: PartyGameConfig }) {
  const { room, me, isHost, myUserId, code, setReady, startGame, updateSettings, kickPlayer, leaveRoom } = useRoom();
  const [copied, setCopied] = useState(false);
  if (!room) return null;
  const r = room as unknown as PartyPublicRoom;
  const { theme, SettingsFields } = cfg;
  const players = r.players;
  const enough = players.length >= cfg.minPlayers;
  const canStart = isHost && enough && players.every((p) => p.userId === r.hostId || (p.ready && p.connected));
  const seats = Math.max(cfg.maxPlayers, players.length);

  return (
    <div className={`${partyFont.className} min-h-dvh p-4 text-white`} style={{ background: theme.bg }}>
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void leaveRoom()} className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 text-sm font-semibold hover:bg-white/20">
            <ArrowLeft className="h-4 w-4" /> Rời phòng
          </button>
          <h1 className="text-2xl sm:text-3xl">
            <Display>{cfg.title}</Display>
          </h1>
          <div className="ml-auto flex items-center gap-2">
            <VoiceControls variant="lobby" />
            <GameChat variant="modal" trigger={chatTrigger} />
          </div>
        </div>

        <div className={`${glass} space-y-5 p-4 sm:p-6`}>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(code).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
            className={`${tile} flex min-h-14 w-full items-center justify-between border-dashed px-4 py-3 transition hover:bg-white/10`}
            style={{ borderColor: `${theme.accent}80` }}
          >
            <span className="text-left text-xs font-semibold text-white/60">Mã phòng · bấm để sao chép, gửi cho bạn bè</span>
            <span className="flex items-center gap-2 font-mono text-2xl font-black tracking-[0.3em]" style={{ color: theme.accent }}>
              {code} {copied ? <Check className="h-5 w-5 text-emerald-400" /> : <Copy className="h-4 w-4 opacity-60" />}
            </span>
          </button>

          <div>
            <p className="mb-2 text-sm font-bold text-white/70">
              Người chơi {players.length}/{cfg.maxPlayers} {!enough && <span className="text-white/45">· cần ít nhất {cfg.minPlayers} người</span>}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Array.from({ length: seats }, (_, seat) => {
                const p = players.find((x) => x.seat === seat);
                return (
                  <div key={seat} className={`flex min-h-14 items-center gap-2 rounded-2xl px-2.5 py-2 ${p ? "bg-white/[0.08]" : "border border-dashed border-white/10"}`}>
                    {p ? (
                      <>
                        <Avatar name={p.name} index={seat} size={34} dim={!p.connected} />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1 truncate text-sm font-bold">
                            <span className="truncate">{p.name}</span>
                            {p.userId === r.hostId && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-label="Chủ phòng" />}
                            <VoiceBadge userId={p.userId} size="xs" />
                          </p>
                          <p className="truncate text-[11px] font-semibold text-white/55">
                            {p.userId === myUserId ? "Bạn" : !p.connected ? "mất kết nối" : p.userId === r.hostId ? "Chủ phòng" : p.ready ? "✅ Sẵn sàng" : "Chưa sẵn sàng"}
                          </p>
                        </div>
                        {isHost && p.userId !== myUserId && (
                          <button type="button" aria-label={`Mời ${p.name} ra`} title="Mời ra" onClick={() => void kickPlayer(p.userId)} className="flex h-8 w-8 items-center justify-center rounded-lg text-white/40 hover:bg-rose-500/20 hover:text-rose-300">
                            <UserX className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="pl-1 text-xs font-semibold text-white/30">Trống</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-sm font-bold text-white/70">Cài đặt {isHost ? "" : "(chủ phòng chỉnh)"}</p>
            <SettingsFields value={r.settings} onChange={(patch) => void updateSettings(patch)} disabled={!isHost} />
            <Toggle checked={!!r.settings.isPrivate} onChange={(v) => void updateSettings({ isPrivate: v })} disabled={!isHost} theme={theme}>
              Phòng riêng (không hiện trong danh sách)
            </Toggle>
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={() => {
                partySound.unlock();
                void startGame();
              }}
              className="flex min-h-13 w-full items-center justify-center rounded-2xl py-3 text-lg font-extrabold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`, color: theme.onAccent }}
            >
              {!enough ? `Cần ít nhất ${cfg.minPlayers} người` : canStart ? cfg.startLabel : "Chờ mọi người sẵn sàng"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                partySound.unlock();
                void setReady(!me?.ready);
              }}
              className="flex min-h-13 w-full items-center justify-center rounded-2xl py-3 text-lg font-extrabold transition hover:brightness-110"
              style={me?.ready ? { background: "rgba(255,255,255,.14)", color: "#fff" } : { background: theme.accent, color: theme.onAccent }}
            >
              {me?.ready ? "Huỷ sẵn sàng" : "Sẵn sàng"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
