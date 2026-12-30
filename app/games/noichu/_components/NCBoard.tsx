"use client";

/** BÀN NỐI CHỮ BOM: người chơi xếp vòng tròn quanh quả bom · từ hiện tại · ô gõ của người cầm bom · chuỗi từ */
import { useEffect, useRef, useState } from "react";
import { Heart, Skull } from "lucide-react";
import { useRoom } from "../../monopoly/_context/RoomContext";
import type { PartyGameConfig } from "../../_shared/party/config";
import { useAct, useNow, usePartyFx, usePartyState } from "../../_shared/party/hooks";
import { PartyLayout } from "../../_shared/party/PartyLayout";
import { Results } from "../../_shared/party/Results";
import { partySound } from "../../_shared/party/sound";
import { glass } from "../../_shared/party/theme";
import { Avatar, Display, TimerRing } from "../../_shared/party/ui";

interface NCPlayerView {
  userId: string;
  name: string;
  lives: number;
  out: boolean;
  spectator: boolean;
  left: boolean;
  words: number;
  connected: boolean;
}
export interface NCView {
  phase: "intro" | "play" | "boom" | "over";
  phaseUntil: number;
  round: number;
  settings: { lives: number; turnSeconds: number; fuse: string; dict: string };
  holder: string;
  isHolder: boolean;
  word: string;
  need: string;
  options: number;
  turnAt: number;
  turnId: number;
  roundStart: number;
  history: { userId: string; word: string }[];
  usedCount: number;
  boom: { userId: string; out: boolean; word: string } | null;
  winner: string | null;
  players: NCPlayerView[];
  ranking: string[];
}

const KEYFRAMES = `
@keyframes nb-shake { 0%,100% { transform: translate(0,0) rotate(0) } 25% { transform: translate(-2px,1px) rotate(-3deg) } 50% { transform: translate(2px,-1px) rotate(2deg) } 75% { transform: translate(-1px,-2px) rotate(-2deg) } }
@keyframes nb-spark { 0%,100% { transform: scale(1); opacity: 1 } 50% { transform: scale(1.5); opacity: .6 } }
@keyframes nb-burst { 0% { transform: scale(.2); opacity: 1 } 70% { opacity: .9 } 100% { transform: scale(2.6); opacity: 0 } }
@keyframes nb-pop { 0% { transform: scale(.6); opacity: 0 } 60% { transform: scale(1.08); opacity: 1 } 100% { transform: scale(1) } }
@keyframes nb-no { 0%,100% { transform: translateX(0) } 20%,60% { transform: translateX(-8px) } 40%,80% { transform: translateX(8px) } }
@keyframes nb-no2 { 0%,100% { transform: translateX(0) } 20%,60% { transform: translateX(-8px) } 40%,80% { transform: translateX(8px) } }
@media (prefers-reduced-motion: reduce) { .nb-motion { animation: none !important } }
`;

/** Quả bom SVG: lắc mạnh dần theo thời gian của vòng, tia lửa ở ngòi */
function Bomb({ heat, angle, color }: { heat: number; angle: number; color: string }) {
  const speed = Math.max(0.12, 0.7 - heat * 0.55);
  return (
    <div className="relative h-28 w-28 sm:h-36 sm:w-36">
      {/* kim chỉ người cầm bom */}
      <div className="absolute inset-0 transition-transform duration-500 ease-out" style={{ transform: `rotate(${angle}deg)` }} aria-hidden>
        <div className="absolute left-1/2 top-[-34%] h-[30%] w-1.5 -translate-x-1/2 rounded-full" style={{ background: `linear-gradient(180deg, ${color}, transparent)` }} />
      </div>
      <svg viewBox="0 0 120 120" className="nb-motion h-full w-full drop-shadow-[0_12px_24px_rgba(0,0,0,.55)]" style={{ animation: `nb-shake ${speed}s infinite` }} aria-hidden>
        <defs>
          <radialGradient id="nb-body" cx="38%" cy="35%" r="70%">
            <stop offset="0" stopColor="#5b5f78" />
            <stop offset=".55" stopColor="#25273a" />
            <stop offset="1" stopColor="#0d0e18" />
          </radialGradient>
        </defs>
        <path d="M72 26 C 80 12, 92 10, 100 14" fill="none" stroke="#c9a46a" strokeWidth="4" strokeLinecap="round" />
        <rect x="58" y="22" width="20" height="14" rx="3" transform="rotate(28 68 29)" fill="#3a3d55" />
        <circle cx="58" cy="68" r="42" fill="url(#nb-body)" />
        <ellipse cx="44" cy="50" rx="11" ry="7" fill="#fff" opacity=".22" transform="rotate(-30 44 50)" />
        <g className="nb-motion" style={{ transformOrigin: "101px 13px", animation: "nb-spark .25s infinite" }}>
          <circle cx="101" cy="13" r="7" fill="#ffd166" />
          <circle cx="101" cy="13" r="3.5" fill="#fff" />
          <path d="M101 2v6M112 13h-6M109 5l-4 4M93 5l4 4" stroke="#ff7a45" strokeWidth="2" strokeLinecap="round" />
        </g>
        {heat > 0.6 && <circle cx="58" cy="68" r="42" fill="#ff3b30" opacity={(heat - 0.6) * 0.6} />}
      </svg>
    </div>
  );
}

export default function NCBoard({ cfg }: { cfg: PartyGameConfig }) {
  const { myUserId, room } = useRoom();
  const { view: v, offset } = usePartyState<NCView>();
  const act = useAct();
  const theme = cfg.theme;
  const live = !!v && v.phase !== "over";
  const now = useNow(live, 100);
  const [draft, setDraft] = useState<{ turnId: number; text: string } | null>(null);
  const [typing, setTyping] = useState<{ turnId: number; text: string } | null>(null);
  const [bad, setBad] = useState<{ turnId: number; n: number; msg: string }>({ turnId: -1, n: 0, msg: "" });
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const lastSend = useRef(0);
  const pendingSend = useRef<ReturnType<typeof setTimeout> | null>(null);

  usePartyFx<{ text: string; turnId: number }>((_, d) => setTyping({ turnId: d.turnId, text: d.text }));

  // âm thanh theo diễn biến
  const prev = useRef<{ turnId: number; phase: string; holder: string } | null>(null);
  useEffect(() => {
    if (!v) return;
    const p = prev.current;
    prev.current = { turnId: v.turnId, phase: v.phase, holder: v.holder };
    if (!p) return;
    if (v.phase === "boom" && p.phase !== "boom") partySound.play("boom");
    else if (v.phase === "over" && p.phase !== "over") partySound.play("win");
    else if (v.phase === "play" && p.phase !== "play") partySound.play("start");
    else if (v.turnId !== p.turnId && v.phase === "play") partySound.play(v.holder === myUserId ? "turn" : "pass");
  }, [v, myUserId]);

  const turnLeft = v && now ? (v.turnAt - (now + offset)) / 1000 : (v?.settings.turnSeconds ?? 0);
  const lastTick = useRef(-1);
  useEffect(() => {
    if (!v || v.phase !== "play" || !v.isHolder) return;
    const s = Math.ceil(turnLeft);
    if (s <= 3 && s > 0 && s !== lastTick.current) {
      lastTick.current = s;
      partySound.play("tick");
    }
  }, [turnLeft, v]);

  if (!v || !room)
    return (
      <PartyLayout cfg={cfg} over={false}>
        <p className="p-8 text-center text-white/70">Đang vào bàn…</p>
      </PartyLayout>
    );

  const seatOf = (uid: string) => room.players.find((p) => p.userId === uid)?.seat ?? v.players.findIndex((p) => p.userId === uid);
  const nameOf = (uid: string) => v.players.find((p) => p.userId === uid)?.name ?? "?";
  const ring = v.players.filter((p) => !p.spectator);
  const holderIdx = Math.max(0, ring.findIndex((p) => p.userId === v.holder));
  const angle = ring.length ? (holderIdx / ring.length) * 360 : 0;
  // độ "nóng" của bom: thời gian đã trôi trong vòng so với ngòi dài trung bình (không lộ ngòi thật)
  const avgFuse = v.settings.fuse === "short" ? 15 : v.settings.fuse === "long" ? 40 : 26;
  const heat = v.phase === "play" && now ? Math.min(1, (now + offset - v.roundStart) / 1000 / avgFuse) : v.phase === "boom" ? 1 : 0;
  const me = v.players.find((p) => p.userId === myUserId);
  const value = draft && draft.turnId === v.turnId ? draft.text : `${v.need} `;
  // lỗi chỉ thuộc về lượt đã gõ sai, không mang sang lượt sau
  const wrong = bad.turnId === v.turnId ? bad : null;
  const shownTyping = typing && typing.turnId === v.turnId ? typing.text : "";

  const sendTyping = (text: string) => {
    const go = () => {
      lastSend.current = Date.now();
      void act("type", { text }, { silent: true });
    };
    if (pendingSend.current) clearTimeout(pendingSend.current);
    if (Date.now() - lastSend.current > 140) go();
    else pendingSend.current = setTimeout(go, 140);
  };
  const submit = async () => {
    partySound.unlock();
    // mạng có độ trễ: đang chờ máy chủ trả lời thì không gửi lần hai (lần hai sẽ bị báo "Bom không ở trên tay bạn")
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    if (pendingSend.current) clearTimeout(pendingSend.current);
    const turnId = v.turnId;
    const r = await act<{ word: string }>("submit", { text: value }, { silent: true });
    sendingRef.current = false;
    setSending(false);
    if (r.ok) partySound.play("correct");
    else if (prev.current?.turnId === turnId) {
      partySound.play("wrong");
      setBad((b) => ({ turnId, n: b.n + 1, msg: r.error ?? "Từ không hợp lệ" }));
    }
  };

  if (v.phase === "over") {
    const rows = v.ranking.map((uid) => {
      const p = v.players.find((x) => x.userId === uid)!;
      return { userId: uid, name: p.name, seat: seatOf(uid), value: uid === v.winner ? "🏆" : p.lives > 0 ? `${p.lives}❤️` : "💀", note: `${p.words} từ đã nối`, highlight: uid === v.winner };
    });
    return (
      <PartyLayout cfg={cfg} over subtitle={`Vòng ${v.round}`}>
        <style>{KEYFRAMES}</style>
        <div className="py-4">
          <Results cfg={cfg} title={v.winner ? `${nameOf(v.winner)} trụ lại cuối cùng!` : "Hết ván!"} subtitle={`${v.usedCount} từ đã được nối trong ván`} rows={rows} />
        </div>
      </PartyLayout>
    );
  }

  const [first, second] = v.word.split(" ");
  return (
    <PartyLayout cfg={cfg} over={false} subtitle={v.round ? `Vòng ${v.round}` : "Chuẩn bị"}>
      <style>{KEYFRAMES}</style>
      <div className="flex flex-col gap-3">
        {/* từ hiện tại */}
        <section className={`${glass} flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6`}>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Từ hiện tại</p>
            <p className="text-3xl sm:text-5xl" aria-live="polite">
              {v.word ? (
                <Display>
                  <span className="text-white/75">{first} </span>
                  <span style={{ color: theme.accent2 }}>{second}</span>
                </Display>
              ) : (
                <Display className="text-white/50">…</Display>
              )}
            </p>
          </div>
          {v.phase === "play" && (
            <div className="text-right">
              <p className="text-xs font-semibold text-white/50">Nối bằng</p>
              <p className="rounded-xl px-3 py-1 text-2xl font-black" style={{ background: `${theme.accent}26`, color: theme.accent2 }}>
                {v.need} …
              </p>
              {v.settings.dict === "strict" && <p className="mt-1 text-[11px] text-white/45">{v.options > 0 ? `${v.options} từ trong từ điển còn nối được` : "từ điển hết từ — gõ từ bất kỳ hợp lệ"}</p>}
            </div>
          )}
        </section>

        {/* vòng người chơi quanh quả bom */}
        <section className={`${glass} relative overflow-hidden p-3`}>
          <div className="relative mx-auto aspect-square w-full max-w-[540px]">
            {ring.map((p, i) => {
              const a = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
              const x = 50 + Math.cos(a) * 40;
              const y = 50 + Math.sin(a) * 40;
              const isHolder = p.userId === v.holder && v.phase !== "intro";
              return (
                <div key={p.userId} className="absolute flex w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 text-center sm:w-28" style={{ left: `${x}%`, top: `${y}%` }}>
                  <div className="relative">
                    <Avatar name={p.name} index={seatOf(p.userId)} size={isHolder ? 52 : 42} dim={p.out || !p.connected} ring={isHolder ? theme.accent : p.userId === myUserId ? "rgba(255,255,255,.5)" : undefined} />
                    {p.out && <Skull className="absolute -right-1 -top-1 h-5 w-5 text-white/80" aria-label="Đã bị loại" />}
                  </div>
                  <p className={`w-full truncate text-xs font-bold ${p.out ? "text-white/40 line-through" : ""}`}>{p.userId === myUserId ? "Bạn" : p.name}</p>
                  <div className="flex gap-0.5" aria-label={`${p.lives} tim`}>
                    {Array.from({ length: v.settings.lives }, (_, k) => (
                      <Heart key={k} className="h-3.5 w-3.5" fill={k < p.lives ? "#ff4d6d" : "transparent"} stroke={k < p.lives ? "#ff4d6d" : "rgba(255,255,255,.3)"} />
                    ))}
                  </div>
                  {isHolder && shownTyping && !v.isHolder && <p className="max-w-full truncate rounded-lg bg-black/40 px-2 py-0.5 font-mono text-xs">{shownTyping}▌</p>}
                </div>
              );
            })}
            <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2">
              {v.phase === "intro" ? (
                <div className="nb-motion text-center" style={{ animation: "nb-pop .4s" }}>
                  <p className="text-sm font-semibold text-white/60">Chuẩn bị</p>
                  <Display className="text-6xl">{Math.max(1, Math.ceil((v.phaseUntil - (now + offset)) / 1000))}</Display>
                </div>
              ) : (
                <>
                  <Bomb heat={heat} angle={angle} color={theme.accent} />
                  {v.phase === "play" && <TimerRing left={turnLeft} total={v.settings.turnSeconds} color={theme.accent2} />}
                </>
              )}
            </div>
            {v.phase === "boom" && v.boom && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="alert">
                <div className="nb-motion absolute h-40 w-40 rounded-full" style={{ background: "radial-gradient(circle, #fff 0%, #ffd166 25%, #ff7a45 50%, transparent 70%)", animation: "nb-burst .9s ease-out forwards" }} />
                <div className="nb-motion relative rounded-2xl bg-black/70 px-5 py-3 text-center backdrop-blur" style={{ animation: "nb-pop .4s .2s both" }}>
                  <Display className="text-4xl" style={{ color: theme.accent }}>
                    BÙM!
                  </Display>
                  <p className="mt-1 text-sm font-semibold">
                    {nameOf(v.boom.userId)} {v.boom.out ? "bị loại 💀" : "mất 1 tim"}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ô gõ */}
        <section className={`${glass} p-3 sm:p-4`}>
          {me?.spectator ? (
            <p className="py-2 text-center text-sm text-white/65">Bạn vào giữa ván — đang xem, chờ ván sau nhé.</p>
          ) : v.phase === "play" && v.isHolder ? (
            <form
              key={v.turnId}
              className="nb-motion space-y-2"
              style={wrong ? { animation: `${wrong.n % 2 ? "nb-no" : "nb-no2"} .35s` } : undefined}
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <label htmlFor="nb-input" className="block text-sm font-bold" style={{ color: theme.accent2 }}>
                💣 Bom trên tay bạn! Gõ từ bắt đầu bằng “{v.need}”
              </label>
              <div className="flex gap-2">
                <input
                  id="nb-input"
                  autoFocus
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  value={value}
                  maxLength={30}
                  onChange={(e) => {
                    setDraft({ turnId: v.turnId, text: e.target.value });
                    sendTyping(e.target.value);
                  }}
                  className="min-h-14 min-w-0 flex-1 rounded-2xl border-2 bg-black/30 px-4 text-2xl font-bold outline-none"
                  style={{ borderColor: theme.accent }}
                />
                <button type="submit" disabled={sending} className="min-h-14 rounded-2xl px-5 text-lg font-extrabold transition hover:brightness-110 active:translate-y-px disabled:opacity-60" style={{ background: theme.accent, color: theme.onAccent }}>
                  Nối!
                </button>
              </div>
              {wrong && (
                <p className="text-sm font-semibold text-[#ff8a8a]" role="alert">
                  {wrong.msg}
                </p>
              )}
            </form>
          ) : (
            <p className="py-2 text-center text-sm text-white/70">
              {v.phase === "play" ? (
                <>
                  <b style={{ color: theme.accent2 }}>{nameOf(v.holder)}</b> đang cầm bom… {me?.out ? "(bạn đã bị loại, ngồi xem nhé)" : "chuẩn bị tinh thần!"}
                </>
              ) : v.phase === "boom" ? (
                "Vòng mới sắp bắt đầu…"
              ) : (
                "Ván sắp bắt đầu — làm nóng ngón tay đi!"
              )}
            </p>
          )}
        </section>

        {/* chuỗi từ của vòng */}
        {v.history.length > 0 && (
          <section className={`${glass} p-3`}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/50">Chuỗi từ vòng này</p>
            <ol className="flex flex-wrap items-center gap-1.5 text-sm">
              {v.history.map((h, i) => (
                <li key={`${h.word}-${i}`} className="flex items-center gap-1.5">
                  {i > 0 && <span className="text-white/30">→</span>}
                  <span className="rounded-lg bg-white/10 px-2 py-1 font-semibold" title={h.userId ? nameOf(h.userId) : "Từ mở màn"}>
                    {h.word}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </PartyLayout>
  );
}
