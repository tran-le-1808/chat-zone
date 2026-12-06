/**
 * NỀN CHIẾN TRƯỜNG: bầu trời (vẽ mỗi khung, rất nhẹ) + 3 lớp cảnh thị sai và mặt đất
 * được VẼ SẴN vào canvas đệm, mỗi khung chỉ dán ảnh (đỡ tốn pin, đỡ nóng máy).
 * Đệm chỉ dựng lại khi đổi thời đại / cỡ màn / mức thu phóng.
 */
import { W } from "../data";
import { INK, paint, poly, rand, rrect, shade } from "./paint";

export interface SceneCam {
  x: number;
  scale: number;
  ground: number;
  w: number;
  h: number;
}

const SKIES = [
  ["#f9cf8e", "#f1a978", "#a9d3e6"], // bình minh đồng thau
  ["#9fd3f2", "#c4e6f6", "#eef8fc"], // trời trưa Đại Việt
  ["#f2a35f", "#c7706c", "#4f4268"], // hoàng hôn khói súng
  ["#141a3a", "#28336a", "#53639c"], // đêm cơ khí
  ["#6a2f7a", "#2a2060", "#0a0b24"], // vũ trụ Tinh Tú
];

/** Bảng màu cảnh theo thời đại: [xa, giữa, gần, sương] */
const LAND = [
  ["#8fb3b6", "#5f9a58", "#4c8240", "rgba(250,225,190,0.55)"],
  ["#8fb7c9", "#5e9a5a", "#478347", "rgba(240,250,255,0.55)"],
  ["#8e6a78", "#6b5a4a", "#55452f", "rgba(255,190,150,0.4)"],
  ["#2b3766", "#212b50", "#1a2240", "rgba(90,110,170,0.35)"],
  ["#3b3270", "#2a2458", "#1d1a44", "rgba(150,100,230,0.35)"],
];

// ---------------------------------------------------------------- đệm

interface Layer {
  key: string;
  canvas: HTMLCanvasElement | OffscreenCanvas;
  /** toạ độ lớp (đơn vị thế giới) của mép trái ảnh */
  x0: number;
  span: number;
  top: number;
}
const layers = new Map<string, Layer>();

function makeCanvas(w: number, h: number) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function getLayer(
  id: string,
  era: number,
  cam: SceneCam,
  par: number,
  top: number,
  res: number,
  draw: (ctx: CanvasRenderingContext2D, x0: number, x1: number) => void,
): Layer {
  const viewW = cam.w / cam.scale;
  const key = `${era}|${Math.round(cam.w)}|${Math.round(cam.h)}|${cam.scale.toFixed(3)}|${res}`;
  const old = layers.get(id);
  if (old && old.key === key) return old;
  const x0 = -60;
  const span = Math.max(0, W - viewW) * par + viewW + 120;
  const k = cam.scale * res;
  const canvas = makeCanvas(Math.ceil(span * k), Math.ceil(top * k));
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.setTransform(k, 0, 0, k, -x0 * k, top * k);
  draw(ctx, x0, x0 + span);
  const layer = { key, canvas, x0, span, top };
  layers.set(id, layer);
  return layer;
}

function blit(
  ctx: CanvasRenderingContext2D,
  l: Layer,
  cam: SceneCam,
  par: number,
) {
  const s = cam.scale;
  ctx.drawImage(
    l.canvas as CanvasImageSource,
    (l.x0 - cam.x * par) * s,
    cam.ground - l.top * s,
    l.span * s,
    l.top * s,
  );
}

// ---------------------------------------------------------------- bầu trời + lớp cảnh

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  cam: SceneCam,
  era: number,
  time: number,
  dpr: number,
) {
  const sky = SKIES[era];
  const g = ctx.createLinearGradient(0, 0, 0, cam.ground);
  g.addColorStop(0, sky[2]);
  g.addColorStop(0.6, sky[1]);
  g.addColorStop(1, sky[0]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cam.w, cam.h);
  const s = cam.scale;

  // mặt trời / trăng có quầng (thời Tinh Tú: hành tinh có vành đai + tinh vân)
  const sx = cam.w * 0.74 - cam.x * s * 0.04;
  const sy = cam.ground - (era === 2 ? 120 : 200) * s;
  const sr = (era === 3 ? 18 : 24) * s;
  if (era === 4) {
    drawSpaceSky(ctx, cam, sx, time);
  } else {
    const halo = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 3.2);
    const hc =
      era === 3 ? "220,230,255" : era === 2 ? "255,170,100" : "255,240,200";
    halo.addColorStop(0, `rgba(${hc},0.55)`);
    halo.addColorStop(1, `rgba(${hc},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(sx - sr * 3.2, sy - sr * 3.2, sr * 6.4, sr * 6.4);
    ctx.fillStyle = era === 3 ? "#eef1ff" : era === 2 ? "#ffc27a" : "#fff4d6";
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  if (era >= 3) {
    if (era === 3) {
      ctx.fillStyle = "rgba(160,170,210,0.45)";
      ctx.beginPath();
      ctx.arc(sx - sr * 0.3, sy - sr * 0.2, sr * 0.25, 0, Math.PI * 2);
      ctx.arc(sx + sr * 0.35, sy + sr * 0.3, sr * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 50; i++) {
      const tw =
        0.35 + 0.65 * Math.abs(Math.sin(time * (0.5 + rand(i + 50)) + i));
      ctx.fillStyle = `rgba(255,255,255,${tw * (0.3 + rand(i) * 0.6)})`;
      const px =
        (((rand(i + 7) * 2600 - cam.x * 0.04 * s) % cam.w) + cam.w) % cam.w;
      ctx.fillRect(px, rand(i + 3) * cam.ground * 0.55, 1.6, 1.6);
    }
  }

  // mây trôi (bóng + thân)
  if (era < 3) {
    for (let i = 0; i < 5; i++) {
      const cx =
        ((rand(i) * 3000 + time * (5 + i * 2) - cam.x * s * 0.08) %
          (cam.w + 360)) -
        180;
      const cy = cam.ground - (170 + rand(i + 9) * 80) * s;
      const sc = (0.8 + rand(i + 4) * 0.5) * s;
      cloud(ctx, cx, cy, sc, era);
    }
  }

  const res = Math.min(dpr, 1.5);
  const land = LAND[era];
  const far = getLayer("far", era, cam, 0.15, 200, res, (c, x0, x1) =>
    drawFar(c, era, x0, x1, land),
  );
  blit(ctx, far, cam, 0.15);
  const mid = getLayer("mid", era, cam, 0.4, 150, res, (c, x0, x1) =>
    drawMid(c, era, x0, x1, land),
  );
  blit(ctx, mid, cam, 0.4);
  const near = getLayer("near", era, cam, 0.7, 70, res, (c, x0, x1) =>
    drawNear(c, era, x0, x1, land),
  );
  blit(ctx, near, cam, 0.7);
}

/** Bầu trời Tinh Tú: dải tinh vân, hành tinh vành đai, sao băng thỉnh thoảng lướt qua */
function drawSpaceSky(
  ctx: CanvasRenderingContext2D,
  cam: SceneCam,
  sx: number,
  time: number,
) {
  const s = cam.scale;
  // tinh vân
  for (const [x, y, r, col] of [
    [0.25, 0.25, 140, "rgba(190,90,220,0.22)"],
    [0.5, 0.15, 110, "rgba(80,160,255,0.18)"],
  ] as const) {
    const px = cam.w * x - cam.x * s * 0.03;
    const py = cam.ground * y;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r * s);
    g.addColorStop(0, col);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(px - r * s, py - r * s, r * 2 * s, r * 2 * s);
  }
  // hành tinh
  const py = cam.ground - 190 * s;
  const pr = 30 * s;
  const g = ctx.createLinearGradient(sx - pr, py - pr, sx + pr, py + pr);
  g.addColorStop(0, "#ffb0d8");
  g.addColorStop(1, "#6a3a9a");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, py, pr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,220,250,0.7)";
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.ellipse(
    sx,
    py,
    pr * 1.8,
    pr * 0.45,
    -0.3,
    Math.PI * 0.92,
    Math.PI * 2.08,
  );
  ctx.stroke();
  // vệ tinh nhỏ
  ctx.fillStyle = "#cfe6ff";
  ctx.beginPath();
  ctx.arc(sx - pr * 2.6, py + pr * 0.8, pr * 0.22, 0, Math.PI * 2);
  ctx.fill();
  // sao băng: mỗi 6 giây một vệt
  const k = (time % 6) / 1.2;
  if (k < 1) {
    const x0 = cam.w * (0.2 + rand(Math.floor(time / 6)) * 0.5);
    const y0 = cam.ground * 0.1;
    const x = x0 + k * 160 * s;
    const y = y0 + k * 60 * s;
    const tail = ctx.createLinearGradient(x, y, x - 40 * s, y - 15 * s);
    tail.addColorStop(0, `rgba(255,255,255,${1 - k})`);
    tail.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = tail;
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 40 * s, y - 15 * s);
    ctx.stroke();
  }
}

function cloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  era: number,
) {
  const puffs = [
    [0, 0, 22],
    [24, -10, 26],
    [52, -2, 22],
    [74, 4, 16],
    [-18, 6, 14],
  ];
  ctx.fillStyle =
    era === 2 ? "rgba(150,90,100,0.35)" : "rgba(120,150,180,0.25)";
  ctx.beginPath();
  for (const [px, py, r] of puffs) {
    ctx.moveTo(x + px * s + r * s, y + (py + 7) * s);
    ctx.arc(x + px * s, y + (py + 7) * s, r * s, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle =
    era === 2 ? "rgba(255,215,190,0.75)" : "rgba(255,255,255,0.92)";
  ctx.beginPath();
  for (const [px, py, r] of puffs) {
    ctx.moveTo(x + px * s + r * s, y + py * s);
    ctx.arc(x + px * s, y + py * s, r * s, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** Lớp xa: núi đá vôi (thời 0–1), núi + cột khói (thời 2), phố xưởng ban đêm (thời 3) */
function drawFar(
  ctx: CanvasRenderingContext2D,
  era: number,
  x0: number,
  x1: number,
  land: string[],
) {
  if (era === 4) {
    // thành phố tương lai: tháp nhọn, vòm, đèn neon
    for (let x = x0, i = 0; x < x1; i++) {
      const bw = 16 + rand(i) * 30;
      const bh = 70 + rand(i + 3) * 120;
      ctx.fillStyle = land[0];
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + bw * 0.2, -bh);
      ctx.lineTo(x + bw * 0.5, -bh - 18 - rand(i + 5) * 20);
      ctx.lineTo(x + bw * 0.8, -bh);
      ctx.lineTo(x + bw, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle =
        rand(i + 8) > 0.5 ? "rgba(120,230,255,0.8)" : "rgba(255,120,220,0.8)";
      ctx.fillRect(x + bw * 0.45, -bh - 10, bw * 0.1, bh * 0.8);
      if (rand(i + 11) > 0.7) {
        ctx.fillStyle = land[0];
        ctx.beginPath();
        ctx.arc(x + bw + 14, 0, 22, Math.PI, 0);
        ctx.fill();
      }
      x += bw + 10 + rand(i + 2) * 26;
    }
  } else if (era === 3) {
    // dãy nhà xưởng, ống khói, cửa sổ sáng
    for (let x = x0, i = 0; x < x1; i++) {
      const bw = 26 + rand(i) * 40;
      const bh = 50 + rand(i + 3) * 100;
      ctx.fillStyle = land[0];
      ctx.fillRect(x, -bh, bw, bh);
      if (rand(i + 9) > 0.6) {
        ctx.fillRect(x + bw * 0.3, -bh - 30, 7, 30);
      }
      ctx.fillStyle = "rgba(255,214,120,0.75)";
      for (let wy = -bh + 8; wy < -8; wy += 11)
        for (let wx = x + 5; wx < x + bw - 6; wx += 9)
          if (rand(wx * 0.37 + wy * 1.7) > 0.62) ctx.fillRect(wx, wy, 3.5, 5);
      x += bw + 2;
    }
  } else {
    // núi đá vôi dựng đứng
    for (let x = x0 - 20, i = 0; x < x1 + 20; i++) {
      const bw = 50 + rand(i * 7) * 70;
      const bh = 90 + rand(i * 3 + 1) * 100;
      const lean = (rand(i + 2) - 0.5) * 20;
      ctx.beginPath();
      ctx.moveTo(x - bw * 0.1, 0);
      ctx.bezierCurveTo(
        x,
        -bh * 0.6,
        x + bw * 0.15 + lean,
        -bh,
        x + bw * 0.5 + lean,
        -bh,
      );
      ctx.bezierCurveTo(
        x + bw * 0.85 + lean,
        -bh,
        x + bw,
        -bh * 0.6,
        x + bw * 1.1,
        0,
      );
      ctx.closePath();
      ctx.fillStyle = land[0];
      ctx.fill();
      // sườn sáng
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(x + bw * 0.55 + lean, -bh, bw * 0.5, bh);
      ctx.restore();
      if (era === 2 && rand(i + 20) > 0.7) {
        // cột khói chiến trận xa
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = `rgba(70,55,60,${0.28 - k * 0.04})`;
          ctx.beginPath();
          ctx.arc(
            x + bw * 0.5 - k * 6,
            -bh - 10 - k * 16,
            8 + k * 4,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
      x += bw * 0.75;
    }
  }
  // sương chân núi
  const fog = ctx.createLinearGradient(0, -70, 0, 0);
  fog.addColorStop(0, "rgba(0,0,0,0)");
  fog.addColorStop(1, land[3]);
  ctx.fillStyle = fog;
  ctx.fillRect(x0, -70, x1 - x0, 70);
}

/** Lớp giữa: đồi + cây + công trình đặc trưng từng thời đại */
function drawMid(
  ctx: CanvasRenderingContext2D,
  era: number,
  x0: number,
  x1: number,
  land: string[],
) {
  const col = land[1];
  // đồi lượn
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  for (let x = x0; x <= x1 + 40; x += 40) {
    const hgt = 40 + Math.sin(x * 0.006) * 18 + rand(Math.floor(x / 40)) * 22;
    ctx.lineTo(x, -hgt);
  }
  ctx.lineTo(x1 + 40, 0);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  ctx.strokeStyle = shade(col, -0.25);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // ruộng bậc thang (thời 0–1)
  if (era <= 1) {
    ctx.strokeStyle = "rgba(255,255,230,0.18)";
    ctx.lineWidth = 1;
    for (let y = -10; y > -45; y -= 8) {
      ctx.beginPath();
      for (let x = x0; x < x1; x += 20)
        ctx.lineTo(x, y + Math.sin(x * 0.02 + y) * 2);
      ctx.stroke();
    }
  }
  // cảnh vật
  for (let x = x0 + 10, i = 0; x < x1; i++) {
    const r = rand(i * 5 + 77);
    const baseY = -(30 + Math.sin(x * 0.006) * 14);
    if (era === 0) {
      if (r > 0.5) palm(ctx, x, baseY + 6, 0.8 + r * 0.4);
      else bamboo(ctx, x, baseY + 6, 0.9 + r * 0.4);
    } else if (era === 1) {
      if (r > 0.86) pagoda(ctx, x, baseY + 6);
      else pine(ctx, x, baseY + 6, 0.8 + r * 0.5, col);
    } else if (era === 2) {
      if (r > 0.6) hut(ctx, x, baseY + 6, 0.9 + r * 0.3);
      else roundTree(ctx, x, baseY + 6, 0.8 + r * 0.5, "#4f6a3a");
    } else if (era === 3) {
      if (r > 0.55) factory(ctx, x, baseY + 8, 0.9 + r * 0.4);
      else pylon(ctx, x, baseY + 8);
    } else {
      if (r > 0.55) dome(ctx, x, baseY + 8, 0.9 + r * 0.4);
      else crystal(ctx, x, baseY + 8, 0.8 + r * 0.6);
    }
    x += 70 + rand(i * 9) * 110;
  }
  const fog = ctx.createLinearGradient(0, -40, 0, 0);
  fog.addColorStop(0, "rgba(0,0,0,0)");
  fog.addColorStop(1, land[3]);
  ctx.fillStyle = fog;
  ctx.fillRect(x0, -40, x1 - x0 + 40, 40);
}

/** Lớp gần: bụi cây, đá, gò cỏ */
function drawNear(
  ctx: CanvasRenderingContext2D,
  era: number,
  x0: number,
  x1: number,
  land: string[],
) {
  const col = land[2];
  for (let x = x0, i = 0; x < x1; i++) {
    const r = rand(i * 13 + 5);
    const bw = 40 + r * 60;
    const bh = 12 + rand(i + 1) * 22;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + bw * 0.1, -bh, x + bw * 0.5, -bh);
    ctx.quadraticCurveTo(x + bw * 0.9, -bh, x + bw, 0);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,20,10,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (era < 3 && r > 0.55) {
      // bụi lá tròn
      ctx.fillStyle = shade(col, 0.12);
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(
          x + bw * (0.3 + k * 0.2),
          -bh - 2 + (k % 2) * 3,
          7 + k,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    x += bw * 0.8 + rand(i + 3) * 60;
  }
}

// ---------------------------------------------------------------- cây cối, công trình nhỏ

function palm(ctx: CanvasRenderingContext2D, x: number, y: number, k: number) {
  ctx.strokeStyle = "#5a3d24";
  ctx.lineWidth = 3 * k;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 6 * k, y - 25 * k, x + 3 * k, y - 46 * k);
  ctx.stroke();
  ctx.fillStyle = "#3f7a3a";
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55;
    ctx.beginPath();
    ctx.ellipse(
      x + 3 * k + Math.cos(a) * 11 * k,
      y - 46 * k + Math.sin(a) * 6 * k + 4 * k,
      13 * k,
      3.2 * k,
      a,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

function bamboo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: number,
) {
  for (let i = 0; i < 4; i++) {
    const bx = x + i * 5 * k;
    const hgt = (40 + i * 6) * k;
    ctx.strokeStyle = "#6f9a3c";
    ctx.lineWidth = 2.2 * k;
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.quadraticCurveTo(bx + 3, y - hgt * 0.6, bx + 7 * k, y - hgt);
    ctx.stroke();
    ctx.fillStyle = "#4f8a3a";
    ctx.beginPath();
    ctx.ellipse(bx + 7 * k, y - hgt, 8 * k, 2.6 * k, -0.4, 0, Math.PI * 2);
    ctx.ellipse(bx + 3 * k, y - hgt * 0.7, 7 * k, 2.2 * k, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function pine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: number,
  col: string,
) {
  ctx.fillStyle = "#5a3d24";
  ctx.fillRect(x - 1.5 * k, y - 10 * k, 3 * k, 10 * k);
  ctx.fillStyle = shade(col, -0.25);
  for (let i = 0; i < 3; i++) {
    poly(ctx, [
      x - (14 - i * 3) * k,
      y - (8 + i * 11) * k,
      x,
      y - (26 + i * 11) * k,
      x + (14 - i * 3) * k,
      y - (8 + i * 11) * k,
    ]);
    ctx.fill();
  }
}

function pagoda(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const w = 22 - i * 4;
    const by = y - i * 13;
    ctx.fillStyle = "#e8dcc0";
    ctx.fillRect(x - w * 0.6, by - 10, w * 1.2, 10);
    ctx.fillStyle = "#6a4a44";
    ctx.beginPath();
    ctx.moveTo(x - w - 3, by - 8);
    ctx.quadraticCurveTo(x - w * 0.5, by - 10, x, by - 14);
    ctx.quadraticCurveTo(x + w * 0.5, by - 10, x + w + 3, by - 8);
    ctx.lineTo(x + w * 0.6, by - 12);
    ctx.lineTo(x - w * 0.6, by - 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#c99a45";
  ctx.fillRect(x - 1, y - tiers * 13 - 8, 2, 8);
}

function roundTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: number,
  col: string,
) {
  ctx.fillStyle = "#4a3422";
  ctx.fillRect(x - 1.5 * k, y - 14 * k, 3 * k, 14 * k);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y - 20 * k, 10 * k, 0, Math.PI * 2);
  ctx.arc(x - 7 * k, y - 15 * k, 7 * k, 0, Math.PI * 2);
  ctx.arc(x + 7 * k, y - 15 * k, 7 * k, 0, Math.PI * 2);
  ctx.fill();
}

function hut(ctx: CanvasRenderingContext2D, x: number, y: number, k: number) {
  ctx.fillStyle = "#8a6a4a";
  ctx.fillRect(x - 10 * k, y - 12 * k, 20 * k, 12 * k);
  ctx.fillStyle = "#5a3a30";
  poly(ctx, [x - 14 * k, y - 11 * k, x, y - 22 * k, x + 14 * k, y - 11 * k]);
  ctx.fill();
  ctx.fillStyle = "rgba(255,200,120,0.8)";
  ctx.fillRect(x - 3 * k, y - 8 * k, 4 * k, 4 * k);
}

function factory(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: number,
) {
  ctx.fillStyle = "#151b33";
  ctx.fillRect(x - 18 * k, y - 22 * k, 36 * k, 22 * k);
  poly(ctx, [
    x - 18 * k,
    y - 22 * k,
    x - 9 * k,
    y - 30 * k,
    x,
    y - 22 * k,
    x + 9 * k,
    y - 30 * k,
    x + 18 * k,
    y - 22 * k,
  ]);
  ctx.fill();
  ctx.fillRect(x + 10 * k, y - 46 * k, 5 * k, 20 * k);
  ctx.fillStyle = "rgba(255,200,110,0.8)";
  for (let i = 0; i < 3; i++)
    ctx.fillRect(x - 14 * k + i * 10 * k, y - 15 * k, 5 * k, 6 * k);
}

function dome(ctx: CanvasRenderingContext2D, x: number, y: number, k: number) {
  ctx.fillStyle = "#1c1840";
  ctx.fillRect(x - 16 * k, y - 6 * k, 32 * k, 6 * k);
  ctx.fillStyle = "rgba(140,200,255,0.35)";
  ctx.beginPath();
  ctx.arc(x, y - 6 * k, 14 * k, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(160,220,255,0.8)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,230,140,0.85)";
  ctx.fillRect(x - 6 * k, y - 10 * k, 3 * k, 3 * k);
  ctx.fillRect(x + 3 * k, y - 12 * k, 3 * k, 3 * k);
}

function crystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: number,
) {
  for (const [dx, hh, a] of [
    [-5, 22, -0.25],
    [0, 32, 0],
    [6, 18, 0.3],
  ] as const) {
    ctx.save();
    ctx.translate(x + dx * k, y);
    ctx.rotate(a);
    ctx.fillStyle = "rgba(120,220,255,0.55)";
    poly(ctx, [
      -3.5 * k,
      0,
      -3 * k,
      -hh * k * 0.8,
      0,
      -hh * k,
      3 * k,
      -hh * k * 0.8,
      3.5 * k,
      0,
    ]);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    poly(ctx, [
      -1 * k,
      -2 * k,
      -1 * k,
      -hh * k * 0.75,
      0.6 * k,
      -hh * k * 0.85,
      0.6 * k,
      -2 * k,
    ]);
    ctx.fill();
    ctx.restore();
  }
}

function pylon(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = "#141a30";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x - 7, y);
  ctx.lineTo(x, y - 44);
  ctx.lineTo(x + 7, y);
  ctx.moveTo(x - 11, y - 32);
  ctx.lineTo(x + 11, y - 32);
  ctx.moveTo(x - 8, y - 22);
  ctx.lineTo(x + 8, y - 22);
  ctx.stroke();
}

// ---------------------------------------------------------------- mặt đất (toạ độ thế giới)

const GROUND = [
  { grass: "#6fae4c", grass2: "#4f8a37", soil: "#8a6238", road: "#b48a58" },
  { grass: "#6ab04e", grass2: "#4a8a3a", soil: "#7a5632", road: "#b89a6a" },
  { grass: "#8f8a48", grass2: "#6d6a30", soil: "#5e4528", road: "#8f7550" },
  { grass: "#4a5a6e", grass2: "#3a4658", soil: "#2a3240", road: "#454f60" },
  { grass: "#4a4680", grass2: "#36336a", soil: "#1d1b3a", road: "#2c2a58" },
];

/** Vẽ mặt đất vào đệm theo toạ độ thế giới rồi dán; ctx đang ở hệ thế giới (gốc = mặt đất) */
export function drawGround(
  ctx: CanvasRenderingContext2D,
  era: number,
  cam: SceneCam,
  below: number,
  dpr: number,
) {
  const res = Math.min(dpr, 1.5);
  const k = cam.scale * res;
  const key = `${era}|${cam.scale.toFixed(3)}|${res}|${below}`;
  const top = 14;
  const x0 = -80;
  const span = W + 160;
  const hgt = below + top + 12;
  let l = layers.get("ground");
  if (!l || l.key !== key) {
    const canvas = makeCanvas(Math.ceil(span * k), Math.ceil(hgt * k));
    const c = canvas.getContext("2d") as CanvasRenderingContext2D;
    c.setTransform(k, 0, 0, k, -x0 * k, top * k);
    paintGround(c, era, x0, x0 + span, below + 12);
    l = { key, canvas, x0, span, top };
    layers.set("ground", l);
  }
  ctx.drawImage(l.canvas as CanvasImageSource, l.x0, -l.top, l.span, hgt);
}

function paintGround(
  ctx: CanvasRenderingContext2D,
  era: number,
  x0: number,
  x1: number,
  depth: number,
) {
  const g = GROUND[era];
  // đất
  const soil = ctx.createLinearGradient(0, 0, 0, depth);
  soil.addColorStop(0, g.soil);
  soil.addColorStop(1, shade(g.soil, -0.35));
  ctx.fillStyle = soil;
  ctx.fillRect(x0, 0, x1 - x0, depth);
  // con đường đất giữa
  ctx.fillStyle = g.road;
  ctx.fillRect(x0, 6, x1 - x0, 14);
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(x0, 6, x1 - x0, 1.5);
  ctx.fillRect(x0, 19, x1 - x0, 1.5);
  // vệt bánh xe + sỏi
  ctx.fillStyle = "rgba(0,0,0,0.1)";
  for (let x = x0; x < x1; x += 34) {
    ctx.fillRect(x + rand(x) * 14, 10, 18 + rand(x + 1) * 16, 1.2);
    ctx.fillRect(x + rand(x + 2) * 14, 15, 14 + rand(x + 3) * 16, 1.2);
  }
  for (let x = x0; x < x1; x += 11) {
    const r = rand(x * 0.71);
    if (r < 0.45) continue;
    ctx.beginPath();
    ctx.ellipse(
      x + r * 8,
      24 + rand(x + 5) * (depth - 28),
      1.4 + r * 1.6,
      1 + r,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = r > 0.8 ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.2)";
    ctx.fill();
  }
  // dải cỏ trên cùng có viền
  ctx.beginPath();
  ctx.moveTo(x0, 6);
  for (let x = x0; x <= x1; x += 6) ctx.lineTo(x, -1 + Math.sin(x * 0.3) * 0.8);
  ctx.lineTo(x1, 6);
  ctx.closePath();
  ctx.fillStyle = g.grass;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // ngọn cỏ hai tông
  if (era < 3) {
    for (const [col, step, hmax] of [
      [g.grass2, 5, 7],
      [g.grass, 7, 5],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let x = x0; x < x1; x += step) {
        const hh = 2 + rand(x * 0.37 + step) * hmax;
        ctx.moveTo(x, 1);
        ctx.quadraticCurveTo(x + 1, -hh * 0.5, x + 2.5, -hh);
      }
      ctx.stroke();
    }
    // hoa dại
    for (let x = x0; x < x1; x += 23) {
      if (rand(x * 1.3) < 0.6) continue;
      ctx.fillStyle = rand(x) > 0.5 ? "#f6e27a" : "#f4a3b4";
      ctx.beginPath();
      ctx.arc(x, -3 - rand(x + 1) * 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (era === 4) {
    // làn đường neon thời Tinh Tú
    ctx.fillStyle = "rgba(120,230,255,0.9)";
    ctx.fillRect(x0, 1.2, x1 - x0, 1.2);
    ctx.fillStyle = "rgba(255,120,220,0.7)";
    for (let x = x0; x < x1; x += 26) ctx.fillRect(x, 12.4, 12, 1.4);
  } else {
    // đường ray + vạch kim loại thời cơ khí
    ctx.fillStyle = "#6b7890";
    ctx.fillRect(x0, 2, x1 - x0, 1.5);
    for (let x = x0; x < x1; x += 18) {
      rrect(ctx, x, 9, 10, 3, 1);
      paint(ctx, "#3a4658", 0.6);
    }
  }
}
