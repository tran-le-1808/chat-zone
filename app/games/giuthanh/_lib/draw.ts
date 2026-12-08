/**
 * VẼ CHIẾN TRƯỜNG GIỮ THÀNH bằng Canvas 2D (hình khối tự vẽ, không cần ảnh).
 * Toạ độ vẽ: sau khi đặt camera, x = toạ độ thế giới, y ÂM là phía trên mặt đất (y = 0 là mặt đất).
 */
import { BASE_X, W } from "./data";
import {
  dirOf,
  unitDef,
  type GTState,
  type Projectile,
  type Side,
  type Unit,
} from "./game";
import { drawBase } from "./art/castle";
import { circ, INK, paint, SIDE_COLORS } from "./art/paint";
import { drawBackground, drawGround } from "./art/scene";
import { drawHeavy, drawSoldier } from "./art/units";
import {
  drawFxBehind,
  drawFxFront,
  drawVignette,
  hurtLevel,
  newCombatFx,
  stepCombatFx,
  trackHits,
  type CombatFx,
} from "./fx";

export { SIDE_COLORS };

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
  /** thời gian sống ban đầu (để nảy chữ lúc hiện) */
  max?: number;
  /** cỡ chữ (mặc định 12) */
  size?: number;
}
/** Quân vừa ngã: vẽ ngã ngửa rồi mờ dần */
export interface Corpse {
  x: number;
  side: Side;
  era: number;
  kind: number;
  life: number;
}
export interface Fx {
  parts: Particle[];
  texts: FloatText[];
  corpses: Corpse[];
  shake: number;
  /** chớp sáng toàn màn (lên thời đại / trống trận) */
  flash: number;
  flashColor: string;
  /** vệt chém, sóng xung kích, tia lửa, khói, chớp trắng khi trúng đòn */
  combat: CombatFx;
}
export const newFx = (): Fx => ({
  parts: [],
  texts: [],
  corpses: [],
  shake: 0,
  flash: 0,
  flashColor: "#fff",
  combat: newCombatFx(),
});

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

// ---------------------------------------------------------------- quân

const CORPSE_LIFE = 0.9;
/** phóng to hình quân khi vẽ (chỉ hiển thị, không đổi luật / khoảng cách) */
const UNIT_VIS = 1.15;

/**
 * ẢNH ĐỆM TƯ THẾ QUÂN: mỗi loại quân vẽ sẵn 12 bước đi + 5 nhịp ra đòn + 1 tư thế đứng đánh,
 * mỗi khung chỉ dán ảnh (vẽ trực tiếp ~35 nét/người làm máy nóng khi đông quân).
 */
const WALK_FRAMES = 12;
const STRIKE_LEVELS = 4;
/** hệ số bước của từng loại (khớp với nhịp chân trong art/units.ts) */
function walkRate(era: number, heavy: boolean) {
  if (!heavy) return 0.17;
  return [0.1, 0.15, 0.17, 0.11, 0.09][era];
}
interface Sprite {
  img: CanvasImageSource;
  /** bóng trắng cùng hình (chớp khi trúng đòn), tạo khi cần */
  white?: CanvasImageSource;
  x0: number;
  y0: number;
  w: number;
  h: number;
}
const sprites = new Map<string, Sprite>();

function spriteFor(u: Unit, time: number, k: number): Sprite {
  const def = unitDef(u);
  const heavy = def.role === "heavy";
  const dur = heavy ? 0.35 : 0.3;
  const since = time - u.lastHit;
  const strike =
    since >= 0 && since < dur ? Math.sin((since / dur) * Math.PI) : 0;
  const cycle = (Math.PI * 2) / walkRate(u.era, heavy);
  let pose: string;
  let fake: Unit;
  let ft: number;
  if (!u.attacking) {
    const f = Math.floor(((u.walked % cycle) / cycle) * WALK_FRAMES);
    pose = `w${f}`;
    fake = {
      ...u,
      id: 0,
      lastHit: -9,
      walked: ((f + 0.5) / WALK_FRAMES) * cycle,
    };
    ft = f * 0.11;
  } else {
    const lv = Math.round(strike * STRIKE_LEVELS);
    pose = `s${lv}`;
    // dựng lại đúng mức ra đòn: strike = sin(π·t/dur) ⇒ t = asin(lv/N)·dur/π
    ft = (Math.asin(lv / STRIKE_LEVELS) / Math.PI) * dur;
    fake = { ...u, id: 0, lastHit: 0, walked: 0 };
  }
  const key = `${u.era}|${u.kind}|${u.side}|${pose}|${k}`;
  const hit = sprites.get(key);
  if (hit) {
    // làm mới thứ tự (LRU)
    sprites.delete(key);
    sprites.set(key, hit);
    return hit;
  }
  const m = Math.max(def.w, def.h);
  const x0 = -m * 1.15 - 12;
  const x1 = m * 1.3 + 14;
  const y0 = -def.h * 1.6 - 22;
  const y1 = 6;
  const pw = Math.ceil((x1 - x0) * k);
  const ph = Math.ceil((y1 - y0) * k);
  let canvas: HTMLCanvasElement | OffscreenCanvas;
  if (typeof OffscreenCanvas !== "undefined")
    canvas = new OffscreenCanvas(pw, ph);
  else {
    canvas = document.createElement("canvas");
    canvas.width = pw;
    canvas.height = ph;
  }
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  if (heavy) drawHeavy(c, fake, ft, u.side);
  else drawSoldier(c, fake, def.h, ft, u.side);
  const sp = {
    img: canvas as CanvasImageSource,
    x0,
    y0,
    w: x1 - x0,
    h: y1 - y0,
  };
  sprites.set(key, sp);
  if (sprites.size > 150) sprites.delete(sprites.keys().next().value as string);
  return sp;
}

/** bóng trắng của ảnh đệm (giữ nguyên dáng, tô trắng) */
function whiteOf(sp: Sprite): CanvasImageSource {
  if (sp.white) return sp.white;
  const src = sp.img as { width: number; height: number };
  let canvas: HTMLCanvasElement | OffscreenCanvas;
  if (typeof OffscreenCanvas !== "undefined")
    canvas = new OffscreenCanvas(src.width, src.height);
  else {
    canvas = document.createElement("canvas");
    canvas.width = src.width;
    canvas.height = src.height;
  }
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  c.drawImage(sp.img, 0, 0);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = "#fff6e8";
  c.fillRect(0, 0, src.width, src.height);
  sp.white = canvas as CanvasImageSource;
  return sp.white;
}

/** độ phân giải ảnh đệm quân theo phép biến đổi hiện tại (tối đa ×2.5) */
const spriteRes = (ctx: CanvasRenderingContext2D) =>
  Math.min(2.5, Math.round(Math.abs(ctx.getTransform().a) * 10) / 10);

function drawUnit(
  ctx: CanvasRenderingContext2D,
  u: Unit,
  time: number,
  drum: boolean,
  hurt: number,
) {
  const def = unitDef(u);
  const side = u.side;
  ctx.save();
  // trúng đòn: giật lùi một chút
  ctx.translate(u.x - dirOf(side) * hurt * (def.role === "heavy" ? 1.5 : 3), 0);
  // bóng đổ
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 1, def.w * 0.62 * UNIT_VIS, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (drum) {
    // hào quang trống trận dưới chân
    ctx.strokeStyle =
      side === 0 ? "rgba(255,190,80,0.8)" : "rgba(120,190,255,0.8)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, def.w * 0.7, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.scale(dirOf(side) * UNIT_VIS, UNIT_VIS);
  const sp = spriteFor(u, time, spriteRes(ctx));
  ctx.drawImage(sp.img, sp.x0, sp.y0, sp.w, sp.h);
  if (hurt > 0) {
    ctx.globalAlpha = Math.min(1, hurt * 1.2) * 0.65;
    ctx.drawImage(whiteOf(sp), sp.x0, sp.y0, sp.w, sp.h);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // thanh máu
  if (u.hp < u.maxHp) {
    const bw = Math.max(18, def.w);
    const y = -def.h * UNIT_VIS - (def.role === "heavy" ? 18 : 13);
    ctx.fillStyle = "rgba(20,12,8,0.75)";
    ctx.beginPath();
    ctx.roundRect(u.x - bw / 2 - 1, y - 1, bw + 2, 5, 2);
    ctx.fill();
    const k = Math.max(0, u.hp) / u.maxHp;
    ctx.fillStyle = k < 0.35 ? "#ff5a4a" : side === 0 ? "#ffb347" : "#7fd0ff";
    ctx.beginPath();
    ctx.roundRect(u.x - bw / 2, y, bw * k, 3, 1.5);
    ctx.fill();
  }
}

function drawCorpse(ctx: CanvasRenderingContext2D, c: Corpse, time: number) {
  const k = 1 - c.life / CORPSE_LIFE; // 0 → 1
  const u: Unit = {
    id: 0,
    side: c.side,
    era: c.era,
    kind: c.kind,
    x: c.x,
    hp: 1,
    maxHp: 1,
    cd: 0,
    mul: 1,
    attacking: true,
    lastHit: -9,
    walked: 0,
  };
  const def = unitDef(u);
  const sp = spriteFor(u, time, spriteRes(ctx));
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, (1 - k) * 2.2));
  ctx.translate(c.x - dirOf(c.side) * k * 6, 0);
  ctx.scale(dirOf(c.side) * UNIT_VIS, UNIT_VIS);
  // ngã ngửa quanh gót chân sau
  const fall = Math.min(1, k * 2.4);
  ctx.translate(-def.w * 0.3, 0);
  ctx.rotate(-fall * (def.role === "heavy" ? 0.35 : 1.35));
  ctx.translate(def.w * 0.3, 0);
  ctx.drawImage(sp.img, sp.x0, sp.y0, sp.w, sp.h);
  ctx.restore();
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
  // đòn tuyệt kỹ rơi từ trời: vẽ to gấp đôi cho dễ thấy (trừ tia sét vốn đã kéo dài từ trời)
  if (p.target === -2 && p.kind !== "bolt" && p.kind !== "bullet") {
    const { x, y } = projPos(p);
    ctx.save();
    ctx.translate(x, -y);
    ctx.scale(2.2, 2.2);
    ctx.translate(-x, y);
    drawProjBody(ctx, p);
    ctx.restore();
    return;
  }
  drawProjBody(ctx, p);
}

function drawProjBody(ctx: CanvasRenderingContext2D, p: Projectile) {
  const { x, y, ang } = projPos(p);
  const c = SIDE_COLORS[p.side];
  switch (p.kind) {
    case "stone":
      circ(ctx, x, -y, 3);
      paint(ctx, "#958d80", 1);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(x - 1.6, -y - 1.8, 1.4, 1.2);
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
    case "shell": {
      const back = -Math.sign(p.x1 - p.x0 || 1);
      ctx.fillStyle = "rgba(255,150,60,0.35)";
      circ(ctx, x + back * 6, -y + 1, 3.6);
      ctx.fill();
      ctx.fillStyle = "rgba(255,190,90,0.8)";
      circ(ctx, x + back * 3.5, -y + 0.5, 2.4);
      ctx.fill();
      circ(ctx, x, -y, 4.5);
      paint(ctx, "#2a2b31", 1);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(x - 2.2, -y - 2.6, 1.8, 1.4);
      break;
    }
    case "plasma": {
      // cầu năng lượng có vệt đuôi
      const dx = p.x1 - p.x0;
      const dy = p.y1 - p.y0;
      const len = Math.hypot(dx, dy) || 1;
      const tx = (-dx / len) * 12;
      const ty = (-dy / len) * 12;
      const g = ctx.createLinearGradient(x, -y, x + tx, -(y + ty));
      g.addColorStop(0, c.glow);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = g;
      ctx.lineCap = "round";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, -y);
      ctx.lineTo(x + tx, -(y + ty));
      ctx.stroke();
      ctx.fillStyle = c.glow;
      ctx.globalAlpha = 0.45;
      circ(ctx, x, -y, 5.5);
      ctx.fill();
      ctx.globalAlpha = 1;
      circ(ctx, x, -y, 2.6);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      break;
    }
    case "bolt": {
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
      ctx.lineJoin = "round";
      ctx.strokeStyle = c.glow;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      break;
    }
  }
}

// ---------------------------------------------------------------- hiệu ứng

/** Thêm xác quân vừa ngã (tối đa 24) */
export function addCorpse(
  fx: Fx,
  c: { x: number; side: Side; era: number; kind: number },
) {
  fx.corpses.push({ ...c, life: CORPSE_LIFE });
  if (fx.corpses.length > 24) fx.corpses.shift();
}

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
  if (fx.corpses.length) {
    for (const c of fx.corpses) c.life -= dt;
    fx.corpses = fx.corpses.filter((c) => c.life > 0);
  }
  for (const t of fx.texts) {
    t.life -= dt;
    t.y += 26 * dt;
  }
  fx.texts = fx.texts.filter((t) => t.life > 0);
  fx.shake = Math.max(0, fx.shake - dt * 18);
  fx.flash = Math.max(0, fx.flash - dt * 1.8);
  stepCombatFx(fx.combat, dt);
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
  drawBackground(ctx, cam, viewEra, time, dpr);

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

  drawGround(ctx, viewEra, cam, BELOW, dpr);
  drawBase(ctx, s, 0, time);
  drawBase(ctx, s, 1, time);

  // trúng đòn: chớp trắng + số sát thương nảy trên đầu quân địch
  for (const h of trackHits(fx.combat, s)) {
    if (h.side !== 1 || h.dmg < 1) continue;
    const big = h.dmg >= h.maxHp * 0.25;
    const def = unitDef(s.units.find((u) => u.id === h.id)!);
    fx.texts.push({
      x: h.x + (Math.random() - 0.5) * 10,
      y: def.h * UNIT_VIS + 8,
      text: String(Math.round(h.dmg)),
      color: big ? "#ffb347" : "#fff3dc",
      life: 0.75,
      max: 0.75,
      size: big ? 14 : 10,
    });
  }
  if (fx.texts.length > 60) fx.texts.splice(0, fx.texts.length - 60);
  drawFxBehind(ctx, fx.combat);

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
      drawUnit(
        ctx,
        u,
        s.t,
        s.sides[u.side].drumLeft > 0,
        hurtLevel(fx.combat, u.id),
      );
  for (const c of fx.corpses)
    if (c.x > left && c.x < right) drawCorpse(ctx, c, s.t);
  for (const p of s.projs) drawProj(ctx, p);
  drawFxFront(ctx, fx.combat);

  for (const p of fx.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, -p.y, p.size * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  for (const t of fx.texts) {
    const age = t.max === undefined ? 1 : t.max - t.life;
    // nảy chữ: phóng to lúc mới hiện rồi thu về
    const pop = age < 0.12 ? 1 + (1 - age / 0.12) * 0.7 : 1;
    ctx.font = `900 ${Math.round((t.size ?? 12) * pop)}px system-ui, sans-serif`;
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeText(t.text, t.x, -t.y);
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
  if (fx.combat.vignette > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawVignette(ctx, fx.combat, cam.w, cam.h);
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
