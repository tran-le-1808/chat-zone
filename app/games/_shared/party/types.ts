/** Gương của login-system/src/party/party.types.ts (server là nguồn xác thực) */
export interface PartyRoomPlayer {
  userId: string;
  name: string;
  avatar?: string;
  seat: number;
  ready: boolean;
  connected: boolean;
}

export interface PartyPublicRoom {
  code: string;
  hostId: string;
  status: "lobby" | "playing" | "finished";
  settings: Record<string, unknown> & { isPrivate: boolean; quick: boolean };
  players: PartyRoomPlayer[];
  maxPlayers: number;
  minPlayers: number;
  createdAt: number;
}

export interface PartyStateMsg<V = unknown> {
  games: number;
  serverNow: number;
  view: V;
}

export interface PartyChatMessage {
  id: string;
  userId: string;
  name: string;
  seat: number;
  text: string;
  createdAt: number;
  kind?: "chat" | "system";
}
