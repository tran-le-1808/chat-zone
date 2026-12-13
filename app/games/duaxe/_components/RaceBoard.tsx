"use client";

/** ĐUA ONLINE: nối thế giới đua với phòng (gửi / nhận vị trí, vật phẩm, về đích; đổi người chạy hộ xe máy) */
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import MSVoiceControls from "../../masoi/_components/online/MSVoice";
import { useRoom } from "../../monopoly/_context/RoomContext";
import type { PartyGameConfig } from "../../_shared/party/config";
import { useAct, usePartyFx, usePartyState } from "../../_shared/party/hooks";
import { Results } from "../../_shared/party/Results";
import { partyFont } from "../../_shared/party/theme";
import { SoundToggle } from "../../_shared/party/ui";
import type { TrackId } from "../_lib/tracks";
import { RaceWorld, type NetEvent, type PosTuple } from "../_lib/world";
import { skillFactor } from "./config";
import RaceView from "./RaceView";

interface RCKartView {
  id: string;
  name: string;
  bot: boolean;
  owner: string;
  color: number;
  left: boolean;
  finish: number | null;
}
export interface RCView {
  phase: "countdown" | "race" | "over";
  startAt: number;
  endAt: number;
  firstFinishAt: number | null;
  settings: { track: TrackId; laps: number; bots: boolean; skill: string; items: boolean };
  seed: number;
  simHost: string;
  spectator: boolean;
  karts: RCKartView[];
  order: string[];
}

type Act = ReturnType<typeof useAct>;

/** đồng hồ chung có thể lệch dần: cập nhật độ lệch mới nhất */
function syncClock(world: RaceWorld, offset: number) {
  world.offset = offset;
}

/** xe nào máy này mô phỏng: xe mình + xe máy nếu mình đang chạy hộ */
function localIds(v: RCView, me: string | null) {
  if (!me || v.spectator) return [];
  return v.karts.filter((k) => k.id === me || (k.bot && v.simHost === me)).map((k) => k.id);
}

export default function RaceBoard({ cfg }: { cfg: PartyGameConfig }) {
  const { myUserId } = useRoom();
  const { view: v, offset } = usePartyState<RCView>();
  const act = useAct();
  if (!v)
    return (
      <div className={`${partyFont.className} flex min-h-dvh items-center justify-center text-white`} style={{ background: cfg.theme.bg }}>
        Đang vào vạch xuất phát…
      </div>
    );
  return <OnlineRace key={v.seed} cfg={cfg} v={v} offset={offset} me={myUserId} act={act} />;
}

function OnlineRace({ cfg, v, offset, me, act }: { cfg: PartyGameConfig; v: RCView; offset: number; me: string | null; act: Act }) {
  const { leaveRoom } = useRoom();
  const [world] = useState(
    () =>
      new RaceWorld({
        track: v.settings.track,
        laps: v.settings.laps,
        items: v.settings.items,
        seed: v.seed,
        karts: v.karts.map((k) => ({ id: k.id, name: k.name, color: k.color, bot: k.bot, skill: k.bot ? skillFactor(v.settings.skill) : 1 })),
        myId: me && !v.spectator ? me : "",
        startAt: v.startAt,
        offset,
        local: localIds(v, me),
        net: {
          sendPos: (t: number, list: PosTuple[]) => void act("pos", { t, k: list }, { silent: true }),
          sendEv: (ev: NetEvent) => void act("ev", ev, { silent: true }),
          sendFinish: (id: string) => void act("finish", { id }, { silent: true }),
        },
      }),
  );

  // đồng hồ chung & người chạy hộ xe máy có thể đổi giữa chừng
  useEffect(() => syncClock(world, offset), [world, offset]);
  const localKey = localIds(v, me).join(",");
  useEffect(() => {
    world.setLocal(localKey ? localKey.split(",") : []);
  }, [world, localKey]);

  usePartyFx<{ pos?: PosTuple[]; ev?: NetEvent }>((_, d) => {
    if (d.pos) world.onRemotePos(d.pos);
    if (d.ev) world.onRemoteEv(d.ev);
  });

  const leave = async () => {
    if (v.phase !== "over" && !(await confirmDialog({ title: "Rời cuộc đua?", message: "Xe của bạn sẽ bị loại khỏi cuộc đua này.", confirmText: "Rời", cancelText: "Ở lại", tone: "danger" }))) return;
    void leaveRoom();
  };

  const rows = v.order.map((id, i) => {
    const k = v.karts.find((x) => x.id === id)!;
    return { userId: id, name: k.bot ? `${k.name} 🤖` : k.name, seat: k.color, value: k.finish !== null ? `${k.finish.toFixed(2)}s` : "chưa về", note: i === 0 ? "Về nhất" : k.left ? "đã rời" : undefined, highlight: i === 0 };
  });

  return (
    <div className={`${partyFont.className} fixed inset-0 z-40 bg-black text-white`}>
      <RaceView
        world={world}
        topLeft={
          <span className="pointer-events-auto flex gap-1.5">
            <button type="button" onClick={() => void leave()} aria-label="Rời cuộc đua" className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-black/40 backdrop-blur">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <SoundToggle />
            <MSVoiceControls />
          </span>
        }
        overlay={
          <>
            {v.spectator && v.phase !== "over" && <p className="pointer-events-none absolute inset-x-0 top-20 text-center text-sm font-bold text-white/80">Bạn vào giữa cuộc đua — đang xem xe dẫn đầu</p>}
            {v.phase === "race" && v.firstFinishAt !== null && (
              <p className="pointer-events-none absolute inset-x-0 bottom-24 text-center text-sm font-bold text-[#ffd166] drop-shadow">Đã có người về đích — còn khoảng 30 giây để chốt kết quả!</p>
            )}
            {v.phase === "over" && (
              <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm">
                <Results cfg={cfg} title={rows[0] ? `${rows[0].name} về nhất!` : "Hết cuộc đua"} subtitle="Thời gian tính theo đồng hồ máy chủ" rows={rows} />
              </div>
            )}
          </>
        }
      />
    </div>
  );
}
