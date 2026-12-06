import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { AppLogo } from "@/components/layout/Header";
import { kit } from "@/components/ui/kit";

export default function NotFound() {
  return (
    <div className="app-scheme flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-10 text-fg">
      <div className="w-full max-w-md animate-fade-up text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-accent">
          <Compass className="h-7 w-7" aria-hidden />
        </span>
        <p className="mt-6 text-sm font-semibold text-accent">Lỗi 404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Không tìm thấy trang
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-fg-muted">
          Trang bạn tìm có thể đã bị chuyển đi, xoá hoặc đường dẫn chưa đúng.
        </p>

        <Link href="/" className={`${kit.btnPrimary} mt-8`}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> Về trang chính
        </Link>
      </div>

      <div className="mt-16 flex items-center gap-2 text-xs text-fg-subtle">
        <AppLogo size={20} /> Chat Zone © 2026
      </div>
    </div>
  );
}
