import { Bot, Gamepad2, MessagesSquare, Mic } from "lucide-react";
import { AppLogo } from "@/components/layout/Header";

const FEATURES = [
  { icon: MessagesSquare, text: "Nhắn tin & gửi ảnh thời gian thực" },
  { icon: Bot, text: "Trò chuyện cùng trợ lý Gemini AI" },
  { icon: Gamepad2, text: "Cờ Tỷ Phú, Bida và nhiều trò chơi online" },
  { icon: Mic, text: "Voice chat ngay trong phòng chơi" },
];

/** Logo Chat Zone (giữ tên cũ cho các trang đang dùng) */
export function BrandLogo({ size = 40 }: { size?: number }) {
  return <AppLogo size={size} />;
}

/** Khối giới thiệu (cột trái trang đăng nhập / đăng ký, ẩn trên điện thoại) */
export default function BrandPanel({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="relative hidden w-[46%] flex-col justify-between gap-8 overflow-hidden bg-brand p-10 text-white md:flex">
      {/* Quầng sáng + lưới mờ */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(rgb(255_255_255/0.2)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255/0.2)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]"
      />

      <div className="relative flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white/15 ring-1 ring-white/25 backdrop-blur">
          <MessagesSquare className="h-5 w-5" strokeWidth={2.2} aria-hidden />
        </span>
        <span className="text-lg font-bold tracking-tight">Chat Zone</span>
      </div>

      <div className="relative">
        <h1 className="text-[32px] font-bold leading-[1.15] tracking-tight text-balance">
          {title}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-white/85">
          {subtitle}
        </p>

        {/* Xem trước cuộc trò chuyện (trang trí) */}
        <div aria-hidden className="mt-8 space-y-2.5">
          <div className="flex items-end gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/25 text-xs font-semibold">
              M
            </span>
            <p className="max-w-[75%] rounded-2xl rounded-bl-md bg-white/95 px-3.5 py-2 text-sm text-[#0f172a] shadow-lg shadow-black/10">
              Tối nay làm ván Cờ Tỷ Phú không? 🎲
            </p>
          </div>
          <div className="flex justify-end">
            <p className="max-w-[75%] rounded-2xl rounded-br-md bg-white/20 px-3.5 py-2 text-sm ring-1 ring-white/25 backdrop-blur">
              Ok luôn, 8h nhé!
            </p>
          </div>
        </div>
      </div>

      <ul className="relative grid grid-cols-2 gap-x-4 gap-y-3">
        {FEATURES.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2.5 text-[13px] leading-snug text-white/90">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
              <Icon className="h-3.5 w-3.5" aria-hidden />
            </span>
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}
