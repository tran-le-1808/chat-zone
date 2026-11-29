/** Gương của login-system/src/phaotet/phaotet.types.ts (server là nguồn xác thực) */
import type { PTView } from "../../_lib/game";

export interface PTRoomSettings {
  isPrivate: boolean;
  turnSeconds: number;
  quick: boolean;
}

export interface PTPublicRoom {
  code: string;
  hostId: string;
  status: "lobby" | "playing" | "finished";
  settings: PTRoomSettings;
  players: { userId: string; name: string; avatar?: string; seat: number; ready: boolean; connected: boolean; botLevel?: string | null }[];
  createdAt: number;
}

export interface PTSnapshot extends PTView {
  seq: number;
  players: string[];
  names: string[];
  bots: boolean[];
  connected: boolean[];
  /** Hạn của người đang phải hành động (giờ server) */
  deadline: number;
  /** Hạn hết thời gian can (giờ server), null nếu không có */
  reactDeadline: number | null;
  reactMs: number;
  serverNow: number;
  turnSeconds: number;
  askSeconds: number;
  scores: number[];
  games: number;
}

export const TURN_OPTIONS = [20, 30, 45];
export const PT_MAX_PLAYERS = 5;
