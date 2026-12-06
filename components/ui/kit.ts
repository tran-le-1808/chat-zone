/**
 * Kiểu dáng giao diện hiện đại (sáng / tối theo hệ điều hành) cho phần chat, tài khoản, góp ý.
 * Màu lấy từ token trong app/globals.css (bg-surface, text-fg, bg-primary…).
 * Phần game vẫn dùng `ui` trong ./styles.
 */
export const kit = {
  /** Thẻ / khối nội dung */
  card: "rounded-2xl border border-line/70 bg-surface shadow-soft",
  /** Nút chính */
  btnPrimary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-on-primary shadow-brand transition duration-200 hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface-3 disabled:text-fg-subtle disabled:shadow-none disabled:hover:brightness-100 disabled:active:scale-100",
  /** Nút phụ: viền mảnh */
  btnSecondary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-fg shadow-[0_1px_2px_rgb(16_24_40/0.05)] transition duration-200 hover:bg-surface-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60",
  /** Nút trong suốt */
  btnGhost:
    "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-fg-muted transition duration-200 hover:bg-surface-2 hover:text-fg active:scale-[0.98]",
  /** Nút nguy hiểm (thu hồi, xoá…) */
  btnDanger:
    "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-danger-solid px-5 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgb(220_38_38/0.55)] transition duration-200 hover:brightness-110 active:scale-[0.98]",
  /** Nút chỉ có icon (40×40) */
  iconBtn:
    "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-fg-muted transition duration-200 hover:bg-surface-2 hover:text-fg active:scale-95",
  /** Khung ô nhập (bọc icon + input) */
  field:
    "flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 shadow-[0_1px_2px_rgb(16_24_40/0.04)] transition duration-200 hover:border-fg-subtle/40 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15",
  /** Ô nhập đứng riêng (không icon) */
  input:
    "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-fg outline-none transition placeholder:text-fg-subtle focus:border-primary focus:ring-4 focus:ring-primary/15",
  /** Nhãn ô nhập */
  label: "mb-1.5 block text-sm font-medium text-fg",
  /** Tiêu đề nhỏ của mục */
  sectionTitle: "text-xs font-semibold uppercase tracking-wide text-fg-subtle",
  /** Lớp phủ modal */
  overlay:
    "fixed inset-0 z-50 flex animate-overlay-in items-end justify-center bg-overlay backdrop-blur-sm sm:items-center sm:p-4",
  /** Hộp modal (bottom sheet trên điện thoại) */
  dialog:
    "flex w-full max-w-lg animate-dialog-in flex-col overflow-hidden rounded-t-3xl border border-line/70 bg-surface text-fg shadow-pop sm:rounded-3xl",
} as const;
