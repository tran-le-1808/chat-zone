import type { MoveSpeed } from "./stepTimeline";

/** Cài đặt hoạt ảnh di chuyển (lưu cục bộ; mặc định tôn trọng prefers-reduced-motion) */
const KEY_SPEED = "mono-move-speed";
const KEY_SOUND = "mono-step-sound";
const KEY_FX = "mono-move-fx";

/**
 * Các hàm dưới được gọi MỖI KHUNG cho mỗi quân: nhớ kết quả 0.5 s thay vì đọc localStorage /
 * matchMedia liên tục (đổi cài đặt vẫn có hiệu lực gần như ngay).
 */
const TTL_MS = 500;
const cache = new Map<string, { at: number; v: string | null }>();

function read(key: string): string | null {
  const now = typeof performance === "undefined" ? 0 : performance.now();
  const hit = cache.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.v;
  let v: string | null = null;
  try {
    v = typeof window === "undefined" ? null : window.localStorage.getItem(key);
  } catch {
    v = null;
  }
  cache.set(key, { at: now, v });
  return v;
}

let reducedMq: MediaQueryList | null = null;
export function prefersReducedMotion() {
  try {
    if (typeof window === "undefined") return false;
    reducedMq ??= window.matchMedia("(prefers-reduced-motion: reduce)");
    return reducedMq.matches;
  } catch {
    return false;
  }
}

export function getMoveSpeed(): MoveSpeed {
  const v = read(KEY_SPEED);
  return v === "slow" || v === "fast" || v === "instant" || v === "normal"
    ? v
    : "normal";
}

export function setMoveSpeed(v: MoveSpeed) {
  try {
    window.localStorage.setItem(KEY_SPEED, v);
    cache.delete(KEY_SPEED);
  } catch {
    /* bỏ qua */
  }
}

export const stepSoundEnabled = () => read(KEY_SOUND) !== "off";
/** Hiệu ứng phụ (bụi, lún ô, nảy): tắt khi giảm chuyển động hoặc công tắc */
export const moveFxEnabled = () =>
  read(KEY_FX) !== "off" && !prefersReducedMotion();
