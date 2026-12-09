"use client";

/** Khung bàn chơi game nhóm: thanh trên (rời, tên game, vòng, voice, âm thanh) · nội dung game · khung chat */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, MessageCircle, Send, X } from "lucide-react";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import MSVoiceControls from "../../masoi/_components/online/MSVoice";
import { useRoom } from "../../monopoly/_context/RoomContext";
import type { PartyGameConfig } from "./config";
import { colorAt, glass, partyFont } from "./theme";
import type { PartyChatMessage } from "./types";
import { Display, SoundToggle } from "./ui";

export function PartyLayout({ cfg, subtitle, over, children, chatHint }: { cfg: PartyGameConfig; subtitle?: ReactNode; over: boolean; children: ReactNode; chatHint?: string }) {
  const { leaveRoom, code } = useRoom();
  const [chatOpen, setChatOpen] = useState(false);
  const leave = async () => {
    if (!over && !(await confirmDialog({ title: "Rời phòng?", message: "Bạn sẽ rời ván đang chơi.", confirmText: "Rời", cancelText: "Ở lại", tone: "danger" }))) return;
    void leaveRoom();
  };
  return (
    <div className={`${partyFont.className} flex min-h-dvh flex-col text-white`} style={{ background: cfg.theme.bg }}>
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-white/10 bg-black/30 px-3 py-2 backdrop-blur-md">
        <button type="button" onClick={() => void leave()} className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold hover:bg-white/20">
          <ArrowLeft className="h-4 w-4" /> Rời
        </button>
        <Display className="min-w-0 truncate text-xl">{cfg.title}</Display>
        {subtitle && <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold sm:inline">{subtitle}</span>}
        <span className="hidden font-mono text-xs tracking-widest text-white/50 md:inline">{code}</span>
        <span className="ml-auto" />
        <MSVoiceControls />
        <SoundToggle />
        <button type="button" onClick={() => setChatOpen(true)} aria-label="Mở chat" className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 lg:hidden">
          <MessageCircle className="h-4 w-4" />
        </button>
      </header>
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-3 p-2 sm:p-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <main className="min-w-0">{children}</main>
        {/* khung chat: cột phải trên máy tính, ngăn kéo trên điện thoại */}
        <aside className={`${glass} hidden h-[calc(100dvh-76px)] min-h-0 flex-col overflow-hidden lg:sticky lg:top-[64px] lg:flex`}>
          <PartyChat hint={chatHint} />
        </aside>
      </div>
      {chatOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 lg:hidden" onClick={() => setChatOpen(false)}>
          <div className={`${glass} flex h-[70dvh] flex-col overflow-hidden rounded-b-none bg-[#141428]/95`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
              <b>Trò chuyện</b>
              <button type="button" onClick={() => setChatOpen(false)} aria-label="Đóng chat" className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <PartyChat hint={chatHint} />
          </div>
        </div>
      )}
    </div>
  );
}

export function PartyChat({ hint }: { hint?: string }) {
  const { chat, sendChat, myUserId, room } = useRoom();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const messages = chat as unknown as PartyChatMessage[];
  const seatOf = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of room?.players ?? []) m.set(p.userId, (p as unknown as { seat: number }).seat);
    return m;
  }, [room]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);
  return (
    <>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3 text-sm" aria-live="polite">
        {messages.length === 0 && <p className="py-6 text-center text-xs text-white/40">Chưa có tin nhắn</p>}
        {messages.map((m) =>
          m.kind === "system" ? (
            <p key={m.id} className="rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-xs font-semibold text-white/70">
              {m.text}
            </p>
          ) : (
            <p key={m.id} className="break-words px-1 leading-relaxed">
              <b style={{ color: colorAt(seatOf.get(m.userId) ?? m.seat ?? 0) }}>{m.userId === myUserId ? "Bạn" : m.name}:</b> <span className="text-white/90">{m.text}</span>
            </p>
          ),
        )}
        <div ref={end} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          sendChat(text);
          setText("");
        }}
        className="flex gap-2 border-t border-white/10 p-2"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={160} placeholder={hint ?? "Nhắn tin…"} aria-label="Tin nhắn" className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.06] px-3 text-sm outline-none placeholder:text-white/40 focus:border-white/30" />
        <button type="submit" aria-label="Gửi tin nhắn" className="flex min-h-11 w-11 items-center justify-center rounded-xl bg-white/15 hover:bg-white/25">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </>
  );
}
