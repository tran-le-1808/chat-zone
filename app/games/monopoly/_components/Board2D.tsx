"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Bus,
  Dices,
  Flag,
  Gift,
  Hand,
  Hotel,
  House,
  Landmark,
  Lock,
  PartyPopper,
  Plane,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { Player3D, Tile3DData } from "./Board3D";
import type { PawnState, PawnType } from "./Pawn3D";
import { SPECIAL_TILES } from "./board/theme";
import {
  SLOTS,
  T_STEP,
  hopPose,
  jitter,
  landSpring,
} from "./board/anim/stepTimeline";
import { clearMoveHint, getMoveHint } from "./board/anim/moveBus";
import { moveFxEnabled, prefersReducedMotion } from "./board/anim/animSettings";
import {
  playFlight,
  playFlightLand,
  playStepLand,
} from "./board/anim/stepSound";

/**
 * BÀN CỜ 2D (DOM thuần, không WebGL).
 *
 * Vòng 32 ô xếp trên lưới 9×9 (4 góc: Bắt đầu ↘, Nhà tù ↙, Lễ hội ↖, Du lịch ↗ — giống bàn 3D).
 * Ô co giãn theo khung hình (điện thoại ngang: ô rộng & thấp) nên chữ luôn nằm ngang, dễ đọc.
 * Quân cờ chỉ chạy requestAnimationFrame khi đang di chuyển; đứng yên = không tốn khung hình nào.
 */

const PAWN_EMOJI: Record<PawnType, string> = {
  dragon: "🦾",
  bunny: "🥷",
  cat: "⚡",
  lion: "🛡️",
};

const SPECIAL_ICON: Record<string, LucideIcon> = {
  GO: Flag,
  JAIL: Lock,
  FESTIVAL: PartyPopper,
  TRAVEL: Plane,
  CHANCE: Gift,
  FATE: Sparkles,
  TAX: Landmark,
  STATION: Bus,
  MINIGAME: Hand,
  XOCDIA: Dices,
};

const money = (n: number) => `$${n.toLocaleString("vi-VN")}`;

/** Ô thứ i trên lưới 9×9: dãy 0 hàng dưới (phải→trái), 1 cột trái (dưới→trên), 2 hàng trên, 3 cột phải */
export function tileCell(i: number) {
  const side = Math.floor(i / 8) % 4;
  const k = i % 8;
  switch (side) {
    case 0:
      return { r: 8, c: 8 - k, side, corner: k === 0 };
    case 1:
      return { r: 8 - k, c: 0, side, corner: k === 0 };
    case 2:
      return { r: 0, c: k, side, corner: k === 0 };
    default:
      return { r: k, c: 8, side, corner: k === 0 };
  }
}

/** Hướng "vào trong bàn" của từng dãy (đơn vị lưới) */
const INWARD: Record<number, [number, number]> = {
  0: [0, -1],
  1: [1, 0],
  2: [0, 1],
  3: [-1, 0],
};

/** Màu chữ đọc được trên nền màu `hex` */
function inkOn(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#fff";
  const n = parseInt(m[1], 16);
  const lum =
    (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) /
    255;
  return lum > 0.62 ? "#1e2235" : "#ffffff";
}

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setSize((s) =>
        Math.abs(s.w - width) < 0.5 && Math.abs(s.h - height) < 0.5
          ? s
          : { w: width, h: height },
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

// ---------------------------------------------------------------------------
// Ô ĐẤT
// ---------------------------------------------------------------------------

interface TileViewProps {
  tile: Tile3DData;
  side: number;
  corner: boolean;
  ownerColor?: string;
  ownerName?: string;
  monopoly: boolean;
  selectable: boolean;
  onPick: (id: number) => void;
  register: (id: number, el: HTMLElement | null) => void;
  style: CSSProperties;
}

/** Bố cục theo dãy: dải màu nhóm nằm ở mép TRONG bàn cờ */
const FLOW = ["flex-col", "flex-row-reverse", "flex-col-reverse", "flex-row"];
/** Vạch màu chủ sở hữu nằm ở mép NGOÀI bàn cờ */
const OWNER_EDGE = [
  "inset-x-0 bottom-0 h-[3px]",
  "inset-y-0 left-0 w-[3px]",
  "inset-x-0 top-0 h-[3px]",
  "inset-y-0 right-0 w-[3px]",
];

const TileView = memo(function TileView({
  tile,
  side,
  corner,
  ownerColor,
  ownerName,
  monopoly,
  selectable,
  onPick,
  register,
  style,
}: TileViewProps) {
  const buyable = tile.type === "PROPERTY" || tile.type === "STATION";
  const special = SPECIAL_TILES[tile.type ?? ""];
  const Icon = SPECIAL_ICON[tile.type ?? ""];
  const vertical = side === 1 || side === 3; // cột trái / phải: dải màu đứng
  // Bến xe: biểu tượng xe buýt đã nói rõ, chỉ ghi hướng ("BẾN XE TÂY" -> "Bến Tây") cho gọn 2 dòng
  const label =
    tile.type === "STATION"
      ? tile.name
          .replace(/^BẾN XE\s*/i, "Bến ")
          .replace(
            /\s(\S)(\S*)$/u,
            (_: string, a: string, b: string) => ` ${a}${b.toLowerCase()}`,
          )
      : buyable
        ? tile.name
        : (special?.label ?? tile.name);

  const aria = buyable
    ? `${label}. ${ownerName ? `Chủ: ${ownerName}. Thuê ${money(tile.currentRent ?? 0)}` : `Giá ${money(tile.landPrice ?? 0)}`}`
    : label;

  const face = buyable
    ? ownerColor
      ? `color-mix(in srgb, ${ownerColor} 16%, #fbf3dd)`
      : "#fbf3dd"
    : (special?.base ?? "#fbf3dd");

  return (
    <button
      type="button"
      onClick={() => onPick(tile.id)}
      aria-label={aria}
      className={`group absolute p-[2px] outline-none ${selectable ? "z-[2] cursor-pointer" : ""}`}
      style={style}
    >
      <span
        ref={(el) => register(tile.id, el)}
        className={`relative flex h-full w-full overflow-hidden rounded-[8px] shadow-[0_1px_0_rgba(80,60,20,0.18),0_0_0_1px_rgba(80,60,20,0.08)] transition-[filter] group-hover:brightness-[0.97] group-focus-visible:ring-2 group-focus-visible:ring-sky-500 ${
          corner ? "flex-col" : FLOW[side]
        }`}
        style={{ background: face }}
      >
        {/* Dải màu nhóm + nhà đã xây */}
        {buyable && !corner && (
          <span
            className={`flex shrink-0 items-center justify-center gap-[2px] ${vertical ? "w-[24%] flex-col" : "h-[26%]"}`}
            style={{ background: tile.color, color: "#fff" }}
          >
            {tile.hasVilla ? (
              <Hotel className="h-[1em] w-[1em] drop-shadow" aria-hidden />
            ) : (
              Array.from({ length: tile.houses }, (_, i) => (
                <House
                  key={i}
                  className="h-[0.8em] w-[0.8em] drop-shadow"
                  strokeWidth={2.6}
                  aria-hidden
                />
              ))
            )}
          </span>
        )}

        {/* Nội dung */}
        <span className="flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-[0.15em] px-[0.25em] text-center leading-[1.1]">
          {buyable ? (
            <>
              <span className="line-clamp-2 font-bold text-[#1f2a44]">
                {tile.type === "STATION" && (
                  <Bus
                    className="mr-[0.15em] inline h-[0.95em] w-[0.95em] align-[-0.12em] text-slate-500"
                    aria-hidden
                  />
                )}
                {label}
              </span>
              {ownerColor ? (
                <span
                  className="rounded-full px-[0.45em] py-[0.05em] text-[0.86em] font-extrabold tabular-nums"
                  style={{ background: ownerColor, color: inkOn(ownerColor) }}
                >
                  {money(tile.currentRent ?? 0)}
                </span>
              ) : (
                <span className="text-[0.86em] font-semibold tabular-nums text-slate-500">
                  {money(tile.landPrice ?? 0)}
                </span>
              )}
            </>
          ) : (
            <>
              {Icon && (
                <Icon
                  className={
                    corner ? "h-[2.1em] w-[2.1em]" : "h-[1.45em] w-[1.45em]"
                  }
                  style={{ color: special?.accent }}
                  strokeWidth={2.2}
                  aria-hidden
                />
              )}
              <span
                className="text-[0.78em] font-extrabold uppercase tracking-wide"
                style={{ color: special?.accent }}
              >
                {label}
              </span>
            </>
          )}
        </span>

        {/* Vạch chủ sở hữu ở mép ngoài */}
        {ownerColor && !corner && (
          <span
            aria-hidden
            className={`absolute ${OWNER_EDGE[side]}`}
            style={{ background: ownerColor }}
          />
        )}

        {/* Đủ bộ màu: tiền thuê ×2 */}
        {monopoly && (
          <span className="absolute right-[2px] top-[2px] rounded-full bg-amber-400 px-[0.35em] text-[0.7em] font-black leading-[1.35] text-amber-950 shadow">
            ×2
          </span>
        )}

        {/* Lễ hội: viền đỏ – vàng (tĩnh) + lồng đèn */}
        {tile.isFestival && (
          <>
            <span
              aria-hidden
              className="b2-festival pointer-events-none absolute inset-0 rounded-[8px]"
            />
            <span
              aria-hidden
              className="absolute left-[3px] top-[2px] text-[0.95em] leading-none drop-shadow-sm"
              title="Đang tổ chức lễ hội"
            >
              🏮
            </span>
          </>
        )}

        {/* Đang chọn điểm đến (Du lịch) */}
        {selectable && (
          <span
            aria-hidden
            className="b2-pick pointer-events-none absolute inset-0 rounded-[8px]"
          />
        )}
      </span>
    </button>
  );
});

// ---------------------------------------------------------------------------
// QUÂN CỜ
// ---------------------------------------------------------------------------

type HopKind = "step" | "jump" | "flight";
interface Hop {
  kind: HopKind;
  tile: number;
  fx: number;
  fy: number;
  t0: number;
  dur: number;
  H: number;
  idx: number;
  last: boolean;
  dir: number;
  fired: boolean;
}

interface TokenProps {
  playerId: number;
  type: PawnType;
  color: string;
  tileId: number;
  state: PawnState;
  active: boolean;
  size: number;
  /** Điểm đứng (chân quân cờ) trên ô `id`, đã cộng khe đứng hiện tại */
  standAt: (id: number) => { x: number; y: number };
  pressTile: (id: number, strong: boolean) => void;
}

const easeInOut = (p: number) =>
  p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

function Token({
  playerId,
  type,
  color,
  tileId,
  state,
  active,
  size: Sz,
  standAt,
  pressTile,
}: TokenProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const dustRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLSpanElement>(null);

  const S = useRef({
    ready: false,
    x: 0,
    y: 0,
    lastTile: tileId,
    queue: [] as number[],
    hop: null as Hop | null,
    run: 0,
    runActive: false,
    idx: 0,
    lastStartT: -1,
    prevOwn: T_STEP,
    kObs: 1,
    landT: -10,
    lastFrame: 0,
    raf: 0,
    /** Lệnh nhảy xa / bay đặt từ effect, chạy ở khung kế */
    pending: null as HopKind | null,
  });

  const latest = useRef({ tileId, state, standAt, pressTile, Sz });
  useEffect(() => {
    latest.current = { tileId, state, standAt, pressTile, Sz };
  });

  /** Ghi transform trực tiếp (không render lại React) */
  const paint = useCallback(
    (
      x: number,
      y: number,
      lift: number,
      sy: number,
      rot: number,
      angle: number,
    ) => {
      const Z = latest.current.Sz;
      const outer = outerRef.current;
      const body = bodyRef.current;
      const shadow = shadowRef.current;
      if (!outer || !body || !shadow) return;
      outer.style.transform = `translate3d(${x - Z / 2}px, ${y - Z * 0.88 - lift}px, 0)`;
      outer.style.zIndex = String(Math.round(y) + (lift > 1 ? 2000 : 0));
      const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
      body.style.transform = `rotate(${rot}deg) scale(${sxz}, ${sy})`;
      const k = Math.min(1, lift / (Z * 2.2));
      shadow.style.transform = `translate3d(${x - Z * 0.34}px, ${y - Z * 0.1}px, 0) scale(${1 - k * 0.5})`;
      shadow.style.opacity = String(0.32 * (1 - k * 0.6));
      if (planeRef.current)
        planeRef.current.style.transform = `rotate(${angle + 45}deg)`;
    },
    [],
  );

  const dust = useCallback((x: number, y: number, strong: boolean) => {
    const el = dustRef.current;
    if (!el || !moveFxEnabled()) return;
    const Z = latest.current.Sz;
    const at = `translate3d(${x - Z / 2}px, ${y - Z * 0.2}px, 0)`;
    el.animate(
      [
        { transform: `${at} scale(0.35)`, opacity: strong ? 0.75 : 0.55 },
        { transform: `${at} scale(${strong ? 1.75 : 1.35})`, opacity: 0 },
      ],
      { duration: strong ? 520 : 360, easing: "cubic-bezier(.2,.8,.3,1)" },
    );
  }, []);

  const tick = useCallback(
    function tick(ms: number) {
      const s = S.current;
      const L = latest.current;
      s.raf = 0;
      const now = ms / 1000;
      const dt = Math.min(0.05, s.lastFrame ? now - s.lastFrame : 0.016);
      s.lastFrame = now;
      const reduced = prefersReducedMotion();
      const stepping = L.state === "moving" || L.state === "landing";

      const fireLand = (h: Hop) => {
        h.fired = true;
        s.landT = now;
        const strong = h.last || h.kind === "jump";
        if (moveFxEnabled()) {
          L.pressTile(h.tile, strong);
          const p = L.standAt(h.tile);
          dust(p.x, p.y, strong);
        }
        if (h.kind === "step")
          playStepLand({ last: h.last, playerId, step: h.idx });
      };

      const startHop = (kind: HopKind, id: number) => {
        const to = L.standAt(id);
        const dist = Math.hypot(to.x - s.x, to.y - s.y);
        const last =
          kind === "step" && L.state === "landing" && s.queue.length === 0;
        let dur: number;
        let H: number;
        let idx = -1;
        if (kind === "flight") {
          dur = 1.9;
          H = Math.min(L.Sz * 5, L.Sz * 1.4 + dist * 0.35);
          playFlight(1.9);
        } else if (kind === "jump") {
          dur = Math.min(0.6, 0.24 + (dist / L.Sz) * 0.03);
          H = Math.min(L.Sz * 3, L.Sz + dist * 0.22);
        } else {
          idx = s.idx++;
          const [jt, jh] = jitter(playerId, s.run, idx);
          const own =
            T_STEP *
            (idx === 0 ? 1.15 : 1) *
            (last ? 1.25 : 1) *
            (1 + 0.04 * jt);
          const hint = getMoveHint(playerId)?.[idx];
          if (hint === undefined && s.lastStartT >= 0) {
            // Máy khách: bám nhịp thực tế của chủ phòng
            s.kObs = Math.min(
              1,
              Math.max(0.5, (now - s.lastStartT) / s.prevOwn),
            );
          }
          dur = hint ?? own * s.kObs;
          dur /= 1 + 0.5 * s.queue.length; // đang trễ -> bắt kịp
          s.lastStartT = now;
          s.prevOwn = own;
          H = L.Sz * 0.8 * (last ? 1.2 : 1) * (1 + 0.05 * jh);
          if (reduced) {
            dur = Math.min(dur, 0.12);
            H = 0;
          }
        }
        s.hop = {
          kind,
          tile: id,
          fx: s.x,
          fy: s.y,
          t0: now,
          dur,
          H,
          idx,
          last,
          dir: Math.sign(to.x - s.x),
          fired: false,
        };
      };

      if (!s.hop && s.queue.length) startHop("step", s.queue.shift() as number);
      // Lệnh nhảy/bay đến từ sync()
      if (s.pending) {
        const kind = s.pending;
        s.pending = null;
        startHop(kind, L.tileId);
      }

      let lift = 0;
      let sy = 1;
      let rot = 0;
      let angle = 0;
      let x = s.x;
      let y = s.y;
      let settled = true;
      const h = s.hop;

      if (h) {
        settled = false;
        const t = now - h.t0;
        const to = L.standAt(h.tile);
        if (h.kind === "step") {
          if (reduced) {
            const p = Math.min(1, t / h.dur);
            x = h.fx + (to.x - h.fx) * easeInOut(p);
            y = h.fy + (to.y - h.fy) * easeInOut(p);
            if (p >= 0.9 && !h.fired) fireLand(h);
          } else {
            const pose = hopPose(t, h.dur, h.H);
            x = h.fx + (to.x - h.fx) * pose.u;
            y = h.fy + (to.y - h.fy) * pose.u + pose.sink * L.Sz;
            lift = pose.lift;
            sy = pose.landed ? 1 : pose.sy;
            rot = ((pose.pitch * 180) / Math.PI) * h.dir;
            if (pose.landed && !h.fired) fireLand(h);
          }
        } else {
          const p = Math.min(1, t / h.dur);
          const e = easeInOut(p);
          x = h.fx + (to.x - h.fx) * e;
          y = h.fy + (to.y - h.fy) * e;
          lift = 4 * h.H * p * (1 - p);
          if (h.kind === "flight") {
            // Mũi máy bay theo tiếp tuyến đường bay
            const q = Math.min(1, p + 0.02);
            const e2 = easeInOut(q);
            const x2 = h.fx + (to.x - h.fx) * e2;
            const y2 = h.fy + (to.y - h.fy) * e2 - 4 * h.H * q * (1 - q);
            angle = (Math.atan2(y2 - (y - lift), x2 - x) * 180) / Math.PI;
          } else {
            sy = 1 + 0.14 * Math.sin(Math.PI * p);
            rot = 8 * Math.sin(Math.PI * p) * h.dir;
          }
          if (p >= 1 && !h.fired) {
            if (h.kind === "jump") fireLand(h);
            else {
              h.fired = true;
              s.landT = now;
              playFlightLand();
              if (moveFxEnabled()) {
                L.pressTile(h.tile, true);
                dust(to.x, to.y, true);
              }
            }
          }
        }
        if (t >= h.dur) {
          x = to.x;
          y = to.y;
          s.hop = null;
          if (s.queue.length) startHop("step", s.queue.shift() as number);
        }
      } else {
        // Đứng yên: trượt mượt sang khe mới khi có quân khác tới / rời ô
        const tg = L.standAt(L.tileId);
        const k = 1 - Math.exp(-dt * 12);
        x = s.x + (tg.x - s.x) * k;
        y = s.y + (tg.y - s.y) * k;
        if (Math.abs(tg.x - x) < 0.3 && Math.abs(tg.y - y) < 0.3) {
          x = tg.x;
          y = tg.y;
        } else settled = false;
      }
      s.x = x;
      s.y = y;

      const sinceLand = now - s.landT;
      if (!reduced && sinceLand < 0.8) {
        sy *= landSpring(sinceLand);
        settled = false;
      }

      if (!stepping && !s.hop && !s.queue.length && s.runActive) {
        s.runActive = false;
        clearMoveHint(playerId);
      }

      paint(x, y, lift, sy, rot, angle);
      if (!settled || s.queue.length || s.hop)
        s.raf = requestAnimationFrame(tick);
      else s.lastFrame = 0;
    },
    [dust, paint, playerId],
  );

  const kick = useCallback(() => {
    const s = S.current;
    if (!s.raf) s.raf = requestAnimationFrame(tick);
  }, [tick]);

  // Theo dõi thay đổi ô / trạng thái / kích thước bàn cờ
  useEffect(() => {
    const s = S.current;
    const stepping = state === "moving" || state === "landing";
    if (!s.ready) {
      const p = standAt(tileId);
      s.ready = true;
      s.x = p.x;
      s.y = p.y;
      s.lastTile = tileId;
      paint(p.x, p.y, 0, 1, 0, 0);
      return;
    }
    if (tileId !== s.lastTile) {
      s.lastTile = tileId;
      if (state === "flying") s.pending = "flight";
      else if (stepping || s.hop || s.queue.length) s.queue.push(tileId);
      else s.pending = "jump"; // bị bắt vào tù / dịch chuyển
    }
    if (stepping && !s.runActive) {
      s.runActive = true;
      s.run++;
      s.idx = 0;
      s.lastStartT = -1;
      s.kObs = 1;
    }
    kick();
  }, [tileId, state, standAt, kick, paint]);

  useEffect(() => () => cancelAnimationFrame(S.current.raf), []);

  // Máy bay khi đang ở chế độ Du lịch
  const planeMode = state === "flying";

  return (
    <>
      <div
        ref={shadowRef}
        aria-hidden
        className="absolute left-0 top-0 rounded-[50%] bg-[#3b2a10]"
        style={{ width: Sz * 0.68, height: Sz * 0.22, opacity: 0.32 }}
      />
      <div
        ref={dustRef}
        aria-hidden
        className="absolute left-0 top-0 rounded-[50%] border-2 opacity-0"
        style={{ width: Sz, height: Sz * 0.4, borderColor: color }}
      />
      <div
        ref={outerRef}
        className="absolute left-0 top-0 will-change-transform"
        style={{ width: Sz, height: Sz }}
      >
        <div
          ref={bodyRef}
          className="h-full w-full"
          style={{ transformOrigin: "50% 100%" }}
        >
          <div
            className={`relative flex h-full w-full items-center justify-center rounded-full ${active ? "b2-active" : ""}`}
            style={
              {
                "--pc": color,
                background: `radial-gradient(circle at 35% 28%, #ffffff 0%, ${color} 70%)`,
                border: `${Math.max(2, Sz * 0.07)}px solid #ffffff`,
                boxShadow: `0 ${Sz * 0.08}px ${Sz * 0.18}px rgba(40,25,5,0.35)`,
              } as CSSProperties
            }
          >
            {planeMode ? (
              <span
                ref={planeRef}
                className="inline-flex"
                style={{ color: "#1e3a8a" }}
              >
                <Plane
                  style={{ width: Sz * 0.56, height: Sz * 0.56 }}
                  strokeWidth={2.4}
                  aria-hidden
                />
              </span>
            ) : (
              <span style={{ fontSize: Sz * 0.56, lineHeight: 1 }} aria-hidden>
                {PAWN_EMOJI[type]}
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// BÀN CỜ
// ---------------------------------------------------------------------------

export interface Board2DProps {
  players: Player3D[];
  tiles: Tile3DData[];
  pawnStates: Record<number, PawnState>;
  isTravelSelecting?: boolean;
  onTileSelect?: (tileId: number) => void;
  onTileInfo?: (tileId: number) => void;
  focusPlayerId?: number;
  /** Tên người chơi theo id (đọc to cho trình đọc màn hình) */
  playerNames?: Record<number, string>;
  /** Nội dung giữa bàn cờ (thẻ người chơi, trạng thái lượt…) */
  center?: ReactNode;
}

function Board2D({
  players,
  tiles,
  pawnStates,
  isTravelSelecting = false,
  onTileSelect,
  onTileInfo,
  focusPlayerId,
  playerNames,
  center,
}: Board2DProps) {
  const [wrapRef, { w, h }] = useElementSize<HTMLDivElement>();

  // Kích thước bàn: điện thoại ngang cho ô rộng & thấp (chữ nằm ngang), màn lớn gần vuông hơn
  const short = h > 0 && h < 520;
  let H = h;
  const W = Math.min(w, H * (short ? 1.9 : 1.55));
  if (W < H) H = W;
  const cw = W / 9;
  const rh = H / 9;
  const unit = Math.min(cw, rh);
  const fontSize = Math.max(8.5, Math.min(cw * 0.15, rh * 0.24, 20));
  const pawnSize = Math.max(20, Math.min(54, unit * 0.6));

  // Phần tử mặt ô (để làm hiệu ứng lún khi quân đáp)
  const faces = useRef(new Map<number, HTMLElement>());
  const register = useCallback((id: number, el: HTMLElement | null) => {
    if (el) faces.current.set(id, el);
    else faces.current.delete(id);
  }, []);
  const pressTile = useCallback((id: number, strong: boolean) => {
    const el = faces.current.get(id);
    el?.animate(
      [
        { transform: "scale(1)" },
        { transform: `scale(${strong ? 0.9 : 0.95})`, offset: 0.3 },
        { transform: "scale(1.02)", offset: 0.7 },
        { transform: "scale(1)" },
      ],
      { duration: strong ? 380 : 240, easing: "ease-out" },
    );
  }, []);

  const onPick = useCallback(
    (id: number) => (isTravelSelecting ? onTileSelect?.(id) : onTileInfo?.(id)),
    [isTravelSelecting, onTileSelect, onTileInfo],
  );

  const colorOf = useMemo(
    () => new Map(players.map((p) => [p.id, p.color] as const)),
    [players],
  );
  const monoGroups = useMemo(() => {
    const owners = new Map<string, Set<number | undefined>>();
    for (const t of tiles) {
      if (t.type !== "PROPERTY" || !t.groupCode) continue;
      if (!owners.has(t.groupCode)) owners.set(t.groupCode, new Set());
      owners.get(t.groupCode)!.add(t.ownerId);
    }
    const out = new Set<string>();
    owners.forEach((set, code) => {
      if (set.size === 1 && !set.has(undefined)) out.add(code);
    });
    return out;
  }, [tiles]);

  // Khe đứng khi nhiều quân cùng ô; quân đang đi ngang ô có người thì nhảy lệch lên trên
  const slotOf = useMemo(() => {
    const stationary = new Map<number, number[]>();
    const alive = players.filter((p) => !p.isBankrupt);
    for (const p of alive) {
      if (pawnStates[p.id] === "moving") continue;
      const arr = stationary.get(p.tileIndex) ?? [];
      arr.push(p.id);
      stationary.set(p.tileIndex, arr);
    }
    const out = new Map<number, [number, number]>();
    for (const p of alive) {
      const group = stationary.get(p.tileIndex) ?? [];
      if (pawnStates[p.id] === "moving") {
        out.set(p.id, group.length ? [0, 0.42] : [0, 0]);
        continue;
      }
      const slots = SLOTS[Math.min(4, Math.max(1, group.length))];
      out.set(p.id, slots[Math.max(0, group.indexOf(p.id))] ?? [0, 0]);
    }
    return out;
  }, [players, pawnStates]);

  /** Điểm đứng trên ô: lệch nhẹ vào trong bàn (nửa có dải màu) để bớt che tên & giá */
  const tileFoot = useCallback(
    (id: number) => {
      const { r, c, side, corner } = tileCell(id);
      const [ix, iy] = corner ? [0, 0] : INWARD[side];
      return {
        x: (c + 0.5 + ix * 0.16) * cw,
        y: (r + 0.5 + iy * 0.16) * rh + pawnSize * 0.38,
      };
    },
    [cw, rh, pawnSize],
  );

  // Mỗi quân một hàm standAt ổn định theo khe hiện tại
  const standAtFor = useMemo(() => {
    const m = new Map<number, (id: number) => { x: number; y: number }>();
    for (const p of players) {
      const slot = slotOf.get(p.id) ?? [0, 0];
      m.set(p.id, (id: number) => {
        const f = tileFoot(id);
        return {
          x: f.x + slot[0] * cw * 1.15,
          y: f.y - slot[1] * rh * 0.85,
        };
      });
    }
    return m;
  }, [players, slotOf, tileFoot, cw, rh]);

  // Nhiều quân chung một ô: thu nhỏ để không tràn khỏi ô
  const crowdScale = (id: number) => {
    const me = players.find((p) => p.id === id);
    if (!me || pawnStates[id] === "moving") return 1;
    const n = players.filter(
      (p) =>
        !p.isBankrupt &&
        p.tileIndex === me.tileIndex &&
        pawnStates[p.id] !== "moving",
    ).length;
    return n >= 3 ? 0.78 : n === 2 ? 0.9 : 1;
  };

  return (
    <div
      ref={wrapRef}
      className="relative flex h-full w-full items-center justify-center"
    >
      <style>{`
        @keyframes b2-pulse { 0%,100% { opacity: .25 } 50% { opacity: 1 } }
        .b2-festival { box-shadow: inset 0 0 0 2px #e7b53c, inset 0 0 0 4px #c8372d, inset 0 0 10px 3px rgba(231,181,60,.35); }
        .b2-pick { box-shadow: inset 0 0 0 2px #0ea5e9; background: rgba(14,165,233,.14); animation: b2-pulse 1s ease-in-out infinite; will-change: opacity; }
        .b2-active::after { content: ""; position: absolute; inset: -5px; border-radius: 9999px; border: 2.5px solid var(--pc); animation: b2-pulse 1.2s ease-in-out infinite; will-change: opacity; }
        @media (prefers-reduced-motion: reduce) { .b2-pick, .b2-active::after { animation: none; opacity: .8; } }
      `}</style>
      {W > 0 && H > 0 && (
        <div
          className="relative"
          style={{ width: W, height: H, fontSize }}
          role="group"
          aria-label="Bàn cờ"
        >
          {/* Nền bàn cờ */}
          <div
            aria-hidden
            className="absolute inset-0 rounded-[14px] bg-[#e7d8b8] shadow-[0_18px_40px_-18px_rgba(70,45,10,0.55),inset_0_0_0_1px_rgba(120,85,30,0.18)]"
          />

          {/* Giữa bàn */}
          <div
            className="absolute z-10 overflow-hidden rounded-[10px] bg-[radial-gradient(ellipse_at_50%_45%,#fffdf5_0%,#f6edd9_70%,#efe2c4_100%)]"
            style={{
              left: cw + 2,
              top: rh + 2,
              width: cw * 7 - 4,
              height: rh * 7 - 4,
            }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <span
                className="select-none whitespace-nowrap font-black uppercase tracking-[0.12em] text-[#c9b48a]/45"
                style={{ fontSize: Math.min(cw * 0.9, rh * 1.4) }}
              >
                Cờ Tỷ Phú
              </span>
            </div>
            {center}
          </div>

          {/* Các ô */}
          {tiles.map((tile) => {
            const { r, c, side, corner } = tileCell(tile.id);
            const ownerColor =
              tile.ownerId !== undefined
                ? colorOf.get(tile.ownerId)
                : undefined;
            return (
              <TileView
                key={tile.id}
                tile={tile}
                side={side}
                corner={corner}
                ownerColor={ownerColor}
                ownerName={
                  tile.ownerId !== undefined
                    ? playerNames?.[tile.ownerId]
                    : undefined
                }
                monopoly={!!tile.groupCode && monoGroups.has(tile.groupCode)}
                selectable={isTravelSelecting}
                onPick={onPick}
                register={register}
                style={{ left: c * cw, top: r * rh, width: cw, height: rh }}
              />
            );
          })}

          {/* Quân cờ */}
          <div className="pointer-events-none absolute inset-0 z-20">
            {players
              .filter((p) => !p.isBankrupt)
              .map((p) => (
                <Token
                  key={p.id}
                  playerId={p.id}
                  type={p.type}
                  color={p.color}
                  tileId={p.tileIndex}
                  state={pawnStates[p.id] ?? "idle"}
                  active={p.id === focusPlayerId}
                  size={pawnSize * crowdScale(p.id)}
                  standAt={standAtFor.get(p.id)!}
                  pressTile={pressTile}
                />
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(Board2D);
