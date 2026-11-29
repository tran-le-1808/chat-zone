"use client";

/** CHƠI VỚI MÁY (chạy trên máy): mình ở ghế 0. Máy chờ hoạt cảnh xong mới lắc / đi. */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { CG_ERROR_VI, move, newGame, roll, type ActResult, type CGState } from "../_lib/game";
import { botMove, CG_BOT_LEVELS, type CGBotLevel } from "../_lib/bot";
import { animWaitMs } from "../_lib/pace";
import CGTable, { type CGTableView } from "./CGTable";
import SoundToggle from "./SoundToggle";
import { CG } from "./theme";

export interface BotSetup {
  name: string;
  players: number;
  level: CGBotLevel;
  oneOrSix: boolean;
}

const BOT_NAMES = ["Máy Xích Thố", "Máy Ô Truy", "Máy Bạch Mã"];
const THINK_MS = 550;

export default function CGBotGame({ setup, onExit }: { setup: BotSetup; onExit: () => void }) {
  const n = setup.players;
  const names = useMemo(() => [setup.name.trim() || "Bạn", ...BOT_NAMES.slice(0, n - 1)], [n, setup.name]);
  const [s, setS] = useState<CGState>(() => newGame(n, { oneOrSix: setup.oneOrSix }, 0));
  const [games, setGames] = useState(1);
  const [scores, setScores] = useState<number[]>(() => new Array<number>(n).fill(0));
  const sRef = useRef(s);
  const readyAt = useRef(0);

  const apply = (r: ActResult, quiet = false): boolean => {
    if (!r.ok) {
      if (!quiet) toast.error(CG_ERROR_VI[r.error]);
      return false;
    }
    const prev = sRef.current;
    readyAt.current = Math.max(Date.now(), readyAt.current) + animWaitMs(r.state, prev.evId);
    sRef.current = r.state;
    setS(r.state);
    if (r.state.phase === "over" && prev.phase !== "over" && r.state.winner !== null) setScores((sc) => sc.map((x, i) => (i === r.state.winner ? x + 1 : x)));
    return true;
  };

  // máy lắc / đi
  useEffect(() => {
    if (s.phase === "over" || s.turn === 0) return;
    const seat = s.turn;
    const t = setTimeout(
      () => {
        const cur = sRef.current;
        if (cur !== s) return;
        if (cur.phase === "roll") apply(roll(cur, seat, Math.random, Math.floor(Math.random() * 4)), true);
        else {
          const m = botMove(cur, seat, setup.level);
          apply(move(cur, seat, m.horse, m.die), true);
        }
      },
      Math.max(0, readyAt.current - Date.now()) + THINK_MS,
    );
    return () => clearTimeout(t);
     
  }, [s, setup.level]);

  const next = () => {
    const fresh = newGame(n, { oneOrSix: setup.oneOrSix }, (s.winner ?? 0) % n);
    readyAt.current = 0;
    sRef.current = fresh;
    setS(fresh);
    setGames((g) => g + 1);
  };

  const view: CGTableView = {
    ...s,
    mySeat: 0,
    moves: s.turn === 0 ? s.moves : [],
    games,
    names,
    bots: names.map((_, i) => i > 0),
    scores,
    deadline: null,
    turnSeconds: 0,
  };

  return (
    <CGTable
      view={view}
      onRoll={(zone) => apply(roll(sRef.current, 0, Math.random, zone))}
      onMove={(h, die) => apply(move(sRef.current, 0, h, die))}
      onNext={next}
      header={
        <header className="flex items-center gap-2 px-3 py-2" style={{ background: `linear-gradient(90deg, ${CG.woodDark}, ${CG.bg})`, borderBottom: `1px solid ${CG.gold}55` }}>
          <button type="button" onClick={onExit} className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold">
            <ArrowLeft className="h-4 w-4" /> Thoát
          </button>
          <span className="truncate text-sm font-extrabold">Cờ cá ngựa · máy {CG_BOT_LEVELS[setup.level]}</span>
          <span className="ml-auto hidden whitespace-nowrap text-xs font-bold text-white/70 sm:inline">{setup.oneOrSix ? "Ra quân: 1 hoặc 6" : "Ra quân: 6"}</span>
          <SoundToggle />
        </header>
      }
    />
  );
}
