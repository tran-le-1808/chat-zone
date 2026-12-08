"use client";

import React, { useEffect, useRef, useState } from "react";
import { INITIAL_PLAYERS } from "@/types/game.types";
import { useRoom } from "../_context/RoomContext";
import PlayerAvatar from "./PlayerAvatar";
import { useIsCompact } from "./ui/useScreen";
import { X } from "lucide-react";

const QUICK_EMOJIS = ["🎲", "😂", "😭", "🔥", "💸", "👏", "😡", "🏆"];

const formatTime = (ts: number) =>
  new Date(ts).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });

interface GameChatProps {
  /**
   * floating: khung nổi trên bàn cờ;
   * modal: nút 💬 nổi + bảng chat dạng modal (phòng chờ trên điện thoại);
   * inline: nằm trong bố cục phòng chờ (iPad / desktop)
   */
  variant?: "floating" | "modal" | "inline";
  /** Vị trí nút 💬 của biến thể modal (mặc định: góc phải, trên nút hành động dính đáy) */
  fabClassName?: string;
  /** Biến thể modal: tự vẽ nút mở chat (vd. đặt trong thanh tiêu đề) thay cho nút nổi */
  trigger?: (props: { onClick: () => void; unread: number }) => React.ReactNode;
  /** Biến thể nổi trong game: nút mở chat nằm trong thanh công cụ (luôn hiện, kể cả khi đang mở) */
  /** Biến thể nổi: mở sẵn khi vào (mặc định: máy tính mở, điện thoại đóng) */
  defaultOpen?: boolean;
  fab?: (props: {
    onClick: () => void;
    unread: number;
    open: boolean;
  }) => React.ReactNode;
}

export default function GameChat({
  variant = "floating",
  fabClassName,
  trigger,
  fab,
  defaultOpen,
}: GameChatProps) {
  const { room, chat, myUserId, sendChat } = useRoom();

  const isCompact = useIsCompact();
  // null = theo mặc định của màn hình (điện thoại: đóng, iPad / desktop: mở)
  const [openPref, setOpenPref] = useState<boolean | null>(null);
  // Modal luôn đóng khi mới vào; dạng nổi trong game: máy tính mở sẵn, điện thoại đóng
  const open =
    openPref ?? (variant === "modal" ? false : (defaultOpen ?? !isCompact));
  const [text, setText] = useState("");
  const [seenCount, setSeenCount] = useState(chat.length);

  const listRef = useRef<HTMLDivElement | null>(null);
  const isModal = variant === "modal";
  const isFloating = variant === "floating" || isModal;
  const onlineCount = room?.players.filter((p) => p.connected).length ?? 0;

  const unread = open ? 0 : Math.max(chat.length - seenCount, 0);

  // Cuộn xuống tin mới nhất — chỉ cuộn TRONG khung chat
  // (scrollIntoView sẽ kéo cả trang xuống, vd. phòng chờ trên điện thoại)
  // Đang kéo lên xem tin cũ thì KHÔNG tự cuộn, chỉ hiện nút "Tin mới"
  const visible = !isFloating || open;
  const atBottomRef = useRef(true);
  const [newBelow, setNewBelow] = useState(0);
  const lastMine = chat.length > 0 && chat[chat.length - 1].userId === myUserId;
  useEffect(() => {
    if (!visible) return;
    const list = listRef.current;
    if (!list) return;
    if (atBottomRef.current || lastMine) {
      list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
    } else {
      setNewBelow((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, chat.length]);
  const onListScroll = () => {
    const list = listRef.current;
    if (!list) return;
    atBottomRef.current =
      list.scrollHeight - list.scrollTop - list.clientHeight < 48;
    if (atBottomRef.current && newBelow) setNewBelow(0);
  };
  const jumpToBottom = () => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
    setNewBelow(0);
  };

  const toggleOpen = () => {
    setOpenPref(!open);
    setSeenCount(chat.length);
  };

  const handleSend = (content = text) => {
    if (!content.trim()) return;
    sendChat(content);
    if (content === text) setText("");
  };

  if (isModal && trigger) {
    if (!open) return <>{trigger({ onClick: toggleOpen, unread })}</>;
  }
  if (isFloating && !open && fab) {
    return <>{fab({ onClick: toggleOpen, unread, open })}</>;
  }
  if (isFloating && !open) {
    return (
      <button
        onClick={toggleOpen}
        className={
          isModal
            ? // Phòng chờ: góc phải, phía trên nút "Bắt đầu / Sẵn sàng" dính đáy
              `fixed z-40 ${fabClassName ?? "bottom-28 right-3 [@media(max-height:500px)]:bottom-3"} flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-[#c81d25] to-[#e8772e] text-2xl text-white shadow-2xl transition hover:opacity-90 active:scale-95`
            : "absolute left-1.5 top-[86px] z-40 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-[#c81d25] to-[#e8772e] text-xl text-white shadow-2xl transition hover:opacity-90 active:scale-95 md:left-auto md:right-4 md:top-1/2 md:h-14 md:w-14 md:-translate-y-1/2 md:text-2xl [@media(max-height:500px)]:left-1.5 [@media(max-height:500px)]:right-auto [@media(max-height:500px)]:top-[86px] [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:translate-y-0 [@media(max-height:500px)]:text-xl"
        }
        aria-label="Mở khung chat"
      >
        💬
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-rose-500 px-1.5 text-xs font-bold">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
    );
  }

  const panel = (
    <div
      className={`flex flex-col overflow-hidden rounded-3xl border border-[#8a6224]/35 bg-[#f4e8cc] text-[#2b2118] shadow-[0_24px_56px_-18px_rgba(8,10,30,0.55)] ${
        isModal
          ? // Bảng chat dạng modal: trượt từ dưới lên; điện thoại ngang: bên phải
            "toy-chat-in fixed inset-x-2 bottom-2 z-[60] h-[72dvh] [@media(max-height:500px)]:left-auto [@media(max-height:500px)]:top-2 [@media(max-height:500px)]:h-auto [@media(max-height:500px)]:w-80 [@media(min-width:768px)_and_(min-height:501px)]:inset-x-auto [@media(min-width:768px)_and_(min-height:501px)]:bottom-4 [@media(min-width:768px)_and_(min-height:501px)]:right-4 [@media(min-width:768px)_and_(min-height:501px)]:h-[min(70vh,620px)] [@media(min-width:768px)_and_(min-height:501px)]:w-96"
          : isFloating
            ? // Điện thoại: bảng trượt từ dưới lên; iPad / desktop: khung nổi bên phải
              "absolute inset-x-2 bottom-2 z-[60] h-[60dvh] md:inset-x-auto md:bottom-auto md:right-4 md:top-1/2 md:z-40 md:h-[52vh] md:max-h-[520px] md:w-80 md:-translate-y-1/2 [@media(max-height:500px)]:top-2 [@media(max-height:500px)]:bottom-2 [@media(max-height:500px)]:left-auto [@media(max-height:500px)]:right-[max(0.5rem,env(safe-area-inset-right))] [@media(max-height:500px)]:w-80 [@media(max-height:500px)]:h-auto [@media(max-height:500px)]:translate-y-0"
            : "h-full min-h-[420px] w-full"
      }`}
    >
      {/* HEADER */}
      <div className="flex items-center justify-between border-b border-[#d9c49a] px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-lg text-white">
            💬
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#2b2118]">Chat phòng</h2>
            <p className="text-xs font-medium text-emerald-600">
              {onlineCount} đang online
            </p>
          </div>
        </div>

        {isFloating && (
          <button
            onClick={toggleOpen}
            aria-label="Thu gọn khung chat"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6b5a42] transition hover:bg-[#ead9b0] hover:text-[#2b2118]"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      {/* MESSAGES LIST */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={listRef}
          onScroll={onListScroll}
          className="flex-1 space-y-3 overflow-y-auto p-3"
        >
          {chat.length === 0 && (
            <p className="pt-6 text-center text-xs text-[#8a7758]">
              Chưa có tin nhắn nào. Hãy chào mọi người một câu! 👋
            </p>
          )}
          {chat.map((message) => {
            const isMe = message.userId === myUserId;
            const preset = INITIAL_PLAYERS[message.seat];
            const color = preset?.color ?? "#22d3ee";

            return (
              <div
                key={message.id}
                className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : ""}`}
              >
                <PlayerAvatar
                  name={message.name}
                  avatar={message.avatar}
                  color={color}
                  size={28}
                />
                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 ${
                    isMe
                      ? "rounded-br-md bg-linear-to-br from-sky-500 to-indigo-500 text-white"
                      : "rounded-bl-md bg-[#ead9b0] text-[#3b2e20]"
                  }`}
                >
                  {!isMe && (
                    <div
                      className="mb-0.5 text-[11px] font-bold"
                      style={{ color }}
                    >
                      {message.name}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {message.text}
                  </p>
                  <div className="mt-0.5 text-right text-[10px] opacity-55">
                    {formatTime(message.createdAt)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {newBelow > 0 && (
          <button
            type="button"
            onClick={jumpToBottom}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-3 py-1 text-xs font-bold text-white shadow-lg"
          >
            {newBelow} tin mới ↓
          </button>
        )}
      </div>

      {/* QUICK EMOJIS */}
      <div className="flex gap-1 overflow-x-auto border-t border-[#d9c49a] px-3 py-2">
        {QUICK_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            onClick={() => handleSend(emoji)}
            className="shrink-0 rounded-xl bg-[#ead9b0] px-2 py-1 text-base transition hover:bg-[#dcc89c] active:scale-90"
          >
            {emoji}
          </button>
        ))}
      </div>

      {/* INPUT CONTROLS */}
      <div className="border-t border-[#d9c49a] p-3">
        <div className="flex items-center gap-2">
          <input
            value={text}
            maxLength={300}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Nhắn gì đó..."
            className="min-w-0 flex-1 rounded-2xl border border-[#d9c49a] bg-[#f8efd8] px-3 py-2.5 text-base text-[#2b2118] outline-none placeholder:text-[#8a7758] focus:border-[#b8925a] focus:bg-[#fbf4e2] md:text-sm"
          />

          <button
            onClick={() => handleSend()}
            disabled={!text.trim()}
            aria-label="Gửi"
            className="flex items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-500 p-3 text-white transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-4 w-4"
            >
              <path d="M3.4 20.4l17.45-7.48a1 1 0 000-1.84L3.4 3.6a.993.993 0 00-1.39.91L2 9.12c0 .5.37.93.87.99L17 12L2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );

  if (!isModal)
    return fab ? (
      <>
        {fab({ onClick: toggleOpen, unread, open })}
        {panel}
      </>
    ) : (
      panel
    );

  // Modal: nền tối phía sau, chạm ra ngoài để đóng
  return (
    <>
      <style>{`
        @keyframes toy-chat-in {
          from { transform: translateY(24px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .toy-chat-in { animation: toy-chat-in .22s ease-out both; }
      `}</style>
      <div
        className="fixed inset-0 z-[55] bg-black/50"
        onClick={toggleOpen}
        aria-hidden
      />
      {panel}
    </>
  );
}
