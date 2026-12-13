"use client";

/** SẢNH GAME NHÓM dùng chung: ghép nhanh · tạo phòng (cài đặt riêng từng game) · vào bằng mã · phòng đang mở · luật chơi */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Hash, Loader2, Lock, Plus, RefreshCw, Users, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit, waitForSocket } from "@/lib/monopolySocket";
import type { PartyGameConfig } from "./config";
import { partySound } from "./sound";
import { glass, partyFont, tile } from "./theme";
import type { PartyPublicRoom } from "./types";
import { Display, Toggle } from "./ui";

export default function PartyLobby({ cfg }: { cfg: PartyGameConfig }) {
  const router = useRouter();
  const { prefix, path, theme } = cfg;
  const [rooms, setRooms] = useState<PartyPublicRoom[]>([]);
  const [code, setCode] = useState("");
  const [queue, setQueue] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [settings, setSettings] = useState<Record<string, unknown>>(cfg.defaults);
  const [isPrivate, setIsPrivate] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!(await waitForSocket())) return;
    const r = await monoEmit<PartyPublicRoom[]>(`${prefix}:list`);
    if (r.ok) setRooms(r.data ?? []);
  }, [prefix]);
  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const t = setInterval(() => void refresh(), 8000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [refresh]);
  useEffect(() => {
    const onMatched = ({ code }: { code: string }) => {
      setQueue(null);
      partySound.play("start");
      toast.success("Đã có phòng — vào chơi thôi!");
      router.push(`${path}/room/${code}`);
    };
    socket.on(`${prefix}:matched`, onMatched);
    return () => {
      socket.off(`${prefix}:matched`, onMatched);
    };
  }, [router, prefix, path]);
  useEffect(() => () => void monoEmit(`${prefix}:quick:cancel`), [prefix]);
  useEffect(() => {
    if (queue === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [queue]);

  const quick = async () => {
    partySound.unlock();
    if (!(await waitForSocket())) return toast.error("Chưa kết nối được máy chủ");
    const res = await monoEmit(`${prefix}:quick`);
    if (!res.ok) return toast.error(res.error ?? "Không vào hàng chờ được");
    const since = Date.now();
    setNow(since);
    setQueue(since);
  };
  const cancel = async () => {
    await monoEmit(`${prefix}:quick:cancel`);
    setQueue(null);
  };
  const create = async () => {
    partySound.unlock();
    setBusy(true);
    const r = await monoEmit<{ room: { code: string } }>(`${prefix}:create`, { ...settings, isPrivate });
    setBusy(false);
    if (!r.ok || !r.data) return toast.error(r.error ?? "Không tạo được phòng");
    router.push(`${path}/room/${r.data.room.code}`);
  };
  const waited = queue !== null ? Math.max(0, Math.round((now - queue) / 1000)) : 0;
  const { SettingsFields } = cfg;

  return (
    <div className={`${partyFont.className} min-h-dvh text-white`} style={{ background: theme.bg }}>
      <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-5 sm:py-8">
        <Link href="/games" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-white/60 transition hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Khu vực trò chơi
        </Link>

        {/* tiêu đề */}
        <section className={`${glass} relative overflow-hidden p-5 sm:p-8`}>
          <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full opacity-40 blur-3xl" style={{ background: theme.accent }} aria-hidden />
          <div className="pointer-events-none absolute -bottom-16 right-24 h-40 w-40 rounded-full opacity-30 blur-3xl" style={{ background: theme.accent2 }} aria-hidden />
          <div className="relative flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.22em]" style={{ color: theme.accent2 }}>
                {cfg.kicker}
              </p>
              <h1 className="mt-1 text-4xl sm:text-6xl">
                <Display>{cfg.title}</Display>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">{cfg.description}</p>
            </div>
            <span className="hidden text-7xl drop-shadow-[0_8px_24px_rgba(0,0,0,.5)] sm:block sm:text-8xl" aria-hidden>
              {cfg.emoji}
            </span>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            {cfg.Extra && <cfg.Extra />}
            {/* ghép nhanh */}
            <section className={`${glass} p-4 sm:p-5`}>
              <button type="button" disabled={queue !== null} onClick={() => void quick()} className="group flex w-full items-center gap-4 rounded-2xl p-3 text-left transition hover:bg-white/5 disabled:opacity-70">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl transition group-hover:scale-105" style={{ background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`, color: theme.onAccent }}>
                  <Zap className="h-7 w-7" />
                </span>
                <span className="min-w-0">
                  <b className="block text-lg">Ghép phòng nhanh</b>
                  <span className="text-sm text-white/60">Vào bàn đang chơi còn chỗ, hoặc mở bàn mới khi đủ người</span>
                </span>
              </button>
              {queue !== null && (
                <div className={`${tile} mt-3 flex items-center gap-3 px-3 py-2.5 text-sm`} role="status">
                  <Loader2 className="h-5 w-5 animate-spin" style={{ color: theme.accent }} />
                  <span className="flex-1">
                    Đang tìm người chơi… <b className="tabular-nums">{waited}s</b>
                    {waited > 20 ? " — rủ bạn bè vào cho nhanh nhé!" : ""}
                  </span>
                  <button type="button" onClick={() => void cancel()} className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-xs font-bold hover:bg-white/20">
                    <X className="h-3.5 w-3.5" /> Huỷ
                  </button>
                </div>
              )}
            </section>

            {/* tạo phòng */}
            <section className={`${glass} space-y-4 p-4 sm:p-5`}>
              <h2 className="text-xl font-extrabold">Tạo phòng</h2>
              <SettingsFields value={settings} onChange={(p) => setSettings((s) => ({ ...s, ...p }))} />
              <Toggle checked={isPrivate} onChange={setIsPrivate} theme={theme}>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4" /> Phòng riêng (chỉ vào bằng mã)
                </span>
              </Toggle>
              <button
                type="button"
                onClick={() => void create()}
                disabled={busy}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold transition hover:brightness-110 active:translate-y-px disabled:opacity-60"
                style={{ background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`, color: theme.onAccent, boxShadow: `0 8px 24px -8px ${theme.accent}` }}
              >
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />} Tạo phòng
              </button>
            </section>
          </div>

          <div className="space-y-5">
            {/* vào bằng mã */}
            <form
              className={`${glass} flex items-center gap-2 p-2 pl-4`}
              onSubmit={(e) => {
                e.preventDefault();
                const c = code.trim().toUpperCase();
                if (c.length === 6) router.push(`${path}/room/${c}`);
                else toast.error("Mã phòng gồm 6 ký tự");
              }}
            >
              <Hash className="h-5 w-5 shrink-0 text-white/50" />
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={6}
                placeholder="Nhập mã phòng"
                aria-label="Mã phòng"
                className="min-h-11 w-full min-w-0 bg-transparent font-mono text-xl font-bold tracking-[0.3em] outline-none placeholder:font-sans placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-white/40"
              />
              <button type="submit" className="min-h-11 shrink-0 rounded-xl px-5 font-extrabold transition hover:brightness-110" style={{ background: theme.accent, color: theme.onAccent }}>
                Vào
              </button>
            </form>

            {/* phòng đang mở */}
            <section className={`${glass} p-4 sm:p-5`}>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xl font-extrabold">Phòng đang mở</h2>
                <button type="button" onClick={() => void refresh()} aria-label="Làm mới danh sách phòng" className="flex h-10 w-10 items-center justify-center rounded-xl text-white/70 transition hover:rotate-90 hover:bg-white/10 hover:text-white">
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
              {rooms.length === 0 ? (
                <p className="py-6 text-center text-sm text-white/55">
                  <span className="mb-1 block text-3xl" aria-hidden>
                    {cfg.emoji}
                  </span>
                  Chưa có phòng nào — tạo phòng rồi gửi mã cho bạn bè
                </p>
              ) : (
                <ul className="divide-y divide-white/10">
                  {rooms.map((r) => {
                    const open = r.players.length < r.maxPlayers;
                    return (
                      <li key={r.code} className="flex items-center gap-3 py-2.5 text-sm">
                        <span className="font-mono font-black tracking-widest" style={{ color: theme.accent }}>
                          {r.code}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{r.players.map((p) => p.name).join(", ")}</span>
                          <span className="block truncate text-xs text-white/50">{cfg.summary(r.settings)}</span>
                        </span>
                        <span className="flex items-center gap-1 text-xs font-bold text-white/60">
                          <Users className="h-3.5 w-3.5" /> {r.players.length}/{r.maxPlayers}
                        </span>
                        <button type="button" disabled={!open} onClick={() => router.push(`${path}/room/${r.code}`)} className="min-h-9 rounded-lg px-3 text-xs font-extrabold transition disabled:opacity-40" style={{ background: open ? theme.accent : "rgba(255,255,255,.15)", color: open ? theme.onAccent : "#fff" }}>
                          {open ? (r.status === "lobby" ? "Vào" : "Vào xem") : "Đầy"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* luật chơi */}
            <section className={`${glass} p-4 sm:p-5`}>
              <h2 className="mb-3 text-xl font-extrabold">Cách chơi</h2>
              <ul className="space-y-2.5">
                {cfg.rules.map((r, i) => (
                  <li key={i} className="flex gap-3 text-sm leading-relaxed text-white/80">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-base" aria-hidden>
                      {r.icon}
                    </span>
                    <span className="pt-1">{r.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
