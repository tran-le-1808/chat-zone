"use client";

import MainLayout from "@/components/layout/MainLayout";
import PartyLobby from "../_shared/party/PartyLobby";
import { DUAXE } from "./_components/config";

/** Đua Xe Đồ Chơi 3D: sảnh (đua với máy · online); phòng ở /games/duaxe/room/[code] */
export default function DuaXePage() {
  return (
    <MainLayout>
      <PartyLobby cfg={DUAXE} />
    </MainLayout>
  );
}
