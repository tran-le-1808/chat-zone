"use client";

/** MÀN ĐUA: cảnh 3D + giao diện (thứ hạng, vòng, vật phẩm, đếm ngược, bản đồ nhỏ) + điều khiển bàn phím / cảm ứng + âm thanh */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { partySound } from "../../_shared/party/sound";
import { partyDisplay } from "../../_shared/party/theme";
import { createEngineHum } from "../_lib/engineSound";
import { ITEM_ICON, ITEM_KINDS, ITEM_LABEL, KART, type ItemKind } from "../_lib/race";
import type { RaceWorld } from "../_lib/world";
import { KART_COLORS } from "./colors";

const RaceCanvas = dynamic(() => import("./Scene"), { ssr: false, loading: () => <div className="absolute inset-0 flex items-center justify-center text-white/70">Đang dựng đường đua…</div> });

interface Hud {
  clock: number;
  rank: number;
  total: number;
  lap: number;
  item: ItemKind | null;
  /** turbo x3: còn mấy bình */
  itemCount: number;
  /** đang quay rút vật phẩm */
  rolling: boolean;
  /** có con quay đang đuổi mình */
  homingOnMe: boolean;
  toast: { text: string; color: string; id: number } | null;
  speed: number;
  boost: boolean;
  wrong: boolean;
  finished: number | null;
  dots: { x: number; z: number; c: number; me: boolean }[];
  /** thời gian vòng hiện tại & vòng nhanh nhất (giây) */
  lapTime: number | null;
  best: number | null;
  board: { id: string; name: string; c: number; finish: number | null }[];
}

/** 75.3 -> "1:15.30" */
function fmtTime(t: number) {
  const m = Math.floor(t / 60);
  const sec = t - m * 60;
  return `${m}:${sec.toFixed(2).padStart(5, "0")}`;
}

const KEYS = {
  up: ["ArrowUp", "KeyW"],
  down: ["ArrowDown", "KeyS"],
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
  drift: ["Space", "ShiftLeft", "ShiftRight"],
  item: ["KeyE", "KeyF", "Enter"],
};

export default function RaceView({ world, topLeft, overlay, onReady }: { world: RaceWorld; topLeft?: ReactNode; overlay?: ReactNode; onReady?: () => void }) {
  const [hud, setHud] = useState<Hud | null>(null);
  const [touch, setTouch] = useState(false);
  const held = useRef(new Set<string>());
  const touchState = useRef({ left: false, right: false, gas: true, brake: false, drift: false, item: false, launch: false });
  const steer = useRef(0);
  const touchActive = useRef(false);
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  });

  // bản đồ nhỏ: đường đua thu nhỏ
  const map = useMemo(() => {
    const t = world.track;
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (let i = 0; i < t.n; i++) {
      minX = Math.min(minX, t.px[i]);
      maxX = Math.max(maxX, t.px[i]);
      minZ = Math.min(minZ, t.pz[i]);
      maxZ = Math.max(maxZ, t.pz[i]);
    }
    const pad = 8;
    const sc = 120 / Math.max(maxX - minX + pad * 2, maxZ - minZ + pad * 2);
    const tx = (x: number) => (x - minX + pad) * sc;
    const tz = (z: number) => (z - minZ + pad) * sc;
    let d = "";
    for (let i = 0; i < t.n; i += 3) d += `${i ? "L" : "M"}${tx(t.px[i]).toFixed(1)},${tz(t.pz[i]).toFixed(1)}`;
    return { d: d + "Z", tx, tz, w: (maxX - minX + pad * 2) * sc, h: (maxZ - minZ + pad * 2) * sc, start: [tx(t.px[0]), tz(t.pz[0])] };
  }, [world]);

  // bàn phím
  useEffect(() => {
    const has = (codes: string[]) => codes.some((c) => held.current.has(c));
    const down = (e: KeyboardEvent) => {
      const all = Object.values(KEYS).flat();
      if (!all.includes(e.code)) return;
      e.preventDefault();
      partySound.unlock();
      held.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => held.current.delete(e.code);
    const blur = () => held.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    // lấy mẫu điều khiển ~60 lần/giây, lái mượt (bàn phím chỉ có bật / tắt)
    const iv = setInterval(() => {
      const ts = touchState.current;
      const l = has(KEYS.left) || ts.left;
      const r = has(KEYS.right) || ts.right;
      const target = (r ? 1 : 0) - (l ? 1 : 0);
      steer.current += (target - steer.current) * (target === 0 ? 0.35 : 0.22);
      if (Math.abs(steer.current) < 0.02) steer.current = 0;
      // đếm ngược: ga tự động của cảm ứng tắt, phải giữ nút "xuất phát" (nếu không sẽ luôn bị chết máy)
      const counting = world.clock() < 0;
      const gas = has(KEYS.up) || (counting ? ts.launch : ts.gas && touchActive.current);
      const brake = has(KEYS.down) || ts.brake;
      world.input = {
        throttle: brake ? -1 : gas ? 1 : 0,
        steer: steer.current,
        drift: has(KEYS.drift) || ts.drift,
        item: has(KEYS.item) || ts.item,
      };
    }, 16);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      clearInterval(iv);
    };
  }, [world]);
  // màn hình cảm ứng: hiện nút điều khiển
  useEffect(() => {
    const on = () => {
      touchActive.current = true;
      setTouch(true);
    };
    window.addEventListener("touchstart", on, { once: true, passive: true });
    const coarse = window.matchMedia?.("(pointer: coarse)").matches;
    const t0 = coarse ? setTimeout(on, 0) : null;
    return () => {
      window.removeEventListener("touchstart", on);
      if (t0) clearTimeout(t0);
    };
  }, []);

  // giao diện + âm thanh (~10 lần/giây)
  useEffect(() => {
    const hum = createEngineHum();
    let lastBeep = 99;
    let started = false;
    // bấm giờ vòng: tính từ lúc xe mình qua vạch
    const lapT = { lap: -1, start: 0, best: null as number | null };
    // thông báo ngắn giữa màn hình (xuất phát turbo, hút gió…)
    let toast: { text: string; color: string; id: number; until: number } | null = null;
    let toastId = 0;
    const say = (text: string, color: string, ms = 1300) => {
      toast = { text, color, id: ++toastId, until: Date.now() + ms };
    };
    const iv = setInterval(() => {
      const r = world.race;
      const me = world.me();
      const clock = world.clock();
      const st = world.standings();
      // đếm ngược
      if (clock < 0) {
        const n = Math.ceil(-clock);
        if (n <= 3 && n !== lastBeep) {
          lastBeep = n;
          partySound.play("tick");
        }
      } else if (!started) {
        started = true;
        partySound.play("start");
        hum.start();
        onReadyRef.current?.();
      }
      if (me && started) hum.set(Math.abs(me.speed) / KART.maxSpeed, me.boostT > 0);
      if (me && me.lap > lapT.lap) {
        if (lapT.lap >= 0) {
          const t = r.time - lapT.start;
          lapT.best = lapT.best === null ? t : Math.min(lapT.best, t);
        }
        lapT.lap = me.lap;
        lapT.start = r.time;
      }
      for (const e of world.drainFx()) {
        const mine = e.kart === world.myId;
        if (e.type === "box" && mine) partySound.play("pop");
        else if (e.type === "item" && mine) partySound.play("correct");
        else if (e.type === "boost" && mine) partySound.play("pass");
        else if (e.type === "pad" && mine) partySound.play("pass");
        else if (e.type === "draft" && mine) {
          partySound.play("pass");
          say("🌬️ Hút gió!", "#a5f3fc", 900);
        } else if (e.type === "start" && mine) {
          partySound.play("correct");
          say("🚀 Xuất phát turbo!", "#ffd166");
        } else if (e.type === "stall" && mine) {
          partySound.play("wrong");
          say("💨 Chết máy! Giữ ga muộn hơn chút", "#ff8fa3", 1800);
        } else if (e.type === "hit" && mine) partySound.play("wrong");
        else if (e.type === "lap" && mine) partySound.play("turn");
        else if (e.type === "finish" && mine) {
          partySound.play("win");
          hum.set(0, false);
        } else if (e.type === "spawn") partySound.play("vote");
      }
      setHud({
        clock,
        rank: me ? st.indexOf(me) + 1 : 0,
        total: st.length,
        lap: me ? Math.max(1, Math.min(r.laps, me.lap + 1)) : 1,
        item: me?.item ?? null,
        itemCount: me?.itemCount ?? 0,
        rolling: !!me && me.rollT > 0,
        homingOnMe: !!me && me.finish === null && r.hazards.some((h) => !h.dead && h.kind === "homing" && h.target === me.id),
        toast: toast && toast.until > Date.now() ? { text: toast.text, color: toast.color, id: toast.id } : null,
        speed: me ? Math.abs(me.speed) : 0,
        boost: !!me && me.boostT > 0,
        wrong: !!me && world.wrongWay(me),
        finished: me?.finish ?? null,
        dots: r.karts.map((k) => ({ x: k.x, z: k.z, c: k.color, me: k.id === world.myId })),
        board: st.map((k) => ({ id: k.id, name: k.name, c: k.color, finish: k.finish })),
        lapTime: me && me.lap >= 0 && me.finish === null ? r.time - lapT.start : null,
        best: lapT.best,
      });
    }, 100);
    return () => {
      clearInterval(iv);
      hum.stop();
    };
  }, [world]);

  const hold = (e: React.PointerEvent, key: keyof typeof touchState.current, v: boolean) => {
    e.preventDefault();
    partySound.unlock();
    touchState.current[key] = v;
  };

  const tbtn = "pointer-events-auto select-none touch-none rounded-2xl border border-white/25 bg-black/35 font-black text-white backdrop-blur active:bg-white/30";
  const laps = world.race.laps;
  const count = hud && hud.clock < 0 ? Math.ceil(-hud.clock) : null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-black" style={{ touchAction: "none" }}>
      <RaceCanvas world={world} />

      {/* thứ hạng & vòng */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-start gap-3 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,.7)]">
        {topLeft}
        {hud && (
          <div>
            <p className={`${partyDisplay.className} text-5xl leading-none sm:text-6xl`}>
              {hud.rank}
              <span className="text-2xl text-white/70">/{hud.total}</span>
            </p>
            <p className="mt-1 text-sm font-extrabold">
              Vòng {hud.lap}/{laps}
            </p>
            {(hud.lapTime !== null || hud.best !== null) && (
              <p className="mt-0.5 font-mono text-xs font-bold tabular-nums text-white/85">
                {hud.lapTime !== null && <span>⏱ {fmtTime(hud.lapTime)}</span>}
                {hud.best !== null && <span className="ml-2 text-[#ffd166]">★ {fmtTime(hud.best)}</span>}
              </p>
            )}
          </div>
        )}
      </div>

      {/* ô vật phẩm */}
      {world.race.items && (
        <button
          type="button"
          aria-label={hud?.rolling ? "Đang rút vật phẩm" : hud?.item ? `Dùng ${ITEM_LABEL[hud.item]}` : "Chưa có vật phẩm"}
          onPointerDown={(e) => hold(e, "item", true)}
          onPointerUp={(e) => hold(e, "item", false)}
          onPointerLeave={(e) => hold(e, "item", false)}
          className={`absolute left-1/2 top-3 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-2xl border-2 bg-black/40 text-4xl backdrop-blur ${hud?.rolling ? "border-[#ffd166]" : "border-white/40"}`}
        >
          {/* vòng quay: lướt qua các biểu tượng rồi dừng ở vật phẩm rút được */}
          {hud?.rolling ? (
            <span className="opacity-80">{ITEM_ICON[ITEM_KINDS[Math.floor(hud.clock * 14) % ITEM_KINDS.length]]}</span>
          ) : hud?.item ? (
            ITEM_ICON[hud.item]
          ) : (
            <span className="text-base text-white/40">?</span>
          )}
          {!hud?.rolling && hud?.item === "triple" && (
            <span className="absolute -bottom-1.5 -right-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-[#ffd166] px-1 text-sm font-black text-black">×{hud.itemCount}</span>
          )}
        </button>
      )}
      {hud?.homingOnMe && (
        <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center">
          <span className="animate-pulse rounded-xl bg-[#e63995] px-4 py-2 text-base font-black text-white shadow-lg">🌀 Con quay đang đuổi bạn!</span>
        </div>
      )}
      {hud?.toast && (
        <div className="pointer-events-none absolute inset-x-0 top-[30%] flex justify-center">
          <span key={hud.toast.id} className={`${partyDisplay.className} animate-fade-up text-4xl drop-shadow-[0_4px_12px_rgba(0,0,0,.7)] sm:text-5xl`} style={{ color: hud.toast.color }}>
            {hud.toast.text}
          </span>
        </div>
      )}

      {/* bảng xếp hạng nhỏ */}
      {hud && (
        <ol className="pointer-events-none absolute right-3 top-3 hidden w-44 space-y-1 text-xs font-bold text-white sm:block">
          {hud.board.map((b, i) => (
            <li key={b.id} className="flex items-center gap-2 rounded-lg bg-black/40 px-2 py-1 backdrop-blur" style={{ outline: b.id === world.myId ? `2px solid ${KART_COLORS[b.c % KART_COLORS.length]}` : undefined }}>
              <span className="w-3 text-white/60">{i + 1}</span>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: KART_COLORS[b.c % KART_COLORS.length] }} />
              <span className="min-w-0 flex-1 truncate">{b.id === world.myId ? "Bạn" : b.name}</span>
              {b.finish !== null && <span>🏁</span>}
            </li>
          ))}
        </ol>
      )}

      {/* bản đồ nhỏ */}
      {hud && (
        <svg viewBox={`0 0 ${map.w} ${map.h}`} className="pointer-events-none absolute bottom-3 left-3 hidden h-32 w-32 rounded-2xl bg-black/35 p-1 backdrop-blur sm:block" aria-hidden>
          <path d={map.d} fill="none" stroke="rgba(255,255,255,.75)" strokeWidth={3} strokeLinejoin="round" />
          <circle cx={map.start[0]} cy={map.start[1]} r={2.5} fill="#fff" />
          {hud.dots.map((d, i) => (
            <circle key={i} cx={map.tx(d.x)} cy={map.tz(d.z)} r={d.me ? 4.5 : 3.5} fill={KART_COLORS[d.c % KART_COLORS.length]} stroke="#000" strokeWidth={1} />
          ))}
        </svg>
      )}

      {/* đồng hồ tốc độ */}
      {hud && !touch && (
        <div className="pointer-events-none absolute bottom-4 right-4 text-right text-white drop-shadow-[0_2px_6px_rgba(0,0,0,.7)]">
          <p className={`${partyDisplay.className} text-4xl leading-none ${hud.boost ? "text-[#ffd166]" : ""}`}>{Math.round(hud.speed * 4)}</p>
          <p className="text-xs font-bold text-white/70">km/h đồ chơi</p>
        </div>
      )}

      {/* đếm ngược / thông báo */}
      {/* đèn xuất phát: 3 đèn đỏ sáng dần, đèn xanh khi xuất phát */}
      {hud && ((count !== null && count <= 3) || (hud.clock >= 0 && hud.clock < 1.2)) && (
        <div className="pointer-events-none absolute inset-x-0 top-[18%] flex flex-col items-center gap-3" role="status" aria-label={count !== null ? `Xuất phát sau ${count}` : "Xuất phát!"}>
          <div className="flex gap-3 rounded-2xl border-4 border-[#1b1b22] bg-[#101016]/90 px-4 py-3 shadow-2xl">
            {[3, 2, 1].map((n) => {
              const go = count === null;
              const on = go || (count !== null && count <= n);
              return <span key={n} className="h-10 w-10 rounded-full sm:h-12 sm:w-12" style={{ background: go ? "#3ddc84" : on ? "#ff3b30" : "#3a1414", boxShadow: on ? `0 0 22px ${go ? "#3ddc84" : "#ff3b30"}` : "none" }} />;
            })}
          </div>
          <span key={count ?? "go"} className={`${partyDisplay.className} text-7xl leading-none drop-shadow-[0_6px_20px_rgba(0,0,0,.6)] ${count === null ? "text-[#3ddc84]" : "text-white"}`}>
            {count ?? "ĐI!"}
          </span>
        </div>
      )}
      {/* điện thoại: nút giữ để xuất phát turbo trong lúc đếm ngược */}
      {touch && hud && hud.clock < 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[max(120px,calc(env(safe-area-inset-bottom)+120px))] flex justify-center">
          <button
            type="button"
            aria-label="Giữ để xuất phát turbo"
            onPointerDown={(e) => hold(e, "launch", true)}
            onPointerUp={(e) => hold(e, "launch", false)}
            onPointerCancel={(e) => hold(e, "launch", false)}
            onPointerLeave={(e) => hold(e, "launch", false)}
            className={`${tbtn} h-16 px-6 text-base`}
          >
            🚀 Giữ đúng lúc đèn xanh
          </button>
        </div>
      )}
      {hud?.wrong && hud.finished === null && (
        <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center">
          <span className="rounded-xl bg-[#e63946] px-4 py-2 text-lg font-black text-white">⚠️ Đi ngược chiều!</span>
        </div>
      )}
      {hud?.finished !== null && hud?.finished !== undefined && !overlay && (
        <div className="pointer-events-none absolute inset-x-0 top-1/3 flex justify-center">
          <span className={`${partyDisplay.className} rounded-3xl bg-black/55 px-8 py-4 text-5xl text-white backdrop-blur`}>🏁 Về thứ {hud.rank}!</span>
        </div>
      )}

      {/* hướng dẫn phím (máy tính) */}
      {!touch && hud && hud.clock < 4 && (
        <p className="pointer-events-none absolute inset-x-0 bottom-4 text-center text-xs font-semibold text-white/80 drop-shadow">
          W/↑ ga (giữ đúng lúc đèn xanh = xuất phát turbo) · A D/← → lái · Space giữ để drift: xanh → cam → tím rồi nhả · E vật phẩm
        </p>
      )}

      {/* nút cảm ứng */}
      {touch && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="flex gap-2">
            <button type="button" aria-label="Lái trái" className={`${tbtn} h-20 w-20 text-3xl`} onPointerDown={(e) => hold(e, "left", true)} onPointerUp={(e) => hold(e, "left", false)} onPointerCancel={(e) => hold(e, "left", false)} onPointerLeave={(e) => hold(e, "left", false)}>
              ◀
            </button>
            <button type="button" aria-label="Lái phải" className={`${tbtn} h-20 w-20 text-3xl`} onPointerDown={(e) => hold(e, "right", true)} onPointerUp={(e) => hold(e, "right", false)} onPointerCancel={(e) => hold(e, "right", false)} onPointerLeave={(e) => hold(e, "right", false)}>
              ▶
            </button>
          </div>
          <div className="flex items-end gap-2">
            <button type="button" aria-label="Phanh / lùi" className={`${tbtn} h-14 w-16 text-sm`} onPointerDown={(e) => hold(e, "brake", true)} onPointerUp={(e) => hold(e, "brake", false)} onPointerCancel={(e) => hold(e, "brake", false)} onPointerLeave={(e) => hold(e, "brake", false)}>
              Phanh
            </button>
            <button type="button" aria-label="Drift" className={`${tbtn} h-20 w-20 text-sm`} onPointerDown={(e) => hold(e, "drift", true)} onPointerUp={(e) => hold(e, "drift", false)} onPointerCancel={(e) => hold(e, "drift", false)} onPointerLeave={(e) => hold(e, "drift", false)}>
              Drift
            </button>
          </div>
        </div>
      )}

      {overlay}
    </div>
  );
}
