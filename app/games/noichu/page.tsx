"use client";

import MainLayout from "@/components/layout/MainLayout";
import PartyLobby from "../_shared/party/PartyLobby";
import { NOICHU } from "./_components/config";

/** Nối Chữ Bom: sảnh online; phòng ở /games/noichu/room/[code] */
export default function NoiChuPage() {
  return (
    <MainLayout>
      <PartyLobby cfg={NOICHU} />
    </MainLayout>
  );
}
