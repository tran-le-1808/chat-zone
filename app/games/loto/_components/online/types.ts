/** Gương của login-system/src/loto/loto.types.ts (server là nguồn xác thực) */
import type { LTSpeed, LTView } from "../../_lib/game";

export interface LTRoomSettings {
  isPrivate: boolean;
  quick: boolean;
  speed: LTSpeed;
  /** Số tờ mỗi người */
  tickets: number;
  /** Xu cược mỗi tờ */
  bet: number;
}

export interface LTPublicRoom {
  code: string;
  hostId: string;
  status: "lobby" | "playing" | "finished";
  settings: LTRoomSettings;
  players: { userId: string; name: string; avatar?: string; seat: number; ready: boolean; connected: boolean; botLevel?: string | null }[];
  createdAt: number;
}

export interface LTSnapshot extends LTView {
  seq: number;
  players: string[];
  names: string[];
  bots: boolean[];
  connected: boolean[];
  scores: number[];
  games: number;
  /** Giờ server rao số tiếp theo (null khi không rao) */
  nextCallAt: number | null;
  callMs: number;
  closeAt: number | null;
  serverNow: number;
}

export const LT_MAX_ROOM = 8;
export const BET_OPTIONS = [5, 10, 20];
