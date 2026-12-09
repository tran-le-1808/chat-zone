"use client";

import MainLayout from "@/components/layout/MainLayout";
import PartyLobby from "../_shared/party/PartyLobby";
import { KELAC } from "./_components/config";

/** Ai Là Kẻ Lạc?: sảnh online; phòng ở /games/kelac/room/[code] */
export default function KeLacPage() {
  return (
    <MainLayout>
      <PartyLobby cfg={KELAC} />
    </MainLayout>
  );
}
