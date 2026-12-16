"use client";

/** BÀN ĐUỔI HÌNH BẮT CHỮ: dãy hình · ô chữ mở dần · ô đoán · luồng đoán của cả phòng · bảng điểm */
import { useEffect, useRef, useState } from "react";
import { Check, Lightbulb, SendHorizontal, Sparkles } from "lucide-react";
import { useRoom } from "../../monopoly/_context/RoomContext";
import type { PartyGameConfig } from "../../_shared/party/config";
import { useAct, useNow, usePartyState } from "../../_shared/party/hooks";
import { PartyLayout } from "../../_shared/party/PartyLayout";
import { Results } from "../../_shared/party/Results";
import { partySound } from "../../_shared/party/sound";
import { glass, type PartyTheme } from "../../_shared/party/theme";
import { Avatar, Display, TimerRing } from "../../_shared/party/ui";

interface DHPlayerView {
  userId: string;
  name: string;
  score: number;
  correct: number;
  spectator: boolean;
  left: boolean;
  connected: boolean;
  solved: boolean;
  gain: number;
}
interface DHFeed {
  id: number;
  userId: string;
  text: string | null;
  kind: "wrong" | "close" | "right";
  gain?: number;
}
interface DHView {
  phase: "ready" | "question" | "reveal" | "over";
  phaseUntil: number;
  qStart: number;
  seconds: number;
  hintAt: number[];
  index: number;
  total: number;
  puzzle: { cat: string; tiles: string[]; mask: string[][]; hint: string | null; answer: string | null } | null;
  hintLevel: number;
  myGain: number | null;
  order: string[];
  feed: DHFeed[];
  me: { spectator: boolean } | null;
  players: DHPlayerView[];
}

const KEYFRAMES = `
@keyframes dh-pop { 0% { transform: scale(.6) rotate(-6deg); opacity: 0 } 70% { transform: scale(1.06) } 100% { transform: scale(1); opacity: 1 } }
@keyframes dh-rise { 0% { transform: translateY(8px); opacity: 0 } 100% { transform: translateY(0); opacity: 1 } }
@keyframes dh-flip { 0% { transform: rotateX(90deg) } 100% { transform: rotateX(0) } }
@keyframes dh-shake { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-6px) } 75% { transform: translateX(6px) } }
@media (prefers-reduced-motion: reduce) { .dh-motion { animation: none !important } }
`;

/** dấu nối giữa các hình (vẽ nhỏ hơn, không đóng khung) */
const JOINERS = new Set(["+", "=", "-", "×", "?"]);

function Tiles({ tiles, theme, idx }: { tiles: string[]; theme: PartyTheme; idx: number }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3" aria-label={`Dãy hình: ${tiles.join(" ")}`}>
      {tiles.map((t, i) =>
        JOINERS.has(t) ? (
          <span key={`${idx}-${i}`} className="text-3xl font-black sm:text-4xl" style={{ color: theme.accent2 }} aria-hidden>
            {t}
          </span>
        ) : (
          <span
            key={`${idx}-${i}`}
            className="dh-motion flex h-20 w-20 items-center justify-center rounded-3xl border border-white/15 bg-white/[0.08] text-5xl shadow-[inset_0_-6px_0_rgba(0,0,0,.25)] sm:h-28 sm:w-28 sm:text-7xl"
            style={{ animation: `dh-pop .45s ${i * 0.08}s both` }}
            aria-hidden
          >
            {t}
          </span>
        ),
      )}
    </div>
  );
}

function Mask({ mask, theme, done }: { mask: string[][]; theme: PartyTheme; done: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2" aria-label={done ? `Đáp án: ${mask.map((s) => s.join("")).join(" ")}` : `Đáp án gồm ${mask.length} tiếng: ${mask.map((s) => s.length).join(", ")} chữ cái`}>
      {mask.map((syl, si) => (
        <span key={si} className="flex gap-1">
          {syl.map((ch, ci) => (
            <span
              key={`${ci}-${ch}`}
              className="dh-motion flex h-10 w-8 items-center justify-center rounded-lg border-b-4 text-xl font-black uppercase sm:h-12 sm:w-10 sm:text-2xl"
              style={{
                borderColor: ch ? (done ? "#34d399" : theme.accent2) : "rgba(255,255,255,.25)",
                background: ch ? (done ? "rgba(52,211,153,.18)" : `${theme.accent2}22`) : "rgba(255,255,255,.06)",
                color: done ? "#bbf7d0" : theme.accent2,
                animation: ch ? `dh-flip .35s ${ci * 0.05}s both` : undefined,
              }}
            >
              {ch}
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}

/** Ô đoán (gắn key theo câu: sang câu mới tự trống) */
function GuessBox({ theme }: { theme: PartyTheme }) {
  const act = useAct();
  const [text, setText] = useState("");
  const [note, setNote] = useState<{ kind: "wrong" | "close"; n: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    partySound.unlock();
    setBusy(true);
    const r = await act<{ result: "right" | "close" | "wrong" }>("guess", { text: t });
    setBusy(false);
    const res = r.data?.result;
    if (res === "right") {
      partySound.play("correct");
      setNote(null);
      setText("");
    } else if (res) {
      partySound.play(res === "close" ? "pass" : "wrong");
      setNote((n) => ({ kind: res, n: (n?.n ?? 0) + 1 }));
      if (res === "wrong") setText("");
      inputRef.current?.focus();
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div key={note?.n} className="dh-motion flex gap-2" style={note?.kind === "wrong" ? { animation: "dh-shake .3s" } : undefined}>
        <label htmlFor="dh-guess" className="sr-only">
          Đáp án của bạn
        </label>
        <input
          ref={inputRef}
          id="dh-guess"
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
          maxLength={40}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          placeholder="Gõ đáp án…"
          className="min-h-12 min-w-0 flex-1 rounded-xl border-2 bg-black/30 px-4 text-base font-bold text-white outline-none placeholder:font-medium placeholder:text-white/40 focus:bg-black/40"
          style={{ borderColor: note?.kind === "close" ? theme.accent2 : note?.kind === "wrong" ? "#ff4d4f88" : "rgba(255,255,255,.15)" }}
        />
        <button type="submit" disabled={!text.trim() || busy} className="inline-flex min-h-12 items-center gap-2 rounded-xl px-4 font-black transition enabled:hover:brightness-110 enabled:active:scale-95 disabled:opacity-40" style={{ background: theme.accent, color: theme.onAccent }}>
          <SendHorizontal className="h-5 w-5" /> <span className="hidden sm:inline">Đoán</span>
        </button>
      </div>
      <p className="min-h-5 text-sm font-semibold" aria-live="polite" style={{ color: note?.kind === "close" ? theme.accent2 : "rgba(255,255,255,.6)" }}>
        {note?.kind === "close" ? "🔥 Gần đúng lắm rồi! Sửa lại một chút." : note?.kind === "wrong" ? "Chưa đúng, đoán tiếp nào!" : "Gõ không dấu cũng được · đoán sai không mất điểm"}
      </p>
    </form>
  );
}

export default function DHBoard({ cfg }: { cfg: PartyGameConfig }) {
  const { myUserId, room } = useRoom();
  const { view: v, offset } = usePartyState<DHView>();
  const theme = cfg.theme;
  const now = useNow(!!v && v.phase !== "over", 100);
  const left = v && now ? (v.phaseUntil - (now + offset)) / 1000 : (v?.seconds ?? 0);
  const feedRef = useRef<HTMLOListElement>(null);

  // âm thanh theo diễn biến
  const prev = useRef<{ phase: string; index: number; hint: number; solved: number } | null>(null);
  useEffect(() => {
    if (!v) return;
    const p = prev.current;
    const solved = v.order.length;
    prev.current = { phase: v.phase, index: v.index, hint: v.hintLevel, solved };
    if (!p) return;
    if (v.phase === "question" && (p.phase !== "question" || p.index !== v.index)) partySound.play("start");
    else if (v.phase === "question" && v.hintLevel > p.hint) partySound.play("reveal");
    else if (v.phase === "question" && solved > p.solved && v.order[solved - 1] !== myUserId) partySound.play("vote");
    if (v.phase === "reveal" && p.phase !== "reveal" && v.myGain === null) partySound.play("reveal");
    if (v.phase === "over" && p.phase !== "over") partySound.play("win");
  }, [v, myUserId]);

  // tiếng tích tắc 5 giây cuối
  const lastTick = useRef(-1);
  useEffect(() => {
    if (!v || v.phase !== "question" || v.myGain !== null) return;
    const s = Math.ceil(left);
    if (s <= 5 && s > 0 && s !== lastTick.current) {
      lastTick.current = s;
      partySound.play("tick");
    }
  }, [left, v]);

  // luồng đoán luôn cuộn xuống dòng mới nhất
  const feedLen = v?.feed.length ?? 0;
  useEffect(() => {
    const el = feedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [feedLen]);

  if (!v || !room)
    return (
      <PartyLayout cfg={cfg} over={false}>
        <p className="p-8 text-center text-white/70">Đang vào phòng…</p>
      </PartyLayout>
    );

  const seatOf = (uid: string) => room.players.find((p) => p.userId === uid)?.seat ?? v.players.findIndex((p) => p.userId === uid);
  const nameOf = (uid: string) => (uid === myUserId ? "Bạn" : (v.players.find((p) => p.userId === uid)?.name ?? "Ai đó"));
  const ranked = v.players.filter((p) => !p.spectator).sort((a, b) => b.score - a.score);
  const spectator = !!v.me?.spectator;

  if (v.phase === "over") {
    const rows = ranked.map((p) => ({ userId: p.userId, name: p.name, seat: seatOf(p.userId), value: p.score.toLocaleString("vi-VN"), note: `Bắt được ${p.correct}/${v.total} chữ${p.left ? " · đã rời" : ""}` }));
    return (
      <PartyLayout cfg={cfg} over subtitle={`${v.total} câu`}>
        <div className="py-4">
          <Results cfg={cfg} title={ranked[0] ? `${ranked[0].name} bắt chữ giỏi nhất!` : "Hết ván!"} subtitle="Bảng xếp hạng chung cuộc" rows={rows} />
        </div>
      </PartyLayout>
    );
  }

  const q = v.puzzle;
  const reveal = v.phase === "reveal";
  const solved = v.myGain !== null;
  const nextHintAt = v.hintLevel < 2 ? v.qStart + v.seconds * 1000 * v.hintAt[v.hintLevel] : null;
  const hintIn = nextHintAt && now ? Math.max(0, Math.ceil((nextHintAt - (now + offset)) / 1000)) : null;

  return (
    <PartyLayout cfg={cfg} over={false} subtitle={v.index >= 0 ? `Câu ${v.index + 1}/${v.total}` : "Chuẩn bị"}>
      <style>{KEYFRAMES}</style>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex min-w-0 flex-col gap-3">
          {v.phase === "ready" || !q ? (
            <section className={`${glass} flex min-h-[360px] flex-col items-center justify-center gap-2 p-6 text-center`}>
              <p className="text-sm font-semibold text-white/60">Câu đố đầu tiên sắp hiện</p>
              <Display className="dh-motion text-8xl" style={{ color: theme.accent, animation: "dh-pop .35s" }}>
                {Math.max(1, Math.ceil(left))}
              </Display>
              <p className="text-sm text-white/55">
                {v.total} câu · {v.seconds} giây mỗi câu · gõ không dấu cũng được
              </p>
            </section>
          ) : (
            <>
              {/* câu đố */}
              <section key={v.index} className={`${glass} dh-motion overflow-hidden`} style={{ animation: "dh-rise .3s" }}>
                <div className="h-1.5 w-full bg-white/10">
                  <div className="h-full transition-[width] duration-100 ease-linear" style={{ width: `${v.phase === "question" ? Math.max(0, Math.min(100, (left / v.seconds) * 100)) : 0}%`, background: left <= 5 ? "#ff4d4f" : `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})` }} />
                </div>
                <div className="flex items-center gap-3 px-4 pt-4 sm:px-6">
                  <span className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: `${theme.accent}33`, color: theme.accent }}>
                    {q.cat}
                  </span>
                  <span className="text-xs font-semibold text-white/50">{v.order.length ? `${v.order.length} người đã bắt được chữ` : "Chưa ai đoán ra"}</span>
                  <span className="ml-auto">{v.phase === "question" && <TimerRing left={left} total={v.seconds} color={theme.accent} size={48} />}</span>
                </div>
                <div className="flex flex-col items-center gap-5 px-4 pb-5 pt-3 sm:px-6 sm:pb-6">
                  <Tiles tiles={q.tiles} theme={theme} idx={v.index} />
                  <Mask mask={q.mask} theme={theme} done={!!q.answer} />
                  {reveal || solved ? (
                    <div className="dh-motion text-center" style={{ animation: "dh-rise .3s" }}>
                      <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Đáp án</p>
                      <Display className="text-3xl sm:text-4xl" style={{ color: "#bbf7d0" }}>
                        {q.answer}
                      </Display>
                      {q.hint && <p className="mt-1 text-sm text-white/70">{q.hint}</p>}
                    </div>
                  ) : (
                    <p className="flex min-h-6 items-center gap-1.5 text-sm text-white/70" aria-live="polite">
                      <Lightbulb className="h-4 w-4 shrink-0" style={{ color: theme.accent2 }} />
                      {q.hint ? (
                        <span>
                          Gợi ý: <b className="text-white">{q.hint}</b>
                        </span>
                      ) : hintIn !== null ? (
                        <span>{v.hintLevel === 0 ? `Mở chữ cái đầu sau ${hintIn}s` : `Mở lời gợi ý sau ${hintIn}s`}</span>
                      ) : null}
                    </p>
                  )}
                </div>
              </section>

              {/* ô đoán */}
              <section className={`${glass} p-3`}>
                {spectator ? (
                  <p className="text-sm text-white/65">Bạn vào giữa ván, đang xem. Chờ ván sau nhé.</p>
                ) : solved ? (
                  <p className="flex items-center gap-2 text-sm font-bold text-emerald-300" aria-live="polite">
                    <Sparkles className="h-5 w-5" /> Bạn đã bắt được chữ! +{v.myGain?.toLocaleString("vi-VN")} điểm{!reveal && " · chờ mọi người…"}
                  </p>
                ) : reveal ? (
                  <p className="text-sm text-white/70">Hết giờ! Câu tiếp theo sắp tới…</p>
                ) : (
                  <GuessBox key={v.index} theme={theme} />
                )}
              </section>

              {/* luồng đoán của cả phòng */}
              <section className={`${glass} p-3`} aria-label="Các lượt đoán">
                <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-white/50">Cả phòng đang đoán</p>
                {v.feed.length ? (
                  <ol ref={feedRef} className="max-h-48 space-y-1 overflow-y-auto pr-1">
                    {v.feed.map((f) => (
                      <li key={f.id} className="dh-motion flex items-center gap-2 text-sm" style={{ animation: "dh-rise .25s" }}>
                        <Avatar name={v.players.find((p) => p.userId === f.userId)?.name ?? "?"} index={seatOf(f.userId)} size={22} />
                        <b className="shrink-0">{nameOf(f.userId)}</b>
                        {f.kind === "right" ? (
                          <span className="font-bold text-emerald-300">
                            đã bắt được chữ! <span className="tabular-nums">+{f.gain}</span>
                          </span>
                        ) : f.kind === "close" ? (
                          <span className="font-bold" style={{ color: theme.accent2 }}>
                            đoán gần đúng 🔥
                          </span>
                        ) : (
                          <span className="min-w-0 truncate text-white/55 line-through decoration-white/30">{f.text}</span>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="px-1 text-sm text-white/45">{reveal ? "Câu này không ai đoán." : "Chưa ai đoán. Bạn đoán trước đi!"}</p>
                )}
              </section>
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
                <Avatar name={p.name} index={seatOf(p.userId)} size={28} dim={!p.connected} ring={p.solved ? "#34d399" : undefined} />
                <span className="min-w-0 flex-1 truncate text-sm font-bold">{p.userId === myUserId ? "Bạn" : p.name}</span>
                {p.solved && <Check className="h-4 w-4 text-emerald-300" aria-label="đã bắt được chữ" />}
                <span className="text-right">
                  <span className="block text-sm font-black tabular-nums">{p.score.toLocaleString("vi-VN")}</span>
                  {p.gain > 0 && (
                    <span className="dh-motion block text-[11px] font-bold text-emerald-300" style={{ animation: "dh-rise .3s" }}>
                      +{p.gain}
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
