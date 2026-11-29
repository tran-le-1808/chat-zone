"use client";

import { useState } from "react";
import MainLayout from "@/components/layout/MainLayout";
import LotoLobby from "./_components/LotoLobby";
import LTBotGame, { type BotSetup } from "./_components/LTBotGame";

/** Lô Tô: sảnh (máy / online) -> chiếu chơi với máy ngay tại trang; online vào /games/loto/room/[code] */
export default function LotoPage() {
  const [bot, setBot] = useState<BotSetup | null>(null);
  if (bot) return <LTBotGame setup={bot} onExit={() => setBot(null)} />;
  return (
    <MainLayout>
      <LotoLobby onBot={setBot} />
    </MainLayout>
  );
}
