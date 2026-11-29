"use client";

import { useParams } from "next/navigation";
import { RoomProvider } from "../../../monopoly/_context/RoomContext";
import PokerRoomScreen from "../../_components/online/PokerRoomScreen";

export default function PokerRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  return (
    <RoomProvider code={code} game="poker">
      <PokerRoomScreen />
    </RoomProvider>
  );
}
