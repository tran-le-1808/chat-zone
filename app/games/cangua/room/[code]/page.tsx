"use client";

import { useParams } from "next/navigation";
import { RoomProvider } from "../../../monopoly/_context/RoomContext";
import CaNguaRoomScreen from "../../_components/online/CaNguaRoomScreen";

export default function CaNguaRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  return (
    <RoomProvider code={code} game="cangua">
      <CaNguaRoomScreen />
    </RoomProvider>
  );
}
