"use client";

/** Phòng Lô Tô online: kết nối / lỗi / phòng chờ (thêm máy) / ván bài */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Bot, Check, Copy, Crown, MessageCircle, Plus, UserX } from "lucide-react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit } from "@/lib/monopolySocket";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import GameChat from "../../../monopoly/_components/GameChat";
import { useRoom } from "../../../monopoly/_context/RoomContext";
import { LT_BOT_LEVELS, LT_SPEEDS, type LTBotLevel, type LTSpeed } from "../../_lib/game";
import LTTable from "../LTTable";
import { ltAudio } from "../../_lib/audio";
import AudioControls from "../AudioControls";
import { CARD_BG, font as display, LT as PT, PAGE_BG } from "../theme";
import { BET_OPTIONS, LT_MAX_ROOM as PT_MAX_PLAYERS, type LTRoomSettings as PTRoomSettings, type LTSnapshot as PTSnapshot } from "./types";

function Loading({ text }: { text: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-white" style={PAGE_BG}>
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#ffcf3f] border-t-transparent" />
      <p className="text-sm opacity-70">{text}</p>
    </div>
  );
}

const chatTrigger = ({ onClick, unread }: { onClick: () => void; unread: number }) => (
  <button type="button" onClick={onClick} aria-label="Mở chat" className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#ffcf3f]/40 bg-white/10 text-[#ffcf3f] hover:bg-white/15">
    <MessageCircle className="h-4 w-4" />
    {unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e23b3b] px-1 text-[9px] font-black text-white">{unread > 9 ? "9+" : unread}</span>}
  </button>
);

export default function LotoRoomScreen() {
  const { room, uiStatus, error } = useRoom();
  if (uiStatus === "connecting" || (!room && uiStatus !== "error")) return <Loading text="Đang vào phòng…" />;
  if (uiStatus === "error" || !room)
    return (
      <div className="flex min-h-dvh items-center justify-center p-4" style={PAGE_BG}>
        <div className="w-full max-w-sm space-y-4 rounded-3xl p-6 text-center" style={{ ...CARD_BG, color: PT.ink }}>
          <h2 className="text-xl font-black">Không thể vào phòng</h2>
          <p className="text-sm">{error}</p>
          <Link href="/games/loto" className="block rounded-xl px-4 py-2.5 font-bold text-white" style={{ background: PT.red }}>
            Về sảnh Lô Tô
          </Link>
        </div>
      </div>
    );
  return room.status === "lobby" ? <WaitingRoom /> : <OnlineGame />;
}

function WaitingRoom() {
  const { room, me, isHost, myUserId, code, setReady, startGame, updateSettings, kickPlayer, leaveRoom } = useRoom();
  const [copied, setCopied] = useState(false);
  if (!room) return null;
  const st = room.settings as unknown as PTRoomSettings;
  const players = room.players as unknown as { userId: string; name: string; seat: number; ready: boolean; connected: boolean; botLevel?: string | null }[];
  const humansReady = players.every((p) => p.botLevel || p.userId === room.hostId || (p.ready && p.connected));
  const canStart = isHost && players.length >= 2 && humansReady;
  const addBot = async (level: LTBotLevel) => {
    const r = await monoEmit("lt:bot:add", { level });
    if (!r.ok) toast.error(r.error ?? "Không thêm được máy");
  };
  return (
    <div className={`${display.className} min-h-dvh p-4 text-white`} style={PAGE_BG}>
      <div className="mx-auto max-w-lg space-y-4">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void leaveRoom()} className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold">
            <ArrowLeft className="h-4 w-4" /> Rời phòng
          </button>
          <h1 className="text-lg font-black">Phòng Lô Tô</h1>
          <div className="ml-auto">
            <GameChat variant="modal" trigger={chatTrigger} />
          </div>
        </div>
        <div className="space-y-4 rounded-3xl p-4 sm:p-5" style={{ ...CARD_BG, color: PT.ink }}>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(code).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
            className="flex w-full items-center justify-between rounded-2xl px-4 py-3"
            style={{ background: "#fff", border: `1.5px dashed ${PT.gold2}` }}
          >
            <span className="text-xs font-semibold" style={{ color: PT.inkSoft }}>
              Mã phòng (gửi cho bạn bè)
            </span>
            <span className="flex items-center gap-2 font-mono text-xl font-black tracking-[0.3em]" style={{ color: PT.red }}>
              {code} {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4 opacity-60" />}
            </span>
          </button>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {Array.from({ length: PT_MAX_PLAYERS }, (_, seat) => seat).map((seat) => {
              const p = players.find((x) => x.seat === seat);
              return (
                <div key={seat} className="flex min-h-[60px] items-center gap-2 rounded-2xl px-3 py-2" style={{ background: p ? "#fff" : "rgba(0,0,0,.04)", border: `1.5px ${p ? "solid" : "dashed"} ${p ? PT.gold : "rgba(0,0,0,.2)"}` }}>
                  {p ? (
                    <>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-black text-white" style={{ background: p.botLevel ? "#4b5563" : PT.red }}>
                        {p.botLevel ? <Bot className="h-4 w-4" /> : p.name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 truncate text-sm font-black">
                          {p.name}
                          {p.userId === room.hostId && <Crown className="h-3.5 w-3.5 shrink-0" style={{ color: PT.gold2 }} />}
                        </p>
                        <p className="text-[11px] font-semibold" style={{ color: PT.inkSoft }}>
                          {p.botLevel ? `Máy · ${LT_BOT_LEVELS[p.botLevel as LTBotLevel] ?? ""}` : p.userId === myUserId ? "Bạn" : !p.connected ? "mất kết nối" : p.userId === room.hostId ? "Chủ phòng" : p.ready ? "✅ Sẵn sàng" : "Chưa sẵn sàng"}
                        </p>
                      </div>
                      {isHost && p.userId !== myUserId && (
                        <button type="button" title="Mời ra" onClick={() => void kickPlayer(p.userId)} className="rounded-lg p-1 opacity-50 hover:bg-rose-100 hover:text-rose-700 hover:opacity-100">
                          <UserX className="h-4 w-4" />
                        </button>
                      )}
                    </>
                  ) : isHost ? (
                    <div className="flex w-full flex-wrap items-center gap-1">
                      <span className="mr-auto text-xs font-semibold opacity-60">Ghế trống</span>
                      {(Object.keys(LT_BOT_LEVELS) as LTBotLevel[]).map((l) => (
                        <button key={l} type="button" onClick={() => void addBot(l)} className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1 text-[11px] font-bold text-white" style={{ background: "#4b5563" }}>
                          <Plus className="h-3 w-3" /> {LT_BOT_LEVELS[l]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs font-semibold opacity-60">Đang chờ người chơi…</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-3">
            <p className="text-sm font-black" style={{ color: PT.red }}>
              Cài đặt chiếu {isHost ? "" : "(chủ phòng chỉnh)"}
            </p>
            {(
              [
                ["Tốc độ rao", (Object.keys(LT_SPEEDS) as LTSpeed[]).map((k) => [k, LT_SPEEDS[k].label] as const), st.speed, (x: string) => ({ speed: x as LTSpeed })],
                ["Số tờ mỗi người", [1, 2, 3].map((k) => [k, `${k} tờ`] as const), st.tickets, (x: string | number) => ({ tickets: Number(x) })],
                ["Cược mỗi tờ", BET_OPTIONS.map((k) => [k, `${k} xu`] as const), st.bet, (x: string | number) => ({ bet: Number(x) })],
              ] as const
            ).map(([label, opts, cur, patch]) => (
              <div key={label}>
                <p className="mb-1 text-xs font-semibold" style={{ color: PT.inkSoft }}>
                  {label}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {opts.map(([k, text]) => {
                    const on = cur === k;
                    return (
                      <button key={String(k)} type="button" disabled={!isHost} onClick={() => void updateSettings(patch(k as never) as Record<string, unknown>)} className="rounded-xl py-2 text-sm font-black disabled:cursor-default" style={{ background: on ? PT.red : "#fff", color: on ? "#fff" : PT.ink, border: `1.5px solid ${on ? "#8a0f0f" : "rgba(0,0,0,.15)"}` }}>
                        {text}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <p className="text-xs" style={{ color: PT.inkSoft }}>
              Người rời giữa ván sẽ có máy dò thay. Máy trong phòng tự kinh khi đủ hàng.
            </p>
          </div>

          {isHost ? (
            <button type="button" disabled={!canStart} onClick={() => void startGame()} className="w-full rounded-xl py-3 text-lg font-black text-white disabled:opacity-50" style={{ background: `linear-gradient(180deg, #ff4d4d, #b31414)`, boxShadow: `inset 0 0 0 2px ${PT.gold}` }}>
              {players.length < 2 ? "Cần ít nhất 2 người (thêm máy)" : canStart ? "Chia bài" : "Chờ mọi người sẵn sàng"}
            </button>
          ) : (
            <button type="button" onClick={() => void setReady(!me?.ready)} className="w-full rounded-xl py-3 text-lg font-black text-white" style={{ background: `linear-gradient(180deg, #ff4d4d, #b31414)`, boxShadow: `inset 0 0 0 2px ${PT.gold}` }}>
              {me?.ready ? "Huỷ sẵn sàng" : "Sẵn sàng"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function OnlineGame() {
  const { room, initialSnapshot, isHost, resetToLobby, leaveRoom, code } = useRoom();
  const [snap, setSnap] = useState<PTSnapshot | null>(initialSnapshot as PTSnapshot | null);
  const [offset, setOffset] = useState(0);

  const apply = useCallback((s: PTSnapshot | null) => {
    if (!s) return;
    setOffset(s.serverNow - Date.now());
    setSnap((cur) => (cur && cur.games === s.games && s.seq < cur.seq ? cur : s));
  }, []);

  useEffect(() => {
    ltAudio.unlock();
    ltAudio.startMusic();
    return () => {
      ltAudio.stopMusic();
      ltAudio.stopVoice();
    };
  }, []);

  useEffect(() => {
    const onState = (s: PTSnapshot | null) => apply(s);
    socket.on("lt:state", onState);
    const sync = () => void monoEmit<PTSnapshot | null>("lt:sync").then((r) => r.ok && apply(r.data ?? null));
    sync();
    const onReconnect = () => setTimeout(sync, 800);
    socket.on("connect", onReconnect);
    return () => {
      socket.off("lt:state", onState);
      socket.off("connect", onReconnect);
    };
  }, [apply]);

  if (!snap || !room) return <Loading text="Đang dọn chiếu…" />;
  const st = room.settings as unknown as PTRoomSettings;
  const over = snap.phase === "over";

  const act = async (ev: string, body: Record<string, unknown> = {}) => {
    const r = await monoEmit<PTSnapshot | null>(ev, { ...body, seq: snap.seq });
    if (!r.ok) {
      toast.error(r.error ?? "Không thực hiện được");
      if (r.data) apply(r.data);
    }
    return r.ok;
  };
  const leave = async () => {
    if (!over && !(await confirmDialog({ title: "Rời bàn giữa ván?", message: "Máy sẽ dò và kinh thay bạn cho hết ván này.", confirmText: "Rời bàn", cancelText: "Ở lại", tone: "danger" }))) return;
    void leaveRoom();
  };

  return (
    <LTTable
      view={{
        ...snap,
        nextCallAt: snap.nextCallAt === null ? null : snap.nextCallAt - offset,
        closeAt: snap.closeAt === null ? null : snap.closeAt - offset,
      }}
      onKinh={() => act("lt:kinh")}
      onNext={() => void act("lt:next")}
      nextLabel="Chia ván mới"
      resultExtra={
        isHost && !st.quick ? (
          <button type="button" onClick={() => void resetToLobby()} className="rounded-xl border border-black/15 px-4 py-3 text-sm font-bold">
            Về phòng chờ
          </button>
        ) : undefined
      }
      header={
        <header className="flex items-center gap-2 px-3 py-2" style={{ background: `linear-gradient(90deg, ${PT.dark}, ${PT.bg})`, borderBottom: `1px solid ${PT.gold}55` }}>
          <button type="button" onClick={() => void leave()} className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold">
            <ArrowLeft className="h-4 w-4" /> Rời
          </button>
          <span className="text-sm font-black">Lô Tô · ván {snap.games}</span>
          <span className="font-mono text-xs tracking-widest text-[#ffcf3f]">{code}</span>
          <span className="ml-auto" />
          <AudioControls />
          <GameChat variant="modal" trigger={chatTrigger} />
        </header>
      }
    />
  );
}
