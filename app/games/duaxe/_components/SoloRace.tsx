"use client";

/** ĐUA VỚI MÁY: 1 người + 3 xe máy, chạy hoàn toàn trên trình duyệt */
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Flag, RotateCcw } from "lucide-react";
import { partySound } from "../../_shared/party/sound";
import { glass, partyDisplay, partyFont, THEMES } from "../../_shared/party/theme";
import { SoundToggle } from "../../_shared/party/ui";
import { TRACKS, TRACK_IDS, type TrackId } from "../_lib/tracks";
import { RaceWorld } from "../_lib/world";
import { KART_COLORS } from "./colors";
import { RC_LAPS, RC_SKILLS, SKILL_FACTOR, SKILL_LABEL, type RCSkill } from "./config";
import RaceView from "./RaceView";

const BOT_NAMES = ["Xe Kẹo Dẻo", "Xe Bút Chì", "Xe Hạt Dưa", "Xe Cục Tẩy", "Xe Nút Áo", "Xe Kẹp Giấy"];
const theme = THEMES.duaxe;

export interface SoloOpts {
  track: TrackId;
  laps: number;
  skill: RCSkill;
}

export function parseSolo(p: URLSearchParams): SoloOpts {
  const track = TRACK_IDS.includes(p.get("track") as TrackId) ? (p.get("track") as TrackId) : "ban";
  const laps = RC_LAPS.includes(Number(p.get("laps")) as (typeof RC_LAPS)[number]) ? Number(p.get("laps")) : 3;
  const skill = RC_SKILLS.includes(p.get("skill") as RCSkill) ? (p.get("skill") as RCSkill) : "vua";
  return { track, laps, skill };
}

function makeWorld(o: SoloOpts, seed: number, now: number) {
  const slot = seed % 4;
  const karts = Array.from({ length: 4 }, (_, i) =>
    i === slot ? { id: "me", name: "Bạn", color: 0, bot: false } : { id: `bot${i}`, name: BOT_NAMES[(seed + i) % BOT_NAMES.length], color: i === 0 ? slot : i, bot: true, skill: SKILL_FACTOR[o.skill] * (0.97 + ((seed >> i) % 7) / 100) },
  );
  return new RaceWorld({ track: o.track, laps: o.laps, items: true, seed, karts, myId: "me", startAt: now + 3800, local: karts.map((k) => k.id) });
}

export default function SoloRace({ opts }: { opts: SoloOpts }) {
  const [world, setWorld] = useState<RaceWorld | null>(null);
  const [done, setDone] = useState<{ id: string; name: string; color: number; time: number | null }[] | null>(null);

  const start = () => {
    partySound.unlock();
    const now = Date.now();
    setDone(null);
    setWorld(makeWorld(opts, Math.floor(now % 100000), now));
  };

  // về đích xong: chờ xe máy về (tối đa 12 giây) rồi hiện bảng kết quả
  useEffect(() => {
    if (!world || done) return;
    let since = 0;
    const iv = setInterval(() => {
      const me = world.me();
      if (!me || me.finish === null) return;
      since += 0.25;
      const all = world.race.karts.every((k) => k.finish !== null);
      if (all || since >= 12) {
        setDone(world.standings().map((k) => ({ id: k.id, name: k.name, color: k.color, time: k.finish })));
      }
    }, 250);
    return () => clearInterval(iv);
  }, [world, done]);

  const t = TRACKS[opts.track];
  if (!world)
    return (
      <div className={`${partyFont.className} flex min-h-dvh items-center justify-center p-4 text-white`} style={{ background: theme.bg }}>
        <div className={`${glass} w-full max-w-md space-y-4 p-6 text-center`}>
          <span className="text-6xl" aria-hidden>
            {t.emoji}
          </span>
          <h1 className={`${partyDisplay.className} text-4xl`}>{t.name}</h1>
          <p className="text-sm text-white/70">{t.desc}</p>
          <p className="text-sm font-bold text-white/80">
            {opts.laps} vòng · 3 xe máy {SKILL_LABEL[opts.skill].toLowerCase()}
          </p>
          <button type="button" onClick={start} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-lg font-extrabold transition hover:brightness-110" style={{ background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`, color: theme.onAccent }}>
            <Flag className="h-5 w-5" /> Bắt đầu
          </button>
          <Link href="/games/duaxe" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-white/60 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Về sảnh
          </Link>
        </div>
      </div>
    );

  return (
    <div className={`${partyFont.className} fixed inset-0 z-40 bg-black`}>
      <RaceView
        key={world.startAt}
        world={world}
        topLeft={
          <span className="pointer-events-auto flex gap-1.5">
            <Link href="/games/duaxe" aria-label="Về sảnh" className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-black/40 backdrop-blur">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <SoundToggle />
          </span>
        }
        overlay={
          done && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
              <div className={`${glass} w-full max-w-md space-y-4 bg-[#141428]/90 p-6 text-center text-white`}>
                <h2 className={`${partyDisplay.className} text-4xl`} style={{ color: theme.accent2 }}>
                  {done[0]?.id === "me" ? "🏆 Bạn về nhất!" : `Bạn về thứ ${done.findIndex((d) => d.id === "me") + 1}`}
                </h2>
                <ol className="space-y-1.5 text-left">
                  {done.map((d, i) => (
                    <li key={d.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${d.id === "me" ? "bg-white/15" : "bg-white/[0.05]"}`}>
                      <span className="w-6 text-center font-black">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
                      <span className="h-3 w-3 rounded-full" style={{ background: KART_COLORS[d.color % KART_COLORS.length] }} />
                      <span className="flex-1 font-bold">{d.name}</span>
                      <span className="font-mono text-sm tabular-nums text-white/80">{d.time !== null ? `${d.time.toFixed(2)}s` : "chưa về"}</span>
                    </li>
                  ))}
                </ol>
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={start} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-extrabold" style={{ background: theme.accent, color: theme.onAccent }}>
                    <RotateCcw className="h-4 w-4" /> Đua lại
                  </button>
                  <Link href="/games/duaxe" className="inline-flex min-h-11 items-center rounded-xl bg-white/10 px-5 font-bold hover:bg-white/20">
                    Chọn đường khác
                  </Link>
                </div>
              </div>
            </div>
          )
        }
      />
    </div>
  );
}
