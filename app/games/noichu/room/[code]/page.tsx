"use client";

import { useParams } from "next/navigation";
import { RoomProvider } from "../../../monopoly/_context/RoomContext";
import PartyRoom from "../../../_shared/party/PartyRoom";
import { NOICHU } from "../../_components/config";
import NCBoard from "../../_components/NCBoard";

export default function NoiChuRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  return (
    <RoomProvider code={code} game="noichu">
      <PartyRoom cfg={NOICHU} Board={NCBoard} />
    </RoomProvider>
  );
}
