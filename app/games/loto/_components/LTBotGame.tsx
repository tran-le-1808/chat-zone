"use client";

/** CHƠI VỚI MÁY (chạy trên máy): mình ở ghế 0, máy rao số theo nhịp, máy khác tự dò và kinh. */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { botReactDelay, callNext, close, CLOSE_MS, deal, findLine, kinh, LT_ERROR_VI, LT_SPEEDS, viewOf, type ActResult, type LTBotLevel, type LTSpeed, type LTState } from "../_lib/game";
import { ltAudio } from "../_lib/audio";
import { annotateVoice, nextCallDelay, VOICE_GAP_MS } from "../_lib/pace";
import AudioControls from "./AudioControls";
import LTTable, { type LTTableView } from "./LTTable";
import { LT } from "./theme";

export interface BotSetup {
  name: string;
  players: number;
  tickets: number;
  bet: number;
  speed: LTSpeed;
  level: LTBotLevel;
}

const BOT_NAMES = ["Cô Ba", "Chú Tư", "Dì Năm", "Anh Sáu", "Chị Bảy", "Bác Tám", "Út Chín"];
const FIRST_CALL_MS = 2500;

function newGame(setup: BotSetup) {
  const per = [setup.tickets, ...Array.from({ length: setup.players - 1 }, () => 1 + Math.floor(Math.random() * 3))];
  return deal(per, setup.bet);
}

export default function LTBotGame({ setup, onExit }: { setup: BotSetup; onExit: () => void }) {
  const n = setup.players;
  const callMs = LT_SPEEDS[setup.speed].ms;
  const [s, setS] = useState<LTState>(() => newGame(setup));
  const [games, setGames] = useState(1);
  const [scores, setScores] = useState<number[]>(() => new Array<number>(n).fill(0));
  const [nextCallAt, setNextCallAt] = useState<number | null>(() => Date.now() + FIRST_CALL_MS);
  const [closeAt, setCloseAt] = useState<number | null>(null);
  const names = useMemo(() => [setup.name.trim() || "Bạn", ...BOT_NAMES.slice(0, n - 1)], [n, setup.name]);
  const sRef = useRef(s);
  const botTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  /** Áp dụng thay đổi; gắn câu đọc cho sự kiện mới, trả về thời gian đọc thêm (ms) */
  const apply = (r: ActResult): number => {
    const next = r.state;
    if (!next) return 0;
    const prev = sRef.current;
    const spoken = annotateVoice(next, prev.evId, callMs);
    sRef.current = next;
    setS(next);
    if (next.phase === "closing" && prev.phase === "playing") setCloseAt(Date.now() + CLOSE_MS);
    if (next.phase === "over" && prev.phase !== "over" && next.payouts) {
      setScores((sc) => sc.map((v, i) => v + next.payouts![i]));
      setNextCallAt(null);
      setCloseAt(null);
    }
    return spoken;
  };

  /** Câu kinh / kinh sai đọc nối sau câu đang rao: lùi số kế lại cho đọc xong */
  const applyAndWait = (r: ActResult) => {
    const spoken = apply(r);
    if (spoken > 0) setNextCallAt((t) => (t === null ? t : t + spoken + VOICE_GAP_MS));
  };

  // nhạc nền chạy suốt bàn chơi
  useEffect(() => {
    ltAudio.unlock();
    ltAudio.startMusic();
    return () => {
      ltAudio.stopMusic();
      ltAudio.stopVoice();
    };
  }, []);

  // rao số theo nhịp
  useEffect(() => {
    if (s.phase !== "playing" || nextCallAt === null) return;
    const t = setTimeout(
      () => {
        if (sRef.current.phase !== "playing") return;
        // chờ người rao đọc xong câu của số này (và câu "có người chờ" nếu có) mới bốc số kế
        const spoken = apply(callNext(sRef.current));
        setNextCallAt(Date.now() + nextCallDelay(callMs, spoken));
      },
      Math.max(0, nextCallAt - Date.now()),
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ hẹn lại khi đổi giờ rao / pha
  }, [nextCallAt, s.phase, callMs]);

  // máy tự kinh khi đủ hàng (sau một lúc "nhanh / chậm tay")
  useEffect(() => {
    if (s.phase === "over") return;
    for (let seat = 1; seat < n; seat++) {
      if (botTimers.current.has(seat) || s.winners.some((w) => w.seat === seat) || !findLine(s, seat)) continue;
      botTimers.current.set(
        seat,
        setTimeout(() => {
          botTimers.current.delete(seat);
          const cur = sRef.current;
          if (cur.phase !== "over" && findLine(cur, seat)) applyAndWait(kinh(cur, seat));
        }, botReactDelay(setup.level)),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- xét lại sau mỗi số rao
  }, [s.called.length, s.phase]);

  // chốt sổ
  useEffect(() => {
    if (s.phase !== "closing" || closeAt === null) return;
    const t = setTimeout(() => apply(close(sRef.current)), Math.max(0, closeAt - Date.now()));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hẹn một lần khi bắt đầu chốt
  }, [s.phase, closeAt]);

  useEffect(() => {
    const timers = botTimers.current;
    return () => {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  }, [games]);

  const next = () => {
    const fresh = newGame(setup);
    sRef.current = fresh;
    setS(fresh);
    setCloseAt(null);
    setNextCallAt(Date.now() + FIRST_CALL_MS);
    setGames((g) => g + 1);
  };

  const view: LTTableView = {
    ...viewOf(s, 0),
    games,
    names,
    bots: names.map((_, i) => i > 0),
    scores,
    nextCallAt: s.phase === "playing" ? nextCallAt : null,
    callMs: s.called.length ? callMs : FIRST_CALL_MS,
    closeAt: s.phase === "closing" ? closeAt : null,
  };

  return (
    <LTTable
      view={view}
      onKinh={() => {
        const r = kinh(sRef.current, 0);
        applyAndWait(r);
        if (!r.ok) toast.error(LT_ERROR_VI[r.error]);
        return r.ok;
      }}
      onNext={next}
      header={
        <header className="flex items-center gap-2 px-3 py-2" style={{ background: `linear-gradient(90deg, #2b1e6b, ${LT.bg})`, borderBottom: `1px solid ${LT.gold}55` }}>
          <button type="button" onClick={onExit} className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold">
            <ArrowLeft className="h-4 w-4" /> Thoát
          </button>
          <span className="truncate text-sm font-extrabold">Lô Tô · ván {games}</span>
          <span className="ml-auto hidden whitespace-nowrap text-xs font-bold text-white/70 sm:inline">
            {LT_SPEEDS[setup.speed].label} · {setup.bet} xu / tờ
          </span>
          <AudioControls />
        </header>
      }
    />
  );
}
