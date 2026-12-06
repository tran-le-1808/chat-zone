/**
 * BỘ CỌ VẼ CHUNG: viền mực, đổ bóng khối, chi hai khớp.
 * Quy ước toạ độ: y ÂM là phía trên mặt đất. Góc chi đo từ phương thẳng đứng hướng XUỐNG,
 * dương là hướng về phía trước (+x): điểm cuối = (x + sin a · l, y + cos a · l).
 */
import type { Side } from "../game";

export const SIDE_COLORS: Record<
  Side,
  { main: string; dark: string; trim: string; flag: string; glow: string }
> = {
  0: {
    main: "#c8242b",
    dark: "#7f1118",
    trim: "#f4b942",
    flag: "#e0312b",
    glow: "#ff8a5c",
  },
  1: {
    main: "#2c5cc5",
    dark: "#183a80",
    trim: "#9fd3ff",
    flag: "#3a6fe0",
    glow: "#7fd0ff",
  },
};

/** màu viền (mực nâu đen, ấm hơn đen tuyền) */
export const INK = "#21150e";
export const SKIN = "#e8b080";

const shadeCache = new Map<string, string>();
/** Làm tối (k < 0) hoặc sáng (k > 0) màu #rrggbb; có bộ nhớ đệm */
export function shade(hex: string, k: number): string {
  const key = hex + k;
  const hit = shadeCache.get(key);
  if (hit) return hit;
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (k < 0) {
    r *= 1 + k;
    g *= 1 + k;
    b *= 1 + k;
  } else {
    r += (255 - r) * k;
    g += (255 - g) * k;
    b += (255 - b) * k;
  }
  const v = `rgb(${r | 0},${g | 0},${b | 0})`;
  shadeCache.set(key, v);
  return v;
}

export function rand(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function outline(ctx: CanvasRenderingContext2D, w = 1.2) {
  ctx.lineWidth = w;
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

/** Tô đường dẫn hiện tại rồi viền mực */
export function paint(ctx: CanvasRenderingContext2D, color: string, w = 1.2) {
  ctx.fillStyle = color;
  ctx.fill();
  outline(ctx, w);
}

export function circ(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

export function ell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot = 0,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

export function rrect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | number[],
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function poly(ctx: CanvasRenderingContext2D, pts: number[]) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
}

/** Dải màu đổ bóng theo chiều ngang, lưu đệm theo (ngữ cảnh, màu, khung) */
const gradCache = new WeakMap<
  CanvasRenderingContext2D,
  Map<string, CanvasGradient>
>();
function sideGrad(
  ctx: CanvasRenderingContext2D,
  color: string,
  x0: number,
  x1: number,
): CanvasGradient {
  let m = gradCache.get(ctx);
  if (!m) {
    m = new Map();
    gradCache.set(ctx, m);
  }
  const key = `${color}|${x0}|${x1}`;
  let g = m.get(key);
  if (!g) {
    g = ctx.createLinearGradient(x0, 0, x1, 0);
    const dark = shade(color, -0.22);
    const light = shade(color, 0.18);
    g.addColorStop(0, dark);
    g.addColorStop(0.3, dark);
    g.addColorStop(0.3, color);
    g.addColorStop(0.62, color);
    g.addColorStop(0.62, light);
    g.addColorStop(0.76, light);
    g.addColorStop(0.76, color);
    g.addColorStop(1, color);
    if (m.size > 400) m.clear();
    m.set(key, g);
  }
  return g;
}

/**
 * Tô một khối có bóng: dải tối phía sau (30% trái), dải sáng phía trước, rồi viền.
 * Một lần tô bằng dải màu có lưu đệm (không cắt vùng, nhẹ cho máy).
 */
export function shaded(
  ctx: CanvasRenderingContext2D,
  build: () => void,
  color: string,
  box: { x0: number; x1: number; y0: number; y1: number },
  w = 1.2,
) {
  build();
  ctx.fillStyle = sideGrad(ctx, color, box.x0, box.x1);
  ctx.fill();
  outline(ctx, w);
}

/** Đoạn thẳng có viền (cán giáo, nòng súng mảnh…) */
export function stick(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  color: string,
) {
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

export interface Joint {
  x: number;
  y: number;
  kx: number;
  ky: number;
}

/** Chi hai đốt (đùi–cẳng, cánh tay–cẳng tay) có viền; trả về khớp giữa và điểm cuối */
export function limb2(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  l1: number,
  a1: number,
  l2: number,
  a2: number,
  w: number,
  color: string,
): Joint {
  const kx = x + Math.sin(a1) * l1;
  const ky = y + Math.cos(a1) * l1;
  const ex = kx + Math.sin(a2) * l2;
  const ey = ky + Math.cos(a2) * l2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(kx, ky);
  ctx.lineTo(ex, ey);
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 2.2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
  return { x: ex, y: ey, kx, ky };
}

/** Bánh răng (thời cơ khí) */
export function gear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  a: number,
  color = "#c49a52",
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.beginPath();
  const teeth = 8;
  for (let i = 0; i < teeth * 2; i++) {
    const ang = (i / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r : r + 3;
    const a0 = ang - (Math.PI / (teeth * 2)) * 0.7;
    const a1 = ang + (Math.PI / (teeth * 2)) * 0.7;
    ctx.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    ctx.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  ctx.closePath();
  paint(ctx, color, 1);
  circ(ctx, 0, 0, r * 0.38);
  paint(ctx, shade(color, -0.45), 1);
  ctx.restore();
}
