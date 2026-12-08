"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Crown,
  Loader2,
  LogOut,
  Search,
  Swords,
  Users,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit } from "@/lib/monopolySocket";
import { useAppSelector } from "@/redux/hooks";
import { ui } from "@/components/ui/styles";
import { gtSound } from "../_lib/sound";
import type { HostSnapshot } from "../_lib/online";
import { isHostSnapshot } from "../_lib/online";
import type { GTSetup } from "./GTGame";

/** Phòng đấu tay đôi (khớp PublicGtRoom phía server) */
interface GtRoom {
  code: string;
  hostId: string;
  status: "lobby" | "playing" | "finished";
  quick: boolean;
  winnerId: string | null;
  players: {
    userId: string;
    name: string;
    avatar?: string;
    connected: boolean;
    ready: boolean;
  }[];
}
interface JoinResult {
  room: GtRoom;
  snapshot: unknown;
}

/**
 * ĐẤU TAY ĐÔI: tìm đối thủ nhanh / tạo phòng có mã / vào phòng bằng mã, phòng chờ 2 người.
 * Chủ phòng giữ thành trái và chạy trận; tải lại trang giữa trận thì tự vào lại.
 */
export default function GTOnline({
  onStart,
}: {
  onStart: (s: GTSetup) => void;
}) {
  const { user } = useAppSelector((state) => state.auth);
  const myId = user?._id ?? null;
  const [room, setRoom] = useState<GtRoom | null>(null);
  const [queueing, setQueueing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");

  const enter = (r: GtRoom, snapshot: unknown) => {
    if (!myId) return;
    const me = r.players.find((p) => p.userId === myId);
    const opp = r.players.find((p) => p.userId !== myId);
    gtSound.unlock();
    onStart({
      level: "normal",
      online: {
        role: r.hostId === myId ? "host" : "guest",
        code: r.code,
        myUserId: myId,
        myName: me?.name ?? "Bạn",
        oppName: opp?.name ?? "Đối thủ",
        resume: isHostSnapshot(snapshot) ? (snapshot as HostSnapshot) : null,
      },
    });
  };

  // Vào lại phòng / trận đang dở (tải lại trang) + lắng nghe phòng
  useEffect(() => {
    if (!myId) return;
    let alive = true;
    void monoEmit<JoinResult | null>("gt:myRoom").then((res) => {
      if (!alive || !res.ok || !res.data) return;
      if (res.data.room.status === "playing")
        enter(res.data.room, res.data.snapshot);
      else setRoom(res.data.room);
    });
    const onRoom = (r: GtRoom) => setRoom(r);
    const onStartEv = (r: GtRoom) => {
      setQueueing(false);
      enter(r, null);
    };
    const onClosed = (d: { reason: string }) => {
      setRoom(null);
      toast(`Phòng đã đóng: ${d.reason}`);
    };
    const onNotice = (d: { text: string }) =>
      toast(d.text, { id: "gt-notice" });
    socket.on("gt:room", onRoom);
    socket.on("gt:start", onStartEv);
    socket.on("gt:closed", onClosed);
    socket.on("gt:notice", onNotice);
    return () => {
      alive = false;
      socket.off("gt:room", onRoom);
      socket.off("gt:start", onStartEv);
      socket.off("gt:closed", onClosed);
      socket.off("gt:notice", onNotice);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ đăng ký 1 lần theo tài khoản
  }, [myId]);

  const call = async <T,>(ev: string, payload?: unknown) => {
    setBusy(true);
    const res = await monoEmit<T>(ev, payload);
    setBusy(false);
    if (!res.ok) toast.error(res.error ?? "Không thực hiện được");
    return res;
  };

  if (!myId)
    return (
      <p className="mt-2 text-sm text-slate-400">
        Đăng nhập để đấu với người chơi khác.
      </p>
    );

  // ------------------------------------------------------------- phòng chờ
  if (room) {
    const isHost = room.hostId === myId;
    const me = room.players.find((p) => p.userId === myId);
    const guest = room.players.find((p) => p.userId !== room.hostId);
    const canStart =
      room.players.length === 2 &&
      !!guest?.ready &&
      room.players.every((p) => p.connected);
    return (
      <div className="mt-2 rounded-2xl border border-[#f4b942]/40 bg-[#f4b942]/[0.07] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-400">Mã phòng</div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(room.code)
                  .then(() => toast.success("Đã sao chép mã phòng"));
              }}
              className="flex items-center gap-2 font-mono text-2xl font-black tracking-[0.3em] text-[#ffd166]"
              title="Sao chép mã"
            >
              {room.code} <Copy className="h-4 w-4 opacity-70" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => void call("gt:leave").then(() => setRoom(null))}
            className="flex min-h-10 items-center gap-1.5 rounded-xl border border-white/15 px-3 text-sm font-bold text-slate-300 hover:bg-white/10"
          >
            <LogOut className="h-4 w-4" /> Rời phòng
          </button>
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {[0, 1].map((i) => {
            const p = room.players[i];
            return (
              <li
                key={i}
                className={`flex min-h-14 items-center gap-2 rounded-xl border px-3 py-2 ${p ? "border-white/15 bg-white/[0.05]" : "border-dashed border-white/15 text-slate-500"}`}
              >
                {p ? (
                  <>
                    <span className="text-xl">
                      {p.userId === room.hostId ? "🏯" : "🏰"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 truncate font-bold">
                        {p.name}
                        {p.userId === room.hostId && (
                          <Crown
                            className="h-3.5 w-3.5 text-[#ffd166]"
                            aria-label="Chủ phòng"
                          />
                        )}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {!p.connected ? (
                          <span className="inline-flex items-center gap-1 text-[#ff8a7a]">
                            <WifiOff className="h-3 w-3" /> Mất kết nối
                          </span>
                        ) : p.userId === room.hostId ? (
                          "Thành bên trái"
                        ) : p.ready ? (
                          "✅ Sẵn sàng"
                        ) : (
                          "Chưa sẵn sàng"
                        )}
                      </span>
                    </span>
                  </>
                ) : (
                  <span className="flex items-center gap-2 text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" /> Chờ đối thủ —
                    gửi mã phòng cho bạn bè
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-3">
          {isHost ? (
            <button
              type="button"
              disabled={!canStart || busy}
              onClick={() => {
                gtSound.unlock();
                void call("gt:start");
              }}
              className={`${ui.btnPrimary} w-full disabled:opacity-50`}
            >
              <Swords className="h-5 w-5" />{" "}
              {canStart ? "Bắt đầu trận" : "Chờ đối thủ sẵn sàng"}
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                gtSound.unlock();
                void call("gt:ready", { ready: !me?.ready });
              }}
              className={`${ui.btnPrimary} w-full`}
            >
              <Check className="h-5 w-5" />{" "}
              {me?.ready ? "Huỷ sẵn sàng" : "Sẵn sàng"}
            </button>
          )}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------- chưa vào phòng
  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-3">
      {queueing ? (
        <button
          type="button"
          onClick={() => {
            setQueueing(false);
            void monoEmit("gt:quick:cancel");
          }}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#f4b942]/50 bg-[#f4b942]/15 px-3 font-bold"
        >
          <Loader2 className="h-4 w-4 animate-spin" /> Đang tìm… (bấm để huỷ)
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            gtSound.unlock();
            void call("gt:quick").then((r) => r.ok && setQueueing(true));
          }}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-3 font-bold hover:bg-white/10"
        >
          <Search className="h-4 w-4" /> Tìm đối thủ nhanh
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          void call<JoinResult>("gt:create").then(
            (r) => r.ok && r.data && setRoom(r.data.room),
          )
        }
        className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-3 font-bold hover:bg-white/10"
      >
        <Users className="h-4 w-4" /> Tạo phòng mời bạn
      </button>
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim().length < 4) return;
          gtSound.unlock();
          void call<JoinResult>("gt:join", { code }).then((r) => {
            if (!r.ok || !r.data) return;
            if (r.data.room.status === "playing")
              enter(r.data.room, r.data.snapshot);
            else setRoom(r.data.room);
          });
        }}
      >
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
          placeholder="Mã phòng"
          aria-label="Mã phòng"
          className="min-h-12 min-w-0 flex-1 rounded-2xl border border-white/15 bg-white/[0.06] px-3 text-center font-mono text-base font-black tracking-[0.2em] outline-none placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:border-[#f4b942]/60"
        />
        <button
          type="submit"
          disabled={busy || code.trim().length < 4}
          className="min-h-12 rounded-2xl bg-[#f4b942] px-3 font-extrabold text-[#1a1206] disabled:opacity-50"
        >
          Vào
        </button>
      </form>
    </div>
  );
}
