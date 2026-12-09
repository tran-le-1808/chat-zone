"use client";

import { useParams } from "next/navigation";
import { RoomProvider } from "../../../monopoly/_context/RoomContext";
import PartyRoom from "../../../_shared/party/PartyRoom";
import { DAUTRI } from "../../_components/config";
import DTBoard from "../../_components/DTBoard";

export default function DauTriRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  return (
    <RoomProvider code={code} game="dautri">
      <PartyRoom cfg={DAUTRI} Board={DTBoard} />
    </RoomProvider>
  );
}
