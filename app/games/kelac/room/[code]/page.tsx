"use client";

import { useParams } from "next/navigation";
import { RoomProvider } from "../../../monopoly/_context/RoomContext";
import PartyRoom from "../../../_shared/party/PartyRoom";
import { KELAC } from "../../_components/config";
import KLBoard from "../../_components/KLBoard";

export default function KeLacRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  return (
    <RoomProvider code={code} game="kelac">
      <PartyRoom cfg={KELAC} Board={KLBoard} />
    </RoomProvider>
  );
}
