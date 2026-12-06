/**
 * Kiểu dáng HUD trên bàn cờ: thẻ trắng phẳng, bóng mềm, chữ đậm tối.
 * Không dùng backdrop-blur (trên iOS phải tính lại mỗi khung vì bàn cờ 3D phía sau luôn đổi).
 */
export const hud = {
  /** Mặt thẻ trắng nổi trên bàn cờ */
  panel:
    "bg-white/95 text-slate-800 shadow-[0_8px_24px_-10px_rgba(40,28,8,0.45),0_0_0_1px_rgba(40,28,8,0.07)]",
  /** Nút biểu tượng trong thanh công cụ (vùng chạm ≥ 40px) */
  btn: "relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-900/[0.06] hover:text-slate-900 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 md:h-11 md:w-11 [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10",
  /** Nút đang bật */
  btnOn: "bg-slate-900 text-white hover:bg-slate-800 hover:text-white",
  /** Chấm đếm (tin chưa đọc, số người trong voice) */
  badge:
    "absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white",
} as const;
