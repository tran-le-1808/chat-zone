"use client";

/** Mảnh giao diện nhỏ dùng chung cho game nhóm */
import type { ReactNode } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useMuted } from "./hooks";
import { partySound } from "./sound";
import { colorAt, partyDisplay, type PartyTheme } from "./theme";

export function Avatar({ name, index, size = 36, dim, ring }: { name: string; index: number; size?: number; dim?: boolean; ring?: string }) {
  return (
    <span
      className="inline-flex shrink-0 select-none items-center justify-center rounded-full font-black text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: colorAt(index),
        opacity: dim ? 0.4 : 1,
        boxShadow: ring ? `0 0 0 3px ${ring}` : "inset 0 -3px 0 rgba(0,0,0,.18)",
      }}
      aria-hidden
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** Nhóm nút chọn một giá trị */
export function Choice<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
  theme,
  render,
  cols,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
  theme: PartyTheme;
  render?: (v: T) => ReactNode;
  cols?: number;
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }} role="radiogroup">
      {options.map((o) => {
        const on = o === value;
        return (
          <button
            key={String(o)}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(o)}
            className="min-h-11 rounded-xl px-2 py-2 text-sm font-bold transition disabled:cursor-default"
            style={{
              background: on ? theme.accent : "rgba(255,255,255,.06)",
              color: on ? theme.onAccent : "rgba(255,255,255,.85)",
              border: `1px solid ${on ? theme.accent : "rgba(255,255,255,.12)"}`,
              opacity: disabled && !on ? 0.55 : 1,
            }}
          >
            {render ? render(o) : String(o)}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-bold text-white/85">
        {label} {hint && <span className="font-medium text-white/45">· {hint}</span>}
      </p>
      {children}
    </div>
  );
}

export function Toggle({ checked, onChange, disabled, theme, children }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; theme: PartyTheme; children: ReactNode }) {
  return (
    <label className={`flex min-h-11 items-center gap-3 text-sm font-semibold text-white/85 ${disabled ? "cursor-default opacity-60" : "cursor-pointer"}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="relative h-6 w-11 shrink-0 rounded-full transition"
        style={{ background: checked ? theme.accent : "rgba(255,255,255,.18)" }}
      >
        <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: checked ? 22 : 2 }} />
      </button>
      <span>{children}</span>
    </label>
  );
}

export function SoundToggle() {
  const muted = useMuted();
  return (
    <button
      type="button"
      onClick={() => {
        partySound.setMuted(!muted);
        if (muted) partySound.play("pop");
      }}
      aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
      title={muted ? "Bật âm thanh" : "Tắt âm thanh"}
      className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white/85 transition hover:bg-white/20"
    >
      {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
    </button>
  );
}

/** Tiêu đề lớn kiểu chữ tròn */
export function Display({ children, className = "", style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={`${partyDisplay.className} leading-none ${className}`} style={style}>
      {children}
    </span>
  );
}

/** Vòng đếm ngược nhỏ */
export function TimerRing({ left, total, size = 44, color }: { left: number; total: number; size?: number; color: string }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const frac = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  const urgent = left <= 5;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="timer" aria-label={`Còn ${Math.ceil(left)} giây`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.15)" strokeWidth="4" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={urgent ? "#ff4d4f" : color} strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} style={{ transition: "stroke-dashoffset .2s linear" }} />
      </svg>
      <span className={`absolute text-sm font-black tabular-nums ${urgent ? "text-[#ff6b6b]" : "text-white"}`}>{Math.max(0, Math.ceil(left))}</span>
    </span>
  );
}
