"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";

/**
 * NGÂN SÁCH KHUNG HÌNH — chống nóng máy.
 *
 * Canvas bàn cờ chạy `frameloop="demand"`: chỉ vẽ khi được yêu cầu.
 * - Có chuyển động (quân đi, camera trôi, hiệu ứng, người chơi chạm/kéo/zoom): vẽ mỗi khung (mượt tối đa).
 * - Đứng yên: chỉ vẽ ~IDLE_FPS khung/giây cho hoạt ảnh nền nhẹ (cờ bay, quân nhún, nhà nhấp nháy).
 *
 * Trước đây cảnh ~470 lệnh vẽ bị vẽ lại 60 lần/giây suốt ván kể cả khi không ai làm gì.
 */
// 30: hoạt ảnh nền (quân nhún, cờ bay) mượt, không giật như 12; cảnh đã nhẹ đi nhiều nên vẫn mát
const IDLE_FPS = 30;

let boostUntil = 0;

export const frameBudget = {
  /** Xin vẽ mượt (mỗi khung) trong `ms` mili-giây tới */
  boost(ms = 1500) {
    if (typeof performance === "undefined") return;
    boostUntil = Math.max(boostUntil, performance.now() + ms);
  },
  isBoosted() {
    return typeof performance !== "undefined" && performance.now() < boostUntil;
  },
};

/** Đặt trong <Canvas frameloop="demand">: điều phối khi nào vẽ lại */
export function FrameDriver({ active }: { active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
    if (active) invalidate();
  }, [active, invalidate]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const minGap = 1000 / IDLE_FPS - 2;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (activeRef.current || frameBudget.isBoosted()) {
        last = t;
        invalidate();
      } else if (t - last >= minGap) {
        last = t;
        invalidate();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [invalidate]);

  return null;
}
