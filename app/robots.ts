import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // phòng chơi, trang đặt lại mật khẩu, cài đặt: không cần lên Google
      disallow: ["/games/*/room/", "/reset-password", "/settings"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
