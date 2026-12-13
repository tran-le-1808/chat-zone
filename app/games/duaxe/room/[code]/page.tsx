"use client";

import { useParams } from "next/navigation";
import { RoomProvider } from "../../../monopoly/_context/RoomContext";
import PartyRoom from "../../../_shared/party/PartyRoom";
import { DUAXE } from "../../_components/config";
import RaceBoard from "../../_components/RaceBoard";

export default function DuaXeRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  return (
    <RoomProvider code={code} game="duaxe">
      <PartyRoom cfg={DUAXE} Board={RaceBoard} />
    </RoomProvider>
  );
}
