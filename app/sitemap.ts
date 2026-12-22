import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Phần lớn trang cần đăng nhập nên chỉ khai báo các trang công khai
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${SITE_URL}/login`, lastModified: now, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/register`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
  ];
}
