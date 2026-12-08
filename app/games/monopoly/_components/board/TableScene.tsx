"use client";

import { memo, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import MergeStatic from "./MergeStatic";

/**
 * BÀN CỜ ĐẶT TRÊN BÀN GỖ TRONG PHÒNG ĐÈN NẾN:
 * mặt bàn gỗ (vân vẽ bằng canvas, lặp lại), lớp tối dần ở mép (ánh đèn chỉ rọi giữa bàn),
 * đèn phòng ấm, vài đạo cụ quanh bàn (nến, lọ mực + bút lông, chồng xu, chồng sách, đồng hồ).
 * Toàn bộ dựng từ khối cơ bản của Three.js, không tải thêm tệp nào.
 *
 * Hiệu năng: điện thoại không có đèn điểm (ánh nến chỉ là vật liệu tự phát sáng),
 * máy tính có thêm 1 đèn điểm ánh nến lung linh.
 */

/** Mặt bàn nằm ngay dưới đế bàn cờ */
const TABLE_Y = -0.9;
const TABLE_SIZE = 140;

let woodTex: THREE.CanvasTexture | null = null;
let vignetteTex: THREE.CanvasTexture | null = null;

/** Vân gỗ óc chó: các tấm ván dọc, vân lượn, mắt gỗ (vẽ 1 lần, dùng chung) */
function getWoodTexture() {
  if (woodTex) return woodTex;
  const S = 512;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  const PLANKS = 4;
  const pw = S / PLANKS;
  for (let p = 0; p < PLANKS; p++) {
    const tone = [0, 10, -8, 5][p];
    g.fillStyle = `rgb(${110 + tone},${66 + tone * 0.6},${34 + tone * 0.3})`;
    g.fillRect(p * pw, 0, pw, S);
    // vân gỗ: nhiều đường lượn mảnh
    for (let i = 0; i < 26; i++) {
      const x0 = p * pw + Math.random() * pw;
      const a = 2 + Math.random() * 5;
      const f = 0.01 + Math.random() * 0.02;
      g.strokeStyle = `rgba(${Math.random() > 0.5 ? "50,25,8" : "160,105,60"},${0.08 + Math.random() * 0.14})`;
      g.lineWidth = 0.6 + Math.random() * 1.6;
      g.beginPath();
      for (let y = 0; y <= S; y += 8) {
        const x = x0 + Math.sin(y * f + i) * a;
        if (y === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    // mắt gỗ
    if (p % 2 === 0) {
      const kx = p * pw + pw * (0.3 + Math.random() * 0.4);
      const ky = Math.random() * S;
      for (let r = 10; r > 2; r -= 2.5) {
        g.strokeStyle = `rgba(45,22,8,${0.12 + (10 - r) * 0.03})`;
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(kx, ky, r * 0.7, r * 1.6, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // khe giữa hai tấm ván
    g.fillStyle = "rgba(25,12,4,0.65)";
    g.fillRect(p * pw, 0, 2, S);
  }
  woodTex = new THREE.CanvasTexture(c);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.repeat.set(TABLE_SIZE / 14, TABLE_SIZE / 14);
  woodTex.anisotropy = 4;
  return woodTex;
}

/** Quầng tối dần từ giữa ra mép (ánh đèn bàn) */
function getVignetteTexture() {
  if (vignetteTex) return vignetteTex;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(
    S / 2,
    S / 2,
    S * 0.12,
    S / 2,
    S / 2,
    S * 0.5,
  );
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(0.55, "rgba(10,5,2,0.35)");
  grad.addColorStop(1, "rgba(10,5,2,0.95)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  vignetteTex = new THREE.CanvasTexture(c);
  vignetteTex.colorSpace = THREE.SRGBColorSpace;
  return vignetteTex;
}

function WoodTable() {
  const wood = useMemo(() => getWoodTexture(), []);
  const vig = useMemo(() => getVignetteTexture(), []);
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, Math.PI / 4]}
        position={[0, TABLE_Y, 0]}
        receiveShadow
      >
        <planeGeometry args={[TABLE_SIZE, TABLE_SIZE]} />
        <meshStandardMaterial map={wood} roughness={0.62} metalness={0.05} />
      </mesh>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TABLE_Y + 0.02, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[110, 110]} />
        <meshBasicMaterial map={vig} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- đạo cụ

const BRASS = "#c9a24a";
const WAX = "#f1e6c8";

/** Cây nến trên đĩa đồng; ngọn lửa tự phát sáng, lung linh khi cảnh được vẽ */
function Candle({
  position,
  height = 2.2,
}: {
  position: [number, number, number];
  height?: number;
}) {
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const f = flame.current;
    if (!f) return;
    const t = clock.elapsedTime;
    const s = 1 + Math.sin(t * 13) * 0.06 + Math.sin(t * 7.3) * 0.05;
    f.scale.set(1, s, 1);
    f.rotation.z = Math.sin(t * 5.1) * 0.08;
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.06, 0]} castShadow>
        <cylinderGeometry args={[0.9, 1.05, 0.12, 20]} />
        <meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.12 + height / 2, 0]} castShadow>
        <cylinderGeometry args={[0.34, 0.36, height, 16]} />
        <meshStandardMaterial color={WAX} roughness={0.8} />
      </mesh>
      {/* sáp chảy */}
      <mesh position={[0.28, 0.12 + height * 0.8, 0.1]}>
        <sphereGeometry args={[0.09, 8, 6]} />
        <meshStandardMaterial color={WAX} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.2 + height, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.18, 4]} />
        <meshBasicMaterial color="#2b2118" />
      </mesh>
      <mesh
        ref={flame}
        position={[0, 0.48 + height, 0]}
        userData={{ dynamic: true }}
      >
        <coneGeometry args={[0.13, 0.5, 10]} />
        <meshBasicMaterial color="#ffd27a" />
      </mesh>
      <mesh position={[0, 0.42 + height, 0]}>
        <sphereGeometry args={[0.32, 10, 8]} />
        <meshBasicMaterial
          color="#ffb347"
          transparent
          opacity={0.22}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Lọ mực + bút lông ngỗng */
function InkWell({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.55, 0.7, 0.9, 16]} />
        <meshStandardMaterial
          color="#1d2430"
          roughness={0.15}
          metalness={0.2}
        />
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <cylinderGeometry args={[0.32, 0.32, 0.16, 12]} />
        <meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.35} />
      </mesh>
      <group position={[0.1, 1.0, 0]} rotation={[0.2, 0, -0.45]}>
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.03, 0.04, 2.6, 6]} />
          <meshStandardMaterial color="#efe6d2" roughness={0.7} />
        </mesh>
        <mesh position={[0.12, 1.7, 0]} scale={[0.22, 1, 0.04]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color="#f6f0e2" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

/** Chồng xu đồng (n đồng, lệch nhẹ) */
function CoinStack({
  position,
  n = 6,
  seed = 0,
}: {
  position: [number, number, number];
  n?: number;
  seed?: number;
}) {
  return (
    <group position={position}>
      {Array.from({ length: n }, (_, i) => (
        <mesh
          key={i}
          position={[
            Math.sin(i * 2.1 + seed) * 0.06,
            0.07 + i * 0.13,
            Math.cos(i * 1.7 + seed) * 0.06,
          ]}
          castShadow
        >
          <cylinderGeometry args={[0.55, 0.55, 0.12, 18]} />
          <meshStandardMaterial
            color={i % 3 === 2 ? "#b8873a" : "#d6ac4e"}
            metalness={0.75}
            roughness={0.3}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Chồng sách bìa da */
function Books({
  position,
  rotation = 0,
}: {
  position: [number, number, number];
  rotation?: number;
}) {
  const books: [number, number, string, number][] = [
    [4.2, 0.55, "#5a2a1e", 0],
    [3.8, 0.5, "#2f4a3a", 0.12],
    [3.5, 0.45, "#6b4a1e", -0.08],
  ];
  let y = 0;
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {books.map(([len, h, col, rot], i) => {
        const yy = y + h / 2;
        y += h;
        return (
          <group key={i} position={[0, yy, 0]} rotation={[0, rot, 0]}>
            <mesh castShadow>
              <boxGeometry args={[len, h, 2.6]} />
              <meshStandardMaterial color={col} roughness={0.75} />
            </mesh>
            {/* mép giấy */}
            <mesh position={[0, 0, 1.31]}>
              <boxGeometry args={[len - 0.2, h - 0.12, 0.02]} />
              <meshStandardMaterial color="#efe2c2" roughness={0.9} />
            </mesh>
            {/* đường chỉ vàng gáy sách */}
            <mesh position={[len / 2 + 0.005, 0, 0]}>
              <boxGeometry args={[0.02, h * 0.5, 2.62]} />
              <meshStandardMaterial
                color={BRASS}
                metalness={0.6}
                roughness={0.4}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Đồng hồ quả quýt mở nắp */
function PocketWatch({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation={[0, 0.6, 0]}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.9, 0.9, 0.22, 24]} />
        <meshStandardMaterial color={BRASS} metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.235, 0]}>
        <cylinderGeometry args={[0.78, 0.78, 0.02, 24]} />
        <meshStandardMaterial color="#f6efdc" roughness={0.6} />
      </mesh>
      <mesh position={[0.18, 0.25, 0]} rotation={[0, 0, 0]}>
        <boxGeometry args={[0.45, 0.02, 0.04]} />
        <meshBasicMaterial color="#2b2118" />
      </mesh>
      <mesh position={[0, 0.25, -0.24]}>
        <boxGeometry args={[0.04, 0.02, 0.55]} />
        <meshBasicMaterial color="#2b2118" />
      </mesh>
      <mesh position={[0, 0.12, 1.0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.16, 0.05, 6, 12]} />
        <meshStandardMaterial color={BRASS} metalness={0.8} roughness={0.25} />
      </mesh>
    </group>
  );
}

/** Hai con xúc xắc ngà để ngoài bàn (trang trí) */
function SpareDice({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[
        [0, 0.42, 0, 0.3],
        [1.1, 0.42, 0.5, 1.1],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, r, 0]} castShadow>
          <boxGeometry args={[0.84, 0.84, 0.84]} />
          <meshStandardMaterial color="#f3ead6" roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Toạ độ trên mặt bàn theo hướng nhìn từ góc BẮT ĐẦU (camera xoay 45°):
 * `k` dọc trục trái – phải màn hình ≈ (1, -1)/√2, `depth` dọc trục xa – gần ≈ (-1, -1)/√2.
 */
const lr = (k: number, depth = 0, up = 0): [number, number, number] => [
  (k - depth) * 0.7071,
  TABLE_Y + up,
  (-k - depth) * 0.7071,
];

/** Đạo cụ đặt quanh bàn cờ */
function TableProps() {
  return (
    <group>
      <Candle position={lr(-22, 6)} height={2.6} />
      <Candle position={lr(23, 8)} height={1.9} />
      <InkWell position={lr(-21, -4)} />
      <CoinStack position={lr(20, -3)} n={7} />
      <CoinStack position={lr(21.6, -1.6)} n={4} seed={2} />
      <Books position={lr(-19.5, 13)} rotation={0.9} />
      <PocketWatch position={lr(19, 2)} />
      <SpareDice position={lr(-18.5, -10)} />
    </group>
  );
}

/** Ánh nến lung linh (đèn điểm ấm) — chỉ dùng trên máy tính */
function CandleGlow({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const l = ref.current;
    if (!l) return;
    const t = clock.elapsedTime;
    l.intensity = 90 + Math.sin(t * 11) * 10 + Math.sin(t * 6.7) * 8;
  });
  return (
    <pointLight
      ref={ref}
      position={position}
      color="#ffb060"
      distance={34}
      decay={2}
      intensity={90}
    />
  );
}

/**
 * Bàn gỗ + đèn phòng + đạo cụ. Đặt trong <Canvas> thay cho nền / đèn cũ.
 * `rich` (máy tính): thêm đèn nến và bóng đổ.
 */
function TableScene({ rich }: { rich: boolean }) {
  const lamp: [number, number, number] = [8, 34, 14];
  return (
    <group>
      <color attach="background" args={["#120a05"]} />
      <hemisphereLight args={["#ffe9c4", "#3a2412", 0.75]} />
      <ambientLight intensity={0.35} color="#ffe2b8" />
      <directionalLight
        position={lamp}
        intensity={1.9}
        color="#ffe6c0"
        castShadow={rich}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0005}
      />
      {rich && <CandleGlow position={lr(-22, 6, 4.2)} />}
      {/* đồ vật đứng yên: gộp lại cho ít lệnh vẽ (ngọn nến tự chuyển động nên được giữ riêng) */}
      <MergeStatic>
        <WoodTable />
        <TableProps />
      </MergeStatic>
    </group>
  );
}

export default memo(TableScene);
