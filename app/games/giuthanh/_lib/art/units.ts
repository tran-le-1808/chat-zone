/**
 * VẼ QUÂN: lính bộ (cận chiến / tầm xa) và quân hạng nặng của 5 thời đại.
 * Mọi hàm vẽ quay mặt về +x, gốc toạ độ ở chân (mặt đất), y âm là phía trên.
 */
import { unitDef, type Side, type Unit } from "../game";
import {
  circ,
  ell,
  gear,
  INK,
  limb2,
  outline,
  paint,
  poly,
  rrect,
  shade,
  shaded,
  SIDE_COLORS,
  SKIN,
  stick,
} from "./paint";

const WOOD = "#7a5230";
const BRONZE = "#c99a45";
const STEEL = "#d5dbe4";
const IRON = "#4d525c";

interface Look {
  tunic: string;
  pants: string;
  skin: string;
  boot: string;
  hair: string;
}

const ARMOR4 = "#e4ebf4";

function lookOf(era: number, side: Side): Look {
  const c = SIDE_COLORS[side];
  switch (era) {
    case 0:
      return {
        tunic: c.main,
        pants: "#8a5a32",
        skin: SKIN,
        boot: "#c98f62",
        hair: "#2a1c14",
      };
    case 1:
      return {
        tunic: c.main,
        pants: "#3d3431",
        skin: SKIN,
        boot: "#3a2a1e",
        hair: "#1e1410",
      };
    case 2:
      return {
        tunic: c.main,
        pants: "#ece4cf",
        skin: SKIN,
        boot: "#2b2220",
        hair: "#3a2516",
      };
    case 3:
      return {
        tunic: "#8792a6",
        pants: "#5d6878",
        skin: "#aab5c7",
        boot: "#3d4656",
        hair: "#5d6878",
      };
    default:
      return {
        tunic: ARMOR4,
        pants: "#3a4256",
        skin: SKIN,
        boot: "#2a3040",
        hair: "#1e1410",
      };
  }
}

/** Nhịp ra đòn: 0 → 1 → 0 trong `dur` giây sau đòn gần nhất */
function strikeOf(u: Unit, time: number, dur: number) {
  const since = time - u.lastHit;
  return since >= 0 && since < dur ? Math.sin((since / dur) * Math.PI) : 0;
}

/** Bàn tay tròn có viền */
function hand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  col: string,
) {
  circ(ctx, x, y, r);
  paint(ctx, col, 0.9);
}

// ---------------------------------------------------------------- lính bộ

export function drawSoldier(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  h: number,
  time: number,
  side: Side,
) {
  const c = SIDE_COLORS[side];
  const def = unitDef(u);
  const era = u.era;
  const L = lookOf(era, side);
  const moving = !u.attacking;
  const p = u.walked * 0.17;
  const strike = strikeOf(u, time, 0.3);
  const bob = moving ? Math.abs(Math.cos(p)) * 1.3 : 0;
  // tỉ lệ "chibi": đầu to, thân gọn
  const r = h * 0.185;
  const headY = -h + r * 1.02;
  const shY = headY + r * 1.05;
  const hipY = -h * 0.4;
  const seg = -hipY / 2 - 0.4;
  const limbW = Math.max(3.2, h * 0.115);
  const tw = h * 0.165;
  const ranged = def.role === "ranged";
  const gun = ranged && era >= 2;
  const robot = era === 3;
  const fierce = u.attacking;

  ctx.save();
  ctx.translate(0, -bob);

  // --- áo choàng / khăn bay phía sau (Đại Việt cận chiến, Tinh Tú)
  if ((era === 1 && !ranged) || era === 4) {
    const wave = moving
      ? 3 + Math.sin(p * 2) * 2
      : 1 + Math.sin(time * 4) * 0.8;
    ctx.beginPath();
    ctx.moveTo(-tw + 1, shY);
    ctx.quadraticCurveTo(
      -tw - 5 - wave,
      (shY + hipY) / 2,
      -tw - 4 - wave * 1.6,
      hipY + 7,
    );
    ctx.lineTo(-tw - wave * 0.6, hipY + 4);
    ctx.quadraticCurveTo(-tw + 1, (shY + hipY) / 2 + 3, 0, shY + 1);
    ctx.closePath();
    paint(ctx, era === 4 ? c.main : c.dark, 1);
  }

  // --- chân (chân sau tối hơn)
  const leg = (q: number, back: boolean) => {
    let a1: number;
    let a2: number;
    if (moving) {
      a1 = Math.sin(q) * 0.62;
      a2 = a1 - (0.1 + 0.65 * Math.max(0, Math.cos(q)));
    } else {
      a1 = back ? -0.32 : 0.34;
      a2 = back ? -0.44 : 0.1;
    }
    const col = back ? shade(L.pants, -0.22) : L.pants;
    const e = limb2(ctx, back ? -2 : 2, hipY, seg, a1, seg, a2, limbW, col);
    // ốp gối (Đại Việt, Tinh Tú)
    if (era === 1 || era === 4) {
      circ(ctx, e.kx, e.ky, limbW * 0.55);
      paint(ctx, era === 4 ? ARMOR4 : shade(c.main, back ? -0.3 : -0.1), 0.8);
    }
    // giày có đế
    const bc = back ? shade(L.boot, -0.2) : L.boot;
    rrect(
      ctx,
      e.x - limbW * 0.55,
      e.y - limbW * 0.55,
      limbW * 1.7,
      limbW * 0.85,
      [limbW * 0.4, limbW * 0.6, 1, 1],
    );
    paint(ctx, bc, 1);
    if (era !== 0) {
      ctx.fillStyle = shade(L.boot, -0.45);
      ctx.fillRect(e.x - limbW * 0.55, e.y + limbW * 0.15, limbW * 1.7, 0.9);
    }
  };
  leg(p + Math.PI, true);

  // --- tay sau
  const sleeveBack = shade(L.tunic, -0.25);
  let backHand;
  if (gun)
    backHand = limb2(
      ctx,
      -1,
      shY + 2,
      h * 0.17,
      0.95,
      h * 0.16,
      1.95,
      limbW * 0.9,
      sleeveBack,
    );
  else if (ranged && era === 1)
    backHand = limb2(
      ctx,
      -1,
      shY + 2,
      h * 0.17,
      1.45 - strike * 0.3,
      h * 0.16,
      2.3 - strike * 0.5,
      limbW * 0.9,
      sleeveBack,
    );
  else {
    const a = moving ? -Math.sin(p) * 0.6 : -0.25;
    backHand = limb2(
      ctx,
      -1,
      shY + 2,
      h * 0.17,
      a,
      h * 0.16,
      a + 0.5,
      limbW * 0.9,
      sleeveBack,
    );
  }
  hand(
    ctx,
    backHand.x,
    backHand.y,
    limbW * 0.58,
    shade(robot ? L.skin : era === 4 ? ARMOR4 : L.skin, -0.15),
  );

  // khiên đồng Đông Sơn của lính giáo đeo bên tay sau
  if (era === 0 && def.role === "melee") {
    ell(ctx, backHand.x - 1, backHand.y - 2, h * 0.11, h * 0.18);
    paint(ctx, BRONZE, 1.1);
    ell(ctx, backHand.x - 1, backHand.y - 2, h * 0.06, h * 0.11);
    ctx.strokeStyle = shade(BRONZE, -0.35);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // hoạ tiết mặt trời trên khiên
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.moveTo(backHand.x - 1, backHand.y - 2);
      ctx.lineTo(
        backHand.x - 1 + Math.cos(a) * h * 0.045,
        backHand.y - 2 + Math.sin(a) * h * 0.075,
      );
    }
    ctx.stroke();
    circ(ctx, backHand.x - 1, backHand.y - 2, 1.4);
    ctx.fillStyle = c.trim;
    ctx.fill();
  }

  leg(p, false);

  // --- thân: vai rộng, eo thon
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-tw, shY + tw * 0.5);
    ctx.quadraticCurveTo(-tw, shY - 1, -tw * 0.3, shY - 1);
    ctx.lineTo(tw * 0.3, shY - 1);
    ctx.quadraticCurveTo(tw, shY - 1, tw, shY + tw * 0.5);
    ctx.lineTo(tw * 0.85, hipY + 3);
    ctx.lineTo(-tw * 0.85, hipY + 3);
    ctx.closePath();
  };
  shaded(ctx, torso, L.tunic, { x0: -tw, x1: tw, y0: shY - 1, y1: hipY + 3 });
  const midY = (shY + hipY) / 2;
  switch (era) {
    case 0: {
      // đĩa đồng che ngực + dây chéo
      ctx.strokeStyle = c.trim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-tw * 0.8, shY + 1);
      ctx.lineTo(tw * 0.75, hipY);
      ctx.stroke();
      circ(ctx, tw * 0.25, midY - 1, tw * 0.42);
      paint(ctx, BRONZE, 0.9);
      circ(ctx, tw * 0.25, midY - 1, tw * 0.16);
      ctx.fillStyle = shade(BRONZE, -0.3);
      ctx.fill();
      break;
    }
    case 1: {
      // giáp vảy + vai giáp
      ctx.strokeStyle = shade(L.tunic, -0.35);
      ctx.lineWidth = 0.8;
      for (let y = shY + 4; y < hipY - 1; y += 3)
        for (
          let x = -tw * 0.7 + ((y | 0) % 2 ? 0 : 1.5);
          x < tw * 0.7;
          x += 3
        ) {
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI);
          ctx.stroke();
        }
      ell(ctx, tw * 0.55, shY + 2, tw * 0.55, tw * 0.38, -0.2);
      paint(ctx, "#d8b25a", 0.9);
      break;
    }
    case 2: {
      // áo khoác: cổ áo, hàng cúc, dây đeo chéo
      ctx.strokeStyle = "#f3ecd8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-tw * 0.85, shY + 2);
      ctx.lineTo(tw * 0.8, hipY - 1);
      ctx.stroke();
      ctx.fillStyle = "#e8c46a";
      for (let y = shY + 4; y < hipY - 2; y += 3.4) {
        ctx.beginPath();
        ctx.arc(tw * 0.45, y, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      rrect(ctx, -tw * 0.6, shY - 1.6, tw * 1.3, 2.6, 1);
      paint(ctx, c.trim, 0.7);
      break;
    }
    case 3: {
      // giáp ngực thép, dải màu phe + lõi sáng
      ctx.fillStyle = c.main;
      ctx.fillRect(-tw * 0.9, shY + 1, tw * 1.8, 3.5);
      ctx.fillRect(-tw * 0.8, hipY - 4, tw * 1.6, 2.5);
      ctx.fillStyle = c.glow;
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 6 + u.id);
      circ(ctx, tw * 0.2, midY, 2.4);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = INK;
      for (const [x, y] of [
        [-tw * 0.6, shY + 7],
        [tw * 0.6, shY + 7],
      ]) {
        circ(ctx, x, y, 0.7);
        ctx.fill();
      }
      break;
    }
    default: {
      // giáp trắng Tinh Tú: vạch màu phe + lõi năng lượng
      ctx.strokeStyle = c.main;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-tw * 0.7, shY + 2);
      ctx.lineTo(0, midY + 1);
      ctx.lineTo(tw * 0.7, shY + 2);
      ctx.stroke();
      ctx.fillStyle = c.glow;
      ctx.globalAlpha = 0.45;
      circ(ctx, tw * 0.15, midY + 2, 3.6);
      ctx.fill();
      ctx.globalAlpha = 1;
      circ(ctx, tw * 0.15, midY + 2, 1.9);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ell(ctx, tw * 0.55, shY + 2, tw * 0.6, tw * 0.4, -0.2);
      paint(ctx, ARMOR4, 0.9);
      ctx.fillStyle = c.main;
      ctx.fillRect(tw * 0.2, shY + 1.4, tw * 0.7, 1.3);
    }
  }
  // thắt lưng
  rrect(ctx, -tw * 0.9, hipY - 1.5, tw * 1.8, 3, 1);
  paint(
    ctx,
    robot ? "#c49a52" : era === 0 ? BRONZE : era === 4 ? "#5a6478" : "#5a3a22",
    0.9,
  );
  if (!robot) {
    rrect(ctx, tw * 0.15, hipY - 2, 3, 4, 0.8);
    paint(ctx, era === 4 ? c.glow : "#e8c46a", 0.6);
  }
  if (era === 0) {
    // váy lông chim
    for (let i = -3; i <= 3; i++) {
      poly(ctx, [
        i * 2.2 - 1.1,
        hipY + 1,
        i * 2.2 + 1.1,
        hipY + 1,
        i * 2.2 + 0.4,
        hipY + 6.5 + (i % 2) * 1.5,
      ]);
      paint(ctx, i % 2 ? c.trim : "#f3e7c4", 0.7);
    }
  }

  // --- đầu
  drawHead(ctx, era, r, headY, L, c, time, u.id, fierce);

  // --- tay trước + vũ khí
  const sleeve = L.tunic;
  const handCol = era === 4 ? ARMOR4 : L.skin;
  if (def.role === "melee") {
    if (era === 0) {
      // giáo đồng: cầm ngang, đâm tới
      const a1 = 1.05 + strike * 0.45;
      const hd = limb2(
        ctx,
        1,
        shY + 2,
        h * 0.17,
        a1,
        h * 0.16,
        1.55,
        limbW,
        sleeve,
      );
      const x0 = hd.x - h * 0.55 + strike * 4;
      const x1 = hd.x + h * 0.52 + strike * 4;
      stick(ctx, x0, hd.y + 2, x1, hd.y - 1.5, 1.5, WOOD);
      // tua đỏ dưới mũi giáo
      ctx.fillStyle = c.main;
      poly(ctx, [x1 - 3, hd.y - 1.2, x1 - 1, hd.y - 1.4, x1 - 2, hd.y + 3.5]);
      ctx.fill();
      poly(ctx, [x1 - 1, hd.y - 4, x1 + h * 0.2, hd.y - 1.8, x1 - 1, hd.y + 1]);
      paint(ctx, BRONZE, 0.9);
      hand(ctx, hd.x, hd.y, limbW * 0.62, handCol);
    } else {
      if (era === 2) {
        // khiên lớn phía trước thân
        rrect(ctx, tw * 0.35, -h * 0.66, h * 0.21, h * 0.4, [
          h * 0.1,
          h * 0.1,
          h * 0.12,
          h * 0.12,
        ]);
        paint(ctx, BRONZE, 1.2);
        rrect(ctx, tw * 0.35 + 2, -h * 0.62, h * 0.21 - 4, h * 0.32, h * 0.08);
        ctx.strokeStyle = shade(BRONZE, -0.35);
        ctx.lineWidth = 0.9;
        ctx.stroke();
        circ(ctx, tw * 0.35 + h * 0.105, -h * 0.46, 2.1);
        paint(ctx, c.trim, 0.8);
      }
      // vung đao / kiếm / gậy điện / kiếm plasma: giơ cao rồi chém xuống
      const a1 = u.attacking
        ? 1.25 + (1 - strike) * 1.25
        : 0.35 - Math.sin(p) * 0.4;
      const a2 = a1 + 0.35;
      const hd = limb2(
        ctx,
        1,
        shY + 2,
        h * 0.17,
        a1,
        h * 0.16,
        a2,
        limbW,
        sleeve,
      );
      ctx.save();
      ctx.translate(hd.x, hd.y);
      ctx.rotate(-(a2 + 0.6));
      if (era === 1) {
        // đao: lưỡi cong, tua màu phe
        stick(ctx, 0, -h * 0.06, 0, h * 0.14, 1.6, WOOD);
        ctx.beginPath();
        ctx.moveTo(-1.4, h * 0.12);
        ctx.quadraticCurveTo(h * 0.17, h * 0.34, h * 0.02, h * 0.66);
        ctx.quadraticCurveTo(h * 0.02, h * 0.38, 1.4, h * 0.12);
        ctx.closePath();
        paint(ctx, STEEL, 0.9);
        ctx.strokeStyle = "rgba(255,255,255,0.8)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(0.6, h * 0.16);
        ctx.quadraticCurveTo(h * 0.1, h * 0.34, h * 0.03, h * 0.56);
        ctx.stroke();
        rrect(ctx, -2.8, h * 0.1, 5.6, 1.9, 0.8);
        paint(ctx, c.trim, 0.7);
        ctx.fillStyle = c.main;
        poly(ctx, [0, -h * 0.06, -2.5, -h * 0.16, 1.5, -h * 0.14]);
        ctx.fill();
      } else if (era === 2) {
        // gươm ngắn
        poly(ctx, [
          -1.3,
          h * 0.08,
          1.3,
          h * 0.08,
          1,
          h * 0.42,
          0,
          h * 0.47,
          -1,
          h * 0.42,
        ]);
        paint(ctx, STEEL, 0.9);
        rrect(ctx, -3, h * 0.06, 6, 1.9, 0.8);
        paint(ctx, "#d8b25a", 0.7);
      } else if (era === 3) {
        // gậy điện
        rrect(ctx, -1.6, -h * 0.05, 3.2, h * 0.5, 1.2);
        paint(ctx, "#5e6b80", 0.9);
        ctx.fillStyle = c.glow;
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 14 + u.id);
        circ(ctx, 0, h * 0.47, 3.2);
        ctx.fill();
        ctx.globalAlpha = 1;
        circ(ctx, 0, h * 0.47, 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      } else {
        // kiếm plasma: chuôi trắng + lưỡi sáng
        rrect(ctx, -1.6, -h * 0.06, 3.2, h * 0.14, 1);
        paint(ctx, "#5a6478", 0.8);
        rrect(ctx, -3, h * 0.07, 6, 1.8, 0.8);
        paint(ctx, ARMOR4, 0.7);
        ctx.fillStyle = c.glow;
        ctx.globalAlpha = 0.5;
        rrect(ctx, -2.6, h * 0.09, 5.2, h * 0.62, 2.6);
        ctx.fill();
        ctx.globalAlpha = 1;
        rrect(ctx, -1, h * 0.1, 2, h * 0.58, 1);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }
      ctx.restore();
      hand(ctx, hd.x, hd.y, limbW * 0.62, handCol);
    }
  } else if (era === 0) {
    // ná: tay giơ cao quay dây
    const hd = limb2(
      ctx,
      1,
      shY + 2,
      h * 0.17,
      2.6,
      h * 0.15,
      2.9,
      limbW,
      sleeve,
    );
    const a = time * (u.attacking ? 16 : 3) + u.id;
    const sx = hd.x + Math.cos(a) * h * 0.22;
    const sy = hd.y + Math.sin(a) * h * 0.12;
    ctx.strokeStyle = "#5a3a22";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(hd.x, hd.y);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    circ(ctx, sx, sy, 2.1);
    paint(ctx, "#9a9184", 0.8);
    hand(ctx, hd.x, hd.y, limbW * 0.62, handCol);
  } else if (era === 1) {
    // cung: tay trước đẩy cung, tay sau kéo dây
    const hd = limb2(
      ctx,
      1,
      shY + 2,
      h * 0.18,
      1.55,
      h * 0.17,
      1.6,
      limbW,
      sleeve,
    );
    const br = h * 0.32;
    ctx.beginPath();
    ctx.arc(hd.x - br * 0.55, hd.y, br, -0.95, 0.95);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.strokeStyle = "#8a5a2b";
    ctx.lineWidth = 2;
    ctx.stroke();
    const top = {
      x: hd.x - br * 0.55 + Math.cos(-0.95) * br,
      y: hd.y + Math.sin(-0.95) * br,
    };
    const bot = { x: top.x, y: hd.y - Math.sin(-0.95) * br };
    const pull = backHand.x;
    ctx.strokeStyle = "#efe6cf";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(pull, hd.y);
    ctx.lineTo(bot.x, bot.y);
    ctx.stroke();
    if (strike < 0.5) {
      stick(ctx, pull, hd.y, hd.x + h * 0.12, hd.y, 0.9, WOOD);
      poly(ctx, [
        hd.x + h * 0.12,
        hd.y - 1.6,
        hd.x + h * 0.12 + 3.5,
        hd.y,
        hd.x + h * 0.12,
        hd.y + 1.6,
      ]);
      paint(ctx, STEEL, 0.6);
    }
    hand(ctx, hd.x, hd.y, limbW * 0.62, handCol);
  } else {
    // súng hoả mai / súng tia sét / súng laser: kê ngang vai, giật lùi khi bắn
    const recoil = -strike * 2.5;
    const gy = shY + 4;
    ctx.save();
    ctx.translate(recoil, 0);
    if (era === 2) {
      poly(ctx, [
        -h * 0.16,
        gy + 3,
        -h * 0.02,
        gy - 1.5,
        h * 0.2,
        gy - 1.5,
        h * 0.2,
        gy + 1.5,
        0,
        gy + 1.5,
        -h * 0.12,
        gy + 5,
      ]);
      paint(ctx, "#6b4423", 1);
      rrect(ctx, h * 0.12, gy - 1.6, h * 0.58, 2.4, 1);
      paint(ctx, "#3a3c42", 0.9);
      rrect(ctx, h * 0.66, gy - 2.6, 1.6, 1.4, 0.4);
      paint(ctx, "#3a3c42", 0.5);
    } else if (era === 3) {
      rrect(ctx, -h * 0.12, gy - 2.6, h * 0.42, 5.2, 2);
      paint(ctx, "#5e6b80", 1);
      rrect(ctx, h * 0.28, gy - 1.4, h * 0.3, 2.8, 1);
      paint(ctx, "#3d4656", 0.9);
      ctx.fillStyle = c.glow;
      for (let i = 0; i < 3; i++) ctx.fillRect(i * 3, gy - 1.6, 1.6, 3.2);
    } else {
      // súng laser trắng thuôn
      poly(ctx, [
        -h * 0.14,
        gy + 3.5,
        -h * 0.1,
        gy - 2.8,
        h * 0.36,
        gy - 2.8,
        h * 0.5,
        gy - 0.8,
        h * 0.5,
        gy + 1.6,
        h * 0.08,
        gy + 2.2,
        0,
        gy + 5,
      ]);
      paint(ctx, ARMOR4, 1);
      ctx.fillStyle = c.glow;
      ctx.fillRect(-h * 0.04, gy - 1.2, h * 0.38, 1.4);
      rrect(ctx, h * 0.5, gy - 1.3, h * 0.12, 2.4, 1);
      paint(ctx, "#5a6478", 0.8);
    }
    ctx.restore();
    const hd = limb2(
      ctx,
      1,
      shY + 2,
      h * 0.17,
      1.2,
      h * 0.16,
      1.75,
      limbW,
      sleeve,
    );
    hand(ctx, hd.x, hd.y, limbW * 0.62, handCol);
    if (strike > 0.3) {
      const mx = h * (era === 4 ? 0.64 : 0.72) + recoil;
      ctx.fillStyle = era >= 3 ? c.glow : "#ffd27a";
      ctx.globalAlpha = strike;
      poly(ctx, [
        mx,
        gy - 4 * strike,
        mx + 7 * strike,
        gy,
        mx,
        gy + 4 * strike,
        mx + 2,
        gy,
      ]);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

/** Đầu: tóc sau, mặt (mắt có lòng trắng, lông mày, miệng), tai, rồi mũ */
function drawHead(
  ctx: CanvasRenderingContext2D,
  era: number,
  r: number,
  headY: number,
  L: Look,
  c: (typeof SIDE_COLORS)[Side],
  time: number,
  id: number,
  fierce: boolean,
) {
  const cx = 1;
  if (era === 3) {
    // đầu người máy: hộp bo tròn + kính chắn
    rrect(ctx, cx - r, headY - r, r * 2, r * 1.9, r * 0.55);
    paint(ctx, L.skin, 1.2);
    rrect(ctx, cx - r * 0.1, headY - r * 0.45, r * 1.05, r * 0.6, r * 0.28);
    paint(ctx, "#2a3142", 0.9);
    ctx.fillStyle = c.glow;
    ctx.fillRect(cx + r * 0.08, headY - r * 0.25, r * 0.75, r * 0.2);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(cx - r * 0.75, headY - r * 0.8, r * 0.5, r * 0.18);
    rrect(ctx, cx - r * 0.9, headY - r * 0.1, r * 0.4, r * 0.5, r * 0.12);
    paint(ctx, "#c49a52", 0.8);
    drawHat(ctx, era, r, headY, c, time, id);
    return;
  }
  // tóc phía sau (+ búi tóc thời Văn Lang)
  circ(ctx, cx - r * 0.22, headY - r * 0.08, r * 1.0);
  paint(ctx, L.hair, 1.1);
  if (era === 0) {
    circ(ctx, cx - r * 1.05, headY - r * 0.35, r * 0.38);
    paint(ctx, L.hair, 1);
  }
  // mặt
  circ(ctx, cx, headY, r);
  paint(ctx, L.skin, 1.25);
  // tóc mái
  ctx.beginPath();
  ctx.arc(cx, headY, r, Math.PI * 0.98, Math.PI * 1.75);
  ctx.quadraticCurveTo(
    cx + r * 0.1,
    headY - r * 0.35,
    cx - r * 0.55,
    headY - r * 0.05,
  );
  ctx.closePath();
  paint(ctx, L.hair, 0.9);
  // tai
  ell(ctx, cx - r * 0.18, headY + r * 0.12, r * 0.2, r * 0.27);
  paint(ctx, shade(L.skin, -0.06), 0.9);
  // mắt: lòng trắng + con ngươi + đốm sáng
  const ex = cx + r * 0.5;
  const ey = headY - r * 0.02;
  ell(ctx, ex, ey, r * 0.2, r * 0.27);
  paint(ctx, "#ffffff", 0.8);
  circ(ctx, ex + r * 0.07, ey + r * 0.03, r * 0.13);
  ctx.fillStyle = "#2a1a12";
  ctx.fill();
  circ(ctx, ex + r * 0.11, ey - r * 0.04, r * 0.05);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  // lông mày (chau lại khi đánh)
  ctx.strokeStyle = L.hair;
  ctx.lineWidth = Math.max(1, r * 0.13);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(ex - r * 0.22, ey - r * (fierce ? 0.42 : 0.4));
  ctx.lineTo(ex + r * 0.22, ey - r * (fierce ? 0.28 : 0.42));
  ctx.stroke();
  // mũi
  ctx.strokeStyle = shade(L.skin, -0.3);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.92, headY + r * 0.05);
  ctx.lineTo(cx + r * 1.0, headY + r * 0.22);
  ctx.lineTo(cx + r * 0.88, headY + r * 0.26);
  ctx.stroke();
  // miệng: mím khi đi, há hét khi đánh
  if (fierce) {
    ell(ctx, cx + r * 0.6, headY + r * 0.52, r * 0.14, r * 0.12);
    paint(ctx, "#7a2a22", 0.7);
  } else {
    ctx.strokeStyle = "#7a3a2a";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.45, headY + r * 0.5);
    ctx.quadraticCurveTo(
      cx + r * 0.6,
      headY + r * 0.58,
      cx + r * 0.75,
      headY + r * 0.48,
    );
    ctx.stroke();
  }
  // má hồng
  ctx.fillStyle = "rgba(230,100,80,0.28)";
  circ(ctx, cx + r * 0.35, headY + r * 0.34, r * 0.2);
  ctx.fill();
  drawHat(ctx, era, r, headY, c, time, id);
}

function drawHat(
  ctx: CanvasRenderingContext2D,
  era: number,
  r: number,
  headY: number,
  c: (typeof SIDE_COLORS)[Side],
  time: number,
  id: number,
) {
  switch (era) {
    case 0: {
      // mũ lông chim Đông Sơn: vành đồng + chùm lông vểnh ra sau
      const sway = Math.sin(time * 3 + id) * 0.08;
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.translate(-r * 0.15, headY - r * 0.78);
        ctx.rotate(-0.45 - i * 0.24 + sway);
        ell(ctx, 0, -r * 1.05, r * 0.3, r * 1.08);
        paint(ctx, i % 2 ? c.trim : "#f6ecd0", 0.9);
        ctx.strokeStyle = "rgba(0,0,0,0.25)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.1);
        ctx.lineTo(0, -r * 1.9);
        ctx.stroke();
        ctx.restore();
      }
      rrect(ctx, -r * 0.95, headY - r * 0.98, r * 2.1, r * 0.46, r * 0.2);
      paint(ctx, BRONZE, 1);
      ctx.fillStyle = shade(BRONZE, -0.35);
      for (let i = 0; i < 4; i++)
        ctx.fillRect(
          -r * 0.7 + i * r * 0.5,
          headY - r * 0.86,
          r * 0.18,
          r * 0.2,
        );
      break;
    }
    case 1: {
      // nón chóp lá có viền + chóp màu phe + quai
      poly(ctx, [
        -r * 1.6,
        headY - r * 0.38,
        r * 0.15,
        headY - r * 2.1,
        r * 1.9,
        headY - r * 0.38,
      ]);
      paint(ctx, "#e6cd90", 1.1);
      ctx.fillStyle = "rgba(150,110,50,0.25)";
      poly(ctx, [
        -r * 1.6,
        headY - r * 0.38,
        r * 0.15,
        headY - r * 2.1,
        -r * 0.3,
        headY - r * 0.38,
      ]);
      ctx.fill();
      ctx.strokeStyle = "#b39256";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, headY - r * 0.8);
      ctx.lineTo(r * 1.05, headY - r * 0.8);
      ctx.moveTo(-r * 0.2, headY - r * 1.3);
      ctx.lineTo(r * 0.5, headY - r * 1.3);
      ctx.stroke();
      poly(ctx, [
        -r * 0.1,
        headY - r * 1.95,
        r * 0.15,
        headY - r * 2.45,
        r * 0.4,
        headY - r * 1.95,
      ]);
      paint(ctx, c.main, 0.8);
      ctx.strokeStyle = "#5a3a22";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(r * 0.9, headY - r * 0.4);
      ctx.quadraticCurveTo(r * 0.8, headY + r * 0.7, r * 0.3, headY + r * 0.85);
      ctx.stroke();
      break;
    }
    case 2: {
      // mũ trụ sắt có chóp + lông màu phe
      ctx.beginPath();
      ctx.arc(1, headY - r * 0.12, r * 1.08, Math.PI, 0);
      ctx.lineTo(1 + r * 1.4, headY - r * 0.05);
      ctx.lineTo(1 - r * 1.25, headY - r * 0.05);
      ctx.closePath();
      paint(ctx, IRON, 1.1);
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.fillRect(1 - r * 0.55, headY - r * 0.95, r * 0.6, r * 0.2);
      rrect(ctx, 1 - r * 1.2, headY - r * 0.2, r * 2.6, r * 0.22, r * 0.1);
      paint(ctx, "#d8b25a", 0.8);
      ctx.save();
      ctx.translate(1, headY - r * 1.1);
      ctx.rotate(-0.5 + Math.sin(time * 4 + id) * 0.06);
      ell(ctx, -r * 0.2, -r * 0.55, r * 0.28, r * 0.7);
      paint(ctx, c.main, 0.9);
      ctx.restore();
      break;
    }
    case 3: {
      // ăng-ten
      stick(
        ctx,
        -r * 0.2,
        headY - r * 0.95,
        -r * 0.6,
        headY - r * 1.95,
        0.8,
        "#9aa6b8",
      );
      circ(ctx, -r * 0.6, headY - r * 2.0, 1.6);
      ctx.fillStyle = c.glow;
      ctx.fill();
      break;
    }
    default: {
      // mũ giáp Tinh Tú: vỏ trắng ôm đầu, kính trong suốt phát sáng, vây màu phe
      ctx.beginPath();
      ctx.arc(1, headY - r * 0.05, r * 1.18, Math.PI * 0.62, Math.PI * 2.08);
      ctx.closePath();
      paint(ctx, ARMOR4, 1.2);
      ctx.fillStyle = c.glow;
      ctx.globalAlpha = 0.28;
      ell(ctx, 1 + r * 0.55, headY + r * 0.05, r * 0.62, r * 0.7);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = c.glow;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(1 + r * 0.55, headY + r * 0.05, r * 0.66, -1.3, 1.2);
      ctx.stroke();
      poly(ctx, [
        1 - r * 0.6,
        headY - r * 1.05,
        1 - r * 1.4,
        headY - r * 1.5,
        1 - r * 0.9,
        headY - r * 0.75,
      ]);
      paint(ctx, c.main, 0.9);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fillRect(1 - r * 0.4, headY - r * 0.95, r * 0.55, r * 0.14);
    }
  }
}

// ---------------------------------------------------------------- quân nặng

export function drawHeavy(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  time: number,
  side: Side,
) {
  const def = unitDef(u);
  const c = SIDE_COLORS[side];
  const moving = !u.attacking;
  const strike = strikeOf(u, time, 0.35);
  const w = def.w;
  const h = def.h;
  switch (u.era) {
    case 0:
      return drawElephant(ctx, u, w, h, moving, strike, time, c);
    case 1:
      return drawHorse(ctx, u, w, h, moving, strike, time, c, side);
    case 2:
      return drawCannon(ctx, u, w, h, strike, time, c, side);
    case 3:
      return drawMech(ctx, u, w, h, moving, strike, time, c);
    default:
      return drawDragon(ctx, u, w, h, moving, strike, time, c);
  }
}

type Colors = (typeof SIDE_COLORS)[Side];

function drawElephant(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  w: number,
  h: number,
  moving: boolean,
  strike: number,
  time: number,
  c: Colors,
) {
  const GREY = "#9a9ca6";
  const ph = u.walked * 0.1;
  const bob = moving ? Math.abs(Math.sin(ph)) * 1.2 : 0;
  ctx.save();
  ctx.translate(0, -bob);
  const legH = h * 0.36;
  const bodyY = -h * 0.52;
  const legs: [number, number][] = [
    [-w * 0.28, 1],
    [w * 0.2, 1],
    [-w * 0.16, 0],
    [w * 0.32, 0],
  ];
  // đuôi
  stick(
    ctx,
    -w * 0.46,
    bodyY - 2,
    -w * 0.54,
    bodyY + h * 0.18,
    1.4,
    shade(GREY, -0.2),
  );
  for (const [lx, back] of legs) {
    if (!back) continue;
    const q = ph + (lx > 0 ? 0 : Math.PI) + Math.PI / 2;
    const a = moving ? Math.sin(q) * 0.28 : 0;
    const col = back ? shade(GREY, -0.22) : GREY;
    ctx.save();
    ctx.translate(lx, -legH);
    ctx.rotate(-a);
    rrect(ctx, -w * 0.07, -4, w * 0.14, legH + 4 + bob, [2, 2, 3, 3]);
    paint(ctx, col, 1.2);
    ctx.fillStyle = "#e9e2d0";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * w * 0.04, legH + bob - 1, 1.2, Math.PI, 0);
      ctx.fill();
    }
    ctx.restore();
  }
  // thân (vẽ sau chân sau, trước chân trước)
  shaded(
    ctx,
    () => ell(ctx, 0, bodyY, w * 0.5, h * 0.25),
    GREY,
    { x0: -w * 0.5, x1: w * 0.5, y0: bodyY - h * 0.25, y1: bodyY + h * 0.25 },
    1.4,
  );
  // nếp da
  ctx.strokeStyle = shade(GREY, -0.3);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-w * 0.2 + i * 6, bodyY + h * 0.08, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  // chân trước vẽ lại phía trên thân
  for (const [lx, back] of legs) {
    if (back) continue;
    const q = ph + (lx > 0 ? 0 : Math.PI);
    const a = moving ? Math.sin(q) * 0.28 : 0;
    ctx.save();
    ctx.translate(lx, -legH);
    ctx.rotate(-a);
    rrect(
      ctx,
      -w * 0.07,
      -h * 0.08,
      w * 0.14,
      legH + h * 0.08 + bob,
      [3, 3, 3, 3],
    );
    paint(ctx, GREY, 1.2);
    ctx.fillStyle = "#e9e2d0";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(i * w * 0.04, legH + bob - 1, 1.2, Math.PI, 0);
      ctx.fill();
    }
    ctx.restore();
  }
  // bành (yên) có mái che
  const sx = -w * 0.08;
  rrect(ctx, sx - w * 0.26, bodyY - h * 0.33, w * 0.52, h * 0.14, 2);
  paint(ctx, c.main, 1.1);
  ctx.fillStyle = c.trim;
  for (let i = 0; i < 5; i++)
    ctx.fillRect(
      sx - w * 0.24 + i * w * 0.1,
      bodyY - h * 0.21,
      w * 0.05,
      h * 0.07,
    );
  stick(
    ctx,
    sx - w * 0.22,
    bodyY - h * 0.33,
    sx - w * 0.22,
    bodyY - h * 0.62,
    1,
    WOOD,
  );
  stick(
    ctx,
    sx + w * 0.22,
    bodyY - h * 0.33,
    sx + w * 0.22,
    bodyY - h * 0.62,
    1,
    WOOD,
  );
  // người cưỡi voi cầm giáo
  const ry = bodyY - h * 0.38;
  rrect(ctx, sx - 3.5, ry - 9, 7, 10, [3, 3, 1, 1]);
  paint(ctx, c.main, 1);
  circ(ctx, sx + 0.5, ry - 12.5, 3.6);
  paint(ctx, SKIN, 1);
  circ(ctx, sx + 2, ry - 13, 0.8);
  ctx.fillStyle = INK;
  ctx.fill();
  const thrust = strike * 6;
  stick(
    ctx,
    sx - 6 + thrust,
    ry - 2,
    sx + w * 0.45 + thrust,
    ry - 10,
    1.2,
    WOOD,
  );
  poly(ctx, [
    sx + w * 0.45 + thrust,
    ry - 12,
    sx + w * 0.58 + thrust,
    ry - 11,
    sx + w * 0.45 + thrust,
    ry - 8,
  ]);
  paint(ctx, BRONZE, 0.8);
  // mái che
  ctx.beginPath();
  ctx.moveTo(sx - w * 0.3, bodyY - h * 0.6);
  ctx.quadraticCurveTo(sx, bodyY - h * 0.85, sx + w * 0.3, bodyY - h * 0.6);
  ctx.closePath();
  paint(ctx, c.trim, 1);
  // đầu + tai vẫy + vòi
  const hx = w * 0.4;
  const hy = bodyY - h * 0.08;
  circ(ctx, hx, hy, h * 0.2);
  paint(ctx, GREY, 1.3);
  const flap = Math.sin(time * 4 + u.id) * 0.15;
  ell(ctx, hx - h * 0.1, hy + 1, h * 0.12, h * 0.17, 0.25 + flap);
  paint(ctx, shade(GREY, -0.12), 1.1);
  ell(ctx, hx - h * 0.1, hy + 1, h * 0.07, h * 0.11, 0.25 + flap);
  ctx.fillStyle = "rgba(220,140,140,0.35)";
  ctx.fill();
  circ(ctx, hx + h * 0.08, hy - h * 0.06, 1.3);
  ctx.fillStyle = INK;
  ctx.fill();
  // vòi
  const tr = strike;
  ctx.beginPath();
  ctx.moveTo(hx + h * 0.14, hy + h * 0.02);
  ctx.quadraticCurveTo(
    hx + h * 0.3 + tr * 6,
    hy + h * 0.15 - tr * 14,
    hx + h * 0.26 + tr * 10,
    hy + h * 0.42 - tr * 30,
  );
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7.2;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.strokeStyle = GREY;
  ctx.lineWidth = 5;
  ctx.stroke();
  // ngà
  ctx.beginPath();
  ctx.moveTo(hx + h * 0.08, hy + h * 0.12);
  ctx.quadraticCurveTo(
    hx + h * 0.28,
    hy + h * 0.24,
    hx + h * 0.36,
    hy + h * 0.1,
  );
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.strokeStyle = "#f6efdc";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // khăn trán màu phe
  ell(ctx, hx + 1, hy - h * 0.14, h * 0.12, h * 0.05, -0.2);
  paint(ctx, c.trim, 0.8);
  ctx.restore();
}

function drawHorse(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  w: number,
  h: number,
  moving: boolean,
  strike: number,
  time: number,
  c: Colors,
  side: Side,
) {
  const COAT = side === 0 ? "#8a5232" : "#6e5a4c";
  const MANE = "#2b1a12";
  const ph = u.walked * 0.15;
  const bob = moving ? Math.abs(Math.sin(ph)) * 2 : 0;
  ctx.save();
  ctx.translate(0, -bob);
  const bodyY = -h * 0.52;
  const hipY = bodyY + 2;
  const seg = h * 0.2;
  const horseLeg = (lx: number, q: number, back: boolean) => {
    let a1 = 0;
    let a2 = 0;
    if (moving) {
      a1 = Math.sin(q) * 0.55;
      a2 = a1 - 0.2 - Math.max(0, Math.cos(q)) * 0.9;
    }
    const col = back ? shade(COAT, -0.25) : COAT;
    const e = limb2(ctx, lx, hipY, seg, a1, seg + bob, a2, 3.4, col);
    rrect(ctx, e.x - 2.2, e.y - 1.5, 4.4, 2.6, 1);
    paint(ctx, "#2b2220", 0.8);
  };
  horseLeg(-w * 0.3, ph + Math.PI, true);
  horseLeg(w * 0.24, ph + Math.PI * 0.5, true);
  // đuôi
  const tailSw = Math.sin(time * 5 + u.id) * 0.15;
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, bodyY - 3);
  ctx.quadraticCurveTo(
    -w * 0.62,
    bodyY - 2 + tailSw * 20,
    -w * 0.58,
    bodyY + h * 0.22,
  );
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = MANE;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  // thân
  shaded(
    ctx,
    () => ell(ctx, 0, bodyY, w * 0.44, h * 0.15),
    COAT,
    { x0: -w * 0.44, x1: w * 0.44, y0: bodyY - h * 0.15, y1: bodyY + h * 0.15 },
    1.3,
  );
  // cổ + đầu
  const nod = moving ? Math.sin(ph * 2) * 1.2 : 0;
  ctx.beginPath();
  ctx.moveTo(w * 0.28, bodyY - h * 0.08);
  ctx.lineTo(w * 0.44, bodyY - h * 0.42 + nod);
  ctx.lineTo(w * 0.52, bodyY - h * 0.46 + nod);
  ctx.lineTo(w * 0.7, bodyY - h * 0.3 + nod);
  ctx.lineTo(w * 0.66, bodyY - h * 0.22 + nod);
  ctx.lineTo(w * 0.52, bodyY - h * 0.28 + nod);
  ctx.lineTo(w * 0.44, bodyY + h * 0.06);
  ctx.closePath();
  paint(ctx, COAT, 1.3);
  // bờm
  ctx.beginPath();
  ctx.moveTo(w * 0.27, bodyY - h * 0.1);
  ctx.lineTo(w * 0.42, bodyY - h * 0.44 + nod);
  ctx.lineTo(w * 0.47, bodyY - h * 0.42 + nod);
  ctx.lineTo(w * 0.33, bodyY - h * 0.06);
  ctx.closePath();
  paint(ctx, MANE, 0.9);
  circ(ctx, w * 0.56, bodyY - h * 0.38 + nod, 1);
  ctx.fillStyle = INK;
  ctx.fill();
  poly(ctx, [
    w * 0.47,
    bodyY - h * 0.46 + nod,
    w * 0.49,
    bodyY - h * 0.54 + nod,
    w * 0.52,
    bodyY - h * 0.45 + nod,
  ]);
  paint(ctx, COAT, 0.8);
  // chân trước
  horseLeg(-w * 0.22, ph, false);
  horseLeg(w * 0.32, ph + Math.PI * 1.5, false);
  // tấm phủ yên màu phe
  rrect(ctx, -w * 0.2, bodyY - h * 0.12, w * 0.36, h * 0.22, [2, 2, 4, 4]);
  paint(ctx, c.main, 1);
  ctx.fillStyle = c.trim;
  ctx.fillRect(-w * 0.2, bodyY + h * 0.07, w * 0.36, 1.6);
  // kỵ sĩ
  const ry = bodyY - h * 0.12;
  const kseg = h * 0.15;
  limb2(ctx, 0, ry, kseg, 0.6, kseg, -0.1, 3, "#3d3431");
  rrect(ctx, -4, ry - h * 0.32, 8, h * 0.33, [4, 4, 1, 1]);
  paint(ctx, c.main, 1.1);
  ctx.strokeStyle = shade(c.main, -0.35);
  ctx.lineWidth = 0.7;
  for (let y = ry - h * 0.28; y < ry - 1; y += 3) {
    ctx.beginPath();
    ctx.moveTo(-3.5, y);
    ctx.lineTo(3.5, y);
    ctx.stroke();
  }
  circ(ctx, 1, ry - h * 0.4, 4.2);
  paint(ctx, SKIN, 1.1);
  ctx.beginPath();
  ctx.arc(1, ry - h * 0.41, 4.8, Math.PI, 0);
  ctx.lineTo(6, ry - h * 0.39);
  ctx.lineTo(-4, ry - h * 0.39);
  ctx.closePath();
  paint(ctx, IRON, 1);
  // tua mũ
  ctx.fillStyle = c.main;
  ctx.fillRect(0, ry - h * 0.55, 2, 4);
  circ(ctx, 3.2, ry - h * 0.4, 0.8);
  ctx.fillStyle = INK;
  ctx.fill();
  // giáo dài kỵ binh
  const lx = strike * 9;
  const hand = limb2(ctx, 1, ry - h * 0.26, 5, 1.2, 5, 1.6, 2.8, c.main);
  stick(
    ctx,
    hand.x - w * 0.35 + lx,
    hand.y + 3,
    hand.x + w * 0.62 + lx,
    hand.y - 3,
    1.5,
    WOOD,
  );
  poly(ctx, [
    hand.x + w * 0.6 + lx,
    hand.y - 5.5,
    hand.x + w * 0.78 + lx,
    hand.y - 3.6,
    hand.x + w * 0.6 + lx,
    hand.y - 1,
  ]);
  paint(ctx, STEEL, 0.9);
  ctx.fillStyle = c.main;
  poly(ctx, [
    hand.x + w * 0.5 + lx,
    hand.y - 2.6,
    hand.x + w * 0.44 + lx,
    hand.y + 2,
    hand.x + w * 0.55 + lx,
    hand.y - 1,
  ]);
  ctx.fill();
  ctx.restore();
}

function drawCannon(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  w: number,
  h: number,
  strike: number,
  time: number,
  c: Colors,
  side: Side,
) {
  const recoil = -strike * 6;
  // pháo thủ phía sau đẩy xe
  ctx.save();
  ctx.translate(-w * 0.55, 0);
  drawSoldier(ctx, { ...u, era: 2, kind: 0, lastHit: -9 }, 32, time, side);
  ctx.restore();
  ctx.save();
  ctx.translate(recoil, 0);
  const wr = h * 0.3;
  const wy = -wr;
  // càng xe
  poly(ctx, [
    -w * 0.5,
    -3,
    -w * 0.4,
    -7,
    w * 0.15,
    -h * 0.42,
    w * 0.2,
    -h * 0.32,
  ]);
  paint(ctx, "#6b4423", 1.1);
  // nòng đồng có đai
  ctx.save();
  ctx.translate(-w * 0.02, -h * 0.56);
  ctx.rotate(-0.2);
  const bl = w * 0.78;
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, -6.5);
  ctx.lineTo(bl - w * 0.2, -4.5);
  ctx.lineTo(bl - w * 0.2, 4.5);
  ctx.lineTo(-w * 0.2, 6.5);
  ctx.arc(-w * 0.2, 0, 6.5, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = "#b8873a";
  ctx.fill();
  ctx.fillStyle = "rgba(255,240,200,0.45)";
  ctx.fillRect(-w * 0.18, -4.5, bl - 2, 2);
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, -6.5);
  ctx.lineTo(bl - w * 0.2, -4.5);
  ctx.lineTo(bl - w * 0.2, 4.5);
  ctx.lineTo(-w * 0.2, 6.5);
  ctx.arc(-w * 0.2, 0, 6.5, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  outline(ctx, 1.3);
  for (const x of [w * 0.02, w * 0.3, bl - w * 0.24]) {
    rrect(ctx, x, -6.8, 3, 13.6, 1);
    paint(ctx, "#8a6228", 0.9);
  }
  rrect(ctx, bl - w * 0.22, -5.6, 3.5, 11.2, 1);
  paint(ctx, "#8a6228", 0.9);
  // đầu rồng nhỏ ở đuôi nòng
  circ(ctx, -w * 0.26, 0, 3.6);
  paint(ctx, c.trim, 0.9);
  ctx.restore();
  // bánh xe nan quay
  for (const wx of [-w * 0.12, w * 0.2]) {
    circ(ctx, wx, wy, wr);
    ctx.fillStyle = "rgba(0,0,0,0)";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = "#7a4e2a";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(u.walked / wr);
    ctx.strokeStyle = "#7a4e2a";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      ctx.moveTo(Math.cos(a) * wr, Math.sin(a) * wr);
      ctx.lineTo(-Math.cos(a) * wr, -Math.sin(a) * wr);
    }
    ctx.stroke();
    circ(ctx, 0, 0, 2.6);
    paint(ctx, IRON, 0.9);
    ctx.restore();
  }
  ctx.restore();
  // lửa đầu nòng + khói
  if (strike > 0.2) {
    const mx = w * 0.72;
    const my = -h * 0.56 - w * 0.78 * Math.sin(0.2) + 2;
    ctx.fillStyle = "rgba(255,200,90,0.95)";
    ctx.globalAlpha = strike;
    poly(ctx, [
      mx,
      my - 7 * strike,
      mx + 14 * strike,
      my,
      mx,
      my + 7 * strike,
      mx + 4,
      my,
    ]);
    ctx.fill();
    ctx.fillStyle = "rgba(230,230,230,0.6)";
    circ(ctx, mx + 8, my - 6, 7 * strike);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawMech(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  w: number,
  h: number,
  moving: boolean,
  strike: number,
  time: number,
  c: Colors,
) {
  const PLATE = "#8590a3";
  const ph = u.walked * 0.11;
  const bob = moving ? Math.abs(Math.sin(ph)) * 1.5 : 0;
  ctx.save();
  ctx.translate(0, -bob);
  const bodyY = -h * 0.58;
  const seg = h * 0.22;
  const mechLeg = (lx: number, q: number, back: boolean) => {
    let a1 = 0.15;
    let a2 = -0.25;
    if (moving) {
      a1 = Math.sin(q) * 0.45 + 0.1;
      a2 = a1 - 0.35 - Math.max(0, Math.cos(q)) * 0.6;
    }
    const col = back ? "#4b5566" : "#5e6b80";
    const e = limb2(ctx, lx, bodyY + h * 0.08, seg, a1, seg + bob, a2, 5, col);
    circ(ctx, e.kx, e.ky, 3);
    paint(ctx, "#c49a52", 0.9);
    rrect(ctx, e.x - 4, e.y - 2, 8, 3.4, 1.2);
    paint(ctx, "#3d4656", 0.9);
  };
  mechLeg(-w * 0.32, ph + Math.PI, true);
  mechLeg(w * 0.22, ph + Math.PI * 0.5, true);
  // ống xả + khói
  rrect(ctx, -w * 0.42, bodyY - h * 0.32, 5, h * 0.22, 1);
  paint(ctx, "#4b5566", 1);
  const puff = (time * 1.6 + u.id * 0.3) % 1;
  ctx.fillStyle = `rgba(210,215,225,${0.5 * (1 - puff)})`;
  circ(ctx, -w * 0.4 - puff * 6, bodyY - h * 0.34 - puff * 14, 2.5 + puff * 5);
  ctx.fill();
  // thân giáp
  shaded(
    ctx,
    () =>
      rrect(
        ctx,
        -w * 0.46,
        bodyY - h * 0.13,
        w * 0.86,
        h * 0.28,
        [8, 10, 6, 6],
      ),
    PLATE,
    { x0: -w * 0.46, x1: w * 0.4, y0: bodyY - h * 0.13, y1: bodyY + h * 0.15 },
    1.4,
  );
  ctx.fillStyle = "#c49a52";
  ctx.fillRect(-w * 0.46, bodyY + h * 0.02, w * 0.86, 2.4);
  ctx.fillStyle = INK;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(-w * 0.4 + i * w * 0.14, bodyY - h * 0.07, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  gear(ctx, -w * 0.24, bodyY + h * 0.02, 5, u.walked * 0.12);
  // đầu rồng máy, há hàm khi đánh
  const jaw = strike * 0.5;
  ctx.save();
  ctx.translate(w * 0.36, bodyY - h * 0.06);
  poly(ctx, [
    0,
    -h * 0.1,
    w * 0.28,
    -h * 0.14,
    w * 0.32,
    -h * 0.04,
    0,
    h * 0.02,
  ]);
  paint(ctx, "#6f7b90", 1.2);
  ctx.save();
  ctx.rotate(jaw);
  poly(ctx, [0, h * 0.0, w * 0.27, -h * 0.02, w * 0.2, h * 0.06, 0, h * 0.08]);
  paint(ctx, "#5e6b80", 1.1);
  ctx.restore();
  circ(ctx, w * 0.16, -h * 0.085, 2.4);
  ctx.fillStyle = c.glow;
  ctx.fill();
  outline(ctx, 0.8);
  ctx.restore();
  // khoang lái kính
  rrect(ctx, -w * 0.18, bodyY - h * 0.33, w * 0.34, h * 0.22, [6, 6, 2, 2]);
  paint(ctx, c.main, 1.2);
  rrect(ctx, -w * 0.06, bodyY - h * 0.3, w * 0.18, h * 0.12, [4, 4, 1, 1]);
  paint(ctx, "#bfe6ff", 0.9);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.fillRect(-w * 0.03, bodyY - h * 0.28, 2, h * 0.07);
  mechLeg(-w * 0.2, ph, false);
  mechLeg(w * 0.32, ph + Math.PI * 1.5, false);
  // tia sét khi cắn
  if (strike > 0.3) {
    ctx.strokeStyle = c.glow;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = strike;
    ctx.beginPath();
    const x0 = w * 0.68;
    const y0 = bodyY - h * 0.08;
    ctx.moveTo(x0, y0);
    for (let i = 1; i <= 4; i++)
      ctx.lineTo(
        x0 + i * 4,
        y0 + (i % 2 ? -4 : 4) + Math.sin(time * 40 + i) * 2,
      );
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Rồng giáp Lạc Long (thời Tinh Tú): bay lơ lửng, thân vảy giáp trắng, cánh vỗ, phun cầu plasma */
function drawDragon(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  w: number,
  h: number,
  moving: boolean,
  strike: number,
  time: number,
  c: Colors,
) {
  const PLATE = "#dfe7f1";
  const ph = u.walked * 0.09;
  const hover = Math.sin(time * 3 + ph) * 2;
  const bodyY = -h * 0.52 - hover;
  const flap = Math.sin(ph * 2 + time * (moving ? 2 : 4)) * 0.35;

  // động cơ phản lực bên dưới: quầng sáng hướng xuống
  for (const jx of [-w * 0.12, w * 0.14]) {
    const g = ctx.createLinearGradient(0, bodyY + h * 0.12, 0, 0);
    g.addColorStop(0, c.glow);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 20 + jx);
    poly(ctx, [
      jx - 4,
      bodyY + h * 0.14,
      jx + 4,
      bodyY + h * 0.14,
      jx + 7,
      -2,
      jx - 7,
      -2,
    ]);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // đuôi rắn uốn lượn (vẽ từ chóp đuôi vào)
  const segs = 6;
  for (let i = segs - 1; i >= 0; i--) {
    const sx = -w * 0.2 - i * w * 0.095;
    const sy =
      bodyY +
      h * 0.02 +
      Math.sin(ph * 2 - i * 0.8 + time * 2) * (2 + i * 0.6) -
      i * 1.4;
    const rr = h * (0.12 - i * 0.015);
    circ(ctx, sx, sy, rr);
    paint(ctx, i % 2 ? shade(PLATE, -0.08) : PLATE, 1.1);
    poly(ctx, [
      sx - rr * 0.4,
      sy - rr * 0.8,
      sx,
      sy - rr * 1.6,
      sx + rr * 0.4,
      sy - rr * 0.8,
    ]);
    paint(ctx, c.main, 0.8);
  }
  // chóp đuôi hình ngọn lửa
  const tx = -w * 0.2 - segs * w * 0.095;
  const ty = bodyY - segs * 1.4 + Math.sin(ph * 2 - segs * 0.8 + time * 2) * 5;
  poly(ctx, [
    tx + 4,
    ty - 3,
    tx - 8,
    ty - 9,
    tx - 4,
    ty,
    tx - 9,
    ty + 7,
    tx + 4,
    ty + 3,
  ]);
  paint(ctx, c.glow, 0.9);

  // cánh sau (tối)
  const wing = (front: boolean) => {
    ctx.save();
    ctx.translate(-w * 0.02, bodyY - h * 0.1);
    ctx.rotate(-(front ? flap : flap * 0.8) - (front ? 0 : 0.15));
    const col = front ? PLATE : shade(PLATE, -0.25);
    poly(ctx, [
      0,
      0,
      -w * 0.18,
      -h * 0.42,
      -w * 0.4,
      -h * 0.5,
      -w * 0.32,
      -h * 0.3,
      -w * 0.42,
      -h * 0.22,
      -w * 0.28,
      -h * 0.08,
      -w * 0.12,
      0,
    ]);
    paint(ctx, col, 1.1);
    // màng cánh phát sáng
    ctx.fillStyle = c.glow;
    ctx.globalAlpha = front ? 0.35 : 0.2;
    poly(ctx, [
      -w * 0.05,
      -h * 0.04,
      -w * 0.18,
      -h * 0.38,
      -w * 0.3,
      -h * 0.28,
      -w * 0.24,
      -h * 0.08,
    ]);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  };
  wing(false);

  // thân
  shaded(
    ctx,
    () => ell(ctx, w * 0.02, bodyY, w * 0.27, h * 0.16),
    PLATE,
    { x0: -w * 0.25, x1: w * 0.29, y0: bodyY - h * 0.16, y1: bodyY + h * 0.16 },
    1.4,
  );
  // bụng vảy
  ctx.strokeStyle = shade(PLATE, -0.3);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(
      -w * 0.12 + i * w * 0.08,
      bodyY + h * 0.08,
      3.5,
      0.3,
      Math.PI - 0.3,
    );
    ctx.stroke();
  }
  // vạch năng lượng màu phe dọc sống lưng
  ctx.strokeStyle = c.main;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(
    w * 0.02,
    bodyY,
    w * 0.22,
    h * 0.1,
    0,
    Math.PI * 1.1,
    Math.PI * 1.9,
  );
  ctx.stroke();
  // vòi phản lực
  for (const jx of [-w * 0.12, w * 0.14]) {
    rrect(ctx, jx - 4, bodyY + h * 0.1, 8, 5, [1, 1, 3, 3]);
    paint(ctx, "#5a6478", 0.9);
  }
  // chân móng vuốt co lại
  for (const lx of [-w * 0.05, w * 0.16]) {
    limb2(
      ctx,
      lx,
      bodyY + h * 0.08,
      h * 0.12,
      0.5,
      h * 0.1,
      -0.3,
      3.4,
      shade(PLATE, -0.12),
    );
  }

  // cổ + đầu
  const nx = w * 0.3;
  const ny = bodyY - h * 0.06;
  const hx = w * 0.46;
  const hy = bodyY - h * 0.24 + Math.sin(time * 3 + 1) * 1.2;
  ctx.beginPath();
  ctx.moveTo(nx - 4, ny + 6);
  ctx.quadraticCurveTo(nx + 6, ny - 2, hx - 3, hy + 6);
  ctx.lineTo(hx + 1, hy - 4);
  ctx.quadraticCurveTo(nx, ny - 10, nx - 8, ny - 4);
  ctx.closePath();
  paint(ctx, PLATE, 1.2);
  // râu rồng bay
  ctx.strokeStyle = c.glow;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(hx + w * 0.12, hy + 3);
  ctx.quadraticCurveTo(
    hx + w * 0.02,
    hy + 12 + Math.sin(time * 5) * 3,
    hx - w * 0.12,
    hy + 10,
  );
  ctx.stroke();
  // sừng
  poly(ctx, [hx - 1, hy - 5, hx - w * 0.16, hy - h * 0.2, hx + 3, hy - 7]);
  paint(ctx, c.trim, 0.9);
  poly(ctx, [hx + 3, hy - 6, hx - w * 0.06, hy - h * 0.24, hx + 7, hy - 7]);
  paint(ctx, c.trim, 0.9);
  // hàm trên
  const jaw = strike * 0.45;
  poly(ctx, [
    hx - 4,
    hy - 6,
    hx + w * 0.08,
    hy - 7,
    hx + w * 0.2,
    hy - 2,
    hx + w * 0.2,
    hy + 1,
    hx - 4,
    hy + 2,
  ]);
  paint(ctx, PLATE, 1.2);
  // hàm dưới mở khi phun
  ctx.save();
  ctx.translate(hx, hy + 2);
  ctx.rotate(jaw);
  poly(ctx, [-3, 0, w * 0.18, -1, w * 0.15, 3, -2, 4]);
  paint(ctx, shade(PLATE, -0.15), 1);
  ctx.restore();
  // mắt sáng
  ell(ctx, hx + w * 0.05, hy - 3.5, 2.4, 1.5, -0.2);
  ctx.fillStyle = c.glow;
  ctx.fill();
  outline(ctx, 0.7);
  // mũi
  circ(ctx, hx + w * 0.19, hy - 1.5, 0.9);
  ctx.fillStyle = INK;
  ctx.fill();
  // tụ plasma trong miệng khi bắn
  if (strike > 0.1) {
    ctx.fillStyle = c.glow;
    ctx.globalAlpha = strike * 0.6;
    circ(ctx, hx + w * 0.22, hy + 2, 7 * strike);
    ctx.fill();
    ctx.globalAlpha = 1;
    circ(ctx, hx + w * 0.22, hy + 2, 3 * strike);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }
  // cánh trước
  wing(true);
}
