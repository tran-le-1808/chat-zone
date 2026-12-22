import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Ảnh hiện khi dán link lên Facebook / Zalo / Messenger / Discord
export const alt = "Chat Zone — Trò chuyện & chơi game cùng bạn bè";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const GAMES = ["Cờ Tướng", "Tiến Lên", "Bida", "Cờ Tỷ Phú", "Ma Sói", "Vẽ Đoán"];

export default async function Image() {
  // Nunito có đủ dấu tiếng Việt
  const nunito = await readFile(
    join(process.cwd(), "public/fonts/Nunito-ExtraBold.ttf"),
  );
  const icon = await readFile(join(process.cwd(), "public/icons/icon-192.png"));
  const iconSrc = `data:image/png;base64,${icon.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #2563eb 0%, #6d4aff 100%)",
          color: "white",
          fontFamily: "Nunito",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={iconSrc} width={112} height={112} alt="" />
          <div style={{ fontSize: 64 }}>Chat Zone</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 76, lineHeight: 1.1 }}>
            Trò chuyện & chơi game
          </div>
          <div style={{ fontSize: 76, lineHeight: 1.1, color: "#fde68a" }}>
            cùng bạn bè
          </div>
        </div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {GAMES.map((g) => (
            <div
              key={g}
              style={{
                fontSize: 30,
                padding: "10px 24px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.18)",
              }}
            >
              {g}
            </div>
          ))}
          <div style={{ fontSize: 30, padding: "10px 12px", opacity: 0.85 }}>
            + hơn 20 game
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Nunito", data: nunito, style: "normal", weight: 800 }],
    },
  );
}
