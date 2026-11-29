/** Gương của login-system/src/poker/poker.types.ts (server là nguồn xác thực) */
import type { PKView } from "../../_lib/game";

export interface PKRoomSettings {
  isPrivate: boolean;
  quick: boolean;
  /** Thời gian mỗi lượt (giây) */
  turnSeconds: number;
  /** Mức mù: chỉ số trong BLIND_LEVELS */
  blinds: number;
  /** Chip mua vào */
  buyIn: number;
}

export interface PKPublicRoom {
  code: string;
  hostId: string;
  status: "lobby" | "playing" | "finished";
  settings: PKRoomSettings;
  players: { userId: string; name: string; avatar?: string; seat: number; ready: boolean; connected: boolean; botLevel?: string | null }[];
  createdAt: number;
}

export interface PKSnapshot extends PKView {
  seq: number;
  players: string[];
  names: string[];
  bots: boolean[];
  connected: boolean[];
  scores: number[];
  /** Hạn hành động (giờ server) */
  deadline: number;
  /** Giờ chia ván kế (giờ server), null khi ván chưa xong */
  nextHandAt: number | null;
  serverNow: number;
  turnSeconds: number;
}

export const BLIND_LEVELS = [
  { sb: 5, bb: 10 },
  { sb: 10, bb: 20 },
  { sb: 25, bb: 50 },
];
export const BUYIN_OPTIONS = [500, 1000, 2000];
export const TURN_OPTIONS = [15, 20, 30];
export const PK_MAX_ROOM = 6;
