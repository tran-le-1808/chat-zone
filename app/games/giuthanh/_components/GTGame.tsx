"use client";

/**
 * TRẬN ĐẤU VỚI MÁY (chạy trên máy): mình giữ thành bên trái (phe 0), máy bên phải (phe 1).
 * Vòng lặp requestAnimationFrame + bước mô phỏng cố định 1/60s; HUD React cập nhật ~10 lần/giây.
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  FastForward,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import {
  DRUM_CD,
  ERAS,
  FARM_COST,
  FORGE_MAX,
  forgeCost,
  MATCH_TIME,
  MAX_QUEUE,
  SIEGE_START,
  SPECIAL_CD,
  TOWER_SLOTS,
  W,
} from "../_lib/data";
import {
  apply,
  DT,
  GT_ERROR_VI,
  incomeOf,
  step,
  newGame,
  slotCost,
  towerCost,
  type GTCommand,
  type GTEvent,
  type GTState,
  type Side,
} from "../_lib/game";
import {
  BOT_THINK,
  botDecide,
  GT_LEVELS,
  mulberry32,
  setupBot,
  type GTLevel,
} from "../_lib/bot";
import {
  addCorpse,
  burst,
  makeCamera,
  newFx,
  render,
  renderMinimap,
  SIDE_COLORS,
  stepFx,
  viewWidth,
  type Camera,
} from "../_lib/draw";
import { gtSound, type GTSfx } from "../_lib/sound";

export interface GTSetup {
  level: GTLevel;
}

const UNIT_ICONS = [
  ["🔱", "🪨", "🐘"],
  ["🗡️", "🏹", "🐎"],
  ["🛡️", "🎯", "💣"],
  ["🤖", "⚡", "🦾"],
  ["⚔️", "🔫", "🐉"],
];
/** biểu tượng tháp theo [thời đại][loại: cân bằng, bắn nhanh, hạng nặng] */
const TOWER_ICONS = [
  ["🪵", "🪃", "🪨"],
  ["🏹", "🎆", "🏰"],
  ["🧨", "🔫", "💥"],
  ["🗼", "⚙️", "🧲"],
  ["🔦", "💠", "☄️"],
];
const TOWER_KIND = ["Cân bằng", "Bắn nhanh", "Hạng nặng"];
const SPECIAL_ICONS = ["🌋", "🔥", "💣", "🌩️", "🛰️"];

interface Hud {
  t: number;
  gold: number;
  income: number;
  xp: number;
  era: number;
  hp: number;
  maxHp: number;
  foeHp: number;
  foeMaxHp: number;
  foeEra: number;
  queue: { era: number; kind: number; left: number; total: number }[];
  towers: ({ era: number; type: number } | null)[];
  slots: number;
  specialCd: number;
  farm: number;
  forge: number;
  drumCd: number;
  drumLeft: number;
  ended: GTState["ended"];
  winner: Side | null;
  kills: number;
  lost: number;
}

function snap(s: GTState): Hud {
  const a = s.sides[0];
  const b = s.sides[1];
  return {
    t: s.t,
    gold: a.gold,
    income: incomeOf(a),
    xp: a.xp,
    era: a.era,
    hp: a.hp,
    maxHp: a.maxHp,
    foeHp: b.hp,
    foeMaxHp: b.maxHp,
    foeEra: b.era,
    queue: a.queue.map((q) => ({ ...q })),
    towers: a.towers.map((t) => (t ? { era: t.era, type: t.type } : null)),
    slots: a.slots,
    specialCd: a.specialCd,
    farm: a.farm,
    forge: a.forge,
    drumCd: a.drumCd,
    drumLeft: a.drumLeft,
    ended: s.ended,
    winner: s.winner,
    kills: a.kills,
    lost: a.lost,
  };
}

const clock = (sec: number) => {
  const v = Math.max(0, Math.ceil(sec));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

export default function GTGame({
  setup,
  onExit,
}: {
  setup: GTSetup;
  onExit: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const miniRef = useRef<HTMLCanvasElement>(null);
  const sRef = useRef<GTState | null>(null);
  const fxRef = useRef(newFx());
  const camX = useRef(0);
  const camRef = useRef<Camera | null>(null);
  const pausedRef = useRef(false);
  const speedRef = useRef(1);
  const [hud, setHud] = useState<Hud | null>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(() => gtSound.muted);
  const [gameKey, setGameKey] = useState(0);
  /** ô tháp đang mở bảng chọn loại tháp */
  const [towerMenu, setTowerMenu] = useState<number | null>(null);

  const cmd = useCallback((c: GTCommand) => {
    const s = sRef.current;
    if (!s) return false;
    gtSound.unlock();
    const ev: GTEvent[] = [];
    const r = apply(s, 0, c, ev);
    if (!r.ok) {
      gtSound.play("error");
      toast.error(GT_ERROR_VI[r.error], { id: "gt-err", duration: 1200 });
      return false;
    }
    gtSound.play(c.kind === "train" ? "click" : "coin");
    handleEvents(ev);
    setHud(snap(s));
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handleEvents chỉ dùng ref
  }, []);

  /** âm lượng theo khoảng cách tới khung nhìn */
  const vol = (x: number) => {
    const cam = camRef.current;
    if (!cam) return 1;
    const mid = cam.x + viewWidth(cam) / 2;
    const d = Math.abs(x - mid) - viewWidth(cam) / 2;
    return d <= 0 ? 1 : Math.max(0.12, 1 - d / 700);
  };

  function handleEvents(ev: GTEvent[]) {
    const fx = fxRef.current;
    for (const e of ev) {
      switch (e.type) {
        case "spawn":
          if (e.side === 0) gtSound.play("spawn");
          break;
        case "melee":
          burst(
            fx,
            e.x,
            e.y,
            e.heavy ? 6 : 3,
            e.heavy ? "#d9c7a0" : "#fff3c4",
            e.heavy ? 70 : 45,
            2,
            200,
          );
          gtSound.play(e.heavy ? "heavy" : "melee", vol(e.x));
          break;
        case "shoot":
          if (e.kind === "bullet" || e.kind === "shell")
            burst(
              fx,
              e.x + (e.side === 0 ? 6 : -6),
              e.y,
              e.kind === "shell" ? 7 : 3,
              "rgba(220,220,220,0.8)",
              30,
              4,
              -20,
            );
          if (e.kind !== "shell") gtSound.play(e.kind as GTSfx, vol(e.x) * 0.8);
          else gtSound.play("shell", vol(e.x));
          break;
        case "impact":
          if (e.kind === "shell") {
            burst(fx, e.x, Math.max(2, e.y * 0.3), 18, "#ffb347", 120, 3.5);
            burst(fx, e.x, 2, 10, "#5a4a3a", 90, 3);
            gtSound.play("boom", vol(e.x));
          } else if (e.kind === "bolt")
            burst(
              fx,
              e.x,
              e.y,
              6,
              e.side === 0 ? "#ffb08a" : "#a8e4ff",
              90,
              2,
              0,
            );
          else if (e.kind === "plasma") {
            const glow = SIDE_COLORS[e.side].glow;
            burst(
              fx,
              e.x,
              Math.max(3, e.y),
              e.splash >= 50 ? 16 : 8,
              glow,
              110,
              3,
              40,
            );
            burst(fx, e.x, Math.max(3, e.y), 5, "#ffffff", 60, 2, 0);
            if (e.splash >= 50) {
              fx.shake = Math.min(5, fx.shake + 0.6);
              gtSound.play("boom", vol(e.x) * 0.5);
            }
          } else if (e.splash >= 50) {
            burst(fx, e.x, 4, 14, "#b9a88a", 110, 3.2);
            burst(fx, e.x, 2, 6, "#6b5a45", 70, 2.5);
            fx.shake = Math.min(5, fx.shake + 0.6);
            gtSound.play("boom", vol(e.x) * 0.6);
          } else burst(fx, e.x, e.y, 2, "#d9c7a0", 30, 2);
          break;
        case "die": {
          const c = SIDE_COLORS[e.side];
          addCorpse(fx, e);
          burst(fx, e.x, 14, 12, c.main, 80, 3);
          burst(fx, e.x, 10, 5, "#8a1a1a", 50, 2);
          gtSound.play("die", vol(e.x));
          if (e.side === 1)
            fx.texts.push({
              x: e.x,
              y: 50,
              text: `+${e.gold}`,
              color: "#ffd166",
              life: 1.2,
            });
          break;
        }
        case "baseHit":
          if (e.side === 0) {
            fx.shake = Math.min(6, fx.shake + 1.5);
            gtSound.play("baseHit");
          }
          break;
        case "era":
          if (e.side === 0) {
            fx.flash = 1;
            fx.flashColor = "#ffd166";
            gtSound.play("era");
            toast.success(`Bước vào thời ${ERAS[e.era].name}!`, {
              description: ERAS[e.era].tag,
            });
          } else
            toast(`Quân địch đã lên thời ${ERAS[e.era].name}`, { icon: "⚠️" });
          break;
        case "drum":
          fx.flash = 0.6;
          fx.flashColor = e.side === 0 ? "#ff9a40" : "#4a8ae0";
          gtSound.play("drum");
          if (e.side === 1)
            toast("Địch nổi trống trận!", { icon: "🥁", id: "gt-drum" });
          break;
        case "special": {
          const sp = ERAS[e.era].special;
          fx.flash = 0.8;
          fx.flashColor = e.side === 0 ? "#ffcf70" : "#7fb6ff";
          fx.shake = Math.min(8, fx.shake + 3);
          gtSound.play("drum");
          if (e.side === 1)
            toast(`Địch tung tuyệt kỹ: ${sp.name}!`, {
              icon: SPECIAL_ICONS[e.era],
              id: "gt-special",
            });
          else
            toast.success(sp.name, {
              description: sp.desc,
              id: "gt-special",
            });
          break;
        }
        case "over":
          gtSound.play(e.winner === 0 ? "win" : "lose");
          break;
      }
    }
  }

  // khởi tạo trận + vòng lặp
  useEffect(() => {
    const s = newGame();
    setupBot(s, 1, setup.level);
    sRef.current = s;
    fxRef.current = newFx();
    camX.current = 0;
    const rng = mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    let botT = 0;
    let acc = 0;
    let last = performance.now();
    let hudT = 0;
    let raf = 0;
    let visualT = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      const cv = canvasRef.current;
      const wrap = wrapRef.current;
      if (!cv || !wrap) return;
      const r = wrap.getBoundingClientRect();
      cv.width = Math.round(r.width * dpr);
      cv.height = Math.round(r.height * dpr);
      cv.style.width = `${r.width}px`;
      cv.style.height = `${r.height}px`;
      const mini = miniRef.current;
      if (mini) {
        const mr = mini.getBoundingClientRect();
        mini.width = Math.round(mr.width * dpr);
        mini.height = Math.round(mr.height * dpr);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (wrapRef.current) ro.observe(wrapRef.current);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const real = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!pausedRef.current && !s.ended) {
        acc += real * speedRef.current;
        while (acc >= DT) {
          acc -= DT;
          botT -= DT;
          if (botT <= 0) {
            botT = BOT_THINK[setup.level] * (0.8 + rng() * 0.4);
            const c = botDecide(s, 1, setup.level, rng);
            if (c) {
              const ev: GTEvent[] = [];
              apply(s, 1, c, ev);
              handleEvents(ev);
            }
          }
          handleEvents(step(s));
          if (s.ended) break;
        }
      }
      if (!pausedRef.current) {
        visualT += real;
        stepFx(fxRef.current, real * speedRef.current);
      }
      const cv = canvasRef.current;
      const ctx = cv?.getContext("2d");
      if (cv && ctx) {
        const cam = makeCamera(cv.width / dpr, cv.height / dpr, camX.current);
        camX.current = cam.x;
        camRef.current = cam;
        render(ctx, s, cam, fxRef.current, visualT, dpr);
        const mini = miniRef.current;
        const mctx = mini?.getContext("2d");
        if (mini && mctx)
          renderMinimap(mctx, s, cam, mini.width / dpr, mini.height / dpr, dpr);
      }
      hudT -= real;
      if (hudT <= 0 || s.ended) {
        hudT = 0.1;
        setHud(snap(s));
      }
    };
    raf = requestAnimationFrame(frame);

    const onVis = () => {
      if (document.hidden && !pausedRef.current) {
        pausedRef.current = true;
        setPaused(true);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tạo trận mới khi đổi cấp độ / chơi lại
  }, [setup.level, gameKey]);

  // phím tắt
  useEffect(() => {
    const keys = new Set<string>();
    let raf = 0;
    const pan = () => {
      raf = requestAnimationFrame(pan);
      const dir =
        (keys.has("ArrowRight") || keys.has("d") ? 1 : 0) -
        (keys.has("ArrowLeft") || keys.has("a") ? 1 : 0);
      if (dir) camX.current += dir * 12;
    };
    raf = requestAnimationFrame(pan);
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === "ArrowLeft" || k === "ArrowRight" || k === "a" || k === "d") {
        keys.add(k);
        e.preventDefault();
        return;
      }
      if (e.repeat) return;
      const map: Record<string, GTCommand> = {
        "1": { kind: "train", unit: 0 },
        "2": { kind: "train", unit: 1 },
        "3": { kind: "train", unit: 2 },
        q: { kind: "drum" },
        w: { kind: "special" },
        e: { kind: "era" },
        f: { kind: "forge" },
        r: { kind: "farm" },
      };
      if (map[k]) {
        cmd(map[k]);
        e.preventDefault();
      } else if (k === " " || k === "p") {
        e.preventDefault();
        togglePause();
      }
    };
    const up = (e: KeyboardEvent) =>
      keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [cmd]);

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  // kéo để cuộn chiến trường
  const drag = useRef<{ x: number; cam: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, cam: camX.current };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const cam = camRef.current;
    if (!d || !cam) return;
    camX.current = d.cam - (e.clientX - d.x) / cam.scale;
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onWheel = (e: React.WheelEvent) => {
    const cam = camRef.current;
    if (!cam) return;
    camX.current +=
      (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) /
      cam.scale;
  };
  const miniJump = (e: React.PointerEvent) => {
    if (e.type === "pointermove" && e.buttons === 0) return;
    const cam = camRef.current;
    if (!cam) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    camX.current = ((e.clientX - r.left) / r.width) * W - viewWidth(cam) / 2;
  };

  const restart = () => {
    pausedRef.current = false;
    setPaused(false);
    setHud(null);
    setGameKey((k) => k + 1);
  };

  const h = hud;
  const era = h ? ERAS[h.era] : ERAS[0];
  const canEra = !!h && h.era < ERAS.length - 1 && h.xp >= era.xpNext;
  const left = h ? MATCH_TIME - h.t : MATCH_TIME;
  const siege = !!h && h.t >= SIEGE_START;

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0d0f1e] text-white select-none">
      {/* thanh trên */}
      <header className="flex shrink-0 items-center gap-2 border-b border-[#f4b942]/20 bg-[#11132a] px-2 py-1.5 sm:px-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-bold"
        >
          <ArrowLeft className="h-4 w-4" />{" "}
          <span className="hidden sm:inline">Rời trận</span>
        </button>
        <span className="truncate text-sm font-extrabold text-[#ffd166]">
          Giữ Thành Ngàn Năm
        </span>
        <span className="hidden rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold sm:inline">
          Máy {GT_LEVELS[setup.level]}
        </span>
        <span
          className={`ml-auto font-mono text-sm font-bold ${left < 120 ? "text-[#ff8a7a]" : "text-white/80"}`}
          title="Thời gian còn lại"
        >
          ⏳ {clock(left)}
        </span>
        {siege && (
          <span
            className="hidden animate-pulse rounded-full bg-[#c81d25] px-2 py-0.5 text-[11px] font-extrabold sm:inline"
            title="Sát thương vào thành tăng dần"
          >
            Quyết chiến
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            speedRef.current = speed === 1 ? 2 : 1;
            setSpeed(speedRef.current);
          }}
          className={`flex h-8 items-center gap-1 rounded-xl border px-2 text-xs font-bold ${speed === 2 ? "border-[#f4b942] bg-[#f4b942]/20 text-[#ffd166]" : "border-white/20 bg-white/5"}`}
          title="Tốc độ"
        >
          <FastForward className="h-4 w-4" /> x{speed}
        </button>
        <button
          type="button"
          onClick={togglePause}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/5"
          title={paused ? "Tiếp tục (Space)" : "Tạm dừng (Space)"}
          aria-label={paused ? "Tiếp tục" : "Tạm dừng"}
        >
          {paused ? (
            <Play className="h-4 w-4" />
          ) : (
            <Pause className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            gtSound.setMuted(!muted);
            setMuted(!muted);
            if (muted) gtSound.unlock();
          }}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/5"
          aria-label={muted ? "Bật tiếng" : "Tắt tiếng"}
        >
          {muted ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>
      </header>

      {/* chiến trường */}
      <div
        ref={wrapRef}
        className="relative min-h-0 flex-1 touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block cursor-grab active:cursor-grabbing"
        />
        {h && (
          <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
            <BaseBar
              label={`Thành ta · ${ERAS[h.era].name}`}
              hp={h.hp}
              max={h.maxHp}
              color="#ffb347"
            />
            <BaseBar
              label={`Thành địch · ${ERAS[h.foeEra].name}`}
              hp={h.foeHp}
              max={h.foeMaxHp}
              color="#7fd0ff"
              right
            />
          </div>
        )}
        <canvas
          ref={miniRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            miniJump(e);
          }}
          onPointerMove={(e) => {
            e.stopPropagation();
            miniJump(e);
          }}
          className="absolute bottom-2 left-1/2 h-4 w-[min(60%,320px)] -translate-x-1/2 cursor-pointer rounded-md border border-white/20"
          title="Bản đồ nhỏ: bấm để di chuyển tầm nhìn"
        />
        {paused && !h?.ended && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
            <button
              type="button"
              onClick={togglePause}
              className="rounded-2xl bg-[#f4b942] px-6 py-3 text-lg font-extrabold text-[#1a1206] shadow-xl"
            >
              ▶ Tiếp tục
            </button>
          </div>
        )}
        {h && towerMenu !== null && towerMenu < h.slots && !h.ended && (
          <TowerPicker
            hud={h}
            slot={towerMenu}
            onPick={(type) => {
              if (cmd({ kind: "tower", slot: towerMenu, type }))
                setTowerMenu(null);
            }}
            onSell={() => {
              if (cmd({ kind: "sell", slot: towerMenu })) setTowerMenu(null);
            }}
            onClose={() => setTowerMenu(null)}
          />
        )}
        {h?.ended && <EndCard hud={h} onAgain={restart} onExit={onExit} />}
      </div>

      {/* bảng điều khiển */}
      {h && (
        <div className="shrink-0 border-t border-[#f4b942]/20 bg-[#11132a] px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5">
          <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
            <span className="text-[#ffd166]" title="Vàng (thu nhập mỗi giây)">
              💰 {Math.floor(h.gold)}{" "}
              <span className="font-normal text-white/50">
                +{h.income.toFixed(1)}/s
              </span>
            </span>
            <span
              className="flex min-w-[140px] flex-1 items-center gap-1.5"
              title="Uy danh: hạ quân địch để tích luỹ, đủ thì lên thời đại"
            >
              ⭐
              {h.era < ERAS.length - 1 ? (
                <>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                    <span
                      className="block h-full rounded-full bg-linear-to-r from-[#f4b942] to-[#ff6b4a]"
                      style={{
                        width: `${Math.min(100, (h.xp / era.xpNext) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="whitespace-nowrap font-normal text-white/60">
                    {Math.floor(h.xp)}/{era.xpNext}
                  </span>
                </>
              ) : (
                <span className="font-normal text-white/60">
                  {Math.floor(h.xp)} · thời đại cuối
                </span>
              )}
            </span>
            <span
              className="flex items-center gap-1"
              title="Hàng chờ luyện quân"
            >
              {Array.from({ length: MAX_QUEUE }, (_, i) => {
                const q = h.queue[i];
                return (
                  <span
                    key={i}
                    className="relative flex h-6 w-6 items-center justify-center overflow-hidden rounded-md border border-white/15 bg-white/5 text-[13px]"
                  >
                    {q && i === 0 && (
                      <span
                        className="absolute inset-x-0 bottom-0 bg-[#f4b942]/40"
                        style={{ height: `${(1 - q.left / q.total) * 100}%` }}
                      />
                    )}
                    <span className="relative">
                      {q ? UNIT_ICONS[q.era][q.kind] : ""}
                    </span>
                  </span>
                );
              })}
            </span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
            {era.units.map((u, i) => (
              <ActBtn
                key={i}
                icon={UNIT_ICONS[h.era][i]}
                title={u.name}
                sub={`${u.cost}`}
                hint={`${i + 1}`}
                disabled={h.gold < u.cost || h.queue.length >= MAX_QUEUE}
                onClick={() => cmd({ kind: "train", unit: i })}
                info={`Máu ${u.hp} · Sát thương ${u.dmg}${u.proj ? ` · Tầm ${u.range}` : ""}`}
              />
            ))}
            <span className="mx-0.5 w-px shrink-0 bg-white/10" />
            {h.towers.slice(0, h.slots).map((tw, slot) => (
              <ActBtn
                key={`t${slot}`}
                icon={tw ? TOWER_ICONS[tw.era][tw.type] : "🏗️"}
                title={`Tháp ${slot + 1}`}
                sub={
                  tw
                    ? tw.era < h.era
                      ? "Nâng cấp"
                      : TOWER_KIND[tw.type]
                    : "Xây tháp"
                }
                glow={towerMenu === slot}
                onClick={() => setTowerMenu(towerMenu === slot ? null : slot)}
                info={
                  tw
                    ? ERAS[tw.era].towers[tw.type].name
                    : "Chọn loại tháp để xây"
                }
              />
            ))}
            {h.slots < TOWER_SLOTS && (
              <ActBtn
                icon="➕"
                title={`Mở ô tháp ${h.slots + 1}`}
                sub={`${slotCost(h)}`}
                disabled={h.gold < (slotCost(h) ?? Infinity)}
                onClick={() => cmd({ kind: "slot" })}
                info="Dựng thêm giàn để đặt tháp canh"
              />
            )}
            <ActBtn
              icon="🌾"
              title={`Ruộng lúa ${h.farm}/${FARM_COST.length}`}
              sub={
                h.farm >= FARM_COST.length ? "Tối đa" : `${FARM_COST[h.farm]}`
              }
              hint="R"
              disabled={
                h.farm >= FARM_COST.length || h.gold < FARM_COST[h.farm]
              }
              onClick={() => cmd({ kind: "farm" })}
              info="Tăng thu nhập vàng"
            />
            <ActBtn
              icon="⚒️"
              title={`Rèn binh khí ${h.forge}`}
              sub={
                h.forge >= FORGE_MAX ? "Tối đa" : `${forgeCost(h.forge, h.era)}`
              }
              hint="F"
              disabled={
                h.forge >= FORGE_MAX || h.gold < forgeCost(h.forge, h.era)
              }
              onClick={() => cmd({ kind: "forge" })}
              info="+10% máu & sát thương cho quân luyện sau"
            />
            <ActBtn
              icon="🥁"
              title="Trống trận"
              sub={
                h.drumLeft > 0
                  ? `${Math.ceil(h.drumLeft)}s`
                  : h.drumCd > 0
                    ? `${Math.ceil(h.drumCd)}s`
                    : "Sẵn sàng"
              }
              hint="Q"
              disabled={h.drumCd > 0}
              cooldown={h.drumCd > 0 ? h.drumCd / DRUM_CD : 0}
              glow={h.drumLeft > 0}
              onClick={() => cmd({ kind: "drum" })}
              info="+30% sát thương, +25% tốc độ trong 8 giây"
            />
            <ActBtn
              icon={SPECIAL_ICONS[h.era]}
              title={era.special.name}
              sub={h.specialCd > 0 ? `${Math.ceil(h.specialCd)}s` : "Sẵn sàng"}
              hint="W"
              disabled={h.specialCd > 0}
              cooldown={h.specialCd > 0 ? h.specialCd / SPECIAL_CD : 0}
              glow={h.specialCd <= 0}
              onClick={() => cmd({ kind: "special" })}
              info={`Tuyệt kỹ thời đại — ${era.special.desc}. Hồi ${SPECIAL_CD} giây`}
            />
            <ActBtn
              icon="🏯"
              title={
                h.era < ERAS.length - 1
                  ? `Lên ${ERAS[h.era + 1].name}`
                  : "Thời đại cuối"
              }
              sub={h.era < ERAS.length - 1 ? `⭐ ${era.xpNext}` : "—"}
              hint="E"
              disabled={!canEra}
              glow={canEra}
              onClick={() => cmd({ kind: "era" })}
              info="Mở quân, tháp mới và tăng máu thành"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function TowerPicker({
  hud,
  slot,
  onPick,
  onSell,
  onClose,
}: {
  hud: Hud;
  slot: number;
  onPick: (type: number) => void;
  onSell: () => void;
  onClose: () => void;
}) {
  const cur = hud.towers[slot];
  const defs = ERAS[hud.era].towers;
  return (
    <div
      className="absolute inset-x-2 bottom-8 z-10 mx-auto max-w-xl rounded-2xl border border-[#f4b942]/40 bg-[#11132a]/95 p-2 shadow-2xl"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="mb-1.5 flex items-center justify-between px-1 text-xs font-bold">
        <span>
          Tháp {slot + 1}
          {cur && (
            <span className="font-normal text-white/60">
              {" "}
              · đang có {ERAS[cur.era].towers[cur.type].name}
            </span>
          )}
        </span>
        <span className="flex gap-1">
          {cur && (
            <button
              type="button"
              onClick={onSell}
              className="rounded-lg bg-white/10 px-2 py-1 text-[11px] hover:bg-white/20"
            >
              Bán (+{Math.floor(ERAS[cur.era].towers[cur.type].cost / 2)})
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 px-2 py-1 text-[11px] hover:bg-white/20"
            aria-label="Đóng"
          >
            ✕
          </button>
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {defs.map((d, type) => {
          const cost = towerCost(hud, slot, type);
          const dps = (d.dmg / d.cd).toFixed(0);
          return (
            <button
              key={type}
              type="button"
              disabled={cost === null || hud.gold < cost}
              onClick={() => onPick(type)}
              className="flex min-h-[44px] flex-col items-center rounded-xl border border-white/15 bg-white/[0.06] px-1 py-1.5 text-center transition hover:bg-white/10 active:scale-95 disabled:opacity-45"
            >
              <span className="text-xl leading-none">
                {TOWER_ICONS[hud.era][type]}
              </span>
              <span className="mt-0.5 line-clamp-1 text-[11px] font-bold">
                {d.name}
              </span>
              <span className="text-[10px] text-white/55">
                {TOWER_KIND[type]} · {dps}/s · tầm {d.range}
                {d.splash ? " · nổ lan" : ""}
              </span>
              <span className="text-[11px] font-extrabold text-[#ffd166]">
                {cost === null ? "Đang dùng" : `💰 ${cost}`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BaseBar({
  label,
  hp,
  max,
  color,
  right,
}: {
  label: string;
  hp: number;
  max: number;
  color: string;
  right?: boolean;
}) {
  const pct = Math.max(0, (hp / max) * 100);
  return (
    <div
      className={`w-[min(44%,260px)] rounded-xl bg-black/45 px-2 py-1 backdrop-blur-sm ${right ? "text-right" : ""}`}
    >
      <div className="truncate text-[11px] font-bold text-white/85">
        {label}
      </div>
      <div
        className={`mt-0.5 flex h-2.5 overflow-hidden rounded-full bg-white/15 ${right ? "justify-end" : ""}`}
      >
        <div
          className="h-full rounded-full transition-[width] duration-200"
          style={{ width: `${pct}%`, background: pct < 30 ? "#ff5a4a" : color }}
        />
      </div>
      <div className="text-[10px] text-white/60">
        {Math.ceil(hp)}/{max}
      </div>
    </div>
  );
}

function ActBtn({
  icon,
  title,
  sub,
  hint,
  disabled,
  onClick,
  info,
  cooldown = 0,
  glow,
  extra,
}: {
  icon: string;
  title: string;
  sub: string;
  hint?: string;
  disabled?: boolean;
  onClick: () => void;
  info?: string;
  cooldown?: number;
  glow?: boolean;
  extra?: ReactNode;
}) {
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        title={info ? `${title} — ${info}` : title}
        className={`relative flex h-[60px] w-[74px] flex-col items-center justify-center overflow-hidden rounded-xl border text-center transition active:scale-95 disabled:opacity-45 sm:w-[86px] ${glow ? "animate-pulse border-[#f4b942] bg-[#f4b942]/25" : "border-white/15 bg-white/[0.06] hover:bg-white/10"}`}
      >
        {cooldown > 0 && (
          <span
            className="absolute inset-x-0 bottom-0 bg-black/50"
            style={{ height: `${cooldown * 100}%` }}
          />
        )}
        <span className="relative text-xl leading-none">{icon}</span>
        <span className="relative mt-0.5 w-full truncate px-1 text-[10px] font-bold leading-tight">
          {title}
        </span>
        <span className="relative text-[10px] font-extrabold text-[#ffd166]">
          {sub}
        </span>
        {hint && (
          <span className="absolute left-1 top-0.5 hidden text-[9px] font-bold text-white/40 sm:block">
            {hint}
          </span>
        )}
      </button>
      {extra}
    </div>
  );
}

function EndCard({
  hud,
  onAgain,
  onExit,
}: {
  hud: Hud;
  onAgain: () => void;
  onExit: () => void;
}) {
  const win = hud.winner === 0;
  const draw = hud.winner === null;
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm rounded-3xl border-2 border-[#f4b942] bg-[#fffaf0] p-5 text-center text-[#2b2f48] shadow-2xl">
        <div className="text-5xl">{draw ? "🤝" : win ? "🏆" : "🏚️"}</div>
        <h2 className="mt-2 text-2xl font-extrabold">
          {draw ? "Hoà trận" : win ? "Thành địch đã sập!" : "Thành ta thất thủ"}
        </h2>
        <p className="mt-1 text-sm text-[#7a7f95]">
          {hud.ended === "time" ? "Hết giờ — phân định theo máu thành. " : ""}
          Hạ {hud.kills} quân · mất {hud.lost} quân · {clock(hud.t)}
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onAgain}
            className="flex-1 rounded-xl bg-linear-to-r from-[#c81d25] to-[#e8772e] py-3 font-extrabold text-white"
          >
            Đánh lại
          </button>
          <button
            type="button"
            onClick={onExit}
            className="rounded-xl border border-black/15 px-4 py-3 text-sm font-bold"
          >
            Về sảnh
          </button>
        </div>
      </div>
    </div>
  );
}
