import DongSonDrum from "@/components/ui/DongSonDrum";
import Header from "./Header";

/**
 * Khung trang có header.
 * - variant "app" (chat, cài đặt, góp ý): giao diện hiện đại, sáng / tối theo hệ điều hành.
 * - variant "game" (mặc định, các trang game): giữ nền tối cũ; header ép tông tối cho khớp.
 */
export default function MainLayout({
  children,
  variant = "game",
}: {
  children: React.ReactNode;
  variant?: "app" | "game";
}) {
  if (variant === "app") {
    return (
      <div className="app-scheme flex h-dvh flex-col overflow-hidden bg-aurora text-fg">
        <Header />
        <main className="relative min-h-0 flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-[#0d0f1e] text-white">
      {/* Nền: ánh đỏ son & vàng kim + mặt trống đồng mờ */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-[#c81d25]/20 blur-[120px]" />
        <div className="absolute -bottom-48 -right-32 h-[520px] w-[520px] rounded-full bg-[#f4b942]/10 blur-[140px]" />
        <DongSonDrum className="absolute -right-40 top-1/2 h-[720px] w-[720px] -translate-y-1/2 text-[#f4b942]/[0.035]" />
      </div>

      <div className="theme-dark relative z-40">
        <Header />
      </div>

      <main className="relative min-h-0 flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
