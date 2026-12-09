/** Tiến độ lưu trên máy: màn đã mở & điểm cao nhất (localStorage, lỗi thì bỏ qua) */
const KEY = "dotkich-progress";

export interface Progress {
  /** màn cao nhất đã mở (0..2) */
  unlocked: number;
  best: number;
}

/** đọc chuỗi thô đã lưu (dùng cho useSyncExternalStore) */
export function readProgressRaw(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function parseProgress(raw: string): Progress {
  try {
    const v = JSON.parse(raw || "{}") as Partial<Progress>;
    return {
      unlocked: Math.min(2, Math.max(0, v.unlocked ?? 0)),
      best: v.best ?? 0,
    };
  } catch {
    return { unlocked: 0, best: 0 };
  }
}

export function loadProgress(): Progress {
  try {
    const v = JSON.parse(
      localStorage.getItem(KEY) ?? "{}",
    ) as Partial<Progress>;
    return {
      unlocked: Math.min(2, Math.max(0, v.unlocked ?? 0)),
      best: v.best ?? 0,
    };
  } catch {
    return { unlocked: 0, best: 0 };
  }
}

export function saveProgress(p: Partial<Progress>) {
  try {
    const cur = loadProgress();
    localStorage.setItem(
      KEY,
      JSON.stringify({
        unlocked: Math.min(2, Math.max(cur.unlocked, p.unlocked ?? 0)),
        best: Math.max(cur.best, p.best ?? 0),
      }),
    );
  } catch {
    /* bỏ qua */
  }
}
