"use client";

import MainLayout from "@/components/layout/MainLayout";
import PartyLobby from "../_shared/party/PartyLobby";
import { DAUTRI } from "./_components/config";

/** Đấu Trí Siêu Tốc: sảnh online; phòng ở /games/dautri/room/[code] */
export default function DauTriPage() {
  return (
    <MainLayout>
      <PartyLobby cfg={DAUTRI} />
    </MainLayout>
  );
}
