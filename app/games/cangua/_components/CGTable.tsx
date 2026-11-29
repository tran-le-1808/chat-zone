"use client";

/** BÀN CỜ CÁ NGỰA (dùng chung cho chơi với máy và online): bàn 3D + thông tin người chơi + nút lắc / chọn ngựa */
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Bot, Crown, ScrollText, X } from "lucide-react";
import { COLOR_NAME, homeStep, isHome, moveAnimMs, progressOf, ROLL_ANIM_MS, score, STABLE, TRACK, type CGEvent, type CGMove, type CGState } from "../_lib/game";
import { cgSound } from "../_lib/sound";
import { CG, font, SIDE } from "./theme";
import { DiceOverlay, DicePanel } from "./CGDice";

// three.js chỉ chạy ở trình duyệt
const Board3D = dynamic(() => import("./Board3D"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-white/60">Đang dựng bàn cờ 3D…</div>,
});

export interface CGTableView extends Pick<CGState, "n" | "colors" | "horses" | "turn" | "phase" | "dice" | "left" | "rolls" | "winner" | "events" | "settings"> {
  mySeat: number;
  /** Nước đi được của mình (rỗng nếu không phải lượt mình) */
  moves: CGMove[];
  games: number;
  names: string[];
  bots: boolean[];
  connected?: boolean[];
  /** Số ván thắng */
  scores: number[];
  /** Hạn hành động (giờ máy khách, ms); null = không giới hạn */
  deadline: number | null;
  turnSeconds: number;
}

type Ok = Promise<boolean> | boolean;

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function useCompact() {
  const [c, setC] = useState(false);
  useEffect(() => {
    const f = () => setC(window.innerWidth < 640);
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return c;
}

function describe(e: CGEvent, names: string[], me: number, colors: number[]): string | null {
  const who = (i: number | undefined) => (i === undefined ? "" : i === me ? "Bạn" : (names[i] ?? ""));
  switch (e.kind) {
    case "start":
      return `🏁 Bắt đầu — ${who(e.seat)} lắc trước`;
    case "roll":
      return `🎲 ${who(e.seat)} lắc được ${e.pair ? `${e.pair[0]} + ${e.pair[1]}${e.pair[0] === e.pair[1] ? " (đôi)" : ""}` : ""}`;
    case "out":
      return `🐎 ${who(e.seat)} ra quân`;
    case "move":
      return `➡️ ${who(e.seat)} đi ${e.dice} ô`;
    case "enter":
      return `🏠 ${who(e.seat)} lên chuồng bậc ${e.to !== undefined ? homeStep(e.to) : ""}`;
    case "up":
      return `⬆️ ${who(e.seat)} lên bậc ${e.to !== undefined ? homeStep(e.to) : ""}`;
    case "kick":
      return `💥 ${who(e.seat)} đá ngựa ${COLOR_NAME[colors[e.target!]]} (${who(e.target)}) về chuồng!`;
    case "pass":
      return `😶 ${who(e.seat)} không đi được`;
    case "again":
      return `✨ ${who(e.seat)} lắc ra đôi — được lắc thêm`;
    case "win":
      return `🏆 ${who(e.seat)} đưa đủ 4 ngựa về đích — thắng!`;
  }
}

function moveLabel(m: CGMove, color: number, colors: number[], names: string[]): string {
  if (m.from === STABLE) return m.kick ? `Ra quân, đá ngựa ${names[m.kick.seat]}` : "Ra quân";
  if (isHome(m.to)) return isHome(m.from) ? `Lên bậc ${homeStep(m.to)}` : `Vào chuồng, bậc ${homeStep(m.to)}`;
  const left = TRACK - 1 - progressOf(color, m.to);
  return `${m.kick ? `Đá ngựa ${COLOR_NAME[colors[m.kick.seat]]}` : "Đi"} · còn ${left} ô tới cửa`;
}

export default function CGTable({ view, onRoll, onMove, onNext, nextLabel = "Ván mới", header, resultExtra }: { view: CGTableView; onRoll: (zone: number) => Ok; onMove: (horse: number, die: number) => Ok; onNext?: () => void; nextLabel?: string; header: React.ReactNode; resultExtra?: React.ReactNode }) {
  const v = view;
  const me = v.mySeat;
  const compact = useCompact();
  const now = useNow(true);
  const [busy, setBusy] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [hiddenFor, setHiddenFor] = useState<number | null>(null);
  const [readyAt, setReadyAt] = useState(0);
  const myColor = me >= 0 ? v.colors[me] : 0;

  // chờ xúc xắc lăn / ngựa nhảy xong mới cho thao tác tiếp
  const anim = useRef({ games: -1, lastId: Number.MAX_SAFE_INTEGER, readyAt: 0, myTurn: false });
  useEffect(() => {
    const h = anim.current;
    const lastId = v.events.length ? v.events[v.events.length - 1].id : 0;
    if (h.games !== v.games) {
      h.lastId = h.games === -1 ? lastId : 0;
      h.games = v.games;
    }
    const fresh = v.events.filter((e) => e.id > h.lastId);
    h.lastId = Math.max(h.lastId === Number.MAX_SAFE_INTEGER ? 0 : h.lastId, lastId);
    let until = Math.max(Date.now(), h.readyAt);
    for (const e of fresh) {
      if (e.kind === "roll") {
        // tiếng lắc / ra kết quả do lớp xúc xắc (giống Cờ tỷ phú) phát
        until = Math.max(until, Date.now() + ROLL_ANIM_MS + 150);
      } else if ((e.kind === "move" || e.kind === "out" || e.kind === "enter" || e.kind === "up") && e.from !== undefined && e.to !== undefined) {
        const kicked = fresh.some((k) => k.kind === "kick" && k.id === e.id + 1);
        until += moveAnimMs(v.colors[e.seat], { from: e.from, to: e.to, kick: kicked ? { seat: 0, horse: 0 } : null });
        if (e.kind === "out") cgSound.play("out");
        if (e.kind === "enter" || e.kind === "up") setTimeout(() => cgSound.play("home"), until - Date.now() - 200);
      } else if (e.kind === "win") {
        const won = e.seat === me;
        setTimeout(() => cgSound.play(won ? "win" : "lose"), until - Date.now());
      }
    }
    h.readyAt = until;
    setReadyAt(until);
  }, [v.events, v.games, v.colors, me]);
  const ready = now >= readyAt;

  const myTurn = me >= 0 && v.phase !== "over" && v.turn === me;
  useEffect(() => {
    const h = anim.current;
    if (myTurn && ready && !h.myTurn) cgSound.play("turn");
    h.myTurn = myTurn && ready;
  }, [myTurn, ready]);

  const [pickFor, setPickFor] = useState<number | null>(null);
  const pickHorse = (h: number) => {
    const opts = v.moves.filter((m) => m.horse === h);
    if (opts.length > 1 && new Set(opts.map((m) => m.die)).size > 1) setPickFor(h);
    else if (opts[0]) void run(() => onMove(h, opts[0].die));
  };
  const lastRoll = [...v.events].reverse().find((e) => e.kind === "roll" && e.pair);

  const run = async (fn: () => Ok) => {
    if (busy) return;
    cgSound.unlock();
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const canRoll = myTurn && v.phase === "roll" && ready && !busy;
  const canMove = myTurn && v.phase === "move" && ready && !busy;
  const remain = v.deadline !== null ? Math.max(0, v.deadline - now) / 1000 : null;
  const maxScore = 4 * (TRACK + 6);
  const stateForScore = { colors: v.colors, horses: v.horses } as CGState;

  return (
    <div className={`${font.className} flex h-dvh flex-col overflow-hidden text-white`} style={{ background: CG.bg }}>
      {header}
      <div className="relative min-h-0 flex-1">
        <Board3D colors={v.colors} horses={v.horses} events={v.events} gameKey={v.games} movable={canMove ? v.moves.map((m) => ({ horse: m.horse, to: m.to })) : []} mySeat={me} onPick={(h) => canMove && pickHorse(h)} viewColor={myColor} compact={compact} />
        <DiceOverlay roll={lastRoll?.pair ? { id: lastRoll.id + v.games * 100000, d1: lastRoll.pair[0], d2: lastRoll.pair[1] } : null} who={lastRoll && lastRoll.seat !== me ? v.names[lastRoll.seat] : undefined} />

        {/* người chơi */}
        <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap justify-center gap-1.5">
          {Array.from({ length: v.n }, (_, i) => i).map((i) => {
            const side = SIDE[v.colors[i]];
            const active = v.phase !== "over" && v.turn === i;
            const pct = Math.round((score(stateForScore, i) / maxScore) * 100);
            return (
              <div key={i} className="pointer-events-auto relative flex items-center gap-1.5 rounded-xl px-2 py-1" style={{ background: "rgba(10,14,28,.78)", border: `2px solid ${active ? side.main : "rgba(255,255,255,.12)"}`, boxShadow: active ? `0 0 14px ${side.main}` : undefined }}>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ background: side.main }}>
                  {v.winner === i ? <Crown className="h-3.5 w-3.5" /> : v.bots[i] ? <Bot className="h-3.5 w-3.5" /> : (v.names[i] ?? "?").charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="max-w-[6.5rem] truncate text-[11px] font-bold leading-tight">{i === me ? `${v.names[i]} (bạn)` : v.names[i]}</p>
                  <span className="mt-0.5 block h-1 w-20 overflow-hidden rounded-full bg-white/15">
                    <span className="block h-full" style={{ width: `${pct}%`, background: side.main }} />
                  </span>
                </div>
                {v.scores[i] > 0 && <span className="text-[10px] font-extrabold text-[#ffc94a]">{v.scores[i]}🏆</span>}
                {v.connected && !v.connected[i] && !v.bots[i] && <span className="text-[9px] text-rose-300">mất kết nối</span>}
                {active && remain !== null && (
                  <span className="absolute inset-x-2 -bottom-1 h-1 overflow-hidden rounded-full bg-black/50">
                    <span className={`block h-full ${remain < 5 ? "bg-rose-500" : "bg-[#ffc94a]"}`} style={{ width: `${Math.min(100, (remain / v.turnSeconds) * 100)}%` }} />
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <button type="button" onClick={() => setShowLog((x) => !x)} className="absolute bottom-2 right-2 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-[#ffc94a]/40 bg-black/50 text-[#ffc94a]" aria-label="Nhật ký ván">
          <ScrollText className="h-4 w-4" />
        </button>
        {showLog && (
          <aside className="absolute bottom-14 right-2 z-20 flex max-h-[55%] w-72 max-w-[85vw] flex-col rounded-2xl border border-white/10 bg-black/85">
            <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-[#ffc94a]">
              <ScrollText className="h-4 w-4" /> Nhật ký ván
              <button type="button" onClick={() => setShowLog(false)} className="ml-auto" aria-label="Đóng nhật ký">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2 text-xs">
              {v.events
                .slice()
                .reverse()
                .map((e) => {
                  const t = describe(e, v.names, me, v.colors);
                  return t ? (
                    <p key={e.id} className={e.kind === "kick" ? "font-bold text-rose-300" : e.kind === "win" ? "font-bold text-[#ffc94a]" : "text-white/85"}>
                      {t}
                    </p>
                  ) : null;
                })}
            </div>
          </aside>
        )}
      </div>

      {/* thao tác */}
      <div className="shrink-0 px-3 pb-3 pt-2" style={{ background: "linear-gradient(180deg, #141b30, #0a0e1c)" }}>
        <div className="mx-auto max-w-xl">
          {v.phase === "over" ? null : myTurn ? (
            v.phase === "roll" ? (
              <div className="mx-auto max-w-md">
                <DicePanel disabled={!canRoll} onRelease={(zone) => void run(() => onRoll(zone))} hint={remain !== null && ready ? `Tới lượt bạn · còn ${Math.ceil(remain)} giây` : undefined} />
              </div>
            ) : ready ? (
              <div className="space-y-1.5">
                <p className="text-center text-sm font-bold">
                  Còn mặt{" "}
                  {v.left.map((d, i) => (
                    <b key={i} className="mx-0.5 inline-flex h-6 w-6 items-center justify-center rounded-md bg-white text-[#2a1a0a]">
                      {d}
                    </b>
                  ))}{" "}
                  — chạm ngựa đang nhún trên bàn, hoặc chọn bên dưới
                  {remain !== null ? ` · ${Math.ceil(remain)}s` : ""}
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {v.moves.map((m) => (
                    <button key={`${m.horse}-${m.die}`} type="button" disabled={busy} onClick={() => void run(() => onMove(m.horse, m.die))} className="rounded-xl px-3 py-2 text-xs font-extrabold text-white" style={{ background: m.kick ? CG.accent : SIDE[myColor].dark, border: `1.5px solid ${pickFor === m.horse ? "#ffe066" : SIDE[myColor].main}` }}>
                      🎲{m.die} · Ngựa {m.horse + 1}: {moveLabel(m, myColor, v.colors, v.names)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="py-3 text-center text-sm text-white/60">Xúc xắc đang lăn…</p>
            )
          ) : (
            <p className="py-3 text-center text-sm text-white/70">
              {v.dice !== null && ready ? `${v.names[v.turn]} vừa lắc ${v.dice[0]} + ${v.dice[1]} · ` : ""}Đang chờ <b style={{ color: SIDE[v.colors[v.turn]].main }}>{v.names[v.turn]}</b>…
            </p>
          )}
        </div>
      </div>

      {canMove && pickFor !== null && v.moves.some((m) => m.horse === pickFor) && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={() => setPickFor(null)}>
          <div className="w-full max-w-xs rounded-3xl p-4 text-center" style={{ background: CG.cream, color: CG.ink, border: `3px solid ${CG.gold}` }} onClick={(e) => e.stopPropagation()}>
            <p className="mb-2 font-extrabold">Ngựa {pickFor + 1} đi bằng mặt nào?</p>
            <div className="grid gap-2">
              {v.moves
                .filter((m) => m.horse === pickFor)
                .map((m) => (
                  <button
                    key={m.die}
                    type="button"
                    onClick={() => {
                      setPickFor(null);
                      void run(() => onMove(m.horse, m.die));
                    }}
                    className="rounded-xl py-2.5 text-sm font-extrabold text-white"
                    style={{ background: m.kick ? CG.accent : SIDE[myColor].main }}
                  >
                    🎲 {m.die} · {moveLabel(m, myColor, v.colors, v.names)}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {v.phase === "over" && hiddenFor !== v.games && ready && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-3xl p-5 text-center" style={{ background: CG.cream, color: CG.ink, border: `3px solid ${CG.gold}` }}>
            <h2 className="text-2xl font-extrabold" style={{ color: v.winner !== null ? SIDE[v.colors[v.winner]].dark : CG.ink }}>
              {v.winner === me ? "🎉 Bạn về đích đầu tiên!" : v.winner !== null ? `🏆 ${v.names[v.winner]} thắng` : "Ván kết thúc"}
            </h2>
            <ul className="mt-3 space-y-1 text-left">
              {Array.from({ length: v.n }, (_, i) => i)
                .sort((a, b) => score(stateForScore, b) - score(stateForScore, a))
                .map((i) => (
                  <li key={i} className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-bold" style={{ background: i === me ? "rgba(255,201,74,.35)" : "rgba(0,0,0,.05)" }}>
                    <span className="h-3 w-3 rounded-full" style={{ background: SIDE[v.colors[i]].main }} />
                    <span className="min-w-0 flex-1 truncate">{v.names[i]}</span>
                    <span className="text-xs opacity-70">{v.horses[i].filter(isHome).length}/4 ngựa về chuồng · {v.scores[i]} ván thắng</span>
                  </li>
                ))}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              {onNext && (
                <button type="button" onClick={onNext} className="flex-1 rounded-xl py-3 font-extrabold text-[#2a1a0a]" style={{ background: `linear-gradient(180deg, #ffd76a, ${CG.gold2})` }}>
                  {nextLabel}
                </button>
              )}
              <button type="button" onClick={() => setHiddenFor(v.games)} className="rounded-xl border border-black/15 px-4 py-3 text-sm font-bold">
                Xem bàn
              </button>
              {resultExtra}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
