/**
 * VẼ ĐỘT KÍCH SẤM SÉT bằng Canvas 2D (hình tự vẽ, không dùng ảnh).
 * Nhân vật kiểu chibi đầu to; cảnh nền nhiều lớp trôi chậm (parallax) theo từng màn.
 */
import {
  DT,
  VIEW_H,
  groundY,
  type Boss,
  type Bullet,
  type Enemy,
  type GEvent,
  type GameState,
  type Hostage,
  type Pickup,
  type Tank,
} from "./game";
import type { Theme } from "./levels";

// ------------------------------------------------------------ hiệu ứng (chỉ để vẽ)

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  grav: number;
  kind: "dot" | "smoke" | "spark" | "chunk";
}
interface Blast {
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
}
interface FloatText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}
export interface Fx {
  parts: Particle[];
  blasts: Blast[];
  texts: FloatText[];
  flash: number;
}
export const newFx = (): Fx => ({ parts: [], blasts: [], texts: [], flash: 0 });

const rnd = Math.random;

function burst(
  fx: Fx,
  x: number,
  y: number,
  n: number,
  color: string,
  speed: number,
  kind: Particle["kind"] = "dot",
  grav = 400,
) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const v = speed * (0.35 + rnd() * 0.8);
    const life = kind === "smoke" ? 0.6 + rnd() * 0.6 : 0.25 + rnd() * 0.35;
    fx.parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - (kind === "chunk" ? 80 : 0),
      life,
      max: life,
      size: kind === "smoke" ? 4 + rnd() * 5 : 1 + rnd() * 2,
      color,
      grav: kind === "smoke" ? -20 : grav,
      kind,
    });
  }
  if (fx.parts.length > 420) fx.parts.splice(0, fx.parts.length - 420);
}

/** Biến sự kiện engine thành hiệu ứng hình */
export function applyEvents(fx: Fx, events: GEvent[]) {
  for (const e of events) {
    switch (e.type) {
      case "explode":
        fx.blasts.push({ x: e.x, y: e.y, r: e.r, life: 0.42, max: 0.42 });
        burst(fx, e.x, e.y, Math.round(e.r / 3), "#ffcf5a", e.r * 6, "spark");
        burst(
          fx,
          e.x,
          e.y,
          Math.round(e.r / 6) + 2,
          "#6d6258",
          e.r * 1.2,
          "smoke",
        );
        burst(fx, e.x, e.y, 4, "#4a3a2a", e.r * 5, "chunk");
        break;
      case "hit":
        burst(fx, e.x, e.y, e.boss ? 4 : 3, "#fff1b0", 120, "spark");
        break;
      case "melee":
        burst(fx, e.x, e.y, 6, "#ffffff", 140, "spark");
        break;
      case "die":
        if (e.kind !== "tank" && e.kind !== "turret" && e.kind !== "drone")
          burst(fx, e.x, e.y - 12, 6, "#c9c2b0", 80, "dot");
        fx.texts.push({
          x: e.x,
          y: e.y - 30,
          text: `+${e.score}`,
          life: 0.9,
          color: "#ffe38a",
        });
        break;
      case "rescue":
        fx.texts.push({
          x: e.x,
          y: e.y - 30,
          text: "Cảm ơn! +500",
          life: 1.2,
          color: "#9cf0b0",
        });
        burst(fx, e.x, e.y - 12, 10, "#9cf0b0", 90, "spark");
        break;
      case "pickup":
        burst(fx, e.x, e.y - 6, 8, "#ffffff", 80, "spark");
        break;
      case "playerDie":
        burst(fx, e.x, e.y - 12, 14, "#ffb36b", 140, "spark");
        break;
      case "bossDie":
        fx.flash = 1;
        break;
      case "tankDie":
        burst(fx, e.x, e.y - 10, 10, "#5c6b3a", 200, "chunk");
        break;
    }
  }
}

export function stepFx(fx: Fx, dt = DT) {
  for (const p of fx.parts) {
    p.life -= dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === "smoke") {
      p.vx *= 0.96;
      p.size += 8 * dt;
    }
  }
  fx.parts = fx.parts.filter((p) => p.life > 0);
  for (const b of fx.blasts) b.life -= dt;
  fx.blasts = fx.blasts.filter((b) => b.life > 0);
  for (const t of fx.texts) {
    t.life -= dt;
    t.y -= 22 * dt;
  }
  fx.texts = fx.texts.filter((t) => t.life > 0);
  fx.flash = Math.max(0, fx.flash - dt * 1.5);
}

// ------------------------------------------------------------ tiện ích vẽ

type C = CanvasRenderingContext2D;
const INK = "#1c1712";

function rr(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke = true,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.lineWidth = 1;
    c.strokeStyle = INK;
    c.stroke();
  }
}
function circle(
  c: C,
  x: number,
  y: number,
  r: number,
  fill: string,
  stroke = true,
) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.lineWidth = 1;
    c.strokeStyle = INK;
    c.stroke();
  }
}
function limb(
  c: C,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w: number,
  color: string,
) {
  c.lineCap = "round";
  c.strokeStyle = INK;
  c.lineWidth = w + 2;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}

// ------------------------------------------------------------ người lính chibi

interface Outfit {
  uniform: string;
  dark: string;
  hat: "helmet" | "beret" | "band" | "cap";
  hatColor: string;
  scarf?: string;
  skin: string;
  pack?: boolean;
}
const HERO: Outfit = {
  uniform: "#6b7d36",
  dark: "#47561f",
  hat: "helmet",
  hatColor: "#55672a",
  scarf: "#f08a24",
  skin: "#f3c79d",
};
const FOE: Record<string, Outfit> = {
  soldier: {
    uniform: "#5d6378",
    dark: "#3d4254",
    hat: "beret",
    hatColor: "#8a2634",
    skin: "#e7bd95",
  },
  grenadier: {
    uniform: "#5d6378",
    dark: "#3d4254",
    hat: "cap",
    hatColor: "#3d4254",
    skin: "#e7bd95",
    pack: true,
  },
  knifer: {
    uniform: "#6e5b72",
    dark: "#4a3c4d",
    hat: "band",
    hatColor: "#c23b3b",
    skin: "#e7bd95",
  },
};

/**
 * Vẽ người lính: (x, y) = bàn chân. aim: hướng súng (đơn vị). walk: quãng đã đi (nhịp chân).
 * crouch: ngồi. flash: chớp trắng khi trúng đạn. gun: có cầm súng.
 */
function drawSoldier(
  c: C,
  x: number,
  y: number,
  facing: number,
  o: Outfit,
  opts: {
    walk?: number;
    aimX?: number;
    aimY?: number;
    crouch?: boolean;
    airborne?: boolean;
    gun?: "rifle" | "pistol" | "big" | "knife" | "none";
    act?: number;
    dead?: number;
    flash?: boolean;
  } = {},
) {
  c.save();
  c.translate(x, y);
  if (opts.dead !== undefined) {
    c.rotate(-facing * Math.min(1.4, opts.dead * 4));
    c.globalAlpha = Math.max(0, 1 - Math.max(0, opts.dead - 0.8) * 2);
  }
  c.scale(facing, 1);
  const cr = opts.crouch ? 1 : 0;
  const h = opts.crouch ? 0.62 : 1;
  const ph = opts.walk !== undefined ? opts.walk * 0.22 : 0;
  const sw = opts.airborne ? 0.6 : Math.sin(ph);
  const hip = -9 * h - (opts.airborne ? 1 : 0);
  // chân
  const leg = (s: number, col: string) => {
    const kx = s * 3.5;
    limb(c, 0, hip, kx, hip / 2 + (cr ? 1 : 0), 3.2, col);
    limb(
      c,
      kx,
      hip / 2 + (cr ? 1 : 0),
      kx + (cr ? 3 : s * 1.5),
      0 - (opts.airborne ? 2 : 0),
      3.2,
      col,
    );
    rr(
      c,
      kx + (cr ? 3 : s * 1.5) - 2,
      -2.5 - (opts.airborne ? 2 : 0),
      5,
      2.8,
      1,
      "#2d241c",
      false,
    );
  };
  leg(-sw, o.dark);
  leg(sw, o.uniform);
  // thân
  const ty = hip - 8;
  rr(c, -4.5, ty, 9, 9, 2.5, o.uniform);
  rr(c, -4.5, hip - 1.5, 9, 2, 1, "#3a2c1c", false); // thắt lưng
  if (o.pack) rr(c, -7.5, ty + 1, 4, 6, 1.5, "#6b5a3a");
  if (o.scarf) {
    rr(c, -4, ty - 0.5, 8, 2.6, 1, o.scarf, false);
    c.fillStyle = o.scarf;
    c.beginPath();
    c.moveTo(-3.5, ty + 1);
    c.lineTo(-8 - Math.sin(ph * 2) * 1.5, ty + 3.5);
    c.lineTo(-4, ty + 3);
    c.fill();
  }
  // đầu (to)
  const hy = ty - 6.5;
  circle(c, 0.5, hy, 6, o.skin);
  // mắt
  c.fillStyle = INK;
  c.fillRect(2.6, hy - 0.8, 1.3, 2);
  // mũ
  c.lineWidth = 1;
  c.strokeStyle = INK;
  if (o.hat === "helmet") {
    c.beginPath();
    c.ellipse(0, hy - 2.2, 7.4, 5, 0, Math.PI, 0);
    c.fillStyle = o.hatColor;
    c.fill();
    c.stroke();
    rr(c, -7.6, hy - 2.6, 15.4, 1.8, 0.8, o.dark, false);
  } else if (o.hat === "beret") {
    c.beginPath();
    c.ellipse(-0.5, hy - 4.2, 6.5, 3, -0.15, 0, Math.PI * 2);
    c.fillStyle = o.hatColor;
    c.fill();
    c.stroke();
  } else if (o.hat === "cap") {
    c.beginPath();
    c.ellipse(0, hy - 3, 6.2, 4, 0, Math.PI, 0);
    c.fillStyle = o.hatColor;
    c.fill();
    c.stroke();
    rr(c, 2, hy - 3.6, 6, 1.6, 0.8, o.hatColor, false);
  } else {
    rr(c, -6, hy - 4, 12, 2.4, 1, o.hatColor, false);
    c.fillStyle = o.hatColor;
    c.beginPath();
    c.moveTo(-5.5, hy - 3);
    c.lineTo(-10, hy - 1 + Math.sin(ph) * 1.5);
    c.lineTo(-5.5, hy - 1.5);
    c.fill();
  }
  // tay + súng theo hướng ngắm
  const ax = opts.aimX ?? 1;
  const ay = opts.aimY ?? 0;
  const ang = Math.atan2(ay, Math.abs(ax) < 0.01 ? 0.0001 : Math.abs(ax));
  const sx = 0;
  const sy = ty + 3;
  const gun = opts.gun ?? "rifle";
  c.save();
  c.translate(sx, sy);
  c.rotate(ang);
  const recoil = (opts.act ?? 0) > 0 ? -1.5 : 0;
  if (gun === "knife") {
    const swing = (opts.act ?? 0) > 0 ? -0.9 : 0.4;
    c.rotate(swing);
    limb(c, 0, 0, 6, 0, 3, o.uniform);
    rr(c, 6, -1, 6, 2, 1, "#d8dde6");
  } else if (gun !== "none") {
    const len = gun === "big" ? 13 : gun === "pistol" ? 7 : 11;
    rr(
      c,
      2 + recoil,
      -1.8,
      len,
      gun === "big" ? 4.2 : 3,
      1,
      gun === "big" ? "#3d4a52" : "#2d2a28",
    );
    limb(c, 0, 0, 5 + recoil, 0.5, 3, o.uniform);
    circle(c, 5.5 + recoil, 0.8, 1.6, o.skin, false);
  }
  c.restore();
  if (opts.flash) {
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fillRect(-12, -32, 24, 34);
    c.globalCompositeOperation = "source-over";
  }
  c.restore();
}

// ------------------------------------------------------------ xe cộ, máy móc

function drawTreads(c: C, w: number, walk: number) {
  rr(c, -w / 2, -9, w, 9, 4.5, "#2e2a26");
  c.fillStyle = "#57514a";
  for (let i = 0; i < 6; i++) {
    const px = -w / 2 + 4 + (((i * (w - 8)) / 5 + (walk % 6)) % (w - 6));
    circle(c, px, -4.5, 2.6, "#6f685f", false);
  }
}

function drawPlayerTank(c: C, t: Tank, time: number, inside: boolean) {
  c.save();
  c.translate(t.x, t.y);
  c.save();
  c.scale(t.facing, 1);
  drawTreads(c, 40, t.walk);
  // thân bo tròn kiểu mai rùa
  c.beginPath();
  c.moveTo(-19, -9);
  c.quadraticCurveTo(-18, -24, 0, -25);
  c.quadraticCurveTo(18, -24, 19, -9);
  c.closePath();
  c.fillStyle = "#4f7a3a";
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = INK;
  c.stroke();
  // vân mai
  c.strokeStyle = "#3a5a2a";
  c.beginPath();
  c.moveTo(-10, -10);
  c.lineTo(-6, -20);
  c.moveTo(4, -10);
  c.lineTo(8, -21);
  c.stroke();
  // pháo chính
  rr(c, 14, -16, 12, 4, 1.5, "#36502a");
  c.restore();
  // tháp súng máy xoay theo hướng ngắm
  c.save();
  c.translate(0, -25);
  circle(c, 0, 0, 6, "#5f8d47");
  c.rotate(Math.atan2(t.aimY, t.aimX));
  rr(c, 2, -1.8, 12, 3.6, 1.2, "#2d2a28");
  c.restore();
  if (inside) {
    // đầu lính thò ra khỏi nắp
    circle(c, -3 * t.facing, -32, 4, HERO.skin);
    c.beginPath();
    c.ellipse(-3 * t.facing, -34, 5, 3.4, 0, Math.PI, 0);
    c.fillStyle = HERO.hatColor;
    c.fill();
    c.stroke();
  } else {
    // nhấp nháy mời vào xe
    if (Math.floor(time * 3) % 2 === 0) {
      c.fillStyle = "#fff7c2";
      c.font = "bold 8px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText("▼ VÀO XE", 0, -40);
    }
  }
  c.restore();
}

function drawEnemyTank(c: C, e: Enemy) {
  c.save();
  c.translate(e.x, e.y);
  c.scale(e.facing, 1);
  drawTreads(c, 46, e.x);
  rr(c, -22, -20, 44, 12, 3, e.hitT > 0 ? "#d9dde4" : "#5c6274");
  rr(c, -10, -29, 20, 10, 3, "#4a4f60");
  rr(c, 8, -26, 20, 4, 1.5, "#2f3340");
  circle(c, -2, -24, 2, "#c23b3b", false);
  c.restore();
}

function drawTurret(c: C, e: Enemy, px: number, py: number) {
  c.save();
  c.translate(e.x, e.y);
  // bao cát
  for (let i = -1; i <= 1; i++) rr(c, i * 8 - 5, -7, 10, 7, 3, "#b49a6a");
  rr(c, -6, -14, 12, 8, 2, "#5c6274");
  c.translate(0, -12);
  c.rotate(Math.atan2(py - (e.y - 12), px - e.x));
  rr(c, 2, -2, 14, 4, 1.5, e.hitT > 0 ? "#ffffff" : "#2f3340");
  c.restore();
}

function drawDrone(c: C, e: Enemy, time: number) {
  c.save();
  c.translate(e.x, e.y);
  if (e.dead) c.rotate(e.deadT * 6);
  const body = e.hitT > 0 ? "#ffffff" : "#4d5163";
  limb(c, -10, -2, 10, -2, 2, "#3a3d4a");
  for (const s of [-1, 1]) {
    c.fillStyle = "rgba(200,210,230,0.55)";
    c.beginPath();
    c.ellipse(
      s * 10,
      -5,
      6 * Math.abs(Math.sin(time * 40 + s)),
      1.4,
      0,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  rr(c, -7, -3, 14, 7, 3, body);
  circle(c, 0, 1, 2.2, "#ff5a4a", false);
  c.restore();
}

function drawHostage(c: C, h: Hostage, time: number) {
  if (h.state === "gone") return;
  c.save();
  c.translate(h.x, h.y);
  if (h.state === "tied") {
    // cọc + dây trói
    rr(c, -2, -26, 4, 26, 1, "#7a5a3a");
    drawSoldier(
      c,
      0,
      0,
      1,
      {
        uniform: "#e8e2d2",
        dark: "#a99f88",
        hat: "band",
        hatColor: "#3d6f9e",
        skin: "#f1c39b",
      },
      { gun: "none", walk: 0 },
    );
    c.strokeStyle = "#c9a36a";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-5, -14);
    c.lineTo(5, -12);
    c.moveTo(-5, -9);
    c.lineTo(5, -8);
    c.stroke();
    // bong bóng "CỨU!"
    if (Math.floor(time * 2) % 2 === 0) {
      rr(c, -12, -42, 24, 10, 4, "#ffffff");
      c.fillStyle = INK;
      c.font = "bold 7px system-ui, sans-serif";
      c.textAlign = "center";
      c.fillText("CỨU!", 0, -34.5);
    }
  } else {
    const run = h.t > 1.2;
    drawSoldier(
      c,
      0,
      0,
      run ? -1 : 1,
      {
        uniform: "#e8e2d2",
        dark: "#a99f88",
        hat: "band",
        hatColor: "#3d6f9e",
        skin: "#f1c39b",
      },
      {
        gun: "none",
        walk: run ? h.t * 90 : undefined,
        aimY: run ? 0 : -1,
      },
    );
  }
  c.restore();
}

const PICKUP_STYLE: Record<string, { bg: string; label: string }> = {
  mg: { bg: "#e0a32e", label: "M" },
  shotgun: { bg: "#d0572a", label: "C" },
  laser: { bg: "#2aa7c9", label: "L" },
  rocket: { bg: "#8f4bc9", label: "R" },
  grenades: { bg: "#5b7a2e", label: "G" },
  heart: { bg: "#e04a5f", label: "♥" },
  coin: { bg: "#f2c94c", label: "$" },
};
function drawPickup(c: C, k: Pickup, time: number) {
  const st = PICKUP_STYLE[k.kind];
  const bob = Math.sin(time * 4 + k.id) * 1.2;
  c.save();
  c.translate(k.x, k.y - 6 + bob);
  if (k.kind === "coin") circle(c, 0, 0, 5, st.bg);
  else rr(c, -6, -6, 12, 12, 3, st.bg);
  c.fillStyle = "#ffffff";
  c.font = "bold 9px system-ui, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(st.label, 0, 0.5);
  c.textBaseline = "alphabetic";
  c.restore();
}

// ------------------------------------------------------------ trùm

function drawBoss(c: C, b: Boss, s: GameState) {
  c.save();
  const alpha = Math.min(1, b.enter * 1.4);
  c.globalAlpha = b.dead ? Math.max(0, 1 - Math.max(0, b.deadT - 1.6)) : alpha;
  const hit = b.hitT > 0;
  if (b.kind === "crab") {
    c.translate(b.x, b.y);
    const t = s.t;
    // chân
    for (let i = 0; i < 3; i++)
      for (const side of [-1, 1]) {
        const k = Math.sin(t * 6 + i * 1.4 + (side > 0 ? 1 : 0)) * 3;
        const bx = side * (14 + i * 12);
        limb(c, bx * 0.6, -26, bx, -40 + k, 4, "#8a2e1e");
        limb(c, bx, -40 + k, bx * 1.15, 0, 4, "#8a2e1e");
      }
    // mai
    c.beginPath();
    c.ellipse(0, -40, b.w / 2, 22, 0, Math.PI, 0);
    c.lineTo(b.w / 2, -34);
    c.quadraticCurveTo(0, -18, -b.w / 2, -34);
    c.closePath();
    c.fillStyle = hit ? "#ffffff" : "#d0532e";
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = INK;
    c.stroke();
    rr(c, -24, -56, 48, 10, 4, hit ? "#ffffff" : "#a8401f");
    // càng
    for (const side of [-1, 1]) {
      const open = b.move === "charge" ? 0.4 : Math.sin(t * 3) * 0.15;
      c.save();
      c.translate(side * (b.w / 2 - 2), -36);
      c.rotate(side * (0.3 + open));
      rr(c, -6, -8, 18 * side > 0 ? 18 : 18, 10, 4, "#c44a28");
      c.restore();
    }
    // mắt & pháo
    circle(c, -10, -62, 4, "#ffe066");
    circle(c, 10, -62, 4, "#ffe066");
    rr(c, -b.w / 4 - 16, -52, 16, 6, 2, "#3a3330");
  } else if (b.kind === "gunship") {
    c.translate(b.x, b.y);
    // cánh quạt
    c.fillStyle = "rgba(220,225,235,0.5)";
    c.beginPath();
    c.ellipse(
      4,
      -22,
      58 * Math.abs(Math.sin(s.t * 30)) + 6,
      2,
      0,
      0,
      Math.PI * 2,
    );
    c.fill();
    rr(c, 2, -22, 4, 6, 1, "#2f3340");
    // thân
    c.beginPath();
    c.moveTo(-50, 4);
    c.quadraticCurveTo(-52, -18, -20, -18);
    c.lineTo(30, -16);
    c.quadraticCurveTo(42, -14, 58, -6);
    c.lineTo(58, -2);
    c.lineTo(30, 6);
    c.quadraticCurveTo(-10, 18, -50, 4);
    c.closePath();
    c.fillStyle = hit ? "#ffffff" : "#3e5a3a";
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = INK;
    c.stroke();
    // buồng lái
    c.beginPath();
    c.ellipse(-34, -6, 12, 8, 0, 0, Math.PI * 2);
    c.fillStyle = "#8fd3ff";
    c.fill();
    c.stroke();
    // đuôi cánh
    rr(c, 50, -16, 10, 12, 2, "#2e4a2c");
    // ụ súng & bệ tên lửa
    rr(c, -24, 8, 14, 7, 2, "#2f3340");
    rr(c, 4, 6, 26, 5, 2, "#55606e");
    circle(
      c,
      -6,
      -10,
      2,
      Math.floor(s.t * 4) % 2 ? "#ff5a4a" : "#7a1f1f",
      false,
    );
  } else {
    c.translate(b.x, b.y);
    const t = s.t;
    // 2 chân
    for (const side of [-1, 1]) {
      const k = Math.sin(t * 2 + (side > 0 ? Math.PI : 0)) * 4;
      limb(c, side * 26, -54, side * 34 + k, -26, 9, "#4c5160");
      limb(c, side * 34 + k, -26, side * 30 + k, 0, 9, "#4c5160");
      rr(c, side * 30 + k - 12, -6, 24, 6, 2, "#33363f");
    }
    // thân pháo đài
    rr(c, -b.w / 2, -b.h, b.w, 46, 6, hit ? "#ffffff" : "#6b6f7c");
    rr(c, -b.w / 2 + 6, -b.h + 6, b.w - 12, 10, 3, "#565a66", false);
    // ô cửa sáng
    for (let i = 0; i < 4; i++)
      circle(
        c,
        -36 + i * 22,
        -b.h + 30,
        4,
        Math.floor(t * 3 + i) % 2 ? "#ffd166" : "#8a6d2a",
      );
    // pháo lớn
    rr(c, -b.w / 2 - 26, -b.h + 16, 32, 10, 3, "#3d404a");
    // tia quét: báo trước bằng vạch đỏ, rồi bắn tia
    if (b.move === "sweep" && b.moveT > 0) {
      const gy = groundY(s.lv, b.x) - 6;
      if (b.moveT > 0.9) {
        c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 30);
        c.strokeStyle = "#ff4040";
        c.setLineDash([4, 4]);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-b.w / 2, gy - b.y);
        c.lineTo(-b.w / 2 - 400, gy - b.y);
        c.stroke();
        c.setLineDash([]);
        c.globalAlpha = 1;
      } else {
        const g = c.createLinearGradient(0, gy - b.y - 5, 0, gy - b.y + 5);
        g.addColorStop(0, "rgba(255,120,80,0)");
        g.addColorStop(0.5, "rgba(255,240,200,1)");
        g.addColorStop(1, "rgba(255,120,80,0)");
        c.fillStyle = g;
        c.fillRect(-b.w / 2 - 420, gy - b.y - 5, 420, 10);
      }
    }
  }
  c.restore();
}

// ------------------------------------------------------------ đạn

function drawBullet(c: C, b: Bullet, time: number) {
  const ang = Math.atan2(b.vy, b.vx);
  c.save();
  c.translate(b.x, b.y);
  switch (b.kind) {
    case "bullet":
      c.rotate(ang);
      rr(c, -5, -1, 7, 2, 1, "#ffe38a", false);
      break;
    case "pellet":
      circle(c, 0, 0, 1.6, "#ffd08a", false);
      break;
    case "laser":
      c.rotate(ang);
      c.fillStyle = "rgba(120,240,255,0.5)";
      c.fillRect(-14, -2.5, 18, 5);
      c.fillStyle = "#e8ffff";
      c.fillRect(-14, -1, 18, 2);
      break;
    case "rocket":
    case "missile":
      c.rotate(ang);
      rr(c, -6, -2, 10, 4, 1.5, b.kind === "rocket" ? "#c9c2b0" : "#5c6274");
      c.fillStyle = Math.floor(time * 30) % 2 ? "#ffcf5a" : "#ff7a3a";
      c.beginPath();
      c.moveTo(-6, -2);
      c.lineTo(-11, 0);
      c.lineTo(-6, 2);
      c.fill();
      break;
    case "grenade":
    case "eGrenade":
      c.rotate(time * 12);
      rr(c, -3, -3.5, 6, 7, 2.5, b.kind === "grenade" ? "#4f6b2a" : "#5c6274");
      break;
    case "bomb":
      circle(c, 0, 0, 3.2, "#2a2a2a");
      break;
    case "shell":
      c.rotate(ang);
      rr(c, -4, -2.2, 8, 4.4, 2, "#7a6a4a");
      break;
    case "wave": {
      c.fillStyle = "rgba(255,210,140,0.85)";
      c.beginPath();
      c.ellipse(0, 2, 8, 7, 0, Math.PI, 0);
      c.fill();
      break;
    }
    default:
      circle(c, 0, 0, 2.6, "#ff7a4a", false);
      circle(c, 0, 0, 1.2, "#fff3c4", false);
  }
  c.restore();
}

// ------------------------------------------------------------ cảnh nền

const SKY: Record<Theme, [string, string]> = {
  jungle: ["#7fc6c9", "#f6d49a"],
  city: ["#3b2d5c", "#e0866a"],
  fortress: ["#8fa7c4", "#e3e8ef"],
};
const GROUND: Record<Theme, { top: string; body: string; dark: string }> = {
  jungle: { top: "#5fa53a", body: "#7a5534", dark: "#5c3f27" },
  city: { top: "#5b5f6b", body: "#3a3d46", dark: "#2a2c33" },
  fortress: { top: "#d6dde6", body: "#6f6a66", dark: "#55504c" },
};

/** số giả ngẫu nhiên cố định theo chỉ số (cảnh nền không nhấp nháy) */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function drawBackground(c: C, s: GameState) {
  const th = s.lv.theme;
  const W = s.viewW;
  const [a, b] = SKY[th];
  const g = c.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, a);
  g.addColorStop(0.75, b);
  c.fillStyle = g;
  c.fillRect(0, 0, W, VIEW_H);

  // lớp xa (trôi 0.15)
  const far = s.camX * 0.15;
  c.fillStyle =
    th === "jungle" ? "#6ea79b" : th === "city" ? "#4a3d6e" : "#b8c4d4";
  for (
    let i = Math.floor(far / 60) - 1;
    i < Math.floor((far + W) / 60) + 2;
    i++
  ) {
    const x = i * 60 - far;
    const h = 50 + hash(i) * 50;
    c.beginPath();
    if (th === "fortress" || th === "jungle") {
      c.moveTo(x - 50, 170);
      c.lineTo(x, 170 - h);
      c.lineTo(x + 50, 170);
    } else {
      c.rect(x - 20, 170 - h, 40, h);
    }
    c.fill();
    if (th === "fortress") {
      c.fillStyle = "#f4f7fb";
      c.beginPath();
      c.moveTo(x - 12, 170 - h + 14);
      c.lineTo(x, 170 - h);
      c.lineTo(x + 12, 170 - h + 14);
      c.fill();
      c.fillStyle = "#b8c4d4";
    }
  }
  // lớp giữa (trôi 0.4)
  const mid = s.camX * 0.4;
  for (
    let i = Math.floor(mid / 80) - 1;
    i < Math.floor((mid + W) / 80) + 2;
    i++
  ) {
    const x = i * 80 - mid + hash(i + 9) * 30;
    if (th === "jungle") {
      // cây cọ
      limb(c, x, 200, x + 6, 130 + hash(i) * 20, 4, "#6b4a2e");
      c.fillStyle = "#3f7d3a";
      for (let k = 0; k < 5; k++) {
        const ang = -Math.PI / 2 + (k - 2) * 0.6;
        c.beginPath();
        c.ellipse(
          x + 6 + Math.cos(ang) * 12,
          130 + hash(i) * 20 + Math.sin(ang) * 6 + 6,
          14,
          4,
          ang,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      if (hash(i + 3) > 0.6) {
        // nhà sàn
        rr(c, x + 20, 150, 34, 22, 2, "#a87b4c", false);
        c.fillStyle = "#6b4a2e";
        c.beginPath();
        c.moveTo(x + 14, 152);
        c.lineTo(x + 37, 136);
        c.lineTo(x + 60, 152);
        c.fill();
        for (const px of [22, 36, 50]) c.fillRect(x + px, 172, 2, 28);
      }
    } else if (th === "city") {
      const h = 60 + hash(i) * 60;
      c.fillStyle = "#2c2440";
      c.fillRect(x, 200 - h, 56, h);
      // mái đổ nát
      c.beginPath();
      c.moveTo(x, 200 - h);
      c.lineTo(x + 18, 200 - h - 8 * hash(i + 1));
      c.lineTo(x + 34, 200 - h + 6);
      c.lineTo(x + 56, 200 - h - 4);
      c.lineTo(x + 56, 200 - h);
      c.fill();
      for (let wy = 0; wy < h - 14; wy += 14)
        for (let wx = 6; wx < 50; wx += 12)
          if (hash(i * 31 + wy + wx) > 0.55) {
            c.fillStyle = hash(i + wy) > 0.7 ? "#ffd27a" : "#4c4066";
            c.fillRect(x + wx, 200 - h + 8 + wy, 6, 7);
          }
    } else {
      // tường thành đá + cờ
      c.fillStyle = "#7d7873";
      c.fillRect(x, 150, 70, 50);
      for (let k = 0; k < 5; k++) c.fillRect(x + k * 15, 142, 9, 8);
      c.fillStyle = "#6a6560";
      for (let r = 0; r < 4; r++)
        c.fillRect(x + (r % 2) * 8, 156 + r * 11, 70, 1);
    }
  }
}

function drawGround(c: C, s: GameState) {
  const th = GROUND[s.lv.theme];
  const L = s.camX - 4;
  const R = s.camX + s.viewW + 4;
  for (const [x0, x1, y] of s.lv.ground) {
    if (x1 < L || x0 > R) continue;
    c.fillStyle = th.body;
    c.fillRect(x0, y, x1 - x0, VIEW_H - y + 2);
    c.fillStyle = th.top;
    c.fillRect(x0, y, x1 - x0, 4);
    c.fillStyle = th.dark;
    // vân đất
    for (
      let x = Math.max(x0, Math.floor(L / 16) * 16);
      x < Math.min(x1, R);
      x += 16
    ) {
      const k = hash(x);
      c.fillRect(x + k * 8, y + 10 + k * 18, 5, 2);
    }
    // mép bậc
    c.fillStyle = "rgba(0,0,0,0.25)";
    c.fillRect(x0, y, 1.5, VIEW_H - y);
  }
  for (const p of s.lv.platforms) {
    if (p.x + p.w < L || p.x > R) continue;
    rr(
      c,
      p.x,
      p.y,
      p.w,
      7,
      2,
      s.lv.theme === "city"
        ? "#7a7f8c"
        : s.lv.theme === "fortress"
          ? "#9a958f"
          : "#8a6a44",
    );
    c.fillStyle = "rgba(0,0,0,0.25)";
    for (let x = p.x + 6; x < p.x + p.w - 4; x += 14)
      c.fillRect(x, p.y + 7, 2, 6);
  }
}

// ------------------------------------------------------------ khung hình

export function render(
  c: C,
  s: GameState,
  fx: Fx,
  cssW: number,
  cssH: number,
  dpr: number,
) {
  const scale = cssH / VIEW_H;
  c.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  drawBackground(c, s);
  const sh = s.shake > 0 ? (Math.random() - 0.5) * s.shake : 0;
  const shy = s.shake > 0 ? (Math.random() - 0.5) * s.shake : 0;
  c.setTransform(
    dpr * scale,
    0,
    0,
    dpr * scale,
    dpr * scale * (-s.camX + sh),
    dpr * scale * shy,
  );
  drawGround(c, s);

  const time = s.t;
  const p = s.player;
  for (const h of s.hostages) drawHostage(c, h, time);
  for (const k of s.pickups) drawPickup(c, k, time);
  for (const t of s.tanks) if (t.alive) drawPlayerTank(c, t, time, t.occupied);
  for (const e of s.enemies) {
    const fl = e.hitT > 0;
    switch (e.kind) {
      case "drone":
        drawDrone(c, e, time);
        break;
      case "turret":
        if (!e.dead) drawTurret(c, e, p.x, p.y - 14);
        break;
      case "tank":
        if (!e.dead) drawEnemyTank(c, e);
        break;
      default:
        drawSoldier(c, e.x, e.y, e.facing, FOE[e.kind], {
          walk: Math.abs(e.vx) > 1 ? e.x : undefined,
          gun:
            e.kind === "knifer"
              ? "knife"
              : e.kind === "grenadier"
                ? "none"
                : "rifle",
          aimY: e.kind === "grenadier" && e.actT > 0 ? -0.8 : 0,
          act: e.actT,
          dead: e.dead ? e.deadT : undefined,
          flash: fl,
          airborne: !e.onGround && !e.dead,
        });
    }
  }
  if (s.boss) drawBoss(c, s.boss, s);

  // người chơi (nhấp nháy khi bất tử)
  if (
    p.tank < 0 &&
    !(p.inv > 0 && !p.dead && Math.floor(time * 16) % 2 === 0)
  ) {
    const gun =
      p.weapon === "pistol"
        ? "pistol"
        : p.weapon === "rocket" || p.weapon === "shotgun"
          ? "big"
          : "rifle";
    drawSoldier(c, p.x, p.y, p.facing, HERO, {
      walk: p.onGround && Math.abs(p.vx) > 1 ? p.walk : undefined,
      aimX: p.aimX,
      aimY: p.aimY,
      crouch: p.crouch,
      airborne: !p.onGround,
      gun: p.meleeT > 0 ? "knife" : gun,
      act: p.meleeT > 0 ? p.meleeT : time - p.shotT < 0.06 ? 1 : 0,
      dead: p.dead ? 1.6 - p.respawnT : undefined,
    });
    // lửa đầu nòng
    if (!p.dead && time - p.shotT < 0.05 && p.meleeT <= 0) {
      const h = p.crouch ? 10 : 17;
      const fx0 = p.x + p.aimX * 17;
      const fy0 = p.y - h + 3 + p.aimY * 14;
      circle(c, fx0, fy0, 3.5, "#fff1a8", false);
      circle(c, fx0, fy0, 1.8, "#ffffff", false);
    }
  }

  for (const b of s.bullets) drawBullet(c, b, time);

  // vụ nổ
  for (const b of fx.blasts) {
    const k = 1 - b.life / b.max;
    const r = b.r * (0.4 + k * 0.8);
    const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
    g.addColorStop(0, `rgba(255,250,220,${1 - k})`);
    g.addColorStop(0.4, `rgba(255,190,80,${0.9 - k * 0.9})`);
    g.addColorStop(1, "rgba(200,60,20,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(b.x, b.y, r, 0, Math.PI * 2);
    c.fill();
  }
  for (const q of fx.parts) {
    const k = q.life / q.max;
    c.globalAlpha = q.kind === "smoke" ? k * 0.45 : Math.min(1, k * 2);
    if (q.kind === "spark") {
      c.strokeStyle = q.color;
      c.lineWidth = q.size * 0.7;
      c.beginPath();
      c.moveTo(q.x, q.y);
      c.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03);
      c.stroke();
    } else {
      c.fillStyle = q.color;
      c.beginPath();
      c.arc(q.x, q.y, q.size, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;
  c.textAlign = "center";
  c.font = "bold 8px system-ui, sans-serif";
  for (const t of fx.texts) {
    c.globalAlpha = Math.min(1, t.life * 2);
    c.lineWidth = 2.5;
    c.strokeStyle = INK;
    c.strokeText(t.text, t.x, t.y);
    c.fillStyle = t.color;
    c.fillText(t.text, t.x, t.y);
  }
  c.globalAlpha = 1;

  // chớp trắng khi hạ trùm
  if (fx.flash > 0) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = `rgba(255,255,255,${fx.flash * 0.6})`;
    c.fillRect(0, 0, cssW, cssH);
  }
}
