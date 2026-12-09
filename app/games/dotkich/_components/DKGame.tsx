"use client";

/**
 * MÀN CHƠI ĐỘT KÍCH SẤM SÉT: canvas toàn màn hình, vòng lặp requestAnimationFrame + bước mô phỏng
 * cố định 1/60 s, điều khiển bàn phím & cảm ứng (cần điều khiển trái + nút bên phải), HUD React
 * cập nhật ~10 lần/giây.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Pause, Play, Volume2, VolumeX } from "lucide-react";
import {
  DT,
  NO_INPUT,
  VIEW_H,
  WEAPONS,
  newGame,
  nextLevel,
  setViewW,
  step,
  type GameState,
  type Input,
} from "../_lib/game";
import { LEVELS } from "../_lib/levels";
import { applyEvents, newFx, render, stepFx } from "../_lib/draw";
import { dkSound, type DKSfx } from "../_lib/sound";
import { saveProgress } from "../_lib/progress";

interface Hud {
  level: number;
  score: number;
  lives: number;
  hp: number;
  maxHp: number;
  weapon: string;
  ammo: number;
  grenades: number;
  inTank: boolean;
  tankHp: number;
  boss: { name: string; hp: number; max: number } | null;
  status: GameState["status"];
  statusT: number;
  kills: number;
  rescued: number;
}
const hudOf = (s: GameState): Hud => {
  const t =
    s.player.tank >= 0
      ? s.tanks.find((k) => k.id === s.player.tank)
      : undefined;
  return {
    level: s.level,
    score: s.score,
    lives: s.player.lives,
    hp: Math.max(0, s.player.hp),
    maxHp: s.player.maxHp,
    weapon: WEAPONS[s.player.weapon].name,
    ammo: s.player.ammo,
    grenades: s.player.grenades,
    inTank: !!t,
    tankHp: t ? t.hp / t.maxHp : 0,
    boss:
      s.boss && !s.boss.dead && s.boss.enter >= 1
        ? { name: s.boss.name, hp: s.boss.hp, max: s.boss.maxHp }
        : null,
    status: s.status,
    statusT: s.statusT,
    kills: s.kills,
    rescued: s.rescued,
  };
};

const KEYMAP: Record<string, keyof Input> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  KeyK: "jump",
  KeyX: "jump",
  Space: "jump",
  KeyJ: "fire",
  KeyZ: "fire",
  KeyL: "grenade",
  KeyC: "grenade",
  KeyE: "exit",
  KeyQ: "exit",
};

const seed = () => (Date.now() ^ (Math.random() * 1e9)) >>> 0;

export default function DKGame({
  startLevel,
  onExit,
}: {
  startLevel: number;
  onExit: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const keys = useRef<Input>({ ...NO_INPUT });
  const touch = useRef<Input>({ ...NO_INPUT });
  /** phím vừa nhấn: được tính ít nhất 1 bước mô phỏng kể cả khi đã nhả (bấm rất nhanh) */
  const fresh = useRef<Input>({ ...NO_INPUT });
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(dkSound.muted);
  const [hud, setHud] = useState<Hud | null>(null);
  const [banner, setBanner] = useState<{
    title: string;
    sub: string;
    key: number;
  } | null>(null);
  // màn hình cảm ứng (DKGame chỉ dựng ở trình duyệt, sau khi bấm "Vào trận")
  const [touchUI] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches,
  );

  /** bắt đầu / chơi lại màn */
  const startRef = useRef<
    (level: number, carry?: { score: number; lives: number }) => void
  >(() => {});

  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctx = canvas.getContext("2d")!;
    let cssW = 0;
    let cssH = 0;
    let dpr = 1;
    const fx = newFx();

    const viewWOf = () => (cssH > 0 ? cssW / (cssH / VIEW_H) : 430);
    const begin = (level: number, carry?: { score: number; lives: number }) => {
      const prev = stateRef.current;
      const s =
        carry && prev && level === prev.level + 1
          ? nextLevel(prev, viewWOf(), seed())
          : newGame(level, viewWOf(), seed(), carry);
      stateRef.current = s;
      setViewW(s, viewWOf());
      fx.parts = [];
      fx.blasts = [];
      fx.texts = [];
      const lv = LEVELS[level];
      setBanner({
        title: `MÀN ${level + 1} — ${lv.name.toUpperCase()}`,
        sub: lv.subtitle,
        key: Date.now(),
      });
      saveProgress({ unlocked: level });
    };
    startRef.current = begin;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cssW = r.width;
      cssH = r.height;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      if (stateRef.current) setViewW(stateRef.current, viewWOf());
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    begin(startLevel);

    const SFX: Partial<Record<string, DKSfx>> = {
      jump: "jump",
      throw: "throw",
      hurt: "hurt",
      playerDie: "die",
      pickup: "pickup",
      rescue: "rescue",
      tankIn: "tank",
      tankOut: "tank",
      bossIn: "alarm",
      levelClear: "clear",
      gameOver: "over",
      melee: "melee",
      eShot: "eShot",
      hit: "hit",
      explode: "boom",
      tankDie: "boom",
    };

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudT = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const s = stateRef.current;
      if (!s) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        acc += dt;
        const k = keys.current;
        const t = touch.current;
        const f = fresh.current;
        const inp: Input = {
          left: k.left || t.left || f.left,
          right: k.right || t.right || f.right,
          up: k.up || t.up || f.up,
          down: k.down || t.down || f.down,
          jump: k.jump || t.jump || f.jump,
          fire: k.fire || t.fire || f.fire,
          grenade: k.grenade || t.grenade || f.grenade,
          exit: k.exit || t.exit || f.exit,
        };
        if (acc >= DT) fresh.current = { ...NO_INPUT };
        while (acc >= DT) {
          acc -= DT;
          step(s, inp);
          applyEvents(fx, s.events);
          for (const e of s.events) {
            if (e.type === "shot")
              dkSound.play(
                e.weapon === "tankGun"
                  ? "mg"
                  : e.weapon === "pistol"
                    ? "pistol"
                    : e.weapon,
              );
            else {
              const sfx = SFX[e.type];
              if (sfx) dkSound.play(sfx);
            }
            if (e.type === "bossIn")
              setBanner({
                title: "⚠ CẢNH BÁO",
                sub: `Trùm xuất hiện: ${e.name}`,
                key: Date.now(),
              });
          }
          stepFx(fx);
        }
      }
      render(ctx, s, fx, cssW, cssH, dpr);
      hudT += dt;
      if (hudT > 0.1) {
        hudT = 0;
        setHud(hudOf(s));
        if (s.status !== "play")
          saveProgress({
            best: s.score,
            unlocked: s.status === "clear" ? s.level + 1 : s.level,
          });
      }
    };
    raf = requestAnimationFrame(frame);

    const onVis = () => {
      if (document.hidden && !pausedRef.current) {
        pausedRef.current = true;
        setPaused(true);
      }
      last = performance.now();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- khởi tạo 1 lần (đổi màn: startRef)
  }, []);

  // bàn phím
  useEffect(() => {
    const set = (e: KeyboardEvent, v: boolean) => {
      if (e.code === "Escape" || e.code === "KeyP") {
        if (v) togglePause();
        return;
      }
      const k = KEYMAP[e.code];
      if (!k) return;
      e.preventDefault();
      dkSound.unlock();
      keys.current[k] = v;
      if (v) fresh.current[k] = true;
    };
    const down = (e: KeyboardEvent) => set(e, true);
    const up = (e: KeyboardEvent) => set(e, false);
    const blur = () => (keys.current = { ...NO_INPUT });
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // ẩn dòng giới thiệu màn sau 2.6 s
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 2600);
    return () => clearTimeout(t);
  }, [banner]);

  function togglePause() {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  }

  const status = hud?.status ?? "play";
  const showEnd =
    status !== "play" && (hud?.statusT ?? 0) > (status === "over" ? 1.2 : 0.6);

  return (
    <div
      className="fixed inset-0 z-50 select-none overflow-hidden bg-black text-white"
      style={{ touchAction: "none" }}
    >
      <div ref={wrapRef} className="absolute inset-0">
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          aria-label="Màn chơi Đột Kích Sấm Sét"
        />
      </div>

      {/* ---------- HUD ---------- */}
      {hud && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2 text-xs sm:p-3 sm:text-sm">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onExit}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/45 ring-1 ring-white/20 backdrop-blur hover:bg-black/60"
              aria-label="Thoát"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={togglePause}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/45 ring-1 ring-white/20 backdrop-blur hover:bg-black/60"
              aria-label={paused ? "Chơi tiếp" : "Tạm dừng"}
            >
              {paused ? (
                <Play className="h-5 w-5" />
              ) : (
                <Pause className="h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                dkSound.unlock();
                dkSound.setMuted(!muted);
                setMuted(!muted);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-black/45 ring-1 ring-white/20 backdrop-blur hover:bg-black/60"
              aria-label={muted ? "Bật tiếng" : "Tắt tiếng"}
            >
              {muted ? (
                <VolumeX className="h-5 w-5" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
            </button>
            <div className="ml-1 rounded-xl bg-black/45 px-2.5 py-1 ring-1 ring-white/15 backdrop-blur">
              <div className="flex items-center gap-1 font-bold">
                {Array.from({ length: hud.maxHp }, (_, i) => (
                  <span
                    key={i}
                    className={i < hud.hp ? "text-[#ff5a6e]" : "text-white/25"}
                  >
                    ♥
                  </span>
                ))}
                <span className="ml-1 text-white/80">× {hud.lives}</span>
              </div>
              {hud.inTank && (
                <div
                  className="mt-0.5 h-1.5 w-20 overflow-hidden rounded-full bg-white/15"
                  aria-label="Máu xe tăng"
                >
                  <div
                    className="h-full bg-[#7fd36b]"
                    style={{ width: `${hud.tankHp * 100}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          {hud.boss && (
            <div className="mx-auto mt-0.5 w-[min(360px,40vw)] rounded-xl bg-black/50 px-2.5 py-1 ring-1 ring-white/15 backdrop-blur">
              <div className="truncate text-center text-[11px] font-bold text-[#ffcf5a]">
                {hud.boss.name}
              </div>
              <div className="mt-0.5 h-2 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-linear-to-r from-[#ff5a3a] to-[#ffcf5a] transition-[width]"
                  style={{
                    width: `${(Math.max(0, hud.boss.hp) / hud.boss.max) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-col items-end gap-1">
            <div className="rounded-xl bg-black/45 px-3 py-1 font-black tabular-nums ring-1 ring-white/15 backdrop-blur">
              {hud.score.toLocaleString("vi-VN")}
            </div>
            <div className="rounded-xl bg-black/45 px-2.5 py-1 text-right ring-1 ring-white/15 backdrop-blur">
              <span className="font-bold text-[#ffe38a]">
                {hud.inTank ? "Xe tăng" : hud.weapon}
              </span>
              {!hud.inTank && Number.isFinite(hud.ammo) && (
                <span className="ml-1 tabular-nums text-white/80">
                  {hud.ammo}
                </span>
              )}
              <span className="ml-2 text-white/80">💣 {hud.grenades}</span>
            </div>
          </div>
        </div>
      )}

      {/* ---------- giới thiệu màn / cảnh báo trùm ---------- */}
      {banner && (
        <div
          key={banner.key}
          className="pointer-events-none absolute inset-x-0 top-[28%] flex flex-col items-center text-center animate-[dk-banner_2.6s_ease-out_both]"
        >
          <style>{`@keyframes dk-banner{0%{opacity:0;transform:scale(.9)}12%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0}}`}</style>
          <div className="rounded-2xl bg-black/55 px-6 py-3 ring-1 ring-white/20 backdrop-blur">
            <div className="text-2xl font-black tracking-wide text-[#ffcf5a] drop-shadow sm:text-3xl">
              {banner.title}
            </div>
            <div className="mt-1 text-sm text-white/85">{banner.sub}</div>
          </div>
        </div>
      )}

      {/* ---------- điều khiển cảm ứng ---------- */}
      {touchUI && status === "play" && !paused && (
        <TouchControls input={touch} latch={fresh} inTank={!!hud?.inTank} />
      )}

      {/* ---------- tạm dừng ---------- */}
      {paused && status === "play" && (
        <Overlay title="Tạm dừng">
          <button type="button" onClick={togglePause} className={BTN_PRIMARY}>
            Chơi tiếp
          </button>
          <button type="button" onClick={onExit} className={BTN_GHOST}>
            Về sảnh
          </button>
          {!touchUI && <KeysHelp />}
        </Overlay>
      )}

      {/* ---------- kết thúc màn ---------- */}
      {showEnd && hud && (
        <Overlay
          title={
            status === "clear"
              ? "Qua màn!"
              : status === "won"
                ? "Chiến thắng!"
                : "Thất bại"
          }
          sub={
            status === "won"
              ? "Bạn đã hạ cả 3 trùm và giải phóng toàn bộ vùng đất!"
              : status === "clear"
                ? `Đã hạ trùm màn ${hud.level + 1}.`
                : "Hết mạng rồi. Thử lại màn này nhé!"
          }
        >
          <div className="grid w-full grid-cols-3 gap-2 text-center text-xs">
            <Stat label="Điểm" value={hud.score.toLocaleString("vi-VN")} />
            <Stat label="Hạ địch" value={String(hud.kills)} />
            <Stat label="Giải cứu" value={String(hud.rescued)} />
          </div>
          {status === "clear" && (
            <button
              type="button"
              onClick={() => {
                const s = stateRef.current!;
                startRef.current(s.level + 1, {
                  score: s.score,
                  lives: s.player.lives,
                });
              }}
              className={BTN_PRIMARY}
            >
              Màn {hud.level + 2}: {LEVELS[hud.level + 1]?.name}
            </button>
          )}
          {status !== "clear" && (
            <button
              type="button"
              onClick={() =>
                status === "won"
                  ? startRef.current(0)
                  : startRef.current(hud.level)
              }
              className={BTN_PRIMARY}
            >
              {status === "won" ? "Chơi lại từ đầu" : "Chơi lại màn này"}
            </button>
          )}
          <button type="button" onClick={onExit} className={BTN_GHOST}>
            Về sảnh
          </button>
        </Overlay>
      )}

      {/* điện thoại dọc: nhắc xoay ngang */}
      <div className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-black/85 p-6 text-center [@media(orientation:portrait)_and_(pointer:coarse)]:flex">
        <div>
          <div className="text-4xl">📱↻</div>
          <p className="mt-2 font-bold">Xoay ngang điện thoại để chơi</p>
        </div>
      </div>
    </div>
  );
}

const BTN_PRIMARY =
  "inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-linear-to-r from-[#c81d25] to-[#e8772e] px-5 font-bold text-white shadow-[0_4px_0_#7f1118] transition hover:brightness-110 active:translate-y-[3px] active:shadow-none";
const BTN_GHOST =
  "inline-flex min-h-11 w-full items-center justify-center rounded-xl px-5 font-semibold text-slate-200 ring-1 ring-white/20 transition hover:bg-white/10";

function Overlay({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <div
        className="flex w-full max-w-sm flex-col items-center gap-3 rounded-3xl border border-[#f4b942]/25 bg-[#11132a]/90 p-5 text-center shadow-2xl"
        role="dialog"
        aria-modal="true"
      >
        <h2 className="bg-linear-to-r from-[#ffd166] via-[#f4b942] to-[#ff6b4a] bg-clip-text text-3xl font-black text-transparent">
          {title}
        </h2>
        {sub && <p className="text-sm text-slate-300">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/[0.06] px-2 py-2 ring-1 ring-white/10">
      <div className="text-slate-400">{label}</div>
      <div className="text-base font-black tabular-nums text-white">
        {value}
      </div>
    </div>
  );
}

export function KeysHelp() {
  return (
    <div className="w-full rounded-xl bg-white/[0.05] p-3 text-left text-xs leading-6 text-slate-300 ring-1 ring-white/10">
      <div>
        <b className="text-white">← → / A D</b> chạy ·{" "}
        <b className="text-white">↑ / W</b> ngắm lên ·{" "}
        <b className="text-white">↓ / S</b> ngồi, ngắm xuống khi nhảy
      </div>
      <div>
        <b className="text-white">K / X / Space</b> nhảy ·{" "}
        <b className="text-white">J / Z</b> bắn (sát địch thì chém dao)
      </div>
      <div>
        <b className="text-white">L / C</b> lựu đạn (trong xe: bắn pháo) ·{" "}
        <b className="text-white">E / Q</b> xuống xe tăng
      </div>
      <div>
        <b className="text-white">P / Esc</b> tạm dừng
      </div>
    </div>
  );
}

// ------------------------------------------------------------ cảm ứng

/** Ghi phím ảo (ngoài component: input là ref dùng chung với vòng lặp game) */
function setKey(ref: React.RefObject<Input>, key: keyof Input, v: boolean) {
  ref.current[key] = v;
}
function setDirs(
  ref: React.RefObject<Input>,
  d: { left: boolean; right: boolean; up: boolean; down: boolean },
) {
  Object.assign(ref.current, d);
}

function TouchControls({
  input,
  latch,
  inTank,
}: {
  input: React.RefObject<Input>;
  /** chạm rất nhanh vẫn được tính */
  latch: React.RefObject<Input>;
  inTank: boolean;
}) {
  const [stick, setStick] = useState<{ x: number; y: number } | null>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const R = 46;

  const setDir = (dx: number, dy: number) => {
    const d = Math.hypot(dx, dy);
    const dead = 12;
    const ang = Math.atan2(dy, dx);
    const on = d > dead;
    // 8 hướng
    setDirs(input, {
      right: on && Math.cos(ang) > 0.38,
      left: on && Math.cos(ang) < -0.38,
      down: on && Math.sin(ang) > 0.55,
      up: on && Math.sin(ang) < -0.55,
    });
    const k = Math.min(1, d / R);
    setStick(
      on
        ? { x: Math.cos(ang) * k * R, y: Math.sin(ang) * k * R }
        : { x: 0, y: 0 },
    );
  };
  const release = () => {
    setDirs(input, { left: false, right: false, up: false, down: false });
    setStick(null);
  };
  const hold = (key: keyof Input) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      dkSound.unlock();
      setKey(input, key, true);
      setKey(latch, key, true);
    },
    onPointerUp: () => setKey(input, key, false),
    onPointerCancel: () => setKey(input, key, false),
    onPointerLeave: () => setKey(input, key, false),
  });

  return (
    <>
      {/* cần điều khiển */}
      <div
        ref={baseRef}
        className="absolute bottom-4 left-4 h-36 w-36 rounded-full bg-white/[0.07] ring-1 ring-white/20"
        onPointerDown={(e) => {
          e.preventDefault();
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          dkSound.unlock();
          const r = baseRef.current!.getBoundingClientRect();
          setDir(
            e.clientX - (r.left + r.width / 2),
            e.clientY - (r.top + r.height / 2),
          );
        }}
        onPointerMove={(e) => {
          if (!stick) return;
          const r = baseRef.current!.getBoundingClientRect();
          setDir(
            e.clientX - (r.left + r.width / 2),
            e.clientY - (r.top + r.height / 2),
          );
        }}
        onPointerUp={release}
        onPointerCancel={release}
        aria-label="Cần điều khiển"
      >
        <div
          className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-white/25 ring-1 ring-white/40"
          style={{
            transform: `translate(calc(-50% + ${stick?.x ?? 0}px), calc(-50% + ${stick?.y ?? 0}px))`,
          }}
        />
      </div>
      {/* nút hành động */}
      <div className="absolute bottom-4 right-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          {...hold("grenade")}
          className={`${TB} bg-[#5b7a2e]/70`}
          aria-label={inTank ? "Bắn pháo" : "Ném lựu đạn"}
        >
          {inTank ? "PHÁO" : "💣"}
        </button>
        <button
          type="button"
          {...hold("jump")}
          className={`${TB} bg-[#2f6690]/70`}
          aria-label="Nhảy"
        >
          NHẢY
        </button>
        {inTank ? (
          <button
            type="button"
            {...hold("exit")}
            className={`${TB} bg-white/15 text-xs`}
            aria-label="Xuống xe"
          >
            XUỐNG
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          {...hold("fire")}
          className={`${TB} h-20 w-20 bg-[#c81d25]/75 text-base`}
          aria-label="Bắn"
        >
          BẮN
        </button>
      </div>
    </>
  );
}
const TB =
  "flex h-16 w-16 items-center justify-center rounded-full font-black text-white ring-1 ring-white/30 backdrop-blur active:scale-95 active:brightness-125";
