"use client";

/** BÀN LÔ TÔ (dùng chung cho chơi với máy và online): người rao, bảng số, tờ dò của mình, nút KINH */
import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Crown, Grid3x3, Hand, Sparkles, Wand2 } from "lucide-react";
import { completeRows, MAX_NUMBER, rowNumbers, type LTView } from "../_lib/game";
import { OPENER_MIN_MS, VOICE_LEAD_MS } from "../_lib/pace";
import { callLine, falseLine, kinhLine, viNumber, VOICE_LINES, waitLine, type CallLine } from "../_lib/caller";
import { ltAudio } from "../_lib/audio";
import TicketCard from "./TicketCard";
import { font, LT, TABLE_BG } from "./theme";

export interface LTTableView extends LTView {
  games: number;
  names: string[];
  bots: boolean[];
  connected?: boolean[];
  /** Xu cộng dồn qua các ván */
  scores: number[];
  /** Giờ (máy khách, ms) rao số tiếp theo; null khi không rao */
  nextCallAt: number | null;
  callMs: number;
  /** Giờ chốt sổ sau khi có người kinh */
  closeAt: number | null;
}

type Ok = Promise<boolean> | boolean;

/** Câu đọc theo mã bên rao đã chọn (null nếu không có / không biết mã) */
function voiced(clips: string[] | undefined): CallLine | null {
  if (!clips?.length || clips.some((id) => !VOICE_LINES[id])) return null;
  return { text: clips.map((id) => VOICE_LINES[id]).join(" "), clips };
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** Bóng số (quả cầu) */
function Ball({ n, size = 44, glow }: { n: number; size?: number; glow?: boolean }) {
  const hue = (n * 37) % 360;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold tabular-nums"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        color: "#2a1a0a",
        background: `radial-gradient(circle at 35% 30%, #fff 0 22%, hsl(${hue} 85% 70%) 23%, hsl(${hue} 75% 45%) 100%)`,
        boxShadow: glow ? `0 0 0 3px ${LT.gold}, 0 0 26px ${LT.gold}` : "0 4px 10px rgba(0,0,0,.4)",
      }}
    >
      <span className="flex items-center justify-center rounded-full bg-white/90" style={{ width: size * 0.62, height: size * 0.62 }}>
        {n}
      </span>
    </span>
  );
}

export default function LTTable({ view, onKinh, onNext, nextLabel = "Ván mới", header, resultExtra }: { view: LTTableView; onKinh: () => Ok; onNext?: () => void; nextLabel?: string; header: React.ReactNode; resultExtra?: React.ReactNode }) {
  const v = view;
  const me = v.mySeat;
  const over = v.phase === "over";
  const now = useNow(!over);
  const called = useMemo(() => new Set(v.called), [v.called]);
  const last = v.called.length ? v.called[v.called.length - 1] : null;

  const [marks, setMarks] = useState<Set<number>[]>(() => v.tickets.map(() => new Set()));
  const [auto, setAuto] = useState(false);
  const [tab, setTab] = useState(0);
  const [showBoard, setShowBoard] = useState(false);
  const [bubble, setBubble] = useState<{ key: number; text: string } | null>(null);
  const [shout, setShout] = useState<{ key: number; text: string; color: string } | null>(null);
  const [showResult, setShowResult] = useState(true);
  const [busy, setBusy] = useState(false);

  // ván mới: xoá hạt đậu
  const seen = useRef({ games: -1, lastId: 0 });
   
  useEffect(() => {
    const h = seen.current;
    const lastId = v.events.length ? v.events[v.events.length - 1].id : 0;
    const fresh = h.games === -1 ? [] : v.events.filter((e) => e.id > h.lastId || (v.games !== h.games && e.id <= lastId));
    if (v.games !== h.games) {
      setMarks(v.tickets.map(() => new Set()));
      setShowResult(true);
      setTab(0);
      if (h.games !== -1) ltAudio.play("start");
    }
    h.games = v.games;
    h.lastId = lastId;
    const who = (i?: number) => (i === undefined ? "" : i === me ? "Bạn" : (v.names[i] ?? ""));
    for (const e of fresh) {
      if (e.kind === "start") ltAudio.play("start");
      else if (e.kind === "call" && e.number !== undefined) {
        const line = voiced(e.voice) ?? callLine(e.number, Math.random, v.callMs >= OPENER_MIN_MS);
        setBubble({ key: e.id, text: line.text });
        ltAudio.play("call");
        setTimeout(() => ltAudio.say(line), VOICE_LEAD_MS);
      } else if (e.kind === "wait" && e.seat !== undefined) {
        ltAudio.play("wait");
        if (e.seat !== me) ltAudio.say(voiced(e.voice) ?? waitLine(), false);
      } else if (e.kind === "kinh") {
        ltAudio.play("kinh");
        ltAudio.say(voiced(e.voice) ?? kinhLine());
        setShout({ key: e.id, text: `${who(e.seat)} KINH!`, color: LT.gold });
      } else if (e.kind === "false") {
        ltAudio.play("false");
        ltAudio.say(voiced(e.voice) ?? falseLine(), false);
        setShout({ key: e.id, text: `${who(e.seat)} kinh sai!`, color: "#ff8a8a" });
      } else if (e.kind === "end") {
        const won = v.winners.some((w) => w.seat === me);
        setTimeout(() => ltAudio.play(won ? "win" : "lose"), 500);
      }
    }
  }, [v.events, v.games, v.tickets, v.names, v.winners, v.callMs, me]);
   
  useEffect(() => {
    if (!shout) return;
    const t = setTimeout(() => setShout(null), 1600);
    return () => clearTimeout(t);
  }, [shout]);

  // tự dò: đánh dấu mọi số đã rao
  const shownMarks = useMemo(() => {
    if (!auto) return marks;
    return v.tickets.map((t, i) => {
      const m = new Set(marks[i] ?? []);
      for (const row of t) for (const x of row) if (x !== null && called.has(x)) m.add(x);
      return m;
    });
  }, [auto, marks, v.tickets, called]);

  const mark = (ti: number, n: number) => {
    ltAudio.unlock();
    ltAudio.play("mark");
    setMarks((ms) => ms.map((m, i) => (i !== ti ? m : new Set(m.has(n) ? [...m].filter((x) => x !== n) : [...m, n]))));
  };

  const hasLine = v.tickets.some((t, i) => completeRows(t, called).some((r) => rowNumbers(t, r).every((x) => shownMarks[i]?.has(x))));
  const iWon = v.winners.some((w) => w.seat === me);
  const canKinh = me >= 0 && !over && !iWon && v.blockedFor === 0;

  const kinhNow = async () => {
    if (busy || !canKinh) return;
    ltAudio.unlock();
    setBusy(true);
    try {
      await onKinh();
    } finally {
      setBusy(false);
    }
  };

  const callRemain = v.nextCallAt !== null ? Math.max(0, v.nextCallAt - now) : null;
  const closeRemain = v.closeAt !== null ? Math.max(0, v.closeAt - now) / 1000 : null;
  const recent = v.called.slice(-7, -1).reverse();
  const ticketStatus = (i: number) => {
    const t = v.tickets[i];
    const m = shownMarks[i] ?? new Set<number>();
    let best = 0;
    for (let r = 0; r < 9; r++) best = Math.max(best, rowNumbers(t, r).filter((x) => m.has(x) && called.has(x)).length);
    return best;
  };

  const players = (
    <div className="flex flex-wrap justify-center gap-1.5">
      {Array.from({ length: v.n }, (_, i) => i).map((i) => {
        const win = v.winners.some((w) => w.seat === i);
        return (
          <div key={i} className="flex items-center gap-1.5 rounded-xl px-2 py-1" style={{ background: i === me ? "rgba(255,207,63,.18)" : "rgba(0,0,0,.35)", border: `1.5px solid ${win ? LT.gold : v.waiting[i] && !over ? LT.pink : "rgba(255,255,255,.12)"}` }}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ background: v.bots[i] ? "#4b5563" : LT.red }}>
              {win ? <Crown className="h-3.5 w-3.5 text-[#ffcf3f]" /> : v.bots[i] ? <Bot className="h-3.5 w-3.5" /> : (v.names[i] ?? "?").charAt(0).toUpperCase()}
            </span>
            <span className="max-w-[6.5rem] truncate text-[11px] font-bold">{i === me ? `${v.names[i]} (bạn)` : v.names[i]}</span>
            <span className={`text-[10px] font-extrabold ${(v.scores[i] ?? 0) >= 0 ? "text-emerald-300" : "text-rose-300"}`}>{(v.scores[i] ?? 0) > 0 ? "+" : ""}{v.scores[i] ?? 0} xu</span>
            {v.waiting[i] && !over && !win && <span className="rounded-full px-1.5 text-[9px] font-extrabold leading-4 text-white" style={{ background: LT.pink }}>chờ</span>}
            {v.connected && !v.connected[i] && !v.bots[i] && <span className="text-[9px] text-rose-300">mất kết nối</span>}
          </div>
        );
      })}
    </div>
  );

  const board = (
    <div className="grid grid-cols-10 gap-1 rounded-2xl bg-black/30 p-2">
      {Array.from({ length: MAX_NUMBER }, (_, i) => i + 1).map((n) => {
        const on = called.has(n);
        return (
          <span key={n} className={`flex aspect-square items-center justify-center rounded-md text-[11px] font-extrabold tabular-nums ${n === last ? "animate-pulse" : ""}`} style={{ background: n === last ? LT.gold : on ? "#ffcf3f55" : "rgba(255,255,255,.06)", color: n === last ? LT.ink : on ? "#fff" : "rgba(255,255,255,.35)" }}>
            {n}
          </span>
        );
      })}
    </div>
  );

  return (
    <div className={`${font.className} flex h-dvh flex-col overflow-hidden text-white`} style={{ background: LT.bg }}>
      {header}
      <div className="relative min-h-0 flex-1 overflow-y-auto" style={TABLE_BG}>
        <div className="mx-auto grid max-w-6xl gap-3 p-2 sm:p-3 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          {/* người rao + bảng số */}
          <div className="space-y-2.5 lg:sticky lg:top-3 lg:self-start">
            <div className="rounded-3xl p-3" style={{ background: "linear-gradient(160deg, #2b1e6b, #120d3a)", border: `2px solid ${LT.gold}66`, boxShadow: "0 10px 30px rgba(0,0,0,.4)" }}>
              <div className="flex items-center gap-3">
                <div className="relative">
                  {last !== null ? (
                    <div key={last} className="lt-drop">
                      <Ball n={last} size={78} glow />
                    </div>
                  ) : (
                    <span className="flex h-[78px] w-[78px] items-center justify-center rounded-full border-2 border-dashed border-white/25 text-3xl">🎋</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#ffcf3f]">
                    Người rao · số thứ {v.called.length}/{MAX_NUMBER}
                  </p>
                  <p className="text-xl font-extrabold leading-tight">{last !== null ? `Con số ${viNumber(last)}` : "Sắp rao…"}</p>
                  {callRemain !== null && v.phase === "playing" && (
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-black/40">
                      <span className="block h-full bg-[#ffcf3f] transition-[width] duration-200" style={{ width: `${100 - Math.min(100, (callRemain / v.callMs) * 100)}%` }} />
                    </span>
                  )}
                  {v.phase === "closing" && closeRemain !== null && <p className="mt-1 text-xs font-bold text-[#ff8ac0]">Có người kinh! Chốt sổ sau {Math.ceil(closeRemain)}s — ai đủ hàng kinh nhanh!</p>}
                </div>
              </div>
              {bubble && (
                <p key={bubble.key} className="lt-pop mt-2 rounded-2xl rounded-tl-sm px-3 py-2 text-sm font-semibold leading-snug" style={{ background: LT.cream, color: LT.ink }}>
                  🎤 {bubble.text}
                </p>
              )}
              {recent.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5 overflow-hidden">
                  <span className="text-[10px] font-bold text-white/60">Vừa rao:</span>
                  {recent.map((n) => (
                    <Ball key={n} n={n} size={28} />
                  ))}
                </div>
              )}
            </div>
            {players}
            <button type="button" onClick={() => setShowBoard((x) => !x)} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 py-1.5 text-xs font-bold lg:hidden">
              <Grid3x3 className="h-4 w-4" /> {showBoard ? "Ẩn bảng số" : "Xem bảng số đã rao"}
            </button>
            <div className={showBoard ? "block" : "hidden lg:block"}>{board}</div>
          </div>

          {/* tờ dò */}
          <div className="space-y-2 pb-28">
            {me >= 0 && v.tickets.length > 1 && (
              <div className="flex gap-1.5 lg:hidden" role="tablist">
                {v.tickets.map((_, i) => (
                  <button key={i} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className="flex-1 rounded-xl py-1.5 text-xs font-extrabold" style={{ background: tab === i ? LT.gold : "rgba(255,255,255,.1)", color: tab === i ? LT.ink : "#fff" }}>
                    Tờ {i + 1} · {ticketStatus(i)}/5
                  </button>
                ))}
              </div>
            )}
            <div className={`grid gap-3 ${v.tickets.length > 1 ? "lg:grid-cols-2" : ""}`}>
              {v.tickets.map((t, i) => (
                <div key={i} className={`${i === tab ? "block" : "hidden"} mx-auto w-full max-w-[460px] lg:block`}>
                  <TicketCard ticket={t} index={i} marks={shownMarks[i] ?? new Set()} called={called} lastCall={last} onMark={over ? undefined : (n) => mark(i, n)} />
                </div>
              ))}
            </div>
            {me < 0 && <p className="py-8 text-center text-sm text-white/60">Bạn đang xem ván này</p>}
          </div>
        </div>
      </div>

      {/* thanh dưới: tự dò + KINH */}
      {me >= 0 && (
        <div className="relative shrink-0 px-3 pb-3 pt-2" style={{ background: "linear-gradient(180deg, #18204d, #090c22)" }}>
          <div className="mx-auto flex max-w-xl items-center gap-2">
            <button type="button" onClick={() => setAuto((x) => !x)} aria-pressed={auto} className="inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-3 text-xs font-extrabold" style={{ background: auto ? "#2f9e57" : "rgba(255,255,255,.1)", border: `1.5px solid ${auto ? "#7be3a2" : "rgba(255,255,255,.2)"}` }}>
              <Wand2 className="h-4 w-4" /> {auto ? "Tự dò: bật" : "Tự dò"}
            </button>
            <button
              type="button"
              onClick={() => void kinhNow()}
              disabled={!canKinh || busy}
              className={`relative flex-1 rounded-2xl py-3 text-2xl font-extrabold tracking-wider text-white disabled:opacity-45 ${hasLine && canKinh ? "lt-kinh" : ""}`}
              style={{ background: `linear-gradient(180deg, #ff4d4d, #b31414)`, boxShadow: `inset 0 0 0 2.5px ${LT.gold}, 0 5px 0 #6a0909` }}
            >
              <Hand className="mr-1 inline h-6 w-6" />
              {iWon ? "Đã kinh ✓" : v.blockedFor > 0 ? `Bị phạt · ${v.blockedFor} số` : "KINH!"}
            </button>
          </div>
          {!over && !iWon && (
            <p className="mt-1 text-center text-[11px] text-white/60">
              {hasLine ? "Đủ hàng rồi — bấm KINH ngay!" : "Bấm số trên tờ để dò. Đủ 5 số một hàng ngang thì hô KINH (kinh sai bị phạt 3 số)."}
            </p>
          )}
        </div>
      )}

      {shout && (
        <div key={shout.key} className="lt-shout pointer-events-none fixed left-1/2 top-[35%] z-30 whitespace-nowrap text-center font-extrabold" style={{ color: shout.color, fontSize: "clamp(2rem, 9vw, 4.2rem)", textShadow: "0 4px 0 rgba(0,0,0,.45), 0 0 28px rgba(255,207,63,.6)" }}>
          <Sparkles className="mx-auto h-10 w-10" />
          {shout.text}
        </div>
      )}

      {over && showResult && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center">
          <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl p-4 sm:p-5" style={{ background: LT.cream, color: LT.ink, border: `3px solid ${LT.gold}` }}>
            <h2 className="text-center text-2xl font-extrabold" style={{ color: LT.red }}>
              {iWon ? "🎉 Bạn KINH rồi!" : v.winners.length ? `🏆 ${[...new Set(v.winners.map((w) => w.seat))].map((s) => v.names[s]).join(", ")} kinh` : "Hết số — ván hoà"}
            </h2>
            {v.winners.length > 0 && (
              <div className="mt-3 space-y-2">
                {v.winners.map((w) => {
                  const t = v.winTickets[`${w.seat}:${w.ticket}`];
                  if (!t) return null;
                  return (
                    <div key={`${w.seat}:${w.ticket}`}>
                      <p className="mb-1 text-xs font-bold">
                        {v.names[w.seat]} — tờ {w.ticket + 1}, hàng {w.row + 1}
                      </p>
                      <TicketCard ticket={t} index={w.ticket} marks={new Set(rowNumbers(t, w.row))} called={called} highlightRow={w.row} compact />
                    </div>
                  );
                })}
              </div>
            )}
            <ul className="mt-3 space-y-1">
              {Array.from({ length: v.n }, (_, i) => i)
                .sort((a, b) => (v.payouts?.[b] ?? 0) - (v.payouts?.[a] ?? 0))
                .map((i) => (
                  <li key={i} className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-bold" style={{ background: i === me ? "rgba(255,207,63,.35)" : "rgba(0,0,0,.05)" }}>
                    <span className="min-w-0 flex-1 truncate">{v.names[i]}</span>
                    {v.payouts && <span className={v.payouts[i] >= 0 ? "text-emerald-700" : "text-rose-700"}>{v.payouts[i] > 0 ? "+" : ""}{v.payouts[i]} xu</span>}
                    <span className="w-16 text-right text-xs opacity-70">Σ {v.scores[i] ?? 0}</span>
                  </li>
                ))}
            </ul>
            <p className="mt-2 text-center text-[11px] opacity-70">Mỗi tờ cược {v.bet} xu — người kinh chia nhau cả hũ.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {onNext && (
                <button type="button" onClick={onNext} className="flex-1 rounded-xl py-3 text-base font-extrabold text-white" style={{ background: `linear-gradient(180deg, #ff4d4d, #b31414)`, boxShadow: `inset 0 0 0 2px ${LT.gold}` }}>
                  {nextLabel}
                </button>
              )}
              <button type="button" onClick={() => setShowResult(false)} className="rounded-xl border border-black/15 px-4 py-3 text-sm font-bold">
                Xem bàn
              </button>
              {resultExtra}
            </div>
          </div>
        </div>
      )}

      <style>{`.lt-drop{animation:ltd .5s cubic-bezier(.2,1.4,.4,1)}@keyframes ltd{from{transform:translateY(-60px) scale(.5) rotate(-90deg);opacity:0}}
.lt-pop{animation:ltp .3s ease-out}@keyframes ltp{from{transform:scale(.9);opacity:0}}
.lt-kinh{animation:ltk .7s ease-in-out infinite}@keyframes ltk{50%{transform:scale(1.04);filter:brightness(1.25)}}
.lt-shout{animation:lts 1.6s ease-out forwards;transform:translateX(-50%)}@keyframes lts{0%{transform:translateX(-50%) scale(.3);opacity:0}18%{transform:translateX(-50%) scale(1.15);opacity:1}75%{opacity:1}100%{transform:translateX(-50%) scale(1);opacity:0}}
@media (prefers-reduced-motion: reduce){.lt-drop,.lt-pop,.lt-kinh,.lt-shout{animation:none}}`}</style>
    </div>
  );
}
