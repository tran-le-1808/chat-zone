"use client";

import { memo, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { Edition } from "../../_lib/newspaper";
import { toyFont, toyTitleFont } from "../ui/ToyUI";
import { frameBudget } from "./anim/frameBudget";
import { CORNER_LABEL_YAW } from "./theme";

/**
 * GIỮA BÀN CỜ: nền nỉ xanh rêu + tờ "Nhật báo Tỷ Phú" in trên giấy da.
 * Mỗi lượt lắc là một số báo mới (tin ván đấu + mẩu "Bạn có biết" trùng kho câu đố).
 * Tờ báo được in vào CanvasTexture bằng chính font Playfair Display / Lora của giao diện.
 */

/** Kích thước tờ báo (đơn vị thế giới) — vừa trong lòng bàn cờ khi xoay 45° */
const PAPER_W = 12.6;
const PAPER_H = 11;
const PX_W = 1024;
const PX_H = Math.round((PX_W * PAPER_H) / PAPER_W);
const INK = "#2b2118";
const INK_SOFT = "#5a4a34";

/** Xuống dòng theo bề ngang; trả về các dòng (cắt bớt và thêm … nếu quá `maxLines`) */
function wrap(
  g: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width <= maxW) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (g.measureText(`${last}…`).width > maxW && last.includes(" "))
      last = last.slice(0, last.lastIndexOf(" "));
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

function drawPaper(g: CanvasRenderingContext2D, ed: Edition | null) {
  const title = toyTitleFont.style.fontFamily;
  const body = toyFont.style.fontFamily;
  // giấy: chuyển màu nhẹ + vân + mép tối
  const bg = g.createLinearGradient(0, 0, 0, PX_H);
  bg.addColorStop(0, "#f3e6c6");
  bg.addColorStop(1, "#e6d2a6");
  g.fillStyle = bg;
  g.fillRect(0, 0, PX_W, PX_H);
  g.fillStyle = "rgba(120,90,40,0.05)";
  for (let i = 0; i < 1400; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * PX_W;
    const y = (Math.sin(i * 37.3) * 0.5 + 0.5) * PX_H;
    g.fillRect(x, y, 2, 2);
  }
  const vig = g.createRadialGradient(
    PX_W / 2,
    PX_H / 2,
    PX_H * 0.35,
    PX_W / 2,
    PX_H / 2,
    PX_W * 0.7,
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(110,70,20,0.28)");
  g.fillStyle = vig;
  g.fillRect(0, 0, PX_W, PX_H);
  // khung viền kép
  g.strokeStyle = INK;
  g.lineWidth = 4;
  g.strokeRect(22, 22, PX_W - 44, PX_H - 44);
  g.lineWidth = 1.5;
  g.strokeRect(32, 32, PX_W - 64, PX_H - 64);

  const M = 56;
  const W = PX_W - M * 2;
  g.fillStyle = INK;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  // tên báo
  g.font = `900 92px ${title}`;
  g.fillText("NHẬT BÁO TỶ PHÚ", PX_W / 2, 140);
  // đường kẻ đôi + dòng số báo
  const rule = (y: number, w = 3) => {
    g.fillRect(M, y, W, w);
  };
  rule(162, 3);
  rule(170, 1.2);
  g.font = `italic 600 26px ${body}`;
  g.fillStyle = INK_SOFT;
  g.fillText(
    `Số ${ed ? ed.no + 1 : 1}  ·  Phát hành mỗi lượt  ·  Giá: 1 xu`,
    PX_W / 2,
    204,
  );
  g.fillStyle = INK;
  rule(222, 1.2);
  if (!ed) return;

  // tin lớn
  g.font = `800 58px ${title}`;
  const leadLines = wrap(g, ed.lead.title, W, 2);
  let y = 292;
  for (const l of leadLines) {
    g.fillText(l, PX_W / 2, y);
    y += 62;
  }
  g.font = `600 28px ${body}`;
  g.fillStyle = INK_SOFT;
  for (const l of wrap(g, ed.lead.body, W - 60, 2)) {
    g.fillText(l, PX_W / 2, y + 2);
    y += 36;
  }
  g.fillStyle = INK;
  y += 10;
  rule(y, 2.5);
  rule(y + 7, 1);
  y += 30;

  // 5 tin nhỏ: 3 cột hàng trên, 2 cột hàng dưới
  const colGap = 26;
  const drawItem = (
    x: number,
    top: number,
    w: number,
    maxBody: number,
    it: Edition["items"][number],
  ) => {
    g.textAlign = "left";
    g.fillStyle = INK;
    g.font = `800 28px ${title}`;
    let yy = top + 26;
    for (const l of wrap(g, it.title, w, 2)) {
      g.fillText(l, x, yy);
      yy += 31;
    }
    g.font = `500 21px ${body}`;
    g.fillStyle = INK_SOFT;
    for (const l of wrap(g, it.body, w, maxBody)) {
      g.fillText(l, x, yy + 4);
      yy += 26;
    }
  };
  const row1 = ed.items.slice(0, 3);
  const row2 = ed.items.slice(3, 5);
  const cw3 = (W - colGap * 2) / 3;
  const rowH = (PX_H - M - y) / 2;
  row1.forEach((it, i) => drawItem(M + i * (cw3 + colGap), y, cw3, 4, it));
  // vạch cột
  g.fillStyle = "rgba(43,33,24,0.45)";
  for (let i = 1; i < 3; i++)
    g.fillRect(M + i * (cw3 + colGap) - colGap / 2, y + 6, 1.2, rowH - 18);
  const y2 = y + rowH;
  g.fillStyle = INK;
  g.fillRect(M, y2 - 6, W, 1.2);
  const cw2 = (W - colGap) / 2;
  row2.forEach((it, i) => drawItem(M + i * (cw2 + colGap), y2, cw2, 3, it));
  g.fillStyle = "rgba(43,33,24,0.45)";
  g.fillRect(M + cw2 + colGap / 2, y2 + 6, 1.2, rowH - 24);
}

/** In số báo lên canvas và báo cho texture tải lại */
function printEdition(
  canvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture,
  edition: Edition | null,
) {
  const g = canvas.getContext("2d");
  if (!g) return;
  drawPaper(g, edition);
  texture.needsUpdate = true;
  frameBudget.boost(400);
}

let feltTex: THREE.CanvasTexture | null = null;
/** Nỉ xanh rêu có thớ nhỏ */
function getFeltTexture() {
  if (feltTex) return feltTex;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  g.fillStyle = "#2f4a36";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.06)";
    g.fillRect(Math.random() * S, Math.random() * S, 1, 1);
  }
  feltTex = new THREE.CanvasTexture(c);
  feltTex.colorSpace = THREE.SRGBColorSpace;
  feltTex.wrapS = feltTex.wrapT = THREE.RepeatWrapping;
  feltTex.repeat.set(4, 4);
  return feltTex;
}

function NewspaperCenter({ edition }: { edition: Edition | null }) {
  const invalidate = useThree((s) => s.invalidate);
  const felt = useMemo(() => getFeltTexture(), []);
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = PX_W;
    c.height = PX_H;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { canvas: c, texture: t };
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);

  // Chờ font giao diện tải xong rồi mới in (in lại khi font sẵn sàng)
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void Promise.all([
      document.fonts.load(`900 40px ${toyTitleFont.style.fontFamily}`),
      document.fonts.load(`600 20px ${toyFont.style.fontFamily}`),
    ])
      .catch(() => undefined)
      .then(() => {
        if (alive) setFontsReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    printEdition(canvas, texture, edition);
    invalidate();
  }, [canvas, texture, edition, fontsReady, invalidate]);

  return (
    <group>
      {/* Nền nỉ trong lòng bàn cờ */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.0, 0]}
        receiveShadow
      >
        <planeGeometry args={[18.4, 18.4]} />
        <meshStandardMaterial map={felt} roughness={0.95} />
      </mesh>
      <group rotation={[0, CORNER_LABEL_YAW, 0]} position={[0, 0.03, 0]}>
        {/* bóng tờ báo */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.18, -0.01, 0.22]}>
          <planeGeometry args={[PAPER_W, PAPER_H]} />
          <meshBasicMaterial
            color="#000000"
            transparent
            opacity={0.35}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0.015]} receiveShadow>
          <planeGeometry args={[PAPER_W, PAPER_H]} />
          <meshStandardMaterial map={texture} roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

export default memo(NewspaperCenter);
