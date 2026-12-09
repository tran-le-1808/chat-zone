"use client";

/** BÀN AI LÀ KẺ LẠC?: thẻ từ bí mật · người chơi (bỏ phiếu ngay trên thẻ) · gợi ý theo vòng · kết quả */
import { useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff, Mic, SkipForward, Vote } from "lucide-react";
import { useRoom } from "../../monopoly/_context/RoomContext";
import type { PartyGameConfig } from "../../_shared/party/config";
import { useAct, useNow, usePartyState } from "../../_shared/party/hooks";
import { PartyLayout } from "../../_shared/party/PartyLayout";
import { Results } from "../../_shared/party/Results";
import { partySound } from "../../_shared/party/sound";
import { glass } from "../../_shared/party/theme";
import { Avatar, Display, TimerRing } from "../../_shared/party/ui";

type Role = "dan" | "lac" | "trang";
interface KLPlayerView {
  userId: string;
  name: string;
  alive: boolean;
  spectator: boolean;
  left: boolean;
  score: number;
  connected: boolean;
  role: Role | null;
  word: string | null;
}
interface KLView {
  phase: "word" | "clue" | "vote" | "result" | "over";
  phaseUntil: number;
  round: number;
  maxRounds: number;
  settings: { clueSeconds: number; voteSeconds: number; blank: boolean };
  me: { spectator: boolean; alive: boolean; blank: boolean; word: string | null } | null;
  speaker: string | null;
  order: string[];
  clues: { round: number; userId: string; text: string }[];
  voted: string[];
  myVote: string | null;
  result: { out: string | null; role: Role | null; tally: Record<string, number>; votes: Record<string, string> } | null;
  winner: "dan" | "lac" | null;
  words: { dan: string; lac: string } | null;
  players: KLPlayerView[];
}

const ROLE: Record<Role, { label: string; color: string; icon: string }> = {
  dan: { label: "Dân làng", color: "#34d399", icon: "🏡" },
  lac: { label: "Kẻ lạc", color: "#f472b6", icon: "🕵️" },
  trang: { label: "Người Trắng", color: "#e5e7eb", icon: "⚪" },
};

const KEYFRAMES = `
@keyframes kl-flip { 0% { transform: rotateY(90deg); opacity: 0 } 100% { transform: rotateY(0); opacity: 1 } }
@keyframes kl-rise { 0% { transform: translateY(8px); opacity: 0 } 100% { transform: translateY(0); opacity: 1 } }
@keyframes kl-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(52,211,153,.55) } 50% { box-shadow: 0 0 0 8px rgba(52,211,153,0) } }
@media (prefers-reduced-motion: reduce) { .kl-motion { animation: none !important } }
`;

export default function KLBoard({ cfg }: { cfg: PartyGameConfig }) {
  const { myUserId, room } = useRoom();
  const { view: v, offset } = usePartyState<KLView>();
  const act = useAct();
  const theme = cfg.theme;
  const now = useNow(!!v && v.phase !== "over", 200);
  const left = v && now ? (v.phaseUntil - (now + offset)) / 1000 : 0;
  const [hideWord, setHideWord] = useState(false);
  const [clue, setClue] = useState("");
  const feedEnd = useRef<HTMLDivElement>(null);

  const prev = useRef<{ phase: string; speaker: string | null } | null>(null);
  useEffect(() => {
    if (!v) return;
    const p = prev.current;
    prev.current = { phase: v.phase, speaker: v.speaker };
    if (!p) return;
    if (v.phase === "clue" && v.speaker === myUserId && p.speaker !== myUserId) partySound.play("turn");
    else if (v.phase === "clue" && v.speaker !== p.speaker) partySound.play("pop");
    if (v.phase === "vote" && p.phase !== "vote") partySound.play("start");
    if (v.phase === "result" && p.phase !== "result") partySound.play("reveal");
    if (v.phase === "over" && p.phase !== "over") partySound.play("win");
  }, [v, myUserId]);
  useEffect(() => {
    feedEnd.current?.scrollIntoView({ block: "nearest" });
  }, [v?.clues.length]);

  if (!v || !room)
    return (
      <PartyLayout cfg={cfg} over={false}>
        <p className="p-8 text-center text-white/70">Đang vào làng…</p>
      </PartyLayout>
    );

  const seatOf = (uid: string) => room.players.find((p) => p.userId === uid)?.seat ?? v.players.findIndex((p) => p.userId === uid);
  const nameOf = (uid: string) => v.players.find((p) => p.userId === uid)?.name ?? "?";
  const players = v.players.filter((p) => !p.spectator);
  const me = v.me;
  const myTurn = v.phase === "clue" && v.speaker === myUserId;
  const canVote = v.phase === "vote" && !!me && me.alive && !me.spectator;

  if (v.phase === "over") {
    const won = (p: KLPlayerView) => (v.winner === "dan" ? p.role === "dan" : p.role !== "dan");
    const rows = players
      .slice()
      .sort((a, b) => Number(won(b)) - Number(won(a)) || b.score - a.score)
      .map((p) => ({
        userId: p.userId,
        name: p.name,
        seat: seatOf(p.userId),
        value: won(p) ? `+${p.score}` : "—",
        note: `${p.role ? `${ROLE[p.role].icon} ${ROLE[p.role].label}` : ""}${p.word ? ` · từ “${p.word}”` : p.role === "trang" ? " · không có từ" : ""}${p.alive ? "" : " · bị loại"}`,
        highlight: p.role !== "dan",
      }));
    return (
      <PartyLayout cfg={cfg} over subtitle={`Vòng ${v.round}`}>
        <div className="py-4">
          <Results
            cfg={cfg}
            title={v.winner === "dan" ? "🎉 Dân làng thắng!" : "🕵️ Phe kẻ lạc thắng!"}
            subtitle={
              v.words ? (
                <>
                  Từ của dân: <b className="text-white">{v.words.dan}</b> · Từ của kẻ lạc: <b className="text-white">{v.words.lac}</b>
                </>
              ) : undefined
            }
            rows={rows}
          />
        </div>
      </PartyLayout>
    );
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clue.trim()) return;
    const r = await act("clue", { text: clue });
    if (r.ok) setClue("");
  };
  const vote = (target: string) => {
    if (!canVote) return;
    partySound.unlock();
    partySound.play("vote");
    void act("vote", { target });
  };

  const banner = (() => {
    if (v.phase === "word") return { title: "Ghi nhớ từ của bạn", sub: "Đừng để ai nhìn thấy màn hình nhé!" };
    if (v.phase === "clue") return { title: myTurn ? "Tới lượt bạn gợi ý!" : `${nameOf(v.speaker ?? "")} đang gợi ý…`, sub: `Vòng ${v.round}/${v.maxRounds} · gợi ý ngắn, không nói thẳng từ` };
    if (v.phase === "vote") return { title: "Bỏ phiếu!", sub: canVote ? (v.myVote ? "Đã bỏ phiếu — có thể đổi trước khi hết giờ" : "Bấm vào người bạn nghi là kẻ lạc") : "Bạn chỉ được xem" };
    return { title: v.result?.out ? `${nameOf(v.result.out)} bị loại` : "Không ai bị loại", sub: v.result?.role ? `Người này là ${ROLE[v.result.role].label} ${ROLE[v.result.role].icon}` : "Phiếu hoà hoặc nhiều người bỏ qua" };
  })();
  const total = v.phase === "clue" ? v.settings.clueSeconds : v.phase === "vote" ? v.settings.voteSeconds : 7;
  const rounds = [...new Set(v.clues.map((c) => c.round))];

  return (
    <PartyLayout cfg={cfg} over={false} subtitle={v.round ? `Vòng ${v.round}/${v.maxRounds}` : "Chia từ"} chatHint="Thảo luận, nghi ngờ ai…">
      <style>{KEYFRAMES}</style>
      <div className="flex flex-col gap-3">
        {/* thẻ từ + giai đoạn */}
        <div className="grid gap-3 md:grid-cols-[260px_minmax(0,1fr)]">
          <section className={`${glass} kl-motion relative flex flex-col items-center justify-center gap-1 p-4 text-center`} style={{ animation: "kl-flip .5s", background: `linear-gradient(160deg, ${theme.accent}22, ${theme.accent2}22)` }}>
            {me?.spectator ? (
              <p className="text-sm text-white/70">Bạn đang xem — chờ ván sau nhé.</p>
            ) : me?.blank ? (
              <>
                <span className="text-4xl" aria-hidden>
                  ⚪
                </span>
                <Display className="text-3xl">Người Trắng</Display>
                <p className="text-xs text-white/65">Bạn không có từ. Nghe gợi ý rồi giả vờ như mình biết!</p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/55">Từ của bạn</p>
                <Display className="text-4xl" style={{ color: theme.accent, filter: hideWord ? "blur(10px)" : "none" }}>
                  {me?.word ?? "?"}
                </Display>
                <button type="button" onClick={() => setHideWord((h) => !h)} className="mt-1 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-white/60 hover:bg-white/10" aria-label={hideWord ? "Hiện từ" : "Che từ"}>
                  {hideWord ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />} {hideWord ? "Hiện từ" : "Che từ"}
                </button>
              </>
            )}
            {me && !me.alive && !me.spectator && <p className="mt-1 rounded-full bg-white/10 px-2 py-0.5 text-xs font-bold">Bạn đã bị loại · chỉ xem</p>}
          </section>

          <section className={`${glass} flex items-center gap-4 p-4`}>
            <div className="min-w-0 flex-1">
              <p className="text-2xl font-extrabold leading-tight sm:text-3xl" aria-live="polite">
                {banner.title}
              </p>
              <p className="mt-1 text-sm text-white/65">{banner.sub}</p>
              {v.phase === "result" && v.result && (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {Object.entries(v.result.tally)
                    .sort((a, b) => b[1] - a[1])
                    .map(([uid, n]) => (
                      <li key={uid} className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold">
                        {uid === "skip" ? "Bỏ qua" : nameOf(uid)}: {n} phiếu
                      </li>
                    ))}
                </ul>
              )}
            </div>
            {v.phase !== "result" && <TimerRing left={left} total={total} color={theme.accent} size={56} />}
          </section>
        </div>

        {/* người chơi */}
        <section className={`${glass} p-3`}>
          <div className="mb-2 flex items-center justify-between px-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Người chơi</p>
            {canVote && (
              <button type="button" onClick={() => vote("skip")} className={`inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${v.myVote === "skip" ? "bg-white text-black" : "bg-white/10 hover:bg-white/20"}`}>
                <SkipForward className="h-3.5 w-3.5" /> Bỏ qua
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {players.map((p) => {
              const speaking = v.speaker === p.userId;
              const votable = canVote && p.alive && p.userId !== myUserId;
              const mine = v.myVote === p.userId;
              const votes = v.phase === "result" ? (v.result?.tally[p.userId] ?? 0) : 0;
              const Tag = votable ? "button" : "div";
              return (
                <Tag
                  key={p.userId}
                  {...(votable ? { type: "button" as const, onClick: () => vote(p.userId), "aria-pressed": mine, "aria-label": `Bỏ phiếu cho ${p.name}` } : {})}
                  className={`kl-motion relative flex min-h-16 items-center gap-2 rounded-2xl border p-2.5 text-left transition ${votable ? "cursor-pointer hover:-translate-y-0.5 hover:bg-white/10" : ""}`}
                  style={{
                    borderColor: mine ? theme.accent : speaking ? theme.accent : "rgba(255,255,255,.1)",
                    background: mine ? `${theme.accent}2a` : p.alive ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.25)",
                    opacity: p.alive ? 1 : 0.6,
                    animation: speaking ? "kl-glow 1.4s infinite" : undefined,
                  }}
                >
                  <Avatar name={p.name} index={seatOf(p.userId)} size={38} dim={!p.connected || !p.alive} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-bold ${p.alive ? "" : "line-through"}`}>{p.userId === myUserId ? `${p.name} (bạn)` : p.name}</span>
                    <span className="block truncate text-[11px] font-semibold text-white/55">
                      {p.role ? (
                        <span style={{ color: ROLE[p.role].color }}>
                          {ROLE[p.role].icon} {ROLE[p.role].label}
                        </span>
                      ) : speaking ? (
                        <span className="inline-flex items-center gap-1" style={{ color: theme.accent }}>
                          <Mic className="h-3 w-3" /> đang gợi ý
                        </span>
                      ) : v.phase === "vote" && v.voted.includes(p.userId) ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <Check className="h-3 w-3" /> đã bỏ phiếu
                        </span>
                      ) : !p.connected ? (
                        "mất kết nối"
                      ) : (
                        "còn trong làng"
                      )}
                    </span>
                  </span>
                  {mine && <Vote className="h-4 w-4 shrink-0" style={{ color: theme.accent }} aria-hidden />}
                  {votes > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-rose-500 px-1.5 text-xs font-black">{votes}</span>}
                </Tag>
              );
            })}
          </div>
        </section>

        {/* gợi ý */}
        <section className={`${glass} flex flex-col p-3`}>
          <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-white/50">Các gợi ý</p>
          <div className="max-h-72 space-y-3 overflow-y-auto px-1">
            {rounds.length === 0 && <p className="py-3 text-center text-sm text-white/45">Chưa có gợi ý nào</p>}
            {rounds.map((r) => (
              <div key={r}>
                <p className="mb-1 text-[11px] font-bold text-white/45">Vòng {r}</p>
                <ul className="space-y-1">
                  {v.clues
                    .filter((c) => c.round === r)
                    .map((c, i) => (
                      <li key={`${c.userId}-${i}`} className="kl-motion flex items-start gap-2 text-sm" style={{ animation: "kl-rise .25s" }}>
                        <Avatar name={nameOf(c.userId)} index={seatOf(c.userId)} size={22} />
                        <span className="min-w-0">
                          <b className="mr-1">{c.userId === myUserId ? "Bạn" : nameOf(c.userId)}:</b>
                          <span className={c.text.startsWith("…") ? "italic text-white/45" : "text-white/90"}>{c.text}</span>
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
            <div ref={feedEnd} />
          </div>
          {myTurn && (
            <form onSubmit={(e) => void send(e)} className="mt-3 flex gap-2">
              <input autoFocus value={clue} onChange={(e) => setClue(e.target.value)} maxLength={50} placeholder="Gợi ý của bạn (không nói thẳng từ)…" aria-label="Gợi ý của bạn" className="min-h-12 min-w-0 flex-1 rounded-xl border-2 bg-black/30 px-3 text-base font-semibold outline-none" style={{ borderColor: theme.accent }} />
              <button type="submit" className="min-h-12 rounded-xl px-4 font-extrabold" style={{ background: theme.accent, color: theme.onAccent }}>
                Gửi
              </button>
            </form>
          )}
        </section>
      </div>
    </PartyLayout>
  );
}
