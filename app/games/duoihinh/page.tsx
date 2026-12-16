"use client";

import MainLayout from "@/components/layout/MainLayout";
import PartyLobby from "../_shared/party/PartyLobby";
import { DUOIHINH } from "./_components/config";

/** Đuổi Hình Bắt Chữ: sảnh online; phòng ở /games/duoihinh/room/[code] */
export default function DuoiHinhPage() {
  return (
    <MainLayout>
      <PartyLobby cfg={DUOIHINH} />
    </MainLayout>
  );
}
