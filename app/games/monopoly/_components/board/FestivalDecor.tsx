"use client";

import { memo } from "react";
import * as THREE from "three";
import MergeStatic from "./MergeStatic";

/**
 * TRANG TRÍ LỄ HỘI — tĩnh hoàn toàn (không hoạt ảnh, không đèn): khung đỏ viền vàng quanh ô,
 * lồng đèn đỏ ở 4 góc, dây cờ đuôi nheo nhiều màu trên mái nhà / khách sạn.
 * Mọi khối được gộp (MergeStatic) nên chỉ tốn vài lệnh vẽ.
 */

const RED = "#c8372d";
const RED_DARK = "#8f2219";
const GOLD = "#e7b53c";
const WOOD = "#5a3b22";
/** màu cờ đuôi nheo xen kẽ */
const PENNANTS = ["#c8372d", "#e7b53c", "#2a8f84", "#f4ead2", "#7b4bb0"];

/** Lồng đèn đỏ trên cột gỗ ngắn */
function Lantern({ x, z, h = 0.55 }: { x: number; z: number; h?: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.022, 0.028, h, 6]} />
        <meshStandardMaterial color={WOOD} roughness={0.8} />
      </mesh>
      <group position={[0, h + 0.13, 0]}>
        <mesh scale={[1, 1.2, 1]}>
          <sphereGeometry args={[0.12, 12, 10]} />
          <meshStandardMaterial color={RED} roughness={0.55} />
        </mesh>
        {/* gân đèn */}
        <mesh scale={[1.02, 1.21, 0.35]}>
          <sphereGeometry args={[0.12, 12, 10]} />
          <meshStandardMaterial color={RED_DARK} roughness={0.6} />
        </mesh>
        {[0.15, -0.15].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.04, 10]} />
            <meshStandardMaterial
              color={GOLD}
              roughness={0.3}
              metalness={0.4}
            />
          </mesh>
        ))}
        {/* tua */}
        <mesh position={[0, -0.24, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.03, 0.12, 6]} />
          <meshStandardMaterial color={GOLD} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

/** Ô đang lễ hội: khung đỏ viền vàng (không che chữ) + lồng đèn 4 góc */
export const FestivalTileDecor = memo(function FestivalTileDecor({
  size,
}: {
  size: [number, number, number];
}) {
  const w = size[0] - 0.1;
  const d = size[2] - 0.1;
  const t = 0.12;
  const frame = (inset: number, thick: number, y: number, color: string) =>
    [
      [0, -d / 2 + inset + thick / 2, w - inset * 2, thick],
      [0, d / 2 - inset - thick / 2, w - inset * 2, thick],
      [-w / 2 + inset + thick / 2, 0, thick, d - inset * 2],
      [w / 2 - inset - thick / 2, 0, thick, d - inset * 2],
    ].map(([x, z, fw, fd], i) => (
      <mesh key={`${color}${i}`} position={[x, y, z]}>
        <boxGeometry args={[fw, 0.05, fd]} />
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
    ));
  const c = 0.16;
  return (
    <MergeStatic>
      <group position={[0, 0.06, 0]}>
        {frame(0, t, 0.02, GOLD)}
        {frame(t * 0.35, t * 0.5, 0.035, RED)}
        <Lantern x={-w / 2 + c} z={-d / 2 + c} />
        <Lantern x={w / 2 - c} z={-d / 2 + c} />
        <Lantern x={-w / 2 + c} z={d / 2 - c} />
        <Lantern x={w / 2 - c} z={d / 2 - c} />
      </group>
    </MergeStatic>
  );
});

/**
 * Dây cờ đuôi nheo võng nhẹ giữa 2 điểm (toạ độ cục bộ).
 * Dây = các đoạn trụ mảnh; cờ = tam giác dẹt chúc xuống.
 */
export const Bunting = memo(function Bunting({
  from,
  to,
  count = 7,
  sag = 0.12,
  flag = 0.13,
}: {
  from: [number, number, number];
  to: [number, number, number];
  count?: number;
  sag?: number;
  flag?: number;
}) {
  const at = (u: number): [number, number, number] => [
    from[0] + (to[0] - from[0]) * u,
    from[1] + (to[1] - from[1]) * u - sag * 4 * u * (1 - u),
    from[2] + (to[2] - from[2]) * u,
  ];
  const SEGS = 8;
  const up = new THREE.Vector3(0, 1, 0);
  const segs = Array.from({ length: SEGS }, (_, i) => {
    const a = new THREE.Vector3(...at(i / SEGS));
    const b = new THREE.Vector3(...at((i + 1) / SEGS));
    const dir = b.clone().sub(a);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
    return {
      mid: at((i + 0.5) / SEGS),
      len,
      q: [q.x, q.y, q.z, q.w] as [number, number, number, number],
    };
  });
  // lá cờ: tam giác dẹt chúc xuống, mặt cờ song song với dây
  const yaw = Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
  const flagQ = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(Math.PI, yaw, 0, "YXZ"),
  );
  const fq = [flagQ.x, flagQ.y, flagQ.z, flagQ.w] as [
    number,
    number,
    number,
    number,
  ];
  return (
    <group>
      {segs.map((s, i) => (
        <mesh key={i} position={s.mid} quaternion={s.q}>
          <cylinderGeometry args={[0.012, 0.012, s.len, 4]} />
          <meshStandardMaterial color="#3b2a1a" roughness={0.9} />
        </mesh>
      ))}
      {Array.from({ length: count }, (_, i) => {
        const p = at((i + 0.5) / count);
        return (
          <group
            key={`f${i}`}
            position={[p[0], p[1] - flag * 0.45, p[2]]}
            quaternion={fq}
          >
            <mesh scale={[1, 1, 0.18]}>
              <coneGeometry args={[flag * 0.5, flag, 3]} />
              <meshStandardMaterial
                color={PENNANTS[i % PENNANTS.length]}
                roughness={0.6}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
});

/** Cột cờ ngắn (đầu cột vàng) để căng dây cờ trên khách sạn */
export function BuntingPole({
  position,
  h = 0.55,
}: {
  position: [number, number, number];
  h?: number;
}) {
  return (
    <group position={position}>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.03, 0.035, h, 8]} />
        <meshStandardMaterial color={WOOD} roughness={0.8} />
      </mesh>
      <mesh position={[0, h + 0.03, 0]}>
        <sphereGeometry args={[0.055, 10, 8]} />
        <meshStandardMaterial color={GOLD} roughness={0.3} metalness={0.4} />
      </mesh>
    </group>
  );
}
