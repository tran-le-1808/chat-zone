"use client";

import { useState } from "react";
import MainLayout from "@/components/layout/MainLayout";
import PokerLobby from "./_components/PokerLobby";
import PKBotGame, { type BotSetup } from "./_components/PKBotGame";

/** Poker: sảnh (máy / online) -> bàn chơi với máy ngay tại trang; online vào /games/poker/room/[code] */
export default function PokerPage() {
  const [bot, setBot] = useState<BotSetup | null>(null);
  if (bot) return <PKBotGame setup={bot} onExit={() => setBot(null)} />;
  return (
    <MainLayout>
      <PokerLobby onBot={setBot} />
    </MainLayout>
  );
}
