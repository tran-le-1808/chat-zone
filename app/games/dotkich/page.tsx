"use client";

import { useState } from "react";
import MainLayout from "@/components/layout/MainLayout";
import DKLobby from "./_components/DKLobby";
import DKGame from "./_components/DKGame";

/** Đột Kích Sấm Sét: sảnh chọn màn -> màn chơi toàn màn hình */
export default function DotKichPage() {
  const [level, setLevel] = useState<number | null>(null);
  if (level !== null)
    return (
      <DKGame key={level} startLevel={level} onExit={() => setLevel(null)} />
    );
  return (
    <MainLayout>
      <DKLobby onStart={setLevel} />
    </MainLayout>
  );
}
