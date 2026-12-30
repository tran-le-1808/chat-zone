const STORAGE_KEY = "chatzone.guest";
/** Khớp GUEST_EMAIL_DOMAIN ở backend (auth.service.ts) */
const GUEST_EMAIL_SUFFIX = "@guest.invalid";

export interface GuestInfo {
  /** Chìa khoá vào lại tài khoản khách: mất mã này là mất tài khoản */
  deviceId: string;
  userId?: string;
  name?: string;
}

// Dùng khi localStorage bị chặn, để bấm lại trong cùng tab không tạo thêm tài khoản
let memoryGuest: GuestInfo | null = null;

/** crypto.randomUUID chỉ có trên https/localhost; mở qua IP LAN thì tự ghép UUID v4 */
function newDeviceId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function readGuest(): GuestInfo | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof saved?.deviceId === "string") return saved as GuestInfo;
  } catch {
    // localStorage bị chặn hoặc dữ liệu hỏng
  }
  return memoryGuest;
}

export function saveGuest(info: GuestInfo) {
  memoryGuest = info;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(info));
  } catch {
    // vẫn dùng được trong tab này
  }
}

/** Trình duyệt không cho đọc ID phần cứng, nên mỗi trình duyệt giữ một mã ngẫu nhiên riêng */
export function getOrCreateGuest(): GuestInfo {
  const existing = readGuest();
  if (existing) return existing;
  const created = { deviceId: newDeviceId() };
  saveGuest(created);
  return created;
}

/** Email để hiển thị: tài khoản khách chỉ có email giả nên thay bằng nhãn */
export function displayEmail(email?: string): string {
  if (!email) return "";
  return email.endsWith(GUEST_EMAIL_SUFFIX) ? "Tài khoản khách" : email;
}
