"use client";

/** CHƠI VỚI MÁY (chạy trên máy): mình ở ghế 0. Chip ảo; máy hết chip thì tự mua thêm, mình hết thì được hỏi. */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { act, nextButton, PK_ERROR_VI, startHand, viewOf, type Blinds, type PKAction, type PKState } from "../_lib/game";
import { botAction, PK_BOT_LEVELS, type PKBotLevel } from "../_lib/bot";
import PKTable, { type PKTableView } from "./PKTable";
import SoundToggle from "./SoundToggle";
import { chips, PK } from "./theme";

export interface BotSetup {
  name: string;
  players: number;
  level: PKBotLevel;
  blinds: Blinds;
  buyIn: number;
}

const BOT_NAMES = ["Máy Rồng", "Máy Hổ", "Máy Báo", "Máy Ưng", "Máy Sói"];
const NEXT_HAND_MS = 4500;
const botDelay = () => 700 + Math.random() * 800;

export default function PKBotGame({ setup, onExit }: { setup: BotSetup; onExit: () => void }) {
  const n = setup.players;
  const names = useMemo(() => [setup.name.trim() || "Bạn", ...BOT_NAMES.slice(0, n - 1)], [n, setup.name]);
  const [buyIns, setBuyIns] = useState<number[]>(() => new Array<number>(n).fill(setup.buyIn));
  const [s, setS] = useState<PKState>(() => startHand(new Array<number>(n).fill(setup.buyIn), Math.floor(Math.random() * n), setup.blinds, 1));
  const sRef = useRef(s);
  const busted = s.done && s.stacks[0] === 0;

  const set = (next: PKState) => {
    sRef.current = next;
    setS(next);
  };

  // máy hành động
  useEffect(() => {
    if (s.done || s.toAct <= 0) return;
    const seat = s.toAct;
    const t = setTimeout(() => {
      const cur = sRef.current;
      if (cur !== s) return;
      const r = act(cur, seat, botAction(cur, seat, setup.level));
      set(r.ok ? r.state : (act(cur, seat, { kind: "fold" }) as { state: PKState }).state);
    }, botDelay());
    return () => clearTimeout(t);
  }, [s, setup.level]);

  const deal = (stacksIn: number[], extraBuy: number[] = []) => {
    const cur = sRef.current;
    const stacks = stacksIn.slice();
    const buys = buyIns.slice();
    // máy hết chip: tự mua thêm
    for (let i = 1; i < n; i++)
      if (stacks[i] === 0) {
        stacks[i] = setup.buyIn;
        buys[i] += setup.buyIn;
        toast(`${names[i]} mua thêm ${chips(setup.buyIn)} chip`);
      }
    for (const i of extraBuy) {
      stacks[i] += setup.buyIn;
      buys[i] += setup.buyIn;
    }
    setBuyIns(buys);
    set(startHand(stacks, nextButton(stacks, cur.dealer), setup.blinds, cur.handNo + 1));
  };

  // hết ván: chia ván mới (trừ khi mình hết chip)
  useEffect(() => {
    if (!s.done || s.stacks[0] === 0) return;
    const t = setTimeout(() => deal(sRef.current.stacks), NEXT_HAND_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hẹn một lần mỗi khi ván xong
  }, [s.done, s.handNo]);

  const view: PKTableView = {
    ...viewOf(s, 0),
    names,
    bots: names.map((_, i) => i > 0),
    // lãi / lỗ: chip đang có (cộng chip đã đặt khi ván chưa xong) trừ tổng tiền mua vào
    scores: s.stacks.map((x, i) => x + (s.done ? 0 : s.contrib[i]) - buyIns[i]),
    deadline: null,
    turnSeconds: 0,
  };

  return (
    <PKTable
      view={view}
      onAct={(a: PKAction) => {
        const r = act(sRef.current, 0, a);
        if (!r.ok) {
          toast.error(PK_ERROR_VI[r.error]);
          return false;
        }
        set(r.state);
        return true;
      }}
      header={
        <header className="flex items-center gap-2 px-3 py-2" style={{ background: `linear-gradient(90deg, ${PK.feltDark}, ${PK.bg})`, borderBottom: `1px solid ${PK.gold}55` }}>
          <button type="button" onClick={onExit} className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold">
            <ArrowLeft className="h-4 w-4" /> Rời bàn
          </button>
          <span className="truncate text-sm font-extrabold">Poker · máy {PK_BOT_LEVELS[setup.level]}</span>
          <span className="ml-auto whitespace-nowrap text-xs font-bold text-white/70">
            Mù {chips(setup.blinds.sb)}/{chips(setup.blinds.bb)}
          </span>
          <SoundToggle />
        </header>
      }
      overlay={
        busted ? (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
            <div className="w-full max-w-sm rounded-3xl p-5 text-center" style={{ background: PK.cream, color: PK.ink, border: `3px solid ${PK.gold}` }}>
              <h2 className="text-xl font-extrabold">Bạn đã hết chip</h2>
              <p className="mt-1 text-sm">Đã mua vào tổng cộng {chips(buyIns[0])} chip.</p>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => deal(sRef.current.stacks, [0])} className="flex-1 rounded-xl py-3 font-extrabold text-[#1a1410]" style={{ background: `linear-gradient(180deg, ${PK.gold}, ${PK.gold2})` }}>
                  Mua thêm {chips(setup.buyIn)}
                </button>
                <button type="button" onClick={onExit} className="rounded-xl border border-black/15 px-4 py-3 text-sm font-bold">
                  Rời bàn
                </button>
              </div>
            </div>
          </div>
        ) : undefined
      }
    />
  );
}
