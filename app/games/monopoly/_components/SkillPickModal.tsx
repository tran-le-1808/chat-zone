"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useGame } from "../_context/GameContext";
import { SKILLS, SKILL_PICK_MS, SKILL_TURNS } from "../_lib/skills";
import { PARCHMENT, ToyOverlay, ToyPanel, toyTitleFont } from "./ui/ToyUI";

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
 * CHỌN KỸ NĂNG ở lượt 0 / 10 / 20 của mỗi người chơi: 1 trong 3 kỹ năng.
 * Người tới lượt thấy bảng chọn; người khác thấy dải báo nhỏ (không chặn thao tác).
 * Ai nhận kỹ năng gì đều được báo cho cả phòng.
 */
export default function SkillPickModal() {
  const { skillPick, players, isOnline, myPlayer, handleSkillPick } = useGame();
  const secs = useSecondsLeft(skillPick?.deadline);
  const [picked, setPicked] = useState<number | null>(null);

  // Báo cả phòng khi có người nhận kỹ năng mới
  const seen = useRef<Map<number, number> | null>(null);
  useEffect(() => {
    const prev = seen.current;
    const next = new Map(players.map((p) => [p.id, p.skills?.length ?? 0]));
    seen.current = next;
    if (!prev) return;
    for (const p of players) {
      const n = p.skills?.length ?? 0;
      if (n > (prev.get(p.id) ?? n)) {
        const s = SKILLS[p.skills![n - 1]];
        if (s)
          toast(`${p.name} nhận kỹ năng ${s.icon} ${s.name}`, {
            description: s.desc,
            id: `skill-${p.id}-${n}`,
          });
      }
    }
  }, [players]);

  if (!skillPick) return null;
  const player = players.find((p) => p.id === skillPick.playerId);
  const mine = !isOnline || myPlayer?.id === skillPick.playerId;
  const pct = Math.min(100, (secs * 1000 * 100) / SKILL_PICK_MS);
  const roundLabel = `Lần ${skillPick.round}/${SKILL_TURNS.length}`;

  if (!mine)
    return (
      <div
        className="pointer-events-none fixed left-1/2 top-14 z-[60] -translate-x-1/2 rounded-full px-4 py-1.5 text-sm font-bold shadow-lg"
        style={{
          background: PARCHMENT.paper,
          color: PARCHMENT.ink,
          border: `1px solid ${PARCHMENT.brassDark}`,
        }}
        role="status"
      >
        ✨ {player?.name ?? "Người chơi"} đang chọn kỹ năng · {roundLabel} ·{" "}
        {Math.ceil(secs)}s
      </div>
    );

  const owned = player?.skills ?? [];
  const busy = picked === skillPick.id;

  return (
    <ToyOverlay z={95}>
      <ToyPanel
        color="gold"
        icon="✨"
        title="Chọn kỹ năng"
        subtitle={`${roundLabel} · chọn 1 trong 3, có tác dụng tới hết ván`}
        maxWidth={620}
      >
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

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {skillPick.options.map((id) => {
            const s = SKILLS[id];
            return (
              <button
                key={id}
                type="button"
                disabled={busy}
                onClick={() => {
                  setPicked(skillPick.id);
                  handleSkillPick(id);
                }}
                className="flex min-h-[44px] flex-col items-center gap-1 rounded-2xl border-2 px-2 py-3 text-center transition enabled:hover:-translate-y-0.5 enabled:hover:brightness-105 enabled:active:scale-[0.98] disabled:opacity-60 [@media(max-height:500px)]:py-2"
                style={{
                  background: "rgba(255,250,235,0.85)",
                  borderColor: PARCHMENT.brassDark,
                  color: PARCHMENT.ink,
                  boxShadow: "0 6px 14px -8px rgba(60,40,10,0.45)",
                }}
              >
                <span
                  className="text-4xl leading-none [@media(max-height:500px)]:text-3xl"
                  aria-hidden
                >
                  {s.icon}
                </span>
                <span
                  className={`${toyTitleFont.className} text-[15px] font-black leading-tight`}
                >
                  {s.name}
                </span>
                <span
                  className="text-xs leading-snug"
                  style={{ color: PARCHMENT.inkSoft }}
                >
                  {s.desc}
                </span>
              </button>
            );
          })}
        </div>

        {owned.length > 0 && (
          <div
            className="mt-3 text-left text-xs"
            style={{ color: PARCHMENT.inkSoft }}
          >
            Đã có:{" "}
            {owned.map((id) => (
              <span key={id} className="mr-2 whitespace-nowrap font-semibold">
                {SKILLS[id].icon} {SKILLS[id].name}
              </span>
            ))}
          </div>
        )}
      </ToyPanel>
    </ToyOverlay>
  );
}
