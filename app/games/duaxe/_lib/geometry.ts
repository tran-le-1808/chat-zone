/** Dựng hình 3D từ dữ liệu đường đua (three.js thuần): mặt đường, vạch kẻ, tường đồ chơi, vạch đích, chỗ đặt đồ trang trí */
import * as THREE from "three";
import { KART, mulberry, type Track } from "./race";
import type { PropKind } from "./tracks";

/** Dải băng dọc tim đường từ độ lệch `a` tới `b` (độ lệch dương = trái) */
export function ribbon(t: Track, a: number, b: number, y: number, colorAt?: (i: number) => THREE.Color) {
  const n = t.n;
  const pos = new Float32Array((n + 1) * 2 * 3);
  const col = colorAt ? new Float32Array((n + 1) * 2 * 3) : null;
  const uv = new Float32Array((n + 1) * 2 * 2);
  for (let k = 0; k <= n; k++) {
    const i = k % n;
    const nx = -t.tz[i];
    const nz = t.tx[i];
    const o = k * 6;
    pos[o] = t.px[i] + nx * a;
    pos[o + 1] = y;
    pos[o + 2] = t.pz[i] + nz * a;
    pos[o + 3] = t.px[i] + nx * b;
    pos[o + 4] = y;
    pos[o + 5] = t.pz[i] + nz * b;
    uv[k * 4] = 0;
    uv[k * 4 + 1] = k / 4;
    uv[k * 4 + 2] = 1;
    uv[k * 4 + 3] = k / 4;
    if (col && colorAt) {
      const c = colorAt(i);
      col.set([c.r, c.g, c.b, c.r, c.g, c.b], o);
    }
  }
  const idx: number[] = [];
  for (let k = 0; k < n; k++) {
    const p = k * 2;
    // thứ tự đỉnh để mặt hướng lên trên
    if (a > b) idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
    else idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  if (col) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Vị trí các khối tường đồ chơi hai bên đường (mỗi ~2.6 m) */
export function wallBlocks(t: Track) {
  const out: { x: number; z: number; rot: number; c: number }[] = [];
  const off = t.half + KART.rough + 0.6;
  const every = Math.max(2, Math.round(2.6 / (t.length / t.n)));
  for (let side = -1; side <= 1; side += 2)
    for (let i = 0; i < t.n; i += every) {
      const nx = -t.tz[i];
      const nz = t.tx[i];
      out.push({ x: t.px[i] + nx * off * side, z: t.pz[i] + nz * off * side, rot: -Math.atan2(t.tz[i], t.tx[i]), c: (i / every + (side > 0 ? 0 : 1)) % 2 });
    }
  return out;
}

/** Chỗ đặt đồ trang trí: ngoài đường đua, không chồng lên nhau */
export function propSpots(t: Track, kinds: PropKind[], seed: number) {
  const rng = mulberry(seed);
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
  const pad = 26;
  const spots: { x: number; z: number; rot: number; kind: PropKind; scale: number; r: number }[] = [];
  const clear = t.half + KART.rough + 5;
  for (let tries = 0; tries < 900 && spots.length < 34; tries++) {
    const x = minX - pad + rng() * (maxX - minX + pad * 2);
    const z = minZ - pad + rng() * (maxZ - minZ + pad * 2);
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const r = PROP_RADIUS[kind];
    let near = Infinity;
    for (let i = 0; i < t.n; i += 2) near = Math.min(near, Math.hypot(t.px[i] - x, t.pz[i] - z));
    if (near < clear + r) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r + 2)) continue;
    spots.push({ x, z, rot: rng() * Math.PI * 2, kind, scale: 0.85 + rng() * 0.35, r });
  }
  return { spots, bounds: { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad } };
}

/** bán kính chiếm chỗ của từng loại đồ */
export const PROP_RADIUS: Record<PropKind, number> = {
  book: 9,
  pencil: 9,
  mug: 5,
  eraser: 3.5,
  ruler: 11,
  lamp: 7,
  sofa: 14,
  cushion: 6,
  plant: 6,
  blocks: 5,
  remote: 5,
  pot: 7,
  chopsticks: 9,
  bottle: 3.5,
  bowl: 5,
  cuttingboard: 9,
};

/** Kết cấu ô bàn cờ cho vạch đích */
export function checkerTexture() {
  const cv = document.createElement("canvas");
  cv.width = 64;
  cv.height = 16;
  const g = cv.getContext("2d")!;
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? "#111" : "#fff";
      g.fillRect(i * 4, j * 4, 4, 4);
    }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Mặt hộp quà có dấu "?" */
export function questionTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 128, 128);
  grd.addColorStop(0, "#ff7a45");
  grd.addColorStop(0.5, "#ffc53d");
  grd.addColorStop(1, "#4cc9f0");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "rgba(255,255,255,.8)";
  g.lineWidth = 10;
  g.strokeRect(5, 5, 118, 118);
  g.fillStyle = "#fff";
  g.font = "bold 92px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("?", 64, 70);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
