"use client";

/** Tờ dò lô tô 9 × 9: bấm số để dò (đặt hạt đậu), hàng đủ 5 sáng vàng, hàng 4/5 hiện "chờ" */
import { ROWS, rowNumbers, type Ticket } from "../_lib/game";
import { LT, PAPER } from "./theme";

export default function TicketCard({
  ticket,
  index,
  marks,
  called,
  lastCall,
  onMark,
  highlightRow,
  compact,
}: {
  ticket: Ticket;
  index: number;
  /** Số đã dò trên tờ này */
  marks: ReadonlySet<number>;
  called: ReadonlySet<number>;
  lastCall?: number | null;
  onMark?: (n: number) => void;
  /** Hàng kinh (khi xem tờ người thắng) */
  highlightRow?: number;
  compact?: boolean;
}) {
  const p = PAPER[index % PAPER.length];
  return (
    <div className="w-full rounded-2xl p-1.5 sm:p-2" style={{ background: p.paper, border: `3px solid ${p.line}`, boxShadow: "0 8px 22px rgba(0,0,0,.35)" }}>
      {!compact && (
        <div className="mb-1 flex items-center justify-between px-1 text-[11px] font-extrabold uppercase tracking-widest" style={{ color: p.ink }}>
          <span>Tờ {index + 1}</span>
          <span>✿ Lô tô ✿</span>
        </div>
      )}
      <div className="grid gap-[2px]" style={{ gridTemplateRows: `repeat(${compact ? 1 : ROWS}, minmax(0, 1fr))` }}>
        {ticket.map((row, r) => {
          if (compact && r !== highlightRow) return null;
          const nums = rowNumbers(ticket, r);
          const marked = nums.filter((x) => marks.has(x)).length;
          const full = nums.every((x) => marks.has(x) && called.has(x));
          const waitNum = marked === 4 ? nums.find((x) => !marks.has(x)) : undefined;
          const hl = highlightRow === r;
          return (
            <div key={r} className="relative grid grid-cols-9 gap-[2px] rounded-md" style={{ boxShadow: full || hl ? `0 0 0 2px ${LT.gold}, 0 0 14px ${LT.gold}` : undefined }}>
              {row.map((x, c) => {
                if (x === null) return <span key={c} className="aspect-square rounded-[4px]" style={{ background: `${p.line}22` }} />;
                const isMarked = marks.has(x);
                const wrong = isMarked && !called.has(x);
                const isLast = x === lastCall;
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={!onMark}
                    onClick={() => onMark?.(x)}
                    aria-pressed={isMarked}
                    aria-label={`Số ${x}${isMarked ? ", đã dò" : ""}`}
                    className="relative flex aspect-square items-center justify-center rounded-[4px] font-extrabold tabular-nums transition enabled:active:scale-90"
                    style={{
                      background: "#fff",
                      color: p.ink,
                      border: `1.5px solid ${p.line}`,
                      fontSize: "clamp(11px, 3.4vw, 17px)",
                    }}
                  >
                    {x}
                    {isMarked && (
                      <span
                        className="lt-bean pointer-events-none absolute inset-[12%] rounded-full"
                        style={{ background: wrong ? "radial-gradient(circle at 35% 30%, #c7c7c7, #6b6b6b)" : "radial-gradient(circle at 35% 30%, #ff8a8a, #c41f1f)", opacity: 0.82, boxShadow: "inset 0 -2px 3px rgba(0,0,0,.3)" }}
                      />
                    )}
                    {isLast && !isMarked && onMark && <span className="pointer-events-none absolute inset-0 animate-pulse rounded-[4px]" style={{ boxShadow: `0 0 0 2px ${LT.gold}` }} />}
                  </button>
                );
              })}
              {waitNum !== undefined && !full && !compact && (
                <span className="pointer-events-none absolute -top-1.5 right-0 z-10 whitespace-nowrap rounded-full px-1.5 text-[9px] font-extrabold leading-4 text-white shadow" style={{ background: LT.pink }}>
                  chờ {waitNum}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <style>{`.lt-bean{animation:ltb .18s ease-out}@keyframes ltb{from{transform:scale(.3);opacity:0}}@media (prefers-reduced-motion: reduce){.lt-bean{animation:none}}`}</style>
    </div>
  );
}
