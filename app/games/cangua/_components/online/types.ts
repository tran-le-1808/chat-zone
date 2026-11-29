/** Gương của login-system/src/cangua/cangua.types.ts (server là nguồn xác thực) */
import type { CGMove, CGState } from "../../_lib/game";

export interface CGRoomSettings {
  isPrivate: boolean;
  quick: boolean;
  turnSeconds: number;
  oneOrSix: boolean;
}

export interface CGPublicRoom {
  code: string;
  hostId: string;
  status: "lobby" | "playing" | "finished";
  settings: CGRoomSettings;
  players: { userId: string; name: string; avatar?: string; seat: number; ready: boolean; connected: boolean; botLevel?: string | null }[];
  createdAt: number;
}

export interface CGSnapshot extends Pick<CGState, "n" | "colors" | "horses" | "turn" | "phase" | "dice" | "left" | "rolls" | "winner" | "events" | "settings"> {
  seq: number;
  mySeat: number;
  moves: CGMove[];
  players: string[];
  names: string[];
  bots: boolean[];
  connected: boolean[];
  scores: number[];
  games: number;
  /** Hạn hành động (giờ server) */
  deadline: number;
  serverNow: number;
  turnSeconds: number;
}

export const TURN_OPTIONS = [10, 15, 20];
export const CG_MAX_ROOM = 4;
