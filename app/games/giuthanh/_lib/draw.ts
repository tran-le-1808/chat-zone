/**
 * VẼ CHIẾN TRƯỜNG GIỮ THÀNH bằng Canvas 2D (hình khối tự vẽ, không cần ảnh).
 * Toạ độ vẽ: sau khi đặt camera, x = toạ độ thế giới, y ÂM là phía trên mặt đất (y = 0 là mặt đất).
 */
import { BASE_HALF, BASE_X, W } from "./data";
import {
  dirOf,
  towerPos,
  unitDef,
  type GTState,
  type Projectile,
  type Side,
  type Unit,
} from "./game";

export interface Camera {
  /** mép trái khung nhìn (toạ độ thế giới) */
  x: number;
  scale: number;
  /** toạ độ y trên màn hình (px CSS) của mặt đất */
  ground: number;
  w: number;
  h: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  grav: number;
}
export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
export interface Fx {
  parts: Particle[];
  texts: FloatText[];
  shake: number;
  /** chớp sáng toàn màn (lên thời đại / trống trận) */
  flash: number;
  flashColor: string;
}
export const newFx = (): Fx => ({
  parts: [],
  texts: [],
  shake: 0,
  flash: 0,
  flashColor: "#fff",
});

export const SIDE_COLORS: Record<
  Side,
  { main: string; dark: string; trim: string; flag: string }
> = {
  0: { main: "#c81d25", dark: "#7f1118", trim: "#f4b942", flag: "#e0312b" },
  1: { main: "#2c5cc5", dark: "#183a80", trim: "#9fd3ff", flag: "#3a6fe0" },
};

/** Khung nhìn: nhìn cao tối thiểu VIEW_H đơn vị, rộng tối thiểu MIN_VIEW_W đơn vị */
export const VIEW_H = 290;
export const BELOW = 46;
export const MIN_VIEW_W = 560;
export function makeCamera(w: number, h: number, x: number): Camera {
  let scale = h / VIEW_H;
  if (w / scale < MIN_VIEW_W) scale = w / MIN_VIEW_W;
  const viewW = w / scale;
  return {
    x: Math.max(0, Math.min(W - viewW, x)),
    scale,
    ground: h - BELOW * scale,
    w,
    h,
  };
}
export const viewWidth = (c: Camera) => c.w / c.scale;

// ---------------------------------------------------------------- nền

const SKIES = [
  ["#f7c98b", "#f3a875", "#b9d9e8"], // bình minh đồng thau
  ["#8ec9ef", "#bfe3f5", "#eaf6fb"], // trời trưa Đại Việt
  ["#ec9a5e", "#c9706a", "#5d4a6e"], // hoàng hôn khói súng
  ["#1b2246", "#2f3a6e", "#5a6aa0"], // đêm cơ khí
];

function rand(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  era: number,
  time: number,
) {
  const sky = SKIES[era];
  const g = ctx.createLinearGradient(0, 0, 0, cam.ground);
  g.addColorStop(0, sky[2]);
  g.addColorStop(0.55, sky[1]);
  g.addColorStop(1, sky[0]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cam.w, cam.h);

  const s = cam.scale;
  // mặt trời / trăng
  ctx.fillStyle =
    era === 3
      ? "rgba(240,240,255,0.9)"
      : era === 2
        ? "rgba(255,190,120,0.85)"
        : "rgba(255,240,200,0.9)";
  ctx.beginPath();
  ctx.arc(
    cam.w * 0.78 - cam.x * s * 0.05,
    cam.ground - 210 * s,
    22 * s,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  if (era === 3)
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.3 + rand(i) * 0.6})`;
      ctx.fillRect(
        (((rand(i + 7) * 2400 - cam.x * 0.05 * s) % cam.w) + cam.w) % cam.w,
        rand(i + 3) * cam.ground * 0.6,
        1.5,
        1.5,
      );
    }

  // mây trôi
  if (era !== 3) {
    ctx.fillStyle =
      era === 2 ? "rgba(255,220,200,0.35)" : "rgba(255,255,255,0.7)";
    for (let i = 0; i < 6; i++) {
      const cx =
        ((rand(i) * 3000 + time * (6 + i * 2) - cam.x * s * 0.1) %
          (cam.w + 300)) -
        150;
      const cy = cam.ground - (160 + rand(i + 9) * 90) * s;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.ellipse(
          cx + k * 22 * s,
          cy + (k % 2) * 6 * s,
          26 * s,
          12 * s,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }

  // núi đá vôi xa (thị sai 0.25)
  const far = era === 3 ? "#283463" : era === 2 ? "#7b5a6a" : "#7fa0a8";
  drawKarst(ctx, cam, 0.25, far, 150, 1);
  // đồi gần (thị sai 0.55) — ruộng bậc thang
  const near = era === 3 ? "#1f2a4c" : era === 2 ? "#6b5845" : "#5f8f4e";
  drawKarst(ctx, cam, 0.55, near, 85, 2);
}

function drawKarst(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  par: number,
  color: string,
  hMax: number,
  seed: number,
) {
  const s = cam.scale;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, cam.ground);
  const off = cam.x * par;
  const step = 70;
  const start = Math.floor(off / step) - 1;
  const n = Math.ceil(cam.w / s / step) + 3;
  for (let i = start; i < start + n; i++) {
    const r = rand(i * 3 + seed * 101);
    const peak = hMax * (0.35 + 0.65 * r);
    const x0 = (i * step - off) * s;
    const x1 = ((i + 0.5) * step - off) * s;
    const x2 = ((i + 1) * step - off) * s;
    // khối đá vôi: sườn dốc, đỉnh tròn
    ctx.lineTo(x0, cam.ground - peak * 0.3 * s);
    ctx.quadraticCurveTo(
      x0 + 6 * s,
      cam.ground - peak * s,
      x1,
      cam.ground - peak * s,
    );
    ctx.quadraticCurveTo(
      x2 - 6 * s,
      cam.ground - peak * s,
      x2,
      cam.ground - peak * 0.3 * s,
    );
  }
  ctx.lineTo(cam.w, cam.ground);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx: CanvasRenderingContext2D, era: number) {
  // trong toạ độ thế giới
  const top = era === 3 ? "#3d4a5c" : era === 2 ? "#8a6a3f" : "#6aa04a";
  const soil = era === 3 ? "#2a3240" : era === 2 ? "#5e4528" : "#7a5632";
  ctx.fillStyle = soil;
  ctx.fillRect(-50, 0, W + 100, BELOW + 10);
  ctx.fillStyle = top;
  ctx.fillRect(-50, -2, W + 100, 8);
  // vệt đường đất
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  for (let x = 0; x < W; x += 46)
    ctx.fillRect(
      x + rand(x) * 20,
      12 + rand(x + 1) * 20,
      14 + rand(x + 2) * 18,
      3,
    );
  // cỏ
  if (era < 3) {
    ctx.strokeStyle = era === 2 ? "#6d5a30" : "#4f8a37";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = 0; x < W; x += 9) {
      const h = 3 + rand(x * 0.37) * 5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 2, -h);
    }
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- thành

function drawBase(
  ctx: CanvasRenderingContext2D,
  s: GTState,
  side: Side,
  time: number,
) {
  const b = s.sides[side];
  const c = SIDE_COLORS[side];
  const ratio = b.hp / b.maxHp;
  ctx.save();
  ctx.translate(BASE_X[side], 0);
  ctx.scale(dirOf(side), 1); // mặt thành hướng về địch (+x)
  const L = -BASE_HALF;
  const R = BASE_HALF;
  switch (b.era) {
    case 0: {
      // nhà sàn mái cong hình thuyền + hàng rào cọc tre
      ctx.fillStyle = "#6b4423";
      for (let x = L + 8; x < R; x += 14) ctx.fillRect(x, -48, 5, 48);
      ctx.fillStyle = "#8a5a2b";
      ctx.fillRect(L + 2, -54, R - L - 4, 8);
      ctx.fillStyle = "#a8743c";
      ctx.fillRect(L + 10, -98, R - L - 20, 44);
      ctx.fillStyle = "#3d2a17";
      ctx.fillRect(L + 34, -86, 18, 26);
      // mái cong hai đầu vểnh
      ctx.fillStyle = "#c9a24a";
      ctx.beginPath();
      ctx.moveTo(L - 8, -122);
      ctx.quadraticCurveTo(0, -92, R + 8, -122);
      ctx.lineTo(R - 4, -98);
      ctx.lineTo(L + 4, -98);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#7a5a1e";
      ctx.lineWidth = 2;
      ctx.stroke();
      // trống đồng trước nhà
      ctx.fillStyle = "#b88a3a";
      ctx.fillRect(R - 24, -18, 20, 18);
      ctx.fillStyle = "#e0b660";
      ctx.beginPath();
      ctx.ellipse(R - 14, -18, 10, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // hàng rào cọc nhọn phía trước
      ctx.fillStyle = "#7a5530";
      for (let x = R - 4; x < R + 8; x += 5) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, -30);
        ctx.lineTo(x + 2, -36);
        ctx.lineTo(x + 4, -30);
        ctx.lineTo(x + 4, 0);
        ctx.fill();
      }
      break;
    }
    case 1: {
      // cổng thành gạch + vọng lâu mái ngói
      ctx.fillStyle = "#a0826a";
      ctx.fillRect(L, -92, R - L, 92);
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      for (let y = -88; y < 0; y += 10)
        for (let x = L + ((y / 10) % 2 ? 0 : 8); x < R; x += 16)
          ctx.fillRect(x, y, 15, 1);
      ctx.fillStyle = "#3b2a22";
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-14, -34);
      ctx.arc(0, -34, 14, Math.PI, 0);
      ctx.lineTo(14, 0);
      ctx.fill();
      // răng cưa
      ctx.fillStyle = "#8f725b";
      for (let x = L; x < R; x += 14) ctx.fillRect(x, -100, 9, 9);
      // vọng lâu
      ctx.fillStyle = c.dark;
      ctx.fillRect(L + 18, -132, R - L - 36, 32);
      ctx.fillStyle = "#5a3020";
      ctx.beginPath();
      ctx.moveTo(L + 4, -128);
      ctx.quadraticCurveTo(0, -150, R - 4, -128);
      ctx.lineTo(R + 6, -134);
      ctx.lineTo(R - 14, -150);
      ctx.lineTo(L + 14, -150);
      ctx.lineTo(L - 6, -134);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 2: {
      // pháo đài đá có lỗ châu mai
      ctx.fillStyle = "#8d8f94";
      ctx.beginPath();
      ctx.moveTo(L - 6, 0);
      ctx.lineTo(L + 4, -110);
      ctx.lineTo(R - 4, -110);
      ctx.lineTo(R + 8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#70737a";
      for (let x = L + 2; x < R; x += 16) ctx.fillRect(x, -120, 10, 12);
      ctx.fillStyle = "#2b2d33";
      for (const y of [-40, -75])
        for (const x of [-26, 0, 26]) ctx.fillRect(x - 5, y, 10, 8);
      ctx.fillStyle = "#4a4d55";
      ctx.fillRect(-12, -26, 24, 26);
      break;
    }
    default: {
      // tháp thép cơ khí, lõi phát sáng, bánh răng quay
      ctx.fillStyle = "#4b5566";
      ctx.fillRect(L, -84, R - L, 84);
      ctx.fillStyle = "#5e6b80";
      ctx.fillRect(L + 12, -150, R - L - 24, 70);
      ctx.fillStyle = "#b08a4a";
      ctx.fillRect(L, -88, R - L, 6);
      const glow = 0.55 + 0.35 * Math.sin(time * 3);
      ctx.fillStyle =
        side === 0 ? `rgba(255,120,80,${glow})` : `rgba(120,200,255,${glow})`;
      ctx.beginPath();
      ctx.arc(0, -118, 12, 0, Math.PI * 2);
      ctx.fill();
      drawGear(ctx, L + 16, -40, 13, time * 1.2);
      drawGear(ctx, R - 18, -52, 10, -time * 1.6);
      break;
    }
  }
  // cờ hiệu
  const fx = b.era === 0 ? L + 2 : L + 6;
  const fy =
    b.era === 1 ? -150 : b.era === 0 ? -122 : b.era === 2 ? -120 : -150;
  ctx.fillStyle = "#3a2a1a";
  ctx.fillRect(fx, fy - 40, 2.5, 40);
  ctx.fillStyle = c.flag;
  ctx.beginPath();
  ctx.moveTo(fx + 2.5, fy - 40);
  for (let i = 0; i <= 6; i++)
    ctx.lineTo(
      fx + 2.5 + i * 5,
      fy - 40 + Math.sin(time * 5 + i) * 1.6 + (i === 6 ? 7 : 0),
    );
  ctx.lineTo(fx + 2.5, fy - 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.trim;
  ctx.beginPath();
  ctx.arc(fx + 16, fy - 33, 3, 0, Math.PI * 2);
  ctx.fill();

  // hư hại
  if (ratio < 0.6) {
    ctx.strokeStyle = "rgba(20,10,5,0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(L + 20, -70);
    ctx.lineTo(L + 30, -50);
    ctx.lineTo(L + 24, -36);
    if (ratio < 0.3) {
      ctx.moveTo(R - 16, -90);
      ctx.lineTo(R - 26, -66);
      ctx.lineTo(R - 18, -48);
    }
    ctx.stroke();
  }
  ctx.restore();

  // tháp canh
  b.towers.forEach((tw, slot) => {
    if (!tw) return;
    const p = towerPos(side, slot);
    drawTower(ctx, p.x, -p.y, tw.era, dirOf(side), c, time);
  });
}

function drawGear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  a: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = "#b08a4a";
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-2, -r - 3, 4, 5);
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4b5566";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  era: number,
  dir: number,
  c: (typeof SIDE_COLORS)[Side],
  time: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.fillStyle = "#5a4a3a";
  ctx.fillRect(-12, 0, 24, 6);
  switch (era) {
    case 0: // máy bắn đá
      ctx.fillStyle = "#7a5530";
      ctx.fillRect(-9, -8, 18, 8);
      ctx.save();
      ctx.translate(0, -8);
      ctx.rotate(-0.9 + Math.sin(time * 2) * 0.05);
      ctx.fillRect(-1.5, -18, 3, 20);
      ctx.fillStyle = "#888";
      ctx.beginPath();
      ctx.arc(0, -19, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    case 1: // nỏ lớn
      ctx.fillStyle = "#6b4423";
      ctx.fillRect(-10, -8, 22, 5);
      ctx.strokeStyle = "#3a2a1a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(10, -6, 9, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      break;
    case 2: // pháo
      ctx.fillStyle = "#2b2d33";
      ctx.save();
      ctx.translate(0, -7);
      ctx.rotate(-0.12);
      ctx.fillRect(-4, -4, 22, 8);
      ctx.restore();
      ctx.fillStyle = "#6b4423";
      ctx.beginPath();
      ctx.arc(0, -3, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    default: // cột phóng điện
      ctx.fillStyle = "#8a96a8";
      ctx.fillRect(-3, -26, 6, 26);
      ctx.fillStyle = "#b08a4a";
      for (const yy of [-8, -15, -22]) ctx.fillRect(-7, yy, 14, 3);
      ctx.fillStyle = c.trim;
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 9);
      ctx.beginPath();
      ctx.arc(0, -30, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- quân

const SKIN = "#e0a878";

function limb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  len: number,
  ang: number,
  w: number,
  color: string,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + Math.sin(ang) * len, y0 + Math.cos(ang) * len);
  ctx.stroke();
}

/** Người lính đứng hướng +x. h = chiều cao. */
function drawSoldier(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  h: number,
  time: number,
  side: Side,
) {
  const c = SIDE_COLORS[side];
  const def = unitDef(u);
  const walkPhase = u.walked * 0.18;
  const moving = !u.attacking;
  const swing = moving ? Math.sin(walkPhase) * 0.55 : 0;
  const since = time - u.lastHit;
  const strike =
    since >= 0 && since < 0.25 ? Math.sin((since / 0.25) * Math.PI) : 0;
  const hip = -h * 0.42;
  const shoulder = -h * 0.74;
  const headY = -h * 0.86;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 1.2 : 0;
  ctx.save();
  ctx.translate(0, -bob);
  const era = u.era;
  const pants = era === 3 ? "#5d6878" : "#3b2c22";
  // chân
  limb(ctx, -1, hip, h * 0.42, swing, 4, pants);
  limb(ctx, 1, hip, h * 0.42, -swing, 4, pants);
  // thân
  ctx.fillStyle = era === 3 ? "#7b8798" : c.main;
  ctx.beginPath();
  ctx.moveTo(-5, hip + 2);
  ctx.lineTo(-6, shoulder);
  ctx.lineTo(6, shoulder);
  ctx.lineTo(5, hip + 2);
  ctx.closePath();
  ctx.fill();
  if (era === 0) {
    // váy lông chim kiểu Đông Sơn
    ctx.fillStyle = c.trim;
    for (let i = -5; i <= 5; i += 2.5) ctx.fillRect(i, hip, 1.8, 6);
  } else if (era === 3) {
    ctx.fillStyle = c.main;
    ctx.fillRect(-6, shoulder + 3, 12, 4);
  } else {
    ctx.fillStyle = c.trim;
    ctx.fillRect(-6, hip - 2, 12, 2);
  }
  // đầu
  ctx.fillStyle = era === 3 ? "#9aa6b8" : SKIN;
  ctx.beginPath();
  ctx.arc(1, headY, h * 0.11, 0, Math.PI * 2);
  ctx.fill();
  if (era === 3) {
    ctx.fillStyle = side === 0 ? "#ff7a50" : "#7fd0ff";
    ctx.fillRect(2, headY - 1.5, h * 0.09, 2.5);
  }
  // mũ
  const r = h * 0.11;
  switch (era) {
    case 0: // mũ lông chim
      ctx.fillStyle = c.trim;
      ctx.fillRect(-r, headY - r - 1, r * 2, 2.5);
      ctx.strokeStyle = c.trim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.moveTo(-r + i * 1.5, headY - r);
        ctx.quadraticCurveTo(
          -r - 6 - i,
          headY - r - 8 - i * 2,
          -r - 10 - i * 2,
          headY - r - 4 - i * 3,
        );
      }
      ctx.stroke();
      break;
    case 1: // nón
      ctx.fillStyle = "#d9c28a";
      ctx.beginPath();
      ctx.moveTo(-r - 4, headY - r * 0.4);
      ctx.lineTo(1, headY - r * 2.1);
      ctx.lineTo(r + 6, headY - r * 0.4);
      ctx.closePath();
      ctx.fill();
      break;
    case 2: // mũ trụ
      ctx.fillStyle = "#4a4d55";
      ctx.beginPath();
      ctx.arc(1, headY - 1, r + 1, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = c.main;
      ctx.fillRect(-1, headY - r - 5, 3, 4);
      break;
    default:
      ctx.strokeStyle = "#b08a4a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, headY - r);
      ctx.lineTo(-2, headY - r - 6);
      ctx.stroke();
  }
  // tay + vũ khí
  const armA = u.attacking ? -1.1 - strike * 0.6 : 0.3 + swing * 0.4;
  limb(
    ctx,
    -2,
    shoulder + 2,
    h * 0.3,
    -swing * 0.6,
    3.2,
    era === 3 ? "#7b8798" : SKIN,
  );
  ctx.save();
  ctx.translate(2, shoulder + 2);
  if (def.role === "melee") {
    if (era === 2 || era === 3) {
      // khiên
      ctx.fillStyle = era === 3 ? "#5e6b80" : "#b88a3a";
      ctx.beginPath();
      ctx.ellipse(6, h * 0.12, 4, h * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.trim;
      ctx.beginPath();
      ctx.arc(7, h * 0.12, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(-armA);
    limb(ctx, 0, 0, h * 0.28, 0, 3.2, era === 3 ? "#7b8798" : SKIN);
    ctx.translate(0, h * 0.28);
    const thrust = strike * 6;
    if (era === 0) {
      // giáo đồng
      limb(ctx, 0, -h * 0.3 - thrust, h * 0.85, 0, 1.6, "#6b4423");
      ctx.fillStyle = "#c9953c";
      ctx.beginPath();
      ctx.moveTo(-2.5, h * 0.55 - thrust);
      ctx.lineTo(0, h * 0.7 - thrust);
      ctx.lineTo(2.5, h * 0.55 - thrust);
      ctx.fill();
    } else if (era === 1) {
      // đao
      limb(ctx, 0, -h * 0.1, h * 0.55, 0, 1.6, "#6b4423");
      ctx.fillStyle = "#d8dde5";
      ctx.beginPath();
      ctx.moveTo(-1, h * 0.43);
      ctx.quadraticCurveTo(5, h * 0.55, 1, h * 0.75);
      ctx.lineTo(-1, h * 0.45);
      ctx.fill();
    } else if (era === 2) {
      limb(ctx, 0, 0, h * 0.4, 0, 2, "#d8dde5");
    } else {
      // gậy điện
      limb(ctx, 0, 0, h * 0.42, 0, 2.5, "#8a96a8");
      ctx.fillStyle = side === 0 ? "#ff9a70" : "#9fe0ff";
      ctx.beginPath();
      ctx.arc(0, h * 0.44, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // tầm xa: giương vũ khí ngang
    ctx.rotate(-Math.PI / 2 + 0.05);
    limb(ctx, 0, 0, h * 0.26, 0, 3.2, era === 3 ? "#7b8798" : SKIN);
    ctx.translate(0, h * 0.26);
    if (era === 0) {
      // ná: dây quay
      const a = time * (u.attacking ? 18 : 4);
      ctx.strokeStyle = "#6b4423";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6);
      ctx.stroke();
    } else if (era === 1) {
      // cung
      ctx.strokeStyle = "#6b4423";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        h * 0.22,
        -Math.PI * 0.45 + Math.PI / 2,
        Math.PI * 0.45 + Math.PI / 2,
        true,
      );
      ctx.stroke();
      ctx.strokeStyle = "#ddd";
      ctx.lineWidth = 0.6;
      const pull = u.attacking ? 3 + strike * -3 : 0;
      ctx.beginPath();
      ctx.moveTo(-h * 0.21, -h * 0.07);
      ctx.lineTo(-pull, 0);
      ctx.lineTo(h * 0.21, -h * 0.07);
      ctx.stroke();
    } else {
      // súng
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = era === 3 ? "#5e6b80" : "#4a3420";
      ctx.fillRect(-4, -1.8, h * 0.55, 3.6);
      ctx.fillStyle =
        era === 3 ? (side === 0 ? "#ff9a70" : "#9fe0ff") : "#2b2d33";
      ctx.fillRect(h * 0.4, -1.2, h * 0.2, 2.4);
      if (strike > 0.4) {
        ctx.fillStyle = era === 3 ? "#fff" : "#ffd27a";
        ctx.beginPath();
        ctx.arc(h * 0.64, 0, 3 * strike, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  ctx.restore();
}

function drawHeavy(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  def: ReturnType<typeof unitDef>,
  time: number,
  side: Side,
) {
  const c = SIDE_COLORS[side];
  const ph = u.walked * 0.12;
  const moving = !u.attacking;
  const sw = moving ? Math.sin(ph) * 0.35 : 0;
  const since = time - u.lastHit;
  const strike =
    since >= 0 && since < 0.3 ? Math.sin((since / 0.3) * Math.PI) : 0;
  const w = def.w;
  const h = def.h;
  switch (u.era) {
    case 0: {
      // voi chiến có bành
      const legs = [-w * 0.3, -w * 0.12, w * 0.12, w * 0.3];
      legs.forEach((lx, i) =>
        limb(ctx, lx, -h * 0.35, h * 0.35, i % 2 ? sw : -sw, 7, "#7d7f86"),
      );
      ctx.fillStyle = "#8d9098";
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.5, w * 0.48, h * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w * 0.42, -h * 0.58, w * 0.18, h * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      // vòi
      ctx.strokeStyle = "#8d9098";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(w * 0.56, -h * 0.55);
      ctx.quadraticCurveTo(
        w * 0.7 + strike * 6,
        -h * 0.35 - strike * 12,
        w * 0.62 + strike * 8,
        -h * 0.1 - strike * 18,
      );
      ctx.stroke();
      // ngà
      ctx.strokeStyle = "#f3ead6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.52, -h * 0.48);
      ctx.quadraticCurveTo(w * 0.66, -h * 0.4, w * 0.72, -h * 0.5);
      ctx.stroke();
      // tai
      ctx.fillStyle = "#7d7f86";
      ctx.beginPath();
      ctx.ellipse(w * 0.32, -h * 0.58, w * 0.08, h * 0.13, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // bành + nài voi
      ctx.fillStyle = c.main;
      ctx.fillRect(-w * 0.28, -h * 0.82, w * 0.5, h * 0.12);
      ctx.fillStyle = c.trim;
      ctx.fillRect(-w * 0.28, -h * 0.72, w * 0.5, 2);
      ctx.fillStyle = SKIN;
      ctx.beginPath();
      ctx.arc(w * 0.05, -h * 0.92, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.trim;
      ctx.fillRect(w * 0.05 - 4, -h * 0.92 - 5, 8, 2);
      break;
    }
    case 1: {
      // kỵ binh
      const legs = [-w * 0.32, -w * 0.2, w * 0.2, w * 0.32];
      legs.forEach((lx, i) =>
        limb(
          ctx,
          lx,
          -h * 0.4,
          h * 0.4,
          (i % 2 ? 1 : -1) * sw * 1.6,
          3.5,
          "#5a3a22",
        ),
      );
      ctx.fillStyle = "#7a4a2a";
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.5, w * 0.42, h * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      // cổ + đầu ngựa
      ctx.beginPath();
      ctx.moveTo(w * 0.3, -h * 0.55);
      ctx.lineTo(w * 0.48, -h * 0.82);
      ctx.lineTo(w * 0.6, -h * 0.74);
      ctx.lineTo(w * 0.42, -h * 0.48);
      ctx.fill();
      ctx.fillStyle = "#2b1a10";
      ctx.fillRect(w * 0.38, -h * 0.84, 4, 12);
      ctx.fillRect(-w * 0.48, -h * 0.56, 6, 14);
      // yên
      ctx.fillStyle = c.main;
      ctx.fillRect(-w * 0.15, -h * 0.66, w * 0.3, 5);
      // kỵ sĩ + giáo dài
      ctx.fillStyle = c.main;
      ctx.fillRect(-4, -h * 0.98, 9, h * 0.32);
      ctx.fillStyle = SKIN;
      ctx.beginPath();
      ctx.arc(1, -h * 1.04, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#4a4d55";
      ctx.beginPath();
      ctx.arc(1, -h * 1.06, 4.5, Math.PI, 0);
      ctx.fill();
      const lx = strike * 8;
      limb(
        ctx,
        -10 + lx,
        -h * 0.84,
        w * 0.95,
        Math.PI / 2 - 0.12,
        1.8,
        "#6b4423",
      );
      ctx.fillStyle = "#d8dde5";
      ctx.beginPath();
      ctx.moveTo(w * 0.8 + lx, -h * 0.84 + w * 0.11 - 2);
      ctx.lineTo(w * 0.95 + lx, -h * 0.84 + w * 0.13);
      ctx.lineTo(w * 0.8 + lx, -h * 0.84 + w * 0.11 + 2);
      ctx.fill();
      break;
    }
    case 2: {
      // pháo thần công trên xe + pháo thủ
      const recoil = -strike * 6;
      ctx.save();
      ctx.translate(recoil, 0);
      ctx.fillStyle = "#6b4423";
      ctx.fillRect(-w * 0.45, -h * 0.42, w * 0.7, 6);
      for (const wx of [-w * 0.3, w * 0.1]) {
        ctx.strokeStyle = "#4a2e18";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(wx, -h * 0.28, h * 0.28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.translate(wx, -h * 0.28);
        ctx.rotate(u.walked * 0.12);
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(-h * 0.26, 0);
          ctx.lineTo(h * 0.26, 0);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(-w * 0.05, -h * 0.55);
      ctx.rotate(-0.22);
      ctx.fillStyle = "#3a3c42";
      ctx.fillRect(-w * 0.2, -6, w * 0.75, 12);
      ctx.fillStyle = "#b08a4a";
      ctx.fillRect(w * 0.15, -7, 3, 14);
      ctx.fillRect(w * 0.5, -7, 4, 14);
      ctx.restore();
      ctx.restore();
      // pháo thủ phía sau
      ctx.save();
      ctx.translate(-w * 0.55, 0);
      drawSoldier(
        ctx,
        { ...u, era: 2, kind: 0, attacking: false, walked: u.walked },
        30,
        time,
        side,
      );
      ctx.restore();
      if (strike > 0.5) {
        ctx.fillStyle = "rgba(255,210,120,0.9)";
        ctx.beginPath();
        ctx.arc(w * 0.5, -h * 0.8, 6 * strike, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default: {
      // chiến mã cơ khí: thân thép bốn chân khớp nối
      const legs = [-w * 0.32, -w * 0.12, w * 0.12, w * 0.32];
      legs.forEach((lx, i) => {
        const a = (i % 2 ? 1 : -1) * sw * 1.2;
        limb(ctx, lx, -h * 0.42, h * 0.22, a, 5, "#5e6b80");
        limb(
          ctx,
          lx + Math.sin(a) * h * 0.22,
          -h * 0.2,
          h * 0.2,
          -a * 0.5,
          4,
          "#4b5566",
        );
      });
      ctx.fillStyle = "#7b8798";
      ctx.beginPath();
      ctx.roundRect(-w * 0.45, -h * 0.66, w * 0.85, h * 0.26, 6);
      ctx.fill();
      ctx.fillStyle = "#b08a4a";
      ctx.fillRect(-w * 0.45, -h * 0.52, w * 0.85, 3);
      // đầu rồng máy
      ctx.fillStyle = "#5e6b80";
      ctx.beginPath();
      ctx.moveTo(w * 0.35, -h * 0.62);
      ctx.lineTo(w * 0.62 + strike * 6, -h * 0.74);
      ctx.lineTo(w * 0.66 + strike * 6, -h * 0.6);
      ctx.lineTo(w * 0.4, -h * 0.5);
      ctx.fill();
      ctx.fillStyle = side === 0 ? "#ff7a50" : "#7fd0ff";
      ctx.beginPath();
      ctx.arc(w * 0.55 + strike * 6, -h * 0.68, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // khoang lái
      ctx.fillStyle = c.main;
      ctx.fillRect(-w * 0.2, -h * 0.86, w * 0.32, h * 0.2);
      ctx.fillStyle = "rgba(180,230,255,0.75)";
      ctx.fillRect(-w * 0.05, -h * 0.83, w * 0.14, h * 0.1);
      drawGear(ctx, -w * 0.3, -h * 0.6, 6, u.walked * 0.1);
    }
  }
}

function drawUnit(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  time: number,
  drum: boolean,
) {
  const def = unitDef(u);
  const side = u.side;
  ctx.save();
  ctx.translate(u.x, 0);
  // bóng
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 1, def.w * 0.55, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  if (drum) {
    ctx.fillStyle =
      side === 0 ? "rgba(255,190,80,0.28)" : "rgba(120,190,255,0.28)";
    ctx.beginPath();
    ctx.ellipse(0, -def.h * 0.45, def.w * 0.75, def.h * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.scale(dirOf(side), 1);
  if (def.role === "heavy") drawHeavy(ctx, u, def, time, side);
  else drawSoldier(ctx, u, def.h, time, side);
  ctx.restore();
  // thanh máu
  if (u.hp < u.maxHp) {
    const bw = Math.max(16, def.w);
    const y = -def.h - 10;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(u.x - bw / 2, y, bw, 3);
    ctx.fillStyle = side === 0 ? "#ffb347" : "#7fd0ff";
    ctx.fillRect(u.x - bw / 2, y, (bw * Math.max(0, u.hp)) / u.maxHp, 3);
  }
}

// ---------------------------------------------------------------- đạn

export function projPos(p: Projectile): { x: number; y: number; ang: number } {
  const k = Math.min(1, p.t / p.dur);
  const arc =
    p.kind === "stone" || p.kind === "arrow" || p.kind === "shell"
      ? Math.min(90, Math.abs(p.x1 - p.x0) * 0.22)
      : 0;
  const x = p.x0 + (p.x1 - p.x0) * k;
  const y = p.y0 + (p.y1 - p.y0) * k + arc * 4 * k * (1 - k);
  const dy = p.y1 - p.y0 + arc * 4 * (1 - 2 * k);
  const ang = Math.atan2(-dy, p.x1 - p.x0);
  return { x, y, ang };
}

function drawProj(ctx: CanvasRenderingContext2D, p: Projectile) {
  const { x, y, ang } = projPos(p);
  const c = SIDE_COLORS[p.side];
  switch (p.kind) {
    case "stone":
      ctx.fillStyle = "#8a8378";
      ctx.beginPath();
      ctx.arc(x, -y, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "arrow":
      ctx.save();
      ctx.translate(x, -y);
      ctx.rotate(ang);
      ctx.strokeStyle = "#5a3a22";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(5, 0);
      ctx.stroke();
      ctx.fillStyle = "#ccc";
      ctx.beginPath();
      ctx.moveTo(5, -2);
      ctx.lineTo(9, 0);
      ctx.lineTo(5, 2);
      ctx.fill();
      ctx.fillStyle = c.trim;
      ctx.fillRect(-9, -1.5, 3, 3);
      ctx.restore();
      break;
    case "bullet":
      ctx.strokeStyle = "rgba(255,230,160,0.9)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, -y);
      ctx.lineTo(x - Math.sign(p.x1 - p.x0) * 12, -y);
      ctx.stroke();
      break;
    case "shell":
      ctx.fillStyle = "#1e1f24";
      ctx.beginPath();
      ctx.arc(x, -y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,150,60,0.8)";
      ctx.beginPath();
      ctx.arc(x - Math.sign(p.x1 - p.x0) * 4, -y + 1, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "bolt": {
      ctx.strokeStyle =
        p.side === 0 ? "rgba(255,170,120,0.95)" : "rgba(150,220,255,0.95)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      const segs = 6;
      const sx = p.x0;
      const sy = p.y0;
      ctx.moveTo(sx, -sy);
      for (let i = 1; i <= segs; i++) {
        const k = i / segs;
        ctx.lineTo(
          sx + (x - sx) * k,
          -(sy + (y - sy) * k) + (i < segs ? (Math.random() - 0.5) * 8 : 0),
        );
      }
      ctx.stroke();
      break;
    }
  }
}

// ---------------------------------------------------------------- hiệu ứng

export function burst(
  fx: Fx,
  x: number,
  y: number,
  n: number,
  color: string,
  speed = 60,
  size = 2.5,
  grav = 260,
) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    const life = 0.35 + Math.random() * 0.4;
    fx.parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.abs(Math.sin(a)) * v,
      life,
      max: life,
      color,
      size: size * (0.6 + Math.random() * 0.8),
      grav,
    });
  }
  if (fx.parts.length > 500) fx.parts.splice(0, fx.parts.length - 500);
}

export function stepFx(fx: Fx, dt: number) {
  for (const p of fx.parts) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= p.grav * dt;
    if (p.y < 0) {
      p.y = 0;
      p.vy *= -0.3;
      p.vx *= 0.6;
    }
  }
  fx.parts = fx.parts.filter((p) => p.life > 0);
  for (const t of fx.texts) {
    t.life -= dt;
    t.y += 26 * dt;
  }
  fx.texts = fx.texts.filter((t) => t.life > 0);
  fx.shake = Math.max(0, fx.shake - dt * 18);
  fx.flash = Math.max(0, fx.flash - dt * 1.8);
}

// ---------------------------------------------------------------- khung hình

export function render(
  ctx: CanvasRenderingContext2D,
  s: GTState,
  cam: Camera,
  fx: Fx,
  time: number,
  dpr: number,
) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const viewEra = s.sides[0].era;
  drawBackground(ctx, cam, viewEra, time);

  const shx = fx.shake > 0 ? (Math.random() - 0.5) * fx.shake : 0;
  const shy = fx.shake > 0 ? (Math.random() - 0.5) * fx.shake : 0;
  ctx.setTransform(
    dpr * cam.scale,
    0,
    0,
    dpr * cam.scale,
    dpr * (-cam.x * cam.scale + shx),
    dpr * (cam.ground + shy),
  );

  drawGround(ctx, viewEra);
  drawBase(ctx, s, 0, time);
  drawBase(ctx, s, 1, time);

  // quân: vẽ quân nặng trước (phía sau), lính bộ sau
  const sorted = s.units
    .slice()
    .sort(
      (a, b) =>
        (unitDef(b).role === "heavy" ? 1 : 0) -
        (unitDef(a).role === "heavy" ? 1 : 0),
    );
  const left = cam.x - 80;
  const right = cam.x + viewWidth(cam) + 80;
  for (const u of sorted)
    if (u.x > left && u.x < right)
      drawUnit(ctx, u, s.t, s.sides[u.side].drumLeft > 0);
  for (const p of s.projs) drawProj(ctx, p);

  for (const p of fx.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, -p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  ctx.font = "bold 11px system-ui, sans-serif";
  for (const t of fx.texts) {
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillText(t.text, t.x + 1, -t.y + 1);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, -t.y);
  }
  ctx.globalAlpha = 1;

  if (fx.flash > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = Math.min(0.5, fx.flash * 0.5);
    ctx.fillStyle = fx.flashColor;
    ctx.fillRect(0, 0, cam.w, cam.h);
    ctx.globalAlpha = 1;
  }
}

/** Bản đồ nhỏ: dải ngang, chấm quân hai phe */
export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  s: GTState,
  cam: Camera,
  w: number,
  h: number,
  dpr: number,
) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(10,12,28,0.65)";
  ctx.fillRect(0, 0, w, h);
  const k = w / W;
  ctx.fillStyle = SIDE_COLORS[0].main;
  ctx.fillRect(BASE_X[0] * k - 4, 2, 8, h - 4);
  ctx.fillStyle = SIDE_COLORS[1].main;
  ctx.fillRect(BASE_X[1] * k - 4, 2, 8, h - 4);
  for (const u of s.units) {
    ctx.fillStyle = u.side === 0 ? "#ffb347" : "#7fd0ff";
    const big = unitDef(u).role === "heavy";
    ctx.fillRect(
      u.x * k - (big ? 2 : 1),
      h / 2 - (big ? 3 : 2),
      big ? 4 : 2,
      big ? 6 : 4,
    );
  }
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 1;
  ctx.strokeRect(cam.x * k + 0.5, 0.5, viewWidth(cam) * k - 1, h - 1);
}
