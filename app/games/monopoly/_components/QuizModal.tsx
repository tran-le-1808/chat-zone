"use client";

import { useEffect, useState } from "react";
import { useGame } from "../_context/GameContext";
import {
  QUIZ_ANSWER_MS,
  QUIZ_HINT_LABEL,
  questionById,
  type QuizHintKind,
} from "../_lib/quiz";
import { PARCHMENT, ToyOverlay, ToyPanel, toyTitleFont } from "./ui/ToyUI";

const LETTERS = ["A", "B", "C"];
const HINTS: QuizHintKind[] = ["letter", "eliminate", "clue"];

/** Số giây còn lại tới `deadline` (cập nhật mỗi 250 ms) */
function useSecondsLeft(deadline: number | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [deadline]);
  return deadline ? Math.max(0, (deadline - now) / 1000) : 0;
}

/**
 * CÂU ĐỐ (tuỳ chọn phòng): người tới lượt trả lời câu hỏi về ô đang đứng.
 * Đúng -> quân đi theo xúc xắc đã lắc; sai / hết giờ -> mất lượt.
 * Mọi người đều thấy câu hỏi; chỉ người tới lượt bấm được.
 */
export default function QuizModal() {
  const {
    quizGame,
    players,
    board,
    isOnline,
    myPlayer,
    quizHintCost,
    handleQuizAnswer,
    handleQuizHint,
  } = useGame();
  const secs = useSecondsLeft(
    quizGame?.phase === "asking" ? quizGame.deadline : undefined,
  );
  if (!quizGame) return null;
  const q = questionById(quizGame.qid);
  if (!q) return null;

  const player = players.find((p) => p.id === quizGame.playerId);
  const tile = board[quizGame.tileId];
  const mine = !isOnline || myPlayer?.id === quizGame.playerId;
  const asking = quizGame.phase === "asking";
  const steps = quizGame.d1 + quizGame.d2;
  const tileName =
    tile?.name ||
    (tile?.type === "TAX"
      ? "Ô thuế"
      : tile?.type === "CHANCE"
        ? "Cơ hội"
        : tile?.type === "FATE"
          ? "Khí vận"
          : "Ô hiện tại");
  const pct = asking ? Math.min(100, (secs * 1000 * 100) / QUIZ_ANSWER_MS) : 0;

  const optionStyle = (i: number): React.CSSProperties => {
    const out = quizGame.eliminated.includes(i);
    if (!asking) {
      if (i === q.correct)
        return {
          background: "#dbe8c4",
          borderColor: "#4f7f45",
          color: "#22401c",
        };
      if (i === quizGame.choice)
        return {
          background: "#f0cfc4",
          borderColor: "#a83a2e",
          color: "#561510",
        };
      return { opacity: 0.55 };
    }
    if (out) return { opacity: 0.4, textDecoration: "line-through" };
    return {};
  };

  return (
    <ToyOverlay z={95}>
      <ToyPanel
        color={!asking ? (quizGame.correct ? "green" : "red") : "gold"}
        icon="📜"
        title={`Câu đố · ${tileName}`}
        subtitle={
          asking
            ? mine
              ? `Trả lời đúng để đi ${steps} bước`
              : `${player?.name ?? "Người chơi"} đang trả lời để đi ${steps} bước`
            : quizGame.correct
              ? `Chính xác! ${player?.name ?? ""} đi ${steps} bước`
              : quizGame.choice === -1
                ? `Hết giờ, ${player?.name ?? ""} mất lượt`
                : `Sai rồi, ${player?.name ?? ""} mất lượt`
        }
        maxWidth={500}
      >
        {asking && (
          <div
            className="mb-3 flex items-center gap-2 text-xs"
            style={{ color: PARCHMENT.inkSoft }}
          >
            <span
              className="h-1.5 flex-1 overflow-hidden rounded-full"
              style={{ background: "rgba(120,90,40,0.18)" }}
            >
              <span
                className="block h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${pct}%`,
                  background: secs < 6 ? "#a83a2e" : PARCHMENT.brassDark,
                }}
              />
            </span>
            <span className="w-7 text-right font-bold tabular-nums">
              {Math.ceil(secs)}s
            </span>
          </div>
        )}

        <p
          className={`${toyTitleFont.className} text-left text-lg font-bold leading-snug`}
          style={{ color: PARCHMENT.ink }}
        >
          {q.prompt}
        </p>

        <div className="mt-3 grid gap-2">
          {q.options.map((opt, i) => {
            const out = quizGame.eliminated.includes(i);
            return (
              <button
                key={i}
                type="button"
                disabled={!mine || !asking || out}
                onClick={() => handleQuizAnswer(i)}
                className="flex min-h-[44px] items-center gap-3 rounded-xl border px-3 py-2 text-left text-[15px] font-semibold transition enabled:hover:brightness-95 enabled:active:scale-[0.99] disabled:cursor-default"
                style={{
                  background: "rgba(255,250,235,0.7)",
                  borderColor: "rgba(138,98,40,0.45)",
                  color: PARCHMENT.ink,
                  ...optionStyle(i),
                }}
              >
                <span
                  className={`${toyTitleFont.className} flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-black`}
                  style={{
                    background: PARCHMENT.brass,
                    color: "#2b2118",
                    boxShadow: `0 0 0 1px ${PARCHMENT.brassDark}`,
                  }}
                >
                  {LETTERS[i]}
                </span>
                <span className="flex-1">{opt}</span>
                {!asking && i === q.correct && (
                  <span aria-label="Đáp án đúng">✔</span>
                )}
                {!asking && i === quizGame.choice && i !== q.correct && (
                  <span aria-label="Đã chọn">✘</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Gợi ý đã mua */}
        {(quizGame.letter || quizGame.clue) && (
          <div
            className="mt-3 rounded-lg px-3 py-2 text-left text-sm italic"
            style={{
              background: "rgba(201,162,74,0.16)",
              color: PARCHMENT.inkSoft,
              border: "1px dashed rgba(138,98,40,0.5)",
            }}
          >
            {quizGame.letter && (
              <div>
                Đáp án bắt đầu bằng chữ{" "}
                <b className="not-italic">“{q.options[q.correct].charAt(0)}”</b>
                .
              </div>
            )}
            {quizGame.clue && <div>Gợi ý: {q.clue}</div>}
          </div>
        )}

        {/* Cửa hàng gợi ý: chỉ người tới lượt */}
        {asking && mine && (
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {HINTS.map((k) => {
              const bought =
                k === "letter"
                  ? quizGame.letter
                  : k === "clue"
                    ? quizGame.clue
                    : quizGame.eliminated.length > 0;
              const cost = quizHintCost[k];
              const poor = (player?.money ?? 0) < cost;
              return (
                <button
                  key={k}
                  type="button"
                  disabled={bought || poor}
                  onClick={() => handleQuizHint(k)}
                  className="flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-1 py-1 text-[11px] leading-tight transition enabled:hover:brightness-95 disabled:opacity-45"
                  style={{
                    borderColor: "rgba(138,98,40,0.45)",
                    background: "rgba(255,250,235,0.55)",
                    color: PARCHMENT.ink,
                  }}
                >
                  <span className="font-bold">{QUIZ_HINT_LABEL[k]}</span>
                  <span style={{ color: PARCHMENT.brassDark }}>
                    {bought ? "Đã mua" : `$${cost.toLocaleString("vi-VN")}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Sau khi trả lời: điều thú vị */}
        {!asking && (
          <div
            className="mt-3 rounded-lg px-3 py-2 text-left text-sm"
            style={{ background: "rgba(79,127,69,0.1)", color: PARCHMENT.ink }}
          >
            <b>Bạn có biết?</b> {q.fact}
          </div>
        )}
      </ToyPanel>
    </ToyOverlay>
  );
}
