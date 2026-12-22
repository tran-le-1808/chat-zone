"use client";

/** CẢNH 3D ĐUA XE ĐỒ CHƠI: nền phòng, đường đua, tường khối đồ chơi, đồ vật khổng lồ, hộp quà, xe, camera bám đuôi */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { checkerTexture, propSpots, questionTexture, ribbon, wallBlocks } from "../_lib/geometry";
import { DRIFT_COLORS, driftTier, KART, type Kart } from "../_lib/race";
import type { PropKind } from "../_lib/tracks";
import type { RaceWorld } from "../_lib/world";
import { KART_COLORS } from "./colors";

export default function RaceCanvas({ world }: { world: RaceWorld }) {
  const theme = world.track.def.theme;
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 62, near: 0.3, far: 600, position: [0, 20, 30] }} gl={{ antialias: true, powerPreference: "high-performance" }}>
      <color attach="background" args={[theme.sky]} />
      <fog attach="fog" args={[theme.fog, 90, 260]} />
      <hemisphereLight args={["#ffffff", theme.ground2, 0.9]} />
      <directionalLight
        position={[60, 110, 40]}
        intensity={1.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-camera-far={300}
        shadow-bias={-0.0004}
      />
      <Driver world={world} />
      {/* ánh sáng phản chiếu trong nhà (HDRI Poly Haven, CC0) — chỉ dùng chiếu sáng, không làm nền */}
      <Suspense fallback={null}>
        <Environment files="/games/duaxe/hdri/art_studio_1k.hdr" environmentIntensity={0.55} />
      </Suspense>
      <Suspense fallback={null}>
        <Ground world={world} />
        <Road world={world} />
      </Suspense>
      <Walls world={world} />
      <Props world={world} />
      <BoostPads world={world} />
      <ItemBoxes world={world} />
      <Hazards world={world} />
      <Suspense fallback={null}>
        {world.race.karts.map((k) => (
          <KartModel key={k.id} world={world} id={k.id} colorIdx={k.color} name={k.name} me={k.id === world.myId} />
        ))}
      </Suspense>
      <Smoke world={world} />
      <ChaseCamera world={world} />
    </Canvas>
  );
}

/** chạy mô phỏng mỗi khung hình (trước khi vẽ) */
function Driver({ world }: { world: RaceWorld }) {
  useFrame(() => world.update(), -2);
  return null;
}

const TEX = "/games/duaxe/tex";

/** Lặp kết cấu (gọi một lần khi kết cấu vừa tải) */
function tile(tex: THREE.Texture, rx: number, ry: number, color: boolean) {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 8;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Nền phòng: mặt bàn gỗ / thảm / gạch men (kết cấu PBR Poly Haven, CC0) */
function Ground({ world }: { world: RaceWorld }) {
  const t = world.track;
  const id = t.def.id;
  const [diff, nor] = useTexture([`${TEX}/${id}_diff.webp`, `${TEX}/${id}_nor.webp`]);
  const rep = id === "bep" ? 40 : id === "khach" ? 26 : 18;
  const maps = useMemo(() => ({ map: tile(diff.clone(), rep, rep, true), normal: tile(nor.clone(), rep, rep, false) }), [diff, nor, rep]);
  useEffect(
    () => () => {
      maps.map.dispose();
      maps.normal.dispose();
    },
    [maps],
  );
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 6]} receiveShadow>
      <planeGeometry args={[520, 520]} />
      <meshStandardMaterial map={maps.map} normalMap={maps.normal} normalScale={[0.6, 0.6]} color={t.def.theme.tint} roughness={id === "bep" ? 0.35 : 0.8} />
    </mesh>
  );
}

function Road({ world }: { world: RaceWorld }) {
  const t = world.track;
  const th = t.def.theme;
  const geos = useMemo(() => {
    const ca = new THREE.Color(th.curbA);
    const cb = new THREE.Color(th.curbB);
    const step = Math.max(1, Math.round(2 / (t.length / t.n)));
    const curbColor = (i: number) => (Math.floor(i / step) % 2 ? ca : cb);
    return {
      road: ribbon(t, t.half, -t.half, 0.02),
      curbL: ribbon(t, t.half + 0.9, t.half, 0.04, curbColor),
      curbR: ribbon(t, -t.half, -t.half - 0.9, 0.04, curbColor),
      // vạch giữa đứt quãng
      mid: ribbon(t, 0.12, -0.12, 0.03, (i) => (Math.floor(i / (step * 2)) % 2 ? new THREE.Color("#4a4d52") : new THREE.Color("#ffffff"))),
    };
  }, [t, th]);
  const checker = useMemo(() => checkerTexture(), []);
  const [rdiff, rnor] = useTexture([`${TEX}/road_diff.webp`, `${TEX}/road_nor.webp`]);
  // mặt đường: chiều ngang lặp theo bề rộng, chiều dọc mỗi 4 m một lần (uv v = quãng đường / 4)
  const roadMaps = useMemo(() => ({ map: tile(rdiff.clone(), t.def.width / 4, 1, true), normal: tile(rnor.clone(), t.def.width / 4, 1, false) }), [rdiff, rnor, t]);
  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
      checker.dispose();
      roadMaps.map.dispose();
      roadMaps.normal.dispose();
    },
    [geos, checker, roadMaps],
  );
  const h0 = Math.atan2(t.tz[0], t.tx[0]);
  return (
    <group>
      <mesh geometry={geos.road} receiveShadow>
        <meshStandardMaterial map={roadMaps.map} normalMap={roadMaps.normal} color={th.road} roughness={0.92} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geos.curbL} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geos.curbR} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geos.mid}>
        <meshStandardMaterial vertexColors roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      {/* vạch xuất phát / về đích */}
      <mesh position={[t.px[0], 0.05, t.pz[0]]} rotation={[-Math.PI / 2, 0, h0 + Math.PI / 2]}>
        <planeGeometry args={[t.def.width + 1.8, 2.2]} />
        <meshStandardMaterial map={checker} />
      </mesh>
      {/* cổng xuất phát */}
      <group position={[t.px[0], 0, t.pz[0]]} rotation-y={-h0}>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[0, 4, sd * (t.half + 2.2)]} castShadow>
            <cylinderGeometry args={[0.35, 0.35, 8, 10]} />
            <meshStandardMaterial color="#e63946" />
          </mesh>
        ))}
        <mesh position={[0, 8, 0]} castShadow>
          <boxGeometry args={[0.8, 1.6, t.def.width + 5.2]} />
          <meshStandardMaterial color="#1d3557" />
        </mesh>
      </group>
    </group>
  );
}

function Walls({ world }: { world: RaceWorld }) {
  const t = world.track;
  const blocks = useMemo(() => wallBlocks(t), [t]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const ca = new THREE.Color(t.def.theme.curbA);
    const cb = new THREE.Color("#fdf0d5");
    blocks.forEach((b, i) => {
      o.position.set(b.x, 0.55, b.z);
      o.rotation.set(0, b.rot, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, b.c ? ca : cb);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [blocks, t]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, blocks.length]} castShadow receiveShadow>
      <boxGeometry args={[2.3, 1.1, 1.1]} />
      <meshStandardMaterial roughness={0.5} />
    </instancedMesh>
  );
}

// ---------------------------------------------------------------- đồ vật khổng lồ
function Prop({ kind }: { kind: PropKind }) {
  switch (kind) {
    case "book":
      return (
        <group>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[i * 0.6, 1.2 + i * 2.4, i * 0.4]} rotation-y={i * 0.25} castShadow receiveShadow>
              <boxGeometry args={[11, 2.3, 15]} />
              <meshStandardMaterial color={["#e76f51", "#2a9d8f", "#264653"][i]} />
            </mesh>
          ))}
          <mesh position={[1.2, 7.3, 0.8]} rotation-y={0.5} castShadow>
            <boxGeometry args={[10.4, 0.6, 14.4]} />
            <meshStandardMaterial color="#fefae0" />
          </mesh>
        </group>
      );
    case "pencil":
      return (
        <group rotation-z={Math.PI / 2} position={[0, 0.9, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.9, 0.9, 15, 6]} />
            <meshStandardMaterial color="#ffb703" />
          </mesh>
          <mesh position={[0, 8.6, 0]} castShadow>
            <coneGeometry args={[0.9, 2.4, 6]} />
            <meshStandardMaterial color="#f4d6a0" />
          </mesh>
          <mesh position={[0, -8.1, 0]} castShadow>
            <cylinderGeometry args={[0.92, 0.92, 1.4, 12]} />
            <meshStandardMaterial color="#ff8fab" />
          </mesh>
        </group>
      );
    case "mug":
      return (
        <group>
          <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[3.4, 3, 7.2, 24, 1, true]} />
            <meshStandardMaterial color="#f1faee" side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 6, 0]} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[3.2, 24]} />
            <meshStandardMaterial color="#6f4518" />
          </mesh>
          <mesh position={[3.8, 3.8, 0]} castShadow>
            <torusGeometry args={[1.5, 0.45, 8, 16]} />
            <meshStandardMaterial color="#f1faee" />
          </mesh>
        </group>
      );
    case "eraser":
      return (
        <mesh position={[0, 1.1, 0]} castShadow>
          <boxGeometry args={[5, 2.2, 3]} />
          <meshStandardMaterial color="#ff8fab" />
        </mesh>
      );
    case "ruler":
      return (
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <boxGeometry args={[22, 0.5, 3.4]} />
          <meshStandardMaterial color="#8ecae6" transparent opacity={0.85} />
        </mesh>
      );
    case "lamp":
      return (
        <group>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[4, 4.5, 1, 24]} />
            <meshStandardMaterial color="#343a40" />
          </mesh>
          <mesh position={[0, 9, 0]} castShadow>
            <cylinderGeometry args={[0.5, 0.5, 17, 10]} />
            <meshStandardMaterial color="#adb5bd" />
          </mesh>
          <mesh position={[0, 18, 0]} castShadow>
            <coneGeometry args={[5, 5, 24, 1, true]} />
            <meshStandardMaterial color="#ffd166" side={THREE.DoubleSide} />
          </mesh>
        </group>
      );
    case "sofa":
      return (
        <group>
          <mesh position={[0, 3, 0]} castShadow receiveShadow>
            <boxGeometry args={[26, 6, 11]} />
            <meshStandardMaterial color="#2a6f73" />
          </mesh>
          <mesh position={[0, 9, -4]} castShadow>
            <boxGeometry args={[26, 8, 3]} />
            <meshStandardMaterial color="#2f8187" />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 12, 7, 0]} castShadow>
              <boxGeometry args={[3, 6, 11]} />
              <meshStandardMaterial color="#2f8187" />
            </mesh>
          ))}
        </group>
      );
    case "cushion":
      return (
        <mesh position={[0, 2, 0]} scale={[1, 0.45, 1]} castShadow>
          <sphereGeometry args={[5, 20, 14]} />
          <meshStandardMaterial color="#ffb703" />
        </mesh>
      );
    case "plant":
      return (
        <group>
          <mesh position={[0, 2.5, 0]} castShadow>
            <cylinderGeometry args={[3.2, 2.4, 5, 16]} />
            <meshStandardMaterial color="#bc6c25" />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[Math.cos(i * 1.3) * 1.5, 8 + (i % 2) * 2, Math.sin(i * 1.3) * 1.5]} rotation={[Math.cos(i) * 0.5, i, Math.sin(i) * 0.5]} castShadow>
              <sphereGeometry args={[2.6, 10, 8]} />
              <meshStandardMaterial color={i % 2 ? "#2d6a4f" : "#40916c"} />
            </mesh>
          ))}
        </group>
      );
    case "blocks":
      return (
        <group>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} position={[(i % 2) * 3 - 1.5, 1.5 + Math.floor(i / 2) * 3, 0]} rotation-y={i * 0.3} castShadow>
              <boxGeometry args={[2.8, 2.8, 2.8]} />
              <meshStandardMaterial color={["#e63946", "#ffb703", "#219ebc", "#8ac926"][i]} />
            </mesh>
          ))}
        </group>
      );
    case "remote":
      return (
        <group position={[0, 0.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[3, 1.2, 9]} />
            <meshStandardMaterial color="#212529" />
          </mesh>
          {[-2, 0, 2].map((z) => (
            <mesh key={z} position={[0, 0.7, z]}>
              <cylinderGeometry args={[0.45, 0.45, 0.3, 12]} />
              <meshStandardMaterial color={z ? "#adb5bd" : "#e63946"} />
            </mesh>
          ))}
        </group>
      );
    case "pot":
      return (
        <group>
          <mesh position={[0, 4, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[6, 5.6, 8, 28]} />
            <meshStandardMaterial color="#adb5bd" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 8.6, 0]} castShadow>
            <cylinderGeometry args={[6.2, 6.2, 0.6, 28]} />
            <meshStandardMaterial color="#6c757d" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 9.4, 0]}>
            <sphereGeometry args={[0.8, 12, 10]} />
            <meshStandardMaterial color="#212529" />
          </mesh>
        </group>
      );
    case "chopsticks":
      return (
        <group position={[0, 0.5, 0]}>
          {[-0.8, 0.8].map((z) => (
            <mesh key={z} position={[0, 0, z]} rotation-z={Math.PI / 2} castShadow>
              <cylinderGeometry args={[0.35, 0.5, 18, 8]} />
              <meshStandardMaterial color="#b5835a" />
            </mesh>
          ))}
        </group>
      );
    case "bottle":
      return (
        <group>
          <mesh position={[0, 5, 0]} castShadow>
            <cylinderGeometry args={[2.2, 2.2, 10, 18]} />
            <meshStandardMaterial color="#9c6644" transparent opacity={0.9} />
          </mesh>
          <mesh position={[0, 11.3, 0]} castShadow>
            <cylinderGeometry args={[0.8, 2.2, 2.6, 18]} />
            <meshStandardMaterial color="#9c6644" transparent opacity={0.9} />
          </mesh>
          <mesh position={[0, 13.2, 0]}>
            <cylinderGeometry args={[0.85, 0.85, 1.2, 12]} />
            <meshStandardMaterial color="#d00000" />
          </mesh>
          <mesh position={[0, 5, 2.21]}>
            <planeGeometry args={[3, 4]} />
            <meshStandardMaterial color="#ffd166" />
          </mesh>
        </group>
      );
    case "bowl":
      return (
        <mesh position={[0, 2.2, 0]} rotation-x={Math.PI} castShadow>
          <sphereGeometry args={[4.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#e9f5f9" side={THREE.DoubleSide} />
        </mesh>
      );
    case "cuttingboard":
      return (
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[18, 1, 11]} />
          <meshStandardMaterial color="#dda15e" />
        </mesh>
      );
  }
}

function Props({ world }: { world: RaceWorld }) {
  const t = world.track;
  const { spots } = useMemo(() => propSpots(t, t.def.theme.props, t.def.id.length * 131 + 7), [t]);
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, 0, s.z]} rotation-y={s.rot} scale={s.scale}>
          <Prop kind={s.kind} />
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- đề-pa tăng tốc
/** Hình mũi tên chữ V nằm phẳng, chĩa theo trục +x (chiều chạy) */
function chevronShape(w: number, len: number, thick: number) {
  const sh = new THREE.Shape();
  sh.moveTo(-len / 2, w / 2);
  sh.lineTo(len / 2 - thick, 0);
  sh.lineTo(-len / 2, -w / 2);
  sh.lineTo(-len / 2 + thick, -w / 2);
  sh.lineTo(len / 2, 0);
  sh.lineTo(-len / 2 + thick, w / 2);
  sh.closePath();
  return sh;
}

function BoostPads({ world }: { world: RaceWorld }) {
  const t = world.track;
  const CHEV = 3;
  const geo = useMemo(() => new THREE.ShapeGeometry(chevronShape(KART.padWidth * 0.8, 1.3, 0.45)), []);
  const base = useMemo(() => new THREE.PlaneGeometry(KART.padLen, KART.padWidth), []);
  const mats = useMemo(
    () => Array.from({ length: CHEV }, () => new THREE.MeshBasicMaterial({ color: "#ffd166", transparent: true, opacity: 0.9, depthWrite: false })),
    [],
  );
  useEffect(
    () => () => {
      geo.dispose();
      base.dispose();
      mats.forEach((m) => m.dispose());
    },
    [geo, base, mats],
  );
  // mũi tên sáng lần lượt chạy về phía trước
  useFrame(() => {
    const time = world.race.time;
    mats.forEach((m, i) => {
      const ph = (time * 3 - i / CHEV) % 1;
      m.opacity = 0.35 + 0.65 * Math.max(0, Math.sin((ph < 0 ? ph + 1 : ph) * Math.PI));
    });
  });
  const pads = useMemo(
    () =>
      t.pads.map((p) => {
        const i = (p.i + Math.round(KART.padLen / 2 / (t.length / t.n))) % t.n;
        const nx = -t.tz[i];
        const nz = t.tx[i];
        return { x: t.px[i] + nx * p.lat, z: t.pz[i] + nz * p.lat, h: Math.atan2(t.tz[i], t.tx[i]) };
      }),
    [t],
  );
  return (
    <group>
      {pads.map((p, k) => (
        <group key={k} position={[p.x, 0.05, p.z]} rotation-y={-p.h}>
          <mesh geometry={base} rotation-x={-Math.PI / 2} receiveShadow>
            <meshStandardMaterial color="#ff6b35" emissive="#ff6b35" emissiveIntensity={0.35} roughness={0.4} />
          </mesh>
          {mats.map((m, i) => (
            <mesh key={i} geometry={geo} material={m} rotation-x={-Math.PI / 2} position={[(i - (CHEV - 1) / 2) * 1.45, 0.01, 0]} />
          ))}
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- hộp quà & vật cản
function ItemBoxes({ world }: { world: RaceWorld }) {
  const t = world.track;
  const tex = useMemo(() => questionTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, dt) => {
    const r = world.race;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const ready = r.boxReady[i] <= r.time;
      m.visible = ready && r.items;
      m.rotation.y += dt * 1.6;
      m.rotation.x = Math.sin(r.time * 2 + i) * 0.3;
      m.position.y = 1.4 + Math.sin(r.time * 3 + i) * 0.25;
    });
  });
  return (
    <group>
      {t.boxes.map((b, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} position={[b.x, 1.4, b.z]} castShadow>
          <boxGeometry args={[1.5, 1.5, 1.5]} />
          <meshStandardMaterial map={tex} emissive="#ffffff" emissiveIntensity={0.15} transparent opacity={0.92} />
        </mesh>
      ))}
    </group>
  );
}

const HZ_POOL = 24;
function Hazards({ world }: { world: RaceWorld }) {
  const oil = useRef<(THREE.Mesh | null)[]>([]);
  const ball = useRef<(THREE.Mesh | null)[]>([]);
  const tops = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const live = world.race.hazards.filter((h) => !h.dead);
    let io = 0;
    let ib = 0;
    let it = 0;
    for (const h of live) {
      if (h.kind === "oil" && io < HZ_POOL) {
        const m = oil.current[io++];
        if (m) {
          m.visible = true;
          m.position.set(h.x, 0.06, h.z);
        }
      } else if (h.kind === "homing" && it < HZ_POOL) {
        const g = tops.current[it++];
        if (g) {
          g.visible = true;
          const time = world.race.time;
          g.position.set(h.x, 0.75 + Math.sin(time * 9) * 0.08, h.z);
          g.rotation.y = time * 22;
          g.rotation.z = Math.sin(time * 5) * 0.12;
        }
      } else if (h.kind === "balloon" && ib < HZ_POOL) {
        const m = ball.current[ib++];
        if (m) {
          m.visible = true;
          m.position.set(h.x, 1.1 + Math.sin(world.race.time * 12) * 0.15, h.z);
        }
      }
    }
    for (let i = io; i < HZ_POOL; i++) if (oil.current[i]) oil.current[i]!.visible = false;
    for (let i = ib; i < HZ_POOL; i++) if (ball.current[i]) ball.current[i]!.visible = false;
    for (let i = it; i < HZ_POOL; i++) if (tops.current[i]) tops.current[i]!.visible = false;
  });
  return (
    <group>
      {Array.from({ length: HZ_POOL }, (_, i) => (
        <mesh key={`o${i}`} ref={(m) => void (oil.current[i] = m)} rotation-x={-Math.PI / 2} visible={false}>
          <circleGeometry args={[1.9, 20]} />
          <meshStandardMaterial color="#1b1b1f" roughness={0.1} metalness={0.4} />
        </mesh>
      ))}
      {Array.from({ length: HZ_POOL }, (_, i) => (
        <mesh key={`b${i}`} ref={(m) => void (ball.current[i] = m)} visible={false} castShadow>
          <sphereGeometry args={[0.9, 16, 12]} />
          <meshStandardMaterial color="#4cc9f0" transparent opacity={0.85} roughness={0.1} />
        </mesh>
      ))}
      {/* con quay đồ chơi: thân nón sọc, núm trên, mũi nhọn dưới */}
      {Array.from({ length: HZ_POOL }, (_, i) => (
        <group key={`t${i}`} ref={(g) => void (tops.current[i] = g)} visible={false}>
          <mesh castShadow position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.95, 0.2, 0.9, 16]} />
            <meshStandardMaterial color="#e63995" roughness={0.35} metalness={0.1} />
          </mesh>
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.98, 0.98, 0.12, 16]} />
            <meshStandardMaterial color="#ffd166" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.45, 8]} />
            <meshStandardMaterial color="#3a86ff" />
          </mesh>
          <mesh position={[0, -0.45, 0]} rotation-x={Math.PI}>
            <coneGeometry args={[0.2, 0.4, 8]} />
            <meshStandardMaterial color="#adb5bd" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- xe
/** Xe tải đồ chơi Kenney (CC0): 4 màu ứng với 4 ô xuất phát */
export const TRUCKS = ["red", "purple", "green", "yellow"].map((c) => `/games/duaxe/models/vehicle-truck-${c}.glb`);
TRUCKS.forEach((u) => useGLTF.preload(u));

interface TruckParts {
  root: THREE.Object3D;
  wheels: THREE.Object3D[];
  front: THREE.Object3D[];
}

/** Nhân bản mẫu xe, bật đổ bóng, lấy các bánh xe theo tên node */
function cloneTruck(scene: THREE.Object3D): TruckParts {
  const root = scene.clone(true);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  const wheels = ["wheel-front-left", "wheel-front-right", "wheel-back-left", "wheel-back-right"].map((n) => root.getObjectByName(n)).filter((x): x is THREE.Object3D => !!x);
  return { root, wheels, front: wheels.filter((w) => w.name.startsWith("wheel-front")) };
}

/** quay bánh xe theo quãng đường, bẻ lái bánh trước */
function spinWheels(p: TruckParts, roll: number, steer: number) {
  for (const w of p.wheels) w.rotation.x = roll;
  for (const w of p.front) w.rotation.y = steer;
}

function KartModel({ world, id, colorIdx, name, me }: { world: RaceWorld; id: string; colorIdx: number; name: string; me: boolean }) {
  const { scene } = useGLTF(TRUCKS[colorIdx % TRUCKS.length]);
  const parts = useMemo(() => cloneTruck(scene), [scene]);
  const color = KART_COLORS[colorIdx % KART_COLORS.length];
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Mesh>(null);
  const shield = useRef<THREE.Mesh>(null);
  const sparks = useRef<(THREE.Mesh | null)[]>([]);
  const sparkMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#4cc9f0" }), []);
  const anim = useRef({ spin: 0, roll: 0, lastH: 0, steer: 0, hop: 0, lastDrift: 0 as number });
  useEffect(() => () => sparkMat.dispose(), [sparkMat]);
  useFrame((_, dt) => {
    const k: Kart | undefined = world.race.karts.find((x) => x.id === id);
    if (!k || !root.current || !body.current) return;
    const st = anim.current;
    root.current.position.set(k.x, 0, k.z);
    root.current.rotation.y = -k.heading;
    st.spin = k.spinT > 0 ? st.spin + dt * 14 : 0;
    body.current.rotation.y = -k.slip * 1.1 + st.spin;
    // nhảy nhẹ lúc bắt đầu drift
    if (k.drift !== 0 && st.lastDrift === 0) st.hop = 1;
    st.lastDrift = k.drift;
    st.hop = Math.max(0, st.hop - dt / 0.28);
    const hopY = Math.sin(st.hop * Math.PI) * 0.45;
    body.current.position.y = hopY + (k.boostT > 0 ? Math.sin(world.race.time * 40) * 0.03 : 0);
    // góc lái hiển thị: theo tốc độ đổi hướng
    let dh = k.heading - st.lastH;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    st.lastH = k.heading;
    const want = dt > 0 ? Math.max(-0.5, Math.min(0.5, (-dh / dt) * 0.25)) : 0;
    st.steer += (want - st.steer) * Math.min(1, dt * 10);
    st.roll += (k.speed * dt) / 0.3;
    spinWheels(parts, st.roll, st.steer);
    if (flame.current) {
      flame.current.visible = k.boostT > 0;
      flame.current.scale.setScalar(0.8 + Math.random() * 0.5);
    }
    if (shield.current) shield.current.visible = k.shieldT > 0;
    // tia lửa drift: xanh → cam → tím theo cấp, cấp càng cao tia càng nhiều / to
    const sv = k.drift !== 0 && st.hop === 0;
    const tier = driftTier(k.driftCharge);
    sparkMat.color.set(DRIFT_COLORS[tier]);
    sparks.current.forEach((s, i) => {
      if (!s) return;
      const show = sv && (i < 2 || i < 2 + tier * 2);
      s.visible = show;
      if (!show) return;
      const side = i % 2 ? 1 : -1;
      s.position.set(-1.15 - Math.random() * 0.4 * tier, 0.1 + Math.random() * 0.25, side * 0.6 + (Math.random() - 0.5) * 0.35);
      s.scale.setScalar(1 + tier * 0.25 + Math.random() * 0.3);
    });
  });
  return (
    <group ref={root}>
      <group ref={body}>
        {/* mẫu xe hướng trục +z: xoay để đầu xe theo trục +x của mô phỏng */}
        <primitive object={parts.root} rotation-y={Math.PI / 2} scale={0.85} />
        {/* lửa tăng tốc */}
        <mesh ref={flame} position={[-1.35, 0.55, 0]} rotation-z={Math.PI / 2} visible={false}>
          <coneGeometry args={[0.3, 1.1, 10]} />
          <meshBasicMaterial color="#ff9f1c" transparent opacity={0.9} />
        </mesh>
        {/* tia lửa drift */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <mesh key={i} ref={(m) => void (sparks.current[i] = m)} material={sparkMat} visible={false}>
            <sphereGeometry args={[0.13, 6, 6]} />
          </mesh>
        ))}
      </group>
      {/* khiên bong bóng */}
      <mesh ref={shield} position={[0, 0.8, 0]} visible={false}>
        <sphereGeometry args={[1.8, 20, 16]} />
        <meshStandardMaterial color="#a5f3fc" transparent opacity={0.28} emissive="#67e8f9" emissiveIntensity={0.3} />
      </mesh>
      {!me && <NameTag name={name} color={color} />}
    </group>
  );
}

// ---------------------------------------------------------------- khói (sprite Kenney, CC0)
const SMOKE_MAX = 90;
interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  tint: number;
}

/** sinh khói sau xe: drift, tăng tốc, chạy ra lề gồ ghề */
function emitSmoke(world: RaceWorld, puffs: Puff[], dt: number, acc: { t: number }) {
  acc.t += dt;
  if (acc.t < 0.035) return;
  acc.t = 0;
  for (const k of world.race.karts) {
    const off = Math.abs(k.lat) > world.track.half && Math.abs(k.speed) > 6;
    const drift = k.drift !== 0;
    const boost = k.boostT > 0;
    if (!(off || drift || boost) || puffs.length >= SMOKE_MAX) continue;
    const fx = Math.cos(k.heading);
    const fz = Math.sin(k.heading);
    for (const side of drift ? [-1, 1] : [0]) {
      puffs.push({
        x: k.x - fx * 1.2 - fz * side * 0.6,
        y: 0.3,
        z: k.z - fz * 1.2 + fx * side * 0.6,
        vx: -fx * 1.5 + (Math.random() - 0.5),
        vy: 0.8 + Math.random() * 0.6,
        vz: -fz * 1.5 + (Math.random() - 0.5),
        age: 0,
        life: 0.7 + Math.random() * 0.4,
        size: boost ? 1.1 : 0.8,
        tint: off ? 1 : boost ? 2 : 0,
      });
    }
  }
}

function Smoke({ world }: { world: RaceWorld }) {
  const tex = useTexture("/games/duaxe/tex/smoke.png");
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const state = useRef({ puffs: [] as Puff[], acc: { t: 0 } });
  const colors = useMemo(() => [new THREE.Color("#f1f1f1"), new THREE.Color("#b08968"), new THREE.Color("#ffb38a")], []);
  useFrame((_, dt) => {
    const st = state.current;
    emitSmoke(world, st.puffs, dt, st.acc);
    st.puffs = st.puffs.filter((p) => (p.age += dt) < p.life);
    refs.current.forEach((s, i) => {
      if (!s) return;
      const p = st.puffs[i];
      s.visible = !!p;
      if (!p) return;
      const f = p.age / p.life;
      s.position.set(p.x + p.vx * p.age, p.y + p.vy * p.age, p.z + p.vz * p.age);
      s.scale.setScalar(p.size * (0.6 + f * 1.8));
      const m = s.material as THREE.SpriteMaterial;
      m.opacity = 0.55 * (1 - f);
      m.color.copy(colors[p.tint]);
    });
  });
  return (
    <group>
      {Array.from({ length: SMOKE_MAX }, (_, i) => (
        <sprite key={i} ref={(s) => void (refs.current[i] = s)} visible={false}>
          <spriteMaterial alphaMap={tex} color="#ffffff" transparent depthWrite={false} opacity={0.5} />
        </sprite>
      ))}
    </group>
  );
}

/** Nhãn tên trên đầu xe: sprite vẽ bằng canvas (nhẹ, luôn quay về camera) */
function NameTag({ name, color }: { name: string; color: string }) {
  const tex = useMemo(() => {
    const cv = document.createElement("canvas");
    const g = cv.getContext("2d")!;
    const font = "800 40px system-ui, sans-serif";
    g.font = font;
    const w = Math.ceil(g.measureText(name).width) + 48;
    cv.width = w;
    cv.height = 64;
    g.font = font;
    g.fillStyle = "rgba(0,0,0,.6)";
    g.beginPath();
    g.roundRect(3, 3, w - 6, 58, 29);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = color;
    g.stroke();
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(name, w / 2, 34);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return { t, aspect: w / 64 };
  }, [name, color]);
  useEffect(() => () => tex.t.dispose(), [tex]);
  return (
    <sprite position={[0, 2.4, 0]} scale={[0.32 * tex.aspect, 0.32, 1]}>
      <spriteMaterial map={tex.t} depthWrite={false} transparent />
    </sprite>
  );
}

// ---------------------------------------------------------------- camera
function ChaseCamera({ world }: { world: RaceWorld }) {
  const pos = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());
  const init = useRef(false);
  useFrame((state, dt) => {
    const camera = state.camera;
    const k = world.me() ?? world.standings()[0];
    if (!k) return;
    const fx = Math.cos(k.heading);
    const fz = Math.sin(k.heading);
    const back = 7.5 + Math.max(0, k.speed) * 0.06;
    const want = new THREE.Vector3(k.x - fx * back, 3.6, k.z - fz * back);
    const at = new THREE.Vector3(k.x + fx * 4, 1.1, k.z + fz * 4);
    // đếm ngược: camera lượn từ trên cao xuống sau xe
    const clock = world.clock();
    if (clock < 0) {
      const f = Math.min(1, Math.max(0, (clock + 3.5) / 3.5));
      want.lerp(new THREE.Vector3(k.x - fx * 26 + fz * 14, 22, k.z - fz * 26 - fx * 14), 1 - f);
    }
    if (!init.current) {
      pos.current.copy(want);
      look.current.copy(at);
      init.current = true;
    }
    const a = 1 - Math.exp(-dt * 6);
    pos.current.lerp(want, a);
    look.current.lerp(at, 1 - Math.exp(-dt * 10));
    camera.position.copy(pos.current);
    camera.lookAt(look.current);
    const pc = camera as THREE.PerspectiveCamera;
    const fov = 62 + (k.boostT > 0 ? 10 : 0) + Math.max(0, k.speed - KART.maxSpeed * 0.6) * 0.25;
    pc.fov += (fov - pc.fov) * Math.min(1, dt * 4);
    pc.updateProjectionMatrix();
  });
  return null;
}
