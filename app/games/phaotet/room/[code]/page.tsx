"use client";

import { useParams } from "next/navigation";
import { RoomProvider } from "../../../monopoly/_context/RoomContext";
import PhaoTetRoomScreen from "../../_components/online/PhaoTetRoomScreen";

export default function PhaoTetRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  return (
    <RoomProvider code={code} game="phaotet">
      <PhaoTetRoomScreen />
    </RoomProvider>
  );
}
