"use client";

/** BÀN ĐẤU TRÍ SIÊU TỐC: câu hỏi · 4 đáp án · quyền trợ giúp · ai đã trả lời · bảng điểm */
import { useEffect, useRef } from "react";
import { Check, Flame, Scissors, X } from "lucide-react";
import { useRoom } from "../../monopoly/_context/RoomContext";
import type { PartyGameConfig } from "../../_shared/party/config";
import { useAct, useNow, usePartyState } from "../../_shared/party/hooks";
import { PartyLayout } from "../../_shared/party/PartyLayout";
import { Results } from "../../_shared/party/Results";
import { partySound } from "../../_shared/party/sound";
import { glass } from "../../_shared/party/theme";
import { Avatar, Display, TimerRing } from "../../_shared/party/ui";

interface DTPlayerView {
  userId: string;
  name: string;
  score: number;
  streak: number;
  correct: number;
  spectator: boolean;
  left: boolean;
  connected: boolean;
  answered: boolean;
  gain: number;
  doubled: boolean;
}
interface DTView {
  phase: "ready" | "question" | "reveal" | "over";
  phaseUntil: number;
  seconds: number;
  index: number;
  total: number;
  question: { cat: string; prompt: string; options: string[] } | null;
  correct: number | null;
  counts: number[] | null;
  myAnswer: number | null;
  myGain: number | null;
  hidden: number[];
  doubled: boolean;
  me: { spectator: boolean; usedHalf: boolean; usedDouble: boolean; streak: number } | null;
  players: DTPlayerView[];
}

const LETTERS = ["A", "B", "C", "D"];
const COLORS = ["#ff7a45", "#4cc9f0", "#34d399", "#a78bfa"];

const KEYFRAMES = `
@keyframes dt-pop { 0% { transform: scale(.85); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
@keyframes dt-rise { 0% { transform: translateY(8px); opacity: 0 } 100% { transform: translateY(0); opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .dt-motion { animation: none !important } }
`;

export default function DTBoard({ cfg }: { cfg: PartyGameConfig }) {
  const { myUserId, room } = useRoom();
  const { view: v, offset } = usePartyState<DTView>();
  const act = useAct();
  const theme = cfg.theme;
  const now = useNow(!!v && v.phase !== "over", 100);
  const left = v && now ? (v.phaseUntil - (now + offset)) / 1000 : (v?.seconds ?? 0);

  // âm thanh
  const prev = useRef<{ phase: string; index: number } | null>(null);
  useEffect(() => {
    if (!v) return;
    const p = prev.current;
    prev.current = { phase: v.phase, index: v.index };
    if (!p) return;
    if (v.phase === "question" && (p.phase !== "question" || p.index !== v.index)) partySound.play("start");
    if (v.phase === "reveal" && p.phase !== "reveal") partySound.play(v.myAnswer !== null && v.myAnswer === v.correct ? "correct" : v.myAnswer === null ? "reveal" : "wrong");
    if (v.phase === "over" && p.phase !== "over") partySound.play("win");
  }, [v]);
  const lastTick = useRef(-1);
  useEffect(() => {
    if (!v || v.phase !== "question" || v.myAnswer !== null) return;
    const s = Math.ceil(left);
    if (s <= 3 && s > 0 && s !== lastTick.current) {
      lastTick.current = s;
      partySound.play("tick");
    }
  }, [left, v]);

  if (!v || !room)
    return (
      <PartyLayout cfg={cfg} over={false}>
        <p className="p-8 text-center text-white/70">Đang vào phòng thi…</p>
      </PartyLayout>
    );

  const seatOf = (uid: string) => room.players.find((p) => p.userId === uid)?.seat ?? v.players.findIndex((p) => p.userId === uid);
  const ranked = v.players.filter((p) => !p.spectator).sort((a, b) => b.score - a.score);
  const spectator = !!v.me?.spectator;

  if (v.phase === "over") {
    const rows = ranked.map((p) => ({ userId: p.userId, name: p.name, seat: seatOf(p.userId), value: p.score.toLocaleString("vi-VN"), note: `Đúng ${p.correct}/${v.total} câu${p.left ? " · đã rời" : ""}` }));
    return (
      <PartyLayout cfg={cfg} over subtitle={`${v.total} câu`}>
        <div className="py-4">
          <Results cfg={cfg} title={ranked[0] ? `${ranked[0].name} vô địch!` : "Hết ván!"} subtitle="Bảng xếp hạng chung cuộc" rows={rows} />
        </div>
      </PartyLayout>
    );
  }

  const q = v.question;
  const reveal = v.phase === "reveal";
  const totalAnswers = v.counts?.reduce((a, b) => a + b, 0) ?? 0;
  const canAnswer = v.phase === "question" && v.myAnswer === null && !spectator;
  const answer = (i: number) => {
    if (!canAnswer || v.hidden.includes(i)) return;
    partySound.unlock();
    partySound.play("pop");
    void act("answer", { index: i });
  };

  return (
    <PartyLayout cfg={cfg} over={false} subtitle={v.index >= 0 ? `Câu ${v.index + 1}/${v.total}` : "Chuẩn bị"}>
      <style>{KEYFRAMES}</style>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_240px]">
        <div className="flex min-w-0 flex-col gap-3">
          {v.phase === "ready" || !q ? (
            <section className={`${glass} flex min-h-[340px] flex-col items-center justify-center gap-2 p-6 text-center`}>
              <p className="text-sm font-semibold text-white/60">Câu hỏi đầu tiên sắp hiện</p>
              <Display className="dt-motion text-8xl" style={{ color: theme.accent, animation: "dt-pop .35s" }}>
                {Math.max(1, Math.ceil(left))}
              </Display>
              <p className="text-sm text-white/55">{v.total} câu · {v.seconds} giây mỗi câu</p>
            </section>
          ) : (
            <>
              {/* câu hỏi */}
              <section key={v.index} className={`${glass} dt-motion overflow-hidden`} style={{ animation: "dt-rise .3s" }}>
                <div className="h-1.5 w-full bg-white/10">
                  <div className="h-full transition-[width] duration-100 ease-linear" style={{ width: `${v.phase === "question" ? Math.max(0, Math.min(100, (left / v.seconds) * 100)) : 0}%`, background: left <= 3 ? "#ff4d4f" : `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})` }} />
                </div>
                <div className="flex items-start gap-3 p-4 sm:p-6">
                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: `${theme.accent2}33`, color: theme.accent2 }}>
                      {q.cat}
                    </span>
                    <h2 className="mt-2 text-xl font-extrabold leading-snug sm:text-2xl">{q.prompt}</h2>
                  </div>
                  {v.phase === "question" && <TimerRing left={left} total={v.seconds} color={theme.accent} size={52} />}
                </div>
              </section>

              {/* đáp án */}
              <section className="grid gap-2.5 sm:grid-cols-2" aria-label="Các đáp án">
                {q.options.map((opt, i) => {
                  const hidden = v.hidden.includes(i);
                  const mine = v.myAnswer === i;
                  const right = reveal && v.correct === i;
                  const wrongMine = reveal && mine && v.correct !== i;
                  const pct = reveal && totalAnswers ? Math.round(((v.counts?.[i] ?? 0) / totalAnswers) * 100) : 0;
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={!canAnswer || hidden}
                      onClick={() => answer(i)}
                      aria-pressed={mine}
                      className="relative flex min-h-[72px] items-center gap-3 overflow-hidden rounded-2xl border-2 p-3 text-left transition enabled:hover:-translate-y-0.5 enabled:active:translate-y-0 disabled:cursor-default"
                      style={{
                        borderColor: right ? "#34d399" : wrongMine ? "#ff4d4f" : mine ? COLORS[i] : "rgba(255,255,255,.1)",
                        background: right ? "rgba(52,211,153,.18)" : wrongMine ? "rgba(255,77,79,.16)" : mine ? `${COLORS[i]}2e` : "rgba(255,255,255,.06)",
                        opacity: hidden ? 0.25 : reveal && !right && !mine ? 0.55 : 1,
                      }}
                    >
                      {reveal && <span className="absolute inset-y-0 left-0 bg-white/[0.07] transition-[width] duration-700" style={{ width: `${pct}%` }} aria-hidden />}
                      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-black" style={{ background: COLORS[i], color: "#0b0b18" }}>
                        {right ? <Check className="h-5 w-5" /> : wrongMine ? <X className="h-5 w-5" /> : LETTERS[i]}
                      </span>
                      <span className={`relative flex-1 text-base font-bold sm:text-lg ${hidden ? "line-through" : ""}`}>{opt}</span>
                      {reveal && <span className="relative text-sm font-black tabular-nums text-white/70">{v.counts?.[i] ?? 0}</span>}
                    </button>
                  );
                })}
              </section>

              {/* trợ giúp & trạng thái của mình */}
              <section className={`${glass} flex flex-wrap items-center gap-2 p-3`}>
                {spectator ? (
                  <p className="text-sm text-white/65">Bạn vào giữa ván — đang xem, chờ ván sau nhé.</p>
                ) : (
                  <>
                    <button type="button" disabled={!canAnswer || !!v.me?.usedHalf} onClick={() => void act("half")} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 text-sm font-bold transition hover:bg-white/20 disabled:opacity-40">
                      <Scissors className="h-4 w-4" /> Loại 2 {v.me?.usedHalf && "· đã dùng"}
                    </button>
                    <button
                      type="button"
                      disabled={!canAnswer || !!v.me?.usedDouble}
                      onClick={() => void act("double")}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-bold transition disabled:opacity-40"
                      style={v.doubled ? { background: theme.accent2, color: "#120b24", borderColor: theme.accent2 } : { borderColor: "rgba(255,255,255,.15)", background: "rgba(255,255,255,.1)" }}
                    >
                      ✖️2 Nhân đôi {v.doubled ? "· đang bật" : v.me?.usedDouble ? "· đã dùng" : ""}
                    </button>
                    {!!v.me?.streak && v.me.streak > 1 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/20 px-2.5 py-1 text-sm font-bold text-orange-300">
                        <Flame className="h-4 w-4" /> Chuỗi {v.me.streak}
                      </span>
                    )}
                    <span className="ml-auto text-sm font-semibold text-white/70" aria-live="polite">
                      {reveal ? (v.myGain ? <b className="text-emerald-300">+{v.myGain.toLocaleString("vi-VN")} điểm</b> : v.myAnswer === null ? "Bạn chưa trả lời câu này" : "Sai mất rồi!") : v.myAnswer !== null ? "Đã chọn — chờ mọi người…" : "Chọn một đáp án"}
                    </span>
                  </>
                )}
              </section>

              {/* ai đã trả lời */}
              {v.phase === "question" && (
                <section className="flex flex-wrap gap-2" aria-label="Người đã trả lời">
                  {ranked.map((p) => (
                    <span key={p.userId} className={`inline-flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 text-xs font-bold ${p.answered ? "bg-emerald-500/20 text-emerald-200" : "bg-white/[0.06] text-white/50"}`}>
                      <Avatar name={p.name} index={seatOf(p.userId)} size={22} dim={!p.connected} />
                      {p.userId === myUserId ? "Bạn" : p.name} {p.answered && <Check className="h-3.5 w-3.5" />}
                    </span>
                  ))}
                </section>
              )}
            </>
          )}
        </div>

        {/* bảng điểm */}
        <aside className={`${glass} h-fit p-3`} aria-label="Bảng điểm">
          <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-white/50">Bảng điểm</p>
          <ol className="space-y-1.5">
            {ranked.map((p, i) => (
              <li key={p.userId} className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${p.userId === myUserId ? "bg-white/15" : "bg-white/[0.04]"}`} style={{ opacity: p.left ? 0.5 : 1 }}>
                <span className="w-4 text-center text-xs font-black text-white/50">{i + 1}</span>
                <Avatar name={p.name} index={seatOf(p.userId)} size={28} dim={!p.connected} />
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{p.userId === myUserId ? "Bạn" : p.name}</span>
                {p.streak > 1 && (
                  <span className="text-xs text-orange-300" title={`Chuỗi ${p.streak}`}>
                    🔥{p.streak}
                  </span>
                )}
                <span className="text-right">
                  <span className="block text-sm font-black tabular-nums">{p.score.toLocaleString("vi-VN")}</span>
                  {reveal && p.gain > 0 && (
                    <span className="dt-motion block text-[11px] font-bold text-emerald-300" style={{ animation: "dt-rise .3s" }}>
                      +{p.gain}
                      {p.doubled ? " ×2" : ""}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </PartyLayout>
  );
}
