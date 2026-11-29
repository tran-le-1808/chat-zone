"use client";

import { useParams } from "next/navigation";
import { RoomProvider } from "../../../monopoly/_context/RoomContext";
import LotoRoomScreen from "../../_components/online/LotoRoomScreen";

export default function LotoRoomPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? "").toUpperCase();
  return (
    <RoomProvider code={code} game="loto">
      <LotoRoomScreen />
    </RoomProvider>
  );
}
