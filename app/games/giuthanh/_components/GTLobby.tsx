"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Swords } from "lucide-react";
import { ui } from "@/components/ui/styles";
import { ERAS } from "../_lib/data";
import { GT_LEVELS, type GTLevel } from "../_lib/bot";
import type { GTSetup } from "./GTGame";
import { gtSound } from "../_lib/sound";
import GTOnline from "./GTOnline";

const LEVEL_INFO: Record<GTLevel, string> = {
  easy: "Máy chậm tay, thu nhập ít hơn bạn",
  normal: "Ngang sức ngang tài",
  hard: "Máy lanh lợi, quân lương dồi dào hơn",
  expert: "Đánh trống tổng tấn công, biết khắc chế; vàng gấp rưỡi",
  master: "Binh khí rèn sẵn, vàng gấp đôi — chỉ dành cho tướng giỏi",
};

const RULES: [string, string][] = [
  [
    "🪖",
    "Bấm luyện quân — quân tự tiến lên và giao chiến. Mỗi thời đại có lính cận chiến, lính tầm xa và quân hạng nặng.",
  ],
  [
    "💰",
    "Vàng chảy về đều đặn; hạ quân địch được thêm vàng và ⭐ uy danh. Ruộng lúa 🌾 tăng thu nhập.",
  ],
  [
    "🏯",
    "Đủ uy danh thì lên thời đại mới: Văn Lang → Đại Việt → Hoả Khí → Cơ Khí → Tinh Tú, thành vững hơn, quân mạnh hơn.",
  ],
  [
    "🗼",
    "Tháp canh có 3 loại mỗi thời đại: cân bằng, bắn nhanh, hạng nặng (nổ lan). Lúc đầu có 1 ô tháp, bỏ vàng dựng giàn để mở tới 4 ô.",
  ],
  [
    "🌋",
    "Tuyệt kỹ thời đại: trút mưa đá, tên lửa, đạn pháo, sấm sét hay cầu plasma xuống khắp chiến tuyến, quét sạch lính nhẹ của địch. Hồi 75 giây.",
  ],
  [
    "🥁",
    "Trống trận: quân ta hăng hơn 30%, chạy nhanh hơn trong 8 giây. Hồi 45 giây.",
  ],
  [
    "⚒️",
    "Rèn binh khí: quân luyện sau đó trâu hơn và đánh đau hơn — tiêu vàng khi sân đã kín quân.",
  ],
  [
    "🔥",
    "Khí thế: quân càng tiến sâu về phía thành địch đánh càng đau. Quân địch vây sát cổng thì quân mình không ra khỏi thành được.",
  ],
  [
    "⏳",
    "Trận tối đa 20 phút. Từ phút 8 là Quyết chiến: đánh vào thành đau dần lên. Hết giờ, thành còn nhiều máu hơn thắng.",
  ],
];

export default function GTLobby({
  onStart,
}: {
  onStart: (s: GTSetup) => void;
}) {
  const [level, setLevel] = useState<GTLevel>("normal");
  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-5 sm:px-6 sm:py-8">
      <Link
        href="/games"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Trò chơi
      </Link>
      <div className={`${ui.card} overflow-hidden`}>
        <div className="relative bg-linear-to-br from-[#7f1118] via-[#a3261e] to-[#e8772e] px-5 py-6 sm:px-8">
          <div className="absolute right-4 top-3 text-6xl opacity-80 sm:text-7xl">
            🏯
          </div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">
            Giữ Thành Ngàn Năm
          </h1>
          <p className="mt-1 max-w-md text-sm text-white/85">
            Dẫn quân qua năm thời đại, giữ vững thành mình và đánh sập thành
            địch trên chiến tuyến.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
            {ERAS.map((e, i) => (
              <span
                key={e.name}
                className="rounded-full bg-black/25 px-2 py-0.5"
              >
                {i + 1}. {e.name}
              </span>
            ))}
          </div>
        </div>
        <div className="p-5 sm:p-8">
          <h2 className="text-sm font-bold text-slate-300">🤖 Đấu với máy</h2>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(Object.keys(GT_LEVELS) as GTLevel[]).map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLevel(lv)}
                aria-pressed={level === lv}
                className={`rounded-2xl border p-3 text-left transition ${level === lv ? "border-[#f4b942] bg-[#f4b942]/15" : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"}`}
              >
                <div className="font-extrabold">Máy {GT_LEVELS[lv]}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-slate-400">
                  {LEVEL_INFO[lv]}
                </div>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              // mở khoá âm thanh ngay trong thao tác bấm (iOS chỉ cho phát sau khi chạm)
              gtSound.unlock();
              onStart({ level });
            }}
            className={`${ui.btnPrimary} mt-5 w-full text-lg`}
          >
            <Swords className="h-5 w-5" /> Vào trận
          </button>
          <p className="mt-2 text-center text-xs text-slate-500">
            Chơi ngang màn hình trên điện thoại sẽ dễ nhìn hơn.
          </p>

          <h2 className="mt-6 flex items-center gap-1.5 text-sm font-bold text-slate-300">
            ⚔️ Đấu với người
            <span className="font-normal text-slate-500">
              — hai người, mỗi người giữ một thành
            </span>
          </h2>
          <GTOnline onStart={onStart} />

          <h2 className="mt-6 text-sm font-bold text-slate-300">Cách chơi</h2>
          <ul className="mt-2 space-y-2">
            {RULES.map(([icon, text]) => (
              <li key={icon} className="flex gap-2.5 text-sm text-slate-300">
                <span className="text-lg leading-tight">{icon}</span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-slate-500">
            Phím tắt: <b>1 2 3</b> luyện quân · <b>Q</b> trống trận · <b>W</b>{" "}
            tuyệt kỹ · <b>E</b> lên thời đại · <b>F</b> rèn · <b>R</b> ruộng ·{" "}
            <b>← →</b> / kéo chuột để xem chiến trường · <b>Space</b> tạm dừng.
          </p>
        </div>
      </div>
    </div>
  );
}
