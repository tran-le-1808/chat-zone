"use client";

import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useMemo,
  useEffect,
} from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export interface Dice3DRef {
  rollTo: (targetValue: number) => void;
}

interface SingleDiceProps {
  position?: [number, number, number];
  initialValue?: number;
  /**
   * Yêu cầu lắc dạng khai báo: mỗi khi `id` đổi, xúc xắc tự lắc tới `value`
   * ngay khi đã mount xong (không phụ thuộc thời điểm Canvas khởi tạo).
   */
  rollRequest?: { value: number; id: number } | null;
  /** Gọi khi hiệu ứng lắc thực sự kết thúc */
  onRollEnd?: () => void;
}

/** Giới hạn bước thời gian mỗi khung hình để hiệu ứng không bị "nhảy" mất khi khung hình đầu bị khựng */
const MAX_FRAME_DELTA = 1 / 30;
/** Tổng thời gian một lần ném (giữ như trước: ~1,33 s) */
const ROLL_S = 1 / 0.75;
/** Gia tốc rơi (đơn vị/giây²) — lớn hơn thực tế cho cú ném gọn, dứt khoát */
const GRAVITY = 26;
/** Hệ số nảy khi chạm mặt bàn */
const BOUNCE = 0.42;

// Bảng ma trận góc xoay chuẩn (+Y là mặt trên cùng)
const FACE_ROTATIONS: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  3: [0, 0, -Math.PI / 2],
  4: [0, 0, Math.PI / 2],
  5: [Math.PI / 2, 0, 0],
  6: [Math.PI, 0, 0],
};

/** Mặt xúc xắc kiểu kẹo: nền kem, chấm tròn có bóng mềm (mặt 1 màu hồng) */
function createDiceTexture(dots: number): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;

  // Nền kem có vignette nhẹ cho cảm giác mặt cong
  const bg = ctx.createRadialGradient(
    S / 2,
    S / 2,
    S * 0.15,
    S / 2,
    S / 2,
    S * 0.75,
  );
  bg.addColorStop(0, "#fffdf6");
  bg.addColorStop(1, "#f3e6cf");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  const color = dots === 1 ? "#ff4f7b" : "#3b3f7a";
  const g = 0.27 * S;
  const p = {
    c: [S / 2, S / 2],
    tl: [g, g],
    tr: [S - g, g],
    bl: [g, S - g],
    br: [S - g, S - g],
    ml: [g, S / 2],
    mr: [S - g, S / 2],
  };

  const drawDot = (coords: number[], radius = S * 0.085) => {
    const [x, y] = coords;
    // Bóng lõm
    ctx.beginPath();
    ctx.arc(x + 2, y + 3, radius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.fill();
    // Chấm chính
    const grad = ctx.createRadialGradient(
      x - radius * 0.3,
      y - radius * 0.3,
      radius * 0.1,
      x,
      y,
      radius,
    );
    grad.addColorStop(0, dots === 1 ? "#ff8aa6" : "#5c62a8");
    grad.addColorStop(1, color);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  };

  switch (dots) {
    case 1:
      drawDot(p.c, S * 0.14);
      break;
    case 2:
      drawDot(p.tl);
      drawDot(p.br);
      break;
    case 3:
      drawDot(p.tl);
      drawDot(p.c);
      drawDot(p.br);
      break;
    case 4:
      drawDot(p.tl);
      drawDot(p.tr);
      drawDot(p.bl);
      drawDot(p.br);
      break;
    case 5:
      drawDot(p.tl);
      drawDot(p.tr);
      drawDot(p.c);
      drawDot(p.bl);
      drawDot(p.br);
      break;
    case 6:
      drawDot(p.tl);
      drawDot(p.tr);
      drawDot(p.ml);
      drawDot(p.mr);
      drawDot(p.bl);
      drawDot(p.br);
      break;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const SingleDice = forwardRef<Dice3DRef, SingleDiceProps>(
  (
    { position = [0, 0, 0], initialValue = 1, rollRequest = null, onRollEnd },
    ref,
  ) => {
    const meshRef = useRef<THREE.Mesh>(null);
    const isRollingRef = useRef(false);

    /**
     * Mô phỏng ném xúc xắc: rơi theo trọng lực + nảy (mất dần lực), lăn lộn tự do với vận tốc góc
     * giảm sau mỗi lần chạm "mặt bàn"; nửa sau thời gian, hướng xúc xắc được kéo dần về mặt kết quả
     * (slerp có trọng số tăng dần) nên lúc dừng đã nằm đúng mặt — không bị giật xoay ở cuối.
     * Tổng thời gian giữ ~1,33 s như trước để khớp nhịp với phần còn lại của game.
     */
    const simRef = useRef({
      t: 0,
      y: 0,
      vy: 0,
      side: 1,
      spin: new THREE.Vector3(),
      qFree: new THREE.Quaternion(),
      qTarget: new THREE.Quaternion(),
    });
    /** Tái sử dụng mỗi khung hình (không tạo object mới -> giảm GC giật) */
    const tmpQ = useRef(new THREE.Quaternion());
    const tmpV = useRef(new THREE.Vector3());

    // Cập nhật vị trí mặt khi khởi tạo
    useEffect(() => {
      if (isRollingRef.current) return;

      const rot = FACE_ROTATIONS[initialValue] || [0, 0, 0];
      const targetEuler = new THREE.Euler(...rot);

      if (meshRef.current) {
        meshRef.current.quaternion.setFromEuler(targetEuler);
      }
    }, [initialValue]);

    // Mapping chuẩn mặt: [+X: 4, -X: 3, +Y: 1, -Y: 6, +Z: 2, -Z: 5]
    const materials = useMemo(() => {
      const faceDotMap = [4, 3, 1, 6, 2, 5];
      return faceDotMap.map((dots) => {
        const texture = createDiceTexture(dots);
        return new THREE.MeshStandardMaterial({
          map: texture,
          roughness: 0.32,
          metalness: 0,
        });
      });
    }, []);

    const roundedGeometry = useMemo(
      () => new RoundedBoxGeometry(1.3, 1.3, 1.3, 4, 0.2),
      [],
    );

    const onRollEndRef = useRef(onRollEnd);
    useEffect(() => {
      onRollEndRef.current = onRollEnd;
    }, [onRollEnd]);

    /** Bắt đầu ném tới mặt `targetValue` (trả về false nếu mesh chưa sẵn sàng) */
    const startRoll = (targetValue: number): boolean => {
      const mesh = meshRef.current;
      if (!mesh) return false;
      const sim = simRef.current;
      isRollingRef.current = true;
      sim.t = 0;
      // ném từ trên cao, lệch sang bên (xúc xắc trái bay từ trái, phải bay từ phải)
      sim.side = position[0] < 0 ? -1 : 1;
      sim.y = 1.3;
      sim.vy = 1.2;
      sim.spin
        .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(17 + Math.random() * 6);
      sim.qFree.copy(mesh.quaternion);
      const rot = FACE_ROTATIONS[targetValue] || [0, 0, 0];
      sim.qTarget.setFromEuler(new THREE.Euler(...rot));
      return true;
    };

    useImperativeHandle(ref, () => ({
      rollTo: (targetValue: number) => {
        startRoll(targetValue);
      },
    }));

    // Lắc khi có yêu cầu mới. Effect chỉ chạy sau khi mesh đã mount nên luôn có hiệu ứng.
    const rollId = rollRequest?.id;
    const rollValue = rollRequest?.value;
    useEffect(() => {
      if (rollId === undefined || rollValue === undefined) return;
      if (!startRoll(rollValue)) onRollEndRef.current?.();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rollId]);

    useFrame((_, delta) => {
      const mesh = meshRef.current;
      if (!mesh || !isRollingRef.current) return;
      const sim = simRef.current;
      const dt = Math.min(delta, MAX_FRAME_DELTA);
      sim.t += dt;
      const k = Math.min(sim.t / ROLL_S, 1);

      // Rơi + nảy
      sim.vy -= GRAVITY * dt;
      sim.y += sim.vy * dt;
      if (sim.y < 0) {
        sim.y = 0;
        sim.vy = -sim.vy * BOUNCE;
        sim.spin.multiplyScalar(0.55);
      }
      sim.spin.multiplyScalar(Math.exp(-1.6 * dt));
      // Ngang: trượt từ bên về chỗ dừng (chậm dần)
      const slide = Math.pow(1 - k, 2.2);
      mesh.position.set(
        position[0] + sim.side * 0.7 * slide,
        position[1] + sim.y * (1 - k * k),
        position[2] - 0.4 * slide,
      );

      // Lăn tự do theo vận tốc góc
      const speed = sim.spin.length();
      if (speed > 1e-4) {
        tmpQ.current.setFromAxisAngle(
          tmpV.current.copy(sim.spin).divideScalar(speed),
          speed * dt,
        );
        sim.qFree.premultiply(tmpQ.current);
      }
      // Kéo dần về mặt kết quả
      const w = k < 0.45 ? 0 : Math.min(1, (k - 0.45) / 0.5);
      const ease = w * w * (3 - 2 * w);
      mesh.quaternion.copy(sim.qFree).slerp(sim.qTarget, ease);

      if (k >= 1) {
        mesh.position.set(position[0], position[1], position[2]);
        mesh.quaternion.copy(sim.qTarget);
        isRollingRef.current = false;
        onRollEndRef.current?.();
      }
    });

    return (
      <mesh ref={meshRef} position={position} material={materials}>
        {/* Xúc xắc bo tròn (giữ nguyên nhóm mặt để map 6 texture) */}
        <primitive object={roundedGeometry} attach="geometry" />
      </mesh>
    );
  },
);

SingleDice.displayName = "SingleDice";
export default SingleDice;
