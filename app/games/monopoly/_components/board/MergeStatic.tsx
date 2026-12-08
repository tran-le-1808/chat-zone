"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * GỘP KHỐI TĨNH — giảm số lệnh vẽ.
 *
 * Bàn cờ dựng từ hàng trăm khối nhỏ, mỗi khối một vật liệu riêng ⇒ ~500 lệnh vẽ mỗi khung,
 * máy yếu bị giật dù tổng số tam giác không nhiều. Bọc nhóm khối KHÔNG chuyển động trong
 * <MergeStatic>: sau khi gắn vào cảnh, các khối cùng loại vật liệu được nướng thành MỘT khối
 * (màu ghi vào từng đỉnh), dùng chung vật liệu toàn bàn.
 *
 * - Khối gốc vẫn ở chỗ cũ nhưng ẩn đi ⇒ bấm chạm (raycast) vẫn trúng như trước.
 * - Không gộp: chữ (troika), khối có ảnh, khối trong suốt, khối lật gương.
 * - Nhóm đánh dấu `userData.dynamic` (tự chuyển động: đầu, tay, đuôi quân cờ…) được gộp RIÊNG
 *   và gắn vào chính nhóm đó, nên vẫn chuyển động đúng.
 * - Dữ liệu hiển thị đổi (màu chủ đất, viền…): đổi `version` để nướng lại.
 * - `isolate`: vật liệu riêng cho nhóm này (không dùng chung toàn bàn) ⇒ cho phép `fade`
 *   (làm mờ cả nhóm, vd. quân cờ không tới lượt) mà không ảnh hưởng chỗ khác.
 */
export default function MergeStatic({
  children,
  version,
  isolate = false,
  fade = 1,
}: {
  children: ReactNode;
  version?: string | number;
  isolate?: boolean;
  /** 1 = rõ; < 1 = mờ dần (chỉ khi `isolate`) */
  fade?: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  // vật liệu riêng của nhóm (khi isolate), giữ qua các lần nướng lại
  const ownMats = useRef<Map<string, THREE.Material> | null>(null);
  const fadeRef = useRef(fade);
  useLayoutEffect(() => {
    fadeRef.current = fade;
  }, [fade]);

  useEffect(() => {
    return () => {
      ownMats.current?.forEach((m) => m.dispose());
      ownMats.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.updateWorldMatrix(true, true);
    const baked: THREE.Group[] = [];
    if (isolate) ownMats.current ??= new Map();
    bake(root, baked, isolate ? ownMats.current! : sharedMats);
    if (isolate) applyFade(root, fadeRef.current);
    invalidate();
    return () => {
      for (const g of baked) {
        g.parent?.remove(g);
        g.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
        });
        // trả lại khối gốc (React có thể giữ nguyên chúng khi đổi version)
        for (const m of g.userData.sources as THREE.Mesh[]) m.visible = true;
      }
    };
  }, [version, invalidate, isolate]);

  // Làm mờ (chỉ nhóm có vật liệu riêng)
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !isolate) return;
    applyFade(root, fade);
    invalidate();
  }, [fade, isolate, invalidate]);

  return <group ref={ref}>{children}</group>;
}

/** vật liệu chỉ ghi độ sâu: vẽ trước lớp mờ để chỉ thấy MẶT NGOÀI cùng (không lộ khối bên trong) */
const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });

interface FadeOrig {
  transparent: boolean;
  opacity: number;
}

/**
 * Làm mờ mọi khối đang hiện dưới `root` (độ mờ `f`), khối gộp có thêm lớp ghi độ sâu.
 * Khối gốc đã ẩn (đang được gộp) bỏ qua; vật liệu của chúng không bị đổi.
 */
function applyFade(root: THREE.Object3D, f: number) {
  const faded = f < 0.999;
  const seen = new Set<THREE.Material>();
  const visit = (o: THREE.Object3D) => {
    if (!o.visible) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !mesh.userData.depthPrepass) {
      const mat = mesh.material as THREE.Material;
      if (mat && !Array.isArray(mat) && !seen.has(mat)) {
        seen.add(mat);
        const orig = (mat.userData.fadeOrig ??= {
          transparent: mat.transparent,
          opacity: mat.opacity,
        }) as FadeOrig;
        const wantT = faded || orig.transparent;
        if (mat.transparent !== wantT) {
          mat.transparent = wantT;
          mat.needsUpdate = true;
        }
        mat.opacity = orig.opacity * (faded ? f : 1);
      }
      if (mesh.userData.merged) {
        let pre = mesh.userData.prepass as THREE.Mesh | undefined;
        if (!pre && faded) {
          pre = new THREE.Mesh(mesh.geometry, depthOnly);
          pre.userData.depthPrepass = true;
          // vẽ sau mọi khối đặc (không che bàn cờ phía sau) nhưng trước lớp trong suốt
          pre.renderOrder = 10;
          pre.raycast = noRaycast;
          pre.matrixAutoUpdate = false;
          mesh.add(pre);
          mesh.userData.prepass = pre;
        }
        if (pre) pre.visible = faded;
      }
    }
    for (const c of o.children) visit(c);
  };
  visit(root);
}

/** Vật liệu dùng chung theo "chữ ký" (cả bàn chỉ vài cái ⇒ ít đổi trạng thái GPU) */
const sharedMats = new Map<string, THREE.Material>();
const noRaycast = () => {};

type Mat = THREE.MeshStandardMaterial &
  Partial<THREE.MeshPhysicalMaterial> & { map?: THREE.Texture | null };

function signature(mesh: THREE.Mesh): string | null {
  const m = mesh.material as Mat;
  if (!m || Array.isArray(m)) return null;
  if (
    m.type !== "MeshStandardMaterial" &&
    m.type !== "MeshBasicMaterial" &&
    m.type !== "MeshLambertMaterial"
  )
    return null;
  if (m.transparent || m.opacity < 1 || m.vertexColors) return null;
  if (
    m.map ||
    m.alphaMap ||
    m.normalMap ||
    m.roughnessMap ||
    m.metalnessMap ||
    m.emissiveMap ||
    m.aoMap ||
    m.lightMap ||
    m.envMap
  )
    return null;
  return [
    m.type,
    // làm tròn độ nhám / kim loại theo vài mức: dưới ánh đèn bàn này gần như không phân biệt,
    // mà gộp được nhiều khối hơn hẳn
    m.roughness === undefined ? "" : roughLevel(m.roughness),
    m.metalness === undefined ? "" : metalLevel(m.metalness),
    m.emissive ? m.emissive.getHexString() : "",
    m.emissiveIntensity ?? "",
    m.side,
    m.flatShading ? 1 : 0,
    m.toneMapped ? 1 : 0,
    m.depthWrite ? 1 : 0,
    m.wireframe ? 1 : 0,
    mesh.renderOrder,
  ].join("|");
}

const roughLevel = (r: number) => (r < 0.35 ? 0.3 : 0.7);
const metalLevel = (v: number) => (v < 0.3 ? 0 : 0.6);

function sharedMaterial(
  sig: string,
  src: THREE.Material,
  cache: Map<string, THREE.Material>,
): THREE.Material {
  let m = cache.get(sig);
  if (!m) {
    m = src.clone();
    const sm = m as THREE.MeshStandardMaterial;
    sm.color.set(0xffffff);
    if (sm.roughness !== undefined) sm.roughness = roughLevel(sm.roughness);
    if (sm.metalness !== undefined) sm.metalness = metalLevel(sm.metalness);
    m.vertexColors = true;
    cache.set(sig, m);
  }
  return m;
}

const tmp = new THREE.Matrix4();

/**
 * Nướng các khối tĩnh dưới `root` thành vài khối gộp (toạ độ theo `root`), gắn vào `root`.
 * Gặp nhóm tự chuyển động thì nướng riêng nhóm đó (đệ quy). Nhóm gộp tạo ra được thêm vào `out`.
 */
function bake(
  root: THREE.Object3D,
  out: THREE.Group[],
  cache: Map<string, THREE.Material>,
) {
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<
    string,
    {
      mat: THREE.Material;
      geos: THREE.BufferGeometry[];
      meshes: THREE.Mesh[];
      shadow: [boolean, boolean];
      order: number;
    }
  >();
  const sources: THREE.Mesh[] = [];

  const visit = (o: THREE.Object3D) => {
    if (!o.visible) return;
    if (o.userData.dynamic) {
      bake(o, out, cache);
      return;
    }
    const mesh = o as THREE.Mesh;
    if (
      mesh.isMesh &&
      // khối có con (vd. chữ gắn bên trong) không ẩn được ⇒ giữ nguyên
      mesh.children.length === 0 &&
      !(mesh as THREE.InstancedMesh).isInstancedMesh &&
      !(mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh &&
      !(mesh.geometry as THREE.InstancedBufferGeometry)
        .isInstancedBufferGeometry &&
      mesh.geometry.attributes.position
    ) {
      const sig = signature(mesh);
      tmp.multiplyMatrices(inv, mesh.matrixWorld);
      if (sig && tmp.determinant() > 0) {
        const g = prepare(mesh.geometry, tmp, (mesh.material as Mat).color);
        if (g) {
          let b = buckets.get(sig);
          if (!b) {
            b = {
              mat: sharedMaterial(sig, mesh.material as THREE.Material, cache),
              geos: [],
              meshes: [],
              shadow: [mesh.castShadow, mesh.receiveShadow],
              order: mesh.renderOrder,
            };
            buckets.set(sig, b);
          }
          b.geos.push(g);
          b.meshes.push(mesh);
          b.shadow[0] ||= mesh.castShadow;
          b.shadow[1] ||= mesh.receiveShadow;
          sources.push(mesh);
        }
      }
    }
    for (const c of o.children) visit(c);
  };
  for (const c of root.children) visit(c);
  if (sources.length < 2) {
    for (const b of buckets.values()) for (const g of b.geos) g.dispose();
    return;
  }

  const group = new THREE.Group();
  group.name = "merged-static";
  const used: THREE.Mesh[] = [];
  buckets.forEach((b) => {
    const geo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos);
    if (b.geos.length > 1) for (const g of b.geos) g.dispose();
    if (!geo) return;
    used.push(...b.meshes);
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, b.mat);
    m.castShadow = b.shadow[0];
    m.receiveShadow = b.shadow[1];
    m.renderOrder = b.order;
    m.raycast = noRaycast;
    m.matrixAutoUpdate = false;
    m.userData.merged = true;
    group.add(m);
  });
  for (const s of used) s.visible = false;
  group.userData.sources = used;
  root.add(group);
  out.push(group);
}

/** Bản sao hình đã đặt vào toạ độ gốc, chỉ giữ vị trí + pháp tuyến + màu đỉnh, luôn có chỉ số */
function prepare(
  src: THREE.BufferGeometry,
  m: THREE.Matrix4,
  color: THREE.Color,
): THREE.BufferGeometry | null {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", src.attributes.position.clone());
  if (src.attributes.normal)
    g.setAttribute("normal", src.attributes.normal.clone());
  else g.computeVertexNormals();
  const n = g.attributes.position.count;
  if (src.index) g.setIndex(src.index.clone());
  else {
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  // chỉ lấy phần hình được vẽ (drawRange / nhóm đầu)
  if (src.drawRange.count !== Infinity || src.drawRange.start !== 0)
    return null;
  g.applyMatrix4(m);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = color.r;
    col[i * 3 + 1] = color.g;
    col[i * 3 + 2] = color.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  // chỉ số 16/32 bit phải giống nhau khi gộp: dùng 32 bit cho chắc
  const ix = g.index!;
  if (!(ix.array instanceof Uint32Array))
    g.setIndex(new THREE.BufferAttribute(Uint32Array.from(ix.array), 1));
  return g;
}
