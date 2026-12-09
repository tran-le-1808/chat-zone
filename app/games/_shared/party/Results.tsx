"use client";

/** Bảng kết quả cuối ván dùng chung: bục vinh quang + danh sách + chơi lại / về phòng chờ */
import type { ReactNode } from "react";
import { Crown, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { monoEmit } from "@/lib/monopolySocket";
import { useRoom } from "../../monopoly/_context/RoomContext";
import type { PartyGameConfig } from "./config";
import { glass } from "./theme";
import { Avatar, Display } from "./ui";

export interface ResultRow {
  userId: string;
  name: string;
  seat: number;
  /** cột chính (điểm…) */
  value: ReactNode;
  /** chú thích nhỏ */
  note?: ReactNode;
  highlight?: boolean;
}

export function Results({ cfg, title, subtitle, rows }: { cfg: PartyGameConfig; title: ReactNode; subtitle?: ReactNode; rows: ResultRow[] }) {
  const { isHost, resetToLobby, room, myUserId } = useRoom();
  const quick = !!(room?.settings as unknown as { quick?: boolean } | undefined)?.quick;
  const podium = rows.slice(0, 3);
  const order = [1, 0, 2].filter((i) => podium[i]);
  const heights = ["h-28", "h-20", "h-14"];
  return (
    <div className={`${glass} mx-auto w-full max-w-2xl space-y-5 p-5 text-center sm:p-7`}>
      <div>
        <h2 className="text-3xl sm:text-4xl">
          <Display style={{ color: cfg.theme.accent2 }}>{title}</Display>
        </h2>
        {subtitle && <p className="mt-2 text-sm text-white/70">{subtitle}</p>}
      </div>
      {podium.length > 1 && (
        <div className="flex items-end justify-center gap-3" aria-hidden>
          {order.map((i) => {
            const p = podium[i];
            return (
              <div key={p.userId} className="flex w-24 flex-col items-center gap-1.5 sm:w-28">
                {i === 0 && <Crown className="h-6 w-6 text-amber-300" />}
                <Avatar name={p.name} index={p.seat} size={i === 0 ? 52 : 42} ring={i === 0 ? "#fcd34d" : undefined} />
                <p className="w-full truncate text-sm font-bold">{p.name}</p>
                <div className={`flex w-full items-start justify-center rounded-t-xl pt-2 text-2xl font-black ${heights[i]}`} style={{ background: i === 0 ? `linear-gradient(180deg, ${cfg.theme.accent}, ${cfg.theme.accent}55)` : "rgba(255,255,255,.1)" }}>
                  {i + 1}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ol className="space-y-1.5 text-left">
        {rows.map((p, i) => (
          <li key={p.userId} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${p.userId === myUserId ? "bg-white/15" : "bg-white/[0.05]"}`} style={p.highlight ? { boxShadow: `inset 3px 0 0 ${cfg.theme.accent}` } : undefined}>
            <span className="w-6 text-center text-sm font-black text-white/60">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
            <Avatar name={p.name} index={p.seat} size={30} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">
                {p.name}
                {p.userId === myUserId ? " (bạn)" : ""}
              </span>
              {p.note && <span className="block truncate text-xs text-white/55">{p.note}</span>}
            </span>
            <span className="font-black tabular-nums">{p.value}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => void monoEmit(`${cfg.prefix}:next`).then((r) => !r.ok && r.error && toast.error(r.error))} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-extrabold transition hover:brightness-110" style={{ background: cfg.theme.accent, color: cfg.theme.onAccent }}>
          <RotateCcw className="h-4 w-4" /> Chơi ván mới
        </button>
        {isHost && !quick && (
          <button type="button" onClick={() => void resetToLobby()} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-5 font-bold hover:bg-white/20">
            <Undo2 className="h-4 w-4" /> Về phòng chờ
          </button>
        )}
      </div>
    </div>
  );
}
