/**
 * Kiểu dáng HUD trên bàn cờ: thẻ trắng phẳng, bóng mềm, chữ đậm tối.
 * Không dùng backdrop-blur (trên iOS phải tính lại mỗi khung vì bàn cờ 3D phía sau luôn đổi).
 */
export const hud = {
  /** Mặt thẻ trắng nổi trên bàn cờ */
  panel:
    "bg-[#f4e8cc]/95 text-[#2b2118] shadow-[0_8px_24px_-10px_rgba(40,28,8,0.45),0_0_0_1px_rgba(138,98,36,0.35)]",
  /** Nút biểu tượng trong thanh công cụ (vùng chạm ≥ 40px) */
  btn: "relative flex h-10 w-10 items-center justify-center rounded-xl text-[#5a4a34] transition-colors hover:bg-[#8a6224]/[0.1] hover:text-[#2b2118] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a6224] md:h-11 md:w-11 [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10",
  /** Nút đang bật */
  btnOn: "bg-[#5a3a1a] text-[#fff3d6] hover:bg-[#6b4520] hover:text-white",
  /** Chấm đếm (tin chưa đọc, số người trong voice) */
  badge:
    "absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-[#f4e8cc]",
} as const;
