import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tắt chấm chỉ báo "N" của Next.js (không để lọt vào giao diện chơi)
  devIndicators: false,
  async headers() {
    return [
      {
        // Service worker luôn lấy bản mới nhất, không bị CDN cache
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "http",

        hostname: "localhost",

        port: "8000",

        pathname: "/uploads/**",
      },
      {
        protocol: "https",
        hostname: "i.pravatar.cc",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        port: "",
        pathname: "/**", // Cho phép tất cả đường dẫn ảnh từ Cloudinary
      },
    ],
  },
};

export default nextConfig;
