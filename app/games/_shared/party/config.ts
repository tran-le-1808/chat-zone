import type { ComponentType, ReactNode } from "react";
import type { RoomGame } from "../../monopoly/_context/RoomContext";
import type { PartyTheme } from "./theme";

export interface SettingsFieldsProps {
  value: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  disabled?: boolean;
}

/** Mô tả một game nhóm cho sảnh / phòng chờ dùng chung */
export interface PartyGameConfig {
  game: RoomGame;
  prefix: string;
  path: string;
  title: string;
  /** dòng nhỏ phía trên tiêu đề */
  kicker: string;
  description: string;
  emoji: string;
  theme: PartyTheme;
  minPlayers: number;
  maxPlayers: number;
  defaults: Record<string, unknown>;
  SettingsFields: ComponentType<SettingsFieldsProps>;
  /** tóm tắt cài đặt cho danh sách phòng */
  summary: (settings: Record<string, unknown>) => string;
  rules: { icon: ReactNode; text: ReactNode }[];
  /** chữ trên nút bắt đầu */
  startLabel: string;
  /** khối thêm ở đầu sảnh (vd. chơi với máy) */
  Extra?: ComponentType;
}
