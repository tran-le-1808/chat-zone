/**
 * HIỆU ỨNG ĐÁNH NHAU (chỉ để nhìn, không đổi luật nên đấu online vẫn khớp):
 *  - vệt chém hình lưỡi liềm khi cận chiến, vòng sóng xung kích dưới đất khi nổ / quân nặng nện
 *  - quầng sáng cộng màu (lửa đầu nòng, lõi vụ nổ, plasma), tia lửa kéo vệt, khói cuộn, mảnh vỡ
 *  - quân trúng đòn chớp trắng + giật lùi, số sát thương nảy lên; thành trúng đòn rơi gạch đá
 *  - viền đỏ quanh màn khi thành mình bị đánh mạnh
 * Toạ độ như draw.ts: x thế giới, y dương là phía trên mặt đất.
 */
import type { GTState } from "./game";

export interface Ring {
  x: number;
  y: number;
  r: number;
  life: number;
  dur: number;
  color: string;
  width: number;
  /** vòng nằm trên mặt đất (dẹt) hay vòng tròn giữa không trung */
  flat: boolean;
}
export interface Slash {
  x: number;
  y: number;
  dir: number;
  size: number;
  life: number;
  dur: number;
  color: string;
  /** góc nghiêng ngẫu nhiên cho đỡ đơn điệu */
  tilt: number;
}
export interface Glow {
  x: number;
  y: number;
  r: number;
  life: number;
  dur: number;
  color: string;
}
/** hạt kiểu tia lửa (kéo vệt), khói (to dần, bay lên) hoặc mảnh vỡ (xoay, nảy) */
export interface FxBit {
  kind: "spark" | "smoke" | "chunk";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  grav: number;
  rot: number;
  vr: number;
}

export interface CombatFx {
  rings: Ring[];
  slashes: Slash[];
  glows: Glow[];
  bits: FxBit[];
  /** máu lần trước của từng quân (phát hiện trúng đòn, chạy được cả máy khách online) */
  hp: Map<number, number>;
  /** thời gian còn chớp trắng của quân vừa trúng đòn */
  hurt: Map<number, number>;
  /** lần hiện số sát thương gần nhất theo quân (tránh rối mắt) */
  dmgAt: Map<number, number>;
  /** viền đỏ quanh màn (0..1) */
  vignette: number;
  clock: number;
}

export const newCombatFx = (): CombatFx => ({
  rings: [],
  slashes: [],
  glows: [],
  bits: [],
  hp: new Map(),
  hurt: new Map(),
  dmgAt: new Map(),
  vignette: 0,
  clock: 0,
});

export const HURT_TIME = 0.14;
const MAX_BITS = 360;

// ---------------------------------------------------------------- tạo hiệu ứng

export function ring(
  fx: CombatFx,
  x: number,
  y: number,
  r: number,
  color: string,
  dur = 0.45,
  width = 3,
  flat = true,
) {
  fx.rings.push({ x, y, r, life: dur, dur, color, width, flat });
  if (fx.rings.length > 40) fx.rings.shift();
}

export function slash(
  fx: CombatFx,
  x: number,
  y: number,
  dir: number,
  size: number,
  color: string,
  dur = 0.2,
) {
  fx.slashes.push({
    x,
    y,
    dir,
    size,
    life: dur,
    dur,
    color,
    tilt: (Math.random() - 0.5) * 0.7,
  });
  if (fx.slashes.length > 40) fx.slashes.shift();
}

export function glow(
  fx: CombatFx,
  x: number,
  y: number,
  r: number,
  color: string,
  dur = 0.18,
) {
  fx.glows.push({ x, y, r, life: dur, dur, color });
  if (fx.glows.length > 50) fx.glows.shift();
}

function pushBit(fx: CombatFx, b: FxBit) {
  fx.bits.push(b);
  if (fx.bits.length > MAX_BITS) fx.bits.splice(0, fx.bits.length - MAX_BITS);
}

/** tia lửa toé theo hướng dir (±1), độ toả spread (radian) */
export function sparks(
  fx: CombatFx,
  x: number,
  y: number,
  n: number,
  color: string,
  speed = 160,
  dir = 0,
  spread = Math.PI,
) {
  for (let i = 0; i < n; i++) {
    const base = dir === 0 ? Math.PI / 2 : dir > 0 ? 0.35 : Math.PI - 0.35;
    const a = base + (Math.random() - 0.5) * spread * 2;
    const v = speed * (0.45 + Math.random() * 0.75);
    const life = 0.18 + Math.random() * 0.22;
    pushBit(fx, {
      kind: "spark",
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life,
      max: life,
      size: 1.2 + Math.random() * 0.9,
      color,
      grav: 380,
      rot: 0,
      vr: 0,
    });
  }
}

export function smoke(
  fx: CombatFx,
  x: number,
  y: number,
  n: number,
  color = "#8d8579",
  size = 6,
  rise = 18,
) {
  for (let i = 0; i < n; i++) {
    const life = 0.7 + Math.random() * 0.7;
    pushBit(fx, {
      kind: "smoke",
      x: x + (Math.random() - 0.5) * size * 1.6,
      y: y + Math.random() * size * 0.6,
      vx: (Math.random() - 0.5) * 26,
      vy: rise * (0.5 + Math.random()),
      life,
      max: life,
      size: size * (0.7 + Math.random() * 0.6),
      color,
      grav: -6,
      rot: 0,
      vr: 0,
    });
  }
}

/** mảnh vỡ (đá, gỗ, kim loại) văng lên rồi rơi nảy */
export function chunks(
  fx: CombatFx,
  x: number,
  y: number,
  n: number,
  color: string,
  speed = 120,
  dir = 0,
) {
  for (let i = 0; i < n; i++) {
    const a =
      Math.PI / 2 + (dir === 0 ? 0 : -dir * 0.6) + (Math.random() - 0.5) * 1.8;
    const v = speed * (0.5 + Math.random() * 0.7);
    const life = 0.8 + Math.random() * 0.6;
    pushBit(fx, {
      kind: "chunk",
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life,
      max: life,
      size: 1.6 + Math.random() * 2.4,
      color,
      grav: 420,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 18,
    });
  }
}

/** vụ nổ trọn gói: quầng sáng, sóng xung kích, tia lửa, khói, mảnh đất */
export function explosion(
  fx: CombatFx,
  x: number,
  y: number,
  r: number,
  core = "#ffb347",
) {
  glow(fx, x, Math.max(4, y), r * 1.5, core, 0.28);
  glow(fx, x, Math.max(4, y), r * 0.7, "#fff4d0", 0.14);
  ring(fx, x, 0, r * 1.8, "rgba(255,230,180,0.9)", 0.4, 3.5);
  if (y > 18) ring(fx, x, y, r * 1.3, "rgba(255,240,210,0.8)", 0.3, 2, false);
  sparks(fx, x, Math.max(3, y), Math.round(r / 2.5), core, r * 7);
  smoke(fx, x, Math.max(2, y * 0.6), Math.round(r / 6) + 2, "#6f665c", r * 0.4);
  chunks(fx, x, 2, Math.round(r / 6), "#5a4a3a", r * 5);
}

// ---------------------------------------------------------------- trúng đòn

export interface HitInfo {
  id: number;
  x: number;
  side: 0 | 1;
  dmg: number;
  maxHp: number;
}

/**
 * So máu từng quân với lần vẽ trước: quân mất máu thì chớp trắng.
 * Trả về các lần trúng đòn đủ lớn để hiện số (mỗi quân tối đa ~3 lần/giây).
 */
export function trackHits(fx: CombatFx, s: GTState): HitInfo[] {
  const out: HitInfo[] = [];
  for (const u of s.units) {
    const prev = fx.hp.get(u.id);
    if (prev !== undefined && u.hp < prev - 0.05) {
      fx.hurt.set(u.id, HURT_TIME);
      const last = fx.dmgAt.get(u.id) ?? -9;
      if (fx.clock - last > 0.3) {
        fx.dmgAt.set(u.id, fx.clock);
        out.push({
          id: u.id,
          x: u.x,
          side: u.side,
          dmg: prev - u.hp,
          maxHp: u.maxHp,
        });
      }
    }
    fx.hp.set(u.id, u.hp);
  }
  if (fx.hp.size > s.units.length + 30) {
    const alive = new Set(s.units.map((u) => u.id));
    for (const id of fx.hp.keys())
      if (!alive.has(id)) {
        fx.hp.delete(id);
        fx.dmgAt.delete(id);
      }
  }
  return out;
}

/** 0..1: mức chớp trắng của quân */
export const hurtLevel = (fx: CombatFx, id: number) =>
  Math.max(0, (fx.hurt.get(id) ?? 0) / HURT_TIME);

// ---------------------------------------------------------------- cập nhật

export function stepCombatFx(fx: CombatFx, dt: number) {
  fx.clock += dt;
  for (const r of fx.rings) r.life -= dt;
  fx.rings = fx.rings.filter((r) => r.life > 0);
  for (const sl of fx.slashes) sl.life -= dt;
  fx.slashes = fx.slashes.filter((sl) => sl.life > 0);
  for (const g of fx.glows) g.life -= dt;
  fx.glows = fx.glows.filter((g) => g.life > 0);
  for (const b of fx.bits) {
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy -= b.grav * dt;
    b.rot += b.vr * dt;
    if (b.kind === "smoke") {
      b.vx *= 1 - dt * 1.5;
      continue;
    }
    if (b.y < 0) {
      b.y = 0;
      if (b.kind === "spark") b.life = Math.min(b.life, 0.05);
      b.vy *= -0.35;
      b.vx *= 0.55;
      b.vr *= 0.5;
    }
  }
  fx.bits = fx.bits.filter((b) => b.life > 0);
  for (const [id, t] of fx.hurt) {
    if (t - dt <= 0) fx.hurt.delete(id);
    else fx.hurt.set(id, t - dt);
  }
  fx.vignette = Math.max(0, fx.vignette - dt * 1.6);
}

// ---------------------------------------------------------------- vẽ

/** ảnh đệm quầng sáng tròn theo màu (vẽ cộng màu bằng "lighter") */
const glowCache = new Map<string, CanvasImageSource>();
function glowImg(color: string): CanvasImageSource {
  const hit = glowCache.get(color);
  if (hit) return hit;
  const n = 64;
  let cv: HTMLCanvasElement | OffscreenCanvas;
  if (typeof OffscreenCanvas !== "undefined") cv = new OffscreenCanvas(n, n);
  else {
    cv = document.createElement("canvas");
    cv.width = n;
    cv.height = n;
  }
  const c = cv.getContext("2d") as CanvasRenderingContext2D;
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.22, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
  glowCache.set(color, cv as CanvasImageSource);
  if (glowCache.size > 40)
    glowCache.delete(glowCache.keys().next().value as string);
  return cv as CanvasImageSource;
}

/** vẽ phía sau quân: sóng xung kích sát đất */
export function drawFxBehind(ctx: CanvasRenderingContext2D, fx: CombatFx) {
  for (const r of fx.rings) {
    if (!r.flat) continue;
    const p = 1 - r.life / r.dur;
    const e = 1 - (1 - p) * (1 - p);
    ctx.globalAlpha = (1 - p) * 0.9;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width * (1 - p * 0.6);
    ctx.beginPath();
    ctx.ellipse(
      r.x,
      -r.y,
      r.r * e + 2,
      (r.r * e + 2) * 0.22,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** vẽ phía trước quân: khói, mảnh vỡ, vệt chém, quầng sáng, tia lửa */
export function drawFxFront(ctx: CanvasRenderingContext2D, fx: CombatFx) {
  // khói + mảnh vỡ (thường)
  for (const b of fx.bits) {
    const k = b.life / b.max;
    if (b.kind === "smoke") {
      ctx.globalAlpha = Math.min(1, k * 1.4) * 0.38;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, -b.y, b.size * (1 + (1 - k) * 1.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (b.kind === "chunk") {
      ctx.globalAlpha = Math.min(1, k * 3);
      ctx.fillStyle = b.color;
      ctx.save();
      ctx.translate(b.x, -b.y);
      ctx.rotate(b.rot);
      ctx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 0.75);
      ctx.restore();
    }
  }
  // vòng sóng giữa không trung
  for (const r of fx.rings) {
    if (r.flat) continue;
    const p = 1 - r.life / r.dur;
    ctx.globalAlpha = (1 - p) * 0.8;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width * (1 - p * 0.5);
    ctx.beginPath();
    ctx.arc(r.x, -r.y, r.r * (1 - (1 - p) * (1 - p)) + 1, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = "lighter";
  // vệt chém lưỡi liềm: quét nhanh rồi mờ
  for (const sl of fx.slashes) {
    const p = 1 - sl.life / sl.dur;
    const sweep = Math.min(1, p * 2.6);
    const a0 = -1.25;
    const a1 = a0 + 2.5 * (1 - (1 - sweep) * (1 - sweep));
    const R = sl.size;
    ctx.save();
    ctx.translate(sl.x, -sl.y);
    ctx.scale(sl.dir, 1);
    ctx.rotate(sl.tilt);
    ctx.globalAlpha = Math.max(0, 1 - p * p) * 0.95;
    ctx.fillStyle = sl.color;
    ctx.beginPath();
    ctx.arc(-R * 0.55, 0, R, a0, a1);
    ctx.arc(-R * 0.75, 0, R * 0.86, a1, a0, true);
    ctx.closePath();
    ctx.fill();
    // lõi trắng mảnh
    ctx.globalAlpha *= 0.8;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-R * 0.55, 0, R, a0 + 0.3, a1);
    ctx.arc(-R * 0.62, 0, R * 0.95, a1, a0 + 0.3, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // quầng sáng
  for (const g of fx.glows) {
    const k = g.life / g.dur;
    const r = g.r * (0.7 + (1 - k) * 0.5);
    ctx.globalAlpha = k;
    ctx.drawImage(glowImg(g.color), g.x - r, -g.y - r, r * 2, r * 2);
  }
  // tia lửa kéo vệt
  ctx.lineCap = "round";
  for (const b of fx.bits) {
    if (b.kind !== "spark") continue;
    const k = b.life / b.max;
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.size;
    ctx.beginPath();
    ctx.moveTo(b.x, -b.y);
    ctx.lineTo(b.x - b.vx * 0.035, -b.y + b.vy * 0.035);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

/** viền đỏ quanh màn khi thành mình bị đánh (toạ độ màn hình) */
export function drawVignette(
  ctx: CanvasRenderingContext2D,
  fx: CombatFx,
  w: number,
  h: number,
) {
  if (fx.vignette <= 0.01) return;
  const g = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.35,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.72,
  );
  g.addColorStop(0, "rgba(200,20,10,0)");
  g.addColorStop(1, `rgba(200,20,10,${Math.min(0.55, fx.vignette * 0.55)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
