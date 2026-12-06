import Image from "next/image";

/** Màu nền avatar theo tên (ổn định) khi không có ảnh — đủ tương phản với chữ trắng */
const PALETTES = [
  "bg-[#2563eb]",
  "bg-[#7c3aed]",
  "bg-[#db2777]",
  "bg-[#0f766e]",
  "bg-[#c2410c]",
  "bg-[#4f46e5]",
  "bg-[#0369a1]",
  "bg-[#15803d]",
];

const paletteFor = (name = "") => {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTES[h % PALETTES.length];
};

export default function UserAvatar({
  name,
  src,
  size = 48,
  online,
  ringClassName = "border-surface",
  className = "",
}: {
  name?: string;
  src?: string | null;
  size?: number;
  /** undefined = không hiện chấm trạng thái */
  online?: boolean;
  /** Màu viền quanh chấm trạng thái (trùng màu nền phía sau) */
  ringClassName?: string;
  className?: string;
}) {
  const dot = Math.max(10, Math.round(size * 0.28));
  return (
    <div
      className={`relative shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      {src ? (
        <div className="relative h-full w-full overflow-hidden rounded-full bg-surface-2">
          <Image
            src={src}
            alt={name || "Ảnh đại diện"}
            fill
            unoptimized
            className="object-cover"
          />
        </div>
      ) : (
        <div
          className={`flex h-full w-full select-none items-center justify-center rounded-full font-semibold text-white ${paletteFor(name)}`}
          style={{ fontSize: size * 0.4 }}
          aria-hidden={!!name}
        >
          {name?.trim().charAt(0).toUpperCase() || "?"}
        </div>
      )}
      {online !== undefined && (
        <span
          role="img"
          className={`absolute bottom-0 right-0 rounded-full border-2 ${ringClassName} ${
            online ? "bg-success" : "bg-fg-subtle"
          }`}
          style={{ width: dot, height: dot }}
          aria-label={online ? "Đang hoạt động" : "Ngoại tuyến"}
        />
      )}
    </div>
  );
}
