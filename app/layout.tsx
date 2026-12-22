import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ReduxProvider from "@/redux/provider";
import { Toaster } from "sonner";
import { ConfirmHost } from "@/components/ui/ConfirmDialog";
import MainLayout from "@/components/layout/MainLayout";
import AuthInitializer from "@/components/providers/AuthInitializer";
import SocketProvider from "@/components/providers/SocketProvider";
import CallProvider from "@/components/call/CallProvider";
import { beVietnam } from "@/lib/fonts";
import ServiceWorkerRegister from "@/components/providers/ServiceWorkerRegister";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// viewport-fit=cover: canvas bàn cờ tràn viền (tai thỏ); HUD tự tránh bằng env(safe-area-inset-*)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2563eb",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Trò chuyện & chơi game cùng bạn bè`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "chat online",
    "game online",
    "chơi game cùng bạn bè",
    "cờ tướng online",
    "tiến lên miền nam",
    "bida online",
    "cờ tỷ phú",
    "ma sói online",
  ],
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: SITE_NAME,
    url: SITE_URL,
    title: `${SITE_NAME} — Trò chuyện & chơi game cùng bạn bè`,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — Trò chuyện & chơi game cùng bạn bè`,
    description: SITE_DESCRIPTION,
  },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        className={`${beVietnam.className} flex min-h-full flex-col bg-[#0d0f1e]`}
      >
        <ReduxProvider>
          <SocketProvider>
            <AuthInitializer />
            <CallProvider>{children}</CallProvider>
          </SocketProvider>
        </ReduxProvider>
        <Toaster position="top-right" richColors closeButton theme="system" />
        <ConfirmHost />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
