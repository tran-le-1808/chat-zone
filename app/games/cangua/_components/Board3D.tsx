"use client";

/**
 * BÀN CỜ CÁ NGỰA 3D (three.js qua @react-three/fiber):
 * bàn gỗ 15 × 15, 56 ô đường chung, 4 chuồng, đường về đích 6 bậc có số, ngựa dựng bằng khối hình,
 * ngựa nhảy từng ô theo nước đi, bị đá thì bay về chuồng (2 xúc xắc lăn ở lớp phủ giữa màn hình — CGDice).
 * Bàn xoay để chuồng của mình luôn ở góc gần người chơi.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { gateOf, HOME_CELLS, HOP_MS, homeStep, isHome, pathOf, STABLE, STABLE_CENTER, startOf, TRACK_CELLS, type CGEvent } from "../_lib/game";
import { cgSound } from "../_lib/sound";
import { SIDE } from "./theme";

export interface Board3DProps {
  colors: number[];
  horses: number[][];
  events: CGEvent[];
  /** Đổi khi sang ván mới (xoá hoạt cảnh) */
  gameKey: string | number;
  /** Ngựa của mình đi được (chỉ số ngựa → ô đích) */
  movable: { horse: number; to: number }[];
  mySeat: number;
  onPick?: (horse: number) => void;
  /** Màu đặt ở góc gần người chơi */
  viewColor: number;
  compact?: boolean;
}

type V3 = [number, number, number];
const cellPos = ([r, c]: [number, number], y = 0): V3 => [c - 7, y, r - 7];
const SLOT = [
  [-0.85, -0.85],
  [0.85, -0.85],
  [-0.85, 0.85],
  [0.85, 0.85],
];
const stablePos = (color: number, horse: number): V3 => {
  const [r, c] = STABLE_CENTER[color];
  return [c - 7 + SLOT[horse][1], 0, r - 7 + SLOT[horse][0]];
};
function posOf(color: number, horse: number, p: number): V3 {
  if (p === STABLE) return stablePos(color, horse);
  if (isHome(p)) return cellPos(HOME_CELLS[color][homeStep(p) - 1]);
  return cellPos(TRACK_CELLS[p]);
}

// ------------------------------------------------------------------ hoạ tiết vẽ bằng canvas (số bậc, mặt xúc xắc)

function canvasTexture(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 128): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  draw(cv.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ------------------------------------------------------------------ bàn

function Board() {
  const homeTex = useMemo(
    () =>
      [0, 1, 2, 3].map((color) =>
        [1, 2, 3, 4, 5, 6].map((k) =>
          canvasTexture((g, s) => {
            g.fillStyle = SIDE[color].main;
            g.fillRect(0, 0, s, s);
            g.fillStyle = "rgba(255,255,255,.9)";
            g.font = `bold ${s * 0.62}px sans-serif`;
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(String(k), s / 2, s / 2 + s * 0.04);
          }, 96),
        ),
      ),
    [],
  );
  const startCells = new Set([0, 1, 2, 3].map((c) => startOf(c)));
  const gateCells = new Map([0, 1, 2, 3].map((c) => [gateOf(c), c]));
  return (
    <group>
      {/* mặt bàn gỗ */}
      <mesh position={[0, -0.32, 0]} receiveShadow castShadow>
        <boxGeometry args={[16, 0.5, 16]} />
        <meshStandardMaterial color="#8a5a32" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.065, 0]} receiveShadow>
        <boxGeometry args={[15.2, 0.04, 15.2]} />
        <meshStandardMaterial color="#fff4dc" roughness={0.9} />
      </mesh>
      {/* chuồng */}
      {[0, 1, 2, 3].map((color) => {
        const [r, c] = STABLE_CENTER[color];
        return (
          <group key={color} position={[c - 7, 0, r - 7]}>
            <mesh position={[0, -0.02, 0]} receiveShadow>
              <boxGeometry args={[5.6, 0.06, 5.6]} />
              <meshStandardMaterial color={SIDE[color].main} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.02, 0]} receiveShadow>
              <boxGeometry args={[4, 0.04, 4]} />
              <meshStandardMaterial color={SIDE[color].soft} roughness={0.8} />
            </mesh>
            {SLOT.map(([dr, dc], i) => (
              <mesh key={i} position={[dc, 0.05, dr]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <ringGeometry args={[0.32, 0.44, 32]} />
                <meshStandardMaterial color={SIDE[color].dark} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* đường chung */}
      {TRACK_CELLS.map((cell, i) => {
        const startColor = startCells.has(i) ? i / 14 : -1;
        const gateColor = gateCells.get(i);
        return (
          <group key={i} position={cellPos(cell)}>
            <mesh position={[0, 0, 0]} receiveShadow>
              <boxGeometry args={[0.92, 0.08, 0.92]} />
              <meshStandardMaterial color={startColor >= 0 ? SIDE[startColor].main : "#ffffff"} roughness={0.55} />
            </mesh>
            {gateColor !== undefined && (
              <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.26, 0.38, 4]} />
                <meshStandardMaterial color={SIDE[gateColor].main} />
              </mesh>
            )}
          </group>
        );
      })}
      {/* đường về đích có số bậc */}
      {HOME_CELLS.map((cells, color) =>
        cells.map((cell, k) => (
          <mesh key={`${color}-${k}`} position={cellPos(cell, 0.01 + k * 0.03)} receiveShadow>
            <boxGeometry args={[0.92, 0.1 + k * 0.06, 0.92]} />
            {[0, 1, 2, 3, 4, 5].map((f) => (f === 2 ? <meshStandardMaterial key={f} attach={`material-${f}`} map={homeTex[color][k]} roughness={0.5} /> : <meshStandardMaterial key={f} attach={`material-${f}`} color={SIDE[color].dark} roughness={0.5} />))}
          </mesh>
        )),
      )}
      {/* đích giữa bàn */}
      <mesh position={[0, 0.25, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.72, 0.6, 4]} />
        <meshStandardMaterial color="#ffc94a" metalness={0.3} roughness={0.35} />
      </mesh>
    </group>
  );
}

// ------------------------------------------------------------------ ngựa

interface Anim {
  points: THREE.Vector3[];
  t0: number;
  hop: number;
  arc: number;
}

function Horse({ color, target, anims, id, movable, onPick }: { color: number; target: V3; anims: { current: Map<string, Anim> }; id: string; movable: boolean; onPick?: () => void }) {
  const ref = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const placed = useRef(false);
  const [hover, setHover] = useState(false);
  const side = SIDE[color];
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    if (!placed.current) {
      g.position.set(...target);
      placed.current = true;
    }
    const a = anims.current.get(id);
    const now = performance.now();
    if (a && now >= a.t0) {
      const e = now - a.t0;
      const i = Math.floor(e / a.hop);
      if (i >= a.points.length - 1) {
        g.position.copy(a.points[a.points.length - 1]);
        anims.current.delete(id);
      } else {
        const f = (e - i * a.hop) / a.hop;
        const p0 = a.points[i];
        const p1 = a.points[i + 1];
        g.position.lerpVectors(p0, p1, f);
        g.position.y = p0.y + (p1.y - p0.y) * f + Math.sin(f * Math.PI) * a.arc;
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        if (Math.abs(dx) + Math.abs(dz) > 0.01) g.rotation.y = Math.atan2(dx, dz);
      }
    } else if (!a) {
      g.position.lerp(new THREE.Vector3(...target), 0.25);
    }
    const t = clock.getElapsedTime();
    if (ring.current) {
      ring.current.visible = movable;
      const s = 1 + Math.sin(t * 6) * 0.12;
      ring.current.scale.set(s, s, s);
    }
    if (movable && !a) g.position.y = target[1] + 0.12 + Math.abs(Math.sin(t * 4)) * 0.18;
  });
  const mat = <meshStandardMaterial color={side.main} roughness={0.35} metalness={0.1} emissive={hover && movable ? side.main : "#000000"} emissiveIntensity={0.35} />;
  return (
    <group
      ref={ref}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (!movable) return;
        e.stopPropagation();
        onPick?.();
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHover(true);
        if (movable) document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = "";
      }}
    >
      <mesh ref={ring} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.36, 0.48, 32]} />
        <meshBasicMaterial color="#ffe066" transparent opacity={0.9} />
      </mesh>
      {/* đế */}
      <mesh position={[0, 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.36, 0.14, 24]} />
        {mat}
      </mesh>
      {/* thân */}
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.27, 0.46, 20]} />
        {mat}
      </mesh>
      {/* cổ + đầu */}
      <mesh position={[0, 0.66, 0.05]} rotation={[0.35, 0, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.16, 0.32, 16]} />
        {mat}
      </mesh>
      <mesh position={[0, 0.8, 0.16]} rotation={[0.9, 0, 0]} castShadow>
        <boxGeometry args={[0.2, 0.42, 0.22]} />
        {mat}
      </mesh>
      {/* bờm */}
      <mesh position={[0, 0.74, -0.06]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[0.06, 0.38, 0.12]} />
        <meshStandardMaterial color={side.dark} roughness={0.6} />
      </mesh>
      {/* tai */}
      {[-0.06, 0.06].map((x) => (
        <mesh key={x} position={[x, 0.98, 0.04]} castShadow>
          <coneGeometry args={[0.04, 0.12, 8]} />
          <meshStandardMaterial color={side.dark} />
        </mesh>
      ))}
      {/* mắt */}
      {[-0.101, 0.101].map((x) => (
        <mesh key={x} position={[x, 0.86, 0.22]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshBasicMaterial color="#111" />
        </mesh>
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ camera vừa khung

function Rig() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const dist = aspect >= 1 ? 19 : 19 / Math.pow(aspect, 0.85);
    const dir = new THREE.Vector3(0, 15, 11).normalize();
    camera.position.copy(dir.multiplyScalar(Math.min(dist, 40)));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

// ------------------------------------------------------------------ cảnh

function Scene(props: Board3DProps) {
  const { colors, horses, events, gameKey, movable, mySeat, onPick } = props;
  const anims = useRef(new Map<string, Anim>());
  const seen = useRef<{ key: string | number; lastId: number }>({ key: "", lastId: 0 });

  // hoạt cảnh theo sự kiện mới: ngựa nhảy từng ô, ngựa bị đá bay về chuồng
  useEffect(() => {
    const h = seen.current;
    const lastId = events.length ? events[events.length - 1].id : 0;
    if (h.key !== gameKey) {
      seen.current = { key: gameKey, lastId };
      anims.current.clear();
      return;
    }
    const fresh = events.filter((e) => e.id > h.lastId);
    h.lastId = lastId;
    let at = performance.now();
    for (const e of fresh) {
      if ((e.kind === "move" || e.kind === "out" || e.kind === "enter" || e.kind === "up") && e.horse !== undefined && e.from !== undefined && e.to !== undefined) {
        const color = colors[e.seat];
        const start = new THREE.Vector3(...posOf(color, e.horse, e.from));
        const homeY = (c: [number, number]) => {
          const k = HOME_CELLS[color].findIndex((x) => x[0] === c[0] && x[1] === c[1]);
          return k >= 0 ? 0.08 + k * 0.06 : 0;
        };
        const pts = [start, ...pathOf(color, e.from, e.to).map((c) => new THREE.Vector3(...cellPos(c, homeY(c))))];
        anims.current.set(`${e.seat}:${e.horse}`, { points: pts, t0: at, hop: HOP_MS, arc: e.from === STABLE ? 1.2 : 0.55 });
        for (let k = 1; k < pts.length; k++) setTimeout(() => cgSound.play("hop"), at - performance.now() + k * HOP_MS - 40);
        at += (pts.length - 1) * HOP_MS;
      } else if (e.kind === "kick" && e.target !== undefined && e.targetHorse !== undefined && e.to !== undefined) {
        const color = colors[e.target];
        const from = new THREE.Vector3(...cellPos(TRACK_CELLS[e.to]));
        const to = new THREE.Vector3(...stablePos(color, e.targetHorse));
        const mid = from.clone().lerp(to, 0.5);
        mid.y = 3.2;
        anims.current.set(`${e.target}:${e.targetHorse}`, { points: [from, mid, to], t0: at - 60, hop: 330, arc: 0.6 });
        setTimeout(() => cgSound.play("neigh"), Math.max(0, at - performance.now() - 60));
        at += 700;
      }
    }
  }, [events, gameKey, horses, colors]);

  const move = new Map(movable.map((m) => [m.horse, m.to]));
  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight position={[6, 14, 8]} intensity={1.25} castShadow={!props.compact} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />
      <hemisphereLight args={["#bcd4ff", "#5a3820", 0.35]} />
      <group rotation={[0, ((1 + props.viewColor) * Math.PI) / 2, 0]}>
        <Board />
        {/* ô đích của nước đi được */}
        {movable.map((m, k) => {
          const color = colors[mySeat];
          const p = isHome(m.to) ? cellPos(HOME_CELLS[color][homeStep(m.to) - 1], 0.2) : cellPos(TRACK_CELLS[m.to], 0.08);
          return (
            <mesh key={`t${m.horse}-${k}`} position={p} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.2, 0.42, 4, 1, Math.PI / 4]} />
              <meshBasicMaterial color={SIDE[color].main} transparent opacity={0.85} />
            </mesh>
          );
        })}
        {horses.map((hs, seat) =>
          hs.map((p, horse) => {
            const color = colors[seat];
            const target = posOf(color, horse, p);
            if (isHome(p)) target[1] = 0.08 + (homeStep(p) - 1) * 0.06;
            return <Horse key={`${gameKey}-${seat}-${horse}`} id={`${seat}:${horse}`} color={color} target={target} anims={anims} movable={seat === mySeat && move.has(horse)} onPick={() => onPick?.(horse)} />;
          }),
        )}
      </group>
      <OrbitControls enablePan={false} minDistance={9} maxDistance={42} minPolarAngle={0.15} maxPolarAngle={1.2} target={[0, 0, 0]} />
      <Rig />
    </>
  );
}

export default function Board3D(props: Board3DProps) {
  return (
    <Canvas shadows={!props.compact} dpr={[1, 1.75]} camera={{ fov: 42, near: 0.1, far: 120, position: [0, 15, 11] }} gl={{ antialias: true }} style={{ touchAction: "none" }}>
      <color attach="background" args={["#141b30"]} />
      <fog attach="fog" args={["#141b30", 30, 70]} />
      <Scene {...props} />
    </Canvas>
  );
}
