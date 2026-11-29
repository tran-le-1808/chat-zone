"use client";

/** SẢNH PHÁO TẾT: chơi với máy, ghép nhanh, tạo phòng, vào bằng mã, phòng đang mở */
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Hash, Loader2, Lock, Plus, RefreshCw, Swords, Users, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit, waitForSocket } from "@/lib/monopolySocket";
import { KIND_INFO, KINDS, REACT_MS } from "../_lib/game";
import { PT_BOT_LEVELS, type PTBotLevel } from "../_lib/bot";
import type { BotSetup } from "./PTBotGame";
import { KindArt, PTCardFace } from "./PTCard";
import { CARD_BG, font as display, GROUP_COLOR, PT } from "./theme";
import { PT_MAX_PLAYERS, TURN_OPTIONS, type PTPublicRoom } from "./online/types";

const LEVEL_HINT: Record<PTBotLevel, string> = { easy: "Đánh bừa, ít khi Can", normal: "Nhớ lá đã Bói, biết né pháo", hard: "Tính rủi ro, giấu pháo hiểm" };

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`relative rounded-3xl p-4 sm:p-5 ${className}`} style={{ ...CARD_BG, color: PT.ink }}>
      {children}
    </section>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2.5 flex items-center gap-2 text-lg font-black" style={{ color: PT.red }}>
      <span className="text-sm" style={{ color: PT.gold2 }}>
        ✦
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
        background: on ? `linear-gradient(180deg, ${PT.red}, ${PT.dark})` : "#fff",
        color: on ? "#fff" : PT.ink,
        border: `1.5px solid ${on ? PT.dark : "rgba(0,0,0,.12)"}`,
        boxShadow: on ? `inset 0 0 0 1.5px ${PT.gold}` : "none",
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
      style={{ background: `linear-gradient(180deg, ${PT.red}, ${PT.dark})`, boxShadow: `inset 0 0 0 2px ${PT.gold}, 0 4px 0 #4a0508` }}
    >
      {children}
    </button>
  );
}

export default function PhaoTetLobby({ onBot }: { onBot: (s: BotSetup) => void }) {
  const router = useRouter();
  const [tab, setTab] = useState<"bot" | "online" | "rules">("bot");
  const [level, setLevel] = useState<PTBotLevel>("normal");
  const [count, setCount] = useState(4);
  const [name, setName] = useState("");
  const [rooms, setRooms] = useState<PTPublicRoom[]>([]);
  const [code, setCode] = useState("");
  const [queue, setQueue] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [turnSeconds, setTurnSeconds] = useState(30);
  const [bots, setBots] = useState(0);
  const [isPrivate, setIsPrivate] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!(await waitForSocket())) return;
    const r = await monoEmit<PTPublicRoom[]>("pt:list");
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
      router.push(`/games/phaotet/room/${code}`);
    };
    socket.on("pt:matched", onMatched);
    return () => {
      socket.off("pt:matched", onMatched);
    };
  }, [router]);
  useEffect(() => () => void monoEmit("pt:quick:cancel"), []);
  useEffect(() => {
    if (queue === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [queue]);

  const quick = async () => {
    if (!(await waitForSocket())) return toast.error("Chưa kết nối được máy chủ");
    const res = await monoEmit("pt:quick");
    if (!res.ok) return toast.error(res.error ?? "Không vào hàng chờ được");
    const since = Date.now();
    setNow(since);
    setQueue(since);
  };
  const cancel = async () => {
    await monoEmit("pt:quick:cancel");
    setQueue(null);
  };
  const create = async () => {
    setBusy(true);
    const r = await monoEmit<{ room: { code: string } }>("pt:create", { turnSeconds, isPrivate, bots });
    setBusy(false);
    if (!r.ok || !r.data) return toast.error(r.error ?? "Không tạo được phòng");
    router.push(`/games/phaotet/room/${r.data.room.code}`);
  };
  const startBot = () => onBot({ level, players: count, name: name.trim() || "Bạn" });
  const waited = queue !== null ? Math.max(0, Math.round((now - queue) / 1000)) : 0;

  return (
    <div className={`${display.className} mx-auto w-full max-w-2xl space-y-5 px-4 py-5 sm:py-8`}>
      <Card className="overflow-hidden">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-[0.3em]" style={{ color: PT.gold2 }}>
              Bài rút may rủi · 2–5 người
            </p>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl" style={{ color: PT.red }}>
              Pháo Tết
              <span className="block text-2xl sm:text-3xl" style={{ color: PT.ink }}>
                Đừng để pháo nổ trên tay!
              </span>
            </h1>
            <p className="mt-1.5 text-sm font-semibold" style={{ color: PT.inkSoft }}>
              Mỗi lượt đánh lá tuỳ ý rồi bốc một lá. Bốc trúng Pháo Đùng mà không có Cắt Ngòi là bị loại. Né, Đùn, Bói, Xáo, Lì Xì và Can để sống sót — người trụ lại cuối cùng thắng.
            </p>
          </div>
          <div className="relative hidden h-32 w-40 shrink-0 sm:block" aria-hidden>
            {(["ngoi", "phao", "can", "lixi"] as const).map((k, i) => (
              <div key={k} className="absolute bottom-0 left-10 origin-bottom" style={{ transform: `rotate(${-24 + i * 16}deg)` }}>
                <PTCardFace kind={k} w={58} />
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
            ["rules", Hash, "Luật"],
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
              style={on ? { background: `linear-gradient(180deg, ${PT.red}, ${PT.dark})`, color: "#fff", boxShadow: `inset 0 0 0 2px ${PT.gold}, 0 6px 18px rgba(0,0,0,.35)` } : { background: "rgba(255,246,227,.08)", color: PT.cream, border: "1.5px solid rgba(246,196,69,.35)" }}
            >
              <Icon className="h-5 w-5" /> {text}
            </button>
          );
        })}
      </div>

      {tab === "bot" && (
        <Card>
          <Title>Tên của bạn</Title>
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} placeholder="Bạn" aria-label="Tên của bạn" className="w-full rounded-xl bg-white px-3 py-2.5 text-base font-bold outline-none" style={{ border: `1.5px solid ${PT.gold}` }} />
          <div className="mt-5">
            <Title>Độ khó của máy</Title>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(PT_BOT_LEVELS) as PTBotLevel[]).map((l) => (
                <Pick key={l} on={level === l} onClick={() => setLevel(l)}>
                  {PT_BOT_LEVELS[l]}
                  <span className="block text-[11px] font-semibold opacity-75">{LEVEL_HINT[l]}</span>
                </Pick>
              ))}
            </div>
          </div>
          <div className="mt-5">
            <Title>Số người ở bàn</Title>
            <div className="grid grid-cols-4 gap-2">
              {[2, 3, 4, 5].map((k) => (
                <Pick key={k} on={count === k} onClick={() => setCount(k)} className="text-center">
                  {k} người
                  <span className="block text-[11px] font-semibold opacity-75">+ {k - 1} máy</span>
                </Pick>
              ))}
            </div>
          </div>
          <BigButton className="mt-5 w-full" onClick={startBot}>
            🧨 Chia bài
          </BigButton>
        </Card>
      )}

      {tab === "rules" && (
        <Card>
          <Title>Cách chơi</Title>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm font-semibold" style={{ color: PT.ink }}>
            <li>Mỗi người được chia 1 Cắt Ngòi và 6 lá. Chồng bốc có (số người − 1) quả Pháo Đùng.</li>
            <li>Tới lượt: đánh bao nhiêu lá cũng được (hoặc không đánh), rồi bốc 1 lá để hết lượt.</li>
            <li>Bốc trúng Pháo Đùng: có Cắt Ngòi thì gỡ được và tự giấu pháo lại vào bất kỳ chỗ nào trong chồng bốc. Không có thì nổ — bị loại.</li>
            <li>Mỗi lá vừa đánh có {REACT_MS / 1000} giây để mọi người Can. Can lên Can thì đảo lại.</li>
            <li>Đôi lá giống nhau: rút ngẫu nhiên 1 lá của người khác. Ba lá giống nhau: gọi tên lá muốn lấy. Năm lá sưu tầm khác nhau: nhặt 1 lá trong chồng đã đánh.</li>
          </ol>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {KINDS.filter((k) => KIND_INFO[k].group !== "set").map((k) => (
              <div key={k} className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-2" style={{ border: `1.5px solid ${GROUP_COLOR[KIND_INFO[k].group].main}` }}>
                <KindArt kind={k} size={26} />
                <div className="min-w-0">
                  <p className="text-sm font-black">{KIND_INFO[k].name}</p>
                  <p className="text-[11px] font-semibold leading-tight" style={{ color: PT.inkSoft }}>
                    {KIND_INFO[k].text}
                  </p>
                </div>
              </div>
            ))}
            <div className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-2 sm:col-span-2" style={{ border: `1.5px solid ${GROUP_COLOR.set.main}` }}>
              <span className="flex gap-1">
                {KINDS.filter((k) => KIND_INFO[k].group === "set").map((k) => (
                  <KindArt key={k} kind={k} size={22} />
                ))}
              </span>
              <p className="text-[11px] font-semibold leading-tight" style={{ color: PT.inkSoft }}>
                Lá sưu tầm (Bánh Chưng, Mứt Tết, Dưa Hấu, Hoa Mai, Câu Đối): không đánh lẻ được, chỉ ghép đôi / ba / bộ năm.
              </p>
            </div>
          </div>
        </Card>
      )}

      {tab === "online" && (
        <div className="space-y-5">
          <Card>
            <Title>Ghép bàn nhanh</Title>
            <button type="button" disabled={queue !== null} onClick={() => void quick()} className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left transition hover:brightness-105 disabled:opacity-60" style={{ border: `1.5px solid ${PT.gold}` }}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: PT.red }}>
                <Zap className="h-6 w-6" />
              </span>
              <span className="min-w-0">
                <b className="block text-lg">Tìm bàn</b>
                <span className="text-xs font-semibold" style={{ color: PT.inkSoft }}>
                  Đủ 4 người là chia ngay · chờ lâu thì thêm máy cho đủ bàn
                </span>
              </span>
            </button>
            {queue !== null && (
              <div className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "rgba(246,196,69,.25)", border: `1px solid ${PT.gold2}` }}>
                <Loader2 className="h-5 w-5 animate-spin" style={{ color: PT.red }} />
                <span className="flex-1">Đang tìm người chơi… {waited}s</span>
                <button type="button" onClick={() => void cancel()} className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs" style={{ border: `1px solid ${PT.inkSoft}` }}>
                  <X className="h-3.5 w-3.5" /> Huỷ
                </button>
              </div>
            )}
          </Card>

          <Card>
            <Title>Tạo phòng</Title>
            <p className="mb-2 text-xs font-semibold" style={{ color: PT.inkSoft }}>
              Thời gian mỗi lượt
            </p>
            <div className="grid grid-cols-3 gap-2">
              {TURN_OPTIONS.map((s) => (
                <Pick key={s} on={turnSeconds === s} onClick={() => setTurnSeconds(s)} className="text-center">
                  {s} giây
                </Pick>
              ))}
            </div>
            <p className="mb-2 mt-3 text-xs font-semibold" style={{ color: PT.inkSoft }}>
              Thêm máy sẵn
            </p>
            <div className="grid grid-cols-5 gap-2">
              {[0, 1, 2, 3, 4].map((k) => (
                <Pick key={k} on={bots === k} onClick={() => setBots(k)} className="text-center">
                  {k === 0 ? "Không" : `${k} máy`}
                </Pick>
              ))}
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input type="checkbox" className="h-4 w-4 accent-[#c8102e]" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
              <Lock className="h-4 w-4" /> Phòng riêng (chỉ vào bằng mã)
            </label>
            <BigButton className="mt-4 w-full" onClick={() => void create()} disabled={busy}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />} Tạo phòng
            </BigButton>
          </Card>

          <form
            className="flex items-center gap-2 rounded-2xl p-1.5 pl-3"
            style={{ ...CARD_BG, color: PT.ink }}
            onSubmit={(e) => {
              e.preventDefault();
              const c = code.trim().toUpperCase();
              if (c.length === 6) router.push(`/games/phaotet/room/${c}`);
              else toast.error("Mã phòng gồm 6 ký tự");
            }}
          >
            <Hash className="h-5 w-5 shrink-0" style={{ color: PT.red }} />
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="Nhập mã phòng" aria-label="Mã phòng" className="w-full min-w-0 bg-transparent font-mono text-xl font-bold tracking-[0.3em] outline-none placeholder:font-sans placeholder:text-base placeholder:tracking-normal placeholder:text-[#a8857a]" />
            <button type="submit" className="shrink-0 rounded-xl px-4 py-2 font-black text-white" style={{ background: PT.red }}>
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
              <p className="py-4 text-center text-sm font-semibold" style={{ color: PT.inkSoft }}>
                <span className="mb-1 block text-2xl">🧨</span>
                Chưa có phòng nào — tạo phòng hoặc ghép bàn nhanh
              </p>
            ) : (
              <ul>
                {rooms.map((r) => {
                  const open = r.status === "lobby" && r.players.length < PT_MAX_PLAYERS;
                  return (
                    <li key={r.code} className="flex items-center gap-2 py-2 text-sm" style={{ borderBottom: "1px dashed rgba(0,0,0,.18)" }}>
                      <span className="font-mono text-sm font-black tracking-widest" style={{ color: PT.red }}>
                        {r.code}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {r.settings.turnSeconds}s · {r.players.map((p) => p.name).join(", ")}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-bold opacity-70">
                        <Users className="h-3.5 w-3.5" /> {r.players.length}/{PT_MAX_PLAYERS}
                      </span>
                      <button type="button" disabled={!open} onClick={() => router.push(`/games/phaotet/room/${r.code}`)} className="rounded-lg px-2.5 py-1 text-xs font-bold text-white disabled:opacity-40" style={{ background: open ? PT.red : "#8a7a6a" }}>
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
