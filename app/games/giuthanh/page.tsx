"use client";

import { useState } from "react";
import MainLayout from "@/components/layout/MainLayout";
import GTLobby from "./_components/GTLobby";
import GTGame, { type GTSetup } from "./_components/GTGame";

/** Giữ Thành Ngàn Năm: sảnh -> trận đấu với máy ngay tại trang */
export default function GiuThanhPage() {
  const [setup, setSetup] = useState<GTSetup | null>(null);
  if (setup) return <GTGame setup={setup} onExit={() => setSetup(null)} />;
  return (
    <MainLayout>
      <GTLobby onStart={setSetup} />
    </MainLayout>
  );
}
