/**
 * VẼ THÀNH, THÁP CANH, GIÀN THÁP PHỤ cho 5 thời đại.
 * Thành vẽ quay mặt về +x (về phía địch) trong khung [-BASE_HALF, BASE_HALF], đáy ở y = 0.
 */
import { BASE_HALF, BASE_X } from "../data";
import { dirOf, towerDef, towerPos, type GTState, type Side } from "../game";
import {
  circ,
  ell,
  gear,
  INK,
  outline,
  paint,
  poly,
  rand,
  rrect,
  shade,
  shaded,
  SIDE_COLORS,
  stick,
} from "./paint";

type Colors = (typeof SIDE_COLORS)[Side];
const WOOD = "#8a5a30";
const BRONZE = "#c99a45";

export function drawBase(
  ctx: CanvasRenderingContext2D,
  s: GTState,
  side: Side,
  time: number,
) {
  const b = s.sides[side];
  const c = SIDE_COLORS[side];
  const ratio = b.hp / b.maxHp;

  // giàn tháp phụ (ô 3–4) đứng sau thành
  for (let slot = 2; slot < b.slots; slot++) {
    const p = towerPos(side, slot);
    drawScaffold(ctx, p.x, p.y, b.era);
  }

  ctx.save();
  ctx.translate(BASE_X[side], 0);
  ctx.scale(dirOf(side), 1);
  const L = -BASE_HALF;
  const R = BASE_HALF;
  // thân thành tĩnh: vẽ sẵn vào đệm, mỗi khung chỉ dán ảnh
  const k = Math.min(4.5, Math.round(Math.abs(ctx.getTransform().a) * 20) / 20);
  ctx.drawImage(
    bodyImage(b.era, side, k) as CanvasImageSource,
    BX0,
    BY0,
    BX1 - BX0,
    BY1 - BY0,
  );
  // phần chuyển động
  if (b.era === 2) fortressAnim(ctx, L, time);
  else if (b.era === 3) keepAnim(ctx, L, R, c, time);
  else if (b.era === 4) starAnim(ctx, R, c, time);
  const flag = FLAG_AT[b.era];
  drawFlag(ctx, flag.x, flag.y, c, time);
  drawDamage(ctx, L, R, ratio, time);
  ctx.restore();

  // tháp canh; ô đã mở mà còn trống thì vẽ bệ chờ
  for (let slot = 0; slot < b.slots; slot++) {
    const tw = b.towers[slot];
    const p = towerPos(side, slot);
    if (!tw) {
      rrect(ctx, p.x - 12, -p.y, 24, 5, 1.5);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fill();
      ctx.setLineDash([3, 2]);
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    const def = towerDef(tw);
    const fire = Math.max(0, Math.min(1, (tw.cd - (def.cd - 0.22)) / 0.22));
    drawTower(ctx, p.x, -p.y, tw.era, tw.type, dirOf(side), c, time, fire);
  }
}

// ---------------------------------------------------------------- 4 kiểu thành

/** khung ảnh đệm thân thành (toạ độ thành, mặt hướng +x) */
const BX0 = -BASE_HALF - 26;
const BX1 = BASE_HALF + 36;
const BY0 = -190;
const BY1 = 4;
const FLAG_AT = [
  { x: -BASE_HALF + 2, y: -134 },
  { x: 2, y: -174 },
  { x: -BASE_HALF + 22, y: -176 },
  { x: -BASE_HALF + 34, y: -152 },
  { x: -BASE_HALF + 8, y: -100 },
];

const bodies = new Map<string, HTMLCanvasElement | OffscreenCanvas>();
function bodyImage(era: number, side: Side, k: number) {
  const key = `${era}|${side}|${k}`;
  const hit = bodies.get(key);
  if (hit) return hit;
  const w = Math.ceil((BX1 - BX0) * k);
  const h = Math.ceil((BY1 - BY0) * k);
  let canvas: HTMLCanvasElement | OffscreenCanvas;
  if (typeof OffscreenCanvas !== "undefined")
    canvas = new OffscreenCanvas(w, h);
  else {
    canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.setTransform(k, 0, 0, k, -BX0 * k, -BY0 * k);
  const c = SIDE_COLORS[side];
  const L = -BASE_HALF;
  const R = BASE_HALF;
  if (era === 0) drawStiltHouse(ctx, L, R, c);
  else if (era === 1) drawCitadel(ctx, L, R, c);
  else if (era === 2) drawFortress(ctx, L, R, c);
  else if (era === 3) drawIronKeep(ctx, L, R, c);
  else drawStarCitadel(ctx, L, R, c);
  if (bodies.size > 16) bodies.clear();
  bodies.set(key, canvas);
  return canvas;
}

function drawStiltHouse(
  ctx: CanvasRenderingContext2D,
  L: number,
  R: number,
  c: Colors,
) {
  // cột sàn + giằng chéo
  for (let x = L + 8; x < R - 4; x += 16) {
    rrect(ctx, x - 3, -52, 6, 52, 1);
    paint(ctx, shade(WOOD, -0.15), 1.1);
  }
  ctx.strokeStyle = shade(WOOD, -0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = L + 8; x < R - 20; x += 16) {
    ctx.moveTo(x, -10);
    ctx.lineTo(x + 16, -44);
  }
  ctx.stroke();
  // sàn
  rrect(ctx, L, -58, R - L, 8, 2);
  paint(ctx, WOOD, 1.3);
  // vách ván
  shaded(
    ctx,
    () => rrect(ctx, L + 8, -100, R - L - 16, 44, 1),
    "#b07a42",
    { x0: L + 8, x1: R - 8, y0: -100, y1: -56 },
    1.3,
  );
  ctx.strokeStyle = "rgba(60,35,15,0.45)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let x = L + 16; x < R - 8; x += 8) {
    ctx.moveTo(x, -99);
    ctx.lineTo(x, -57);
  }
  ctx.stroke();
  // cửa + cửa sổ
  rrect(ctx, -6, -90, 16, 32, [6, 6, 0, 0]);
  paint(ctx, "#3d2614", 1.1);
  rrect(ctx, L + 16, -88, 14, 10, 1);
  paint(ctx, "#2a1a0e", 1);
  // hoạ tiết vách
  ctx.fillStyle = c.main;
  ctx.fillRect(L + 9, -64, R - L - 18, 3);
  // mái hình thuyền, hai đầu vểnh
  ctx.beginPath();
  ctx.moveTo(L - 14, -132);
  ctx.quadraticCurveTo(L + 6, -112, 0, -114);
  ctx.quadraticCurveTo(R - 6, -112, R + 14, -132);
  ctx.lineTo(R - 2, -98);
  ctx.lineTo(L + 2, -98);
  ctx.closePath();
  shadedPath(ctx, "#d1a955", L - 14, R + 14, -132, -98);
  // vân rơm
  ctx.strokeStyle = "rgba(120,85,30,0.5)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let x = L - 4; x < R + 4; x += 6) {
    ctx.moveTo(x, -112 + Math.abs(x) * 0.08);
    ctx.lineTo(x - 3, -99);
  }
  ctx.stroke();
  // chim Lạc trên hai đầu mái
  for (const [x, d] of [
    [L - 14, -1],
    [R + 14, 1],
  ] as const) {
    poly(ctx, [x, -132, x + d * 6, -142, x + d * 2, -137, x - d * 4, -140]);
    paint(ctx, BRONZE, 1);
  }
  // thang trước nhà
  stick(ctx, R - 2, -56, R + 12, 0, 1.6, WOOD);
  stick(ctx, R - 8, -56, R + 6, 0, 1.6, WOOD);
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 1; i < 6; i++) {
    const k = i / 6;
    ctx.moveTo(R - 8 + k * 14, -56 + k * 56);
    ctx.lineTo(R - 2 + k * 14, -56 + k * 56);
  }
  ctx.stroke();
  // trống đồng
  rrect(ctx, L + 6, -18, 22, 18, 2);
  paint(ctx, BRONZE, 1.2);
  ell(ctx, L + 17, -18, 11, 3.6);
  paint(ctx, "#e4bf6c", 1);
  ctx.strokeStyle = shade(BRONZE, -0.35);
  ctx.lineWidth = 0.7;
  ell(ctx, L + 17, -18, 6, 2);
  ctx.stroke();
  ctx.fillRect(L + 6, -10, 22, 1);
  // hàng rào tre nhọn phía trước
  for (let x = R + 14; x < R + 30; x += 5) {
    poly(ctx, [x, 0, x, -26, x + 2, -32, x + 4, -26, x + 4, 0]);
    paint(ctx, "#8a9a3a", 0.9);
  }
}

function drawCitadel(
  ctx: CanvasRenderingContext2D,
  L: number,
  R: number,
  c: Colors,
) {
  const BRICK = "#a8846a";
  // tường gạch
  shaded(
    ctx,
    () => rrect(ctx, L, -94, R - L, 94, 1),
    BRICK,
    { x0: L, x1: R, y0: -94, y1: 0 },
    1.4,
  );
  ctx.fillStyle = "rgba(60,35,20,0.25)";
  for (let y = -90, row = 0; y < -2; y += 8, row++)
    for (let x = L + (row % 2 ? 0 : 7); x < R - 1; x += 14) {
      ctx.fillRect(x, y, 13, 1);
      ctx.fillRect(x, y, 1, 8);
    }
  // chân tường đá
  rrect(ctx, L - 3, -14, R - L + 6, 14, 1);
  paint(ctx, "#7d7a74", 1.2);
  // cổng vòm + cánh cửa gỗ đinh
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-16, -36);
  ctx.arc(0, -36, 16, Math.PI, 0);
  ctx.lineTo(16, 0);
  ctx.closePath();
  paint(ctx, "#5b2d1c", 1.4);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(0, 0);
  ctx.stroke();
  ctx.fillStyle = "#e0b35a";
  for (let y = -40; y < -4; y += 8)
    for (const x of [-10, -5, 5, 10]) {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  // răng cưa
  for (let x = L; x < R; x += 14) {
    rrect(ctx, x, -104, 9, 11, 1);
    paint(ctx, shade(BRICK, -0.1), 1.1);
  }
  // vọng lâu: cột đỏ + mái hai tầng cong
  rrect(ctx, L + 16, -136, R - L - 32, 34, 1);
  paint(ctx, "#f1e2c2", 1.2);
  for (const x of [L + 18, -3, R - 24]) {
    rrect(ctx, x, -136, 6, 34, 1);
    paint(ctx, c.dark, 1);
  }
  roof(ctx, L - 4, R + 4, -134, 16, "#4a3a3a");
  rrect(ctx, L + 24, -162, R - L - 48, 14, 1);
  paint(ctx, "#f1e2c2", 1.1);
  roof(ctx, L + 12, R - 12, -160, 14, "#4a3a3a");
  // ngọc trên nóc
  circ(ctx, -6, -177, 3.2);
  paint(ctx, c.trim, 1);
  // đèn lồng
  for (const x of [L + 26, R - 26]) {
    stick(ctx, x, -102, x, -96, 0.8, INK);
    ell(ctx, x, -91, 4, 5.4);
    paint(ctx, "#e8463a", 1);
    ctx.fillStyle = "rgba(255,220,120,0.6)";
    ctx.fillRect(x - 1, -95, 2, 8);
  }
}

/** Mái ngói cong vểnh hai đầu */
function roof(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  hgt: number,
  color: string,
) {
  ctx.beginPath();
  ctx.moveTo(x0 - 8, y - hgt * 0.2);
  ctx.quadraticCurveTo(x0 + 4, y + 2, x0 + 12, y);
  ctx.lineTo(x1 - 12, y);
  ctx.quadraticCurveTo(x1 - 4, y + 2, x1 + 8, y - hgt * 0.2);
  ctx.lineTo(x1 - 14, y - hgt);
  ctx.lineTo(x0 + 14, y - hgt);
  ctx.closePath();
  shadedPath(ctx, color, x0 - 8, x1 + 8, y - hgt, y + 2);
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let x = x0 + 8; x < x1 - 6; x += 5) {
    ctx.moveTo(x, y - 1);
    ctx.lineTo(x + (x < (x0 + x1) / 2 ? 3 : -3), y - hgt + 1);
  }
  ctx.stroke();
  rrect(ctx, x0 + 12, y - hgt - 2.5, x1 - x0 - 24, 3, 1);
  paint(ctx, shade(color, -0.3), 0.9);
}

function drawFortress(
  ctx: CanvasRenderingContext2D,
  L: number,
  R: number,
  c: Colors,
) {
  const STONE = "#9a9ca3";
  const body = () => poly(ctx, [L - 8, 0, L + 4, -112, R - 4, -112, R + 10, 0]);
  shaded(ctx, body, STONE, { x0: L - 8, x1: R + 10, y0: -112, y1: 0 }, 1.5);
  ctx.save();
  body();
  ctx.clip();
  ctx.strokeStyle = "rgba(40,40,50,0.28)";
  ctx.lineWidth = 0.9;
  for (let y = -104, row = 0; y < 0; y += 10, row++) {
    ctx.beginPath();
    ctx.moveTo(L - 10, y);
    ctx.lineTo(R + 12, y);
    ctx.stroke();
    for (let x = L - 8 + (row % 2 ? 0 : 9); x < R + 10; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 10);
      ctx.stroke();
    }
  }
  ctx.restore();
  // răng cưa
  for (let x = L + 2; x < R - 2; x += 16) {
    rrect(ctx, x, -124, 11, 13, 1);
    paint(ctx, shade(STONE, -0.08), 1.1);
  }
  // lỗ châu mai có nòng pháo thò ra
  for (const y of [-42, -78])
    for (const x of [-26, 2, 30]) {
      rrect(ctx, x - 6, y - 5, 12, 10, 2);
      paint(ctx, "#2b2d33", 1);
      if (x === 30) {
        rrect(ctx, x + 2, y - 2.5, 16, 5, 1.5);
        paint(ctx, "#3a3c42", 1);
      }
    }
  // cổng sắt
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-14, -24);
  ctx.arc(0, -24, 14, Math.PI, 0);
  ctx.lineTo(14, 0);
  ctx.closePath();
  paint(ctx, "#3a2f2a", 1.3);
  ctx.strokeStyle = "#6b6f78";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = -10; x <= 10; x += 5) {
    ctx.moveTo(x, -2);
    ctx.lineTo(x, -34);
  }
  ctx.stroke();
  // tháp canh mái nhọn
  rrect(ctx, L + 10, -152, 26, 30, 1);
  paint(ctx, shade(STONE, 0.05), 1.2);
  poly(ctx, [L + 6, -152, L + 23, -176, L + 40, -152]);
  paint(ctx, c.dark, 1.2);
}

/** cửa sổ tháp canh pháo đài sáng nhấp nháy */
function fortressAnim(ctx: CanvasRenderingContext2D, L: number, time: number) {
  rrect(ctx, L + 18, -144, 9, 12, [4, 4, 0, 0]);
  const glow = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255,200,110,${glow})`;
  ctx.fill();
  outline(ctx, 1);
}

const CHIMNEYS = [
  [-BASE_HALF + 6, 176],
  [-BASE_HALF + 20, 164],
] as const;

function drawIronKeep(
  ctx: CanvasRenderingContext2D,
  L: number,
  R: number,
  c: Colors,
) {
  const IRON = "#5a6578";
  for (const [x, hgt] of CHIMNEYS) {
    rrect(ctx, x, -hgt, 9, hgt - 80, 1);
    paint(ctx, "#454e5e", 1.2);
    rrect(ctx, x - 2, -hgt - 3, 13, 5, 1);
    paint(ctx, "#c49a52", 1);
  }
  // khối thép chính
  shaded(
    ctx,
    () => rrect(ctx, L, -88, R - L, 88, [4, 4, 0, 0]),
    IRON,
    { x0: L, x1: R, y0: -88, y1: 0 },
    1.5,
  );
  // tầng trên
  shaded(
    ctx,
    () => rrect(ctx, L + 12, -152, R - L - 24, 68, [10, 10, 0, 0]),
    "#6b7890",
    { x0: L + 12, x1: R - 12, y0: -152, y1: -84 },
    1.4,
  );
  // đinh tán
  ctx.fillStyle = "#2a2f3a";
  for (let y = -80; y < -4; y += 14)
    for (let x = L + 5; x < R; x += 12) {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  // đai đồng + đường ống
  rrect(ctx, L, -92, R - L, 6, 1);
  paint(ctx, "#c49a52", 1.1);
  stick(ctx, R - 8, -84, R - 8, -6, 3, "#8a6a3a");
  stick(ctx, R - 8, -40, R + 6, -40, 3, "#8a6a3a");
  // cửa
  rrect(ctx, -14, -34, 28, 34, [3, 3, 0, 0]);
  paint(ctx, "#2f3644", 1.3);
  ctx.fillStyle = c.glow;
  ctx.fillRect(-12, -30, 24, 2);
  // ăng-ten
  stick(ctx, R - 22, -152, R - 22, -178, 1.2, "#9aa6b8");
}

/** khói ống khói, lõi sáng, bánh răng quay, đèn ăng-ten */
function keepAnim(
  ctx: CanvasRenderingContext2D,
  L: number,
  R: number,
  c: Colors,
  time: number,
) {
  for (const [x, hgt] of CHIMNEYS)
    for (let i = 0; i < 3; i++) {
      const k = (time * 0.35 + i / 3 + x * 0.01) % 1;
      ctx.fillStyle = `rgba(200,205,215,${0.45 * (1 - k)})`;
      circ(ctx, x + 4 - k * 18, -hgt - 6 - k * 40, 4 + k * 9);
      ctx.fill();
    }
  const glow = 0.55 + 0.35 * Math.sin(time * 3);
  ctx.fillStyle = c.glow;
  ctx.globalAlpha = glow * 0.5;
  circ(ctx, 0, -120, 20);
  ctx.fill();
  ctx.globalAlpha = 1;
  circ(ctx, 0, -120, 12);
  paint(ctx, c.glow, 1.4);
  circ(ctx, -3, -124, 4);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fill();
  gear(ctx, L + 16, -42, 12, time * 1.2);
  gear(ctx, L + 34, -56, 8, -time * 1.8);
  circ(ctx, R - 22, -180, 2.4);
  ctx.fillStyle = Math.sin(time * 5) > 0 ? "#ff5a4a" : "#5a2020";
  ctx.fill();
}

/** Thành Tinh Tú: tường trắng thuôn, khe cửa sổ sáng, kính vòm, cột thu phát */
function drawStarCitadel(
  ctx: CanvasRenderingContext2D,
  L: number,
  R: number,
  c: Colors,
) {
  const WHITE = "#e4ebf4";
  // cột vây hai bên
  for (const [x0, x1] of [
    [L + 2, L - 10],
    [R - 6, R + 6],
  ] as const) {
    poly(ctx, [x0, -20, x0 + 8, -20, x1 + 8, -150, x1 + 3, -156]);
    paint(ctx, "#5a6478", 1.2);
    ctx.fillStyle = c.glow;
    ctx.fillRect(Math.min(x0, x1) + 4, -120, 2, 60);
  }
  // nền móng
  poly(ctx, [L - 8, 0, L - 2, -20, R + 4, -20, R + 10, 0]);
  paint(ctx, "#3a4058", 1.3);
  ctx.fillStyle = c.glow;
  ctx.fillRect(L - 2, -11, R - L + 6, 1.6);
  // thân chính
  const body = () => poly(ctx, [L, -20, L + 8, -98, R - 12, -98, R + 2, -20]);
  shaded(ctx, body, WHITE, { x0: L, x1: R + 2, y0: -98, y1: -20 }, 1.5);
  // đường ghép tấm
  ctx.strokeStyle = "rgba(70,80,110,0.35)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (const y of [-40, -62, -84]) {
    ctx.moveTo(L + 4, y);
    ctx.lineTo(R - 4, y);
  }
  ctx.stroke();
  // sọc màu phe
  ctx.fillStyle = c.main;
  poly(ctx, [L + 3, -50, R - 2, -50, R - 3, -56, L + 4, -56]);
  ctx.fill();
  // khe cửa sổ sáng
  ctx.fillStyle = c.glow;
  for (const y of [-72, -88])
    for (let x = L + 14; x < R - 14; x += 12) {
      rrect(ctx, x, y, 7, 3, 1.5);
      ctx.fill();
    }
  // cổng vòm khung sáng
  ctx.beginPath();
  ctx.moveTo(-14, -20);
  ctx.lineTo(-14, -34);
  ctx.arc(0, -34, 14, Math.PI, 0);
  ctx.lineTo(14, -20);
  ctx.closePath();
  paint(ctx, "#232a40", 1.3);
  ctx.strokeStyle = c.glow;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, -34, 11, Math.PI, 0);
  ctx.stroke();
  // tầng trên
  const top = () => rrect(ctx, -26, -142, 46, 46, [8, 8, 0, 0]);
  shaded(ctx, top, WHITE, { x0: -26, x1: 20, y0: -142, y1: -96 }, 1.4);
  ctx.fillStyle = c.main;
  ctx.fillRect(-25, -112, 44, 3);
  // kính vòm
  ctx.beginPath();
  ctx.arc(-3, -142, 22, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = "rgba(160,220,255,0.55)";
  ctx.fill();
  outline(ctx, 1.3);
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-3, -142, 17, Math.PI * 1.15, Math.PI * 1.45);
  ctx.stroke();
  // cột thu phát
  stick(ctx, -3, -164, -3, -186, 1.6, "#9aa6b8");
}

/** vòng quỹ đạo xoay quanh vòm, khiên năng lượng trước cổng, đèn hiệu */
function starAnim(
  ctx: CanvasRenderingContext2D,
  R: number,
  c: Colors,
  time: number,
) {
  // vòng quỹ đạo: nửa sau mờ, các hạt sáng chạy vòng
  ctx.strokeStyle = c.glow;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.ellipse(-3, -146, 36, 8, -0.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 3; i++) {
    const a = time * 1.6 + (i * Math.PI * 2) / 3;
    const x = -3 + Math.cos(a) * 36;
    const y = -146 + Math.sin(a) * 8 + Math.cos(a) * -0.12 * 36 * 0.1;
    circ(ctx, x, y, 2.2);
    ctx.fill();
  }
  // khiên năng lượng
  const pulse = 0.18 + 0.1 * Math.sin(time * 3);
  ctx.fillStyle = c.glow;
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.ellipse(R - 6, -60, 22, 62, 0, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.globalAlpha = pulse * 2.4;
  ctx.strokeStyle = c.glow;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // đèn hiệu
  circ(ctx, -3, -188, 3);
  ctx.fillStyle = Math.sin(time * 4) > 0 ? c.glow : "#3a4058";
  ctx.fill();
  outline(ctx, 0.8);
}

function shadedPath(
  ctx: CanvasRenderingContext2D,
  color: string,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
) {
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = shade(color, -0.2);
  ctx.fillRect(x0, y0 + (y1 - y0) * 0.55, x1 - x0, y1 - y0);
  ctx.fillStyle = shade(color, 0.15);
  ctx.fillRect(x0, y0, x1 - x0, (y1 - y0) * 0.18);
  ctx.restore();
  outline(ctx, 1.3);
}

function drawFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  c: Colors,
  time: number,
) {
  stick(ctx, x, y, x, y - 40, 1.4, "#4a3420");
  ctx.beginPath();
  ctx.moveTo(x + 1, y - 40);
  for (let i = 0; i <= 8; i++)
    ctx.lineTo(
      x + 1 + i * 4,
      y - 40 + Math.sin(time * 5 + i * 0.8) * 1.8 * (i / 8),
    );
  for (let i = 8; i >= 0; i--)
    ctx.lineTo(
      x + 1 + i * 4,
      y - 24 + Math.sin(time * 5 + i * 0.8) * 1.8 * (i / 8),
    );
  ctx.closePath();
  paint(ctx, c.flag, 1.1);
  // ngôi sao / hoạ tiết giữa cờ
  const cx = x + 15;
  const cy = y - 32 + Math.sin(time * 5 + 3) * 0.8;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 1.6 : 4;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = c.trim;
  ctx.fill();
}

/** Vết nứt, khói, lửa khi thành bị đánh */
function drawDamage(
  ctx: CanvasRenderingContext2D,
  L: number,
  R: number,
  ratio: number,
  time: number,
) {
  if (ratio >= 0.7) return;
  ctx.strokeStyle = "rgba(20,10,5,0.7)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(L + 18, -74);
  ctx.lineTo(L + 28, -56);
  ctx.lineTo(L + 22, -40);
  ctx.lineTo(L + 30, -26);
  if (ratio < 0.45) {
    ctx.moveTo(R - 14, -90);
    ctx.lineTo(R - 24, -68);
    ctx.lineTo(R - 16, -50);
    ctx.moveTo(-6, -80);
    ctx.lineTo(4, -66);
  }
  ctx.stroke();
  if (ratio < 0.5) {
    // khói đen bốc lên
    for (let i = 0; i < 4; i++) {
      const k = (time * 0.4 + i / 4) % 1;
      const x = L + 24 + rand(i) * 50 - k * 12;
      ctx.fillStyle = `rgba(40,36,34,${0.45 * (1 - k)})`;
      circ(ctx, x, -100 - k * 60, 5 + k * 12);
      ctx.fill();
    }
  }
  if (ratio < 0.25) {
    // lửa
    for (let i = 0; i < 3; i++) {
      const x = L + 20 + i * 26;
      const f = 0.8 + 0.2 * Math.sin(time * 12 + i * 2);
      ctx.fillStyle = "rgba(255,140,40,0.9)";
      poly(ctx, [x - 5, -70, x, -70 - 16 * f, x + 5, -70]);
      ctx.fill();
      ctx.fillStyle = "rgba(255,225,120,0.95)";
      poly(ctx, [x - 2.5, -70, x, -70 - 9 * f, x + 2.5, -70]);
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------------- giàn + tháp

function drawScaffold(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  era: number,
) {
  const metal = era >= 2;
  const col = metal ? "#5b606b" : "#7a5530";
  ctx.strokeStyle = metal ? "#3f444e" : "#5a3a1e";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let y = 8; y < top - 12; y += 24) {
    ctx.moveTo(x - 9, -y);
    ctx.lineTo(x + 9, -y - 22);
    ctx.moveTo(x + 9, -y);
    ctx.lineTo(x - 9, -y - 22);
  }
  ctx.stroke();
  rrect(ctx, x - 11, -top + 4, 4, top - 4, 1);
  paint(ctx, col, 1);
  rrect(ctx, x + 7, -top + 4, 4, top - 4, 1);
  paint(ctx, col, 1);
  rrect(ctx, x - 15, -top + 3, 30, 4, 1);
  paint(ctx, metal ? "#6b717d" : WOOD, 1);
}

/** Tháp canh: type 0 cân bằng, 1 bắn nhanh, 2 hạng nặng; `fire` 1 → 0 ngay sau phát bắn */
function drawTower(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  era: number,
  type: number,
  dir: number,
  c: Colors,
  time: number,
  fire: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  if (type === 2) ctx.scale(1.25, 1.25);
  // bệ
  rrect(ctx, -13, -1, 26, 6, 1.5);
  paint(ctx, era >= 2 ? "#6b6f78" : "#6b4a2b", 1.1);
  ctx.fillStyle = c.main;
  ctx.fillRect(-12, 2, 24, 1.6);
  const kick = -fire * 3;
  switch (era * 3 + type) {
    // --- Văn Lang
    case 0: {
      // chòi ném đá: cần gạt
      rrect(ctx, -9, -9, 18, 8, 1);
      paint(ctx, WOOD, 1);
      ctx.save();
      ctx.translate(0, -8);
      ctx.rotate(-0.95 + fire * 1.1 + Math.sin(time * 2) * 0.03);
      rrect(ctx, -1.6, -20, 3.2, 22, 1);
      paint(ctx, shade(WOOD, 0.1), 0.9);
      circ(ctx, 0, -20, 4);
      paint(ctx, "#8f877a", 0.9);
      ctx.restore();
      break;
    }
    case 1: {
      // chòi ná liên hoàn: hai chạc ná
      for (const ox of [-5, 5]) {
        stick(ctx, ox, -1, ox, -12, 1.8, WOOD);
        stick(ctx, ox, -12, ox - 3, -18, 1.4, WOOD);
        stick(ctx, ox, -12, ox + 3, -18, 1.4, WOOD);
        ctx.strokeStyle = "#5a3a22";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(ox - 3, -18);
        ctx.lineTo(ox - 2 + kick, -15);
        ctx.lineTo(ox + 3, -18);
        ctx.stroke();
      }
      break;
    }
    case 2: {
      // máy bắn đá lớn: khung chữ A + cần dài + đối trọng
      poly(ctx, [-11, -1, -2, -24, 2, -24, 11, -1, 7, -1, 0, -18, -7, -1]);
      paint(ctx, WOOD, 1);
      ctx.save();
      ctx.translate(0, -22);
      ctx.rotate(-1.15 + fire * 1.4);
      rrect(ctx, -1.6, -26, 3.2, 34, 1);
      paint(ctx, shade(WOOD, 0.1), 0.9);
      rrect(ctx, -5, 6, 10, 7, 1);
      paint(ctx, "#6d6a64", 0.9);
      circ(ctx, 0, -27, 4.5);
      paint(ctx, "#8f877a", 0.9);
      ctx.restore();
      break;
    }
    // --- Đại Việt
    case 3: {
      // nỏ liên châu
      rrect(ctx, -6, -8, 12, 8, 1);
      paint(ctx, WOOD, 1);
      rrect(ctx, -8 + kick, -12, 22, 4, 1);
      paint(ctx, shade(WOOD, 0.1), 1);
      ctx.beginPath();
      ctx.arc(10 + kick, -10, 9, -Math.PI / 2, Math.PI / 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = "#8a5a2b";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      stick(ctx, 10 + kick, -19, 0 + kick + fire * 6, -10, 0.6, "#efe6cf");
      stick(ctx, 10 + kick, -1, 0 + kick + fire * 6, -10, 0.6, "#efe6cf");
      break;
    }
    case 4: {
      // giàn hoả tiễn: hộp ống bắn nghiêng
      ctx.save();
      ctx.translate(0, -6);
      ctx.rotate(-0.35);
      rrect(ctx, -10, -8, 20, 12, 1.5);
      paint(ctx, c.dark, 1);
      ctx.fillStyle = "#2a1a10";
      for (let i = 0; i < 3; i++) {
        circ(ctx, 7, -5 + i * 3.5, 1.3);
        ctx.fill();
      }
      ctx.restore();
      stick(ctx, -6, -1, -4, -6, 1.6, WOOD);
      stick(ctx, 6, -1, 4, -8, 1.6, WOOD);
      break;
    }
    case 5: {
      // máy phóng đá thành: khung lớn có mái che
      rrect(ctx, -12, -18, 24, 17, 1);
      paint(ctx, WOOD, 1.1);
      roof2(ctx, -15, 15, -18, 7, "#4a3a3a");
      ctx.save();
      ctx.translate(2, -12);
      ctx.rotate(-1.0 + fire * 1.2);
      rrect(ctx, -1.5, -22, 3, 24, 1);
      paint(ctx, shade(WOOD, 0.15), 0.9);
      circ(ctx, 0, -23, 4);
      paint(ctx, "#8f877a", 0.9);
      ctx.restore();
      break;
    }
    // --- Hoả Khí
    case 6: {
      // pháo đài hoả hổ: pháo đồng ngắn
      cannonBarrel(ctx, -2 + kick, -7, 20, 4.5, -0.15);
      circ(ctx, -1, -3, 5);
      paint(ctx, WOOD, 1);
      break;
    }
    case 7: {
      // súng hoả mai bàn xoay
      stick(ctx, 0, -1, 0, -9, 2, IRON_C);
      ctx.save();
      ctx.translate(kick, -10);
      rrect(ctx, -8, -2.5, 10, 5, 1.5);
      paint(ctx, "#6b4423", 1);
      rrect(ctx, 0, -1.6, 16, 3.2, 1);
      paint(ctx, "#3a3c42", 0.9);
      rrect(ctx, 0, 1.6, 14, 2.4, 1);
      paint(ctx, "#3a3c42", 0.8);
      ctx.restore();
      break;
    }
    case 8: {
      // đại pháo thần công
      cannonBarrel(ctx, -4 + kick, -9, 28, 6.5, -0.18);
      circ(ctx, -4, -4, 6.5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.strokeStyle = "#7a4e2a";
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
    // --- Cơ Khí
    case 9: {
      // tháp phóng điện: cuộn dây + quả cầu
      rrect(ctx, -3.5, -26, 7, 26, 1);
      paint(ctx, "#8a96a8", 1);
      for (const yy of [-8, -14, -20]) {
        rrect(ctx, -8, yy, 16, 3, 1);
        paint(ctx, "#c49a52", 0.8);
      }
      orb(ctx, 0, -31, 5.5, c, time, fire);
      break;
    }
    case 10: {
      // súng máy hơi nước: nòng chùm quay
      rrect(ctx, -9, -11, 12, 10, 2);
      paint(ctx, "#5e6b80", 1);
      ctx.save();
      ctx.translate(3 + kick, -6);
      const spin = time * (fire > 0 ? 30 : 2);
      for (let i = 0; i < 3; i++) {
        const oy = Math.sin(spin + (i * Math.PI * 2) / 3) * 2.4;
        rrect(ctx, 0, oy - 1, 16, 2, 1);
        paint(ctx, "#3d4656", 0.7);
      }
      ctx.restore();
      gear(ctx, -4, -6, 3.5, time * 3);
      break;
    }
    case 11: {
      // pháo điện từ: hai thanh ray dài + vòng từ
      ctx.save();
      ctx.translate(kick, -8);
      ctx.rotate(-0.12);
      rrect(ctx, -10, -5, 32, 3, 1);
      paint(ctx, "#8a96a8", 0.9);
      rrect(ctx, -10, 2, 32, 3, 1);
      paint(ctx, "#8a96a8", 0.9);
      for (const xx of [-2, 6, 14]) {
        rrect(ctx, xx, -6.5, 3, 13, 1);
        paint(ctx, "#c49a52", 0.8);
      }
      ctx.fillStyle = c.glow;
      ctx.globalAlpha =
        0.4 + 0.6 * Math.max(fire, 0.5 + 0.5 * Math.sin(time * 6));
      ctx.fillRect(-8, -1.5, 30, 3);
      ctx.globalAlpha = 1;
      ctx.restore();
      rrect(ctx, -10, -6, 12, 6, 1.5);
      paint(ctx, "#5e6b80", 1);
      break;
    }
    // --- Tinh Tú
    case 12: {
      // tháp laser: trụ trắng + đầu phát có thấu kính
      poly(ctx, [-6, -1, -4, -16, 4, -16, 6, -1]);
      paint(ctx, "#e4ebf4", 1);
      ctx.save();
      ctx.translate(0, -19);
      ctx.rotate(-0.1);
      rrect(ctx, -7 + kick, -4, 18, 8, 4);
      paint(ctx, "#e4ebf4", 1);
      ctx.fillStyle = c.main;
      ctx.fillRect(-5 + kick, -1, 10, 2);
      circ(ctx, 11 + kick, 0, 3.2);
      paint(ctx, c.glow, 0.9);
      ctx.restore();
      if (fire > 0.2) {
        ctx.fillStyle = c.glow;
        ctx.globalAlpha = fire * 0.6;
        circ(ctx, 12, -20, 6 * fire);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      break;
    }
    case 13: {
      // súng xung ion: thân gọn, hai nòng có vòng sáng quay
      rrect(ctx, -8, -12, 13, 11, 3);
      paint(ctx, "#e4ebf4", 1);
      for (const oy of [-9.5, -4.5]) {
        rrect(ctx, 3 + kick, oy - 1.4, 13, 2.8, 1.2);
        paint(ctx, "#5a6478", 0.8);
        const ring = (time * (fire > 0 ? 8 : 1.5)) % 1;
        ctx.fillStyle = c.glow;
        ctx.fillRect(4 + kick + ring * 10, oy - 1.6, 1.4, 3.2);
      }
      circ(ctx, -2, -6.5, 2.4);
      paint(ctx, c.glow, 0.8);
      break;
    }
    case 14: {
      // pháo plasma: cầu năng lượng giữa ba cuộn từ
      rrect(ctx, -9, -8, 18, 7, 2);
      paint(ctx, "#5a6478", 1);
      for (const [x, y, a] of [
        [-8, -14, -0.6],
        [8, -14, 0.6],
        [0, -24, 0],
      ] as const) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        rrect(ctx, -2.5, -4, 5, 9, 2);
        paint(ctx, "#e4ebf4", 0.9);
        ctx.fillStyle = c.main;
        ctx.fillRect(-2.5, -1, 5, 1.6);
        ctx.restore();
      }
      orb(ctx, 0, -15, 4.5 + fire * 2, c, time, fire);
      break;
    }
    default:
      break;
  }
  // lửa đầu nòng cho súng / pháo
  if (fire > 0.4 && era === 2) {
    const mx = type === 2 ? 26 : 18;
    ctx.globalAlpha = fire;
    ctx.fillStyle = "#ffd27a";
    poly(ctx, [mx, -14, mx + 8, -10, mx, -6]);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

const IRON_C = "#4d525c";

function cannonBarrel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  r: number,
  ang: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(len, -r * 0.75);
  ctx.lineTo(len, r * 0.75);
  ctx.lineTo(0, r);
  ctx.arc(0, 0, r, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  paint(ctx, "#b8873a", 1.1);
  ctx.fillStyle = "rgba(255,240,200,0.45)";
  ctx.fillRect(0, -r * 0.7, len - 1, 1.4);
  for (const k of [0.35, 0.95]) {
    rrect(ctx, len * k - 1.5, -r, 3, r * 2, 1);
    paint(ctx, "#8a6228", 0.8);
  }
  ctx.restore();
}

function orb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  c: Colors,
  time: number,
  fire: number,
) {
  const a = 0.55 + 0.45 * Math.max(fire, Math.sin(time * 9) * 0.5 + 0.5);
  ctx.fillStyle = c.glow;
  ctx.globalAlpha = a * 0.45;
  circ(ctx, x, y, r * 1.9);
  ctx.fill();
  ctx.globalAlpha = 1;
  circ(ctx, x, y, r);
  paint(ctx, c.glow, 1);
  circ(ctx, x - r * 0.3, y - r * 0.3, r * 0.35);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fill();
}

function roof2(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  hgt: number,
  color: string,
) {
  ctx.beginPath();
  ctx.moveTo(x0 - 3, y - 2);
  ctx.quadraticCurveTo(x0 + 2, y + 1, x0 + 6, y);
  ctx.lineTo(x1 - 6, y);
  ctx.quadraticCurveTo(x1 - 2, y + 1, x1 + 3, y - 2);
  ctx.lineTo(x1 - 6, y - hgt);
  ctx.lineTo(x0 + 6, y - hgt);
  ctx.closePath();
  paint(ctx, color, 1);
}
