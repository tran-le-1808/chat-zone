"use client";

/** BÀN PHÁO TẾT (dùng chung cho chơi với máy và online) — chỉ thấy bài của mình */
import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Eye, Hand, ScrollText, Skull, X } from "lucide-react";
import { classify, KIND_INFO, kindOf, NAMEABLE, needsName, needsTarget, PLAY_LABEL, type Kind, type PTView } from "../_lib/game";
import { ptSound } from "../_lib/sound";
import { depthLabel, describe } from "./log";
import { KindArt, PTCardBack, PTCardFace } from "./PTCard";
import { font, GROUP_COLOR, PT, TABLE_BG } from "./theme";

export interface PTTableView extends PTView {
  /** Tăng mỗi khi bàn đổi (để phát âm thanh / hiệu ứng) */
  step: number;
  games: number;
  names: string[];
  bots: boolean[];
  connected?: boolean[];
  /** Hạn (giờ máy khách, ms) của người đang phải hành động; null = không giới hạn */
  deadline: number | null;
  turnSeconds: number;
  /** Hạn hết thời gian can (giờ máy khách, ms) */
  reactDeadline: number | null;
  reactMs: number;
  /** Số ván thắng */
  scores: number[];
}

type Ok = Promise<boolean> | boolean;

function useCardWidth() {
  const [w, setW] = useState(76);
  useEffect(() => {
    const f = () => setW(Math.max(54, Math.min(92, Math.floor((window.innerWidth - 24) / 6))));
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return w;
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function Modal({ children, onClose, title }: { children: React.ReactNode; onClose?: () => void; title: string }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center" onClick={onClose}>
      <div className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-3xl p-4 sm:p-5" style={{ background: PT.cream, color: PT.ink, border: `3px solid ${PT.gold}` }} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="flex-1 text-lg font-extrabold" style={{ color: PT.red }}>
            {title}
          </h2>
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-lg p-1 hover:bg-black/5">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

function Bar({ remain, total, danger = 3 }: { remain: number; total: number; danger?: number }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-black/40">
      <span className={`block h-full transition-[width] duration-100 ${remain < danger ? "bg-rose-500" : "bg-[#f6c445]"}`} style={{ width: `${Math.max(0, Math.min(100, (remain / total) * 100))}%` }} />
    </span>
  );
}

export default function PTTable({
  view,
  onPlay,
  onCan,
  onDraw,
  onGive,
  onPick,
  onHide,
  onNext,
  nextLabel = "Ván mới",
  header,
  resultExtra,
}: {
  view: PTTableView;
  onPlay: (cards: number[], target: number | null, named: Kind | null) => Ok;
  onCan: () => Ok;
  onDraw: () => Ok;
  onGive: (card: number) => Ok;
  onPick: (card: number) => Ok;
  onHide: (depth: number) => Ok;
  onNext?: () => void;
  nextLabel?: string;
  header: React.ReactNode;
  resultExtra?: React.ReactNode;
}) {
  const v = view;
  const me = v.mySeat;
  const cw = useCardWidth();
  const over = v.phase === "over";
  const myPlay = !over && me >= 0 && v.alive[me] && v.phase === "play" && v.turn === me;
  const myAsk = !over && me >= 0 && v.ask && v.ask.seat === me ? v.ask : null;
  const now = useNow(!over && (v.deadline !== null || v.reactDeadline !== null));

  const [sel, setSel] = useState<number[]>([]);
  const [chooser, setChooser] = useState<{ cards: number[]; target: number | null } | null>(null);
  const [peek, setPeek] = useState<number[] | null>(null);
  const [depth, setDepth] = useState(0);
  const [flash, setFlash] = useState<{ key: number; text: string; color: string; boom?: boolean } | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [showResult, setShowResult] = useState(true);
  const [busy, setBusy] = useState(false);

  const selected = myPlay ? sel.filter((c) => v.hand.includes(c)) : [];
  const combo = classify(selected);

  // âm thanh / hiệu ứng theo sự kiện mới
  const seen = useRef({ games: -1, lastId: Number.MAX_SAFE_INTEGER, myAct: false });
   
  useEffect(() => {
    const h = seen.current;
    const lastId = v.events.length ? v.events[v.events.length - 1].id : 0;
    if (v.games !== h.games) {
      if (h.games !== -1) ptSound.play("deal");
      setShowResult(true);
      setSel([]);
      setPeek(null);
      h.lastId = h.games === -1 ? lastId : 0;
      h.games = v.games;
    }
    const fresh = v.events.filter((e) => e.id > h.lastId);
    h.lastId = Math.max(h.lastId === Number.MAX_SAFE_INTEGER ? 0 : h.lastId, lastId);
    for (const e of fresh) {
      const name = e.seat === me ? "Bạn" : (v.names[e.seat] ?? "");
      switch (e.kind) {
        case "deal":
          ptSound.play("deal");
          break;
        case "play":
          ptSound.play("play");
          break;
        case "can":
          ptSound.play("can");
          setFlash({ key: e.id, text: "CAN!", color: "#c9a2ff" });
          break;
        case "nullified":
          setFlash({ key: e.id, text: "Bị can!", color: "#ff8a8a" });
          break;
        case "shuffle":
          ptSound.play("shuffle");
          setFlash({ key: e.id, text: "Xáo!", color: PT.gold });
          break;
        case "attack":
          ptSound.play("attack");
          setFlash({ key: e.id, text: e.target === me ? `Bạn phải đi ${e.turns} lượt!` : `Đùn! ×${e.turns}`, color: "#ffb36b" });
          break;
        case "skip":
          ptSound.play("swap");
          break;
        case "steal":
        case "give":
        case "take":
        case "pick":
          ptSound.play("swap");
          break;
        case "peek":
          if (e.seat === me && e.cards) {
            ptSound.play("peek");
            setPeek(e.cards);
          }
          break;
        case "draw":
          ptSound.play("draw");
          break;
        case "explode":
          ptSound.play("explode");
          setFlash({ key: e.id, text: `ĐÙNG! ${name}`, color: "#ffd166", boom: true });
          break;
        case "defuse":
          setTimeout(() => ptSound.play("defuse"), 500);
          break;
        case "out":
          setTimeout(() => ptSound.play("out"), 300);
          setFlash({ key: e.id, text: `${name} bị loại!`, color: "#ff6b6b", boom: true });
          break;
        case "win":
          setTimeout(() => ptSound.play(e.seat === me ? "win" : "lose"), 600);
          break;
      }
    }
    const myAct = myPlay || !!myAsk;
    if (myAct && !h.myAct) ptSound.play("turn");
    h.myAct = myAct;
  }, [v.events, v.games, v.names, me, myPlay, myAsk]);
   
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), flash.boom ? 1500 : 1000);
    return () => clearTimeout(t);
  }, [flash]);

  const run = async (fn: () => Ok) => {
    if (busy) return false;
    setBusy(true);
    try {
      return await fn();
    } finally {
      setBusy(false);
    }
  };

  const toggle = (c: number) => {
    ptSound.unlock();
    if (!myPlay) return;
    ptSound.play("select");
    setSel((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s.filter((x) => v.hand.includes(x)), c]));
  };

  const submit = async () => {
    if (!combo) return;
    if (needsTarget(combo)) {
      setChooser({ cards: selected, target: null });
      return;
    }
    if (await run(() => onPlay(selected, null, null))) setSel([]);
  };
  const finishChoose = async (target: number, named: Kind | null) => {
    const c = chooser;
    if (!c) return;
    const kind = classify(c.cards);
    if (needsName(kind) && !named) {
      setChooser({ ...c, target });
      return;
    }
    setChooser(null);
    if (await run(() => onPlay(c.cards, target, named))) setSel([]);
  };

  const remain = v.deadline !== null ? Math.max(0, v.deadline - now) / 1000 : null;
  const reactRemain = v.reactDeadline !== null ? Math.max(0, v.reactDeadline - now) / 1000 : null;
  const others = Array.from({ length: v.n - 1 }, (_, k) => (Math.max(0, me) + 1 + k) % v.n).filter((s) => s !== me);
  const seats = me >= 0 ? others : Array.from({ length: v.n }, (_, i) => i);
  const topDiscard = v.discard.length ? v.discard[v.discard.length - 1] : null;
  const who = (i: number) => (i === me ? "Bạn" : (v.names[i] ?? `Ghế ${i + 1}`));
  const actorSeat = v.phase === "play" ? v.turn : v.phase === "ask" && v.ask ? v.ask.seat : null;

  const logEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    logEnd.current?.scrollIntoView({ block: "end" });
  }, [v.events.length, showLog]);

  const badge = (seat: number, compact = false) => {
    const active = !over && actorSeat === seat;
    const dead = !v.alive[seat];
    const targeted = v.pending?.target === seat && v.phase === "react";
    return (
      <div
        key={seat}
        className="relative flex items-center gap-2 rounded-2xl px-2.5 py-1.5"
        style={{
          background: dead ? "rgba(0,0,0,.45)" : active ? "rgba(246,196,69,.22)" : "rgba(0,0,0,.35)",
          border: `1.5px solid ${targeted ? "#ff8a8a" : active ? PT.gold : "rgba(255,255,255,.15)"}`,
          boxShadow: active ? `0 0 18px ${PT.gold}66` : undefined,
          opacity: dead ? 0.6 : 1,
        }}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white" style={{ background: dead ? "#3b3b3b" : v.bots[seat] ? "#4b5563" : PT.red, border: `2px solid ${PT.gold}` }}>
          {dead ? <Skull className="h-4 w-4" /> : v.bots[seat] ? <Bot className="h-4 w-4" /> : (v.names[seat] ?? "?").trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="max-w-[7.5rem] truncate text-xs font-bold text-white">{seat === me ? `${v.names[seat]} (bạn)` : v.names[seat]}</p>
          <p className="text-[11px] text-white/70">
            {dead ? "Đã nổ" : `${v.counts[seat]} lá`}
            {!compact && ` · ${v.scores[seat] ?? 0} thắng`}
            {v.connected && !v.connected[seat] && !v.bots[seat] && <span className="text-rose-300"> · mất kết nối</span>}
          </p>
        </div>
        {!over && v.turn === seat && v.turns > 1 && !dead && (
          <span className="absolute -right-1.5 -top-2 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold text-white" style={{ background: "#ef7d14", border: `1.5px solid ${PT.gold}` }}>
            ×{v.turns}
          </span>
        )}
        {active && remain !== null && (
          <span className="absolute inset-x-2 -bottom-1">
            <Bar remain={remain} total={v.ask ? 15 : v.turnSeconds} danger={5} />
          </span>
        )}
      </div>
    );
  };

  const fanStep = useMemo(() => {
    const avail = Math.min(typeof window === "undefined" ? 900 : window.innerWidth, 1000) - 32 - cw;
    return Math.min(cw * 0.82, Math.max(cw * 0.36, avail / Math.max(1, v.hand.length - 1)));
  }, [cw, v.hand.length]);

  const pending = v.phase === "react" ? v.pending : null;
  const knownTop = v.known.slice(0, 3);
  const pickChoices = useMemo(() => {
    const seenK = new Set<Kind>();
    return v.discard.filter((c) => {
      const k = kindOf(c);
      if (k === "phao" || seenK.has(k)) return false;
      seenK.add(k);
      return true;
    });
  }, [v.discard]);

  const prompt = (() => {
    if (over || me < 0) return null;
    if (!v.alive[me]) return "Bạn đã bị loại — xem tiếp ván";
    if (myPlay) return combo ? `Đánh ${combo === "pair" || combo === "triple" ? `${PLAY_LABEL[combo]} ${KIND_INFO[kindOf(selected[0])].name}` : PLAY_LABEL[combo]}?` : v.turns > 1 ? `Tới lượt bạn — còn ${v.turns} lượt. Đánh lá hoặc bốc để hết lượt` : "Tới lượt bạn — đánh lá hoặc bốc để hết lượt";
    if (pending) return v.canCan ? "Có thể Can lá vừa đánh!" : "Đang chờ hết thời gian can…";
    if (actorSeat !== null) return `Đang chờ ${who(actorSeat)}…`;
    return null;
  })();

  const pendingText = pending
    ? `${who(pending.seat)} đánh ${pending.kind === "pair" || pending.kind === "triple" ? `${PLAY_LABEL[pending.kind]} ${KIND_INFO[kindOf(pending.cards[0])].name}` : PLAY_LABEL[pending.kind]}${pending.target !== null ? ` → ${who(pending.target)}` : ""}${pending.named ? ` (gọi ${KIND_INFO[pending.named].name})` : ""}`
    : "";

  return (
    <div className={`${font.className} flex h-dvh flex-col overflow-hidden text-white`} style={{ background: PT.bg }}>
      {header}
      <div className={`relative flex min-h-0 flex-1 ${flash?.boom ? "pt-shake" : ""}`} style={TABLE_BG}>
        <div className="relative flex min-w-0 flex-1 flex-col">
          {/* đối thủ */}
          <div className="flex flex-wrap items-center justify-center gap-2 px-2 pt-3">
            {seats.map((s) => badge(s, true))}
          </div>

          {/* giữa bàn */}
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-2">
            <div className="flex items-end gap-5">
              <button type="button" onClick={() => myPlay && void run(onDraw)} disabled={!myPlay || busy} className="group relative transition enabled:hover:-translate-y-1" title="Bốc 1 lá để hết lượt">
                <PTCardBack w={Math.min(cw, 84)} count={v.pileCount} />
                {myPlay && <span className="absolute inset-0 animate-pulse rounded-[11%]" style={{ boxShadow: `0 0 0 3px ${PT.gold}` }} />}
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/75 px-2 text-[10px] font-bold">🧨 {v.bombs} quả pháo</span>
              </button>
              <div className="flex flex-col items-center gap-1">
                {topDiscard !== null ? (
                  <div key={topDiscard} className="pt-in">
                    <PTCardFace card={topDiscard} w={Math.min(cw, 84)} />
                  </div>
                ) : (
                  <div className="flex items-center justify-center rounded-xl border-2 border-dashed border-white/25 text-[11px] text-white/50" style={{ width: Math.min(cw, 84), height: Math.min(cw, 84) * 1.42 }}>
                    Chồng bài đánh
                  </div>
                )}
              </div>
            </div>

            {knownTop.some((c) => c !== null && c !== undefined) && !over && (
              <div className="flex items-center gap-1.5 rounded-xl bg-black/35 px-2 py-1 text-[11px] font-bold">
                <Eye className="h-3.5 w-3.5 text-[#f6c445]" /> Bạn biết:
                {knownTop.map((c, i) => (
                  <span key={i} className="flex items-center gap-0.5 rounded-md bg-white/10 px-1.5 py-0.5">
                    <span className="opacity-60">{i + 1}.</span>
                    {c !== null && c !== undefined ? <KindArt kind={kindOf(c)} size={14} /> : "?"}
                  </span>
                ))}
              </div>
            )}

            {pending && (
              <div className="w-full max-w-sm rounded-2xl px-3 py-2" style={{ background: "rgba(0,0,0,.45)", border: `1.5px solid ${pending.cancelled ? "#ff8a8a" : PT.gold}` }}>
                <div className="flex items-center gap-2">
                  <div className="flex shrink-0">
                    {pending.cards.slice(0, 5).map((c, i) => (
                      <PTCardFace key={c} card={c} w={30} style={{ marginLeft: i ? -18 : 0 }} />
                    ))}
                  </div>
                  <p className="min-w-0 flex-1 text-xs font-bold leading-tight">
                    {pendingText}
                    {pending.cans.length > 0 && (
                      <span className={`mt-0.5 block ${pending.cancelled ? "text-rose-300" : "text-emerald-300"}`}>
                        {pending.cancelled ? "✋ Đang bị can" : "✋✋ Can lại — vẫn có tác dụng"} ({pending.cans.length})
                      </span>
                    )}
                  </p>
                  {v.canCan && (
                    <button type="button" onClick={() => void run(onCan)} disabled={busy} className="pt-pulse inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-sm font-extrabold text-white" style={{ background: "linear-gradient(180deg,#9b5cf0,#5a2bb0)", boxShadow: `inset 0 0 0 2px ${PT.gold}` }}>
                      <Hand className="h-4 w-4" /> {pending.cancelled ? "Can lại!" : "Can!"}
                    </button>
                  )}
                </div>
                {reactRemain !== null && (
                  <div className="mt-1.5">
                    <Bar remain={reactRemain} total={v.reactMs / 1000} danger={1} />
                  </div>
                )}
              </div>
            )}
          </div>

          {flash && (
            <div key={flash.key} className="pt-flash pointer-events-none absolute left-1/2 top-[38%] z-20 whitespace-nowrap text-center font-extrabold" style={{ color: flash.color, fontSize: flash.boom ? "clamp(2.2rem, 9vw, 4.5rem)" : "clamp(1.8rem, 7vw, 3rem)", textShadow: "0 4px 0 rgba(0,0,0,.45), 0 0 28px rgba(255,120,0,.6)" }}>
              {flash.boom && <span className="block text-[1.4em] leading-none">💥</span>}
              {flash.text}
            </div>
          )}

          <button type="button" onClick={() => setShowLog((x) => !x)} className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-xl border border-[#f6c445]/40 bg-black/30 text-[#f6c445] lg:hidden" aria-label="Nhật ký ván">
            <ScrollText className="h-4 w-4" />
          </button>
        </div>

        {/* nhật ký */}
        <aside className={`${showLog ? "absolute inset-y-0 right-0 z-30 flex" : "hidden"} w-72 max-w-[85vw] flex-col border-l border-white/10 bg-black/80 lg:static lg:flex lg:bg-black/30`}>
          <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-[#f6c445]">
            <ScrollText className="h-4 w-4" /> Nhật ký ván
            <button type="button" onClick={() => setShowLog(false)} className="ml-auto rounded p-0.5 lg:hidden" aria-label="Đóng nhật ký">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2 text-xs leading-snug">
            {v.events.map((e) => (
              <p key={e.id} className={e.kind === "explode" || e.kind === "out" ? "font-bold text-rose-300" : e.kind === "can" || e.kind === "nullified" ? "text-violet-300" : e.kind === "win" ? "font-bold text-[#f6c445]" : "text-white/85"}>
                {describe(e, v.names, me)}
              </p>
            ))}
            <div ref={logEnd} />
          </div>
        </aside>
      </div>

      {/* tay bài */}
      <div className="relative shrink-0 px-2 pb-3 pt-2" style={{ background: "linear-gradient(180deg, #3d0b0b, #1c0404)" }}>
        <div className="mb-1 flex flex-wrap items-center justify-center gap-2">
          {me >= 0 && badge(me)}
          {prompt && (
            <span className="rounded-full px-3 py-1 text-xs font-extrabold" style={{ background: myPlay || v.canCan ? PT.gold : "rgba(255,255,255,.12)", color: myPlay || v.canCan ? PT.ink : "#fff" }}>
              {prompt}
              {myPlay && remain !== null ? ` · ${Math.ceil(remain)}s` : ""}
            </span>
          )}
        </div>
        <div className="flex justify-center overflow-x-auto pb-1 pt-5">
          <div className="flex px-2">
            {v.hand.map((c, i) => {
              const k = kindOf(c);
              const playableKind = k !== "phao" && k !== "ngoi" && k !== "can";
              return <PTCardFace key={c} card={c} w={cw} selected={selected.includes(c)} glow={myPlay && playableKind} dim={myPlay && !playableKind && !selected.includes(c)} onClick={myPlay ? () => toggle(c) : undefined} style={{ marginLeft: i ? fanStep - cw : 0 }} />;
            })}
            {me >= 0 && v.hand.length === 0 && <p className="py-6 text-sm text-white/60">{v.alive[me] ? "Hết bài trên tay" : "💥 Bạn đã nổ"}</p>}
          </div>
        </div>
        {myPlay && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={() => void submit()} disabled={!combo || busy} className="rounded-xl px-5 py-2.5 text-sm font-extrabold text-white disabled:opacity-40" style={{ background: `linear-gradient(180deg, #ef7d14, #a8510a)`, boxShadow: `inset 0 0 0 2px ${PT.gold}` }}>
              {combo ? `Đánh ${PLAY_LABEL[combo]}` : selected.length ? "Bộ không hợp lệ" : "Chọn lá để đánh"}
            </button>
            {selected.length > 0 && (
              <button type="button" onClick={() => setSel([])} className="rounded-xl border border-white/25 bg-white/10 px-3 py-2.5 text-sm font-bold">
                Bỏ chọn
              </button>
            )}
            <button type="button" onClick={() => void run(onDraw)} disabled={busy} className="rounded-xl bg-white/90 px-5 py-2.5 text-sm font-extrabold text-[#3a1308] disabled:opacity-40">
              Bốc bài & hết lượt
            </button>
          </div>
        )}
      </div>

      {/* chọn người / gọi tên lá */}
      {chooser && (
        <Modal title={chooser.target === null ? "Chọn người" : "Gọi tên một loại lá"} onClose={() => setChooser(null)}>
          {chooser.target === null ? (
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: v.n }, (_, i) => i)
                .filter((i) => i !== me && v.alive[i])
                .map((i) => (
                  <button key={i} type="button" disabled={v.counts[i] === 0} onClick={() => void finishChoose(i, null)} className="rounded-2xl bg-white px-3 py-3 text-left font-extrabold transition hover:brightness-95 disabled:opacity-40" style={{ border: `1.5px solid ${PT.gold}` }}>
                    {v.names[i]}
                    <span className="block text-xs font-semibold" style={{ color: PT.inkSoft }}>
                      {v.counts[i]} lá trên tay
                    </span>
                  </button>
                ))}
            </div>
          ) : (
            <>
              <p className="mb-2 text-sm" style={{ color: PT.inkSoft }}>
                {v.names[chooser.target]} có lá này thì phải đưa bạn 1 lá.
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {NAMEABLE.map((k) => (
                  <button key={k} type="button" onClick={() => void finishChoose(chooser.target!, k)} className="flex flex-col items-center gap-1 rounded-xl bg-white px-2 py-2 text-xs font-bold transition hover:brightness-95" style={{ border: `1.5px solid ${GROUP_COLOR[KIND_INFO[k].group].main}` }}>
                    <KindArt kind={k} size={24} />
                    {KIND_INFO[k].name}
                  </button>
                ))}
              </div>
            </>
          )}
        </Modal>
      )}

      {/* bị lì xì */}
      {myAsk?.kind === "give" && (
        <Modal title={`${who(myAsk.to)} xin lì xì — chọn 1 lá để đưa`}>
          {remain !== null && (
            <div className="mb-2">
              <Bar remain={remain} total={15} danger={4} />
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {v.hand.map((c) => (
              <PTCardFace key={c} card={c} w={64} onClick={() => void run(() => onGive(c))} />
            ))}
          </div>
        </Modal>
      )}

      {/* bộ năm: nhặt lá */}
      {myAsk?.kind === "pick" && (
        <Modal title="Bộ năm — nhặt 1 lá trong chồng bài đã đánh">
          {remain !== null && (
            <div className="mb-2">
              <Bar remain={remain} total={15} danger={4} />
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {pickChoices.map((c) => (
              <PTCardFace key={c} card={c} w={64} onClick={() => void run(() => onPick(c))} />
            ))}
          </div>
        </Modal>
      )}

      {/* giấu pháo */}
      {myAsk?.kind === "hide" && (
        <Modal title="✂️ Cắt ngòi kịp! Giấu quả pháo vào đâu?">
          <div className="flex items-center gap-3">
            <PTCardFace kind="phao" w={60} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Vị trí: {depthLabel(Math.min(depth, v.pileCount), v.pileCount)}</p>
              <p className="text-xs" style={{ color: PT.inkSoft }}>
                Chỉ bạn biết vị trí này. {v.turns > 1 ? `Bạn còn ${v.turns - 1} lượt nữa — cẩn thận giấu trên cùng!` : "Giấu trên cùng thì người kế tiếp bốc trúng ngay."}
              </p>
            </div>
          </div>
          <input type="range" min={0} max={v.pileCount} value={Math.min(depth, v.pileCount)} onChange={(e) => setDepth(Number(e.target.value))} className="mt-4 w-full accent-[#c8102e]" aria-label="Vị trí giấu pháo" />
          <div className="flex justify-between text-[11px] font-bold" style={{ color: PT.inkSoft }}>
            <span>Trên cùng</span>
            <span>Dưới cùng ({v.pileCount + 1} vị trí)</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              ["Trên cùng", 0],
              ["Giữa", Math.floor(v.pileCount / 2)],
              ["Dưới cùng", v.pileCount],
            ].map(([label, d]) => (
              <button key={label} type="button" onClick={() => setDepth(Number(d))} className="rounded-xl bg-white py-2 text-xs font-bold" style={{ border: `1.5px solid ${depth === d ? PT.red : "rgba(0,0,0,.15)"}` }}>
                {label}
              </button>
            ))}
          </div>
          {remain !== null && (
            <div className="mt-3">
              <Bar remain={remain} total={15} danger={4} />
            </div>
          )}
          <button type="button" onClick={() => void run(() => onHide(Math.min(depth, v.pileCount)))} disabled={busy} className="mt-4 w-full rounded-xl py-3 font-extrabold text-white" style={{ background: `linear-gradient(180deg, ${PT.red}, ${PT.dark})`, boxShadow: `inset 0 0 0 2px ${PT.gold}` }}>
            Giấu pháo
          </button>
        </Modal>
      )}

      {/* Bói */}
      {peek && (
        <Modal title="🔮 3 lá trên cùng (từ trên xuống)" onClose={() => setPeek(null)}>
          <div className="flex justify-center gap-3">
            {peek.map((c, i) => (
              <div key={c} className="flex flex-col items-center gap-1">
                <PTCardFace card={c} w={76} />
                <span className="text-xs font-bold" style={{ color: PT.inkSoft }}>
                  {i + 1}
                </span>
              </div>
            ))}
            {!peek.length && <p className="text-sm">Chồng bốc trống</p>}
          </div>
          <button type="button" onClick={() => setPeek(null)} className="mt-4 w-full rounded-xl py-2.5 font-extrabold text-white" style={{ background: PT.red }}>
            Đã nhớ
          </button>
        </Modal>
      )}

      {/* kết quả */}
      {over && showResult && (
        <Modal title={v.winner === me ? "🎉 Bạn trụ lại cuối cùng — thắng!" : v.winner !== null ? `🏆 ${v.names[v.winner]} thắng` : "Ván kết thúc"}>
          <ul className="space-y-1.5">
            {Array.from({ length: v.n }, (_, i) => i)
              .sort((a, b) => (b === v.winner ? 1 : 0) - (a === v.winner ? 1 : 0) || (v.scores[b] ?? 0) - (v.scores[a] ?? 0))
              .map((seat) => (
                <li key={seat} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: seat === me ? "rgba(246,196,69,.35)" : "rgba(0,0,0,.05)" }}>
                  <span className="min-w-0 flex-1 truncate">
                    {seat === v.winner ? "👑 " : "💥 "}
                    {v.names[seat]}
                  </span>
                  <span className="text-xs opacity-70">{v.scores[seat] ?? 0} ván thắng</span>
                </li>
              ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {onNext && (
              <button type="button" onClick={onNext} className="flex-1 rounded-xl py-3 text-base font-extrabold text-white" style={{ background: `linear-gradient(180deg, ${PT.red}, ${PT.dark})`, boxShadow: `inset 0 0 0 2px ${PT.gold}` }}>
                {nextLabel}
              </button>
            )}
            <button type="button" onClick={() => setShowResult(false)} className="rounded-xl border border-black/15 px-4 py-3 text-sm font-bold">
              Xem bàn
            </button>
            {resultExtra}
          </div>
        </Modal>
      )}

      <style>{`.pt-in{animation:ptin .3s ease-out}@keyframes ptin{from{transform:translateY(-30px) scale(.7) rotate(-12deg);opacity:0}to{transform:none;opacity:1}}
.pt-flash{animation:ptf 1.4s ease-out forwards;transform:translateX(-50%)}@keyframes ptf{0%{transform:translateX(-50%) scale(.3);opacity:0}18%{transform:translateX(-50%) scale(1.2);opacity:1}70%{opacity:1}100%{transform:translateX(-50%) scale(1);opacity:0}}
.pt-shake{animation:pts .5s linear}@keyframes pts{0%,100%{transform:none}20%{transform:translate(-8px,4px)}40%{transform:translate(7px,-5px)}60%{transform:translate(-5px,-3px)}80%{transform:translate(4px,3px)}}
.pt-pulse{animation:ptp .8s ease-in-out infinite}@keyframes ptp{50%{transform:scale(1.08)}}
.pt-fuse{animation:ptz .35s ease-in-out infinite alternate}@keyframes ptz{to{opacity:.35;transform:scale(.7)}}
@media (prefers-reduced-motion: reduce){.pt-in,.pt-flash,.pt-shake,.pt-pulse,.pt-fuse{animation:none}.pt-flash{opacity:1}}`}</style>
    </div>
  );
}
