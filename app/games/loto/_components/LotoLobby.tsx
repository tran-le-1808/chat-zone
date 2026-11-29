"use client";

/** SẢNH LÔ TÔ: chơi với máy, ghép nhanh, tạo phòng, vào bằng mã, phòng đang mở, luật chơi */
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Bot, Hash, Loader2, Lock, Plus, RefreshCw, Swords, Users, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit, waitForSocket } from "@/lib/monopolySocket";
import { LT_BOT_LEVELS, LT_SPEEDS, makeTicket, PENALTY_CALLS, type LTBotLevel, type LTSpeed } from "../_lib/game";
import { ltAudio } from "../_lib/audio";
import type { BotSetup } from "./LTBotGame";
import TicketCard from "./TicketCard";
import { CARD_BG, font as display, LT } from "./theme";
import { BET_OPTIONS, LT_MAX_ROOM, type LTPublicRoom } from "./online/types";

const SAMPLE = makeTicket(() => 0.42);
const SAMPLE_MARKS = new Set(SAMPLE[2].filter((x): x is number => x !== null).slice(0, 4));

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`relative rounded-3xl p-4 sm:p-5 ${className}`} style={{ ...CARD_BG, color: LT.ink }}>
      {children}
    </section>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2.5 flex items-center gap-2 text-lg font-black" style={{ color: LT.red }}>
      <span className="text-sm" style={{ color: LT.gold2 }}>
        ✿
      </span>
      {children}
    </h2>
  );
}

function Pick({ on, onClick, children, className = "" }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-xl px-3 py-2 text-left text-sm font-black transition ${className}`}
      style={{
        background: on ? `linear-gradient(180deg, #ff4d4d, #b31414)` : "#fff",
        color: on ? "#fff" : LT.ink,
        border: `1.5px solid ${on ? "#8a0f0f" : "rgba(0,0,0,.12)"}`,
        boxShadow: on ? `inset 0 0 0 1.5px ${LT.gold}` : "none",
      }}
    >
      {children}
    </button>
  );
}

function BigButton({ children, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-lg font-black text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      style={{ background: `linear-gradient(180deg, #ff4d4d, #b31414)`, boxShadow: `inset 0 0 0 2px ${LT.gold}, 0 4px 0 #6a0909` }}
    >
      {children}
    </button>
  );
}

export default function LotoLobby({ onBot }: { onBot: (s: BotSetup) => void }) {
  const router = useRouter();
  const [tab, setTab] = useState<"bot" | "online" | "rules">("bot");
  const [name, setName] = useState("");
  const [players, setPlayers] = useState(5);
  const [tickets, setTickets] = useState(2);
  const [bet, setBet] = useState(10);
  const [speed, setSpeed] = useState<LTSpeed>("normal");
  const [level, setLevel] = useState<LTBotLevel>("normal");
  const [rooms, setRooms] = useState<LTPublicRoom[]>([]);
  const [code, setCode] = useState("");
  const [queue, setQueue] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [bots, setBots] = useState(3);
  const [isPrivate, setIsPrivate] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!(await waitForSocket())) return;
    const r = await monoEmit<LTPublicRoom[]>("lt:list");
    if (r.ok) setRooms(r.data ?? []);
  }, []);
  useEffect(() => {
    if (tab !== "online") return;
    const first = setTimeout(() => void refresh(), 0);
    const t = setInterval(() => void refresh(), 8000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [tab, refresh]);
  useEffect(() => {
    const onMatched = ({ code }: { code: string }) => {
      setQueue(null);
      toast.success("Đã đủ người — bắt đầu rao!");
      router.push(`/games/loto/room/${code}`);
    };
    socket.on("lt:matched", onMatched);
    return () => {
      socket.off("lt:matched", onMatched);
    };
  }, [router]);
  useEffect(() => () => void monoEmit("lt:quick:cancel"), []);
  useEffect(() => {
    if (queue === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [queue]);

  const quick = async () => {
    ltAudio.unlock();
    if (!(await waitForSocket())) return toast.error("Chưa kết nối được máy chủ");
    const res = await monoEmit("lt:quick");
    if (!res.ok) return toast.error(res.error ?? "Không vào hàng chờ được");
    const since = Date.now();
    setNow(since);
    setQueue(since);
  };
  const cancel = async () => {
    await monoEmit("lt:quick:cancel");
    setQueue(null);
  };
  const create = async () => {
    ltAudio.unlock();
    setBusy(true);
    const r = await monoEmit<{ room: { code: string } }>("lt:create", { speed, tickets, bet, isPrivate, bots });
    setBusy(false);
    if (!r.ok || !r.data) return toast.error(r.error ?? "Không tạo được phòng");
    router.push(`/games/loto/room/${r.data.room.code}`);
  };
  const waited = queue !== null ? Math.max(0, Math.round((now - queue) / 1000)) : 0;

  const shared = (
    <>
      <div className="mt-5">
        <Title>Số tờ dò</Title>
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((k) => (
            <Pick key={k} on={tickets === k} onClick={() => setTickets(k)} className="text-center">
              {k} tờ
            </Pick>
          ))}
        </div>
      </div>
      <div className="mt-5">
        <Title>Tốc độ rao</Title>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(LT_SPEEDS) as LTSpeed[]).map((k) => (
            <Pick key={k} on={speed === k} onClick={() => setSpeed(k)} className="text-center">
              {LT_SPEEDS[k].label}
            </Pick>
          ))}
        </div>
      </div>
      <div className="mt-5">
        <Title>Cược mỗi tờ</Title>
        <div className="grid grid-cols-3 gap-2">
          {BET_OPTIONS.map((k) => (
            <Pick key={k} on={bet === k} onClick={() => setBet(k)} className="text-center">
              {k} xu
            </Pick>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div className={`${display.className} mx-auto w-full max-w-2xl space-y-5 px-4 py-5 sm:py-8`}>
      <Card className="overflow-hidden">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-[0.3em]" style={{ color: LT.gold2 }}>
              Hội chợ · 2–8 người
            </p>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl" style={{ color: LT.red }}>
              Lô Tô
              <span className="block text-2xl sm:text-3xl" style={{ color: LT.ink }}>
                Dò số, hô “Kinh!”
              </span>
            </h1>
            <p className="mt-1.5 text-sm font-semibold" style={{ color: LT.inkSoft }}>
              Người rao vừa hát vừa bốc số 1–90 trên nền nhạc hội chợ. Dò tờ của mình, hàng ngang nào đủ 5 số là hô KINH để ăn cả hũ xu!
            </p>
          </div>
          <div className="hidden w-48 shrink-0 rotate-3 sm:block" aria-hidden>
            <TicketCard ticket={SAMPLE} index={0} marks={SAMPLE_MARKS} called={SAMPLE_MARKS} />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-2 sm:gap-3" role="tablist">
        {(
          [
            ["bot", Bot, "Đấu máy"],
            ["online", Swords, "Online"],
            ["rules", BookOpen, "Luật"],
          ] as const
        ).map(([id, Icon, text]) => {
          const on = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(id)}
              className="flex items-center justify-center gap-1.5 rounded-2xl py-3 text-base font-black transition sm:text-lg"
              style={on ? { background: `linear-gradient(180deg, #ff4d4d, #b31414)`, color: "#fff", boxShadow: `inset 0 0 0 2px ${LT.gold}, 0 6px 18px rgba(0,0,0,.35)` } : { background: "rgba(255,248,230,.08)", color: LT.cream, border: "1.5px solid rgba(255,207,63,.35)" }}
            >
              <Icon className="h-5 w-5" /> {text}
            </button>
          );
        })}
      </div>

      {tab === "bot" && (
        <Card>
          <Title>Tên của bạn</Title>
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} placeholder="Bạn" aria-label="Tên của bạn" className="w-full rounded-xl bg-white px-3 py-2.5 text-base font-bold outline-none" style={{ border: `1.5px solid ${LT.gold}` }} />
          <div className="mt-5">
            <Title>Số người ở chiếu</Title>
            <div className="grid grid-cols-4 gap-2">
              {[2, 3, 5, 8].map((k) => (
                <Pick key={k} on={players === k} onClick={() => setPlayers(k)} className="text-center">
                  {k} người
                  <span className="block text-[11px] font-semibold opacity-75">+ {k - 1} máy</span>
                </Pick>
              ))}
            </div>
          </div>
          <div className="mt-5">
            <Title>Máy kinh</Title>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(LT_BOT_LEVELS) as LTBotLevel[]).map((k) => (
                <Pick key={k} on={level === k} onClick={() => setLevel(k)} className="text-center">
                  {LT_BOT_LEVELS[k]}
                </Pick>
              ))}
            </div>
          </div>
          {shared}
          <BigButton
            className="mt-5 w-full"
            onClick={() => {
              ltAudio.unlock();
              onBot({ name: name.trim() || "Bạn", players, tickets, bet, speed, level });
            }}
          >
            🎋 Vào chiếu lô tô
          </BigButton>
          <p className="mt-2 text-center text-[11px] font-semibold" style={{ color: LT.inkSoft }}>
            Có nhạc nền và giọng rao — nhớ bật loa. Giọng rao dùng giọng tiếng Việt có sẵn trên máy (nếu có).
          </p>
        </Card>
      )}

      {tab === "rules" && (
        <Card>
          <Title>Cách chơi</Title>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm font-semibold">
            <li>Mỗi tờ dò có 9 hàng × 9 cột. Cột 1 là các số 1–9, cột 2 là 10–19… cột 9 là 80–90. Mỗi hàng ngang có 5 số.</li>
            <li>Người rao bốc lần lượt các số từ 1 đến 90, vừa bốc vừa hát câu rao.</li>
            <li>Nghe số nào có trên tờ thì bấm vào để đặt hạt đậu (hoặc bật “Tự dò”).</li>
            <li>Hàng ngang còn thiếu 1 số là đang “chờ”. Đủ 5 số là bấm KINH!</li>
            <li>Kinh sai bị phạt: không được kinh trong {PENALTY_CALLS} số tiếp theo.</li>
            <li>Có người kinh thì còn vài giây chốt sổ — ai cũng đủ hàng và kinh kịp thì chia nhau hũ xu.</li>
            <li>Mỗi tờ cược một số xu; người kinh ăn cả hũ.</li>
          </ol>
        </Card>
      )}

      {tab === "online" && (
        <div className="space-y-5">
          <Card>
            <Title>Ghép chiếu nhanh</Title>
            <button type="button" disabled={queue !== null} onClick={() => void quick()} className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left transition hover:brightness-105 disabled:opacity-60" style={{ border: `1.5px solid ${LT.gold}` }}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: LT.red }}>
                <Zap className="h-6 w-6" />
              </span>
              <span className="min-w-0">
                <b className="block text-lg">Tìm chiếu</b>
                <span className="text-xs font-semibold" style={{ color: LT.inkSoft }}>
                  Đủ 6 người là rao ngay · chờ lâu thì thêm máy cho vui
                </span>
              </span>
            </button>
            {queue !== null && (
              <div className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "rgba(255,207,63,.25)", border: `1px solid ${LT.gold2}` }}>
                <Loader2 className="h-5 w-5 animate-spin" style={{ color: LT.red }} />
                <span className="flex-1">Đang tìm người chơi… {waited}s</span>
                <button type="button" onClick={() => void cancel()} className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs" style={{ border: `1px solid ${LT.inkSoft}` }}>
                  <X className="h-3.5 w-3.5" /> Huỷ
                </button>
              </div>
            )}
          </Card>

          <Card>
            <Title>Tạo phòng</Title>
            {shared}
            <div className="mt-5">
              <Title>Thêm máy sẵn</Title>
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 3, 5].map((k) => (
                  <Pick key={k} on={bots === k} onClick={() => setBots(k)} className="text-center">
                    {k === 0 ? "Không" : `${k} máy`}
                  </Pick>
                ))}
              </div>
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input type="checkbox" className="h-4 w-4 accent-[#e23b3b]" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
              <Lock className="h-4 w-4" /> Phòng riêng (chỉ vào bằng mã)
            </label>
            <BigButton className="mt-4 w-full" onClick={() => void create()} disabled={busy}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />} Tạo phòng
            </BigButton>
          </Card>

          <form
            className="flex items-center gap-2 rounded-2xl p-1.5 pl-3"
            style={{ ...CARD_BG, color: LT.ink }}
            onSubmit={(e) => {
              e.preventDefault();
              ltAudio.unlock();
              const c = code.trim().toUpperCase();
              if (c.length === 6) router.push(`/games/loto/room/${c}`);
              else toast.error("Mã phòng gồm 6 ký tự");
            }}
          >
            <Hash className="h-5 w-5 shrink-0" style={{ color: LT.red }} />
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="Nhập mã phòng" aria-label="Mã phòng" className="w-full min-w-0 bg-transparent font-mono text-xl font-bold tracking-[0.3em] outline-none placeholder:font-sans placeholder:text-base placeholder:tracking-normal placeholder:text-[#a8857a]" />
            <button type="submit" className="shrink-0 rounded-xl px-4 py-2 font-black text-white" style={{ background: LT.red }}>
              Vào
            </button>
          </form>

          <Card>
            <div className="mb-1 flex items-center justify-between">
              <Title>Phòng đang mở</Title>
              <button type="button" onClick={() => void refresh()} aria-label="Làm mới" className="rounded-lg p-1.5 transition hover:rotate-90">
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
            {rooms.length === 0 ? (
              <p className="py-4 text-center text-sm font-semibold" style={{ color: LT.inkSoft }}>
                <span className="mb-1 block text-2xl">🎋</span>
                Chưa có phòng nào — tạo phòng hoặc ghép chiếu nhanh
              </p>
            ) : (
              <ul>
                {rooms.map((r) => {
                  const open = r.status === "lobby" && r.players.length < LT_MAX_ROOM;
                  return (
                    <li key={r.code} className="flex items-center gap-2 py-2 text-sm" style={{ borderBottom: "1px dashed rgba(0,0,0,.18)" }}>
                      <span className="font-mono text-sm font-black tracking-widest" style={{ color: LT.red }}>
                        {r.code}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {r.settings.bet} xu · {r.players.map((p) => p.name).join(", ")}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-bold opacity-70">
                        <Users className="h-3.5 w-3.5" /> {r.players.length}/{LT_MAX_ROOM}
                      </span>
                      <button type="button" disabled={!open} onClick={() => router.push(`/games/loto/room/${r.code}`)} className="rounded-lg px-2.5 py-1 text-xs font-bold text-white disabled:opacity-40" style={{ background: open ? LT.red : "#8a7a6a" }}>
                        {r.status === "lobby" ? (open ? "Vào" : "Đầy") : "Đang chơi"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
