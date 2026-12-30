"use client";

import { logout } from "@/redux/features/authSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Gamepad2,
  LogOut,
  MessageSquarePlus,
  MessagesSquare,
} from "lucide-react";
import { displayEmail } from "@/lib/guest";
import UserAvatar from "@/components/ui/UserAvatar";

const NAV_ITEMS = [
  { name: "Trò chuyện", href: "/", icon: MessagesSquare },
  { name: "Trò chơi", href: "/games", icon: Gamepad2 },
  { name: "Góp ý", href: "/feedback", icon: MessageSquarePlus },
];

/** Logo Chat Zone: ô vuông bo tròn màu chính + icon */
export function AppLogo({ size = 32 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-[10px] bg-brand text-on-primary shadow-brand"
      style={{ width: size, height: size }}
    >
      <MessagesSquare
        style={{ width: size * 0.55, height: size * 0.55 }}
        strokeWidth={2.2}
      />
    </span>
  );
}

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);

  const handleLogout = () => {
    dispatch(logout());
    router.push("/login");
  };

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="relative z-40 shrink-0 border-b border-line/60 bg-surface/70 text-fg backdrop-blur-xl backdrop-saturate-150">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-5">
        {/* LOGO */}
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-xl"
          aria-label="Chat Zone — trang chính"
        >
          <AppLogo />
          <span className="whitespace-nowrap text-[17px] font-bold tracking-tight max-[359px]:sr-only">
            Chat Zone
          </span>
        </Link>

        {/* ĐIỀU HƯỚNG */}
        <nav className="flex items-center gap-0.5 rounded-xl border border-line/60 bg-surface-2/70 p-1">
          {NAV_ITEMS.map(({ name, href, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-label={name}
                aria-current={active ? "page" : undefined}
                className={`flex h-8 items-center gap-2 rounded-lg px-2.5 text-sm font-medium transition duration-200 active:scale-95 sm:px-3.5 ${
                  active
                    ? "bg-surface text-fg shadow-soft"
                    : "text-fg-muted hover:bg-surface/60 hover:text-fg"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-primary" : ""}`}
                  aria-hidden
                />
                <span className="hidden sm:inline">{name}</span>
              </Link>
            );
          })}
        </nav>

        {/* TÀI KHOẢN */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            href="/settings"
            className="flex items-center gap-2.5 rounded-xl p-1 transition-colors hover:bg-surface-2 lg:pr-3"
            title="Cài đặt tài khoản"
            aria-label="Cài đặt tài khoản"
          >
            <UserAvatar
              name={user?.name}
              src={user?.avatar}
              size={32}
              ringClassName="border-surface"
            />
            <div className="hidden text-left lg:block">
              <p className="max-w-40 truncate text-sm font-semibold leading-tight">
                {user?.name || "Khách"}
              </p>
              <p className="max-w-40 truncate text-xs text-fg-subtle">
                {displayEmail(user?.email)}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Đăng xuất"
            title="Đăng xuất"
            className="flex h-9 items-center gap-2 rounded-xl px-2.5 text-sm font-medium text-fg-muted transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            <span className="hidden md:inline">Đăng xuất</span>
          </button>
        </div>
      </div>
    </header>
  );
}
