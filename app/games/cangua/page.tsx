"use client";

import { useState } from "react";
import MainLayout from "@/components/layout/MainLayout";
import CaNguaLobby from "./_components/CaNguaLobby";
import CGBotGame, { type BotSetup } from "./_components/CGBotGame";

/** Cờ cá ngựa: sảnh (máy / online) -> bàn 3D chơi với máy ngay tại trang; online vào /games/cangua/room/[code] */
export default function CaNguaPage() {
  const [bot, setBot] = useState<BotSetup | null>(null);
  if (bot) return <CGBotGame setup={bot} onExit={() => setBot(null)} />;
  return (
    <MainLayout>
      <CaNguaLobby onBot={setBot} />
    </MainLayout>
  );
}
