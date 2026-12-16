"use client";

import { useParams } from "next/navigation";
import { RoomProvider } from "../../../monopoly/_context/RoomContext";
import PartyRoom from "../../../_shared/party/PartyRoom";
import { DUOIHINH } from "../../_components/config";
import DHBoard from "../../_components/DHBoard";

export default function DuoiHinhRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  return (
    <RoomProvider code={code} game="duoihinh">
      <PartyRoom cfg={DUOIHINH} Board={DHBoard} />
    </RoomProvider>
  );
}
