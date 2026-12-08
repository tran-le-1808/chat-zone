/**
 * ĐẤU TAY ĐÔI TRỰC TUYẾN — phần dùng chung (không phụ thuộc React):
 *  - Chủ phòng giữ thành TRÁI (phe 0) và chạy mô phỏng trận; khách giữ thành PHẢI (phe 1).
 *  - Máy khách luôn thấy thành mình bên trái: trạng thái nhận về được LẬT (đổi phe, x -> W - x).
 *    Engine đối xứng hai bên nên trạng thái lật là một trận hợp lệ, khách tự mô phỏng tiếp giữa
 *    các lần nhận để chuyển động mượt.
 */
import { W } from "./data";
import type { GTEvent, GTState, Side } from "./game";

/** Chủ phòng gửi trạng thái mỗi SNAP_MS (~15 lần/giây) */
export const SNAP_MS = 66;

export type OnlineRole = "host" | "guest";

export interface OnlineSetup {
  role: OnlineRole;
  code: string;
  myUserId: string;
  myName: string;
  oppName: string;
  /** trạng thái lấy từ server khi vào lại giữa trận (theo góc nhìn chủ phòng) */
  resume?: HostSnapshot | null;
}

/** Bản trạng thái chủ phòng gửi đi (góc nhìn chủ phòng) */
export interface HostSnapshot {
  v: 1;
  state: GTState;
  /** sự kiện từ lệnh của CHỦ PHÒNG (lên thời đại, trống trận, tuyệt kỹ) để khách hiện thông báo */
  events: GTEvent[];
}

const flip = (side: Side): Side => (side === 0 ? 1 : 0);

/** Lật trận: đổi phe 0 <-> 1 và lật toạ độ ngang (bản sao sâu, không sửa bản gốc) */
export function mirrorState(st: GTState): GTState {
  const sides = st.sides.map((sd) => ({
    ...sd,
    queue: sd.queue.map((q) => ({ ...q })),
    towers: sd.towers.map((t) => (t ? { ...t } : null)),
    strikes: sd.strikes.map((k) => ({ ...k, x: W - k.x })),
  }));
  return {
    ...st,
    sides: [sides[1], sides[0]],
    units: st.units.map((u) => ({ ...u, side: flip(u.side), x: W - u.x })),
    projs: st.projs.map((p) => ({
      ...p,
      side: flip(p.side),
      x0: W - p.x0,
      x1: W - p.x1,
    })),
    winner: st.winner === null ? null : flip(st.winner),
  };
}

/** Lật sự kiện cho máy khách */
export function mirrorEvent(e: GTEvent): GTEvent {
  switch (e.type) {
    case "over":
      return { ...e, winner: e.winner === null ? null : flip(e.winner) };
    case "spawn":
    case "melee":
    case "shoot":
    case "impact":
    case "die":
      return { ...e, side: flip(e.side), x: W - e.x };
    default:
      return { ...e, side: flip(e.side) };
  }
}

/** Kiểm tra sơ bộ bản trạng thái nhận về */
export function isHostSnapshot(v: unknown): v is HostSnapshot {
  const s = v as HostSnapshot | null;
  return (
    !!s &&
    s.v === 1 &&
    !!s.state &&
    Array.isArray(s.state.sides) &&
    s.state.sides.length === 2 &&
    Array.isArray(s.state.units) &&
    Array.isArray(s.events)
  );
}
