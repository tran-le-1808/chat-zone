"use client";

/** SẢNH POKER: chơi với máy, ghép nhanh, tạo phòng, vào bằng mã, phòng đang mở, luật */
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Bot, Hash, Loader2, Lock, Plus, RefreshCw, Swords, Users, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit, waitForSocket } from "@/lib/monopolySocket";
import { CAT_NAME } from "../_lib/game";
import { PK_BOT_LEVELS, type PKBotLevel } from "../_lib/bot";
import { pkSound } from "../_lib/sound";
import type { BotSetup } from "./PKBotGame";
import { CardFace } from "./PKCard";
import { CARD_BG, chips, font as display, PK } from "./theme";
import { BLIND_LEVELS, BUYIN_OPTIONS, PK_MAX_ROOM, TURN_OPTIONS, type PKPublicRoom } from "./online/types";

const LEVEL_HINT: Record<PKBotLevel, string> = { easy: "Lỏng tay, hay theo", normal: "Tính xác suất, đôi khi tố lừa", hard: "Cược theo sức bài, tố lừa có tính toán" };

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`relative rounded-3xl p-4 sm:p-5 ${className}`} style={{ ...CARD_BG, color: PK.ink }}>
      {children}
    </section>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2.5 flex items-center gap-2 text-lg font-black" style={{ color: PK.feltDark }}>
      <span className="text-sm" style={{ color: PK.gold2 }}>
        ♠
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
      style={{ background: on ? `linear-gradient(180deg, ${PK.felt}, ${PK.feltDark})` : "#fff", color: on ? "#fff" : PK.ink, border: `1.5px solid ${on ? PK.feltDark : "rgba(0,0,0,.12)"}`, boxShadow: on ? `inset 0 0 0 1.5px ${PK.gold}` : "none" }}
    >
      {children}
    </button>
  );
}

function BigButton({ children, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-lg font-black text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 ${className}`} style={{ background: `linear-gradient(180deg, ${PK.felt}, ${PK.feltDark})`, boxShadow: `inset 0 0 0 2px ${PK.gold}, 0 4px 0 #052215` }}>
      {children}
    </button>
  );
}

export default function PokerLobby({ onBot }: { onBot: (s: BotSetup) => void }) {
  const router = useRouter();
  const [tab, setTab] = useState<"bot" | "online" | "rules">("bot");
  const [name, setName] = useState("");
  const [players, setPlayers] = useState(6);
  const [level, setLevel] = useState<PKBotLevel>("normal");
  const [blinds, setBlinds] = useState(1);
  const [buyIn, setBuyIn] = useState(1000);
  const [turnSeconds, setTurnSeconds] = useState(20);
  const [bots, setBots] = useState(3);
  const [isPrivate, setIsPrivate] = useState(false);
  const [rooms, setRooms] = useState<PKPublicRoom[]>([]);
  const [code, setCode] = useState("");
  const [queue, setQueue] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!(await waitForSocket())) return;
    const r = await monoEmit<PKPublicRoom[]>("pk:list");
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
      toast.success("Đã đủ bàn — chia bài!");
      router.push(`/games/poker/room/${code}`);
    };
    socket.on("pk:matched", onMatched);
    return () => {
      socket.off("pk:matched", onMatched);
    };
  }, [router]);
  useEffect(() => () => void monoEmit("pk:quick:cancel"), []);
  useEffect(() => {
    if (queue === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [queue]);

  const quick = async () => {
    pkSound.unlock();
    if (!(await waitForSocket())) return toast.error("Chưa kết nối được máy chủ");
    const res = await monoEmit("pk:quick");
    if (!res.ok) return toast.error(res.error ?? "Không vào hàng chờ được");
    const since = Date.now();
    setNow(since);
    setQueue(since);
  };
  const cancel = async () => {
    await monoEmit("pk:quick:cancel");
    setQueue(null);
  };
  const create = async () => {
    pkSound.unlock();
    setBusy(true);
    const r = await monoEmit<{ room: { code: string } }>("pk:create", { turnSeconds, blinds, buyIn, isPrivate, bots });
    setBusy(false);
    if (!r.ok || !r.data) return toast.error(r.error ?? "Không tạo được phòng");
    router.push(`/games/poker/room/${r.data.room.code}`);
  };
  const waited = queue !== null ? Math.max(0, Math.round((now - queue) / 1000)) : 0;

  const stakes = (
    <>
      <div className="mt-5">
        <Title>Mức mù</Title>
        <div className="grid grid-cols-3 gap-2">
          {BLIND_LEVELS.map((b, i) => (
            <Pick key={i} on={blinds === i} onClick={() => setBlinds(i)} className="text-center">
              {b.sb}/{b.bb}
            </Pick>
          ))}
        </div>
      </div>
      <div className="mt-5">
        <Title>Chip mua vào</Title>
        <div className="grid grid-cols-3 gap-2">
          {BUYIN_OPTIONS.map((k) => (
            <Pick key={k} on={buyIn === k} onClick={() => setBuyIn(k)} className="text-center">
              {chips(k)}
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
            <p className="text-xs font-black uppercase tracking-[0.3em]" style={{ color: PK.gold2 }}>
              Texas Hold&apos;em · 2–6 người · chip ảo
            </p>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl" style={{ color: PK.feltDark }}>
              Poker
            </h1>
            <p className="mt-1.5 text-sm font-semibold" style={{ color: PK.inkSoft }}>
              Hai lá tẩy, năm lá chung. Xem, theo, tố hay tất tay — ghép 5 lá mạnh nhất để ăn pot. Chơi bằng chip ảo, không có tiền thật.
            </p>
          </div>
          <div className="relative hidden h-28 w-32 shrink-0 sm:block" aria-hidden>
            {[48, 51, 44, 40].map((c, i) => (
              <div key={c} className="absolute bottom-0 left-8 origin-bottom" style={{ transform: `rotate(${-21 + i * 14}deg)` }}>
                <CardFace card={c} w={54} />
              </div>
            ))}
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
            <button key={id} type="button" role="tab" aria-selected={on} onClick={() => setTab(id)} className="flex items-center justify-center gap-1.5 rounded-2xl py-3 text-base font-black transition sm:text-lg" style={on ? { background: `linear-gradient(180deg, ${PK.felt}, ${PK.feltDark})`, color: "#fff", boxShadow: `inset 0 0 0 2px ${PK.gold}, 0 6px 18px rgba(0,0,0,.35)` } : { background: "rgba(251,246,234,.08)", color: PK.cream, border: "1.5px solid rgba(242,193,78,.35)" }}>
              <Icon className="h-5 w-5" /> {text}
            </button>
          );
        })}
      </div>

      {tab === "bot" && (
        <Card>
          <Title>Tên của bạn</Title>
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} placeholder="Bạn" aria-label="Tên của bạn" className="w-full rounded-xl bg-white px-3 py-2.5 text-base font-bold outline-none" style={{ border: `1.5px solid ${PK.gold}` }} />
          <div className="mt-5">
            <Title>Số người ở bàn</Title>
            <div className="grid grid-cols-5 gap-2">
              {[2, 3, 4, 5, 6].map((k) => (
                <Pick key={k} on={players === k} onClick={() => setPlayers(k)} className="text-center">
                  {k}
                </Pick>
              ))}
            </div>
          </div>
          <div className="mt-5">
            <Title>Độ khó của máy</Title>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(PK_BOT_LEVELS) as PKBotLevel[]).map((l) => (
                <Pick key={l} on={level === l} onClick={() => setLevel(l)}>
                  {PK_BOT_LEVELS[l]}
                  <span className="block text-[11px] font-semibold opacity-75">{LEVEL_HINT[l]}</span>
                </Pick>
              ))}
            </div>
          </div>
          {stakes}
          <BigButton
            className="mt-5 w-full"
            onClick={() => {
              pkSound.unlock();
              onBot({ name: name.trim() || "Bạn", players, level, blinds: BLIND_LEVELS[blinds], buyIn });
            }}
          >
            ♠ Vào bàn
          </BigButton>
        </Card>
      )}

      {tab === "rules" && (
        <Card>
          <Title>Cách chơi Texas Hold&apos;em</Title>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm font-semibold">
            <li>Hai người bên trái nút chia (D) đặt mù nhỏ và mù lớn. Mỗi người được chia 2 lá tẩy úp.</li>
            <li>Vòng cược: Bỏ bài, Xem (khi không ai cược), Theo, Cược / Tố (ít nhất bằng mức tố trước đó), hoặc Tất tay.</li>
            <li>Lần lượt lật 3 lá chung (flop), 1 lá (turn), 1 lá (river) — mỗi lần có một vòng cược.</li>
            <li>Còn lại nhiều người thì lật bài: ai ghép được 5 lá mạnh nhất (từ 2 lá tẩy + 5 lá chung) ăn pot.</li>
            <li>Người tất tay chỉ ăn được phần pot tương ứng số chip mình bỏ vào (pot phụ).</li>
          </ol>
          <p className="mb-1.5 mt-4 text-sm font-black" style={{ color: PK.feltDark }}>
            Thứ tự tay bài (mạnh → yếu)
          </p>
          <ol className="grid grid-cols-2 gap-1 text-xs font-bold">
            {CAT_NAME.slice()
              .reverse()
              .map((n, i) => (
                <li key={n} className="rounded-lg bg-white px-2 py-1" style={{ border: "1px solid rgba(0,0,0,.1)" }}>
                  {i + 1}. {n}
                </li>
              ))}
          </ol>
        </Card>
      )}

      {tab === "online" && (
        <div className="space-y-5">
          <Card>
            <Title>Ghép bàn nhanh</Title>
            <button type="button" disabled={queue !== null} onClick={() => void quick()} className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left transition hover:brightness-105 disabled:opacity-60" style={{ border: `1.5px solid ${PK.gold}` }}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: PK.felt }}>
                <Zap className="h-6 w-6" />
              </span>
              <span className="min-w-0">
                <b className="block text-lg">Tìm bàn</b>
                <span className="text-xs font-semibold" style={{ color: PK.inkSoft }}>
                  Mù 10/20, 1.000 chip · đủ 6 người là chia · chờ lâu thì thêm máy
                </span>
              </span>
            </button>
            {queue !== null && (
              <div className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "rgba(242,193,78,.25)", border: `1px solid ${PK.gold2}` }}>
                <Loader2 className="h-5 w-5 animate-spin" style={{ color: PK.felt }} />
                <span className="flex-1">Đang tìm người chơi… {waited}s</span>
                <button type="button" onClick={() => void cancel()} className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs" style={{ border: `1px solid ${PK.inkSoft}` }}>
                  <X className="h-3.5 w-3.5" /> Huỷ
                </button>
              </div>
            )}
          </Card>

          <Card>
            <Title>Tạo phòng</Title>
            {stakes}
            <div className="mt-5">
              <Title>Thời gian mỗi lượt</Title>
              <div className="grid grid-cols-3 gap-2">
                {TURN_OPTIONS.map((k) => (
                  <Pick key={k} on={turnSeconds === k} onClick={() => setTurnSeconds(k)} className="text-center">
                    {k} giây
                  </Pick>
                ))}
              </div>
            </div>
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
              <input type="checkbox" className="h-4 w-4 accent-[#11663f]" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
              <Lock className="h-4 w-4" /> Phòng riêng (chỉ vào bằng mã)
            </label>
            <BigButton className="mt-4 w-full" onClick={() => void create()} disabled={busy}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />} Tạo phòng
            </BigButton>
          </Card>

          <form
            className="flex items-center gap-2 rounded-2xl p-1.5 pl-3"
            style={{ ...CARD_BG, color: PK.ink }}
            onSubmit={(e) => {
              e.preventDefault();
              pkSound.unlock();
              const c = code.trim().toUpperCase();
              if (c.length === 6) router.push(`/games/poker/room/${c}`);
              else toast.error("Mã phòng gồm 6 ký tự");
            }}
          >
            <Hash className="h-5 w-5 shrink-0" style={{ color: PK.felt }} />
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="Nhập mã phòng" aria-label="Mã phòng" className="w-full min-w-0 bg-transparent font-mono text-xl font-bold tracking-[0.3em] outline-none placeholder:font-sans placeholder:text-base placeholder:tracking-normal placeholder:text-[#a8857a]" />
            <button type="submit" className="shrink-0 rounded-xl px-4 py-2 font-black text-white" style={{ background: PK.felt }}>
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
              <p className="py-4 text-center text-sm font-semibold" style={{ color: PK.inkSoft }}>
                <span className="mb-1 block text-2xl">♠</span>
                Chưa có phòng nào — tạo phòng hoặc ghép bàn nhanh
              </p>
            ) : (
              <ul>
                {rooms.map((r) => {
                  const open = r.status === "lobby" && r.players.length < PK_MAX_ROOM;
                  const b = BLIND_LEVELS[r.settings.blinds] ?? BLIND_LEVELS[1];
                  return (
                    <li key={r.code} className="flex items-center gap-2 py-2 text-sm" style={{ borderBottom: "1px dashed rgba(0,0,0,.18)" }}>
                      <span className="font-mono text-sm font-black tracking-widest" style={{ color: PK.felt }}>
                        {r.code}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {b.sb}/{b.bb} · {r.players.map((p) => p.name).join(", ")}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-bold opacity-70">
                        <Users className="h-3.5 w-3.5" /> {r.players.length}/{PK_MAX_ROOM}
                      </span>
                      <button type="button" disabled={!open} onClick={() => router.push(`/games/poker/room/${r.code}`)} className="rounded-lg px-2.5 py-1 text-xs font-bold text-white disabled:opacity-40" style={{ background: open ? PK.felt : "#8a7a6a" }}>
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
