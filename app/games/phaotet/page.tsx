"use client";

import { useState } from "react";
import MainLayout from "@/components/layout/MainLayout";
import PhaoTetLobby from "./_components/PhaoTetLobby";
import PTBotGame, { type BotSetup } from "./_components/PTBotGame";

/** Pháo Tết: sảnh (máy / online) -> bàn chơi với máy ngay tại trang; online vào /games/phaotet/room/[code] */
export default function PhaoTetPage() {
  const [bot, setBot] = useState<BotSetup | null>(null);
  if (bot) return <PTBotGame setup={bot} onExit={() => setBot(null)} />;
  return (
    <MainLayout>
      <PhaoTetLobby onBot={setBot} />
    </MainLayout>
  );
}
