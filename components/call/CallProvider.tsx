"use client";

/**
 * GỌI THOẠI / GỌI VIDEO: nhận cuộc gọi đến ở mọi trang (đã đăng nhập), gọi đi từ khung chat,
 * nối WebRTC với từng người trong cuộc gọi (máy chủ chỉ chuyển tín hiệu), bật tắt mic / camera,
 * đổi camera, chia sẻ màn hình, thu nhỏ cuộc gọi để vừa gọi vừa nhắn tin.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit } from "@/lib/monopolySocket";
import { CallEngine, type PeerView, type Signal } from "@/lib/call/rtc";
import { Ringer } from "@/lib/call/ringtone";
import { useAppSelector } from "@/redux/hooks";
import CallUI from "./CallUI";

export type CallKind = "audio" | "video";
export interface CallMemberInfo {
  userId: string;
  name: string;
  avatar?: string;
  mic: boolean;
  cam: boolean;
  screen: boolean;
  joinedAt: number;
}
export interface PublicCall {
  id: string;
  conversationId: string;
  isGroup: boolean;
  kind: CallKind;
  callerId: string;
  callerName: string;
  invited: string[];
  members: CallMemberInfo[];
  createdAt: number;
  connectedAt: number | null;
}
interface JoinData {
  call: PublicCall;
  peers: string[];
  iceServers: RTCIceServer[];
}

export interface MediaSnapshot {
  views: PeerView[];
  local: MediaStream | null;
  micOn: boolean;
  camOn: boolean;
  sharing: boolean;
  myLevel: number;
}

export interface ActiveCall {
  /** null = vừa bấm gọi, máy chủ chưa trả lời (vẫn hiện màn hình ngay cho nhanh) */
  call: PublicCall | null;
  kind: CallKind;
  title: string;
  avatar?: string;
  /** đã có người nghe máy (giờ máy này) */
  connectedAt: number | null;
}

interface CallContextType {
  incoming: PublicCall[];
  active: ActiveCall | null;
  media: MediaSnapshot;
  minimized: boolean;
  busy: boolean;
  myId: string | null;
  start: (conversationId: string, kind: CallKind, title: string, avatar?: string) => Promise<void>;
  accept: (call: PublicCall, withVideo: boolean) => Promise<void>;
  decline: (call: PublicCall) => void;
  hangup: () => void;
  toggleMic: () => void;
  toggleCam: () => Promise<void>;
  flipCamera: () => Promise<void>;
  toggleScreen: () => Promise<void>;
  setMinimized: (v: boolean) => void;
  titleOf: (call: PublicCall) => { title: string; avatar?: string };
}

const EMPTY: MediaSnapshot = { views: [], local: null, micOn: false, camOn: false, sharing: false, myLevel: 0 };
const CallContext = createContext<CallContextType | null>(null);

export function useCall() {
  return useContext(CallContext);
}

/** Bắt lỗi xin quyền mic / camera thành câu dễ hiểu */
export function mediaError(e: unknown, what = "micro / camera") {
  if (typeof window !== "undefined" && !window.isSecureContext)
    return "Trình duyệt chỉ cho dùng micro / camera trên trang HTTPS hoặc localhost — đang mở bằng địa chỉ http://IP nên bị chặn";
  const name = (e as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return `Bạn chưa cho phép dùng ${what} — bật quyền ở biểu tượng ổ khoá trên thanh địa chỉ rồi thử lại`;
  if (name === "NotFoundError" || name === "OverconstrainedError") return `Không tìm thấy ${what} trên thiết bị này`;
  if (name === "NotReadableError" || name === "AbortError") return `${what[0].toUpperCase()}${what.slice(1)} đang được ứng dụng hoặc tab khác dùng — đóng ứng dụng đó rồi bật lại`;
  return `Không mở được ${what}`;
}

export default function CallProvider({ children }: { children: ReactNode }) {
  const user = useAppSelector((s) => s.auth.user);
  const conversations = useAppSelector((s) => s.chat.conversations);
  const myId = user?._id ?? null;
  const [incoming, setIncoming] = useState<PublicCall[]>([]);
  const [active, setActive] = useState<ActiveCall | null>(null);
  const [media, setMedia] = useState<MediaSnapshot>(EMPTY);
  const [minimized, setMinimized] = useState(false);
  const engine = useRef<CallEngine | null>(null);
  const activeRef = useRef<ActiveCall | null>(null);
  const ringer = useRef<Ringer | null>(null);
  const frame = useRef(0);

  useEffect(() => {
    activeRef.current = active;
  });

  const titleOf = useCallback(
    (call: PublicCall) => {
      const conv = conversations.find((c) => c._id === call.conversationId);
      if (call.isGroup) return { title: conv?.groupName || "Cuộc gọi nhóm", avatar: conv?.groupAvatar };
      const other = conv?.participants.find((p) => p._id !== myId);
      return { title: other?.name ?? call.callerName, avatar: other?.avatar };
    },
    [conversations, myId],
  );

  /** gom các thay đổi media vào một lần vẽ */
  const refresh = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const e = engine.current;
      setMedia(e ? { views: e.views(), local: e.localPreview(), micOn: e.micOn, camOn: e.camOn, sharing: e.sharing, myLevel: e.myLevel() } : EMPTY);
    });
  }, []);

  const cleanup = useCallback(() => {
    engine.current?.close();
    engine.current = null;
    ringer.current?.stop();
    setActive(null);
    setMinimized(false);
    setMedia(EMPTY);
  }, []);

  const ring = useCallback((kind: "incoming" | "outgoing" | null) => {
    ringer.current ??= new Ringer();
    if (kind) ringer.current.start(kind);
    else ringer.current.stop();
  }, []);

  /** mỗi lần bắt đầu / nghe máy tăng số này; huỷ giữa chừng thì kết quả cũ bị bỏ qua */
  const opSeq = useRef(0);

  /** tạo lõi WebRTC ngay (ICE đặt sau khi máy chủ trả lời) */
  const makeEngine = useCallback(() => {
    engine.current?.close();
    const e = new CallEngine({
      myId: myId!,
      iceServers: [],
      sendSignal: (to: string, d: Signal) => {
        const id = activeRef.current?.call?.id;
        if (id) void monoEmit("call:signal", { callId: id, to, data: d });
      },
      onChange: refresh,
    });
    engine.current = e;
    return e;
  }, [myId, refresh]);

  /**
   * Mở camera / mic SONG SONG với yêu cầu tới máy chủ (màn hình cuộc gọi đã hiện từ trước),
   * xong cả hai thì nối tới từng người đang trong cuộc gọi.
   */
  const join = useCallback(
    async (req: () => Promise<{ ok: boolean; error?: string; data?: JoinData }>, withVideo: boolean, title: string, avatar?: string) => {
      const token = ++opSeq.current;
      const e = makeEngine();
      const [media, res] = await Promise.allSettled([e.open(withVideo), req()]);
      const r = res.status === "fulfilled" ? res.value : { ok: false, error: "Mất kết nối tới máy chủ" };
      if (opSeq.current !== token) {
        // đã bấm huỷ trong lúc chờ
        if (r.ok && r.data) void monoEmit("call:leave", { callId: r.data.call.id });
        e.close();
        return;
      }
      if (!r.ok || !r.data) {
        toast.error(r.error ?? "Không gọi được");
        cleanup();
        return;
      }
      const data = r.data;
      if (media.status === "rejected") {
        void monoEmit("call:leave", { callId: data.call.id });
        toast.error(mediaError(media.reason));
        cleanup();
        return;
      }
      if (media.value.camError) toast.warning(`${mediaError(media.value.camError, "camera")}. Đang gọi bằng tiếng.`);
      e.setIceServers(data.iceServers);
      if (!e.camOn && data.call.kind === "video") void monoEmit("call:media", { callId: data.call.id, cam: false });
      setActive({ call: data.call, kind: data.call.kind, title, avatar, connectedAt: data.call.connectedAt !== null ? Date.now() : null });
      activeRef.current = { call: data.call, kind: data.call.kind, title, avatar, connectedAt: null };
      for (const p of data.peers) e.connect(p);
      refresh();
    },
    [makeEngine, cleanup, refresh],
  );

  // ------------------------------------------------------------- sự kiện máy chủ
  useEffect(() => {
    if (!myId) return;
    const hello = async () => {
      const r = await monoEmit<{ ringing: PublicCall[]; current: PublicCall | null }>("call:hello");
      if (!r.ok || !r.data) return;
      setIncoming(r.data.ringing);
      // tải lại trang giữa cuộc gọi: tự vào lại
      const cur = r.data.current;
      if (cur && !engine.current) {
        const t = titleOf(cur);
        setActive({ call: cur, kind: cur.kind, title: t.title, avatar: t.avatar, connectedAt: cur.connectedAt !== null ? Date.now() : null });
        await join(() => monoEmit<JoinData>("call:accept", { callId: cur.id }), cur.members.find((m) => m.userId === myId)?.cam ?? false, t.title, t.avatar);
      }
    };
    if (socket.connected) void hello();
    const onConnect = () => void hello();
    const onIncoming = (c: PublicCall) => setIncoming((l) => [...l.filter((x) => x.id !== c.id), c]);
    const drop = ({ callId }: { callId: string }) => setIncoming((l) => l.filter((x) => x.id !== callId));
    const onEnded = ({ callId, reason }: { callId: string; reason: string }) => {
      drop({ callId });
      if (activeRef.current?.call?.id === callId) {
        Ringer.hangupBeep();
        if (activeRef.current.connectedAt === null) toast(reason === "declined" ? "Người nhận đã từ chối cuộc gọi" : "Không ai nghe máy");
        cleanup();
      }
    };
    const onUpdate = (c: PublicCall) => {
      setIncoming((l) => l.map((x) => (x.id === c.id ? c : x)));
      setActive((a) => (a && a.call?.id === c.id ? { ...a, call: c, connectedAt: a.connectedAt ?? (c.connectedAt !== null ? Date.now() : null) } : a));
    };
    const onPeerJoined = ({ userId }: { userId: string }) => {
      // người vào lại (tải lại trang): bỏ kết nối cũ, chờ offer mới
      engine.current?.drop(userId);
    };
    const onPeerLeft = ({ userId }: { userId: string }) => engine.current?.drop(userId);
    const onSignal = ({ callId, from, data }: { callId: string; from: string; data: Signal }) => {
      if (activeRef.current?.call?.id === callId) void engine.current?.onSignal(from, data);
    };
    socket.on("connect", onConnect);
    socket.on("call:incoming", onIncoming);
    socket.on("call:handled", drop);
    socket.on("call:ring-stop", drop);
    socket.on("call:ended", onEnded);
    socket.on("call:update", onUpdate);
    socket.on("call:peer-joined", onPeerJoined);
    socket.on("call:peer-left", onPeerLeft);
    socket.on("call:signal", onSignal);
    return () => {
      socket.off("connect", onConnect);
      socket.off("call:incoming", onIncoming);
      socket.off("call:handled", drop);
      socket.off("call:ring-stop", drop);
      socket.off("call:ended", onEnded);
      socket.off("call:update", onUpdate);
      socket.off("call:peer-joined", onPeerJoined);
      socket.off("call:peer-left", onPeerLeft);
      socket.off("call:signal", onSignal);
    };
  }, [myId, join, cleanup, titleOf]);

  // chuông: có cuộc gọi đến (và mình đang rảnh) → đổ chuông; đang gọi đi chưa ai nghe → tiếng chờ
  const waiting = !!active && active.connectedAt === null;
  const ringingIn = incoming.length > 0 && !active;
  useEffect(() => {
    ring(waiting ? "outgoing" : ringingIn ? "incoming" : null);
  }, [waiting, ringingIn, ring]);

  // âm lượng (ai đang nói) cập nhật ~6 lần/giây
  useEffect(() => {
    if (!active) return;
    const t = setInterval(refresh, 160);
    return () => clearInterval(t);
  }, [active, refresh]);

  // đóng tab giữa cuộc gọi: báo rời
  useEffect(() => {
    const id = active?.call?.id;
    if (!id) return;
    const bye = () => void socket.emit("call:leave", { callId: id });
    window.addEventListener("pagehide", bye);
    return () => window.removeEventListener("pagehide", bye);
  }, [active?.call?.id]);
  useEffect(() => () => engine.current?.close(), []);

  // ------------------------------------------------------------- thao tác
  const start = useCallback(
    async (conversationId: string, kind: CallKind, title: string, avatar?: string) => {
      if (activeRef.current) return void toast.error("Bạn đang trong một cuộc gọi");
      if (!navigator.mediaDevices?.getUserMedia) return void toast.error(mediaError(null));
      // hiện màn hình cuộc gọi NGAY (xem trước camera trong lúc chờ)
      const pending: ActiveCall = { call: null, kind, title, avatar, connectedAt: null };
      activeRef.current = pending;
      setActive(pending);
      setMinimized(false);
      await join(() => monoEmit<JoinData>("call:start", { conversationId, kind }), kind === "video", title, avatar);
    },
    [join],
  );
  const accept = useCallback(
    async (call: PublicCall, withVideo: boolean) => {
      if (activeRef.current) {
        // đang gọi người khác: kết thúc cuộc cũ trước
        const old = activeRef.current.call?.id;
        if (old) void monoEmit("call:leave", { callId: old });
        cleanup();
      }
      if (!navigator.mediaDevices?.getUserMedia) return void toast.error(mediaError(null));
      setIncoming((l) => l.filter((x) => x.id !== call.id));
      const t = titleOf(call);
      const pending: ActiveCall = { call, kind: call.kind, title: t.title, avatar: t.avatar, connectedAt: null };
      activeRef.current = pending;
      setActive(pending);
      setMinimized(false);
      await join(() => monoEmit<JoinData>("call:accept", { callId: call.id }), withVideo, t.title, t.avatar);
    },
    [join, cleanup, titleOf],
  );
  const decline = useCallback((call: PublicCall) => {
    setIncoming((l) => l.filter((x) => x.id !== call.id));
    void monoEmit("call:decline", { callId: call.id });
  }, []);
  const hangup = useCallback(() => {
    const a = activeRef.current;
    if (!a) return;
    // đang chờ máy chủ trả lời: huỷ (join sẽ tự báo rời khi máy chủ trả lời)
    opSeq.current += 1;
    if (a.call) void monoEmit("call:leave", { callId: a.call.id });
    activeRef.current = null;
    Ringer.hangupBeep();
    cleanup();
  }, [cleanup]);
  const sendMedia = (patch: Record<string, boolean>) => {
    const id = activeRef.current?.call?.id;
    if (id) void monoEmit("call:media", { callId: id, ...patch });
  };
  const toggleMic = () => {
    const e = engine.current;
    if (!e) return;
    e.setMic(!e.micOn);
    sendMedia({ mic: e.micOn });
  };
  const toggleCam = async () => {
    const e = engine.current;
    if (!e) return;
    try {
      await e.setCam(!e.camOn);
      sendMedia({ cam: e.camOn });
    } catch (err) {
      toast.error(mediaError(err, "camera"));
    }
  };
  const flipCamera = async () => {
    try {
      await engine.current?.flipCamera();
    } catch (err) {
      toast.error(mediaError(err));
    }
  };
  const toggleScreen = async () => {
    const e = engine.current;
    if (!e) return;
    try {
      await e.shareScreen(!e.sharing);
      sendMedia({ screen: e.sharing });
    } catch {
      /* người dùng huỷ chọn màn hình */
    }
  };

  return (
    <CallContext.Provider value={{ incoming, active, media, minimized, busy: !!active, myId, start, accept, decline, hangup, toggleMic, toggleCam, flipCamera, toggleScreen, setMinimized, titleOf }}>
      {children}
      {myId && <CallUI />}
    </CallContext.Provider>
  );
}
