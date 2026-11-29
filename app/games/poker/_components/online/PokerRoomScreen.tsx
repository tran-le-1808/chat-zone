"use client";

/** Phòng Poker online: kết nối / lỗi / phòng chờ (thêm máy) / ván bài */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Bot, Check, Copy, Crown, MessageCircle, Plus, UserX } from "lucide-react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit } from "@/lib/monopolySocket";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import GameChat from "../../../monopoly/_components/GameChat";
import { useRoom } from "../../../monopoly/_context/RoomContext";
import { PK_BOT_LEVELS as LT_BOT_LEVELS, type PKBotLevel as LTBotLevel } from "../../_lib/bot";
import PKTable from "../PKTable";
import { pkSound } from "../../_lib/sound";
import { chips } from "../theme";
import SoundToggle from "../SoundToggle";
import { CARD_BG, font as display, PK as PT, PAGE_BG } from "../theme";
import { BLIND_LEVELS, BUYIN_OPTIONS, PK_MAX_ROOM as PT_MAX_PLAYERS, TURN_OPTIONS, type PKRoomSettings as PTRoomSettings, type PKSnapshot as PTSnapshot } from "./types";
import type { PKAction } from "../../_lib/game";

function Loading({ text }: { text: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-white" style={PAGE_BG}>
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#f2c14e] border-t-transparent" />
      <p className="text-sm opacity-70">{text}</p>
    </div>
  );
}

const chatTrigger = ({ onClick, unread }: { onClick: () => void; unread: number }) => (
  <button type="button" onClick={onClick} aria-label="Mở chat" className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#f2c14e]/40 bg-white/10 text-[#f2c14e] hover:bg-white/15">
    <MessageCircle className="h-4 w-4" />
    {unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#11663f] px-1 text-[9px] font-black text-white">{unread > 9 ? "9+" : unread}</span>}
  </button>
);

export default function PokerRoomScreen() {
  const { room, uiStatus, error } = useRoom();
  if (uiStatus === "connecting" || (!room && uiStatus !== "error")) return <Loading text="Đang vào phòng…" />;
  if (uiStatus === "error" || !room)
    return (
      <div className="flex min-h-dvh items-center justify-center p-4" style={PAGE_BG}>
        <div className="w-full max-w-sm space-y-4 rounded-3xl p-6 text-center" style={{ ...CARD_BG, color: PT.ink }}>
          <h2 className="text-xl font-black">Không thể vào phòng</h2>
          <p className="text-sm">{error}</p>
          <Link href="/games/poker" className="block rounded-xl px-4 py-2.5 font-bold text-white" style={{ background: PT.red }}>
            Về sảnh Poker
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
    const r = await monoEmit("pk:bot:add", { level });
    if (!r.ok) toast.error(r.error ?? "Không thêm được máy");
  };
  return (
    <div className={`${display.className} min-h-dvh p-4 text-white`} style={PAGE_BG}>
      <div className="mx-auto max-w-lg space-y-4">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void leaveRoom()} className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold">
            <ArrowLeft className="h-4 w-4" /> Rời phòng
          </button>
          <h1 className="text-lg font-black">Phòng Poker</h1>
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
              Cài đặt bàn {isHost ? "" : "(chủ phòng chỉnh)"}
            </p>
            {(
              [
                ["Thời gian mỗi lượt", TURN_OPTIONS.map((k) => [k, `${k} giây`] as const), st.turnSeconds, (x: string | number) => ({ turnSeconds: Number(x) })],
                ["Mức mù", BLIND_LEVELS.map((b, i) => [i, `${b.sb}/${b.bb}`] as const), st.blinds, (x: string | number) => ({ blinds: Number(x) })],
                ["Chip mua vào", BUYIN_OPTIONS.map((k) => [k, chips(k)] as const), st.buyIn, (x: string | number) => ({ buyIn: Number(x) })],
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
              Hết giờ: tự Xem (nếu được) hoặc Bỏ bài. Hết chip thì tự mua thêm. Người rời giữa chừng sẽ có máy chơi thay.
            </p>
          </div>

          {isHost ? (
            <button type="button" disabled={!canStart} onClick={() => void startGame()} className="w-full rounded-xl py-3 text-lg font-black text-white disabled:opacity-50" style={{ background: `linear-gradient(180deg, ${PT.felt}, ${PT.feltDark})`, boxShadow: `inset 0 0 0 2px ${PT.gold}` }}>
              {players.length < 2 ? "Cần ít nhất 2 người (thêm máy)" : canStart ? "Chia bài" : "Chờ mọi người sẵn sàng"}
            </button>
          ) : (
            <button type="button" onClick={() => void setReady(!me?.ready)} className="w-full rounded-xl py-3 text-lg font-black text-white" style={{ background: `linear-gradient(180deg, ${PT.felt}, ${PT.feltDark})`, boxShadow: `inset 0 0 0 2px ${PT.gold}` }}>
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
    setSnap((cur) => (cur && cur.handNo === s.handNo && s.seq < cur.seq ? cur : s));
  }, []);

  useEffect(() => {
    pkSound.unlock();
  }, []);

  useEffect(() => {
    const onState = (s: PTSnapshot | null) => apply(s);
    socket.on("pk:state", onState);
    const sync = () => void monoEmit<PTSnapshot | null>("pk:sync").then((r) => r.ok && apply(r.data ?? null));
    sync();
    const onReconnect = () => setTimeout(sync, 800);
    socket.on("connect", onReconnect);
    return () => {
      socket.off("pk:state", onState);
      socket.off("connect", onReconnect);
    };
  }, [apply]);

  if (!snap || !room) return <Loading text="Đang chia bài…" />;
  const st = room.settings as unknown as PTRoomSettings;
  const over = snap.done;

  const act = async (ev: string, body: Record<string, unknown> = {}) => {
    const r = await monoEmit<PTSnapshot | null>(ev, { ...body, seq: snap.seq });
    if (!r.ok) {
      toast.error(r.error ?? "Không thực hiện được");
      if (r.data) apply(r.data);
    }
    return r.ok;
  };
  const leave = async () => {
    if (!over && !(await confirmDialog({ title: "Rời bàn giữa ván?", message: "Bạn sẽ bỏ bài ván này và rời bàn.", confirmText: "Rời bàn", cancelText: "Ở lại", tone: "danger" }))) return;
    void leaveRoom();
  };

  return (
    <PKTable
      view={{ ...snap, deadline: snap.done ? null : snap.deadline - offset }}
      onAct={(action: PKAction) => act("pk:act", { action })}
      overlay={
        isHost && !st.quick && snap.done ? (
          <button type="button" onClick={() => void resetToLobby()} className="fixed bottom-24 right-3 z-30 rounded-xl border border-white/20 bg-black/70 px-3 py-2 text-xs font-bold text-white">
            Về phòng chờ
          </button>
        ) : undefined
      }
      header={
        <header className="flex items-center gap-2 px-3 py-2" style={{ background: `linear-gradient(90deg, ${PT.feltDark}, ${PT.bg})`, borderBottom: `1px solid ${PT.gold}55` }}>
          <button type="button" onClick={() => void leave()} className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold">
            <ArrowLeft className="h-4 w-4" /> Rời
          </button>
          <span className="text-sm font-black">Poker · ván #{snap.handNo}</span>
          <span className="font-mono text-xs tracking-widest text-[#f2c14e]">{code}</span>
          <span className="ml-auto" />
          <SoundToggle />
          <GameChat variant="modal" trigger={chatTrigger} />
        </header>
      }
    />
  );
}
