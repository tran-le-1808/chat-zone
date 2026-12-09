"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, Play, Trophy } from "lucide-react";
import { ui } from "@/components/ui/styles";
import { LEVELS } from "../_lib/levels";
import { parseProgress, readProgressRaw } from "../_lib/progress";
import { dkSound } from "../_lib/sound";
import { KeysHelp } from "./DKGame";

const THEME_BG: Record<string, string> = {
  jungle: "from-[#1f5a3a] via-[#3f7d3a] to-[#c98a3a]",
  city: "from-[#2c2440] via-[#4a3d6e] to-[#e0866a]",
  fortress: "from-[#3d4a5c] via-[#6f7f96] to-[#d6dde6]",
};
const THEME_ICON: Record<string, string> = {
  jungle: "🌴",
  city: "🏚️",
  fortress: "🏔️",
};

/** Sảnh: chọn màn (mở dần), điểm cao, cách chơi */
export default function DKLobby({
  onStart,
}: {
  onStart: (level: number) => void;
}) {
  // tiến độ lưu trên máy (server render: mặc định màn 1)
  const raw = useSyncExternalStore(
    () => () => {},
    readProgressRaw,
    () => "",
  );
  const prog = parseProgress(raw);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 text-white">
      <Link
        href="/games"
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Khu vực trò chơi
      </Link>

      <div className={`${ui.card} mt-3 overflow-hidden`}>
        <div className="relative bg-linear-to-br from-[#5a1d12] via-[#a3261e] to-[#e8772e] px-5 py-6 sm:px-8">
          <div className="text-xs font-bold uppercase tracking-[0.25em] text-[#ffd166]/90">
            Bắn súng chạy ngang
          </div>
          <h1 className="mt-1 text-3xl font-black sm:text-4xl">
            <span className={ui.goldText}>Đột Kích Sấm Sét</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm text-white/85">
            Chạy, nhảy, bắn 8 hướng, ném lựu đạn, lái xe tăng nhỏ và giải cứu
            dân làng bị trói qua 3 màn — mỗi màn một trùm khổng lồ đang chờ.
          </p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-black/25 px-3 py-1.5 text-sm">
            <Trophy className="h-4 w-4 text-[#ffd166]" /> Điểm cao nhất:{" "}
            <b className="tabular-nums">{prog.best.toLocaleString("vi-VN")}</b>
          </div>
          <div
            className="pointer-events-none absolute -right-2 bottom-0 text-[88px] leading-none opacity-90 sm:right-6"
            aria-hidden
          >
            🪖
          </div>
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-3 sm:p-5">
          {LEVELS.map((lv) => {
            const open = lv.id <= prog.unlocked;
            return (
              <button
                key={lv.id}
                type="button"
                disabled={!open}
                onClick={() => {
                  dkSound.unlock();
                  onStart(lv.id);
                }}
                className="group overflow-hidden rounded-2xl text-left ring-1 ring-white/10 transition enabled:hover:-translate-y-0.5 enabled:hover:ring-[#f4b942]/60 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <div
                  className={`relative h-24 bg-linear-to-br ${THEME_BG[lv.theme]}`}
                >
                  <span className="absolute left-3 top-2 rounded-lg bg-black/35 px-2 py-0.5 text-xs font-bold">
                    Màn {lv.id + 1}
                  </span>
                  <span
                    className="absolute bottom-1 right-3 text-5xl drop-shadow"
                    aria-hidden
                  >
                    {THEME_ICON[lv.theme]}
                  </span>
                  {!open && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/45">
                      <Lock className="h-7 w-7" />
                    </span>
                  )}
                </div>
                <div className="bg-white/[0.04] p-3">
                  <div className="font-black">{lv.name}</div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    Trùm: {lv.bossName}
                  </div>
                  <div className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-[#ffd166]">
                    {open ? (
                      <>
                        <Play className="h-4 w-4" /> Vào trận
                      </>
                    ) : (
                      "Qua màn trước để mở"
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 border-t border-white/10 p-4 text-sm sm:grid-cols-2 sm:p-5">
          <div>
            <h2 className="mb-2 font-black text-[#ffd166]">Cách chơi</h2>
            <ul className="space-y-1.5 text-slate-300">
              <li>
                ❤️ Mỗi mạng có 3 tim, tổng 3 mạng. Trúng đòn thì nhấp nháy bất
                tử một chút.
              </li>
              <li>
                🔪 Đứng sát lính địch mà bấm bắn thì chém dao (mạnh hơn, không
                tốn đạn).
              </li>
              <li>
                🧑‍🌾 Chạm hoặc bắn đứt dây cứu dân làng: mỗi người tặng một món
                đồ.
              </li>
              <li>
                📦 Hộp đồ: <b>M</b> súng máy · <b>C</b> súng chùm · <b>L</b>{" "}
                laser · <b>R</b> rocket · <b>G</b> lựu đạn · ♥ máu.
              </li>
              <li>
                🛻 Nhảy lên hoặc ngồi cạnh xe tăng xanh để lái: súng máy xoay 8
                hướng + pháo chính.
              </li>
            </ul>
          </div>
          <div>
            <h2 className="mb-2 font-black text-[#ffd166]">Điều khiển</h2>
            <KeysHelp />
            <p className="mt-2 text-xs text-slate-400">
              Điện thoại: xoay ngang, cần điều khiển bên trái, nút Bắn / Nhảy /
              💣 bên phải.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
