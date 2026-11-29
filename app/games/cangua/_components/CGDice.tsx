"use client";

/**
 * LẮC 2 XÚC XẮC giống Cờ tỷ phú:
 *  - DicePanel: nhấn giữ để kim chạy qua 4 vùng tổng điểm (2–4, 5–7, 8–9, 10–12), thả tay đúng vùng muốn
 *    (vùng đó ra 50%). Chỉ báo vùng đã chọn — kết quả do engine / server lắc.
 *  - DiceOverlay: 2 xúc xắc 3D bo tròn (dùng chung Dice3D của Cờ tỷ phú) lăn giữa màn hình tới đúng mặt,
 *    hiện "🎲 N nút" (+ "Đôi!") rồi tự ẩn. Hiện cho mọi lượt lắc (mình, máy, người khác).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import SingleDice from "../../monopoly/_components/Dice3D";
import { ToyKeyframes, toyFont } from "../../monopoly/_components/ui/ToyUI";
import { playDiceResult, playDiceRoll } from "../../monopoly/_components/board/anim/stepSound";
import { DICE_ZONES } from "../_lib/game";
import { cgSound } from "../_lib/sound";

const ZONES = [
  { label: "2 - 4", main: "#3fa9f5", dark: "#1f7fc4", soft: "#d3edff" },
  { label: "5 - 7", main: "#4fbf6b", dark: "#2f9148", soft: "#dff5c4" },
  { label: "8 - 9", main: "#ffc23d", dark: "#d99500", soft: "#fff1c2" },
  { label: "10 - 12", main: "#ff5a4e", dark: "#cc362c", soft: "#ffd9d5" },
];
if (ZONES.length !== DICE_ZONES.length) throw new Error("ZONES lệch DICE_ZONES");

/** Bảng tích lực: nhấn giữ — thả tay đúng vùng */
export function DicePanel({ disabled, onRelease, hint }: { disabled: boolean; onRelease: (zone: number) => void; hint?: string }) {
  const markerTrackRef = useRef<HTMLDivElement>(null);
  const [isPressing, setIsPressing] = useState(false);
  const [activeZone, setActiveZone] = useState(0);
  const animFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const activeZoneRef = useRef(0);
  const isPressingRef = useRef(false);
  const onReleaseRef = useRef(onRelease);
  useEffect(() => {
    onReleaseRef.current = onRelease;
  }, [onRelease]);

  const tick = useCallback((time: number) => {
    if (!isPressingRef.current) return;
    const elapsed = Math.max(0, time - startTimeRef.current);
    const power = ((elapsed % 1200) / 1200) * 100;
    if (markerTrackRef.current) markerTrackRef.current.style.transform = `translate3d(${power}%, 0, 0)`;
    const zone = power < 25 ? 0 : power < 50 ? 1 : power < 75 ? 2 : 3;
    if (zone !== activeZoneRef.current) {
      activeZoneRef.current = zone;
      setActiveZone(zone);
    }
    animFrameRef.current = requestAnimationFrame((t) => tickRef.current(t));
  }, []);
  const tickRef = useRef(tick);

  const handleStart = () => {
    if (disabled || isPressingRef.current) return;
    cgSound.unlock();
    isPressingRef.current = true;
    setIsPressing(true);
    activeZoneRef.current = 0;
    setActiveZone(0);
    startTimeRef.current = performance.now();
    animFrameRef.current = requestAnimationFrame((t) => tickRef.current(t));
  };

  const handleEnd = useCallback(() => {
    if (!isPressingRef.current) return;
    isPressingRef.current = false;
    setIsPressing(false);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    animFrameRef.current = null;
    onReleaseRef.current(activeZoneRef.current);
  }, []);

  useEffect(() => {
    const up = () => {
      if (isPressingRef.current) handleEnd();
    };
    window.addEventListener("mouseup", up);
    window.addEventListener("touchend", up);
    return () => {
      window.removeEventListener("mouseup", up);
      window.removeEventListener("touchend", up);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [handleEnd]);

  return (
    <div className={`${toyFont.className} w-full select-none space-y-2.5 rounded-[24px] p-3 text-center`} style={{ background: "linear-gradient(180deg,#fffaf0 0%,#fff1dc 100%)", border: "4px solid #26386f", boxShadow: "0 6px 0 #1b2a57, 0 14px 28px rgba(0,0,0,0.35)", color: "#2b2f48" }}>
      <ToyKeyframes />
      <div className="text-xs uppercase tracking-[0.2em]" style={{ color: "#8a8fa5" }}>
        {isPressing ? "Thả tay đúng vùng bạn muốn!" : (hint ?? "Chọn lực để đổ xúc xắc")}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {ZONES.map((z, i) => {
          const on = isPressing && activeZone === i;
          return (
            <div key={z.label} className="rounded-xl py-1.5 text-sm transition-transform duration-100" style={{ background: on ? z.main : z.soft, color: on ? "#fff" : z.dark, boxShadow: on ? `0 4px 0 ${z.dark}` : `0 2px 0 ${z.main}66`, transform: on ? "translateY(-3px) scale(1.06)" : "none", textShadow: on ? "0 1px 0 rgba(0,0,0,0.2)" : "none" }}>
              {z.label}
            </div>
          );
        })}
      </div>
      <div className="relative h-7 overflow-hidden rounded-full p-1" style={{ background: "#26386f", boxShadow: "inset 0 3px 0 rgba(0,0,0,0.3)" }}>
        <div className="grid h-full w-full grid-cols-4 gap-1">
          {ZONES.map((z, i) => (
            <div key={z.label} className="h-full rounded-full transition-opacity duration-100" style={{ background: `repeating-linear-gradient(-45deg, ${z.main} 0 8px, ${z.dark} 8px 14px)`, opacity: isPressing && activeZone === i ? 1 : 0.45 }} />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0.5 left-[10px] right-[10px] z-10">
          <div ref={markerTrackRef} className="absolute inset-0" style={{ transform: "translate3d(0%, 0, 0)", willChange: "transform" }}>
            <div className="absolute bottom-0 left-0 top-0 w-4 -translate-x-1/2 rounded-full" style={{ background: "radial-gradient(circle at 50% 50%, #ff5a4e 0 3px, #ffffff 3.5px)", boxShadow: "0 0 0 3px #26386f, 0 2px 6px rgba(0,0,0,0.4)" }} />
          </div>
        </div>
      </div>
      <button
        type="button"
        onMouseDown={handleStart}
        onTouchStart={handleStart}
        onContextMenu={(e) => e.preventDefault()}
        disabled={disabled}
        className="relative w-full overflow-hidden rounded-2xl py-3 text-lg text-white transition-transform duration-75 disabled:cursor-not-allowed"
        style={{
          background: disabled ? "linear-gradient(180deg,#c9cfdc,#9aa3b5)" : "linear-gradient(180deg,#ff8a3d 0%,#d4621a 130%)",
          boxShadow: isPressing ? "0 1px 0 #a84a10" : disabled ? "0 3px 0 #8a92a6" : "0 6px 0 #a84a10, 0 10px 18px rgba(0,0,0,0.2)",
          transform: isPressing ? "translateY(5px)" : "none",
          touchAction: "none",
          WebkitTouchCallout: "none",
          WebkitUserSelect: "none",
          userSelect: "none",
          textShadow: "0 2px 0 rgba(0,0,0,0.2)",
        }}
      >
        <span className="pointer-events-none absolute inset-x-3 top-1 h-[38%] rounded-xl" style={{ background: "rgba(255,255,255,0.28)" }} />
        <span className="relative inline-flex items-center gap-2">
          <span className={isPressing ? "toy-wiggle inline-block" : "inline-block"}>🎲</span>
          {disabled ? "Đang lắc xúc xắc..." : isPressing ? "Thả tay để lắc!" : "Nhấn giữ để tích lực"}
        </span>
      </button>
    </div>
  );
}

/** 2 xúc xắc lăn giữa màn hình tới đúng mặt (mỗi khi `roll.id` đổi) */
export function DiceOverlay({ roll, who }: { roll: { id: number; d1: number; d2: number } | null; who?: string }) {
  const [show, setShow] = useState<{ id: number; d1: number; d2: number } | null>(null);
  const [done, setDone] = useState(false);
  const endedRef = useRef(0);
  const hideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // lượt lắc đã có sẵn lúc mở (vd. vừa kết nối lại) thì không lăn lại
  const lastId = useRef<number | null>(roll?.id ?? null);

  useEffect(() => {
    if (!roll || roll.id === lastId.current) return;
    lastId.current = roll.id;
    if (hideRef.current) clearTimeout(hideRef.current);
    endedRef.current = 0;
    setDone(false);
    setShow(roll);
    if (!cgSound.muted) playDiceRoll();
    hideRef.current = setTimeout(() => setShow(null), 3200);
  }, [roll]);
  useEffect(
    () => () => {
      if (hideRef.current) clearTimeout(hideRef.current);
    },
    [],
  );

  const onEnd = () => {
    endedRef.current += 1;
    if (endedRef.current < 2 || !show) return;
    setDone(true);
    if (!cgSound.muted) playDiceResult(show.d1 === show.d2);
    if (hideRef.current) clearTimeout(hideRef.current);
    hideRef.current = setTimeout(() => setShow(null), 1000);
  };

  if (!show) return null;
  return (
    <div className={`${toyFont.className} pointer-events-none fixed inset-0 z-50 flex items-center justify-center`} aria-live="polite">
      <ToyKeyframes />
      <div className="relative h-64 w-64 sm:h-80 sm:w-80">
        <Canvas key={show.id} camera={{ position: [0, 4.5, 3.2], fov: 45 }} dpr={[1, 1.5]} gl={{ alpha: true, powerPreference: "high-performance" }}>
          <ambientLight intensity={1.3} />
          <directionalLight position={[5, 10, 5]} intensity={1.8} />
          <pointLight position={[-5, -2, -2]} intensity={0.5} />
          <SingleDice position={[-1.3, 0, 0]} initialValue={1} rollRequest={{ value: show.d1, id: show.id }} onRollEnd={onEnd} />
          <SingleDice position={[1.3, 0, 0]} initialValue={1} rollRequest={{ value: show.d2, id: show.id }} onRollEnd={onEnd} />
        </Canvas>
        {who && !done && (
          <div className="absolute inset-x-0 bottom-2 text-center text-sm text-white" style={{ textShadow: "0 2px 4px rgba(0,0,0,.7)" }}>
            {who} đang lắc…
          </div>
        )}
        {done && (
          <div className="toy-pop absolute left-1/2 top-0 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-5 py-2 text-xl text-white" style={{ background: "linear-gradient(180deg,#ffc23d,#d99500)", boxShadow: "0 5px 0 #a87200, 0 10px 20px rgba(0,0,0,0.3)", textShadow: "0 2px 0 rgba(0,0,0,0.2)", border: "4px solid #fffaf0" }}>
            🎲 {show.d1} + {show.d2}
            {show.d1 === show.d2 && (
              <span className="rounded-full bg-white/90 px-2 text-sm text-[#d4621a]" style={{ textShadow: "none" }}>
                Đôi! Lắc thêm
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
