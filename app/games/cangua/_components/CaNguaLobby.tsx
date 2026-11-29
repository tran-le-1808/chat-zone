"use client";

/** SẢNH CỜ CÁ NGỰA: chơi với máy, ghép nhanh, tạo phòng, vào bằng mã, phòng đang mở, luật */
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Bot, Hash, Loader2, Lock, Plus, RefreshCw, Swords, Users, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit, waitForSocket } from "@/lib/monopolySocket";
import { COLOR_NAME } from "../_lib/game";
import { CG_BOT_LEVELS as PK_BOT_LEVELS, type CGBotLevel as PKBotLevel } from "../_lib/bot";
import { cgSound as pkSound } from "../_lib/sound";
import type { BotSetup } from "./CGBotGame";
import { CARD_BG, CG as PK, font as display, SIDE } from "./theme";
import { CG_MAX_ROOM as PK_MAX_ROOM, TURN_OPTIONS, type CGPublicRoom as PKPublicRoom } from "./online/types";

const LEVEL_HINT: Record<PKBotLevel, string> = { easy: "Hay đi bừa", normal: "Thích đá ngựa, biết né", hard: "Tính đường đá, chặn cửa" };

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`relative rounded-3xl p-4 sm:p-5 ${className}`} style={{ ...CARD_BG, color: PK.ink }}>
      {children}
    </section>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2.5 flex items-center gap-2 text-lg font-black" style={{ color: PK.woodDark }}>
      <span className="text-sm" style={{ color: PK.gold2 }}>
        🐎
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
      style={{ background: on ? `linear-gradient(180deg, ${PK.accent}, ${PK.woodDark})` : "#fff", color: on ? "#fff" : PK.ink, border: `1.5px solid ${on ? PK.woodDark : "rgba(0,0,0,.12)"}`, boxShadow: on ? `inset 0 0 0 1.5px ${PK.gold}` : "none" }}
    >
      {children}
    </button>
  );
}

function BigButton({ children, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-lg font-black text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 ${className}`} style={{ background: `linear-gradient(180deg, ${PK.accent}, ${PK.woodDark})`, boxShadow: `inset 0 0 0 2px ${PK.gold}, 0 4px 0 #052215` }}>
      {children}
    </button>
  );
}

export default function CaNguaLobby({ onBot }: { onBot: (s: BotSetup) => void }) {
  const router = useRouter();
  const [tab, setTab] = useState<"bot" | "online" | "rules">("bot");
  const [name, setName] = useState("");
  const [players, setPlayers] = useState(4);
  const [level, setLevel] = useState<PKBotLevel>("normal");
  const [oneOrSix, setOneOrSix] = useState(true);
  const [turnSeconds, setTurnSeconds] = useState(15);
  const [bots, setBots] = useState(2);
  const [isPrivate, setIsPrivate] = useState(false);
  const [rooms, setRooms] = useState<PKPublicRoom[]>([]);
  const [code, setCode] = useState("");
  const [queue, setQueue] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!(await waitForSocket())) return;
    const r = await monoEmit<PKPublicRoom[]>("cg:list");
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
      toast.success("Đã đủ người — vào bàn!");
      router.push(`/games/cangua/room/${code}`);
    };
    socket.on("cg:matched", onMatched);
    return () => {
      socket.off("cg:matched", onMatched);
    };
  }, [router]);
  useEffect(() => () => void monoEmit("cg:quick:cancel"), []);
  useEffect(() => {
    if (queue === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [queue]);

  const quick = async () => {
    pkSound.unlock();
    if (!(await waitForSocket())) return toast.error("Chưa kết nối được máy chủ");
    const res = await monoEmit("cg:quick");
    if (!res.ok) return toast.error(res.error ?? "Không vào hàng chờ được");
    const since = Date.now();
    setNow(since);
    setQueue(since);
  };
  const cancel = async () => {
    await monoEmit("cg:quick:cancel");
    setQueue(null);
  };
  const create = async () => {
    pkSound.unlock();
    setBusy(true);
    const r = await monoEmit<{ room: { code: string } }>("cg:create", { turnSeconds, oneOrSix, isPrivate, bots });
    setBusy(false);
    if (!r.ok || !r.data) return toast.error(r.error ?? "Không tạo được phòng");
    router.push(`/games/cangua/room/${r.data.room.code}`);
  };
  const waited = queue !== null ? Math.max(0, Math.round((now - queue) / 1000)) : 0;

  const stakes = (
    <label className="mt-5 flex cursor-pointer items-center gap-2 text-sm font-bold">
      <input type="checkbox" className="h-4 w-4 accent-[#e53935]" checked={oneOrSix} onChange={(e) => setOneOrSix(e.target.checked)} />
      Lắc 1 cũng được ra quân (tắt: chỉ lắc 6)
    </label>
  );

  return (
    <div className={`${display.className} mx-auto w-full max-w-2xl space-y-5 px-4 py-5 sm:py-8`}>
      <Card className="overflow-hidden">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-[0.3em]" style={{ color: PK.gold2 }}>
              Bàn 3D · 2–4 người
            </p>
            <h1 className="text-4xl font-black leading-tight sm:text-5xl" style={{ color: PK.accent }}>
              Cờ Cá Ngựa
            </h1>
            <p className="mt-1.5 text-sm font-semibold" style={{ color: PK.inkSoft }}>
              Lắc xúc xắc, ra quân, phi ngựa quanh bàn, đá ngựa đối thủ về chuồng và đưa cả 4 ngựa lên đích trước tiên!
            </p>
          </div>
          <div className="hidden shrink-0 grid-cols-2 gap-1.5 sm:grid" aria-hidden>
            {SIDE.map((c, i) => (
              <span key={i} className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl" style={{ background: c.main, boxShadow: `inset 0 -4px 0 ${c.dark}` }}>
                🐴
              </span>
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
            <button key={id} type="button" role="tab" aria-selected={on} onClick={() => setTab(id)} className="flex items-center justify-center gap-1.5 rounded-2xl py-3 text-base font-black transition sm:text-lg" style={on ? { background: `linear-gradient(180deg, ${PK.accent}, ${PK.woodDark})`, color: "#fff", boxShadow: `inset 0 0 0 2px ${PK.gold}, 0 6px 18px rgba(0,0,0,.35)` } : { background: "rgba(251,246,234,.08)", color: PK.cream, border: "1.5px solid rgba(242,193,78,.35)" }}>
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
            <div className="grid grid-cols-3 gap-2">
              {[2, 3, 4].map((k) => (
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
              onBot({ name: name.trim() || "Bạn", players, level, oneOrSix });
            }}
          >
            🎲 Vào bàn cờ
          </BigButton>
        </Card>
      )}

      {tab === "rules" && (
        <Card>
          <Title>Cách chơi</Title>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm font-semibold">
            <li>Mỗi người 4 ngựa trong chuồng ở góc bàn ({COLOR_NAME.join(", ")}). Lần lượt lắc xúc xắc.</li>
            <li>Lắc 6 (hoặc 1 nếu bật luật) thì đưa một ngựa ra ô xuất phát. Lắc 6 được lắc thêm.</li>
            <li>Đi đúng số chấm theo chiều kim đồng hồ. Không được nhảy qua bất kỳ ngựa nào đang đứng trên đường.</li>
            <li>Đi đúng vào ô có ngựa đối thủ thì đá ngựa đó về chuồng. Không đứng chồng lên ngựa nhà.</li>
            <li>Đi hết một vòng phải dừng đúng ở cửa chuồng (ô ngay trước ô xuất phát của mình).</li>
            <li>Từ cửa chuồng, lắc k thì lên bậc k. Trong chuồng chỉ lên bậc kế tiếp khi lắc đúng số của bậc đó.</li>
            <li>Ai đưa đủ 4 ngựa lên 4 bậc cao nhất (3, 4, 5, 6) trước thì thắng.</li>
          </ol>
          <p className="mt-3 text-xs font-semibold" style={{ color: PK.inkSoft }}>
            Mẹo: kéo để xoay bàn 3D, chụm / cuộn để phóng to. Chạm ngựa đang nhún để đi, hoặc bấm nút nước đi bên dưới.
          </p>
        </Card>
      )}

      {tab === "online" && (
        <div className="space-y-5">
          <Card>
            <Title>Ghép bàn nhanh</Title>
            <button type="button" disabled={queue !== null} onClick={() => void quick()} className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left transition hover:brightness-105 disabled:opacity-60" style={{ border: `1.5px solid ${PK.gold}` }}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: PK.accent }}>
                <Zap className="h-6 w-6" />
              </span>
              <span className="min-w-0">
                <b className="block text-lg">Tìm bàn</b>
                <span className="text-xs font-semibold" style={{ color: PK.inkSoft }}>
                  Đủ 4 người là vào bàn · chờ lâu thì thêm máy cho đủ
                </span>
              </span>
            </button>
            {queue !== null && (
              <div className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "rgba(242,193,78,.25)", border: `1px solid ${PK.gold2}` }}>
                <Loader2 className="h-5 w-5 animate-spin" style={{ color: PK.accent }} />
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
                {[0, 1, 2, 3].map((k) => (
                  <Pick key={k} on={bots === k} onClick={() => setBots(k)} className="text-center">
                    {k === 0 ? "Không" : `${k} máy`}
                  </Pick>
                ))}
              </div>
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input type="checkbox" className="h-4 w-4 accent-[#e53935]" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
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
              if (c.length === 6) router.push(`/games/cangua/room/${c}`);
              else toast.error("Mã phòng gồm 6 ký tự");
            }}
          >
            <Hash className="h-5 w-5 shrink-0" style={{ color: PK.accent }} />
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="Nhập mã phòng" aria-label="Mã phòng" className="w-full min-w-0 bg-transparent font-mono text-xl font-bold tracking-[0.3em] outline-none placeholder:font-sans placeholder:text-base placeholder:tracking-normal placeholder:text-[#a8857a]" />
            <button type="submit" className="shrink-0 rounded-xl px-4 py-2 font-black text-white" style={{ background: PK.accent }}>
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
                  return (
                    <li key={r.code} className="flex items-center gap-2 py-2 text-sm" style={{ borderBottom: "1px dashed rgba(0,0,0,.18)" }}>
                      <span className="font-mono text-sm font-black tracking-widest" style={{ color: PK.accent }}>
                        {r.code}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {r.settings.turnSeconds}s · {r.players.map((p) => p.name).join(", ")}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-bold opacity-70">
                        <Users className="h-3.5 w-3.5" /> {r.players.length}/{PK_MAX_ROOM}
                      </span>
                      <button type="button" disabled={!open} onClick={() => router.push(`/games/cangua/room/${r.code}`)} className="rounded-lg px-2.5 py-1 text-xs font-bold text-white disabled:opacity-40" style={{ background: open ? PK.accent : "#8a7a6a" }}>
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
