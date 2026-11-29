"use client";

/** BÀN POKER (dùng chung cho chơi với máy và online) — chỉ thấy bài tẩy của mình (và bài đã lật) */
import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Crown } from "lucide-react";
import { STREET_LABEL, type PKAction, type PKEvent, type PKView } from "../_lib/game";
import { pkSound } from "../_lib/sound";
import { CardBack, CardFace, ChipStack } from "./PKCard";
import { chips, font, PK, ROOM_BG } from "./theme";

export interface PKTableView extends PKView {
  names: string[];
  bots: boolean[];
  connected?: boolean[];
  /** Lãi / lỗ chip cộng dồn (so với tiền mua vào) */
  scores: number[];
  /** Hạn hành động của người đang tới lượt (giờ máy khách, ms); null = không giới hạn */
  deadline: number | null;
  turnSeconds: number;
}

type Ok = Promise<boolean> | boolean;

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** Nhãn hành động gần nhất của từng ghế trong đường cược hiện tại */
function lastActions(events: PKEvent[], n: number): (string | null)[] {
  const out: (string | null)[] = new Array(n).fill(null);
  let from = 0;
  events.forEach((e, i) => {
    if (e.kind === "street" || e.kind === "hand") from = i + 1;
  });
  for (const e of events.slice(from)) {
    if (e.seat === undefined) continue;
    const a = e.amount !== undefined ? chips(e.amount) : "";
    out[e.seat] = e.kind === "fold" ? "Bỏ bài" : e.kind === "check" ? "Xem" : e.kind === "call" ? "Theo" : e.kind === "bet" ? `Cược ${a}` : e.kind === "raise" ? `Tố ${a}` : e.kind === "allin" ? "Tất tay!" : e.kind === "blind" ? `Mù ${a}` : out[e.seat];
  }
  return out;
}

export default function PKTable({ view, onAct, header, overlay }: { view: PKTableView; onAct: (a: PKAction) => Ok; header: React.ReactNode; overlay?: React.ReactNode }) {
  const v = view;
  const me = v.mySeat;
  const now = useNow(!v.done && v.deadline !== null);
  const lg = v.legal;
  const myTurn = !!lg;
  const [busy, setBusy] = useState(false);
  const [raise, setRaise] = useState<{ key: string; val: number } | null>(null);
  const turnKey = `${v.handNo}:${v.street}:${v.toAct}:${v.currentBet}`;
  const raiseVal = lg?.raise ? Math.max(lg.raise.min, Math.min(lg.raise.max, raise?.key === turnKey ? raise.val : lg.raise.min)) : 0;
  const acts = useMemo(() => lastActions(v.events, v.n), [v.events, v.n]);

  // âm thanh theo sự kiện mới
  const seen = useRef({ hand: -1, lastId: Number.MAX_SAFE_INTEGER, myTurn: false });
  useEffect(() => {
    const h = seen.current;
    const lastId = v.events.length ? v.events[v.events.length - 1].id : 0;
    if (v.handNo !== h.hand) {
      h.lastId = h.hand === -1 ? lastId : 0;
      h.hand = v.handNo;
      if (lastId) pkSound.play("deal");
    }
    const fresh = v.events.filter((e) => e.id > h.lastId);
    h.lastId = Math.max(h.lastId === Number.MAX_SAFE_INTEGER ? 0 : h.lastId, lastId);
    let wonSound: "win" | "lose" | null = null;
    for (const e of fresh) {
      if (e.kind === "street") pkSound.play("flip");
      else if (e.kind === "check") pkSound.play("check");
      else if (e.kind === "fold") pkSound.play("fold");
      else if (e.kind === "call" || e.kind === "bet" || e.kind === "raise") pkSound.play("chips");
      else if (e.kind === "allin") pkSound.play("allin");
      else if (e.kind === "win") wonSound = e.seat === me ? "win" : (wonSound ?? (me >= 0 && v.inHand[me] ? "lose" : null));
    }
    if (wonSound) {
      const s = wonSound;
      setTimeout(() => pkSound.play(s), 300);
    }
    if (myTurn && !h.myTurn) pkSound.play("turn");
    h.myTurn = myTurn;
  }, [v.events, v.handNo, me, myTurn, v.inHand]);

  const run = async (a: PKAction) => {
    if (busy) return;
    pkSound.unlock();
    setBusy(true);
    try {
      await onAct(a);
    } finally {
      setBusy(false);
    }
  };

  const remain = v.deadline !== null ? Math.max(0, v.deadline - now) / 1000 : null;
  const order = Array.from({ length: v.n }, (_, k) => (Math.max(0, me) + k) % v.n);
  const pos = (k: number, rx: number, ry: number) => {
    const t = Math.PI / 2 + (k * 2 * Math.PI) / v.n;
    return { left: `${50 + rx * Math.cos(t)}%`, top: `${50 + ry * Math.sin(t)}%` };
  };
  const winners = new Set(v.result?.pots.flatMap((p) => p.winners) ?? []);
  const winCards = new Set(v.result?.winningCards ?? []);
  const pot = v.pot;
  const toCall = lg?.toCall ?? 0;
  const presets = lg?.raise
    ? (
        [
          ["Tối thiểu", lg.raise.min],
          ["½ pot", v.currentBet + Math.round((pot + toCall) * 0.5)],
          ["¾ pot", v.currentBet + Math.round((pot + toCall) * 0.75)],
          ["Pot", v.currentBet + pot + toCall],
        ] as const
      ).filter(([, x]) => x >= lg.raise!.min && x < lg.raise!.max)
    : [];

  const seat = (i: number, k: number) => {
    if (!v.inHand[i] && v.stacks[i] === 0 && !v.result) return null;
    const active = !v.done && v.toAct === i;
    const out = !v.inHand[i];
    const folded = v.folded[i] && v.inHand[i];
    const won = winners.has(i);
    const net = v.result?.net[i] ?? 0;
    const p = pos(k, 41, 40);
    return (
      <div key={i} className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={p}>
        {/* bài */}
        <div className="mb-[-10px] flex h-[38px] items-end">
          {i === me ? null : v.hole[i] ? v.hole[i]!.map((c, j) => <CardFace key={c} card={c} w={30} glow={winCards.has(c) && won} style={{ marginLeft: j ? -8 : 0, transform: `rotate(${j ? 6 : -6}deg)` }} />) : v.holding[i] ? [0, 1].map((j) => <CardBack key={j} w={24} style={{ marginLeft: j ? -10 : 0, transform: `rotate(${j ? 7 : -7}deg)` }} />) : null}
        </div>
        <div
          className={`relative min-w-[96px] rounded-2xl px-2.5 py-1.5 text-center ${active ? "pk-active" : ""}`}
          style={{
            background: won ? "linear-gradient(180deg,#5a4413,#2a1f08)" : "rgba(8,12,10,.85)",
            border: `2px solid ${won ? PK.gold : active ? PK.gold : "rgba(255,255,255,.14)"}`,
            opacity: folded || out ? 0.5 : 1,
          }}
        >
          <p className="flex items-center justify-center gap-1 truncate text-[11px] font-bold text-white/90">
            {v.bots[i] && <Bot className="h-3 w-3 shrink-0" />}
            {won && <Crown className="h-3 w-3 shrink-0 text-[#f2c14e]" />}
            <span className="max-w-[6.5rem] truncate">{i === me ? `${v.names[i]} (bạn)` : v.names[i]}</span>
          </p>
          <p className="text-sm font-extrabold tabular-nums text-[#f2c14e]">{out && !v.stacks[i] ? "Hết chip" : chips(v.stacks[i])}</p>
          {acts[i] && !v.done && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 text-[10px] font-extrabold leading-5 text-[#1a1410]" style={{ background: acts[i] === "Bỏ bài" ? "#9ca3af" : acts[i] === "Tất tay!" ? "#ff6b6b" : PK.gold }}>{acts[i]}</span>}
          {v.done && v.result && v.inHand[i] && net !== 0 && <span className={`absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 text-[10px] font-extrabold leading-5 ${net > 0 ? "bg-emerald-400 text-emerald-950" : "bg-rose-500 text-white"}`}>{net > 0 ? "+" : ""}{chips(net)}</span>}
          {v.result?.hands[i] && <p className="max-w-[8rem] truncate text-[10px] font-bold text-emerald-300">{v.result.hands[i]}</p>}
          {v.connected && !v.connected[i] && !v.bots[i] && <p className="text-[9px] text-rose-300">mất kết nối</p>}
          {/* nút chia, mù */}
          <span className="absolute -right-2 -top-2 flex gap-0.5">
            {v.dealer === i && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-black text-black shadow">D</span>}
          </span>
          {active && remain !== null && (
            <span className="absolute inset-x-2 -bottom-1 h-1 overflow-hidden rounded-full bg-black/50">
              <span className={`block h-full ${remain < 5 ? "bg-rose-500" : "bg-[#f2c14e]"}`} style={{ width: `${Math.min(100, (remain / v.turnSeconds) * 100)}%` }} />
            </span>
          )}
        </div>
        {v.allIn[i] && !v.done && <span className="mt-0.5 rounded-full bg-rose-600 px-2 text-[10px] font-extrabold leading-4 text-white">TẤT TAY</span>}
      </div>
    );
  };

  const resultText = (() => {
    if (!v.result) return null;
    return v.result.pots
      .map((p, idx) => `${v.result!.pots.length > 1 ? (idx === 0 ? "Pot chính" : `Pot phụ ${idx}`) + ": " : ""}${p.winners.map((w) => (w === me ? "Bạn" : v.names[w])).join(", ")} ăn ${chips(p.amount)}${p.hand ? ` — ${p.hand}` : ""}`)
      .join(" · ");
  })();

  return (
    <div className={`${font.className} flex h-dvh flex-col overflow-hidden text-white`} style={ROOM_BG}>
      {header}
      <div className="relative min-h-0 flex-1 px-2 pb-1 pt-6 sm:px-6">
        {/* bàn nỉ */}
        <div className="absolute inset-x-[7%] inset-y-[12%] rounded-[50%]" style={{ background: `radial-gradient(ellipse at 50% 40%, ${PK.felt} 0%, ${PK.feltDark} 85%)`, border: `10px solid ${PK.wood}`, boxShadow: "inset 0 0 40px rgba(0,0,0,.55), 0 20px 50px rgba(0,0,0,.6), 0 0 0 2px #2b190d" }} />
        {/* cược trước mặt từng ghế */}
        {order.map((i, k) => (v.bets[i] > 0 ? <div key={`b${i}`} className="absolute z-10 -translate-x-1/2 -translate-y-1/2" style={pos(k, 25, 22)}><ChipStack amount={v.bets[i]} /></div> : null))}
        {/* giữa bàn */}
        <div className="absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5">
          <span className="rounded-full bg-black/40 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-widest text-white/80">
            {STREET_LABEL[v.street]} · ván #{v.handNo}
          </span>
          <div className="flex gap-1">
            {Array.from({ length: 5 }, (_, k) =>
              v.board[k] !== undefined ? (
                <span key={v.board[k]} className="pk-flip">
                  <CardFace card={v.board[k]} w={40} glow={winCards.has(v.board[k])} dim={v.done && v.result?.showdown && !winCards.has(v.board[k])} />
                </span>
              ) : (
                <span key={`e${k}`} className="inline-block rounded-[9%] border border-dashed border-white/20" style={{ width: 40, height: 57 }} />
              ),
            )}
          </div>
          <ChipStack amount={pot} label={`Pot ${chips(pot)}`} />
        </div>
        {order.map((i, k) => seat(i, k))}
        {resultText && (
          <div className="pk-pop absolute inset-x-3 top-1 z-20 mx-auto max-w-xl rounded-2xl px-3 py-1.5 text-center text-xs font-bold" style={{ background: "rgba(0,0,0,.75)", border: `1.5px solid ${PK.gold}` }}>
            🏆 {resultText}
          </div>
        )}
      </div>

      {/* bài của mình + hành động */}
      <div className="relative shrink-0 px-3 pb-3 pt-2" style={{ background: "linear-gradient(180deg, rgba(10,18,16,.2), #050807)" }}>
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 sm:flex-row sm:items-end">
          {me >= 0 && v.hole[me] && (
            <div className="flex shrink-0 items-end gap-2">
              <div className="flex">
                {v.hole[me]!.map((c, j) => (
                  <CardFace key={c} card={c} w={58} glow={winCards.has(c) && winners.has(me)} dim={v.folded[me]} style={{ marginLeft: j ? -14 : 0, transform: `rotate(${j ? 5 : -5}deg)` }} />
                ))}
              </div>
              <div className="pb-1 text-left">
                <p className="text-[11px] font-bold text-white/60">{v.folded[me] ? "Đã bỏ bài" : "Bài của bạn"}</p>
                {v.myHand && !v.folded[me] && <p className="text-sm font-extrabold text-emerald-300">{v.myHand}</p>}
                <p className="text-[11px] text-white/60">
                  Chip: <b className="text-[#f2c14e]">{chips(v.stacks[me])}</b> · {(v.scores[me] ?? 0) >= 0 ? "lãi" : "lỗ"} {chips(Math.abs(v.scores[me] ?? 0))}
                </p>
              </div>
            </div>
          )}
          <div className="w-full min-w-0 flex-1">
            {myTurn && lg ? (
              <div className="space-y-2">
                {lg.raise && (
                  <div className="flex items-center gap-2">
                    <input type="range" min={lg.raise.min} max={lg.raise.max} step={v.blinds.sb} value={raiseVal} onChange={(e) => setRaise({ key: turnKey, val: Number(e.target.value) })} className="min-w-0 flex-1 accent-[#f2c14e]" aria-label="Mức tố" />
                    <span className="w-20 shrink-0 text-right text-sm font-extrabold tabular-nums text-[#f2c14e]">{chips(raiseVal)}</span>
                  </div>
                )}
                {presets.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {presets.map(([label, x]) => (
                      <button key={label} type="button" onClick={() => setRaise({ key: turnKey, val: x })} className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold hover:bg-white/20">
                        {label}
                      </button>
                    ))}
                    {lg.raise && (
                      <button type="button" onClick={() => setRaise({ key: turnKey, val: lg.raise!.max })} className="rounded-lg bg-rose-600/80 px-2 py-1 text-[11px] font-bold hover:bg-rose-600">
                        Tất tay
                      </button>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" disabled={busy} onClick={() => void run({ kind: "fold" })} className="rounded-xl bg-white/10 py-3 text-sm font-extrabold hover:bg-white/15 disabled:opacity-50">
                    Bỏ bài
                  </button>
                  <button type="button" disabled={busy} onClick={() => void run(lg.canCheck ? { kind: "check" } : { kind: "call" })} className="rounded-xl py-3 text-sm font-extrabold text-[#0a1210] disabled:opacity-50" style={{ background: "#7be3a2" }}>
                    {lg.canCheck ? "Xem" : lg.toCall >= v.stacks[me] ? `Tất tay ${chips(lg.toCall)}` : `Theo ${chips(lg.toCall)}`}
                  </button>
                  <button type="button" disabled={busy || !lg.raise} onClick={() => lg.raise && void run({ kind: "raise", to: raiseVal })} className="rounded-xl py-3 text-sm font-extrabold text-[#1a1410] disabled:opacity-40" style={{ background: `linear-gradient(180deg, ${PK.gold}, ${PK.gold2})` }}>
                    {!lg.raise ? "Không được tố" : raiseVal >= lg.raise.max ? "Tất tay!" : v.currentBet === 0 ? `Cược ${chips(raiseVal)}` : `Tố tới ${chips(raiseVal)}`}
                  </button>
                </div>
                {remain !== null && <p className="text-center text-[11px] text-white/60">Còn {Math.ceil(remain)} giây — hết giờ tự Xem hoặc Bỏ bài</p>}
              </div>
            ) : (
              <p className="py-3 text-center text-sm text-white/60">
                {v.done ? "Ván kết thúc — chia ván mới ngay sau đây…" : me >= 0 && v.folded[me] ? "Bạn đã bỏ bài — chờ ván sau" : v.toAct >= 0 ? `Đang chờ ${v.names[v.toAct]}…` : "…"}
              </p>
            )}
          </div>
        </div>
      </div>
      {overlay}
      <style>{`.pk-flip{display:inline-block;animation:pkf .35s ease-out}@keyframes pkf{from{transform:rotateY(90deg) scale(.8);opacity:0}}
.pk-active{animation:pka 1.2s ease-in-out infinite}@keyframes pka{50%{box-shadow:0 0 22px ${PK.gold}}}
.pk-pop{animation:pkp .35s ease-out}@keyframes pkp{from{transform:translateY(-8px);opacity:0}}
@media (prefers-reduced-motion: reduce){.pk-flip,.pk-active,.pk-pop{animation:none}}`}</style>
    </div>
  );
}
