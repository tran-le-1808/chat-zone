"use client";

/** GIAO DIỆN CUỘC GỌI: khung cuộc gọi đến · màn hình cuộc gọi (lưới video / ảnh đại diện) · thanh điều khiển · bong bóng thu nhỏ */
import { useEffect, useRef, useState } from "react";
import { Maximize2, Mic, MicOff, Minimize2, MonitorUp, Phone, PhoneOff, SwitchCamera, Video, VideoOff } from "lucide-react";
import UserAvatar from "@/components/ui/UserAvatar";
import { useCall, type CallMemberInfo, type PublicCall } from "./CallProvider";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  const h = Math.floor(m / 60);
  return `${h ? `${h}:${String(m % 60).padStart(2, "0")}` : m}:${String(s).padStart(2, "0")}`;
}

function useClock(on: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t0 = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, [on]);
  return now;
}

/** gắn MediaStream vào thẻ video / audio */
function useStream<T extends HTMLMediaElement>(stream: MediaStream | null) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) el.srcObject = stream;
    if (stream) void el.play().catch(() => {});
  }, [stream]);
  return ref;
}

function RemoteAudio({ stream }: { stream: MediaStream | null }) {
  const ref = useStream<HTMLAudioElement>(stream);
  return <audio ref={ref} autoPlay />;
}

function Tile({ name, avatar, stream, showVideo, mirror, muted, level, note, big }: { name: string; avatar?: string; stream: MediaStream | null; showVideo: boolean; mirror?: boolean; muted: boolean; level: number; note?: string; big?: boolean }) {
  const ref = useStream<HTMLVideoElement>(showVideo ? stream : null);
  const speaking = level > 0.08 && !muted;
  return (
    <div className={`relative flex min-h-0 items-center justify-center overflow-hidden rounded-2xl bg-[#1c1f2e] ${big ? "h-full w-full" : "aspect-video w-full"}`} style={{ boxShadow: speaking ? "0 0 0 3px #22c55e" : "0 0 0 1px rgba(255,255,255,.08)", transition: "box-shadow .15s" }}>
      {showVideo ? (
        <video ref={ref} autoPlay playsInline muted className="h-full w-full object-cover" style={mirror ? { transform: "scaleX(-1)" } : undefined} />
      ) : (
        <div className="flex flex-col items-center gap-2">
          <span className="rounded-full" style={{ boxShadow: speaking ? `0 0 0 ${4 + level * 14}px rgba(34,197,94,.35)` : "none", transition: "box-shadow .12s" }}>
            <UserAvatar name={name} src={avatar} size={big ? 112 : 72} />
          </span>
        </div>
      )}
      <span className="absolute bottom-2 left-2 flex max-w-[80%] items-center gap-1.5 truncate rounded-lg bg-black/55 px-2 py-1 text-xs font-semibold text-white">
        {muted && <MicOff className="h-3.5 w-3.5 shrink-0 text-red-400" aria-label="Đã tắt mic" />}
        <span className="truncate">{name}</span>
        {note && <span className="text-white/60">· {note}</span>}
      </span>
    </div>
  );
}

function CtlButton({ on, label, onClick, danger, children, className = "" }: { on?: boolean; label: string; onClick: () => void; danger?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={on}
      title={label}
      className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-95 sm:h-14 sm:w-14 ${danger ? "bg-red-600 text-white hover:bg-red-500" : on === false ? "bg-white text-[#141726] hover:bg-white/90" : "bg-white/15 text-white hover:bg-white/25"} ${className}`}
    >
      {children}
    </button>
  );
}

function Incoming({ call }: { call: PublicCall }) {
  const ctx = useCall()!;
  const { title, avatar } = ctx.titleOf(call);
  const video = call.kind === "video";
  return (
    <div role="alertdialog" aria-label={`Cuộc gọi ${video ? "video" : "thoại"} đến từ ${call.callerName}`} className="pointer-events-auto w-[min(360px,calc(100vw-24px))] rounded-3xl border border-white/10 bg-[#141726]/95 p-4 text-white shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <span className="relative">
          <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/30" aria-hidden />
          <UserAvatar name={title} src={avatar} size={52} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold">{title}</p>
          <p className="truncate text-sm text-white/65">
            {video ? "🎥 Cuộc gọi video đến" : "📞 Cuộc gọi thoại đến"}
            {call.isGroup ? ` · ${call.callerName} gọi nhóm` : ""}
          </p>
        </div>
      </div>
      <div className="mt-4 flex justify-center gap-4">
        <div className="flex flex-col items-center gap-1">
          <CtlButton danger label="Từ chối" onClick={() => ctx.decline(call)}>
            <PhoneOff className="h-6 w-6" />
          </CtlButton>
          <span className="text-xs text-white/60">Từ chối</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <CtlButton label="Nghe máy (chỉ tiếng)" onClick={() => void ctx.accept(call, false)} className="!bg-emerald-600 hover:!bg-emerald-500">
            <Phone className="h-6 w-6" />
          </CtlButton>
          <span className="text-xs text-white/60">{video ? "Chỉ tiếng" : "Nghe"}</span>
        </div>
        {video && (
          <div className="flex flex-col items-center gap-1">
            <CtlButton label="Nghe máy có video" onClick={() => void ctx.accept(call, true)} className="!bg-emerald-600 hover:!bg-emerald-500">
              <Video className="h-6 w-6" />
            </CtlButton>
            <span className="text-xs text-white/60">Video</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CallUI() {
  const ctx = useCall()!;
  const { incoming, active, media, minimized, myId } = ctx;
  const now = useClock(!!active);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMobile(window.matchMedia?.("(pointer: coarse)").matches ?? false), 0);
    return () => clearTimeout(t);
  }, []);

  const pending = active ? [] : incoming;
  const toasts = pending.length > 0 && (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[200] flex flex-col items-center gap-2 px-3 sm:inset-x-auto sm:right-4 sm:top-4">
      {pending.map((c) => (
        <Incoming key={c.id} call={c} />
      ))}
    </div>
  );
  if (!active) return toasts || null;

  const { call } = active;
  const members = call?.members ?? [];
  const byId = new Map<string, CallMemberInfo>(members.map((m) => [m.userId, m]));
  const others = media.views.filter((v) => byId.has(v.userId));
  const elapsed = active.connectedAt !== null && now ? Math.max(0, Math.floor((now - active.connectedAt) / 1000)) : 0;
  const status = !call ? (active.kind === "video" && !media.local ? "Đang mở camera…" : "Đang gọi…") : active.connectedAt === null ? (call.callerId === myId ? "Đang gọi…" : "Đang kết nối…") : fmt(elapsed);
  const audios = media.views.map((v) => <RemoteAudio key={v.userId} stream={v.stream} />);

  if (minimized)
    return (
      <>
        {toasts}
        {audios}
        <div className="fixed bottom-24 right-4 z-[190] flex items-center gap-3 rounded-full border border-white/10 bg-[#141726]/95 py-2 pl-2 pr-3 text-white shadow-2xl backdrop-blur-xl">
          <UserAvatar name={active.title} src={active.avatar} size={40} />
          <div className="min-w-0">
            <p className="max-w-[140px] truncate text-sm font-bold">{active.title}</p>
            <p className="text-xs tabular-nums text-emerald-300">{status}</p>
          </div>
          <button type="button" onClick={ctx.toggleMic} aria-label={media.micOn ? "Tắt mic" : "Bật mic"} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
            {media.micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4 text-red-400" />}
          </button>
          <button type="button" onClick={() => ctx.setMinimized(false)} aria-label="Mở rộng cuộc gọi" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
            <Maximize2 className="h-4 w-4" />
          </button>
          <button type="button" onClick={ctx.hangup} aria-label="Kết thúc cuộc gọi" className="flex h-9 w-9 items-center justify-center rounded-full bg-red-600 hover:bg-red-500">
            <PhoneOff className="h-4 w-4" />
          </button>
        </div>
      </>
    );

  // 1-1 có video: video người kia toàn màn hình, mình ở góc; còn lại: lưới
  const oneOnOne = !call?.isGroup && others.length <= 1;
  const other = others[0];
  const otherInfo = other ? byId.get(other.userId) : undefined;
  const cols = others.length + 1 <= 2 ? "sm:grid-cols-2" : others.length + 1 <= 4 ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3";
  const selfTile = <Tile name="Bạn" stream={media.local} showVideo={media.camOn || media.sharing} mirror={!media.sharing} muted={!media.micOn} level={media.myLevel} note={media.sharing ? "đang chia sẻ màn hình" : undefined} />;

  return (
    <div className="fixed inset-0 z-[190] flex flex-col bg-[#0b0d16] text-white" role="dialog" aria-label={`Cuộc gọi với ${active.title}`}>
      {toasts}
      {audios}
      <header className="flex items-center gap-3 px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{active.title}</p>
          <p className="text-sm tabular-nums text-emerald-300">
            {active.kind === "video" ? "🎥" : "📞"} {status}
            {call?.isGroup && ` · ${members.length} người`}
          </p>
        </div>
        <button type="button" onClick={() => ctx.setMinimized(true)} aria-label="Thu nhỏ cuộc gọi" title="Thu nhỏ để nhắn tin" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
          <Minimize2 className="h-5 w-5" />
        </button>
      </header>

      <main className="relative min-h-0 flex-1 px-3 pb-3">
        {oneOnOne ? (
          <div className="relative h-full">
            {other && otherInfo ? (
              <Tile big name={otherInfo.name} avatar={otherInfo.avatar} stream={other.stream} showVideo={otherInfo.cam || otherInfo.screen} muted={!otherInfo.mic} level={other.level} note={other.state === "connected" ? undefined : other.state === "failed" ? "mất kết nối" : "đang kết nối"} />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4">
                <span className="relative">
                  <span className="absolute inset-0 animate-ping rounded-full bg-white/10" aria-hidden />
                  <UserAvatar name={active.title} src={active.avatar} size={120} />
                </span>
                <p className="text-white/70">{status}</p>
              </div>
            )}
            <div className="absolute bottom-3 right-3 w-32 sm:w-56">{selfTile}</div>
          </div>
        ) : (
          <div className={`grid h-full content-center gap-3 overflow-y-auto ${cols}`}>
            {selfTile}
            {others.map((v) => {
              const m = byId.get(v.userId)!;
              return <Tile key={v.userId} name={m.name} avatar={m.avatar} stream={v.stream} showVideo={m.cam || m.screen} muted={!m.mic} level={v.level} note={v.state === "connected" ? undefined : "đang kết nối"} />;
            })}
          </div>
        )}
      </main>

      <footer className="flex items-center justify-center gap-3 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2 sm:gap-4">
        <CtlButton on={media.micOn} label={media.micOn ? "Tắt mic" : "Bật mic"} onClick={ctx.toggleMic}>
          {media.micOn ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
        </CtlButton>
        <CtlButton on={media.camOn} label={media.camOn ? "Tắt camera" : "Bật camera"} onClick={() => void ctx.toggleCam()}>
          {media.camOn ? <Video className="h-6 w-6" /> : <VideoOff className="h-6 w-6" />}
        </CtlButton>
        {mobile ? (
          media.camOn && (
            <CtlButton label="Đổi camera trước / sau" onClick={() => void ctx.flipCamera()}>
              <SwitchCamera className="h-6 w-6" />
            </CtlButton>
          )
        ) : (
          <CtlButton on={media.sharing ? true : undefined} label={media.sharing ? "Dừng chia sẻ màn hình" : "Chia sẻ màn hình"} onClick={() => void ctx.toggleScreen()} className={media.sharing ? "!bg-emerald-600" : ""}>
            <MonitorUp className="h-6 w-6" />
          </CtlButton>
        )}
        <CtlButton danger label="Kết thúc cuộc gọi" onClick={ctx.hangup} className="w-16 sm:w-20">
          <PhoneOff className="h-6 w-6" />
        </CtlButton>
      </footer>
    </div>
  );
}
