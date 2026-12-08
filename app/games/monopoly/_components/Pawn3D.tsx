"use client";

import {
  Component,
  Suspense,
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import MergeStatic from "./board/MergeStatic";

export type PawnType = "dragon" | "bunny" | "cat" | "lion";
/** "landing" = bước nhảy cuối của một lượt đi (hiển thị như "moving", nhưng báo trước cú đáp cuối) */
export type PawnState =
  "idle" | "moving" | "landing" | "flying" | "winner" | "loser";

interface Pawn3DProps {
  type: PawnType;
  state?: PawnState;
  /** Màu người chơi (thắt lưng, viền cổ) */
  color?: string;
  position?: [number, number, number];
  scale?: number;
  /** 1 = rõ; < 1 = mờ (quân không tới lượt) */
  fade?: number;
}

/**
 * BỐN SIÊU ANH HÙNG CHIBI (nhân vật tự thiết kế, không lấy từ thương hiệu nào):
 *  - dragon → GIÁP NGỌC: bộ giáp công nghệ xanh ngọc, mũ kín, kính ngắm phát sáng, lõi năng lượng
 *  - bunny  → HỒNG PHONG: ninja nhào lộn áo hồng, mặt nạ mắt kính trắng, dây buộc trắng bay
 *  - cat    → LÔI VƯƠNG: giáp tím, tóc bạc dựng, vòng vàng tia sét, áo choàng, gậy cầu sấm
 *  - lion   → KIM THUẪN: áo đỏ cam, mũ vàng mặt trời, khiên lục giác đồng gắn ngọc
 * Giữ nguyên mã loại quân (dragon/bunny/cat/lion) để không đổi dữ liệu phòng / ván đang lưu.
 */
interface Hero {
  name: string;
  suit: string;
  pants: string;
  trim: string;
  gloves: string;
  boots: string;
  skin: string;
  hair: string;
  glow: string;
  cape?: string;
  /** màu đội mặc định (khi không có màu người chơi, vd. xem trước) */
  team: string;
}

export const HEROES: Record<PawnType, Hero> = {
  dragon: {
    name: "Giáp Ngọc",
    suit: "#1fb5a3",
    pants: "#16877b",
    trim: "#dfe7ee",
    gloves: "#dfe7ee",
    boots: "#16877b",
    skin: "#1fb5a3",
    hair: "#1fb5a3",
    glow: "#8ff7ff",
    team: "#00c8e0",
  },
  bunny: {
    name: "Hồng Phong",
    suit: "#ff5fa2",
    pants: "#d9448a",
    trim: "#fff4f8",
    gloves: "#fff4f8",
    boots: "#fff4f8",
    skin: "#ffd9bf",
    hair: "#2b1b33",
    glow: "#ffffff",
    team: "#ff3d8b",
  },
  cat: {
    name: "Lôi Vương",
    suit: "#6a4fd8",
    pants: "#3d2e8f",
    trim: "#f2c14e",
    gloves: "#f2c14e",
    boots: "#3d2e8f",
    skin: "#ffe0c8",
    hair: "#eef1ff",
    glow: "#fff27a",
    cape: "#2a1f6b",
    team: "#a855f7",
  },
  lion: {
    name: "Kim Thuẫn",
    suit: "#e8572e",
    pants: "#8a2f1c",
    trim: "#ffcc4d",
    gloves: "#ffcc4d",
    boots: "#8a2f1c",
    skin: "#f6c9a0",
    hair: "#4a2c1a",
    glow: "#3fd0a0",
    cape: "#8a2f1c",
    team: "#e84a3c",
  },
};

// Số mặt chia của khối tròn: 16 là đủ mịn ở cỡ quân cờ trên màn hình
const SEG = 16;

/** đánh dấu nhóm tự chuyển động (MergeStatic gộp riêng) */
const DYN = { dynamic: true };

/** Vật liệu nhựa mềm bóng nhẹ */
function Toy({ color, rough = 0.5 }: { color: string; rough?: number }) {
  return <meshStandardMaterial color={color} roughness={rough} metalness={0} />;
}
/** Vật liệu tự phát sáng (không chịu đèn) */
function Glow({ color }: { color: string }) {
  return <meshBasicMaterial color={color} />;
}

const SIDES = [-1, 1] as const;

/** Nhân vật vẽ bằng code (dự phòng khi mô hình 3D đang tải / lỗi tải) */
function ProceduralPawn({
  type,
  state = "idle",
  color,
  position = [0, 0, 0],
  scale = 1,
  fade = 1,
}: Pawn3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const armLRef = useRef<THREE.Group>(null);
  const armRRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const legLRef = useRef<THREE.Group>(null);
  const legRRef = useRef<THREE.Group>(null);

  const h = HEROES[type];
  // màu người chơi: thắt lưng + viền (nhận ra quân của ai)
  const team = color ?? h.team;
  // Lệch pha ngẫu nhiên để các quân không chuyển động giống hệt nhau
  const seed = useMemo(
    () => ({ dragon: 0.3, bunny: 1.7, cat: 2.9, lion: 4.1 })[type],
    [type],
  );

  // ==========================================
  // HOẠT HỌA
  // ==========================================
  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime() + seed;

    g.rotation.set(0, 0, 0);
    let sx = 1;
    let sy = 1;
    let y = position[1];
    let armSwing = Math.sin(t * 2) * 0.15;
    let headTilt = Math.sin(t * 1.6) * 0.08;
    let headTurn = Math.sin(t * 0.9) * 0.2;
    let legSwing = 0;
    let cape = 0.12 + Math.sin(t * 2.2) * 0.05;

    switch (state) {
      case "idle": {
        // Thở nhẹ (co giãn) + nhún
        const breathe = Math.sin(t * 3);
        y += (breathe + 1) * 0.02;
        sy = 1 + breathe * 0.025;
        sx = 1 - breathe * 0.015;
        break;
      }
      case "landing":
      case "moving": {
        // Cú nhảy từng ô do bàn cờ điều khiển; ở đây chỉ vung tay & lắc đầu
        armSwing = Math.sin(t * 14) * 0.8;
        legSwing = Math.sin(t * 14) * 0.55;
        headTilt = Math.sin(t * 10) * 0.12;
        headTurn = 0;
        cape = 0.45 + Math.sin(t * 18) * 0.12; // áo choàng bay ra sau khi chạy
        break;
      }
      case "winner": {
        const hop = Math.abs(Math.sin(t * 8));
        y += hop * 0.6;
        g.rotation.y = t * 5;
        armSwing = -1.8 + Math.sin(t * 16) * 0.4; // giơ tay ăn mừng
        sy = 0.9 + hop * 0.15;
        cape = 0.3 + hop * 0.3;
        break;
      }
      case "loser": {
        y -= 0.05;
        g.rotation.x = -0.35;
        headTilt = 0.35;
        headTurn = Math.sin(t * 3) * 0.1;
        armSwing = 0.3;
        sy = 0.92;
        break;
      }
    }

    g.position.y = y;
    g.scale.set(scale * sx, scale * sy, scale * sx);

    if (headRef.current) {
      headRef.current.rotation.z = headTilt;
      headRef.current.rotation.y = headTurn;
    }
    if (armLRef.current) armLRef.current.rotation.x = armSwing;
    if (armRRef.current)
      armRRef.current.rotation.x = state === "winner" ? armSwing : -armSwing;
    if (legLRef.current) legLRef.current.rotation.x = -legSwing;
    if (legRRef.current) legRRef.current.rotation.x = legSwing;
    // áo choàng / dây buộc / ba lô sau lưng: phấp phới ra sau
    if (tailRef.current) tailRef.current.rotation.x = cape;

    // Chớp mắt mỗi ~3.5 giây
    if (eyesRef.current) {
      const blink = t % 3.5 < 0.12 ? 0.12 : 1;
      eyesRef.current.scale.y = state === "loser" ? 0.35 : blink;
    }
  });

  return (
    <group ref={groupRef} position={position} scale={scale}>
      {/* gộp ~40 khối của quân thành vài khối; đầu / tay / chân / áo choàng / mắt tự chuyển động nên gộp riêng */}
      <MergeStatic version={`${type}|${team}`} isolate fade={fade}>
        {/* ================= CHÂN (xoay quanh hông) ================= */}
        {SIDES.map((s) => (
          <group
            key={s}
            ref={s < 0 ? legLRef : legRRef}
            position={[s * 0.085, 0.24, 0]}
            userData={DYN}
          >
            <mesh position={[0, -0.1, 0]}>
              <capsuleGeometry args={[0.065, 0.1, 6, SEG]} />
              <Toy color={h.pants} />
            </mesh>
            <mesh position={[0, -0.2, 0.025]} scale={[1, 0.7, 1.3]}>
              <sphereGeometry args={[0.075, SEG, SEG]} />
              <Toy color={h.boots} rough={0.35} />
            </mesh>
          </group>
        ))}

        {/* ================= THÂN ================= */}
        <group ref={bodyRef}>
          <mesh position={[0, 0.4, 0]} scale={[1.05, 1, 0.85]}>
            <capsuleGeometry args={[0.17, 0.12, 8, SEG]} />
            <Toy color={h.suit} />
          </mesh>
          {/* thắt lưng màu người chơi + khoá */}
          <mesh
            position={[0, 0.28, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1.08, 0.88, 1]}
          >
            <torusGeometry args={[0.165, 0.032, 8, SEG]} />
            <Toy color={team} rough={0.4} />
          </mesh>
          <mesh position={[0, 0.28, 0.15]}>
            <boxGeometry args={[0.08, 0.06, 0.03]} />
            <Toy color={h.trim} rough={0.3} />
          </mesh>
          {/* viền cổ màu người chơi */}
          <mesh
            position={[0, 0.6, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[1, 0.85, 1]}
          >
            <torusGeometry args={[0.11, 0.028, 8, SEG]} />
            <Toy color={team} rough={0.4} />
          </mesh>

          {/* ---- Biểu tượng ngực & giáp vai ---- */}
          {type === "dragon" && (
            <>
              <mesh position={[0, 0.47, 0.148]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.062, 0.062, 0.03, SEG]} />
                <Glow color={h.glow} />
              </mesh>
              <mesh position={[0, 0.47, 0.15]}>
                <torusGeometry args={[0.072, 0.016, 8, SEG]} />
                <Toy color={h.trim} rough={0.3} />
              </mesh>
              {SIDES.map((s) => (
                <mesh
                  key={s}
                  position={[s * 0.19, 0.57, 0]}
                  scale={[1, 0.7, 1]}
                >
                  <sphereGeometry args={[0.09, SEG, SEG]} />
                  <Toy color={h.trim} rough={0.3} />
                </mesh>
              ))}
            </>
          )}
          {type === "bunny" && (
            <>
              <mesh position={[0, 0.46, 0.145]} scale={[1, 1.25, 0.4]}>
                <octahedronGeometry args={[0.07]} />
                <Toy color={h.trim} rough={0.3} />
              </mesh>
              {/* sọc trắng hai bên sườn */}
              {SIDES.map((s) => (
                <mesh
                  key={s}
                  position={[s * 0.165, 0.42, 0.02]}
                  scale={[0.25, 1, 0.6]}
                >
                  <capsuleGeometry args={[0.06, 0.14, 4, 10]} />
                  <Toy color={h.trim} />
                </mesh>
              ))}
            </>
          )}
          {type === "cat" && (
            <>
              {/* tia sét vàng trên ngực */}
              <mesh position={[0.012, 0.5, 0.145]} rotation={[0, 0, -0.5]}>
                <boxGeometry args={[0.035, 0.1, 0.03]} />
                <Toy color={h.trim} rough={0.3} />
              </mesh>
              <mesh position={[-0.012, 0.43, 0.15]} rotation={[0, 0, -0.5]}>
                <boxGeometry args={[0.035, 0.1, 0.03]} />
                <Toy color={h.trim} rough={0.3} />
              </mesh>
              {SIDES.map((s) => (
                <mesh
                  key={s}
                  position={[s * 0.19, 0.57, 0]}
                  scale={[1, 0.65, 1]}
                >
                  <sphereGeometry args={[0.085, SEG, SEG]} />
                  <Toy color={h.trim} rough={0.3} />
                </mesh>
              ))}
            </>
          )}
          {type === "lion" && (
            <>
              {/* mặt trời vàng trên ngực */}
              <mesh position={[0, 0.47, 0.145]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.025, 12]} />
                <Toy color={h.trim} rough={0.3} />
              </mesh>
              {Array.from({ length: 8 }, (_, i) => {
                const a = (i / 8) * Math.PI * 2;
                return (
                  <mesh
                    key={i}
                    position={[
                      Math.cos(a) * 0.085,
                      0.47 + Math.sin(a) * 0.085,
                      0.14,
                    ]}
                    rotation={[0, 0, a - Math.PI / 2]}
                  >
                    <coneGeometry args={[0.018, 0.04, 6]} />
                    <Toy color={h.trim} rough={0.3} />
                  </mesh>
                );
              })}
            </>
          )}

          {/* ---- Tay (xoay quanh vai) ---- */}
          {SIDES.map((s) => (
            <group
              key={s}
              ref={s < 0 ? armLRef : armRRef}
              position={[s * 0.2, 0.55, 0]}
              userData={DYN}
            >
              <mesh position={[s * 0.04, -0.1, 0]} rotation={[0, 0, s * 0.35]}>
                <capsuleGeometry args={[0.05, 0.12, 6, SEG]} />
                <Toy color={h.suit} />
              </mesh>
              <mesh position={[s * 0.08, -0.2, 0]}>
                <sphereGeometry args={[0.06, SEG, SEG]} />
                <Toy color={h.gloves} rough={0.35} />
              </mesh>
              {/* Lôi Vương: gậy cầu sấm ở tay phải */}
              {type === "cat" && s > 0 && (
                <>
                  <mesh position={[0.09, -0.16, 0.07]}>
                    <cylinderGeometry args={[0.018, 0.018, 0.7, 8]} />
                    <Toy color={h.trim} rough={0.3} />
                  </mesh>
                  <mesh position={[0.09, 0.21, 0.07]}>
                    <sphereGeometry args={[0.065, SEG, SEG]} />
                    <Glow color="#9ff3ff" />
                  </mesh>
                </>
              )}
              {/* Kim Thuẫn: khiên lục giác ở tay trái */}
              {type === "lion" && s < 0 && (
                <>
                  <mesh
                    position={[-0.14, -0.17, 0.04]}
                    rotation={[0, 0, Math.PI / 2]}
                  >
                    <cylinderGeometry args={[0.2, 0.2, 0.045, 6]} />
                    <Toy color="#b8862e" rough={0.3} />
                  </mesh>
                  <mesh
                    position={[-0.142, -0.17, 0.04]}
                    rotation={[0, 0, Math.PI / 2]}
                  >
                    <cylinderGeometry args={[0.13, 0.13, 0.055, 6]} />
                    <Toy color={h.suit} />
                  </mesh>
                  <mesh position={[-0.172, -0.17, 0.04]} scale={[0.6, 1, 1]}>
                    <sphereGeometry args={[0.05, SEG, SEG]} />
                    <Toy color={h.glow} rough={0.2} />
                  </mesh>
                </>
              )}
            </group>
          ))}

          {/* ---- Sau lưng: áo choàng / dây buộc / ba lô phản lực (phấp phới) ---- */}
          <group ref={tailRef} position={[0, 0.6, -0.13]} userData={DYN}>
            {h.cape && (
              <mesh position={[0, -0.23, -0.03]}>
                <boxGeometry
                  args={[type === "lion" ? 0.3 : 0.36, 0.46, 0.025]}
                />
                <Toy color={h.cape} rough={0.7} />
              </mesh>
            )}
            {type === "bunny" &&
              SIDES.map((s) => (
                <mesh
                  key={s}
                  position={[s * 0.05, -0.14, -0.03]}
                  rotation={[0, 0, s * 0.18]}
                >
                  <boxGeometry args={[0.055, 0.3, 0.02]} />
                  <Toy color={h.trim} />
                </mesh>
              ))}
            {type === "dragon" && (
              <>
                <mesh position={[0, -0.12, -0.03]}>
                  <boxGeometry args={[0.22, 0.2, 0.08]} />
                  <Toy color={h.trim} rough={0.3} />
                </mesh>
                {SIDES.map((s) => (
                  <mesh
                    key={s}
                    position={[s * 0.06, -0.26, -0.03]}
                    rotation={[Math.PI, 0, 0]}
                  >
                    <coneGeometry args={[0.035, 0.09, 8]} />
                    <Glow color={h.glow} />
                  </mesh>
                ))}
              </>
            )}
          </group>
        </group>

        {/* ================= ĐẦU ================= */}
        <group ref={headRef} position={[0, 0.86, 0]} userData={DYN}>
          <mesh scale={[1.08, 1, 1]}>
            <sphereGeometry args={[0.3, SEG + 4, SEG + 4]} />
            <Toy color={h.skin} />
          </mesh>

          {/* Giáp Ngọc: mũ kín + mặt nạ bạc + vây tai + mào */}
          {type === "dragon" && (
            <>
              <mesh position={[0, -0.04, 0.19]} scale={[1.1, 0.8, 0.55]}>
                <sphereGeometry args={[0.22, SEG, SEG]} />
                <Toy color={h.trim} rough={0.3} />
              </mesh>
              <mesh position={[0, -0.14, 0.305]}>
                <boxGeometry args={[0.09, 0.015, 0.02]} />
                <Toy color="#2a4a4a" />
              </mesh>
              {SIDES.map((s) => (
                <mesh
                  key={s}
                  position={[s * 0.32, 0.02, 0]}
                  rotation={[0, 0, (-s * Math.PI) / 2]}
                >
                  <coneGeometry args={[0.05, 0.14, 8]} />
                  <Toy color={h.trim} rough={0.3} />
                </mesh>
              ))}
              <mesh position={[0, 0.29, -0.02]}>
                <boxGeometry args={[0.04, 0.09, 0.24]} />
                <Toy color={h.trim} rough={0.3} />
              </mesh>
            </>
          )}

          {/* Hồng Phong: mặt nạ hồng trùm nửa đầu + tóc buộc đuôi ngựa */}
          {type === "bunny" && (
            <>
              <mesh scale={[1.08, 1, 1]}>
                <sphereGeometry
                  args={[
                    0.307,
                    SEG + 4,
                    SEG,
                    0,
                    Math.PI * 2,
                    0,
                    Math.PI * 0.56,
                  ]}
                />
                <Toy color={h.suit} />
              </mesh>
              <mesh position={[0, 0.14, -0.29]}>
                <sphereGeometry args={[0.08, SEG, SEG]} />
                <Toy color={h.hair} />
              </mesh>
              <mesh position={[0, 0.0, -0.36]} rotation={[0.45, 0, 0]}>
                <capsuleGeometry args={[0.05, 0.16, 4, SEG]} />
                <Toy color={h.hair} />
              </mesh>
            </>
          )}

          {/* Lôi Vương: tóc bạc dựng + vòng vàng có tia sét */}
          {type === "cat" && (
            <>
              <mesh scale={[1.09, 1, 1.02]}>
                <sphereGeometry
                  args={[0.31, SEG + 4, SEG, 0, Math.PI * 2, 0, Math.PI * 0.42]}
                />
                <Toy color={h.hair} />
              </mesh>
              {Array.from({ length: 6 }, (_, i) => {
                const a = -0.9 + (i / 5) * 1.8;
                return (
                  <mesh
                    key={i}
                    position={[
                      Math.sin(a) * 0.2,
                      0.26,
                      -0.1 - Math.cos(a) * 0.08,
                    ]}
                    rotation={[-0.7, 0, -a * 0.8]}
                  >
                    <coneGeometry args={[0.06, 0.2, 8]} />
                    <Toy color={h.hair} />
                  </mesh>
                );
              })}
              <mesh
                position={[0, 0.08, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                scale={[1.08, 1, 1]}
              >
                <torusGeometry args={[0.292, 0.02, 8, SEG + 8]} />
                <Toy color={h.trim} rough={0.3} />
              </mesh>
              <mesh position={[0, 0.13, 0.29]} rotation={[0, 0, 0.45]}>
                <boxGeometry args={[0.04, 0.11, 0.02]} />
                <Glow color={h.glow} />
              </mesh>
            </>
          )}

          {/* Kim Thuẫn: mũ vàng + mào mặt trời */}
          {type === "lion" && (
            <>
              <mesh scale={[1.1, 1, 1.03]}>
                <sphereGeometry
                  args={[
                    0.312,
                    SEG + 4,
                    SEG,
                    0,
                    Math.PI * 2,
                    0,
                    Math.PI * 0.44,
                  ]}
                />
                <Toy color={h.trim} rough={0.3} />
              </mesh>
              {Array.from({ length: 5 }, (_, i) => {
                const a = -0.8 + (i / 4) * 1.6;
                return (
                  <mesh
                    key={i}
                    position={[
                      Math.sin(a) * 0.3,
                      0.17 + Math.cos(a) * 0.14,
                      0.02,
                    ]}
                    rotation={[0, 0, -a]}
                  >
                    <coneGeometry args={[0.045, 0.16, 8]} />
                    <Toy color={h.trim} rough={0.3} />
                  </mesh>
                );
              })}
              <mesh position={[0, 0.17, 0.27]} scale={[1, 1, 0.5]}>
                <sphereGeometry args={[0.04, SEG, SEG]} />
                <Toy color={h.glow} rough={0.2} />
              </mesh>
            </>
          )}

          {/* miệng cười + má hồng (trừ Giáp Ngọc đội mũ kín) */}
          {type !== "dragon" && (
            <>
              <mesh position={[0, -0.13, 0.272]} rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.035, 0.011, 6, 12, Math.PI]} />
                <Glow color="#5a2a2a" />
              </mesh>
              {SIDES.map((s) => (
                <mesh
                  key={s}
                  position={[s * 0.19, -0.08, 0.235]}
                  rotation={[0, s * 0.62, 0]}
                >
                  <circleGeometry args={[0.04, 12]} />
                  <Glow color="#ff9fb0" />
                </mesh>
              ))}
            </>
          )}

          {/* ---- Mắt (chớp) ---- */}
          <group ref={eyesRef} position={[0, -0.01, 0]} userData={DYN}>
            {type === "dragon" ? (
              <mesh position={[0, 0.01, 0.312]}>
                <boxGeometry args={[0.3, 0.07, 0.03]} />
                <Glow color={h.glow} />
              </mesh>
            ) : type === "bunny" ? (
              SIDES.map((s) => (
                <group key={s} position={[s * 0.11, 0.0, 0.272]}>
                  <mesh scale={[1.1, 0.8, 0.35]}>
                    <sphereGeometry args={[0.075, SEG, SEG]} />
                    <Glow color="#ffffff" />
                  </mesh>
                  <mesh scale={[1.1, 0.8, 1]}>
                    <torusGeometry args={[0.075, 0.013, 6, SEG]} />
                    <Toy color="#2b1b33" />
                  </mesh>
                </group>
              ))
            ) : (
              SIDES.map((s) => (
                <group key={s} position={[s * 0.11, 0, 0.262]}>
                  <mesh scale={[0.85, 1.15, 0.6]}>
                    <sphereGeometry args={[0.048, SEG, SEG]} />
                    <meshStandardMaterial
                      color="#141414"
                      roughness={0.08}
                      metalness={0.2}
                    />
                  </mesh>
                  <mesh position={[0.015, 0.022, 0.028]}>
                    <sphereGeometry args={[0.014, 8, 8]} />
                    <Glow color="#ffffff" />
                  </mesh>
                </group>
              ))
            )}
          </group>
        </group>
      </MergeStatic>
    </group>
  );
}

// =====================================================================
// MÔ HÌNH 3D CÓ KHUNG XƯƠNG (file .glb trong public/games/monopoly/heroes)
// Gốc: bộ KayKit Adventurers của Kay Lousberg (CC0) — đã đổi màu, bỏ vũ khí thừa,
// chỉ giữ 4 hoạt ảnh, nén meshopt (~250 KB / nhân vật).
// =====================================================================

const HERO_URL: Record<PawnType, string> = {
  dragon: "/games/monopoly/heroes/dragon.glb",
  bunny: "/games/monopoly/heroes/bunny.glb",
  cat: "/games/monopoly/heroes/cat.glb",
  lion: "/games/monopoly/heroes/lion.glb",
};
/** chiều cao chuẩn (bằng nhân vật vẽ bằng code) để kích thước / ghim / khe đứng giữ nguyên */
const HERO_HEIGHT = 1.25;
const CLIP: Record<PawnState, string> = {
  idle: "Idle",
  moving: "Running_A",
  landing: "Running_A",
  flying: "Idle",
  winner: "Cheer",
  loser: "Death_A",
};

if (typeof window !== "undefined")
  for (const url of Object.values(HERO_URL)) useGLTF.preload(url);

/** Bắt đầu hoạt ảnh theo trạng thái (thua: chạy một lần rồi giữ tư thế cuối) */
function startClip(a: THREE.AnimationAction, state: PawnState, seed: number) {
  a.reset();
  if (state === "loser") {
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
  } else a.setLoop(THREE.LoopRepeat, Infinity);
  // lệch pha để các quân không nhún giống hệt nhau
  if (state === "idle") a.time = seed % Math.max(0.1, a.getClip().duration);
  a.timeScale = state === "moving" || state === "landing" ? 1.15 : 1;
  a.fadeIn(0.25).play();
}

/** vật liệu chỉ ghi độ sâu (vẽ trước lớp mờ: chỉ thấy mặt ngoài, không lộ khối bên trong) */
const DEPTH_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false });
/** bản riêng cho lưới có xương (không dùng chung với lưới thường: tránh đổi chương trình liên tục) */
const DEPTH_ONLY_SKINNED = new THREE.MeshBasicMaterial({ colorWrite: false });
const noRaycast = () => {};

function HeroModel({
  type,
  state,
  fade,
  seed,
}: {
  type: PawnType;
  state: PawnState;
  fade: number;
  seed: number;
}) {
  const { scene, animations } = useGLTF(HERO_URL[type]);
  // Bản sao riêng (khung xương + vật liệu riêng: làm mờ quân này không ảnh hưởng quân khác)
  const { model, k } = useMemo(() => {
    const c = cloneSkinned(scene);
    // Vật liệu riêng cho phần CÓ xương và phần KHÔNG xương (mũ, khiên…): dùng chung một vật
    // liệu thì three.js phải đổi qua lại chương trình đổ bóng mỗi lần vẽ -> rất tốn CPU.
    const mats = new Map<string, THREE.Material>();
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.Material;
      const key =
        src.uuid + ((m as THREE.SkinnedMesh).isSkinnedMesh ? "|s" : "|r");
      let own = mats.get(key);
      if (!own) {
        own = src.clone();
        // vật liệu 2 mặt + trong suốt: three.js vẽ 2 lượt và dựng lại chương trình mỗi lần ->
        // quân mờ rất tốn CPU. Đã có lớp ghi độ sâu nên vẽ 1 lượt là đủ.
        own.forceSinglePass = true;
        mats.set(key, own);
      }
      m.material = own;
      m.castShadow = true;
      // khung bao của lưới có xương không theo hoạt ảnh -> tránh bị cắt nhầm khi ra mép màn
      m.frustumCulled = false;
    });
    const box = new THREE.Box3().setFromObject(c);
    const h = Math.max(0.01, box.max.y - box.min.y);
    return { model: c, k: HERO_HEIGHT / h };
  }, [scene]);

  const root = useRef<THREE.Group>(null);
  const { actions } = useAnimations(animations, root);

  // Đổi hoạt ảnh theo trạng thái (chuyển mượt 0.25 s)
  useEffect(() => {
    const a = actions[CLIP[state]];
    if (!a) return;
    startClip(a, state, seed);
    return () => {
      a.fadeOut(0.25);
    };
  }, [actions, state, seed]);

  // Làm mờ (quân không tới lượt)
  useLayoutEffect(() => {
    const faded = fade < 0.999;
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !m.userData.depthPrepass) meshes.push(m);
    });
    for (const m of meshes) {
      const mat = m.material as THREE.Material;
      if (mat.transparent !== faded) {
        mat.transparent = faded;
        mat.needsUpdate = true;
      }
      mat.opacity = faded ? fade : 1;
      let pre = m.userData.prepass as THREE.Mesh | undefined;
      if (!pre && faded && m.parent) {
        if ((m as THREE.SkinnedMesh).isSkinnedMesh) {
          const sm = m as THREE.SkinnedMesh;
          const p = new THREE.SkinnedMesh(sm.geometry, DEPTH_ONLY_SKINNED);
          p.bind(sm.skeleton, sm.bindMatrix);
          pre = p;
        } else pre = new THREE.Mesh(m.geometry, DEPTH_ONLY);
        pre.position.copy(m.position);
        pre.quaternion.copy(m.quaternion);
        pre.scale.copy(m.scale);
        // vẽ sau mọi khối đặc (không che bàn cờ phía sau) nhưng trước lớp trong suốt
        pre.renderOrder = 10;
        pre.frustumCulled = false;
        pre.raycast = noRaycast;
        pre.userData.depthPrepass = true;
        m.parent.add(pre);
        m.userData.prepass = pre;
      }
      if (pre) pre.visible = faded;
    }
  }, [model, fade]);

  return (
    <group ref={root} scale={k}>
      <primitive object={model} />
    </group>
  );
}

/**
 * Quân cờ: mô hình 3D có khung xương; trong lúc tải (hoặc máy không tải được) hiện nhân vật
 * vẽ bằng code cùng phong cách.
 */
function Pawn3D(props: Pawn3DProps) {
  const {
    type,
    state = "idle",
    position = [0, 0, 0],
    scale = 1,
    fade = 1,
  } = props;
  const seed = { dragon: 0.3, bunny: 1.7, cat: 2.9, lion: 4.1 }[type];
  return (
    <ModelBoundary fallback={<ProceduralPawn {...props} />}>
      <Suspense fallback={<ProceduralPawn {...props} />}>
        <group position={position} scale={scale}>
          <HeroModel type={type} state={state} fade={fade} seed={seed} />
        </group>
      </Suspense>
    </ModelBoundary>
  );
}

/** Lỗi tải mô hình (mạng chập chờn…) -> dùng nhân vật vẽ bằng code thay vì làm vỡ cả bàn cờ */
class ModelBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// Chỉ dựng lại khi đổi nhân vật / trạng thái / màu (không theo mỗi lần tiền thay đổi)
export default memo(Pawn3D);
