"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SoloRace, { parseSolo } from "../_components/SoloRace";

function Solo() {
  const params = useSearchParams();
  const opts = parseSolo(new URLSearchParams(params.toString()));
  return <SoloRace key={`${opts.track}-${opts.laps}-${opts.skill}`} opts={opts} />;
}

/** Đua với máy: /games/duaxe/solo?track=ban&laps=3&skill=vua */
export default function DuaXeSoloPage() {
  return (
    <Suspense fallback={null}>
      <Solo />
    </Suspense>
  );
}
