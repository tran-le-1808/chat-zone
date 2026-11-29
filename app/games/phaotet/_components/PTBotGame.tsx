"use client";

/** CHƠI VỚI MÁY (chạy trên máy): mình ở ghế 0. Đếm số ván thắng qua các ván. */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { actor, deal, draw, give, hide, pickDiscard, playCan, playCards, PT_ERROR_VI, REACT_MS, resolve, viewOf, type ActResult, type Kind, type PTState } from "../_lib/game";
import { botStep, botWantsCan, PT_BOT_LEVELS, type PTBotLevel } from "../_lib/bot";
import PTTable, { type PTTableView } from "./PTTable";
import SoundToggle from "./SoundToggle";
import { PT } from "./theme";

export interface BotSetup {
  level: PTBotLevel;
  players: number;
  name: string;
}

const BOT_NAMES = ["Máy Tý", "Máy Sửu", "Máy Dần", "Máy Mão"];
const botDelay = () => 600 + Math.random() * 600;

export default function PTBotGame({ setup, onExit }: { setup: BotSetup; onExit: () => void }) {
  const n = setup.players;
  const [s, setS] = useState<PTState>(() => deal(n, 0));
  const [step, setStep] = useState(0);
  const [games, setGames] = useState(1);
  const [scores, setScores] = useState<number[]>(() => new Array<number>(n).fill(0));
  const [reactDeadline, setReactDeadline] = useState<number | null>(null);
  const names = useMemo(() => [setup.name.trim() || "Bạn", ...BOT_NAMES.slice(0, n - 1)], [n, setup.name]);
  const sRef = useRef(s);

  const apply = (r: ActResult, quiet = false): boolean => {
    if (!r.ok) {
      if (!quiet) toast.error(PT_ERROR_VI[r.error]);
      return false;
    }
    const next = r.state;
    const prev = sRef.current;
    sRef.current = next;
    if (next.phase === "react" && next.reactId !== prev.reactId) setReactDeadline(Date.now() + REACT_MS);
    else if (next.phase !== "react") setReactDeadline(null);
    setS(next);
    setStep((x) => x + 1);
    if (next.phase === "over" && prev.phase !== "over" && next.winner !== null) setScores((sc) => sc.map((v, i) => (i === next.winner ? v + 1 : v)));
    return true;
  };

  // máy hành động / hết thời gian can
  useEffect(() => {
    if (s.phase === "over") return;
    if (s.phase === "react") {
      const wait = Math.max(0, (reactDeadline ?? Date.now() + REACT_MS) - Date.now());
      const order = Array.from({ length: n - 1 }, (_, k) => k + 1).sort(() => Math.random() - 0.5);
      const canner = order.find((seat) => botWantsCan(s, seat, setup.level));
      const t = setTimeout(
        () => {
          const cur = sRef.current;
          if (cur !== s) return;
          if (canner !== undefined) apply(playCan(cur, canner), true);
          else apply(resolve(cur), true);
        },
        canner !== undefined ? Math.min(botDelay(), Math.max(200, wait - 300)) : wait,
      );
      return () => clearTimeout(t);
    }
    const seat = actor(s);
    if (seat === null || seat === 0) return;
    const t = setTimeout(() => {
      const cur = sRef.current;
      if (cur !== s) return;
      const r = botStep(cur, seat, setup.level);
      if (r) apply(r, true);
    }, botDelay());
    return () => clearTimeout(t);
     
  }, [s, reactDeadline, setup.level, n]);

  const next = () => {
    const winner = s.winner ?? 0;
    const fresh = deal(n, winner);
    sRef.current = fresh;
    setS(fresh);
    setReactDeadline(null);
    setGames((g) => g + 1);
    setStep(0);
  };

  const view: PTTableView = {
    ...viewOf(s, 0),
    step,
    games,
    names,
    bots: names.map((_, i) => i > 0),
    deadline: null,
    turnSeconds: 0,
    reactDeadline: s.phase === "react" ? reactDeadline : null,
    reactMs: REACT_MS,
    scores,
  };

  return (
    <PTTable
      view={view}
      onPlay={(cards: number[], target: number | null, named: Kind | null) => apply(playCards(sRef.current, 0, cards, { target, named }))}
      onCan={() => apply(playCan(sRef.current, 0))}
      onDraw={() => apply(draw(sRef.current, 0))}
      onGive={(card) => apply(give(sRef.current, 0, card))}
      onPick={(card) => apply(pickDiscard(sRef.current, 0, card))}
      onHide={(depth) => apply(hide(sRef.current, 0, depth))}
      onNext={next}
      header={
        <header className="flex items-center gap-2 px-3 py-2" style={{ background: `linear-gradient(90deg, ${PT.dark}, ${PT.bg})`, borderBottom: `1px solid ${PT.gold}55` }}>
          <button type="button" onClick={onExit} className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold">
            <ArrowLeft className="h-4 w-4" /> Thoát
          </button>
          <span className="truncate text-sm font-extrabold">Pháo Tết · đấu máy {PT_BOT_LEVELS[setup.level]}</span>
          <span className="ml-auto whitespace-nowrap text-xs font-bold text-white/70">Ván {games}</span>
          <SoundToggle />
        </header>
      }
    />
  );
}
