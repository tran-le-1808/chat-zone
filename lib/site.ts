/** URL công khai của web (dùng cho Open Graph, sitemap, robots, link chia sẻ). */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://chat-zone-opal.vercel.app"
).replace(/\/$/, "");

export const SITE_NAME = "Chat Zone";

export const SITE_DESCRIPTION =
  "Nhắn tin thời gian thực, trợ lý AI và hơn 20 game online chơi cùng bạn bè: Cờ Tướng, Tiến Lên, Bida, Cờ Tỷ Phú, Ma Sói, Vẽ Đoán…";
