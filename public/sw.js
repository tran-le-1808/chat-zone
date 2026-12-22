/* Service worker tối giản cho Chat Zone.
 * - Cho phép "Cài đặt ứng dụng" (PWA) lên màn hình chính.
 * - Mất mạng khi mở trang → hiện /offline.html thay vì trang lỗi của trình duyệt.
 * - KHÔNG cache JS/CSS/API: luôn lấy bản mới từ mạng, tránh kẹt phiên bản cũ.
 * Đổi CACHE khi sửa offline.html để trình duyệt tải lại.
 */
const CACHE = "cz-offline-v1";
const OFFLINE_URL = "/offline.html";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  // chỉ xử lý điều hướng trang; mọi request khác để trình duyệt tự lo
  if (req.mode !== "navigate") return;
  event.respondWith(
    fetch(req).catch(() =>
      caches.match(OFFLINE_URL).then((r) => r || Response.error()),
    ),
  );
});
